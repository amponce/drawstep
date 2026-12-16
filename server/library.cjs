'use strict'
const {validate}=require('./library-validate.cjs')

const keyOk=k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k)
const limit=256*1024
const check=(ok,message='Invalid library update.')=>{if(!ok)throw new Error(message)}

// Called inside the authenticated account transaction. The increasing sequence
// is a download cursor, never a device clock or an authorization credential.
function library(db){
 db.exec(`
  CREATE TABLE IF NOT EXISTS library(
   seq INTEGER PRIMARY KEY AUTOINCREMENT,
   owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   kind TEXT NOT NULL, item TEXT NOT NULL, rev TEXT NOT NULL,
   stamp INTEGER NOT NULL, content TEXT NOT NULL, variants TEXT NOT NULL,
   UNIQUE(owner,kind,item)
  );
  CREATE INDEX IF NOT EXISTS library_updates ON library(owner,seq);
  CREATE INDEX IF NOT EXISTS library_history ON library(owner,kind,stamp,item);
  CREATE TABLE IF NOT EXISTS library_receipts(
   receipt INTEGER PRIMARY KEY AUTOINCREMENT,
   owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   rev TEXT NOT NULL, UNIQUE(owner,rev)
  );`)
 const head=db.prepare('SELECT COALESCE(MAX(seq),0) AS seq FROM library WHERE owner=?')
 const find=db.prepare('SELECT * FROM library WHERE owner=? AND kind=? AND item=?')
 const processed=db.prepare('SELECT 1 FROM library_receipts WHERE owner=? AND rev=?')
 const receipt=db.prepare('INSERT INTO library_receipts(owner,rev) VALUES(?,?)')
 const insert=db.prepare(`INSERT OR REPLACE INTO library(owner,kind,item,rev,stamp,content,variants) VALUES(?,?,?,?,?,?,?)`)
 const changed=db.prepare('SELECT * FROM library WHERE owner=? AND seq>? ORDER BY seq')
 function write(owner,entry){
  check(entry&&keyOk(entry.key)&&keyOk(entry.rev)&&(entry.base===null||keyOk(entry.base)))
  const {kind,rev,base}=entry
  check(kind==='session'||kind==='deck')
  if(processed.get(owner,rev))return
  let key=entry.key
  const old=find.get(owner,kind,key)
  const value=validate(kind,entry.value)
  const variants=old?JSON.parse(old.variants):[]
  const stale=old&&old.rev!==base
  const prior=old&&JSON.parse(old.content)
  // Session contents are immutable after completion. Only the note can change.
  if(old&&kind==='session'){
   if(value.mode===3&&!base)return // Reconnecting to a completed duel must never clear a saved note.
   if((value.note||'')===(prior.note||''))return
   if(stale&&prior.note&&!variants.includes(prior.note)){
    check(variants.length<12,'Too many conflicting notes. Review this session on the other device.')
    variants.push(prior.note)
   }
  }
  let content=JSON.stringify(prior&&kind==='session'?{...prior,note:value.note||''}:value)
  if(old&&old.content===content)return
  let conflict
  if(stale&&kind==='deck'){
   // Never silently discard a different edit made on another device.
   check(!find.get(owner,kind,rev))
   key=rev
   value.name=value.name.slice(0,68)+' (conflict)'
   content=JSON.stringify(value)
   conflict='deck'
  }else if(stale)conflict='session'
  const stamp=kind==='deck'?(old&&key===entry.key?old.stamp:Date.now()):(prior||value).at
  check(Buffer.byteLength(content)<=limit,'This library item exceeds 256 KB.')
  insert.run(owner,kind,key,rev,stamp,content,JSON.stringify(variants))
  receipt.run(owner,rev)
  return conflict
 }
 function exchange(owner,{since=0,writes=[]}){
  check(Number.isSafeInteger(since)&&since>=0&&since<=head.get(owner).seq)
  check(Array.isArray(writes)&&writes.length<=40)
  const conflicts=writes.map(item=>write(owner,item)).filter(Boolean)
  if(writes.length){
   db.prepare(`DELETE FROM library WHERE seq IN (
    SELECT seq FROM library WHERE owner=? AND kind='session' ORDER BY stamp DESC,item DESC LIMIT -1 OFFSET 120)`).run(owner)
   db.prepare(`DELETE FROM library_receipts WHERE receipt IN (
    SELECT receipt FROM library_receipts WHERE owner=? ORDER BY receipt DESC LIMIT -1 OFFSET 1024)`).run(owner)
   const {total}=db.prepare('SELECT SUM(length(CAST(content AS BLOB))+length(CAST(variants AS BLOB))) AS total FROM library WHERE owner=?').get(owner)
   check(total<=4*1024*1024,'Library storage is full. Your latest edits remain on this device.')
  }
  const rows=[]
  let size=0,cursor=since,more=false
  for(const row of changed.iterate(owner,since)){
   const bytes=Buffer.byteLength(row.content)+Buffer.byteLength(row.variants)
   if(rows.length&&(size+bytes>limit||rows.length>=100)){more=true;break}
   size+=bytes
   rows.push({key:row.item,kind:row.kind,rev:row.rev,stamp:row.stamp,
    value:JSON.parse(row.content),variants:JSON.parse(row.variants)})
   cursor=row.seq
  }
  return {rows,cursor,more,conflicts}
 }
 function erase(owner){
  db.prepare('DELETE FROM library WHERE owner=?').run(owner)
  db.prepare('DELETE FROM library_receipts WHERE owner=?').run(owner)
 }
 return {exchange,erase,revision:owner=>head.get(owner).seq}
}
module.exports={library}
