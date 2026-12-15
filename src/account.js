// Session identity comes exclusively from the HttpOnly cookie. Local drafts
// and pending writes are scoped to the verified account ID.
const Account=(()=>{
 const client={enabled:Online.enabled,user:null,busy:false,status:'Guest',restoring:false,init,run,report,expired,duel,statsFromDuel,changed}
 let progress=null,work=Promise.resolve(),retry,version=0
 const guest=()=>Progress.normalize(get('academy-v1',null),Academy.day())
 const pending=id=>'progress-pending:'+id
 const remove=k=>{try{localStorage.removeItem('drawstep.'+k)}catch{}}
 const openMatch=()=>Online.state&&Online.state.status!=='done'
 const raw=async payload=>{
  let response,data
  try{
   response=await fetch('/account',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-Drawstep':'1'},body:JSON.stringify(payload),
    signal:AbortSignal.timeout(20000)})
   data=await response.json()
  }catch{throw new Error('Can’t reach Drawstep. Check your connection and try again.')}
  if(!response.ok){
   if(payload.id&&payload.id===client.user?.id&&(response.status===401||data.error?.includes('another tab')))expired()
   throw Object.assign(new Error(data.error||'Account request failed. Please try again.'),{status:response.status})
  }
  return data
 }
 function status(message){
  if(message==='Synced')message=Library.issue()||message
  client.status=message
  const label=document.getElementById('profileStatus')
  if(label)label.textContent=message
  for(const item of document.querySelectorAll('[data-library-status]'))item.textContent=message
 }
 function refresh(){
  if(tab!=='Tournament')render()
  else header()
 }
 function forget(erase=false){
  clearTimeout(retry)
  version++
  progress=null
  client.user=null
  Library.switchTo(null,erase)
  remove('signed-in')
  Academy.restore(guest(),true)
  status('Guest')
  Online.reset()
  refresh()
 }
 function expired(){
  if(!client.user)return
  if(panel.querySelector('.player-panel'))close()
  forget()
  toast('Session ended. Sign in to resume syncing.')
 }
 function statsFromDuel(profile){
  if(!client.user||!profile)return
  for(const k of ['rating','wins','losses','draws'])client.user[k]=profile[k]
 }
 function duel(move){
  return raw({op:'duel',id:client.user.id,move})
 }
 function schedule(delay){
  clearTimeout(retry)
  if(client.user)retry=setTimeout(()=>run('sync').catch(()=>{}),delay)
 }
 function changed(){
  status('Saving…')
  schedule(80)
 }
 function report(value){
  if(!client.user){
   save('academy-v1',value)
   return
  }
  progress=Progress.merge(progress,value,Academy.day())
  progress=Progress.merge(progress,get(pending(client.user.id),null),Academy.day())
  save(pending(client.user.id),progress)
  version++
  status('Saving…')
  schedule(80)
 }
 function restore(data,copyLibrary=false){
  const id=data.user.id
  const cached=get(pending(id),null)
  client.user=data.user
  progress=Progress.merge(data.progress,cached,Academy.day())
  version++
  save('signed-in',id)
  Library.switchTo(id)
  if(copyLibrary)Library.copyGuest()
  Academy.restore(progress,true)
  Online.reset(data.hasRoom)
  refresh()
  const load=cached||Library.needs(data.libraryRevision)
  status(load?'Syncing…':'Synced')
  if(load)schedule(0)
 }
 async function sync(importGuest=false){
  const id=client.user.id
  const local=importGuest?guest():null
  const previous=version
  const before=JSON.stringify(progress)
  const profile=JSON.stringify(client.user)
  status('Syncing…')
  let data
  try{
   const outstanding=Progress.merge(progress,get(pending(id),null),Academy.day())
   data=await raw({op:'sync',id,progress:importGuest?Progress.merge(outstanding,local,Academy.day()):outstanding})
   await Library.sync(raw,data.libraryRevision)
  }catch(error){
   if(client.user?.id===id){status('Sync pending · retrying');schedule(15000)}
   throw error
  }
  if(client.user?.id!==id)return
  client.user=data.user
  if(importGuest&&JSON.stringify(guest())===JSON.stringify(local))remove('academy-v1')
  progress=Progress.merge(data.progress,progress,Academy.day())
  progress=Progress.merge(progress,get(pending(id),null),Academy.day())
  const dirty=previous!==version||JSON.stringify(progress)!==JSON.stringify(Progress.normalize(data.progress,Academy.day()))
  if(!dirty)remove(pending(id))
  else{save(pending(id),progress);schedule(200)}
  Academy.restore(progress,false)
  if(!Online.state)Online.profile=client.user
  if(before!==JSON.stringify(progress)||profile!==JSON.stringify(client.user))refresh()
  status(dirty?'Saving…':'Synced')
  return data
 }
 async function perform(op,fields){
  if(op==='session'){
   const data=await raw({op})
   if(data.user)restore(data)
   else if(client.user)expired()
   else{remove('signed-in');Online.reset()}
   return
  }
  const current=client.user
  if(['login','register','recover'].includes(op)){
   if(current)throw new Error('You are already signed in.')
   if(openMatch()||Online.busy)throw new Error('Finish your current duel or leave the lobby first.')
   const payload={op,...fields}
   if(fields.importGuest){
    payload.progress=guest()
    if(op==='register')payload.guestKey=get('player-key','')
   }
   const result=await raw(payload)
   if(fields.importGuest&&JSON.stringify(guest())===JSON.stringify(payload.progress))remove('academy-v1')
   if(payload.guestKey){
    for(const key of ['player-key','duel-profile','active-room','arenaName'])remove(key)
   }
   restore(result,fields.copyLibrary)
   return result
  }
  if(!current)throw new Error('Please sign in again.')
  if(op==='copyLibrary'){
   Library.copyGuest()
   return sync()
  }
  if(op==='sync'||op==='merge')return sync(op==='merge')
  if(op==='logout'&&(get(pending(current.id),null)||Library.pending())){
   try{await sync()}catch(error){if(client.user?.id!==current.id)throw error}
  }
  const data=await raw({...fields,op,id:current.id})
  if(op==='delete'||op==='logout'){
   if(op==='delete')remove(pending(current.id))
   forget(op==='delete')
  }else{
   client.user=data.user
   if(op==='update')Online.reset(data.hasRoom)
   refresh()
  }
  return data
 }
 function run(op,fields={}){
  if(!client.enabled)return Promise.reject(new Error('Open Drawstep online to sign in.'))
  const owner=client.user?.id
  const job=work.then(async()=>{
   if(op!=='session'&&owner!==client.user?.id)throw new Error('Player changed. Please try again.')
   client.busy=true
   try{return await perform(op,fields)}finally{client.busy=false}
  })
  work=job.catch(()=>{})
  return job
 }
 function init(){
  if(!client.enabled)return
  const reloadSession=()=>{
   if(client.restoring)return
   client.restoring=true
   run('session').catch(()=>{
    Online.reset()
    toast('Could not restore your profile. You can still play as a guest.')
   }).finally(()=>{client.restoring=false})
  }
  const resume=()=>{
   if(client.user)schedule(0)
   else if(get('signed-in',null))reloadSession()
  }
  resume()
  window.addEventListener('online',resume)
  window.addEventListener('storage',event=>{
   if(event.key==='drawstep.signed-in'&&get('signed-in',null)!==(client.user?.id||null)){
    if(panel.querySelector('.player-panel'))close()
    reloadSession()
   }
  })
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden)resume()
  })
  setInterval(()=>{if(!document.hidden&&client.user&&!client.busy&&!panel.open)schedule(0)},60000)
 }
 return client
})()
