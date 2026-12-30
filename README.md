# 放工大作戰 · Office Madness — RPG Edition v0.6.1

Open `docs/index.html` in a modern browser. This is a seven-workday Cantonese office comedy with 20 standalone Arcade challenges. All game code, illustrations and synthesized sound effects are embedded. Google Fonts are optional.

## RPG Edition
- The seven-day career is playable as a walkable pixel-art office, with interactive desks, autonomous coworkers, pantry, home, outdoor and meeting scenes. Use WASD or arrow keys, click/tap the floor, or use the mobile direction pad. Press E or tap the interaction button near a colleague/object. Direct action shortcuts also move the character to the action.
- Open **狀態 / Status** (I on keyboard) to see all attributes, XP, level, energy, sleep, cash, trust, warnings, relationships, promotion details, equipment and current quests. Each 100 XP grants a level and 2 skill points. Each point trains an attribute by 5, up to 100.
- Skills have in-game effects: Analysis & Focus improve work efficiency; Analysis 30 unlocks the existing hints; Communication increases positive relationship gains; Stamina reduces work energy cost; Composure increases the boss-check reaction window. Earn XP from completed tasks, successful work/office mini-games, meetings with colleagues, case wins, courses and escape. Repeated activities have daily limits, and arcade games do not grant career XP.
- Optional 45-minute focus sprints and the once-daily pantry break create meaningful time management choices. Dialogue and choices remain in the original Cantonese comedy style; Desktop has a large side-by-side map and dialogue panel, mobile keeps the portrait layout.
- Local save migration preserves existing character data and relationships. Morning checkpoints remain the save boundary; reloading/restarting a day returns XP and attributes to that morning, together with other progress.
- This is a separate preview branch/copy; the live GitHub Pages version and original local work have not been overwritten.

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

Edit `src/`, run `python3 build.py`, then copy `dist/index.html` to `docs/index.html` for a Pages deployment. The archive includes a ready-to-play docs build. Publishing is separate.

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
