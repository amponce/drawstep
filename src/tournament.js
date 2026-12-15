// One in-person event per browser. Participant IDs are indices in the shuffled roster.
const Tournament = (() => {
  const key = 'swiss-v1'
  const read = () => get(key, null)
  let selectedRound = null
  let interval

  function roster(text) {
    const players = text.split(/\r?\n/).map(n => n.trim().replace(/\s+/g, ' ')).filter(Boolean)
    if (players.length < 4 || players.length > 16) throw new Error('Enter 4 to 16 players, one per line.')
    if (players.some(n => n.length > 30)) throw new Error('Keep each name to 30 characters or fewer.')
    if (new Set(players.map(n => n.toLowerCase())).size !== players.length)
      throw new Error('Each player needs a unique name. Add an initial to distinguish players.')
    return players
  }

  function standings(event) {
    const players = event.names.map((name, id) => ({
      name, id, points:0, wins:0, losses:0, draws:0, margin:0, opponents:[], byes:0
    }))
    for (const round of event.rounds) for (const {a,b,score} of round) {
      if (b === null) {
        players[a].byes++
        players[a].wins++
        players[a].points += 3
      } else if (score) {
        const diff = score[0] - score[1]
        for (const [player,other,margin] of [[players[a],b,diff],[players[b],a,-diff]]) {
          player.opponents.push(other)
          player.margin += margin
          player.points += margin > 0 ? 3 : margin === 0 ? 1 : 0
          player[margin > 0 ? 'wins' : margin === 0 ? 'draws' : 'losses']++
        }
      }
    }
    for (const p of players) p.strength = p.opponents.reduce((n,id) => n + players[id].points, 0)
    const order = (a,b) => b.points-a.points || b.strength-a.strength || b.margin-a.margin
    players.sort(order)
    players.forEach((p,i) => {
      p.place = i && !order(players[i-1],p) ? players[i-1].place : i+1
    })
    return players
  }

  // Minimize rematches across the entire field, then prefer adjacent score groups.
  // One virtual seat accounts for a bye. A player never receives two byes here.
  function pair(event) {
    const rows = standings(event)
    const size = rows.length + rows.length%2
    const memo = new Map()
    function solve(mask) {
      if (!mask) return {cost:0, pairs:[]}
      if (memo.has(mask)) return memo.get(mask)
      let i=0
      while (!(mask & (1<<i))) i++
      const p=rows[i]
      let best = {cost:Infinity}
      for (let j=i+1; j<size; j++) {
        if (!(mask & (1<<j))) continue
        const q=rows[j]
        if (!q && p.byes) continue
        const cost = !q ? (size-i)*10000 :
          (p.opponents.includes(q.id) ? 1000000 : 0) + (p.points-q.points)*100 + j-i
        if (cost >= best.cost) continue
        const tail=solve(mask ^ (1<<i) ^ (1<<j))
        if (cost+tail.cost < best.cost)
          best={cost:cost+tail.cost, pairs:[{a:p.id,b:q?.id??null,score:null},...tail.pairs]}
      }
      memo.set(mask,best)
      return best
    }
    return solve((1<<size)-1).pairs.sort((a,b) => Number(a.b===null)-Number(b.b===null))
  }

  const complete = round => round.every(m => m.b === null || m.score)
  const remaining = event => event.end ? Math.max(0,event.end-Date.now()) : event.left
  function advance(event) {
    const last = event.rounds.at(-1)
    if (event.done || (last && !complete(last))) return false
    event.end = null
    event.left = event.minutes*60000
    if (event.rounds.length === event.total) event.done=true
    else event.rounds.push(pair(event))
    return true
  }
  function create(text,minutes,random=Math.random) {
    const names=roster(text)
    if (!Number.isInteger(minutes) || minutes<1 || minutes>120)
      throw new Error('Choose a whole number of minutes between 1 and 120.')
    for (let i=names.length-1; i>0; i--) {
      const j=Math.floor(random()*(i+1))
      ;[names[i],names[j]]=[names[j],names[i]]
    }
    const event={names,minutes,rounds:[],total:Math.ceil(Math.log2(names.length)),done:false}
    advance(event)
    return event
  }
  function scoreMatch(match,score) {
    if (!match || match.b===null || !Array.isArray(score) || score.length!==2 ||
        !score.every(n=>Number.isInteger(n)&&n>=0&&n<=2) || score[0]+score[1]>3) return false
    match.score=score
    return true
  }

  function setup() {
    return '<div class="tour-grid tour-setup"><div class="box stack">'+
      '<h2>Seat your players</h2><label>Players · one per line<textarea rows="7" id="tourNames" maxlength="550" placeholder="Avery&#10;Jordan&#10;Jules&#10;Reese"></textarea></label>'+
      '<label>Minutes per round<input id="tourMinutes" type="number" min="1" max="120" value="50"></label>'+
      '<small role="alert" class="error" id="tourError"></small>'+
      btn('tour-create',icon('shuffle')+'Pair round 1','btn primary')+'</div>'+
      '<div class="box stack tour-guide"><div class="eyebrow">In person · 4 to 16 players</div><h2>Swiss practice night</h2>'+
      '<p>Run the event from one device. Play your matches in person and enter each score here. Everyone plays through the final round.</p>'+
      '<div class="tour-counts">'+[['4 players',2],['5–8 players',3],['9–16 players',4]].map(([label,n])=>'<div class="between"><span>'+label+'</span><strong>'+n+' rounds</strong></div>').join('')+'</div>'+
      '<p>The first round is shuffled. Later rounds favor similar records and avoid rematches. An odd field gives one player a bye.</p>'+
      '<small>Results stay in this browser and do not affect online ratings.</small></div></div>'
  }

  function scoreDialog(event,match,index) {
    const select=(id,label,n)=>'<label>'+esc(label)+'<select id="'+id+'">'+[0,1,2].map(v=>'<option '+(n===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
    modal('Table '+(index+1)+' · Round '+(selectedRound+1),'<div class="stack"><p>Enter games won. Equal scores are draws. Use 0–0 for a draw with no completed games.</p>'+
      '<div class="cols">'+select('tourLeft',event.names[match.a],match.score?.[0])+select('tourRight',event.names[match.b],match.score?.[1])+'</div>'+
      (selectedRound<event.rounds.length-1?'<small>Correcting this result updates the standings and keeps existing pairings.</small>':'')+
      '<small id="tourScoreError" role="alert" class="error"></small>'+btn('tour-save:'+index,'Save score','btn primary')+'</div>')
  }
  function table(event,match,index) {
    const player=id=>'<span>'+esc(event.names[id])+'</span>'
    if (match.b===null) return '<div class="tour-bye">'+icon('check',15)+player(match.a)+'<small>Bye · 3 points</small></div>'
    const value=match.score?match.score.join('–'):'vs'
    const html='<small>Table '+(index+1)+'</small><div class="tour-opponents">'+player(match.a)+'<b>'+value+'</b>'+player(match.b)+'</div>'
    return btn('tour-score:'+index,html+icon(match.score?'edit':'right',16),'tour-match '+(match.score?'scored':''),'title="Enter or correct this score"')
  }
  function rankings(rows) {
    return '<div class="box stack"><h3>Standings</h3><table class="tour-results"><thead><tr><th>#</th><th>Player</th><th>W–L–D</th><th title="Opponents’ points">Opp.</th><th title="Game difference">+/-</th><th>Pts</th></tr></thead><tbody>'+
      rows.map(p=>'<tr><td>'+p.place+'</td><td>'+esc(p.name)+'</td><td>'+[p.wins,p.losses,p.draws].join('–')+'</td><td>'+p.strength+'</td><td>'+p.margin+'</td><td>'+p.points+'</td></tr>').join('')+
      '</tbody></table><small>Wins and byes earn 3 points. Draws earn 1. Ties break by the total points of opponents faced, then games won minus games lost. Byes add no opponent or games. Remaining ties share a place.</small></div>'
  }
  function timerText(event) {
    const seconds=Math.ceil(remaining(event)/1000)
    return seconds?clock(seconds):'Time up'
  }
  function room(event) {
    const current=event.rounds.length-1
    if (!event.rounds[selectedRound]) selectedRound=current
    const active=selectedRound===current&&!event.done
    const round=event.rounds[selectedRound]
    const rows=standings(event)
    const winners=rows.filter(p=>p.place===1)
    const final=event.rounds.length===event.total
    const timer=active?'<div class="tour-time row"><b id="tourTime">'+timerText(event)+'</b>'+
      btn('tour-clock',icon(event.end?'pause':'play',15)+(event.end?'Pause':event.left===event.minutes*60000?'Start':'Resume'),'btn',remaining(event)?'':'disabled')+
      ico('tour-restart','refresh','Reset round timer')+'</div>':''
    return (event.done?'<div class="box tour-winner">'+icon('trophy',36)+'<div><span class="eyebrow">'+(winners.length>1?'Shared first place':'Event winner')+'</span><h2>'+winners.map(p=>esc(p.name)).join(', ')+'</h2></div></div>':'')+
      '<div class="tour-grid"><div class="box stack"><div class="between wrap"><h3>Round '+(selectedRound+1)+' of '+event.total+'</h3>'+timer+'</div>'+
      '<div class="row wrap tour-rounds">'+event.rounds.map((_,i)=>btn('tour-round:'+i,'Round '+(i+1),'','aria-pressed="'+(i===selectedRound)+'"')).join('')+'</div>'+
      '<div>'+round.map((m,i)=>table(event,m,i)).join('')+'</div><small>Select a table to enter or correct its score.</small>'+
      (active?btn('tour-next',final?'Finish tournament':'Pair round '+(current+2)+' '+icon('arrow',16),'btn primary',complete(round)?'':'disabled'):'')+
      '</div>'+rankings(rows)+'</div>'
  }
  function screen() {
    clearInterval(interval)
    const event=read()
    if (event?.end && remaining(event)) interval=setInterval(()=>{
      if (!$('tourTime')) return clearInterval(interval)
      $('tourTime').textContent=timerText(event)
      if (!remaining(event)) {
        clearInterval(interval)
        document.querySelector('[data-a="tour-clock"]').disabled=true
      }
    },400)
    return '<section class="shell tour"><div class="between wrap">'+btn('tab:Compete','‹ Compete','glass')+
      (event?btn('tour-reset',event.done?'New event':'Reset event','glass'):'')+'</div><h1>'+(event?.done?'Final standings':'Tournament night')+'</h1>'+
      (event?room(event):setup())+'</section>'
  }
  function commit(event,top=false) {
    save(key,event)
    render(top)
  }
  function action(a,v) {
    const event=read()
    if (a==='tour-create') {
      try {
        selectedRound=0
        commit(create($('tourNames').value,Number($('tourMinutes').value)),true)
      } catch(e) { $('tourError').textContent=e.message }
      return
    }
    if (!event) return
    const round=event.rounds[selectedRound]
    const i=Number(v)
    if (a==='tour-reset') return confirmAction('Clear this tournament?','All pairings, scores and standings for this event will be erased from this browser.','Clear event',()=>commit(null,true))
    if (a==='tour-round') {selectedRound=i;render();return}
    if (a==='tour-score') return scoreDialog(event,round[i],i)
    if (a==='tour-save') {
      if (!scoreMatch(round[i],[+$('tourLeft').value,+$('tourRight').value])) {
        $('tourScoreError').textContent='Both players cannot have two wins in a best-of-three match.'
        return
      }
      close()
      return commit(event)
    }
    if (event.done || selectedRound!==event.rounds.length-1) return
    if (a==='tour-next'&&advance(event)) {
      selectedRound=event.rounds.length-1
      commit(event,true)
    }
    if (a==='tour-clock'&&remaining(event)) {
      event.left=remaining(event)
      event.end=event.end?null:Date.now()+event.left
      commit(event)
    }
    if (a==='tour-restart') confirmAction('Reset the round clock?','All scores stay in place. The timer will pause at '+event.minutes+' minutes.','Reset clock',()=>{
      event.end=null
      event.left=event.minutes*60000
      commit(event)
    })
  }
  return {render:screen,action,create,advance,standings,scoreMatch,remaining}
})()
if (typeof module!=='undefined') module.exports=Tournament
