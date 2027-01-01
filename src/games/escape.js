/* MINI GAME 6 — 放工大逃亡 / Office Escape
   Top-down stealth. Reach the lift at 18:00 or later without 黃經理 catching you.
   The simulation (createSim/step) is pure and runs headless in the Node tests. */
(function (root) {
  const OM = (root.OM = root.OM || {});

  const MAP = [
    '###############',
    '#K....H......E#',
    '#.....#####...#',
    '#.TT..#ooo#.H.#',
    '#.....#ooo#...#',
    '#FF.H.##o##.PP#',
    '#.............#',
    '#.CC.CC.CC.CC.#',
    '#.dd.dd.dd.dd.#',
    '#.............#',
    '#.CC.CC.CC.#..#',
    '#.dd.dd.dd.#H.#',
    '#...........P.#',
    '#.CC.CC.CC.#..#',
    '#.dd.dd.dd.##.#',
    '#.............#',
    '#H.CC.CC.CC.H.#',
    '#S.dd.dd.dd...#',
    '###############',
  ];
  const BLOCK_MOVE = new Set(['#', 'C', 'd', 'T', 'F', 'P']);
  const BLOCK_SIGHT = new Set(['#', 'C', 'F', 'P']);
  const RANGE = 5.5, HALF = (35 * Math.PI) / 180;
  const CLOCK_START = 17 * 3600 + 55 * 60, CLOCK_RATE = 5;       // 5 in-game s per real s → 18:00 after 60 s
  const OFF_AT = 18 * 3600, HUNT_AT = 17 * 3600 + 58 * 60, END_AT = 18 * 3600 + 3 * 60;
  const PATROL = [
    { x: 8, y: 3, wait: 2.5 }, { x: 8, y: 6 }, { x: 4, y: 6, wait: 1.6 }, { x: 4, y: 15 }, { x: 10, y: 15, wait: 1.2 },
    { x: 10, y: 9 }, { x: 13, y: 9, wait: 1.5 }, { x: 10, y: 9 }, { x: 10, y: 6 }, { x: 8, y: 6 },
  ];
  const HUNT = [{ x: 8, y: 6 }, { x: 11, y: 6 }, { x: 11, y: 4, wait: 2.4 }, { x: 11, y: 6 }, { x: 4, y: 6, wait: 1.2 }, { x: 8, y: 6 }];

  const W = MAP[0].length, H = MAP.length;
  const tile = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : MAP[y][x]);
  const find = (ch) => { for (let y = 0; y < H; y++) { const x = MAP[y].indexOf(ch); if (x >= 0) return { x, y }; } return null; };
  const walkable = (x, y) => !BLOCK_MOVE.has(tile(x, y));
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  function clearLine(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.15);
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (BLOCK_SIGHT.has(tile(Math.floor(x), Math.floor(y)))) return false;
    }
    return true;
  }
  function rayLen(x, y, a) {
    for (let r = 0.1; r <= RANGE; r += 0.1) if (BLOCK_SIGHT.has(tile(Math.floor(x + Math.cos(a) * r), Math.floor(y + Math.sin(a) * r)))) return r;
    return RANGE;
  }
  function bfs(sx, sy, tx, ty) {
    const key = (x, y) => y * W + x, prev = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!walkable(nx, ny) || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), [x, y]); q.push([nx, ny]);
      }
    }
    if (!prev.has(key(tx, ty))) return [];
    const path = []; let c = [tx, ty];
    while (c) { path.unshift({ x: c[0], y: c[1] }); c = prev.get(key(c[0], c[1])); }
    return path.slice(1);
  }

  function createSim(opts = {}) {
    const s = find('S'), b = PATROL[0], e = find('E');
    return {
      t: 0, clock: CLOCK_START, meter: 0, result: null, liftHold: 0, punched: false, punchHold: 0, msg: '', hidden: false, moving: false,
      exit: { x: e.x + 0.5, y: e.y + 0.5 }, opts,
      player: { x: s.x + 0.5, y: s.y + 0.5 },
      boss: { x: b.x + 0.5, y: b.y + 0.5, a: Math.PI / 2, state: 'patrol', route: PATROL, wp: 0, path: [], wait: 0, look: 0, target: null, investT: 0, mark: '' },
    };
  }

  function canSee(sim, px, py, hiddenCheck = true) {
    const bo = sim.boss, dx = px - bo.x, dy = py - bo.y, d = Math.hypot(dx, dy);
    if (d > RANGE) return false;
    if (hiddenCheck && sim.hidden && d > 1.0) return false;
    if (d > 0.6 && Math.abs(angDiff(Math.atan2(dy, dx), bo.a)) > HALF) return false;
    return clearLine(bo.x, bo.y, px, py);
  }

  function moveBoss(sim, dt) {
    const bo = sim.boss, speed = (sim.clock >= HUNT_AT ? 1.8 : 1.5) * dt;
    if (!bo.path.length) return true;
    const n = bo.path[0], tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - bo.x, dy = ty - bo.y, d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    bo.a += Math.max(-6 * dt, Math.min(6 * dt, angDiff(want, bo.a)));
    if (d <= speed) { bo.x = tx; bo.y = ty; bo.path.shift(); } else { bo.x += (dx / d) * speed; bo.y += (dy / d) * speed; }
    return !bo.path.length;
  }
  function routeTo(sim, tx, ty) { const bo = sim.boss; bo.path = bfs(Math.floor(bo.x), Math.floor(bo.y), tx, ty); }

  function step(sim, dt, input = {}) {
    if (sim.result) return sim;
    sim.t += dt;
    sim.clock = CLOCK_START + sim.t * CLOCK_RATE * (sim.opts.timeScale || 1);
    const p = sim.player, bo = sim.boss;

    // --- player movement (axis-separated circle vs tiles)
    let ix = input.dx || 0, iy = input.dy || 0;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    const sprint = !!input.sprint && mag > 0.1;
    const sp = (sprint ? 4.0 : 2.6) * (sim.opts.packed ? 1.1 : 1);
    const R = 0.3;
    const free = (x, y) => [[-R, -R], [R, -R], [-R, R], [R, R]].every(([ox, oy]) => walkable(Math.floor(x + ox), Math.floor(y + oy)));
    const nx = p.x + ix * sp * dt, ny = p.y + iy * sp * dt;
    if (free(nx, p.y)) p.x = nx;
    if (free(p.x, ny)) p.y = ny;
    sim.moving = mag > 0.1;
    sim.hidden = tile(Math.floor(p.x), Math.floor(p.y)) === 'H' && !sim.moving;

    // --- boss AI
    if (sim.clock >= HUNT_AT && bo.route !== HUNT && bo.state === 'patrol') { bo.route = HUNT; bo.wp = 0; bo.path = []; bo.wait = 0; sim.msg = '黃經理拎住份 report 出嚟搵人！'; }
    const dist = Math.hypot(p.x - bo.x, p.y - bo.y);
    const seen = canSee(sim, p.x, p.y);
    if (sprint && dist < 4 && bo.state === 'patrol') {
      bo.state = 'investigate'; bo.target = { x: Math.floor(p.x), y: Math.floor(p.y) }; routeTo(sim, bo.target.x, bo.target.y); bo.investT = 2; bo.mark = '?';
    }
    if (seen) {
      sim.meter += dt * (1.2 + 2.2 * (1 - dist / RANGE)) * (sprint ? 1.5 : 1) * Math.max(.65,Math.min(1,sim.opts.stealthMultiplier??1));
      if (sim.meter > 0.35 && bo.state !== 'suspicious') { bo.state = 'suspicious'; bo.path = []; bo.mark = '?'; }
      if (bo.state === 'suspicious') { bo.a += Math.max(-4 * dt, Math.min(4 * dt, angDiff(Math.atan2(p.y - bo.y, p.x - bo.x), bo.a))); bo.target = { x: Math.floor(p.x), y: Math.floor(p.y) }; }
    } else {
      sim.meter = Math.max(0, sim.meter - dt * 0.6);
      if (bo.state === 'suspicious') { bo.state = 'investigate'; routeTo(sim, bo.target.x, bo.target.y); bo.investT = 2; }
    }
    if (dist < 0.75 && !sim.hidden) sim.meter = 1;

    if (bo.state === 'patrol') {
      if (bo.wait > 0) {
        bo.wait -= dt; bo.look += dt;
        bo.a += Math.sin(bo.look * 2.2) * 1.6 * dt;
        if (bo.wait <= 0) { bo.wp = (bo.wp + 1) % bo.route.length; const w = bo.route[bo.wp]; routeTo(sim, w.x, w.y); }
      } else if (moveBoss(sim, dt)) {
        const w = bo.route[bo.wp];
        if (Math.floor(bo.x) === w.x && Math.floor(bo.y) === w.y) { bo.wait = w.wait || 0.05; bo.look = 0; }
        else routeTo(sim, w.x, w.y);
      }
    } else if (bo.state === 'investigate') {
      if (moveBoss(sim, dt)) {
        bo.investT -= dt; bo.a += 2.5 * dt;
        if (bo.investT <= 0) { bo.state = 'patrol'; bo.mark = ''; const w = bo.route[bo.wp]; routeTo(sim, w.x, w.y); }
      }
    }
    if (bo.state === 'patrol' && !bo.path.length && bo.wait <= 0) { const w = bo.route[bo.wp]; routeTo(sim, w.x, w.y); }

    // --- outcomes
    if (sim.meter >= 1) { bo.mark = '!'; sim.result = { escaped: false, reason: 'seen' }; return sim; }
    const here = tile(Math.floor(p.x), Math.floor(p.y));
    if (here === 'K' && !sim.punched) {
      if (sim.clock < OFF_AT) { sim.msg = '打卡機：未夠 18:00，打唔到卡。'; sim.punchHold = 0; }
      else { sim.punchHold += dt; sim.msg = '打緊卡……'; if (sim.punchHold >= 0.8) { sim.punched = true; sim.msg = '打咗卡！快去 Lift！'; } }
    } else sim.punchHold = 0;
    const atLift = here === 'E';
    if (atLift) {
      if (!sim.punched) { sim.msg = sim.clock < OFF_AT ? '未夠 18:00，又未打卡！搵個位匿埋先。' : '未打卡！打卡機喺茶水間（左上角）。'; sim.liftHold = 0; }
      else { sim.liftHold += dt; sim.msg = '撳緊 lift……'; if (sim.liftHold >= 1.6) sim.result = { escaped: true }; }
    } else sim.liftHold = 0;
    if (!sim.result && sim.clock >= END_AT) sim.result = { escaped: false, reason: 'late' };
    return sim;
  }

  OM.escapeLogic = { END_AT, MAP, W, H, tile, walkable, bfs, canSee, createSim, step, PATROL, HUNT, OFF_AT, CLOCK_START, CLOCK_RATE, RANGE };

  if (!OM.games) return;

  OM.games.escape = {
    start(host, params, done) {
      const T = 32, CW = W * T, CH = H * T;
      host.innerHTML = `<div class="esc"><div class="eshead"><b id="e-clock">17:55:00</b><span id="e-msg">18:00 先打到卡。打完卡再去 Lift。</span></div>
        <div class="gstage" id="e-stage"></div>
        <div class="ectl"><div class="joy" id="e-joy"><i></i></div><button class="btn sprint" id="e-sprint">衝<small>（有聲）</small></button></div></div>`;
      const view = OM.g.fitCanvas(host.querySelector('#e-stage'), CW, CH);
      const ctx = view.ctx;
      const sim = createSim({ packed: params.packed, timeScale: params.timeScale, stealthMultiplier: params.stealthMultiplier });
      OM.debug.escape = sim;
      const input = { dx: 0, dy: 0, sprint: false };
      const keys = new Set();
      const onKey = (e) => {
        const k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) { e.preventDefault(); e.type === 'keydown' ? keys.add(k) : keys.delete(k); }
      };
      document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
      // joystick
      const joy = host.querySelector('#e-joy'), knob = joy.querySelector('i');
      let jv = { x: 0, y: 0 }, jid = null;
      const jmove = (e) => {
        const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let x = (e.clientX - cx) / (r.width / 2), y = (e.clientY - cy) / (r.height / 2);
        const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
        jv = { x: Math.abs(x) < 0.15 ? 0 : x, y: Math.abs(y) < 0.15 ? 0 : y };
        knob.style.transform = `translate(${x * 34}px,${y * 34}px)`;
      };
      joy.onpointerdown = (e) => { jid = e.pointerId; joy.setPointerCapture(jid); jmove(e); };
      joy.onpointermove = (e) => { if (e.pointerId === jid) jmove(e); };
      joy.onpointerup = joy.onpointercancel = () => { jid = null; jv = { x: 0, y: 0 }; knob.style.transform = ''; };
      const sb = host.querySelector('#e-sprint');
      let sprintBtn = false;
      sb.onpointerdown = (e) => { e.preventDefault(); sprintBtn = true; sb.classList.add('on'); };
      sb.onpointerup = sb.onpointerleave = sb.onpointercancel = () => { sprintBtn = false; sb.classList.remove('on'); };
      st_ext();
      function st_ext() { sim.drive = (v) => Object.assign(input, v); sim.manual = false; }

      let coughCd = 0, cough = 0, lastMsg = '', footCd=0, wasSuspicious=false;
      function update(dt) {
        if (!sim.manual) {
          input.dx = jv.x + (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
          input.dy = jv.y + (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
          input.sprint = sprintBtn || keys.has('shift');
        }
        sim.msg = '';
        const px=sim.player.x,py=sim.player.y,hadPunched=sim.punched;
        step(sim, dt, input);
        if(sim.punched&&!hadPunched)OM.audio.punch();
        const suspicious=sim.boss.state==='suspicious';
        if(suspicious&&!wasSuspicious)OM.audio.warning();
        wasSuspicious=suspicious;
        footCd-=dt;
        if(footCd<=0&&Math.hypot(sim.player.x-px,sim.player.y-py)>.015){
          OM.audio.step((sim.player.x/(W-1))*1.2-.6,input.sprint ? .24 : .13);footCd=input.sprint ? .22 : .38;
        }
        const d = Math.hypot(sim.player.x - sim.boss.x, sim.player.y - sim.boss.y);
        coughCd -= dt; cough -= dt;
        if (params.keungSignal && d < 4.5 && coughCd <= 0 && sim.boss.state !== 'suspicious') { coughCd = 4; cough = 1.2; OM.audio.cough(); }
        const m = sim.msg || (sim.clock >= OFF_AT ? (sim.punched ? '打咗卡！去 Lift！' : '18:00 喇！去打卡機（左上）打卡！') : sim.hidden ? '匿埋咗……唔郁就唔會俾人見到。' : '18:00 先打到卡。打完卡再去 Lift。');
        if (m !== lastMsg) { host.querySelector('#e-msg').textContent = m; lastMsg = m; }
        const c = Math.floor(sim.clock), hh = Math.floor(c / 3600), mm = Math.floor((c % 3600) / 60), ss = c % 60;
        const ce = host.querySelector('#e-clock');
        ce.textContent = `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
        ce.classList.toggle('go', sim.clock >= OFF_AT);
        if (sim.result) finish();
      }

      function draw() {
        ctx.clearRect(0, 0, CW, CH);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const ch = MAP[y][x], px = x * T, py = y * T;
          ctx.fillStyle = ch === 'o' ? '#a8875f' : (x + y) % 2 ? '#64758a' : '#6a7c91';
          ctx.fillRect(px, py, T, T);
          if (ch === '#') { ctx.fillStyle = '#3b3352'; ctx.fillRect(px, py, T, T); ctx.fillStyle = '#4d4468'; ctx.fillRect(px, py, T, 6); }
          else if (ch === 'C') { ctx.fillStyle = '#d6dde4'; ctx.fillRect(px, py + 6, T, T - 8); ctx.fillStyle = '#aab4bf'; ctx.fillRect(px, py + T - 6, T, 4); }
          else if (ch === 'd') { ctx.fillStyle = '#c79a63'; ctx.fillRect(px + 1, py + 2, T - 2, T - 8); ctx.fillStyle = '#2a2a35'; ctx.fillRect(px + 9, py + 4, 14, 9); }
          else if (ch === 'T') { ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.arc(px + T / 2, py + T / 2, 12, 0, 7); ctx.fill(); }
          else if (ch === 'F') { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(px + 2, py + 2, T - 4, T - 4); ctx.fillStyle = '#bbb'; ctx.fillRect(px + 2, py + 13, T - 4, 2); }
          else if (ch === 'P') { ctx.fillStyle = '#8a8f99'; ctx.fillRect(px + 2, py + 4, T - 4, T - 8); ctx.fillStyle = '#fff'; ctx.fillRect(px + 8, py + 2, 16, 6); }
          else if (ch === 'H') { ctx.fillStyle = '#8b5a2b'; ctx.fillRect(px + 10, py + 18, 12, 11); ctx.fillStyle = '#2f9a5c'; for (const [ox, oy] of [[16, 10], [9, 14], [23, 14], [16, 16]]) { ctx.beginPath(); ctx.arc(px + ox, py + oy, 7, 0, 7); ctx.fill(); } }
          else if (ch === 'K') { ctx.fillStyle = '#1d1a24'; ctx.fillRect(px + 4, py + 2, T - 8, T - 6); ctx.fillStyle = sim.punched ? '#2f9a5c' : sim.clock >= OFF_AT ? '#ffd23f' : '#ff4b3e'; ctx.fillRect(px + 8, py + 6, T - 16, 8); }
          else if (ch === 'E') { ctx.fillStyle = sim.clock >= OFF_AT ? '#ffd23f' : '#9aa0aa'; ctx.fillRect(px + 2, py + 2, T - 4, T - 4); ctx.fillStyle = '#1d1a24'; ctx.fillRect(px + T / 2 - 1, py + 2, 2, T - 4); }
        }
        ctx.font = 'bold 11px "Noto Sans TC", sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'center';
        ctx.fillText('茶水間', 3 * T, 4.7 * T); ctx.fillText('黃經理房', 8.5 * T, 3.4 * T); ctx.fillText('影印室', 12.9 * T, 13.6 * T); ctx.fillText('LIFT', 13.5 * T, 2.6 * T); ctx.fillText('打卡機', 1.6 * T, 2.6 * T); ctx.fillText('你張枱', 2.5 * T, 18.7 * T);
        // patrol intel
        if (params.showRoute) {
          ctx.strokeStyle = 'rgba(255,210,63,.55)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath();
          const r = sim.boss.route; r.forEach((w, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (w.x + 0.5) * T, (w.y + 0.5) * T)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
        }
        // coworkers (static)
        const npc = (x, y, col, name) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x * T, y * T, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '10px "Noto Sans TC", sans-serif'; ctx.fillText(name, x * T, y * T - 12); };
        npc(5.5, 9.5, '#8e5cc7', 'May'); npc(8.5, 12.4, '#e08a1e', '肥強');
        if (cough > 0) { ctx.fillStyle = '#fff'; OM.g.roundRect(ctx, 8.5 * T - 26, 12.4 * T - 40, 52, 20, 6); ctx.fill(); ctx.fillStyle = '#1d1a24'; ctx.font = 'bold 12px "Noto Sans TC", sans-serif'; ctx.fillText('咳咳！', 8.5 * T, 12.4 * T - 26); }
        // vision cone
        const bo = sim.boss;
        ctx.fillStyle = bo.state === 'suspicious' || sim.meter > 0.3 ? 'rgba(255,75,62,.32)' : 'rgba(255,210,63,.28)';
        ctx.beginPath(); ctx.moveTo(bo.x * T, bo.y * T);
        for (let i = 0; i <= 24; i++) { const a = bo.a - HALF + (2 * HALF * i) / 24, r = rayLen(bo.x, bo.y, a); ctx.lineTo((bo.x + Math.cos(a) * r) * T, (bo.y + Math.sin(a) * r) * T); }
        ctx.closePath(); ctx.fill();
        // boss
        ctx.save(); ctx.translate(bo.x * T, bo.y * T);
        ctx.fillStyle = '#2e3440'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
        ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(Math.cos(bo.a) * 3, Math.sin(bo.a) * 3, 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff4b3e'; ctx.beginPath(); ctx.arc(Math.cos(bo.a) * 11, Math.sin(bo.a) * 11, 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px "Noto Sans TC", sans-serif'; ctx.fillText('黃', 0, 4);
        if (bo.mark) { ctx.fillStyle = bo.mark === '!' ? '#ff4b3e' : '#ffd23f'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(bo.mark, 0, -18); }
        ctx.restore();
        // player
        const p = sim.player;
        ctx.save(); ctx.translate(p.x * T, p.y * T); ctx.globalAlpha = sim.hidden ? 0.5 : 1;
        ctx.fillStyle = '#3d7bd9'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(-6, 4, 12, 7);
        ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -2, 6, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        if (sim.meter > 0.02) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(-16, -22, 32, 5); ctx.fillStyle = '#ff4b3e'; ctx.fillRect(-16, -22, 32 * Math.min(1, sim.meter), 5); }
        if (sim.liftHold > 0) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 15, -1.57, -1.57 + (sim.liftHold / 1.6) * 6.28); ctx.stroke(); }
        ctx.restore();
      }

      let over = false;
      function finish() {
        if (over) return; over = true; draw();
        const r = sim.result;
        done(r.escaped ? { success: true, escaped: true, title: 'ESCAPED! — 18:00 — ON TIME!', text: '「喂——！你等陣先！我有份 Report……」（lift 門關咗）' }
          : { success: false, escaped: false, reason: r.reason, title: r.reason === 'late' ? '太遲喇……' : '俾黃經理捉到！', text: r.reason === 'late' ? '黃經理收拾好嘢，喺 lift 口撞正你。' : '「喂！你過嚟一陣先！」' });
      }
      const release = () => { keys.clear(); joy.onpointercancel(); sb.onpointercancel(); };
      document.addEventListener('officepause',release);
      const stop = OM.g.loop((dt) => { if (over) return; update(dt); if (!over) draw(); });
      return () => { stop(); document.removeEventListener('officepause',release); view.destroy(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
