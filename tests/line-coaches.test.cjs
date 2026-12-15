const {test}=require('node:test')
const assert=require('node:assert/strict')
const Race=require('../src/engine.js')
const Replay=require('../src/replay.js')
const {review}=require('../src/line-coaches.js')
require('../src/decks.js')

const unit=(name,attacking=false)=>({...Decks.profile(name),ready:true,attacking})
function position(){
  const state=Race.start({
    hand:['Mountain','Cinder Burst','Verdant Rush','Briar Snare'].map(Decks.profile),
    library:Array.from({length:30},()=>Decks.profile('Forest')),opponent:'Aggro'
  })
  return {...state,turn:3,lands:1,mana:1,board:[unit('Sparkfox')],enemy:[unit('Crownstag',true)]}
}
function check(board){
  const before=structuredClone(board)
  const report=review(board)
  assert.deepEqual(board,before)
  assert.ok(report.lines.length>0&&report.lines.length<=5)
  assert.deepEqual(report.coaches.map(c=>c.id),['pressure','defense','value'])
  for(const c of report.coaches)assert.ok(c.reason && report.lines[c.pick])
  for(const line of report.lines){
    assert.ok(line.steps.every(text=>!text.includes('[object ')))
    let state=board
    for(const move of line.moves){
      assert.ok(!state.result&&!state.pending)
      if(move[0]==='play')assert.equal(Race.canPlay(state,move[1]),true)
      if(move[0]==='toggle')for(const i of move.slice(1))assert.ok(state.board[i].ready)
      state=Replay.advance(state,move)
    }
    assert.ok(state.result||state.turn===board.turn+1)
    assert.equal(state.life,line.life)
    assert.equal(state.enemyLife,line.enemyLife)
    assert.equal(state.result,line.result)
    assert.equal(board.life-state.life,line.taken)
    assert.equal(board.enemyLife-state.enemyLife,line.damage)
    assert.equal(state.hand.length,line.handCount)
    assert.equal(state.board.length,line.boardCount)
  }
  return report.coaches.map(c=>report.lines[c.pick])
}

test('three simulated priorities can independently favor burn, removal or draw',()=>{
  const b=position()
  const [pressure,defense,value]=check(b)
  assert.deepEqual([pressure.damage,pressure.taken],[5,4])
  assert.deepEqual([defense.damage,defense.taken],[2,0])
  assert.equal(value.handCount,5)
  assert.match(value.title,/Verdant Rush/)
  assert.ok(pressure.steps.includes('Attack with Sparkfox'))
  assert.deepEqual(review(b),review(b))
})
test('unseen draws and replay metadata cannot influence decisions',()=>{
  const board=position(),baseline=review(board)
  board.library=board.library.map(()=>Decks.profile('Cinder Burst'))
  assert.deepEqual(review(board),baseline)
  board.library=new Proxy(board.library,{get(target,field){
    if(field!=='length')throw new Error('Peeked at the library')
    return target.length
  }})
  for(const key of ['replay','log'])Object.defineProperty(board,key,{get(){throw new Error('Read '+key)}})
  assert.deepEqual(review(board),baseline)
})
test('lethal burn takes priority over a fatal incoming attack and scheduled damage',()=>{
  const b={...position(),enemyLife:3,life:1,turn:4}
  for(const pick of check(b)){
    assert.equal(pick.result,'win')
    assert.equal(pick.immediate,true)
    assert.equal(pick.taken,0)
    assert.deepEqual(pick.moves.at(-1).slice(0,1),['play'])
  }
})
test('after-combat burn and sweep are included, even when meaningful plays are limited',()=>{
  const burn={...position(),turn:4}
  for(const pick of check(burn))assert.ok(pick.taken>=3)
  const clear={...position(),opponent:'Control',turn:4,enemy:[],hand:[Decks.profile('Emberclaw')],mana:2}
  const report=review(clear)
  assert.ok(report.lines.every(l=>!l.boardCount))
  for(const pick of check(clear)){
    assert.equal(pick.handCount,2)
    assert.equal(pick.losses,1)
  }
})
test('all returned options are replayable on every active example position',()=>{
  for(const b of Replay.frames(Replay.example()))if(!b.result)check(b)
  const sample=Replay.frames(Replay.example())[4]
  const [pressure,defense]=check(sample)
  assert.equal(pressure.damage,5)
  assert.equal(defense.taken,0)
  assert.equal(defense.damage,2)
})
test('haste, blocking, deck exhaustion and pending or terminal positions',()=>{
  const b={...position(),hand:[{...Decks.profile('Sparkfox'),haste:true}],enemy:[],board:[]}
  assert.equal(check(b)[0].damage,2)
  b.hand[0].defender=true
  assert.equal(check(b)[0].damage,0)
  const low={...position(),library:[Decks.profile('Forest')]}
  assert.ok(check(low).every(line=>line.result!=='loss'))
  assert.ok(review({...b,pending:'opening'}).lines.length===0)
  assert.ok(review({...b,result:'draw'}).coaches.length===0)
  assert.equal(review({...b,hand:[]}).lines.length,1)
})
