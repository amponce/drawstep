const { test } = require('node:test')
const assert = require('node:assert/strict')
const Race = require('../src/engine.js')
require('../src/decks.js')
const Replay = require('../src/replay.js')
const cards = names => names.map(Decks.profile)
const hand = cards(['Mountain','Mountain','Sparkfox','Verdant Rush','Forest','Cinder Burst','Crownstag'])
const library = Decks.expand(Decks.samples[0].main)
function begin(opponent,onPlay,wait=false){
  const state = Race.start({hand,library,opponent,onPlay,wait})
  state.replay=Replay.start(hand,library,opponent,onPlay)
  return state
}
function record(b,fn,index){
  const before=structuredClone(b)
  fn()
  Replay.capture(before,b,index)
}
function check(b){
  const {replay,...state}=b
  const frames=Replay.frames(JSON.parse(JSON.stringify(replay)))
  assert.deepEqual(frames.at(-1),state)
  return frames
}
test('play, delayed response, draw, simultaneous toggles, combat and concession replay deterministically',()=>{
  for (const onPlay of [true,false]) {
    const b = begin('Midrange',onPlay,true)
    Race.resolve(b)
    const play=i=>record(b,()=>Race.play(b,i),i)
    play(1)
    play(1)
    record(b,()=>Race.end(b,true))
    Race.resolve(b)
    play(0)
    play(0)
    record(b,()=>Race.toggle(b,0))
    record(b,()=>Race.end(b))
    play(0)
    play(1)
    record(b,()=>b.board.forEach(c=>{if(c.ready)c.attacking=true}))
    record(b,()=>Race.end(b))
    record(b,()=>{b.result='loss';b.log.push('T'+b.turn+' · Conceded')})
    check(b)
    assert.ok(JSON.stringify(b.replay).length<3500)
  }
})
test('undo restores the action sequence and alternatives do not mutate it',()=>{
  const b=begin('Aggro',true)
  record(b,()=>Race.play(b,0))
  const undo=structuredClone(b)
  record(b,()=>Race.play(b,1))
  const steps=check(b)
  check(undo)
  const fork=Replay.advance(steps[1],['end'])
  assert.equal(fork.turn,2)
  assert.equal(fork.board.length,0)
  assert.equal(steps[1].turn,1)
  assert.equal(steps[2].board.length,1)
  assert.equal(undo.replay.moves.length,1)
})
test('ending a turn with an available land generates a decision to revisit',()=>{
  const b=begin('Aggro',true)
  record(b,()=>Race.end(b))
  const points=Replay.tips(check(b),b.replay.moves)
  assert.equal(points[0].index,0)
  assert.equal(points[0].topic,'Land drop')
})
test('old saves without replay data can finish normally',()=>{
  const state=Race.start({hand,library})
  assert.doesNotThrow(()=>Replay.capture(structuredClone(state),state))
})
test('example game is deterministic and includes a demonstrable missed opportunity',()=>{
  const recording=Replay.example()
  const walk=Replay.frames(recording)
  assert.ok(walk.at(-1).result)
  assert.ok(Replay.tips(walk,recording.moves).length>0)
})
test('conceding while the opponent is active never adds a phantom draw',()=>{
  for(const onPlay of [true,false]){
    const b=begin('Aggro',onPlay,true)
    if(onPlay)record(b,()=>Race.end(b,true))
    record(b,()=>{b.result='loss';b.log.push('T'+b.turn+' · Conceded')})
    check(b)
  }
})
test('fast and delayed games rebuild identical boards through lethal',()=>{
  for(const opponent of ['Aggro','Midrange','Control']){
    for(const wait of [true,false]){
      const b=begin(opponent,false,wait)
      Race.resolve(b)
      while(!b.result && b.turn<25){
        let index
        while((index=b.hand.findIndex((_,i)=>Race.canPlay(b,i)))>=0){
          record(b,()=>Race.play(b,index),index)
        }
        if(b.result)break
        record(b,()=>b.board.forEach(c=>{if(c.ready)c.attacking=true}))
        record(b,()=>Race.end(b,wait))
        Race.resolve(b)
      }
      assert.ok(b.result)
      check(b)
    }
  }
})
test('sample alternative saves two life without changing the logged game',()=>{
  const recording=Replay.example()
  const walk=Replay.frames(recording)
  const point=Replay.tips(walk,recording.moves)[0]
  const branch=[['play',0],['play',0],['end']].reduce(Replay.advance,walk[point.index])
  const original=walk.find(state=>state.turn===branch.turn)
  assert.equal(original.life,18)
  assert.equal(branch.life,20)
  assert.equal(branch.turn,3)
  assert.deepEqual(Replay.frames(recording),walk)
})

test('an old paused response never attacks twice when the saved game resumes',()=>{
 const old=begin('Aggro',false)
 old.replay.version=1
 old.legacyCombat=true
 record(old,()=>Race.end(old,true))
 delete old.legacyCombat
 assert.equal(old.life,18)
 Race.resolve(old)
 assert.equal(old.life,18)
 record(old,()=>Race.end(old))
 assert.equal(old.replay.version,2)
 const rebuilt=Replay.frames(old.replay).at(-1)
 assert.equal(rebuilt.life,old.life)
 assert.deepEqual(rebuilt.enemy,old.enemy)
})

test('a clock expiry between attacks cannot add damage to the replay',()=>{
 const b=begin('Aggro',false)
 record(b,()=>Race.end(b,true))
 const partial=Replay.cutoff(b)
 assert.deepEqual(partial.moves,[['end',true]])
 const end=Replay.frames(partial).at(-1)
 assert.equal(end.life,20)
 assert.equal(end.pending,'response')
 assert.equal(end.turn,1)
})
