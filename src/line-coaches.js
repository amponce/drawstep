// Evaluate only the current solo turn. No access to the replay tape, later
// positions or card identities in the library. The pressure engine settles
// combat and the already signaled response exactly as it would in play.
;(function(root,engine){
  'use strict'
  const maxSpells=4, maxPlans=64
  const unknown=Object.freeze({name:'Unseen draw',kind:'unknown',cost:Infinity})
  const power=board=>board.reduce((n,c)=>n+c.power,0)
  const count=(n,word)=>n+' '+word+(n===1?'':'s')
  const visible=b=>({
    legacyCombat:b.legacyCombat,opponent:b.opponent,turn:b.turn,onPlay:b.onPlay,life:b.life,enemyLife:b.enemyLife,
    lands:b.lands,mana:b.mana,landPlayed:b.landPlayed,hand:b.hand.slice(),log:[],
    board:b.board.map(c=>({...c})),enemy:b.enemy.slice(),result:null,
    // Four draw spells and a normal draw can consume at most nine cards.
    library:Array(Math.min(b.library.length,maxSpells*2+1)).fill(unknown)
  })
  const copy=b=>({...b,hand:b.hand.slice(),board:b.board.map(c=>({...c})),
    enemy:b.enemy.slice(),library:b.library.slice(),log:[]})

  function play(node,index){
    const card=node.b.hand[index],b=copy(node.b)
    engine.play(b,index)
    return {b,moves:[...node.moves,['play',index]],plays:[...node.plays,card]}
  }

  function plans(b){
    const start={b,moves:[],plays:[]}
    const land=b.hand.findIndex((c,i)=>c.kind==='land'&&engine.canPlay(b,i))
    const first=land>=0?play(start,land):start
    const plans=[first],seen=new Set()
    // Explore affordable combinations breadth first. Drawn cards stay masked.
    // Deduplicate permutations of the same known cards; no responses mid-cast.
    for(const node of plans){
      if(plans.length>=maxPlans)break
      if(node.b.result||node.moves.length-first.moves.length>=maxSpells)continue
      const choices=node.b.hand.flatMap((c,i)=>
        c!==unknown&&c.kind!=='land'&&engine.canPlay(node.b,i)?[i]:[])
      // Cheap burn first makes multi-spell finishes available on crowded hands.
      choices.sort((i,j)=>Number(node.b.hand[j].kind==='burn')-Number(node.b.hand[i].kind==='burn')||
        node.b.hand[i].cost-node.b.hand[j].cost)
      for(const i of choices){
        const signature=JSON.stringify([...node.plays,node.b.hand[i]].map(c=>c.name).sort())
        if(seen.has(signature))continue
        seen.add(signature)
        plans.push(play(node,i))
        if(plans.length>=maxPlans)break
      }
    }
    if(land>=0)plans.push(start)
    return plans
  }

  function formations(b){
    if(b.result)return [[]]
    const ready=b.board.flatMap((c,i)=>c.ready?[i]:[])
    if(ready.length<=4){
      return Array.from({length:2**ready.length},(_,mask)=>ready.filter((_,i)=>mask&(1<<i)))
    }
    const strongest=ready.slice().sort((i,j)=>b.board[j].power-b.board[i].power)
    const sets=[[],ready,ready.filter(i=>b.board[i].attacking)]
    for(let n=1;n<=4;n++)sets.push(strongest.slice(0,n),strongest.slice(n),strongest.slice(-n),strongest.slice(0,-n))
    return sets
  }

  function names(units){
    const groups=new Map()
    for(const c of units)groups.set(c.name,(groups.get(c.name)||0)+1)
    return [...groups].map(([name,n])=>n===1?name:n+'× '+name).join(', ')
  }
  function resolve(initial,node,send){
    const b=copy(node.b),moves=node.moves.slice(),steps=node.plays.map(c=>'Play '+c.name)
    const size=b.board.length
    const attackers=names(send.map(i=>b.board[i]))
    if(!b.result){
      const selected=new Set(send)
      const toggles=b.board.flatMap((c,i)=>c.ready&&!!c.attacking!==selected.has(i)?[i]:[])
      if(toggles.length)moves.push(['toggle',...toggles])
      for(const i of toggles)engine.toggle(b,i)
      if(send.length)steps.push('Attack with '+attackers)
      else if(b.board.some(c=>c.ready))steps.push('Hold all creatures back')
      steps.push('End turn')
      moves.push(['end'])
      engine.end(b)
    }
    const plays=names(node.plays)
    const attack=send.length?'Attack with '+attackers:''
    const title=[plays,attack].filter(Boolean).join(' · ')||(steps.length>1?'Hold all creatures':'Pass the turn')
    return {title,steps,moves,damage:initial.enemyLife-b.enemyLife,taken:initial.life-b.life,
      life:b.life,enemyLife:b.enemyLife,result:b.result,losses:size-b.board.length,
      enemyLosses:initial.enemy.length-b.enemy.filter(c=>initial.enemy.includes(c)).length,
      boardCount:b.board.length,handCount:b.hand.length,lands:b.lands,
      power:power(b.board),enemyPower:power(b.enemy),immediate:!!node.b.result,
      attacks:send.length,manaSpent:node.plays.reduce((sum,c)=>sum+c.cost,0)}
  }

  // Prioritize a win for every style. A continuing game gets preference
  // over a draw, and a draw over a loss. Break ties in each coach's own way.
  const outcomes={win:3,null:2,draw:1,loss:0}
  function priorities(id,x){
    const reserve=x.handCount+x.boardCount+x.lands+x.enemyLosses
    const board=x.power-x.enemyPower
    // Spending extra cards after lethal is available has no strategic payoff.
    if(x.result==='win')return [outcomes.win,Number(x.immediate),-x.manaSpent,-x.moves.length,-x.taken,-x.losses,-x.attacks]
    const common=[outcomes[x.result]]
    if(id==='pressure')return [...common,x.damage,board,-x.taken,reserve,x.lands]
    if(id==='defense')return [...common,-x.taken,-x.enemyPower,board,reserve,x.damage,x.lands]
    return [...common,reserve,board,-x.losses,-x.taken,x.damage,x.lands]
  }
  function compare(a,b){
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])return b[i]-a[i]
    return 0
  }
  function reason(id,line,intent,pressure,defense){
    const l=line
    if(l.result==='win')return l.immediate?'Direct damage ends the game before combat.':
      'This deals '+l.damage+' damage in total and leaves you at '+l.life+' life. The opponent cannot respond after lethal combat.'
    if(l.result==='loss')return 'Every line checked ends in a loss. Rewind one decision and look for a different setup.'
    if(l.result==='draw')return 'Both sides reach zero or less. This draw avoids a loss, and no continuing line was found in this search.'
    if(id==='pressure')return l.damage?
      'Push '+l.damage+' damage now, leaving the opponent at '+l.enemyLife+'. '+
        (l.taken>defense.taken?'That costs '+(l.taken-defense.taken)+' more life than the defensive line.':'You take '+l.taken+' in return.'):
      'No surviving line checked deals damage now. This leaves '+l.power+' power on your side against '+l.enemyPower+'.'
    if(id==='defense')return 'Take '+l.taken+' damage through the announced response and finish at '+l.life+' life. '+
      (pressure.damage>l.damage?'You give up '+(pressure.damage-l.damage)+' damage compared with the pressure line.':
        'The opponent will have '+l.enemyPower+' power left in play.')
    if(intent.includes('Clear both boards'))return 'The board clear removes every creature. This leaves '+count(l.handCount,'card')+' in hand to rebuild, including the normal draw.'
    return 'Keep '+count(l.handCount,'card')+' in hand after drawing and '+count(l.boardCount,'creature')+' in play. The opponent loses '+count(l.enemyLosses,'creature')+'.'
  }

  function review(board){
    if(board.result||board.pending)return {lines:[],coaches:[],limits:'Choose a position during your main phase.'}
    const b=visible(board),intent=engine.intent(b)
    const candidates=[],seen=new Set()
    for(const node of plans(b)){
      for(const formation of formations(node.b)){
        const x=resolve(b,node,formation)
        const key=[x.result,x.immediate,x.damage,x.taken,x.losses,x.enemyLosses,x.boardCount,
          x.handCount,x.lands,x.power,x.enemyPower].join('/')
        if(!seen.has(key)){seen.add(key);candidates.push(x)}
      }
    }
    const chosen=['pressure','defense','value'].map(id=>{
      const sorted=candidates.map(line=>({line,score:priorities(id,line)}))
        .sort((a,b)=>compare(a.score,b.score)||a.line.moves.length-b.line.moves.length)
      return {id,sorted,line:sorted[0].line}
    })
    const lines=[...new Set(chosen.map(c=>c.line))]
    for(let i=1;i<candidates.length&&lines.length<5;i++){
      for(const c of chosen){
        if(lines.length>=5)break
        const next=c.sorted[i].line
        if(!lines.includes(next))lines.push(next)
      }
    }
    // Avoid putting the recommended move first by construction.
    lines.sort((x,y)=>x.title<y.title?-1:x.title>y.title?1:0)
    const coaches=chosen.map(({id,line})=>({
      id,pick:lines.indexOf(line),reason:reason(id,line,intent,chosen[0].line,chosen[1].line)
    }))
    return {coaches,lines,intent,limits:'One simulated turn, including the announced response. Tests up to four spells and samples large attacks. Drawn cards count toward hand size but stay unseen.'}
  }
  const api={review}
  if(typeof module!=='undefined'&&module.exports)module.exports=api
  else root.LineCoaches=api
})(globalThis,typeof module!=='undefined'?require('./engine.js'):Race)
