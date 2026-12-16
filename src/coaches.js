// The coach panel runs locally. A practice pick never modifies the active game.
const Coaches=(()=>{
 const styles={
  pressure:{label:'Pressure',focus:'Race for damage',art:7},
  defense:{label:'Defense',focus:'Protect your life',art:5},
  value:{label:'Value',focus:'Keep resources',art:10}
 }
 const letters='ABCDE'
 let session
 const button=(key,label,css='btn',attrs='')=>btn('council-'+key,label,css,attrs)
 function previewButton(key){
  return button(key,'<span class="mentor-faces">'+[7,5,10].map(thumb).join('')+'</span><span>Coach<span class="panel-word"> panel</span></span>','mentor-link','title="Compare three simulated coaches"')
 }
 function frame(title,body){
  modal('Coach panel','<div class="mentors '+(session.source==='demo'?'mentor-demo':'')+'"><div class="mentor-top"><span class="eyebrow">Simulated coaches</span><small>'+esc(title)+'</small></div>'+body+'</div>',true)
 }
 function opening(input){
  if(input){
   session={...input,type:'opening',picked:null,report:null,retry:()=>opening()}
  }
  const {hand,main,mulls,onPlay,opponent,source,name}=session
  if(mulls>=7||hand.length!==7||!main?.length)return
  const demo=source==='demo'
  const controls='<div class="mentor-options"><label>Opponent<select id="mentorOpp">'+options(enemies,opponent)+'</select></label>'+
   '<label>Position<select id="mentorPos">'+options(['Play','Draw'],onPlay?'Play':'Draw')+'</select></label></div>'
  const actions=button('vote:0',icon('check')+'Keep '+(7-mulls),'btn primary')+button('vote:1',icon('shuffle')+'Mulligan to '+(6-mulls))
  frame(name+' · '+(demo?'Practice hand':source==='recorded'?'Recorded hand':'Current hand'),
   '<div class="mentor-heading"><h3>Would you keep this hand?</h3>'+controls+'</div>'+
   '<div class="mentor-hand">'+hand.map(c=>'<div class="mentor-tile">'+card(c,3)+'</div>').join('')+'</div>'+
   '<p>Choose first, then see how three strategies evaluate this hand. This decision is practice only.</p>'+
   rationale()+'<div class="actions">'+actions+'</div>'+
   '<div class="mentor-footer">'+(demo?button('redraw','Deal another hand','mentor-text')+button('example','Try a combat decision '+icon('right',14),'mentor-text'):button('close',source==='recorded'?'Back to review':'Back to game','mentor-text'))+'</div>')
  $('mentorOpp').onchange=e=>session.opponent=e.target.value
  $('mentorPos').onchange=e=>session.onPlay=e.target.value==='Play'
 }
 function rationale(){
  return '<label class="mentor-reason">Your reasoning <small>Optional · Discarded when you close</small><input id="mentorWhy" maxlength="320" autocomplete="off" placeholder="What are you playing around?"></label>'
 }
 function boardCards(rows){
  return rows.map(c=>'<span class="mentor-token">'+thumb(c.art)+'<span>'+esc(c.name)+'<small>'+esc(c.ready!==undefined?c.power+'/'+c.toughness:describe(c))+
    (c.attacking?' · Attacking':c.ready===false?' · New':'')+'</small></span></span>').join('')||'<small>None</small>'
 }
 function position(b,apply){
  if(b.pending||b.result)return
  const report=LineCoaches.review(b)
  session={type:'turn',report,apply,opponent:b.opponent,turn:b.turn,picked:null,retry:()=>position(b,apply)}
  const content='<div class="mentor-position"><div><b>'+esc(b.opponent)+' · '+b.enemyLife+' life</b><div>'+boardCards(b.enemy)+'</div></div>'+
   '<div><b>You · '+b.life+' life · '+b.mana+' mana'+(b.landPlayed?'':' · Land available')+'</b><div>'+boardCards(b.board)+'</div></div>'+
   '<div><b>Your hand</b><div>'+boardCards(b.hand)+'</div></div></div>'
  const choices=report.lines.map((l,i)=>button('vote:'+i,'<b>'+letters[i]+'</b><span>'+esc(l.steps.join(' → '))+'</span>'+icon('right',15),'mentor-pick')).join('')
  frame('Turn '+b.turn+' · '+b.opponent,'<h3>Which line would you take?</h3>'+content+
   '<p><b>Opponent’s plan</b> · '+esc(report.intent)+'</p>'+rationale()+
   '<small>Pick a sequence to reveal the panel’s votes. Your game stays unchanged.</small><div>'+choices+'</div>')
 }
 function verdict(){
  const {report,picked,why,type,onPlay,opponent,turn,apply}=session
  const opening=type==='opening'
  const picks=report.coaches.map(v=>v.pick)
  const votes=picks.filter(p=>p===picked).length
  const diverse=new Set(picks).size
  const title=diverse===1?'All three agree':diverse===2?'A split decision':'Three different plans'
  const agreement=votes===1?'1 of 3 agrees with you':votes+' of 3 agree with you'
  const call=i=>opening?(i?'Mulligan':'Keep'):'Line '+letters[i]
  const choice=opening?call(picked)+' '+(picked?'to ':'')+(7-session.mulls-picked):call(picked)+' · '+report.lines[picked].steps.join(' → ')
  const cards=report.coaches.map(c=>{
   const style=styles[c.id]
   const line=report.lines?.[c.pick]
   const detail=opening?'<small>'+c.better+' of '+report.samples+' redraws scored higher.</small>'+
    (c.bottom.length?'<small>If keeping, bottom '+esc(c.bottom.join(', '))+'.</small>':''):
    '<small>'+esc(line.steps.join(' → '))+'</small>'
   return '<section class="mentor-vote '+c.id+'"><div>'+thumb(style.art)+'<span><h3>'+style.label+'</h3><small>'+style.focus+'</small></span></div>'+
    '<b>'+call(c.pick)+(c.pick===picked?' · Your pick':'')+'</b><p>'+esc(c.reason)+'</p>'+detail+'</section>'
  }).join('')
  const table=opening?'':'<div class="mentor-table"><div><b>Line</b><b>Deal</b><b>Take</b><b>Hand</b><b>Units</b>'+(apply?'<b>Test</b>':'')+'</div>'+
   report.lines.map((line,i)=>'<div class="'+(i===picked?'my-pick':'')+'"><strong>'+letters[i]+'<span>'+esc(line.title)+'</span></strong><span>'+line.damage+'</span><span>'+line.taken+'</span><span>'+line.handCount+'</span><span>'+line.boardCount+'</span>'+
   (apply?button('try:'+i,icon('play',15),'mentor-test','aria-label="Try line '+letters[i]+' in replay" title="Try line '+letters[i]+'"'):'')+'</div>').join('')+'</div>'
  const method=opening?'Each coach compares your hand to its average score across 256 simulated redraws, keeping one fewer card and testing every bottom choice. Scores use generic mana and each coach’s priorities. Redraw counts are not win probabilities.':report.limits
  const again=opening?button('switch','Compare on the '+(onPlay?'draw':'play'))+button('retry','Change matchup','mentor-text'):button('retry','Review the options')
  frame((opening?(onPlay?'On the play':'On the draw'):'Turn '+turn)+' · '+opponent,
   '<div class="mentor-heading"><h3>'+title+'</h3><b class="gold">'+agreement+'</b></div>'+
   '<div class="mentor-choice"><b>Your pick</b> · '+esc(choice)+(why?'<p>'+esc(why)+'</p>':'')+'</div>'+
   '<div class="mentor-votes">'+cards+'</div>'+table+
   '<small>'+esc(method)+'</small>'+
   (apply?'<small>Test any line using the original replay draws. The comparison leaves your recorded game intact.</small>':'')+
   '<div class="mentor-footer">'+again+(session.source==='demo'?button('example','Combat decision','mentor-text')+button('redraw','Next hand '+icon('right',14),'btn primary'):button('close','Done','btn primary'))+'</div>')
 }
 function example(){
  const tape=Replay.example()
  position(Replay.frames(tape)[3],moves=>Replay.tryExample(tape,3,moves))
 }
 function action(a,v){
  const cmd=a.slice(8)
  if(cmd==='demo'||cmd==='redraw'){
   const d=cmd==='demo'?Decks.samples[0]:lists[selected]
   const hand=cmd==='demo'?['Forest','Mountain','Briar Snare','Ashwing','Scorch Trail','Verdant Rush','Crownstag'].map(Decks.profile):shuffle(Decks.expand(d.main)).slice(0,7)
   opening({source:'demo',name:d.name,hand,main:d.main,mulls:0,onPlay:cmd==='demo'||session.onPlay,opponent:cmd==='demo'?'Aggro':session.opponent})
   return
  }
  if(cmd==='example')return example()
  if(cmd==='hand')return opening({source:'game',name:s.deck.name,hand:s.hand,main:s.deck.main,mulls:s.mulls,onPlay:s.onPlay,opponent:s.opp})
  if(cmd==='board')return position(s.race)
  if(cmd==='close')return close()
  if(!session)return
  if(cmd==='vote'){
   session.picked=Number(v)
   session.why=$('mentorWhy').value.trim()
   if(session.type==='opening')session.report=HandCoaches.review(session)
   verdict()
  }
  if(cmd==='switch'){
   session.onPlay=!session.onPlay
   session.report=HandCoaches.review(session)
   verdict()
  }
  if(cmd==='retry')session.retry()
  if(cmd==='try'&&session.apply){
   const {apply,report}=session
   close()
   apply(report.lines[Number(v)].moves)
  }
 }
 document.getElementById('panel').addEventListener('close',()=>{if(!panel.open)session=null})
 return {action,previewButton,position,opening}
})()
