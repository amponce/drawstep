from playwright.sync_api import sync_playwright
from pathlib import Path
import os
p=sync_playwright().start()
root=Path(__file__).resolve().parent.parent
screens=root/'test-results'
screens.mkdir(exist_ok=True)
browser=p.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM_PATH'))
page=browser.new_page(viewport={'width':1440,'height':900})
errors=[]
page.on('pageerror',lambda e:errors.append(str(e)))
page.goto((root/'dist/index.html').resolve().as_uri())
def snap(n,w=1440,h=900):
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(260)
 page.screenshot(path=screens/(n+'.png'),full_page=True)
 print(n,page.evaluate('''[document.body.scrollWidth,document.body.scrollHeight]'''),errors)
if __name__=='__main__':
 snap('main')
 snap('mobile',390,844)
 snap('small',1280,720)
 browser.close()
