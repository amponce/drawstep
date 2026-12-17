from check import *

page.set_default_timeout(6000)
if os.getenv('MANA_URL'):
 page.goto(os.environ['MANA_URL'])
def click(action):
 page.locator('[data-a="'+action+'"]:visible').last.click()
def capture(name,w=1440,h=900):
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(650)
 page.screenshot(path=screens/(name+'.png'))
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && (!panel.open||panel.scrollWidth<=panel.clientWidth+1)'),name
 assert not errors,errors
def verify_hand():
 assert page.evaluate('''Array.from(document.querySelectorAll('.hand .card')).every(c=>{
   const cost=c.querySelector('.cost'), rail=c.querySelector('.aura-rail,.selectNum')
   const fits=Array.from(c.querySelectorAll('.mc-pip')).every(p=>p.offsetWidth>5&&p.getBoundingClientRect().right<=c.getBoundingClientRect().right+1)
   return fits&&(!cost||!rail||cost.offsetLeft>rail.offsetLeft+rail.offsetWidth)
 })''')

try:
 page.wait_for_selector('.hand .card')
 page.wait_for_timeout(950)
 assert page.locator('.hand .cost .mc-R').count()==2
 assert page.locator('.hand .mc-land .mc-R').count()==2
 assert page.locator('.hand .mc-land .mc-G').count()==2
 assert page.locator('[data-a="inspect:5"] .cost .mc-strip').get_attribute('aria-label')=='2 generic + 1 green'
 capture('mana-open')
 verify_hand()
 capture('mana-small',390,844)
 verify_hand()
 click('inspect:5')
 assert '2 generic + 1 green' in page.locator('#panel').inner_text()
 capture('mana-inspect',390,844)
 click('close')
 click('inspect:6')
 assert 'red or green' in page.locator('.mc-detail').inner_text()
 click('close')
 click('help')
 assert page.locator('.mc-guide .mc-pip').count()==6
 click('close')
 page.evaluate("""()=>{
   const d=Decks.parse("1 Progenitus\\n1 Doomsday Excruciator\\n1 Karn, Gilded Guardian\\n1 Cease // Desist\\n1 Ajani's Anguish\\n1 Asinine Antics\\n1 Wastes")
   enrich(d);s.hand=d.main;render()
 }""")
 assert page.locator('.hand .card').count()==7
 assert page.locator('.hand .mc-hybrid').count()==8
 assert page.locator('.hand .mc-C').count()==1
 capture('mana-import')
 verify_hand()
 capture('mana-import-small',375,812)
 verify_hand()
 click('inspect:3')
 capture('mana-split',375,812)
 click('close')
 page.evaluate("location.hash='#cast'")
 page.wait_for_selector('.ac-key .mc-R')
 assert page.locator('.ac-key .mc-G').count()==1
 capture('mana-lesson',375,812)
 click('academy-details:Learn:1')
 assert '1 generic + 1 red' in page.locator('#panel').inner_text()
 capture('mana-payment',375,812)
 print('Mana symbols, sources, hybrid and split cards, card details and the casting lesson passed')
finally:
 browser.close()
