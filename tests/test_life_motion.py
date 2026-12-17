"""Observe each counter change independently of damage committed to the game."""
from check import *

page.set_default_timeout(5000)
js=page.evaluate
def click(action):
 page.locator('[data-a="'+action+'"]:visible').last.click()

try:
 click('play-hand')
 js("""()=>{
   window.valueOfLife=seat=>Number(document.querySelector('[data-life="'+seat+'"]').lastChild.data)
   window.observeLife=seat=>{
     const counter=document.querySelector('[data-life="'+seat+'"]')
     window.readings=[valueOfLife(seat)]
     new MutationObserver(()=>{
       const n=valueOfLife(seat)
       if(readings.at(-1)!==n)readings.push(n)
     }).observe(counter,{subtree:true,characterData:true})
   }
   window.attacker=name=>({...Decks.profile(name),attacking:true,ready:true})
   s.race.board=['Emberclaw','Sparkfox'].map(attacker)
   s.race.enemy=[attacker('Crownstag')]
   render()
   document.querySelector('[data-a=end]').click()
   observeLife(1)
 }""")
 assert js("s.race.enemyLife===15 && valueOfLife(1)===20")
 page.wait_for_function("valueOfLife(1)===15")
 assert js("readings.join(',')==='20,17,15' && !!document.querySelector('[data-life=\"1\"] svg')")
 js("finishOpponent(); observeLife(0)")
 assert js("valueOfLife(1)===15 && valueOfLife(0)===20 && CombatFX.lifeDelay()<600")
 page.wait_for_function("valueOfLife(0)===16")
 # Watching the same fight must never charge the damage twice.
 click('combat-watch')
 assert js("valueOfLife(0)===16 && valueOfLife(1)===15 && CombatFX.lifeDelay()===0")

 # A real direct damage spell, then skip pending animation with an input.
 js("""()=>{
   s.race.hand=[Decks.profile('Cinder Burst')]
   s.race.lands=s.race.mana=1
   render()
 }""")
 click('hand:0')
 click('play:0')
 assert js("valueOfLife(1)===15 && s.race.enemyLife===12 && CombatFX.lifeDelay()>0")
 page.keyboard.press('Escape')
 assert js("valueOfLife(1)===12")
 page.emulate_media(reduced_motion='reduce')
 page.wait_for_function("document.body.dataset.motion==='off'")
 js("""()=>{
   s.race.board=[]
   s.race.enemy=[attacker('Emberclaw')]
   raceAction(()=>Race.end(s.race,false))
 }""")
 assert js("valueOfLife(0)===13 && CombatFX.lifeDelay()===0")
 page.emulate_media(reduced_motion='no-preference')
 page.wait_for_function("document.body.dataset.motion==='on'")

 # Duel overkill stops at zero, including on the new results screen.
 js("""()=>{
   const game=Duel.start({decks:[0,0],first:0})
   game.players[0].board=['Sparkfox','Emberclaw'].map(name=>({...Decks.profile(name),tapped:false,ready:true}))
   game.players[1].life=3
   save('arenaLocal',{game,players:[{name:'North'},{name:'South'}]})
   tab='Compete'
   render()
 }""")
 click('arena-reveal')
 click('arena-all')
 js("document.querySelector('[data-a=arena-end]').click(); observeLife(1)")
 page.wait_for_function("valueOfLife(1)===0")
 assert js("readings.join(',')==='3,1,0' && Arena.motionState().view.players[1].life===0")
 assert not errors,errors
 print('Per-hit counters, response, replay, skipped spell, reduced motion and duel overkill passed')
finally:
 browser.close()
