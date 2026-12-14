# 放工大作戰 Office Madness — Day 1–3 playable prototype (v0.3)

**Play:** https://hc-netvigator.github.io/office-madness/ (GitHub Pages, serves `docs/index.html`)

## What's new in v0.3
- **小遊戲挑戰 (mini-games-only mode)** from the title screen: all 12 mini games, 易 / 中 / 難, best ★★★ saved per game and difficulty.
- **3 new mini games:** 會議唔好瞓 (stay awake, nod when watched, pop quiz), 搵真 Final 版 (find the exact file among fake "finals"), 茶餐廳搶位 (whack-a-mole seat grab at lunch).
- **Harder:** mosquitoes crawl on your face and come 3–4 at a time; the alarm needs OFF *held* 1 s, the cat moves it, a toy clock fakes it, and it's never fully sharp; the bus has denser crowds, a flyer guy who chases your lane, and less spare time.
- **Richer story:** day title cards, Jason (rival who borrows your data and takes credit), 阿 Ling (help her and she helps you), the Day 2 "fewer meetings" meeting, Jason getting caught at 17:50 before your escape, and a 「後來……」 epilogue that changes with your choices plus a Week 2 teaser.
- The 選單 button now stays reachable above every card and mini game.

## Update the game
Edit files in `src/`, run `python3 build.py`, then copy `dist/index.html` to `docs/index.html` and push. GitHub Pages republishes within about a minute.

## What's new in v0.2
- **Pause menu** (選單 / Esc): continue, restart today from 07:00, new game, leave to title. Every mini game has **重玩** (restart) and **放棄** (quit = counts as a loss), and **再玩一次** on the result.
- **Mosquito is harder:** more and faster mosquitoes, up to 2–4 landing at once, mosquitoes dodge missed swats, striped 花腳蚊 need two slaps, and slapping your own face 3 times wakes you up (fail).
- **Bus Rush shows the real morning clock:** bus leaves 15 in-game minutes after you do (35 s), every bump = +1 minute.
- **Quick Math has 3 levels** that ramp with your streak (★ → ★★★): carrying, full times tables, division, office word problems.
- **3 new work mini games**, rotated so you rarely get the same one twice: Email 分類 (swipe sort, scam emails), 蓋印大作戰 (stamp only approvals on a speeding belt), 老細嘅咖啡 (memorise the boss's order; he changes his mind).
- **Random office incidents** (cake money, boss's "早晨" sticker, jammed printer, egg tarts…) with one-tap choices.
- **Daily grade S–D** for how much of your time you reclaimed.


A mobile-first browser game in plain HTML/CSS/JavaScript. No engine, no build tools to install, no assets to license: every graphic is original vector art and every sound is synthesized with WebAudio.

## Run it

- **Play:** open `dist/index.html` in any modern browser (phone or desktop). It is one self-contained file and works offline, apart from the Google font.
- **Rebuild after editing `src/`:** `python3 build.py` (this concatenates `src/` into `dist/index.html`).
- **Unit tests:** `node tests/logic.test.js` (needs Node 18+).
- **Browser tests:** `pip install playwright && playwright install chromium`, then `python3 tests/e2e.py`. Screenshots go to `tests/shots/`.

Controls: tap or click everywhere. On desktop, keys 1–9 pick options, Enter continues, ←/→ steer in Bus Rush, WASD/arrows + Shift move in Office Escape.

## Why this stack

| Option | Verdict |
|---|---|
| **Vanilla JS + Canvas/DOM (chosen)** | Runs anywhere with one file, so it's easy to share and test. The four DOM-heavy games (dialogue, alarm, quick math, look busy) are easier in HTML than in an engine. |
| Phaser | Would help with sprites, tweens and tilemaps once real art arrives. Worth adopting for the escape and bus games if they grow. Overkill for the current scope. |
| Godot | Best fit for a native store release later. Its web export is heavier and slower to iterate on for a text-heavy prototype. |

## Project structure

```
src/
  config.js        all balance numbers (start stats, clock, prices, difficulty)
  core.js          pure rules: one authoritative clock, sleep, commute, lateness, work efficiency, deadlines, state
  story.js         all dialogue and task definitions (Cantonese), separate from logic
  main.js          day-by-day flow (async scripts), evening, summaries, endings, save/continue
  ui.js            HUD, scenes, dialogue/choice/card prompts, mini-game host
  art.js           vector scenes and character busts
  audio.js         synthesized SFX (buzz, alarm, footsteps, cough…)
  games/*.js       the six mini games; each exposes start(host, params, done)
tests/             Node unit tests + Playwright end-to-end tests + results
build.py           bundles src → dist/index.html
```

Every mini game shares one interface: `start(host, params, done(result))`. Game rules that matter for balance (bus lane generation, look-busy outcomes, the escape simulation) are pure functions, so they're unit-tested headlessly.

## Implemented-feature checklist (spec §16)

| # | Must-have | Status |
|---|---|---|
| 1 | Player controls | ✅ Tap/swipe/keyboard in all games; joystick + sprint in Escape |
| 2 | Time and day progression | ✅ One absolute in-game clock; Day 0 night → Day 3 evening |
| 3 | Money and energy | ✅ Fares, taxi, lunches, dinner, course, shop, drinks; energy drains with work and OT |
| 4 | Sleep quality | ✅ Hours slept + mosquito bite (+ relaxing evening) → blur level + morning energy |
| 5 | Clock-in and lateness | ✅ Alarm delay + missed bus/taxi → arrival time → graduated penalties |
| 6 | Six mini games | ✅ All six playable with real win/lose (see tests) |
| 7 | Day 1–3 story and dialogue | ✅ Victim → Recognition → Resistance, Cantonese dialogue |
| 8 | Tasks and work progress | ✅ Hours-based tasks, efficiency from performance, early-finish time refund |
| 9 | Boss with scripted behaviour | ✅ 17:55 assignments, surprise check, patrol AI with 4 states |
| 10 | May and 肥強 interactive | ✅ Lunch info, OT tip, help with the deck, coughing signal, patrol map |
| 11 | Deadlines and consequences | ✅ Strict "before 09:00"; one penalty per missed deadline; warnings → fired |
| 12 | Evening activities | ✅ Work at home, relax, Excel course, online shop, drinks (after escaping) |
| 13 | Day-end result screen | ✅ Arrival, departure/OT, sleep, money, trust, warnings, tasks, HR memo |
| 14 | Restart and replay | ✅ New career, continue from the start of the current day (localStorage), chapter end → title |

Extra design changes made while building (see the critique for why):
- **The boss sees honest work.** If you choose to work, Look Busy acknowledges it and can't punish you. Bluffing with low progress moves your deadline *earlier*.
- **Efficiency trade-off.** Finishing early lets you submit now (+trust, but you get given more work) or hold the work back and enjoy the time.
- **Punch clock in Office Escape.** You must punch out at the pantry at 18:00, then reach the lift. This turns "wait until 18:00" into a two-phase stealth run instead of standing at the lift.
- **Sleep affects only the alarm and energy, not the bus game.** This avoids a death spiral where one bad night stacks penalties.
- **15-minute commute buffer.** One snooze alone never makes you late; two failures do.
- **Day 1 lateness can't cost a warning** (tutorial day).

## Partially implemented

- **Skills:** only Analysis is active. It grows by playing Quick Math and the Excel course, and at 30 it greys out one wrong answer. Communication and Stealth exist only as dialogue gates (trust and relationship thresholds).
- **Relationships:** single numbers for May and 肥強. Personal favour, professional trust and coworker respect are not yet separate.
- **Projects:** tasks have hours, deadlines, stages and quality effects, but there are no *optional* Projects, NPC competition or credit disputes (one scripted credit-stealing joke on Day 3).
- **Upgrades:** mosquito repellent (bypasses the game for 2 nights) and smart alarm (one level less blur, plus a glow). No car, housing or transport upgrades.
- **Jason / 阿 Ling:** Jason is referenced (delegation choice when caught), not playable.

## Not implemented

Days 4+ and open-ended scheduling · promotion and management · the reversed Look Busy · Game Over from bankruptcy or energy collapse (energy only blocks work and causes a forced nap) · Rank Checkpoint · leaderboards · the other 19 work mini games · real art and audio assets · accessibility pass (screen-reader labels exist only on key controls).

## Known limitations

- Saves are per-browser and per-device (localStorage). "Continue" restarts the current day from waking up.
- The escape is proven winnable by a cautious bot (unit test), but it is not yet tuned with human players. The boss patrol is deterministic, so it becomes learnable after a few runs.
- Four work mini games rotate; the "Hea 住做" (auto) option still skips them.
- Text is Cantonese-only. There's no English toggle.
- Audio starts after the first tap (a browser rule).

## Test results (this build)

- `node tests/logic.test.js`: **29/29 passed**: clock and deadlines, sleep and blur, commute and lateness tiers, work efficiency, 10,000 bus rows never forming a wall, Look Busy rules, escape map/vision/punch-clock rules, escape winnability bot.
- `python3 tests/e2e.py`: see `tests/e2e-results.txt`: one real success and one real failure for each of the 12 mini games, arcade mode, retry/quit buttons, pause menu restart/leave, driven through real clicks and keys; three full Day 1–3 playthroughs (diligent, slacker → fired, caught at 17:55 → negotiated); no JavaScript errors; no horizontal overflow at 390 px.

Full logs: `tests/unit-results.txt`, `tests/e2e-results.txt`.

## Recommended next milestone: "Week One" (Days 4–7)

1. Turn Day 4+ into a **weekly planner**: assigned work plus 2–3 optional Projects with NPC competition (Jason claims one if you don't).
2. Add more work mini games (Spreadsheet Error Detection, Boss Changes Requirements) so Projects draw from different pools.
3. Give the boss **personality-driven variation** (patrol schedule shuffles, some days no 17:55 ambush, some days two).
4. Add the **first promotion check** at the end of Week One, using merit, trust, punctuality and warnings.
5. Run **5–10 human playtests** to tune the escape and the commute buffer before adding more content.
