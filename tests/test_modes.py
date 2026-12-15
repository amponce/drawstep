from check import *
page.set_default_timeout(3500)
def click(name):
 page.locator('[data-a="'+name+'"]:visible').first.click()
def lobby():
 assert page.evaluate("s.mode===null && s.phase==='lobby'")
 assert page.locator('.mode.selected').count()==0
 assert page.locator('.mode[aria-pressed=false]').count()==3
try:
 click('mode:0')
 lobby()
 page.reload()
 lobby()
 snap('mode-lobby',1440,900)
 snap('mode-lobby-mobile',390,844)
 click('mode:1')
 click('apply')
 assert page.locator('.mode.selected').inner_text()=='Playtest'
 assert 'Play with 7' in page.locator('[data-a="keep"]').inner_text()
 click('mode:1')
 lobby()
 click('mode:0')
 click('apply')
 click('play-hand')
 assert page.evaluate("s.phase==='battle' && s.mode===1 && s.race.hand.length===7")
 click('modes')
 click('close')
 assert page.evaluate("s.phase==='battle'")
 click('modes');click('confirm')
 lobby()
 click('mode:2');click('apply')
 click('mode:2');click('confirm')
 lobby()
 click('mode:1');click('direct')
 assert page.evaluate("s.phase==='battle' && s.mode===1")
 click('tab:Learn')
 click('academy-pick:Learn:3');click('academy-grade:Learn')
 assert '10 XP' in page.locator('.xp-badge').inner_text()
 click('xp')
 snap('xp-mobile',390,844)
 assert '10 / 400' in page.locator('#panel').inner_text()
 click('xp-train');assert page.evaluate("tab==='Train'")
 page.reload();assert '10 XP' in page.locator('.xp-badge').inner_text()
 for width in (320,375,390,770,821,900,980,1041,1199,1281,1440):
  page.set_viewport_size({'width':width,'height':800})
  assert page.evaluate('''()=>{
    const nav=document.querySelector('nav').getBoundingClientRect()
    const tools=document.querySelector('.tools').getBoundingClientRect()
    const logo=document.querySelector('.brand').getBoundingClientRect()
    return (nav.top>=tools.bottom||nav.right<=tools.left&&nav.left>=logo.right)&&document.documentElement.scrollWidth<=innerWidth
  }'''),width
 assert not errors,errors
 print('Mode selection, persistence and direct play passed.')
finally:browser.close()
