"""Exercise real save, merge, sign-out, replay and account isolation in separate contexts."""
from check import *
import secrets
base=os.getenv('LIBRARY_URL','http://127.0.0.1:8080/')
phone=browser.new_page(viewport={'width':390,'height':844})
phone.on('pageerror',lambda e:errors.append(str(e)))
name='Lib_'+secrets.token_hex(6)
password=secrets.token_hex(16)
def click(p,key):
 p.locator('[data-a="'+key+'"]:visible').last.click()
def wait(p,expression):
 p.wait_for_function(expression)
def synced(p):
 wait(p,"Account.status==='Synced' && !Account.busy && !Library.pending()")
def save_deck(p,title,edit=False):
 click(p,'tab:My decks')
 click(p,'edit:3' if edit else 'import')
 p.fill('#deckName',title)
 if not edit:p.fill('#deckList','Deck\n24 Forest\n24 Mountain\n4 Sparkfox\n4 Emberclaw\n4 Cinder Burst\n\nSideboard\n4 Briar Snare')
 click(p,'profiles')
 click(p,'saveDeck')
def credentials(p,signup=False,copy=False):
 click(p,'profile')
 if signup:click(p,'profile-register')
 p.fill('#profileUsername',name);p.fill('#profilePassword',password)
 if copy:p.check('#profileCopyLibrary')
 p.locator('#playerForm button[type=submit]').click()
 if signup:
  p.wait_for_selector('#profileRecovery');click(p,'profile-done')
 p.wait_for_selector('[data-a="profile-edit"]')
 synced(p)
 click(p,'close')
def sync(p):
 click(p,'profile')
 click(p,'profile-sync')
 wait(p,"document.querySelector('#profileMessage')?.innerText==='Sync complete.'")
 click(p,'close')
def note(p,text):
 click(p,'tab:History')
 click(p,'detail:0')
 p.fill('#notes',text)
 click(p,'saveNote:0')
def shot(p,n):
 p.wait_for_timeout(300);p.screenshot(path=screens/(n+'.png'))
def delete():
 phone.context.set_offline(False)
 for p in [page,phone]:
  if p.evaluate('Account.user?.username')==name.lower():
   p.evaluate('password=>Account.run("delete",{password})',password)
   return
try:
 for p in [page,phone]:
  p.set_default_timeout(18000)
  p.goto(base)
  p.wait_for_selector('.player-entry')
 save_deck(page,'Guest only')
 credentials(page,True)
 assert page.evaluate('lists.length===3 && historyRows.length===0')
 save_deck(page,'Test <Forest>');synced(page)
 click(page,'select:3');click(page,'play-hand')
 click(page,'concede');click(page,'confirm')
 note(page,'Keep three lands <private>');synced(page)
 assert page.evaluate("historyRows[0].games[0].replay.moves.at(-1)[0]==='concede'")
 credentials(phone)
 click(phone,'tab:My decks')
 wait(phone,"lists[3]?.name==='Test <Forest>' && lists[3].side[0].qty===4")
 shot(phone,'library-decks')
 click(phone,'tab:History')
 click(phone,'detail:0')
 assert phone.input_value('#notes')=='Keep three lands <private>'
 phone.fill('#notes','Phone edit')
 click(phone,'saveNote:0');synced(phone)
 click(phone,'replay-open:0:0')
 click(phone,'replay-fork')
 assert phone.locator('.rp-comp').count()==1
 save_deck(phone,'Phone revision',True);synced(phone)
 sync(page)
 assert page.evaluate("lists.length===4&&lists[3].name==='Phone revision' && historyRows.length===1&&historyRows[0].note==='Phone edit'")
 print('Guest separation, custom deck, sideboard, replay branch, notes and deck edits synced.')
 if '127.0.0.1' in base:
  phone.context.set_offline(True)
  note(phone,'Offline phone')
  save_deck(phone,'Offline deck',True)
  wait(phone,"Account.status.includes('pending')")
  note(page,'Laptop note');save_deck(page,'Laptop deck',True);synced(page)
  phone.context.set_offline(False);synced(phone);sync(page)
  assert page.evaluate("lists.length===5 && lists.some(d=>d.name==='Offline deck (conflict)') && lists.some(d=>d.name==='Laptop deck')")
  assert page.evaluate("historyRows.length===1 && historyRows[0].note==='Offline phone' && historyRows[0]._variants.includes('Laptop note')")
  click(page,'tab:History');click(page,'detail:0')
  assert 'Other saved note version' in page.locator('#panel').inner_text()
  click(page,'close')
  print('Concurrent offline edits retained both deck versions and both notes.')
 click(page,'profile');click(page,'profile-library')
 shot(page,'library-copy')
 click(page,'profile-confirm-library')
 wait(page,"document.querySelector('#profileMessage')?.innerText==='Browser saves copied.'")
 count=page.evaluate("lists.length")
 click(page,'profile-library');click(page,'profile-confirm-library')
 wait(page,"document.querySelector('#profileMessage')?.innerText==='Browser saves copied.'")
 assert page.evaluate("lists.length") == count
 shot(page,'library-profile')
 click(page,'profile-logout')
 wait(page,'!Account.user')
 assert page.evaluate("lists.length===4 && lists[3].name==='Guest only' && !historyRows.length")
 assert page.locator('.rp-player').count()==0
 sync(phone)
 assert phone.evaluate("lists.some(d=>d.name==='Guest only')")
 phone.reload()
 wait(phone,"Account.user && !Account.restoring")
 synced(phone)
 assert phone.evaluate('lists.length')==count
 assert phone.evaluate('historyRows.length===1')
 print('Repeat-safe import, signed-out isolation, and reload passed.')
 if '127.0.0.1' in base:
  click(phone,'tab:History')
  click(phone,'replay-open:0:0')
  click(phone,'replay-share')
  link=phone.input_value('#reviewLink')
  assert '#review=' in link
  phone.goto(link);phone.reload()
  wait(phone,'Account.user && !Account.restoring');synced(phone)
  assert 'Shared game' in phone.locator('#app').inner_text()
  phone.context.set_offline(True)
  click(phone,'tab:Practice');click(phone,'keep')
  note(phone,'Offline draft after game')
  wait(phone,"Account.status.includes('pending')")
  phone.evaluate('''()=>{
   const entries=Object.entries(localStorage).filter(([k])=>k.startsWith('drawstep.library-pending:'))
   for(const [k] of entries)localStorage.removeItem(k)
   for(const [k,v] of entries.reverse())localStorage.setItem(k,v)
  }''')
  phone.context.set_offline(False)
  phone.goto(base);phone.reload()
  wait(phone,'Account.user && !Account.restoring');synced(phone)
  assert phone.evaluate("historyRows[0].note==='Offline draft after game'")
  phone.evaluate('''()=>{
   Library.change('deck',Decks.parse('251 Forest','Oversized'))
   Library.change('deck',Decks.parse('60 Mountain','Still valid'))
  }''')
  wait(phone,"Account.status.includes('Device only')")
  credentials(page)
  assert page.evaluate("lists.some(d=>d.name==='Still valid') && !lists.some(d=>d.name==='Oversized')")
  click(phone,'profile');click(phone,'profile-logout');wait(phone,'!Account.user')
  print('Shared link, pending writes after reload, isolated validation and sign-out passed.')
 assert not errors,errors
finally:
 try:delete()
 finally:browser.close()
