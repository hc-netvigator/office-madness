# 放工大作戰 · Office Madness — RPG Edition v0.6.8

Open `docs/index.html` on GitHub Pages or use the self-contained downloadable `dist/index.html` on a local modern browser. This is a seven-workday Cantonese office comedy with 20 standalone Arcade challenges. All game code, illustrations and synthesized sound effects are embedded. The original background recording is embedded in the offline build and streamed only after a player gesture in the Pages build. Google Fonts are optional.

## RPG Edition
- The seven-day career is playable as a walkable pixel-art office, with interactive desks, autonomous coworkers, pantry, home, outdoor and meeting scenes. Use WASD or arrow keys, click/tap the floor, or use the mobile direction pad. Press E or tap the interaction button near a colleague/object. Direct action shortcuts also move the character to the action.
- Open **狀態 / Status** (I on keyboard) to see all attributes, XP, level, energy, sleep, cash, trust, warnings, relationships, promotion details, equipment and current quests. Each 100 XP grants a level and 2 skill points. Each point trains an attribute by 5, up to 100.
- Skills have in-game effects: Analysis & Focus improve work efficiency; Analysis 30 unlocks the existing hints; Communication increases positive relationship gains; Stamina reduces work energy cost; Composure increases the boss-check reaction window. Earn XP from completed tasks, successful work/office mini-games, meetings with colleagues, case wins, courses and escape. Repeated activities have daily limits, and arcade games do not grant career XP.
- Optional 45-minute focus sprints and the once-daily pantry break create meaningful time management choices. Dialogue and choices remain in the original Cantonese comedy style; Desktop has a large side-by-side map and dialogue panel, mobile keeps the portrait layout.
- Local save migration preserves existing character data and relationships. Morning checkpoints remain the save boundary; reloading/restarting a day returns XP and attributes to that morning, together with other progress.
- Career saves and arcade records retain their original keys. Audio preferences use a separate key.

## Play

逼巴士 · 天橋障礙賽 is a 12-jump race to a double-decker bus. Use the left thumbstick with the jump button, or WASD / arrows and Space. Green flags save position, purple platforms move, and orange platforms collapse. Falls return you to the last flag while time keeps running. Easy, Medium and Hard allow 45, 36 and 29 seconds. The new course has separate Arcade stars from the old lane runner.

In 鬧鐘大作戰, find the vibrating clock and tap 停針 or press Space as the red hand crosses the green arc. Each hit reverses and accelerates the hand and shrinks the arc. Easy requires 2 hits in 22 seconds, Medium 3 in 18, and Hard 4 in 15. Each miss costs 2 seconds and Hard removes one hit. The smart alarm widens the arc. Snoozing adds 10 in-game minutes and resets the dial.

- Pick 新事業 to start a career or 小遊戲挑戰 to practise on 易, 中 or 難. Arcade stars are stored per game and difficulty.
- Use 職涯 to see your job, salary, colleagues, review criteria and open tasks. 選單 or Escape pauses play. The story menu can restart a morning or return to the title. The game pauses when you switch tabs during a mini-game.
- Morning saves and Arcade records use localStorage. Existing morning checkpoints on the same browser and origin can resume. A downloaded copy cannot access saves made on GitHub Pages. A finished career clears its morning save.
- Days 1–3 introduce the job, the boss's surprise assignments, a dispute over credit and a stealthy escape. Days 4–7 follow a duplicate refund, a missing cancellation slip, an archive search and a client call. After Day 3, the optional $45 shuttle skips two commute challenges. Poor sleep can still delay arrival.
- The nine ordinary work games rotate without repeats within a cycle. The four additional case challenges each appear once in the story and are available immediately in Arcade.

| Day | Challenge | Controls | Ally |
|---|---|---|---|
| 4 | 覆晒全公司？ | Select recipients by tapping or pressing digits. Send with Space. | May |
| 5 | 單據大兜亂 | Match duplicate receipts by tapping cards or pressing digits. | 阿 Ling |
| 6 | 貨𨋢超重 | Load and unload crates to reach the exact capacity. | 肥強 |
| 7 | 咪高峰未熄！ | Choose live (1) or muted (2) before each meter fills. | Jason |

Colleagues with at least 35 affinity help in their challenge. Lunch, dialogue, credit and case outcomes affect support. A loss can be repaired at a cost of 45 minutes or 5 boss trust. It still counts as a missed case point opportunity.

## Career rules

| Role | Monthly HK$ | Daily HK$ |
|---|---:|---:|
| Junior Analyst | 15,400 | 700 |
| Analyst | 18,700 | 850 |
| Senior Analyst | 23,100 | 1,050 |

These are fictional balance settings. Each workday pays one twenty-second of the monthly salary. A promotion immediately awards the monthly difference as a one-time bonus. The new daily rate takes effect the next workday. Day 7 ends the story.

Days 4 and 7 each allow one step up. Analyst requires 70 points and Senior Analyst requires 83. Two warnings block promotion. Three end the career. Ratings allocate up to 40 points for on-time delivery, 20 for trust, 15 for punctuality, 12 for coworker support and 13 for successful case games. Each warning costs 10 and each missed deadline costs 2. The first review caps delivery at six on-time tasks and the final review at nine.

## Development

Edit `src/`, then run `python3 build.py` to build both `dist/index.html` (offline, embedded audio) and `docs/index.html` (Pages, relative audio asset). The original music file is `docs/audio/office-bgm.mp3`; keep that file alongside the Pages build. Publishing is separate.

- `src/main.js` contains the story flow, case choices, payouts, menu and arcade.
- `src/career.js` contains ratings, relationships and checkpoint migration.
- `src/core.js`, `config.js` and `story.js` contain clock, economy, game state, tasks and dialogue.
- `src/games/office.js` implements the four case games and four work games. Other mini-games have individual files under `src/games/`.
- `src/ui.js`, `art.js`, `audio.js`, `style.css` and `index.template.html` supply the browser interface.

## Verification

Run `node tests/logic.test.js` and `node tests/rpg.test.js`. New interface checks: `CHROME_CHANNEL=chrome python3 tests/rpg_ui.py`. Browser tests use Python Playwright with Chromium or the environment variable `CHROME_CHANNEL=chrome` for installed Chrome. Build before running them.

```sh
python3 tests/e2e.py test_mobile_layout test_pause_save test_case_games test_arcade test_controls test_full_good test_full_slacker test_caught_escape
python3 tests/e2e.py test_alternate test_touch
```

Career tests script choices and supply mini-game outcomes. Case game tests use browser controls. Touch tests use phone emulation. The alternate route starts with a constructed Day 4 checkpoint. The v05 logs cover these selected checks. Earlier logs are historical.

## Boss Madness (0.6.2 preview)

12 original management directives; introductory paperless-office order plus a seeded non-repeating daily pool. Three responses: practical clarification, costly compliance, or a skill-gated workaround. Time, boss trust, energy, coworker relationships, and unfinished task workload change; the daily report, status and week-end results record the cost. Older morning saves migrate without changing money, relationships, rank or tasks.

## Rush-hour commute (0.6.3 preview)

Continuous 96m street–skybridge–crosswalk–bus stop route, physical construction barriers and cones, drainage channels, puddles, animated pedestrians and two lanes of traffic. Jump genuinely clears low obstacles; sidestep pedestrians and stop for a clear crossing. Four safe-position checkpoints, timer and collision penalties. Keyboard and simultaneous touch movement/jump.

## 17:55 Quick Challenge (0.6.4 preview)

An isolated title-screen path straight into an absurd directive, with 12 scenarios, real choice and clock effects, a choice about work still due tomorrow, result receipt, and replay. No career or arcade save reads/writes in the mode.

## Office Politics & RPG shop (0.6.5 preview)
- Seven gear items across clothes, laptop and accessory slots. Purchases use career cash; equip/unequip is free. Clothes change the character sprite and Charisma; laptops increase real task efficiency; accessories improve attributes.
- Six extra missions (two attempts per day), displayed chances based on effective attributes; success pays money and XP, alters relationships/trust/merit. Failure still consumes time and energy.
- Four office personalities with differing routines and agendas; twelve political encounters (one/day from day 2), relationship/attribute-dependent decisions, changes to actual work hours and review-relevant merit.
- Status shows six attributes, base + equipment bonus, owned items, mission odds, and colleague agendas. Existing morning saves migrate; quick and arcade remain separate.
- Quick and arcade modes remain separate from career saves.

## Specialist skills (0.6.6 preview)
Five additional trainable skills: IT (technical task chances and mini-game time), Leadership (co-worker task assistance and team mission unlock), Negotiation (mission pay and boss trust thresholds), Time Management (shorter missions/ordinary desk visits), Stealth (slower detection in the escape mini-game). Gear contributes to specialist stats; training uses the shared XP points. Existing saves start new skills at 20, no bonus. Two specialist missions unlock at skill 30.

## Escape the Boss arcade entry (0.6.7 preview)
The existing stealth escape mini-game is now featured first under Mini-game Challenge instead of buried at the end of the 20-game list. Bilingual name and full controls, same three difficulty settings and existing star records. No change to career story or save keys.


## Audio pass (0.6.8)
Original Gemini/Lyria instrumental background recording, edited into a looping, level-matched game asset. On the first deliberate interaction the music starts, then loops; master mute, independent music and effects volume sliders and page-local preference persistence. Paused play and hidden tabs silence both music and effects. The browser version fetches the recording on demand. The single-file download includes it, so it also works offline.

Procedural, non-recorded effects model key switches, rubber stamp impacts, coffee pouring, footsteps, warning coughs, phone alarm, mosquito buzz, jump/impact, boss detection and the office punch clock. Distinct feedback with compression to avoid overwhelming the soundtrack. No gameplay, progression, or save schema changes beyond the already-tested v0.6.7 features.

Audio verification: `CHROME_CHANNEL=chrome python3 tests/audio_ui.py`; all existing Node suites and the escape, specialist, quick, progression browser regression checks also run before release.
