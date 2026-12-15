from check import *
page.set_default_timeout(3500)
def click(key):
 page.locator('[data-a="'+key+'"]:visible').first.click()
def digest():
 return page.evaluate("""Array.from(document.querySelectorAll('canvas.art-fx, canvas.horizon'), c=>{
 const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 let sum=0;for(let i=3;i<data.length;i+=4)sum+=data[i]
 return sum
 })""")
def check_motion():
 a=digest()
 page.wait_for_timeout(540)
 b=digest()
 assert all(x!=y and x and y for x,y in zip(a,b)),(a,b)
 print('Active layers',len(a))
try:
 page.wait_for_timeout(1300)
 snap('living')
 assert len(digest())==8,errors
 check_motion()
 click('inspect:0')
 page.wait_for_timeout(300)
 a=digest()
 page.wait_for_timeout(500)
 b=digest()
 assert a[:-1]==b[:-1] and a[-1]!=b[-1]
 snap('living-detail')
 click('close')
 page.wait_for_timeout(450)
 click('settings')
 snap('living-options',390,844)
 page.uncheck('#fx-cards');click('apply')
 assert page.locator('canvas.art-fx:visible').count()==0
 page.reload()
 page.wait_for_timeout(500)
 assert page.locator('canvas.art-fx').count()==0
 click('settings');page.check('#fx-cards');page.uncheck('#fx-sky');click('apply')
 page.wait_for_timeout(500)
 assert page.locator('canvas.horizon:visible').count()==0
 assert page.locator('canvas.art-fx:visible').count()==7
 page.emulate_media(reduced_motion='reduce')
 page.wait_for_timeout(200)
 assert page.locator('canvas:visible').count()==0
 a=digest();page.wait_for_timeout(350);assert a==digest()
 page.emulate_media(reduced_motion='no-preference')
 page.wait_for_timeout(400)
 click('settings');page.check('#fx-sky');click('apply')
 page.wait_for_timeout(660)
 snap('living-phone',390,844)
 page.set_viewport_size({'width':1440,'height':1050})
 page.evaluate("""() => {
 $('app').innerHTML='<div class="pile">'+Array.from({length:16},(_,i)=>card({name:'Study '+i,art:i,kind:'land'},3)).join('')+'</div>'
 LivingArt.sync()
 }""")
 page.wait_for_timeout(480)
 snap('all-art',1440,1050)
 check_motion()
 assert len(digest())==17
 assert not errors,errors
 print('All motion checks passed')
finally: browser.close()
