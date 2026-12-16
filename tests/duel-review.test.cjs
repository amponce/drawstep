const {test}=require('node:test')
const assert=require('node:assert/strict')
const Duel=require('../src/duel.js')
const {review}=require('../src/duel-review.js')
const unit=(name,power,toughness,tapped=false)=>({name,power,toughness,ready:!tapped,tapped})
const hand=(...names)=>names.map(Decks.profile)
function decision(action,own={},enemy={},seat=0){
 const defending=action.type==='block'
 const players=[{},{}]
 players[seat]={life:20,mana:0,lands:0,landPlayed:false,board:[],hand:[],...own}
 players[1-seat]={life:20,board:[],...enemy}
 return {action,seat,view:{players,actor:seat,active:defending?1-seat:seat,turn:3,
  phase:defending?'block':'main',attackers:defending?enemy.board.map((_,i)=>i):[]}}
}
const end=(...attackers)=>({type:'end',attackers})
const play=index=>({type:'play',index})
const block=pairs=>({type:'block',blocks:pairs.map(([attacker,blocker])=>({attacker,blocker}))})

test('counts decisions for the reviewed seat, skips concessions and links to the original step',()=>{
 const player={hand:hand('Forest','Sparkfox')}
 const rows=[decision(play(0),player),decision(end(),{...player,hand:hand('Sparkfox'),mana:1,landPlayed:true}),
  decision({type:'concede'})]
 const before=structuredClone(rows), report=review(rows)
 assert.deepEqual(rows,before)
 assert.equal(report.reviewed,2)
 assert.equal(report.turns,1)
 assert.equal(report.findings.length,1)
 const f=report.findings[0]
 assert.equal(f.index,1)
 assert.equal(f.topic,'mana')
 assert.match(f.alternative,/Sparkfox/)
 assert.equal(f.severity,'tradeoff')
 assert.deepEqual(review([]),{reviewed:0,turns:0,findings:[]})
})

test('recognizes guaranteed lethal on either seat across a land, burn and combat with a blocker',()=>{
 for(const seat of [0,1]){
  const own={hand:hand('Forest','Cinder Burst'),board:[unit('Fox',2,1),unit('Stag',4,3)]}
  const enemy={life:5,board:[unit('Wall',0,4)]}
  const row=decision(end(1),own,enemy,seat)
  const f=review([row]).findings[0]
  assert.equal(f.topic,'lethal')
  assert.equal(f.severity,'mistake')
  assert.match(f.alternative,/Forest.*Cinder Burst.*Fox.*Stag/)
  assert.match(f.impact,/5/)
 }
})
test('uses exact automatic removal order, and refuses to claim lethal against surviving blockers',()=>{
 const own={mana:2,hand:hand('Briar Snare'),board:[unit('Runner',4,1)]}
 const enemy={life:4,board:[unit('Decoy',4,5,true),unit('Wall',1,4)]}
 assert.equal(review([decision(end(),own,enemy)]).findings.some(x=>x.topic==='lethal'),false)
 enemy.board[0].power=0
 const f=review([decision(end(),own,enemy)]).findings[0]
 assert.equal(f.topic,'lethal')
 assert.match(f.alternative,/Briar Snare.*Wall.*Runner/)
})
test('only warns about spending energy when a previously forced win is lost',()=>{
 const cards=hand('Sparkfox','Cinder Burst')
 const enemy={life:3}
 const f=review([decision(play(0),{mana:1,hand:cards},enemy)]).findings[0]
 assert.equal(f.topic,'lethal')
 assert.match(f.alternative,/Cinder Burst/)
 assert.deepEqual(review([decision(play(0),{mana:2,hand:cards},enemy)]).findings,[])
 assert.deepEqual(review([decision(play(1),{mana:1,hand:cards},enemy)]).findings,[])
})
test('avoiding lethal accounts for untapped blockers, including new units',()=>{
 const own={life:3,board:[unit('Spent',5,5,true),{...unit('New',1,1),ready:false}]}
 const enemy={board:[unit('Small',2,2),unit('Giant',4,4)]}
 const d=decision(block([[0,1]]),own,enemy,1)
 const f=review([d]).findings[0]
 assert.equal(f.topic,'survival')
 assert.equal(f.severity,'mistake')
 assert.match(f.alternative,/Giant.*New/)
 assert.doesNotMatch(f.alternative,/Spent/)
 assert.match(f.impact,/1 life/)
 assert.deepEqual(review([decision(block([[1,1]]),own,enemy,1)]).findings,[])
 assert.deepEqual(review([decision(block([]),{...own,life:2},enemy)]).findings,[])
})
test('compares legal blocker swaps, and distinguishes sacrifices from free blocks',()=>{
 const enemy={board:[unit('Attacker',4,2)]}
 const strong=unit('Strong',2,5),weak=unit('Weak',1,1)
 const safe=review([decision(block([]),{board:[strong]},enemy)]).findings[0]
 assert.equal(safe.severity,'mistake')
 assert.equal(safe.coach,'defense')
 const sacrifice=review([decision(block([]),{board:[weak]},enemy)]).findings[0]
 assert.equal(sacrifice.severity,'tradeoff')
 const swap=review([decision(block([[0,0]]),{board:[weak,strong]},enemy)]).findings[0]
 assert.match(swap.alternative,/Strong/)
 assert.equal(swap.severity,'mistake')
})
test('an available land is not counted twice, and attacks that tap a possible blocker are situational',()=>{
 const own={hand:hand('Mountain'),board:[unit('Knight',4,4)]}
 const result=review([decision(end(),own)])
 assert.equal(result.findings[0].topic,'land')
 const f=review([decision(end(),{...own,landPlayed:true})]).findings[0]
 assert.equal(f.topic,'combat')
 assert.equal(f.severity,'tradeoff')
 assert.match(f.alternative,/Knight/)
 assert.deepEqual(review([decision(end(0),{...own,landPlayed:true},{life:4})]).findings,[])
})

test('does not access private cards or future draws, even on large boards',()=>{
 const army=Array.from({length:24},(_,i)=>unit('Body '+i,i%4+1,2))
 const row=decision(block([]),{board:army},{board:army},1)
 for(const x of row.view.players)Object.defineProperty(x,'library',{get(){throw Error('Read a library')}})
 Object.defineProperty(row.view.players[0],'hand',{get(){throw Error('Read hidden hand')}})
 const f=review([row]).findings[0]
 assert.equal(f.topic,'survival')
 assert.equal(Duel.preview(row.view,row.view.attackers.map(i=>({attacker:i,blocker:i}))).damage,0)
})

test('flags only plausible crack-backs, as a risk rather than a certain future event',()=>{
 const own={life:3,board:[unit('Fox',2,1)]}
 const enemy={board:[unit('Shade',3,2,true)]}
 const [f]=review([decision(end(0),own,enemy)]).findings
 assert.equal(f.severity,'tradeoff')
 assert.equal(f.coach,'defense')
 assert.match(f.alternative,/Fox/)
 assert.match(f.impact,/3.*0/)
 assert.deepEqual(review([decision(end(0),own,{...enemy,life:2})]).findings,[])
 assert.deepEqual(review([decision(end(),own,enemy)]).findings,[])
})
test('the completed duel recording yields the same visible recommendation for both seats',()=>{
 let g=Duel.start({first:0})
 for (let i=0;i<2;i++)g=Duel.act(g,i,end())
 g=Duel.act(g,0,{type:'concede'})
 for(const seat of [0,1]){
  const entries=Duel.decisions(Duel.view(g,seat).review)
  const result=review(entries)
  assert.equal(result.reviewed,1)
  assert.equal(result.turns,1)
  assert.equal(result.findings[0].topic,'land')
  assert.equal(result.findings[0].turn,1+seat)
  assert.ok(result.findings[0].alternative.includes(entries[0].view.players[seat].hand[0].name))
 }
})
