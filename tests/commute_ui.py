"""Real keyboard / touch input through the game entry point and browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parent.parent
def chk(label,cond):assert cond,label;print('PASS',label,flush=True)
def launch(p,diff=1,total=None):
    p.goto((root/'dist/index.html').as_uri())
    p.wait_for_function("OM.ui.pending?.type==='choose'")
    args={'diff':diff,'leaveT':450}
    if total is not None:args['total']=total
    p.evaluate("(params)=>{window.lastCommute=null;OM.ui.runGame('bus',params,{title:'Commute test',body:''}).then(r=>window.lastCommute=r)}",args)
    p.click('#g-start')
    p.wait_for_function("OM.debug.bus?.obstacles?.length>0")
def result(p):
    p.wait_for_selector('.banner',timeout=45000)
    r=p.evaluate('OM.ui.pending.result');p.click('#g-done');return r
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    p=b.new_page(viewport={'width':1280,'height':800})
    errors=[];p.on('pageerror',lambda x:errors.append(str(x)))
    launch(p);p.add_script_tag(path=str(root/'tests/commute_routes.js'))
    p.screenshot(path=str(root/'tests/shots/commute-start.png'))
    # A test-only planner chooses inputs via the same collision engine; all
    # movement is then performed using real browser key presses, no teleporting.
    held=set();shots=set()
    for _ in range(200):
        s=p.evaluate('({t:OM.debug.bus.t,z:OM.debug.bus.z,hits:OM.debug.bus.hits,over:OM.debug.bus.over})')
        if s['over']:break
        if 26<s['z']<42 and 'bridge' not in shots:
            p.screenshot(path=str(root/'tests/shots/commute-bridge.png'));shots.add('bridge')
        if 49<s['z']<54 and 'crossing' not in shots:
            p.screenshot(path=str(root/'tests/shots/commute-crossing.png'));shots.add('crossing')
        a=p.evaluate("CommuteQA.plan(OM.debug.bus,OM.busLogic,5,12,.17)")
        des=set()
        if a[0]>0:des.add('ArrowRight')
        if a[0]<0:des.add('ArrowLeft')
        if a[1]>0:des.add('ArrowUp')
        for k in held-des:p.keyboard.up(k)
        for k in des-held:p.keyboard.down(k)
        held=des
        if a[2]:p.keyboard.press('Space')
        p.wait_for_timeout(130)
    for k in held:p.keyboard.up(k)
    r=result(p)
    chk('keyboard route catches bus',r['success'])
    chk('bridge and crossing rendered',{'bridge','crossing'}<=shots)
    launch(p,2,3);r=result(p);chk('standing still misses bus',not r['success'])
    m=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    m.goto((root/'dist/index.html').as_uri());m.wait_for_function("OM.ui.pending?.type==='choose'");m.locator('#dlg .opt').nth(1).tap();m.get_by_text('逼巴士',exact=False).first.tap();m.tap('#g-start');m.wait_for_function('OM.debug.bus?.obstacles?.length>0');m.screenshot(path=str(root/'tests/shots/commute-mobile.png'))
    pad=m.locator('.bpad').bounding_box();jump=m.locator('.bjump').bounding_box();client=m.context.new_cdp_session(m)
    points=[{'x':pad['x']+pad['width']*.5,'y':pad['y']+pad['height']*.1,'id':1},{'x':jump['x']+jump['width']/2,'y':jump['y']+jump['height']/2,'id':2}]
    client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points})
    m.wait_for_function('OM.debug.bus.z>3 && OM.debug.bus.jumps===1')
    client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    chk('simultaneous touch movement and jump works',m.evaluate('OM.debug.bus.hits===0'))
    m.tap('#hud-menu');t=m.evaluate('OM.debug.bus.t');m.wait_for_timeout(200);chk('pause freezes commute timer',m.evaluate('OM.debug.bus.t')==t)
    m.tap('#menu button');m.tap('#g-retry');chk('retry resets new route',m.evaluate('OM.debug.bus.z===0&&OM.debug.bus.hits===0'))
    m.tap('#g-quit');chk('quit misses bus',not result(m)['success'])
    chk('no browser JS errors',not errors)
    b.close()
