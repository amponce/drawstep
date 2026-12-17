// Retrospective solo review. Only use the visible hand and announced response
// to compare options. Suggestions are local to the turn, never win estimates.
;(function(root,engine,replay,strategies){
  'use strict'
  const empty=()=>({reviewed:0,turns:0,findings:[]})
  const plural=(n,noun)=>n+' '+noun+(n===1?'':'s')
  const names=cards=>cards.map(c=>c.name).join(', ')
  const power=cards=>cards.reduce((total,c)=>total+c.power,0)
  const unseen=Object.freeze({kind:'unknown',name:'Unseen draw',cost:Infinity})
  function masked(b){
    return {...b,log:[],library:Array(b.library.length).fill(unseen)}
  }
  // The chosen line can be compared from this step only if it uses known
  // cards. A play of a card drawn mid-turn is reviewed from after the draw.
  function simulate(start,moves){
    let b=masked(start)
    const plays=[],steps=[]
    for(const move of moves){
      const [kind,index]=move
      if(b.result||b.pending)return null
      if(kind==='play'){
        if(!engine.canPlay(b,index))return null
        const c=b.hand[index]
        plays.push(c)
        steps.push('Play '+c.name)
      }else if(kind==='end'){
        const attackers=b.board.filter(c=>c.attacking)
        if(attackers.length)steps.push('Attack with '+names(attackers))
        else if(b.board.some(c=>c.ready))steps.push('Hold all creatures back')
        steps.push('End turn')
      }else if(kind!=='toggle')return null
      b=replay.advance(b,move)
    }
    if(b.pending||(!b.result&&b.turn===start.turn))return null
    return {b,plays,steps,moves}
  }

  function assess(b,moves,index){
    const actual=simulate(b,moves)
    if(!actual||actual.b.result==='win')return null
    const a=actual.b
    const first=actual.plays[0]
    // A land is free and cannot invalidate a play in this model. Judge the
    // next committed spell or end-turn decision instead.
    if(first?.kind==='land')return null
    const report=strategies.review(b)
    const pick=role=>report.lines[report.coaches.find(c=>c.id===role).pick]
    const offense=pick('pressure'),defense=pick('defense'),value=pick('value')
    function finding(coach,topic,priority,title,line,why,impact,severity='mistake'){
      return {index,turn:b.turn,coach,topic,priority,title,severity,why,impact,
        actual:actual.steps.join(' → '),alternative:line.steps.join(' → '),moves:line.moves}
    }
    if(offense.result==='win'){
      return finding('pressure','lethal',100,'You could win this turn',offense,
        offense.immediate?'Your available spells could finish the game before combat.':
        'Count unblocked damage and spells together before committing your mana.',
        'Deal '+offense.damage+' against '+b.enemyLife+' life and win this turn.')
    }
    if(a.result==='loss'){
      if(defense.result===null){
        return finding('defense','survival',96,'A line kept you alive',defense,
          a.life<=0?'Check the incoming attack and announced response before passing.':
          'Your library could not cover all the draws in the recorded line.',
          'Reach the next turn at '+defense.life+' life instead of losing here.')
      }
      if(defense.result==='draw'){
        return finding('defense','survival',92,'A draw was available',defense,
          'This archived game resolved both attacks together. New games resolve your attack first.',
          'Deal '+defense.damage+' and take '+defense.taken+' to draw instead of losing.')
      }
      return null
    }
    if(a.result)return null
    const safe=line=>!line.result&&line.life>=a.life&&line.enemyLife<=a.enemyLife
    if(first){
      // Conserve a spell only when skipping it leads to the same empty
      // battlefield, with a card actually retained and no life penalty.
      if(first.kind==='threat'&&report.intent.includes('Clear both boards')&&safe(value)&&
         value.handCount+value.lands>a.hand.length+a.lands&&value.lands>=a.lands&&!value.boardCount&&
         !value.steps.includes('Play '+first.name)){
        return finding('value','sweep',88,'A creature was lost to the planned sweep',value,
          'The announced board clear would remove '+first.name+'. You could hold it without taking more damage.',
          'Keep '+first.name+' for next turn and finish with '+plural(value.handCount,'card')+' in hand.')
      }
      return null
    }
    const available=b.hand.findIndex((c,i)=>c.kind==='land'&&engine.canPlay(b,i))
    if(available>=0){
      const land=b.hand[available]
      const bonus=report.lines.filter(l=>l.lands>b.lands&&safe(l)&&l.boardCount>=a.board.length&&
        l.enemyPower<=power(a.enemy)).sort((x,y)=>y.life-x.life||x.enemyLife-y.enemyLife||y.power-x.power)[0]
      const line=bonus||simulate(b,[['play',available],['end']])
      const saving=bonus?bonus.life-a.life:0,more=bonus?a.enemyLife-bonus.enemyLife:0
      const follow=saving?' This line also saves '+saving+' life.':more?' This line also deals '+more+' extra damage.':''
      return finding('value','land',82,'Missed a land drop',line,
        land.name+' was in hand and your land play was unused. Each land adds renewable mana here.',
        'Start next turn with '+(b.lands+1)+' mana instead of '+b.lands+'.'+follow)
    }
    // Clear combat mistakes require an identical hand and surviving armies.
    // Never assume that a saved point of life outweighs a lost blocker.
    const sameArmy=(x,y)=>x.length===y.length&&x.every((c,i)=>c.name===y[i].name&&
      c.power===y[i].power&&c.toughness===y[i].toughness&&c.attacking===y[i].attacking)
    for(const line of report.lines){
      if(line.moves.some(m=>m[0]==='play')||!safe(line)||
         (line.life===a.life&&line.enemyLife===a.enemyLife))continue
      const {b:alt}=simulate(b,line.moves)
      if(!sameArmy(a.board,alt.board)||!sameArmy(a.enemy,alt.enemy))continue
      const extra=a.enemyLife-line.enemyLife,saved=line.life-a.life
      return finding(extra?'pressure':'defense','combat',80,extra?'Damage left on the table':'Preventable damage',line,
        'Changing the attack preserves the same creatures and spends no additional cards.',
        [extra&&'Deal '+extra+' more damage',saved&&'Save '+saved+' life'].filter(Boolean).join(' and ')+'.')
    }
    if(safe(value)&&value.handCount>a.hand.length&&value.power>=power(a.board)&&value.enemyPower<=power(a.enemy)){
      return finding('value','resources',58,'A chance to refill your hand',value,
        'You could use spare mana to draw without taking extra damage this turn.',
        'Enter next turn with '+plural(value.handCount-a.hand.length,'extra card')+'.','tradeoff')
    }
    if(!defense.result&&defense.life-a.life>=2){
      const removal=simulate(b,defense.moves).plays.some(c=>c.kind==='removal')
      const sacrifice=defense.enemyLife-a.enemyLife
      const cost=sacrifice>0?' Give up '+sacrifice+' damage to do it.':
        defense.handCount<a.hand.length?' Spend '+plural(a.hand.length-defense.handCount,'extra card')+' to do it.':
        defense.boardCount<a.board.length?' You would have fewer creatures left.':' Compare the surviving boards.'
      return finding('defense',removal?'removal':'combat',55,'Compare a safer defense',defense,
        'The current attack and signaled response left you at '+a.life+' life. Consider reducing the incoming damage.',
        'Save '+(defense.life-a.life)+' life.'+cost,'tradeoff')
    }
    if(safe(value)&&value.power>power(a.board)&&value.enemyPower<=power(a.enemy)&&value.manaSpent>0&&
       simulate(b,value.moves).plays.some(c=>c.kind==='threat')){
      return finding('value','mana',50,'Unused mana could develop your board',value,
        'You passed with '+b.mana+' mana. Holding a threat can be right, but here you could add power immediately.',
        'Carry '+value.power+' power into the next turn instead of '+power(a.board)+'.','tradeoff')
    }
    if(safe(offense)&&offense.enemyLife<a.enemyLife&&offense.power>=power(a.board)&&
       offense.enemyPower<=power(a.enemy)&&simulate(b,offense.moves).plays.some(c=>c.kind==='burn')){
      return finding('pressure','mana',45,'Compare spending mana on damage',offense,
        'You had a burn spell available. Holding it keeps flexibility, but spending this mana now opens up your next turn.',
        'Deal '+(a.enemyLife-offense.enemyLife)+' extra damage and finish with '+plural(offense.handCount,'card')+' in hand.','tradeoff')
    }
    return null
  }

  function review(tape){
    if(!tape||![1,2].includes(tape.version)||!Array.isArray(tape.order)||!Array.isArray(tape.cards)||
      !Array.isArray(tape.moves)||!tape.moves.length||tape.moves.length>400)return empty()
    const walk=replay.frames(tape),result=empty()
    let first=0
    for(let end=0;end<tape.moves.length;end++){
      const [kind]=tape.moves[end],after=walk[end+1]
      if(kind==='concede'||after.pending)break
      if(kind!=='end'&&!after.result)continue
      result.turns++
      let best=null
      // Start at the last commitment. Earlier comparisons can identify a
      // spell that spent mana needed for lethal or a creature lost to a wipe.
      for(let i=end;i>=first;i--){
        if(tape.moves[i][0]==='toggle')continue
        result.reviewed++
        if(after.result==='win'||best?.priority===100)continue
        const issue=assess(walk[i],tape.moves.slice(i,end+1),i)
        if(issue&&(!best||issue.priority>best.priority))best=issue
      }
      if(best)result.findings.push(best)
      first=end+1
      if(after.result)break
    }
    return result
  }

  const api={review}
  if(typeof module!=='undefined'&&module.exports)module.exports=api
  else root.SoloReview=api
})(globalThis,typeof module!=='undefined'?require('./engine.js'):Race,
  typeof module!=='undefined'?require('./replay.js'):Replay,
  typeof module!=='undefined'?require('./line-coaches.js'):LineCoaches)
