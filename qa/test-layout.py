from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    page=b.new_page(device_scale_factor=.75)
    page.set_default_timeout(4500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((root/'index.html').as_uri())
    for w,h in [(1366,768),(1280,720),(1024,600),(390,844)]:
        page.set_viewport_size({'width':w,'height':h})
        def check():
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            for selector in ['#stage','#countdown','#cancel' if page.is_visible('#cancel') else '#arm']:
                r=page.locator(selector).bounding_box()
                assert r and r['y']>=0 and r['y']+r['height']<=h+1,(w,h,selector,r)
        check()
        if w==390:page.screenshot(path=str(root/'qa/easy-mobile.png'),full_page=True)
        if w==1366:page.screenshot(path=str(root/'qa/easy.png'))
        page.click('#demo')
        page.wait_for_function('plan?.rehearsal===true')
        check()
        page.click('#cancel')
        page.click('#proMode')
        page.reload()
        assert page.is_visible('#pickCue')
        page.click('#simpleMode')
        page.reload()
        print(w,h,'PASS')
    assert not errors,errors
    b.close()
