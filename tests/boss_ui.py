"""Exercise the new conversation through the actual game, not a test-only entry."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parent.parent
def check(name, cond):
    assert cond,name
    print('PASS',name,flush=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    p=b.new_page(viewport={'width':1280,'height':800})
    errors=[];p.on('pageerror',lambda x:errors.append(str(x)))
    p.goto((root/'dist/index.html').as_uri())
    p.wait_for_function("OM.ui.pending?.type==='choose'")
    p.evaluate("""()=>{for(const id in OM.games)OM.test.forced[id]=Array(60).fill({success:true,perf:1,trust:2,extra:0,outcome:'success',bitten:false,wakeDelay:0,escaped:true})}""")
    for _ in range(180):
        if p.evaluate("OM.ui.pending?.prompt?.startsWith('荒謬管理令')"): break
        p.evaluate("""()=>{const q=OM.ui.pending;if(!q)return false;if(q.type==='choose')return OM.ui.answer(q.opts.findIndex(o=>!o.disabled));return OM.ui.answer()}""")
        p.wait_for_timeout(15)
    p.wait_for_function("OM.ui.pending?.prompt?.startsWith('荒謬管理令')")
    p.wait_for_function('!OM.world.busy')
    p.locator('#dlg .opt').first.wait_for(state='visible')
    check('paperless-office directive appears during normal Day 1 play', '無紙化' in p.inner_text('#dlg'))
    check('three distinct options with gated communication skill', p.locator('#dlg .opt').count()==3 and p.locator('#dlg .opt').nth(2).is_disabled())
    p.wait_for_function('!OM.world.busy')
    p.screenshot(path=str(root/'tests/shots/boss-decision.png'))
    before=p.evaluate('({t:OM.main.state.t,trust:OM.main.state.trust,en:OM.main.state.energy})')
    p.locator('#dlg .opt').nth(1).click()
    p.wait_for_function("OM.main.state.boss.history.length===1")
    after=p.evaluate('({t:OM.main.state.t,trust:OM.main.state.trust,en:OM.main.state.energy})')
    check('compliance wastes 25 minutes and reduces energy for boss approval',after['t']==before['t']+25 and after['trust']==min(100,before['trust']+3) and after['en']==before['en']-3)
    p.keyboard.press('i');p.wait_for_selector('.rpg-status')
    check('character Status records actual cost','25 分鐘' in p.locator('.rpg-status').inner_text())
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(100)
    check('mobile status fits',p.evaluate("document.querySelector('.rpg-status').scrollWidth<=document.querySelector('.rpg-status').clientWidth+1"))
    p.locator('.status-close').click()
    check('no JS errors',not errors)
    b.close()
