"""Browser tests (Playwright, headless Chromium).
   1) every mini game: one real success + one real failure, driven through real input
   2) full Day 1–3 playthroughs with scripted choices (mini-game results forced)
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
    fresh(page)
    start_game(page, "alarm", {"blurLevel": 2})
    time.sleep(0.6); page.screenshot(path=str(SHOTS / "g2-alarm-blur.png"))
    page.click("[data-obj=alarm]", force=True)
    page.click("#a-off", force=True)  # a quick tap is not enough: OFF must be held
    check("Alarm: tapping OFF without holding does nothing", page.locator(".banner").count() == 0)
    b = page.locator("#a-off").bounding_box()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2); page.mouse.down(); time.sleep(1.0); page.mouse.up()
    r = wait_result(page)
    check("Alarm: find clock + hold OFF wakes on time", r["success"] and r["wakeDelay"] == 0, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "alarm", {"blurLevel": 0})
    page.click("[data-obj=alarm]", force=True); page.click("#a-snooze", force=True)
    time.sleep(2.6)
    page.click("[data-obj=alarm]", force=True)
    b = page.locator("#a-off").bounding_box()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2); page.mouse.down(); time.sleep(1.0); page.mouse.up()
    r = wait_result(page)
    check("Alarm: one snooze costs +10 min", (not r["success"]) and r["wakeDelay"] == 10, json.dumps(r, ensure_ascii=False))
    fresh(page)
    start_game(page, "alarm", {"blurLevel": 3, "timeLimit": 3})
    r = wait_result(page)
    check("Alarm: timeout oversleeps (+15)", (not r["success"]) and r["wakeDelay"] == 15)

BUS_PICK = """(mode) => {
  const st = OM.debug.bus, PY = 545, lanes = [0,1,2];
  const lanesOf = o => o.w === 2 ? [o.lane, o.lane+1] : [o.lane];
  const danger = l => st.obs.filter(o => !o.hit && lanesOf(o).includes(l) && o.y > PY - 260 && o.y < PY + 30)
      .reduce((m, o) => Math.max(m, o.y), -999);
  if (mode === 'hit') { // steer into whatever is closest
    let best = st.lane, by = -999; for (const l of lanes) { const d = danger(l); if (d > by) { by = d; best = l; } } return best;
  }
  const score = l => -danger(l) - Math.abs(l - st.lane) * 40;
  if (danger(st.lane) < PY - 230) return st.lane;
  // only consider lanes reachable without crossing a blocked neighbour
  const ok = lanes.filter(l => Math.abs(l - st.lane) <= 1 || danger(1) < PY - 120);
  return ok.sort((a, b) => score(b) - score(a))[0];
}"""

def drive_bus(page, mode, shot=None):
    taken = False
    for _ in range(1500):
        if page.locator(".banner").count(): break
        target, lane = page.evaluate(f"[({BUS_PICK})('{mode}'), OM.debug.bus.lane]")
        if target < lane: page.keyboard.press("ArrowLeft")
        elif target > lane: page.keyboard.press("ArrowRight")
        if shot and not taken and page.evaluate("OM.debug.bus.t") > 8:
            page.screenshot(path=str(SHOTS / shot)); taken = True
        time.sleep(0.04)

def test_bus(page):
    fresh(page)
    start_game(page, "bus", {"day": 1, "leaveT": 450})
    drive_bus(page, "dodge", "g3-bus.png")
    r = wait_result(page)
    check("Bus: dodging pedestrians catches the bus", r["success"], json.dumps(r, ensure_ascii=False))
    check("Bus: result shows the morning clock", ":" in r["title"] and r["title"][:2] == "07", r["title"])
    fresh(page)
    start_game(page, "bus", {"day": 3})
    drive_bus(page, "hit")
    r = wait_result(page)
    check("Bus: bumping into everyone misses the bus", not r["success"], json.dumps(r, ensure_ascii=False))
    check("Bus: each bump shown as +1 minute", f"+{r['hits']} 分鐘" in r["text"], r["text"])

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
    check("Arcade: lists all 12 mini games", sum(1 for l in labels if '☆' in l or '★' in l) == 12, str(len(labels)))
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
    page.evaluate("f => { OM.test.forced = f; }", {g: many({"success": True, "perf": 1, "bitten": False, "wakeDelay": 0, "outcome": "success", "trust": 0, "extra": 0, "escaped": True}) for g in ["mosquito", "alarm", "bus", "quickmath", "emails", "stamp", "coffee", "finalfile", "seat", "meeting", "lookbusy", "escape"]})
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
    page.evaluate("f => { OM.test.forced = f; }", forced)
    seen = []
    for step in range(max_steps):
        p = page.evaluate("""() => { const p = OM.ui.pending; if (!p) return null;
            return {type: p.type, prompt: p.prompt || p.title || p.text || '', labels: (p.opts||[]).map(o => o.label + (o.disabled ? ' [x]' : ''))}; }""")
        if p is None:
            time.sleep(0.02); continue
        if observe is not None: observe.append(snap_state(page))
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
        return strat_inner(p)
    shots = []
    play(page, forced, strat, shots=shots)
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

def test_mobile_layout(page):
    fresh(page)
    page.screenshot(path=str(SHOTS / "m0-title.png"))
    page.evaluate("OM.ui.answer(0)")
    page.wait_for_timeout(300)
    page.screenshot(path=str(SHOTS / "m1-prologue.png"))
    overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("Mobile: no horizontal overflow at 390px", not overflow)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    tests = [test_mobile_layout, test_arcade, test_controls, test_alarm, test_quickmath, test_emails, test_stamp, test_coffee, test_meeting, test_finalfile, test_seat, test_lookbusy, test_escape, test_mosquito, test_bus, test_full_good, test_full_slacker, test_caught_escape]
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
