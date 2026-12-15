const test = require('node:test')
const assert = require('node:assert/strict')
const Duel = require('../src/duel.js')
const start = () => Duel.start({decks:[0,2],first:0})
const end = (...attackers) => ({type:'end',attackers})
const block = (...blocks) => ({type:'block',blocks})
const play = index => ({type:'play',index})
const unit = (name,power,toughness) => ({kind:'threat',name,power,toughness,ready:true,tapped:false})
const reject = (s,seat,commands) => {
  const before = JSON.stringify(s)
  for (const command of commands) {
    assert.throws(() => Duel.act(s,seat,command))
    assert.equal(JSON.stringify(s),before)
  }
}

test('duel deals balanced hands from all three practice lists, matching 60-card quantities', () => {
  const list = cards => cards.map(c => c.name).sort()
  for (const deck of [0,1,2]) {
    const s = Duel.start({decks:[deck,deck],first:1})
    assert.equal(s.actor,1)
    assert.equal(s.active,1)
    assert.equal(s.version,0)
    assert.notEqual(s.players[0].hand[0],s.players[1].hand[0])
    for (const p of s.players) {
      assert.equal(p.life,20)
      assert.equal(p.hand.length,7)
      assert.equal(p.hand.filter(c => c.kind === 'land').length,3)
      assert.ok(p.hand.some(c => c.kind === 'threat' && c.cost <= 2))
      assert.deepEqual(list([...p.hand,...p.library]),list(Decks.expand(Decks.samples[deck].main)))
    }
  }
  for (const decks of [null,[],['0',1],[1,3],[0,-1],[0,0,0]])
    assert.throws(() => Duel.start({decks}))
  assert.throws(() => Duel.start({first:'0'}))
})

test('duel views conceal private zones and cannot mutate the host', () => {
  let s = start()
  s.players[0].hand[1].name = 'Private hand'
  s.players[1].library[0].name = 'Private draw'
  s = Duel.act(s,0,end())
  const before = JSON.stringify(s)
  for (const seat of [0,1,null,'1',false]) {
    const v = Duel.view(s,seat)
    assert.equal(JSON.stringify(v).includes('Private hand'),seat === 0)
    assert.equal(JSON.stringify(v).includes('Private draw'),seat === 1)
    for (const [i,p] of v.players.entries()) {
      assert.equal('hand' in p,i === seat)
      assert.equal('library' in p,false)
      assert.equal(p.handCount,i === 0 ? 7 : 8)
      if (i === seat) p.hand[0].name='Edited'
      p.board.push('Edited')
    }
    v.log.push('Edited')
    v.attackers.push(1)
  }
  assert.equal(JSON.stringify(s),before)
  assert.equal(Duel.canPlay(Duel.view(s,0),1,0),false)
})

test('duel turn authority, energy, readiness and attack recovery', () => {
  let s = start()
  const cost = s.players[0].hand[3].cost
  assert.equal(Duel.canPlay(Duel.view(s,0),0,0),true)
  reject(s,1,[play(0),end()])
  reject(s,0,[play(3),play(0.5),play('0'),play(-1),play(8),block(),end(0),null,{},false,
    {type:'play',index:0,mana:999}, {type:'end'}, {type:'end',attackers:'all'}])
  reject(s,'0',[play(0),{type:'concede'}])
  const initial = s
  s = Duel.act(s,0,play(0))
  assert.equal(initial.players[0].lands,0)
  assert.equal(s.players[0].mana,1)
  reject(s,0,[play(0)])
  if (cost === 2) {
    s = Duel.act(s,0,end())
    s = Duel.act(s,1,end())
    s = Duel.act(s,0,play(0))
  }
  s = Duel.act(s,0,play(3-cost))
  assert.equal(s.players[0].mana,0)
  assert.equal(s.players[0].board[0].ready,false)
  reject(s,0,[end(0)])
  s = Duel.act(s,0,end())
  s = Duel.act(s,1,end())
  assert.equal(s.players[0].board[0].ready,true)
  assert.equal(s.players[0].mana,cost)
  const damage = s.players[0].board[0].power
  s = Duel.act(s,0,end(0))
  assert.equal(s.actor,1)
  assert.equal(s.players[0].board[0].tapped,true)
  assert.equal(s.players[1].life,20-damage)
  s = Duel.act(s,1,end())
  assert.equal(s.players[0].board[0].tapped,false)
})

test('duel blocks validate every pair and resolve together with the public preview', () => {
  let s = start()
  s.players[0].board = [unit('Hawk',3,2),unit('Drake',5,4),unit('Held',1,1)]
  s.players[1].board = [{...unit('New',2,3),ready:false},unit('Wall',1,5),{...unit('Spent',6,6),tapped:true}]
  reject(s,0,[end(0,0),end('1'),end(2,8),end({i:1}),end(1.1)])
  s = Duel.act(s,0,end(0,1))
  assert.equal(s.actor,1)
  assert.equal(s.active,0)
  assert.equal(s.phase,'block')
  const pair = {attacker:0,blocker:0}
  reject(s,0,[block(),end()])
  reject(s,1,[play(0),end(),block(null),block({}),block({...pair,extra:1}),
    block({...pair,blocker:2}),block({...pair,attacker:2}),block({...pair,attacker:'0'}),
    block(pair,{attacker:1,blocker:0}),block(pair,{attacker:0,blocker:1})])
  const action = block(pair)
  const before = JSON.stringify(s)
  const view = Duel.view(s,1)
  assert.deepEqual(Duel.preview(view,[]),{damage:8,attackLosses:0,blockLosses:0})
  assert.deepEqual(Duel.preview(view,action.blocks),{damage:5,attackLosses:1,blockLosses:1})
  assert.equal(JSON.stringify(s),before)
  const result = Duel.act(s,1,action)
  assert.equal(result.version,2)
  assert.equal(result.turn,2)
  assert.equal(result.phase,'main')
  assert.equal(result.players[1].life,15)
  assert.deepEqual(result.players[0].board.map(c=>c.name),['Drake','Held'])
  assert.deepEqual(result.players[1].board.map(c=>c.name),['Wall','Spent'])
  assert.equal(result.players[0].board[0].tapped,true)
  assert.equal(result.players[0].board[1].tapped,false)
  assert.match(result.log.join(' '),/New blocked Hawk/)
})

test('duel removal, draw, lethal, concession and turn cap are final', () => {
  let s = start()
  s.players[0].mana=6
  s.players[0].hand=['removal','draw','burn'].map(kind=>({kind,cost:2,name:kind}))
  reject(s,0,[play(0)])
  s.players[1].board=[unit('A',3,2),unit('B',3,5),unit('C',3,5)]
  s=Duel.act(s,0,play(0))
  assert.deepEqual(s.players[1].board.map(c=>c.name),['A','C'])
  s=Duel.act(s,0,play(0))
  assert.equal(s.players[0].hand.length,3)
  s.players[1].life=1
  const won = Duel.act(s,0,play(0))
  assert.equal(won.winner,0)
  assert.equal(won.phase,'done')
  reject(won,0,[end(),{type:'concede'}])
  const conceded = Duel.act(s,1,{type:'concede'})
  assert.equal(conceded.winner,0)
  s.players[1].library=[]
  assert.equal(Duel.act(s,0,end()).winner,0)
  s.turn=100
  const tie = Duel.act(s,0,end())
  assert.equal(tie.phase,'done')
  assert.equal(tie.winner,null)
  s.players[0].board=[unit('Finisher',2,2)]
  const last = Duel.act(Duel.act(s,0,end(0)),1,block())
  assert.equal(last.winner,0)
})

test('duel progression terminates without leaking draws or unbounded logs', () => {
  let s = start()
  for (let n=0;n<100;n++) {
    const v=Duel.view(s,s.actor)
    s=Duel.act(s,s.actor,end())
    assert.equal(s.version,v.version+1)
    assert.ok(s.log.length<=120)
  }
  assert.equal(s.phase,'done')
  assert.equal(s.winner,null)
  assert.equal(s.turn,100)
})

test('played lands and last spells remain public to both seats while the hand stays private',()=>{
 let s=start()
 s.players[0].hand=[Decks.profile('Forest'),Decks.profile('Cinder Burst'),Decks.profile('Sparkfox')]
 s=Duel.act(s,0,play(0))
 s=Duel.act(s,0,play(0))
 for(const seat of [0,1]){
  const p=Duel.view(s,seat).players[0]
  assert.equal(p.landCards[0].name,'Forest')
  assert.equal(p.lastSpell.name,'Cinder Burst')
  assert.equal(p.mana,0)
  assert.equal(s.players[1].life,17)
  if(seat===1)assert.equal(p.hand,undefined)
 }
 s=Duel.act(s,0,end())
 s=Duel.act(s,1,end())
 assert.equal(s.players[0].mana,1)
 s=Duel.act(s,0,play(0))
 assert.equal(s.players[0].board[0].name,'Sparkfox')
 assert.equal(s.players[0].lastSpell.name,'Cinder Burst')
})

test('a blocked trade and a hit resolve once, shown to both players without private data',()=>{
 let s=start()
 s.players[0].board=[{...unit('Fox',2,1),art:4,private:'hidden'}, {...unit('Stag',4,3),art:5}]
 s.players[1].board=[{...unit('Scout',1,2),art:3}]
 s=Duel.act(s,0,end(0,1))
 const plan=Duel.plan(s,[0,1],[{attacker:0,blocker:0}])
 assert.equal(plan[0].guard.name,'Scout')
 assert.equal(plan[1].damage,4)
 assert.equal(s.lastCombat,undefined)
 s=Duel.act(s,1,block({attacker:0,blocker:0}))
 assert.deepEqual(s.lastCombat.hits,plan)
 assert.equal(s.lastCombat.hits[0].damage,0)
 assert.equal(s.lastCombat.hits[0].attackerLost,true)
 assert.equal(s.lastCombat.hits[0].blockerLost,true)
 assert.equal(s.lastCombat.hits[1].blocker,null)
 assert.equal(s.players[1].life,16)
 assert.equal(JSON.stringify(s.lastCombat).includes('hidden'),false)
 for(const seat of [0,1])assert.deepEqual(Duel.view(s,seat).lastCombat,s.lastCombat)
})
