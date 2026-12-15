// Visual feedback observes committed state. Nothing here advances a turn.
window.Effects = (() => {
  'use strict'
  const fields = [
    ['sunset','Sunset Citadel',0], ['moon','Moonveil',0], ['ember','Emberfall',1],
    ['grove','Verdant Hollow',3], ['storm','Stormreach',5]
  ]
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const select = query => document.querySelector(query)
  const list = query => [...document.querySelectorAll(query)]
  const completed = () => historyRows.length
  let options, audio, layer, last, origin
  const motion = () => options.motion && !reduce.matches && !!Element.prototype.animate
  const disabled = () => !motion() || document.hidden

  function configure() {
    if (!options) options = {...{field:'sunset',motion:true,audio:false,sky:true,cards:true},...get('effects',{})}
    const field = fields.find(([id,,threshold])=>id===options.field && threshold<=completed())
    document.body.dataset.field = field ? field[0] : 'sunset'
    document.body.dataset.motion = motion() ? 'on' : 'off'
    document.body.dataset.sky=options.sky?'on':'off'
    document.body.dataset.cards=options.cards?'on':'off'
    LivingArt.sync()
    const scene = select('.scene')
    if (scene && !scene.querySelector('.fx-mist')) {
      const mist = document.createElement('i')
      mist.className='fx-mist'
      scene.append(mist)
      for(let i=0;i<26;i++){
        const mote = document.createElement('i')
        mote.className='fx-mote'
        mote.style.cssText='left:'+(i*41%100)+'%;top:'+(9+i*17%64)+'%;animation-delay:-'+(i*43%129)/10+'s;animation-duration:'+(7+i*13%11)+'s'
        scene.append(mote)
      }
    }
  }
  reduce.addEventListener?.('change',configure)

  function settings(){
    const n=completed()
    const next=fields.find(f=>f[2]>n)
    const choices=fields.map(([id,name,min])=>'<option value="'+id+'" '+(document.body.dataset.field===id?'selected ':'')+(min>n?'disabled':'')+'>'+name+(min>n?' · '+min+' session'+(min===1?'':'s'):'')+'</option>').join('')
    return '<div class="fx-controls"><label>Battlefield palette<select id="fx-palette">'+choices+'</select></label><small>'+
      (next?'Finish '+(next[2]-n)+' more session'+(next[2]-n===1?'':'s')+' to unlock '+next[1]+'. A completed drill counts.':'All battlefield palettes unlocked.')+
      '</small><div class="row"><label><input id="fx-motion" type="checkbox" '+(options.motion?'checked':'')+'>Animations</label><label><input id="fx-sound" type="checkbox" '+(options.audio?'checked':'')+'>Sound effects</label></div>'+
      '<div class="row"><label><input id="fx-sky" type="checkbox" '+(options.sky?'checked':'')+'>Living landscape</label>'+
      '<label><input id="fx-cards" type="checkbox" '+(options.cards?'checked':'')+'>Animated card art</label></div>'+
      (reduce.matches?'<small>Motion is reduced by your device settings.</small>':'')+'</div>'
  }
  function apply(){
    if (!$('fx-palette')) return
    options={field:$('fx-palette').value,motion:$('fx-motion').checked,audio:$('fx-sound').checked,sky:$('fx-sky').checked,cards:$('fx-cards').checked}
    save('effects',options)
    configure()
    if(!motion())layer?.replaceChildren()
    sound([440,660])
  }

  function sound(notes){
    if(!options.audio || document.hidden || !window.AudioContext)return
    try {
      audio ||= new AudioContext()
      if(audio.state==='suspended') audio.resume().catch(()=>{})
      notes.forEach((hz,i)=>{
        const start=audio.currentTime+i*.068
        const wave=audio.createOscillator(), gain=audio.createGain()
        wave.frequency.value=hz
        gain.gain.setValueAtTime(.0001,start)
        gain.gain.exponentialRampToValueAtTime(.035,start+.012)
        gain.gain.exponentialRampToValueAtTime(.0001,start+.28)
        wave.connect(gain).connect(audio.destination)
        wave.start(start)
        wave.stop(start+.3)
      })
    } catch { /* The game remains usable when browser audio is unavailable. */ }
  }

  document.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse' || !options || disabled())return
    const card=event.target.closest('button.card')
    if(!card)return
    const box=card.getBoundingClientRect()
    const x=(event.clientX-box.left)/box.width, y=(event.clientY-box.top)/box.height
    card.style.setProperty('--shine-x',x*100+'%')
    card.style.setProperty('--shine-y',y*100+'%')
    card.style.setProperty('--pitch',(0.5-y)*11+'deg')
    card.style.setProperty('--yaw',(x-0.5)*12+'deg')
  },{passive:true})

  function spot(el){
    if(!el)return null
    const box=el.getBoundingClientRect()
    return {x:box.left+box.width/2,y:box.top+box.height/2}
  }
  function animate(node,frames,duration,delay=0){
    if(!node || disabled())return
    return node.animate(frames,{duration,delay,easing:'cubic-bezier(.18,.65,.3,1)',fill:'backwards'})
  }
  function sprite(type,at,color,frames,ms,delay=0){
    if(!at||disabled())return
    if(!layer){
      layer=document.createElement('div')
      layer.className='fx-layer'
      layer.setAttribute('aria-hidden','true')
      document.body.append(layer)
    }
    const node=document.createElement('span')
    node.className='fx-'+type
    node.style.cssText='left:'+at.x+'px;top:'+at.y+'px;color:'+color
    layer.append(node)
    const animation=animate(node,frames,ms,delay)
    animation.onfinish=()=>node.remove()
    return node
  }
  function burst(at,color,count=12,delay=0){
    if(!at||disabled())return
    sprite('ring',at,color,[{opacity:.85,transform:'scale(.1)'},{transform:'scale(1.15)',opacity:0}],380,delay)
    for(let i=0;i<count;i++){
      const angle=i*2.4,distance=23+Math.random()*53
      const x=Math.cos(angle)*distance,y=Math.sin(angle)*distance
      sprite('spark',at,color,[
        {opacity:1,transform:'scale(.3)'},
        {opacity:.95,transform:'translate('+x*.8+'px,'+y*.8+'px) rotate(45deg)',offset:.45},
        {opacity:0,transform:'translate('+x+'px,'+(y+18)+'px) scale(.1)'}
      ],390+Math.random()*310,delay)
    }
  }
  function trail(start,end,color){
    if(!start||!end||disabled())return
    const x=end.x-start.x,y=end.y-start.y,len=Math.hypot(x,y)
    const rot='rotate('+Math.atan2(y,x)+'rad) '
    const streak=sprite('streak',start,color,[
      {opacity:0,transform:rot+'scaleX(.01)'},
      {opacity:1,transform:rot+'scaleX(1)',offset:.6},
      {opacity:0,transform:rot+'translateX('+len+'px) scaleX(.01)'}
    ],310)
    streak.style.width=len+'px'
  }
  function deal(){
    const cards=list('.opening .hand .card')
    const center=spot(select('.opening .hand'))
    if(!center||disabled())return
    const positions=cards.map(spot)
    cards.forEach((node,i)=>{
      const x=center.x-positions[i].x, y=center.y-positions[i].y
      animate(node,[{opacity:.08,transform:'perspective(800px) translate('+x+'px,'+(y+22)+'px) scale(.56) rotateY(65deg) rotateZ(-8deg)'},{opacity:1,offset:.58},{}],390,36*i)
    })
  }

  // Preserve geometry before the board is replaced, even when a unit dies.
  function before(){
    if(!options)configure()
    if(!last?.battle || disabled())return
    const rows=list('.arena .battleline')
    origin={
      cards:list('.pile .card').map(spot),
      units:rows.map(row=>[...row.querySelectorAll('.unit')].map(spot)),
      life:list('.arena h3').map(spot),
      mana:spot(select('.arena .gold'))
    }
  }
  function combatLines(){
    const sorted=(cards,attacking)=>cards.map((c,i)=>({...c,i})).filter(c=>c.attacking===attacking).sort((a,b)=>b.power-a.power||b.toughness-a.toughness)
    const sides=[last.enemy,last.units]
    sides.forEach((cards,side)=>{
      const defenders=sorted(sides[1-side],false)
      sorted(cards,true).slice(0,7).forEach((a,i)=>{
        const target=defenders[i]?origin.units[1-side]?.[defenders[i].i]:origin.life[1-side]
        const color=side?'#ffdb92':'#ff8f89'
        trail(origin.units[side]?.[a.i],target,color)
        if(defenders[i])burst(target,color,6,100)
      })
    })
  }
  function feedback(b){
    const events=b.log.slice(last.events).map(line=>line.replace(/^T\d+ · /,''))
    if(!events.length)return
    const played=events[0].startsWith('Played ')
    const combat=events.some(row=>row.startsWith('Combat ·'))
    if(played)sound(b.lands>last.lands?[330,494]:[392,523])
    else if(combat)sound([147,110])
    if(!origin||disabled())return
    const life=list('.arena h3').map(spot)
    const mana=spot(select('.arena .gold'))
    const newUnits=list('.arena .battleline').map(row=>[...row.querySelectorAll('.unit')])
    if(played){
      const card=origin.cards[last.hand.indexOf(events[0].slice(7))]
      const removed=last.enemy.findIndex(c=>events[1]==='Removed '+c.name)
      let target=mana,color='#a0f3da'
      if(b.enemyLife<last.enemyLife){target=life[0]||origin.life[0];color='#ff8e60'}
      else if(b.board.length>last.units.length){target=spot(newUnits[1]?.at(-1));color='#ffdc91'}
      else if(removed>=0){target=origin.units[0]?.[removed];color='#d3a4ff'}
      else if(events[1]?.startsWith('Drew ')){target=spot(list('.pile .card').at(-1));color='#96d8ff'}
      if(!fast)trail(card,target,color)
      if(target)burst(target,color,fast?3:14)
    }
    if(combat&&!fast)combatLines()
    if(!fast){
      const draws=events.filter(e=>e.startsWith('Drew ')).length
      if(draws)for(const node of list('.pile .card').slice(-draws))animate(node,[{opacity:.2,transform:'perspective(700px) rotateY(65deg) translateY(-26px)'},{}],330)
      for(const [i,cards] of [b.enemy,b.board].entries()){
        if(cards.length>(i?last.units:last.enemy).length){
          const node=newUnits[i]?.at(-1)
          animate(node,[{opacity:.25,transform:'scale(.72)'},{transform:'scale(1.04)',offset:.72},{}],370)
          if(!played)burst(spot(node),'#ccb4ff',9)
        }
      }
    }
    for(const [i,loss] of [last.enemyLife-b.enemyLife,last.life-b.life].entries()){
      if(loss<=0)continue
      const target=life[i]||origin.life[i]
      if(!target)continue
      const number=sprite('amount',target,'#ffab8c',[{opacity:0,transform:'translate(42px,0)'},{opacity:1,offset:.23},{opacity:0,transform:'translate(42px,-48px)'}],fast?380:790)
      number.textContent='−'+loss
      if(!fast)burst(target,'#ff946d',8,105)
    }
  }
  function after(){
    if(!options)configure()
    LivingArt.sync()
    const b=s.race
    const battle=!!(b&&select('.board .arena'))
    const hand=select('.opening .hand')?s.hand:null
    if(hand&&hand!==last?.handRef){deal();sound([294,440])}
    if(last?.battle&&b&&last.race===b){
      feedback(b)
      if(b.result==='win'){
        sound([330,415,494,660])
        const title=spot(select('.review h2'))
        if(title)for(const dx of [-110,0,110])burst({x:title.x+dx,y:title.y},'#ffda8c',24,dx===0?0:130)
      }
    }
    last={handRef:hand,battle,race:b}
    if(battle)Object.assign(last,{life:b.life,enemyLife:b.enemyLife,events:b.log.length,lands:b.lands,
      hand:b.hand.map(c=>c.name),units:b.board.map(c=>({...c})),enemy:b.enemy.map(c=>({...c}))})
    origin=null
  }
  return {before,after,settings,apply}
})()
