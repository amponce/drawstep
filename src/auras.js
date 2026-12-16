// Keyword emblems are presentation only. The engine owns readiness and combat.
;(function(root){
 'use strict'
 const definitions={
  haste:{
   title:'Haste',
   path:'M13 3 8 11h4l-2 10 9-12h-5l2-6zM3 7h5M2 12h3M3 17h4',
   text:'Can attack the turn it enters if nothing else prevents it.'
  },
  defender:{
   title:'Defender',
   path:'M3 4h4v3h3V4h4v3h3V4h4v8l-9 9-9-9zM8 15v-4h8v4M12 11v7',
   text:'Can block, but cannot attack.'
  },
  flying:{
   title:'Flying',
   path:'M3 19C3 10 10 6 21 3c-1 5-4 8-8 9l4 .1c-2 3-5 4-9 4l2 1q-4 3-7 2Zm0 2q4-7 11-12',
   text:'In tabletop play, blockers need flying or reach to intercept this attacker.'
  },
  reach:{
   title:'Reach',
   path:'M12 21V4m-5 5 5-6 5 6M3 13l4 4m14-4-4 4M3 8l4 4m14-4-4 4',
   text:'In tabletop play, this creature can block a flying attacker.'
  },
  trample:{
   title:'Trample',
   path:'M3 7h5l5 5-5 5H3l5-5zM12 5l8 7-8 7M5 3l2 1M4 21l3-1',
   text:'In tabletop play, extra damage can hit the defending player after lethal damage is assigned to each blocker.'
  }
 }
 const order=Object.keys(definitions)
 const normalize=name=>name.toLowerCase().replaceAll('’',"'")
 function keywords(c){
  if(!c||c.kind!=='threat'||typeof c.name!=='string')return []
  const name=normalize(c.name)
  const printed=typeof traits!=='undefined'&&Object.hasOwn(traits,name)?traits[name]:[]
  return order.filter(k=>c[k]===true||Array.isArray(printed)&&printed.includes(k))
 }
 function active(c,k){
  return (k==='haste'||k==='defender')&&c[k]!==false
 }
 function title(c,k){
  return definitions[k].title+' · '+(active(c,k)?'Active in solo play':'Reference only')
 }
 function label(c){
  const keys=keywords(c)
  return keys.length?', '+keys.map(k=>title(c,k)).join(', '):''
 }
 function symbol(c,k){
  return '<span class="aura-gem aura-'+k+(active(c,k)?'':' aura-guide')+'" title="'+title(c,k)+'">'+
   '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+definitions[k].path+'"/></svg></span>'
 }
 function badges(c){
  const keys=keywords(c)
  if(!keys.length)return ''
  return '<span class="aura-rail" role="img" aria-label="'+keys.map(k=>title(c,k)).join(', ')+'">'+keys.map(k=>symbol(c,k)).join('')+'</span>'
 }
 function details(c){
  const keys=keywords(c)
  if(!keys.length)return ''
  const extra=keys.some(k=>!active(c,k))
  return '<div class="aura-rules">'+keys.map(k=>
   '<div>'+symbol(c,k)+'<div><b>'+definitions[k].title+'</b><small class="'+(active(c,k)?'active':'')+'">'+(active(c,k)?'Active in solo play':'Reference only')+'</small>'+
   '<p>'+definitions[k].text+'</p></div></div>').join('')+
   (extra?'<small>Reference abilities do not affect the simulated combat result.</small>':'')+'</div>'
 }
 function unit(c,{attacking=c.attacking,blocking=false}={}){
  const state=attacking?'attacking':c.tapped?'tapped':blocking||c.defender?'blocking':c.ready?'ready':'new'
  return ['aura-unit','aura-'+state,...keywords(c).map(k=>'aura-has-'+k)].join(' ')
 }
 function guide(selected){
  const examples={haste:'Sparkfox',defender:'Mist Sentry',flying:'Ashwing',reach:'Briar Scout',trample:'Crownstag'}
  const example={...Decks.profile(examples[selected]),[selected]:true}
  const tabs=order.map(k=>btn('academy-ability:'+k,symbol({},k)+definitions[k].title,'','aria-pressed="'+(k===selected)+'"')).join('')
  modal('Ability guide','<div class="ability-guide"><div class="ability-tabs">'+tabs+'</div>'+
   '<div class="card-details"><div class="detail-art">'+card(example,3)+'</div><div class="stack">'+
   '<div class="eyebrow">Illustrated example</div><h3>'+definitions[selected].title+'</h3>'+
   details(example)+'<p class="small">Solid rings mark abilities used in solo play. Dashed rings explain printed abilities. The examples here do not change your cards.</p>'+
   btn('close','Back to lesson','btn primary')+'</div></div></div>',true)
 }
 const api={badges,unit,details,label,guide}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.Auras=api
})(globalThis)
