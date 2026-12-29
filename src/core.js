/* Office Madness — pure rules: the single authoritative clock, sleep, commute,
   lateness, work efficiency, deadlines, game state. No DOM in this file, so it
   runs under Node for the unit tests. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const C = OM.CONFIG;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round1 = (v) => Math.round(v * 10) / 10;

  /* ---------- clock: t = absolute minutes since 00:00 of Day 0 ---------- */
  const at = (day, minuteOfDay) => day * 1440 + minuteOfDay;
  const dayOf = (t) => Math.floor(t / 1440);
  const minuteOf = (t) => ((t % 1440) + 1440) % 1440;
  function fmt(t) {
    const m = Math.round(minuteOf(t));
    const h = Math.floor(m / 60) % 24;
    return String(h).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  function fmtDur(min) {
    min = Math.round(min);
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' 分鐘';
    return m ? `${h} 個鐘 ${m} 分` : `${h} 個鐘`;
  }

  /* ---------- deadlines: "before 09:00" means strictly before ---------- */
  const isOnTime = (doneAt, due) => doneAt != null && doneAt < due;

  /* ---------- sleep ---------- */
  function sleepScore(bedT, wakeT, bitten) {
    const hours = Math.max(0, (wakeT - bedT) / 60);
    const base = Math.min(hours, C.sleep.idealHours) / C.sleep.idealHours * 100;
    return clamp(Math.round(base - (bitten ? C.sleep.mosquitoBitePenalty : 0)), 0, 100);
  }
  function sleepLevel(score) {
    const th = C.sleep.thresholds;
    if (score >= th[0]) return 0;
    if (score >= th[1]) return 1;
    if (score >= th[2]) return 2;
    return 3;
  }
  // Sleep affects the alarm (blur) and morning energy. It deliberately does NOT
  // also slow the bus game — one cause, one direct effect (no double penalty).
  const blurFor = (level) => C.sleep.blurPx[clamp(level, 0, 3)];
  const morningEnergy = (score) => clamp(Math.round(35 + 0.65 * score), 0, 100);

  /* ---------- commute & punctuality ---------- */
  function arrival({ day, wakeDelay = 0, missedBus = false, taxi = false }) {
    const leave = at(day, C.clock.wake) + wakeDelay + C.clock.ready;
    let arrive;
    if (!missedBus) arrive = leave + C.clock.busCommute;
    else if (taxi) arrive = leave + C.clock.taxiWaste + C.clock.taxiCommute;
    else arrive = leave + C.clock.busCommute + C.clock.missedBusDelay;
    return { leave, arrive };
  }
  function lateness(arriveT, day) {
    const minutesLate = Math.max(0, Math.round(arriveT - at(day, C.clock.workStart)));
    const tier = C.lateness.find((x) => minutesLate <= x.max);
    return { minutesLate, ...tier };
  }

  /* ---------- work ---------- */
  function efficiency({ mode, perf = 0, energy, location = 'office' }) {
    let eff = mode === 'auto' ? C.work.autoEff : C.work.baseEff + clamp(perf, 0, 1);
    if (location === 'home') eff *= C.work.homeEffMult;
    if (energy < C.work.lowEnergy) eff *= C.work.lowEnergyMult;
    return round1(eff * 100) / 100;
  }
  /* Spend up to `minutes` of in-game time on a task at `eff`.
     Finishing early hands the unused time back. */
  function workOn(task, minutes, eff) {
    const remaining = Math.max(0, task.hours - task.progress);
    const capacity = (minutes / 60) * eff;
    if (capacity >= remaining) {
      return { gained: remaining, used: Math.ceil((remaining / eff) * 60), finished: true };
    }
    return { gained: capacity, used: minutes, finished: false };
  }
  function energyCost(minutes, overtime) {
    const rate = overtime ? C.work.otDrainPerHour : C.work.drainPerHour;
    return Math.round((minutes / 60) * rate);
  }

  /* ---------- state ---------- */
  function newState() {
    const s = C.start;
    return {
      version: 1,
      day: 0,
      t: at(0, 22 * 60),
      money: s.money, energy: s.energy, trust: s.trust,
      mayRel: s.mayRel, keungRel: s.keungRel, analysis: s.analysis,
      merit: s.merit, warnings: s.warnings,
      sleepScore: 90,
      bedT: null,
      bitten: false,
      tasks: [],
      flags: {},
      upgrades: { repellentNights: 0, smartAlarm: false },
      log: {},
      stats: { otMinutes: 0, lateDays: 0, onTimeLeaves: 0, escapes: 0, caught: 0, tasksOnTime: 0, tasksLate: 0 },
      over: null,
    };
  }
  function dayLog(st, day = st.day) {
    if (!st.log[day]) st.log[day] = { events: [], otMinutes: 0 };
    return st.log[day];
  }
  function addTask(st, def) {
    const task = { progress: 0, doneAt: null, submitted: false, resolved: false, mandatory: true, ...def };
    st.tasks.push(task);
    return task;
  }
  const task = (st, id) => st.tasks.find((x) => x.id === id);
  const openTasks = (st) => st.tasks.filter((x) => x.doneAt == null && !x.resolved);
  const nextOpenTask = (st) => openTasks(st).sort((a, b) => a.due - b.due)[0] || null;

  function adjust(st, key, delta) {
    const lim = { energy: [0, 100], trust: [0, 100], mayRel: [0, 100], keungRel: [0, 100], jasonRel: [0, 100], lingRel: [0, 100], analysis: [0, 100] }[key];
    st[key] = lim ? clamp(st[key] + delta, lim[0], lim[1]) : st[key] + delta;
    return st[key];
  }
  const canAfford = (st, price) => st.money >= price;

  // Keep a full cycle plus three previous choices to space out repeats at the boundary.
  function workOptions(ids, preferred, history, cycleSize) {
    const excluded = history.slice(-Math.max(3, cycleSize));
    const available = ids.filter(id => !excluded.includes(id));
    const matches = available.filter(id => preferred.includes(id));
    return matches.length ? matches : available;
  }

  OM.core = {
    workOptions,
    clamp, at, dayOf, minuteOf, fmt, fmtDur, isOnTime,
    sleepScore, sleepLevel, blurFor, morningEnergy,
    arrival, lateness, efficiency, workOn, energyCost,
    newState, dayLog, addTask, task, openTasks, nextOpenTask, adjust, canAfford,
  };
})(typeof window !== 'undefined' ? window : globalThis);
