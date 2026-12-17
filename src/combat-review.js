// Combat outcomes are recorded by the engine before defeated creatures leave.
function battlefieldPlan(){
 const attacks=tab==='Compete'?Arena.plan():tab==='Practice'&&s.phase==='battle'&&s.race.pending!=='opening'?Race.plan(s.race):[]
 const current=tab==='Practice'&&attacks.some(h=>h.seat===0)?attacks.filter(h=>h.seat===0):attacks
 return current.map(hit=>({...hit,preview:true}))
}
function combatRecap(report){
 if(!report?.hits?.length)return ''
 const blocks=report.hits.filter(h=>h.guard).length
 const damage=[0,0]
 for(const hit of report.hits)damage[hit.seat]+=hit.damage
 const summary=tab==='Practice'?'Dealt '+damage[0]+' · Took '+damage[1]:(damage[0]+damage[1])+' damage'
 const label='Last combat · T'+report.turn
 return '<div class="combat-recap">'+btn('combat-info',icon('history',15)+label+'<span>'+summary+(blocks?' · '+blocks+' blocked':'')+'</span>','recap-info')+
  btn('combat-watch',icon('play',14)+'Replay','recap-replay','aria-label="Replay last combat"')+'</div>'
}
function combatReview(watch){
 const current=tab==='Compete'?Arena.motionState():null
 const report=current?current.view.lastCombat:s.race?.lastCombat
 if(!report)return
 if(watch&&document.body.dataset.motion==='on'){
  close()
  CombatFX.replay(report)
  return
 }
 const player=seat=>current?current.players[seat].name:seat===0?'You':s.opp
 const rows=report.hits.map(h=>{
  const lost=[h.attackerLost&&h.unit.name,h.blockerLost&&h.guard?.name].filter(Boolean)
  const outcome=h.guard?'Blocked by '+h.guard.name+' · No player damage':h.damage?player(1-h.seat)+' took '+h.damage+' damage':'No damage'
  return '<div class="item">'+thumb(h.unit.art)+'<div><b>'+esc(player(h.seat))+' · '+esc(h.unit.name)+'</b><span class="gold">'+esc(outcome)+'</span>'+
   (lost.length?'<br><small>Defeated · '+esc(lost.join(', '))+'</small>':'')+'</div></div>'
 }).join('')
 modal('Combat · Turn '+report.turn,rows+(document.body.dataset.motion==='on'?'<div class="center">'+btn('combat-watch',icon('play',15)+'Replay combat','btn primary')+'</div>':''))
}
