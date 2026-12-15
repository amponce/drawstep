from check import *
page.set_default_timeout(4500)
def click(a):
 page.locator('[data-a="'+a+'"]:visible').last.click()
def capture(label,width=1440,height=900):
 page.set_viewport_size({'width':width,'height':height})
 page.wait_for_timeout(280)
 assert page.evaluate("panel.scrollWidth<=panel.clientWidth+1")
 assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
 page.screenshot(path=screens/('coaches-'+label+'.png'))
 assert not errors,errors
try:
 page.wait_for_timeout(800)
 capture('home')
 click('council-hand')
 assert page.locator('.mentor-vote').count()==0
 click('council-vote:0')
 assert page.locator('.mentor-vote').count()==3
 click('close')
 click('mull')
 click('council-hand');click('council-vote:1')
 assert page.locator('.mentor-vote').first.inner_text().find('bottom')>=0
 click('close')
 click('tab:Train')
 click('council-demo')
 capture('hand')
 capture('mobile',390,844)
 page.fill('#mentorWhy','Can I race? <b>Test</b>')
 click('council-vote:1')
 capture('verdict',1440,900)
 assert 'A split decision' in page.locator('#panel').inner_text()
 assert '<b>Test</b>' in page.locator('#panel').inner_text()
 click('council-switch')
 assert 'On the draw' in page.locator('#panel').inner_text()
 click('council-retry')
 page.select_option('#mentorOpp','Control')
 click('council-example')
 capture('turn')
 click('council-vote:0')
 capture('lines')
 capture('lines-mobile',390,844)
 click('council-try:2')
 assert page.locator('.rp-comp').count()==1
 click('replay-return')
 click('replay-panel')
 assert page.locator('.mentor-pick').count()>1
 click('council-vote:1')
 click('council-try:1')
 assert page.locator('.rp-comp').count()==1
 page.goto((root/'dist/index.html').resolve().as_uri()+'#coaches')
 page.wait_for_selector('.mentor-hand')
 click('close')
 click('tab:Practice')
 click('new')
 click('play-hand')
 before=page.evaluate('JSON.stringify(s.race)')
 click('council-board')
 click('council-vote:0')
 click('close')
 assert page.evaluate('JSON.stringify(s.race)')==before
 assert not errors,errors
 print('Coach choices, play/draw comparison, hidden advice, branch trials and untouched live game passed.')
finally:browser.close()
