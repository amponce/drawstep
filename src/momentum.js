// Life only. A duel's private recording has no opponent-only turns or final
// post-combat snapshot. Its samples are deliberately labeled separately.
;(function(root, replay){
 'use strict'
 const cache=new WeakMap()
 const active=new WeakMap()
 let latest
 function samples(game){
  if(!game||game.missing)return []
  if(cache.has(game))return cache.get(game)
  const turns=new Map()
  function add(turn,you,rival){
   if(Number.isInteger(turn)&&Number.isFinite(you)&&Number.isFinite(rival)){
    turns.set(turn,{turn,you,rival})
   }
  }
  if(game.decisions){
   for(const {seat,view} of game.decisions){
    if(!turns.has(view.turn))add(view.turn,view.players[seat].life,view.players[1-seat].life)
   }
  }else if(game.tape){
   const frames=replay.frames(game.tape)
   add(0,frames[0].life,frames[0].enemyLife)
   // An end-turn action advances the turn number as well as resolving damage.
   for(let i=1;i<frames.length;i++)add(frames[i-1].turn,frames[i].life,frames[i].enemyLife)
  }
  const series=[...turns.values()]
  cache.set(game,series)
  return series
 }
 const label=t=>t?'Turn '+t:'Start'
 const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
 const fmt=n=>Number(n.toFixed(2))
 function build(current,index){
  const {games,findings}=current.report
  const game=games[index],data=samples(game)
  const lo=Math.min(0,...data.map(p=>Math.min(p.you,p.rival)))
  const hi=Math.max(1,...data.map(p=>Math.max(p.you,p.rival)))
  const points=data.map(({turn,you,rival},i)=>{
   const flag=findings.findIndex(f=>f.game===index&&f.turn===turn&&turn!==0)
   const x=data.length===1?50:fmt(i*100/(data.length-1))
   const y=n=>fmt((hi-n)*100/(hi-lo))
   return {turn,you,rival,flag,x,top:y(you),other:y(rival),
     title:findings[flag]?.title,severity:findings[flag]?.severity}
  })
  const best=findings.find(f=>f.game===index&&f.turn>0)
  const initial=points.findIndex(p=>p.turn===best?.turn)
  return {points,index,hi,lo,selected:initial>=0?initial:points.length-1,duel:!!game.decisions}
 }
 function line(points,key,style){
  if(points.length<2)return ''
  const d=points.map((p,i)=>(i?'L':'M')+p.x+','+p[key]).join(' ')
  return '<path fill="url(#momentum-'+style+')" d="'+d+' L100,100 L0,100 Z"/>'+
   '<path class="momentum-line '+style+'" d="'+d+'" vector-effect="non-scaling-stroke"/>'
 }
 function summary(p){
  return label(p.turn)+' · You '+p.you+' life · Opponent '+p.rival+' life'
 }
 function decision(p){
  if(p.flag<0)return '<span>'+(p.turn?'No decision flagged on this turn.':'Opening totals')+'</span>'
  return '<button class="'+p.severity+'" data-a="momentum-flag">'+escape(p.title)+' <span aria-hidden="true">↗</span></button>'
 }
 function graph(current,state){
  const {points,index,lo,hi,selected,duel}=state
  if(!points.length)return '<small>No life totals were recorded for this game.</small>'
  const pick=points[selected],last=points.length-1
  const tags=points.map((p,i)=>{
   const pos=' style="left:'+p.x+'%"'
   const f=current.report.findings[p.flag]
   const show=(i===0||i===last||i%Math.ceil(points.length/5)===0&&last-i>last*.1)
   return (show?'<span class="momentum-label"'+pos+'>'+label(p.turn)+'</span>':'')+
    (f?'<i class="momentum-flag '+f.severity+'"'+pos+'></i>':'')
  }).join('')
  const gradients=['player','rival'].map(c=>'<linearGradient id="momentum-'+c+'" x2="0" y2="1"><stop stop-color="var(--'+c+')" stop-opacity=".17"/><stop offset="1" stop-color="var(--'+c+')" stop-opacity="0"/></linearGradient>').join('')
  const mid=Math.round((hi+lo)/2)
  const marks=lo<0?[hi,0,lo]:[hi,mid,lo]
  const ticks=[...new Set(marks)].filter(t=>t===0||Math.abs(t)/(hi-lo)>.18).map(t=>'<div class="momentum-rule'+(t===0&&lo<0?' zero':'')+'" style="top:'+fmt(100*(hi-t)/(hi-lo))+'%"><span>'+t+'</span></div>').join('')
  const note=duel?'Life before your first action on each recorded turn. Other turns are omitted.':'Life after your last recorded action each turn, including any resolved response.'
  return '<div class="momentum-status"><strong data-life-turn>'+label(pick.turn)+'</strong>'+
   '<span class="player">You <b data-life-you>'+pick.you+'</b></span><span class="rival">Opponent <b data-life-rival>'+pick.rival+'</b></span></div>'+
   '<div class="momentum-plot">'+ticks+'<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><defs>'+gradients+'</defs>'+
   line(points,'top','player')+line(points,'other','rival')+'</svg>'+tags+
   '<div class="momentum-pin" style="left:'+pick.x+'%"><i class="player" style="top:'+pick.top+'%"></i><i class="rival" style="top:'+pick.other+'%"></i></div>'+
   '<input class="momentum-slider" type="range" aria-label="Life totals, game '+(index+1)+'" min="0" max="'+last+'" step="1" value="'+selected+'" aria-valuetext="'+summary(pick)+'" '+(last?'':'disabled')+'></div>'+
   '<div class="momentum-foot"><small>'+(last?'Slide to inspect. ':'')+note+'</small><div class="momentum-decision">'+decision(pick)+'</div></div>'
 }
 function render(current){
  const {report,filter}=current
  latest=null
  if(!report.games.length)return ''
  const first=report.games.findIndex(g=>samples(g).length)
  if(first<0)return ''
  const index=filter<0?first:filter
  const state=build(current,index)
  active.set(current,state)
  latest=state
  const menu=report.games.length>1?'<label>Game<select aria-label="Chart game" class="momentum-game">'+
   report.games.map((g,i)=>'<option value="'+(i+1)+'" '+(index===i?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select></label>':''
  return '<section class="box momentum" aria-label="Match momentum"><div class="momentum-heading"><h3>Match momentum</h3>'+
   '<span>Life totals</span>'+menu+'</div>'+graph(current,state)+'</section>'
 }
 function action(a,v,w,current){
  if(a!=='momentum-flag'||!current)return
  const state=active.get(current)
  const index=state?.points[state.selected]?.flag
  if(index>=0)MatchReport.handle('report-turn',String(index))
 }
 function selectPoint(input,index){
  const section=input.closest('.momentum')
  const state=latest
  const p=state?.points[index]
  if(!section||!p||state.selected===index)return
  state.selected=index
  input.value=index
  input.setAttribute('aria-valuetext',summary(p))
  const pin=section.querySelector('.momentum-pin')
  pin.style.left=p.x+'%'
  pin.querySelector('.player').style.top=p.top+'%'
  pin.querySelector('.rival').style.top=p.other+'%'
  section.querySelector('[data-life-turn]').textContent=label(p.turn)
  section.querySelector('[data-life-you]').textContent=p.you
  section.querySelector('[data-life-rival]').textContent=p.rival
  section.querySelector('.momentum-decision').innerHTML=decision(p)
 }
 const api={samples,action,render}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else{
  root.Momentum=api
  document.addEventListener('change',e=>{
   if(!e.target.matches('.momentum-game'))return
   MatchReport.handle('report-filter',String(+e.target.value-1))
   document.querySelector('.momentum-game')?.focus({preventScroll:true})
  })
  document.addEventListener('input',e=>{
   if(e.target.matches('.momentum-slider'))selectPoint(e.target,+e.target.value)
  })
  document.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||!e.target.matches('.momentum-slider'))return
   const rect=e.target.getBoundingClientRect()
   selectPoint(e.target,Math.round((e.clientX-rect.left)*e.target.max/rect.width))
  })
 }
})(globalThis,typeof module!=='undefined'?require('./replay.js'):Replay)
