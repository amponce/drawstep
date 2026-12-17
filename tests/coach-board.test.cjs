const {test}=require('node:test')
const assert=require('node:assert/strict')
const Walk=require('../src/coach-board')
const Replay=require('../src/replay')
const Match=require('../src/match-review')
const {review}=require('../src/duel-review')
const card=name=>Decks.profile(name)
const unit=(name,tapped=false)=>({...card(name),ready:!tapped,tapped})
function duel(seat,action,own,enemy){
 const active=action.type==='block'?1-seat:seat
 const players=[{},{}]
 players[seat]={landPlayed:false,lands:0,mana:0,life:20,hand:[],board:[],...own}
 players[1-seat]={landPlayed:false,lands:0,mana:0,life:20,board:[],...enemy}
 const view={actor:seat,active,turn:4,phase:active===seat?'main':'block',players,attackers:active===seat?[]:enemy.board.map((_,i)=>i)}
 const decisions=[{view,seat,action}]
 const before=structuredClone(decisions)
 const finding=review(decisions).findings[0]
 assert.ok(finding?.plan,'coach supplied a structured alternative')
 const lines=Walk.compare({decisions},finding)
 assert.deepEqual(decisions,before)
 return lines
}
test('walkthrough explains the actual branch, identifies the land, creature and block, and leaves the tape intact',()=>{
 const tape=Replay.example(),before=structuredClone(tape)
 const report=Match.analyze({mode:1,games:[{replay:tape}]})
 for(const f of report.findings){
  const [actual,alt]=Walk.compare(report.games[0],f)
  const b=Replay.frames(tape)[f.index]
  const expected=f.moves.reduce(Replay.advance,b)
  assert.equal(alt.at(-1).life,expected.life)
  assert.equal(alt.at(-1).enemyLife,expected.enemyLife)
  if(f.turn===2){
   assert.equal(alt[0].caption,'Play Forest')
   assert.equal(alt[0].routes[0].to,'mana')
   assert.equal(alt[1].routes[0].to,'summon')
   assert.equal(alt[2].caption,'Your attack')
   assert.equal(alt[3].caption,'Opponent turn')
   assert.equal(alt[3].routes.find(r=>r.type==='block').to,'ally1')
   assert.equal(alt[3].enemyLife,alt[2].enemyLife-2)
   assert.equal(alt.at(-1).life-actual.at(-1).life,2)
  }
 }
 assert.deepEqual(tape,before)
})
test('visualizing a recorded draw does not reveal the library or its contents',()=>{
 const state=RaceStart()
 function RaceStart(){
  return {life:20,enemyLife:20,lands:2,mana:2,hand:[card('Verdant Rush')],enemy:[],board:[],opponent:'Aggro',turn:2,onPlay:true,
   library:new Proxy(Array(5),{get(o,k){if(k!=='length')throw Error('Unseen card accessed');return o.length}})}
 }
 const frames=Walk.soloLine(state,[['play',0],['end']])
 assert.equal(frames[0].routes[0].to,'draw')
 assert.ok(frames.at(-1).hand.every(c=>c.kind==='unknown'))
})
test('a missed block shows exactly which creature intercepts which attacker for either seat',()=>{
 for(const seat of [0,1]){
  const [own,alternative]=duel(seat,{type:'block',blocks:[]},{life:3,board:[unit('Briar Scout')]},{board:[unit('Crownstag')]})
  assert.equal(own[0].routes[0].to,'allyLife')
  assert.equal(alternative[0].routes[0].to,'ally0')
  assert.equal(alternative.at(-1).life,3)
  assert.equal(own.at(-1).life,0)
 }
})
test('lethal demo covers payment, direct damage and a pessimistic defense',()=>{
 const [_,steps]=duel(1,{type:'end',attackers:[]},{hand:['Forest','Cinder Burst'].map(card),board:[unit('Crownstag'),unit('Sparkfox')]},{life:5,board:[unit('Briar Scout')]})
 assert.deepEqual(steps.slice(0,2).map(f=>f.caption),['Play Forest','Play Cinder Burst'])
 assert.equal(steps.at(-1).enemyLife,0)
 assert.equal(steps[2].routes.filter(x=>x.type==='block').length,1)
})
test('return attack illustrates the stated risk, not an observed future turn',()=>{
 const [actual,alt]=duel(0,{type:'end',attackers:[0]},{life:2,board:[unit('Sparkfox')]},{board:[unit('Crownstag',true)]})
 assert.equal(actual.at(-1).life,0)
 assert.equal(alt.at(-1).life,2)
 assert.ok(alt.some(f=>f.caption==='Possible return attack'))
})
