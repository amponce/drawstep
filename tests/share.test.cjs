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
