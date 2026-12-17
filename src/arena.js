// Duel views are seat-specific. Keep the private pass-and-play state on this device.
const Arena = (() => {
  'use strict'
  let local, covered=true, parked=false, lastView, draft, setUp='host'
  let attacks=[], blocks=[], pending=null, initialInvite=''
  const decks=()=>Decks.samples
  const title=i=>decks()[i].name
  const actionBtn=(id,text,kind='btn',disabled=false)=>btn('arena-'+id,text,kind,disabled?'disabled':'')
  const picture=i=>'<div class="arena-picture">'+art(i)+'</div>'
  const heading=(kicker,title)=>'<header class="duel-header"><span class="eyebrow">'+kicker+'</span><h1>'+title+'</h1></header>'
  const live=()=>Online.enabled&&location.protocol!=='file:'
  const online=()=>live()&&Online.state
  const seatName=(m,i)=>m.players[i]?.name||'Player '+(i+1)
  const isMine=m=>m.view.actor===m.seat&&m.view.phase!=='done'
  const logLine=(str,m)=>esc(str.replace(/· Player ([12]) ·/,(_,i)=>'· '+seatName(m,+i-1)+' ·'))
  function init(){
    if(draft)return
    local=get('arenaLocal',null)
    if(local?.game?.players?.length!==2)local=null
    if(local?.game?.phase==='done')parked=true
    draft={a:Online.profile?.name||get('arenaName',''),b:'Player 2',deck:0,other:1,code:''}
    document.addEventListener('input',e=>{
      const field=e.target.dataset.arena
      if(field&&Object.hasOwn(draft,field))draft[field]=e.target.value
    })
  }
  function state(){
    if(online())return Online.state
    if(!local||parked)return null
    const seat=local.game.actor
    return {seat,players:local.players,local:true,status:local.game.phase==='done'?'done':'playing',
      view:Duel.view(local.game,seat)}
  }
  function clearPlan(){attacks=[];blocks=[];pending=null}
  function reset(){
    local=null;save('arenaLocal',null);covered=true;parked=false;clearPlan();lastView=null
  }
  function deckOptions(field){
    return '<select data-arena="'+field+'">'+decks().map((d,i)=>
      '<option value="'+i+'" '+(+draft[field]===i?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
  }
  function player(field,label,deck){
    if(field==='a'&&Account.user&&setUp!=='local')return '<div class="duel-player"><label>Your profile<input readonly value="'+esc(Account.user.name)+'"></label><label>Practice deck'+deckOptions(deck)+'</label></div>'
    return '<div class="duel-player"><label>'+label+'<input autocomplete="off" maxlength="20" placeholder="Choose a nickname" data-arena="'+field+'" value="'+esc(draft[field])+'"></label>'+
      '<label>Practice deck'+deckOptions(deck)+'</label></div>'
  }
  function setup(){
    const modes=live()?['host','join','rank','local']:['local']
    const labels={host:'Create room',join:'Join room',rank:'Ranked',local:'Pass & play'}
    const notes={
      host:'Invite a friend with a private link. Friendly matches leave your rating unchanged.',
      join:'Enter the room code or invitation link from your opponent. Choose a deck before you join.',
      rank:'Play another person near your rating. Your nickname and rating are visible to your opponent. Sign in to keep your rating across devices.',
      local:'Share one device. Pass it between players when prompted. Each player reveals only their own hand.'
    }
    if(!live())setUp='local'
    const profile=Online.profile
    const rating=live()&&profile?'<div class="duel-rating">'+icon('trophy',22)+'<span><b>'+esc(profile.rating)+'</b> rating</span><small>'+profile.wins+'W · '+profile.losses+'L · '+profile.draws+'D</small></div>':''
    const buttons=modes.map(id=>btn('arena-mode:'+id,labels[id],'','aria-pressed="'+(setUp===id)+'"')).join('')
    const deck=+draft.deck
    const artIndex=[4,10,11][deck]
    const start={host:'Create private room',join:'Join room',rank:'Find opponent',local:'Start duel'}
    const offline=!live()?'<div class="duel-offline">Playing offline. <a href="https://drawstep-umber.vercel.app/#compete" rel="noopener noreferrer" target="_blank">Play online ↗</a></div>':''
    const resume=local&&parked&&local.game.phase!=='done'?'<div class="duel-resume between wrap"><div>Paused duel · '+esc(local.players.map(p=>p.name).join(' vs '))+'</div>'+actionBtn('resume','Resume')+'</div>':''
    return '<section class="duels shell"><div class="between wrap">'+heading('Compete','Head to head')+rating+'</div>'+resume+
      '<div class="duel-lobby"><div class="duel-banner">'+picture(artIndex)+'<div><span class="eyebrow">Your deck</span><h2>'+esc(title(deck))+'</h2><p>'+
      ['Start fast and finish with direct damage.','Trade early threats for time and refill your hand.','Answer key threats, then take over with bigger creatures.'][deck]+'</p></div></div>'+
      '<div class="duel-create stack">'+offline+'<div class="duel-tabs">'+buttons+'</div><p>'+notes[setUp]+'</p>'+
      (setUp==='join'?'<label>Room code or link<input data-arena="code" placeholder="12-character code" value="'+esc(draft.code)+'" maxlength="350" autocomplete="off"></label>':'')+
      player('a',setUp==='local'?'Player 1':'Your nickname','deck')+
      (setUp==='local'?player('b','Player 2','other'):'')+
      (setUp!=='local'?'<small>Online games end after 10 minutes without a move. The player due to act forfeits.</small>':'')+
      '<div class="between wrap">'+actionBtn('rules',icon('help',16)+'Duel rules','duel-help')+
      actionBtn(setUp==='local'?'start':setUp,start[setUp]+' '+icon('arrow',17),'btn primary',Online.busy)+'</div></div></div>'+
      '<div class="between wrap duel-event"><div class="row">'+icon('trophy',25)+'<div><h3>Tournament night</h3><p>Organize rounds and track standings.</p></div></div>'+
      btn('tournament','Manage tournament '+icon('right',15),'btn')+'</div></section>'
  }
  function invite(m){return location.origin+location.pathname+'#room='+encodeURIComponent(m.room)}
  function waiting(m){
    const queued=m.status==='queued'
    return '<section class="duels shell duel-centered"><div class="box stack"><div class="duel-sigil">'+icon(queued?'trophy':'practice',32)+'</div>'+
      '<span class="eyebrow">'+(queued?'Ranked practice':'Private duel')+'</span><h2>'+(queued?'Finding an opponent':'Invite your opponent')+'</h2>'+
      (queued?'<p>Waiting for another player. Keep this tab open while you search.</p>':
       '<p>Send this link or code to one friend. The duel starts when they join. Invitations expire after one hour.</p><strong class="duel-code">'+esc(m.room)+'</strong>'+
       '<input aria-label="Invitation link" readonly value="'+esc(invite(m))+'">'+
       actionBtn('copy','Copy invite link','btn primary'))+
      '<div class="center"><span class="duel-spinner"></span><small>'+(queued?'Searching':'Waiting for player two')+'</small></div>'+
      actionBtn('leave',queued?'Cancel search':'Close room','duel-help',Online.busy)+'</div></section>'
  }
  function rules(){
    modal('Duel rules','<div class="stack"><p>Both players start at 20 life with three lands and four spells. The first player skips the opening draw. Reduce the other player to zero life or make them draw from an empty deck.</p>'+
    '<h3>Build your board</h3><p>Play one land each turn. Each land gives one energy immediately and refills on your next turn. Spend energy on creatures or spells. Select a card to inspect its effect.</p>'+
    '<h3>Attack and defend</h3><p>New creatures can block immediately. They can attack from your next turn. Select attackers and end your turn. Attackers stay tapped through the next opposing turn.</p>'+
    '<p>The defender may assign one untapped creature to each attacker. Each creature deals its power in damage. Damage equal to or above toughness defeats it. Unblocked attackers deal damage to the other player.</p>'+
    '<small>This is a simplified alternating-turn exercise with three practice decks. Spells resolve immediately.</small>'+btn('close','Got it','btn primary')+'</div>')
  }
  function localStart(){
    const a=draft.a.trim()||'Player 1', b=draft.b.trim()||'Player 2'
    if(a===b){toast('Choose different player names.');return}
    const start=()=>{
      reset()
      local={players:[{name:a},{name:b}],game:Duel.start({decks:[+draft.deck,+draft.other]})}
      save('arenaLocal',local);render(true)
    }
    if(local&&local.game.phase!=='done')confirmAction('Replace paused duel?','The paused local game will be lost.','Start over',start)
    else start()
  }
  function handoff(m){
    return '<section class="duels shell duel-centered"><div class="box stack"><div class="duel-sigil">'+icon('cards',34)+'</div>'+
      '<span class="eyebrow">Turn '+m.view.turn+' · '+(m.view.phase==='main'?'Main phase':'Choose blocks')+'</span>'+
      '<h2>Pass to '+esc(seatName(m,m.seat))+'</h2><p>Both hands are hidden. Reveal your cards when the device is yours.</p>'+
      '<div class="row wrap center">'+m.view.players.map((p,i)=>'<b>'+esc(seatName(m,i))+' · <span data-life="'+i+'">'+p.life+'</span> life</b>').join('')+'</div>'+
      actionBtn('reveal',icon('eye')+'Reveal my hand','btn primary')+actionBtn('park','Pause duel','duel-help')+'</div></section>'
  }
  function take(m,input){
    if(Online.busy)return
    if(!m.local){Online.act(input);return}
    try{
      local.game=Duel.act(local.game,m.seat,input)
      covered=local.game.actor!==m.seat
      save('arenaLocal',local)
      render(covered)
    }catch(e){toast(e.message)}
  }
  function cardInfo(m,zone,i){
    const view=m.view, mine=m.seat
    const c=zone==='hand'?view.players[mine].hand[i]:view.players[+zone].board[i]
    if(!c)return
    const playable=zone==='hand'&&isMine(m)&&view.phase==='main'&&Duel.canPlay(view,mine,i)
    const help={land:'Gain one energy now. Your lands refill at the start of each turn.',threat:'Can block immediately and attack on your next turn.',draw:'Draw two cards.',burn:'Deal 3 damage to the opposing player.',removal:'Remove the opposing creature with highest power. Ties go to the highest toughness, then oldest.'}
    let reason=''
    if(zone!=='hand')reason=c.tapped?'Tapped. Cannot block until it untaps.':c.ready?'Ready to attack on its owner’s turn.':'New creature. Can block now.'
    else if(!isMine(m)||view.phase!=='main')reason='Play cards during your own main phase.'
    else if(!playable)reason=c.kind==='land'?'You have already played a land.':view.players[mine].mana<c.cost?'You need more energy.':'No opposing creature to remove.'
    modal('Card details','<div class="cols inspect">'+card(c,3)+'<div class="stack"><h3>'+esc(c.name)+'</h3><b class="gold">'+describe(c).replace('mana','energy')+'</b>'+ManaCost.details(c,true)+'<p>'+help[c.kind]+'</p>'+
      (playable?actionBtn('play:'+i,c.kind==='land'?'Play land':'Play card','btn primary'):'<small>'+reason+'</small>')+'</div></div>')
  }
  function units(m,seat){
    const v=m.view, own=m.seat===seat
    return v.players[seat].board.map((c,i)=>{
      const attacking=v.phase==='main'?own&&attacks.includes(i):seat===v.active&&v.attackers.includes(i)
      const assigned=blocks.find(p=>own?p.blocker===i:p.attacker===i)
      const number=assigned?v.attackers.indexOf(assigned.attacker)+1:0
      const label=assigned?'Pair '+number:attacking?'Attacking':c.tapped?'Tapped':c.ready?'Ready':'New · can block'
      let control=''
      if(isMine(m)&&v.phase==='main'&&own&&c.ready&&!c.tapped)control=actionBtn('attack:'+i,attacking?'Hold':'Attack','unit-action')
      if(isMine(m)&&v.phase==='block'){
        if(own&&!c.tapped)control=actionBtn('block:'+i,assigned?'Undo':pending===i?'Selected':'Block','unit-action')
        if(!own&&attacking)control=actionBtn('target:'+i,assigned?'Undo':pending===null?'Target':'Block here','unit-action')
      }
      return '<div class="unit '+(attacking?'attack':'')+((assigned||own&&pending===i)?' duel-paired':'')+' '+Auras.unit(c,{attacking,blocking:own&&!!assigned})+'">'+
        actionBtn('unit:'+seat+':'+i,thumb(c.art)+'<span class="left">'+esc(c.name)+' · '+c.power+'/'+c.toughness+'<br><small>'+label+'</small></span>','unit-info')+control+'</div>'
    }).join('')||'<small>No creatures in play</small>'
  }
  function side(m,seat){
    const p=m.view.players[seat]
    return '<div class="between wrap"><div class="row wrap"><h3 data-seat="'+seat+'">'+esc(seatName(m,seat))+(m.ranked?' <small>· '+esc(m.players[seat].rating)+'</small>':'')+'</h3><b class="gold" data-life="'+seat+'">'+icon('heart',16)+' '+p.life+'</b><small>'+esc(title(p.deck))+'</small></div>'+
      '<small>'+p.mana+'/'+p.lands+' energy · '+p.handCount+' in hand · '+p.libraryCount+' in deck</small></div>'+
      tableZone(p,seat,units(m,seat),m.view.log)
  }
  function log(m){
    return m.view.log.map(l=>'<div class="duel-event-line">'+logLine(l,m)+'</div>').join('')
  }
  function board(m){
    const v=m.view, mine=isMine(m), main=v.phase==='main', me=v.players[m.seat]
    const name=seatName(m,v.actor), isBusy=Online.busy
    const label=main?'Main phase':'Declare blocks'
    const who=mine?'Your move':'Waiting for '+esc(name)
    let tip=main?'Play cards, then choose attackers. Attackers cannot block next turn.':'Select Block on a creature, then choose an attacking target.'
    if(!mine)tip=main?'Your opponent is playing cards or choosing attackers.':'Your opponent is assigning blockers.'
    else if(!main&&pending!==null)tip='Choose Block here on an attacker to assign '+esc(me.board[pending].name)+'.'
    const preview=mine&&!main?Duel.preview(v,blocks):null
    const commit=main?actionBtn('end',attacks.length?'Attack with '+attacks.length:'End turn','btn primary',isBusy):
      actionBtn('blocks',blocks.length?'Confirm blocks':'Take damage','btn primary',isBusy||pending!==null)
    return '<section class="duels board"><div class="between wrap"><div class="row wrap"><h2>Turn '+v.turn+'</h2><span class="eyebrow">'+(m.local?'Pass & play':m.ranked?'Ranked':'Private')+' · '+label+'</span></div>'+
      '<div class="row">'+actionBtn('rules',icon('help',16)+'Rules','glass')+(m.local?actionBtn('park','Pause','glass'):'')+'</div></div>'+
      '<div class="play-map"><div class="arena">'+side(m,1-m.seat)+'<div class="between combat wrap"><b>'+who+'</b>'+
      '<span>'+(preview?'Take '+preview.damage+' · Lose '+preview.blockLosses+' · Defeat '+preview.attackLosses:main?(me.landPlayed?'Land played':'Land available'):v.attackers.length+' attacking')+'</span></div>'+
      (preview?lethalAlert(me.life,preview.damage):'')+side(m,m.seat)+'<div class="between wrap"><small>'+tip+'</small>'+(mine&&main&&me.board.some(c=>c.ready&&!c.tapped)?actionBtn('all',attacks.length?'Hold all':'Attack all','btn'):mine&&!main?actionBtn('clear','Reset blocks','btn'):'')+'</div></div>'+
      '<aside class="turn-panel"><div class="turn-title">'+icon('history')+'<h3>Turn log</h3><span class="follow">'+(m.local?'Local':'Live')+'</span>'+
      btn('latest','Latest '+icon('down',12),'jump')+actionBtn('log',icon('expand',16)+'<span class="duel-sr">Full log</span>','expand-log')+
      '</div><div id="turnFeed" role="log" tabindex="0" aria-label="Duel log">'+log(m)+'</div></aside>'+
      actionBtn('log',icon('history',16)+'Turn log<span>'+logLine(v.log.at(-1)||'',m)+'</span>'+icon('right',14),'phone-log')+'</div>'+
      '<div class="between wrap"><b>Your hand · '+me.hand.length+'</b>'+(combatRecap(v.lastCombat)||'<small>Select a card for details.</small>')+'</div><div class="pile">'+
      (me.hand.map((c,i)=>card(c,i,'arena-card:'+i,mine&&main&&Duel.canPlay(v,m.seat,i)?'playable':'dim')).join('')||'<p>Hand empty</p>')+'</div>'+
      '<div class="actions">'+(mine?commit:'<span class="gold">'+who+'</span>')+actionBtn('concede','Concede','btn',isBusy)+'</div></section>'
  }
  function summary(m){
    const v=m.view
    const heading=v.winner===null?'Draw':m.local?esc(seatName(m,v.winner))+' wins':v.winner===m.seat?'Victory':'Defeat'
    const order=v.winner===1?[1,0]:[0,1]
    const results=order.map(i=>{
      const winner=i===v.winner
      const mark=winner?'Winner':v.winner===null?'Draw':'Defeat'
      return '<div class="duel-score'+(winner?' won':'')+'"><small>'+mark+'</small><b>'+esc(seatName(m,i))+(!m.local&&m.seat===i?' (you)':'')+'</b><span>'+icon('heart',15)+' <span data-life="'+i+'">'+v.players[i].life+'</span> life</span></div>'
    }).join('')
    const delta=m.delta==null?'':(m.delta>=0?'+':'')+m.delta+' rating'
    return '<section class="duels shell duel-centered"><div class="box stack"><div class="duel-sigil">'+icon('trophy',34)+'</div><span class="eyebrow">'+
      (m.local?'Pass & play':m.ranked?'Ranked':'Friendly')+' · Turn '+v.turn+'</span><h2>'+heading+'</h2><div class="duel-scores">'+results+'</div>'+Outcome.duel(m)+
      (m.ranked?'<b class="gold">'+esc(delta)+'</b>':'')+combatRecap(v.lastCombat)+
      (v.review?(m.local?m.players.map((person,i)=>btn('report-duel:'+i,'Review '+esc(person.name)+'’s game','btn')).join(''):btn('report-duel',icon('chart',16)+'Match review','btn')):'<small>Decision recording was unavailable for this duel.</small>')+actionBtn('log','Review turn log')+actionBtn('leave','Back to lobby','btn primary',Online.busy)+'</div></section>'
  }
  function page(){
    init()
    if(Online.invite&&initialInvite!==Online.invite){
      initialInvite=Online.invite;draft.code=Online.invite;setUp='join';parked=true
    }
    const m=state()
    if(!m)return setup()
    if(!m.view)return waiting(m)
    const key=[m.room,m.local,m.view.turn,m.view.phase,m.seat].join(':')
    if(lastView!==key){lastView=key;clearPlan()}
    if(m.view.phase==='done')return summary(m)
    if(m.local&&covered)return handoff(m)
    return board(m)
  }
  function action(a,v,w){
    const id=a.slice(6),m=state(),i=Number(v)
    if(id==='mode'){setUp=v;render();return}
    if(id==='rules'){rules();return}
    if(id==='start'){localStart();return}
    if(id==='resume'){parked=false;covered=true;render(true);return}
    if(id==='park'){parked=true;covered=true;render(true);return}
    if(id==='reveal'){covered=false;render(true);return}
    if(id==='local'){setUp='local';render();return}
    if(['host','join','rank'].includes(id)){
      if(Online.busy)return
      const name=Account.user?.name||draft.a.trim()
      if(name.length<2){toast('Choose a nickname with 2 to 20 characters.');document.querySelector('[data-arena="a"]').focus();return}
      if(!Account.user)save('arenaName',name)
      if(id==='host')Online.create(name,+draft.deck)
      else if(id==='rank')Online.rank(name,+draft.deck)
      else {
        const code=draft.code.trim().split('#room=').pop().toUpperCase()
        if(!/^[A-F0-9]{12}$/.test(code)){toast('Enter a 12-character room code.');return}
        Online.join(code,name,+draft.deck)
      }
      return
    }
    if(!m)return
    if(id==='leave'){
      if(m.local){reset();render(true)}
      else {clearPlan();lastView=null;Online.leave()}
      return
    }
    if(id==='copy'){
      const fallback=()=>{document.querySelector('.duels input[readonly]')?.select();toast('Select and copy the link manually.')}
      if(!navigator.clipboard){fallback();return}
      navigator.clipboard.writeText(invite(m)).then(()=>toast('Invite link copied.'),fallback)
      return
    }
    const view=m.view
    if(!view)return
    if(id==='log'){modal('Duel log','<div class="log">'+log(m)+'</div>');panel.querySelector('.log').scrollTop=1e7;return}
    if(id==='card'){cardInfo(m,'hand',i);return}
    if(id==='unit'){cardInfo(m,v,+w);return}
    if(id==='concede'){
      confirmAction('Concede duel?','The other player will win this game.','Concede',()=>take(m,{type:'concede'}));return
    }
    if(!isMine(m))return
    if(id==='play'){PlayMotion.cue(view.players[m.seat].hand[i],i);close();take(m,{type:'play',index:i});return}
    if(id==='attack')attacks=attacks.includes(i)?attacks.filter(n=>n!==i):[...attacks,i]
    if(id==='all')attacks=attacks.length?[]:view.players[m.seat].board.flatMap((c,j)=>c.ready&&!c.tapped?[j]:[])
    if(id==='end'){take(m,{type:'end',attackers:attacks});return}
    if(id==='block'){
      if(blocks.some(p=>p.blocker===i))blocks=blocks.filter(p=>p.blocker!==i)
      else pending=pending===i?null:i
    }
    if(id==='target'){
      if(blocks.some(p=>p.attacker===i))blocks=blocks.filter(p=>p.attacker!==i)
      else if(pending===null){toast('Choose a blocking creature first.');return}
      else {blocks.push({attacker:i,blocker:pending});pending=null}
    }
    if(id==='clear')clearPlan()
    if(id==='blocks'){take(m,{type:'block',blocks});return}
    render()
  }
  document.addEventListener('change',e=>{
    if(tab==='Compete'&&e.target.dataset.arena==='deck'){draft.deck=+e.target.value;render()}
  })
  function identity(profile){
    clearPlan();lastView=null;covered=true
    if(draft)draft.a=profile?.name||get('arenaName','')
  }
  function motionState(){
    if(tab!=='Compete'||!draft)return null
    const m=state()
    return !m?.view||m.local&&covered&&m.view.phase!=='done'?null:m
  }
  function plan(){
    const m=motionState()
    if(!m||m.view.phase==='done')return []
    const v=m.view
    if(v.phase==='main')return isMine(m)?Duel.plan(v,attacks):[]
    return Duel.plan(v,v.attackers,isMine(m)?blocks:[])
  }
  function localCombat(){
    return tab==='Compete'&&!online()&&!parked&&covered?local?.game?.lastCombat:null
  }
  return {render:page,action,identity,motionState,plan,localCombat,
    completed:seat=>local?.game.phase==='done'?Duel.view(local.game,seat):null}
})()
