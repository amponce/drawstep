// A two-seat sequencing exercise. Only the host holds full states. Never send
// them to clients: view() is an allowlist, including for the player on turn.
;(function (root) {
  'use strict'
  const node = typeof module !== 'undefined' && module.exports
  if (node) require('./decks.js')
  const {samples, expand} = root.Decks
  const copy = value => JSON.parse(JSON.stringify(value))
  const seatOK = seat => seat === 0 || seat === 1
  const validIndex = (i, rows) => Number.isInteger(i) && i >= 0 && i < rows.length
  const check = (ok, message) => { if (!ok) throw new Error(message) }
  const player = seat => 'Player ' + (seat + 1)
  const plain = x => x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype
  const fields = (obj, keys) => plain(obj) && Object.keys(obj).length === keys.length &&
    keys.every(key => Object.hasOwn(obj,key))

  function shuffle(cards) {
    const random = root.crypto.getRandomValues(new Uint32Array(cards.length))
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor((random[i] / 4294967296) * (i + 1))
      ;[cards[i],cards[j]] = [cards[j],cards[i]]
    }
    return cards
  }

  function deal(deck) {
    check(validIndex(deck,samples), 'Choose a practice deck.')
    const cards = shuffle(expand(samples[deck].main))
    const lands = cards.filter(c => c.kind === 'land')
    const spells = cards.filter(c => c.kind !== 'land')
    const cheap = spells.findIndex(c => c.kind === 'threat' && c.cost <= 2)
    check(lands.length >= 3 && cheap >= 0 && spells.length >= 4, 'Incomplete practice deck.')
    const hand = [...lands.splice(0,3),...spells.splice(cheap,1),...spells.splice(0,3)]
    return {
      deck, life:20, lands:0, mana:0, landPlayed:false,
      landCards:[], lastSpell:null, board:[], hand, library:shuffle([...lands,...spells])
    }
  }

  function log(s, seat, message) {
    s.log.push('T' + s.turn + ' · ' + player(seat) + ' · ' + message)
    if (s.log.length > 120) s.log.shift()
  }

  // Decision snapshots use stable indices into the version-one practice lists.
  // Store only the acting seat's hand, the public boards and the accepted move.
  function recordDecision(before, seat, action, after){
    if(!before.reviews)return
    const cardId=(p,c)=>samples[p.deck].main.findIndex(row=>row.name===c.name)
    const players=before.players.map(p=>({
      life:p.life,lands:p.lands,mana:p.mana,landPlayed:p.landPlayed,
      board:p.board.map(c=>cardId(p,c)*4+(c.ready?1:0)+(c.tapped?2:0))
    }))
    const hand=before.players[seat].hand.map(c=>cardId(before.players[seat],c))
    after.reviews[seat].frames.push({
      turn:before.turn,active:before.active,players,hand,
      attackers:before.attackers.slice(),action:copy(action)
    })
    if(after.phase==='done')after.finishedAt=Date.now()
  }
  function decisions(review){
    const {seat,decks}=review
    return review.frames.map(f=>{
      const players=f.players.map((p,i)=>{
        const profile=n=>({...samples[decks[i]].main[n],qty:1})
        const board=p.board.map(n=>({...profile(n>>2),ready:!!(n&1),tapped:!!(n&2)}))
        return {...p,board,...(i===seat?{hand:f.hand.map(profile)}:{})}
      })
      const view={turn:f.turn,active:f.active,actor:seat,phase:f.active===seat?'main':'block',players,attackers:f.attackers.slice()}
      return {seat,action:copy(f.action),view}
    })
  }

  function start({decks=[0,1],first=root.crypto.getRandomValues(new Uint8Array(1))[0] % 2}={}) {
    check(seatOK(first), 'Invalid starting seat.')
    check(Array.isArray(decks) && decks.length === 2, 'Choose two practice decks.')
    const s = {
      players:[deal(decks[0]),deal(decks[1])],
      turn:1, phase:'main', active:first, actor:first, winner:null, version:0,
      log:[], attackers:[], blocks:[]
    }
    s.startedAt=Date.now()
    s.reviews=[0,1].map(seat=>({version:1,seat,decks:decks.slice(),frames:[],
      key:Array.from(root.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')}))
    log(s,first,'Goes first')
    return s
  }

  function view(s, seat=null) {
    const players = s.players.map((p,index) => ({
      deck:p.deck, life:p.life, lands:p.lands, mana:p.mana, landPlayed:p.landPlayed,
      landCards:p.landCards||[], lastSpell:p.lastSpell||null, board:p.board, handCount:p.hand.length, libraryCount:p.library.length,
      ...(seat === index ? {hand:p.hand} : {})
    }))
    return copy({
      turn:s.turn, phase:s.phase, active:s.active, actor:s.actor, winner:s.winner,
      ...(s.phase==='done'&&seatOK(seat)&&s.reviews?{
        review:s.reviews[seat],startedAt:s.startedAt,finishedAt:s.finishedAt
      }:{}),
      version:s.version, lastCombat:s.lastCombat, log:s.log, attackers:s.attackers, blocks:s.blocks, players
    })
  }

  function finish(s, winner) {
    s.phase = 'done'
    s.winner = winner
    if (winner === null) log(s,s.active,'Reached the 100-turn limit · Draw')
    else log(s,winner,'Won the duel')
  }

  function draw(s,seat,n) {
    const p = s.players[seat]
    for (let i=0; i<n; i++) {
      if (!p.library.length) {
        log(s,seat,'Ran out of cards')
        finish(s,1-seat)
        return
      }
      p.hand.push(p.library.shift())
    }
    log(s,seat,n === 1 ? 'Drew a card' : 'Drew two cards')
  }

  function canPlay(s,seat,index) {
    if (s.phase !== 'main' || !seatOK(seat) || s.actor !== seat) return false
    const p = s.players[seat]
    if (!p.hand || !validIndex(index,p.hand)) return false
    const c = p.hand[index]
    return c.kind === 'land' ? !p.landPlayed :
      c.cost <= p.mana && (c.kind !== 'removal' || s.players[1-seat].board.length > 0)
  }

  function play(s,seat,index) {
    check(canPlay(s,seat,index),'That card cannot be played right now.')
    const p = s.players[seat], rival = s.players[1-seat]
    const [c] = p.hand.splice(index,1)
    log(s,seat,'Played ' + c.name)
    if(c.kind==='land')p.landCards=[...(p.landCards||[]),c]
    else if(c.kind!=='threat')p.lastSpell=c
    p.mana -= c.cost
    switch (c.kind) {
      case 'land':
        p.lands++
        p.mana++
        p.landPlayed = true
        break
      case 'threat':
        p.board.push({...c,ready:false,tapped:false})
        break
      case 'burn':
        rival.life = Math.max(0,rival.life-3)
        log(s,seat,'Dealt 3 damage')
        if (!rival.life) finish(s,seat)
        break
      case 'removal': {
        const target = [...rival.board].sort((a,b) => b.power-a.power || b.toughness-a.toughness)[0]
        rival.board.splice(rival.board.indexOf(target),1)
        log(s,seat,'Removed ' + target.name)
        break
      }
      case 'draw': draw(s,seat,2); break
      default: throw new Error('Unknown card profile.')
    }
  }

  function next(s) {
    if (s.turn >= 100) return finish(s,null)
    s.active = 1-s.active
    s.actor = s.active
    s.phase = 'main'
    s.turn++
    s.attackers = []
    s.blocks = []
    const p = s.players[s.active]
    for (const c of p.board) {
      c.ready = true
      c.tapped = false
    }
    p.mana = p.lands
    p.landPlayed = false
    draw(s,s.active,1)
  }

  // Preview and resolution share the same pairing logic. Each blocker can
  // intercept exactly one attacker. Survivors don't carry damage forward.
  function combat(s,blocks) {
    check(s.phase === 'block','No incoming attack.')
    const offense = s.players[s.active].board, defense = s.players[1-s.active].board
    check(Array.isArray(blocks) && blocks.length <= s.attackers.length,'Invalid block assignments.')
    const pairs = new Map(), used = new Set()
    for (const pair of blocks) {
      check(fields(pair,['attacker','blocker']),'Invalid block assignment.')
      const {attacker,blocker} = pair
      check(s.attackers.includes(attacker) && !pairs.has(attacker),'Choose one block per attacker.')
      check(validIndex(blocker,defense) && !defense[blocker].tapped && !used.has(blocker),
        'Choose an available blocker.')
      pairs.set(attacker,blocker)
      used.add(blocker)
    }
    const attackLosses = new Set(), blockLosses = new Set()
    let damage = 0
    for (const i of s.attackers) {
      const a = offense[i]
      if (!pairs.has(i)) {
        damage += a.power
        continue
      }
      const j = pairs.get(i), b = defense[j]
      if (a.power >= b.toughness) blockLosses.add(j)
      if (b.power >= a.toughness) attackLosses.add(i)
    }
    return {damage,attackLosses,blockLosses,pairs}
  }

  function preview(s,blocks=[]) {
    const {damage,attackLosses,blockLosses} = combat(s,blocks)
    return {damage,attackLosses:attackLosses.size,blockLosses:blockLosses.size}
  }

  // Only public card data from the moment before combat is retained.
  function hits(s,pairs){
    const visible=c=>c?{name:c.name,art:c.art,power:c.power,toughness:c.toughness}:null
    const seat=s.active
    return s.attackers.map(attacker=>{
      const blocker=pairs.get(attacker)??null
      const unit=visible(s.players[seat].board[attacker])
      const guard=blocker===null?null:visible(s.players[1-seat].board[blocker])
      return {seat,attacker,unit,blocker,guard,damage:guard?0:unit.power,
        attackerLost:!!guard&&guard.power>=unit.toughness,blockerLost:!!guard&&unit.power>=guard.toughness}
    })
  }
  function plan(s,attackers=s.attackers,blocks=[]){
    return hits({...s,attackers},new Map(blocks.map(b=>[b.attacker,b.blocker])))
  }
  function resolve(s,blocks) {
    const {damage,attackLosses,blockLosses,pairs} = combat(s,blocks)
    s.lastCombat={id:s.version+1,turn:s.turn,hits:hits(s,pairs)}
    const p = s.players[s.active], rival = s.players[1-s.active]
    for (const [attacker,blocker] of pairs) {
      log(s,1-s.active,rival.board[blocker].name + ' blocked ' + p.board[attacker].name)
    }
    for (const [seat,losses] of [[s.active,attackLosses],[1-s.active,blockLosses]]) {
      const team = s.players[seat]
      for (const i of losses) log(s,seat,'Lost ' + team.board[i].name)
      team.board = team.board.filter((_,i) => !losses.has(i))
    }
    rival.life = Math.max(0,rival.life-damage)
    log(s,s.active,'Dealt ' + damage + ' combat damage')
    s.attackers = []
    s.blocks = []
    if (!rival.life) finish(s,s.active)
    else next(s)
  }

  function attack(s,indices) {
    const board = s.players[s.active].board
    check(Array.isArray(indices) && indices.length <= board.length,'Invalid attack.')
    for (const i of indices) {
      check(validIndex(i,board) && board[i].ready && !board[i].tapped,'Choose a ready attacker.')
      board[i].ready = false
      board[i].tapped = true
      s.attackers.push(i)
      log(s,s.active,'Attacked with ' + board[i].name)
    }
    if (!indices.length) {
      log(s,s.active,'Passed without attacking')
      return next(s)
    }
    s.phase = 'block'
    s.actor = 1-s.active
    if (!s.players[s.actor].board.some(c => !c.tapped)) resolve(s,[])
  }

  // Only the authenticated seat and a small, exact command are accepted.
  // A rejected command must leave the host's canonical copy untouched.
  function act(state,seat,action,idle=false) {
    check(state.phase !== 'done','This duel has ended.')
    check(seatOK(seat) && plain(action) && Object.hasOwn(action,'type'),'Invalid action.')
    const s = copy(state)
    if (fields(action,['type']) && action.type === 'concede') {
      log(s,seat,idle?'Timed out after 10 minutes':'Conceded')
      finish(s,1-seat)
    } else {
      check(seat === s.actor,'Wait for your turn.')
      if (s.phase === 'main' && action.type === 'play' && fields(action,['type','index']))
        play(s,seat,action.index)
      else if (s.phase === 'main' && action.type === 'end' && fields(action,['type','attackers']))
        attack(s,action.attackers)
      else if (s.phase === 'block' && action.type === 'block' && fields(action,['type','blocks']))
        resolve(s,action.blocks)
      else throw new Error('Invalid action for this phase.')
    }
    recordDecision(state,seat,action,s)
    s.version++
    return s
  }

  const Duel = {start,act,view,canPlay,preview,plan,decisions}
  if (node) module.exports = Duel
  else root.Duel = Duel
})(globalThis)
