/* MINI GAME — 茶餐廳搶位 / Grab a Seat at Lunch
   Seats free up for a moment: tap them before someone else does.
   Don't grab a seat "reserved" with a tissue pack, and don't sit with the boss. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const TRAPS = [
    ['tissue', '紙巾霸位', '阿姐：「呢度有人㗎！冇見包紙巾咩？」'],
    ['boss', '黃經理', '「咦，一齊食？順便傾下聽日份 report！」'],
    ['wet', '未抹枱', '成手都係檸檬茶……'],
  ];

  OM.games.seat = {
    start(host, params, done) {
      const diff = params.diff != null ? params.diff : 1;
      const dur = params.duration || 25, target = params.target || 8;
      const st = { t: 0, got: 0, bad: 0, lost: 0, over: false, cells: [], spawnT: 0.6 };
      OM.debug.seat = st;
      host.innerHTML = `<div class="se">
        <div class="qmhead"><div><small>12:58 茶餐廳</small><b>幫同事搶 ${target} 個位</b></div><div class="qmtime" id="t-time">${dur}</div></div>
        <div class="qmbar"><i id="t-bar"></i></div>
        <p class="emrule">見到 <b class="ok">空位</b> 即刻撳！唔好撳紙巾霸位，亦都唔好同老細搭枱。</p>
        <div class="segrid" id="t-grid">${Array.from({ length: 9 }, (_, i) => `<button class="tbl" data-i="${i}"><span class="tlabel">有人</span></button>`).join('')}</div>
        <p class="smsg" id="t-msg">&nbsp;</p>
        <div class="qmfoot"><span id="t-score">搶到 0 · 撳錯 0 · 俾人搶咗 0</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      const btns = [...host.querySelectorAll('.tbl')];
      st.cells = btns.map(() => ({ kind: 'full', life: 0 }));
      function setCell(i, kind, life) {
        st.cells[i] = { kind, life };
        const b = btns[i];
        b.className = 'tbl ' + kind;
        const trap = TRAPS.find((t) => t[0] === kind);
        b.querySelector('.tlabel').textContent = kind === 'free' ? '空位！' : kind === 'mine' ? '你嘅' : trap ? trap[1] : '有人';
      }
      function say(m) { $('#t-msg').textContent = m; clearTimeout(st.mt); st.mt = setTimeout(() => { const e = $('#t-msg'); if (e) e.innerHTML = '&nbsp;'; }, 1400); }
      function tap(i) {
        if (st.over) return;
        const c = st.cells[i];
        if (c.kind === 'free') { st.got++; setCell(i, 'mine', 1.2); OM.audio.good(); if (st.got >= target) finish(); }
        else if (TRAPS.some((t) => t[0] === c.kind)) { st.bad++; OM.audio.bad(); say(TRAPS.find((t) => t[0] === c.kind)[2]); setCell(i, 'full', 0); }
        $('#t-score').textContent = `搶到 ${st.got} · 撳錯 ${st.bad} · 俾人搶咗 ${st.lost}`;
      }
      st.tap = tap;
      btns.forEach((b, i) => { b.onpointerdown = (e) => { e.preventDefault(); tap(i); }; });
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.t += dt;
        st.cells.forEach((c, i) => {
          if (c.life > 0) {
            c.life -= dt;
            if (c.life <= 0) {
              if (c.kind === 'free') { st.lost++; say('俾人搶咗！'); }
              setCell(i, 'full', 0);
            }
          }
        });
        if ((st.spawnT -= dt) <= 0) {
          st.spawnT = Math.max(0.35, [0.95, 0.8, 0.65][diff] - st.t * 0.012);
          const empty = st.cells.map((c, i) => (c.kind === 'full' ? i : -1)).filter((i) => i >= 0);
          if (empty.length) {
            const i = empty[Math.floor(Math.random() * empty.length)];
            const win = Math.max(0.55, [1.4, 1.15, 0.95][diff] - st.t * 0.02);
            if (Math.random() < [0.25, 0.32, 0.4][diff]) setCell(i, OM.g.pick(TRAPS)[0], 1.3);
            else setCell(i, "free", win);
          }
        }
        $('#t-score').textContent = `搶到 ${st.got} · 撳錯 ${st.bad} · 俾人搶咗 ${st.lost}`;
        const left = Math.max(0, dur - st.t);
        $('#t-time').textContent = Math.ceil(left);
        $('#t-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        if (st.over) return;
        st.over = true;
        const perf = Math.max(0, Math.min(1, (st.got - st.bad) / target));
        done({ success: perf >= 0.75, perf: Math.round(perf * 100) / 100, got: st.got, bad: st.bad, lost: st.lost,
          title: perf >= 1 ? '全隊有位坐！' : perf >= 0.75 ? '大部分人有位' : '冇位，要買外賣……',
          text: `搶到 ${st.got} 個位，撳錯 ${st.bad} 次，俾人搶咗 ${st.lost} 個。` });
      }
      return () => { stop(); clearTimeout(st.mt); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
