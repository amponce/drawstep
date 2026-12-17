// A sequencing drill. Each opponent has an opening script and a repeating endgame.
// State is plain data so a session or an undo point can be saved as JSON.
;(() => {
  "use strict"
  const unit = (name, power, toughness, art, attacking = true) => ({
    name, power, toughness, art, attacking, kind: "threat", cost: 0, ready: true
  })
  const fox = unit("Torchfox", 2, 1, 4)
  const scout = unit("Vale Scout", 2, 2, 3)
  const stag = unit("Ridge Stag", 3, 2, 5)
  const knight = unit("Grave Knight", 4, 4, 11)
  const ward = unit("Mist Warden", 1, 4, 10, false)
  const mage = unit("Tidecaller", 4, 5, 10)
  const scripts = {
    Aggro: {
      open: [fox, scout, stag, {burn: 3}, unit("Peak Drake", 4, 3, 7)],
      repeat: [stag, {burn: 3}, scout]
    },
    Midrange: {
      open: [null, unit("Tomb Guard", 2, 3, 11, false), unit("Gloomwing", 3, 3, 15), {remove: true}, knight],
      repeat: [unit("Dusk Giant", 5, 5, 11), {remove: true}, knight]
    },
    Control: {
      open: [null, {remove: true}, ward, {sweep: true}, mage, {remove: true}],
      repeat: [mage, ward, {remove: true}]
    }
  }

  function wave(s) {
    const {open, repeat} = scripts[s.opponent]
    const i = s.turn - (s.onPlay ? 1 : 0)
    return i < open.length ? open[i] : repeat[(i - open.length) % repeat.length]
  }

  function describe(move) {
    if (!move) return "Pass"
    if (move.remove) return "Remove your strongest unit"
    if (move.sweep) return "Clear both boards"
    if (move.burn) return "Deal " + move.burn + " to you"
    return "Add " + move.power + "/" + move.toughness + (move.attacking ? " attacker" : " defender")
  }

  function intent(s) {
    if (s.pending === "opening") return describe(scripts[s.opponent].open[0])
    const power = s.enemy.reduce((sum, c) => sum + (c.attacking ? c.power : 0), 0)
    if (s.result) return "Game over"
    if (s.legacyCombat && s.pending) return describe(wave(s))
    return power + (s.pending ? " attacking" : " power next turn") + " · " + describe(wave(s)) + " after combat"
  }

  function log(s, message) {
    s.log.push("T" + s.turn + " · " + message)
  }

  function finished(s) {
    if (s.life <= 0) s.result = s.enemyLife <= 0 ? "draw" : "loss"
    else if (s.enemyLife <= 0) s.result = "win"
    return Boolean(s.result)
  }

  function draw(s, n) {
    for (let i = 0; i < n; i++) {
      if (!s.library.length) {
        s.result = "loss"
        log(s, "No cards left to draw.")
        return
      }
      const card = s.library.shift()
      s.hand.push(card)
      log(s, "Drew " + card.name)
    }
  }

  const strongest = (a, b) => b.power - a.power || b.toughness - a.toughness
  function remove(board) {
    const best = [...board].sort(strongest)[0]
    board.splice(board.indexOf(best), 1)
    return best.name
  }

  function deploy(s, move) {
    let text = "Passed"
    if (move?.remove) text = s.board.length ? "Removed " + remove(s.board) : "Removal missed"
    else if (move?.sweep) {
      text = "Cleared both boards"
      s.board = []
      s.enemy = []
    } else if (move?.burn) {
      text = "Dealt " + move.burn + " to you"
      s.life -= move.burn
    } else if (move) {
      text = "Played " + move.name + " (" + move.power + "/" + move.toughness + ")"
      s.enemy.push({...move})
    }
    log(s, s.opponent + " · " + text)
  }

  function start({hand, library, opponent = "Aggro", onPlay = true, wait = false}) {
    const s = {
      turn: 1, life: 20, enemyLife: 20, lands: 0, mana: 0, landPlayed: false,
      hand: [...hand], library: [...library], board: [], enemy: [], landCards: [], lastSpell: null,
      opponent, onPlay, log: [], result: null
    }
    log(s, onPlay ? "On the play" : "On the draw")
    if (!onPlay) {
      s.pending = "opening"
      if (!wait) resolve(s)
    }
    return s
  }

  function canPlay(s, index) {
    const c = s.hand[index]
    if (s.result || s.pending || !c) return false
    if (c.kind === "land") return !s.landPlayed
    return c.cost <= s.mana && (c.kind !== "removal" || s.enemy.length > 0)
  }

  function play(s, index) {
    if (!canPlay(s, index)) return s
    const [c] = s.hand.splice(index, 1)
    log(s, "Played " + c.name)
    if (c.kind === "land") {
      s.landCards=[...(s.landCards||[]),c]
      s.lands++
      s.mana++
      s.landPlayed = true
      return s
    }
    if(c.kind!=="threat")s.lastSpell=c
    s.mana -= c.cost
    switch (c.kind) {
      case "threat":
        s.board.push({...c, ready: !!c.haste && !c.defender, attacking: false})
        break
      case "burn":
        s.enemyLife -= 3
        log(s, "Dealt 3 to " + s.opponent)
        finished(s)
        break
      case "removal":
        log(s, "Removed " + remove(s.enemy))
        break
      default:
        draw(s, c.kind === "draw" ? 2 : 1)
    }
    return s
  }

  function toggle(s, index) {
    const unit = s.board[index]
    if (!s.result && !s.pending && unit?.ready) unit.attacking = !unit.attacking
    return s
  }

  // Pair attackers and defenders independently, in descending power order.
  // Tracking casualties by object identity lets duplicate copies trade separately.
  function combat(s, phase = "preview") {
    const dead = new Set()
    const attacks = [], hits=[]
    const portrait=c=>c?{name:c.name,art:c.art,power:c.power,toughness:c.toughness}:null
    function damage(from, to, actor) {
      const blockers = to.filter(c => !c.attacking).sort(strongest)
      let points = 0
      from.filter(c => c.attacking).sort(strongest).forEach((a, i) => {
        const b = blockers[i]
        attacks.push(actor + "Attacked with " + a.name + (b ? " (blocked by " + b.name + ")" : ""))
        hits.push({seat:from===s.board?0:1,attacker:from.indexOf(a),unit:portrait(a),
          blocker:b?to.indexOf(b):null,guard:portrait(b),damage:b?0:a.power,
          attackerLost:!!b&&b.power>=a.toughness,blockerLost:!!b&&a.power>=b.toughness})
        if (!b) points += a.power
        else {
          if (a.power >= b.toughness) dead.add(b)
          if (b.power >= a.toughness) dead.add(a)
        }
      })
      return points
    }
    // Attackers are tapped for the next defense. In this drill each creature
    // participates in at most one pairing across the two combat phases.
    const outgoing = phase === "opponent" ? 0 : damage(s.board, s.enemy, "")
    const reply = phase !== "player" && (s.legacyCombat || outgoing < s.enemyLife)
    const incoming = reply ? damage(s.enemy, s.board, s.opponent + " · ") : 0
    return {incoming, outgoing, dead, attacks, hits}
  }

  function preview(s) {
    const {incoming, outgoing, dead} = combat(s, s.pending ? "opponent" : "preview")
    const allyLosses = s.board.filter(c => dead.has(c)).length
    return {incoming, outgoing, allyLosses, enemyLosses: dead.size - allyLosses}
  }

  function forecast(s) {
    const p = preview(s)
    const wins = p.outgoing >= s.enemyLife && (!s.legacyCombat || p.incoming < s.life)
    const burn = wins || p.incoming >= s.life || s.pending === "opening" ? 0 : wave(s)?.burn || 0
    return {...p, wins, burn, total:p.incoming + burn}
  }

  function applyCombat(s, phase) {
    const {incoming, outgoing, dead, attacks, hits} = combat(s, phase)
    if (phase === "opponent" && !hits.length) return false
    if (hits.length) {
      const prior = phase === "opponent" && s.lastCombat?.turn === s.turn ? s.lastCombat.hits : []
      const id = s.turn * 2 + Number(phase === "opponent")
      s.lastCombat = {id, turn:s.turn, hits:prior.concat(hits)}
      if (prior.length) {
        // Live response animations target the surviving board. A fast-forward
        // animates both groups on the original board, before casualties left.
        s.lastCombat.responseHits = hits
        const original = (i, fallen) => {
          for (const slot of fallen) if (slot <= i) i++
          return i
        }
        const lost = prior.filter(h=>h.attackerLost).map(h=>h.attacker).sort((a,b)=>a-b)
        const guards = prior.filter(h=>h.blockerLost).map(h=>h.blocker).sort((a,b)=>a-b)
        s.lastCombat.hits = prior.concat(hits.map(h=>({...h,
          attacker:original(h.attacker, guards),
          blocker:h.guard ? original(h.blocker, lost) : null})))
      }
    }
    for (const attack of attacks) log(s, attack)
    s.life -= incoming
    s.enemyLife -= outgoing
    const fallen = [...dead].map(c => c.name).join(", ")
    log(s, "Combat · Dealt " + outgoing + ", took " + incoming + (fallen ? " · Fallen — " + fallen : ""))
    s.board = s.board.filter(c => !dead.has(c))
    s.enemy = s.enemy.filter(c => !dead.has(c))
    return finished(s)
  }

  function end(s, wait = false) {
    if (s.result || s.pending) return s
    // Version 1 recordings retain their simultaneous resolution. In-progress
    // saves upgrade on the next end-turn action, after any old pending move.
    if (s.replay && !s.legacyCombat) s.replay.version = 2
    if (applyCombat(s, s.legacyCombat ? "preview" : "player")) return s
    s.pending = "response"
    return wait ? s : resolve(s)
  }

  function resolve(s) {
    if (!s.pending || s.result) return s
    const opening = s.pending === "opening"
    delete s.pending
    if (opening) {
      deploy(s, scripts[s.opponent].open[0])
      draw(s, 1)
      return s
    }
    if (!s.legacyCombat && s.replay?.version !== 1 && applyCombat(s, "opponent")) return s
    deploy(s, wave(s))
    if (finished(s)) return s
    s.turn++
    s.landPlayed = false
    s.mana = s.lands
    for (const c of s.board) {
      c.ready = !c.defender
      c.attacking = false
    }
    draw(s, 1)
    return s
  }

  const Race = {start, intent, canPlay, play, toggle, preview, forecast, end, resolve, plan:s=>combat(s,s.pending?"opponent":"preview").hits}
  if (typeof window !== "undefined") window.Race = Race
  if (typeof module !== "undefined") module.exports = Race
})()
