const {test}=require('node:test')
const assert=require('node:assert/strict')
const Replay=require('../src/replay.js')
const Momentum=require('../src/momentum.js')
require('../src/decks.js')

test('solo samples include the opening, each resolved turn, and the actual final life totals',()=>{
 const tape=Replay.example()
 const before=structuredClone(tape)
 const samples=Momentum.samples({tape})
 assert.deepEqual(samples[0],{turn:0,you:20,rival:20})
 assert.deepEqual(samples[2],{turn:2,you:18,rival:18})
 const final=Replay.frames(tape).at(-1)
 assert.deepEqual(samples.at(-1),{turn:final.turn,you:final.life,rival:final.enemyLife})
 assert.equal(samples.length,final.turn+1)
 assert.deepEqual(tape,before)
})
test('partial turns count damage from spells without inventing a new turn on concession',()=>{
 const tape=Replay.start(['Mountain','Cinder Burst'].map(Decks.profile),[Decks.profile('Forest')],'Aggro',true)
 tape.moves=[['play',0],['play',0],['concede']]
 assert.deepEqual(Momentum.samples({tape}),[{turn:0,you:20,rival:20},{turn:1,you:20,rival:17}])
})
test('only samples the first own decision in a duel turn, with no hand access or gap filling',()=>{
 const decision=(turn,you,rival)=>({seat:1,view:{turn,players:[{life:rival},{life:you,get hand(){throw Error('unused')}}]}})
 const game={decisions:[decision(2,18,20),decision(2,18,17),decision(5,12,16)]}
 assert.deepEqual(Momentum.samples(game),[{turn:2,you:18,rival:20},{turn:5,you:12,rival:16}])
 const html=Momentum.render({filter:-1,report:{games:[game],findings:[]}})
 assert.match(html,/Life before your first action/)
 assert.match(html,/Turn 5 · You 12 life · Opponent 16 life/)
})
test('a missing game, one point, flags and switching games are represented accurately',()=>{
 const first={missing:true},second={tape:Replay.example()},third={decisions:[{seat:0,view:{turn:6,players:[{life:10},{life:6}]}}]}
 const report={games:[first,second,third],findings:[{severity:'mistake',title:'A < B',turn:2,game:1}]}
 assert.equal(Momentum.render({filter:-1,report:{games:[first],findings:[]}}),'')
 const html=Momentum.render({filter:-1,report})
 assert.match(html,/A &lt; B/)
 assert.match(html,/Turn 2 · You 18 life · Opponent 18 life/)
 assert.match(html,/data-a="momentum-flag"/)
 assert.match(Momentum.render({filter:0,report}),/No life totals/)
 const single=Momentum.render({filter:2,report})
 assert.match(single,/Turn 6 · You 10 life · Opponent 6 life/)
 assert.match(single,/disabled/)
 assert.doesNotMatch(single,/NaN|Infinity|momentum-line/)
})
