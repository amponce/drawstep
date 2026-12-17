'use strict'
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,createHash}=require('node:crypto')
const {accounts}=require('./accounts.cjs')
const Duel=require('../src/duel.js')
const check=(ok,message)=>{if(!ok) throw new Error(message)}
const personal=p=>({name:p.name,rating:p.rating,wins:p.wins,losses:p.losses,draws:p.draws})
const idleLimit=10*60*1000

// One synchronous transaction per request. Only projections of the match leave this process.
function lobby(path=':memory:',clock=Date.now){
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA max_page_count=131072;
 CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, rating INTEGER DEFAULT 1200,
  wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, draws INTEGER DEFAULT 0, room TEXT, seen INTEGER
 );
 CREATE TABLE IF NOT EXISTS matches (
  code TEXT PRIMARY KEY, status TEXT, ranked INTEGER, one TEXT, two TEXT,
  deck INTEGER, state TEXT, delta INTEGER, updated INTEGER
 );
 CREATE INDEX IF NOT EXISTS queue ON matches(status,updated);`)
 const query=text=>db.prepare(text)
 const person=id=>query('SELECT * FROM people WHERE id=?').get(id)
 const match=code=>code&&query('SELECT * FROM matches WHERE code=?').get(code)
 const roomFor=(id,room)=>query('UPDATE people SET room=? WHERE id=?').run(room,id)
 function settle(row,state,now){
  let delta=null
  if(row.ranked){
   const a=person(row.one),b=person(row.two)
   const result=state.winner==null?.5:state.winner===0?1:0
   delta=Math.round(24*(result-1/(1+10**((b.rating-a.rating)/400))))
   const update=query('UPDATE people SET rating=rating+?,wins=wins+?,losses=losses+?,draws=draws+? WHERE id=?')
   for(const [id,change,score] of [[a.id,delta,result],[b.id,-delta,1-result]]){
    update.run(change,+(score===1),+(score===0),+(score===.5),id)
   }
  }
  query("UPDATE matches SET status='done',state=?,delta=?,updated=? WHERE code=?").run(JSON.stringify(state),delta,now,row.code)
 }
 function transition(row,seat,action,now,idle=false){
  const next=Duel.act(JSON.parse(row.state),seat,action,idle)
  if(next.phase==='done')settle(row,next,now)
  else query('UPDATE matches SET state=?,updated=? WHERE code=?').run(JSON.stringify(next),now,row.code)
 }
 function run(id,msg){
  const now=clock()
  let me=person(id)
  const starting=['create','join','rank'].includes(msg.op)
  if(starting){
   check(typeof msg.name==='string'&&/^[\p{L}\p{N} _.-]{2,20}$/u.test(msg.name.trim()),'Use 2–20 letters, numbers, spaces, periods, underscores or hyphens.')
   check([0,1,2].includes(msg.deck),'Choose a practice deck.')
   if(!me){
    query('INSERT INTO people(id,name,seen) VALUES(?,?,?)').run(id,msg.name.trim(),now)
    me=person(id)
   }
  }
  if(!me){check(msg.op==='sync','No active player.');return {state:null,profile:null}}
  let row=match(me.room)
  if(row&&row.status==='playing'&&now-row.updated>=idleLimit){
   const current=JSON.parse(row.state)
   transition(row,current.actor,{type:'concede'},now,true)
   row=match(me.room)
  }
  if(row&&((row.status==='queued'&&now-me.seen>30000)||(row.status==='waiting'&&now-row.updated>3600000))){
   query('DELETE FROM matches WHERE code=?').run(row.code)
   roomFor(id,null);row=null
  }
  if(now-me.seen>=8000||starting)query('UPDATE people SET seen=? WHERE id=?').run(now,id)
  if(starting){
   check(!row||row.status==='done','Finish or leave your current room first.')
   query('UPDATE people SET name=? WHERE id=?').run(msg.name.trim(),id)
   let waiting
   if(msg.op==='join'){
    check(typeof msg.room==='string'&&/^[A-F0-9]{12}$/.test(msg.room),'Enter a valid room code.')
    waiting=match(msg.room)
    check(waiting?.status==='waiting'&&waiting.one!==id&&now-waiting.updated<3600000,'Room unavailable, expired or already full.')
   }
   if(msg.op==='rank'){
    waiting=query(`SELECT matches.* FROM matches JOIN people ON people.id=matches.one
     WHERE matches.status='queued' AND people.seen>? AND people.room=matches.code
     ORDER BY abs(people.rating-?),matches.updated LIMIT 1`).get(now-30000,me.rating)
   }
   if(waiting){
    const state=Duel.start({decks:[waiting.deck,msg.deck]})
    query("UPDATE matches SET status='playing',two=?,state=?,updated=? WHERE code=?").run(id,JSON.stringify(state),now,waiting.code)
    roomFor(id,waiting.code)
   }else{
    const code=randomBytes(6).toString('hex').toUpperCase()
    const rank=msg.op==='rank'
    query('INSERT INTO matches(code,status,ranked,one,deck,updated) VALUES(?,?,?,?,?,?)').run(code,rank?'queued':'waiting',+rank,id,msg.deck,now)
    roomFor(id,code)
   }
  }else if(msg.op==='leave'){
   check(row&&row.code===msg.room,'Room has changed.')
   check(row.status!=='playing','Concede before leaving an active game.')
   if(row.status!=='done')query('DELETE FROM matches WHERE code=?').run(row.code)
   roomFor(id,null)
  }else if(msg.op==='act'){
   check(row&&row.status==='playing'&&row.code===msg.room,'This game is no longer active.')
   check(JSON.parse(row.state).version===msg.version,'Position changed. Review the latest turn.')
   check(msg.action&&typeof msg.action.type==='string','Missing action.')
   transition(row,row.one===id?0:1,msg.action,now)
  }else check(msg.op==='sync','Unknown command.')
  me=person(id)
  row=match(me.room)
  if(!row)return {profile:personal(me),state:null}
  const seat=row.one===id?0:1
  check(row.one===id||row.two===id,'Room unavailable.')
  const state=row.state?JSON.parse(row.state):null
  const revision=[row.code,row.status,state?.version].join(':')
  if(msg.op==='sync'&&msg.revision===revision)return {unchanged:true}
  return {profile:personal(me),revision,state:{
   status:row.status,room:row.code,ranked:!!row.ranked,seat,
   view:state?Duel.view(state,seat):null,players:[personal(person(row.one)),row.two?personal(person(row.two)):null],
   delta:row.delta===null?null:(seat?-row.delta:row.delta),deck:row.deck
  }}
 }
 function request(key,msg){
  check(typeof key==='string'&&/^[0-9a-f]{64}$/.test(key),'Missing session.')
  const id=createHash('sha256').update(key).digest('hex')
  db.exec('BEGIN IMMEDIATE')
  try{
   const data=run(id,msg)
   db.exec('COMMIT')
   return data
  }catch(error){db.exec('ROLLBACK');throw error}
 }
 const users=accounts(db,clock,run)
 function cleanup(){
  users.cleanup()
  const now=clock()
  for(const row of query("SELECT * FROM matches WHERE status='playing' AND updated<=?").all(now-idleLimit)){
   transition(row,JSON.parse(row.state).actor,{type:'concede'},now,true)
  }
  query("DELETE FROM matches WHERE (status='done' AND updated<?) OR (status='waiting' AND updated<?) OR (status='queued' AND one IN (SELECT id FROM people WHERE seen<?))").run(now-86400000,now-3600000,now-30000)
  query('DELETE FROM people WHERE seen<? AND id NOT IN (SELECT id FROM accounts) AND id NOT IN (SELECT one FROM matches UNION SELECT two FROM matches WHERE two IS NOT NULL)').run(now-90*86400000)
 }
 return {request,account:users.request,cleanup,close:()=>db.close()}
}
module.exports={lobby}
