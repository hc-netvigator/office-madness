/* MINI GAME 4 — Excel 地獄：快速計數 / Quick Math
   45 s of workplace arithmetic. Performance → work efficiency. Analysis skill greys out a wrong answer. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  /* question generators: return { q, a, unit } with integer answers */
  /* three levels; the game climbs a level as your streak grows (★ → ★★★) */
  const LEVELS = [
    { // ★ warm-up
      add: () => { const a = ri(11, 49), b = ri(3, 9); return { q: `${a} + ${b}`, a: a + b }; },
      sub: () => { const a = ri(20, 60), b = ri(3, 9); return { q: `${a} − ${b}`, a: a - b }; },
      times: () => { const a = ri(2, 9), b = ri(2, 5); return { q: `${a} × ${b}`, a: a * b }; },
      change: () => { const p = ri(11, 19); return { q: `$20 買 $${p} 嘅咖啡，找返幾多？`, a: 20 - p, unit: '$' }; },
    },
    { // ★★ carrying, full times tables, division
      add: () => { const a = ri(25, 69), b = ri(16, 29); return { q: `${a} + ${b}`, a: a + b }; },
      sub: () => { const a = ri(51, 99), b = ri(17, 39); return { q: `${a} − ${b}`, a: a - b }; },
      times: () => { const a = ri(3, 9), b = ri(6, 9); return { q: `${a} × ${b}`, a: a * b }; },
      div: () => { const b = ri(3, 9), a = ri(3, 9); return { q: `${a * b} ÷ ${b}`, a }; },
      pens: () => { const n = ri(6, 12), d = ri(3, 6); return { q: `每盒 ${n} 支筆，${d} 盒有幾多支？`, a: n * d }; },
    },
    { // ★★★ office word problems
      coffee: () => { const n = ri(2, 4), p = OM.g.pick([18, 22, 25, 28, 32].filter((x) => x * n < 100)); return { q: `買 ${n} 杯咖啡，每杯 $${p}，畀 $100 找幾多？`, a: 100 - n * p, unit: '$' }; },
      triple: () => { const a = ri(12, 38), b = ri(12, 38), c = ri(5, 25); return { q: `${a} + ${b} + ${c}`, a: a + b + c }; },
      big: () => { const a = ri(12, 25), b = ri(3, 6); return { q: `${a} × ${b}`, a: a * b }; },
      meeting: () => { const n = ri(3, 6), m = OM.g.pick([15, 20, 25, 30]); return { q: `${n} 個會，每個 ${m} 分鐘，總共幾多分鐘？`, a: n * m }; },
      half: () => { const n = ri(13, 48) * 2; return { q: `${n} 份文件分兩半，每份幾多？`, a: n / 2 }; },
      split: () => { const per = ri(18, 45), n = ri(3, 5); return { q: `${n} 個人夾 $${per * n} 買蛋糕，每人幾多？`, a: per, unit: '$' }; },
    },
  ];

  function makeQ(level = 0) {
    const L = LEVELS[Math.max(0, Math.min(2, level))];
    const g = L[OM.g.pick(Object.keys(L))]();
    const wrong = new Set();
    const tweaks = [1, -1, 2, -2, 10, -10, 5, -5, 9, 11];
    while (wrong.size < 3) {
      const w = g.a + OM.g.pick(tweaks);
      if (w !== g.a && w >= 0) wrong.add(w);
    }
    return { ...g, level, opts: OM.g.shuffle([g.a, ...wrong]) };
  }
  // level from the current streak and total correct answers
  const levelFor = (st) => (st.correct >= 9 || st.combo >= 7 ? 2 : st.correct >= 4 || st.combo >= 3 ? 1 : 0);

  OM.games.quickmath = {
    makeQ,
    start(host, params, done) {
      const dur = params.duration || 45, target = params.target || 10;
      const hint = (params.analysis || 0) >= OM.CONFIG.work.hintAt;
      const st = { t: 0, correct: 0, wrong: 0, combo: 0, maxCombo: 0, q: null, over: false, lock: 0 };
      OM.debug.quickmath = st;
      host.innerHTML = `<div class="qm">
        <div class="qmhead"><div><small>處理緊</small><b>${OM.esc(params.taskName || '工作')}</b></div><div class="qmtime" id="q-time">${dur}</div></div>
        <div class="qmbar"><i id="q-bar"></i></div>
        <div class="qcard"><p class="qq" id="q-q"></p></div>
        <div class="qopts" id="q-opts"></div>
        <div class="qmfoot"><span id="q-combo">Combo ×0</span><span id="q-score">答啱 0</span><span id="q-lv">★☆☆</span>${hint ? '<span class="hinttag">分析技能：已刪走一個錯答案</span>' : ''}</div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      function next() {
        st.q = makeQ(levelFor(st));
        const stars = host.querySelector('#q-lv'); if (stars) stars.textContent = '★'.repeat(st.q.level + 1) + '☆'.repeat(2 - st.q.level);
        $('#q-q').textContent = st.q.q;
        let greyed = hint ? st.q.opts.find((o) => o !== st.q.a) : null;
        $('#q-opts').innerHTML = st.q.opts.map((o, i) => `<button class="qopt" data-v="${o}" ${o === greyed ? 'disabled' : ''}><span class="k">${i + 1}</span>${st.q.unit === '$' ? '$' : ''}${o}${st.q.unit === '%' ? '%' : ''}</button>`).join('');
        host.querySelectorAll('.qopt').forEach((b) => { b.onclick = () => answer(+b.dataset.v, b); });
      }
      function answer(v, btn) {
        if (st.over || st.lock > 0) return;
        if (v === st.q.a) {
          st.correct++; st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo);
          OM.audio.tone({ freq: 520 + Math.min(st.combo, 8) * 60, type: 'triangle', dur: 0.08, vol: 0.15 });
          btn && btn.classList.add('ok');
          st.lock = 0.15;
          st.advance=true;
        } else {
          st.wrong++; st.combo = 0; OM.audio.bad();
          btn && (btn.classList.add('ko'), (btn.disabled = true));
          st.lock = 0.4;
        }
        $('#q-combo').textContent = `Combo ×${st.combo}`;
        $('#q-score').textContent = `答啱 ${st.correct}`;
      }
      st.answer = (v) => answer(v, null);
      const onKey = (e) => {
        if (!/^[1-4]$/.test(e.key)) return;
        const b = host.querySelectorAll('.qopt')[+e.key - 1];
        if (b && !b.disabled) b.click();
      };
      document.addEventListener('keydown', onKey);
      next();
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.t += dt; st.lock -= dt;
        if(st.advance && st.lock<=0){ st.advance=false; next(); }
        const left = Math.max(0, dur - st.t);
        $('#q-time').textContent = Math.ceil(left);
        $('#q-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        st.over = true;
        const comboBonus = Math.min(0.1, st.maxCombo * 0.015);
        const perf = Math.max(0, Math.min(1, (st.correct - 0.5 * st.wrong) / target + comboBonus));
        const ok = perf >= 0.5;
        done({ success: ok, perf: Math.round(perf * 100) / 100, correct: st.correct, wrong: st.wrong, maxCombo: st.maxCombo,
          title: perf >= 0.85 ? '效率爆燈！' : ok ? '做得唔錯' : '做得好慢……',
          text: `答啱 ${st.correct} 題，錯 ${st.wrong} 題，最高 Combo ×${st.maxCombo}。` });
      }
      return () => { stop(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
