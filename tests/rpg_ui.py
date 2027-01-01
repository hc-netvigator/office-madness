"""Exercise the actual web entry point with a disposable Chrome profile."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
BASE=Path(__file__).resolve().parent.parent
SHOTS=BASE/'tests'/'shots'
SHOTS.mkdir(exist_ok=True)
def check(label,cond):
    if not cond: raise AssertionError(label)
    print('PASS',label)
def advance(p,predicate):
    for _ in range(240):
        if p.evaluate(predicate):return
        done=p.evaluate("""()=>{const q=OM.ui.pending;if(!q)return false;
          if(q.type==='choose'){let i=q.opts.findIndex(o=>['new','work','game','yes','ok','sleep','may','hold','proof','play'].includes(o.value)&&!o.disabled);return OM.ui.answer(i<0?q.opts.findIndex(o=>!o.disabled):i)}
          if(q.type==='playing')throw Error('unexpected actual mini-game');
          return OM.ui.answer();}""")
        if not done:p.wait_for_timeout(30)
    raise RuntimeError('Could not reach '+predicate)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    ctx=b.new_context(viewport={'width':1280,'height':800},device_scale_factor=1)
    p=ctx.new_page();p.set_default_timeout(8000)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((BASE/'dist/index.html').as_uri())
    p.wait_for_function("window.OM?.ui?.pending?.type==='choose'")
    p.evaluate("""()=>{for(const id in OM.games)OM.test.forced[id]=Array(60).fill({success:true,perf:1,trust:2,extra:0,outcome:'success',bitten:false,wakeDelay:0,escaped:true})}""")
    work="OM.ui.pending?.prompt?.includes('點用呢段時間')"
    advance(p,work)
    p.wait_for_function("!OM.world.busy")
    p.screenshot(path=str(SHOTS/'cheri-rpg-office-desktop.png'))
    check('desktop wide field and dialogue side-by-side',p.locator('#stage').bounding_box()['x']<p.locator('#dlg').bounding_box()['x'])
    initial=p.evaluate("({x:OM.world.actors.me.x,t:OM.main.state.t})")
    p.keyboard.press('i');p.wait_for_selector('.rpg-status')
    check('status shows eleven actual attributes',p.locator('.attribute').count()==11)
    check('status lists quests, relations, sleep, money and XP',all(x in p.inner_text('.rpg-status') for x in ['SLEEP','CASH','XP','QUESTS','CAREER']))
    p.locator('.status-close').click()
    check('status pauses and preserves game clock',p.evaluate('OM.main.state.t')==initial['t'])
    p.keyboard.press('d');p.wait_for_function("x=>OM.world.actors.me.x>x+4",arg=initial['x'])
    check('WASD physically moves hero without advancing office time',p.evaluate('OM.main.state.t')==initial['t'])
    check('nearest desk action available',p.evaluate("OM.world.nearest()?.name==='電腦'"))
    p.keyboard.press('e')
    p.wait_for_function("OM.ui.pending?.prompt?.startsWith('做「')")
    p.locator('#dlg .opt').filter(has_text='專注衝刺').click()
    p.wait_for_function("OM.main.state.t>"+str(initial['t']))
    check('focus sprint uses at most 45 minutes',p.evaluate('OM.main.state.t')-initial['t']<=45)
    check('successful work awards real XP',p.evaluate('OM.main.state.rpg.xp')>=12)
    advance(p,work)
    p.wait_for_function("!OM.world.busy")
    before=p.evaluate("({t:OM.main.state.t,energy:OM.main.state.energy})")
    p.locator('[data-place=pantry]').click()
    p.wait_for_function("OM.ui.pending?.prompt?.includes('小休一次')")
    p.screenshot(path=str(SHOTS/'cheri-rpg-pantry.png'))
    check('walking to pantry changes scene',p.evaluate("document.querySelector('#scene').dataset.name==='pantry'"))
    p.locator('[data-place=water]').click()
    p.wait_for_function("OM.ui.pending?.prompt?.includes('點用呢段時間')")
    check('water costs ten minutes and restores energy',p.evaluate('OM.main.state.t')==before['t']+10 and p.evaluate('OM.main.state.energy')==min(100,before['energy']+8))
    check('pantry break cannot repeat same day',p.locator('[data-place=pantry]').count()==0)
    p.evaluate("OM.rpg.award(OM.main.state,'qa:level',100-OM.main.state.rpg.xp%100)")
    p.keyboard.press('i');p.wait_for_selector('.rpg-status')
    check('earned level grants points',p.evaluate('OM.rpg.points(OM.main.state)')>=2)
    skill=p.evaluate("({n:OM.rpg.value(OM.main.state,'focus'),pts:OM.rpg.points(OM.main.state),eff:OM.rpg.workMultiplier(OM.main.state)})")
    p.locator('[data-skill=focus]').click()
    check('visible training button increases focus by five',p.evaluate("OM.rpg.value(OM.main.state,'focus')")==skill['n']+5)
    check('training consumes one point and improves work efficiency',p.evaluate('OM.rpg.points(OM.main.state)')==skill['pts']-1 and p.evaluate('OM.rpg.workMultiplier(OM.main.state)')>skill['eff'])
    p.screenshot(path=str(SHOTS/'cheri-rpg-status-desktop.png'))
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(150)
    check('mobile status fits width',p.evaluate("document.querySelector('.rpg-status').scrollWidth<=document.querySelector('.rpg-status').clientWidth+1"))
    p.screenshot(path=str(SHOTS/'cheri-rpg-status-mobile.png'))
    p.locator('.status-close').click()
    p.wait_for_function("getComputedStyle(document.querySelector('.dpad')).display!=='none'")
    y=p.evaluate('OM.world.actors.me.y')
    p.locator('[data-move=down]').click();p.wait_for_function("y=>OM.world.actors.me.y>y+3",arg=y)
    p.screenshot(path=str(SHOTS/'cheri-rpg-office-mobile.png'))
    check('mobile direction buttons move hero',p.evaluate('OM.world.actors.me.y')>y)
    check('no JS runtime errors',not errors)
    b.close()
    print('All RPG browser checks passed.')
