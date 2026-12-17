from check import *
page.set_default_timeout(6000)
base=os.getenv('VISUAL_URL',(root/'dist/index.html').resolve().as_uri())
def click(name):
 page.locator('[data-a="'+name+'"]:visible').last.click()
def capture(name,w=1440,h=900,delay=320):
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(delay)
 page.screenshot(path=screens/(name+'.png'))
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && (!panel.open||panel.scrollWidth<=panel.clientWidth+1)'),name
 assert not errors,errors
js=page.evaluate
try:
 page.goto(base+'#walkthrough')
 page.wait_for_selector('#walkthrough')
 capture('guide-land')
 assert 'Play Forest' in page.locator('.walk-aside').inner_text()
 assert page.locator('.walk-route').count()==1
 click('walk-next')
 capture('guide-cast')
 click('walk-next')
 capture('guide-combat')
 assert page.locator('.walk-route').count()==1
 assert 'Your attack' in page.locator('.walk-aside').inner_text()
 click('walk-next')
 assert 'Opponent turn' in page.locator('.walk-aside').inner_text()
 assert page.locator('.walk-route').count()==1
 click('walk-next')
 assert '2 life' in page.locator('.walk-callout').inner_text()
 click('walk-line:0')
 capture('guide-original',390,844)
 click('walk-line:1')
 click('walk-step:3')
 capture('guide-mobile',390,844)
 click('walk-auto')
 page.wait_for_function("document.querySelector('.walk-aside h3').textContent==='Outcome'")
 click('close')
 capture('review-chart')
 page.locator('.momentum-slider').press('End')
 assert 'Turn 7' in page.locator('.momentum-status').inner_text()
 page.locator('.momentum-slider').press('Home')
 page.locator('.momentum-slider').press('ArrowRight')
 page.locator('.momentum-slider').press('ArrowRight')
 click('momentum-flag')
 assert js("document.activeElement.id==='finding-0'")
 click('report-watch:0')
 click('close')
 # This finished practice position has the same seat-redacted shape as a duel report.
 js('''()=>{
  const attacker=Decks.profile("Crownstag"),blocker=Decks.profile("Briar Scout")
  const view={phase:"block",turn:5,active:0,actor:1,attackers:[0],players:[
   {board:[{...attacker,tapped:true}],life:11,lands:4,mana:2},
   {board:[blocker],life:3,lands:3,mana:1,hand:[]}
  ]}
  const decisions=[{view,seat:1,action:{type:"block",blocks:[]}}]
  const issue=DuelReview.review(decisions).findings[0]
  Walkthrough.open({decisions},issue)
 }''')
 capture('guide-block')
 assert '4 damage prevented' in page.locator('.walk-head').inner_text()
 assert 'Empty hand' in page.locator('.walk-bench + .walk-army').inner_text()
 assert page.locator('#walkthrough [data-anchor="ally0"]').get_attribute('data-path')=='block'
 click('walk-line:0')
 assert page.locator('#walkthrough [data-anchor="allyLife"]').get_attribute('data-path')=='danger'
 click('close')
 page.goto(base+'#play')
 click('tab:Learn')
 click('academy-ability:flying')
 capture('guide-abilities')
 assert 'Reference only' in page.locator('#panel').inner_text()
 for k in ['reach','trample','defender','haste']:
  click('academy-ability:'+k)
  assert page.locator('#panel .aura-rail .aura-'+k).count()==1
 capture('guide-abilities-phone',390,844)
 assert 'Active in solo play' in page.locator('#panel').inner_text()
 click('close')
 click('tab:History')
 click('replay-example')
 click('replay-walk')
 assert page.locator('#walkthrough').count()==1
 click('close')
 click('tab:Practice')
 page.set_viewport_size({'width':1440,'height':900})
 click('play-hand')
 click('hand:1');click('play:1')
 page.wait_for_timeout(1400)
 click('hand:2');click('play:2')
 page.wait_for_selector('canvas.mana-current',state='attached')
 capture('orb-cast',delay=240)
 page.wait_for_timeout(1300)
 assert not page.locator('canvas.mana-current').count()
 assert page.locator('.unit .thumb .art-fx').count()
 capture('unit-shown')
 js("""()=>{s.race.enemyLife=2;s.race.board[0].ready=true;s.race.board[0].attacking=true;render()}""")
 click('end')
 page.wait_for_selector('.finisher',state='attached')
 capture('fx-finisher',delay=950)
 page.wait_for_timeout(1700)
 assert not page.locator('.finisher').count()
 page.emulate_media(reduced_motion='reduce')
 page.goto(base+'#walkthrough')
 page.wait_for_selector('#walkthrough')
 assert page.locator('[data-a=walk-auto]').count()==0
 assert page.locator('.walk-route').count()==1
 assert page.locator('.walk-paths animateMotion').count()==0
 click('close')
 assert not errors,errors
 assert js("Auras.badges({name:'Gingerbrute',kind:'threat'}).includes('aura-haste')")
 print('Walkthrough, momentum, animated creature, mana placement, finisher and reduced motion passed')
except Exception:
 print(errors,page.locator('body').inner_text()[:480])
 raise
finally:browser.close()
