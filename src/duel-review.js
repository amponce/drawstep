// Review private, pre-decision projections. Never consult the rival's hand,
// a library, subsequent moves or the eventual outcome to choose a line.
;(function(root,Duel){
 'use strict'
 const strongest=(a,b)=>b.power-a.power||b.toughness-a.toughness
 const ready=p=>p.board.filter(c=>c.ready&&!c.tapped)
 const guards=army=>army.filter(c=>!c.tapped)
 const total=army=>army.reduce((n,c)=>n+c.power,0)
 const names=army=>army.map(c=>c.name).join(', ')
 const attackText=army=>army.length?'Attack with '+names(army):'Pass without attacking'
 const findLand=p=>!p.landPlayed&&p.hand.find(c=>c.kind==='land')
 const minimum=(army,defenders)=>total(army.slice().sort(strongest).slice(guards(defenders).length))

 // In a duel a blocker stops a single attacker. For a forced win, assume
 // the opponent blocks the largest attackers. All burn spells deal 3, and
 // removal always targets the strongest creature (even a tapped creature).
 function lethal(p,enemy){
  const land=findLand(p),budget=p.mana+Number(!!land)
  const byCost=kind=>p.hand.filter(c=>c.kind===kind).sort((a,b)=>a.cost-b.cost)
  const burn=byCost('burn'),removal=byCost('removal')
  const army=ready(p),opposing=enemy.board.slice().sort(strongest)
  if(total(army)+3*burn.length<enemy.life)return null
  let energy=0,best=null
  for(let r=0;r<=Math.min(removal.length,opposing.length);r++){
   if(r)energy+=removal[r-1].cost
   if(energy>budget)break
   const damage=minimum(army,opposing.slice(r))
   const n=Math.max(0,Math.ceil((enemy.life-damage)/3))
   if(n>burn.length)continue
   const cost=energy+burn.slice(0,n).reduce((sum,c)=>sum+c.cost,0)
   if(cost>budget||best&&best.cost<=cost)continue
   const combat=3*n<enemy.life
   const steps=cost>p.mana?['Play '+land.name]:[]
   for(let j=0;j<r;j++)steps.push('Use '+removal[j].name+' on '+opposing[j].name)
   for(const c of burn.slice(0,n))steps.push('Play '+c.name)
   if(combat)steps.push(attackText(army))
   const cards=[...(cost>p.mana?[land]:[]),...removal.slice(0,r),...burn.slice(0,n)]
   const plan={plays:cards.map(c=>p.hand.indexOf(c)),attackers:combat?army.map(c=>p.board.indexOf(c)):[]}
   best={cost,steps:steps.join(' → '),damage:3*n+(combat?damage:0),combat,plan}
  }
  return best
 }

 function main(view,seat,action){
  const p=view.players[seat],enemy=view.players[1-seat]
  const playing=action.type==='play',selected=p.hand[action.index]
  const sent=playing?[]:action.attackers.map(i=>p.board[i])
  const actual=playing?'Played '+selected.name+'.':sent.length?'Attacked with '+names(sent)+'.':'Passed without attacking.'
  const guaranteed=minimum(sent,enemy.board)
  if(playing&&selected.kind==='land'||!playing&&guaranteed>=enemy.life)return
  const win=lethal(p,enemy)
  if(win){
   if(playing){
    // Did this particular cast spend the resources needed to win? Draw
    // spells can expose more options, so compare only the known cards.
    const next={...p,mana:p.mana-selected.cost,hand:p.hand.filter((_,i)=>i!==action.index)}
    const rival={life:enemy.life-(selected.kind==='burn'?3:0),board:selected.kind==='removal'?
      enemy.board.slice().sort(strongest).slice(1):enemy.board}
    if(rival.life<=0||lethal(next,rival))return
   }
   const risk=playing&&selected.kind==='draw'||!playing&&total(sent)>=enemy.life
   return {coach:'pressure',topic:'lethal',plan:win.plan,severity:risk?'tradeoff':'mistake',priority:risk?80:100,
    title:risk?'A forced win was available':'Missed a winning line',actual,alternative:win.steps+'.',
    why:win.combat?'Even if every untapped blocker stops your biggest attackers, the remaining damage is enough.':
      'Direct damage resolves immediately. Creatures cannot block it.',
    impact:'At least '+win.damage+' damage against '+enemy.life+' life, without relying on a draw or a bad block.'}
  }
  if(playing)return
  // If they can afford to decline every block, every creature they control
  // will be available on the return attack. A new draw might change that
  // plan, so this is a risk to review, never an asserted outcome.
  if(sent.length&&total(sent)<enemy.life&&view.turn<100){
   const blockers=p.board.filter(c=>!sent.includes(c))
   const incoming=minimum(enemy.board,blockers)
   if(incoming>=p.life){
    const reserve=sent.slice().sort((a,b)=>a.power-b.power)
    for(let n=1;n<=reserve.length;n++){
     const keep=reserve.slice(0,n)
     const safer=minimum(enemy.board,[...blockers,...keep])
     if(safer>=p.life)continue
     return {coach:'defense',topic:'survival',severity:'tradeoff',priority:76,
      plan:{attackers:action.attackers.filter(i=>!keep.includes(p.board[i])),counter:true},
      title:'Leaving a lethal return attack',actual,alternative:'Hold back '+names(keep)+' to block.',
      why:'They can take all '+total(sent)+' damage and survive. Their creatures untap on their turn, while yours stay tapped if they attack.',
      impact:'If they attack with the same board, your best blocks reduce the damage from '+incoming+' to '+safer+'. New plays could change this.'}
    }
   }
  }
  const land=findLand(p)
  if(land){
   const enabled=p.hand.find(c=>c.kind!=='land'&&c.cost===p.mana+1&&(c.kind!=='removal'||enemy.board.length))
   return {coach:'value',topic:'land',severity:'mistake',priority:66,title:'Missed a land drop',
    plan:{plays:[p.hand.indexOf(land),...(enabled?[p.hand.indexOf(enabled)]:[])],attackers:action.attackers},
    actual:'Ended the turn with '+land.name+' still in hand.',alternative:'Play '+land.name+
      (enabled?' before '+enabled.name:' before ending your turn')+'.',
    why:'Only one land can be played each turn. Saving it delays your next energy increase.',
    impact:'One more energy now'+(view.turn<100?' and on each later turn.':'.')}
  }
  const held=ready(p).filter(c=>!sent.includes(c))
  const extra=minimum([...sent,...held],enemy.board)-guaranteed
  if(extra>0){
   const without=minimum(enemy.board,p.board.filter(c=>!sent.includes(c)&&!held.includes(c)))
   if(view.turn<100&&without>=p.life)return
   return {coach:'pressure',topic:'combat',severity:'tradeoff',priority:50,
    title:'Compare a wider attack',plan:{attackers:[...sent,...held].map(c=>p.board.indexOf(c))},actual,alternative:attackText([...sent,...held])+'.',
    why:'Holding creatures back protects your next block. Attacking taps them and can expose them to trades.',
    impact:'Minimum combat damage rises from '+guaranteed+' to '+(guaranteed+extra)+' against the available blockers.'}
  }
  if(view.turn>=100)return
  const card=p.hand.find((c,i)=>c.kind==='threat'&&Duel.canPlay(view,seat,i))
  if(card)return {coach:'value',topic:'mana',severity:'tradeoff',priority:32,
   title:'Unused energy',plan:{plays:[p.hand.indexOf(card)],attackers:action.attackers},actual:'Passed with '+p.mana+' energy available.',
   alternative:'Play '+card.name+' for '+card.cost+' before combat.',
   why:'Energy refills next turn. A new creature can block immediately, but holding it avoids exposing it to removal.',
   impact:'One more '+card.power+'/'+card.toughness+' creature available to block.'}
 }

 function blocks(view,seat,action){
  const p=view.players[seat],enemy=view.players[1-seat]
  const attackers=view.attackers.slice().sort((a,b)=>strongest(enemy.board[a],enemy.board[b]))
  const defenders=p.board.flatMap((c,i)=>c.tapped?[]:[i])
  const original=Duel.preview(view,action.blocks)
  const describe=(pairs,actual)=>pairs.length?pairs.map(({attacker,blocker})=>
    (actual?'Blocked ':'Block ')+enemy.board[attacker].name+' with '+p.board[blocker].name).join('. ')+'.':
    actual?'Took the attack unblocked.':'Take the attack unblocked.'
  const survivors=pairs=>{
   const hits=Duel.plan(view,attackers,pairs)
   return {lost:hits.filter(h=>h.blockerLost).map(h=>h.blocker),
    killed:hits.filter(h=>h.attackerLost).map(h=>h.attacker)}
  }
  const baseline=survivors(action.blocks)
  let choice
  function consider(pairs){
   const x=Duel.preview(view,pairs)
   if(x.damage>=p.life||x.damage>original.damage)return
   const deaths=survivors(pairs)
   const improves=x.damage<original.damage||x.attackLosses>original.attackLosses||x.blockLosses<original.blockLosses
   if(!improves)return
   const safe=deaths.lost.every(i=>baseline.lost.includes(i))&&baseline.killed.every(i=>deaths.killed.includes(i))
   const fatal=original.damage>=p.life
   if(!fatal&&!safe&&(original.damage-x.damage<3||x.damage===original.damage))return
   const score=[Number(fatal||safe),-x.damage,-x.blockLosses,x.attackLosses]
   const different=choice&&score.findIndex((n,i)=>n!==choice.score[i])
   if(choice&&(different===-1||score[different]<choice.score[different]))return
   choice={x,score,safe,fatal,pairs:pairs.slice()}
  }
  // This greedy plan always prevents the maximum possible damage, even on
  // large boards. Prefer a blocker that lives and kills the attacker.
  const unused=defenders.slice(),pairs=[]
  for(const i of attackers){
   if(!unused.length)break
   const a=enemy.board[i]
   const score=b=>Number(b.toughness>a.power)*2+Number(b.power>=a.toughness)
   unused.sort((i,j)=>score(p.board[j])-score(p.board[i])||p.board[i].power-p.board[j].power)
   pairs.push({attacker:i,blocker:unused.shift()})
  }
  consider(pairs)
  if(!choice&&original.damage>=p.life)return
  // Small combats can search other pairings, including partial blocks.
  if(attackers.length<=5&&defenders.length<=5){
   function search(i,remaining,current){
    if(i===attackers.length||!remaining.length)return consider(current)
    search(i+1,remaining,current)
    for(const j of remaining)search(i+1,remaining.filter(k=>j!==k),[...current,{attacker:attackers[i],blocker:j}])
   }
   search(0,defenders,[])
  }
  if(!choice)return
  const {x,safe,fatal}=choice
  const changes=[]
  if(x.damage!==original.damage)changes.push('Take '+x.damage+' instead of '+original.damage+' damage, leaving '+(p.life-x.damage)+' life.')
  if(x.blockLosses!==original.blockLosses)changes.push('Your losses change from '+original.blockLosses+' to '+x.blockLosses+'.')
  if(x.attackLosses!==original.attackLosses)changes.push('Opposing losses change from '+original.attackLosses+' to '+x.attackLosses+'.')
  return {coach:safe||fatal?'defense':'value',topic:fatal?'survival':'combat',
   severity:safe||fatal?'mistake':'tradeoff',priority:fatal?95:safe?72:44,
   title:fatal?'A block could save you':safe?'A stronger block was available':'Consider trading a blocker for life',
   plan:{blocks:choice.pairs},actual:describe(action.blocks,true),alternative:describe(choice.pairs,false),
   why:fatal?'Surviving this attack keeps the game alive. Untapped creatures can block even when newly played.':
    safe?'This saves life or improves the trade without losing any additional creatures or sparing any defeated attackers.':
    'You can save life here, but the different trade changes which creatures remain.',
   impact:changes.join(' ')}
 }

 function review(decisions){
  const turns=new Set(),findings=[],seen=new Set()
  let reviewed=0
  decisions.forEach(({view,seat,action},index)=>{
   if(!view||!action||action.type==='concede'||view.actor!==seat||view.phase==='done')return
   reviewed++
   turns.add(view.turn)
   const finding=view.phase==='block'?blocks(view,seat,action):main(view,seat,action)
   if(!finding)return
   const key=view.turn+'-'+finding.topic
   if(seen.has(key))return
   findings.push({...finding,index,turn:view.turn})
   seen.add(key)
  })
  findings.sort((a,b)=>b.priority-a.priority||a.index-b.index)
  return {reviewed,turns:turns.size,findings}
 }
 const api={review}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.DuelReview=api
})(globalThis,typeof module!=='undefined'?require('./duel.js'):Duel)
