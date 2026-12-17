const {test}=require('node:test')
const assert=require('node:assert/strict')
const {validate}=require('../server/library-validate.cjs')
const Replay=require('../src/replay.js')
const {samples,parse,expand}=globalThis.Decks

const cards=expand(samples[0].main).slice(0,7)
const hand={cards,trace:[],bottoms:[],onPlay:true,mulls:0,verdict:'Keep looks reasonable',demo:false}
const drill={at:12345678,deck:'Deck <one>',mode:0,opp:'Aggro',result:'Kept 7',seconds:4,hands:[hand],draws:cards.slice(0,3)}
function gameSession(){
 const replay=Replay.example()
 const final=Replay.frames(replay).at(-1)
 const game={result:final.result,turn:final.turn,log:final.log,life:final.life,enemyLife:final.enemyLife,boarded:[],replay}
 const opening=replay.order.slice(0,7).map(index=>replay.cards[index])
 return {at:541,deck:'One',mode:1,opp:'Aggro',hands:[{...hand,cards:opening}],games:[game],seconds:68,result:'Loss',score:'0–1'}
}

test('deck sync accepts practice decks and custom profiles including sideboards',()=>{
 for(const sample of samples)assert.deepEqual(validate('deck',sample),sample)
 const deck=parse('56 Island\n4 Fox | threat 2 2/2 @7\nSideboard\n2 Shore','Blue <test>')
 Object.assign(deck.main[1],{haste:true,defender:false,known:true,unknown:'strip'})
 const clean=validate('deck',deck)
 assert.equal(clean.main[1].unknown,undefined)
 assert.equal(clean.main[1].haste,true)
 assert.equal(clean.main[1].known,true)
 assert.equal(clean.main[1].art,7)
 assert.equal(clean.side[0].estimated,true)
 assert.equal(clean.name,deck.name)
 assert.deepEqual(validate('deck',clean),clean)
})
test('reject invalid card profiles, copy limits, unbounded quantities and invalid deck shapes',()=>{
 for(const fields of [{art:'2'}, {cost:'<img>'}, {qty:100000}, {kind:'__proto__'}, {estimated:1}, {name:''}, {power:4.5}]){
  const deck=structuredClone(samples[0])
  Object.assign(deck.main[0],fields)
  assert.throws(()=>validate('deck',deck))
 }
 assert.throws(()=>validate('deck',parse('56 Forest\n4 Goblin\nSideboard\n1 Goblin')))
 assert.throws(()=>validate('deck',parse('60 Forest\nSideboard\n16 Swamp')))
 assert.throws(()=>validate('deck',{...samples[1],main:[]}))
 assert.throws(()=>validate('other',{}))
})
test('clean session preserves private plain text, drops unknown keys and supports zero-card hands',()=>{
 const d=structuredClone(drill)
 d.hands[0]={...hand,cards:[],bottoms:cards,mulls:7,trace:[cards,...Array(6).fill({cards,verdict:'Mulligan'})]}
 d.result='Kept 0'
 d.note='line 1\n</textarea> & 🏆'
 d.hidden='not synced'
 const clean=validate('session',d)
 delete d.hidden
 assert.deepEqual(clean,d)
 assert.deepEqual(validate('session',clean),clean)
})
test('replay validation preserves deterministic simulation, including delayed resolution and concession',()=>{
 const session=gameSession(),tape=session.games[0].replay
 const expected=Replay.frames(tape)
 const clean=validate('session',session)
 assert.deepEqual(Replay.frames(clean.games[0].replay),expected)
 tape.moves=[['end',true],['concede']]
 assert.deepEqual(validate('session',session).games[0].replay.moves,tape.moves)
 tape.kept=0
 tape.openingPending=true
 tape.onPlay=false
 tape.moves=[['concede']]
 assert.deepEqual(validate('session',session).games[0].replay,tape)
})
test('timed sessions survive timeout before a hand and legacy logs with no replay',()=>{
 const r={at:999,deck:'Timed',mode:2,opp:'Control',score:'0–0',result:'Draw',seconds:300,hands:[],games:[],timeout:true}
 assert.deepEqual(validate('session',r),r)
 const old=gameSession()
 delete old.games[0].replay
 delete old.games[0].boarded
 delete old.hands[0].trace
 const out=validate('session',old)
 assert.deepEqual(out.games[0].boarded,[])
 assert.deepEqual(out.hands[0].trace,[])
 assert.deepEqual(out.games[0].log,old.games[0].log)
})
test('invalid history or tape cannot inject markup into typed or enumerated fields',()=>{
 for(const patch of [{mode:'0'},{at:1.2},{hands:[]},{opp:'<script>'},{seconds:-3},{note:'x'.repeat(3001)},{score:'<img>'},{result:'Kept <x>'}]){
  assert.throws(()=>validate('session',{...drill,...patch}))
 }
 for(const change of [
  g=>g.result='constructor',g=>g.turn='foo',g=>g.life='5',g=>g.log=[{}],
  g=>g.replay.kept=8,g=>g.replay.order[0]=g.replay.cards.length,g=>g.replay.moves=[['play',-1]],
  g=>g.replay.moves=[['toggle','2']],g=>g.replay.moves=[['bad']],g=>g.replay.moves=[['end',{}]],
  g=>g.replay.cards[0].toughness='3',g=>g.replay.opponent='__proto__'
 ]){
  const session=gameSession()
  change(session.games[0])
  assert.throws(()=>validate('session',session))
 }
})

test('sync preserves old and new combat rules and validates the public end of a duel',()=>{
 const record=gameSession()
 for(const version of [1,2]){
  record.games[0].replay.version=version
  assert.equal(validate('session',record).games[0].replay.version,version)
 }
 record.games[0].replay.version=3
 assert.throws(()=>validate('session',record))
 const duel={version:1,key:'a'.repeat(32),seat:1,decks:[0,1],frames:[]}
 const row={at:4,mode:3,opp:'Control',deck:'Control',seconds:30,ranked:true,result:'Win',hands:[],duel}
 assert.deepEqual(validate('session',row),row)
 duel.final={life:[0,13],log:['T6 · Player 2 · Dealt 4 combat damage','T6 · Player 2 · Won the duel']}
 assert.deepEqual(validate('session',row),row)
 duel.final.life[0]='invalid'
 assert.throws(()=>validate('session',row))
})
