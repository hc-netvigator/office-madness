/* Office Madness — game flow. Days are async scripts over one authoritative clock (state.t). */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const C = OM.core, CFG = OM.CONFIG, ui = OM.ui, S = OM.STORY;
  const SAVE_KEY = 'office-madness-save-v1';
  let st = null, dayStart = null;

  /* ---------------- helpers ---------------- */
  const adv = (min) => { st.t += min; ui.hud(); };
  const setT = (t) => { st.t = Math.max(st.t, t); ui.hud(); };
  const log = () => C.dayLog(st);
  function change(list) { // [[key, delta, label]]
    const shown = [];
    for (const [k, d, label] of list) { if (!d) continue; C.adjust(st, k, d); shown.push([label, d]); }
    ui.deltas(shown);
  }
  const spend = (amount, why) => { st.money -= amount; log().events.push(`${why} −$${amount}`); ui.deltas([['$', -amount]]); };
  function addTask(key, due, extra = {}) {
    const def = S.tasks[key];
    const t = C.addTask(st, { ...def, id: def.id + '-' + st.day + '-' + st.tasks.length, key, due, assigned: st.t, ...extra });
    ui.toast(`新工作：${t.name}（${C.fmtDur(t.hours * 60)}）`, 'task');
    return t;
  }
  const taskBy = (key) => st.tasks.filter((t) => t.key === key).slice(-1)[0];
  const pct = (t) => Math.round(Math.min(1, t.progress / t.hours) * 100);
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ }
  }
  function loadSave() {
    try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  /* apply penalties for tasks whose deadline has passed (once per task) */
  async function resolveDue() {
    for (const t of st.tasks) {
      if (t.penalized || t.due > st.t) continue;
      if (t.doneAt != null && C.isOnTime(t.doneAt, t.due)) continue;
      if (t.doneAt == null || !C.isOnTime(t.doneAt, t.due)) {
        t.penalized = true;
        st.stats.tasksLate++;
        const p = t.penalty || {};
        change([['trust', p.trust, 'Boss 信任']]);
        if (p.warning) { st.warnings += p.warning; ui.toast('收到警告！', 'down'); }
        log().events.push(`「${t.name}」過咗死線`);
        if (t.key === 'format' || t.key === 'extra') t.resolved = true; // small chores just get dropped
      }
    }
    checkFired();
  }
  function checkFired() { ui.hud(); if (st.warnings >= CFG.maxWarnings) st.over = 'fired'; }
  const urgentTasks = () => C.openTasks(st).filter((t) => !t.penalized && t.due <= C.at(st.day + 1, 12 * 60)).sort((a, b) => a.due - b.due);
  function markDone(t) {
    t.doneAt = st.t;
    const onTime = C.isOnTime(t.doneAt, t.due);
    if (onTime) { st.stats.tasksOnTime++; st.merit += 10; }
    ui.toast(`完成「${t.name}」${onTime ? '' : '（遲咗）'}`, onTime ? 'up' : 'down');
    log().events.push(`完成「${t.name}」 ${C.fmt(st.t)}`);
  }

  /* ---------------- work ---------------- */
  const WORK_GAMES = {
    quickmath: { title: 'Excel 地獄：快速計數', body: () => `<p>45 秒內盡量答啱。<b>連續答啱會升級</b>（★ → ★★★）。答得越快越準，用嘅時間越少。</p><p class="small">鍵盤 1–4 或者直接撳答案。${st.analysis >= CFG.work.hintAt ? '你嘅分析技能會刪走一個錯答案。' : `分析技能到 ${CFG.work.hintAt} 會解鎖提示（而家 ${st.analysis}）。`}</p>` },
    emails: { title: 'Email 分類', body: () => '<p>老細、客戶、公司部門 → <b>要做</b>；廣告、中獎、可疑連結 → <b>刪走</b>。</p><p class="small">左右掃張卡、撳掣，或者 ← →。小心扮老細嘅呃人 email。</p>' },
    stamp: { title: '蓋印大作戰', body: () => '<p>文件喺輸送帶上面行。<b>只有「請批核」</b>行入黃色框嗰陣先蓋印。越嚟越快。</p><p class="small">撳「蓋印！」、撳輸送帶，或者空白鍵。蓋錯辭職信，後果自負。</p>' },
    coffee: { title: '老細嘅咖啡', body: () => '<p>記住黃經理點咩咖啡，然後<b>憑記憶</b>沖返出嚟。</p><p class="small">第二杯開始，佢會中途改主意。</p>' },
    finalfile: { title: '搵真 Final 版', body: () => '<p>黃經理要<b>一個指定檔案</b>。Drive 入面有十個「最終版」，搵啱嗰個。</p><p class="small">睇清楚版本號、尾綴同埋副檔名。拎錯 −2 秒。</p>' },
  };
  const WORK_POOLS = { report: ['quickmath', 'stamp', 'finalfile', 'coffee'], email: ['emails', 'quickmath', 'finalfile'], deck: ['stamp', 'coffee', 'finalfile', 'emails'], default: Object.keys(WORK_GAMES) };
  let lastWorkGame = null;
  function pickWorkGame(task) {
    const pool = (WORK_POOLS[task.kind] || WORK_POOLS.default).filter((g) => g !== lastWorkGame);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  async function workSession(task, minutes, { location = 'office', overtime = false } = {}) {
    if (st.energy < CFG.work.minEnergyToWork) {
      await ui.say('sys', '你眼都擘唔開，打咗幾個字就瞓咗喺鍵盤度……');
      adv(Math.min(minutes, 60)); return { finished: false, used: 60, collapsed: true };
    }
    const game = pickWorkGame(task);
    const G = WORK_GAMES[game];
    const mode = await ui.choose(`做「${task.name}」（仲差 ${C.fmtDur((task.hours - task.progress) * 60)}）`, [
      { label: `專心做：${G.title}`, sub: '做得好，效率最高 150%', value: 'game' },
      { label: 'Hea 住做（跳過小遊戲）', sub: `效率 ${Math.round(C.efficiency({ mode: 'auto', energy: st.energy, location }) * 100)}%`, value: 'auto' },
    ]);
    let eff, perf = null;
    if (mode === 'game') {
      lastWorkGame = game;
      const r = await ui.runGame(game, { taskName: task.name, kind: task.kind, analysis: st.analysis }, {
        tag: `工作 · 呢局代表最多 ${C.fmtDur(minutes)}`, title: G.title, body: G.body(),
      });
      perf = r.perf;
      eff = C.efficiency({ mode: 'game', perf, energy: st.energy, location });
      change([['analysis', CFG.work.analysisPerSession, '分析技能']]);
    } else eff = C.efficiency({ mode: 'auto', energy: st.energy, location });
    const r = C.workOn(task, minutes, eff);
    task.progress += r.gained;
    const before = st.t;
    adv(r.used);
    if (overtime || C.minuteOf(before) >= CFG.clock.offTime || C.dayOf(before) > st.day) { st.stats.otMinutes += r.used; log().otMinutes += r.used; }
    change([['energy', -C.energyCost(r.used, overtime), '精神']]);
    ui.toast(`效率 ${Math.round(eff * 100)}% · 用咗 ${C.fmtDur(r.used)}`);
    if (r.finished) markDone(task);
    return r;
  }

  /* a block of office time: work, slack, maybe a boss encounter */
  /* short random office incidents: one line, two choices, instant effect */
  const EVENTS = [
    { who: 'may', text: '同事生日，夾錢買蛋糕，每人 $50。', opts: [['夾！', { money: -50, mayRel: 5 }, '大家都記得你有份。'], ['扮聽唔到', { mayRel: -3 }, 'May 望咗你一眼。']] },
    { who: 'wong', text: '黃經理喺 WhatsApp group 傳咗張「早晨」長輩圖。', opts: [['即刻覆「早晨黃生！」', { trust: 2 }, '黃經理覺得你好有團隊精神。'], ['已讀不回', { trust: -1 }, '黃經理：「點解得你未覆？」']] },
    { who: 'sys', text: '影印機卡紙，成條隊等緊你。', opts: [['自己拆開整', { time: 15, mayRel: 3 }, '雙手黑晒，但大家當你係英雄。'], ['靜靜雞走開', {}, '下一個人發現咗……佢望住你。']] },
    { who: 'keung', text: '「茶水間有人請食蛋撻，快啲！」', opts: [['衝去食', { energy: 8, time: 10 }, '仲係熱嘅！'], ['專心做嘢', {}, '你聽到大家喺度讚好好食……']] },
    { who: 'hr', text: '「請於今日內完成 45 分鐘網上防火課程。」', opts: [['開住條片，靜音', {}, '你部電腦學識咗防火。'], ['認真睇晒', { time: 45, energy: -3, trust: 1 }, '你而家知道滅火筒放喺邊。']] },
    { who: 'sys', text: 'IT 話你部電腦要即刻更新，需時 20 分鐘。', opts: [['等佢更新', { time: 20, energy: 4 }, '望住個進度條發呆，竟然有啲 healing。'], ['撳「稍後提醒」', {}, '佢五分鐘後再問你。']] },
    { who: 'wong', text: '「我部手機唔知點解冇聲，你幫我睇下？」', opts: [['幫佢開返聲', { trust: 3, time: 10 }, '原來佢開咗靜音。'], ['「我唔太識喎……」', { trust: -1 }, '佢去咗搵 Jason。']] },
    { who: 'keung', text: '「我中咗馬仔，請大家飲奶茶！你要凍定熱？」', opts: [['凍奶茶少甜', { energy: 6, keungRel: 3 }, '肥強記得你嘅口味。'], ['唔使喇，多謝', {}, '肥強：「咁客氣做乜。」']] },
  ];
  async function officeEvent() {
    const ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    const pickI = await ui.choose(ev.text, ev.opts.map(([label], i) => ({ label, value: i })), ev.who === 'sys' ? null : ev.who);
    const [, eff, line] = ev.opts[pickI];
    if (eff.money) spend(-eff.money, '夾錢');
    change([['trust', eff.trust, 'Boss 信任'], ['mayRel', eff.mayRel, 'May 好感'], ['keungRel', eff.keungRel, '肥強好感'], ['energy', eff.energy, '精神']]);
    if (eff.time) adv(eff.time);
    await ui.say('sys', line);
  }

  async function workBlock(endT, { encounter = null } = {}) {
    let encountered = false, evented = false;
    while (st.t < endT - 4 && !st.over) {
      if (!evented && (log().events.filter((e) => e === 'event').length < 2) && Math.random() < 0.4) {
        evented = true; log().events.push('event');
        await officeEvent();
        if (st.t >= endT - 4) break;
      }
      const task = C.nextOpenTask(st);
      const opts = [];
      if (task) opts.push({ label: `做「${task.name}」`, sub: `進度 ${pct(task)}% · 死線 Day ${C.dayOf(task.due)} ${C.fmt(task.due)} 前`, value: 'work' });
      else opts.push({ label: '執下 file、預備聽日嘅嘢', sub: '真係做緊嘢，不過冇咩新進度', value: 'prep' });
      opts.push({ label: '摸魚：睇片、上網', sub: '精神 +10，但可能俾人捉到', value: 'slack' });
      const choice = await ui.choose(`${C.fmt(st.t)} — ${C.fmt(endT)}：點用呢段時間？`, opts);

      const doEnc = encounter && !encountered && (encounter === 'always' || (choice === 'slack' ? Math.random() < 0.6 : Math.random() < 0.3));
      if (doEnc) { encountered = true; await bossCheck(choice === 'slack', task); if (st.over) return; }

      if (choice === 'work') {
        const r = await workSession(task, endT - st.t);
        if (r.finished && !task.submitted && C.minuteOf(st.t) < 16 * 60 + 30 && st.day < 3 && task.key !== 'format' && task.key !== 'extra') await earlySubmit(task);
      } else {
        if (choice === 'slack') { change([['energy', 10, '精神']]); log().events.push('摸咗魚'); }
        setT(endT);
      }
    }
    setT(endT);
  }

  async function earlySubmit(task) {
    const v = await ui.choose(`「${task.name}」提早搞掂咗！而家 ${C.fmt(st.t)}。`, [
      { label: '即刻交畀黃經理', sub: 'Boss 信任 +4……但佢可能會覺得你好得閒', value: 'now' },
      { label: '收埋先，放工前先交', sub: '自己慢慢過，唔好咁快俾人知', value: 'hold' },
    ]);
    task.submitted = true;
    if (v === 'now') {
      change([['trust', 4, 'Boss 信任']]);
      await ui.lines([['wong', '咁快？好！咁你咁得閒，幫我將份 deck 排靚啲，放工前畀我。'], ['sys', '（做得快 = 有多啲嘢做。歡迎嚟到職場。）']]);
      addTask('format', C.at(st.day, CFG.clock.offTime));
    } else ui.toast('收埋咗。放工前會自動交。');
  }

  async function bossCheck(slacking, task) {
    const open = C.openTasks(st);
    const cur = task || open[0];
    const startOfDay = C.at(st.day, CFG.clock.workStart);
    const expected = Math.max(0, Math.min(1, (st.t - startOfDay) / (9 * 60))) * 100;
    const p = cur ? pct(cur) : 100;
    const params = {
      slacking, taskName: cur ? cur.name : '聽日嘅嘢', progressPct: p, onTrack: p >= expected - 10, allDone: !cur,
      mayWarn: st.mayRel >= 30, keungWarn: !!st.flags.keungSignal, knowsNumbers: !!st.flags.knowsNumbers,
    };
    const r = await ui.runGame('lookbusy', params, {
      tag: '突擊檢查', title: '扮工大師',
      body: slacking
        ? '<p>你喺度摸魚。<b>留意上面走廊</b>：腳步聲、人影、同事咳嗽。一有動靜就<b>撳下面 Excel 嗰格</b>，再打幾個數。</p><p class="small">之後要答黃經理問題。講大話未必係最好。</p>'
        : '<p>你專心做緊嘢。黃經理行緊過嚟……</p><p class="small">真係做緊嘢會被認出。之後要答佢問題。</p>',
    });
    change([['trust', r.trust, 'Boss 信任']]);
    log().events.push(`突擊檢查：${r.title}`);
    if (r.extra) addTask('extra', C.at(st.day, CFG.clock.offTime), { hours: r.extra });
    if (r.deadlineEarlier && cur && cur.due > C.at(st.day, 17 * 60)) { cur.due = C.at(st.day, 17 * 60); ui.toast(`「${cur.name}」死線提早到 17:00！`, 'down'); }
  }

  /* ---------------- daily segments ---------------- */
  async function night(nightIndex) {
    st.bedT = st.t;
    ui.scene('bedroom-night', `${C.fmt(st.t)} 瞓覺`);
    let bitten = false;
    if (st.upgrades.repellentNights > 0) {
      st.upgrades.repellentNights--;
      await ui.say('sys', '你噴咗蚊怕水。一夜都冇蚊。');
    } else {
      const r = await ui.runGame('mosquito', { night: nightIndex }, {
        tag: '夜晚', title: '拍蚊大作戰',
        body: '<p>有蚊！撐 <b>30 秒</b>。蚊<b>落咗喺塊面</b>會出紅圈倒數：<b>2 秒內</b>拍走佢。佢會喺你塊面度爬。</p><p class="small">花腳蚊要拍兩下。拍空打中自己塊面 3 次，你會醒晒。</p>',
      });
      bitten = !!r.bitten;
    }
    st.bitten = bitten;
    st.day += 1;
    const wake = C.at(st.day, CFG.clock.wake);
    let score = C.sleepScore(st.bedT, wake, bitten);
    if (st.flags.relaxed) score = Math.min(100, score + 8);
    st.flags.relaxed = false;
    st.sleepScore = score;
    st.energy = C.morningEnergy(score);
    st.t = wake;
    C.dayLog(st).sleep = { hours: Math.round(((wake - st.bedT) / 60) * 10) / 10, score, bitten };
  }

  async function morning() {
    dayStart = JSON.parse(JSON.stringify(st));
    save();
    const dc = S.dayCards[st.day];
    if (dc) await ui.card({ title: `${dc[0]}：${dc[1]}`, body: `<p class="big">${dc[2]}</p>`, button: '起身', tone: 'daycard' });
    ui.scene('bedroom', `Day ${st.day} 07:00`);
    const lvl = C.sleepLevel(st.sleepScore);
    const sl = C.dayLog(st).sleep;
    await ui.say('sys', `Day ${st.day}，07:00。琴晚瞓咗 ${sl.hours} 個鐘${sl.bitten ? '，仲俾蚊叮咗' : ''}。狀態：${CFG.sleep.levelNames[lvl]}。`);
    const a = await ui.runGame('alarm', { blurLevel: lvl, smartAlarm: st.upgrades.smartAlarm, diff: Math.min(2, st.day - 1) }, {
      tag: '朝早', title: '鬧鐘大作戰',
      body: `<p>搵出響緊嘅鬧鐘，<b>撳住 OFF</b> 一秒。小心唔好撳咗<b>貪睡（SNOOZE）</b>，每次 +10 分鐘。隻貓會撥走個鐘，玩具鐘會扮響。</p><p class="small">瞓得越差，畫面越矇（今日：${CFG.sleep.levelNames[lvl]}${st.upgrades.smartAlarm ? '，智能鬧鐘幫你清楚一級' : ''}）。鬧鐘會震、聲音會由佢嘅方向嚟。「揉眼」可以清楚 1.6 秒，但用 3 秒時間。</p>`,
    });
    st.t = C.at(st.day, CFG.clock.wake) + a.wakeDelay;
    C.dayLog(st).alarm = a;
    ui.hud();
    adv(CFG.clock.ready);
    ui.scene('street', `${C.fmt(st.t)} 出門口`);
    const b = await ui.runGame('bus', { day: st.day, leaveT: C.minuteOf(st.t) }, {
      tag: '返工路上', title: '逼巴士',
      body: '<p>自動向前跑，<b>只需要左右閃</b>。上面個鐘係真時間：<b>每撞一個人 +1 分鐘</b>。巴士準時開，唔等人。</p><p class="small">手機：左右掃 / 撳左右邊 / 撳 ◀ ▶。電腦：← → 或 A D。紅色「!」= 嗰個人就嚟轉線或者停低。</p>',
    });
    let missed = !b.success, taxi = false;
    if (missed) {
      const v = await ui.choose('巴士開走咗。點算？', [
        { label: `截的士（$${CFG.prices.taxi}）`, sub: '快過下一班巴士好多', value: 'taxi', disabled: !C.canAfford(st, CFG.prices.taxi), why: '唔夠錢' },
        { label: '等下一班巴士', sub: `大約遲 ${CFG.clock.missedBusDelay} 分鐘`, value: 'wait' },
      ]);
      taxi = v === 'taxi';
    }
    const { arrive } = C.arrival({ day: st.day, wakeDelay: a.wakeDelay, missedBus: missed, taxi });
    if (taxi) spend(CFG.prices.taxi, '的士'); else spend(CFG.prices.bus, '巴士');
    st.t = arrive;
    C.dayLog(st).bus = { success: b.success, taxi };
    // clock in
    ui.scene('office', `${C.fmt(st.t)} 打卡`);
    const late = C.lateness(st.t, st.day);
    log().arrive = st.t; log().lateMin = late.minutesLate;
    if (late.minutesLate > 0) {
      st.stats.lateDays++;
      await ui.say('sys', `打卡：${C.fmt(st.t)}。${late.label}（遲咗 ${late.minutesLate} 分鐘）。`);
      change([['trust', late.trust, 'Boss 信任']]);
      if (late.warning && st.day === 1) await ui.say('wong', '第一日就遲成咁？今次當你未識路。聽日再咁就唔係講笑。');
      else if (late.warning) { st.warnings += late.warning; ui.toast('嚴重遲到：收到警告', 'down'); checkFired(); }
    } else await ui.say('sys', `打卡：${C.fmt(st.t)}。準時！`);
    if (st.t < C.at(st.day, CFG.clock.workStart)) setT(C.at(st.day, CFG.clock.workStart));
  }

  async function lunch(kind) {
    setT(C.at(st.day, CFG.clock.lunchStart));
    ui.scene('pantry', '12:00 食晏');
    const opts = [];
    opts.push({ label: `同 May 食茶餐廳（$${CFG.prices.lunchMay}）`, sub: '同事關係 +，可能聽到有用情報', value: 'may', disabled: !C.canAfford(st, CFG.prices.lunchMay), why: '唔夠錢' });
    if (kind === 'd3') opts.push({ label: `請肥強食飯（$${CFG.prices.lunchKeung}）`, sub: '佢知道黃經理嘅巡邏路線', value: 'keung', disabled: !C.canAfford(st, CFG.prices.lunchKeung), why: '唔夠錢' });
    opts.push({ label: '喺枱度食麵包（$15）', sub: '慳錢，順手做多 30 分鐘嘢', value: 'desk' });
    const v = await ui.choose('食晏時間。', opts);
    const D = S[kind];
    if (v === 'may' || v === 'keung') {
      const r = await ui.runGame('seat', { diff: Math.min(2, st.day - 1) }, {
        tag: '12:58 茶餐廳', title: '茶餐廳搶位',
        body: '<p>午飯繁忙時間！見到<b>空位</b>即刻撳，幫同事搶位。</p><p class="small">唔好撳紙巾霸位，亦唔好同黃經理搭枱。</p>',
      });
      if (!r.success) { await ui.say('sys', '冇位……你哋買外賣返公司食，冇得唞。'); change([['energy', -5, '精神']]); }
    }
    if (v === 'may') {
      spend(CFG.prices.lunchMay, '同 May 食晏');
      await ui.lines(D.lunchMay);
      change([['mayRel', 8, 'May 好感'], ['energy', 5, '精神']]);
      if (kind === 'd1') st.flags.knowsNumbers = true;
      if (kind === 'd2') st.flags.knowsPattern = true;
    } else if (v === 'keung') {
      spend(CFG.prices.lunchKeung, '請肥強食飯');
      await ui.lines(D.lunchKeung);
      change([['keungRel', 10, '肥強好感'], ['energy', 5, '精神']]);
      st.flags.showRoute = true; st.flags.keungSignal = true;
    } else {
      spend(15, '麵包');
      await ui.lines(D.lunchDesk);
      const t = C.nextOpenTask(st);
      if (t) { const r = C.workOn(t, 30, CFG.work.autoEff); t.progress += r.gained; if (r.finished) markDone(t); }
    }
    setT(C.at(st.day, CFG.clock.lunchEnd));
    ui.scene('office', '13:00 開工');
  }

  /* after the 17:55 ambush: decide what to do with urgent work */
  async function afterWork() {
    setT(C.at(st.day, CFG.clock.offTime));
    // quietly hand in anything finished but held back
    st.tasks.forEach((t) => { if (t.doneAt != null) t.submitted = true; });
    await resolveDue();
    if (st.over) return;
    let otInOffice = false;
    for (;;) {
      const urgent = urgentTasks();
      if (!urgent.length) break;
      const t = urgent[0];
      const v = await ui.choose(`${C.fmt(st.t)}。「${t.name}」仲差 ${C.fmtDur((t.hours - t.progress) * 60)}，死線 Day ${C.dayOf(t.due)} ${C.fmt(t.due)} 前。`, [
        { label: '留喺公司 OT', sub: `每節 ${CFG.work.otSession} 分鐘，精神消耗大`, value: 'ot', disabled: st.energy < CFG.work.minEnergyToWork, why: '精神唔夠' },
        { label: '帶返屋企做', sub: `先搭車返屋企（${CFG.clock.homeCommute} 分鐘），之後喺屋企做`, value: 'home' },
        ...(otInOffice ? [] : [{ label: '唔理佢，走先', sub: '今晚自由。聽朝面對後果。', value: 'leave' }]),
      ]);
      if (v === 'ot') {
        ui.scene('office', `${C.fmt(st.t)} OT 中`);
        if (!otInOffice && st.day === 1 && !st.flags.mayTip) {
          st.flags.mayTip = true;
          await ui.lines(S.d1.mayTip);
          const rep = taskBy('report'); if (rep) rep.hours = Math.max(rep.progress + 0.1, rep.hours - 0.5);
          change([['mayRel', 4, 'May 好感']]);
        }
        otInOffice = true;
        const r = await workSession(t, CFG.work.otSession, { overtime: true });
        if (r.collapsed) break;
        if (urgentTasks().length) {
          const more = await ui.choose(`${C.fmt(st.t)}。繼續？`, [
            { label: '繼續 OT', value: 'more' },
            { label: '收工返屋企（剩低嘅返屋企再算）', value: 'home' },
          ]);
          if (more === 'home') break;
        }
      } else if (v === 'leave') { log().leftUnfinished = true; break; }
      else break;
    }
    log().leave = st.t;
    if (C.minuteOf(st.t) === CFG.clock.offTime && C.dayOf(st.t) === st.day) st.stats.onTimeLeaves++;
    spend(CFG.prices.bus, '巴士');
    adv(CFG.clock.homeCommute);
  }

  async function evening() {
    ui.scene('home', `${C.fmt(st.t)} 返到屋企`);
    spend(CFG.prices.dinner, '晚飯');
    adv(30); change([['energy', 5, '精神']]);
    const done = new Set();
    for (;;) {
      const latest = C.at(st.day, CFG.clock.latestBed);
      if (st.t >= latest) { await ui.say('sys', '凌晨兩點。你唔記得自己幾時瞓著咗。'); break; }
      const urgent = urgentTasks()[0];
      const opts = [];
      if (urgent) opts.push({ label: `做「${urgent.name}」`, sub: `仲差 ${C.fmtDur((urgent.hours - urgent.progress) * 60)} · 喺屋企效率 ×${CFG.work.homeEffMult}`, value: 'work', disabled: st.energy < CFG.work.minEnergyToWork, why: '精神唔夠' });
      if (st.day === 3 && st.flags.escapedToday && !done.has('drinks')) opts.push({ label: `同 May、肥強去飲嘢（$${CFG.prices.drinks}，2 個鐘）`, sub: '慶祝準時放工！同事關係 ++', value: 'drinks', disabled: !C.canAfford(st, CFG.prices.drinks), why: '唔夠錢' });
      if (!done.has('relax')) opts.push({ label: '煲劇打機（1 個鐘）', sub: '放鬆啲，今晚瞓得好啲', value: 'relax' });
      if (!done.has('course')) opts.push({ label: `上網學 Excel（$${CFG.prices.course}，90 分鐘）`, sub: '分析技能 +6（到 30 解鎖答題提示）', value: 'course', disabled: !C.canAfford(st, CFG.prices.course), why: '唔夠錢' });
      if (!done.has('shop')) opts.push({ label: '網購（10 分鐘）', sub: '蚊怕水、智能鬧鐘', value: 'shop' });
      opts.push({ label: '瞓覺', sub: `而家瞓，可以瞓 ${Math.round(((C.at(st.day + 1, CFG.clock.wake) - st.t) / 60) * 10) / 10} 個鐘`, value: 'sleep' });
      const v = await ui.choose(`${C.fmt(st.t)}，屋企。今晚做咩？`, opts);
      if (v === 'sleep') break;
      if (v === 'work') await workSession(urgent, CFG.work.otSession, { location: 'home', overtime: true });
      if (v === 'relax') { done.add('relax'); adv(60); st.flags.relaxed = true; change([['energy', 6, '精神']]); }
      if (v === 'course') { done.add('course'); spend(CFG.prices.course, 'Excel 課程'); adv(90); change([['analysis', 6, '分析技能']]); }
      if (v === 'drinks') { done.add('drinks'); spend(CFG.prices.drinks, '飲嘢'); await ui.lines(S.d3.drinks); adv(120); change([['mayRel', 8, 'May 好感'], ['keungRel', 8, '肥強好感']]); }
      if (v === 'shop') await shop(done);
    }
  }

  async function shop(done) {
    adv(10);
    for (;;) {
      const v = await ui.choose(`網購。你有 $${st.money}。`, [
        { label: `蚊怕水（$${CFG.prices.repellent}）`, sub: '之後兩晚唔使拍蚊', value: 'rep', disabled: !C.canAfford(st, CFG.prices.repellent) || st.upgrades.repellentNights > 0, why: st.upgrades.repellentNights > 0 ? '已經有' : '唔夠錢' },
        { label: `智能鬧鐘（$${CFG.prices.smartAlarm}）`, sub: '會發光同震，朝早清楚一級', value: 'alarm', disabled: !C.canAfford(st, CFG.prices.smartAlarm) || st.upgrades.smartAlarm, why: st.upgrades.smartAlarm ? '已經有' : '唔夠錢' },
        { label: '唔買喇', value: 'back' },
      ]);
      if (v === 'back') break;
      if (v === 'rep') { spend(CFG.prices.repellent, '蚊怕水'); st.upgrades.repellentNights = 2; }
      if (v === 'alarm') { spend(CFG.prices.smartAlarm, '智能鬧鐘'); st.upgrades.smartAlarm = true; }
    }
    done.add('shop');
  }

  /* S–D grade for "time reclaimed" today */
  function dayGrade(L, sleepHrs) {
    let sc = 25 - Math.min(25, L.lateMin || 0);
    const leftOnTime = L.leave != null && L.leave <= C.at(st.day, 18 * 60 + 10);
    sc += leftOnTime ? 35 : Math.max(0, 35 - (L.otMinutes || 0) / 6);
    const today = st.tasks.filter((t) => C.dayOf(t.due) === st.day || (C.dayOf(t.due) === st.day + 1 && C.minuteOf(t.due) <= 12 * 60));
    sc += Math.min(30, today.filter((t) => t.doneAt != null && C.isOnTime(t.doneAt, t.due)).length * 10);
    sc -= today.filter((t) => t.penalized).length * 15;
    if (sleepHrs >= 7) sc += 10;
    const g = sc >= 85 ? 'S' : sc >= 70 ? 'A' : sc >= 55 ? 'B' : sc >= 40 ? 'C' : 'D';
    return { g, score: Math.round(sc), label: { S: '準時放工之神', A: '生存專家', B: '普通打工仔', C: '公司嘅電池', D: '人肉 OT 機' }[g] };
  }

  async function endOfDay() {
    const L = log();
    const nextWake = C.at(st.day + 1, CFG.clock.wake);
    const hrs = Math.round(((nextWake - st.t) / 60) * 10) / 10;
    const leave = L.leave != null ? C.fmt(L.leave) : '—';
    const ot = L.otMinutes || 0;
    const tasks = st.tasks.filter((t) => t.assigned >= C.at(st.day, 0) || (t.doneAt == null && !t.resolved)).map((t) => {
      const s = t.doneAt != null ? (C.isOnTime(t.doneAt, t.due) ? '準時完成' : '遲咗完成') : (st.t >= t.due ? '過咗死線' : `${pct(t)}%`);
      return `<li><span>${OM.esc(t.name)}</span><b>${s}</b></li>`;
    }).join('');
    const hr = S['d' + st.day] && S['d' + st.day].hr;
    const grade = dayGrade(L, hrs);
    await ui.card({
      title: `Day ${st.day} 完`,
      body: `<div class="grade ${grade.g}">${grade.g}</div><p class="big">${grade.label}</p><ul class="sum">
          <li><span>返工打卡</span><b>${C.fmt(L.arrive)}${L.lateMin ? `（遲 ${L.lateMin} 分鐘）` : '（準時）'}</b></li>
          <li><span>離開公司</span><b>${leave}${ot ? `（OT ${C.fmtDur(ot)}）` : ''}</b></li>
          <li><span>今晚瞓得</span><b>${hrs} 個鐘</b></li>
          <li><span>錢</span><b>$${st.money}</b></li>
          <li><span>Boss 信任</span><b>${st.trust}</b></li>
          <li><span>警告</span><b>${st.warnings} / ${CFG.maxWarnings}</b></li>
        </ul>
        ${tasks ? `<h3>工作</h3><ul class="sum">${tasks}</ul>` : ''}
        ${hr ? `<p class="hrmail">${OM.esc(hr)}</p>` : ''}`,
      button: '瞓覺',
    });
  }

  /* ---------------- days ---------------- */
  async function day1() {
    await ui.lines(S.d1.arrive);
    await ui.lines(S.d1.jason);
    addTask('exp', C.at(1, CFG.clock.offTime));
    setT(C.at(1, 9 * 60 + 15));
    await workBlock(C.at(1, CFG.clock.lunchStart));
    await lunch('d1');
    await workBlock(C.at(1, CFG.clock.assignTime));
    ui.scene('office', '17:55');
    await ui.lines(S.d1.assign);
    addTask('report', C.at(2, CFG.clock.workStart));
    await afterWork();
  }

  async function day2() {
    await resolveDue();
    if (st.over) return;
    const rep = taskBy('report');
    if (rep && rep.doneAt != null && C.isOnTime(rep.doneAt, rep.due)) {
      await ui.lines([['wong', '季報？嗯，放低啦。'], ['sys', '黃經理掃咗兩眼，擺咗喺一疊文件最底。'], ['wong', '其實我今朝冇時間睇，下個禮拜先算。']]);
      change([['trust', 3, 'Boss 信任']]);
      if (log().lateMin > 0) await ui.say('sys', '（份報告準時交咗。遲到係另一件事。）');
    } else if (rep) {
      await ui.lines([['wong', '季報呢？我話咗 9 點前㗎嘛！'], ['wong', '今次口頭警告。今日搞掂佢。']]);
    }
    await ui.lines([['wong', '仲有，今日幫我整理埋客戶 email 數據，放工前畀我。']]);
    addTask('email', C.at(2, CFG.clock.offTime));
    await ui.lines(S.d2.ling);
    const ling = await ui.choose('幫唔幫阿 Ling？', [
      { label: '幫佢執 30 分鐘', sub: '用你自己嘅時間', value: 'yes' },
      { label: '「唔好意思，我好忙」', value: 'no' },
    ], 'ling');
    if (ling === 'yes') { st.flags.lingHelped = true; adv(30); await ui.lines(S.d2.lingYes); }
    else await ui.lines(S.d2.lingNo);
    await workBlock(C.at(2, CFG.clock.lunchStart));
    await lunch('d2');
    // the meeting about having fewer meetings
    ui.scene('office', '13:00 會議室');
    await ui.lines(S.d2.meeting);
    const m = await ui.runGame('meeting', { diff: 1 }, {
      tag: '13:00 — 14:30', title: '會議唔好瞓',
      body: '<p>眼皮越嚟越重。撳<b>「掐自己」</b>保持清醒，但<b>黃經理望住你嗰陣唔好掐</b>。</p><p>佢望過嚟（亮紅色）就撳<b>「點頭」</b>。記住佢強調嘅字，會有突擊問答。</p><p class="small">電腦：← 掐自己，→ / 空白鍵 點頭。</p>',
    });
    setT(C.at(2, 14 * 60 + 30));
    if (m.asleep) { await ui.lines(S.d2.meetingSleep); change([['trust', -6, 'Boss 信任']]); }
    else if (m.success) { await ui.lines(S.d2.meetingGood); change([['trust', 3, 'Boss 信任']]); }
    ui.scene('office', '14:30');
    await ui.lines(S.d2.jason);
    const j = await ui.choose('借唔借畀 Jason？', [
      { label: '「拎去睇啦。」', value: 'yes' },
      { label: '「我仲用緊，唔好意思。」', value: 'no' },
    ], 'jason');
    if (j === 'yes') { st.flags.jasonCopied = true; await ui.lines(S.d2.jasonYes); }
    else { st.flags.jasonRival = true; await ui.lines(S.d2.jasonNo); }
    await workBlock(C.at(2, 15 * 60 + 30));
    await workBlock(C.at(2, CFG.clock.assignTime), { encounter: 'always' });
    if (st.over) return;
    ui.scene('office', '17:55');
    await ui.lines(S.d2.assign);
    const deck = addTask('deck', C.at(3, CFG.clock.workStart));
    if (st.flags.lingHelped) { await ui.lines(S.d2.lingPayback); deck.hours -= 0.5; ui.toast('Presentation 少做 30 分鐘', 'up'); }
    const used = new Set();
    for (;;) {
      const v = await ui.choose('你點回應？', [
        { label: '「好，冇問題。」', value: 'ok' },
        ...(used.has('neg') ? [] : [{ label: '「可唔可以聽日 lunch 前畀你？」', sub: `要 Boss 信任夠高（而家 ${st.trust}）`, value: 'neg' }]),
        ...(used.has('may') ? [] : [{ label: '「May 可唔可以幫手整 chart 嗰部分？」', sub: '要同 May 關係夠好', value: 'may' }]),
        ...(used.has('ask') ? [] : [{ label: '「其實份 presentation 想講咩？」', value: 'ask' }]),
      ], 'me');
      if (v === 'ok') break;
      used.add(v);
      if (v === 'neg') {
        if (st.trust >= 55) { deck.due = C.at(3, 12 * 60); await ui.say('wong', '……都得，lunch 前，唔好再遲。'); ui.toast('死線改咗：Day 3 12:00 前', 'up'); }
        else { await ui.say('wong', '管理層 10 點開會喎！你諗下先講啦。'); change([['trust', -2, 'Boss 信任']]); }
      } else if (v === 'may') {
        if (st.mayRel >= 32) { deck.hours -= 1; await ui.lines([['may', '……好啦。我幫你整埋啲 chart。'], ['may', '你欠我一餐飯。']]); change([['mayRel', -6, 'May 好感']]); ui.toast('Presentation 少做 1 個鐘', 'up'); }
        else await ui.say('may', '唔好意思，我今晚都要趕嘢……下次啦。');
      } else await ui.lines([['wong', '你自己諗下啦！要有 impact，要 out of the box！'], ['sys', '（你乜都冇問到。）']]);
    }
    await ui.lines([['sys', '18:00 正。黃經理又準時走咗。']]);
    await afterWork();
  }

  async function day3() {
    await resolveDue();
    if (st.over) return;
    const deck = taskBy('deck');
    async function deckVerdict() {
      if (!deck || deck.verdict) return;
      deck.verdict = true;
      if (deck.doneAt != null && C.isOnTime(deck.doneAt, deck.due)) {
        await ui.lines([['sys', '管理層好鍾意份 presentation 個 chart。'], ['wong', '多謝大家！個 chart 係我諗嘅 idea。'], ['sys', '（功勞俾人攞咗。不過起碼黃經理對你印象好咗。）']]);
        change([['trust', 4, 'Boss 信任']]);
      } else { await ui.lines([['wong', '份 presentation 呢？管理層等緊喎！'], ['sys', '黃經理臨時用咗上年份舊 deck。份嘢唔使再做，但佢會記住。']]); deck.resolved = true; }
    }
    if (deck && deck.due <= st.t) await deckVerdict();
    if (st.flags.jasonCopied) await ui.lines(S.d3.jasonSteal);
    ui.scene('pantry', '09:30 茶水間');
    await ui.lines(S.d3.keung);
    st.flags.escapeUnlocked = true;
    change([['keungRel', 5, '肥強好感']]);
    ui.scene('office', '09:45');
    await ui.say('wong', '今日幫我核對埋季度數字，放工前畀我。');
    addTask('check', C.at(3, CFG.clock.offTime));
    setT(C.at(3, 9 * 60 + 45));
    await workBlock(C.at(3, CFG.clock.lunchStart));
    if (deck && !deck.verdict) { await resolveDue(); if (st.over) return; await deckVerdict(); }
    await lunch('d3');
    await workBlock(C.at(3, 15 * 60 + 30), { encounter: 'random' });
    if (st.over) return;
    await workBlock(C.at(3, 17 * 60 + 30));
    // prep
    ui.scene('office', '17:30');
    await ui.lines(S.d3.prep);
    const chosen = new Set();
    while (chosen.size < 2) {
      const opts = [
        { label: '執定個袋', sub: '逃走時行快 10%', value: 'packed' },
        { label: '研究黃經理巡邏路線', sub: '逃走時顯示佢嘅路線', value: 'showRoute', disabled: !!st.flags.showRoute, why: '肥強已經畫咗畀你' },
        { label: '同肥強夾暗號', sub: '黃經理行近你，肥強會咳', value: 'keungSignal', disabled: !!st.flags.keungSignal, why: '已經夾咗' },
      ].filter((o) => !chosen.has(o.value));
      if (opts.every((o) => o.disabled)) break;
      const v = await ui.choose(`準備（${chosen.size}/2）`, opts);
      chosen.add(v); st.flags[v] = true; adv(5);
    }
    await escape();
  }

  async function escape() {
    ui.scene('office', '17:50');
    await ui.lines(S.d3.jasonCaught);
    setT(C.at(3, CFG.clock.assignTime));
    ui.scene('office', '17:55');
    const r = await ui.runGame('escape', { packed: !!st.flags.packed, showRoute: !!st.flags.showRoute, keungSignal: !!st.flags.keungSignal }, {
      tag: 'Day 3 · 17:55', title: '放工大逃亡',
      body: '<p>由你張枱（左下）出發。<b>18:00 先打到卡</b>：打卡機喺茶水間（左上），打完卡再去 <b>Lift</b>（右上）。18:00 前要搵位匿埋。</p><p>黃色扇形 = 黃經理視線。間格板、牆、雪櫃、影印機會擋住視線。<b>企喺盆栽度唔郁</b>就唔會俾人見到。衝會快啲，但會整出聲。</p><p class="small">手機：左下搖桿 + 「衝」。電腦：WASD / 方向鍵 + Shift。打卡企定 0.8 秒，到咗 lift 企定 1.6 秒等開門。17:58 之後黃經理會行去 lift 嗰頭搵人。</p>',
    });
    setT(C.at(3, CFG.clock.offTime));
    if (r.escaped) {
      st.stats.escapes++; st.flags.escapedToday = true;
      ui.scene('lift', '18:00');
      await ui.lines(S.d3.escapedLines);
      await ui.card({ title: 'ESCAPED! — 18:00 — ON TIME!', body: '<p class="big">你準時放工喇。</p><p>今晚嘅時間，係你自己嘅。</p>', button: '落樓', tone: 'win' });
      change([['energy', 8, '精神']]);
      await resolveDue();
      log().leave = st.t; st.stats.onTimeLeaves++;
      spend(CFG.prices.bus, '巴士');
      adv(CFG.clock.homeCommute);
      return;
    }
    st.stats.caught++;
    ui.scene('office', '俾人捉到');
    await ui.say('wong', S.d3.caughtLine);
    await ui.say('wong', '客人話份報告要改少少，大概兩個鐘。唔駛急，聽朝 9 點前畀我就得！');
    const allDone = !C.openTasks(st).some((t) => t.due <= C.at(3, CFG.clock.offTime));
    const v = await ui.choose('你點應？', [
      { label: '「好……」（接受）', value: 'accept' },
      { label: '「可唔可以聽日下晝先畀你？」', sub: '要今日啲嘢做晒 + 信任 ≥ 50', value: 'neg' },
      { label: '「呢啲 Jason 最熟，交畀佢會快啲。」', sub: '要信任 ≥ 60', value: 'jason' },
      { label: '「唔好意思，我今晚有約，要準時走。」', sub: allDone ? '今日啲嘢已經做晒' : '今日啲嘢未做晒……', value: 'insist' },
    ], 'me');
    if (v === 'neg' && allDone && st.trust >= 50) { await ui.say('wong', '……OK，聽日下晝。'); addTask('late', C.at(4, 15 * 60)); setT(C.at(3, 18 * 60 + 10)); }
    else if (v === 'jason' && st.trust >= 60) { await ui.lines([['wong', '都啱，Jason 得閒。'], ['sys', '你走得甩。Jason 望住你嘅眼神，有啲唔妥。']]); setT(C.at(3, 18 * 60 + 5)); st.flags.jasonRival = true; }
    else if (v === 'insist' && allDone) { await ui.say('wong', '……咁好啦。下次早啲講。'); change([['trust', -4, 'Boss 信任']]); setT(C.at(3, 18 * 60 + 5)); }
    else if (v === 'insist') { await ui.say('wong', '你今日嘅嘢都未做完，仲講有約？'); change([['trust', -10, 'Boss 信任']]); addTask('late', C.at(4, CFG.clock.workStart)); setT(C.at(3, 18 * 60 + 5)); }
    else {
      if (v !== 'accept') await ui.say('wong', '唔好講咁多喇，聽朝 9 點前！');
      addTask('late', C.at(4, CFG.clock.workStart));
    }
    await afterWork();
  }

  /* ---------------- endings ---------------- */
  async function fired() {
    ui.scene('office', '人事部');
    await ui.lines([['hr', '你已經收到三次警告。公司決定同你「好聚好散」。'], ['hr', '我哋非常重視同事嘅 work-life balance，所以你由今日起有大量 life。']]);
    await ui.card({ title: 'GAME OVER — 被炒', body: `<p>Day ${st.day}，${C.fmt(st.t)}。</p><p>警告太多。下次試下唔好咁遲交嘢，或者唔好咁遲到。</p>`, button: '返主畫面', tone: 'lose' });
  }

  function epilogue() {
    const E = S.epilogue, f = st.flags, out = [];
    if (st.stats.escapes) out.push(E.escaped);
    if (f.jasonCopied) out.push(E.jasonCopied); else if (f.jasonRival || f.jasonRival === undefined && f.jasonDelegated) out.push(E.jasonRival);
    if (st.mayRel >= 40) out.push(E.may);
    if (f.lingHelped) out.push(E.ling);
    if (st.warnings >= 2) out.push(E.warned);
    if (st.stats.otMinutes >= 300) out.push(E.otKing);
    out.push(E.teaser);
    return out;
  }

  async function chapterEnd() {
    const s = st.stats;
    const title = s.otMinutes === 0 && s.escapes ? '準時放工之神' : s.otMinutes >= 300 ? '公司嘅免費勞工' : s.escapes ? '逃脫新手' : '辦公室生還者';
    const pending = C.openTasks(st);
    await ui.card({
      title: `第一章完：「${title}」`,
      body: `<ul class="sum">
          <li><span>總 OT</span><b>${C.fmtDur(s.otMinutes)}</b></li>
          <li><span>遲到日數</span><b>${s.lateDays} / 3</b></li>
          <li><span>準時放工</span><b>${s.onTimeLeaves} 次</b></li>
          <li><span>逃脫 / 被捉</span><b>${s.escapes} / ${s.caught}</b></li>
          <li><span>準時交嘅工作</span><b>${s.tasksOnTime} 份</b></li>
          <li><span>Boss 信任</span><b>${st.trust}</b></li>
          <li><span>May / 肥強</span><b>${st.mayRel} / ${st.keungRel}</b></li>
          <li><span>錢</span><b>$${st.money}</b></li>
        </ul>
        <h3>後來……</h3><ul class="epi">${epilogue().map((l) => `<li>${OM.esc(l)}</li>`).join('')}</ul>
        ${pending.length ? `<p class="small">仲未做完：${pending.map((t) => OM.esc(t.name)).join('、')}。逃得甩放工，唔代表唔使做。</p>` : ''}
        <p class="small">原型到此為止。Day 4 之後嘅開放式玩法、升職同管理層係下一個里程碑。</p>`,
      button: '返主畫面',
      tone: 'win',
    });
  }

  /* ---------------- run ---------------- */
  async function career() {
    ui.init(st);
    if (st.day === 0) {
      ui.scene('bedroom-night', '入職前夜');
      await ui.lines(S.prologue);
      st.t = C.at(0, CFG.clock.firstNightBed);
      await night(0);
    }
    while (!st.over) {
      await morning();
      if (st.over) break;
      if (st.day === 1) await day1();
      else if (st.day === 2) await day2();
      else await day3();
      if (st.over) break;
      await evening();
      await endOfDay();
      if (st.day >= 3) { st.over = 'chapter'; break; }
      await night(st.day);
    }
    if (st.over === 'fired') await fired();
    else if (st.over === 'chapter') await chapterEnd();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    title();
  }

  async function title() {
    st = null;
    OM.debug.state = null;
    ui.state = null;
    document.querySelector('#scene').dataset.name = '';
    ui.scene('title', '');
    document.body.classList.add('at-title');
    const saved = loadSave();
    const opts = [
      { label: '新事業：由 Junior 開始', sub: 'Day 1–3 故事模式', value: 'new' },
      { label: '小遊戲挑戰', sub: `淨係玩小遊戲 · ${ARCADE.length} 個遊戲 · 易 / 中 / 難`, value: 'arcade' },
    ];
    if (saved && saved.day >= 1 && saved.day <= 3 && !saved.over) opts.push({ label: `繼續：由 Day ${saved.day} 朝早重新開始`, sub: '用嗰日起身嗰陣嘅狀態', value: 'cont' });
    const v = await ui.choose('放工大作戰', opts);
    document.body.classList.remove('at-title');
    OM.audio.unlock();
    if (v === 'arcade') { await arcade(); return title(); }
    begin(v === 'cont' ? saved : C.newState());
  }

  /* ---------------- mini-games-only mode ---------------- */
  const ARCADE = [
    { id: 'mosquito', title: '拍蚊大作戰', blurb: '撐 30 秒唔好俾蚊叮', p: (d) => ({ night: [0, 2, 3][d] }), body: '<p>蚊落咗喺塊面會出紅圈：<b>2 秒內</b>拍走佢。花腳蚊要拍兩下。拍中自己 3 次就輸。</p>' },
    { id: 'alarm', title: '鬧鐘大作戰', blurb: '矇查查搵鬧鐘', p: (d) => ({ blurLevel: [1, 2, 3][d], diff: d }), body: '<p>搵出響緊嘅鬧鐘，<b>撳住 OFF</b> 一秒。唔好撳貪睡。隻貓會撥走個鐘。</p>' },
    { id: 'bus', title: '逼巴士', blurb: '左右閃人，每撞一個 +1 分鐘', p: (d) => ({ diff: d, leaveT: 450 }), body: '<p>自動向前跑，只需要左右閃。<b>每撞一個人 +1 分鐘</b>，巴士準時開。</p>' },
    { id: 'quickmath', title: 'Excel 地獄：快速計數', blurb: '越答越難', p: (d) => ({ analysis: 0, target: [8, 10, 12][d] }), body: '<p>45 秒內盡量答啱。連續答啱會升級（★ → ★★★）。</p>' },
    { id: 'emails', title: 'Email 分類', blurb: '要做定刪走', p: (d) => ({ target: [11, 14, 17][d] }), body: '<p>老細、客戶、公司部門 → <b>要做</b>；廣告、中獎、可疑連結 → <b>刪走</b>。</p>' },
    { id: 'stamp', title: '蓋印大作戰', blurb: '只蓋「請批核」', p: (d) => ({ target: [8, 10, 12][d] }), body: '<p>文件行入黃色框先蓋印，<b>只蓋「請批核」</b>。越嚟越快。</p>' },
    { id: 'coffee', title: '老細嘅咖啡', blurb: '憑記憶沖咖啡', p: (d) => ({ target: [11, 14, 17][d] }), body: '<p>記住黃經理點咩，憑記憶沖返出嚟。佢會中途改主意。</p>' },
    { id: 'finalfile', title: '搵真 Final 版', blurb: '十個最終版，得一個係真', p: (d) => ({ diff: d }), body: '<p>喺一堆「最終版」入面搵出黃經理要嗰個。拎錯 −2 秒。</p>' },
    { id: 'meeting', title: '會議唔好瞓', blurb: '掐自己、點頭、記關鍵字', p: (d) => ({ diff: d }), body: '<p>撳「掐自己」保持清醒，但佢望住你唔好掐。佢望過嚟就「點頭」。有突擊問答。</p>' },
    { id: 'seat', title: '茶餐廳搶位', blurb: '午飯時間搶位', p: (d) => ({ diff: d }), body: '<p>見到空位即刻撳。唔好撳紙巾霸位，唔好同老細搭枱。</p>' },
    { id: 'lookbusy', title: '扮工大師', blurb: '老細行埋嚟，快啲扮工', p: (d) => ({ slacking: true, taskName: '季度報告', progressPct: 60, onTrack: true, knowsNumbers: d === 0, mayWarn: d === 0, react: [4.5, 3.6, 2.6][d] }), body: '<p>你喺度摸魚。一聽到腳步聲就轉去 Excel，打幾個數，然後答黃經理。</p>' },
    { id: 'escape', title: '放工大逃亡', blurb: '避開黃經理，18:00 打卡走人', p: (d) => ({ showRoute: d < 2, keungSignal: d === 0, packed: d === 0 }), body: '<p>18:00 先打到卡（左上），再去 Lift（右上）。企喺盆栽唔郁就唔會俾人見到。</p>' },
  ];
  const ARC_KEY = 'office-madness-arcade-v1';
  const arcLoad = () => { try { return JSON.parse(localStorage.getItem(ARC_KEY)) || {}; } catch (e) { return {}; } };
  const arcSave = (d) => { try { localStorage.setItem(ARC_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };
  const starTxt = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  function starsFor(id, r) {
    if (!r || r.forfeit) return 0;
    if (id === 'mosquito') return r.success ? (r.strikes ? 2 : 3) : 1;
    if (id === 'alarm') return r.wakeDelay === 0 ? 3 : r.success ? 2 : 1;
    if (id === 'bus') return r.success ? (r.hits ? 2 : 3) : 1;
    if (id === 'lookbusy') return { success: 3, partial: 2 }[r.outcome] || 1;
    if (id === 'escape') return r.escaped ? 3 : 1;
    return r.success ? (r.perf >= 0.85 ? 3 : 2) : 1;
  }
  async function arcade() {
    document.body.classList.add('in-arcade');
    ui.scene('title', '小遊戲挑戰');
    try {
      for (;;) {
        const data = arcLoad(), d = data.diff != null ? data.diff : 1, best = data.best || {};
        const total = ARCADE.reduce((n, g) => n + (best[g.id + ':' + d] || 0), 0);
        const v = await ui.choose(`小遊戲挑戰 · ${['易', '中', '難'][d]} · ★ ${total}/${ARCADE.length * 3}`, [
          { label: `難度：${['易', '中', '難'][d]}`, sub: '撳一下轉難度', value: '__diff' },
          ...ARCADE.map((g) => ({ label: `${g.title}　${starTxt(best[g.id + ':' + d] || 0)}`, sub: g.blurb, value: g.id })),
          { label: '返主畫面', value: '__back' },
        ]);
        if (v === '__back') return;
        if (v === '__diff') { data.diff = (d + 1) % 3; arcSave(data); continue; }
        const g = ARCADE.find((x) => x.id === v);
        const r = await ui.runGame(g.id, g.p(d), { tag: `小遊戲挑戰 · ${['易', '中', '難'][d]}`, title: g.title, body: g.body });
        const n = starsFor(g.id, r), key = g.id + ':' + d, fresh = arcLoad();
        fresh.best = fresh.best || {};
        if (n > (fresh.best[key] || 0)) { fresh.best[key] = n; arcSave(fresh); ui.toast(`新紀錄 ${starTxt(n)}`, 'up'); }
        else ui.toast(starTxt(n));
      }
    } finally { document.body.classList.remove('in-arcade'); }
  }

  function begin(state) {
    st = state; dayStart = null;
    OM.debug.state = st;
    ui.state = st;
    document.body.classList.remove('at-title');
    career().catch((e) => {
      if (e && e.abort) return onAbort(e.abort);
      console.error(e);
      ui.card({ title: '出錯了', body: `<pre>${OM.esc(e.stack || e)}</pre>`, button: '返主畫面' }).then(title, title);
    });
  }
  function onAbort(reason) {
    if (reason === 'day' && dayStart) return begin(JSON.parse(JSON.stringify(dayStart)));
    if (reason === 'new' || reason === 'day') return begin(C.newState());
    title();
  }

  /* in-game menu: continue / restart today / new game / back to title */
  function openMenu() {
    const m = document.querySelector('#menu');
    if (!st) return;
    m.innerHTML = `<div class="card"><h2>暫停</h2>
      <div class="opts">
        <button class="opt" data-a="close"><span class="l">繼續玩</span></button>
        <button class="opt" data-a="day"><span class="l">重新開始今日<small>${dayStart ? `返去 Day ${dayStart.day} 朝早 07:00` : '由頭開始'}</small></span></button>
        <button class="opt" data-a="new"><span class="l">新遊戲<small>由入職前夜開始</small></span></button>
        <button class="opt" data-a="title"><span class="l">離開，返主畫面<small>可以之後「繼續」今日</small></span></button>
      </div></div>`;
    m.hidden = false;
    m.querySelectorAll('.opt').forEach((b) => {
      b.onclick = () => { m.hidden = true; const a = b.dataset.a; if (a !== 'close') ui.abort(a); };
    });
  }

  OM.main = { title, openMenu, get state() { return st; } };
  OM.test = OM.test || { forced: {} };

  document.addEventListener('DOMContentLoaded', () => {
    ui.fitHud();
    document.querySelector('#mute').onclick = (e) => { const m = OM.audio.toggleMute(); e.currentTarget.textContent = m ? '開聲' : '靜音'; e.currentTarget.setAttribute('aria-pressed', m); };
    document.querySelector('#hud-tasks').onclick = () => { if (st) ui.toastPanel(); };
    document.querySelector('#hud-menu').onclick = openMenu;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const m = document.querySelector('#menu'); if (!m.hidden) m.hidden = true; else openMenu(); } });
    title();
  });

  ui.toastPanel = () => {
    const p = document.querySelector('#taskpanel');
    if (!p.hidden) { p.hidden = true; return; }
    p.innerHTML = `<h3>待辦工作</h3>${ui.tasksPanel()}<button class="btn small" id="tp-close">收埋</button>`;
    p.hidden = false;
    p.querySelector('#tp-close').onclick = () => { p.hidden = true; };
  };
})(typeof window !== 'undefined' ? window : globalThis);
