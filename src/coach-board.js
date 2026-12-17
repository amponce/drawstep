// A storyboard of the decision, isolated from the live table. Card indices
// are local to the recorded state, including when there are duplicate copies.
;(function(root,race,replay,duel){
 'use strict'
 const unknown={kind:'unknown',name:'Unseen draw'}
 const strength=(a,b)=>b.power-a.power||b.toughness-a.toughness
 const label=c=>c.name+' ('+c.power+'/'+c.toughness+')'
 function lanes(hits,seat){
  return hits.map(h=>{
   const us=h.seat===seat,from=us?'ally':'enemy',to=us?'enemy':'ally'
   const target=to+(h.guard?h.blocker:'Life')
   return {from:from+h.attacker,to:target,type:h.guard?'block':us?'hit':'danger',
    label:h.guard?label(h.guard)+' blocks '+label(h.unit):h.unit.name+' deals '+h.damage+' to '+(us?'your opponent':'you')}
  })
 }
 function cast(b,index){
  const c=b.hand[index]
  const target=c.kind==='land'?'mana':c.kind==='burn'?'enemyLife':c.kind==='removal'?
   'enemy'+b.enemy.indexOf([...b.enemy].sort(strength)[0]):c.kind==='threat'?'summon':'draw'
  const reason={land:'It adds one to your pool now and refreshes on your next turn.',burn:'Deal 3 damage before combat.',
   threat:'Add '+label(c)+' to your board.',removal:'Remove the highest-power opposing creature.',
   draw:'Draw two cards. Their identities stay hidden.',other:'Draw one card. Its identity stays hidden.'}
  return {...b,caption:'Play '+c.name,detail:reason[c.kind],routes:[{from:'hand'+index,to:target,type:'play',label:c.name}]}
 }
 function combat(b,hits,seat,caption,detail){
  return {...b,caption,detail,routes:lanes(hits,seat)}
 }
 const outcome=(b,detail)=>({...b,routes:[],caption:'Outcome',detail})
 function soloState(b){
  return {hand:b.hand,board:b.board,enemy:b.enemy,life:b.life,enemyLife:b.enemyLife,lands:b.lands,mana:b.mana}
 }
 function soloLine(original,moves){
  let b={...original,library:Array(original.library.length).fill(unknown),log:[]}
  const frames=[]
  for(const move of moves){
   if(b.pending||b.result)break
   if(move[0]==='play'){
    if(!race.canPlay(b,move[1])||b.hand[move[1]].kind==='unknown')break
    frames.push(cast(soloState(b),move[1]))
   }
   if(move[0]==='end'){
    const hits=race.plan(b),p=race.forecast(b)
    if(b.legacyCombat){
     frames.push(combat(soloState(b),hits,0,'Archived combat',
      'Both attacks resolved together. Deal '+p.outgoing+' and take '+p.incoming+' in combat.'))
    }else{
     const mine=hits.filter(h=>h.seat===0)
     if(mine.length)frames.push(combat(soloState(b),mine,0,'Your attack',
      'Deal '+p.outgoing+' combat damage.'+(p.wins?' The opponent cannot attack back.':'')))
     if(!p.wins&&!move[1]){
      const next=replay.advance(b,['end',true])
      const incoming=race.plan(next)
      const detail=p.incoming>=b.life?'Combat ends the game.':'Then your opponent will '+race.intent(next).split(' · ').at(-1).replace(' after combat','').toLowerCase()+'.'
      frames.push(combat(soloState(next),incoming,0,'Opponent turn','Take '+p.incoming+' combat damage. '+detail))
     }
    }
   }
   b=replay.advance(b,move)
   if(move[0]==='end')break
  }
  frames.push(outcome(soloState(b),b.result?({win:'You win this turn.',loss:'You lose this turn.',draw:'The game ends in a draw.'})[b.result]:
   'Next turn after the announced response. New draws remain hidden.'))
  return frames
 }
 // An attacker cannot know an opponent’s block choice. Match the highest
 // power attackers first to illustrate a lower bound, labeled as a scenario.
 function defend(view,attackers){
  const order=(player,i,j)=>strength(player.board[i],player.board[j])
  const p=view.players[view.active],r=view.players[1-view.active]
  const guards=r.board.flatMap((c,i)=>c.tapped?[]:[i]).sort((a,b)=>order(r,a,b))
  return attackers.slice().sort((a,b)=>order(p,a,b)).slice(0,guards.length)
    .map((attacker,i)=>({attacker,blocker:guards[i]}))
 }
 function duelLine(decision,plan,counter){
  const {view,seat}=decision
  const first=view.players[seat]
  const table={...view,log:[],version:0,players:view.players.map((p,i)=>({
   ...p,library:Array(10).fill(unknown),hand:i===seat?p.hand.slice():[]
  }))}
  let v=table
  const frames=[]
  const board=()=>{
   const p=v.players[seat],enemy=v.players[1-seat]
   return {hand:p.hand,board:p.board,enemy:enemy.board,life:p.life,enemyLife:enemy.life,lands:p.lands,mana:p.mana}
  }
  const slots=first.hand.map((_,i)=>i)
  for(const k of plan.plays||[]){
   const index=slots.indexOf(k)
   if(!duel.canPlay(v,seat,index))break
   frames.push(cast(board(),index))
   v=duel.act(v,seat,{type:'play',index})
   slots.splice(index,1)
   if(v.phase==='done')break
  }
  let note='Position after the play. Further choices and draws are unknown.'
  function resolve(attackers,blocks,caption,detail){
   const hits=duel.plan(v,attackers,blocks)
   frames.push(combat(board(),hits,seat,caption,detail))
   if(v.phase==='main')v=duel.act(v,v.actor,{type:'end',attackers})
   if(v.phase==='block')v=duel.act(v,v.actor,{type:'block',blocks})
  }
  let blockedDamage
  if(plan.blocks){
   blockedDamage=duel.preview(view,plan.blocks).damage
   resolve(view.attackers,plan.blocks,'Assign blocks','Each unblocked attacker deals its power to you.')
   note='Life and surviving creatures after the block.'
  }else if(plan.attackers&&v.phase!=='done'){
   const block=counter?[]:defend(v,plan.attackers)
   const scenario=counter?'Assume they take the attack and send every creature back.':
    block.length?'Assume they block your biggest attackers. This is one possible defense.':'No opposing blocks in this example.'
   resolve(plan.attackers,block,plan.attackers.length?'Send attackers':'Hold back',scenario)
   note=scenario
   if(counter&&v.phase==='main'){
    const ids=v.players[v.active].board.map((_,i)=>i)
    resolve(ids,defend(v,ids),'Possible return attack','Assume no new plays and block their biggest threats first.')
   }
  }
  if(v.phase==='done'){
   if(v.winner===seat)note='This line wins against the shown defense.'
   else if(v.winner!==null)note='You take lethal damage in this line.'
   else note='This turn reaches the duel limit.'
  }
  frames.push({...outcome(board(),note),incoming:blockedDamage})
  return frames
 }
 function compare(game,f){
  if(game.decisions){
   const d=game.decisions[f.index],a=d.action
   const actual=a.type==='play'?{plays:[a.index]}:a
   return [duelLine(d,actual,f.plan.counter),duelLine(d,f.plan,f.plan.counter)]
  }
  const b=replay.frames(game.tape)[f.index]
  return [soloLine(b,game.tape.moves.slice(f.index)),soloLine(b,f.moves)]
 }
 const api={compare,soloLine,duelLine}
 if(typeof module!=='undefined')module.exports=api
 else root.CoachBoard=api
})(globalThis,typeof module!=='undefined'?require('./engine.js'):Race,
 typeof module!=='undefined'?require('./replay.js'):Replay,typeof module!=='undefined'?require('./duel.js'):Duel)
