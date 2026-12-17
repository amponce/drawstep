'use strict'
require('../src/decks.js')
const {kinds,validate:deckErrors,count}=globalThis.Decks

// Only store fields the trainer reads. Card names, logs and notes are plain
// text, escaped by the view. Values used for markup must be typed or enumerated.
function check(ok,message='Invalid saved deck or practice session.'){
 if(!ok)throw new Error(message)
}
function object(v){
 check(v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype)
}
function integer(v,max,min=0){
 check(Number.isSafeInteger(v)&&v>=min&&v<=max)
 return v
}
function text(v,max){
 check(typeof v==='string'&&v.length<=max)
 return v
}
function name(v,max){
 check(text(v,max).trim()&&!/[\r\n\0]/.test(v))
 return v
}
function flag(v){
 check(typeof v==='boolean')
 return v
}
function oneOf(v,allowed){
 check(allowed.includes(v))
 return v
}
function rows(list,max,clean,min=0){
 check(Array.isArray(list)&&list.length>=min&&list.length<=max)
 return Array.from(list,clean)
}
const opponent=v=>oneOf(v,['Aggro','Midrange','Control'])
const cards=list=>rows(list,7,card)
function card(c){
 object(c)
 const kind=oneOf(c.kind,kinds)
 const value={name:name(c.name,160),kind,cost:integer(c.cost,kind==='land'?0:99),
  power:integer(c.power,99),toughness:integer(c.toughness,99,kind==='threat'?1:0),
  art:integer(c.art,15),qty:integer(c.qty===undefined?1:c.qty,250,1)}
 for(const key of ['estimated','known','haste','defender']){
  if(Object.hasOwn(c,key))value[key]=flag(c[key])
 }
 return value
}
function deck(item){
 if(item.errors!==undefined)check(Array.isArray(item.errors)&&!item.errors.length)
 const value={name:name(item.name,80),main:rows(item.main,250,card,1),side:rows(item.side,15,card)}
 check(count(value.main)<=250,'Sync supports decks with up to 250 main cards.')
 check(!deckErrors(value).length,'Check deck size, sideboard and copy limits.')
 return value
}

function replay(t){
 object(t)
 const version=oneOf(t.version,[1,2])
 // Timed matches can temporarily move the entire sideboard into the library.
 const profiles=rows(t.cards,265,card,1)
 const order=rows(t.order,265,i=>integer(i,profiles.length-1),7)
 const moves=rows(t.moves,400,move=>{
  check(Array.isArray(move)&&move.length>0&&move.length<=order.length+1)
  const [kind,...indices]=move
  switch(kind){
   case 'toggle':return [kind,...rows(indices,order.length,i=>integer(i,order.length-1),1)]
   case 'play':
    check(indices.length===1)
    return [kind,integer(indices[0],order.length-1)]
   case 'end':
    // Delayed opponent response followed immediately by a concession.
    if(indices.length===1&&indices[0]===true)return [kind,true]
    check(!indices.length)
    return [kind]
   case 'concede':
    check(!indices.length)
    return [kind]
   default:throw new Error('Invalid replay action.')
  }
 })
 const value={version,cards:profiles,order,kept:integer(t.kept,7),opponent:opponent(t.opponent),onPlay:flag(t.onPlay),moves}
 if(t.openingPending!==undefined)value.openingPending=flag(t.openingPending)
 return value
}
function mulligan(value){
 if(Array.isArray(value))return cards(value) // Original format before verdicts.
 object(value)
 const result={cards:cards(value.cards)}
 if(value.verdict!==undefined)result.verdict=text(value.verdict,300)
 return result
}
function hand(h){
 object(h)
 const value={cards:cards(h.cards),trace:rows(h.trace??[],7,mulligan),bottoms:cards(h.bottoms??[]),
  onPlay:flag(h.onPlay),mulls:integer(h.mulls,7),verdict:text(h.verdict??'',300)}
 if(h.demo!==undefined)value.demo=flag(h.demo)
 return value
}
function game(g){
 object(g)
 const value={result:oneOf(g.result,['win','loss','draw']),turn:integer(g.turn,1000,1),
  log:rows(g.log,4096,line=>text(line,8192)),life:integer(g.life,20,-30000),
  enemyLife:integer(g.enemyLife,20,-30000),boarded:rows(g.boarded??[],265,line=>text(line,200))}
 if(g.replay!=null)value.replay=replay(g.replay)
 return value
}
function duel(t){
 object(t)
 check(t.version===1&&typeof t.key==='string'&&/^[a-f0-9]{32}$/.test(t.key))
 const seat=integer(t.seat,1)
 const decks=rows(t.decks,2,n=>integer(n,2),2)
 const frames=rows(t.frames,162,f=>{
  object(f)
  const active=integer(f.active,1)
  const players=rows(f.players,2,(p,i)=>{
   object(p)
   const board=rows(p.board,60,n=>{
    integer(n,globalThis.Decks.samples[decks[i]].main.length*4-1)
    check(globalThis.Decks.samples[decks[i]].main[n>>2].kind==='threat')
    return n
   })
   return {life:integer(p.life,20,1),lands:integer(p.lands,60),mana:integer(p.mana,p.lands),landPlayed:flag(p.landPlayed),board}
  },2)
  const hand=rows(f.hand,60,n=>integer(n,globalThis.Decks.samples[decks[seat]].main.length-1))
  const indices=xs=>{
   const ids=rows(xs,60,n=>integer(n,players[active].board.length-1))
   check(new Set(ids).size===ids.length)
   return ids
  }
  const attackers=indices(f.attackers)
  const a=f.action
  object(a)
  const type=oneOf(a.type,['play','end','block','concede'])
  const action={type}
  if(type==='play'){
   check(active===seat)
   action.index=integer(a.index,hand.length-1)
  }
  if(type==='end'){
   check(active===seat)
   action.attackers=indices(a.attackers)
  }
  if(type==='block'){
   check(active!==seat&&attackers.length>0)
   const assigned=new Set(),used=new Set()
   action.blocks=rows(a.blocks,attackers.length,pair=>{
    object(pair)
    const {attacker,blocker}=pair
    check(attackers.includes(attacker)&&!assigned.has(attacker))
    integer(blocker,players[seat].board.length-1)
    check(!used.has(blocker)&&!(players[seat].board[blocker]&2))
    used.add(blocker);assigned.add(attacker)
    return {attacker,blocker}
   })
  }
  return {turn:integer(f.turn,100,1),active,players,hand,attackers,action}
 })
 const value={version:1,key:t.key,seat,decks,frames}
 if(t.final!==undefined){
  object(t.final)
  value.final={life:rows(t.final.life,2,n=>integer(n,20),2),log:rows(t.final.log,2,line=>text(line,256),2)}
 }
 return value
}
function session(item){
 const mode=integer(item.mode,3)
 const value={mode,at:integer(item.at,8640000000000000),deck:name(item.deck,80),
  opp:opponent(item.opp),seconds:integer(item.seconds,Number.MAX_SAFE_INTEGER),
  hands:rows(item.hands,mode===2?16:mode===3?0:1,hand,mode>=2?0:1)}
 if(mode===3){
  value.duel=duel(item.duel)
  value.ranked=flag(item.ranked)
  value.result=oneOf(item.result,['Win','Loss','Draw'])
 }else if(mode===0){
  check(item.result==='Kept '+value.hands[0].cards.length&&item.games===undefined&&item.score===undefined)
  value.result=item.result
  value.draws=rows(item.draws??[],3,card)
 }else{
  value.result=oneOf(item.result,['Win','Loss','Draw'])
  check(/^[012][–-][012]$/.test(text(item.score,3)))
  value.score=item.score
  if(item.timeout!==undefined)value.timeout=flag(item.timeout)
  if(item.partial!=null){
   check(mode===2&&value.timeout)
   value.partial=replay(item.partial)
  }
  // A clock can expire before the first keep or during an unfinished game.
  value.games=rows(item.games,mode===2?16:1,game,value.timeout?0:1)
  check(value.games.length<=value.hands.length)
 }
 if(item.note!==undefined)value.note=text(item.note,3000)
 return value
}
function validate(kind,value){
 object(value)
 check(kind==='deck'||kind==='session')
 return kind==='deck'?deck(value):session(value)
}
module.exports={validate}
