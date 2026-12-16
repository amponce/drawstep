const {test}=require('node:test')
const assert=require('node:assert/strict')
const Duel=require('../src/duel')
const {validate}=require('../server/library-validate.cjs')
const end={type:'end',attackers:[]}
function completed(){
 let s=Duel.start({decks:[0,2],first:0})
 s=Duel.act(s,0,{type:'play',index:0})
 s=Duel.act(s,0,end)
 assert.equal(Duel.view(s,0).review,undefined)
 s=Duel.act(s,1,end)
 return Duel.act(s,0,{type:'concede'})
}
test('only the acting seat gets its own decisions, and only after the duel finishes',()=>{
 const s=completed()
 const a=Duel.view(s,0).review,b=Duel.view(s,1).review
 assert.equal(Duel.view(s,null).review,undefined)
 assert.notEqual(a.key,b.key)
 const steps=Duel.decisions(a)
 assert.equal(steps.length,3)
 assert.equal(steps[0].view.players[0].hand.length,7)
 assert.equal(steps[1].view.players[0].hand.length,6)
 assert.equal(steps[0].view.players[1].hand,undefined)
 assert.equal(steps[0].view.players[0].library,undefined)
 assert.equal(steps[1].view.players[0].lands,1)
 assert.equal(Duel.decisions(b).length,1)
 assert.equal(Duel.decisions(b)[0].view.turn,2)
})
test('duel review sync retains legal decision history and rejects malformed cards or moves',()=>{
 const review=Duel.view(completed(),0).review
 const record={mode:3,at:Date.now(),opp:'Midrange',deck:'Test',seconds:90,result:'Loss',hands:[],duel:review,ranked:false,note:'next time'}
 assert.deepEqual(validate('session',record),record)
 const bad=structuredClone(record)
 bad.duel.frames[0].hand[0]=999
 assert.throws(()=>validate('session',bad))
 bad.duel=structuredClone(review)
 bad.duel.frames[0].action.index='invalid'
 assert.throws(()=>validate('session',bad))
})

test('timed partial replay is retained with the completed games',()=>{
 const replay=require('../src/replay').example()
 const row={mode:2,at:Date.now(),deck:'Example',opp:'Aggro',seconds:300,result:'Draw',hands:[],games:[],score:'0–0',timeout:true,partial:replay}
 assert.deepEqual(validate('session',row).partial,replay)
})
