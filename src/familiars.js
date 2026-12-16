// Native 256 × 384 tile coordinates. The shared LivingArt clock handles the
// user's motion settings, hidden tabs, occlusion by dialogs and frame limits.
window.Familiars = (()=>{
 const {sin,cos,PI}=Math
 const loop=t=>t-Math.floor(t)
 const glowCache=new Map()
 function glow(g,x,y,w,h,color,a){
  if(a<.01)return
  let stamp=glowCache.get(color)
  if(!stamp){
   stamp=document.createElement('canvas')
   stamp.width=stamp.height=64
   const s=stamp.getContext('2d'), light=s.createRadialGradient(32,32,0,32,32,32)
   light.addColorStop(0,color)
   light.addColorStop(.27,color+'94')
   light.addColorStop(1,color+'00')
   s.fillStyle=light
   s.fillRect(0,0,64,64)
   glowCache.set(color,stamp)
  }
  g.globalAlpha=a
  g.drawImage(stamp,x-w,y-h,w*2,h*2)
 }
 function oval(g,x,y,w,h,color,a){
  g.globalAlpha=a;g.fillStyle=color
  g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fill()
 }

 // Two pairs of butterfly wings turn about the thorax. The smaller pair
 // lags the forewings, and the insect banks into a loose figure eight.
 function moth(g,t,x,y,dx,dy,size,color){
  const angle=t*.92,beat=t*19+1.4*sin(t*2.3)
  const bank=.48*cos(angle)+.23*sin(t*2.5)
  g.save()
  g.translate(x+dx*sin(angle)+5*cos(t*2),y+dy*sin(angle*2)+2*sin(beat))
  g.rotate(bank)
  g.scale(size,size)
  glow(g,0,0,25,23,color,.34)
  for(const side of [-1,1]){
   for(let j=1;j>=0;j--){
    const phase=beat-j*.63
    const tilt=.72+.62*cos(phase)+bank*side*.38
    const projection=.22+.78*Math.max(.06,cos(tilt))
    g.save()
    g.transform(side*projection,.23*sin(tilt),0,1,0,0)
    g.globalAlpha=.9
    g.fillStyle=color
    g.strokeStyle='#fffbd6'
    g.lineWidth=1.15
    g.beginPath()
    g.moveTo(0,0)
    if(j){
     g.bezierCurveTo(14,-3,14,5,9,9)
     g.quadraticCurveTo(6,9,4,14)
     g.lineTo(3,8)
     g.quadraticCurveTo(0,6,0,0)
    }else{
     g.bezierCurveTo(2,-7,10,-14,17,-13)
     g.quadraticCurveTo(15,5,0,0)
    }
    g.closePath();g.fill();g.stroke()
    g.globalAlpha=.57;g.lineWidth=1
    g.strokeStyle='#0d645e'
    g.beginPath();g.moveTo(1,0);g.lineTo(j?8:14,j?7:-10);g.stroke()
    if(!j)oval(g,11,-6,1.6,2,'#fffdea',.97)
    g.restore()
   }
   g.beginPath();g.moveTo(0,-2);g.quadraticCurveTo(0,-6,side*4,-9)
   g.lineWidth=.85;g.strokeStyle='#fff8b3';g.stroke()
  }
  oval(g,0,1,1.12,5,'#3c2f26',.9)
  oval(g,0,-4,1.5,1.6,'#fff8c3',1)
  g.restore()
 }

 // The shoulder leads the wrist, the outer feathers flex behind it.
 function birds(g,t,y,color,n){
  for(let i=0;i<n;i++){
   const p=loop(t*.059+i*.106)
   const beat=t*(10+i*.36)+i
   const flight=.18+.82*Math.max(0,cos(t*1.65+i))
   const wrist=-.25-.58*flight*sin(beat)
   const tip=wrist+.75*flight*cos(beat-.4)
   g.save()
   g.translate(p*320-30,y+sin(p*5+i*.7)*16+sin(beat)*2+i*6)
   const scale=9+i*2
   g.scale(scale,scale)
   g.rotate(.22*sin(p*8+i))
   g.fillStyle=color;g.globalAlpha=.82
   for(const side of [-1,1]){
    g.save();g.scale(side,1)
    g.beginPath();g.moveTo(0,.02)
    g.quadraticCurveTo(.33,wrist-.18,.57,wrist-.12)
    g.lineTo(1,tip)
    g.quadraticCurveTo(.64,wrist-.04,.52,wrist+.05)
    g.quadraticCurveTo(.21,wrist*.57,0,.19)
    g.closePath();g.fill();g.restore()
   }
   oval(g,0,.09,.11,.14,color,.93)
   g.restore()
  }
 }

 function drake(g,t){
  // Gliding sections between downstrokes, and a counterbalancing tail.
  const p=loop(t*.071+.12),beat=8*t+sin(2.1*t)
  const effort=.26+.74*Math.max(0,sin(t*1.83))
  g.save()
  g.translate(346*p-45,95-42*sin(PI*p)+4*effort*cos(beat))
  g.rotate(-.35*cos(PI*p))
  for(const far of [true,false]){
   const bend=beat+(far?.35:0)
   const elbow=-7-9*effort*cos(bend)
   const tip=elbow-7-16*effort*cos(bend-.89)
   const span=far?13:24
   g.fillStyle=far?'#702624':'#3a1520'
   g.globalAlpha=far?.73:.94
   g.beginPath();g.moveTo(-7,1)
   g.quadraticCurveTo(3,elbow*.5,6,elbow)
   g.lineTo(5,elbow-3);g.lineTo(3,elbow)
   g.quadraticCurveTo(-2,elbow-4,-span,tip)
   g.quadraticCurveTo(-span+2,tip*.58,-span+1,tip*.52)
   g.quadraticCurveTo(-11,tip*.42,-14,tip*.18)
   g.quadraticCurveTo(-8,tip*.3,-7,1)
   g.fill()
   if(far){
    g.fillStyle='#32101e';g.globalAlpha=.92
    const sway=sin(t*2.6)*4
    g.beginPath();g.moveTo(-37,5+sway)
    g.bezierCurveTo(-23,1-sway,-16,2,-9,-1)
    g.bezierCurveTo(3,-7,6,-1,11,-6)
    g.lineTo(10,-9);g.lineTo(15,-6);g.lineTo(21,-3)
    g.lineTo(13,-4);g.bezierCurveTo(7,2,0,4,-6,3)
    g.lineTo(-12,7);g.lineTo(-10,3)
    g.bezierCurveTo(-20,3,-24,1-sway,-37,5+sway)
    g.fill()
   }
  }
  g.restore()
 }

 // Short eyelid closures over the eye locations. The highlight follows a
 // shifting gaze. Between blinks the painted eyes show through unchanged.
 function gaze(g,t,points,period){
  const p=loop(t/period)*period
  const closed=Math.max(0,1-Math.abs(p-.115)/.11)
  for(const [x,y,angle,r] of points){
   g.save();g.translate(x,y);g.rotate(angle)
   if(closed>0){
    g.beginPath();g.ellipse(0,0,r,r*.56,0,0,2*PI);g.clip()
    g.globalAlpha=.98;g.fillStyle='#6a2b1b'
    g.fillRect(-r,-r,2*r,r*(.48+.9*closed))
    g.beginPath();g.moveTo(-r,0);g.quadraticCurveTo(0,r*(1.12*closed-.72),r,0)
    g.strokeStyle='#230c14';g.lineWidth=2;g.stroke()
   }
   glow(g,sin(t*1.3)*1.1,-1,3,3,'#fff9cf',(.52+.24*sin(2*t))*(1-closed))
   g.restore()
  }
 }

 // A short exhalation every few seconds. Successive plumes expand, cool
 // and rise at different rates once they leave the muzzle.
 function breath(g,t,kind){
  const [x,y,dx,dy,rate,period,color]=kind
  for(let i=0;i<11;i++){
   const age=loop((t-i*.067)/period)*period
   if(age>1.65)continue
   const q=age/1.65
   const r=3+18*q
   const spread=sin(4*i+t)*q*10
   const intensity=Math.pow(sin(PI*q),1.7)*rate
   glow(g,x+dx*q+spread,y+dy*q+cos(i*2.4)*q*6-16*q*q,r*1.4,r,color,intensity)
  }
 }

 // Wind-driven strands of fire and hair sample one travelling wave at
 // several points so the loose end trails the motion at the root.
 function strands(g,t,x,y,dx,dy,color,n){
  const vertical=Math.abs(dy)>Math.abs(dx)
  for(let i=0;i<n;i++){
   const phase=t*3.2+i*2.1
   const length=.74+.24*sin(phase*.35)
   g.lineWidth=1.2+i%2
   g.strokeStyle=color;g.globalAlpha=.39+.25*sin(phase)
   g.beginPath();g.moveTo(x,y)
   for(let j=1;j<=13;j++){
    const u=j/13
    const bend=u*(i*3+10*sin(phase-u*7))
    g.lineTo(x+dx*length*u+(vertical?bend:0),y+dy*length*u+(vertical?0:bend))
   }
   g.stroke()
  }
 }
 // Bright center cools to orange as the plume leaves the dragon's mouth.
 function exhale(g,t){
  const h=loop(t/3.75)
  if(h>=.45)return
  const heat=sin(PI*h/.45)**1.4
  glow(g,221,89,48,33,'#ff5618',heat*.7)
  for(let i=0;i<17;i++){
   const q=i/16
   const x=222+57*q*heat
   const y=89-q*q*9+q*4*sin(t*13-q*6)
   const r=heat*(4+q*16)*(1+.25*sin(t*18-q*8))
   glow(g,x,y,r*1.4,r,'#ff6a0d',heat*(1-q)*.85)
   glow(g,x,y,r,r*.6,'#ffffa2',heat*(1-q)*.85)
  }
 }
 const ranger=[[146,55,.02,8.8],[179,62,.15,7.2]]
 const fox=[[146,162,.42,8],[198,161,-.55,8]]
 const steam=[190,104,54,-6,.18,4.3,'#ceffef']
 const fire=[223,88,54,-8,.38,3.75,'#ffae37']
 const frost=[187,218,24,46,.11,3.18,'#ffce90']
 function paint(g,k,t){
  if(k===6||k===13)return
  g.save()
  g.globalCompositeOperation='source-over'
  g.globalAlpha=1
  const pulse=(1+sin(t*2.3))*.5
  switch(k){
   case 0: drake(g,t);break
   case 1: moth(g,t,77,220,37,24,1.13,'#60ffff');moth(g,t+1,158,150,31,20,.58,'#fff6a0');break
   case 2: birds(g,t,81,'#361922',4);break
   case 3:
    gaze(g,t,ranger,4.9)
    strands(g,t,110,99,-109,20,'#ffd181',4)
    moth(g,t,60,216,32,28,.94,'#8cff72')
    break
   case 4:
    gaze(g,t,fox,3.6)
    strands(g,t,92,171,-94,-49,'#ffd453',4)
    strands(g,t+1,99,207,-98,28,'#ff9b34',3)
    breath(g,t,frost)
    break
   case 5:
    glow(g,166,102,5,4,'#befff5',.42+.45*pulse)
    glow(g,171,150+4*sin(t*1.48),19,34,'#cefceb',.16*(1+sin(t*1.48)))
    moth(g,t,57,143,30,37,.83,'#99ffeb')
    breath(g,t,steam)
    break
   case 7:
    glow(g,202,69,8,7,'#ff8a2b',.36+.42*pulse)
    exhale(g,t);breath(g,t,fire)
    break
   case 8: birds(g,t+4,42,'#2f3a56',3);break
   case 9: moth(g,t,74,164,41,34,1.2,'#e4adff');break
   case 10: moth(g,t,206,161,22,41,.98,'#6eeeff');break
   case 11:
    glow(g,139,74,22,29,'#d5aeff',.22*pulse)
    strands(g,t,146,189,3,111,'#d7b6ff',3)
    break
   case 12:moth(g,t,118,169,67,59,1.1,'#9affe1');break
   case 14:moth(g,t+3,122,159,63,47,.84,'#ffafff');break
   case 15:birds(g,t+1,56,'#2b1d27',3);glow(g,180,76,5,5,'#fff7ad',pulse);break
  }
  g.restore()
 }
 return {paint}
})()
