"""Exercise confirmed placements, grouped duel updates, blocks and motion opt-out."""
from check import *
page.set_default_timeout(5000)
js=page.evaluate
def click(a):
 page.locator('[data-a="'+a+'"]:visible').last.click()
def play(i):
 click('hand:'+str(i));click('play:'+str(i))
def shot(name,delay=280):
 page.wait_for_timeout(delay)
 page.screenshot(path=screens/(name+'.png'))
def wait(selector):
 page.locator(selector).first.wait_for(state='attached')
try:
 page.goto('http://127.0.0.1:8080/')
 page.wait_for_timeout(750)
 click('play-hand')
 play(1)
 wait('.cast-card[data-kind="land"]')
 assert js("s.race.landCards[0].name==='Forest'")
 shot('cast-land')
 page.wait_for_timeout(1000)
 play(2)
 wait('.cast-card[data-kind="threat"]')
 shot('cast-fox')
 click('speed')
 click('end')
 page.wait_for_timeout(1400)
 click('attack:0')
 wait('.fight-plan .route')
 shot('attacking')
 click('end')
 wait('.fight-life')
 shot('hit',400)
 assert js('s.race.enemyLife===18')
 click('combat-info')
 assert 'took 2 damage' in page.locator('#panel').inner_text()
 click('close')
 page.wait_for_timeout(1500)
 click('attack:0')
 click('end')
 wait('.fight-shield')
 shot('trade',400)
 assert js('!s.race.lastCombat.hits[0].blockerLost && s.race.lastCombat.hits[0].attackerLost')
 page.wait_for_timeout(1500)
 click('combat-watch')
 wait('.fight-shield')
 assert js('s.race.turn===4')
 page.wait_for_timeout(1600)
 page.emulate_media(reduced_motion='reduce')
 page.wait_for_function("document.body.dataset.motion==='off'")
 play(0)
 assert page.locator('.cast-card').count()==0
 page.emulate_media(reduced_motion='no-preference')
 page.wait_for_function("document.body.dataset.motion==='on'")
 # A real duel state with the exact two public moves shown in the report.
 js("""()=>{
    const game=Duel.start({decks:[0,0],first:1})
    game.players[1].hand=['Forest','Cinder Burst','Sparkfox'].map(Decks.profile)
    window.round1=game
    tab='Compete'
    Online.state={room:'test',seat:0,status:'playing',view:Duel.view(game,0),players:[{name:'Taco'},{name:'Bell'}]}
    render()
 }""")
 page.wait_for_timeout(400)
 js("""()=>{
    const action={type:'play',index:0}
    window.round2=Duel.act(Duel.act(round1,1,action),1,action)
    Online.state.view=Duel.view(round2,0)
    render()
 }""")
 wait('.cast-card[data-kind="burn"]')
 assert page.locator('.cast-card[data-kind="land"]').count()==1
 assert page.locator('[data-seat="1"].land-row .played-land').count()==1
 assert 'Cinder Burst' in page.locator('.last-spell').inner_text()
 shot('burst-duel',1040)
 shot('impact-duel',335)
 assert js('Online.state.view.players[0].life===17')
 page.wait_for_timeout(1250)
 assert page.locator('.cast-layer>*').count()==0
 shot('land-duel')
 assert not errors,errors
 print('Solo casts, hits, blocks, combat replay, reduced motion and batched duel spells passed')
finally:browser.close()
