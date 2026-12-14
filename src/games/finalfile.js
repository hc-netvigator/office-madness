/* WORK MINI GAME — 搵真 Final 版 / Find the Real Final
   The boss wants one exact file among near-identical "final" versions. Wrong taps cost time. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const NAMES = ['報告', '簡報', '預算', '會議紀錄', '季度數字'];
  const TAGS = ['最終版', '最終最終版', '真.最終版', 'FINAL', '定稿'];
  const SUF = ['', '_改', '_黃生改', '(1)', '_new', '_唔好郁'];
  const EXT = ['xlsx', 'docx', 'pptx'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const fname = (f) => `${f.n}_${f.t}_v${f.v}${f.s}.${f.e}`;

  function makeRound(size) {
    const target = { n: pick(NAMES), t: pick(TAGS), v: 1 + Math.floor(Math.random() * 5), s: pick(SUF), e: pick(EXT) };
    const files = new Map([[fname(target), target]]);
    const mutate = () => {
      const f = { ...target };
      const k = pick(['t', 'v', 's', 'e', 's', 'v']);
      if (k === 'v') f.v = Math.max(1, f.v + pick([-1, 1, 2]));
      else if (k === 't') f.t = pick(TAGS.filter((x) => x !== f.t));
      else if (k === 's') f.s = pick(SUF.filter((x) => x !== f.s));
      else f.e = pick(EXT.filter((x) => x !== f.e));
      return f;
    };
    let guard = 0;
    while (files.size < size && guard++ < 200) { const f = mutate(); files.set(fname(f), f); }
    return { target: fname(target), files: OM.g.shuffle([...files.keys()]) };
  }

  OM.games.finalfile = {
    makeRound,
    start(host, params, done) {
      const diff = params.diff != null ? params.diff : 1;
      const dur = params.duration || 35, target = params.target || 8;
      const st = { t: 0, found: 0, wrong: 0, over: false, round: null };
      OM.debug.finalfile = st;
      host.innerHTML = `<div class="ff">
        <div class="qmhead"><div><small>共用 Drive</small><b>搵真 Final 版</b></div><div class="qmtime" id="f-time">${dur}</div></div>
        <div class="qmbar"><i id="f-bar"></i></div>
        <div class="ffwant"><span>黃經理要：</span><b id="f-want"></b></div>
        <div class="ffgrid" id="f-grid"></div>
        <div class="qmfoot"><span id="f-score">搵到 0 · 拎錯 0</span><span class="small">拎錯 −2 秒</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      function next() {
        const size = Math.min(12, [6, 8, 9][diff] + Math.floor(st.found / 2));
        st.round = makeRound(size);
        $('#f-want').textContent = st.round.target;
        $('#f-grid').innerHTML = st.round.files.map((f) => `<button class="file" data-f="${OM.esc(f)}"><span class="ico ${f.split('.').pop()}">${f.split('.').pop().slice(0, 1).toUpperCase()}</span><span>${OM.esc(f)}</span></button>`).join('');
        $('#f-grid').querySelectorAll('.file').forEach((b) => { b.onclick = () => choose(b.dataset.f, b); });
      }
      function choose(f, b) {
        if (st.over) return;
        if (f === st.round.target) { st.found++; OM.audio.good(); next(); }
        else { st.wrong++; st.t += 2; OM.audio.bad(); if (b) { b.classList.add('ko'); b.disabled = true; } }
        $('#f-score').textContent = `搵到 ${st.found} · 拎錯 ${st.wrong}`;
      }
      st.choose = (correct) => { const f = correct ? st.round.target : st.round.files.find((x) => x !== st.round.target); const b = host.querySelector(`.file[data-f="${CSS.escape(f)}"]`); choose(f, b); };
      next();
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.t += dt;
        const left = Math.max(0, dur - st.t);
        $('#f-time').textContent = Math.ceil(left);
        $('#f-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        st.over = true;
        const perf = Math.max(0, Math.min(1, (st.found - 0.5 * st.wrong) / target));
        done({ success: perf >= 0.5, perf: Math.round(perf * 100) / 100, found: st.found, wrong: st.wrong,
          title: perf >= 0.85 ? '檔案偵探！' : perf >= 0.5 ? '大致搵到' : '黃經理收到 v2 嘅舊版……',
          text: `搵到 ${st.found} 個，拎錯 ${st.wrong} 個。` });
      }
      return () => stop();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
