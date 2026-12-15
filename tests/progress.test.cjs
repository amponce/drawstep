const {test}=require('node:test')
const assert=require('node:assert/strict')
const {tracks,summary}=require('../src/academy.js')
const {normalize,merge}=require('../src/progress.js')

const lesson=tracks.Learn[0].title
const puzzle=tracks.Train[0].title
const today=20500
const empty={first:{},firstAttemptTimes:{},done:{},days:[],day:null,streak:0}
const attempt=(id,passed,ms)=>({
  first:{[id]:passed},firstAttemptTimes:{[id]:ms},
  done:passed?{[id]:true}:{},days:passed?[today]:[]
})

test('sync unites solved exercises without double XP or mutating either device',()=>{
  const left=attempt(lesson,true,100)
  const right={...attempt(puzzle,true,200),done:{[lesson]:true,[puzzle]:true}}
  const snapshot=structuredClone([left,right])
  const merged=merge(left,right,today)
  assert.equal(summary(merged,today).xp,35)
  assert.equal(merged.streak,1)
  assert.deepEqual(merge(right,left,today),merged)
  assert.deepEqual(merge(merged,right,today),merged)
  assert.deepEqual(normalize(merged,today),merged)
  assert.deepEqual([left,right],snapshot)
})

test('earliest first answer wins even when the later success syncs first',()=>{
  const pass=attempt(lesson,true,2200)
  const miss=attempt(lesson,false,2100)
  const merged=merge(pass,miss,today)
  assert.equal(merged.first[lesson],false)
  assert.equal(merged.firstAttemptTimes[lesson],2100)
  assert.equal(summary(merged,today).xp,10)
  assert.equal(summary(merged,today).skills[0].accuracy,0)
  assert.equal(merge(miss,attempt(lesson,true,2000),today).first[lesson],true)
  assert.deepEqual(merge(miss,pass,today),merged)
  assert.equal(merge(pass,attempt(lesson,false,2200),today).first[lesson],false)
})

test('unclocked legacy attempts are stable across retry and sync order',()=>{
  const old={first:{[lesson]:false}}
  const recent=attempt(lesson,true,2000)
  const merged=merge(old,recent,today)
  assert.equal(merged.first[lesson],false)
  assert.equal(merged.done[lesson],true)
  assert.deepEqual(merged.firstAttemptTimes,{})
  assert.deepEqual(merge(recent,old,today),merged)
  assert.deepEqual(merge(merged,recent,today),merged)
})

test('old streaks, duplicate days and offline gaps combine into a single calendar',()=>{
  const legacy={done:{[lesson]:true},day:today-3,streak:3}
  const fresh={done:{[puzzle]:true},days:[today,today-1,today-1]}
  const middle={done:{[lesson]:true},days:[today-2]}
  const gap=merge(legacy,fresh,today)
  assert.equal(gap.streak,2)
  assert.equal(summary(normalize(legacy,today),today).streak,0)
  const merged=merge(gap,middle,today)
  assert.deepEqual(merged.days,[today-5,today-4,today-3,today-2,today-1,today])
  assert.equal(merged.streak,6)
  assert.deepEqual(merge(legacy,merge(middle,fresh,today),today),merged)
})

test('malformed or unknown values never create XP, attempts or unbounded calendars',()=>{
  for(const raw of [undefined,null,false,'x',[],{},{
    first:{constructor:true,[lesson]:'true'},done:{[puzzle]:1,garbage:true},
    days:[today],day:today,streak:Number.MAX_SAFE_INTEGER,xp:12345
  }])assert.deepEqual(normalize(raw,today),empty)
  const polluted=JSON.parse('{"__proto__":true,"toString":true,"xp":9999}')
  assert.deepEqual(normalize({done:polluted,first:polluted},today),empty)
  const valid=normalize({done:{[lesson]:true},days:[-1,today+3,'2',2.3,today],day:today+3,streak:12},today)
  assert.deepEqual(valid.days,[today])
  assert.equal(valid.streak,1)
  assert.equal(summary(valid,today).xp,10)
  const full=normalize({done:{[lesson]:true},days:Array.from({length:900},(_,i)=>today-i)},today)
  assert.equal(full.days.length,366)
  assert.equal(full.day,today)
  assert.deepEqual(normalize(full,today),full)
})

test('all completed exercises fit in the sync budget including a year of activity',()=>{
  const all=[...tracks.Learn,...tracks.Train].map(q=>q.title)
  const done=Object.fromEntries(all.map(k=>[k,true]))
  const firstAttemptTimes=Object.fromEntries(all.map(k=>[k,today*86400000]))
  const normalized=normalize({first:done,done,firstAttemptTimes,day:today,streak:366},today)
  assert.equal(summary(normalized,today).xp,400)
  assert.ok(Buffer.byteLength(JSON.stringify(normalized))<5000)
})

test('a continuous streak can outlive the retained calendar window',()=>{
  const old={done:{[lesson]:true},day:today-1,streak:600}
  const merged=merge(old,attempt(puzzle,true,100),today)
  assert.equal(merged.streak,601)
  assert.equal(merged.days.length,366)
  assert.deepEqual(normalize(merged,today),merged)
})
