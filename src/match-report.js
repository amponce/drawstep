const MatchReport=(()=>{
 const coaches={pressure:{label:'Pressure',art:7},defense:{label:'Defense',art:5},value:{label:'Value',art:10}}
 const action=(a,text,style='btn')=>btn('report-'+a,text,style)
 const plural=(n,label)=>n+' '+label+(n===1?'':'s')
 const eligible=r=>!!r&&(!!r.duel||r.games?.some(g=>g.replay)||!!r.partial)
 const result=r=>({win:'Win',loss:'Loss',draw:'Draw'})[r]||r||'Unknown'
 let current=null
 function duelSession(v,ranked){
  const t=v.review
  if(!t)return null
  return {mode:3,duel:{...t,final:{life:v.players.map(p=>p.life),log:v.log.slice(-2)}},ranked:!!ranked,at:v.finishedAt,seconds:Math.max(0,Math.round((v.finishedAt-v.startedAt)/1000)),
   deck:Decks.samples[t.decks[t.seat]].name,opp:['Aggro','Control','Midrange'][t.decks[1-t.seat]],
   result:v.winner===null?'Draw':v.winner===t.seat?'Win':'Loss',hands:[]}
 }
 function archive(room){
  const r=duelSession(room.view,room.ranked)
  if(!r||historyRows.some(h=>h._key===r.duel.key))return
  Library.change('session',r,{_key:r.duel.key})
 }
 function button(i,style='btn'){
  return eligible(historyRows[i])?action('open:'+i,icon('chart',16)+'Match review',style):''
 }
 function example(){
  const replay=Replay.example(),end=Replay.frames(replay).at(-1)
  return {mode:1,deck:'Emberwild Aggro',opp:'Aggro',result:result(end.result),games:[{result:end.result,life:end.life,enemyLife:end.enemyLife,log:end.log,turn:end.turn,replay}],hands:[]}
 }
 function open(record,label){
  if(!eligible(record)){toast('This game has no decision recording.');return}
  current={record,label,report:MatchReview.analyze(record),filter:-1}
  tab='Report'
  render(true)
 }
 function practice(report){
  const items=report.practice.length?report.practice:[{drill:MatchReview.drills.combat,count:0}]
  return '<aside class="box mr-practice"><span class="eyebrow">Practice next</span>'+
   items.map(({drill,count},i)=>'<div><small>'+(count?plural(count,'decision')+' flagged':'Optional warm-up')+'</small><h3>'+esc(drill[2])+'</h3><p>'+esc(drill[3])+'</p>'+
    action('drill:'+i,'Start '+(drill[0]==='Train'?'puzzle':'lesson')+' '+icon('arrow',15),i?'btn':'btn primary')+'</div>').join('')+
   '<small>Prioritized by impact and repetition. Your first attempts and XP stay intact.</small></aside>'
 }
 function finding(f,i){
  const role=coaches[f.coach],major=f.severity==='mistake'
  const location='Game '+(f.game+1)+' · '+(f.turn?'Turn '+f.turn:f.topic==='board'?'Sideboard':'Opening hand')
  let controls=''
  if(f.moves)controls=action('try:'+i,icon('shuffle',16)+'Try this line','btn primary')+action('jump:'+i,'View position')
  else if(f.opening)controls=action('hand:'+i,'Compare the votes')
  else if(current.record.duel)controls=action('position:'+i,icon('eye',16)+'View position')
  if(f.moves||f.plan)controls=action('watch:'+i,icon('eye',16)+'Watch coach','btn primary')+controls.replace('btn primary','btn')
  return '<article class="box mr-item" id="finding-'+i+'" tabindex="-1"><div class="between wrap"><div class="row">'+thumb(role.art)+
   '<div><div class="eyebrow">'+location+'</div><small>'+role.label+' coach</small></div></div>'+
   '<span class="mr-type '+(major?'mistake':'')+'">'+(major?'Mistake':'Tradeoff')+'</span></div>'+
   '<h3>'+esc(f.title)+'</h3><div class="mr-compare"><div><b>Your play</b><p>'+esc(f.actual)+'</p></div>'+
   '<div><b>Alternative</b><p>'+esc(f.alternative)+'</p></div></div>'+
   '<p>'+esc(f.why)+'</p><p class="mr-impact">'+esc(f.impact)+'</p>'+
   (controls?'<div class="row wrap">'+controls+'</div>':'')+'</article>'
 }
 function gameInfo(g,i){
  const h=g.hand
  return '<div class="mr-game"><b>Game '+(i+1)+' · '+esc(result(g.result))+'</b><small>'+
   (g.missing?'No replay recorded':plural(g.turns,'turn')+' reviewed · '+plural(g.reviewed,'decision'))+
   (h?' · '+(h.onPlay?'Play':'Draw')+' · Kept '+h.cards.length:'')+'</small>'+
   (g.swaps?.length?'<small>Changes from game one · '+esc(g.swaps.join(', '))+'</small>':'')+'</div>'
 }
 function timeline(games,findings){
  const rows=games.map((g,i)=>{
   const turns=g.decisions?[...new Set(g.decisions.filter(d=>d.action.type!=='concede').map(d=>d.view.turn))]:
    Array.from({length:g.turns},(_,n)=>n+1)
   if(!turns.length)return ''
   const track=turns.map(turn=>{
    const k=findings.findIndex(f=>f.game===i&&f.turn===turn)
    const f=findings[k]
    const tag=f?' · '+f.title:' · No flag'
    const title='Game '+(i+1)+', turn '+turn+tag
    return btn('report-turn:'+k,turn,'mr-dot '+(f?.severity||'quiet'),
     (f?'':'disabled ')+'title="'+esc(title)+'" aria-label="'+esc(title)+'"')
   }).join('')
   return '<div class="mr-track"><b>Game '+(i+1)+'</b><div>'+track+'</div><span>'+esc(result(g.result))+'</span></div>'
  }).join('')
  return rows?'<div class="mr-timeline"><div class="mr-legend"><b>Turn timeline</b><span class="mistake">Mistake</span><span class="tradeoff">Tradeoff</span></div>'+rows+'</div>':''
 }
 function screen(){
  if(!current)return Replay.render()
  const {report,record:r,label,filter}=current
  const {games,findings,reviewed,mistakes}=report
  const options=games.length>1?'<div class="mr-tabs">'+[-1,...games.keys()].map(n=>
    btn('report-filter:'+n,n===-1?'All games':'Game '+(n+1),'','aria-pressed="'+(filter===n)+'"')).join('')+'</div>':''
  const display=findings.map((f,i)=>filter===-1||filter===f.game?finding(f,i):'').join('')
  const noData=!reviewed?'There were no resolved decisions to grade in this recording.':'No clear improvement found in the decisions checked. The search covers a limited set of lines.'
  const scope=r.duel?'The simulated coaches reviewed only this player’s decisions and public cards. Hidden opposing cards and future draws are excluded.':
   'Simulated coaches compare one turn at a time using visible cards and the announced response. Opening hands use deck counts. Incomplete turns and concessions are not graded.'
  const first=findings[0]
  return '<section class="shell mr"><div class="between wrap"><h1>Match review</h1>'+action('back',icon('history',16)+'All sessions','glass')+'</div>'+
   '<div class="box mr-overview"><div class="eyebrow">'+esc(label)+' · '+esc(r.result)+(r.score?' '+esc(r.score):'')+'</div>'+
   '<h2>'+esc(r.deck)+' vs '+esc(r.opp)+'</h2>'+
   '<div class="mr-counts">'+stat(games.length,'Games')+stat(reviewed,'Decisions checked')+stat(mistakes,'Mistakes')+stat(findings.length-mistakes,'Tradeoffs')+'</div>'+
   Outcome.review(r)+
   (first?'<p><b>First priority</b> · '+esc(first.title)+' in game '+(first.game+1)+(first.turn?', turn '+first.turn:'')+'.</p>':'')+timeline(games,findings)+
   '<details><summary>Review coverage</summary>'+games.map(gameInfo).join('')+
   '<p>'+scope+' A tradeoff is an alternative worth testing. Effects shown are local to the decision and cannot be added up across turns.</p></details></div>'+
   Momentum.render(current)+
   '<div class="mr-layout"><div><div class="between wrap"><h2>Key decisions</h2>'+options+'</div>'+
   (display||'<div class="box"><p>'+noData+'</p></div>')+'</div>'+practice(report)+'</div></section>'
 }
 function position(f){
  const {seat,view:v}=current.report.games[f.game].decisions[f.index]
  const rows=(cards,hand=false)=>cards.map(c=>'<div class="item">'+thumb(c.art)+esc(c.name)+'<small class="push">'+esc(hand?describe(c).replace('mana','energy'):c.power+'/'+c.toughness+(c.tapped?' · Tapped':c.ready?' · Ready':' · New'))+'</small></div>').join('')||'<small>Empty</small>'
  const self=v.players[seat],enemy=v.players[1-seat]
  modal('Turn '+f.turn+' · '+(v.phase==='block'?'Blockers':'Main phase'),'<div class="stack"><p>'+esc(f.actual)+'</p><div class="cols">'+
   '<div><h3>You · '+self.life+' life</h3><small>'+self.mana+' / '+self.lands+' energy</small>'+rows(self.board)+'</div>'+
   '<div><h3>Opponent · '+enemy.life+' life</h3>'+rows(enemy.board)+'</div></div>'+
   (v.attackers.length?'<p>Attacking · '+esc(v.attackers.map(i=>enemy.board[i].name).join(', '))+'</p>':'')+
   '<h3>Your hand</h3>'+rows(self.hand,true)+'<p class="mr-impact">'+esc(f.alternative)+'</p></div>',true)
 }
 function handle(a,v,w){
  if(a.startsWith('momentum-'))return Momentum.action(a,v,w,current)
  const n=Number(v)
  if(a==='report-open')return open(historyRows[n],historyRows[n]?.mode===3?(historyRows[n].ranked?'Ranked duel':'Friendly duel'):modes[historyRows[n]?.mode])
  if(a==='report-tour'){
   open(example(),'Sample game')
   const f=current.report.findings.find(item=>item.moves)
   if(f)Walkthrough.open(current.report.games[f.game],f)
   return
  }
  if(a==='report-example')return open(example(),'Sample game')
  if(a==='report-duel'){
   const m=Arena.motionState()
   if(!m||m.view.phase!=='done')return
   const view=m.local?Arena.completed(n):m.view
   return open(duelSession(view,m.ranked),m.local?'Pass & play · '+m.players[n].name:m.ranked?'Ranked duel':'Friendly duel')
  }
  if(!current)return
  if(a==='report-back'){current=null;tab='History';return Replay.action('replay-back')}
  if(a==='report-turn'){
   if(!current.report.findings[n])return
   if(current.filter!==-1&&current.filter!==current.report.findings[n].game){current.filter=-1;render()}
   const card=$('finding-'+n)
   card.focus({preventScroll:true})
   card.scrollIntoView({block:'center',behavior:document.body.dataset.motion==='on'?'smooth':'instant'})
   return
  }
  if(a==='report-filter'){current.filter=n;render();return}
  if(a==='report-return'){tab='Report';render(true);return}
  if(a==='report-drill'){
   const [dest,index]=current.report.practice[n]?.drill||MatchReview.drills.combat
   tab=dest
   Academy.action('academy-open',dest,String(index))
   return
  }
  const f=current.report.findings[n]
  if(!f)return
  if(a==='report-watch')return Walkthrough.open(current.report.games[f.game],f)
  if(a==='report-hand')return Coaches.opening({...f.opening,source:'recorded',name:current.record.deck})
  if(a==='report-position')return position(f)
  if(a==='report-try'||a==='report-jump'){
   Replay.reviewStep(current.report.games[f.game].tape,current.record.deck,f.index,a==='report-try'?f.moves:null)
  }
 }
 return {screen,handle,archive,button,isExample:()=>current?.label==='Sample game',reset:()=>{current=null},returnLink:()=>current?action('return','‹ Match review','mr-return'):''}
})()
