// The account client owns the session. Passwords and recovery codes only live in the active dialog.
const ProfileUI=(()=>{
 const portraits=['Volcano','Forest','River','Ranger','Fox','Stag','Comet','Dragon','Island','Marsh','Wizard','Knight','Leaf','Lightning','Portal','Raven']
 const button=(key,label,style='player-link',attrs='')=>btn('profile-'+key,label,style,'type="button" '+attrs)
 const input=(name,label,attributes)=>'<label>'+label+'<input id="profile'+name+'" name="'+name+'" required '+attributes+'></label>'
 const username=()=>input('Username','Username','autocomplete="username" autocapitalize="none" spellcheck="false" pattern="[A-Za-z0-9_]{3,24}" maxlength="24" title="3 to 24 letters, numbers or underscores"')
 const password=(newPass=false,id='Password')=>input(id,newPass?'New password':'Password',
  'type="password" maxlength="128" '+(newPass?'minlength="15" autocomplete="new-password" placeholder="At least 15 characters"':'autocomplete="current-password"'))
 const submit=(label,danger=false)=>'<button type="submit" class="btn '+(danger?'player-danger':'primary')+'">'+label+'</button>'
 const back=()=>button('home','Back to profile','player-secondary')
 const form=(operation,content)=>'<form method="post" id="playerForm" data-op="'+operation+'">'+content+'</form>'
 const banner=(image,top,title,detail)=>'<div class="player-horizon">'+thumb(image)+'<div><div class="eyebrow">'+esc(top)+'</div><h3>'+esc(title)+'</h3><small>'+esc(detail)+'</small></div></div>'
 const localInfo='<small>Sign in to sync decks, completed solo sessions, replays and notes. Games in progress and local events stay on this device.</small>'
 const libraryLabel=()=>{
  const {decks,sessions}=Library.importAvailable()
  return decks+' deck'+(decks===1?'':'s')+' and '+sessions+' session'+(sessions===1?'':'s')
 }
 function libraryPrompt(){
  if(!Account.user)return
  show('Copy browser saves?', '<p>Copy '+libraryLabel()+' from this browser into <b>@'+esc(Account.user.username)+'</b>, including replays and private notes?</p>'+
    '<small>Only copy saves that belong to you. The originals stay in guest mode on this device. Unchanged saves are skipped on repeat imports. The newest 120 sessions are kept.</small>'+
    button('confirm-library','Copy to my account','btn primary')+back())
 }
 const accountFields=()=>'<div class="player-actions">'+button('password','Change password')+button('delete','Delete account','player-danger player-link')+'</div>'
 let pending=false

 function show(title,html,notice=''){
  modal(title,'<section class="player-panel">'+html+'<div class="player-message" id="profileMessage" role="status" aria-live="polite">'+esc(notice)+'</div></section>')
  const heading=panel.querySelector('h2')
  heading.id='profileHeading'
  panel.setAttribute('aria-labelledby',heading.id)
  panel.addEventListener('close',()=>{
   panel.removeAttribute('aria-labelledby')
   if(!panel.open&&panel.querySelector('.player-panel'))panel.replaceChildren()
  },{once:true})
  $('playerForm')?.addEventListener('submit',handleForm)
  const focus=panel.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([readonly]),[data-a="profile-done"],[data-a="profile-edit"]')
  focus?.focus({preventScroll:true})
 }
 function auth(register=false){
  const st=Academy.stats()
  const tabs='<div class="player-switch">'+button('login','Sign in','','aria-pressed="'+!register+'"')+
   button('register','Create account','','aria-pressed="'+register+'"')+'</div>'
  const move='<label class="player-check"><input id="profileMerge" type="checkbox" '+(register?'checked':'')+'><span>Move this browser’s guest progress to my account<small>'+
   (register?'Includes your guest rating, if available. ':'Your account keeps its own rating. ')+
   'Imported lessons, puzzles and XP leave the guest profile.</small></span></label>'
  show('Player profile',banner(4,'Playing as a guest',st.xp+' XP · '+st.streak+' day streak','Save your progress and play across devices.')+
   tabs+form(register?'register':'login',username()+
   (register?'<small>Use 3 to 24 letters, numbers or underscores. Opponents see your display name, which starts as your username. You can edit it after signup.</small>':'')+
   password(register)+move+(Library.importAvailable().total?'<label class="player-check"><input id="profileCopyLibrary" type="checkbox"><span>Copy '+libraryLabel()+' from this browser<small>Includes replays and private notes. Guest copies stay on this device.</small></span></label>':'')+submit(register?'Create account':'Sign in'))+
   '<div class="player-actions">'+btn('close','Continue as guest','player-secondary')+(register?'':button('forgot','Forgot password?'))+'</div>'+localInfo)
 }
 function recovery(reset=false){
  const help=reset?'Enter your username and the recovery code saved when you created your account or last reset your password.':'Changing your password signs out your other devices. Your recovery code stays valid.'
  show(reset?'Reset password':'Change password','<p>'+help+'</p>'+
   form(reset?'recover':'change',(reset?username()+input('Code','Recovery code','autocomplete="off" spellcheck="false" autocapitalize="none" maxlength="64"'):password())+
    password(true,'NewPassword')+submit(reset?'Reset password':'Change password'))+
    (reset?button('login','Back to sign in','player-secondary'):back()))
 }
 function codeScreen(code,reset){
  show('Recovery code','<p>'+(reset?'Your other devices have been signed out. The old code no longer works.':'Your account is ready.')+
   ' Save this code with <b>@'+esc(Account.user.username)+'</b> in a password manager. It is shown only once and is needed if you forget your password.</p>'+
   '<div class="player-copy"><textarea id="profileRecovery" aria-label="Recovery code" readonly rows="2" spellcheck="false" autocomplete="off">'+esc(code)+'</textarea>'+
   button('copy','Copy','btn')+'</div><small>Keep the code private. Anyone who has it and your username can reset your password.</small>'+
   button('done','I saved my code','btn primary'))
  $('profileRecovery').addEventListener('click',e=>e.target.select())
 }
 function edit(){
  const u=Account.user
  const avatars=portraits.map((title,i)=>'<label><input type="radio" name="avatar" value="'+i+'" aria-label="'+title+'" '+(u.avatar===i?'checked':'')+'>'+thumb(i)+'</label>').join('')
  show('Edit profile',form('update',
   input('Name','Display name','autocomplete="nickname" minlength="2" maxlength="20" value="'+esc(u.name)+'"')+
   '<small>Use letters, numbers, spaces, periods, underscores or hyphens.</small>'+
   '<fieldset class="player-avatars"><legend>Choose your portrait</legend><div>'+avatars+'</div></fieldset>'+
   submit('Save changes'))+back())
 }
 function remove(){
  show('Delete account?','<p>This permanently deletes your profile, synced practice progress and rating for <b>@'+esc(Account.user.username)+'</b>. Past opponents can see anonymized results for up to one day. This action cannot be undone.</p>'+
   '<small>All synced decks, sessions and notes will be removed. Guest copies are unchanged.</small>'+form('delete',password()+'<label class="player-check"><input type="checkbox" id="profileConfirm" required><span>I understand that my account will be deleted.</span></label>'+
    submit('Delete account permanently',true))+back())
 }
 function profile(notice=''){
  const u=Account.user
  const st=Academy.stats()
  const accuracy=st.skills.filter(skill=>skill.attempts).map(s=>'<div><span>'+esc(s.name)+'</span><progress aria-label="'+esc(s.name)+' accuracy" max="'+s.attempts+'" value="'+s.correct+'"></progress><b>'+s.accuracy+'%</b></div>').join('')
  show('Player profile',banner(u.avatar,'@'+u.username,u.name,u.wins+' wins · '+u.losses+' losses · '+u.draws+' draws')+
   '<div class="player-actions">'+button('edit',icon('edit',16)+'Edit profile')+button('logout','Sign out','player-secondary')+'</div>'+
   '<div class="player-stats">'+stat(st.xp,'Total XP')+stat(st.streak,'Day streak')+stat(esc(u.rating),'Rating')+'</div>'+
   '<div class="player-skills"><span class="eyebrow">Training progress</span>'+
   '<small>'+st.lessons+' / '+st.lessonTotal+' lessons · '+st.solved+' / '+st.puzzleTotal+' puzzles</small>'+
   (accuracy?'<small>First attempt accuracy</small>'+accuracy:'<p>Complete a lesson or puzzle to see your skill breakdown.</p>')+'</div>'+
   '<div class="player-sync"><small id="profileStatus">'+esc(Account.status)+'</small>'+button('sync',icon('refresh',15)+'Sync now','btn')+'</div>'+
   '<div class="player-library"><span class="eyebrow">Synced library</span><b id="libraryCount">'+Library.counts()+'</b><small>Includes replays and notes from your latest 120 solo sessions.</small>'+
   (Library.importAvailable().total?button('library','Copy browser saves'):'')+'</div>'+
   button('merge','Import guest progress')+accountFields(),notice)
 }
 function open(){
  if(!Account.enabled){
   show('Guest profile','<p>You can play on this device as a guest. Open the online app to create a profile or sign in. This copy stores your progress locally.</p>'+
    '<a href="https://drawstep-umber.vercel.app/" target="_blank" rel="noopener noreferrer">Open Drawstep online ↗</a>'+btn('close','Continue as guest','btn primary'))
  }else if(Account.user)profile()
  else auth()
 }
 function feedback(target,text,error=false){
  target.setAttribute('role',error?'alert':'status')
  target.textContent=text
  target.scrollIntoView({block:'nearest'})
 }
 async function run(op,fields={}){
  const message=$('profileMessage')
  if(pending||!message)return
  pending=true
  const buttons=[...panel.querySelectorAll('button,input')]
  buttons.forEach(el=>el.disabled=true)
  feedback(message,op==='sync'?'Syncing…':'Working…')
  try{
   const result=await Account.run(op,fields)
   if(result?.recovery){codeScreen(result.recovery,op==='recover');return}
   if(!panel.open||$('profileMessage')!==message)return
   if(op==='logout'||op==='delete'){
    close()
    toast(op==='logout'?'Signed out. You’re playing as a guest.':'Account deleted. You’re playing as a guest.')
   }else if(Account.user)profile(Library.issue()||({sync:'Sync complete.',update:'Profile updated.',change:'Password changed.',merge:'Guest progress imported.',copyLibrary:'Browser saves copied.',login:'Signed in.'})[op])
   else open()
  }catch(error){
   if(message.isConnected&&panel.open)feedback(message,error.message||'Please try again.',true)
  }finally{
   pending=false
   buttons.forEach(el=>el.disabled=false)
  }
 }
 function handleForm(event){
  event.preventDefault()
  const op=event.currentTarget.dataset.op
  const value=id=>$('profile'+id)?.value
  const username=value('Username')?.trim()
  const password=value('Password')
  const importGuest=!!$('profileMerge')?.checked,copyLibrary=!!$('profileCopyLibrary')?.checked
  switch(op){
   case 'login':return run(op,{username,password,importGuest,copyLibrary})
   case 'register':return run(op,{username,password,name:username.slice(0,20),avatar:4,importGuest,copyLibrary})
   case 'recover':return run(op,{username,code:value('Code').trim(),password:value('NewPassword')})
   case 'change':return run(op,{password,newPassword:value('NewPassword')})
   case 'delete':return run(op,{password})
   case 'update':return run(op,{name:value('Name').trim(),avatar:Number(event.currentTarget.elements.avatar.value)})
  }
 }
 async function copy(){
  const box=$('profileRecovery'),message=$('profileMessage')
  box.select()
  try{
   await navigator.clipboard.writeText(box.value)
   feedback(message,'Recovery code copied.')
  }catch{feedback(message,'Select and copy the code manually.')}
 }
 function action(a){
  if(pending)return
  switch(a){
   case 'profile-home':case 'profile-done':return open()
   case 'profile-login':return auth()
   case 'profile-register':return auth(true)
   case 'profile-forgot':return recovery(true)
   case 'profile-copy':return copy()
   case 'profile-logout':return run('logout')
   case 'profile-sync':return run('sync')
   case 'profile-library':return libraryPrompt()
   case 'profile-confirm-library':return run('copyLibrary')
   case 'profile-merge':return show('Import guest progress?','<p>This moves guest lessons, puzzles and streaks from this browser to @'+esc(Account.user.username)+'. Completed exercises count once. Your ranked rating stays the same.</p>'+button('confirm-merge','Import progress','btn primary')+back())
   case 'profile-confirm-merge':return run('merge')
   case 'profile-password':return recovery()
   case 'profile-edit':return edit()
   case 'profile-delete':return remove()
  }
 }
 return {open,action}
})()
