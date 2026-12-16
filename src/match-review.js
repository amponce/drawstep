// Aggregate the same decision reviews used for a single recorded game. The
// opening evaluator receives a multiset of cards, never a draw sequence.
;(function(root,solo,duel,duelCoach,hands){
 'use strict'
 const drills={
  lethal:['Train',0,'Six to finish','Add up your burn and unblocked damage before spending mana.'],
  survival:['Train',4,'Protect the clock','Plan blocks first. Check how much damage would still get through.'],
  land:['Learn',1,'Make your first mana','Check your unused land play before passing every turn.'],
  mana:['Train',1,'Spend every point','Compare two cheap plays against one large threat before committing.'],
  sweep:['Train',2,'Hold a reserve','Decide what to keep in hand when a board clear is coming.'],
  resources:['Train',2,'Hold a reserve','Weigh the next turn’s resources against developing the board now.'],
  combat:['Train',9,'Race at one life','Identify safe attackers and the blockers you still need.'],
  removal:['Train',3,'Save your removal','Choose the right moment to trade an answer for a threat.'],
  opening:['Learn',8,'Keep a smaller hand','Build a first-three-turn plan before deciding what to bottom.'],
  board:['Learn',9,'Sideboard for speed','Recheck how many early plays remain after your swaps.']
 }
 const count=(n,noun)=>n+' '+noun+(n===1?'':'s')
 function composition(tape){
  const quantities=Array(tape.cards.length).fill(0)
  for(const i of tape.order)quantities[i]++
  return tape.cards.map((c,i)=>({...c,qty:quantities[i]})).filter(c=>c.qty)
 }
 function opening(h,tape,main){
  if(!h)return []
  const issues=[]
  const choices=(h.trace||[]).map(t=>t.cards||t).concat([h.cards.concat(h.bottoms||[])])
  choices.forEach((hand,i)=>{
   if(hand.length!==7||i>=7)return
   const redraw=i<choices.length-1
   const verdict=hands.review({hand,main,mulls:i,onPlay:h.onPlay,opponent:tape.opponent})
   if(!verdict)return
   const disagree=verdict.coaches.filter(c=>c.pick!==Number(redraw))
   if(disagree.length<2)return
   const lead=disagree.find(c=>c.id==='value')||disagree[0]
   const bottom=lead.bottom.length?' Put '+lead.bottom.join(', ')+' on the bottom.':''
   issues.push({turn:0,coach:lead.id,topic:'opening',severity:'tradeoff',priority:disagree.length===3?57:41,
    title:redraw?'Consider keeping this hand':'Consider a redraw',
    actual:(redraw?'Mulligan from ':'Keep ')+(7-i)+' · '+hand.map(c=>c.name).join(', '),
    alternative:redraw?'Keep '+(7-i)+' cards.'+bottom:'Compare a new seven and keep '+(6-i)+'.',
    why:lead.reason,impact:disagree.length+' of 3 simulated coaches preferred the alternative. This is a judgment call.',
    opening:{hand,main,mulls:i,onPlay:h.onPlay,opponent:tape.opponent}})
  })
  return issues
 }
 function sideboard(before,after,opponent,swaps){
  if(!before||!swaps?.length)return []
  const early=rows=>rows.filter(c=>c.cost<=2&&(c.kind==='threat'||c.kind==='removal')).reduce((n,c)=>n+c.qty,0)
  const a=early(before),b=early(after)
  if(opponent!=='Aggro'||b>=a)return []
  return [{turn:0,coach:'defense',topic:'board',severity:'tradeoff',priority:49,
    title:'Fewer early answers after sideboarding',actual:'Your list went from '+a+' early blockers or removal spells to '+b+'.',
    alternative:'Try keeping one more cheap creature or removal spell in the deck.',
    why:'Aggro pressures you immediately. Check whether the late-game cards you added justify fewer turn-two options.',
    impact:count(a-b,'fewer early play')+' at two mana or less.'}]
 }
 function summarize(games){
  const findings=games.flatMap((g,game)=>g.findings.map(f=>({...f,game})))
   .sort((a,b)=>Number(b.severity==='mistake')-Number(a.severity==='mistake')||b.priority-a.priority||a.game-b.game||a.turn-b.turn)
  const groups=new Map()
  for(const f of findings){
   const topic=f.topic
   if(!groups.has(topic))groups.set(topic,{topic,drill:drills[topic],count:0,first:f,rank:f.priority})
   const g=groups.get(topic)
   g.count++
   g.rank=f.priority===100?130:Math.max(g.rank,Math.min(99,g.first.priority+6*(g.count-1)))
  }
  const practice=[...groups.values()].sort((a,b)=>b.rank-a.rank).slice(0,3)
  const reviewed=games.reduce((n,g)=>n+g.reviewed,0)
  const turns=games.reduce((n,g)=>n+g.turns,0)
  const mistakes=findings.filter(f=>f.severity==='mistake').length
  return {games,findings,practice,reviewed,turns,mistakes}
 }
 function analyze(session){
  if(session.mode===3){
   const decisions=duel.decisions(session.duel)
   return summarize([{...duelCoach.review(decisions),decisions,result:session.result}])
  }
  const all=[...(session.games||[])]
  if(session.partial)all.push({replay:session.partial,result:'Time expired'})
  let original
  const reports=all.map((game,index)=>{
   const tape=game.replay
   const base={result:game.result,tape,swaps:game.boarded||[],hand:session.hands?.[index]}
   if(!tape?.version)return {...base,missing:true,turns:0,reviewed:0,findings:[]}
   try{
    const main=composition(tape)
    if(index===0)original=main
    const review=solo.review(tape)
    const setup=opening(base.hand,tape,main).concat(sideboard(original,main,tape.opponent,base.swaps))
    return {...base,...review,findings:setup.concat(review.findings)}
   }catch{
    return {...base,missing:true,turns:0,reviewed:0,findings:[]}
   }
  })
  return summarize(reports)
 }
 const api={analyze,drills,summarize,composition}
 if(typeof module!=='undefined')module.exports=api
 else root.MatchReview=api
})(globalThis,typeof module!=='undefined'?require('./solo-review.js'):SoloReview,
 typeof module!=='undefined'?require('./duel.js'):Duel,
 typeof module!=='undefined'?require('./duel-review.js'):DuelReview,
 typeof module!=='undefined'?require('./hand-coaches.js'):HandCoaches)
