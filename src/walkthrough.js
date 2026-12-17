// Postgame only. Both tracks start from the same recorded decision.
const Walkthrough=(()=>{
 const roles={value:['Value',10],defense:['Defense',5],pressure:['Pressure',7]}
 let active,timer,observer
 const colors={block:'#83e9ff',play:'#ffdf8e',danger:'#ff916d',hit:'#f9cf81'}
 const key=(a,label,css='',attrs='')=>btn('walk-'+a,label,css,attrs)
 const frame=()=>active.lines[active.line][active.step]
 const motion=()=>document.body.dataset.motion==='on'&&!document.hidden
 const stop=()=>{clearTimeout(timer);if(active)active.playing=false}
 function clear(){
  stop()
  observer?.disconnect()
  active=null
 }
 function routes(){
  const board=document.querySelector('.walk-field')
  if(!active||!board)return
  const svg=board.querySelector('.walk-paths')
  const box=board.getBoundingClientRect()
  const rect=id=>board.querySelector('[data-anchor="'+id+'"]')?.getBoundingClientRect()
  const lines=frame().routes.map((path,i)=>{
   const a=rect(path.from),b=rect(path.to)
   if(!a||!b)return ''
   const dir=b.y>a.y?1:-1
   const x=a.x+a.width*.5-box.left,y=a.y+a.height*.5+dir*a.height*.34-box.top
   const endX=b.x+b.width*.5-box.left,endY=b.y+b.height*.5-dir*b.height*.45-box.top
   const midX=Math.max(12,Math.min(box.width-12,(x+endX)/2+dir*Math.min(70,box.width*.15)))
   const midY=(y+endY)*.5
   const d='M'+x+' '+y+' Q '+midX+' '+midY+' '+endX+' '+endY
   const angle=Math.atan2(endY-midY,endX-midX)*180/Math.PI
   const dot=motion()?'<circle r="3.3" fill="#fff6de"><animateMotion path="'+d+'" dur="1.5s" begin="-'+(i%3)*.3+'s" repeatCount="indefinite"/></circle>':''
   return '<g color="'+colors[path.type]+'"><path class="walk-shadow" d="'+d+'"/><path class="walk-route" d="'+d+'"/>'+
    '<circle cx="'+x+'" cy="'+y+'" r="4" fill="currentColor"/>'+
    '<path transform="translate('+endX+' '+endY+') rotate('+angle+')" d="M-13 -6 1 0 -13 6 -9 0Z" fill="currentColor"/>'+dot+'</g>'
  })
  svg.innerHTML=lines.join('')
 }
 function anchor(id){
  const match=frame().routes.find(r=>r.to===id||r.from===id)
  return 'data-anchor="'+id+'"'+(match?' data-path="'+match.type+'"':'')
 }
 function row(cards,zone){
  const slots=cards.map((c,i)=>{
   if(c.kind==='unknown')return '<span class="walk-hidden">'+icon('cards',24)+'Draw</span>'
   const unit=zone!=='hand'
   return '<div class="walk-token" title="'+esc(c.name)+'" '+anchor(zone+i)+'>'+art(c.art)+
    '<span>'+esc(c.name)+'</span><b>'+(unit?c.power+'/'+c.toughness:c.kind==='land'?'Land':ManaCost.inline(c))+'</b></div>'
  })
  if(zone==='ally'&&frame().routes.some(r=>r.to==='summon'))slots.push('<div class="walk-slot" '+anchor('summon')+'>'+icon('plus',18)+'Summon</div>')
  return '<div class="walk-army walk-'+zone+'">'+(slots.join('')||(zone==='hand'?'<small>Empty hand</small>':'<small>Empty board</small>'))+'</div>'
 }
 function stage(){
  const f=frame()
  const pool=f.routes.some(r=>r.to==='draw')?'<span '+anchor('draw')+'>Draw</span>':'<span '+anchor('mana')+'>'+icon('land',15)+' '+f.mana+' / '+f.lands+' '+(active.duel?'energy':'mana')+'</span>'
  return '<div class="walk-field">'+
   '<div class="walk-side"><span '+anchor('enemyLife')+'>'+icon('heart',16)+' '+Math.max(0,f.enemyLife)+'</span>Opponent</div>'+row(f.enemy,'enemy')+
   '<div class="walk-edge"></div>'+row(f.board,'ally')+
   '<div class="walk-side"><span '+anchor('allyLife')+'>'+icon('heart',16)+' '+Math.max(0,f.life)+'</span>You'+pool+'</div>'+
   '<div class="walk-bench" aria-hidden="true"></div>'+row(f.hand,'hand')+
   '<svg class="walk-paths" aria-hidden="true"></svg></div>'
 }
 function narrative(){
  const {finding:f,step,line,lines}=active
  const b=frame(),role=roles[f.coach]
  const last=step===lines[line].length-1
  const paths=b.routes.filter(r=>r.type!=='play').map(r=>'<div class="walk-pair" data-path="'+r.type+'">'+icon(r.type==='block'?'threat':'arrow',15)+'<span>'+esc(r.label)+'</span></div>').join('')
  return '<aside class="walk-aside"><div class="row">'+thumb(role[1])+'<div><div class="eyebrow">'+role[0]+' coach</div><small>Simulated · Turn '+f.turn+'</small></div></div>'+
   '<div aria-live="polite"><h3>'+esc(b.caption)+'</h3><p>'+esc(b.detail)+'</p></div>'+paths+
   '<div class="walk-callout"><b>'+(last?'What changed':'Why it matters')+'</b><p>'+esc(last?f.impact:f.why)+'</p></div></aside>'
 }
 function controls(){
  const {line,step,lines,playing}=active
  const total=lines[line].length,last=step===total-1
  return '<div class="walk-controls">'+key('prev','Previous','btn',step===0?'disabled':'')+
   '<div class="walk-dots">'+lines[line].map((f,i)=>key('step:'+i,i+1,'','aria-label="'+esc('Step '+(i+1)+', '+f.caption)+'" aria-pressed="'+(step===i)+'"')).join('')+'</div>'+
   (motion()?key('auto',icon(playing?'pause':'play',14)+(playing?'Pause':last?'Replay':'Play'),'btn'):'')+
   key('next',last?'Restart':'Next '+icon('right',14),'btn primary')+'</div>'
 }
 function draw(){
  const {finding:f,line,lines}=active
  const a=lines[0].at(-1),b=lines[1].at(-1)
  const gain=Math.max(0,b.life)-Math.max(0,a.life),extra=Math.max(0,a.enemyLife)-Math.max(0,b.enemyLife)
  const prevented=a.incoming-b.incoming
  const difference=prevented>0?prevented+' damage prevented':active.duel&&active.finding.plan.attackers?'Modeled scenario':gain>0?gain+' life saved':extra>0?extra+' more damage':b.lands>a.lands?'+'+(b.lands-a.lands)+' land':'Compare lines'
  const toggle=(n,label)=>key('line:'+n,label,'','aria-pressed="'+(line===n)+'"')
  const content='<div class="walk-head"><div>'+toggle(0,'Your play')+toggle(1,'Coach line')+'</div><strong>'+esc(difference)+'</strong></div>'+
   '<div class="walk-grid">'+stage()+narrative()+'</div>'+controls()
  const host=document.getElementById('walkthrough')
  if(!host||!panel.open){
   modal(f.title,'<div id="walkthrough">'+content+'</div>',true)
   panel.classList.add('walk-dialog')
  }else{
   const focus=document.activeElement?.dataset.a
   host.innerHTML=content
   if(focus?.startsWith('walk-'))host.querySelector('[data-a="'+focus+'"]')?.focus({preventScroll:true})
   LivingArt.sync()
  }
  observer?.disconnect()
  observer=new ResizeObserver(routes)
  observer.observe(panel.querySelector('.walk-field'))
  routes()
 }
 function schedule(){
  clearTimeout(timer)
  if(!active?.playing)return
  timer=setTimeout(()=>{
   if(!active||!panel.open||!motion())return stop()
   active.step++
   if(active.step===active.lines[active.line].length-1)stop()
   draw()
   schedule()
  },2150)
 }
 function open(game,finding){
  clear()
  const lines=CoachBoard.compare(game,finding)
  active={finding,lines,line:1,step:0,playing:false,duel:!!game.decisions}
  draw()
 }
 function handle(a,v){
  if(!active)return
  const wasPlaying=active.playing
  stop()
  const length=active.lines[active.line].length
  if(a==='walk-line'){active.line=Number(v);active.step=0}
  if(a==='walk-step')active.step=Number(v)
  if(a==='walk-prev')active.step=Math.max(0,active.step-1)
  if(a==='walk-next')active.step=(active.step+1)%length
  if(a==='walk-auto'&&!wasPlaying&&motion()){
   if(active.step===length-1)active.step=0
   active.playing=true
  }
  draw()
  schedule()
 }
 const dialog=document.getElementById('panel')
 dialog.addEventListener('close',()=>{if(!dialog.open)clear()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){stop();draw()}})
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{if(active){stop();draw()}})
 return {handle,open,clear}
})()
