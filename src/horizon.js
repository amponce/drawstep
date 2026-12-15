// Decorative layers in the original sky's coordinate space. The scene itself
// stays fixed, including at the breakpoints where the cover crop changes.
window.Horizon = (() => {
  'use strict'
  const {sin,cos,PI} = Math
  const mobile = matchMedia('(max-width:820px)')
  const colors = {
    sunset:'#ffca85', moon:'#c4d9ff', grove:'#ffebad', ember:'#ff9856', storm:'#ccaaff'
  }
  const windows = [
    [1647,127,6],[1646,169,7],[1650,173,5],[1637,184,4],[1614,193,4],
    [1609,194,3],[1576,221,4],[1588,221,4],[1549,235,4],[1487,264,3],
    [1698,188,4],[1704,188,4],[1747,221,4],[1797,246,3],[1803,246,4],
    [1657,275,3],[1678,276,3],[1716,278,3],[1728,277,3],[1751,276,3],
    [1774,307,3],[1888,274,5],[1897,276,5],[1798,386,4],[1819,381,4],
    [1846,375,4],[1856,377,4],[1764,402,4],[1450,396,3],[1465,397,3]
  ]
  const falls = [[1399,486,83,-15],[1809,506,137,-23],[1945,507,61,-12],[1208,518,46,-15]]
  // The high wisps move slowly. The bands closer to the viewer cross the
  // intervening ravines more quickly, flowing in the same general direction.
  const banks = [
    [620,104,760,110,4,.078],[1445,163,410,78,5,.086],
    [537,315,420,100,7,.19],[1130,349,610,80,8,.17],
    [790,403,1060,160,12,.22],[1486,380,284,105,9,.19],
    [1880,384,550,190,11,.23],[691,505,665,161,15,.22],
    [1460,535,812,203,19,.16],[1915,590,540,183,22,.14]
  ]
  const smooth = v=>v*v*(3-2*v)
  const mix = (a,b,t)=>a+(b-a)*t
  let mist,light,smoke
  function texture(w,h){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }
  function softDot(color){
    const c=texture(64,64),g=c.getContext('2d')
    const glow=g.createRadialGradient(32,32,0,32,32,32)
    glow.addColorStop(0,color)
    glow.addColorStop(.3,color+'92')
    glow.addColorStop(1,color+'00')
    g.fillStyle=glow
    g.fillRect(0,0,64,64)
    return c
  }

  // Build a single tile of tapered, multi-scale value noise, then advect it
  // across the landscape. No frame reads pixels from the underlying artwork.
  function vapor(){
    let seed=183
    const samples=Float32Array.from({length:8192},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    })
    function noise(u,v,n){
      const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y)
      const at=(dx,dy)=>samples[(((ix+dx)%n)*577+(iy+dy)*397)&8191]
      const tx=smooth(x-ix),ty=smooth(y-iy)
      return mix(mix(at(0,0),at(1,0),tx),mix(at(0,1),at(1,1),tx),ty)
    }
    const w=320,h=64,c=texture(w,h),ctx=c.getContext('2d')
    const pixels=ctx.createImageData(w,h)
    for(let j=0;j<h;j++){
      for(let i=0;i<w;i++){
        const x=i/w,y=j/h
        const v=y+.25*(noise(x,y*.5,6)-.5)
        const cloud=.51*noise(x,v*.35,10)+.3*noise(x,v*.32,23)+
          .14*noise(x,v*.23,52)+.05*noise(x,v*.25,120)
        const k=(i+j*w)*4
        pixels.data[k]=239
        pixels.data[k+1]=213
        pixels.data[k+2]=252
        pixels.data[k+3]=Math.max(0,cloud-.29)*425*sin(PI*y)**2*smooth(Math.min(1,x*5,(1-x)*5))
      }
    }
    ctx.putImageData(pixels,0,0)
    return c
  }

  function fog(g,t){
    for(let i=0;i<banks.length;i++){
      const [x,y,w,h,speed,alpha]=banks[i]
      const offset=(t*speed/w+i*.173)%1
      // Ease a second plume in as the leading edge dissipates.
      for(const p of [offset,offset-1]){
        const side=cos(p*PI*.5)**2
        if(side<.012)continue
        g.globalAlpha=alpha*side
        g.drawImage(mist,x+w*(p*.55-.5),y-h*.5+sin(t*.28+i)*4,w,h)
      }
    }
  }
  function sunlight(g,t,color){
    g.save()
    g.translate(1315,279)
    g.globalCompositeOperation='screen'
    const halo=g.createRadialGradient(0,0,0,0,0,258)
    halo.addColorStop(0,color)
    halo.addColorStop(.38,color+'70')
    halo.addColorStop(1,color+'00')
    g.fillStyle=halo
    g.globalAlpha=.17+.048*sin(t*.65)+.035*sin(t*1.04)
    g.fillRect(-258,-258,516,516)
    // Gaps in the cloud cover form soft, slightly shifting columns of light.
    for(let i=0;i<5;i++){
      g.save()
      g.rotate(.69+i*.09+.018*sin(.33*t+i))
      g.globalAlpha=.037+.024*cos(t*.45+i*2)
      g.scale(.074,1.18)
      g.fillRect(-260,0,520,260)
      g.restore()
    }
    g.restore()
  }

  function citadel(g,t){
    g.fillStyle='#ffdc98'
    for(let i=0;i<windows.length;i++){
      const [x,y,h]=windows[i]
      const pulse=.5+.38*sin(t*(1.1+.043*i)+i*8.17)+.12*sin(t*6+i)
      g.globalAlpha=.14+pulse*.61
      g.drawImage(light,x-h*2,y-h*2,h*4,h*4)
      g.globalAlpha=.16+pulse*.77
      g.fillRect(x-1,y-h*.5,2,h)
    }
    // The smoke follows the rightward wind and spreads as it rises.
    for(const [x,y,size] of [[1888,210,1],[1845,240,.62],[1740,304,.66],[1393,337,.44]]){
      for(let i=0;i<11;i++){
        const p=(t*.104+i/11+x*.007)%1
        const r=(4+17*p)*size
        const dx=size*(38*p*p+6*sin(t*.88-7*p+x)*p)
        g.globalAlpha=.135*sin(PI*p)
        g.drawImage(smoke,x+dx-r,y-63*size*p-r,2*r,2*r)
      }
    }
    // Fine flecks of spray accelerate down each fall.
    g.fillStyle='#e9dfff'
    for(const [x,y,h,dx] of falls){
      for(let i=0;i<12;i++){
        const p=(.48*t+i*.618)%1
        const q=p*p
        g.globalAlpha=.24*sin(PI*p)
        g.fillRect(x+dx*p+4*sin(i*27),y+h*q,1,1+7*q)
      }
    }
  }

  function flock(g,t){
    const p=((t+3)%29)/16
    if(p>1)return
    const alpha=Math.min(1,p*6,(1-p)*7)
    g.strokeStyle='#261b32'
    for(let i=0;i<7;i++){
      const rank=Math.ceil(i/2), side=i%2===0?1:-1
      const x=1565-627*p+rank*24+4*sin(t*.65+i)
      const y=132-56*sin(PI*p)+rank*side*9+4*sin(t*1.15+i*2.3)
      const span=5.5+1.5*cos(i*1.45)-2*p
      // Separate shoulder and wing-tip phases, with occasional gliding.
      const beat=t*(12.7+i*.37)+i*2
      const flap=smooth(Math.max(0,sin(t*.96+i*.41)))
      const wrist=-span*(.39+.32*flap*sin(beat))
      const tip=-span*(.34+.78*flap*sin(beat-.9))
      g.globalAlpha=alpha*(.74-p*.29)
      g.lineWidth=span*.24
      g.beginPath()
      g.moveTo(x-span,y+tip)
      g.quadraticCurveTo(x-span*.41,y+wrist*1.34,x,y)
      g.quadraticCurveTo(x+span*.36,y+wrist,x+span*.77,y+tip*.92)
      g.stroke()
    }
  }

  function paint(canvas,t,field){
    const g=canvas.getContext('2d')
    if(!g)return
    if(!mist){
      mist=vapor()
      light=softDot('#ffac50')
      smoke=softDot('#f0d8fa')
    }
    const {width:w,height:h}=canvas, scale=Math.max(w/2172,h/724)
    g.clearRect(0,0,w,h)
    g.save()
    g.setTransform(scale,0,0,scale,(w-2172*scale)*(mobile.matches ? .64 : .5),0)
    sunlight(g,t,colors[field]||colors.sunset)
    citadel(g,t)
    fog(g,t)
    flock(g,t)
    g.restore()
  }
  return {paint}
})()
