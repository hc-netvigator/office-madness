/* Node unit tests for pure rules. Run: node tests/logic.test.js */
const path = require('path');
const src = (f) => path.join(__dirname, '..', 'src', f);
['config.js', 'core.js', 'career.js', 'games/bus.js', 'games/lookbusy.js', 'games/escape.js'].forEach((f) => require(src(f)));
const OM = globalThis.OM, C = OM.core, CFG = OM.CONFIG;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '\n       ', e.message); }
}
const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (v, m = 'expected truthy') => { if (!v) throw new Error(m); };

t('Every work cycle uses all nine games and spaces repeats across cycles', () => {
  const ids = Array.from({length:9}, (_,i)=>i);
  const history = [];
  for (let i=0; i<900; i++) {
    const pool = C.workOptions(ids, [0,1,2], history.slice(-8), i%9);
    ok(pool.length);
    const id = pool[Math.floor(Math.random()*pool.length)];
    ok(!history.slice(-3).includes(id));
    history.push(id);
    if (i%9 === 8) eq(new Set(history.slice(-9)).size,9);
  }
});

t('A legacy checkpoint uses existing favours without resetting money',()=>{
  const s=C.newState();s.money=17;s.flags={lingHelped:true,jasonRival:true};
  OM.career.init(s);eq(s.lingRel,35);eq(s.jasonRel,10);eq(s.money,17);
  s.jasonRel=50;OM.career.init(s);eq(s.jasonRel,50);
});
t('Review thresholds, missed promotion recovery and warning cap',()=>{
  const s=C.newState(); OM.career.init(s);
  s.day=4;s.merit=60;s.trust=75;
  eq(OM.career.review(s).score,70);eq(OM.career.review(s).to,1);
  s.trust=70;eq(OM.career.review(s).to,0);
  s.day=7;s.merit=90;s.trust=75;s.caseWins=4;
  eq(OM.career.review(s).to,1);s.rank=1;
  eq(OM.career.review(s).score,83);eq(OM.career.review(s).to,2);
  s.trust=100;Object.keys(OM.career.team).forEach(k=>s[k]=35);eq(OM.career.review(s).score,100);
  s.rank=0;s.warnings=2;eq(OM.career.review(s).to,0);
});
t('Relationship bounds and penalty floor',()=>{
  const s=C.newState();OM.career.init(s);
  for(const k of Object.keys(OM.career.team)){C.adjust(s,k,200);eq(s[k],100);C.adjust(s,k,-200);eq(s[k],0);}
  s.stats.tasksLate=30;eq(OM.career.review(s).score,0);
});

console.log('Clock & deadlines');
t('fmt formats absolute minutes', () => { eq(C.fmt(C.at(2, 9 * 60 + 5)), '09:05'); eq(C.fmt(C.at(1, 25 * 60)), '01:00'); });
t('"before 09:00" is strict: done at 09:00 is late', () => {
  const due = C.at(2, 9 * 60);
  eq(C.isOnTime(due - 1, due), true); eq(C.isOnTime(due, due), false); eq(C.isOnTime(null, due), false);
});

console.log('Sleep');
t('8 hours, no bite = 100', () => eq(C.sleepScore(C.at(0, 23 * 60), C.at(1, 7 * 60), false), 100));
t('bite costs 30 points', () => eq(C.sleepScore(C.at(0, 23 * 60), C.at(1, 7 * 60), true), 70));
t('5 hours sleep is "poor"', () => eq(C.sleepLevel(C.sleepScore(C.at(1, 26 * 60), C.at(2, 7 * 60), false)), 2));
t('worse sleep → more blur, monotonic', () => { for (let i = 1; i < 4; i++) ok(C.blurFor(i) > C.blurFor(i - 1)); });
t('blur never exceeds 8px (still playable)', () => ok(C.blurFor(9) <= 8));

console.log('Commute & lateness');
t('clean morning arrives 08:45 (15 min buffer)', () => eq(C.fmt(C.arrival({ day: 1 }).arrive), '08:45'));
t('one snooze alone does not make you late', () => eq(C.lateness(C.arrival({ day: 1, wakeDelay: 10 }).arrive, 1).minutesLate, 0));
t('missed bus alone = 5 min late (minor tier)', () => { const l = C.lateness(C.arrival({ day: 1, missedBus: true }).arrive, 1); eq(l.minutesLate, 5); eq(l.trust, -2); eq(l.warning, 0); });
t('taxi after missed bus recovers time', () => ok(C.arrival({ day: 1, missedBus: true, taxi: true }).arrive < C.arrival({ day: 1 }).arrive));
t('31+ min late gives a warning', () => eq(C.lateness(C.at(1, 9 * 60 + 31), 1).warning, 1));
t('lateness tiers are proportional', () => { eq(C.lateness(C.at(1, 9 * 60 + 10), 1).trust, -2); eq(C.lateness(C.at(1, 9 * 60 + 11), 1).trust, -5); });

console.log('Work');
t('efficiency range 0.5–1.5 when played', () => { eq(C.efficiency({ mode: 'game', perf: 0, energy: 80 }), 0.5); eq(C.efficiency({ mode: 'game', perf: 1, energy: 80 }), 1.5); });
t('low energy reduces efficiency', () => ok(C.efficiency({ mode: 'auto', energy: 20 }) < C.efficiency({ mode: 'auto', energy: 80 })));
t('finishing early returns unused time', () => {
  const r = C.workOn({ hours: 1, progress: 0 }, 120, 1.5); eq(r.finished, true); eq(r.used, 40);
});
t('3h report at 100% needs exactly 3h', () => { const r = C.workOn({ hours: 3, progress: 0 }, 180, 1); eq(r.finished, true); eq(r.used, 180); });

const B=OM.busLogic;
t('Both orientations and all three courses can be finished using normal jumps',()=>{
  for(const d of [0,1,2])for(const sign of [-1,1]){
    const s=B.create(d,sign);
    let goal=1;
    while(!s.over){
      const p=s.pads[goal];
      const dx=p.x-s.x,dz=p.z-s.z;
      const jump=s.ground>=0&&dz<=5.08;
      B.step(s,1/120,{jump,x:Math.max(-1,Math.min(1,dx*2)),z:Math.max(0,Math.min(1,dz*3))});
      if(s.ground===goal)goal++;
      eq(s.hits,0,'lost footing at '+goal);
    }
    ok(s.success);
  }
});
t('A fall returns to the last flag without resetting time',()=>{
  const s=B.create(1);s.cp=4;s.ground=-1;s.y=-4;
  B.step(s,.01,{x:0,z:0});eq(s.ground,4);eq(s.z,20);eq(s.hits,1);ok(s.t>0);
});
t('Orange platforms collapse and the bus departs at the deadline',()=>{
  const s=B.create(2),p=s.pads[7];Object.assign(s,{ground:7,x:p.x,z:p.z,y:p.y});p.life=.02;
  for(let i=0;i<3000;i++)B.step(s,.01,{x:0,z:0});
  ok(s.over&&!s.success&&s.hits===1);
});

console.log('Look Busy rules');
const LB = OM.lookBusyRules.evaluate;
t('genuine worker never gets punished', () => {
  for (const c of ['honest', 'bluff', 'clarify', 'numbers']) for (const pr of [10, 50, 100]) {
    const r = LB('genuine', c, { progressPct: pr, onTrack: pr >= 50, allDone: pr === 100 });
    ok(r.outcome !== 'fail' && r.extra === 0, `${c}/${pr} punished`);
  }
});
t('bluffing with low progress backfires (earlier deadline)', () => ok(LB('working', 'bluff', { progressPct: 30 }).deadlineEarlier));
t('caught slacking + bluff is the worst option', () => {
  const opts = ['honest', 'bluff', 'clarify', 'numbers'].map((c) => LB('caught', c, {}).trust);
  eq(Math.min(...opts), LB('caught', 'bluff', {}).trust);
});

console.log('Office Escape simulation');
const E = OM.escapeLogic;
t('map is rectangular and has S and E', () => { E.MAP.forEach((r) => eq(r.length, E.W)); ok(E.MAP.join('').includes('S') && E.MAP.join('').includes('E')); });
t('a path exists from desk to lift', () => ok(E.bfs(1, 17, 13, 1).length > 0));
t('every patrol waypoint is reachable', () => { for (const w of [...E.PATROL, ...E.HUNT]) ok(E.bfs(8, 3, w.x, w.y).length > 0 || (w.x === 8 && w.y === 3), `wp ${w.x},${w.y}`); });
t('standing still at the desk until the end = caught or late, never escaped', () => {
  const sim = E.createSim(); while (!sim.result) E.step(sim, 1 / 30, {}); eq(sim.result.escaped, false);
});
t('walls block sight (boss in office cannot see the desk)', () => {
  const sim = E.createSim(); ok(!E.canSee(sim, 1.5, 17.5));
});
t('the lift does nothing without punching out', () => {
  const sim = E.createSim(); sim.player.x = 13.5; sim.player.y = 1.5; sim.t = 70;
  sim.boss.x = 1.5; sim.boss.y = 15.5; sim.boss.route = [{ x: 1, y: 15, wait: 999 }];
  for (let i = 0; i < 30 * 5; i++) E.step(sim, 1 / 30, {});
  ok(!sim.result || !sim.result.escaped, 'escaped without punching');
});
t('reaching the lift before 18:00 does not count', () => {
  const sim = E.createSim(); sim.player.x = 13.5; sim.player.y = 1.5;
  sim.boss.x = 1.5; sim.boss.y = 15.5; sim.boss.route = [{ x: 1, y: 15, wait: 999 }];
  for (let i = 0; i < 30 * 10; i++) E.step(sim, 1 / 30, {});
  ok(!sim.result, 'escaped too early');
});

/* A simple bot proves the level is winnable: follow the BFS path to the lift, but
   only step forward when neither the current nor next tile is visible to the boss
   and he is not close; otherwise wait (hidden if on a plant). */
function lookaheadSafe(sim, x, y, secs = 3) {
  const c = JSON.parse(JSON.stringify(sim)); c.boss.route = sim.boss.route; c.opts = sim.opts;
  c.player.x = -50; c.player.y = -50; // keep the clone from reacting to the player
  for (let i = 0; i < secs * 15; i++) {
    E.step(c, 1 / 15, {});
    if (E.canSee(c, x, y, false) || Math.hypot(c.boss.x - x, c.boss.y - y) < 1.2) return false;
  }
  return true;
}
/* A cautious bot proves the level is winnable: follow the pantry route, only step
   onto a tile the boss won't see in the next ~2 s, otherwise wait (or back off). */
function bot() {
  const sim = E.createSim();
  const route = [{ x: 1, y: 8 }, { x: 1, y: 6 }, { x: 3, y: 6 }, { x: 3, y: 4 }, { x: 4, y: 2 }, { x: 6, y: 1 }];
  let leg = 0, frame = 0, input = {}, prev = null;
  while (!sim.result) {
    const p = sim.player, tx = Math.floor(p.x), ty = Math.floor(p.y);
    if (leg < route.length - 1 && tx === route[leg].x && ty === route[leg].y) leg++;
    const goal = sim.punched ? { x: 13, y: 1 } : sim.clock >= E.OFF_AT ? { x: 1, y: 1 } : route[leg];
    if (frame++ % 3 === 0) {
      input = {};
      if (tx === goal.x && ty === goal.y) {
        const dx = goal.x + 0.5 - p.x, dy = goal.y + 0.5 - p.y;
        if (Math.hypot(dx, dy) > 0.08) input = { dx: dx * 3, dy: dy * 3 };
      } else {
        const next = E.bfs(tx, ty, goal.x, goal.y)[0];
        const go = (t) => { const dx = t.x + 0.5 - p.x, dy = t.y + 0.5 - p.y, d = Math.hypot(dx, dy) || 1; input = { dx: dx / d, dy: dy / d }; };
        const hereSafe = (E.tile(tx, ty) === 'H') || lookaheadSafe(sim, p.x, p.y);
        if (next && lookaheadSafe(sim, next.x + 0.5, next.y + 0.5)) { prev = { x: tx, y: ty }; go(next); }
        else if (!hereSafe && prev && lookaheadSafe(sim, prev.x + 0.5, prev.y + 0.5)) go(prev);
        else if (!hereSafe && next) go(next); // exposed either way: commit
      }
    }
    E.step(sim, 1 / 30, input);
  }
  return sim.result;
}
t('a cautious bot can win the escape (winnability)', () => {
  const r = bot();
  console.log(`       bot result: ${JSON.stringify(r)}`);
  ok(r.escaped, 'bot never escaped');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
