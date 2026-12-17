// The scenarios stand alone. No active game state is read or changed.
const Academy = (() => {
  const combat = 'Combat', mana = 'Mana', timing = 'Timing', strategy = 'Strategy', deck = 'Deck building'
  // Each line has a title, a skill, a short setup, a task, and cards or choices.
  // Answer keys are one-based positions. Consecutive digits mean a sequence.
  const lessons = [
    {
      title:'Read a creature', skill:combat,
      setup:'Look at the pair of numbers at the bottom right. The first is power, the damage a creature normally deals in combat. The second is toughness, the damage it takes to destroy it in one turn.',
      task:'Which creature deals the most damage if unblocked?',
      cards:['Briar Scout','Sparkfox','Crownstag'], keys:['3'],
      hint:'Compare the numbers to the left of the slash.',
      why:'Crownstag is a 4/3. It deals 4 damage. Sparkfox deals 2 and Briar Scout deals 1.'
    },
    {
      title:'Make your first mana', skill:mana,
      setup:'You can usually play one land on each of your turns. Tap a land by turning it sideways to produce mana. Untap it at the start of your next turn.',
      task:'Your battlefield is empty. Which card can start paying for your spells?',
      cards:['Cinder Burst','Forest','Briar Scout'], keys:['2'],
      hint:'Find the land. Spells have a mana cost at the top right.',
      why:'Play Forest, then tap it for green mana. That pays for Briar Scout. Cinder Burst needs red mana. Drawstep playtests simplify color requirements.'
    },
    {
      title:'Cast a creature', skill:mana, available:'{R}{G}',
      setup:'You have one red mana and one green mana. Read the cost at the top right. Match each colored symbol, then pay the number with any remaining mana. Power and toughness are at the bottom right.',
      task:'Choose the highest power you can put on the battlefield now.',
      cards:['Emberclaw','Briar Scout','Ashwing'], keys:['1'],
      payments:['Spend red on the red symbol and green on the generic cost. You have no mana left.','Spend green and keep your red mana.','You are 2 mana short. After paying red, you need three more mana and have only one green.'],
      hint:'Each colored symbol costs one mana. Add the number, then compare the power of the creatures you can afford.',
      why:'Spend red and green to cast Emberclaw for 3 power. Briar Scout costs just one green but has only 1 power. Ashwing has 5 power, but you need 4 mana to cast it.'
    },
    {
      title:'Know when to attack', skill:timing,
      setup:'A creature normally needs to be under your control since your turn began to attack. This restriction is called summoning sickness. Haste lets a creature attack sooner.',
      task:'Both creatures just entered on turn one. Which can attack?',
      cards:['Sparkfox','Briar Scout'], notes:['No abilities','Haste this turn'], keys:['2'],
      temporary:{1:{name:'Haste',duration:'This turn',effect:'Briar Scout can attack immediately, even though it just entered.',expires:'The granted haste ends during cleanup this turn. If you still control Briar Scout when your next turn begins, it can attack normally on that turn.'}},
      hint:'The clock marks a temporary effect. Inspect the card to check its duration.',
      why:'Briar Scout has haste in this exercise. Sparkfox must wait until your next turn to attack, but can block on the opponent’s turn.'
    },
    {
      title:'Choose a blocker', skill:combat,
      setup:'An opposing 3/2 is attacking you. A blocker and its attacker normally deal damage to each other at the same time. Neither has special abilities.',
      task:'Which single blocker kills the attacker and survives?',
      cards:['Emberclaw','Sunhorn','Briar Scout'], keys:['2'],
      hint:'You need at least 2 power and more than 3 toughness.',
      why:'Sunhorn deals 4 and takes 3, below its 6 toughness. Emberclaw trades and Briar Scout dies without killing the attacker.'
    },
    {
      title:'Respond in time', skill:timing,
      setup:'An instant can be cast when you have priority, including during the opponent’s turn. You have a spell that gives one creature +2/+2 until the end of the turn.',
      task:'Your 2/2 blocked a 3/3. When can your instant save it?',
      choices:['After combat damage kills it','During the next untap step','After blocks, before damage'], art:12, keys:['3'],
      hint:'The creature must still be on the battlefield.',
      why:'Cast the instant after blocks while you have priority. Your 4/4 then survives 3 damage. A creature with lethal damage dies before you can act again.'
    },
    {
      title:'Unwind the stack', skill:timing,
      setup:'Your opponent casts a spell that deals 3 damage to your 2/2. You respond with an instant giving it +2/+2 this turn. Both players pass until the stack is empty.',
      task:'Choose the order in which these effects resolve.',
      choices:['Deal 3 damage','Give +2/+2'], art:13, keys:['21'],
      hint:'The most recent spell resolves first.',
      why:'The boost resolves first. Your 4/4 then takes 3 damage and lives. This timing puzzle uses tabletop rules. Solo playtests simplify responses.'
    },
    {
      title:'Build for Standard', skill:deck,
      setup:'A Standard main deck needs at least 60 cards. The sideboard holds up to 15. Usually you can include four copies of a card across both lists, with exceptions such as basic lands.',
      task:'Which combination passes these size limits?',
      choices:['60 main and 16 side','61 main and 14 side','59 main and 15 side'], art:2, keys:['2'],
      hint:'A larger main deck is legal. A larger sideboard is not.',
      why:'61 and 14 fit both limits. A total of 75 alone does not make a list legal. Card legality and copy limits still matter.'
    },
    {
      title:'Keep a smaller hand', skill:strategy,
      setup:'After one London mulligan you redraw seven and keep six. Your hand has two Forests, a Mountain, Sparkfox, Emberclaw, Crownstag and Ashwing.',
      task:'Bottom one of these spells to keep a creature for each of turns one through three.',
      cards:['Emberclaw','Ashwing','Crownstag'], keys:['2'],
      hint:'You already have three lands and no guarantee of a fourth.',
      why:'Ashwing costs four. Returning it to the bottom leaves Sparkfox, Emberclaw and Crownstag for your first three turns.'
    },
    {
      title:'Sideboard for speed', skill:deck,
      setup:'You lost game one to a fast creature deck. Your opening hands often contain a five-mana threat that arrives too late. Swap that threat for a one-mana answer to their attackers.',
      task:'What should you bring in?',
      cards:['Branchsong','Sunhorn','Flash Scorch'], keys:['3'],
      hint:'Look for a cheap removal spell.',
      why:'Flash Scorch removes a threat for one mana. Branchsong spends turn two drawing cards and Sunhorn needs four lands. Restore the original list before your next match.'
    }
  ]
  const puzzles = [
    {
      title:'Six to finish', skill:combat, level:'Warm-up',
      setup:'Opponent at 6 life. No blockers. Your two creatures are ready and you have one red mana for Cinder Burst, which deals 3 to the opponent.',
      task:'Select exactly two actions that win this turn.',
      cards:['Cinder Burst','Sparkfox','Emberclaw'], notes:['Cast','Attack','Attack'], keys:['13','31'],
      hint:'Add the power of each attacker to the spell’s damage.',
      why:'Emberclaw and Cinder Burst deal exactly 6 in either order. Both creatures together deal 5. Sparkfox plus the burn spell also falls one short.'
    },
    {
      title:'Spend every point', skill:mana, level:'Warm-up', available:'{R}{R}{G}',
      setup:'You have two red mana and one green mana. The opponent has an empty battlefield and no interaction. Build the highest total power for your next turn.',
      task:'Pick two creatures you can cast together.',
      cards:['Fernblade','Sparkfox','Emberclaw','Crownstag'], keys:['23','32'],
      hint:'A two-mana play plus a one-mana play spends exactly three.',
      why:'Sparkfox and Emberclaw cost three together and give 5 power. Fernblade and Sparkfox produce only 4. Crownstag consumes the entire budget alone.'
    },
    {
      title:'Hold a reserve', skill:strategy, level:'Warm-up',
      setup:'You have 4 power ready to attack, no blockers opposite and an opponent at 8. You know they will destroy all creatures next turn. You hold two creatures without haste.',
      task:'Deal the most damage now and keep the most threats for rebuilding.',
      choices:['Cast both and attack','Attack and pass','Attack and cast one'], art:14, keys:['2'],
      hint:'How many of your new creatures would attack before the sweep?',
      why:'All three lines deal 4. Holding both cards gives you two threats after the sweep. Deploying either now sacrifices a card for no extra damage.'
    },
    {
      title:'Save your removal', skill:timing, level:'Core',
      setup:'A lone opposing 2/2 attacks. Your removal instant destroys it. They have a +3/+3 instant and no protection. They will cast it before damage if their creature is still attacking.',
      task:'When can your removal trade for both cards without taking damage?',
      choices:['Before they cast the boost','In response to the boost','After taking combat damage'], art:6, keys:['2'],
      hint:'Make them commit their second card before removing its only target. Avoid taking damage.',
      why:'Responding removes the creature first. With no legal target the boost fails to resolve. Early removal lets them keep the boost. Waiting until after damage costs 5 life.'
    },
    {
      title:'Protect the clock', skill:combat, level:'Core',
      setup:'You are at 3 life. Two creatures attack, a 4/4 and a 2/2. You can block one with a 1/1. Your opponent has no other effects and neither creature has trample.',
      task:'Which block guarantees you survive?',
      choices:['Block the 2/2','Take both hits','Block the 4/4'], art:11, keys:['3'],
      hint:'Count only damage from the unblocked attacker.',
      why:'Blocking the 4/4 prevents all 4 damage to you. The 2/2 leaves you at 1. Blocking the smaller attacker leaves 4 unblocked, which is lethal.'
    },
    {
      title:'The fourth land', skill:mana, level:'Core',
      setup:'Your library holds 40 cards including 16 lands. You need at least one more land. You can see two normal draws without shuffling.',
      task:'What is the chance of seeing at least one land, rounded to the nearest percent?',
      choices:['40%','65%','80%'], art:1, keys:['2'],
      hint:'Compute the chance of missing twice, then subtract it from 1.',
      why:'The chance of two misses is 24/40 × 23/39, about 35%. The remaining 65% includes hands with either one or two lands. Adding two 40% chances double-counts some hands.'
    },
    {
      title:'A narrow answer', skill:deck, level:'Core',
      setup:'Your opponent showed a creature-free control deck. Expect no creatures after sideboarding either. You can replace one card with a spell that draws two.',
      task:'Which cut removes a card with no legal opposing target?',
      cards:['Cinder Burst','Briar Snare','Sparkfox'], notes:['3 to opponent','Remove a creature','Early threat'], keys:['2'],
      hint:'Which effect requires a creature on the other side?',
      why:'Briar Snare has no opposing target here. The burn spell still reaches the opponent and Sparkfox can force an answer. Reconsider if you see a creature next game.'
    },
    {
      title:'Through the counter', skill:strategy, level:'Advanced', available:'{R}{R}{G}',
      setup:'The opponent has 3 life and can counter exactly one spell. Your two burn spells each deal 3 to the opponent. You have two red mana, one green mana and no attackers. Verdant Rush draws only lands.',
      task:'Choose a two-spell sequence that guarantees a win.',
      cards:['Scorch Trail','Verdant Rush','Cinder Burst'], keys:['13','31'],
      hint:'Could either spell win on its own if the other is countered?',
      why:'The two burn spells together cost three. Either threatens lethal, so one must resolve. If you draw cards instead, the opponent can save the counter for your only burn spell.'
    },
    {
      title:'The last blocker', skill:timing, level:'Advanced',
      setup:'You have one ready 5/4 without trample. Your opponent has 5 life, a single untapped 1/1 blocker and no responses. You have one instant that destroys the blocker.',
      task:'Order these three steps to win during combat.',
      choices:['Declare the attack','Destroy the blocker','Let blockers be declared'], art:7, keys:['123','213'],
      hint:'A blocked creature stays blocked even if the blocker leaves.',
      why:'Remove the 1/1 before attackers or just after the attack, before blocks. If the 1/1 blocks first, removal alone cannot make your blocked 5/4 deal damage to the player.'
    },
    {
      title:'Race at one life', skill:combat, level:'Advanced',
      setup:'Your opponent is at 5 and has a single untapped blocker that can stop any one attacker. You are at 1. No spells or trample. All four of your creatures are ready.',
      task:'Attack with exactly three creatures to guarantee 5 damage.',
      cards:['Crownstag','Sparkfox','Briar Scout','Emberclaw'], keys:['124'], unordered:true,
      hint:'Subtract your strongest attacker from each possible group.',
      why:'Attack with 4, 3 and 2 power. Blocking the largest still leaves 5. If you include the 1/2 instead, the opponent can block the strongest and take at most 4.'
    },
    {
      title:'Two spells, two colors', skill:mana, level:'Advanced',
      setup:'You have a Forest, a Mountain and a land that makes either green or red. All three are untapped. One spell needs two green mana. Another needs one red.',
      task:'Choose the sources for the first two green mana, then the red.',
      cards:['Mountain','Ember Vale','Forest'], notes:['Red','Green or red','Green'], keys:['231','321'],
      hint:'Reserve the source that cannot help with the double green cost.',
      why:'Use Forest and Ember Vale in either order to pay both green costs. Save Mountain for red. This exercise tracks colored costs separately from the generic playtest model.'
    },
    {
      title:'The fifteenth slot', skill:deck, level:'Advanced',
      setup:'You begin with 60 main and 15 sideboard cards. All copies are legal. You move three cards out of the main deck and want the smallest legal main deck for game two.',
      task:'How many cards must you move back in?',
      choices:['Two','Three','Four'], art:9, keys:['2'],
      hint:'After removing three you have 57 main and 18 in the sideboard.',
      why:'Bringing in three restores 60 and 15. Two leaves both counts illegal. Four gives a legal 61 and 14, but misses the goal of the smallest main deck.'
    }
  ]
  const tracks = {Learn:lessons, Train:puzzles}
  const key = q => q.title
  const day = (date = new Date()) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  const daily = () => day() % puzzles.length
  const worth = q => q.level ? 25 : 10
  let cache
  function progress(){
    if(!cache) cache=Progress.normalize(get('academy-v1',null),day())
    return cache
  }
  function summary(p, today){
    const all=[...lessons,...puzzles]
    const done = q => !!p.done[key(q)]
    const skills = [combat,mana,timing,strategy,deck].map(name=>{
      const graded = all.filter(q=>q.skill===name && Object.hasOwn(p.first,key(q)))
      const attempts = graded.length
      const correct = graded.filter(q=>p.first[key(q)]).length
      return {name,attempts,correct,accuracy:attempts?Math.round(100*correct/attempts):null}
    })
    const weakest = [...skills].filter(x=>x.attempts>x.correct).sort((a,b)=>a.accuracy-b.accuracy)[0]
    const weak = puzzles.filter(q=>q.skill===weakest?.name)
    const recommend = weak.find(q=>!done(q)) || puzzles.find(q=>!done(q)) || weak[0] || puzzles[today%puzzles.length]
    return {
      xp:all.filter(done).reduce((n,q)=>n+worth(q),0),
      streak:p.day===today||p.day===today-1?p.streak:0,
      lessons:lessons.filter(done).length, lessonTotal:lessons.length,
      solved:puzzles.filter(done).length, puzzleTotal:puzzles.length,
      skills, recommended:key(recommend)
    }
  }
  const stats=()=>summary(progress(),day())
  function score(p,q,picks,today){
    const id=key(q)
    const line=q.unordered?[...picks].sort().join(''):picks.join('')
    const correct=q.keys.includes(line)
    if(!Object.hasOwn(p.first,id)){
      p.first[id]=correct
      ;(p.firstAttemptTimes??={})[id]=Date.now()
    }
    const xp=correct&&!p.done[id]?worth(q):0
    if(correct){
      p.done[id]=true
      if(!p.days?.includes(today))(p.days??=[]).push(today)
      if(p.day!==today){
        p.streak=p.day===today-1?p.streak+1:1
        p.day=today
      }
    }
    return {correct,xp}
  }
  function selection(i){
    return {i,picks:[],hint:false,result:null}
  }
  const sessions={}
  function session(name){
    if(!sessions[name]){
      const idx=name==='Train'?daily():lessons.findIndex(q=>!progress().done[key(q)])
      sessions[name]=selection(Math.max(0,idx))
    }
    return sessions[name]
  }
  function action(a,v,w){
    if(a==='academy-ability')return Auras.guide(v)
    if(a==='academy-recommend'||a==='academy-skill'){
      const target=a==='academy-skill'?puzzles.filter(q=>q.skill===v):[]
      const q=target.find(q=>!progress().done[key(q)])||target[0]||puzzles.find(q=>key(q)===stats().recommended)
      sessions.Train=selection(puzzles.indexOf(q))
      render(true)
      return
    }
    const list=tracks[v]
    if(!list)return
    const s=session(v), q=list[s.i], n=q.keys[0].length
    const i=Number(w)
    if(a==='academy-open'&&Number.isInteger(i)&&list[i]){
      sessions[v]=selection(i)
      render(true)
      return
    }
    if(a==='academy-effect'&&q.temporary){
      const j=Number(panel.querySelector('.ac-duration')?.dataset.index)
      if(q.temporary[j])inspectLesson(q,j,w==='after')
      return
    }
    if(a==='academy-details'&&q.cards?.[i-1])return inspectLesson(q,i-1)
    if(a==='academy-retry') sessions[v]=selection(s.i)
    else if(s.result)return
    else if(a==='academy-pick'&&Number.isInteger(i)&&i>=1&&i<=(q.cards||q.choices).length){
      if(s.picks.includes(i))s.picks.splice(s.picks.indexOf(i),1)
      else if(n===1)s.picks=[i]
      else if(s.picks.length<n)s.picks.push(i)
      else { toast('Deselect a choice to replace it.'); return }
    }else if(a==='academy-hint')s.hint=!s.hint
    else if(a==='academy-grade'&&s.picks.length===n){
      const p=progress()
      s.result=score(p,q,s.picks,day())
      Account.report(p)
    }else return
    render()
    const focus=s.result?'#academy-result':a==='academy-pick'?'[data-a="academy-pick:'+v+':'+w+'"]':a==='academy-hint'?'[data-a="academy-hint:'+v+'"]':'#academy-task'
    document.querySelector(focus)?.focus({preventScroll:true})
    if(s.result||a==='academy-retry')document.querySelector(focus)?.scrollIntoView({block:'nearest'})
  }
  const imageOf = q => q.cards ? Decks.profile(q.cards[0]).art : q.art
  function illustrated(c,temp){
    return '<span class="ac-illustration'+(temp?' enchanted':'')+'">'+card(c,3)+
      (temp?'<span class="ac-clock">'+icon('clock',14)+'<span>'+esc(temp.name)+'<small>'+esc(temp.duration)+'</small></span></span>':'')+'</span>'
  }
  function inspectLesson(q,j,after=false){
    const c=Decks.profile(q.cards[j]),temp=q.temporary?.[j]
    const stats=c.kind==='threat'?'<div class="stats">'+stat(ManaCost.inline(c),'Mana cost')+stat(c.power,'Power')+stat(c.toughness,'Toughness')+'</div>':''
    const cost=c.kind==='land'?'Playing a land costs no mana.':c.name+' costs '+c.cost+' mana ('+ManaCost.explain(c)+').'
    const source=c.kind==='land'?ManaCost.source(c):''
    const explanation=source?' Tap '+c.name+' for one '+source+' mana.':c.kind==='threat'?' The '+c.power+'/'+c.toughness+' means it normally deals '+c.power+' damage in combat. Taking '+c.toughness+' damage in one turn is lethal to it.':' '+effects[c.kind]
    const payment=q.payments?.[j]
    const phase=(key,label,on)=>btn('academy-effect:Learn:'+key,label,'','aria-pressed="'+on+'"')
    const duration=temp?'<div class="ac-duration" data-index="'+j+'"><div>'+
      phase('now','This turn',!after)+phase('after','After cleanup',after)+'</div>'+
      '<section aria-live="polite"><b>'+icon('clock',16)+' '+esc(temp.name)+(after?' expired':' · Until end of turn')+'</b><p>'+esc(after?temp.expires:temp.effect+' This effect ends during cleanup.')+'</p></section></div>':''
    const note=q.notes?.[j]
    modal('Card details','<div class="card-details"><div class="detail-art">'+illustrated(c,after?null:temp)+'</div><div class="stack"><h3>'+esc(c.name)+'</h3>'+stats+
      '<p>'+esc(cost+explanation)+'</p>'+(payment?'<div class="rule-box"><b>'+esc(payment)+'</b></div>':'')+duration+
      (!temp&&note&&!source?'<p>In this exercise · '+esc(note)+'</p>':'')+
      (q.skill===mana?'<small>'+ManaCost.symbols('{2}{G}')+' needs one green and two mana of any type. A number is generic. '+ManaCost.symbols('{C}')+' specifically requires colorless mana.</small>':'')+
      btn('close','Back to question','btn primary')+'</div></div>',true)
  }
  function choices(q,s,tab){
    const style=q.cards?'ac-cards':'ac-lines'
    const items=(q.cards||q.choices).map((name,i)=>{
      const order=s.picks.indexOf(i+1)+1
      const mark=order?(q.unordered?icon('check',16):order):''
      const act='academy-pick:'+tab+':'+(i+1)
      const selected=order?' ac-selected':''
      const attr='aria-pressed="'+!!order+'" '+(s.result?'disabled':'')
      if(q.cards){
        const c=Decks.profile(name)
        const cost=c.kind==='land'?'Land · Free':c.cost+' mana'
        const detail=btn('academy-details:'+tab+':'+(i+1),illustrated(c,q.temporary?.[i])+
          (order?'<span class="ac-order">'+mark+'</span>':'')+
          '<span class="ac-cost">'+cost+'</span>'+(q.notes?'<span class="ac-note">'+esc(q.temporary?.[i]?'Temporary':q.notes[i])+'</span>':'')+
          '<span class="ac-inspect">'+icon('eye',14)+' Details</span>','ac-pick'+selected,
          'aria-label="Inspect '+esc(name+', '+describe(c)+(q.notes?', '+q.notes[i]:''))+'"')
        return '<div class="ac-option">'+detail+btn(act,order?'Selected'+(q.keys[0].length>1&&!q.unordered?' '+order:''):'Choose','ac-select'+selected,
          attr+' aria-label="Choose '+esc(name)+'"')+'</div>'
      }
      return btn(act,'<span class="ac-letter">'+(mark||String.fromCharCode(65+i))+'</span>'+esc(name),'ac-line'+selected,attr)
    }).join('')
    return '<div class="'+style+'">'+(q.cards?'':'<div class="ac-feature">'+art(q.art)+'</div>')+'<div class="ac-options">'+items+'</div></div>'
  }
  function response(q,s,t){
    const n=q.keys[0].length,r=s.result
    if(!r){
      const guide=n===1?'Choose one':q.unordered?'Choose '+n:'Choose '+n+' in order'
      return (s.hint?'<p class="ac-hint" role="status">'+esc(q.hint)+'</p>':'')+
        '<div class="ac-controls">'+btn('academy-hint:'+t,icon('hint',17)+(s.hint?'Hide hint':'Hint'),'ac-hint-btn','aria-expanded="'+s.hint+'"')+
        '<small>'+guide+'</small>'+btn('academy-grade:'+t,'Check answer '+icon('arrow',16),'btn primary',n===s.picks.length?'':'disabled')+'</div>'
    }
    const next=s.i+1
    const jump=next<tracks[t].length?btn('academy-open:'+t+':'+next,(q.level?'Next puzzle':'Next lesson')+icon('arrow',16),'btn primary'):
      t==='Learn'?btn('tab:Train','Try puzzles '+icon('arrow',16),'btn primary'):btn('academy-open:Train:0','First puzzle','btn primary')
    return '<div tabindex="-1" id="academy-result" role="status" class="ac-result '+(r.correct?'ac-win':'')+'">'+
      '<b>'+icon(r.correct?'check':'hint',17)+(r.correct?'Well played':'Review the play')+(r.xp?' · +'+r.xp+' XP':'')+'</b><p>'+esc(q.why)+'</p>'+
      '<div class="row wrap">'+btn('academy-retry:'+t,icon('refresh',15)+'Try again',r.correct?'btn':'btn primary')+jump+'</div></div>'
  }
  function view(t){
    const learn=t==='Learn', list=tracks[t], s=session(t),q=list[s.i], st=stats()
    const count=learn?st.lessons:st.solved
    const index=list.map((item,i)=>{
      const done=progress().done[key(item)]
      return btn('academy-open:'+t+':'+i,'<span class="ac-num">'+(done?icon('check',15):String(i+1).padStart(2,'0'))+'</span>'+
        thumb(imageOf(item))+'<span>'+esc(item.title)+'<small>'+(item.level?item.level+' · ':'')+item.skill+'</small></span>'+
        (!learn&&i===daily()?'<span aria-label="Daily puzzle" class="push gold">'+icon('sun',16)+'</span>':''),
        'ac-chapter'+(done?' ac-complete':''),i===s.i?'aria-current="step"':'')
    }).join('')
    const today=learn?'Lesson '+(s.i+1):(s.i===daily()?'Daily puzzle':'Puzzle '+(s.i+1))+' · '+q.level
    return '<section class="ac-shell">'+MatchReport.returnLink()+'<div class="ac-head"><h1>'+(learn?'Learn the game':'Tactical puzzles')+'</h1>'+
      (learn?btn('academy-ability:flying',icon('eye',17)+'Ability guide','mentor-link'):Coaches.previewButton('demo'))+
      '<div class="ac-stats" title="Earn XP once per exercise. Solve an exercise each day to continue your streak.">'+icon('trophy',18)+st.xp+' XP <i></i>'+icon('sun',18)+st.streak+' day streak</div></div>'+
      '<div class="ac-layout"><section class="ac-focus"><div class="ac-label"><span class="eyebrow">'+today+' · '+q.skill+'</span>'+
      (progress().done[key(q)]?'<small class="gold">'+icon('check',14)+' Solved</small>':'<small>+'+worth(q)+' XP</small>')+'</div>'+
      '<h2>'+esc(q.title)+'</h2><p>'+esc(q.setup)+'</p>'+
      (q.temporary?'<div class="ac-key">'+icon('clock',16)+' The clock marks a temporary effect. Tap the card to see when it ends.</div>':
       q.available?'<div class="ac-key"><b>Mana available</b>'+ManaCost.symbols(q.available)+'</div>':'')+
      '<h3 id="academy-task" tabindex="-1">'+esc(q.task)+'</h3>'+choices(q,s,t)+response(q,s,t)+'</section>'+
      '<aside class="ac-path"><div class="between"><h3>'+(learn?'Your lessons':'Puzzle library')+'</h3><small>'+count+' / '+list.length+'</small></div>'+
      '<progress value="'+count+'" max="'+list.length+'" aria-label="Exercises solved"></progress>'+
      (learn?'':'<div class="ac-shortcuts">'+btn('academy-open:Train:'+daily(),icon('sun',15)+'Daily','')+btn('academy-recommend',icon('chart',14)+'Suggested','','title="'+esc(st.recommended)+'"')+'</div>')+
      '<div class="ac-list">'+index+'</div></aside></div>'+
      '<div class="ac-foot"><small>First answers count toward accuracy. Solving awards XP once. Practice again tomorrow to extend your streak.</small>'+
      '<a href="https://magic.wizards.com/en/how-to-play" rel="noopener noreferrer" target="_blank">Official play guide ↗</a></div></section>'
  }
  function restore(value,reset){
    cache=Progress.normalize(value,day())
    if(reset){
      const selected=sessions.Learn?.i
      delete sessions.Learn
      delete sessions.Train
      if(selected!==undefined&&tab==='Learn')sessions.Learn=selection(selected)
    }
  }
  const api={render:view,action,stats,restore,day,tracks}
  if(typeof module!=='undefined'&&module.exports)module.exports={...api,tracks,score,summary,day}
  return api
})()
