// The simulator spends lands from left to right. Track each accepted cost
// before trimming an animation batch, even if a turn change refilled the pool.
const ManaFlow=(()=>{
 'use strict'
 function assign(plays,previous){
  const total=previous.lands.slice()
  const used=total.map((n,seat)=>n-previous.mana[seat])
  const lastTurn=total.map(()=>previous.turn)
  for(const e of plays){
   const {c,seat,turn}=e
   e.sources=[]
   if(turn!==lastTurn[seat])used[seat]=0
   lastTurn[seat]=turn
   if(c.kind==='land'){total[seat]++;continue}
   if(!Number.isInteger(c.cost)||c.cost<=0)continue
   const start=used[seat]
   used[seat]+=c.cost
   if(start>=0&&used[seat]<=total[seat]){
    e.sources=Array.from({length:c.cost},(_,i)=>start+i)
   }
  }
 }
 const palette=['#ff8849','#77f4a4','#ffd689','#81e699','#ffa55d','#85edbc','#ff9766','#ff7642',
  '#66d8ff','#d299ff','#74dcff','#ac9bff','#b1fb73','#87b5ff','#cb87ff','#ffdc86']
 const clamp=x=>Math.max(0,Math.min(1,x))
 const tau=Math.PI*2
 let last=[],rays=[],frame=0,canvas,ctx
 const allowed=()=>document.body.dataset.motion==='on'&&!document.hidden
 function lands(seat){
  return [...document.querySelectorAll('.land-row[data-seat="'+seat+'"] .played-land')].map(el=>{
   const r=el.getBoundingClientRect()
   return {x:r.left+r.width*.4,y:r.top+r.height*.44,color:palette[Number(el.querySelector('.art')?.dataset.tile)]||'#f5c986',el}
  })
 }
 function before(){
  if(allowed())last=[lands(0),lands(1)]
 }
 function reset(){
  cancelAnimationFrame(frame)
  canvas?.remove()
  canvas=ctx=null;frame=0;rays=[];last=[]
 }
 function glow(x,y,r,color,alpha){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#fffadc');g.addColorStop(.23,color);g.addColorStop(1,color+'00')
  ctx.fillStyle=g
  ctx.globalAlpha=clamp(alpha)
  ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 function arc(r,p,phase,amount){
  const edge=Math.sin(p*Math.PI)
  return [r.x+(r.end.x-r.x)*p+edge*amount*Math.cos(phase),
          r.y+(r.end.y-r.y)*p+edge*(r.bend+amount*Math.sin(phase))]
 }
 function draw(r,t){
  const {x,y,color}=r
  const pulse=Math.sin(Math.PI*clamp(t*2.25))
  glow(x,y,34,color,.83*pulse)
  ctx.globalAlpha=pulse;ctx.strokeStyle=color;ctx.lineWidth=1.6
  ctx.beginPath();ctx.arc(x,y,8+17*pulse,t*7,t*7+tau*.83);ctx.stroke()
  const u=clamp((t-.08)/.71)
  const head=u*u*(3-2*u),tail=clamp((t-.33)/.59)
  const opacity=clamp((1-t)*4)*clamp(t*8)
  if(head>tail){
   // Two interlaced filaments curl around a bright core. The moving tail
   // contracts onto the spell, rather than blinking out at the source.
   for(let strand=0;strand<3;strand++){
    ctx.beginPath()
    for(let i=0;i<=24;i++){
     const p=tail+(head-tail)*i/24
     const pt=arc(r,p,p*tau*1.4-t*6+strand*Math.PI,strand?10:0)
     ctx.lineTo(...pt)
    }
    if(!strand){
     ctx.strokeStyle=color;ctx.globalAlpha=.17*opacity;ctx.lineWidth=12;ctx.stroke()
     ctx.globalAlpha=.59*opacity;ctx.lineWidth=5;ctx.stroke()
    }
    ctx.strokeStyle=strand?color:'#fff9d9';ctx.lineWidth=strand?1.2:1.6;ctx.globalAlpha=opacity;ctx.stroke()
   }
   const [px,py]=arc(r,head,0,0)
   glow(px,py,25,color,opacity)
   glow(px,py,8,color,opacity)
   for(let i=0;i<13;i++){
    const p=tail+(head-tail)*i/13
    const [sx,sy]=arc(r,p,i*2.4+t*4,13+7*Math.sin(i*13))
    glow(sx,sy,2+i%3,color,opacity*(.42+i/24))
   }
  }
  if(t>.55)glow(r.end.x,r.end.y,48,color,.74*Math.sin(Math.PI*(t-.55)/.45))
 }
 function tick(now){
  if(!allowed())return reset()
  rays=rays.filter(r=>now<r.start+r.duration)
  if(!rays.length)return reset()
  ctx.clearRect(0,0,innerWidth,innerHeight)
  for(const r of rays)if(now>=r.start)draw(r,(now-r.start)/r.duration)
  frame=requestAnimationFrame(tick)
 }
 function cast({event,m,delay,stage,brief}){
  if(!allowed()||!event.sources?.length)return
  const sources=lands(event.seat)
  const n=event.sources.length
  const sign=event.seat===m.seat?-1:1
  const w=Math.max(96,Math.min(144,innerWidth*.11))
  const duration=brief?485:680
  event.sources.forEach((index,i)=>{
   const src=sources[index]||last[event.seat]?.[index]
   if(!src)return
   const {x,y,el,color}=src
   const offset=(i-(n-1)/2)/Math.max(n,1)
   const stagger=n===1?0:i/(n-1)*duration*.18
   const end={x:stage.x+Math.sign(x-stage.x)*w*.48,y:stage.y+offset*w*.9}
   const bend=sign*(Math.min(100,Math.hypot(x-end.x,y-end.y)*.3)+offset*78)
   if(el.isConnected)el.animate([
    {filter:'brightness(1.05) saturate(1.15)',transform:'translateY(-2px)'},
    {filter:'brightness(1.65) saturate(1.35)',boxShadow:'0 0 16px '+color,transform:'translateY(-6px)',offset:.24},
    {transform:'translateY(3px) rotate(12deg)',offset:.65},{}
   ],{duration,delay:delay+stagger,easing:'ease-out'})
   // Limit GPU and fill-rate costs on unusually large imported casts.
   if(n<=10||Math.floor(i*10/n)!==Math.floor((i-1)*10/n))
    rays.push({x,y,end,bend,color,start:performance.now()+delay+stagger,duration})
  })
  if(!rays.length||frame)return
  canvas=document.createElement('canvas')
  canvas.className='mana-current'
  canvas.setAttribute('aria-hidden','true')
  const scale=Math.min(devicePixelRatio||1,1.75,2200/innerWidth)
  canvas.width=Math.ceil(innerWidth*scale)
  canvas.height=Math.ceil(innerHeight*scale)
  ctx=canvas.getContext('2d')
  if(!ctx)return reset()
  ctx.scale(scale,scale)
  ctx.globalCompositeOperation='lighter'
  ctx.lineCap='round'
  document.body.append(canvas)
  frame=requestAnimationFrame(tick)
 }
 if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  window.addEventListener('resize',reset)
 }
 return {assign,cast,before,reset}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=ManaFlow
