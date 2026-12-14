/* MINI GAME 1 — 拍蚊大作戰 / Mosquito Madness
   Win: survive 30 s without any mosquito staying on your face for 2 s. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const W = 400, H = 600, FACE = { x: 200, y: 352, r: 54 }, LAND_LIMIT = 2;

  OM.games.mosquito = {
    start(host, params, done) {
      const { rand } = OM.g;
      const cfg = OM.CONFIG.mosquitoNights[Math.min(params.night || 0, 3)];
      const repel = params.repellent ? 0.7 : 1;
      const duration = params.duration || 30;
      const maxAlive = Math.max(2, cfg.max - (params.repellent ? 1 : 0));
      const maxThreats = [3, 3, 4, 4][Math.min(params.night || 0, 3)];
      const night = Math.min(params.night || 0, 3);
      host.innerHTML = '<div class="gstage" id="m-stage"></div>';
      const view = OM.g.fitCanvas(host.querySelector('#m-stage'), W, H);
      const ctx = view.ctx;
      const st = { t: 0, list: [], nextSpawn: 0.4, nextLandOk: 1.2, kills: 0, over: false, flash: 0, slaps: [], strikes: 0, pops: [] };
      OM.debug.mosquito = st;
      OM.audio.buzzStart();

      function spawn() {
        const side = Math.floor(Math.random() * 4);
        const x = side === 0 ? -10 : side === 1 ? W + 10 : rand(20, W - 20);
        const y = side === 2 ? -10 : side === 3 ? H * 0.75 : rand(40, H * 0.6);
        const sp = rand(cfg.speed[0], cfg.speed[1]) * repel;
        const striped = Math.random() < [0.25, 0.3, 0.35, 0.4][night]; // 花腳蚊: faster, takes two slaps
        st.list.push({ x, y, vx: 0, vy: 0, sp: sp * (striped ? 1.25 : 1), striped, hp: striped ? 2 : 1, boost: 0, mode: 'wander', modeT: rand(0.9, 2.6), ang: Math.random() * 6.28, phase: Math.random() * 6, landT: 0, tx: 0, ty: 0, dead: 0 });
      }
      const alive = () => st.list.filter((m) => !m.dead);
      const threats = () => st.list.filter((m) => !m.dead && (m.mode === 'approach' || m.mode === 'landed')).length;

      function update(dt) {
        if (st.over) return;
        st.t += dt;
        if (st.t >= st.nextSpawn && alive().length < maxAlive) { spawn(); st.nextSpawn = st.t + cfg.spawnEvery * rand(0.7, 1.2); }
        let buzz = 0;
        for (const m of st.list) {
          if (m.dead) { m.dead += dt; m.y += 60 * dt; continue; }
          m.phase += dt * 30;
          if (m.mode === 'wander') {
            m.ang += rand(-3, 3) * dt * (m.striped ? 2.5 : 1);
            if (m.boost > 0) m.boost -= dt;
            // steer back towards the play area
            const cx = W / 2 - m.x, cy = H * 0.42 - m.y;
            if (Math.hypot(cx, cy) > 170) m.ang = Math.atan2(cy, cx) + rand(-0.6, 0.6);
            const bsp = m.sp * (m.boost > 0 ? 2.4 : 1);
            m.x += Math.cos(m.ang) * bsp * dt; m.y += Math.sin(m.ang) * bsp * dt;
            m.modeT -= dt;
            if (m.modeT <= 0 && m.boost <= 0 && st.t >= st.nextLandOk && threats() < maxThreats) {
              const a = Math.random() * 6.28, d = Math.random() * (FACE.r - 16);
              m.tx = FACE.x + Math.cos(a) * d; m.ty = FACE.y + Math.sin(a) * d * 0.8;
              m.mode = 'approach'; st.nextLandOk = st.t + rand(0.45, 0.9);
            } else if (m.modeT <= 0) m.modeT = rand(0.4, 1.0);
          } else if (m.mode === 'approach') {
            const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
            const s = m.sp * 1.9 * dt;
            if (d <= s + 1) { m.x = m.tx; m.y = m.ty; m.mode = 'landed'; m.landT = 0; OM.audio.tone({ freq: 880, type: 'square', dur: 0.08, vol: 0.12 }); }
            else { m.x += dx / d * s + Math.sin(m.phase * 0.3) * 0.6; m.y += dy / d * s; }
          } else if (m.mode === 'landed') {
            m.landT += dt;
            // it crawls around your face, so you have to aim
            m.cang = (m.cang || Math.random() * 6.28) + rand(-4, 4) * dt;
            const nx = m.x + Math.cos(m.cang) * 16 * dt, ny = m.y + Math.sin(m.cang) * 16 * dt;
            if (Math.hypot(nx - FACE.x, (ny - FACE.y) / 0.8) < FACE.r - 10) { m.x = nx; m.y = ny; } else m.cang += Math.PI;
            if (m.landT >= LAND_LIMIT) { finish(false); return; }
          }
          if (m.mode !== 'landed') buzz = Math.max(buzz, 1 - Math.hypot(m.x - FACE.x, m.y - FACE.y) / 320);
        }
        st.list = st.list.filter((m) => !m.dead || m.dead < 0.6);
        OM.audio.buzzLevel(buzz);
        st.flash = st.list.some((m) => !m.dead && m.mode === 'landed') ? st.flash + dt : 0;
        st.slaps = st.slaps.filter((s) => (s.t -= dt) > 0);
        st.pops = st.pops.filter((s) => (s.t -= dt) > 0);
        if (st.t >= duration) finish(true);
      }

      function pop(x, y, text, color = '#fff') { st.pops.push({ x, y, text, color, t: 0.8 }); }
      function hit(p) {
        if (st.over) return;
        let best = null, bd = 38;
        for (const m of st.list) {
          if (m.dead) continue;
          const d = Math.hypot(m.x - p.x, m.y - p.y) - (m.mode === 'landed' ? 8 : 0);
          if (d < bd) { bd = d; best = m; }
        }
        if (!best) {
          // missed: nearby mosquitoes dart away; slapping your own face costs a strike
          for (const m of st.list) if (!m.dead && m.mode === 'wander' && Math.hypot(m.x - p.x, m.y - p.y) < 90) { m.ang = Math.atan2(m.y - p.y, m.x - p.x); m.boost = 0.5; }
          const fx = (p.x - FACE.x) / FACE.r, fy = (p.y - FACE.y) / (FACE.r * 0.92);
          if (fx * fx + fy * fy < 1.1) {
            st.strikes++; st.slaps.push({ x: p.x, y: p.y, t: 0.7 }); OM.audio.slap();
            pop(p.x, p.y - 30, st.strikes >= 3 ? '打醒咗自己！' : '啪！打中自己', '#ff4b3e');
            if (st.strikes >= 3) finish(false, 'woke');
          }
          return;
        }
        if (best.mode === 'landed') st.slaps.push({ x: best.x, y: best.y, t: 0.5 });
        OM.audio.slap();
        if (--best.hp > 0) { best.mode = 'wander'; best.boost = 0.6; best.ang = Math.random() * 6.28; best.modeT = 1; pop(best.x, best.y - 24, '仲未死！', '#ffd23f'); return; }
        best.dead = 0.001; st.kills++;
        pop(best.x, best.y - 24, best.striped ? '花腳蚊 KO！' : '+1');
      }
      const onDown = (e) => { e.preventDefault(); hit(view.toLocal(e)); };
      view.cv.addEventListener('pointerdown', onDown);

      function draw() {
        ctx.clearRect(0, 0, W, H);
        // room
        ctx.fillStyle = '#2a3150'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,240,200,.08)'; ctx.beginPath(); ctx.arc(330, 70, 120, 0, 7); ctx.fill();
        ctx.fillStyle = '#1b2140'; OM.g.roundRect(ctx, 270, 20, 110, 90, 6); ctx.fill();
        ctx.fillStyle = '#f5efc8'; ctx.beginPath(); ctx.arc(335, 55, 15, 0, 7); ctx.fill();
        ctx.fillStyle = '#1b2140'; ctx.beginPath(); ctx.arc(328, 51, 14, 0, 7); ctx.fill();
        // bed
        ctx.fillStyle = '#3e4a78'; OM.g.roundRect(ctx, 40, 250, 320, 340, 24); ctx.fill();
        ctx.fillStyle = '#e9e4f2'; OM.g.roundRect(ctx, 90, 270, 220, 120, 40); ctx.fill();
        // face
        ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.ellipse(FACE.x, FACE.y, FACE.r, FACE.r * 0.92, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#2b2230'; ctx.beginPath(); ctx.ellipse(FACE.x, FACE.y - 34, 56, 28, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#1d1a24'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        const worried = st.flash > 0;
        for (const ex of [-18, 18]) { ctx.beginPath(); worried ? (ctx.moveTo(FACE.x + ex - 7, FACE.y), ctx.lineTo(FACE.x + ex + 7, FACE.y)) : ctx.arc(FACE.x + ex, FACE.y - 2, 7, 0.2, Math.PI - 0.2); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(FACE.x, FACE.y + 22, 6, 0, Math.PI); ctx.stroke();
        for (const s of st.slaps) { ctx.fillStyle = `rgba(255,75,62,${s.t})`; ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, 7); ctx.fill(); }
        // blanket
        ctx.fillStyle = '#6e7fb8'; OM.g.roundRect(ctx, 40, 400, 320, 190, 24); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 5; i++) ctx.fillRect(40, 420 + i * 34, 320, 10);
        // mosquitoes
        for (const m of st.list) {
          ctx.save(); ctx.translate(m.x, m.y);
          if (m.dead) { ctx.globalAlpha = 1 - m.dead / 0.6; ctx.fillStyle = '#1d1a24'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('啪', 0, -10); ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); ctx.restore(); continue; }
          if (m.mode === 'landed') {
            const k = m.landT / LAND_LIMIT;
            ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.stroke();
            ctx.strokeStyle = '#ff4b3e'; ctx.beginPath(); ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + k * 6.283); ctx.stroke();
          }
          ctx.scale(1.7, 1.7); // big enough to see and hit on a phone
          const flap = m.mode === 'landed' ? 0.2 : Math.sin(m.phase) * 0.6;
          ctx.fillStyle = 'rgba(230,240,255,.75)';
          ctx.beginPath(); ctx.ellipse(-6, -5, 8, 3.5, -0.6 + flap, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(6, -5, 8, 3.5, 0.6 - flap, 0, 7); ctx.fill();
          ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 1.2;
          ctx.fillStyle = '#16131c'; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 8, 0, 0, 7); ctx.fill(); ctx.stroke();
          if (m.striped) { ctx.fillStyle = '#fff'; for (const yy of [-3, 1, 5]) ctx.fillRect(-3.4, yy, 6.8, 1.4); }
          ctx.strokeStyle = '#16131c'; ctx.lineWidth = 1;
          for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, -2 + i * 3); ctx.lineTo(s * 9, 2 + i * 5); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -15); ctx.stroke();
          ctx.restore();
        }
        // warning vignette
        if (st.flash > 0) {
          const a = 0.25 + 0.2 * Math.sin(st.flash * 18);
          const g = ctx.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 420);
          g.addColorStop(0, 'rgba(255,75,62,0)'); g.addColorStop(1, `rgba(255,75,62,${a})`);
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 22px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('有蚊喺塊面！快啲拍！', W / 2, 200);
        }
        // timer
        const left = Math.max(0, duration - st.t);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, 44);
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 40, W * (left / duration), 4);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Noto Sans TC", sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`撐多 ${Math.ceil(left)} 秒就天光`, 14, 28);
        ctx.textAlign = 'right'; ctx.fillText(`拍死 ${st.kills}  ` + '●'.repeat(3 - st.strikes) + '○'.repeat(st.strikes), W - 14, 28);
        for (const s of st.pops) { ctx.globalAlpha = Math.min(1, s.t * 2); ctx.fillStyle = s.color; ctx.font = 'bold 20px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s.text, s.x, s.y - (0.8 - s.t) * 40); ctx.globalAlpha = 1; }
      }

      function finish(ok, why) {
        if (st.over) return;
        st.over = true;
        draw();
        done(ok
          ? { success: true, bitten: false, kills: st.kills, strikes: st.strikes, title: '一夜好瞓！', text: `拍死咗 ${st.kills} 隻蚊，瞓眠質素保住。` }
          : why === 'woke' ? { success: false, bitten: true, kills: st.kills, title: '打醒咗自己……', text: '你摑咗自己三巴，成個醒晒，瞓得好差。' }
          : { success: false, bitten: true, kills: st.kills, title: '俾蚊叮咗！', text: '痕到成晚瞓唔好，聽朝會眼瞓啲。' });
      }

      const stop = OM.g.loop((dt) => { update(dt); if (!st.over) draw(); });
      return () => { stop(); view.destroy(); view.cv.removeEventListener('pointerdown', onDown); OM.audio.buzzStop(); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
