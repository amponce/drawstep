const {test}=require('node:test')
const assert=require('node:assert/strict')
const Match=require('../src/match-review')
const Replay=require('../src/replay')
const {tracks}=require('../src/academy')
const hand=()=>['Forest','Mountain','Briar Snare','Ashwing','Scorch Trail','Verdant Rush','Crownstag'].map(Decks.profile)
test('covers every game and ranks recurring themes without multiplying gains',()=>{
 const tape=Replay.example()
 const games=[{result:'loss',replay:tape},{result:'draw'},{result:'loss',replay:tape}]
 const report=Match.analyze({mode:2,games})
 assert.equal(report.games.length,3)
 assert.equal(report.games[1].missing,true)
 assert.equal(report.reviewed,2*report.games[0].reviewed)
 assert.equal(report.practice[0].topic,'land')
 assert.equal(report.practice[0].count,8)
 assert.deepEqual([...new Set(report.findings.map(f=>f.game))],[0,2])
 for(const [track,i,title] of Object.values(Match.drills))assert.equal(tracks[track][i].title,title)
})
test('mulligan and sideboard analysis uses deck counts, not hidden draw order',()=>{
 const tape=Replay.example()
 tape.moves=[]
 const first={replay:tape}
 const cards=hand()
 const after=structuredClone(tape)
 after.cards=after.cards.map(c=>c.kind==='threat'?{...c,cost:4}:c)
 const row={mode:2,games:[first,{replay:after,boarded:['-1 Sparkfox']}],hands:[{cards,trace:[cards],bottoms:[],onPlay:false}]}
 const r=Match.analyze(row)
 assert.ok(r.findings.some(f=>f.topic==='opening'))
 assert.ok(r.findings.some(f=>f.topic==='board'))
 tape.order.reverse()
 assert.deepEqual(Match.analyze(row).findings,r.findings)
})
test('a timed recording with an unfinished turn still gets earlier turn review',()=>{
 const partial=Replay.example()
 partial.moves.length=5
 const r=Match.analyze({mode:2,games:[],partial,timeout:true})
 assert.equal(r.turns,2)
 assert.equal(r.findings[0].turn,2)
})
