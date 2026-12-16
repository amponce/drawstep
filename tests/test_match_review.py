from check import *
page.set_default_timeout(6000)
url=os.getenv('REVIEW_URL')
if url:page.goto(url)
def click(action):
 page.locator('[data-a="'+action+'"]:visible').last.click()
def shot(file,w=1440,h=900):
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(300)
 page.screenshot(path=screens/(file+'.png'))
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),file
 assert not errors,errors
try:
 page.wait_for_selector('nav')
 page.evaluate("location.hash='#cast'")
 page.wait_for_function("document.querySelector('.ac-focus h2')?.innerText==='Cast a creature'")
 page.evaluate("Academy.restore(get('academy-v1',null),true);render()")
 assert page.locator('.ac-focus h2').inner_text()=='Cast a creature'
 shot('lesson-cost')
 click('academy-details:Learn:3')
 shot('lesson-specs')
 assert '2 mana short' in page.locator('#panel').inner_text()
 click('close')
 assert page.locator('[data-a="academy-grade:Learn"]').is_disabled()
 click('academy-pick:Learn:1')
 click('academy-details:Learn:1')
 click('close');click('academy-grade:Learn')
 assert 'Well played' in page.locator('#academy-result').inner_text()
 click('academy-open:Learn:3')
 shot('lesson-haste',390,844)
 click('academy-details:Learn:2')
 shot('lesson-haste-detail',390,844)
 assert page.locator('#panel .ac-clock').count()==1
 click('academy-effect:Learn:after')
 assert page.locator('#panel .ac-clock').count()==0
 assert 'Haste expired' in page.locator('#panel').inner_text()
 click('academy-effect:Learn:now')
 assert 'attack immediately' in page.locator('#panel').inner_text()
 click('close')
 click('tab:History');click('report-example')
 shot('match-report-main')
 assert 'Missed a land drop' in page.locator('#app').inner_text()
 click('report-turn:0')
 assert page.evaluate("document.activeElement.id==='finding-0'")
 click('report-jump:0')
 assert 'Turn 2' in page.locator('.rp-move').inner_text()
 click('report-return');click('report-try:0')
 assert page.locator('.rp-comp').count()==1
 click('report-return')
 shot('match-report-mobile',390,844)
 click('report-drill:0')
 assert page.locator('.ac-focus h2').inner_text()=='Make your first mana'
 click('report-return');click('report-back')
 click('tab:Practice')
 click('play-hand');click('speed');click('end');click('concede');click('confirm')
 click('report-open:0')
 assert 'Missed a land drop' in page.locator('#app').inner_text()
 shot('match-report-solo',1280,820)
 click('report-back')
 assert page.locator('[data-a="report-open:0"]').count()>=1
 page.evaluate('''()=>{
 const record=historyRows[0]
 const item={...record,mode:2,score:'1–2',games:[record.games[0],record.games[0],record.games[0]],hands:[record.hands[0],record.hands[0],record.hands[0]]}
 historyRows.unshift(item)
 render()
 }''')
 click('report-open:0');shot('match-report-series')
 assert page.locator('.mr-item').count()==3
 click('report-filter:2')
 assert page.locator('.mr-item').count()==1
 assert 'GAME 3' in page.locator('.mr-item').inner_text().upper()
 assert not errors,errors
 print('Lesson details, answer preservation, full report, replay, alternate branch, practice link and multi-game filtering passed')
finally:browser.close()
