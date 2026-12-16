const {test}=require('node:test')
const assert=require('node:assert/strict')
const Race=require('../src/engine.js')
const Replay=require('../src/replay.js')
const Solo=require('../src/solo-review.js')
require('../src/decks.js')
const list=names=>names.map(Decks.profile)
const land=['play',0],end=['end'],attack=['toggle',0]
function tape(hand,moves,opponent='Midrange',library=Array(20).fill('Forest')){
 return {...Replay.start(list(hand),list(library),opponent,true),moves}
}
function verify(t){
 const orig=structuredClone(t),report=Solo.review(t),walk=Replay.frames(t)
 assert.deepEqual(t,orig)
 assert.deepEqual(Solo.review(t),report)
 assert.equal(new Set(report.findings.map(x=>x.turn)).size,report.findings.length)
 for(const f of report.findings){
  let b=walk[f.index]
  assert.equal(f.turn,b.turn)
  assert.ok(['mistake','tradeoff'].includes(f.severity))
  assert.ok(['pressure','defense','value'].includes(f.coach))
  assert.ok([f.actual,f.alternative,f.why,f.title,f.impact].every(s=>s&&typeof s==='string'))
  for(const move of f.moves){
   assert.ok(!b.result&&!b.pending)
   if(move[0]==='play')assert.equal(Race.canPlay(b,move[1]),true)
   if(move[0]==='toggle')for(const i of move.slice(1))assert.equal(b.board[i].ready,true)
   b=Replay.advance(b,move)
  }
  assert.ok(b.result||b.turn===f.turn+1)
  if(f.topic==='lethal')assert.equal(b.result,'win')
  if(f.topic==='survival')assert.notEqual(b.result,'loss')
 }
 return report
}
test('sample covers completed turns, keeps one finding per turn and permits precise replay branches',()=>{
 const t=Replay.example(), review=verify(t)
 assert.equal(review.turns,t.moves.filter(m=>m[0]==='end').length)
 assert.ok(review.reviewed>review.turns)
 const miss=review.findings.find(f=>f.turn===2)
 assert.equal(miss.topic,'land')
 assert.equal(miss.index,4)
 assert.equal(miss.severity,'mistake')
 assert.match(miss.alternative,/Forest/)
})
test('missed lethal before spending mana is more important than passing with mana open',()=>{
 const t=tape(['Mountain','Sparkfox','Emberclaw','Cinder Burst'],
  [land,land,end,attack,end,['play',2],['play',1]])
 t.cards.find(c=>c.name==='Sparkfox').power=17
 // Choosing burn wins immediately. Spending the same mana on a creature misses it.
 assert.equal(Replay.frames(t).at(-1).result,'win')
 assert.ok(!verify(t).findings.some(f=>f.turn===3))
 t.moves.splice(-1,1,['play',0],end)
 const f=verify(t).findings.find(f=>f.turn===3)
 assert.equal(f.topic,'lethal')
 assert.equal(f.index,t.moves.length-2)
 assert.equal(f.priority,100)
 assert.match(f.actual,/Emberclaw/)
 assert.match(f.alternative,/Cinder Burst/)
})
test('sweeper warning catches an actual wasted creature',()=>{
 const t=tape(['Mountain','Sparkfox'],[land,end,end,end,land,end],'Control')
 const f=verify(t).findings.find(f=>f.turn===4)
 assert.equal(f.topic,'sweep')
 assert.equal(f.index,4)
 assert.match(f.actual,/Sparkfox/)
 assert.equal(f.severity,'mistake')
})
test('compares an avoidable loss to an executable defense and does not equate concession with defeat',()=>{
 const t=tape(['Mountain','Briar Scout','Sparkfox'],[land,end,end,end,end,end],'Aggro')
 const r=verify(t)
 assert.equal(Replay.frames(t).at(-1).result,'loss')
 assert.equal(r.findings.at(-1).topic,'survival')
 const c=tape(['Mountain','Sparkfox'],[land,['concede']])
 assert.deepEqual(verify(c).findings,[])
 assert.deepEqual(verify(tape([],[])).findings,[])
 assert.deepEqual(verify(tape(['Forest'],[['end',true],['concede']])).findings,[])
})
test('an unopposed attack with no downside is distinguished from spending an optional spell',()=>{
 const t=tape(['Forest','Sparkfox'],[land,land,end,end],'Control',Array(8).fill('Ashwing'))
 const f=verify(t).findings.find(f=>f.turn===2)
 assert.equal(f.topic,'combat')
 assert.equal(f.severity,'mistake')
 assert.match(f.alternative,/Sparkfox/)
 const m=verify(tape(['Forest','Sparkfox'],[land,end]))
 assert.equal(m.findings[0].severity,'tradeoff')
})
test('future card identity does not affect recommendations and invalid or absent data is safe',()=>{
 const moves=[land,land,end,end]
 const hand=['Forest','Sparkfox']
 const a=tape(hand,moves,'Control',['Ashwing','Cinder Burst','Ashwing','Mountain'])
 const b=tape(hand,moves,'Control',['Ashwing','Forest','Forest','Forest'])
 assert.deepEqual(verify(a),verify(b))
 assert.deepEqual(Solo.review(null),{reviewed:0,turns:0,findings:[]})
 assert.deepEqual(Solo.review({moves:[['bad']]}),{reviewed:0,turns:0,findings:[]})
})
test('a deliberate race and an unused burn are tradeoffs, not guaranteed errors',()=>{
 const r=verify(tape(['Mountain','Sparkfox'],[land,land,end,attack,end],'Aggro',Array(9).fill('Ashwing')))
 assert.equal(r.findings.at(-1).topic,'combat')
 assert.equal(r.findings.at(-1).severity,'tradeoff')
 const unused=verify(tape(['Mountain','Cinder Burst'],[land,end]))
 assert.equal(unused.findings[0].severity,'tradeoff')
 assert.match(unused.findings[0].alternative,/Cinder Burst/)
})
test('a known board wipe does not penalize a hasty creature that gets through',()=>{
 // Two hasty creatures: one hits the warden, the other pushes damage.
 const t=tape(['Mountain','Ashwing'],[land,end,end,end,['play',1],['play',0],['toggle',0,1],end],
  'Control',Array(10).fill('Ashwing'))
 Object.assign(t.cards.find(c=>c.name==='Ashwing'),{cost:0,haste:true})
 assert.equal(Replay.frames(t).at(-1).enemyLife,15)
 assert.ok(!verify(t).findings.some(f=>f.topic==='sweep'&&f.turn===4))
})
test('alternate sequences never spend a hidden draw, even during a draw spell',()=>{
 const t=tape(['Mountain','Verdant Rush'],[land,['play',0],end],'Midrange',['Cinder Burst','Sparkfox','Forest'])
 t.cards.find(c=>c.name==='Verdant Rush').cost=1
 const result=verify(t)
 assert.ok(!result.findings.some(f=>f.index===1&&/Cinder Burst|Sparkfox/.test(f.alternative)))
})
