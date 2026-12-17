const test = require("node:test")
const assert = require("node:assert/strict")
const Race = require("../src/engine.js")
const card = (kind, cost = 1, power = 0, toughness = 0) => ({
  kind, cost, power, toughness, name: kind + cost, art: 4
})
const land = card("land", 0)
const threat = (p = 2, t = 1, cost = 1) => card("threat", cost, p, t)
const library = Array.from({length: 30}, (_, i) => ({...land, id: i}))
const start = (hand, settings) => Race.start({hand, library, opponent: "Aggro", onPlay: true, ...settings})

test("opening position respects draw order and opponent's first wave", () => {
  const play = start([land])
  assert.equal(play.turn, 1)
  assert.equal(play.hand.length, 1)
  assert.equal(play.enemy.length, 0)
  const draw = start([land], {onPlay: false})
  assert.equal(draw.enemy.length, 1)
  assert.equal(draw.hand[1].id, 0)
  assert.equal(draw.library[0].id, 1)
  Race.end(play)
  assert.equal(play.hand[1].id, 0)
  assert.equal(play.enemy[0].power, 2)
  assert.equal(play.enemy[0].attacking, true)
  assert.equal(library.length, 30)
})
test("one land per turn, costs and readiness, without mutating source cards", () => {
  const body = {...threat(), id: "a"}
  const s = start([land,land,body,card("draw",2)])
  assert.equal(Race.canPlay(s,2), false)
  Race.play(s,0)
  assert.equal(s.landPlayed, true)
  assert.equal(Race.canPlay(s,0), false)
  assert.equal(Race.canPlay(s,1), true)
  Race.play(s,1)
  assert.equal(s.mana, 0)
  assert.equal(s.board[0].id, "a")
  assert.equal(body.ready,undefined)
  Race.toggle(s,0)
  assert.equal(s.board[0].attacking, false)
  Race.end(s)
  assert.equal(s.mana, 1)
  assert.equal(s.landPlayed, false)
  assert.equal(s.board[0].ready,true)
  Race.toggle(s,0)
  assert.equal(s.board[0].attacking, true)
  Race.play(s,0)
  assert.equal(s.mana, 2)
  Race.play(s,0)
  assert.equal(s.mana, 0)
  assert.deepEqual(s.hand.map(c => c.id), [0,1,2])
})
test("preview is pure, new threats block and lethal attacks end the game before the reply", () => {
  const s = start([land,threat(3,1)], {onPlay:false})
  Race.play(s,0)
  Race.play(s,0)
  const snapshot = JSON.stringify(s)
  assert.deepEqual(Race.preview(s), {incoming:0, outgoing:0, allyLosses:1, enemyLosses:1})
  assert.equal(JSON.stringify(s),snapshot)
  Race.end(s)
  assert.equal(s.life,20)
  assert.equal(s.board.length,0)
  s.board.push({...threat(3,1),ready:true,attacking:true})
  assert.equal(Race.preview(s).outgoing,3)
  s.enemyLife = 3
  s.life = 1
  Race.end(s)
  assert.equal(s.result,"win")
  assert.equal(s.life,1)
  const ended = JSON.stringify(s)
  Race.play(s,0)
  Race.toggle(s,0)
  Race.end(s)
  assert.equal(JSON.stringify(s),ended)
})
test("removal needs a target, burn wins without advancing the turn", () => {
  const s = start([land,card("removal"),card("burn")])
  Race.play(s,0)
  assert.equal(Race.canPlay(s,0),false)
  Race.end(s)
  s.enemy.push({...threat(6,6),attacking:true})
  Race.play(s,0)
  assert.equal(s.enemy.length,1)
  assert.equal(s.enemy[0].power,2)
  Race.end(s)
  s.enemyLife = 3
  Race.play(s,0)
  assert.equal(s.result,"win")
  assert.equal(s.turn,3)
  assert.equal(Race.canPlay(s,0),false)
})
test("other cycles and empty library loses on next draw", () => {
  const s = start([land,card("other")], {library:[land]})
  Race.play(s,0)
  Race.play(s,0)
  assert.equal(s.hand.length,1)
  assert.equal(s.result,null)
  Race.end(s)
  assert.equal(s.result,"loss")
})
test("all opponents exert pressure, show their intent and finish idle games", () => {
  for(const opponent of ["Aggro","Midrange","Control"]) {
    for(const onPlay of [true,false]) {
      const s = start([], {opponent,onPlay})
      for(let i=0; i<19 && !s.result; i++) {
        assert.ok(Race.intent(s).length)
        Race.end(s)
      }
      assert.equal(s.result,"loss")
      assert.ok(s.life <= 0)
      assert.ok(s.log.every(l => typeof l === "string"))
    }
  }
})
test("biggest units pair first, survivors reset and guards absorb attacks", () => {
  const s = start([], {opponent:"Midrange"})
  s.board = [
    {...threat(2,2), attacking:true, ready:true},
    {...threat(1,1), attacking:false, ready:true},
    {...threat(5,5), attacking:true, ready:true}
  ]
  s.enemy = [
    {...threat(3,3), attacking:false},
    {...threat(2,2), attacking:true},
    {...threat(1,1), attacking:true}
  ]
  assert.deepEqual(Race.preview(s), {incoming:1, outgoing:2, allyLosses:1, enemyLosses:1})
  Race.end(s)
  assert.equal(s.life,19)
  assert.equal(s.enemyLife,18)
  assert.deepEqual(s.board.map(c=>c.power),[2,5])
  assert.ok(s.board.every(c=>c.ready && !c.attacking))
})
test("control effects follow the preview and resolve only after combat", () => {
  const s = start([], {opponent:"Control"})
  Race.end(s)
  s.board.push({...threat(5,5), attacking:true}, {...threat(1,1), attacking:true})
  assert.match(Race.intent(s),/Remove/)
  Race.end(s)
  assert.equal(s.enemyLife,14)
  assert.deepEqual(s.board.map(c=>c.power),[1])
  Race.end(s)
  assert.match(Race.intent(s),/Clear/)
  assert.equal(s.enemy.length,1)
  Race.end(s)
  assert.equal(s.board.length + s.enemy.length,0)
})
test("combat lethal prevents the opponent's scheduled burn", () => {
  const s = start([])
  s.turn = 4
  s.life = 3
  s.enemyLife = 2
  s.board.push({...threat(), attacking:true})
  assert.match(Race.intent(s),/Deal 3/)
  Race.end(s)
  assert.equal(s.result, "win")
  assert.equal(s.life,3)
})

test("turn log preserves action order and records only committed attacks", () => {
  const s = start([land, {...threat(),name:"Scout"}])
  Race.play(s,0)
  Race.play(s,0)
  Race.end(s)
  Race.toggle(s,0)
  Race.toggle(s,0)
  Race.toggle(s,0)
  Race.preview(s)
  Race.end(s)
  assert.deepEqual(s.log, [
    'T1 · On the play', 'T1 · Played land0', 'T1 · Played Scout',
    'T1 · Combat · Dealt 0, took 0', 'T1 · Aggro · Played Torchfox (2/1)',
    'T2 · Drew land0', 'T2 · Attacked with Scout', 'T2 · Combat · Dealt 2, took 0',
    'T2 · Aggro · Attacked with Torchfox', 'T2 · Combat · Dealt 0, took 2', 'T2 · Aggro · Played Vale Scout (2/2)', 'T3 · Drew land0'
  ])
})
test("blocks appear with their attackers in the opening turn on the draw", () => {
  const s = start([land, {...threat(),name:"Scout"}], {onPlay:false})
  Race.play(s,0)
  Race.play(s,0)
  Race.end(s)
  assert.deepEqual(s.log.slice(0,3),['T1 · On the draw','T1 · Aggro · Played Torchfox (2/1)','T1 · Drew land0'])
  assert.ok(s.log.includes('T1 · Aggro · Attacked with Torchfox (blocked by Scout)'))
})
test("haste allows a first-turn attack while defender stays back", () => {
 const s=start([{...threat(2,1,0),haste:true},{...threat(1,4,0),defender:true},threat(1,1,0)])
 for(let i=0;i<3;i++)Race.play(s,0)
 for(let i=0;i<3;i++)Race.toggle(s,i)
 assert.deepEqual(s.board.map(c=>c.attacking),[true,false,false])
 assert.equal(Race.preview(s).outgoing,2)
 Race.end(s)
 assert.deepEqual(s.board.map(c=>c.ready),[true,false,true])
})
test("opponent playback and fast-forward give identical states, draws and logs",()=>{
 for(const opponent of ["Aggro","Midrange","Control"])for(const onPlay of [true,false]){
  const instant=start([land],{onPlay,opponent})
  const paced=start([land],{onPlay,opponent,wait:true})
  if(!onPlay){
   assert.equal(paced.pending,"opening")
   assert.equal(Race.canPlay(paced,0),false)
   Race.resolve(paced)
  }
  assert.deepEqual(paced,instant)
  for(let i=0;i<12&&!instant.result;i++){
   Race.end(instant)
   Race.end(paced,true)
   const snapshot=JSON.stringify(paced)
   Race.end(paced,true)
   Race.play(paced,0)
   assert.equal(JSON.stringify(paced),snapshot)
   Race.resolve(paced)
   Race.resolve(paced)
   assert.deepEqual(paced,instant)
  }
 }
})

test('solo shows permanent land art and last spell separately from creatures',()=>{
 const s=start([land,card('burn'),threat()])
 Race.play(s,0);Race.play(s,0)
 assert.deepEqual(s.landCards,[land])
 assert.equal(s.lastSpell.kind,'burn')
 Race.end(s);Race.play(s,0)
 assert.equal(s.board[0].kind,'threat')
 assert.equal(s.lastSpell.kind,'burn')
})

test('combat report preserves original attacker indices when automatic blocks are sorted',()=>{
 const s=start([])
 s.board=[{...threat(2,1),attacking:true},{...threat(4,3),attacking:true}]
 s.enemy=[{...threat(1,2),attacking:false}]
 const planned=Race.plan(s)
 assert.equal(planned[0].attacker,1)
 assert.equal(planned[0].blocker,0)
 assert.equal(planned[1].damage,2)
 Race.end(s)
 assert.deepEqual(s.lastCombat.hits,planned)
 assert.equal(s.lastCombat.turn,1)
 assert.equal(s.enemyLife,18)
})

test('5 to 1 on turn 10 is a win even with an opposing 5/5 ready to attack',()=>{
 for(const wait of [false,true]){
  const s=start([],{opponent:'Midrange'})
  Object.assign(s,{turn:10,life:5,enemyLife:1,board:[{...threat(3,2),attacking:true}],enemy:[{...threat(5,5),attacking:true}]})
  assert.equal(Race.forecast(s).total,0)
  assert.equal(Race.plan(s).length,1)
  Race.end(s,wait)
  Race.resolve(s)
  assert.deepEqual([s.result,s.turn,s.life,s.enemyLife,s.pending],['win',10,5,-2,undefined])
  assert.equal(s.lastCombat.hits.length,1)
  assert.doesNotMatch(s.log.join(' '),/Midrange · Attacked|Removed/)
 }
})

test('opposing combat waits, ignores dead units and returns the same fast-forward report',()=>{
 const s=start([])
 s.board=[{...threat(2,1),attacking:true},{...threat(1,2),attacking:false}]
 s.enemy=[{...threat(2,1),attacking:false},{...threat(3,3),attacking:true},{...threat(2,2),attacking:true}]
 const plan=Race.plan(s),fast=structuredClone(s)
 Race.end(s,true)
 assert.equal(s.life,20)
 assert.equal(s.pending,'response')
 assert.equal(s.board.length,1)
 assert.equal(s.enemy.length,2)
 assert.deepEqual(s.lastCombat.hits.map(h=>h.seat),[0])
 Race.resolve(s)
 assert.equal(s.life,18)
 assert.deepEqual(s.lastCombat.hits,plan)
 assert.equal(s.lastCombat.responseHits[0].blocker,0)
 Race.end(fast)
 assert.deepEqual(s,fast)
})

test('forecast includes burn only if combat leaves both players alive',()=>{
 const s=start([])
 s.turn=4;s.life=5
 s.enemy.push({...threat(2,2),attacking:true})
 assert.equal(Race.forecast(s).total,5)
 const lethal=structuredClone(s)
 Race.end(s,true)
 assert.equal(s.life,5)
 Race.resolve(s)
 assert.equal(s.life,0)
 assert.equal(s.result,'loss')
 lethal.life=2
 assert.equal(Race.forecast(lethal).burn,0)
 Race.end(lethal)
 assert.equal(lethal.life,0)
 assert.match(lethal.log.at(-1),/Combat/)
})
