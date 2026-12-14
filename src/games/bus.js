/* MINI GAME 3 — 逼巴士 / Bus Rush
   Auto-run forward; you only steer left/right across 3 lanes. Bumping people slows you.
   Generation guarantees there is always a free lane (see enforceBand). */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const W = 400, H = 640, LANES = [80, 200, 320], PY = 545, BAND = 130, BASE = 270, TOTAL = 35;

  const TYPES = {
    elder: { sp: 0.25, color: '#9aa0a6', label: '行得慢', w: 1 },
    phone: { sp: 0.45, color: '#3d7bd9', label: '低頭族', w: 1, switcher: true },
    worker: { sp: 0.62, color: '#2e3440', label: '返工族', w: 1 },
    luggage: { sp: 0.4, color: '#e08a1e', label: '拖篋', w: 1 },
    coffee: { sp: 0.5, color: '#8b5a2b', label: '拎咖啡', w: 1, spill: true },
    stopper: { sp: 0.55, color: '#8e5cc7', label: '', w: 1, stops: true },
    group: { sp: 0.5, color: '#2a8c5a', label: '一排行', w: 2 },
    works: { sp: 0, color: '#ffd23f', label: '修路', w: 1 },
    flyer: { sp: 0.3, color: '#e0392b', label: '派傳單', w: 1, switcher: true, chase: true },
  };
  const lanesOf = (o) => (o.w === 2 ? [o.lane, o.lane + 1] : [o.lane]);

  /* pure logic, testable in Node */
  const logic = {
    TYPES, BAND,
    makeRow(rand = Math.random) {
      const r = rand(), row = [];
      const mk = (type, lane) => ({ type, lane, w: TYPES[type].w, sp: TYPES[type].sp, y: -60, hit: false, tele: 0, done: false });
      const singles = ['elder', 'phone', 'worker', 'luggage', 'coffee', 'stopper', 'flyer', 'phone'];
      const one = () => singles[Math.floor(rand() * singles.length)];
      if (r < 0.42) row.push(mk(one(), Math.floor(rand() * 3)));
      else if (r < 0.78) { const free = Math.floor(rand() * 3); [0, 1, 2].filter((l) => l !== free).forEach((l) => row.push(mk(one(), l))); }
      else if (r < 0.93) row.push(mk('group', Math.floor(rand() * 2)));
      else row.push(mk('works', Math.floor(rand() * 3)));
      // within a row, give everyone the row's slowest approach so the row stays a row
      const sp = Math.min(...row.map((o) => o.sp));
      row.forEach((o) => { o.sp = row.length > 1 ? sp : o.sp; });
      return row;
    },
    /* Invariant: within any BAND-tall horizontal strip, at most 2 of 3 lanes are blocked.
       A further-away pedestrian that would close the last gap is held back ("stuck in the crowd"). */
    enforceBand(list) {
      const sorted = list.filter((o) => !o.done).sort((a, b) => b.y - a.y);
      const placed = [];
      for (const o of sorted) {
        for (let guard = 0; guard < 20; guard++) { // re-check after each push: the new spot may be crowded too
          const near = placed.filter((p) => Math.abs(p.y - o.y) < BAND);
          const lanes = new Set(lanesOf(o));
          near.forEach((p) => lanesOf(p).forEach((l) => lanes.add(l)));
          if (lanes.size < 3) break;
          o.y = Math.min(...near.map((p) => p.y)) - BAND;
        }
        placed.push(o);
      }
      return list;
    },
    blockedAll(list) { // true if some BAND-tall strip blocks all three lanes
      const live = list.filter((o) => !o.done);
      for (const o of live) {
        const lanes = new Set();
        live.filter((p) => p.y >= o.y && p.y - o.y < BAND - 1).forEach((p) => lanesOf(p).forEach((l) => lanes.add(l)));
        if (lanes.size >= 3) return true;
      }
      return false;
    },
    lanesOf,
  };
  OM.busLogic = logic;

  if (!OM.games) return;
  OM.games.bus = {
    start(host, params, done) {
      const { rand } = OM.g;
      const cfg = OM.CONFIG.bus[params.diff != null ? params.diff : Math.min((params.day || 1) - 1, 2)];
      const total = params.total || TOTAL;
      const D = BASE * (total - cfg.slack);
      // the screen shows the real morning clock: 15 in-game minutes until the bus leaves,
      // and every bump costs +1 minute
      const WINDOW = 15, PER_SEC = WINDOW / total, HIT_MIN = 1;
      const leave = params.leaveT != null ? params.leaveT : 7 * 60 + 30;
      const fmt = (m) => { m = Math.floor(m) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
      const clock = () => leave + st.t * PER_SEC + st.hits * HIT_MIN;
      host.innerHTML = '<div class="busgame"><div class="gstage" id="b-stage"></div><div class="lanebtns"><button class="btn" id="b-l" aria-label="向左">◀</button><button class="btn" id="b-r" aria-label="向右">▶</button></div></div>';
      const view = OM.g.fitCanvas(host.querySelector('#b-stage'), W, H);
      const ctx = view.ctx;
      const st = { t: 0, dist: 0, lane: 1, x: LANES[1], obs: [], nextRow: 200, stun: 0, invuln: 0, hits: 0, over: false, scroll: 0, msg: '', msgT: 0, shake: 0 };
      OM.debug.bus = st;

      const move = (d) => { if (!st.over) st.lane = Math.max(0, Math.min(2, st.lane + d)); };
      st.move = move;
      const onKey = (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { move(-1); e.preventDefault(); }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { move(1); e.preventDefault(); }
      };
      document.addEventListener('keydown', onKey);
      host.querySelector('#b-l').onpointerdown = (e) => { e.preventDefault(); move(-1); };
      host.querySelector('#b-r').onpointerdown = (e) => { e.preventDefault(); move(1); };
      let sx = null;
      view.cv.addEventListener('pointerdown', (e) => { sx = e.clientX; });
      view.cv.addEventListener('pointerup', (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx; sx = null;
        if (Math.abs(dx) > 25) move(dx > 0 ? 1 : -1);
        else { const p = view.toLocal(e); move(p.x < st.x ? -1 : 1); }
      });

      function update(dt) {
        if (st.over) return;
        st.t += dt;
        const mult = st.stun > 0 ? 0.4 : 1;
        const v = BASE * mult;
        st.dist += v * dt; st.scroll = (st.scroll + v * dt) % 80;
        st.stun -= dt; st.invuln -= dt; st.msgT -= dt; st.shake = Math.max(0, st.shake - dt);
        st.x += (LANES[st.lane] - st.x) * Math.min(1, dt * 16);
        // spawn rows by distance travelled
        st.nextRow -= v * dt;
        if (st.nextRow <= 0 && st.dist < D - 300) { st.obs.push(...logic.makeRow()); st.nextRow = rand(cfg.gap[0], cfg.gap[1]); }
        for (const o of st.obs) {
          const T = TYPES[o.type];
          if (T.stops && !o.stopped && o.y > (o.stopY || (o.stopY = rand(120, 300)))) { o.stopped = true; o.tele = 0.6; o.sp = 0; }
          if (T.switcher && !o.switched && o.y > 140) {
            if (!o.tele) o.tele = 0.75;
            o.tele -= dt;
            if (o.tele <= 0) {
              o.switched = true;
              const opts = [o.lane - 1, o.lane + 1].filter((l) => l >= 0 && l <= 2);
              const toward = T.chase && o.lane !== st.lane ? o.lane + Math.sign(st.lane - o.lane) : null;
              const nl = toward != null ? toward : opts[Math.floor(Math.random() * opts.length)];
              const trial = st.obs.map((p) => ({ ...p, lane: p === o ? nl : p.lane }));
              if (!logic.blockedAll(trial)) o.lane = nl; // only switch if it doesn't form a wall
            }
          } else if (o.tele > 0) o.tele -= dt;
          o.y += (v - o.sp * BASE) * dt;
          if (o.y > H + 60) o.done = true;
          // collision
          const pl = Math.round((st.x - LANES[0]) / 120);
          if (!o.hit && st.invuln <= 0 && Math.abs(o.y - PY) < 40 && lanesOf(o).includes(pl)) {
            o.hit = true; st.hits++;
            st.stun = T.spill ? 0.7 : 0.4; st.invuln = 1.2; st.shake = 0.3; st.plus = 1;
            st.msg = (T.spill ? '咖啡淋身！' : ['唔好意思！', '借借！', '撞到人……'][st.hits % 3]) + ' +1 分鐘'; st.msgT = 1.2;
            OM.audio.bad();
          }
        }
        logic.enforceBand(st.obs);
        st.obs = st.obs.filter((o) => !o.done);
        if (st.dist >= D) finish(true);
        else if (clock() >= leave + WINDOW) finish(false);
      }

      function person(o, x) {
        const T = TYPES[o.type];
        ctx.save(); ctx.translate(x, o.y);
        if (o.type === 'works') {
          ctx.fillStyle = '#ffd23f'; OM.g.roundRect(ctx, -46, -16, 92, 32, 4); ctx.fill();
          ctx.fillStyle = '#1d1a24'; for (let i = -40; i < 46; i += 18) { ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i + 9, -16); ctx.lineTo(i - 1, 16); ctx.lineTo(i - 10, 16); ctx.fill(); }
        } else {
          const n = o.w === 2 ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const dx = n === 1 ? 0 : (i - 1) * 50;
            ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(dx, 18, 24, 8, 0, 0, 7); ctx.fill();
            ctx.fillStyle = T.color; ctx.beginPath(); ctx.ellipse(dx, 0, 24, 15, 0, 0, 7); ctx.fill();
            ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(dx, -2, 10, 0, 7); ctx.fill();
            ctx.fillStyle = '#2b2230'; ctx.beginPath(); ctx.arc(dx, -5, 10, Math.PI, 0); ctx.fill();
          }
          if (o.type === 'luggage') { ctx.fillStyle = '#5b6b7a'; OM.g.roundRect(ctx, 14, -30, 18, 24, 3); ctx.fill(); }
          if (o.type === 'coffee') { ctx.fillStyle = '#fff'; ctx.fillRect(-28, -10, 8, 11); }
          if (o.type === 'phone') { ctx.fillStyle = '#7fd1ff'; ctx.fillRect(-5, -24, 10, 7); }
          if (o.type === 'elder') { ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(22, -14); ctx.lineTo(28, 12); ctx.stroke(); }
        }
        if (T.label) { ctx.fillStyle = 'rgba(29,26,36,.75)'; ctx.font = 'bold 12px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(T.label, 0, -30); }
        if (o.tele > 0) { ctx.fillStyle = '#ff4b3e'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', 0, -44); }
        ctx.restore();
      }

      function draw() {
        ctx.save();
        if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 8, 0);
        ctx.fillStyle = '#b8b3bf'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#a8a3ad';
        for (let y = -80 + st.scroll; y < H; y += 80) for (let x = 0; x < W; x += 80) ctx.fillRect(x + 2, y + 2, 76, 76);
        ctx.fillStyle = '#6d6875'; ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([18, 22]); ctx.lineWidth = 3; ctx.lineDashOffset = -st.scroll;
        for (const x of [140, 260]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        ctx.setLineDash([]);
        // bus stop appears near the end
        const left = D - st.dist;
        if (left < PY + 100) {
          const by = PY - left - 40;
          ctx.fillStyle = '#ff4b3e'; OM.g.roundRect(ctx, 30, by - 70, 340, 70, 10); ctx.fill();
          ctx.fillStyle = '#bfe6ff'; ctx.fillRect(50, by - 58, 300, 26);
          ctx.fillStyle = '#ffd23f'; ctx.fillRect(30, by - 22, 340, 6);
        }
        for (const o of st.obs) person(o, o.w === 2 ? (LANES[o.lane] + LANES[o.lane + 1]) / 2 : LANES[o.lane]);
        // player
        const bob = Math.sin(st.t * 18) * 3;
        ctx.save(); ctx.translate(st.x, PY + bob);
        if (st.invuln > 0 && Math.floor(st.t * 12) % 2) ctx.globalAlpha = 0.5;
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 20 - bob, 24, 8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#3d7bd9'; ctx.beginPath(); ctx.ellipse(0, 0, 24, 16, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd23f'; OM.g.roundRect(ctx, -14, 6, 28, 16, 4); ctx.fill();
        ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -3, 11, 0, 7); ctx.fill();
        ctx.fillStyle = '#2b2230'; ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, 0); ctx.fill();
        ctx.restore();
        if (st.msgT > 0) { ctx.fillStyle = '#1d1a24'; ctx.font = 'bold 18px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(st.msg, st.x, PY - 40); }
        ctx.restore();
        // HUD
        const now = clock(), minsLeft = leave + WINDOW - now;
        st.plus = Math.max(0, (st.plus || 0) - 1 / 60);
        ctx.fillStyle = 'rgba(29,26,36,.82)'; ctx.fillRect(0, 0, W, 52);
        ctx.fillStyle = '#ff4b3e'; ctx.fillRect(0, 48, W * Math.min(1, st.dist / D), 4);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'left'; ctx.font = 'bold 28px "Chakra Petch", monospace';
        ctx.fillStyle = st.plus > 0 ? '#ff4b3e' : minsLeft < 3 ? "#ffd23f" : "#fff"; ctx.fillText(fmt(now), 12, 36);
        if (st.plus > 0) { ctx.font = 'bold 16px "Noto Sans TC", sans-serif'; ctx.fillStyle = '#ff4b3e'; ctx.fillText('+1 分鐘', 104, 34); }
        ctx.textAlign = 'right'; ctx.font = 'bold 15px "Noto Sans TC", sans-serif'; ctx.fillStyle = '#fff';
        ctx.fillText(`巴士 ${fmt(leave + WINDOW)} 開`, W - 12, 22);
        ctx.fillStyle = '#cfc7dc'; ctx.fillText(`仲有 ${Math.max(0, Math.round((D - st.dist) / D * 400))} 米`, W - 12, 42);
      }

      function finish(ok) {
        if (st.over) return;
        st.over = true; draw();
        done(ok ? { success: true, hits: st.hits, title: `${fmt(clock())} 趕上巴士！`, text: st.hits ? `撞咗 ${st.hits} 個人（+${st.hits} 分鐘），但總算上到車。` : '一個人都冇撞到，型！' }
          : { success: false, hits: st.hits, title: `${fmt(leave + WINDOW)} 巴士開走咗……`, text: `撞咗 ${st.hits} 個人（+${st.hits} 分鐘）。要等下一班，或者截的士。` });
      }

      const stop = OM.g.loop((dt) => { update(dt); if (!st.over) draw(); });
      return () => { stop(); view.destroy(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
