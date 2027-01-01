/* WORK MINI GAME — 老細嘅咖啡 / The Boss's Coffee
   Memorise the boss's order, then make it from memory. Later he changes his mind halfway. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const ATTR = [
    { k: 'temp', name: '溫度', opts: ['熱', '凍'] },
    { k: 'sugar', name: '甜度', opts: ['正常', '少甜', '走甜'] },
    { k: 'milk', name: '奶', opts: ['加奶', '走奶'] },
    { k: 'size', name: '杯', opts: ['細杯', '大杯'] },
    { k: 'extra', name: '加料', opts: ['冇', '加 shot', '加忌廉'] },
  ];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  OM.games.coffee = {
    start(host, params, done) {
      const dur = params.duration || 40, target = params.target || 14;
      const st = { t: 0, round: 0, correct: 0, wrong: 0, perfect: 0, over: false, phase: '', phaseT: 0, order: null, attrs: [], picks: {} };
      OM.debug.coffee = st;
      host.innerHTML = `<div class="cf">
        <div class="qmhead"><div><small>茶水間</small><b id="c-round">第 1 杯</b></div><div class="qmtime" id="c-time">${dur}</div></div>
        <div class="qmbar"><i id="c-bar"></i></div>
        <div class="bq"><div class="bust">${OM.pixel.bust('wong')}</div><div class="bubble" id="c-bubble">……</div></div>
        <div class="cfmake" id="c-make"></div>
        <button class="btn primary" id="c-go" disabled>沖好，拎入去！</button>
        <div class="qmfoot"><span id="c-score">啱 0 · 錯 0</span><span id="c-perfect">完美 0 杯</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      const chips = (o) => st.attrs.map((a) => `<span class="chip">${OM.esc(o[a.k])}</span>`).join('');

      function newRound() {
        st.round++;
        const n = Math.min(5, 2 + st.round);
        st.attrs = ATTR.slice(0, n);
        st.order = {}; st.attrs.forEach((a) => { st.order[a.k] = pick(a.opts); });
        st.picks = {};
        $('#c-round').textContent = `第 ${st.round} 杯`;
        $('#c-bubble').innerHTML = `「幫我沖杯咖啡：」<div class="chips">${chips(st.order)}</div>`;
        $('#c-make').innerHTML = '<p class="small">記住佢……</p>';
        $('#c-go').disabled = true;
        st.phase = 'show'; st.phaseT = 1.6 + n * 0.45;
      }
      function changeMind() {
        const a = pick(st.attrs);
        const other = a.opts.filter((o) => o !== st.order[a.k]);
        st.order[a.k] = pick(other);
        $('#c-bubble').innerHTML = `「啊，唔係……改做 <b>${OM.esc(st.order[a.k])}</b>！」`;
        st.phase = 'change'; st.phaseT = 1.4;
      }
      function make() {
        st.phase = 'make';
        $('#c-bubble').textContent = '「快啲啦，我好忙。」';
        $('#c-make').innerHTML = st.attrs.map((a) => `<div class="seg"><span>${a.name}</span>${a.opts.map((o) => `<button data-k="${a.k}" data-v="${OM.esc(o)}">${OM.esc(o)}</button>`).join('')}</div>`).join('');
        $('#c-make').querySelectorAll('button').forEach((b) => {
          b.onclick = () => {
            st.picks[b.dataset.k] = b.dataset.v;
            $('#c-make').querySelectorAll(`button[data-k="${b.dataset.k}"]`).forEach((x) => x.classList.toggle('on', x === b));
            $('#c-go').disabled = Object.keys(st.picks).length < st.attrs.length;
            OM.audio.blip();
          };
        });
      }
      st.choose = (k, v) => { const b = host.querySelector(`#c-make button[data-k="${k}"][data-v="${v}"]`); if (b) b.click(); };
      st.serve = () => $('#c-go').click();
      $('#c-go').onclick = () => {
        if (st.phase !== 'make' || st.over) return;
        let ok = 0;
        st.attrs.forEach((a) => { if (st.picks[a.k] === st.order[a.k]) ok++; });
        const bad = st.attrs.length - ok;
        st.correct += ok; st.wrong += bad; OM.audio.pour();
        if (!bad) { st.perfect++; OM.audio.good(); }
        else OM.audio.bad();
        const miss = st.attrs.find((a) => st.picks[a.k] !== st.order[a.k]);
        $('#c-bubble').innerHTML = !bad ? pick(['「正！就係呢個味。」', '「嗯……你都幾識做。」', '「好！今日 KPI 達標。」'])
          : `「我話咗<b>${OM.esc(st.order[miss.k])}</b>㗎！」` + (bad > 1 ? '（佢倒咗落盆栽度）' : '');
        $('#c-make').innerHTML = `<div class="chips">${chips(st.order)}</div>`;
        $('#c-go').disabled = true;
        $('#c-score').textContent = `啱 ${st.correct} · 錯 ${st.wrong}`;
        $('#c-perfect').textContent = `完美 ${st.perfect} 杯`;
        st.phase = 'react'; st.phaseT = 1.3;
      };
      newRound();
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.t += dt;
        if (st.phase !== 'make') {
          st.phaseT -= dt;
          if (st.phaseT <= 0) {
            if (st.phase === 'show') (st.round >= 2 && Math.random() < 0.6) ? changeMind() : make();
            else if (st.phase === 'change') make();
            else if (st.phase === 'react') newRound();
          }
        }
        const left = Math.max(0, dur - st.t);
        $('#c-time').textContent = Math.ceil(left);
        $('#c-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        st.over = true;
        const perf = Math.max(0, Math.min(1, (st.correct - 0.5 * st.wrong) / target));
        done({ success: perf >= 0.5, perf: Math.round(perf * 100) / 100, correct: st.correct, wrong: st.wrong, perfect: st.perfect,
          title: st.perfect >= 3 ? '咖啡大師！' : perf >= 0.5 ? '老細勉強收貨' : '盆栽飲咗好多咖啡',
          text: `沖咗 ${st.round - (st.phase === 'make' || st.phase === 'show' || st.phase === 'change' ? 1 : 0)} 杯，完美 ${st.perfect} 杯。` });
      }
      return () => stop();
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
