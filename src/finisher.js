// Read only resolved, public damage. Turn logs distinguish a last burn from
// an earlier combat report that is still on screen when the game ends.
;(function(root){
 'use strict'
 function source(report,winner){
  const strikes=report?.hits.filter(h=>h.seat===winner&&h.damage>0&&!h.guard)||[]
  if(!strikes.length)return null
  const strongest=strikes.reduce((a,b)=>a.damage>=b.damage?a:b)
  return {kind:'combat',name:strongest.unit.name,art:strongest.unit.art,
   allies:strikes.length-1,damage:strikes.reduce((total,h)=>total+h.damage,0)}
 }
 function spell(c){
  return c?.kind==='burn'?{kind:'burn',name:c.name,art:c.art,allies:0,damage:3}:null
 }
 function solo(race,timeout=false,brief=false){
  const winner=race.result==='win'?0:race.result==='loss'?1:null
  let strike=null
  if(!timeout&&winner!==null){
   const end=race.log.at(-1)||''
   if(/^T\d+ · Combat · /.test(end)&&race.lastCombat?.turn===race.turn)strike=source(race.lastCombat,winner)
   else if(winner===0&&/^T\d+ · Dealt 3 to /.test(end))strike=spell(race.lastSpell)
   else if(winner===1&&end==='T'+race.turn+' · '+race.opponent+' · Dealt 3 to you')
    strike=spell({kind:'burn',name:race.opponent+' burn',art:6})
  }
  return {key:race,life:[race.life,race.enemyLife],done:!!race.result||timeout,brief,
   result:race.result,winner,strike}
 }
 function duel(match){
  const v=match.view,winner=v.winner,done=v.phase==='done'
  const result=winner===null?null:(match.local||winner===match.seat?'win':'loss')
  let strike=null
  if(done&&winner!==null){
   const end=v.log.at(-2)||''
   if(v.lastCombat?.id===v.version)strike=source(v.lastCombat,winner)
   else if(end.endsWith(' · Player '+(winner+1)+' · Dealt 3 damage'))strike=spell(v.players[winner].lastSpell)
  }
  return {key:match.room||'local',life:v.players.map(p=>p.life),done,winner,result,strike,
   localWinner:match.local&&winner!==null?match.players[winner].name:null}
 }
 function detect(previous,next){
  if(!previous||!next||previous.key!==next.key||previous.done||!next.done||!next.strike)return null
  const loser=1-next.winner
  if(previous.life[loser]<=0||next.life[loser]>0||next.life[next.winner]<=0)return null
  return {...next.strike,result:next.result,brief:next.brief,
   title:next.localWinner?next.localWinner+' wins':next.result==='win'?'Victory':'Defeat'}
 }
 if(typeof module!=='undefined'&&module.exports){
  module.exports={solo,duel,detect}
  return
 }

 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let last,watch,overlay,timer
 function clear(){
  clearTimeout(timer)
  overlay?.remove()
  overlay=null
 }
 function canAnimate(){
  return document.body.dataset.motion==='on'&&!reduce.matches&&!document.hidden
 }
 function snapshot(){
  if(tab==='Practice'&&s.race)return solo(s.race,s.timeout,fast)
  if(tab==='Compete'){
   const match=Arena.motionState()
   if(match?.view)return duel(match)
  }
  return null
 }
 function show(event){
  clear()
  const won=event.result==='win'
  const name=event.name+(event.allies?' + '+event.allies+' more':'')
  const duration=event.brief?1100:1820
  // Let the placement or impact remain visible first, with no input lock.
  const delay=Math.max(event.kind==='burn'?680:event.brief?220:430,CombatFX.lifeDelay()+120)
  const layer=document.createElement('div')
  layer.className='finisher'
  layer.dataset.outcome=event.result
  layer.setAttribute('aria-hidden','true')
  layer.style.setProperty('--final-time',duration+'ms')
  layer.style.setProperty('--final-delay',delay+'ms')
  const picture=Number.isInteger(event.art)&&event.art>=0&&event.art<16?event.art:6
  const filigree='<svg class="final-rune" viewBox="-100 -100 200 200" fill="none" stroke="currentColor">'+
   '<circle r="81" stroke-dasharray="1 5.36" stroke-width="5"/><circle r="73"/>'+
   [0,45,90,135,180,225,270,315].map((angle,i)=>
    '<path transform="rotate('+angle+')" d="M-11 -78L0 -94L11 -78L0 -68Z M0 -88V-76" opacity="'+(i%2?.5:1)+'"/>').join('')+'</svg>'
  layer.innerHTML='<div class="final-banner"><div class="final-mark">'+filigree+
   '<div class="final-portrait">'+art(picture)+'</div><div class="final-medal">'+icon(won?'trophy':'threat',20)+'</div></div>'+
   '<div class="final-message"><span>'+(event.kind==='burn'?'Final spell':'Final attack')+
   ' · '+event.damage+' damage</span><strong></strong><div></div></div></div>'
  layer.querySelector('strong').textContent=event.title
  layer.querySelector('.final-message div').textContent=name
  const medallion=layer.querySelector('.final-mark')
  for(let i=0;i<24;i++){
   const ray=document.createElement('i')
   ray.style.setProperty('--angle',i*137.5+'deg')
   ray.style.setProperty('--reach',50+i*29%70+'px')
   ray.style.setProperty('--length',6+i*43%29+'px')
   medallion.append(ray)
  }
  overlay=layer
  document.body.append(layer)
  timer=setTimeout(clear,duration+delay+40)
 }
 function before(){
  watch=!!document.querySelector('.play-map .arena')&&canAnimate()
 }
 function after(){
  const next=snapshot()
  const event=detect(last,next)
  if(!next||next.key!==last?.key||!canAnimate())clear()
  last=next
  if(watch&&event&&canAnimate())show(event)
  watch=false
 }
 for(const key of ['pointerdown','keydown','visibilitychange','wheel'])document.addEventListener(key,clear,{passive:true,capture:true})
 reduce.addEventListener('change',clear)
 root.Finisher={before,after}
})(globalThis)
