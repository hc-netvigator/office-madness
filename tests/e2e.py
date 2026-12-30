"""Browser tests (Playwright, headless Chromium).
   1) every mini game: one real success + one real failure, driven through real input
   2) full Day 1–7 playthroughs with scripted choices (mini-game results forced)
   Run: python3 tests/e2e.py   (after python3 build.py)"""
import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / "dist" / "index.html").as_uri()
SHOTS = ROOT / "tests" / "shots"
SHOTS.mkdir(exist_ok=True)
results, errors = [], []

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("  ok   " if cond else "  FAIL ") + name + (f"  [{detail}]" if detail else ""))

def fresh(page):
    page.goto(URL)
    page.wait_for_function("window.OM && OM.ui && OM.ui.pending && OM.ui.pending.type === 'choose'")

def start_game(page, name, params):
    page.evaluate("""([n, p]) => { window.__res = null; OM.ui.runGame(n, p, {title: 'test', body: ''}).then(r => window.__res = r); }""", [name, params])
    page.click("#g-start")

def wait_result(page, timeout=70):
    page.wait_for_selector(".banner", timeout=timeout * 1000)
    res = page.evaluate("OM.ui.pending && OM.ui.pending.result")
    page.click("#g-done")
    return res

def click_logical(page, sel, x, y, w, h=600):
    box = page.locator(sel).bounding_box()
    page.mouse.click(box["x"] + x * box["width"] / w, box["y"] + y * box["height"] / h)

# ---------------- mini games ----------------
def test_mosquito(page):
    fresh(page)
    start_game(page, "mosquito", {"night": 0})
    shot = False
    for _ in range(400):
        if page.locator(".banner").count(): break
        ms = page.evaluate("OM.debug.mosquito.list.filter(m => !m.dead && (m.mode === 'landed' || m.mode === 'approach')).map(m => [m.x, m.y])")
        for x, y in ms[:3]:
            click_logical(page, ".gcanvas", x, y, 400)
        if not shot and page.evaluate("OM.debug.mosquito.t") > 4:
            page.screenshot(path=str(SHOTS / "g1-mosquito.png")); shot = True
        time.sleep(0.08)
    r = wait_result(page)
    check("Mosquito: swatting landed mosquitoes survives 30 s", r["success"] and not r["bitten"], json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "mosquito", {"night": 2})
    r = wait_result(page, 40)
    check("Mosquito: doing nothing gets you bitten", (not r["success"]) and r["bitten"])
    fresh(page)
    start_game(page, "mosquito", {"night": 0})
    for _ in range(3):
        click_logical(page, ".gcanvas", 200, 352, 400); time.sleep(0.1)
    r = wait_result(page, 10)
    check("Mosquito: slapping your own face 3 times wakes you (fail)", (not r["success"]) and "自己" in r["title"], r["title"])

def test_alarm(page):
    mobile=page.context.browser.new_page(viewport={"width":360,"height":640},has_touch=True,is_mobile=True)
    mobile.set_default_timeout(5000)
    def hit(p):
        p.wait_for_function("OM.debug.alarm.freeze<=0 && OM.debug.alarm.inside",timeout=4200)
        if p==mobile: p.touchscreen.tap(*centre(p))
        else: p.keyboard.press("Space")
    def centre(p):
        b=p.locator("#a-off").bounding_box()
        return (b["x"]+b["width"]/2,b["y"]+b["height"]/2)
    for d in range(3):
        p=mobile if d==2 else page
        fresh(p)
        start_game(p,"alarm",{"blurLevel":d+1,"diff":d})
        p.click("[data-obj=alarm]",force=True)
        if d==1:
            p.mouse.move(*centre(p));p.mouse.down();p.wait_for_timeout(1100);p.mouse.up()
            check("Holding cannot bypass dial",p.evaluate("OM.debug.alarm.hits===0 && OM.debug.alarm.misses===1"))
        if d==2:
            p.screenshot(path=str(SHOTS/"dial.png"))
            hit(p)
            p.wait_for_function("OM.debug.alarm.freeze<=0")
            p.touchscreen.tap(*centre(p))
            check("Hard miss costs a hit",p.evaluate("OM.debug.alarm.hits===0 && OM.debug.alarm.misses===1"))
        for _ in range(d+2): hit(p)
        r=wait_result(p,4)
        check("Dial level "+str(d),r['success'] and r['hits']==d+2)
    mobile.close()
    fresh(page)
    start_game(page,"alarm",{"diff":0})
    page.click("[data-obj=alarm]",force=True);page.click("#a-snooze")
    page.wait_for_timeout(2500);page.click("[data-obj=alarm]",force=True)
    hit(page);hit(page)
    check("Snooze +10",wait_result(page,4)["wakeDelay"]==10)
    fresh(page)
    start_game(page,"alarm",{"diff":2,"timeLimit":1})
    page.click("[data-obj=alarm]",force=True)
    check("Timeout +15",wait_result(page,4)["wakeDelay"]==15)

def test_bus_touch(page):
    m=page.context.browser.new_page(viewport={"width":360,"height":640},has_touch=True,is_mobile=True)
    m.set_default_timeout(4000)
    fresh(m)
    m.locator("#dlg .opt").nth(1).tap()
    m.get_by_text("逼巴士",exact=False).first.tap()
    m.tap("#g-start")
    m.wait_for_timeout(300)
    m.screenshot(path=str(SHOTS/"sky-touch.png"))
    pad=m.locator(".bpad").bounding_box()
    jump=m.locator(".bjump").bounding_box()
    client=m.context.new_cdp_session(m)
    points=[{"x":pad["x"]+pad["width"]*.5,"y":pad["y"]+pad["height"]*.1,"id":1},
            {"x":jump["x"]+jump["width"]*.5,"y":jump["y"]+jump["height"]*.5,"id":2}]
    client.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":points})
    m.wait_for_function("OM.debug.bus.z>4.7")
    client.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
    m.wait_for_timeout(350)
    check("Touch stick and jump land together on first platform",m.evaluate("OM.debug.bus.ground===1 && OM.debug.bus.hits===0"))
    m.tap("#hud-menu")
    t=m.evaluate("OM.debug.bus.t")
    m.wait_for_timeout(300)
    check("Skyway pause freezes timer",m.evaluate("OM.debug.bus.t")==t)
    m.tap("#menu button")
    m.tap("#g-retry")
    check("Retry at starting flag",m.evaluate("OM.debug.bus.z===0 && OM.debug.bus.ground===0"))
    m.tap("#g-quit")
    check("Quit misses bus",not wait_result(m,3)['success'])
    m.close()

def test_bus(page):
    fresh(page)
    start_game(page,"bus",{"diff":1,"leaveT":450})
    page.wait_for_timeout(400)
    page.screenshot(path=str(SHOTS/"sky.png"))
    held=set()
    for goal in range(1,13):
        page.keyboard.down("ArrowUp")
        held.add("ArrowUp")
        page.wait_for_function("i=>OM.debug.bus.z>=i*5-5.05",arg=goal,timeout=2000)
        page.keyboard.press("Space")
        for frame in range(95):
            dx,dz,ground,hits=page.evaluate("""i=>{const s=OM.debug.bus,p=s.pads[i];return [p.x-s.x,p.z-s.z,s.ground,s.hits]}""",goal)
            if hits: raise RuntimeError('Missed platform '+str(goal))
            if ground==goal: break
            desired=set()
            if dz>.22: desired.add("ArrowUp")
            if abs(dx)>.32: desired.add("ArrowRight" if dx>0 else "ArrowLeft")
            for k in held-desired: page.keyboard.up(k)
            for k in desired-held: page.keyboard.down(k)
            held=desired
            page.wait_for_timeout(25)
        for k in held: page.keyboard.up(k)
        held.clear()
        if goal in [4,9]: page.screenshot(path=str(SHOTS/f"sky{goal}.png"))
    r=wait_result(page,5)
    check("Skyway: caught bus with keyboard",r["success"] and not r["hits"],str(r))
    fresh(page)
    start_game(page,"bus",{"diff":2,"total":3})
    page.keyboard.down("ArrowUp")
    page.wait_for_timeout(1300)
    page.keyboard.up("ArrowUp")
    r=wait_result(page,5)
    check("Skyway: fall and timeout",not r["success"] and r["hits"]>0)

def test_quickmath(page):
    fresh(page)
    start_game(page, "quickmath", {"taskName": "季度報告", "kind": "report", "duration": 12, "analysis": 35})
    for i in range(30):
        if page.locator(".banner").count(): break
        a = page.evaluate("OM.debug.quickmath.q.a")
        btn = page.locator(f".qopt[data-v='{a}']")
        if btn.count(): btn.first.click(force=True)
        if i == 3: page.screenshot(path=str(SHOTS / "g4-quickmath.png"))
        time.sleep(0.2)
    r = wait_result(page)
    check("Quick Math: correct answers → high performance", r["success"] and r["perf"] >= 0.8, json.dumps(r, ensure_ascii=False))
    hint = page.evaluate("1")  # placeholder to keep page alive
    fresh(page)
    start_game(page, "quickmath", {"taskName": "季度報告", "kind": "report", "duration": 8})
    for _ in range(20):
        if page.locator(".banner").count(): break
        a = page.evaluate("OM.debug.quickmath.q.a")
        wrong = page.locator(f".qopt:not([data-v='{a}']):not([disabled])")
        if wrong.count(): wrong.first.click(force=True)
        time.sleep(0.45)
    r = wait_result(page)
    check("Quick Math: wrong answers → low performance", (not r["success"]) and r["perf"] < 0.5, json.dumps(r, ensure_ascii=False))

def test_lookbusy(page):
    base = {"slacking": True, "taskName": "客戶 email 數據", "progressPct": 70, "onTrack": True, "calm": 1, "react": 3}
    fresh(page)
    start_game(page, "lookbusy", base)
    time.sleep(1.4); page.screenshot(path=str(SHOTS / "g5-lookbusy.png"))
    page.click(".tab[data-w=excel]")
    for _ in range(3): page.locator(".cell:empty").first.click()
    page.wait_for_selector(".bossq .opt", timeout=8000)
    page.screenshot(path=str(SHOTS / "g5-lookbusy-q.png"))
    page.click(".bossq .opt[data-v=honest]")
    r = wait_result(page)
    check("Look Busy: switch to Excel + type + honest answer passes", r["success"] and r["appearance"] == "working", json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "lookbusy", base)
    page.wait_for_selector(".bossq .opt", timeout=10000)
    page.click(".bossq .opt[data-v=bluff]")
    r = wait_result(page)
    check("Look Busy: caught on the cat video + bluff fails", (not r["success"]) and r["appearance"] == "caught" and r["extra"] > 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "lookbusy", {**base, "slacking": False})
    page.wait_for_selector(".bossq .opt", timeout=10000)
    page.click(".bossq .opt[data-v=honest]")
    r = wait_result(page)
    check("Look Busy: genuinely working is recognised", r["success"] and r["appearance"] == "genuine")

def test_escape(page):
    fresh(page)
    start_game(page, "escape", {"timeScale": 6, "showRoute": True})
    time.sleep(1.5); page.screenshot(path=str(SHOTS / "g6-escape.png"))
    page.wait_for_function("OM.debug.escape.clock >= OM.escapeLogic.OFF_AT", timeout=20000)
    page.evaluate("Object.assign(OM.debug.escape, {manual: true}); OM.debug.escape.drive({dx:0,dy:0}); OM.debug.escape.boss.route=[{x:4,y:15,wait:999}]; OM.debug.escape.boss.x=4.5; OM.debug.escape.boss.y=15.5; OM.debug.escape.player.x=1.5; OM.debug.escape.player.y=1.5;")
    page.wait_for_function("OM.debug.escape.punched", timeout=5000)
    page.evaluate("OM.debug.escape.player.x=13.5; OM.debug.escape.player.y=1.5;")
    r = wait_result(page)
    check("Escape: punch out after 18:00, reach lift = ESCAPED", r["success"] and r["escaped"], json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "escape", {})
    page.evaluate("const s=OM.debug.escape; s.manual=true; s.player.x=8.5; s.player.y=6.5;")  # walk out in front of his door
    r = wait_result(page, 30)
    check("Escape: standing in front of the boss gets you caught", (not r["success"]) and r["reason"] == "seen", json.dumps(r, ensure_ascii=False))

def test_emails(page):
    fresh(page)
    start_game(page, "emails", {"duration": 12})
    for i in range(60):
        if page.locator(".banner").count(): break
        keep = page.evaluate("OM.debug.emails.cur && OM.debug.emails.cur.keep")
        if keep is not None: page.keyboard.press("ArrowRight" if keep else "ArrowLeft")
        if i == 2: page.screenshot(path=str(SHOTS / "g7-emails.png"))
        time.sleep(0.25)
    r = wait_result(page)
    check("Email sort: sorting correctly → high performance", r["success"] and r["wrong"] == 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "emails", {"duration": 8})
    for _ in range(40):
        if page.locator(".banner").count(): break
        keep = page.evaluate("OM.debug.emails.cur && OM.debug.emails.cur.keep")
        if keep is not None: page.keyboard.press("ArrowLeft" if keep else "ArrowRight")
        time.sleep(0.25)
    r = wait_result(page)
    check("Email sort: sorting wrongly → fail", not r["success"], json.dumps(r, ensure_ascii=False))

def test_stamp(page):
    fresh(page)
    start_game(page, "stamp", {"duration": 20, "target": 6})
    shot = False
    for _ in range(400):
        if page.locator(".banner").count(): break
        hit = page.evaluate("OM.debug.stamp.docs.some(d => !d.stamped && d.good && Math.abs(d.x - 50) < 5)")
        if hit: page.click("#s-stamp")
        if not shot and page.evaluate("OM.debug.stamp.t") > 5: page.screenshot(path=str(SHOTS / "g8-stamp.png")); shot = True
        time.sleep(0.03)
    r = wait_result(page)
    check("Stamp: stamping only approvals in the frame → success", r["success"] and r["bad"] == 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "stamp", {"duration": 14})
    for _ in range(200):
        if page.locator(".banner").count(): break
        page.evaluate("(() => { const s = OM.debug.stamp; if (s.docs.some(d => !d.stamped && !d.good && Math.abs(d.x - 50) < 8)) s.stamp(); })()")
        time.sleep(0.03)
    r = wait_result(page)
    check("Stamp: stamping the wrong documents → fail", (not r["success"]) and r["bad"] > 0, json.dumps(r, ensure_ascii=False))

def test_coffee(page):
    def run(correct):
        fresh(page)
        start_game(page, "coffee", {"duration": 26})
        shot = False
        for _ in range(500):
            if page.locator(".banner").count(): break
            if page.evaluate("OM.debug.coffee.phase") == "make":
                order = page.evaluate("OM.debug.coffee.order")
                for k, v in order.items():
                    if not correct:
                        v = page.evaluate("([k, v]) => [...document.querySelectorAll(`#c-make button[data-k='${k}']`)].map(b => b.dataset.v).find(x => x !== v)", [k, v])
                    page.evaluate("([k, v]) => OM.debug.coffee.choose(k, v)", [k, v])
                if not shot: page.screenshot(path=str(SHOTS / "g9-coffee.png")); shot = True
                page.evaluate("OM.debug.coffee.serve()")
            time.sleep(0.1)
        return wait_result(page)
    r = run(True)
    check("Coffee: remembering the order → success", r["success"] and r["wrong"] == 0, json.dumps(r, ensure_ascii=False))
    r = run(False)
    check("Coffee: getting the order wrong → fail", not r["success"], json.dumps(r, ensure_ascii=False))

def test_meeting(page):
    fresh(page)
    start_game(page, "meeting", {"diff": 1})
    shot = False
    for _ in range(600):
        if page.locator(".banner").count(): break
        m = page.evaluate("({s: OM.debug.meeting.sleep, look: OM.debug.meeting.look, nod: OM.debug.meeting.nodded, quiz: OM.debug.meeting.paused, t: OM.debug.meeting.t})")
        if m["quiz"]: page.evaluate("OM.debug.meeting.answer(true)")
        elif m["look"] > 0 and not m["nod"]: page.evaluate("OM.debug.meeting.nod()")
        elif m["look"] <= 0 and m["s"] > 45: page.evaluate("OM.debug.meeting.pinch()")
        if not shot and m["t"] > 6: page.screenshot(path=str(SHOTS / "g10-meeting.png")); shot = True
        time.sleep(0.05)
    r = wait_result(page)
    check("Meeting: pinch when unseen, nod when watched, answer quiz → success", r["success"] and not r["asleep"], json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "meeting", {"diff": 1})
    r = wait_result(page, 40)
    check("Meeting: doing nothing → fall asleep", (not r["success"]) and r["asleep"], json.dumps(r, ensure_ascii=False))

def test_finalfile(page):
    fresh(page)
    start_game(page, "finalfile", {"duration": 15, "target": 6})
    for i in range(80):
        if page.locator(".banner").count(): break
        page.evaluate("OM.debug.finalfile.choose(true)")
        if i == 1: page.screenshot(path=str(SHOTS / "g11-finalfile.png"))
        time.sleep(0.15)
    r = wait_result(page)
    check("Final file: picking the exact file → success", r["success"] and r["wrong"] == 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "finalfile", {"duration": 10})
    for _ in range(60):
        if page.locator(".banner").count(): break
        page.evaluate("OM.debug.finalfile.choose(false)")
        time.sleep(0.15)
    r = wait_result(page)
    check("Final file: picking look-alikes → fail", not r["success"], json.dumps(r, ensure_ascii=False))

def test_seat(page):
    fresh(page)
    start_game(page, "seat", {"diff": 1})
    shot = False
    for _ in range(600):
        if page.locator(".banner").count(): break
        free = page.evaluate("OM.debug.seat.cells.map((c, i) => c.kind === 'free' ? i : -1).filter(i => i >= 0)")
        for i in free: page.locator(".tbl").nth(i).dispatch_event("pointerdown")
        if not shot and page.evaluate("OM.debug.seat.t") > 3: page.screenshot(path=str(SHOTS / "g12-seat.png")); shot = True
        time.sleep(0.05)
    r = wait_result(page)
    check("Seat grab: tapping free seats → success", r["success"] and r["bad"] == 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "seat", {"diff": 1, "duration": 8})
    for _ in range(200):
        if page.locator(".banner").count(): break
        traps = page.evaluate("OM.debug.seat.cells.map((c, i) => ['tissue','boss','wet'].includes(c.kind) ? i : -1).filter(i => i >= 0)")
        for i in traps: page.locator(".tbl").nth(i).dispatch_event("pointerdown")
        time.sleep(0.05)
    r = wait_result(page)
    check("Seat grab: tapping tissue-reserved / boss tables → fail", (not r["success"]) and r["bad"] > 0, json.dumps(r, ensure_ascii=False))

def test_arcade(page):
    fresh(page)
    page.evaluate("localStorage.removeItem('office-madness-arcade-v1')")
    page.evaluate("OM.ui.answer('小遊戲挑戰')")
    page.wait_for_function("OM.ui.pending && OM.ui.pending.prompt.startsWith('小遊戲挑戰')")
    labels = page.evaluate("OM.ui.pending.labels")
    check("Arcade: lists all 20 mini games", sum(1 for l in labels if '☆' in l or '★' in l) == 20, str(len(labels)))
    page.screenshot(path=str(SHOTS / "m3-arcade.png"))
    page.evaluate("OM.test.forced = {coffee: [{success: true, perf: 0.95}]}")
    page.evaluate("OM.ui.answer('老細嘅咖啡')")
    page.wait_for_function("OM.ui.pending && OM.ui.pending.prompt.startsWith('小遊戲挑戰')")
    labels = page.evaluate("OM.ui.pending.labels")
    check("Arcade: result saved as best stars", any("老細嘅咖啡" in l and "★★★" in l for l in labels), [l for l in labels if "咖啡" in l][0])
    page.evaluate("OM.ui.answer('難度')")
    page.wait_for_function("OM.ui.pending && OM.ui.pending.prompt.includes('難')")
    check("Arcade: difficulty toggles (stars are per difficulty)", not any("老細嘅咖啡" in l and "★" in l for l in page.evaluate("OM.ui.pending.labels")))
    page.evaluate("OM.ui.answer('返主畫面')")
    page.wait_for_function("OM.ui.pending && OM.ui.pending.prompt === '放工大作戰'")
    check("Arcade: back to title", True)

def test_controls(page):
    fresh(page)
    start_game(page, "quickmath", {"duration": 30})
    time.sleep(0.5)
    page.click("#g-retry")
    time.sleep(0.3)
    check("Retry button restarts the mini game", page.evaluate("OM.debug.quickmath.t") < 0.6 and page.locator(".banner").count() == 0)
    page.click("#g-quit")
    r = wait_result(page)
    check("Quit button ends the mini game as a loss", r.get("forfeit") and not r["success"])
    # menu: restart today goes back to 07:00 of the same day; quit goes to title
    many = lambda r, n=40: [r] * n
    fresh(page)
    page.evaluate("f => { OM.test.forced = f; }", {g: many({"success": True, "perf": 1, "bitten": False, "wakeDelay": 0, "outcome": "success", "trust": 0, "extra": 0, "escaped": True}) for g in ["mosquito", "alarm", "bus", "quickmath", "emails", "stamp", "coffee", "finalfile", "printer", "phone", "diary", "server", "seat", "meeting", "lookbusy", "escape"]})
    for _ in range(80):
        p = page.evaluate("OM.ui.pending && {type: OM.ui.pending.type, prompt: OM.ui.pending.prompt || ''}")
        if p and p["type"] == "choose" and "點用呢段時間" in p["prompt"]: break
        page.evaluate("() => { const p = OM.ui.pending; if (!p) return; p.type === 'choose' ? OM.ui.answer(0) : OM.ui.answer(); }")
        time.sleep(0.03)
    t_before = page.evaluate("OM.main.state.t")
    page.click("#hud-menu")
    page.screenshot(path=str(SHOTS / "m2-menu.png"))
    page.click("#menu .opt[data-a=day]")
    time.sleep(0.4)
    st = page.evaluate("({day: OM.main.state.day, t: OM.main.state.t})")
    check("Menu: restart today returns to 07:00 of the same day", st["day"] == 1 and st["t"] == 1440 + 7 * 60 and t_before > st["t"], json.dumps(st))
    page.click("#hud-menu"); page.click("#menu .opt[data-a=title]")
    page.wait_for_function("OM.ui.pending && OM.ui.pending.prompt === '放工大作戰'", timeout=5000)
    check("Menu: leave returns to the title screen with Continue", "繼續" in " ".join(page.evaluate("OM.ui.pending.labels")))

# ---------------- full playthroughs ----------------
def play(page, forced, strategy, max_steps=3000, shots=None, observe=None):
    fresh(page)
    for game in ("printer","phone","diary","server","cc","liftload","mic","receipts"):
        forced[game] = forced["quickmath"].copy()
    page.evaluate("f => { OM.test.forced = f; }", forced)
    seen = []
    for step in range(max_steps):
        p = page.evaluate("""() => { const p = OM.ui.pending; if (!p) return null;
            return {type: p.type, prompt: p.prompt || p.title || p.text || '', labels: (p.opts||[]).map(o => o.label + (o.disabled ? ' [x]' : ''))}; }""")
        if p is None:
            time.sleep(0.02); continue
        if observe is not None: observe.append(snap_state(page))
        if shots is not None and p['type']=='card' and ('升職喇' in p['prompt'] or '七日結局' in p['prompt']):
            page.screenshot(path=str(SHOTS/('ending.png' if '七日結局' in p['prompt'] else 'review.png')))
        if shots is not None and len(shots) < 8 and p["type"] == "card" and not p["prompt"].startswith("intro"):
            name = SHOTS / f"flow-{len(shots)}.png"; page.screenshot(path=str(name)); shots.append(name)
        if p["type"] == "choose":
            if p["prompt"] == "放工大作戰" and seen:  # back on the title screen
                return seen
            seen.append(p["prompt"])
            pick = strategy(p)
            ok = page.evaluate("v => OM.ui.answer(v)", pick)
            if not ok:  # fall back to first enabled option
                page.evaluate("() => { const p = OM.ui.pending; OM.ui.answer(p.opts.findIndex(o => !o.disabled)); }")
        else:
            if p["type"] == "card" and p["prompt"].startswith("intro:"):
                raise RuntimeError("mini game not forced: " + p["prompt"])
            page.evaluate("OM.ui.answer()")
            if p["type"] == "say": seen.append(p["prompt"])
    raise RuntimeError("did not finish")

def first_match(*keys):
    def s(p):
        for k in keys:
            for i, l in enumerate(p["labels"]):
                if k in l and "[x]" not in l: return i
        for i, l in enumerate(p["labels"]):
            if "[x]" not in l: return i
    return s

def snap_state(page): return page.evaluate("JSON.parse(JSON.stringify(OM.main.state || OM.debug.lastState || null))")

def test_full_good(page):
    many = lambda r, n=12: [r] * n
    forced = {
        "mosquito": many({"success": True, "bitten": False}), "alarm": many({"success": True, "wakeDelay": 0}),
        "bus": many({"success": True}), "quickmath": many({"success": True, "perf": 1}), "emails": many({"success": True, "perf": 1}), "stamp": many({"success": True, "perf": 1}), "coffee": many({"success": True, "perf": 1}), "finalfile": many({"success": True, "perf": 1}), "seat": many({"success": True, "perf": 1}), "meeting": many({"success": True, "perf": 1, "asleep": False}),
        "lookbusy": many({"success": True, "outcome": "success", "trust": 2, "extra": 0, "deadlineEarlier": False, "appearance": "genuine"}),
        "escape": many({"success": True, "escaped": True}),
    }
    page.evaluate("1")
    # capture state just before chapter end
    strat_inner = first_match("新事業", "專心做", "做「", "同 May", "留喺公司 OT", "繼續 OT", "「好，冇問題", "執定個袋", "研究", "同 May、肥強", "瞓覺", "即刻交")
    snaps = {}
    def strat(p):
        if "準備" in p["prompt"] and "d3" not in snaps: snaps["d3"] = snap_state(page)
        if '今日同邊個坐' in p['prompt']: return 'keungRel'
        if '今日點返工' in p['prompt']: return 'ride'
        return strat_inner(p)
    shots = []
    states = []
    play(page, forced, strat, shots=shots, observe=states)
    end = [s for s in states if s][-1]
    check("Day 7 ending", end['day']==7 and end['over']=='chapter')
    check("Two promotions", end['rank']==2 and len(end['reviews'])==2, str([r['score'] for r in end['reviews']]))
    check("Pay rises on Day 5",end['log']['4']['pay']==700 and end['log']['5']['pay']==850 and end['log']['7']['bonus']==4400)
    check("Four case games",end["caseWins"]==4)
    check("All four colleagues", all(end[k]>=35 for k in ['lingRel','jasonRel','mayRel','keungRel']))
    st = snaps.get("d3")
    check("Good run: reaches Day 3 escape prep", st is not None and st["day"] == 3)
    check("Good run: no lateness, no warnings", st and st["stats"]["lateDays"] == 0 and st["warnings"] == 0, st and json.dumps(st["stats"]))
    check("Good run: Day 1 report finished before 09:00 Day 2", st and any(t["key"] == "report" and t["doneAt"] is not None and t["doneAt"] < t["due"] for t in st["tasks"]))
    check("Good run: May's OT tip shortened the report", st and st["flags"].get("mayTip"))

def test_full_slacker(page):
    many = lambda r, n=12: [r] * n
    forced = {
        "mosquito": many({"success": False, "bitten": True}), "alarm": many({"success": False, "wakeDelay": 35}),
        "bus": many({"success": False}), "quickmath": many({"success": False, "perf": 0.1}), "emails": many({"success": False, "perf": 0.1}), "stamp": many({"success": False, "perf": 0.1}), "coffee": many({"success": False, "perf": 0.1}), "finalfile": many({"success": False, "perf": 0.1}), "seat": many({"success": False, "perf": 0.1}), "meeting": many({"success": False, "perf": 0, "asleep": True}),
        "lookbusy": many({"success": False, "outcome": "fail", "trust": -8, "extra": 1.5, "deadlineEarlier": False, "appearance": "caught"}),
        "escape": many({"success": False, "escaped": False, "reason": "seen"}),
    }
    states = []
    strat = first_match("新事業", "等下一班", "Hea 住做", "摸魚", "喺枱度", "唔理佢", "瞓覺", "「好，冇問題")
    play(page, forced, strat, observe=states)
    last = [s for s in states if s][-1]
    d2 = next((s for s in states if s and s["day"] == 2 and s["log"].get("2", {}).get("lateMin") is not None), None)
    check("Slacker: late arrival computed from alarm + missed bus (Day 2 arrives 09:40)", d2 and d2["log"]["2"]["lateMin"] == 40, d2 and str(d2["log"]["2"].get("lateMin")))
    check("Slacker: unfinished 09:00 report → warning", any(s and s["warnings"] >= 1 and s["day"] == 2 for s in states))
    check("Slacker: bitten night → poor sleep next morning", d2 and d2["sleepScore"] <= 70, d2 and str(d2["sleepScore"]))
    check("Slacker: 3 warnings → fired (game over)", last["over"] == "fired" or last["warnings"] >= 3, f"warnings={last['warnings']} over={last['over']}")

def test_caught_escape(page):
    many = lambda r, n=12: [r] * n
    forced = {
        "mosquito": many({"success": True, "bitten": False}), "alarm": many({"success": True, "wakeDelay": 0}),
        "bus": many({"success": True}), "quickmath": many({"success": True, "perf": 0.9}), "emails": many({"success": True, "perf": 0.9}), "stamp": many({"success": True, "perf": 0.9}), "coffee": many({"success": True, "perf": 0.9}), "finalfile": many({"success": True, "perf": 0.9}), "seat": many({"success": True, "perf": 0.9}), "meeting": many({"success": True, "perf": 0.9, "asleep": False}),
        "lookbusy": many({"success": True, "outcome": "success", "trust": 2, "extra": 0, "deadlineEarlier": False, "appearance": "working"}),
        "escape": many({"success": False, "escaped": False, "reason": "seen"}),
    }
    states = []
    def strat(p):
        states.append(snap_state(page))
        return first_match("新事業", "專心做", "做「", "喺枱度", "留喺公司 OT", "繼續 OT", "聽日 lunch 前", "「好，冇問題", "執定個袋", "研究", "唔好意思，我今晚有約", "瞓覺", "收埋先")(p)
    play(page, forced, strat)
    d3 = [s for s in states if s and s["day"] == 3]
    last = d3[-1] if d3 else None
    check("Caught at 17:55: escape recorded as caught", last and last["stats"]["caught"] == 1 and last["stats"]["escapes"] == 0)
    check("Caught but work done + insist: left around 18:05", last and any(s["log"]["3"].get("leave") == 3 * 1440 + 18 * 60 + 5 for s in d3 if s["log"].get("3")))
    check("Negotiated presentation deadline to Day 3 12:00", any(t["key"] == "deck" and t["due"] == 3 * 1440 + 12 * 60 for t in last["tasks"]) if last else False)

def test_office(page):
    fresh(page)
    for game in ("printer", "phone", "diary", "server"):
        start_game(page, game, {"diff": 2, "duration": 90})
        page.screenshot(path=str(SHOTS / (game + ".png")))
        check(game+" fits",page.evaluate("document.querySelector('.shift').scrollHeight <= document.querySelector('.shift').clientHeight+1"))
        for _ in range({"printer":8,"phone":5,"diary":5,"server":4}[game]):
            page.wait_for_timeout(230)
            if game == "printer":
                page.wait_for_function("""()=>{const r=s=>document.querySelector(s).getBoundingClientRect();
                    return Math.abs(r('.rail b').x+3-r('.rail i').x-r('.rail i').width/2)<6}""",timeout=4000)
                page.keyboard.press("Space")
            elif game == "phone":
                digits = page.inner_text(".switchboard strong")
                page.wait_for_selector(".nine button:enabled")
                for k in digits: page.keyboard.press(k)
            elif game == "diary":
                order = sorted(range(6), key=page.locator(".agenda b").all_text_contents().__getitem__)
                for i in order: page.locator(".agenda button").nth(i).click()
            else:
                lights = page.locator(".rack button").all_text_contents()
                mask = sum(1<<i for i,t in enumerate(lights) if "●" in t)
                for moves in range(512):
                    result = mask
                    for i in range(9):
                        if moves >> i & 1:
                            for j in range(9):
                                if abs(i%3-j%3)+abs(i//3-j//3)<=1: result ^= 1<<j
                    if not result: break
                for i in range(9):
                    if moves >> i & 1: page.keyboard.press(str(i+1))
        r = wait_result(page, 3)
        check(game+" perfect", r["success"] and r["perf"]==1)
        start_game(page, game, {"duration": .5})
        r = wait_result(page, 3)
        check(game+" timeout", not r["success"] and r["perf"]==0)
        start_game(page, game, {})
        page.click("#g-retry")
        page.click("#g-quit")
        check(game+" quit", wait_result(page)["perf"]==0)

def test_case_games(page):
    from itertools import combinations
    fresh(page)
    for game, rounds in [("cc",5),("receipts",3),("liftload",5),("mic",8)]:
        start_game(page,game,{"diff":2})
        page.screenshot(path=str(SHOTS/(game+".png")))
        check(game+" fits",page.evaluate("document.querySelector('.shift').scrollHeight <= document.querySelector('.shift').clientHeight+1"))
        for i in range(rounds):
            page.wait_for_timeout(210)
            if game=="cc":
                except_mode=page.inner_text(".dispatch p").startswith("除")
                names=page.inner_text(".dispatch b").split("、")
                for j, label in enumerate(page.locator(".addresses button").all_text_contents()):
                    if (label[2:] in names)!=except_mode: page.keyboard.press(str(j+1))
                page.keyboard.press("Space")
            elif game=="liftload":
                goal=int(page.inner_text(".floor b"))
                weights=page.locator(".cargo button").evaluate_all("els=>els.map(b=>parseInt(b.lastChild.textContent))")
                combo=next(c for n in range(1,7) for c in combinations(range(6),n) if sum(weights[j] for j in c)==goal)
                for j in combo: page.keyboard.press(str(j+1))
            elif game=="mic":
                page.keyboard.press("1" if "開咪" in page.inner_text(".call b") else "2")
                page.wait_for_function("i=>OM.debug.mic.score>i",arg=i,timeout=4500)
            else:
                seen={}
                def flip(k):
                    page.keyboard.press(str(k))
                    return page.locator(".receipts-grid button").nth(k-1).inner_text()
                for k in range(1,9,2):
                    a=flip(k); b=flip(k+1)
                    if a!=b:
                        seen.setdefault(a,[]).append(k);seen.setdefault(b,[]).append(k+1)
                        page.wait_for_timeout(690)
                for pair in seen.values():
                    for k in pair: page.keyboard.press(str(k))
        r=wait_result(page,3)
        check(game+" perfect", r['success'] and r['perf']==1)
        start_game(page,game,{"duration":.55})
        check(game+" timeout", not wait_result(page,4)['success'])
        start_game(page,game,{})
        page.click("#g-retry"); page.click("#g-quit")
        check(game+" retry/quit",wait_result(page)['forfeit'])

def test_pause_save(page):
    fresh(page)
    page.evaluate("OM.ui.answer('小遊戲挑戰')")
    page.evaluate("OM.ui.answer('覆晒全公司')")
    page.click("#g-start")
    page.click("#hud-menu")
    t=page.evaluate("OM.debug.cc.t")
    page.keyboard.press("1"); page.keyboard.press("Space")
    page.wait_for_timeout(550)
    check("Arcade pause freezes clock and blocks keyboard",page.evaluate("OM.debug.cc.t")==t and not page.locator(".addresses [aria-pressed=true]").count())
    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    check("Arcade timer resumes",page.evaluate("OM.debug.cc.t")>t)
    page.click("#g-quit");wait_result(page)
    fresh(page)
    page.evaluate("""()=>{let s=OM.core.newState();s.day=3;s.t=4740;s.flags.lingHelped=true;s.log[3]={events:[],sleep:{hours:8}};
        localStorage.setItem('office-madness-save-v1',JSON.stringify(s))}""")
    fresh(page)
    page.evaluate("OM.ui.answer('繼續')")
    check("Legacy save",page.evaluate("OM.main.state.lingRel===35 && OM.main.state.rank===0"))
    page.click("#hud-tasks")
    page.screenshot(path=str(SHOTS/"career.png"))
    page.click("#tp-close")
    page.evaluate("OM.ui.answer()");page.evaluate("OM.ui.answer()");page.evaluate("OM.ui.answer(0)")
    page.click("#g-start")
    page.click("#hud-menu")
    page.click("#menu [data-a=title]")
    page.wait_for_function("OM.ui.pending?.prompt==='放工大作戰'",timeout=3000)
    check("Leave active game",page.locator("#g-body").count()==0)
    page.evaluate("""()=>{let s=JSON.parse(localStorage.getItem('office-madness-save-v1'));s.day=7;s.t=10500;s.log[7]=s.log[3];
        s.rank=1;s.workHistory=['phone'];s.caseWins=3;s.reviews=[{score:87}];localStorage.setItem('office-madness-save-v1',JSON.stringify(s))}""")
    fresh(page)
    page.evaluate("OM.ui.answer('繼續')")
    check("Day 7 HUD",page.inner_text("#hud-day")=="Day 7")
    check("Day 7 save", page.evaluate("OM.main.state.day===7 && OM.main.state.rank===1 && OM.main.state.caseWins===3 && OM.main.state.reviews[0].score===87"))
    page.evaluate("localStorage.removeItem('office-madness-save-v1')")

def test_alternate(page):
    fresh(page)
    page.evaluate("""()=>{const s=OM.core.newState();s.day=4;s.t=6180;s.trust=12;s.log[4]={events:[],sleep:{hours:8}};
        localStorage.setItem('office-madness-save-v1',JSON.stringify(s))}""")
    states=[]
    forced={k:[{"success":False,"perf":0,"bitten":False,"wakeDelay":0,"extra":0,"trust":0,"outcome":"partial"}]*35 for k in
            ["mosquito","bus","alarm","lookbusy","quickmath","stamp","coffee","emails","finalfile"]}
    route=first_match("繼續：","預約公司車","做「","Hea 住做","交原檔","照黃生","留低同 May","用黃生","自己去天台","等黃生","瞓覺")
    play(page,forced,route,observe=states)
    s=[x for x in states if x][-1]
    check("Low score keeps Junior rank", s["over"]=="chapter" and s["rank"]==0 and len(s["reviews"])==2)
    check("Case losses recoverable", s["caseWins"]==0 and s["day"]==7 and s["log"]["7"]["pay"]==700)
    check("Client spin ending",s["flags"].get("verdict")=="spin" and s["lingRel"]<15)

def test_touch(page):
    mobile=page.context.browser.new_page(viewport={"width":360,"height":640},has_touch=True,is_mobile=True)
    mobile.set_default_timeout(4000)
    fresh(mobile)
    mobile.locator("#dlg .opt").nth(1).tap()
    for game in ["覆晒全公司","單據大兜亂","貨𨋢超重","咪高峰未熄"]:
        mobile.get_by_text(game,exact=False).first.tap()
        mobile.tap("#g-start")
        weights=mobile.locator(".cargo button").evaluate_all("els=>els.map(b=>parseInt(b.lastChild.textContent))")
        mobile.locator(".station button").nth(weights.index(min(weights)) if weights else 0).tap()
        check(game+" mobile touch",mobile.evaluate("document.querySelector('.shift').scrollWidth<=document.querySelector('.shift').clientWidth && !!document.querySelector('.station button:is(:disabled,[aria-pressed=true])')"))
        mobile.tap("#g-quit");mobile.tap("#g-done")
    mobile.close()

def test_rpg(page):
    m=page.context.browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
    m.set_default_timeout(5000)
    m.on('pageerror',lambda e: errors.append(str(e)))
    def snap(name):
        m.wait_for_timeout(260)
        m.screenshot(path=str(SHOTS/('rpg-'+name+'.png')))
    def ready():
        m.wait_for_function("!OM.world.busy")
    def pin(key):
        m.locator('[data-place="'+key+'"]').tap()
        ready()
    def advance(to):
        for _ in range(160):
            if m.evaluate(to): return
            state=m.evaluate("""()=>{const p=OM.ui.pending;
             if(!p)return 'wait';
             if(p.type==='playing'||p.title?.startsWith('intro:'))return 'unexpected '+p.title;
             if(p.type!=='choose'){OM.ui.answer();return 'ok'}
             const index=p.opts.findIndex(o=>['new','work','game','yes','ok','sleep','may','hold','proof','play'].includes(o.value)&&!o.disabled);
             OM.ui.answer(index<0?p.opts.findIndex(o=>!o.disabled):index);return 'ok'}""")
            if state=='wait':m.wait_for_timeout(50)
            if 'unexpected' in state:raise RuntimeError(state)
        raise RuntimeError('No match for '+to)
    fresh(m)
    m.evaluate("""()=>{for(const id in OM.games){
      OM.test.forced[id]=Array(60).fill({success:true,perf:1,trust:2,extra:0,outcome:'success',bitten:false,wakeDelay:0,escaped:true})}}""")
    work="OM.ui.pending?.prompt?.includes('點用呢段時間')"
    advance(work)
    m.wait_for_timeout(1600)
    snap('office')
    before=snap_state(m)
    m.locator('[data-place=may]').tap()
    ready()
    m.wait_for_function("OM.ui.pending?.who==='may'")
    ready();snap('visit')
    check("Walk to May spends 10 minutes",snap_state(m)['t']==before['t']+10)
    m.tap('#dlg .line')
    advance(work)
    check("Daily visit gives relationship, disabled on second visit",snap_state(m)["mayRel"]==before["mayRel"]+3 and m.locator('[data-place=may]').count()==0)
    m.evaluate("OM.test.forced.printer=[]")
    pin("printer")
    m.tap("#g-start")
    check("Printer opens actual mini-game",m.locator("#game-root").get_attribute("data-game")=="printer")
    m.tap('#g-quit');m.tap('#g-done')
    m.evaluate("OM.test.forced.printer=[{success:true,perf:1}]")
    advance(work)
    pin('work')
    check('Desk opens task',m.evaluate("OM.ui.pending.prompt.includes('做「')"))
    advance("OM.ui.pending?.prompt==='食晏時間。'")
    snap('pantry');pin('may')
    snap('diner')
    advance("OM.ui.pending?.prompt?.includes('今晚做咩')")
    snap('home');pin('sleep')
    advance("OM.ui.pending?.text?.includes('喂，細聲啲')")
    m.wait_for_timeout(100)
    snap('approach')
    ready()
    check("Gossip approach finishes next to player",m.evaluate("Math.abs(OM.world.actors.may.x-OM.world.actors.me.x)<45"))
    m.tap('#dlg .line');m.tap('#dlg .line')
    snap('gossip')
    check('Three replies appear with May portrait',m.locator('#dlg .opt').count()==3 and m.locator('.portrait').count()==1)
    m.set_viewport_size({'width':360,'height':640})
    snap('compact')
    m.locator('#dlg .opt').first.tap()
    m.tap('#chatlog')
    check('Chat log records choice','對吓版本' in m.inner_text('#menu'))
    m.tap('#menu button')
    advance("OM.ui.pending?.text?.includes('原稿係新人')")
    check("May backs you up on Day 3",snap_state(m)['day']==3 and snap_state(m)['flags']['credit']=='proof')
    m.close()

def test_mobile_layout(page):
    fresh(page)
    page.screenshot(path=str(SHOTS / "m0-title.png"))
    page.evaluate("OM.ui.answer(0)")
    page.wait_for_timeout(300)
    page.screenshot(path=str(SHOTS / "m1-prologue.png"))
    overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("Mobile: no horizontal overflow at 390px", not overflow)

with sync_playwright() as pw:
    import os
    browser = pw.chromium.launch(channel=os.getenv("CHROME_CHANNEL"))
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    tests = [test_mobile_layout, test_rpg, test_alternate, test_touch, test_pause_save, test_case_games, test_office, test_arcade, test_controls, test_alarm, test_quickmath, test_emails, test_stamp, test_coffee, test_meeting, test_finalfile, test_seat, test_lookbusy, test_escape, test_mosquito, test_bus_touch, test_bus, test_full_good, test_full_slacker, test_caught_escape]
    only = sys.argv[1:]
    for fn in tests:
        if only and fn.__name__ not in only: continue
        print(fn.__name__)
        try: fn(page)
        except Exception as e: check(fn.__name__ + " crashed", False, repr(e)[:400])
    browser.close()

fonts = [e for e in errors if "fonts.g" in e or "net::" in e]
real = [e for e in errors if e not in fonts]
check("No JavaScript errors", not real, "; ".join(real[:5]))
passed = sum(1 for r in results if r[1]); print(f"\n{passed}/{len(results)} checks passed")
sys.exit(0 if passed == len(results) else 1)
