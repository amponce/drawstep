const Online=(()=>{
 const local=['localhost','127.0.0.1'].includes(location.hostname)
 const enabled=location.protocol!=='file:'&&(local||location.origin==='https://drawstep-umber.vercel.app')
 const base=local?'':'https://drawstep-duels.fly.dev'
 let key,revision='',timer,revisionId=0,failures=0
 const invite=()=>location.hash.match(/^#room=([A-F0-9]{12})$/i)?.[1].toUpperCase()||''
 const client={enabled,state:null,invite:invite(),profile:null,busy:false,
  create:(name,deck)=>request('create',{name,deck}),
  rank:(name,deck)=>request('rank',{name,deck}),
  join:(room,name,deck)=>request('join',{room,name,deck}),
  leave:()=>request('leave',{room:client.state.room}),
  act:action=>request('act',{room:client.state.room,version:client.state.view.version,action}),
  init,reset
 }
 function init(){
  if(!enabled)return
  if(!get('signed-in',null))reset()
  window.addEventListener('hashchange',()=>{
   client.invite=invite()
   if(client.invite){tab='Compete';render(true)}
  })
 }
 function reset(hasRoom=false){
  clearTimeout(timer)
  revisionId++
  failures=0;revision=''
  client.state=null
  client.busy=false
  key=get('player-key','')
  client.profile=Account.user||get('duel-profile',null)
  Arena.identity(client.profile)
  if(Account.user?hasRoom:key&&get('active-room',false))request('sync')
 }
 async function request(op,args={}){
  const poll=op==='sync'
  if(client.busy||!enabled)return
  const member=Account.user
  if(!member&&!key){
   key=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
   save('player-key',key)
  }
  const ticket=++revisionId
  clearTimeout(timer)
  if(!poll){client.busy=true;render()}
  let update=!poll
  try{
   let data
   if(member)data=await Account.duel({op,revision,...args})
   else{
   const response=await fetch(base+'/api',{method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({op,revision,...args}),signal:AbortSignal.timeout(20000)})
   if(ticket!==revisionId)return
   data=await response.json()
   if(!response.ok){
    toast(data.error||'Move rejected.')
    revision=''
    if(!poll)timer=setTimeout(()=>request('sync'),450)
    return
   }
   }
   if(ticket!==revisionId)return
   failures=0
   if(data.unchanged)return
   revision=data.revision||''
   client.state=data.state
   client.profile=data.profile
   if(data.state?.status==='done'&&data.state.view?.review)MatchReport.archive(data.state)
   if(member)Account.statsFromDuel(data.profile)
   else{
    save('duel-profile',client.profile)
    save('active-room',!!client.state)
   }
   if(client.invite&&(op==='join'||op==='leave')){
    client.invite=''
    history.replaceState(null,'','#compete')
   }
   update=true
  }catch(error){
   if(ticket!==revisionId)return
   if(member&&!poll){toast(error.message);revision='';failures=1;return}
   if(!failures++)toast('Connection interrupted. Reconnecting to the duel server…')
   revision=''
  }finally{
   if(ticket===revisionId){
    client.busy=false
    if(update&&tab==='Compete')render()
    if(failures||client.state&&client.state.status!=='done'){
     clearTimeout(timer)
     timer=setTimeout(()=>request('sync'),failures?Math.min(15000,2000*failures):
      document.hidden?9000:client.state.view?.actor===client.state.seat?5000:1600)
    }
   }
  }
 }
 return client
})()
