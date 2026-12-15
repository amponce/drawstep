const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../src/decks')
const {review,chance}=require('../src/hand-coaches')
const main=Decks.samples[0].main
const hand=['Forest','Mountain','Briar Snare','Ashwing','Scorch Trail','Verdant Rush','Crownstag'].map(Decks.profile)
test('three different strategies assess the same known seven without looking ahead',()=>{
 const input={hand,main,onPlay:true,opponent:'Aggro'}
 const snapshot=structuredClone(input)
 Object.defineProperty(input,'library',{get(){throw new Error('Future draws accessed')}})
 const r=review(input)
 assert.deepEqual(input,snapshot)
 assert.deepEqual(r.coaches.map(c=>c.pick),[1,0,0])
 assert.deepEqual(review({...snapshot,main:[...main].reverse()}),r)
 assert.equal(r.samples,256)
 const onDraw=review({...snapshot,onPlay:false})
 assert.ok(onDraw.coaches[2].turn3>r.coaches[2].turn3)
 assert.equal(r.coaches[2].turn3,Math.round((1-32/53*31/52)*100))
})
test('a mulligan picks the appropriate number of bottom cards at every legal hand size',()=>{
 for(let mulls=0;mulls<7;mulls++){
  for(const c of review({hand,main,mulls}).coaches){
   assert.equal(c.bottom.length,mulls)
   assert.ok(c.better>=0&&c.better<=256)
   assert.ok(c.bottom.every(name=>hand.some(x=>x.name===name)))
  }
 }
 assert.equal(review({hand,main,mulls:7}),null)
})
test('drawing without replacement handles boundary cases and exact odds',()=>{
 assert.equal(chance(53,0,3,1),0)
 assert.equal(chance(53,53,3,2),1)
 assert.equal(chance(53,23,2,3),0)
 assert.equal(chance(53,15,1,0),1)
 assert.ok(Math.abs(chance(40,16,2,1)-(1-24/40*23/39))<1e-8)
})
