// Keep the authenticated collection in memory. Persist only pending writes,
// one per revision, so tabs never clear another device's unsent changes.
const Library=(()=>{
 let owner=null,cursor=0,remote=new Map(),outbox=new Map(),selection=0
 const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 const valid=k=>typeof k==='string'&&/^[0-9a-f]{32}$/.test(k)
 const prefix=()=> 'library-pending:'+owner+':'
 const scoped=name=>owner?name+':'+owner:name
 const byTime=(a,b)=>b.at-a.at||b._key.localeCompare(a._key)
 const data=({_key,_rev,_stamp,_variants,...value})=>value
 const remove=name=>{try{localStorage.removeItem('drawstep.'+name)}catch{}}
 function guest(name){
  const values=get(name,[])
  let changed=false
  for(const row of values){
   if(!valid(row._key)||!valid(row._rev)){
    row._key=key();row._rev=key()
    changed=true
   }
  }
  if(changed)save(name,values)
  return values
 }
 function scan(){
  if(!owner)return
  try{
   const pattern='drawstep.'+prefix()
   for(const k of Object.keys(localStorage)){
    if(!k.startsWith(pattern))continue
    const row=get(k.slice(9),null)
    if(row&&valid(row.rev)&&k===pattern+row.rev)outbox.set(row.rev,row)
   }
  }catch{}
  // localStorage enumeration is unordered. Send a newly created session
  // before an offline note that refers to its revision, even after a reload.
  const ordered=new Map()
  for(const item of outbox.values()){
   const chain=[],seen=new Set()
   let cursor=item
   while(cursor&&!seen.has(cursor.rev)&&!ordered.has(cursor.rev)){
    seen.add(cursor.rev)
    chain.push(cursor)
    cursor=outbox.get(cursor.base)
   }
   for(const change of chain.reverse())ordered.set(change.rev,change)
  }
  outbox=ordered
 }
 const pending=()=>[...outbox.values()].some(item=>!item.issue)
 function issue(){
  const item=[...outbox.values()].find(entry=>entry.issue)
  return item?'Device only · '+(item.value.name||item.value.deck)+'. '+item.issue:''
 }
 function queue(entry){
  const rejected=outbox.get(entry.base)
  if(rejected?.issue){
   entry.base=rejected.base
   outbox.delete(rejected.rev)
   remove(prefix()+rejected.rev)
  }
  outbox.set(entry.rev,entry)
  save(prefix()+entry.rev,entry)
 }
 function present(){
  const entries=new Map(remote)
  for(const row of outbox.values())entries.set(row.kind+row.key,row)
  const decks=[],sessions=[]
  for(const item of entries.values()){
   const row={...item.value,_key:item.key,_rev:item.rev,_stamp:item.stamp,_variants:item.variants||[]}
   if(item.kind==='deck')decks.push(row)
   else sessions.push(row)
  }
  decks.sort((a,b)=>a._stamp-b._stamp||a._key.localeCompare(b._key))
  lists=[...Decks.samples,...decks]
  selected=typeof selection==='number'?selection:Math.max(0,lists.findIndex(d=>d._key===selection))
  historyRows=sessions.sort(byTime).slice(0,120)
 }
 function switchTo(id,erase=false){
  if(owner===id)return
  if(erase&&owner){
   scan()
   for(const rev of outbox.keys())remove(prefix()+rev)
   remove(scoped('selected'));remove(scoped('current'))
  }
  const publicTour=tab==='Report'&&MatchReport.isExample()&&panel.open&&panel.querySelector('#walkthrough')
  if(!publicTour&&panel.open&&!panel.querySelector('.player-panel,.mentor-demo,.ability-guide'))close()
  owner=id
  cursor=0;remote.clear();outbox.clear()
  undo=edit=editSource=noteSource=null
  Replay.reset()
  if(!publicTour){
   MatchReport.reset()
   if(tab==='Report')tab='History'
  }
  selection=get(scoped('selected'),0)
  if(id){scan();present()}
  else{
   lists=[...Decks.samples,...guest('custom')]
   selected=lists[selection]?selection:0
   historyRows=guest('history')
  }
  s=get(scoped('current'),null)
  if(!s)fresh(0,true)
 }
 function select(i){
  selection=owner?lists[i]._key||i:i
  save(scoped('selected'),selection)
 }
 function change(kind,value,previous){
  const stamp=previous?._stamp||Date.now()
  const entry={kind,key:previous?._key||key(),rev:key(),base:previous?._rev||null,
   value:data(value),stamp,variants:previous?._variants||[]}
  if(!owner){
   const row={...entry.value,_key:entry.key,_rev:entry.rev}
   if(kind==='session'){
    historyRows=[row,...historyRows.filter(r=>r._key!==entry.key)].sort(byTime).slice(0,120)
    save('history',historyRows)
   }else{
    const index=lists.findIndex(r=>r._key===entry.key)
    if(index<0)lists.push(row)
    else lists[index]=row
    save('custom',lists.slice(3))
   }
  }else{
   queue(entry)
   present()
   Account.changed()
  }
  return entry.key
 }
 function importAvailable(){
  const decks=get('custom',[]).length,sessions=get('history',[]).length
  return {decks,sessions,total:decks+sessions}
 }
 function copyGuest(){
  for(const [kind,items] of [['deck',guest('custom')],['session',guest('history')]]){
   for(const item of items){
    queue({kind,key:item._key,rev:item._rev,base:null,stamp:Date.now(),value:data(item)})
   }
  }
  present()
 }
 function batch(max){
  const writes=[]
  let size=0
  for(const item of outbox.values()){
   if(item.issue)continue
   const {key,rev,kind,base,value}=item
   const entry={key,rev,kind,base,value}
   const bytes=new TextEncoder().encode(JSON.stringify(entry)).length
   if(writes.length&&(size+bytes>320*1024||writes.length===max))break
   writes.push(entry)
   size+=bytes
  }
  return writes
 }
 async function sync(raw,revision){
  const id=owner
  if(!id)return
  scan()
  if(!pending()&&revision===cursor)return
  let more=true,conflict=false,max=40
  while(more||pending()){
   const writes=batch(max)
   let result
   try{
    result=await raw({op:'library',id,since:cursor,writes})
   }catch(error){
    if(owner!==id||!writes.length||![400,413].includes(error.status))throw error
    // Split rejected batches until a single bad item is isolated. Retain it
    // on this device without blocking downloads, other saves or logout.
    if(writes.length>1){max=Math.ceil(writes.length/2);continue}
    const rejected=outbox.get(writes[0].rev)
    rejected.issue=error.message
    save(prefix()+rejected.rev,rejected)
    toast(issue())
    max=40
    continue
   }
   if(id!==owner)return
   for(const entry of writes){
    outbox.delete(entry.rev)
    remove(prefix()+entry.rev)
   }
   for(const row of result.rows)remote.set(row.kind+row.key,row)
   cursor=result.cursor
   more=result.more
   if(result.conflicts.length)conflict=true
  }
  present()
  if(conflict)toast('Both edits were saved. Look for a conflict copy or another note version.')
  if(tab==='History'||tab==='My decks'||tab==='Practice'&&s.done)render()
  const count=$('libraryCount')
  if(count)count.textContent=counts()
 }
 function banner(){
  if(!owner)return ''
  const copy=importAvailable().total?btn('profile-library','Copy browser saves','player-link'):''
  return '<div class="library-banner"><span>'+icon('deck',15)+' '+esc(Account.user.name)+' · <span data-library-status>'+esc(Account.status)+'</span></span>'+copy+'</div>'
 }
 function counts(){
  const decks=lists.length-3,n=historyRows.length
  return decks+' deck'+(decks===1?'':'s')+' · '+n+' session'+(n===1?'':'s')
 }
 return {guest,banner,scoped,select,switchTo,change,sync,copyGuest,counts,importAvailable,
  needs:rev=>rev!==cursor||pending(),pending,issue}
})()
