const {test}=require('node:test')
const assert=require('node:assert/strict')
const Outcome=require('../src/outcome.js')
const Duel=require('../src/duel.js')
const game=(result,life,enemyLife,line,version=2)=>({
 result,life,enemyLife,turn:10,log:['T10 · '+line],replay:{version}
})
const win=game('win',5,-2,'Combat · Dealt 3, took 0')
const loss=game('loss',-2,3,'Combat · Dealt 0, took 5 · Fallen — Sparkfox')
const draw=game('draw',0,-2,'Combat · Dealt 3, took 5',1)
const solo=g=>Outcome.solo({mode:1,games:[g]})
const duel=(s,seat=0)=>Outcome.duel({seat,view:Duel.view(s,seat)})
const start=()=>Duel.start({decks:[0,0],first:0})

test('solo results explain overkill and distinguish the two attack phases',()=>{
 const won=solo(win)
 assert.match(won,/3 combat damage to an opponent at 1 life/)
 assert.match(won,/before their next attack/)
 assert.match(won,/data-life="0">5<\/span>/)
 assert.match(won,/data-life="1">-2<\/span>/)
 assert.match(solo(loss),/3 life and took 5 combat damage/)
 assert.doesNotMatch(Outcome.review({games:[win]}),/data-life=/)
})

test('old draws keep their explanation without rewriting the original outcome',()=>{
 const html=Outcome.review({games:[draw]})
 assert.match(html,/You had 5 life to their 1/)
 assert.match(html,/dealt 3 and took 5/)
 assert.match(html,/old simultaneous combat rules/)
 assert.match(html,/both players fell to 0 life or less/)
 assert.doesNotMatch(html,/before their next attack/)
 assert.equal(Outcome.review({duel:{frames:[]}}),'')
 assert.equal(Outcome.review({games:[{result:'loss'}]}),'')
})

test('solo spells, concessions and empty draws take precedence over previous combat',()=>{
 for(const [g,reason] of [
  [game('loss',0,10,'Aggro · Dealt 3 to you'),/3 life and took 3 direct damage/],
  [game('win',4,-1,'Dealt 3 to Midrange'),/3 direct damage to an opponent at 2 life/],
  [game('loss',4,3,'Conceded'),/You conceded/],
  [game('loss',4,3,'No cards left to draw.'),/library was empty/]
 ]){
  g.log.unshift('T9 · Combat · Dealt 0, took 4')
  assert.match(solo(g),reason)
  assert.doesNotMatch(solo(g),/combat damage/)
 }
})

test('timed matches score completed wins and do not present a previous game as the current one',()=>{
 const r={mode:2,timeout:true,games:[win,draw,loss],race:{life:16,enemyLife:3}}
 assert.match(Outcome.solo(r),/score tied 1–1/)
 assert.match(Outcome.solo(r),/data-life="0">16</)
 assert.doesNotMatch(Outcome.review({...r,race:null}),/data-life|combat damage/)
 assert.match(Outcome.review({timeout:true,games:[]}),/tied 0–0/)
 assert.match(Outcome.solo({...r,games:[win]}),/you ahead 1–0/)
 assert.match(Outcome.solo({...r,games:[loss]}),/your opponent ahead 0–1/)
 assert.match(Outcome.solo({mode:2,games:[win,loss,win]}),/You won two games/)
 assert.match(Outcome.solo({mode:2,games:[loss,loss]}),/Your opponent won two games/)
})

test('both duel seats see the correct source and action even when damage was clamped',()=>{
 const s=start()
 s.players[0].hand=[Decks.profile('Cinder Burst')]
 s.players[0].mana=1
 s.players[1].life=1
 const spell=Duel.act(s,0,{type:'play',index:0})
 assert.match(duel(spell),/You dealt 3 direct damage/)
 assert.match(duel(spell,1),/Your opponent dealt 3 direct damage/)
 s.players[0].board=[{...Decks.profile('Sparkfox'),ready:true,tapped:false}]
 const combat=Duel.act(s,0,{type:'end',attackers:[0]})
 assert.match(duel(combat),/You dealt 2 combat damage/)
 assert.match(duel(combat,1),/Your opponent dealt 2 combat damage/)
})

test('duel concessions, deck exhaustion and the 100-turn limit use the final log',()=>{
 const s=start()
 assert.equal(duel(s),'')
 const conceded=Duel.act(s,1,{type:'concede'})
 assert.match(duel(conceded),/Your opponent conceded/)
 assert.match(duel(conceded,1),/You conceded/)
 const idle=Duel.act(s,0,{type:'concede'},true)
 assert.match(duel(idle),/You went 10 minutes/)
 assert.match(Outcome.review({result:'Win',duel:{seat:1,final:{life:[20,20],log:idle.log.slice(-2)}}}),/Your opponent went 10 minutes/)
 s.players[1].library=[]
 const pass={type:'end',attackers:[]}
 assert.match(duel(Duel.act(s,0,pass)),/Your opponent needed to draw from an empty library/)
 s.turn=100
 assert.match(duel(Duel.act(s,0,pass)),/100-turn limit/)
})
