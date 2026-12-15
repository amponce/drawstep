const test = require('node:test')
const assert = require('node:assert/strict')
const {create,standings,scoreMatch,advance,remaining} = require('../src/tournament.js')
const entries=n=>Array.from({length:n},(_,i)=>'Player '+i).join('\n')
test('roster rejects empty, duplicate or oversized entries and invalid timers',()=>{
  for(const names of [entries(3),entries(17),'A\nB\nC\n a',entries(4)+'\n'+'z'.repeat(31)])
    assert.throws(()=>create(names,50))
  for(const minutes of [0,0.5,121,NaN])assert.throws(()=>create(entries(4),minutes))
})
test('pairings cover each player exactly once per round without duplicate opponents or repeat byes',()=>{
  for(let n=4;n<=16;n++){
    const event=create(entries(n),15,()=>0.8)
    const played=new Set()
    while(!event.done){
      const round=event.rounds.at(-1)
      assert.equal(advance(event),false)
      const seen=new Set()
      for(const m of round){
        const ids=[m.a,m.b].filter(v=>v!==null)
        ids.forEach(id=>seen.add(id))
        const key=ids.sort((a,b)=>a-b).join('/')
        assert.ok(!played.has(key),'repeat pairing for '+n+' players, '+key)
        played.add(key)
        if(m.b!==null)assert.ok(scoreMatch(m,[2,m.a%2]))
        else assert.equal(scoreMatch(m,[2,0]),false)
      }
      assert.equal(seen.size,n)
      assert.ok(advance(event))
    }
    assert.equal(event.rounds.length,Math.ceil(Math.log2(n)))
    assert.equal(advance(event),false)
    assert.equal(standings(event).reduce((n,p)=>n+p.byes,0),n%2?event.total:0)
  }
})
test('score corrections recalculate standings while preserving drawn pairings',()=>{
  const event=create(entries(4),50,()=>0.999)
  const [a,b]=event.rounds[0]
  assert.equal(scoreMatch(a,[2,2]),false)
  scoreMatch(a,[2,0])
  scoreMatch(b,[2,1])
  assert.deepEqual(standings(event).map(p=>p.id),[0,2,3,1])
  advance(event)
  const [c,d]=event.rounds[1]
  assert.deepEqual([c.a,c.b],[0,2])
  scoreMatch(c,[1,1]);scoreMatch(d,[0,0])
  assert.equal(standings(event)[0].points,4)
  scoreMatch(a,[0,2])
  assert.equal(standings(event)[0].id,1)
  assert.deepEqual([c.a,c.b],[0,2])
})
test('timer never goes negative and resets between rounds',()=>{
  const event=create(entries(4),50)
  event.end=Date.now()-1
  assert.equal(remaining(event),0)
  for(const m of event.rounds[0])scoreMatch(m,[1,1])
  advance(event)
  assert.equal(remaining(event),3000000)
  assert.ok(standings(event).every(row=>row.place===1))
})
