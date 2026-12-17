// The terminal log entry distinguishes a lethal hit from an earlier combat,
// including in older saved games where no structured end reason was stored.
const Outcome=(()=>{
 function explanation(game){
  const {life,enemyLife,result}=game
  const last=game.log?.at(-1)||''
  if(/^T\d+ · Conceded$/.test(last))return 'You conceded the game.'
  if(/^T\d+ · No cards left to draw\.$/.test(last))return 'You needed to draw a card, but your library was empty.'
  const hit=last.match(/^T\d+ · Combat · Dealt (\d+), took (\d+)(?: · Fallen — .*)?$/)
  if(result==='draw'&&life<=0&&enemyLife<=0){
   const started=hit&&Number.isInteger(life)&&Number.isInteger(enemyLife)?
    'You had '+(life+Number(hit[2]))+' life to their '+(enemyLife+Number(hit[1]))+'. You dealt '+hit[1]+' and took '+hit[2]+' damage. ':''
   return started+'Under the old simultaneous combat rules, both players fell to 0 life or less. Neither won the game.'
  }
  if(result==='win'&&enemyLife<=0){
   const burn=/^T\d+ · Dealt 3 to (Aggro|Midrange|Control)$/.test(last)
   const damage=burn?3:Number(hit?.[1])
   if(damage>0&&enemyLife+damage>0){
    const why='You dealt '+damage+(burn?' direct':' combat')+' damage to an opponent at '+(enemyLife+damage)+' life.'
    return why+(hit?.[2]==='0'&&game.replay?.version===2?' The game ended before their next attack.':'')
   }
   return 'Your opponent fell to 0 life or less.'
  }
  if(result==='loss'&&life<=0){
   const burn=/^T\d+ · (Aggro|Midrange|Control) · Dealt 3 to you$/.test(last)
   const damage=burn?3:Number(hit?.[2])
   if(damage>0&&life+damage>0)return 'You had '+(life+damage)+' life and took '+damage+(burn?' direct':' combat')+' damage.'
   return 'You fell to 0 life or less.'
  }
  return ''
 }

 function score(games,timeout){
  const wins=games.filter(g=>g.result==='win').length
  const losses=games.filter(g=>g.result==='loss').length
  if(timeout){
   const standing=wins===losses?'the score tied':wins>losses?'you ahead':'your opponent ahead'
   return 'Time ran out with '+standing+' '+wins+'–'+losses+'. Only completed game wins count.'
  }
  return wins===2?'You won two games to take the match.':losses===2?'Your opponent won two games to take the match.':''
 }

 function totals(game,live){
  if(!Number.isInteger(game?.life)||!Number.isInteger(game.enemyLife))return ''
  const count=(seat,n)=>'<span'+(live?' data-life="'+seat+'"':'')+'>'+n+'</span>'
  return '<div class="outcome-life"><b>You '+count(0,game.life)+' life</b><b>Opponent '+count(1,game.enemyLife)+' life</b></div>'
 }
 function panel(heading,body,life=''){
  return '<div class="outcome"><div class="outcome-head"><strong>'+heading+'</strong>'+life+'</div><p>'+body+'</p></div>'
 }
 function solo(s,live=true){
  const games=s.games||[]
  if(s.timeout){
   const active=s.race&&!s.race.result
   return panel('Match clock',score(games,true),active?totals(s.race,live):'')
  }
  const g=games.at(-1)
  if(!g)return ''
  const reason=explanation(g)
  if(!reason)return ''
  const label=(s.mode===2?'Game '+games.length+' · ':'')+(Number.isInteger(g.turn)?'Turn '+g.turn:'Game result')
  const match=s.mode===2?score(games,false):''
  return panel(label,reason+(match?' '+match:''),totals(g,live))
 }
 function review(r){
  if(!r.duel)return solo(r,false)
  const {seat,final}=r.duel
  if(!final)return ''
  const winner=r.result==='Draw'?null:r.result==='Win'?seat:1-seat
  return duel({seat,view:{phase:'done',winner,log:final.log,players:final.life.map(life=>({life}))}})
 }
 function duel(m){
  const {winner,log,phase}=m.view
  if(phase!=='done')return ''
  if(winner===null)return log.at(-1)?.endsWith('Reached the 100-turn limit · Draw')?
   panel('Turn limit','The duel reached the 100-turn limit with both players still in the game.'):''
  const action=log.at(-2)||''
  const subject=seat=>m.local?esc(m.players[seat]?.name||'Player '+(seat+1)):seat===m.seat?'You':'Your opponent'
  const loser=1-winner
  if(action.endsWith(' · Timed out after 10 minutes'))return panel('Time limit',subject(loser)+' went 10 minutes without a move.')
  if(action.endsWith(' · Conceded'))return panel('Forfeit',subject(loser)+' conceded.')
  if(action.endsWith(' · Ran out of cards'))return panel('Empty library',subject(loser)+' needed to draw from an empty library.')
  const hit=action.match(/ · Dealt (\d+)( combat)? damage$/)
  if(hit&&m.view.players[loser].life===0)return panel('Final hit',subject(winner)+' dealt '+hit[1]+(hit[2]?' combat':' direct')+' damage to end the duel.')
  return ''
 }
 return {solo,review,duel}
})()
if(typeof module!=='undefined')module.exports=Outcome
