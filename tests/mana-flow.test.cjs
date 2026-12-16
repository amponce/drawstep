const {test}=require('node:test')
const assert=require('node:assert/strict')
const {assign}=require('../src/mana-flow.js')
const land={kind:'land',cost:0}
const spell=cost=>({kind:'burn',cost})
const played=(c,turn=3,seat=0)=>({c,turn,seat})
const previous={turn:3,lands:[3,2],mana:[2,1]}
test('pay only with newly spent land indices, including duplicates in one turn',()=>{
 const plays=[played(spell(1)),played(spell(1)),played(land),played(spell(1))]
 assign(plays,previous)
 assert.deepEqual(plays.map(p=>p.sources),[[1],[2],[],[3]])
 assert.deepEqual(previous,{turn:3,lands:[3,2],mana:[2,1]})
})
test('a newly deployed land is available immediately to the next spell',()=>{
 const plays=[played(land),played({kind:'threat',cost:1})]
 assign(plays,{turn:3,lands:[0,0],mana:[0,0]})
 assert.deepEqual(plays[1].sources,[0])
})
test('a poll spanning a turn boundary refreshes sources for the correct seat',()=>{
 const plays=[played(spell(2)),played(land,4,1),played(spell(3),4,1),played(spell(2),5,0)]
 assign(plays,previous)
 assert.deepEqual(plays.map(p=>p.sources),[[1,2],[],[0,1,2],[0,1]])
})
test('free spells and missing resource data never invent a source',()=>{
 const plays=[played(spell(0)),played(spell(99)),played(spell(1))]
 assign(plays,previous)
 assert.deepEqual(plays.map(p=>p.sources),[[],[],[]])
})
