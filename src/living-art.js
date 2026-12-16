// Small additive light passes in native tile coordinates. The original image,
// borders, type, stats and controls stay still underneath and above the light.
window.LivingArt=(()=>{
 const tau=2*Math.PI
 const {sin,cos}=Math
 const frac=v=>v-Math.floor(v)
 const seed=n=>frac(sin(71.3*n+82.4)*8731)
 const flareCache=new Map()
 const point=(ctx,x,y,r,color,a)=>{
  if(a<.01)return
  ctx.globalAlpha=Math.min(1,a)
  ctx.fillStyle=color
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
 }
 function light(ctx,x,y,rx,ry,color,a){
  if(a<.005)return
  if(!flareCache.has(color)){
   const stamp=document.createElement('canvas')
   stamp.width=stamp.height=96
   const g=stamp.getContext('2d')
   const gradient=g.createRadialGradient(48,48,0,48,48,48)
   gradient.addColorStop(0,color)
   gradient.addColorStop(.35,color+'85')
   gradient.addColorStop(1,color+'00')
   g.fillStyle=gradient;g.fillRect(0,0,96,96)
   flareCache.set(color,stamp)
  }
  ctx.globalAlpha=Math.min(1,a)
  ctx.drawImage(flareCache.get(color),x-rx,y-ry,2*rx,2*ry)
 }
 function line(ctx,x,y,x2,y2,color,w,a){
  ctx.globalAlpha=Math.min(1,a)
  ctx.lineWidth=w;ctx.strokeStyle=color
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
 }
 function glint(ctx,x,y,r,c,a){
  if(a<.01)return
  light(ctx,x,y,r*5,r*5,c,.55*a)
  point(ctx,x,y,r,'#fffbd4',a)
  if(r>1.4){
   line(ctx,x-r*2.4,y,x+r*2.4,y,c,.8,a*.75)
   line(ctx,x,y-r*3,x,y+r*3,c,.8,a*.75)
  }
 }
 // A warm updraft bends individual sparks. Avoid the center of face portraits.
 function sparks(g,t,mode){
  for(let i=0;i<26;i++){
   const f=frac(t*(.13+.23*seed(i))+seed(i+71))
   const y=320-270*f
   let x=seed(400+i)*256+sin(t*1.9+i*4+f*4)*9+f*11
   if(mode===4&&x>78&&x<213&&y<215)continue
   if(mode===7&&x>82&&y<200)continue
   const r=.6+seed(i+2)*1.3
   const a=sin(Math.PI*f)*(.68+.22*sin(t*6+i))
   light(g,x,y,4*r,5*r,'#ff6921',a*.72)
   line(g,x,y,x-1.3,y+2.7*r,'#ffb649',r,a)
   point(g,x,y,r*.75,'#fff8b2',a)
  }
 }
 function lava(g,t){
  const intensity=.32+.09*sin(t*3)+.07*sin(t*5.73)
  for(const [x,y,w,h] of [[99,263,61,35],[195,186,55,14],[101,172,50,10],[159,105,30,30],[42,302,55,15]]){
   light(g,x,y,w,h,'#ff5a19',intensity)
  }
  for(let i=0;i<21;i++){
   const u=frac(t*(.32+seed(i+53)*.33)+seed(i+4))
   const x=[94,100,106,59,156,161,174][i%7]+sin(t*2+i)*1.1
   const len=i%7<3?97:i%7===3?36:29
   const y=(i%7<4?171:144)+len*(.12*u+.88*u*u)
   light(g,x,y,3,5+11*u,'#ffac3d',.7*sin(Math.PI*u))
  }
  sparks(g,t,0)
 }
 function pollen(g,t,shade){
  for(let i=0;i<18;i++){
   const x=12+seed(i+14)*230+sin(i+t*.72)*12+sin(t*.31)*5
   const y=40+seed(i+43)*243+cos(t*.86+i*4)*11
   const a=Math.pow(.5+.5*sin(t*(1+seed(i))+i*7),2)*.87
   glint(g,x,y,1+seed(i+57)*1.1,shade,a)
  }
 }
 function forest(g,t){
  const x=213+sin(t*.44)*6
  for(let i=0;i<4;i++){
   const spread=50+i*28+cos(t*.54+i)*8
   const beam=g.createLinearGradient(x,96,x-spread,270)
   beam.addColorStop(0,'#fffbac00')
   beam.addColorStop(.34,'#ffffcd')
   beam.addColorStop(1,'#e8ffbd00')
   g.globalAlpha=.075+.04*sin(t*.8+i)
   g.fillStyle=beam
   g.beginPath();g.moveTo(x,99);g.lineTo(x-spread-16,270);g.lineTo(x-spread+20,270);g.fill()
  }
  light(g,x,113,49,39,'#fbffb7',.21+.13*sin(t*.9))
  pollen(g,t,'#ecff83')
 }
 function water(g,t,kind){
  const river=kind===2,swamp=kind===9
  const shade=river?'#ffda8f':swamp?'#e491ff':'#86efff'
  const source=river?[163,87]:swamp?[151,265]:[114,188]
  light(g,...source,54,41,shade,.22+.11*sin(t*.8))
  for(let i=0;i<38;i++){
   const f=frac(t*(.24+seed(133+i)*.32)+seed(222+i))
   const y=(river?231:swamp?227:135)+seed(i+62)*(river?86:swamp?76:138)+f*(river?11:3)
   const width=river?(y-210)*.81:101
   const x=(river?132+18*sin(y/16):125)+(seed(i+83)*2-1)*width+(river?cos(y/17):1)*f*12
   const a=Math.pow(sin(f*Math.PI),4)
   const w=1+seed(i)*6
   light(g,x,y,w*1.9,2.2,shade,a*.65)
   line(g,x-w,y,x+w,y+.3,'#fff9ea',1,a*.77)
  }
  if(swamp)pollen(g,t,'#ee93ff')
 }
 function fireball(g,t){
  light(g,77,204,69,49,'#ff8020',.31+.13*sin(t*5))
  for(let i=0;i<30;i++){
   const f=frac(t*(.32+seed(6+i)*.42)+seed(i))
   const x=74+f*164
   const y=217-f*211+(seed(i+44)-.5)*(72+f*73)+6*sin(3*f+i)
   const a=sin(Math.PI*f)*.88
   line(g,x,y,x+4+f*9,y-6-f*10,'#ff9531',1.2,a*.85)
   glint(g,x,y,.6+seed(i+18), '#ffb452',a)
  }
 }
 function vortex(g,t,voidMagic){
  const x=voidMagic?130:143,y=voidMagic?173:237
  const shade=voidMagic?'#dc7aff':'#6eeeff'
  light(g,x,y,77,77,shade,.23+.14*sin(t*1.8))
  for(let i=0;i<34;i++){
   const f=frac(seed(i+6)+t*.17)
   const r=5+(voidMagic?107:58)*(1-f)
   const angle=(i%4)*tau/4+f*4+t*.49+seed(i+5)*.35
   const px=x+cos(angle)*r,py=y+sin(angle)*r
   glint(g,px,py,1+seed(i+8),shade,.71*sin(Math.PI*f))
  }
 }
 function painted(g,k,t){
  const pulse=.5+.5*sin(t*1.9)
  switch(k){
   case 0:lava(g,t);break
   case 1:forest(g,t);break
   case 2:case 8:case 9:water(g,t,k);break
   case 3:case 12:{
    const ranger=k===3
    const x=ranger?81:122,y=ranger?325:200
    light(g,x,y,58,63,'#8cff43',.19+.21*pulse)
    for(let i=0;i<17;i++){
     const u=frac(seed(i+7)+t*(.14+.08*seed(i)))
     const angle=i*2.4+u*1.85
     const r=u*(ranger?134:158)
     glint(g,x+cos(angle)*r,y+sin(angle)*r-u*42,1.2+seed(i),'#c0ff68',sin(Math.PI*u)*.8)
    }
    break
   }
   case 4:
    sparks(g,t,4)
    for(const x of [145,198])light(g,x,161,15,10,'#ff7c16',.08+.42*pulse)
    light(g,41,117,44,50,'#ff6113',.26+.13*sin(t*3.8))
    break
   case 5:
    pollen(g,t,'#72ffdf')
    for(const [i,[x,y]] of [[65,74],[111,83],[146,89],[175,96],[218,89],[235,65],[159,47],[90,34],[32,55]].entries()){
     const a=Math.pow(.5+.5*cos(t*1.32-i*.87),5)
     light(g,x,y,23,23,'#cbff9b',a*.6)
     glint(g,x,y,2.3,'#ddffa4',a)
    }
    break
   case 6:fireball(g,t);break
   case 7:sparks(g,t,7);light(g,215,100,32,20,'#ff6128',.14+.29*pulse);break
   case 10:case 14:vortex(g,t,k===14);break
   case 11:
    for(const x of [131,150])light(g,x,55,16,10,'#cf68ff',.16+.51*pulse)
    light(g,144,209,30,34,'#d982ff',.2+.22*pulse)
    for(let i=0;i<9;i++){
     const u=frac(seed(i+88)+t*.16)
     light(g,15+seed(i+7)*222+15*sin(i+4*u),320-u*193,14,36,'#9a50ff',.17*sin(Math.PI*u))
    }
    break
   case 13:{
    const wave=Math.pow(.5+.5*sin(t*.98),14)
    for(const [x,y] of [[129,77],[143,128],[126,168],[128,230],[136,285]])light(g,x,y,41,61,'#9ddcff',.06+.46*wave)
    for(let i=0;i<34;i++){
     const a=frac(t*.66+seed(i+94))
     const x=seed(i+11)*290-41*a,y=310*a
     line(g,x,y,x-2,y+9,'#b5ceff',.9,.44*sin(a*Math.PI))
    }
    break
   }
   case 15:
    light(g,136,83,93,100,'#ffe29a',.09+.14*pulse)
    glint(g,178,80,1.6,'#fffeb2',pulse)
    for(let i=0;i<10;i++)light(g,frac(seed(i)+t*.025)*340-43,220+i*9,60,10,'#edd5ac',.075)
  }
 }
 function tile(canvas,t){
  const ctx=canvas.getContext('2d')
  const k=Number(canvas.parentElement.dataset.tile)
  // Match the 410% atlas crop, including the small inset at each seam.
  const offset=[.004,.335,.665,.996]
  const crop=n=>n*1.025-offset[n]*3.1
  const w=canvas.width,h=canvas.height
  ctx.resetTransform()
  ctx.clearRect(0,0,w,h)
  ctx.setTransform(w*1.025/256,0,0,h*1.025/384,crop(k%4)*w,crop(Math.floor(k/4))*h)
  ctx.globalCompositeOperation='lighter'
  ctx.lineCap='round'
  painted(ctx,k,t+canvas.phase)
  Familiars.paint(ctx,k,t+canvas.phase)
 }
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.inView=entry.isIntersecting
  schedule()
 })
 const resize=new ResizeObserver(entries=>{
  for(const {target:canvas,contentRect:r} of entries){
   const bg=canvas.classList.contains('horizon')
   const factor=Math.min(devicePixelRatio||1,bg?1:1.55,(bg?1440:352)/Math.max(1,r.width))
   canvas.width=Math.max(1,Math.round(r.width*factor))
   canvas.height=Math.max(1,Math.round(r.height*factor))
  }
 })
 let pending=0,previous=0,clock=0,targets=[]
 function enabled(){
  return document.body.dataset.motion==='on'&&!document.hidden
 }
 function visible(c){
  return c.inView&&c.isConnected&&c.inDialog===document.querySelector('dialog').open
 }
 function schedule(){
  if(!pending&&enabled()&&targets.some(visible))pending=requestAnimationFrame(frame)
 }
 function frame(timestamp){
  pending=0
  if(!enabled())return
  if(timestamp-previous>=1000/24-1){
   clock+=Math.min(80,timestamp-previous)/1000
   previous=timestamp
   for(const canvas of targets){
    if(!visible(canvas))continue
    if(canvas.classList.contains('horizon'))Horizon.paint(canvas,clock,document.body.dataset.field)
    else tile(canvas,clock)
   }
  }
  schedule()
 }
 function sync(){
  observer.disconnect();resize.disconnect()
  targets=[]
  if(document.body.dataset.motion!=='on')return
  const parent=document.querySelector('dialog[open]')||document
  const nodes=parent.querySelectorAll('.scene,.card > .art,.arena-picture > .art,.ac-feature > .art,.mode-art > .art,.unit .thumb .art,.walk-token > .art')
  let order=0
  for(const node of nodes){
   const bg=node.classList.contains('scene')
   if(document.body.dataset[bg?'sky':'cards']==='off')continue
   let canvas=node.querySelector(':scope > canvas')
   if(!canvas){
    canvas=document.createElement('canvas')
    canvas.className=bg?'horizon':'art-fx'
    canvas.setAttribute('aria-hidden','true')
    canvas.phase=seed(order+27)*18
    canvas.inDialog=parent!==document
    node.append(canvas)
   }
   order++
   observer.observe(canvas)
   resize.observe(canvas)
   targets.push(canvas)
  }
  schedule()
 }
 document.addEventListener('visibilitychange',schedule)
 return {sync}
})()
