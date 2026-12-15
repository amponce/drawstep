'use strict'
const {createHash, randomBytes, scrypt, timingSafeEqual}=require('node:crypto')
const {promisify}=require('node:util')
const {library}=require('./library.cjs')
const Progress=require('../src/progress.js')
const derive=promisify(scrypt)
const hash=value=>createHash('sha256').update(value).digest('hex')
const random=size=>randomBytes(size).toString('hex')
const matches=(a,b)=>timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))
const lifetime=30*86400
class AccountError extends Error{
 constructor(status,message){super(message);this.status=status}
}
function check(condition,message,status=400){
 if(!condition)throw new AccountError(status,message)
}
function validatePassword(value){
 check(typeof value==='string'&&[...value].length>=15&&value.length<=128&&value.trim().length>0,'Choose a password of 15–128 characters.')
}
function identity(input){
 const name=typeof input.name==='string'?input.name.trim():''
 const avatar=input.avatar??3
 check(/^[\p{L}\p{N} _.-]{2,20}$/u.test(name),'Choose a display name with 2–20 letters, numbers, spaces, periods, underscores or hyphens.')
 check(Number.isInteger(avatar)&&avatar>=0&&avatar<16,'Choose a profile picture.')
 return {name,avatar}
}
function accounts(db,clock,duel){
 db.exec(`CREATE TABLE IF NOT EXISTS accounts(
   id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL COLLATE NOCASE,
   avatar INTEGER NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL,
   recovery TEXT NOT NULL, progress TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(
   digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   expires INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner);`)
 const saved=library(db)
 const query=sql=>db.prepare(sql)
 const attempts=new Map()
 let running=0
 const session=token=>token&&query('SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.owner WHERE s.digest=? AND s.expires>?').get(hash(token),clock())
 function limit(key,max){
  let item=attempts.get(key)
  if(!item||item.until<=clock()){
   check(attempts.size<12000,'Try again later.',429)
   item={until:clock()+600000,count:0}
   attempts.set(key,item)
  }
  check(++item.count<=max,'Too many attempts. Try again in 10 minutes.',429)
 }
 async function verifier(password,salt){
  // Two simultaneous 32 MiB jobs leave room for SQLite and duels on the small host.
  check(running<2,'Sign-in is busy. Please retry in a moment.',503)
  running++
  try{
   const bytes=await derive(password,salt,32,{N:32768,r:8,p:3,maxmem:48*1024*1024})
   return bytes.toString('hex')
  }finally{running--}
 }
 function atomic(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 const account=id=>query('SELECT * FROM accounts WHERE id=?').get(id)
 const player=id=>query('SELECT name,rating,wins,losses,draws,room FROM people WHERE id=?').get(id)
 const currentDay=()=>Math.floor(clock()/86400000)
 function data(row){
  const {room,...profile}=player(row.id)
  return {user:{id:row.id,username:row.username,avatar:row.avatar,...profile},progress:JSON.parse(row.progress),hasRoom:!!room,libraryRevision:saved.revision(row.id)}
 }
 function issue(id,oldToken,recovery){
  if(oldToken)query('DELETE FROM sessions WHERE digest=?').run(hash(oldToken))
  query('DELETE FROM sessions WHERE digest IN (SELECT digest FROM sessions WHERE owner=? ORDER BY expires DESC LIMIT -1 OFFSET 9)').run(id)
  const token=random(32)
  query('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,clock()+lifetime*1000)
  const body=data(account(id))
  if(recovery)body.recovery=recovery.match(/.{4}/g).join('-')
  return {token,body}
 }
 function merge(id,local){
  const before=account(id).progress
  const after=JSON.stringify(Progress.merge(JSON.parse(before),local,currentDay()))
  if(before!==after)query('UPDATE accounts SET progress=? WHERE id=?').run(after,id)
 }
 function idle(id){
  const m=query('SELECT status FROM matches WHERE code=(SELECT room FROM people WHERE id=?)').get(id)
  check(!m||m.status==='done','Finish your duel or leave the lobby first.',409)
 }
 function requireCurrent(token,id){
  const row=session(token)
  check(row,'Please sign in again.',401)
  check(row.id===id,'Your player changed in another tab. Reload to continue.',409)
  return row
 }
 async function request(token,input,ip){
  const {op,password}=input
  if(op==='session'){
   const row=session(token)
   return {body:row?data(row):{user:null}}
  }
  if(['login','register','recover'].includes(op)){
   limit('ip:'+ip,40)
   const username=typeof input.username==='string'?input.username.trim().toLowerCase():''
   check(/^[a-z0-9_]{3,24}$/.test(username),'Use 3–24 letters, numbers or underscores for your username.')
   validatePassword(password)
   if(op==='register'){
    const {name,avatar}=identity(input)
    const salt=random(16),recovery=random(16),id='u_'+random(16)
    const digest=await verifier(password,salt)
    return atomic(()=>{
     check(!query('SELECT 1 FROM accounts WHERE username=?').get(username),'That username is already in use.',409)
     const progress=Progress.normalize(input.progress,currentDay())
     query('INSERT INTO accounts VALUES(?,?,?,?,?,?,?,?)').run(id,username,avatar,salt,digest,hash(recovery),JSON.stringify(progress),clock())
     const guest=typeof input.guestKey==='string'&&/^[0-9a-f]{64}$/.test(input.guestKey)?hash(input.guestKey):null
     if(guest&&player(guest)){
      idle(guest)
      // Transfer the seat, not a client-provided rating. The old guest key loses access.
      query('UPDATE people SET id=?,name=?,room=NULL,seen=? WHERE id=?').run(id,name,clock(),guest)
      query('UPDATE matches SET one=? WHERE one=?').run(id,guest)
      query('UPDATE matches SET two=? WHERE two=?').run(id,guest)
     }else query('INSERT INTO people(id,name,seen) VALUES(?,?,?)').run(id,name,clock())
     return issue(id,token,recovery)
    })
   }
   limit('user:'+username,12)
   const found=query('SELECT * FROM accounts WHERE username=?').get(username)
   if(op==='login'){
    const digest=await verifier(password,found?.salt||random(16))
    check(found&&matches(digest,found.verifier)&&account(found.id)?.verifier===found.verifier,'Incorrect username or password.',401)
    return atomic(()=>{
     if(input.progress)merge(found.id,input.progress)
     return issue(found.id,token)
    })
   }
   const code=typeof input.code==='string'?input.code.replace(/[\s-]/g,'').toLowerCase():''
   check(found&&matches(hash(code),found.recovery),'Incorrect username or recovery code.',401)
   return replace(found,password,token,true)
  }
  const row=requireCurrent(token,input.id)
  const id=row.id
  if(op==='logout'){
   query('DELETE FROM sessions WHERE digest=?').run(hash(token))
   return {token:null,body:{user:null}}
  }
  if(op==='library'){
   try{return {body:atomic(()=>saved.exchange(id,input))}}
   catch(error){
    if(error.code||error instanceof TypeError||error instanceof SyntaxError)throw error
    throw new AccountError(400,error.message)
   }
  }
  if(op==='sync'){
   if(input.progress)merge(id,input.progress)
   return {body:data(account(id))}
  }
  if(op==='update'){
   const {name,avatar}=identity(input)
   return atomic(()=>{
    query('UPDATE people SET name=? WHERE id=?').run(name,id)
    query('UPDATE accounts SET avatar=? WHERE id=?').run(avatar,id)
    return {body:data(account(id))}
   })
  }
  if(op==='duel'){
   check(input.move&&typeof input.move.op==='string','Invalid duel command.')
   const move={...input.move,name:player(id).name}
   return {body:atomic(()=>duel(id,move))}
  }
  check(op==='change'||op==='delete','Unknown account action.')
  limit('manage:'+id,10)
  validatePassword(password)
  const digest=await verifier(password,row.salt)
  check(matches(digest,row.verifier),'Incorrect current password.',403)
  requireCurrent(token,id)
  if(op==='change'){
   validatePassword(input.newPassword)
   return replace(row,input.newPassword,token,false)
  }
  return atomic(()=>{
   idle(id)
   query('DELETE FROM sessions WHERE owner=?').run(id)
   saved.erase(id)
   query('DELETE FROM accounts WHERE id=?').run(id)
   // An opponent can still finish reviewing an anonymous result for 24 hours.
   if(query('SELECT 1 FROM matches WHERE one=? OR two=?').get(id,id)){
    query("UPDATE people SET name='Deleted player',rating=1200,wins=0,losses=0,draws=0,room=NULL,seen=0 WHERE id=?").run(id)
   }else query('DELETE FROM people WHERE id=?').run(id)
   return {token:null,body:{user:null}}
  })
 }
 async function replace(row,password,token,reset){
  const salt=random(16),digest=await verifier(password,salt)
  if(!reset)requireCurrent(token,row.id)
  const recovery=reset?random(16):null
  return atomic(()=>{
   const changed=query('UPDATE accounts SET salt=?,verifier=?,recovery=? WHERE id=? AND verifier=? AND recovery=?')
    .run(salt,digest,recovery?hash(recovery):row.recovery,row.id,row.verifier,row.recovery)
   check(changed.changes===1,'Account changed. Please try again.',409)
   query('DELETE FROM sessions WHERE owner=?').run(row.id)
   return issue(row.id,token,recovery)
  })
 }
 function cleanup(){
  query('DELETE FROM sessions WHERE expires<=?').run(clock())
  for(const [id,item] of attempts)if(item.until<=clock())attempts.delete(id)
 }
 return {request,cleanup}
}
module.exports={accounts,lifetime,AccountError}
