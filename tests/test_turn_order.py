"""Solo turn order, danger previews, results and archived reviews."""
from check import *
page.set_default_timeout(5500)
js=page.evaluate
def click(action):
 page.locator('[data-a="'+action+'"]:visible').last.click()
def shot(name,w=1280,h=820):
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(300)
 page.screenshot(path=screens/(name+'.png'))
 assert js('document.documentElement.scrollWidth<=innerWidth'),name
 assert not errors,errors
try:
 if os.getenv('TURN_URL'):page.goto(os.environ['TURN_URL'])
 click('play-hand')
 js("""()=>{
  window.setupCombat=()=>{
   const unit=(name,attacking=true)=>({...Decks.profile(name),ready:true,attacking})
   Object.assign(s.race,{turn:10,life:5,enemyLife:1,board:[unit('Sparkfox'),unit('Briar Scout')],enemy:[{...unit('Ashwing'),name:'Dusk Giant',toughness:5}]})
   render()
  }
  setupCombat()
 }""")
 assert 'Winning attack' in page.locator('.combat').inner_text()
 assert not page.locator('.lethal-alert').count()
 shot('attack-winning')
 js("s.race.enemyLife=6; render()")
 assert '5 unblocked damage against 5 life' in page.locator('.lethal-alert').inner_text()
 shot('attack-danger')
 shot('attack-phone',390,844)
 click('attack:1')
 assert not page.locator('.lethal-alert').count()
 js("setupCombat()")
 click('end')
 page.wait_for_function("document.querySelector('[data-life=\"1\"]').textContent==='-2'")
 assert js("s.race.result==='win' && s.race.life===5 && !s.race.pending && !s.race.log.some(l=>l.includes('Attacked with Dusk Giant'))")
 assert 'before their next attack' in page.locator('.outcome').inner_text()
 page.keyboard.press('Escape')
 shot('win-phone',390,844)
 shot('win-large')
 js("""()=>{
   // Real legal tape under both versions. Aggro deals 16 before turn five.
   const giant={...Decks.profile('Emberclaw'),power:20,cost:0,haste:true}
   const tape=Replay.start([giant,...Array(6).fill(Decks.profile('Forest'))],Array(12).fill(Decks.profile('Forest')),'Aggro',true)
   tape.version=1
   tape.moves=[['end'],['end'],['end'],['end'],['play',0],['toggle',0],['end']]
   const b=Replay.frames(tape).at(-1)
   if(b.result!=='draw')throw Error('expected legacy draw')
   historyRows.unshift({mode:1,result:'Draw',deck:'Example',opp:'Aggro',hands:[],games:[{...b,replay:tape,boarded:[]}]})
   MatchReport.handle('report-open',0)
 }""")
 assert 'simultaneous' in page.locator('.outcome').inner_text()
 shot('archive-draw')
 js("""()=>{
   const game=Duel.start({decks:[0,0],first:0})
   game.players[0].board=[{...Decks.profile('Crownstag'),ready:true,tapped:false}]
   game.players[1].board=[{...Decks.profile('Briar Scout'),ready:false,tapped:false}]
   game.players[1].life=3
   save('arenaLocal',{game:Duel.act(game,0,{type:'end',attackers:[0]}),players:[{name:'North'},{name:'South'}]})
   tab='Compete'
   render()
 }""")
 click('arena-reveal')
 assert '4 unblocked damage against 3 life' in page.locator('.lethal-alert').inner_text()
 shot('block-danger',390,844)
 click('arena-block:0')
 click('arena-target:0')
 assert not page.locator('.lethal-alert').count()
 assert not errors,errors
 print('Lethal alerts, automatic blocks, turn 10 win, mobile outcomes, old draws and duel defense passed')
finally:browser.close()
