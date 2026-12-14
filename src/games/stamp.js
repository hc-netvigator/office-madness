/* WORK MINI GAME — 蓋印大作戰 / Stamp Rush
   Documents slide past. Stamp only 「請批核」 when it's inside the frame. The belt speeds up. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const BAD = [
    ['辭職信', '你批咗自己辭職？！'],
    ['老細私人收據', '黃經理：「呢張唔關你事！」'],
    ['午餐 Menu', '你批准咗叉燒飯。'],
    ['黃經理嘅情書', '……你冇睇過，你乜都冇睇過。'],
    ['加人工申請（你自己嘅）', '蓋錯咗位，作廢。'],
  ];

  OM.games.stamp = {
    start(host, params, done) {
      const dur = params.duration || 32, target = params.target || 10;
      const st = { t: 0, docs: [], good: 0, bad: 0, missed: 0, combo: 0, over: false, speed: 24, nextGap: 0, id: 0, msg: '', msgT: 0 };
      OM.debug.stamp = st;
      host.innerHTML = `<div class="sp">
        <div class="qmhead"><div><small>文件堆</small><b>批核</b></div><div class="qmtime" id="s-time">${dur}</div></div>
        <div class="qmbar"><i id="s-bar"></i></div>
        <p class="emrule">只蓋 <b class="ok">請批核</b>！其他嘢唔好亂蓋。</p>
        <div class="belt" id="s-belt"><div class="zone"></div><div class="rollers"></div></div>
        <p class="smsg" id="s-msg">&nbsp;</p>
        <button class="btn stampbtn" id="s-stamp">蓋印！</button>
        <div class="qmfoot"><span id="s-combo">Combo ×0</span><span id="s-score">批咗 0 · 蓋錯 0 · 漏咗 0</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      const belt = $('#s-belt');
      function spawn() {
        const good = Math.random() < 0.55;
        const bad = BAD[Math.floor(Math.random() * BAD.length)];
        const el = document.createElement('div');
        el.className = 'doc ' + (good ? 'ok' : 'no');
        el.innerHTML = `<b>${good ? '請批核' : OM.esc(bad[0])}</b><i></i><i></i><i></i>`;
        belt.appendChild(el);
        st.docs.push({ id: st.id++, x: 112, good, line: bad[1], el, stamped: false, counted: false });
      }
      function say(m) { st.msg = m; st.msgT = 1.3; $('#s-msg').textContent = m; }
      function stamp() {
        if (st.over) return;
        const d = st.docs.filter((x) => !x.stamped && Math.abs(x.x - 50) < 10).sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50))[0];
        belt.classList.remove('thump'); void belt.offsetWidth; belt.classList.add('thump');
        OM.audio.noise({ dur: 0.08, vol: 0.4, hp: 120 });
        if (!d) { st.combo = 0; say('蓋咗落枱度……'); return update(0); }
        d.stamped = true;
        const mark = document.createElement('span'); mark.className = 'smark'; mark.textContent = d.good ? '已批' : '?!';
        d.el.appendChild(mark);
        if (d.good) { st.good++; st.combo++; OM.audio.tone({ freq: 600 + Math.min(st.combo, 8) * 60, type: 'triangle', dur: 0.08, vol: 0.15 }); if (st.combo % 5 === 0) say(`連續 ${st.combo} 張！`); }
        else { st.bad++; st.combo = 0; OM.audio.bad(); say(d.line); }
        update(0);
      }
      st.stamp = stamp;
      $('#s-stamp').onpointerdown = (e) => { e.preventDefault(); stamp(); };
      belt.onpointerdown = (e) => { e.preventDefault(); stamp(); };
      const onKey = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stamp(); } };
      document.addEventListener('keydown', onKey);

      function update(dt) {
        st.t += dt; st.msgT -= dt;
        if (st.msgT <= 0 && st.msg) { st.msg = ''; $('#s-msg').innerHTML = '&nbsp;'; }
        st.speed = 24 + st.t * 0.9;
        const last = st.docs[st.docs.length - 1];
        if (!last || last.x < 112 - st.nextGap) { spawn(); st.nextGap = 24 + Math.random() * 22; }
        for (const d of st.docs) {
          d.x -= st.speed * dt;
          d.el.style.left = d.x + "%";
          if (!d.counted && d.x < 38) { d.counted = true; if (d.good && !d.stamped) { st.missed++; st.combo = 0; } }
        }
        st.docs = st.docs.filter((d) => (d.x > -20 ? true : (d.el.remove(), false)));
        $('#s-combo').textContent = `Combo ×${st.combo}`;
        $('#s-score').textContent = `批咗 ${st.good} · 蓋錯 ${st.bad} · 漏咗 ${st.missed}`;
      }
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        update(dt);
        const left = Math.max(0, dur - st.t);
        $('#s-time').textContent = Math.ceil(left);
        $('#s-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        st.over = true;
        const perf = Math.max(0, Math.min(1, (st.good - st.bad - 0.5 * st.missed) / target));
        done({ success: perf >= 0.5, perf: Math.round(perf * 100) / 100, good: st.good, bad: st.bad, missed: st.missed,
          title: perf >= 0.85 ? '印章之神！' : perf >= 0.5 ? '批得七七八八' : '一枱都係墨……',
          text: `批咗 ${st.good} 張，蓋錯 ${st.bad} 張，漏咗 ${st.missed} 張。` });
      }
      return () => { stop(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
