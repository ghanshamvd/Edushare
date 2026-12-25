from playwright.sync_api import sync_playwright
import time, os
with sync_playwright() as p:
 b=p.chromium.launch(headless=True, **({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
 page=b.new_page(viewport={"width":1440,"height":1000},color_scheme="light")
 errors=[]
 page.on("pageerror",lambda e: errors.append(str(e)))
 page.on("console",lambda msg: errors.append(msg.text) if msg.type=="error" else None)
 t=time.perf_counter();page.goto("http://127.0.0.1:3000",wait_until="networkidle");print("Local page load including networkidle:",round((time.perf_counter()-t)*1000),"ms")
 assert page.get_by_role("heading",name="Knowledge worth sharing.").is_visible()
 
 page.get_by_role("button",name="Toggle light and dark mode").click()
 assert page.locator("html").get_attribute("data-theme")=="dark"
 page.reload(wait_until="networkidle");assert page.locator("html").get_attribute("data-theme")=="dark"
 
 page.get_by_role("link",name="Grid view").click();page.wait_for_url("**/explore?view=grid")
 page.get_by_role("link",name="List view").click();page.wait_for_url("**/explore?view=list")
 assert "view=list" in page.url
 page.get_by_role("link",name="Sign in",exact=True).click();page.wait_for_url("**/login")
 assert page.get_by_role("heading",name="Welcome back").is_visible()
 
 page.goto("http://127.0.0.1:3000/upload");assert "/login" in page.url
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
 b.close()
