// Animate only accepted moves. In a duel the server's public log is our
// source of truth, including when multiple plays arrive in one poll.
const PlayMotion=(()=>{
 'use strict'
 let previous,pending,layer,oldUnits=[]
 const $node=selector=>document.querySelector(selector)
 const list=selector=>Array.from(document.querySelectorAll(selector))
 const visible=()=>document.body.dataset.motion==='on'&&!document.hidden&&!!Element.prototype.animate
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
 const center=el=>{
  if(!el)return null
  const r=el.getBoundingClientRect()
  return r.width?{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}:null
 }
 const units=seat=>list('.battleline[data-seat="'+seat+'"] .unit')
 const life=seat=>$node('[data-life="'+seat+'"]')||$node('.arena h3[data-seat="'+seat+'"]')
 const tile=el=>el?.querySelector('.thumb')||el
 function cue(c,index){
  if(!c||!visible())return
  pending={card:c,from:center(list('.board .pile .card')[index]),time:performance.now()}
 }
 function before(){
  ManaFlow.before()
  if(!previous||!visible())return
  oldUnits=[0,1].map(seat=>units(seat).map(el=>center(tile(el))))
 }
 function spawn(kind,at,color){
  if(!layer){
   layer=document.createElement('div')
   layer.className='cast-layer'
   layer.setAttribute('aria-hidden','true')
   document.body.append(layer)
  }
  const el=document.createElement('div')
  el.className='cast-'+kind
  el.style.left=at.x+'px'
  el.style.top=at.y+'px'
  el.style.color=color
  layer.append(el)
  return el
 }
 function animate(el,frames,ms,delay=0,easing='ease-out'){
  const animation=el.animate(frames,{duration:ms,delay,easing,fill:'both'})
  animation.onfinish=animation.oncancel=()=>el.remove()
 }
 function burst(at,color,delay){
  const ring=spawn('halo',at,color)
  animate(ring,[{opacity:0,transform:'scale(.15)'},{opacity:1,offset:.22},
   {opacity:0,transform:'scale(1.45)'}],590,delay)
  for(let i=0;i<15;i++){
   const angle=2.4*i,dist=33+i*3,x=Math.cos(angle)*dist,y=Math.sin(angle)*dist
   const spark=spawn('ember',at,i%3?color:'#fff4be')
   animate(spark,[{opacity:0,transform:'scale(.25)'},{opacity:1,offset:.12},
    {opacity:.9,transform:'translate('+x*.75+'px,'+y*.75+'px)',offset:.43},
    {opacity:0,transform:'translate('+x+'px,'+(y+24)+'px) scale(.1)'}],440+i*17,delay)
  }
 }
 function bolt(from,to,color,delay){
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)
  const rot='rotate('+Math.atan2(dy,dx)+'rad) '
  const beam=spawn('bolt',from,color)
  beam.style.width=d+'px'
  animate(beam,[{opacity:0,transform:rot+'scaleX(0)'},{opacity:1,offset:.2},
   {transform:rot+'scaleX(1)',opacity:1,offset:.74},
   {transform:rot+'translateX('+d+'px) scaleX(0)',opacity:0}],370,delay,'ease-in')
 }
 function announce(text,at,color,delay,duration,kind='label'){
  const badge=spawn(kind,at,color)
  badge.textContent=text
  const mid='translate(-50%,-50%)'
  animate(badge,[{opacity:0,transform:mid+' translateY(10px)'},{opacity:1,transform:mid,offset:.14},
   {opacity:1,offset:.73},{opacity:0,transform:mid+' translateY(-22px)'}],duration,delay)
 }
 function reveal(event,m,delay,brief){
  const {seat,c,from,removed,position}=event
  const own=seat===m.seat,opponent=1-seat
  const rect=$node('.play-map .arena')?.getBoundingClientRect()
  const x=rect?rect.left+rect.width*.57:innerWidth*.5
  const y=rect?rect.top+rect.height*.48:innerHeight*.45
  const stage={x:clamp(x,82,innerWidth-82),y:clamp(y,126,innerHeight-119)}
  ManaFlow.cast({event,m,delay,stage,brief})
  const source=from||{x:stage.x,y:own?innerHeight-80:Math.max(35,(rect?.top||74)-16)}
  const spell=$node('.last-spell[data-seat="'+seat+'"]')
  const kind=c.kind
  const permanent=kind==='land'||kind==='threat'
  let target,impact,text
  if(kind==='land'){
   const lands=list('.land-row[data-seat="'+seat+'"] .played-land')
   target=lands[position]||lands.at(-1)
   text=m.duel?'+1 energy':'+1 mana'
  }else if(kind==='threat'){
   const army=units(seat)
   target=army[position]||army.at(-1)
   text=c.power+'/'+c.toughness
  }else if(kind==='burn'){
   target=life(opponent)
   text='−3 life'
  }else if(kind==='removal'){
   const index=previous.boards[opponent].indexOf(removed)
   impact=oldUnits[opponent]?.[index]
   target=$node('.battleline[data-seat="'+opponent+'"]')
   text=removed?'Removed '+removed:'Removal'
  }else{
   target=own?list('.board .pile .card').at(-1):life(seat)
   text=kind==='draw'?'+2 cards':'+1 card'
  }
  const color=({burn:'#ff8453',removal:'#c692ff',draw:'#7ddffa'})[kind]||tone[c.art]||'#f6ce87'
  const destination=impact||center(tile(target))||center(spell)||{x:stage.x,y:stage.y+45}
  const end={x:clamp(destination.x,16,innerWidth-16),y:clamp(destination.y,52,innerHeight-40)}
  const ghost=spawn('card',stage,color)
  ghost.dataset.kind=kind
  ghost.innerHTML=card(c,3)
  const w=clamp(innerWidth*.11,96,144)
  ghost.style.width=w+'px'
  const startScale=clamp((source.w||70)/w,.4,1.1)
  const start='translate('+(source.x-stage.x)+'px,'+(source.y-stage.y)+'px) scale('+startScale+') rotate('+(own?-9:8)+'deg)'
  const arrive='translate('+(end.x-stage.x)+'px,'+(end.y-stage.y)+'px) scale('+clamp((destination.w||48)/w,.18,.62)+')'
  const ms=brief?670:930
  animate(ghost,[{transform:start,opacity:.55},{transform:'translateY(-6px) scale(1.06) rotate(-2deg)',opacity:1,offset:.33},
   {transform:'translateY(0) scale(1)',opacity:1,offset:.58},
   {transform:permanent?arrive:'scale(.67)',opacity:permanent?.85:0,offset:.91},
   {transform:permanent?arrive:'scale(.55)',opacity:0}],ms,delay,'ease-in-out')
  const arriveAt=delay+ms*.78
  announce(c.name+' · '+text,{x:clamp(stage.x,innerWidth*.25,innerWidth*.75),y:stage.y+w*.72},color,delay+110,brief?865:1130)
  if(!permanent)bolt(stage,end,color,arriveAt-290)
  burst(end,color,arriveAt)
  if(kind==='burn'){
   CombatFX.burn(opponent,arriveAt)
   announce('−3',{x:end.x+20,y:end.y-24},color,arriveAt,900,'damage')
  }
  if(target){
   target.animate([{filter:'brightness(1)'},{filter:'brightness(1.8) saturate(1.35)',offset:.22},{filter:'brightness(1)'}],
    {duration:700,delay:arriveAt})
  }
 }
 // The duel log keeps its last 120 entries, so indexes alone are not stable.
 function additions(oldLog,log){
  let keep=Math.min(oldLog.length,log.length)
  while(keep&&!(oldLog.slice(-keep).every((item,i)=>log[i]===item)))keep--
  return log.slice(keep)
 }
 function snapshot(){
  if(tab==='Compete'){
   const m=Arena.motionState()
   if(!m?.view)return null
   const v=m.view
   return {duel:true,key:m.room||'local',seat:m.seat,turn:v.turn,mana:v.players.map(p=>p.mana),log:v.log.slice(),version:v.version,
    boards:v.players.map(p=>p.board.map(c=>c.name)),lands:v.players.map(p=>p.lands)}
  }
  if(tab!=='Practice'||!s.race)return null
  const r=s.race
  return {key:r,seat:0,turn:r.turn,mana:[r.mana,0],log:r.log.slice(),boards:[r.board.map(c=>c.name),r.enemy.map(c=>c.name)],lands:[r.lands,0]}
 }
 function after(){
  const m=snapshot()
  if(!visible()||!m||m.key!==previous?.key||m.seat!==previous.seat){
   layer?.replaceChildren()
   ManaFlow.reset()
   previous=m;pending=null;return
  }
  if(m.duel&&m.version===previous.version)return
  const logs=additions(previous.log,m.log)
  const plays=[]
  const count=previous.boards.map(row=>row.length),lands=previous.lands.slice()
  for(const [i,line] of logs.entries()){
   const match=m.duel?line.match(/^T\d+ · Player ([12]) · Played (.+)$/):line.match(/^T\d+ · Played (.+)$/)
   if(!match)continue
   const seat=m.duel?Number(match[1])-1:0
   const name=match[m.duel?2:1]
   const local=seat===m.seat&&pending?.card.name===name&&performance.now()-pending.time<20000
   const c=local?pending.card:Decks.profile(name)
   const removed=logs[i+1]?.match(/ · Removed (.+)$/)?.[1]
   plays.push({seat,c,turn:Number(line.match(/^T(\d+)/)?.[1]),from:local?pending.from:null,removed,position:c.kind==='land'?lands[seat]++:count[seat]})
   if(c.kind==='threat')count[seat]++
   if(local)pending=null
  }
  if(plays.length&&m.duel)Effects.impact('cast')
  ManaFlow.assign(plays,previous)
  const batch=plays.slice(-5)
  // The cast layer is capped, but a batched update can contain more hits.
  const skipped=plays.slice(0,-5).filter(event=>event.c.kind==='burn')
  skipped.forEach((event,i)=>CombatFX.burn(1-event.seat,400*(i+1)/skipped.length))
  batch.forEach((event,i)=>reveal(event,m,i*745,batch.length>1))
  previous=m
 }
 return {before,after,cue}
})()
