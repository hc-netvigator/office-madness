from pathlib import Path
from playwright.sync_api import sync_playwright
import os
BASE=Path(__file__).resolve().parent.parent
def check(label,cond):
    assert cond,label
    print('PASS',label,flush=True)
def wait(p,expr):p.wait_for_function(expr)
def advance(p,predicate):
    for _ in range(300):
        if p.evaluate(predicate):return
        acted=p.evaluate("""()=>{const q=OM.ui.pending;if(!q)return false;
          if(q.type==='choose'){let i=q.opts.findIndex(o=>['new','work','game','hold','sleep','may','proof','play','ride'].includes(o.value)&&!o.disabled);return OM.ui.answer(i<0?q.opts.findIndex(o=>!o.disabled):i)}
          if(q.type==='playing')throw Error('unexpected actual mini-game');return OM.ui.answer();}""")
        if not acted:p.wait_for_timeout(35)
    raise RuntimeError('Could not reach '+predicate)
def select(p,txt):p.locator('#dlg .opt').filter(has_text=txt).first.click()
def snap(p,n):p.screenshot(path=str(BASE/'tests/shots'/('specialist-'+n+'.png')))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL','chrome'))
    p=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
    p.set_default_timeout(12000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((BASE/'dist/index.html').as_uri());wait(p,"OM.ui.pending?.prompt==='放工大作戰'")
    # Legacy pre-specialist Day 2 checkpoint with accumulated XP, no new keys.
    p.evaluate("""()=>{const s=OM.core.newState();OM.career.init(s);OM.rpg.init(s);OM.boss.init(s);OM.progression.init(s);OM.politics.init(s,42);s.day=2;s.t=OM.core.at(2,420);s.money=2000;s.sleepScore=90;s.lingRel=45;s.mayRel=45;s.rpg.xp=600;s.rpg.spent=0;s.log[2]={events:[],otMinutes:0,sleep:{hours:8,score:90,bitten:false}};
      for(const k of ['technical','leadership','negotiation','timeManagement','stealth'])delete s.rpg.skills[k];localStorage.setItem('office-madness-save-v1',JSON.stringify(s))}""")
    p.reload();wait(p,"OM.ui.pending?.prompt==='放工大作戰'")
    p.evaluate("""()=>{for(const id in OM.games)OM.test.forced[id]=Array(50).fill({success:true,perf:1,trust:2,extra:0,outcome:'success',bitten:false,wakeDelay:0,escaped:true})}""")
    select(p,'繼續：由 Day 2')
    work="OM.ui.pending?.prompt?.includes('點用呢段時間')"
    advance(p,work);wait(p,"!OM.world.busy")
    p.keyboard.press('i');p.wait_for_selector('.rpg-status')
    check('11 trainable attributes grouped in status',p.locator('.attribute').count()==11 and 'SPECIALIZATIONS' in p.inner_text('.rpg-status'))
    check('legacy save initializes every specialist at 20',p.evaluate("['technical','leadership','negotiation','timeManagement','stealth'].every(k=>OM.rpg.value(OM.main.state,k)===20)"))
    before=p.evaluate("({pts:OM.rpg.points(OM.main.state),t:OM.main.state.t,price:OM.progression.reward(OM.main.state,OM.progression.MISSIONS.find(m=>m.id==='pitch')),chance:OM.progression.chance(OM.main.state,'printer')})")
    for key in ['technical','technical','leadership','leadership','negotiation','negotiation','timeManagement','timeManagement','stealth','stealth']:
        p.locator('[data-skill='+key+']').click()
    check('ten clicks consume ten real points and train specialists',p.evaluate("OM.rpg.points(OM.main.state)")==before['pts']-10 and p.evaluate("['technical','leadership','negotiation','timeManagement','stealth'].every(k=>OM.rpg.value(OM.main.state,k)===30)"))
    check('training leaves clock paused and upgrades payout/chance',p.evaluate("OM.main.state.t")==before['t'] and p.evaluate("OM.progression.reward(OM.main.state,OM.progression.MISSIONS.find(m=>m.id==='pitch'))")>before['price'] and p.evaluate("OM.progression.chance(OM.main.state,'printer')")>before['chance'])
    snap(p,'desktop')
    p.set_viewport_size({'width':390,'height':844});snap(p,'mobile')
    check('specializations mobile fits',p.evaluate("document.querySelector('.rpg-status').scrollWidth<=document.querySelector('.rpg-status').clientWidth+1"))
    p.locator('.status-close').click();p.set_viewport_size({'width':1280,'height':800})
    select(p,'請同事分工');wait(p,"OM.ui.pending?.prompt?.includes('領導技能')")
    snap(p,'delegation')
    d=p.evaluate("({t:OM.main.state.t,h:OM.core.nextOpenTask(OM.main.state).hours,rel:OM.main.state.lingRel})")
    select(p,'阿 Ling');wait(p,"OM.ui.pending?.type==='say'")
    check('active leadership delegates real work and costs 15 minutes and 2 goodwill',p.evaluate("OM.main.state.t")==d['t']+15 and p.evaluate("OM.main.state.lingRel")==d['rel']-2 and p.evaluate("OM.core.nextOpenTask(OM.main.state).hours")<d['h'])
    advance(p,work)
    check('delegation only once daily',p.locator('#dlg .opt').filter(has_text='請同事分工').count()==0)
    # Printer gets actual +2 seconds of gameplay.
    p.evaluate("OM.test.forced.printer=[]")
    wait(p,"!OM.world.busy");p.locator('[data-place=printer]').click();p.wait_for_selector('#g-start');p.click('#g-start')
    p.wait_for_selector('.qmtime');p.wait_for_function("document.querySelector('.qmtime').textContent!==''")
    check('trained IT skill extends the live printer timer',int(p.locator('.qmtime').inner_text())>=23)
    snap(p,'printer');p.click('#g-quit');p.click('#g-done');advance(p,work)
    select(p,'接額外任務');wait(p,"OM.ui.pending?.prompt?.includes('任務板')")
    check('skill 30 opens both new specialist missions',not p.locator('#dlg .opt').filter(has_text='帶隊完成突發交接').first.is_disabled() and not p.locator('#dlg .opt').filter(has_text='供應商臨時議價').first.is_disabled())
    snap(p,'missions')
    expected=p.evaluate("({t:OM.main.state.t,duration:OM.progression.duration(OM.main.state,OM.progression.MISSIONS.find(m=>m.id==='vendor')),reward:OM.progression.reward(OM.main.state,OM.progression.MISSIONS.find(m=>m.id==='vendor'))})")
    select(p,'供應商臨時議價');p.wait_for_selector('#overlay .card')
    check('mission executes shortened duration in actual game',p.evaluate("OM.main.state.t")==expected['t']+expected['duration'])
    check('no runtime errors',not errors)
    b.close()
