// All targets and impacts are derived from the engine's resolved hit pairs.
// This layer never dispatches moves or reads a hidden hand.
const CombatFX=(()=>{
 'use strict'
 const $el=selector=>document.querySelector(selector)
 const allowed=()=>document.body.dataset.motion==='on'&&!document.hidden&&!!Element.prototype.animate
 const bounded=(n,min,max)=>Math.max(min,Math.min(max,n))
 const gold='#ffd38c', coral='#ff9366', ice='#94edff'
 let last,anchors,stage,observed
 const sounds=new Set()
 const counters=new Set()
 const impacts=[]
 let lifeDelay=0
 const observer=new ResizeObserver(()=>drawPlan())
 function position(el){
  if(!el)return null
  const r=el.getBoundingClientRect()
  return r.width?{x:r.left+r.width/2,y:r.top+r.height/2}:null
 }
 function measure(){
  const board=$el('.play-map .arena')
  if(!board)return null
  return {
   center:position(board),
   life:[0,1].map(i=>position($el('[data-life="'+i+'"]'))),
   armies:[0,1].map(i=>Array.from(board.querySelectorAll('.battleline[data-seat="'+i+'"] .unit .thumb'),position))
  }
 }
 function snapshot(){
  if(tab==='Practice'&&s.race){
   const b=s.race
   return {key:b,report:b.lastCombat,result:b.result,seat:0,brief:fast,life:[b.life,b.enemyLife]}
  }
  if(tab!=='Compete')return null
  const m=Arena.motionState()
  if(!m?.view)return null
  const v=m.view
  const result=v.phase!=='done'?null:v.winner===null?'draw':m.local||v.winner===m.seat?'win':'loss'
  return {key:m.room||'local',local:m.local,report:v.lastCombat,result,seat:m.seat,life:v.players.map(p=>p.life)}
 }
 function drawPlan(){
  const board=$el('.play-map .arena')
  if(!board)return
  board.querySelector('.fight-plan')?.remove()
  const hits=battlefieldPlan()
  if(!hits?.length)return
  const points=measure(),rect=board.getBoundingClientRect()
  const paths=[]
  for(const h of hits){
   const start=points.armies[h.seat][h.attacker]
   const target=h.guard?points.armies[1-h.seat][h.blocker]:points.life[1-h.seat]
   if(!start||!target)continue
   const dir=target.y<start.y?-1:1
   const x=start.x-rect.left,y=start.y-rect.top+dir*16
   const ex=target.x-rect.left,ey=target.y-rect.top-dir*(h.guard?22:15)
   const bend=bounded((x+ex)*.5+(dir<0?45:-45),16,rect.width-16)
   const cy=(y+ey)*.5
   const color=h.guard?ice:h.seat===last?.seat?gold:coral
   const angle=Math.atan2(ey-cy,ex-bend)*180/Math.PI
   paths.push('<g color="'+color+'"><path class="route" d="M'+x+' '+y+' Q'+bend+' '+cy+' '+ex+' '+ey+'"/>'+
    '<path class="aim" transform="translate('+ex+' '+ey+') rotate('+angle+')" d="M-8 -4 0 0 -8 4"/></g>')
  }
  if(paths.length)board.insertAdjacentHTML('beforeend','<svg class="fight-plan" aria-hidden="true">'+paths.join('')+'</svg>')
 }
 function clear(){
  settle()
  stage?.getAnimations({subtree:true}).forEach(animation=>animation.cancel())
  stage?.replaceChildren()
  sounds.forEach(id=>clearTimeout(id))
  sounds.clear()
 }
 // The game has already applied all damage. Only animate the numeric text
 // node, never the underlying state, the heart, or a replayed attack.
 function settle(){
  for(const finish of counters)finish()
  counters.clear()
  lifeDelay=0
 }
 function rollLife(seat,from){
  const el=$el('[data-life="'+seat+'"]')
  const node=el?.lastChild
  if(node?.nodeType!==Node.TEXT_NODE)return
  const text=node.data,end=Number(text)
  if(!Number.isFinite(end)||from<=end)return
  const steps=impacts.filter(h=>h.seat===seat).sort((a,b)=>a.at-b.at)
  // Scripted burn and missed poll events are included in the final total.
  const remainder=from-end-steps.reduce((n,h)=>n+h.damage,0)
  if(remainder>0){
   const at=(steps.at(-1)?.at||0)+180
   // A scripted burn after combat has no card placement of its own.
   const target=steps.length&&position(el)
   if(target)label({x:target.x+24,y:target.y-22},'−'+remainder,coral,at,true)
   steps.push({damage:remainder,at})
  }
  const write=value=>node.data=text.replace(/-?\d+/,String(value))
  const timers=[]
  let animation,value=from
  function finish(){
   timers.forEach(clearTimeout)
   animation?.cancel()
   node.data=text
   counters.delete(finish)
  }
  counters.add(finish)
  write(from)
  for(const {at,damage} of steps){
   // A duel clamps overkill to zero. The solo result may go negative.
   value=Math.max(end,value-damage)
   const next=value
   lifeDelay=Math.max(lifeDelay,at)
   timers.push(setTimeout(()=>{
    if(!allowed()||!node.isConnected)return finish()
    write(next)
    animation?.cancel()
    animation=el.animate([{color:coral,textShadow:'0 0 16px #ff5b22',backgroundColor:'#ef553960'},{}],{duration:460})
    if(next===end)animation.onfinish=finish
   },at))
   if(next===end)break
  }
 }
 function burn(seat,at){impacts.push({seat,at,damage:3})}
 function sound(key,delay){
  const id=setTimeout(()=>{
   sounds.delete(id)
   if(allowed())Effects.impact?.(key)
  },delay)
  sounds.add(id)
 }
 function sprite(kind,at,color,delay,duration,frames){
  if(!stage){
   stage=document.createElement('div')
   stage.className='fight-stage'
   stage.setAttribute('aria-hidden','true')
   document.body.append(stage)
  }
  const node=document.createElement('div')
  node.className='fight-'+kind
  node.style.cssText='left:'+at.x+'px;top:'+at.y+'px;color:'+color
  stage.append(node)
  const anim=node.animate(frames,{duration,delay,fill:'both',easing:'linear'})
  anim.onfinish=anim.oncancel=()=>node.remove()
  return node
 }
 function label(at,text,color,delay,life=false){
  const pad=life?34:96
  const center={x:bounded(at.x,pad,innerWidth-pad),y:bounded(at.y,60,innerHeight-25)}
  const node=sprite(life?'life':'impact',center,color,delay,1040,[
   {opacity:0,transform:'scale(.65)'},{opacity:1,transform:'scale(1.14)',offset:.13},
   {opacity:1,transform:'scale(1) translateY(-4px)',offset:.23},
   {opacity:1,transform:'translateY(-12px)',offset:.71},{opacity:0,transform:'translateY(-35px)'}])
  node.textContent=text
 }
 function burst(at,color,delay,count){
  sprite('surge',at,color,delay,425,[{opacity:0,transform:'scale(.4)'},{opacity:.8,offset:.2},{opacity:0,transform:'scale(1.45)'}])
  sprite('wave',at,color,delay,500,[{opacity:0,transform:'scale(.24)'},{opacity:.94,offset:.15},{opacity:0,transform:'scale(1.5)'}])
  for(let i=0;i<count;i++){
   const a=i*2.4,r=35+i*3.6,x=r*Math.cos(a),y=r*Math.sin(a)
   sprite('splinter',at,i%3?color:'#ffefc2',delay,470+i*12,[
    {opacity:0,transform:'scale(.2)'},{opacity:1,offset:.12},
    {opacity:.92,transform:'translate('+x*.78+'px,'+y*.78+'px) rotate('+a+'rad)',offset:.45},
    {opacity:0,transform:'translate('+x+'px,'+(y+24)+'px) rotate('+a*2+'rad) scale(.28)'}])
  }
 }
 function breakApart(unit,at,color,delay){
  for(let i=0;i<6;i++){
   const x=(i%3-1)*48,y=Math.floor(i/3)*64
   const shard=sprite('avatar shard',at,color,delay,535+i*18,[
    {opacity:0},{opacity:1,offset:.05,transform:'scale(1)'},
    {opacity:.73,transform:'translate('+x*.5+'px,'+(y*.4-19)+'px) rotate('+(i-2)*8+'deg)',offset:.4},
    {opacity:0,transform:'translate('+x+'px,'+(y+35)+'px) rotate('+(i-2)*14+'deg) scale(.25)'}])
   shard.innerHTML=art(unit.art)
   shard.style.clipPath='inset('+Math.floor(i/3)*50+'% '+(2-i%3)*33.33+'% '+(1-Math.floor(i/3))*50+'% '+i%3*33.33+'%)'
  }
 }
 function charge(unit,start,end,color,delay,ms,lost){
  const dx=end.x-start.x,dy=end.y-start.y,dir=dy<0?-1:1
  const move=(x,y,scale,angle)=>'translate('+x+'px,'+y+'px) scale('+scale+') rotate('+angle+'deg)'
  const frames=[
   {opacity:0,transform:move(0,0,.84,0)},
   {opacity:1,offset:.1,transform:move(0,0,1,0)},
   {opacity:1,offset:.29,transform:move(-dx*.07,-dir*14,1.16,dir*8)},
   {opacity:1,offset:.47,transform:move(dx*.45+dir*15,dy*.4,1.27,-dir*6)},
   {opacity:1,offset:.6,transform:move(dx,dy,1,-dir*3)},
   {opacity:lost?0:.98,offset:.68,transform:move(dx*.94,dy*.92,.95,dir*5)},
   {opacity:0,transform:lost?move(dx,dy,.15,0):move(0,0,.9,0)}]
  sprite('avatar',start,color,delay,ms,frames).innerHTML=art(unit.art)
  if(lost)breakApart(unit,end,color,delay+.6*ms)
 }
 function contact(h,i,board,m,delay,at){
  const ms=m.brief?480:810
  const blocked=!!h.guard
  const side=h.seat,other=1-side
  const dir=m.seat===side?-1:1
  const color=blocked?ice:coral
  const safe=p=>({x:bounded(p.x,30,innerWidth-30),y:bounded(p.y,52,innerHeight-50)})
  const from=safe(board.armies[side][h.attacker]||board.life[side]||board.center)
  const to=safe(blocked?board.armies[other][h.blocker]||board.center:board.life[other]||board.center)
  const mid=blocked?{x:(from.x+to.x)/2,y:(from.y+to.y)/2}:to
  const meet={x:mid.x,y:mid.y-dir*(blocked?24:18)}
  charge(h.unit,from,meet,gold,delay,ms,h.attackerLost)
  if(blocked){
   const guard={x:mid.x,y:mid.y+dir*24}
   charge(h.guard,to,guard,ice,delay,ms,h.blockerLost)
   sprite('shield',mid,ice,at,550,[{opacity:0,transform:'scale(.5)'},{opacity:1,offset:.18,transform:'scale(1.1)'},{opacity:0,transform:'scale(1.45)'}]).innerHTML=icon('threat',54)
   const outcome=h.attackerLost&&h.blockerLost?'Both defeated':h.attackerLost?'Attacker defeated':h.blockerLost?'Blocker defeated':'Blocked'
   label({x:mid.x+75,y:mid.y},outcome,ice,at)
  }else if(h.damage>0){
   label({x:mid.x+36+i%3*34,y:mid.y-20},'−'+h.damage,'#ffd3ac',at,true)
  }else label(mid,'No damage',gold,at)
  burst(mid,color,at,m.brief?6:13)
  if(i<3)sound(blocked?'block':'hit',at)
 }
 function finish(result,delay){
  const target=$el('.duel-sigil')||$el('.review h2')
  const at=position(target)
  if(!at||result==='draw')return
  const win=result==='win'
  sound(result,delay)
  burst(at,win?gold:'#b09ed5',delay,win?22:9)
  target.animate([{transform:'scale(.97)'},{transform:'scale(1.09)',offset:.32},{transform:'none'}],{delay,duration:680})
 }
 function play(report,m,board,live=false){
  if(!board||!report?.hits?.length)return 0
  // Bound work for large boards. The log retains every resolved pairing.
  const hits=report.hits
  const spacing=Math.min(m.brief?130:265,(m.brief?450:1000)/Math.max(1,hits.length-1))
  hits.forEach((h,i)=>{
   const at=i*spacing+.6*(m.brief?480:810)
   if(i<8)contact(h,i,board,m,i*spacing,at)
   if(live&&h.damage>0&&!h.guard)impacts.push({seat:1-h.seat,damage:h.damage,at})
  })
  return spacing*(hits.length-1)+(m.brief?460:780)
 }
 function replay(report){
  if(!allowed()||!last)return
  clear()
  // Replays can outlive both creatures and even the whole battlefield.
  // Stage the two formations around the center without assuming any of
  // the original units still occupy the same slots.
  const board=measure()
  const center=board?.center||{x:innerWidth/2,y:innerHeight*.48}
  const gap=Math.min(innerHeight*.16,110)
  const life=[0,1].map(i=>board?.life[i]||{x:center.x,y:center.y+(i===last.seat?gap:-gap)})
  const armies=[[],[]]
  for(const [i,h] of report.hits.entries()){
   const x=center.x+(i%3-1)*Math.min(innerWidth*.12,70)
   const dir=h.seat===last.seat?1:-1
   armies[h.seat][h.attacker]={x,y:center.y+dir*gap}
   if(h.guard)armies[1-h.seat][h.blocker]={x:x+32,y:center.y-dir*gap}
  }
  play(report,last,{center,life,armies})
 }
 function before(){
  settle()
  impacts.length=0
  anchors=allowed()?measure():null
 }
 function after(){
  const m=snapshot()
  const board=$el('.play-map .arena')
  if(observed!==board){
   observer.disconnect()
   observed=board
   if(board)observer.observe(board)
  }
  if(allowed()&&last){
   const handoff=!m&&last.local&&tab==='Compete'?Arena.localCombat?.():null
   const report=handoff||m?.report
   if(handoff||m?.key===last.key){
    const justResolved=report?.id>(last.report?.id??-1)
    // The full report is retained for replay. In paced solo play the first
    // attack was already shown before the opponent's turn began.
    const response=justResolved&&tab==='Practice'&&report.turn===last.report?.turn
    const fresh=response?{hits:report.responseHits||report.hits.slice(last.report.hits.length)}:report
    if(anchors&&justResolved){
     anchors.life=anchors.life.map((old,i)=>position($el('[data-life="'+i+'"]'))||old)
    }
    const delay=justResolved?play(fresh,last,anchors,true):0
    if(anchors)last.life.forEach((from,seat)=>rollLife(seat,from))
    if(m?.result&&!last.result)finish(m.result,delay)
   }else clear()
  }else clear()
  last=m
  if(board)drawPlan()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
 for(const key of ['pointerdown','keydown'])document.addEventListener(key,settle,{passive:true,capture:true})
 new MutationObserver(()=>{if(!allowed())clear()}).observe(document.body,{attributes:true,attributeFilter:['data-motion']})
 return {before,after,replay,burn,lifeDelay:()=>lifeDelay}
})()
