from check import *
page.set_default_timeout(4000)
def click(action):
 page.locator(f'[data-a="{action}"]:visible').first.click()
def fit(name,w=1400,h=900):
 snap(name,w,h)
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),name
 assert not errors,errors
try:
 page.wait_for_timeout(1000)
 fit('v2-home')
 click('tab:Learn')
 fit('v2-learn')
 click('academy-pick:Learn:3')
 click('academy-grade:Learn')
 assert page.evaluate('Academy.stats().xp')==10
 fit('v2-lesson',390,844)
 click('tab:Train')
 fit('v2-train',1280,820)
 click('academy-hint:Train')
 click('tab:History')
 fit('v2-analyze')
 click('replay-example')
 click('replay-fork')
 click('replay-play:0');click('replay-play:0');click('replay-end')
 fit('v2-branch')
 fit('v2-branch-mobile',390,844)
 click('replay-back')
 click('academy-recommend')
 assert page.evaluate('tab')=='Train'
 click('tab:Compete')
 fit('v2-competition',1280,800)
 click('tournament')
 page.fill('#tourNames','Ada\nMira\nCory\nLin\nTeal')
 click('tour-create')
 fit('v2-swiss',390,844)
 click('tab:Compete')
 click('arena-start')
 click('arena-reveal')
 click('arena-card:0');click('arena-play:0')
 fit('v2-duel',1366,800)
 click('arena-end')
 assert page.locator('[data-a="arena-reveal"]').count()==1
 click('arena-park')
 click('tab:Practice')
 click('settings')
 page.select_option('#guidance','Guided')
 page.select_option('#fx-palette','moon')
 click('apply')
 click('keep');click('continue')
 assert page.locator('.coach-note').count()==1
 click('hand:0');click('play:0');click('end')
 click('concede');click('confirm')
 click('replay-focus:0:0')
 assert page.locator('[data-a="replay-fork"]').count()==1
 assert not errors,errors
 click('replay-share')
 page.fill('#stepNote','Hold for turn two?')
 link=page.input_value('#reviewLink')
 assert '#review=' in link
 shared=browser.new_page()
 shared.goto((root/'dist/index.html').resolve().as_uri()+'#review='+link.split('#review=')[1])
 assert 'Hold for turn two?' in shared.locator('.rp-aside').inner_text()
 assert shared.evaluate('historyRows.length')==0
 shared.close()
 print('V2 and replay sharing flows passed')
finally:browser.close()
