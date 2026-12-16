const {test}=require('node:test')
const assert=require('node:assert/strict')
const Auras=require('../src/auras')
const creature={name:'Sky Courier',kind:'threat',art:3}
test('attack, block, ready, tapped and summoning states remain mutually distinct',()=>{
 const ready={...creature,ready:true}
 assert.match(Auras.unit(ready),/aura-ready/)
 assert.match(Auras.unit({...ready,defender:true}),/aura-blocking/)
 assert.match(Auras.unit({...ready,tapped:true}),/aura-tapped/)
 assert.match(Auras.unit({...ready,tapped:true},{attacking:true}),/aura-attacking/)
 assert.match(Auras.unit(ready,{blocking:true}),/aura-blocking/)
 assert.match(Auras.unit({...creature,ready:false}),/aura-new/)
})
test('presentation never changes a creature and shows active and reference abilities separately',()=>{
 const c=Object.freeze({...creature,haste:true,flying:true,trample:true,reach:true})
 const marks=Auras.badges(c)
 assert.equal(marks.match(/class="aura-gem /g).length,4)
 assert.equal(marks.match(/aura-guide/g).length,3)
 assert.match(Auras.details(c),/Haste<\/b><small class="active">Active in solo play/)
 assert.match(Auras.details(c),/Reference abilities do not affect/)
 assert.match(Auras.details({...creature,defender:true}),/cannot attack/)
 assert.equal(Auras.label({kind:'land',haste:true}),'')
 assert.equal(Auras.badges(creature),'')
})
test('only recognized ability names from the card metadata can enter markup',()=>{
 globalThis.traits={"fox's friend":['flying','flying','<script>','defender']}
 try{
  const c={...creature,name:'Fox’s Friend'}
  assert.equal(Auras.badges(c).match(/class="aura-gem /g).length,2)
  assert.doesNotMatch(Auras.details(c),/script/)
  assert.equal(Auras.label(c),', Defender · Active in solo play, Flying · Reference only')
  assert.equal(Auras.details({...creature,name:'constructor'}),'')
 } finally {delete globalThis.traits}
})
