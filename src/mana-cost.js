// Presentation only. A saved drill, replay or duel still pays its numeric practice cost.
const ManaCost = (() => {
 const node=typeof module!=='undefined'&&module.exports
 if(node)require('./decks.js')
 const catalog=node?require('./lookup.json'):profiles
 const data=node?require('./mana-data.json'):manaData
 const colors={W:'white',U:'blue',B:'black',R:'red',G:'green',C:'colorless'}
 const key=c=>c.name.trim().toLowerCase().replace(/[’‘]/g,"'")
 const lookup=(map,id)=>Object.hasOwn(map,id)?map[id]:null
 const greenCards=new Set(['Briar Scout','Fernblade','Crownstag','Briar Snare','Verdant Rush','Branchsong','Sunhorn'])
 const sample=new Map()
 for(const deck of Decks.samples){
  const primary=deck.main.find(c=>c.kind==='land')
  const color=data.lands[key(primary)]
  for(const c of [...deck.main,...deck.side]){
   if(c.kind==='land')continue
   const pip=greenCards.has(c.name)?'G':color
   sample.set(key(c),{cost:c.cost,pip})
  }
 }
 function notation(c){
  if(c.kind==='land'||!Number.isInteger(c.cost)||c.cost<0||c.cost>99)return ''
  const id=key(c), example=sample.get(id), facts=lookup(catalog,id)
  if(example?.cost===c.cost)return (c.cost>1?'{'+(c.cost-1)+'}':'')+'{'+example.pip+'}'
  if(facts&&facts[0]!=='land')return lookup(data.split,id)||facts[5]
  return '{'+c.cost+'}'
 }
 function produces(c){
  if(c.kind!=='land')return ''
  const id=key(c).replace(/^snow-covered /,'')
  return id==='ember vale'?'RG':lookup(data.lands,id)||''
 }
 const source=c=>[...produces(c)].map(k=>colors[k]).join(' or ')
 // Hand-drawn marks use distinct silhouettes so the color is never the only cue.
 const paths={
  W:'M12 0l2.2 5.8 6.3-2.3-2.3 6.3L24 12l-5.8 2.2 2.3 6.3-6.3-2.3L12 24l-2.2-5.8-6.3 2.3 2.3-6.3L0 12l5.8-2.2-2.3-6.3 6.3 2.3zM12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10',
  U:'M16 1C14 7 20 10 20 15a8 8 0 1 1-16 0C4 9 11 5 16 1ZM7 14q-1 6 5 6-4-2-5-6',
  B:'M4 15C-3 1 22-4 21 11c0 3-1 5-4 6l-1 5h-2l-.5-3-.5 3h-2l-.5-3-.5 3H8l-1-5zm2-5q-1 7 5 4l-1-2zm12 0-4 2-1 2q6 3 5-4zm-6 4-1.3 3h2.6z',
  R:'M14 0c1 5-5 7-3 11q6-2 6-7 5 5 2 10l3-2q0 9-9 11 4-5-1-8 0 3-3 5l1 3C2 21 0 14 5 8q0 4 2 4C5 6 13 5 14 0',
  G:'M9 15C1 18-2 9 4 8q-1-5 4-4 4-7 8 0 5-1 4 4c6 1 3 10-5 7l2-4-4 4q0 5 5 7H6q5-2 5-7l-4-4z',
  C:'M12 0 23 12 12 24 1 12zm0 6-5 6 5 6 5-6z'
 }
 const tokens=str=>str.match(/\{(?:\d{1,2}|X|[WUBRGC]|[2WUBRG]\/[WUBRG])\}/g)||[]
 function words(str){
  return str.split(' // ').map(part=>{
   const groups=[]
   for(const token of tokens(part)){
    const sign=token.slice(1,-1)
    if((colors[sign]||sign.includes('/'))&&groups.at(-1)?.sign===sign)groups.at(-1).n++
    else groups.push({sign,n:1})
   }
   return groups.map(({sign,n})=>{
    if(!sign.includes('/'))return colors[sign]?n+' '+colors[sign]:sign+' generic'
    const choice=sign.split('/').map(k=>colors[k]?'1 '+colors[k]:k+' generic').join(' or ')
    return (n>1?n+' × ':'')+'('+choice+')'
   }).join(' + ')
  }).join(' // ')
 }
 const explain=c=>words(notation(c))
 function glyph(k){
  return paths[k]?'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+paths[k]+'"/></svg>':'<span>'+k+'</span>'
 }
 function pip(token){
  const [a,b]=token.slice(1,-1).split('/')
  const tone=k=>colors[k]?k:'N'
  const cls=b?' mc-hybrid mc-second-'+tone(b):a.length===2?' mc-wide':''
  return '<span class="mc-pip mc-'+tone(a)+cls+'" aria-hidden="true">'+glyph(a)+(b?glyph(b):'')+'</span>'
 }
 function symbols(str,label=words(str)){
  const list=tokens(str)
  if(!list.length)return ''
  const rows=str.split(' // ').flatMap(part=>{
   const signs=tokens(part)
   const half=Math.ceil(signs.length/2)
   return signs.length>5?[signs.slice(0,half),signs.slice(half)]:[signs]
  })
  return '<span class="mc-strip" role="img" aria-label="'+label+'" title="'+label+'">'+rows.map(row=>
   '<span class="mc-row" style="--count:'+row.length+'">'+row.map(pip).join('')+'</span>').join(str.includes(' // ')?'<span class="mc-divider"> // </span>':'')+'</span>'
 }
 const inline=c=>symbols(notation(c))
 function badge(c){
  const str=notation(c)
  return str?'<span class="cost">'+symbols(str)+'</span>':''
 }
 function landMark(c){
  const mana=produces(c)
  if(!mana||mana.length>3)return ''
  return '<span class="mc-land">'+symbols([...mana].map(k=>'{'+k+'}').join(''),'Source · '+source(c))+'</span>'
 }
 function details(c,duel=false){
  const land=c.kind==='land', mana=produces(c), cost=notation(c)
  if(!mana&&!cost)return ''
  const split=cost.includes(' // ')
  const label=land?'Mana source':split?'Split costs':'Mana cost'
  const rows=land?'<div>'+[...mana].map(k=>symbols('{'+k+'}')).join(' or ')+'<strong>'+source(c)+'</strong></div>':
   cost.split(' // ').map(part=>'<div>'+symbols(part)+'<strong>'+words(part)+'</strong></div>').join('')
  const hint=duel?'Duels spend energy and ignore colors.':split||cost.includes('{X}')?
   'This drill uses a fixed total of '+c.cost+' mana and ignores colors.':'Practice checks the total only. Any color works.'
  return '<div class="mc-detail"><small>'+label+'</small>'+rows+'<small>'+hint+'</small></div>'
 }
 function guide(){
  return '<h3>Reading mana costs</h3><div class="mc-guide">'+Object.entries(colors).map(([k,v])=>'<span>'+symbols('{'+k+'}')+' '+v+'</span>').join('')+'</div>'+
   '<p>'+symbols('{2}{G}')+' costs three mana. Pay one green and two of any type. A number means generic mana. Only the diamond requires colorless mana. Lands show their possible sources at the bottom. Playtests and duels check totals only.</p>'
 }
 return {notation,symbols,explain,inline,source,badge,landMark,details,guide}
})()
if(typeof module!=='undefined')module.exports=ManaCost
