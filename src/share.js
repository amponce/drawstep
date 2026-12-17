// Compact, portable solo replays. Only a whitelisted card profile, draw order,
// moves, selected step and optional comment belong in the URL fragment.
;(function(root){
 const valid=ok=>{if(!ok)throw new Error('The replay is invalid or too large to share.')}
 const count=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max
 const kinds=['land','threat','draw','burn','removal','other']
 function encode(tape,pos,note=''){
  const rows=tape.cards.map(c=>[c.name,c.kind,c.cost,c.art,c.power,c.toughness,!!c.haste,!!c.defender])
  const data=[tape.version,tape.opponent,tape.onPlay,tape.kept,rows,tape.order,tape.moves,pos,note,!!tape.openingPending]
  const bytes=new TextEncoder().encode(JSON.stringify(data))
  valid(bytes.length<12000)
  const code=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  decode(code)
  return code
 }
 function decode(code){
  valid(code.length<16000&&/^[a-zA-Z0-9_-]+$/.test(code))
  const raw=atob(code.replaceAll('-','+').replaceAll('_','/'))
  const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))
  valid(Array.isArray(data)&&data.length===10)
  const [version,opponent,onPlay,kept,rows,order,moves,pos,note,openingPending]=data
  valid([1,2].includes(version)&&['Aggro','Midrange','Control'].includes(opponent))
  valid(typeof onPlay==='boolean'&&typeof openingPending==='boolean'&&count(kept,7))
  valid(Array.isArray(rows)&&rows.length<=150&&Array.isArray(order)&&order.length>=7&&order.length<=250)
  valid(order.every(i=>count(i,rows.length-1)))
  const cards=rows.map(row=>{
   valid(Array.isArray(row)&&row.length===8)
   const [name,kind,cost,art,power,toughness,haste,defender]=row
   valid(typeof name==='string'&&name.length<=160&&kinds.includes(kind)&&count(cost,99)&&count(art,15))
   valid(count(power,99)&&count(toughness,99)&&typeof haste==='boolean'&&typeof defender==='boolean')
   return {name,kind,cost,art,power,toughness,haste,defender,qty:1}
  })
  valid(Array.isArray(moves)&&moves.length<=400&&count(pos,moves.length)&&typeof note==='string'&&note.length<=360)
  for(const move of moves){
   valid(Array.isArray(move))
   const [kind,...rest]=move
   valid(kind==='end'&&(!rest.length||rest.length===1&&rest[0]===true)
    ||kind==='play'&&rest.length===1&&count(rest[0],249)
    ||kind==='toggle'&&rest.length>0&&rest.every(n=>count(n,249))
    ||kind==='concede'&&!rest.length)
  }
  return {tape:{version,opponent,onPlay,kept,cards,order,moves,openingPending},pos,note}
 }
 function dialog(tape,pos,note){
  modal('Share this position','<div class="stack"><p>Anyone with this link can see the entire solo game, including your hand, deck order and moves. Your private session notes stay here.</p><label>Comment for this step<textarea maxlength="360" id="stepNote" placeholder="What would you do here?">'+esc(note||'')+'</textarea></label><input id="reviewLink" aria-label="Replay link" readonly><small id="shareMessage">The replay is encoded in the link. No upload is required.</small>'+btn('replay-copy','Copy replay link','btn primary')+'</div>')
  const update=()=>{
   const base=location.protocol==='file:'?'https://drawstep-umber.vercel.app/':location.origin+location.pathname
   try{
    $('reviewLink').value=base+'#review='+encode(tape,pos,$('stepNote').value)
   }catch{
    $('reviewLink').value=''
    $('shareMessage').textContent='This replay exceeds the sharing limit.'
   }
   panel.querySelector('[data-a="replay-copy"]').disabled=!$('reviewLink').value
  }
  $('stepNote').oninput=update
  update()
 }
 async function copy(){
  const box=$('reviewLink'),message=$('shareMessage')
  box.select()
  try{await navigator.clipboard.writeText(box.value);message.textContent='Link copied.'}
  catch{message.textContent='Copy the selected link manually.'}
 }
 const api={encode,decode,dialog,copy}
 if(typeof module!=='undefined')module.exports=api
 else root.Share=api
})(globalThis)
