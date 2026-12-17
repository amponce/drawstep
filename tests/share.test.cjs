const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../src/decks.js')
const Replay=require('../src/replay.js')
const Share=require('../src/share.js')
test('portable replay includes only step, optional annotation and original game',()=>{
 const tape=Replay.example()
 tape.secret='do not share'
 const code=Share.encode(tape,2,'¿How about this play? 🌊')
 const {pos,note,tape:loaded}=Share.decode(code)
 assert.equal(loaded.secret,undefined)
 assert.equal(pos,2)
 assert.equal(note,'¿How about this play? 🌊')
 assert.deepEqual(Replay.frames(loaded).map(b=>b.log),Replay.frames(tape).map(b=>b.log))
})
test('discard invalid values, impossible index and malformed fragments',()=>{
 const tape=Replay.example()
 assert.throws(()=>Share.encode(tape,12345))
 assert.throws(()=>Share.decode('not-valid!!'))
 tape.cards[0].cost='five'
 assert.throws(()=>Share.encode(tape,0))
})

test('versioned replay links preserve old draws and award new lethal attacks the win',()=>{
 const giant={...Decks.profile('Emberclaw'),power:20,haste:true,cost:0}
 const tape=Replay.start([giant,...Array(6).fill(Decks.profile('Forest'))],Array(12).fill(Decks.profile('Forest')),'Aggro',true)
 assert.equal(tape.version,2)
 tape.moves=[['end'],['end'],['end'],['end'],['play',0],['toggle',0],['end']]
 for(const version of [1,2]){
  const decoded=Share.decode(Share.encode({...tape,version},0)).tape
  const b=Replay.frames(decoded).at(-1)
  assert.equal(b.result,version===1?'draw':'win')
  assert.equal(b.life,version===1?-3:4)
 }
 assert.throws(()=>Share.encode({...tape,version:3},0))
})
