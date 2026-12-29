from playwright.sync_api import sync_playwright
import time, os
with sync_playwright() as p:
 b=p.chromium.launch(headless=True, **({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
 page=b.new_page(viewport={"width":1440,"height":1000},color_scheme="light")
 errors=[]
 urls=[]
 page.on("request",lambda r:urls.append(r.url))
 page.on("pageerror",lambda e: errors.append(str(e)))
 page.on("console",lambda msg: errors.append(msg.text) if msg.type=="error" else None)
 t=time.perf_counter();page.goto("http://127.0.0.1:3000",wait_until="networkidle");print("Local page load including networkidle:",round((time.perf_counter()-t)*1000),"ms")
 assert page.get_by_role("region",name="Study quotes").is_visible()
 
 import json
 from pathlib import Path
 manifest=Path('.next/react-loadable-manifest.json')
 if manifest.exists():
  lazy=[f for k,v in json.loads(manifest.read_text()).items() if 'Panels.tsx' in k or 'pdfjs-dist' in k for f in v['files']]
  assert not any(f in u for u in urls for f in lazy+['edu-pdf.worker']),urls
  print("PASS no panel or PDF worker on home",sum(Path('.next/'+url.split('/_next/')[1].split('?')[0]).stat().st_size for url in set(urls) if url.endswith('.css') and '/_next/' in url),'CSS bytes')
 quote=page.locator(".thought-space h1")
 initial=quote.inner_text()
 page.wait_for_function("s=>document.querySelector('.thought-space h1').innerText!==s",arg=initial,timeout=12000)
 assert not page.locator('.pause-quote').count()
 assert page.evaluate("""()=>getComputedStyle(document.querySelector('.thought-space h1 span:last-child')).opacity==='0'""")
 page.wait_for_function("""()=>getComputedStyle(document.querySelector('.thought-space h1 span:last-child')).opacity==='1'""")
 page.get_by_role("button",name="Previous quote").click()
 assert quote.inner_text()==initial
 page.get_by_role("button",name="Next quote").click()
 assert quote.inner_text()!=initial
 for w in [320,360,390,430,768,1280,1440]:
  page.set_viewport_size({"width":w,"height":900})
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
  assert page.evaluate("document.querySelector('.slide-controls').scrollWidth <= document.querySelector('.slide-controls').clientWidth"),w
 print("PASS responsive quotes and controls")
 page.get_by_role("button",name="Toggle light and dark mode").click()
 assert page.locator("html").get_attribute("data-theme")=="dark"
 page.reload(wait_until="networkidle");assert page.locator("html").get_attribute("data-theme")=="dark"
 
 page.get_by_role("link",name="Grid view").click();page.wait_for_url("**/explore?view=grid")
 page.get_by_role("link",name="List view").click();page.wait_for_url("**/explore?view=list")
 assert "view=list" in page.url
 page.get_by_role("link",name="Sign in",exact=True).click();page.wait_for_url("**/login")
 page.get_by_role("heading",name="Welcome back").wait_for(state="visible",timeout=5000)
 
 page.goto("http://127.0.0.1:3000/upload");page.wait_for_url("**/login?next=*",timeout=7000)
 print("PASS desktop theme persistence, grid/list routes, sign-in and protected upload redirect")
 mobile=b.new_page(viewport={"width":390,"height":844},is_mobile=True,device_scale_factor=1,has_touch=True)
 mobile.on("pageerror",lambda e: errors.append(str(e)))
 mobile.goto("http://127.0.0.1:3000",wait_until="networkidle")
 
 assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
 mobile.get_by_role("button",name="Open menu").click()
 assert mobile.get_by_role("link",name="Explore resources",exact=True).is_visible()
 mobile.get_by_role("link",name="Explore resources",exact=True).click();mobile.wait_for_url("**/explore")
 assert "/explore" in mobile.url
 print("PASS mobile navigation and no horizontal overflow")
 print("Browser errors:",errors)
 assert not errors
 page.goto('http://127.0.0.1:3000/contact')
 page.get_by_role('button',name='Submit message').wait_for(timeout=8000)
 print('PASS lazy contact panel')
 b.close()
