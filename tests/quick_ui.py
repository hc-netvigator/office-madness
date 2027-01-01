"""Verify actual first-minute route, receipts, replay and save isolation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from time import monotonic
import os
root=Path(__file__).resolve().parent.parent
url=(root/'dist/index.html').as_uri()
def check(name,b):
    assert b,name
    print('PASS',name,flush=True)
def visible(page,selector):
    page.locator(selector).first.wait_for(state='visible')
def select(page,text):
    page.locator('#dlg .opt').filter(has_text=text).first.wait_for(state='visible')
    page.locator('#dlg .opt').filter(has_text=text).first.click()
def wait_title(page):
    page.wait_for_function("OM.ui.pending?.prompt==='放工大作戰'")
def capture(page,name):
    page.screenshot(path=str(root/'tests/shots'/name))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    ctx=b.new_context(viewport={'width':1280,'height':800})
    p=ctx.new_page();p.set_default_timeout(8000);errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url);wait_title(p)
    p.evaluate("""()=>{const s=OM.core.newState();s.day=4;s.t=OM.core.at(4,420);s.money=12345;localStorage.setItem('office-madness-save-v1',JSON.stringify(s));localStorage.setItem('office-madness-arcade-v1','{"diff":1,"best":{"coffee:1":3}}')}""")
    p.reload();wait_title(p)
    original=p.evaluate("[localStorage.getItem('office-madness-save-v1'),localStorage.getItem('office-madness-arcade-v1')]")
    capture(p,'quick-title.png')
    check('title preserves career, arcade, and continue alongside quick mode',p.locator('#dlg .opt').count()==4)
    start=monotonic();select(p,'17:55 放工挑戰')
    visible(p,'#dlg .opt');p.wait_for_function("OM.ui.pending?.prompt?.includes('無紙化')")
    check('from title meaningful choice in under 15 seconds',monotonic()-start<15)
    check('starts 17:55 and three choices visible',p.locator('#hud-clock').inner_text()=='17:55' and p.locator('#dlg .opt').count()==3)
    capture(p,'quick-boss.png')
    select(p,'先問清楚');p.wait_for_function("OM.ui.pending?.prompt?.includes('季報')")
    select(p,'打卡走人');visible(p,'.qr-receipt')
    check('actual first decision result 18:00 / 15m still due',p.locator('.qr-heading strong').inner_text()=='18:00' and '15 分鐘' in p.locator('.qr-task').inner_text())
    check('results within 60 seconds under scripted user input',monotonic()-start<60)
    capture(p,'quick-result.png')
    p.click('#card-ok');select(p,'再試同一關');p.wait_for_function("OM.ui.pending?.prompt?.includes('無紙化')")
    select(p,'照印');p.wait_for_function("OM.ui.pending?.prompt?.includes('季報')")
    select(p,'留低做埋');visible(p,'.qr-receipt')
    check('second play is different: 18:35, overtime 35, completed report',p.locator('.qr-heading strong').inner_text()=='18:35' and '35 分' in p.locator('.qr-metrics').inner_text() and '季報已交' in p.locator('.qr-task').inner_text())
    capture(p,'quick-overtime.png')
    p.click('#card-ok');select(p,'挑戰另一個');p.wait_for_function("OM.ui.pending?.prompt?.includes('減少會議')")
    check('next scenario works',p.locator('#hud-clock').inner_text()=='17:55')
    p.click('#hud-menu');visible(p,'#menu .opt')
    p.locator('#menu .opt').filter(has_text='離開快玩').click()
    wait_title(p)
    check('leave quick mode: career and arcade keys byte identical',p.evaluate("[localStorage.getItem('office-madness-save-v1'),localStorage.getItem('office-madness-arcade-v1')]")==original)
    m=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    m.on('pageerror',lambda e:errors.append(str(e)));m.goto(url);wait_title(m)
    select(m,'17:55 放工挑戰');m.wait_for_function("OM.ui.pending?.prompt?.includes('無紙化')")
    capture(m,'quick-mobile.png')
    select(m,'用 QR code');m.wait_for_function("OM.ui.pending?.prompt?.includes('季報')")
    select(m,'先交進度');visible(m,'.qr-receipt')
    check('mobile receipt responsive and 18:05 outcome',m.locator('.qr-heading strong').inner_text()=='18:05' and m.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    capture(m,'quick-mobile-result.png')
    m.set_viewport_size({'width':844,'height':390});m.wait_for_timeout(200)
    check('landscape phone receipt no horizontal overflow',m.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    capture(m,'quick-landscape.png')
    m.click('#card-ok');select(m,'返主畫面');wait_title(m)
    check('new quick-only session did not create career save or arcade key',m.evaluate("localStorage.getItem('office-madness-save-v1')===null && localStorage.getItem('office-madness-arcade-v1')===null"))
    check('no browser errors',not errors)
    b.close()
