"""Actual standalone escape game entry, real controls, retry and save isolation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
BASE=Path(__file__).resolve().parent.parent
def check(name,b):
    assert b,name
    print('PASS',name,flush=True)
def snap(p,n):p.screenshot(path=str(BASE/'tests/shots'/('escape-arcade-'+n+'.png')))
def wait(p,expr):p.wait_for_function(expr)
def select(p,txt):p.locator('#dlg .opt').filter(has_text=txt).first.click()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    p=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
    p.set_default_timeout(10000);errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((BASE/'dist/index.html').as_uri())
    wait(p,"OM.ui.pending?.prompt==='放工大作戰'")
    # Existing career and arcade entries are private to the disposable context.
    p.evaluate("""()=>{let s=OM.core.newState();s.day=3;s.money=1234;s.t=OM.core.at(3,420);localStorage.setItem('office-madness-save-v1',JSON.stringify(s));localStorage.setItem('office-madness-arcade-v1','{"diff":1,"best":{"coffee:1":3,"escape:1":2}}')}""")
    old=p.evaluate("localStorage.getItem('office-madness-save-v1')")
    select(p,'小遊戲挑戰');wait(p,"OM.ui.pending?.prompt?.startsWith('小遊戲挑戰')")
    snap(p,'menu-before')
    check('exactly one escape and all 20 games remain',p.evaluate("OM.ui.pending.opts.filter(o=>o.value==='escape').length===1 && OM.ui.pending.opts.length===22"))
    check('escape is first featured game, explicitly named Escape the Boss',p.evaluate("OM.ui.pending.opts[1].value==='escape' && OM.ui.pending.opts[1].label.includes('Escape the Boss')"))
    check('escape visible without scrolling',p.locator('#dlg .opt').nth(1).bounding_box()['y']+p.locator('#dlg .opt').nth(1).bounding_box()['height'] <= p.locator('#dlg').bounding_box()['y']+p.locator('#dlg').bounding_box()['height'])
    check('prior score preserved', '★★☆' in p.locator('#dlg .opt').nth(1).inner_text())
    select(p,'Escape the Boss');p.wait_for_selector('#g-start')
    check('clear punchout and lift instructions','18:00' in p.locator('#overlay').inner_text() and 'Lift' in p.locator('#overlay').inner_text())
    p.click('#g-start');p.wait_for_selector('#e-clock');snap(p,'game')
    initial=p.evaluate("({x:OM.debug.escape.player.x,y:OM.debug.escape.player.y})")
    p.keyboard.down('w');p.wait_for_timeout(220);p.keyboard.up('w')
    check('real WASD moves player',p.evaluate("OM.debug.escape.player.y")<initial['y'])
    p.click('#g-quit');p.wait_for_selector('#g-done');p.click('#g-done');wait(p,"OM.ui.pending?.prompt?.startsWith('小遊戲挑戰')")
    check('quit returns directly to arcade, preserves prior score','★★☆' in p.locator('#dlg .opt').filter(has_text='Escape the Boss').first.inner_text())
    p.set_viewport_size({'width':390,'height':844});snap(p,'mobile-menu')
    check('portrait arcade first escape card fits and visible',p.evaluate("document.documentElement.scrollWidth<=innerWidth") and p.locator('#dlg .opt').nth(1).bounding_box()['y']+p.locator('#dlg .opt').nth(1).bounding_box()['height']<=p.locator('#dlg').bounding_box()['y']+p.locator('#dlg').bounding_box()['height'])
    select(p,'Escape the Boss');p.click('#g-start');p.wait_for_selector('#e-joy')
    joy=p.locator('#e-joy').bounding_box();oldY=p.evaluate('OM.debug.escape.player.y')
    p.mouse.move(joy['x']+joy['width']/2,joy['y']+joy['height']*.15);p.mouse.down();p.wait_for_timeout(250);p.mouse.up()
    check('joystick control moves player',p.evaluate('OM.debug.escape.player.y')<oldY)
    snap(p,'mobile-game');p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(200);snap(p,'landscape-game')
    check('landscape map uses available height',p.locator('#e-stage canvas').bounding_box()['height']>=220)
    check('landscape game has accessible joystick and sprint',p.locator('#e-joy').is_visible() and p.locator('#e-sprint').is_visible() and p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    p.click('#g-quit');p.click('#g-done');wait(p,"OM.ui.pending?.prompt?.startsWith('小遊戲挑戰')")
    select(p,'返主畫面');wait(p,"OM.ui.pending?.prompt==='放工大作戰'")
    check('career save byte-identical and no runtime errors',p.evaluate("localStorage.getItem('office-madness-save-v1')")==old and not errors)
    b.close()
