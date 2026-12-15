const test = require('node:test')
const assert = require('node:assert/strict')
require('../src/decks.js')
const {tracks,score,summary,day} = require('../src/academy.js')
const blank = () => ({first:{},done:{},day:null,streak:0})
const all = [...tracks.Learn, ...tracks.Train]
const answer = q => [...q.keys[0]].map(Number)

test('academy cards, available selections and feedback match all prompts', () => {
  assert.equal(tracks.Learn.length,10)
  assert.equal(tracks.Train.length,12)
  assert.equal(new Set(all.map(q=>q.title)).size,all.length)
  for(const q of all){
    const choices=q.cards||q.choices
    assert.ok(q.hint && q.why && q.task && q.setup)
    assert.ok(q.cards || Number.isInteger(q.art))
    if(q.notes)assert.equal(q.notes.length,choices.length)
    for(const name of q.cards||[]) assert.equal(!!Decks.profile(name).estimated,false,name)
    for(const key of q.keys){
      assert.equal(key.length,q.keys[0].length)
      assert.equal(new Set(key).size,key.length)
      const picks=[...key].map(Number)
      assert.ok(picks.every(i=>i>=1&&i<=choices.length))
      assert.equal(score(blank(),q,picks,100).correct,true)
    }
  }
})

test('ordered effects, multiple winning lines and simultaneous combat',()=>{
  const stack=tracks.Learn[6], removal=tracks.Train[8], race=tracks.Train[9]
  assert.equal(score(blank(),stack,[1,2],0).correct,false)
  assert.equal(score(blank(),stack,[2,1],0).correct,true)
  assert.equal(score(blank(),removal,[2,1,3],0).correct,true)
  assert.equal(score(blank(),removal,[1,3,2],0).correct,false)
  assert.equal(score(blank(),race,[4,2,1],0).correct,true)
  assert.equal(score(blank(),race,[1,2,3],0).correct,false)
})

test('retries preserve the first answer, record one reward and continue a local daily streak',()=>{
  const p=blank(), lesson=tracks.Learn[0]
  assert.equal(summary(p,5).skills[0].accuracy,null)
  assert.equal(score(p,lesson,[1],5).xp,0)
  assert.equal(score(p,lesson,[3],5).xp,10)
  assert.equal(score(p,lesson,[3],5).xp,0)
  const s=summary(p,5)
  assert.equal(s.lessons,1)
  assert.equal(s.streak,1)
  assert.equal(s.skills[0].accuracy,0)
  assert.equal(s.skills[0].attempts,1)
  assert.equal(s.recommended,'Six to finish')
  assert.equal(score(p,lesson,[3],6).xp,0)
  assert.equal(summary(p,6).streak,2)
  assert.equal(summary(p,8).streak,0)
  score(p,lesson,[3],8)
  assert.equal(summary(p,8).streak,1)
  assert.equal(day(new Date(2026,2,9))-day(new Date(2026,2,8)),1)
})

test('all exercises contribute to a skill and recommended puzzles remain available',()=>{
  const p=blank()
  for(const q of all) score(p,q,answer(q),22)
  const s=summary(p,22)
  assert.equal(s.xp,400)
  assert.equal(s.lessons,10)
  assert.equal(s.solved,12)
  assert.equal(s.skills.reduce((n,r)=>n+r.attempts,0),22)
  assert.ok(s.skills.every(row=>row.accuracy===100))
  assert.ok(tracks.Train.some(q=>q.title===s.recommended))
})
