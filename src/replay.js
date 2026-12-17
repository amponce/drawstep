// Save one copy of each card profile, the shuffled order, and player choices.
// A branch only lives in this view. No recorded session or live game is changed.
;(function (root, engine) {
  'use strict'
  const copy = value => JSON.parse(JSON.stringify(value))
  function start(hand, library, opponent, onPlay) {
    const cards = [], indices = new Map()
    const order = hand.concat(library).map(card => {
      const key = JSON.stringify(card)
      if (!indices.has(key)) indices.set(key, cards.push(copy(card)) - 1)
      return indices.get(key)
    })
    return {version:2, cards, order, kept:hand.length, opponent, onPlay, moves:[]}
  }

  // Concessions and clock expiry can interrupt the opponent between attacks.
  function cutoff(b,recording=b.replay){
    if(!recording)return null
    if(b.pending==='opening')recording.openingPending=true
    const last=recording.moves.at(-1)
    if(b.pending==='response'&&last?.[0]==='end')last[1]=true
    return recording
  }

  function capture(before, after, playedIndex) {
    const recording = after.replay
    if (!recording) return
    const first = after.log[before.log.length] || ''
    if (after.log.at(-1)?.endsWith(' · Conceded') && after.result === 'loss') {
      cutoff(before,recording)
      recording.moves.push(['concede'])
    } else if (first.startsWith('T'+before.turn+' · Played ')) {
      const index = playedIndex ?? before.hand.findIndex(c => first === 'T'+before.turn+' · Played '+c.name)
      recording.moves.push(['play',index])
    } else if (after.turn !== before.turn || after.pending || after.result) {
      recording.moves.push(['end'])
    } else {
      const changed = before.board.flatMap((c,i)=> c.attacking !== after.board[i].attacking ? [i] : [])
      if (changed.length) recording.moves.push(['toggle',...changed])
    }
  }

  function advance(state, [kind, index, ...rest]) {
    // Unplayed cards are immutable in the pressure engine. Copy mutable zones only.
    const b = {...state, hand:state.hand.slice(), library:state.library.slice(), log:state.log.slice(),
      board:state.board.map(c=>({...c})), enemy:state.enemy.map(c=>({...c}))}
    if (kind === 'play') engine.play(b,index)
    if (kind === 'toggle') for (const i of [index,...rest]) engine.toggle(b,i)
    if (kind === 'end') engine.end(b,!!index)
    if (kind === 'concede') {
      b.result='loss'
      b.log.push('T'+b.turn+' · Conceded')
    }
    return b
  }

  function frames(tape) {
    const shuffled=tape.order.map(i=>tape.cards[i])
    const first=engine.start({hand:shuffled.slice(0,tape.kept),library:shuffled.slice(tape.kept),
      opponent:tape.opponent,onPlay:tape.onPlay,wait:tape.openingPending})
    if(tape.version===1)first.legacyCombat=true
    const states=[first]
    for(const move of tape.moves) states.push(advance(states.at(-1),move))
    return states
  }

  function tips(states,moves) {
    const notes=[]
    moves.forEach(([kind,index],i)=>{
      const b=states[i], next=states[i+1]
      if(next.result==='win') return
      function add(topic,body){notes.push({index:i,turn:b.turn,topic,body})}
      if(kind==='play' && b.hand[index]?.kind==='threat' && !b.hand[index].haste &&
         engine.intent(b).includes('Clear both boards') && engine.preview(b).incoming===0) {
        add('Board clear','The opponent signaled a sweep. Try keeping '+b.hand[index].name+' in hand so you can rebuild after combat.')
      }
      if(kind!=='end')return
      const burn=b.hand.find((c,j)=>c.kind==='burn'&&engine.canPlay(b,j))
      if(burn && b.enemyLife<=3){
        return add('Direct damage',burn.name+' could have ended this game before combat. Try playing it with your remaining mana.')
      }
      const all=b.board.flatMap((c,j)=>c.ready&&!c.attacking?[j]:[])
      if(all.length && advance(advance(b,['toggle',...all]),['end']).result==='win'){
        return add('Lethal attack','Sending all ready creatures would win here. Try it and compare damage on both sides.')
      }
      if(b.hand.some((c,j)=>c.kind==='land'&&engine.canPlay(b,j))){
        return add('Land drop','You ended the turn with a land available. Play it first and check which spells become affordable.')
      }
      const spell=b.hand.find((c,j)=>c.kind!=='land'&&engine.canPlay(b,j))
      if(spell) add('Mana use','You passed with '+b.mana+' mana available. Compare playing '+spell.name+' with keeping it in reserve.')
    })
    return notes
  }

  function example() {
    const hand=['Mountain','Sparkfox','Forest','Emberclaw','Cinder Burst','Crownstag','Ember Vale'].map(Decks.profile)
    const lib=Decks.expand(Decks.samples[0].main)
    for (const c of hand) lib.splice(lib.findIndex(x=>x.name===c.name),1)
    const tape=start(hand,lib,'Aggro',true)
    tape.moves=[['play',0],['play',0],['end'],['toggle',0],['end'],['play',0],['play',0],['end']]
    let b=frames(tape).at(-1)
    while(!b.result && b.turn<20) {
      tape.moves.push(['end'])
      b=advance(b,['end'])
    }
    return tape
  }

  let view=null
  const label = r => ({win:'Win',loss:'Loss',draw:'Draw'})[r]||'Playing'
  const replayButton=(action,text,style='btn',disabled=false)=>btn('replay-'+action,text,style,disabled?'disabled':'')
  const group = (title,content) => '<div class="rp-line"><b>'+title+'</b><span>'+content+'</span></div>'
  function dashboard(){
    const sample=historyRows.filter(r=>r.mode===0)
    const games=historyRows.flatMap((r,i)=>(r.games||[]).map((g,j)=>({g,r,i,j})))
    const recent=games.filter(x=>[1,2].includes(x.g.replay?.version))
    const wins=games.filter(x=>x.g.result==='win').length
    const kept=sample.filter(x=>x.hands[0].mulls).length
    const lessons=typeof Academy==='undefined'?null:Academy.stats()
    const skillRows=(lessons?.skills||[]).filter(x=>x.attempts>0).map(x=>{
      const pct=Math.round(100*x.correct/x.attempts)
      return '<div class="rp-skill"><span>'+esc(x.name)+'</span><meter min="0" max="'+x.attempts+'" value="'+x.correct+'"></meter><b>'+pct+'%</b><small>'+x.correct+' / '+x.attempts+'</small></div>'
    }).join('')
    const last=recent[0]
    const latest=historyRows.findIndex(r=>r.duel||r.partial||r.games?.some(g=>g.replay))
    const match=historyRows[latest]
    let focus='Find the missed land drop',detail='Explore a sample game against Aggro. On turn two, try playing your land before attacking.',link='example'
    if(last){
      const tape=last.g.replay, points=tips(frames(tape),tape.moves)
      const point=points[0]
      focus=point?'Turn '+point.turn+' · '+point.topic:'Review your last game'
      detail=point?.body || 'Step through your decisions against '+last.r.opp+'. Try a different line with the same draws.'
      link='focus:'+last.i+':'+last.j
    }
    if(match&&(match.duel||match.partial||match.mode===2)){
      focus=match.duel?'Review your duel':'Review the full match'
      detail=match.deck+' vs '+match.opp+' · '+match.result+' · Compare decisions and choose your next drill.'
      link=null
    }
    const rows=historyRows.map((r,i)=>{
      const games=(r.games||[]).flatMap((g,j)=>[1,2].includes(g.replay?.version)?
        [replayButton('open:'+i+':'+j,icon('play',13)+(r.games.length>1?'Game '+(j+1)+' · '+label(g.result):'Replay'),'btn rp-replay')]:[])
      const review=MatchReport.button(i)
      return '<article class="rp-session">'+btn('detail:'+i,icon(['cards','practice','trophy','practice'][r.mode],21)+
        '<span><b>'+esc(r.deck)+(r.note?' · Notes':'')+'</b><small>'+(r.mode===3?(r.ranked?'Ranked duel':'Friendly duel'):modes[r.mode])+(r.mode?' · '+esc(r.opp):'')+' · '+new Date(r.at).toLocaleDateString()+'</small></span>'+
        '<span class="push gold">'+esc(r.result)+' '+esc(r.score||'')+'</span>'+icon('right',14),'rp-note')+
        (games.length||review?'<div class="row wrap">'+review+games.join('')+'</div>':'')+'</article>'
    }).join('')
    return '<section class="shell rp"><div class="between wrap"><h1>Analyze</h1><div class="row wrap">'+btn('report-tour',icon('eye',16)+'Coach walkthrough','btn primary')+btn('report-example',icon('chart',16)+'Sample review','glass')+replayButton('example',icon('play',15)+'Sample replay','glass')+'</div></div>'+
      '<div class="rp-grid"><div class="box rp-focus"><div class="eyebrow">'+(match?'Review suggestion':'Sample decision')+'</div><h2>'+esc(focus)+'</h2><p>'+esc(detail)+'</p>'+
      '<div class="row wrap">'+(match?MatchReport.button(latest,'btn primary'):btn('report-example','Review the match','btn primary'))+(link?replayButton(link,'Explore this turn '+icon('arrow',16),'btn'):'')+'</div></div>'+
      '<div class="box rp-skills"><div class="eyebrow">Training accuracy</div>'+
      (skillRows?'<div>'+skillRows+'</div>':'<h3>Build your skill profile</h3><p>Answer tactical puzzles to see which decisions need more practice.</p>')+
      btn('academy-recommend',icon('practice',16)+'Suggested puzzle','btn')+'</div></div>'+
      '<div class="box"><div class="between wrap"><h2>Session history</h2><small>Last 120 sessions'+(Account.user?' across devices':' on this device')+'</small></div>'+Library.banner()+
      '<div class="rp-summary">'+group('Solo games won',games.length?wins+' / '+games.length:'—')+
      group('Mulligan rate',sample.length?Math.round(100*kept/sample.length)+'%':'—')+
      group('Replayable games',recent.length)+'</div>'+
      (rows||'<p>Finish a duel, playtest or timed match for a coaching review. Your drills and notes also appear here.</p>')+'</div></section>'
  }

  function open(tape,name,focus){
    const walk=frames(tape),notes=tips(walk,tape.moves)
    view={tape,name,walk,notes,pos:focus&&notes.length?notes[0].index:0,branch:null}
  }
  function describeMove(b,move){
    if(!move)return 'Opening position'
    const [kind,index]=move
    if(kind==='play')return 'Played '+(b.hand[index]?.name||'unknown card')
    if(kind==='toggle')return (b.board[index]?.attacking?'Held back ':'Selected for attack · ')+move.slice(1).map(i=>b.board[i]?.name||'unknown creature').join(', ')
    if(kind==='concede')return 'Conceded'
    const p=engine.preview(b)
    return 'Ended turn '+b.turn+' · Dealt '+p.outgoing+' and took '+p.incoming+' in combat'
  }

  function cardRow(cards,zone,active,b){
    return '<div class="rp-cards">'+(cards.map((c,i)=>{
      const hand=zone==='hand'
      const usable=hand?engine.canPlay(b,i):zone==='board'&&c.ready
      const tag=hand?summaryCost(c):c.power+'/'+c.toughness+' · '+(c.attacking?'Attacking':c.ready?'Blocking':'New blocker')
      const info=thumb(c.art)+'<span><b>'+esc(c.name)+'</b><small>'+tag+'</small></span>'
      const control=active&&usable?replayButton((hand?'play:':'toggle:')+i,hand?'Play':c.attacking?'Hold':'Attack','rp-select'):''
      return '<div class="rp-card'+(control?' available':'')+'">'+info+control+'</div>'
    }).join('')||'<small>Empty</small>')+'</div>'
  }

  function comparison(b) {
    const {walk,pos}=view
    const base=walk[pos]
    // Keep the current branch visible against the original turn boundary.
    const now=b.turn===base.turn&&!b.result
    const target=b.turn+(b.result?1:0)
    const compared=walk.slice(pos).find(c=>c.turn>=target||c.result)||walk.at(-1)
    const summary=(title,c)=>'<div><b>'+title+'</b><small>Turn '+c.turn+' · '+(c.result?label(c.result):'In play')+'</small>'+
      group('Your life',c.life)+group('Their life',c.enemyLife)+group('Your creatures',c.board.length)+group('Cards in hand',c.hand.length)+'</div>'
    const note=now?'The original position beside your changes. End the turn to compare the two lines.':
      'Your current position beside '+(compared.result?'the recorded result.':'the original start of turn '+compared.turn+'.')
    return '<h3>Compare lines</h3><p class="small">'+note+'</p>'+
      '<div class="rp-comp">'+summary(now?'At fork':'Original',compared)+summary('Alternative',b)+'</div>'
  }
  function viewer(){
    const {walk,notes,tape,branch,pos,name}=view
    const b=branch?branch.at(-1):walk[pos]
    const active=branch&&!b.result,p=engine.forecast(b)
    const heading=branch?'Alternative line':'Game replay'
    const navigation=branch?
      replayButton('return','Return to replay')+replayButton('undo',icon('undo',15)+'Undo','btn',branch.length<2):
      replayButton('step:'+(pos-1),'Previous','btn',pos===0)+
      '<small>Step '+pos+' / '+(walk.length-1)+'</small>'+replayButton('step:'+(pos+1),'Next '+icon('right',14),'btn',pos===walk.length-1)
    const turns=walk.flatMap((state,i)=>i===0||walk[i-1].turn!==state.turn?
      [replayButton('step:'+i,state.turn,'rp-chip'+(b.turn===state.turn?' current':''))]:[])
    const last=branch?b.log.at(-1).replace(/^T\d+ · /,''):describeMove(walk[pos-1],tape.moves[pos-1])
    if(!view.analysis)view.analysis=SoloReview.review(tape)
    const watch=view.analysis.findings.find(f=>f.turn===b.turn)
    const coach=notes.find(n=>n.index===pos)
    const nextNote=notes.find(n=>n.index>pos)||notes[0]
    const advice=coach?.body || (b.result?'Rewind to a decision before the result and try another line.':'Look at the opponent’s next move. What do you gain by holding back a creature?')
    const actions=branch?
      (b.result?replayButton('reset','Retry from fork','btn primary'):replayButton('end','End turn '+icon('arrow',16),'btn primary')):
      replayButton('fork',icon('shuffle',17)+'Try another line','btn primary',!!b.result||!!b.pending)
    const sidebar=branch?comparison(b):
      '<div class="eyebrow">Decision review</div><h3>'+esc(coach?.topic||'Read the board')+'</h3><p>'+esc(advice)+'</p>'+
      (nextNote&&nextNote.index!==pos?replayButton('step:'+nextNote.index,'Review turn '+nextNote.turn+' '+icon('right',14),'rp-link'):'')+
      '<small>Suggestions use the recorded board and the practice rules. Compare the outcome yourself.</small>'
    return '<section class="shell rp">'+MatchReport.returnLink()+'<div class="between wrap"><h2>'+heading+'</h2>'+replayButton('back',icon('history',16)+'All sessions','glass')+'</div>'+
      '<div class="box rp-player"><div class="between wrap"><h3>'+esc(name)+' vs '+esc(b.opponent)+'</h3><div class="row wrap">'+navigation+'</div></div>'+
      (b.legacyCombat?'<small>Archived rules · Both sides attacked simultaneously in this recording. New games resolve your attack first.</small>':'')+
      (branch?'<p>Branching from turn '+walk[pos].turn+', step '+pos+'. The saved game stays unchanged.</p>':'<div class="rp-turns"><small>Jump to turn</small>'+turns.join('')+'</div>')+
      '<div class="rp-move" aria-live="polite"><b>Turn '+b.turn+'</b> '+esc(last)+(b.result?' · '+label(b.result):'')+'</div>'+
      '<div class="rp-grid"><div class="rp-board"><div class="between wrap"><b>'+esc(b.opponent)+' · '+b.enemyLife+' life</b><small>'+esc(engine.intent(b))+'</small></div>'+
      cardRow(b.enemy,'enemy',active,b)+
      (b.result?'':'<div class="rp-forecast">Combat · Deal '+p.outgoing+' · Take '+p.incoming+' · Lose '+p.allyLosses+' · Remove '+p.enemyLosses+'</div>')+
      '<div class="between wrap"><b>You · '+b.life+' life</b><span class="gold">'+b.mana+' / '+b.lands+' mana</span></div>'+
      (active?lethalAlert(b.life,p.total,p.burn):'')+cardRow(b.board,'board',active,b)+'<b>Your hand · '+b.hand.length+'</b>'+cardRow(b.hand,'hand',active,b)+'</div>'+
      '<aside class="rp-aside">'+(!b.result&&!b.pending?replayButton('panel',icon('target',16)+'Coach panel','btn'):'')+(view.note&&pos===view.sharedAt?'<div class="rule-box"><b>Shared comment</b><p class="note">'+esc(view.note)+'</p></div>':'')+sidebar+(watch&&!branch?replayButton('walk',icon('eye',16)+'Watch turn '+watch.turn+' with coach'):'')+actions+(branch?'':replayButton('share','Share this step'))+'</aside></div>'+
      '<details><summary>Turn log up to this point</summary>'+logHTML(b.log)+'</details></div></section>'
  }

  function shared(code){
    const {tape,pos,note}=Share.decode(code)
    open(tape,'Shared game',false)
    Object.assign(view,{pos,note,sharedAt:pos})
  }
  function testLine(moves){
    const start=view.branch?.at(-1)||view.walk[view.pos]
    if(!view.branch)view.branch=[start]
    for(const move of moves)view.branch.push(advance(view.branch.at(-1),move))
    render(true)
  }
  function tryExample(tape,pos,moves){
    tab='History'
    open(tape,'Practice decision',false)
    view.pos=pos
    testLine(moves)
  }
  function action(a,v,w){
    if(a==='replay-walk'&&view){
      const finding=view.analysis.findings.find(f=>f.turn===view.walk[view.pos].turn)
      if(finding)Walkthrough.open({tape:view.tape},finding)
      return
    }
    if(a==='replay-panel'&&view)return Coaches.position(view.branch?.at(-1)||view.walk[view.pos],testLine)
    if(a==='replay-share')return Share.dialog(view.tape,view.pos,view.pos===view.sharedAt?view.note:'')
    if(a==='replay-copy')return Share.copy()
    const index=Number(v)
    if(a==='replay-back')view=null
    if(a==='replay-example')open(example(),'Example · Emberwild Aggro',true)
    if(a==='replay-open'||a==='replay-focus'){
      const session=historyRows[index],tape=session?.games?.[Number(w)]?.replay
      if(!tape)return
      open(tape,session.deck,a==='replay-focus')
    }
    if(view){
      if(a==='replay-step'&&view.walk[index])view.pos=index
      if(a==='replay-fork'||a==='replay-reset')view.branch=[view.walk[view.pos]]
      if(a==='replay-return')view.branch=null
      if(a==='replay-undo'&&view.branch?.length>1)view.branch.pop()
      const kind=a.slice(7)
      if(view.branch&&['play','toggle','end'].includes(kind)){
        const before=view.branch.at(-1)
        if(!before.result)view.branch.push(advance(before,[kind,kind==='end'?undefined:index]))
      }
    }
    render(['replay-open','replay-example','replay-focus','replay-back'].includes(a))
  }

  function reviewStep(tape,name,index,moves){
    open(tape,name,false)
    view.pos=index
    tab='History'
    if(moves)testLine(moves)
    else render(true)
  }
  const api={reviewStep,tryExample,reset:()=>{if(view?.sharedAt===undefined)view=null},shared,start,capture,cutoff,frames,advance,tips,example,action,render:()=>view?viewer():dashboard()}
  root.Replay=api
  if(typeof module!=='undefined')module.exports=api
})(globalThis,typeof module!=='undefined'?require('./engine.js'):Race)
