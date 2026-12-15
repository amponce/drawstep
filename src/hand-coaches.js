// A redraw benchmark, not a prediction about the outcome of a game.
// Only card counts from the full deck are used. Nothing reads the live library.
;(function(root){
 'use strict'
 const roles=['pressure','defense','value']
 const samples=256
 const land=c=>c.kind==='land'
 function chance(total,lands,draws,need){
  if(need<=0)return 1
  if(draws<need||lands<need||!total)return 0
  const miss=total-lands
  return (lands?lands/total*chance(total-1,lands-1,draws-1,need-1):0)+
   (miss?miss/total*chance(total-1,lands,draws-1,need):0)
 }
 function subsets(cards,size){
  const out=[]
  function pick(index,kept){
   if(kept.length===size){out.push(kept);return}
   for(let i=index;i<=cards.length-size+kept.length;i++)pick(i+1,kept.concat(i))
  }
  pick(0,[])
  return out
 }
 function drawSeven(pool,rand){
  const copy=pool.slice()
  for(let i=0;i<7;i++){
   const n=i+Math.floor(rand()*(copy.length-i))
   ;[copy[i],copy[n]]=[copy[n],copy[i]]
  }
  return copy.slice(0,7)
 }
 function rate(cards,lands,turn2,turn3,opponent){
  const fast=opponent==='Aggro',slow=opponent==='Control'
  const threats=cards.filter(c=>c.kind==='threat'&&c.cost<=2)
  const pressure=threats.filter(c=>!c.defender&&c.power>0)
  const answers=cards.filter(c=>c.kind==='removal'&&c.cost<=2)
  const burns=cards.filter(c=>c.kind==='burn'&&c.cost<=2)
  const draws=cards.filter(c=>c.kind==='draw'&&c.cost<=3)
  const early=cards.filter(c=>!land(c)&&c.cost<=2)
  const mid=cards.filter(c=>!land(c)&&c.cost===3)
  const spells=cards.length-lands
  const base=cards.length*1.1+Math.min(spells,3)*.6+turn2*3+turn3*1.5
    -Math.max(0,lands-4)*2-(lands===0?5:0)-(spells===0?5:0)
  const attacks=pressure.reduce((n,c)=>n+Math.min(c.power,4),0)
  const blocks=threats.reduce((n,c)=>n+Math.min(c.toughness,4),0)
  const curve=early.length>0&&mid.length>0?1:0
  const scores=[
   base+Math.min(5,attacks)*.72*turn2+Math.min(burns.length,2)*1.15+
    (lands&&pressure.some(c=>c.cost<=1)?1.5:0)+(slow&&pressure.length?1:0),
   base+Math.min(4,blocks)*.55*turn2+Math.min(answers.length,2)*(fast?2.2:slow?.4:1.5)*turn2+
    (fast&&!threats.length&&!answers.length?-2:0)+(lands>=2?1:0),
   base+Math.min(draws.length,2)*(slow?1.8:1.2)*turn3+turn3*(curve+1.8)+
    Math.min(3,spells)*.4+Math.min(2,early.length)*.6*turn2-(early.length?0:1)
  ]
  return {scores,lands,turn2,turn3,pressure,threats,answers,burns,draws,early,mid}
 }
 function best(seven,keep,total,basic,onPlay,opponent){
  const remaining=basic-seven.filter(land).length
  const picks=[null,null,null]
  for(const indices of subsets(seven,keep)){
   const cards=indices.map(i=>seven[i]),lands=cards.filter(land).length
   const odds=t=>chance(total-7,remaining,t-(onPlay?1:0),t-lands)
   const metrics=rate(cards,lands,odds(2),odds(3),opponent)
   metrics.scores.forEach((score,i)=>{
    if(!picks[i]||picks[i].score<score)picks[i]={score,metrics,indices}
   })
  }
  return picks
 }
 const percent=p=>Math.round(100*p)+'%'
 function reason(id,m,opp){
  if(!m.lands)return 'No land is guaranteed. Every spell that costs mana depends on finding a land.'
  if(!m.early.length&&!m.mid.length)return 'There is no spell costing three or less. Extra land drops alone will not create an early play.'
  if(id==='pressure'){
   const threat=m.pressure.slice().sort((a,b)=>a.cost-b.cost||b.power-a.power)[0]
   return (threat?'Lead with '+threat.name+' once you have '+threat.cost+' mana.':'There is no attacking creature costing two or less.')+
    (m.burns.length?' '+m.burns[0].name+' gives you reach.':opp==='Control'?' An early clock matters before a board clear.':' Check whether you can apply pressure by turn two.')
  }
  if(id==='defense')return (m.answers.length?'You can hold '+m.answers[0].name+' for their strongest early creature.':
    m.threats.length?m.threats[0].name+' can block the turn it enters.':'No cheap blocker or removal is available.')+
    ' Chance of two lands by turn two: '+percent(m.turn2)+'.'
  return 'Chance of three lands by turn three: '+percent(m.turn3)+'. '+
    (m.draws.length?m.draws[0].name+' can refill your hand.':m.mid.length?m.mid[0].name+' depends on that third land.':
       'You have '+m.early.length+' early spell'+(m.early.length===1?'':'s')+' and no three-mana play.')
 }
 function review({hand,main,mulls=0,onPlay=true,opponent='Midrange'}){
  if(hand.length!==7||mulls<0||mulls>6||!Number.isInteger(mulls))return null
  const pool=main.flatMap(c=>Array(c.qty).fill(c)).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  if(pool.length<7)return null
  const lands=pool.filter(land).length
  const current=best(hand,7-mulls,pool.length,lands,onPlay,opponent)
  let state=0x6132f010
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const better=[0,0,0],sums=[0,0,0]
  for(let n=0;n<samples;n++){
   const redraw=best(drawSeven(pool,rand),6-mulls,pool.length,lands,onPlay,opponent)
   redraw.forEach(({score},i)=>{
    sums[i]+=score
    if(score>current[i].score+.001)better[i]++
   })
  }
  const coaches=roles.map((id,i)=>{
   const {score,indices,metrics:m}=current[i]
   const bottom=hand.filter((_,index)=>!indices.includes(index)).map(c=>c.name)
   const keep=score>=sums[i]/samples
   return {id,pick:keep?0:1,reason:reason(id,m,opponent),better:better[i],bottom,
    lands:m.lands,turn2:Math.round(m.turn2*100),turn3:Math.round(m.turn3*100)}
  })
  return {coaches,samples}
 }
 const api={review,chance}
 if(typeof module!=='undefined')module.exports=api
 else root.HandCoaches=api
})(globalThis)
