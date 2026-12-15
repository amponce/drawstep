from check import *
url=os.getenv('DUEL_URL','http://127.0.0.1:8080/')
second=browser.new_page(viewport={'width':390,'height':844})
second.on('pageerror',lambda e:errors.append(str(e)))
def click(p,action):
 p.locator(f'[data-a="{action}"]:visible').first.click(timeout=15000)
def wait(p,condition):
 p.wait_for_function(condition,timeout=30000)
def profile(p,name):
 p.fill('[data-arena="a"]',name)
def match(p):
 wait(p,"Online.state?.status==='playing'&&!Online.busy")
 assert p.evaluate('!Online.state.view.players[1-Online.state.seat].hand')
try:
 page.goto(url+'#compete')
 profile(page,'North')
 click(page,'arena-host')
 wait(page,"Online.state?.status==='waiting'")
 link=page.input_value('input[readonly]')
 second.goto(link)
 profile(second,'South')
 click(second,'arena-join')
 for p in [page,second]:match(p)
 active=page.evaluate('Online.state.view.actor')
 a,b=[page,second][active], [page,second][1-active]
 click(a,'arena-card:0');click(a,'arena-play:0')
 for p in [a,b]:wait(p,'Online.state.view.version===1 && !Online.busy')
 click(a,'arena-end')
 for p in [a,b]:wait(p,'Online.state.view.version===2 && !Online.busy')
 assert b.evaluate('Online.state.view.actor===Online.state.seat')
 a.reload()
 match(a)
 click(b,'arena-concede');click(b,'confirm')
 for p in [a,b]:
  wait(p,"Online.state?.status==='done'")
  click(p,'arena-leave')
  wait(p,'!Online.state&&!Online.busy')
 print('Two-player private match, turn transfer, hand privacy, reload and result passed')
 if '127.0.0.1' in url:
  for p in [page,second]:
   click(p,'arena-mode:rank');click(p,'arena-rank')
  for p in [page,second]:match(p)
  click(page,'arena-concede');click(page,'confirm')
  wait(second,"Online.state.status==='done'")
  assert second.evaluate('Online.profile.rating===1212')
  print('Local two-player ranked match passed')
 assert not errors,errors
finally:browser.close()
