"""Actual browser interactions: career shop, mission, politics, old-save migration."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ROOT=Path(__file__).resolve().parent.parent
URL=(ROOT/'dist/index.html').as_uri()
def check(label,condition):
    assert condition,label
    print('PASS',label,flush=True)
def wait(p,expr): p.wait_for_function(expr)
def select(p,txt):
    loc=p.locator('#dlg .opt').filter(has_text=txt).first
    loc.wait_for(state='visible');loc.click()
def advance(p,predicate):
    for _ in range(320):
        if p.evaluate(predicate):return
        acted=p.evaluate("""()=>{const q=OM.ui.pending;if(!q)return false;
          if(q.type==='choose'){let i=q.opts.findIndex(o=>['new','work','game','hold','sleep','may','proof','play','ride'].includes(o.value)&&!o.disabled);
            return OM.ui.answer(i<0?q.opts.findIndex(o=>!o.disabled):i)}
          if(q.type==='playing')throw Error('unexpected actual mini-game');
          return OM.ui.answer();}""")
        if not acted:p.wait_for_timeout(35)
    raise RuntimeError('Could not reach '+predicate)
def snap(p,name):p.screenshot(path=str(ROOT/'tests/shots'/('progression-'+name+'.png')))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    ctx=b.new_context(viewport={'width':1280,'height':800},device_scale_factor=1)
    p=ctx.new_page();p.set_default_timeout(12000);errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(URL);wait(p,"OM.ui.pending?.prompt==='放工大作戰'")
    p.evaluate("""()=>{for(const id in OM.games)OM.test.forced[id]=Array(60).fill({success:true,perf:1,trust:2,extra:0,outcome:'success',bitten:false,wakeDelay:0,escaped:true})}""")
    work="OM.ui.pending?.prompt?.includes('點用呢段時間')"
    advance(p,work);wait(p,"!OM.world.busy")
    before=p.evaluate("({money:OM.main.state.money,t:OM.main.state.t,eff:OM.rpg.workMultiplier(OM.main.state),pitch:OM.progression.chance(OM.main.state,'pitch')})")
    select(p,'裝備商店');wait(p,"OM.ui.pending?.prompt?.includes('裝備商店')")
    snap(p,'shop')
    select(p,'服裝');select(p,'熨貼恤衫')
    check('shirt costs $240 exactly and equips',p.evaluate("OM.main.state.money")==before['money']-240 and p.evaluate("OM.progression.equipped(OM.main.state,'shirt')"))
    check('shirt improves actual charisma and client pitch chance',p.evaluate("OM.rpg.effective(OM.main.state,'charisma')")==28 and p.evaluate("OM.progression.chance(OM.main.state,'pitch')")>before['pitch'])
    check('already equipped item cannot be charged again',p.locator('#dlg .opt').filter(has_text='熨貼恤衫').first.is_disabled())
    select(p,'返回分類');select(p,'電腦');select(p,'輕便工作手提電腦')
    check('laptop debits $580 and improves actual efficiency',p.evaluate("OM.main.state.money")==before['money']-820 and p.evaluate("OM.rpg.workMultiplier(OM.main.state)")>before['eff'])
    check('premium laptop disabled when cash insufficient',p.locator('#dlg .opt').filter(has_text='專業工作站手提電腦').first.is_disabled())
    check('shop costs ten game minutes only',p.evaluate("OM.main.state.t")==before['t']+10)
    select(p,'返回分類');select(p,'離開商店');advance(p,work)
    p.keyboard.press('i');p.wait_for_selector('.rpg-status')
    check('eleven attributes and gear bonuses visible',p.locator('.attribute').count()==11 and '+8' in p.locator('.attribute').filter(has_text='Charisma').inner_text())
    snap(p,'status')
    wallet=p.evaluate('OM.main.state.money')
    p.locator('[data-unequip=laptop]').click()
    check('unequip returns work multiplier to base',p.evaluate("OM.rpg.workMultiplier(OM.main.state)")==before['eff'])
    p.locator('[data-equip=basic_laptop]').click()
    check('reequip free',p.evaluate("OM.main.state.money")==wallet)
    p.set_viewport_size({'width':390,'height':844});snap(p,'status-portrait')
    check('mobile status fits width',p.evaluate("document.querySelector('.rpg-status').scrollWidth<=document.querySelector('.rpg-status').clientWidth+1"))
    p.set_viewport_size({'width':844,'height':390});snap(p,'status-landscape')
    check('landscape status fits width',p.evaluate("document.querySelector('.rpg-status').scrollWidth<=document.querySelector('.rpg-status').clientWidth+1"))
    p.locator('.status-close').click();p.set_viewport_size({'width':1280,'height':800})
    select(p,'接額外任務');wait(p,"OM.ui.pending?.prompt?.includes('任務板')")
    snap(p,'missions')
    m=p.evaluate("({money:OM.main.state.money,t:OM.main.state.t,xp:OM.main.state.rpg.xp,energy:OM.main.state.energy})")
    select(p,'核對上個月退款數');p.wait_for_selector('#overlay .card')
    result=p.evaluate("OM.progression.today(OM.main.state).results[0]")
    check('mission consumes exact time, energy and records result',p.evaluate("OM.main.state.t")==m['t']+result['minutes'] and p.evaluate("OM.main.state.energy")==m['energy']-result['energy'])
    check('mission reward matches actual wallet and XP',p.evaluate("OM.main.state.money")==m['money']+result['money'] and p.evaluate("OM.main.state.rpg.xp")==m['xp']+result['xp'])
    snap(p,'mission-result');p.click('#card-ok');advance(p,work)
    select(p,'接額外任務')
    check('completed mission disabled until next day',p.locator('#dlg .opt').filter(has_text='核對上個月退款數').first.is_disabled())
    select(p,'救返印表機死機');p.wait_for_selector('#overlay .card');p.click('#card-ok')
    advance(p,work);check('daily mission cap reached',p.evaluate("OM.progression.today(OM.main.state).results.length")==2 and p.locator('#dlg .opt').filter(has_text='接額外任務').count()==0)
    # Proceed through real story and dialogs; use forced legacy game result fixtures.
    advance(p,"OM.ui.pending?.prompt?.includes('辦公室政治 ·')")
    wait(p,"!OM.world.busy");snap(p,'politics')
    check('day 2 political encounter includes three choices and odds',p.evaluate("OM.main.state.day")==2 and p.locator('#dlg .opt').count()==3 and '成功率' in p.locator('#dlg').inner_text())
    t=p.evaluate("OM.main.state.t");p.locator('#dlg .opt').nth(1).click();wait(p,"OM.ui.pending?.type==='say'")
    rec=p.evaluate("OM.main.state.politics.history.at(-1)")
    check('politics decision affects actual clock and records event',p.evaluate("OM.main.state.t")==t+rec['minutes'] and rec['day']==2)
    advance(p,work)
    check('gear survives next morning checkpoint',p.evaluate("OM.progression.equipped(OM.main.state,'shirt') && OM.progression.equipped(OM.main.state,'basic_laptop')"))
    check('next morning checkpoint retains gear and mission history',p.evaluate("JSON.parse(localStorage.getItem('office-madness-save-v1')).progression.owned.includes('shirt')"))
    # Fixture representing a pre-0.6.5 morning save (without new fields), then actual Continue.
    q=ctx.new_page();q.on('pageerror',lambda e:errors.append(str(e)));q.goto(URL)
    wait(q,"OM.ui.pending?.prompt==='放工大作戰'")
    q.evaluate("""()=>{let s=OM.core.newState();OM.career.init(s);OM.rpg.init(s);OM.boss.init(s);s.day=4;s.t=OM.core.at(4,420);s.money=3210;s.sleepScore=90;s.rpg.skills.focus=35;s.log[4]={events:[],otMinutes:0,sleep:{hours:8,score:90,bitten:false}};delete s.rpg.skills.charisma;localStorage.setItem('office-madness-save-v1',JSON.stringify(s))}""")
    q.reload();wait(q,"OM.ui.pending?.prompt==='放工大作戰'");select(q,'繼續：由 Day 4');wait(q,"OM.main.state?.day===4")
    check('legacy morning save upgrades safely without changing cash or skills',q.evaluate("OM.main.state.money===3210 && OM.rpg.value(OM.main.state,'focus')===35 && OM.rpg.value(OM.main.state,'charisma')===20 && OM.main.state.progression.owned.length===0 && OM.main.state.politics.history.length===0"))
    check('no JS runtime errors',not errors)
    b.close()
