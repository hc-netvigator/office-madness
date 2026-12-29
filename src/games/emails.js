/* WORK MINI GAME — Email 分類 / Inbox Zero
   Sort emails fast: work senders → 要做, junk / scams → 刪走. Swipe, tap or ← →. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const MAIL = [
    // keep: true = 要做
    ['黃經理', 'URGENT!!! 今日 5 點前要', true],
    ['黃經理', 'FW: FW: FW: RE: 午餐食咩好', true],
    ['黃經理', '頭先個會你記低咗咩？', true],
    ['客戶 陳生', '報價單可唔可以快啲？', true],
    ['客戶 李小姐', '上次份合約簽咗未？', true],
    ['財務部', '請今日交返上月單據', true],
    ['HR 部', '請填寫年度自我評核', true],
    ['HR 部', '準時放工分享會（18:00–20:00）', true],
    ['IT 部', '今晚 11 點系統維修', true],
    ['恭喜你！！', '你已中獎 iPhone 99，請提供信用卡', false],
    ['網購平台', '限時 3 折！最後 2 小時！', false],
    ['外國王子', '我有一億美金想轉畀你', false],
    ['IT 部（外部郵件）', '請立即重設密碼：password.exe', false],
    ['速遞公司', '你嘅包裹未能派送，請按此付款 $2', false],
    ['轉發 10 個人', '唔轉會倒楣三年', false],
    ['健身中心', '新年優惠：買一送十', false],
    ['黃經理（外部郵件）', '請按此登入公司系統', false],
    ['神秘富婆', '想資助你環遊世界', false],
  ];

  OM.games.emails = {
    MAIL,
    start(host, params, done) {
      const dur = params.duration || 35, target = params.target || 14;
      const st = { t: 0, correct: 0, wrong: 0, combo: 0, best: 0, over: false, cur: null, last: -1, lock: 0 };
      OM.debug.emails = st;
      host.innerHTML = `<div class="em">
        <div class="qmhead"><div><small>Inbox</small><b id="e-left">未讀 99+</b></div><div class="qmtime" id="e-time">${dur}</div></div>
        <div class="qmbar"><i id="e-bar"></i></div>
        <p class="emrule">老細、客戶、公司部門 → <b>要做</b>　｜　廣告、中獎、可疑連結 → <b>刪走</b></p>
        <div class="emstack" id="e-stack"></div>
        <div class="embtns"><button class="btn emdel" id="e-del">← 刪走</button><button class="btn emkeep" id="e-keep">要做 →</button></div>
        <div class="qmfoot"><span id="e-combo">Combo ×0</span><span id="e-score">啱 0 · 錯 0</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      function next() {
        let i; do { i = Math.floor(Math.random() * MAIL.length); } while (i === st.last);
        st.last = i;
        const [from, sub, keep] = MAIL[i];
        st.cur = { from, sub, keep };
        $('#e-stack').innerHTML = `<div class="mail" id="e-card"><div class="mfrom">${OM.esc(from)}</div><div class="msub">${OM.esc(sub)}</div><div class="mtime">${String(9 + Math.floor(Math.random() * 8)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}</div></div>`;
        const card = $('#e-card');
        let sx = null;
        card.onpointerdown = (e) => { sx = e.clientX; card.setPointerCapture(e.pointerId); };
        card.onpointermove = (e) => { if (sx != null) card.style.transform = `translateX(${e.clientX - sx}px) rotate(${(e.clientX - sx) / 20}deg)`; };
        card.onpointerup = (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60) answer(dx > 0); else card.style.transform = ''; };
      }
      function answer(keep) {
        if (st.over || !st.cur || st.lock > 0) return;
        const ok = keep === st.cur.keep;
        const card = $('#e-card');
        if (card) { card.classList.add(keep ? 'flyR' : 'flyL'); card.classList.add(ok ? 'good' : 'bad'); }
        if (ok) { st.correct++; st.combo++; st.best = Math.max(st.best, st.combo); OM.audio.tone({ freq: 500 + Math.min(st.combo, 10) * 50, type: 'triangle', dur: 0.07, vol: 0.14 }); }
        else { st.wrong++; st.combo = 0; OM.audio.bad(); }
        $('#e-combo').textContent = `Combo ×${st.combo}`;
        $('#e-score').textContent = `啱 ${st.correct} · 錯 ${st.wrong}`;
        $('#e-left').textContent = `未讀 ${Math.max(1, 99 - st.correct - st.wrong)}`;
        st.lock = 0.18; st.cur = null;
        st.advance=true;
      }
      st.answer = answer;
      $('#e-del').onclick = () => answer(false);
      $('#e-keep').onclick = () => answer(true);
      const onKey = (e) => { if (e.key === 'ArrowLeft') answer(false); if (e.key === 'ArrowRight') answer(true); };
      document.addEventListener('keydown', onKey);
      next();
      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.t += dt; st.lock -= dt;
        if(st.advance && st.lock<=0){ st.advance=false; next(); }
        const left = Math.max(0, dur - st.t);
        $('#e-time').textContent = Math.ceil(left);
        $('#e-bar').style.width = (left / dur) * 100 + '%';
        if (left <= 0) finish();
      });
      function finish() {
        st.over = true;
        const perf = Math.max(0, Math.min(1, (st.correct - st.wrong) / target + Math.min(0.1, st.best * 0.01)));
        done({ success: perf >= 0.5, perf: Math.round(perf * 100) / 100, correct: st.correct, wrong: st.wrong,
          title: perf >= 0.85 ? 'Inbox Zero！' : perf >= 0.5 ? '清咗一半' : '越清越多……',
          text: `分啱 ${st.correct} 封，錯 ${st.wrong} 封${st.wrong ? '（有啲中獎 email 你仲想覆？）' : ''}。` });
      }
      return () => { stop(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
