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
 for p in [a,b]:
  p.evaluate('''() => {
   window.seenCasts=[]
   new MutationObserver(rows=>{
    for(const row of rows) for(const node of row.addedNodes)
     if(node.classList?.contains('cast-card')) seenCasts.push(node.dataset.kind)
   }).observe(document.body,{subtree:true,childList:true})
  }''')
 click(a,'arena-card:0');click(a,'arena-play:0')
 for p in [a,b]:wait(p,'Online.state.view.version===1 && !Online.busy')
 for p in [a,b]:
  wait(p,"seenCasts.includes('land')")
  assert p.locator('.played-land').count()==1
 click(a,'arena-end')
 for p in [a,b]:wait(p,'Online.state.view.version===2 && !Online.busy')
 assert b.evaluate('Online.state.view.actor===Online.state.seat')
 a.reload()
 match(a)
 for p in (a,b):
  p.evaluate('''() => {
   window.seenHits=[]
   new MutationObserver(rows=>{
    for(const row of rows) for(const node of row.addedNodes)
     if(node.matches?.('.fight-life,.fight-shield,.fight-avatar')) seenHits.push(node.className)
   }).observe(document.body,{subtree:true,childList:true})
  }''')
 def submit_move(p,action):
  v=p.evaluate('Online.state.view.version')
  click(p,action)
  wait(p,'Online.state.view.version>'+str(v)+'&&!Online.busy')
 def play(p,index):
  click(p,'arena-card:'+str(index))
  submit_move(p,'arena-play:'+str(index))
 def end(p,other):
  submit_move(p,'arena-end')
  wait(other,'Online.state.view.actor===Online.state.seat && !Online.busy')
 play(b,0)
 end(b,a)
 play(a,0)
 play(a,1) # the opening creature costs at most two
 end(a,b)
 play(b,0)
 end(b,a)
 click(a,'arena-attack:0')
 wait(a,"document.querySelector('.fight-plan .route')")
 end(a,b)
 for p in [a,b]:
  wait(p,"seenHits.includes('fight-life')")
  assert p.evaluate('Online.state.view.lastCombat.hits[0].damage')>0
 play(b,1)
 end(b,a)
 click(a,'arena-attack:0')
 end(a,b)
 click(b,'arena-block:0');click(b,'arena-target:0')
 submit_move(b,'arena-blocks')
 for p in (a,b):
  wait(p,"seenHits.includes('fight-shield')")
  assert p.evaluate('Online.state.view.lastCombat.hits[0].damage')==0
  click(p,'combat-info')
  assert 'Blocked by' in p.locator('#panel').inner_text()
  click(p,'close')
 print('Both players saw direct damage and a confirmed block.')
 click(b,'arena-concede');click(b,'confirm')
 for p in [a,b]:
  wait(p,"Online.state?.status==='done'")
  assert p.locator('.duel-score.won').count()==1
  assert '(you)' in p.locator('.duel-scores').inner_text()
  if p==a:p.screenshot(path=screens/'result-duel.png')
  assert p.evaluate('Online.state.view.review.seat===Online.state.seat')
  click(p,'report-duel')
  assert p.locator('.mr-overview').count()==1
  assert p.evaluate('historyRows[0].mode===3')
  if p==a:p.screenshot(path=screens/'duel-report.png')
  click(p,'tab:Compete')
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
