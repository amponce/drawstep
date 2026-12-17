'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const clone=x=>JSON.parse(JSON.stringify(x))
const btn=(a,t,c='btn',attrs='')=>'<button class="'+c+'" data-a="'+a+'" '+attrs+'>'+t+'</button>'
const ico=(a,i,t)=>btn(a,icon(i,19),'circle','aria-label="'+t+'" title="'+t+'"')
const def={pos:'Play',opp:'Midrange',minutes:50}
const panel=$('panel'), modes=['Mulligan drill','Playtest','Timed match'], enemies=['Aggro','Midrange','Control']
const labels={land:'Land',threat:'Creature',burn:'Burn',draw:'Draw',removal:'Removal',other:'Utility'}
const effects={land:'Play one per turn. Adds one reusable mana of any color.',threat:'Attacks once ready. Blocks automatically when held back.',burn:'Deal 3 damage to the opponent.',removal:'Remove the opposing creature with the highest power.',draw:'Draw two cards.',other:'Draw one card to model a utility effect.'}
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('drawstep.'+k))??d}catch{return d}}
let fast=get('fast',false),opponentTimer
let toastTimer
function toast(msg){$('toast').textContent=msg;$('toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',3500)}
function save(k,d){try{localStorage.setItem('drawstep.'+k,JSON.stringify(d))}catch{toast("Storage unavailable. Changes will last until you close this page.")}}
let prefs=get('prefs',def), lists=[...Decks.samples,...Library.guest('custom')], selected=get('selected',0), historyRows=Library.guest('history')
if(!lists[selected])selected=0
const sections={'#coaches':'Train','#learn':'Learn','#train':'Train','#compete':'Compete','#analyze':'History','#decks':'My decks','#play':'Practice'}
let tab=Online.invite?'Compete':sections[location.hash]||'Practice',s=get('current',null),undo,edit,editIndex,editSource,noteSource,confirmation,visibleCards=[],modalAction
const now=()=>Date.now()
function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
const elapsed=()=>Math.max(0,Math.floor(((s.paused||now())-s.start)/1000))
const clock=t=>[Math.floor(t/60),t%60].map(n=>String(n).padStart(2,0)).join(':')
const format=t=>s.mode===2?clock(Math.max(0,s.limit-t)):clock(t)
function tick(){
 const e=elapsed(), el=$('time')
 if(el)el.textContent=format(e)
 if(s.mode===2 && !s.paused && e>=s.limit && !s.done){
   s.done=true;s.paused=now();s.timeout=true
   finishMatch()
   if(tab==='Practice'){if(!panel.querySelector('.player-panel'))close();render()}
   else{store();toast('Your timed match ended. Review it in Analyze.')}
 }
}
setInterval(tick,300)
function store(){save(Library.scoped('current'),s)}
function fresh(mode=0,first=false){
 const onPlay=prefs.pos==='Random'?Math.random()<.5:prefs.pos==='Play'
 s={deck:clone(lists[selected]),original:clone(lists[selected]),mode,opp:prefs.opp,onPlay,limit:prefs.minutes*60,start:now(),round:1,wins:0,losses:0,games:[],hands:[],demo:first}
 deal(first)
}
function deal(first=false){
 undo=null;s.phase='opening';s.mulls=0;s.bottom=[];s.snapshot=null;s.race=null;s.kept=null;s.trace=[];s.handStart=now();s.demo=first
 redraw()
}
function redraw(){
 const pool=shuffle(Decks.expand(s.deck.main))
 s.hand=s.demo?['Mountain','Forest','Briar Scout','Sparkfox','Cinder Burst','Crownstag','Ember Vale'].map(n=>pool.splice(pool.findIndex(c=>c.name===n),1)[0]):pool.splice(0,7)
 s.library=pool;s.bottom=[]
}
if(!s)fresh(0,true)
if(s.phase==='battle'){
 for(const c of [...s.race.hand,...s.race.library])applyTiming(c)
}
const tone=['#ea9870','#99cc95','#e4c27e','#96c899','#f3a078','#a0d295','#f29972','#f5996a','#94c9e5','#bf9adc','#8cc8ec','#bdabe9','#a4d78e','#9cbff9','#be9bed','#f6cf8b']
const art=i=>'<span class="art" data-tile="'+i+'" style="--x:'+[.4,33.5,66.5,99.6][i%4]+'%;--y:'+[.4,33.5,66.5,99.6][Math.floor(i/4)]+'%"></span>'
const thumb=i=>'<span class="thumb">'+art(i)+'</span>'
const deckArt=d=>d.main.find(c=>c.kind==='threat'&&c.power>=2)?.art??d.main[0].art
const describe=c=>c.kind==='land'?'Land':c.cost+' mana · '+labels[c.kind]+(c.kind==='threat'?' · '+c.power+'/'+c.toughness:'')
function summaryCost(c){
 const symbols=ManaCost.inline(c)||ManaCost.landMark(c)
 return '<span class="mc-summary">'+symbols+(symbols?' ':'')+describe(c)+'</span>'
}
function card(c,i=0,action='',cls='',order=0,enemy=false){
 const pos=i-3
 const inner=art(c.art)+Auras.badges(c)+(enemy?'':ManaCost.badge(c))+(order?'<span class="selectNum">'+order+'</span>':'')+'<span class="info"><span class="name">'+esc(c.name)+'</span><span class="type">'+icon(c.kind==='land'?'land':c.kind==='threat'?'threat':'spell')+labels[c.kind]+(c.kind==='threat'?'<b>'+c.power+'/'+c.toughness+'</b>':ManaCost.landMark(c))+'</span></span>'
 const style='style="--tint:'+tone[c.art]+';--rot:'+pos*2.4+'deg;--rise:'+(pos*pos*.29)+'vw"'
 return action?btn(action,inner,'card '+cls,style+' aria-label="'+esc(c.name+', '+describe(c)+' '+(ManaCost.explain(c)||ManaCost.source(c))+Auras.label(c))+'"'):'<div class="card" '+style+'>'+inner+'</div>'
}
function cardFacts(c){
 const key=c.name.toLowerCase().replaceAll('’',"'")
 return Object.hasOwn(profiles,key)?profiles[key]:null
}
function applyTiming(c){
 const data=cardFacts(c)
 if(data&&c.kind==='threat'){
  c.haste=data[7]
  c.defender=data[8]
 }
}
function startGame(hand){
 for(const c of [...hand,...s.library])applyTiming(c)
 s.phase='battle'
 s.race=Race.start({hand,library:s.library,opponent:s.opp,onPlay:s.onPlay,wait:!fast})
 s.race.replay=Replay.start(hand,s.library,s.opp,s.onPlay)
 s.library=[]
}
function cardPlan(c,zone,i){
 const b=s.race,creature=c.kind==='threat'
 let status='',body='',action=''
 if(zone==='opening'){
  status='Opening hand'
  body=land(c)?'You can normally play one land on each of your turns.':'You need '+c.cost+' mana to play this in the drill.'
 }else if(b.pending){
  status='Opponent active'
  body='Wait for the opponent’s move or fast-forward to your next decision.'
 }else if(zone==='enemy'){
  status=c.attacking?'Attacks next turn':'Holding back'
  body=c.attacking?'This creature deals '+c.power+' damage if unblocked. Your strongest available blocker takes the strongest attack first.':'This creature will block one attacker if possible. Blockers pair with attackers in descending order of power.'
 }else if(zone==='board'){
  if(c.defender){
   status='Defender'
   body='This creature can block but cannot attack in this drill.'
  }else if(!c.ready){
   status='Can block now · Can attack on turn '+(b.turn+1)
   body='You played this creature on turn '+b.turn+'. It has summoning sickness. It can block this turn if it survives until combat.'
  }else{
   status=c.attacking?'Attack planned':'Ready to attack'
   const alt={...b,board:b.board.map((v,j)=>j===i?{...v,attacking:!v.attacking}:v)}
   const here=Race.forecast(b),other=Race.forecast(alt)
   const line=p=>p.wins?'deal '+p.outgoing+' and win before the opponent attacks.':'deal '+p.outgoing+', take '+p.total+(p.burn?' including '+p.burn+' direct':'')+' and lose '+p.allyLosses+' of your creatures.'
   body='If you attack with it, '+line(c.attacking?here:other)+' If you hold it back, '+line(c.attacking?other:here)+' These totals include the whole board.'
   action=btn('attack:'+i,c.attacking?'Hold back':'Attack with this creature','btn primary')
  }
 }else if(!Race.canPlay(b,i)){
  status='Cannot play yet'
  if(land(c))body='You already played a land this turn. You can play another on turn '+(b.turn+1)+'.'
  else if(b.mana<c.cost)body='You have '+b.mana+' mana and need '+c.cost+'. '+(!b.landPlayed&&b.hand.some(land)?'You can play a land first.':'Your lands refresh next turn.')
  else body='There is no opposing creature to remove.'
 }else{
  status='Playable now'
  body=land(c)?'Playing this land gives you '+(b.mana+1)+' available mana and uses your land play for turn '+b.turn+'.':'Pay '+c.cost+' mana. You will have '+(b.mana-c.cost)+' left.'
  if(creature)body+=c.defender?' It can block only.':c.haste?' Haste lets it attack this turn.':' It can block now and attack starting on turn '+(b.turn+1)+'.'
  if(c.kind==='removal')body+=' This will remove '+[...b.enemy].sort((a,d)=>d.power-a.power||d.toughness-a.toughness)[0].name+'.'
  if(c.kind==='burn')body+=' Opposing life will drop to '+(b.enemyLife-3)+'.'
  action=btn('play:'+i,land(c)?'Play land':'Play card','btn primary')
 }
 return '<div class="rule-box"><b>'+esc(status)+'</b><p>'+esc(body)+'</p></div>'+action
}
function inspect(c,zone='opening',i){
 if(zone==='opening'){c={...c};applyTiming(c)}
 const facts=zone==='enemy'?null:cardFacts(c)
 const creature=c.kind==='threat'
 const tags=creature?(c.haste?' · Haste':'')+(c.defender?' · Defender':''):''
 const stats=zone==='enemy'?'Creature · '+c.power+'/'+c.toughness:describe(c)
 const source=facts&&facts[9].startsWith('https://scryfall.com/')?'<a href="'+esc(facts[9])+'" target="_blank" rel="noopener noreferrer">Full card text and rulings ↗</a>':''
 const rules=creature?'<div class="rule-text"><b>Can a creature attack on turn one?</b><p>Yes, if it has haste. Normally, it must have been under your control continuously since your turn began. This is called summoning sickness. It does not prevent blocking.</p><a href="https://magic.wizards.com/en/keyword-glossary" target="_blank" rel="noopener noreferrer">Magic keyword guide ↗</a></div>':''
 modal('Card details','<div class="card-details"><div class="detail-art">'+card(c,3,'','',0,zone==='enemy')+'</div><div class="stack"><h3>'+esc(c.name)+'</h3><b class="gold">'+stats+tags+'</b>'+(facts?'<small>'+esc(facts[6])+' · '+source+'</small>':'')+
 (zone==='enemy'?'':ManaCost.details(c)+'<p>'+effects[c.kind]+'</p>')+cardPlan(c,zone,i)+Auras.details(c)+rules+
 (c.estimated&&!c.known?'<small>Estimated profile. Edit it in My decks.</small>':facts?'<small>Practice uses simplified effects. Conditional abilities may differ.</small>':'')+'</div></div>',true)
}
function modal(title,html,wide=false){
 panel.className=wide?'wide':''
 panel.innerHTML='<div class="between"><h2>'+esc(title)+'</h2>'+ico('close','close','Close')+'</div>'+html
 clearTimeout(opponentTimer)
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 LivingArt.sync()
}
function close(){panel.close()}
panel.addEventListener('close',scheduleOpponent)
panel.addEventListener('close',LivingArt.sync)
panel.addEventListener('click',e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}})
function confirmAction(title,message,label,fn){
 confirmation=fn
 modal(title,'<div class="stack"><p>'+message+'</p><div class="actions">'+btn('close','Cancel')+btn('confirm',label,'btn primary')+'</div></div>')
}
function guard(fn){
 if(!s.done&&(s.mode===2||s.phase==='battle'||s.phase==='bottom'))confirmAction('Leave this session?','Your current game and any unrecorded progress will be lost.','Leave session',fn)
 else fn()
}
function newSession(mode,idx=selected){
 close();selected=idx;Library.select(idx);tab='Practice'
 if(mode===null){showModes();return}
 fresh(mode);render(true)
}
function showModes(){
 close()
 undo=null
 s={mode:null,phase:'lobby',done:true,deck:lists[selected],start:now(),paused:now()}
 tab='Practice'
 render(true)
}
function lobby(){
 const descriptions=['Practice redraws and review your next three draws.','Play a single game against a simulated opponent.','Play a best-of-three match with a clock and sideboarding.']
 return '<section class="mode-home"><div class="meta">Standard</div><h1>Choose a mode</h1>'+
  btn('choose',thumb(deckArt(s.deck))+'<span>'+esc(s.deck.name)+'</span>'+icon('down',16),'glass pick')+
  '<div class="modegrid">'+modes.map((title,i)=>btn('mode:'+i,
  '<span class="mode-art">'+art([3,7,10][i])+'</span><span class="mode-copy"><b>'+title+'</b><small>'+descriptions[i]+'</small></span>'+icon('right',18),
  'mode','aria-pressed="false"')).join('')+'</div>'+
  btn('tab:Compete',icon('practice')+'Play against a friend '+icon('right',16),'btn')+'</section>'
}
function xpPanel(){
 const a=Academy.stats()
 const row=(name,n,total,reward)=>'<div class="xp-part"><div class="between"><b>'+name+'</b><span>'+n+' / '+total+' · '+n*reward+' XP</span></div>'+
  '<progress max="'+total+'" value="'+n+'" aria-label="'+name+' completed"></progress><small>+'+reward+' XP per first solve</small></div>'
 modal('Your progress','<div class="stack"><div class="stats">'+stat(a.xp+' / '+(10*a.lessonTotal+25*a.puzzleTotal),'Total XP')+stat(a.streak,'Day streak')+'</div>'+
  row('Lessons',a.lessons,a.lessonTotal,10)+row('Puzzles',a.solved,a.puzzleTotal,25)+
  '<p class="small">Complete a lesson or puzzle each day to keep your streak. Retries can extend it. XP is earned once per exercise. Ranked duels have a separate rating.</p>'+
  btn('profile',Account.user?'View player profile':Account.enabled?'Sign in to sync your progress':'Guest profile','btn')+
  '<div class="actions">'+btn('xp-learn','Lessons')+btn('xp-train','Suggested puzzle '+icon('arrow',16),'btn primary')+'</div></div>')
}
function header(){
 const nav=[['Practice','Play','practice'],['Learn','Learn','learn'],['Train','Train','target'],['Compete','Compete','trophy'],['History','Analyze','chart']]
 const active=tab==='Tournament'?'Compete':tab==='Report'?'History':tab
 const profile=Account.user
 const title=profile?'Player profile · '+profile.name:Account.enabled?'Sign in or create a player profile':'Guest profile'
 const account=btn('profile',profile?thumb(profile.avatar):icon('person',17)+'<span>'+(Account.enabled?'Sign in':'Guest')+'</span>',
   'player-entry'+(profile?' signed':''),'aria-label="'+esc(title)+'" title="'+esc(title)+'"')
 $('top').innerHTML=btn('tab:Practice',logo+'Drawstep<em>2.0</em>','brand')+
 '<nav aria-label="Main">'+nav.map(([id,label,symbol])=>btn('tab:'+id,icon(symbol)+label,active===id?'active':'',active===id?'aria-current="page"':'')).join('')+'</nav>'+
 '<div class="tools">'+btn('xp',icon('trophy',15)+Academy.stats().xp+' XP','xp-badge','title="Your progress"')+btn('tab:My decks',icon('deck',18)+'<span>My decks</span>','decks '+(tab==='My decks'?'active':''),'aria-label="My decks" title="My decks"')+
 '<i></i>'+btn('help',icon('help',19),'','aria-label="How to play" title="How to play"')+btn('settings',icon('settings',21),'','aria-label="Settings" title="Settings"')+account+'</div>'
}
function timer(){
 return '<div class="glass timer">'+icon('clock',19)+'<span id="time">'+format(elapsed())+'</span>'+(!s.done?btn('pause',icon(s.paused?'play':'pause',16),'','aria-label="'+(s.paused?'Resume':'Pause')+' timer" title="'+(s.paused?'Resume':'Pause')+' timer"'):'')+'</div>'
}
function modeChooser(){
 return '<section class="modes"><div class="divider">Practice mode</div><div class="modegrid">'+modes.map((n,i)=>btn('mode:'+i,icon(['cards','practice','trophy'][i],33)+'<span><b>'+n+'</b><small>'+['Practice opening hands','Play against a simulated opponent','Best of three with sideboarding'][i]+'</small></span>'+(i===s.mode?'<span class="mark">'+icon('check',12)+'</span>':''),'mode '+(i===s.mode?'selected':''),'aria-pressed="'+(i===s.mode)+'"')).join('')+'</div></section>'
}
function opening(){
 const bottom=s.phase==='bottom',m=s.mulls
 const status=[modes[s.mode],s.onPlay?'On the play':'On the draw']
 if(s.mode)status.push(s.opp)
 if(s.mode===2) status.push('Game '+s.round+' · '+s.wins+'–'+s.losses)
 visibleCards=s.hand
 const title=bottom?'Bottom '+m+' card'+(m===1?'':'s'):s.mode?'Opening hand':'Keep or mulligan?'
 return '<section class="opening"><div class="hud">'+btn('choose',thumb(deckArt(s.deck))+'<span>'+esc(s.deck.name)+'</span>'+icon('down',16),'glass pick')+timer()+'</div><div class="meta">'+status.join('<b></b>')+'</div><h1>'+title+'</h1><div class="hand">'+s.hand.map((c,i)=>card(c,i,(bottom?'bottom:':'inspect:')+i,s.bottom.includes(i)?'chosen':'',s.bottom.indexOf(i)+1)).join('')+'</div>'+
 (bottom?'<div class="stack"><p>Select in order, first selected goes deepest. Click again to undo.</p><div class="actions">'+btn('undoKeep','Back','btn')+btn('bottomDone',icon('check')+'Confirm '+s.bottom.length+' / '+m,'btn primary',s.bottom.length===m?'':'disabled')+'</div></div>':
 '<div class="actions">'+btn('mull',icon('shuffle',21)+'Mulligan','btn big',m===7?'disabled':'')+btn('keep',icon('check',22)+(s.mode?'Play with ':'Keep ')+(7-m),'btn primary big')+'</div>')+
 '<div class="subactions">'+btn('hint',icon('hint')+'Hand analysis','')+
 (!bottom&&m<7&&(s.mode===0||prefs.coach!=='After game')?'<i></i>'+Coaches.previewButton('hand'):'')+
 (s.mode===0&&!bottom?'<i></i>'+btn('play-hand',icon('play',15)+'Play hand',''):'')+
 (s.mode!==2?'<i></i>'+btn('new',icon('refresh',16)+'New hand',''):'')+
 '<i></i>'+btn('modes',s.mode===2?'End match':s.mode===0?'Exit drill':'Exit','')+'</div></section>'+modeChooser()
}
const land=c=>c.kind==='land'
function landChance(total,lands,n,need){
 if(need<=0)return 100
 if(need>n||need>lands)return 0
 const choose=(a,b)=>{let prod=1;for(let j=1;j<=b;j++)prod*=(a-j+1)/j;return prod}
 let hits=0
 for(let k=need;k<=Math.min(lands,n);k++)hits+=choose(lands,k)*choose(total-lands,n-k)
 return Math.round(100*hits/choose(total,n))
}
function curve(hand,lib){
 const start=hand.filter(land).length,total=lib.length,remaining=lib.filter(land).length
 return '<div class="odds">'+[2,3,4].map(t=>{
 const percent=landChance(total,remaining,t-(s.onPlay?1:0),t-start)
 return '<div><span>'+t+' lands by turn '+t+'</span><meter min="0" max="100" value="'+percent+'"></meter><b>'+percent+'%</b></div>'
 }).join('')+'</div>'
}
function analysis(hand,lib,onPlay=s.onPlay){
 const n=hand.filter(land).length,cheap=hand.filter(c=>!land(c)&&c.cost<=2).length
 const outs=lib.filter(land).length,draws=onPlay?2:3

 let verdict='Keep looks reasonable',reason='You have early plays and enough land to get started. Decide which threat to play first.'
 if(n===0||n>=5||n===hand.length){verdict='Consider a mulligan';reason=n===0?'No lands in hand. Your first draw has to do the work.':'You may run out of spells. Count how many turns your nonlands can cover.'}
 else if(n===1){verdict='Risky one-land hand';reason=cheap>=2?'Several cheap spells help, but missing the next land may cost a turn.':'You need another land quickly to develop your board.'}
 else if(!cheap){verdict='Check your first two turns';reason='There are no spells costing two or less. A fast opponent could get ahead.'}
 else if(n===2&&!hand.some(c=>!land(c)&&c.cost===1)){verdict='Check your curve';reason='You can play on turn two. Consider the cost of missing land three.'}
 if(hand.length<=5) reason+=' You are already low on cards. Weigh the cost of going down another card.'
 if(s.mode){
 const interaction=hand.some(c=>c.kind==='removal'&&c.cost<=2)
 const early=hand.some(c=>c.kind==='threat'&&c.cost<=2)
 if(s.opp==='Aggro'&&!interaction&&!early)reason+=' Against aggro, you lack an early blocker or cheap removal.'
 if(s.opp==='Control')reason+=' Against control, hold a threat back so you can rebuild after a board clear.'
 if(s.opp==='Midrange'&&interaction)reason+=' Against midrange, decide whether the first blocker is worth your removal.'
 }
 return {n,cheap,odds:landChance(lib.length,outs,draws,1),verdict,reason,draws}
}
const stat=(v,k)=>'<div class="stat"><strong>'+v+'</strong><small>'+k+'</small></div>'
function advice(h,lib){
 const a=analysis(h,lib)
 return '<div class="stack"><div class="stats">'+stat(a.n,'Lands')+stat(a.cheap,'Spells ≤ 2')+stat(a.odds+'%','Draw a land')+'</div><h3>'+a.verdict+'</h3><p>'+a.reason+'</p>'+curve(h,lib)+'<small>Draw a land shows the odds of at least one land in your next '+a.draws+' draws, through turn three. Land targets count your hand plus normal draws. Check colors separately.</small></div>'
}
function record(r){
 s.recordKey=Library.change('session',{...r,at:now(),deck:s.deck.name,mode:s.mode,opp:s.opp})
}
function recordIndex(){
 return s.recordKey?historyRows.findIndex(item=>item._key===s.recordKey):0
}
function keep(){
 const hand=s.hand.filter((c,i)=>!s.bottom.includes(i))
 const bottoms=s.bottom.map(i=>s.hand[i]).reverse()
 s.kept=hand
 const info={cards:hand,trace:s.trace,bottoms,onPlay:s.onPlay,mulls:s.mulls,verdict:analysis(hand,s.library).verdict,demo:s.demo}
 s.hands.push(info)
 s.library.push(...bottoms)
 if(!s.mode){
  s.done=true;s.paused=s.paused||now();s.phase='review'
  record({result:'Kept '+hand.length,hands:s.hands,seconds:elapsed(),draws:s.library.slice(0,3)})
 }else{
  startGame(hand)
 }
 render(true)
}
function line(c){return '<div class="item">'+thumb(c.art)+'<span>'+esc(c.name)+'</span><small class="push mc-list">'+summaryCost(c)+'</small></div>'}
function review(){
 const h=s.hands[0]
 return '<section class="shell review"><div class="box stack"><div class="between"><span class="eyebrow">'+(h.demo?'Example hand':'Mulligan drill')+' · '+clock(elapsed())+'</span>'+(historyRows[recordIndex()]?btn('detail:'+recordIndex(),icon('history')+'Decisions',''):'')+'</div><h2>Kept '+h.cards.length+' on the '+(h.onPlay?'play':'draw')+'</h2><p>'+names(h.cards)+'</p>'+advice(h.cards,s.library.slice(0,s.library.length-h.mulls))+'<h3>Next three draws</h3><div>'+s.library.slice(0,3).map(line).join('')+'</div><div class="actions">'+btn('continue','Play this hand')+btn('new','Next hand '+icon('arrow'),'btn primary')+'</div></div></section>'+modeChooser()
}
function options(values,value){return values.map(v=>'<option '+(v===value?'selected':'')+'>'+esc(v)+'</option>').join('')}
function settings(mode=null){
 modalAction=mode
 const setup=mode!==null
 modal(setup?modes[mode]:'Practice settings','<div class="stack">'+(setup?'<label>Deck<select id="deck">'+lists.map((d,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></label>':'')+'<label>Starting position<select id="pos">'+options(['Play','Draw','Random'],prefs.pos)+'</select></label>'+(mode!==0?'<label>Simulated opponent<select id="opp">'+options(enemies,prefs.opp)+'</select></label>':'')+(mode===2||!setup?'<label>Round length in minutes<select id="minutes">'+options([5,10,20,30,40,50,60],prefs.minutes)+'</select></label>':'')+
 '<label>Playtest coaching<select id="guidance">'+options(['Guided','On demand','After game'],prefs.coach||'On demand')+'</select></label>'+
 (!setup?Effects.settings():'')+'<p class="small">'+(mode===2?'The clock includes sideboarding. At zero, this drill ends and compares completed game wins. No extra turns.':mode===1?'Sequence your cards against scripted pressure. Generic mana, simplified effects and automatic blocks.':setup?'Decide whether to keep seven or redraw. Practice choosing which cards go on the bottom.':'Position, opponent and timer apply to your next session. Coaching and effects update immediately.')+'</p>'+btn('apply',setup?'Start '+(mode===2?'match':mode===1?'playtest':'drill'):'Save settings','btn primary')+(mode===1?btn('direct','Deal and play without a mulligan'):'')+'</div>')
}
function help(){
 modal('How to play','<div class="stack"><h3>Guest or signed in</h3><p>Every mode is available to guests. Use the profile button to save XP, completed exercises, accuracy, streaks and your rated record across devices. Store your recovery code somewhere safe. No email is collected. While signed in, custom decks, the latest 120 saved sessions, replays and practice notes sync to your account. Use your profile to copy older browser saves. Games in progress and local tournament sheets stay on this device.</p><p>Drawstep is an independent Standard practice tool. The three example decks use fictional cards. Import your own list in <b>My decks</b>.</p>'+ManaCost.guide()+'<h3>Mulligan drill</h3><p>Choose Exit drill or click the selected mode again to return to the mode chooser. Play hand takes the current hand into a playtest. Inspect a card, keep your hand or shuffle and draw seven again. Once you keep, bottom one card for each mulligan. Review the next three draws and your choices in Analyze. The introductory hand is fixed. New hands are shuffled. For a blind test, start Playtest before you see the next draws.</p><h3>Playtest</h3><p>Play a land each turn and spend generic mana. Click cards for rules and play details. Choose Play card or Play land to commit. Use Attack beside a ready creature to attack. The rest block automatically, strongest first. Your attack resolves first. If the opponent survives, their attackers fight your remaining blockers. Attackers cannot block on the following turn. The opponent then takes the announced action if the game is still going. The turn log records attacks and blocks when combat resolves. Scroll up to review earlier actions and select Latest to follow play again. Use Skip now for one opponent move, or turn on Fast-forward for all future moves. Both options preserve the full log. Reduce opposing life to zero.</p><h3>Timed match</h3><p>First to two game wins. Adjust your sideboard between games. The practice clock includes sideboarding and stops play at zero. It omits tournament extra turns.</p><small>Profiles simplify card text, timing, zones and colors. This is a sequencing exercise. It cannot adjudicate official games or verify tournament legality. Guest decks, notes and replays stay in this browser. Drawstep is unofficial and has no affiliation with or endorsement by Wizards of the Coast.</small><h3>Match review</h3><p>Choose Match review after a game or from Analyze. Watch coach compares the two lines on the battlefield. Drag across Match momentum to inspect life totals. Mana trails reflect the lands used, while payment is still generic. The coaches separate missed opportunities from tradeoffs, show the alternative and link to drills. Duel reviews use only your own hand and the public board. Each pass-and-play seat has a separate review on the result screen.</p><h3>Simulated coaches</h3><p>Open Coach panel in Train, on a solo hand or in a replay. Choose your move before revealing the votes. The three coaches are built-in strategy models. They evaluate damage, survival and resources from the information on screen. They have no tournament credentials or access to future draws. No coach help appears in multiplayer.</p><h3>Learn and train</h3><p>Learn the basics with guided decisions or solve a daily tactical puzzle. Analyze saves your first-attempt accuracy and lets you replay solo matches with different moves.</p><h3>Compete</h3><p>Invite a friend to a private room, queue for a ranked duel, or pass one device between players. Tournament night tracks Swiss pairings and results locally. Online play sends your nickname, practice deck choice and moves to the match server. Guest ratings stay with this browser. Sign in to sync your rating and training progress. Ten minutes without a move forfeits the active seat.</p><div class="row wrap"><a href="https://magic.wizards.com/en/formats/standard" target="_blank" rel="noopener">Standard rules</a><a href="https://magic.wizards.com/en/news/announcements/london-mulligan-2019-06-03" target="_blank" rel="noopener">London mulligan</a><a href="https://scryfall.com" target="_blank" rel="noopener">Data via Scryfall</a></div><details><summary>About this file and the artwork</summary><p class="small">The offline lookup uses a December 2026 snapshot of Scryfall Standard search results. Card names, types, mana values and creature stats inform practice profiles. Verify the current format before an event.</p><p class="small">Built-in ImageGen created both original images embedded in this file. The prompts follow.</p><p class="small">'+esc(artPrompts[0])+'</p><p class="small">'+esc(artPrompts[1])+'</p></details></div>')
}
function unit(c,i,ours){
 const waiting=s.race.pending
 const state=waiting?(ours?(c.attacking?'Tapped':'Can block'):(c.attacking?'Attacking':'Holding back')):c.attacking?(ours?'Attacking':'Attacks next turn'):c.defender?'Defender':c.ready?'Blocking':'New · can block'
 const details=btn((ours?'unit:':'enemy:')+i,thumb(c.art)+'<span class="left">'+esc(c.name)+' · '+c.power+'/'+c.toughness+'<br><small>'+state+'</small></span>','unit-info')
 const toggle=ours&&c.ready&&!waiting?btn('attack:'+i,c.attacking?'Hold':'Attack','unit-action','aria-label="'+(c.attacking?'Hold back ':'Attack with ')+esc(c.name)+'"'):''
 return '<div class="unit '+(c.attacking&&!waiting?'attack':'')+' '+Auras.unit(c,{attacking:c.attacking&&!waiting,blocking:!waiting&&!c.attacking&&c.ready})+'">'+details+toggle+'</div>'
}
function turnEntries(rows,liveTurn){
 let last=0,html=''
 for(const row of rows){
  const match=/^T(\d+) · (.*)$/s.exec(row)
  const turn=match?+match[1]:last||1
  const text=match?match[2]:row
  if(turn!==last){
   html+='<div class="turn-label'+(liveTurn===turn?' current':'')+'">Turn '+turn+'</div>'
   last=turn
  }
  const actor=/^(Aggro|Midrange|Control|Combat) · /.exec(text)
  const who=actor?.[1]||'You'
  const kind=!actor?'player':who==='Combat'?'combat-event':'opponent'
  html+='<div class="turn-entry '+kind+'"><b>'+who+'</b><span>'+esc(actor?text.slice(actor[0].length):text)+'</span></div>'
 }
 return html
}
function turnLog(b){
 const attackers=b.pending?[]:b.board.filter(c=>c.attacking)
 const pending=attackers.length?'<div class="turn-entry pending"><b>Planned</b><span>Attack with '+names(attackers)+'</span></div>':''
 return '<aside class="turn-panel" aria-label="Turn log"><div class="turn-title">'+icon('history',18)+'<h3>Turn log</h3><span class="follow">Live</span>'+
 btn('latest','Latest '+icon('down',12),'jump')+btn('log',icon('expand',16),'expand-log','aria-label="Open full game log" title="Open full game log"')+
 '</div><div id="turnFeed" tabindex="0" role="log" aria-label="Actions in turn order">'+turnEntries(b.log,b.turn)+pending+'</div></aside>'+
 btn('log',icon('history',17)+'Turn log<span>'+esc(attackers.length?'Planned attack · '+attackers.length:b.log.at(-1).replace(/^T\d+ · /,''))+'</span>'+icon('right',15),'phone-log')
}
function atLatest(feed){
 return feed.scrollHeight-feed.clientHeight-feed.scrollTop<6
}
function followLog(previous){
 const feed=$('turnFeed')
 if(!feed)return
 const sync=()=>feed.parentElement.classList.toggle('reading',!atLatest(feed))
 feed.scrollTop=previous??feed.scrollHeight
 sync()
 feed.addEventListener('scroll',sync)
}
function coachTip(b){
 const p=Race.forecast(b),ready=b.board.filter(c=>c.ready)
 if(b.pending)return 'The opponent acts after combat. Watch the turn log to see how the board changes.'
 if(p.wins)return 'You have lethal damage showing. Check your life total before ending the turn.'
 if(b.life<=p.total)return 'You face lethal damage. Check for a winning attack, a spell or a blocker before passing.'
 if(!b.landPlayed&&b.hand.some(land))return 'You can play a land. Choose one from your hand to add a mana source for this turn and later turns.'
 if(Race.intent(b).includes('Clear both boards'))return 'A board clear is coming. Consider saving your next creature so you can rebuild.'
 if(b.hand.some((c,i)=>c.kind==='burn'&&Race.canPlay(b,i)&&b.enemyLife<=3))return 'Your burn can finish the game before combat. Check the opposing life total.'
 if(ready.length)return 'Compare sending your strongest creature with keeping it back to block. The preview updates as you choose.'
 const playable=b.hand.find((c,i)=>Race.canPlay(b,i))
 if(playable)return 'You can play '+playable.name+'. Inspect the card to see its cost and effect before committing.'
 return 'No more cards are playable. Check incoming damage and end the turn when you are ready.'
}
// Recover visible cards in older saved games that only stored a land count.
function publicCards(p,seat,log){
 const known=p.landCards||[]
 let lands=known,last=p.lastSpell
 if(known.length<p.lands||last===undefined){
  const prefix=log?'Player '+(seat+1)+' · Played ':'Played '
  const played=(log||p.log||[]).map(row=>row.replace(/^T\d+ · /,'')).filter(row=>row.startsWith(prefix)).map(row=>{
   const name=row.slice(prefix.length)
   return (!log&&s.deck.main.find(c=>c.name===name))||Decks.profile(name)
  })
  const missing=p.lands-known.length
  lands=played.filter(land).slice(0,missing).concat(known)
  if(!last)last=played.filter(c=>c.kind!=='threat'&&!land(c)).at(-1)
 }
 return {lands,last}
}
function tableZone(p,seat,units,log){
 const {lands,last}=publicCards(p,seat,log)
 const recent=last?btn('permanent:'+seat+':spell',thumb(last.art)+'<span><small>Last spell</small>'+esc(last.name)+'</span>','last-spell','data-seat="'+seat+'"'):''
 const row=lands.map((c,i)=>{
  const spent=i<p.lands-p.mana
  const label=esc(c.name+(ManaCost.source(c)?' · '+ManaCost.source(c):'')+(spent?' · Spent':' · Available'))
  return btn('permanent:'+seat+':'+i,art(c.art)+icon(spent?'clock':'land',16),'played-land'+(spent?' used':''),'title="'+label+'" aria-label="'+label+'"')
 }).join('')
 const group=row?'<div class="land-group"><small>Lands · <b>'+p.mana+'/'+p.lands+' ready</b></small><div class="land-pile">'+row+'</div></div>':''
 return '<div class="table-zone"><div class="battleline" data-seat="'+seat+'">'+units+'</div>'+
  '<div class="land-row" data-seat="'+seat+'">'+recent+group+'</div></div>'
}
function inspectTableCard(seat,key){
 const v=Arena.motionState()?.view
 const p=v?v.players[seat]:s.race
 if(!p)return
 const {lands,last}=publicCards(p,seat,v?.log)
 const spell=key==='spell'
 const c=spell?last:lands[Number(key)]
 if(!c)return
 const status=spell?'Resolved · Last spell':Number(key)<p.lands-p.mana?'Spent · Refreshes next turn':'Available'
 const detail=spell?effects[c.kind]:'This land provides one '+(v?'energy':'mana')+' each turn. The drill automatically spends lands from left to right.'
 modal('Card details','<div class="cols inspect">'+card(c,3)+'<div class="stack"><h3>'+esc(c.name)+'</h3><b class="gold">'+status+'</b>'+ManaCost.details(c,!!v)+'<p>'+detail+'</p></div></div>')
}
function lethalAlert(life,damage,burn=0){
 if(life<=0||damage<life)return ''
 const source=burn?(damage>burn?(damage-burn)+' combat + '+burn+' direct':burn+' direct damage'):damage+' unblocked damage'
 return '<div class="lethal-alert" role="alert"><strong>'+icon('heart',16)+' Lethal damage</strong><span>'+source+' against '+life+' life</span></div>'
}
function battle(){
 const b=s.race,p=Race.forecast(b),waiting=!!b.pending
 visibleCards=b.hand
 const speed=btn('speed',icon('fast',17)+'Fast-forward'+(fast?' · On':''),'speed glass','aria-pressed="'+fast+'" title="Skip opponent playback until turned off"')
 const preview=waiting?'<div class="between combat resolving" role="status"><b>Opponent active</b><span>'+Race.intent(b)+'</span></div>':
 '<div class="between combat"><b>Your attack · '+p.outgoing+' damage</b><span>'+(p.wins?'Winning attack · No reply':
 'Next turn · Take '+p.incoming+(p.burn?' + '+p.burn+' direct':'')+(p.allyLosses?' · Lose '+p.allyLosses:'')+(p.enemyLosses?' · Remove '+p.enemyLosses:''))+'</span></div>'
 const warning=waiting||p.wins?'':lethalAlert(b.life,p.total,p.burn)
 const all=btn('all',icon('practice',16)+(b.board.some(c=>c.ready&&!c.attacking)?'Attack all':'Hold all'),'btn',!waiting&&b.board.some(c=>c.ready)?'':'disabled')
 const next=waiting?btn('skip',icon('fast')+'Skip now','btn primary'):btn('end','End turn '+icon('arrow'),'btn primary')
 return '<section class="board"><div class="between"><div class="row wrap"><h2>Turn '+b.turn+'</h2><span class="eyebrow">'+(s.mode===2?'Game '+s.round+' · '+s.wins+'–'+s.losses:'Playtest')+'</span></div><div class="row">'+speed+timer()+'</div></div>'+
 '<div class="play-map"><div class="arena"><div class="between"><h3 data-seat="1">'+s.opp+' &nbsp; <span data-life="1">'+icon('heart')+' '+b.enemyLife+'</span></h3><span class="muted">'+(waiting?'Resolving opponent move':p.wins?'No opposing turn':Race.intent(b))+'</span></div><div class="battleline" data-seat="1">'+(b.enemy.map((c,i)=>unit(c,i,false)).join('')||'<small>No opposing creatures</small>')+'</div>'+
 preview+warning+
 '<div class="between"><h3 data-seat="0">You &nbsp; <span data-life="0">'+icon('heart')+' '+b.life+'</span></h3><div class="row wrap"><b class="gold">'+b.mana+' / '+b.lands+' mana</b><small>'+(b.landPlayed?'Land played':'Land available')+' · '+b.library.length+' in library</small></div></div>'+tableZone(b,0,b.board.map((c,i)=>unit(c,i,true)).join('')||'<small>Play a creature to build your board.</small>')+
 '<div class="between"><small>'+(waiting?'Skip now finishes only this move.':'Select a creature for details. Use Attack to send it into combat.')+'</small>'+all+'</div></div>'+turnLog(b)+'</div>'+
 (prefs.coach==='Guided'?'<div class="coach-note">'+icon('hint')+esc(coachTip(b))+'</div>':'')+
 '<div class="between wrap"><div class="row"><b>Your hand · '+b.hand.length+'</b>'+ico('showHand','eye','Inspect hand')+((prefs.coach||'On demand')==='On demand'?btn('coach',icon('hint',16)+'Hint','coach-trigger'):'')+(!waiting&&prefs.coach!=='After game'?Coaches.previewButton('board'):'')+'</div>'+(combatRecap(b.lastCombat)||'<small>Click for details. Highlighted cards are playable.</small>')+'</div><div class="pile">'+(b.hand.map((c,i)=>card(c,i,'hand:'+i,Race.canPlay(b,i)?'playable':'dim')).join('')||'<p>Hand empty</p>')+'</div><div class="actions">'+btn('undo',icon('undo',16)+'Undo','btn',undo?'':'disabled')+next+btn('concede','Concede','btn')+'</div><div class="center">'+btn('modes','Change mode','leave-mode')+'</div></section>'
}
function finishOpponent(){
 const b=s.race
 if(s.phase!=='battle'||!b?.pending)return
 Race.resolve(b)
 gameResult()
 render()
}
function scheduleOpponent(){
 clearTimeout(opponentTimer)
 if(s.phase!=='battle'||!s.race?.pending||s.paused||panel.open||tab!=='Practice')return
 opponentTimer=setTimeout(finishOpponent,fast?0:2400)
}
function gameResult(){
 const b=s.race
 if(!b.result)return
 if(b.result==='win')s.wins++
 if(b.result==='loss')s.losses++
 s.games.push({result:b.result,turn:b.turn,log:b.log,replay:b.replay,life:b.life,enemyLife:b.enemyLife,boarded:s.boarded||[]})
 if(s.mode===1||s.wins===2||s.losses===2){
   s.done=true;s.paused=s.paused||now();finishMatch()
 }else{s.phase='between';undo=null}
}
function finishMatch(){
 const partial=s.timeout&&s.phase==='battle'?Replay.cutoff(s.race):null
 s.phase='result'
 s.outcome=s.wins>s.losses?'Win':s.wins<s.losses?'Loss':'Draw'
 record({result:s.outcome,score:s.wins+'–'+s.losses,seconds:Math.min(elapsed(),s.mode===2?s.limit:Infinity),games:s.games,hands:s.hands,timeout:s.timeout,partial})
}
const verb=v=>({win:'won',loss:'lost',draw:'drawn'})[v]
function result(){
 const g=s.games.at(-1)
 return '<section class="shell review"><div class="box stack"><div class="between"><span class="eyebrow">'+modes[s.mode]+' vs '+s.opp+'</span>'+timer()+'</div><h2>'+(s.done?(s.timeout?'Time up · ':'')+s.outcome+' · '+s.wins+'–'+s.losses:'Game '+s.round+' '+verb(g.result)+' · '+s.wins+'–'+s.losses)+'</h2><p>'+esc(s.deck.name)+'</p>'+Outcome.solo(s)+combatRecap(s.race?.lastCombat)+'<div>'+s.games.map((g,i)=>btn('log:'+i,'Game '+(i+1)+' · '+verb(g.result)+'<small class="push">Turn '+g.turn+' · Life '+g.life+' / '+g.enemyLife+'</small>'+icon('right',15),'item')).join('')+'</div>'+
 (s.done?'<div class="actions">'+MatchReport.button(recordIndex(),'btn primary')+(historyRows[recordIndex()]?btn('detail:'+recordIndex(),'Review decisions')+(g?.replay?btn('replay-focus:'+recordIndex()+':'+(s.games.length-1),icon('play',15)+'Explore replay'):''):'')+btn('restart','Play again','btn primary')+'</div>':'<p>Adjust your deck for the next game. The match clock is still running.</p>'+btn('sideboard','Sideboard '+icon('arrow'),'btn primary'))+'</div></section>'+(s.done?modeChooser():'')
}
function move(from,i){
 const to=from==='main'?'side':'main',c=s.deck[from][i],target=s.deck[to].find(row=>row.name===c.name)
 if(target)target.qty++
 else s.deck[to].push({...c,qty:1})
 if(!--c.qty)s.deck[from].splice(i,1)
 render()
}
function boardDiff(){
 const total=(rows,n)=>rows.find(c=>c.name===n)?.qty||0
 const orig=s.original.main
 return [...new Set([...orig,...s.deck.main].map(c=>c.name))].flatMap(n=>{
 const diff=total(s.deck.main,n)-total(orig,n)
 return diff?[(diff>0?'+':'')+diff+' '+n]:[]
 })
}
function sideboard(){
 const errors=Decks.validate(s.deck), last=s.games.at(-1).result
 function col(k,label){return '<div><h3>'+label+' · '+Decks.count(s.deck[k])+'</h3>'+s.deck[k].map((c,i)=>btn('move:'+k+':'+i,'<span class="gold">'+c.qty+'×</span> '+esc(c.name)+'<small class="push mc-list">'+summaryCost(c)+'</small>'+icon(k==='main'?'arrow':'plus',15),'item')).join('')+'</div>'}
 return '<section class="shell side"><div class="between"><h1>Sideboard</h1>'+timer()+'</div><div class="box stack"><p>Against '+s.opp+' · Click a card to move one copy. Keep at least 60 main and at most 15 in the sideboard.</p><div class="cols">'+col('main','Main deck')+col('side','Sideboard')+'</div><div class="gold small">'+esc(boardDiff().join(' · ')||'Original list')+'</div><div class="between wrap">'+btn('revert','Reset list')+(last==='loss'?'<div class="row">'+['Play','Draw'].map(v=>btn('next:'+v,'Choose '+v.toLowerCase(),'btn primary',errors.length?'disabled':'')).join('')+'</div>':'<small>'+(last==='win'?'Opponent chooses to play.':'Starting position stays the same.')+'</small>'+btn('next:auto','Start game '+(s.round+1),'btn primary',errors.length?'disabled':''))+'</div>'+(errors.length?'<p class="error">'+esc(errors.join(' '))+'</p>':'')+'</div></section>'
}
const names=arr=>esc(arr.map(c=>c.name).join(', ')||'None')
function logHTML(rows){return '<div class="log">'+turnEntries(rows)+'</div>'}
function detail(i){
 const r=historyRows[i]
 if(!r)return
 noteSource=r
 const variants=(r._variants||[]).map(note=>'<details><summary>Other saved note version</summary><p class="note">'+esc(note)+'</p></details>').join('')
 modal((r.mode===3?'Duel':modes[r.mode])+' · '+r.result,'<div class="stack">'+MatchReport.button(i)+'<p>'+esc(r.deck)+(r.mode?' vs '+esc(r.opp):'')+' · '+clock(r.seconds)+(r.timeout?' · Time expired':'')+'</p>'+
 r.hands.map((h,j)=>'<h3>'+(r.mode?'Game '+(j+1)+' · ':'')+(h.onPlay?'On the play':'On the draw')+'</h3>'+(h.demo?'<small>Introductory example</small>':'')+h.trace.map((a,k)=>'<p><b>Mulligan '+(k+1)+'</b> · '+names(a.cards||a)+(a.verdict?' · '+esc(a.verdict):'')+'</p>').join('')+'<div><b>Kept '+h.cards.length+'</b> · '+names(h.cards)+'</div>'+(h.bottoms.length?'<p>Bottomed · '+names(h.bottoms)+'</p>':'')+'<span class="gold">'+esc(h.verdict)+'</span>'+(r.games?.[j]?'<details><summary>Game '+verb(r.games[j].result)+' · Turn '+r.games[j].turn+'</summary><p>'+esc(r.games[j].boarded.join(' · '))+'</p>'+logHTML(r.games[j].log)+'</details>':'')).join('')+
 (r.draws?'<p>Next draws · '+names(r.draws)+'</p>':'')+'<label>Practice notes<textarea id="notes" maxlength="3000" rows="3" placeholder="What would you change next time?">'+esc(r.note||'')+'</textarea></label>'+variants+btn('saveNote:'+i,'Save notes','btn primary')+'</div>')
}
function deckRow(d,i,pick=false){
 const text=thumb(deckArt(d))+'<span><b>'+esc(d.name)+'</b><small>'+(i<3?'Example · ':'')+Decks.count(d.main)+' main · '+Decks.count(d.side)+' sideboard</small></span>'
 return pick?btn('select:'+i,text+'<span class="push">'+(selected===i?icon('check'):icon('right'))+'</span>','item'):'<div class="item wrap">'+text+'<div class="row push">'+btn('edit:'+i,i<3?'View list':'Edit list')+btn('select:'+i,'Practice','btn primary')+'</div></div>'
}
function decksView(){
 return '<section class="shell"><div class="between"><h1>My decks</h1>'+btn('import',icon('import')+'Import deck','btn primary')+'</div><div class="box stack"><h3>Standard</h3>'+Library.banner()+'<p>Paste an Arena or plain text list. Review estimated effects before playing.</p><div>'+ (lists.slice(3).map((d,i)=>deckRow(d,i+3)).join('')||'<p class="empty">No imported lists yet.</p>')+'</div><h3>Practice decks</h3><small>Fictional examples for sequencing drills.</small><div>'+lists.slice(0,3).map((d,i)=>deckRow(d,i)).join('')+'</div></div></section>'
}
function deckForm(i=-1,back=false){
 editIndex=i
 if(!back)editSource=i>=3?lists[i]:null
 const d=back?edit:lists[i]
 modal(i>=0&&i<3?'Copy practice deck':i>=3?'Edit deck':'Import deck','<div class="stack"><label>Deck name<input id="deckName" maxlength="80" value="'+esc(d?.name||'')+'" placeholder="My Standard deck"></label><label>Main deck and sideboard<textarea id="deckList" rows="11" spellcheck="false" placeholder="Deck&#10;10 Forest&#10;10 Mountain&#10;…&#10;&#10;Sideboard&#10;4 …">'+esc(d?Decks.export(d,true):'')+'</textarea></label><small>Use one quantity and card name per line, then a Sideboard heading. Checks size and normal copy limits. Bans, rotation and special exceptions are not checked.</small><div id="errors" class="error small"></div><div class="actions">'+(d?btn('export','Export list'):'')+btn('profiles','Review profiles '+icon('arrow'),'btn primary')+'</div></div>')
}
function enrich(d){
 let hits=0
 for(const c of [...d.main,...d.side]){
  if(!c.estimated)continue
  const key=c.name.toLowerCase().replaceAll('’',"'")
  if(!Object.hasOwn(profiles,key))continue
  const [kind,cost,p,t,art]=profiles[key]
  hits++
  Object.assign(c,{kind,cost,art,power:kind==='threat'?p??Math.max(1,cost):0,toughness:kind==='threat'?t||Math.max(1,cost):0,known:true})
 }
 return hits
}
const unique=d=>[...new Map([...d.main,...d.side].map(c=>[c.name.toLowerCase(),c])).values()]
function profileEditor(){
 const items=unique(edit)
 const input=(i,n,v,disabled=false)=>'<input id="'+n+i+'" aria-label="'+n+'" type="number" min="'+(n==='toughness'?1:0)+'" max="99" value="'+v+'" '+(disabled?'disabled':'')+'>'
 modal('Review card profiles','<div class="stack"><p class="small">Symbols show printed costs when available. The Cost field sets the total used in practice. All effects are simplified. Gold names are guesses without a data match. Check lands and variable stats.</p><div class="editrow head"><span>Card</span><span>Effect</span><span>Cost</span><span>Power</span><span>Tough.</span></div><div class="profiles">'+items.map((c,i)=>'<div class="editrow"><span class="'+(c.estimated&&!c.known?'gold':'')+'">'+esc(c.name)+' <span class="mc-summary">'+ManaCost.inline(c)+'</span></span><select id="kind'+i+'" data-kind="'+i+'" aria-label="Effect">'+options(Decks.kinds,c.kind)+'</select>'+input(i,'cost',c.cost,c.kind==='land')+input(i,'power',c.power,c.kind!=='threat')+input(i,'toughness',c.toughness,c.kind!=='threat')+'</div>').join('')+'</div><small>Burn deals 3. Removal hits the strongest creature. Draw gives two cards, other gives one. Lands provide any color.</small><div class="actions">'+btn('backList','Back')+btn('saveDeck','Save deck','btn primary')+'</div></div>',true)
}
function readProfiles(){
 const items=unique(edit)
 for(const [i,c] of items.entries()){
  const kind=$('kind'+i).value
  for(const key of ['cost','power','toughness']){
   const el=$(key+i)
   if(!el.disabled&&(!el.value||!el.reportValidity())){el.focus();return false}
  }
  const art=kind===c.kind?c.art:({land:2,threat:3,burn:6,draw:10,removal:14,other:12})[kind]
  for(const r of [...edit.main,...edit.side].filter(r=>r.name.toLowerCase()===c.name.toLowerCase())){
   Object.assign(r,{kind,art,cost:kind==='land'?0:+$('cost'+i).value,power:kind==='threat'?+$('power'+i).value:0,toughness:kind==='threat'?+$('toughness'+i).value:0})
   delete r.estimated
  }
 }
 return true
}
panel.addEventListener('change',e=>{
 const i=e.target.dataset.kind
 if(i==null)return
 const k=e.target.value
 $('cost'+i).disabled=k==='land'
 if(k==='land')$('cost'+i).value=0
 for(const name of ['power','toughness']){
 const el=$(name+i);el.disabled=k!=='threat';el.value=el.disabled?0:Math.max(1,+el.value)
 }
})
function render(top=false){
 Finisher.before()
 CombatFX.before()
 PlayMotion.before()
 Effects.before()
 const feed=$('turnFeed')
 const previous=feed&&!atLatest(feed)?feed.scrollTop:null
 header()
 const pages={Report:MatchReport.screen,'My decks':decksView,Learn:()=>Academy.render(tab),Train:()=>Academy.render(tab),History:Replay.render,Compete:Arena.render,Tournament:Tournament.render}
 const play={lobby,opening,bottom:opening,battle,review,between:result,result,side:sideboard}
 $('app').innerHTML=(pages[tab]||play[s.phase])()
 followLog(previous)
 scheduleOpponent()
 store()
 if(top)scrollTo(0,0)
 Effects.after()
 PlayMotion.after()
 CombatFX.after()
 Finisher.after()
}
function pause(){
 if(s.paused){const delta=now()-s.paused;s.start+=delta;s.handStart+=delta;s.paused=null}
 else s.paused=now()
 render()
}
function raceAction(fn,playedIndex){
 if(s.paused)pause()
 undo=clone(s.race);fn();Replay.capture(undo,s.race,playedIndex);gameResult();render()
}
function endHand(){
 if(s.paused)pause()
 keep()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-a]')
 if(!el||el.disabled)return
 const [a,v,w]=el.dataset.a.split(':'),i=Number(v),b=s.race
 if(a.startsWith('council-'))return Coaches.action(a,v)
 if(a.startsWith('walk-'))return Walkthrough.handle(a,v)
 if(a.startsWith('momentum-'))return MatchReport.handle(a,v,w)
 if(a.startsWith('report-')){if(panel.open)close();return MatchReport.handle(a,v,w)}
 if(a.startsWith('profile-'))return ProfileUI.action(a,v,w)
 if(Account.restoring&&['academy-grade','arena-host','arena-join','arena-rank','profile','keep','play-hand','saveNote','saveDeck','import','edit','new','select','mode','continue','detail'].includes(a)){
  toast('Restoring your profile. Try again in a moment.')
  return
 }
 if(a.startsWith('academy-')){
  if(a==='academy-recommend'||a==='academy-skill')tab='Train'
  return Academy.action(a,v,w)
 }
 if(a.startsWith('replay-')){tab='History';return Replay.action(a,v,w)}
 if(a.startsWith('arena-'))return Arena.action(a,v,w)
 if(a.startsWith('tour-'))return Tournament.action(a,v,w)
 switch(a){
 case 'combat-info':case 'combat-watch':combatReview(a==='combat-watch');break
 case 'tournament':tab='Tournament';render(true);break
 case 'tab':
  if(v==='History'){MatchReport.reset();tab=v;return Replay.action('replay-back')}
  tab=v;render(true);break
 case 'close':close();break
 case 'confirm':close();confirmation();break
 case 'help':help();break
 case 'settings':settings();break
 case 'xp':xpPanel();break
 case 'profile':ProfileUI.open();break
 case 'xp-learn':close();tab='Learn';render(true);break
 case 'xp-train':close();tab='Train';Academy.action('academy-recommend');break
 case 'modes':guard(showModes);break
 case 'mode':if(s.mode===i)guard(showModes);else settings(i);break
 case 'play-hand':
  s.mode=1
  if(s.mulls){s.phase='bottom';render()}else endHand()
  break
 case 'direct':
 case 'apply':{
  const setup=modalAction,next={coach:$('guidance').value,pos:$('pos').value,opp:$('opp')?.value||prefs.opp,minutes:Number($('minutes')?.value||prefs.minutes)},idx=Number($('deck')?.value)
  const apply=()=>{prefs=next;save('prefs',prefs);if(setup===null)Effects.apply();close();if(setup!==null){newSession(setup,idx);if(a==='direct'&&setup===1)endHand()}else{render();toast('Preferences saved.')}}
  if(setup===null)apply();else guard(apply)
  break
 }
 case 'pause':pause();break
 case 'choose':modal('Choose a deck',lists.map((d,j)=>deckRow(d,j,true)).join('')+'<div class="center">'+btn('import',icon('import')+'Import deck')+'</div>');break
 case 'select':guard(()=>newSession(s.mode,i));break
 case 'inspect':inspect(visibleCards[i]);break
 case 'hint':modal('Hand analysis',advice(s.hand.filter((c,i)=>!s.bottom.includes(i)),s.library)+'<p class="small" style="margin-top:16px">'+s.mulls+' mulligans · '+Decks.count(s.deck.main)+' cards in deck'+(s.demo?' · Introductory example':'')+'</p>');break
 case 'mull':if(s.paused)pause();s.trace.push({cards:s.hand,verdict:analysis(s.hand,s.library).verdict});s.demo=false;s.mulls++;redraw();render();break
 case 'keep':if(s.mulls){s.phase='bottom';render()}else endHand();break
 case 'bottom':if(s.bottom.includes(i))s.bottom.splice(s.bottom.indexOf(i),1);else if(s.bottom.length<s.mulls)s.bottom.push(i);else toast('Deselect a card to change your choice.');render();break
 case 'undoKeep':s.bottom=[];s.phase='opening';render();break
 case 'bottomDone':if(s.bottom.length===s.mulls)endHand();break
 case 'new':newSession(s.mode);break
 case 'restart':newSession(s.mode);break
 case 'continue':
  s.mode=1;s.done=false;s.paused=null;s.start=now();startGame(s.kept);render(true);break
 case 'hand':inspect(b.hand[i],'hand',i);break
 case 'unit':inspect(b.board[i],'board',i);break
 case 'permanent':inspectTableCard(i,w);break
 case 'play':if(Race.canPlay(b,i)){PlayMotion.cue(b.hand[i],i);close();raceAction(()=>Race.play(b,i),i)}break
 case 'coach':modal('Playtest coach','<p>'+esc(coachTip(b))+'</p>');break
 case 'showHand':modal('Your hand',b.hand.map((c,j)=>btn('hand:'+j,thumb(c.art)+'<span><b>'+esc(c.name)+' · '+summaryCost(c)+'</b><small>'+effects[c.kind]+'</small></span>','item')).join('')||'<p>No cards in hand.</p>');break
 case 'enemy':inspect(b.enemy[i],'enemy',i);break
 case 'attack':close();raceAction(()=>Race.toggle(b,i));break
 case 'all':raceAction(()=>{const on=b.board.some(c=>c.ready&&!c.attacking);b.board.forEach(c=>{if(c.ready)c.attacking=on})});break
 case 'end':raceAction(()=>Race.end(b,!fast));break
 case 'skip':finishOpponent();break
 case 'speed':
  fast=!fast;save('fast',fast)
  if(fast&&b.pending)finishOpponent()
  else render()
  break
 case 'undo':if(undo){s.race=undo;undo=null;render()}break
 case 'concede':confirmAction('Concede game?','This game will count as a loss.','Concede',()=>raceAction(()=>{b.result='loss';b.log.push('T'+b.turn+' · Conceded')}));break
 case 'sideboard':s.phase='side';render(true);break
 case 'move':move(v,+w);break
 case 'revert':s.deck=clone(s.original);render();break
 case 'next':
  if(Decks.validate(s.deck).length)break
  s.onPlay=v==='Play'||(v==='auto'&&s.games.at(-1).result==='draw'&&s.onPlay)
  s.boarded=boardDiff();s.round++;if(s.paused)pause();deal();render(true);break
 case 'latest':$('turnFeed').scrollTop=$('turnFeed').scrollHeight;break
 case 'log':modal('Game log',logHTML(v===undefined?b.log:s.games[i].log));panel.querySelector('.log').scrollTop=1e7;break
 case 'detail':detail(i);break
 case 'saveNote':
  if(!noteSource)break
  Library.change('session',{...noteSource,note:$('notes').value},noteSource)
  noteSource=null;close()
  if(tab==='History')render()
  toast(Account.user?'Notes saved · syncing':'Notes saved')
  break
 case 'import':deckForm();break
 case 'edit':deckForm(i);break
 case 'export':{
  const url=URL.createObjectURL(new Blob([$('deckList').value],{type:'text/plain'}))
  const a=document.createElement('a');a.href=url;a.download='practice-deck.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);break
 }
 case 'profiles':{
  edit=Decks.parse($('deckList').value,$('deckName').value.trim()||'Imported deck')
  const errors=Decks.validate(edit)
  if(errors.length){$('errors').textContent=errors.slice(0,6).join(' ');break}
  enrich(edit);profileEditor();break
 }
 case 'backList':if(readProfiles())deckForm(editIndex,true);break
 case 'saveDeck':{
  if(!readProfiles())break
  const key=Library.change('deck',clone(edit),editSource)
  const idx=lists.findIndex(d=>d._key===key)
  editSource=null;close()
  if(tab==='My decks'){render();toast('Deck saved. Choose Practice to use it.')}
  else guard(()=>newSession(s.mode,idx))
  break
 }
 }
})
function openLesson(){
 const lesson={'#cast':2,'#haste':3}[location.hash]
 if(lesson!==undefined){
  tab='Learn'
  Academy.action('academy-open','Learn',String(lesson))
 }
}
function openReview(){
 if(!location.hash.startsWith('#review='))return
 try{
  Replay.shared(location.hash.slice(8))
  tab='History'
 }catch{toast('Unable to open that replay link.')}
}
window.addEventListener('hashchange',()=>{
 if(location.hash==='#walkthrough')return MatchReport.handle('report-tour')
 if(location.hash==='#cast'||location.hash==='#haste')openLesson()
 else if(location.hash.startsWith('#review=')){openReview();render(true)}
 else if(sections[location.hash]){tab=sections[location.hash];render(true);if(location.hash==='#coaches')Coaches.action('council-demo')}
})
openReview()
Online.init()
Account.init()
render()
openLesson()
if(location.hash==='#coaches')Coaches.action('council-demo')
if(location.hash==='#walkthrough')MatchReport.handle('report-tour')
