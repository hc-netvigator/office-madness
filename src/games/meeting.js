/* MINI GAME — 會議唔好瞓 / Stay Awake in the Meeting
   Your eyelids get heavy. 掐自己 to stay awake — but not while the boss is looking.
   When his eyes turn to you, 點頭. Remember the word he stresses: there's a pop quiz. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const WORDS = ['Synergy', 'Align 下', 'Impact', 'Out of the box', 'KPI', 'Deliverable', 'Ownership', 'Win-win', 'Agile', 'Big picture', 'Low-hanging fruit', 'Circle back', 'Mindset', 'Leverage'];

  OM.games.meeting = {
    start(host, params, done) {
      const diff = params.diff != null ? params.diff : 1;
      const dur = params.duration || 32;
      const rise = [14, 18, 23][diff];
      const st = { t: 0, sleep: 20, over: false, look: 0, tele: 0, nextLook: 2.5, nodded: false, looks: 0, nods: 0, misses: 0, quiz: [11, 23], quizOk: 0, quizzes: 0, key: null, wordT: 0, paused: false, pinchCd: 0 };
      OM.debug.meeting = st;
      host.innerHTML = `<div class="mt">
        <div class="qmhead"><div><small>會議室 B</small><b>「點樣減少開會」會議</b></div><div class="qmtime" id="m-time">${dur}</div></div>
        <div class="mtroom">
          <div class="mtboss"><div class="bust">${OM.pixel.bust('wong')}</div><div class="eyes" id="m-eyes">望緊你</div></div>
          <div class="bubble" id="m-word">「大家好，我哋今日……」</div>
        </div>
        <div class="lids"><div class="lid top" id="m-lt"></div><div class="lid bot" id="m-lb"></div><span>眼瞓度</span><div class="sleepbar"><i id="m-sleep"></i></div></div>
        <div class="mtq" id="m-quiz" hidden></div>
        <div class="embtns"><button class="btn mtpinch" id="m-pinch">掐自己</button><button class="btn mtnod" id="m-nod">點頭</button></div>
        <div class="qmfoot"><span id="m-score">點頭 0 · 冇反應 0</span><span id="m-q">問答 0/0</span></div>
      </div>`;
      const $ = (s) => host.querySelector(s);
      function say() {
        const w = OM.g.pick(WORDS);
        const stress = Math.random() < 0.35 || !st.key;
        if (stress) st.key = w;
        $('#m-word').innerHTML = stress ? `「呢個好重要：<b class="kw">${OM.esc(w)}</b>！」` : `「……所以我哋要 ${OM.esc(w)}……」`;
      }
      function pinch() {
        if (st.over || st.paused || st.pinchCd > 0) return;
        st.pinchCd = 0.25;
        if (st.look > 0) { st.misses++; flash('黃經理：「你做咩掐自己？」'); }
        st.sleep = Math.max(0, st.sleep - 22);
        OM.audio.slap();
      }
      function nod() {
        if (st.over || st.paused) return;
        if (st.look > 0 && !st.nodded) { st.nodded = true; st.nods++; OM.audio.good(); flash('黃經理：「嗯，好。」'); }
        else if (st.look <= 0) { st.sleep = Math.min(100, st.sleep + 6); } // nodding off on your own
      }
      function flash(t) { $('#m-word').innerHTML = OM.esc(t); st.wordT = 1.4; }
      st.pinch = pinch; st.nod = nod;
      $('#m-pinch').onpointerdown = (e) => { e.preventDefault(); pinch(); };
      $('#m-nod').onpointerdown = (e) => { e.preventDefault(); nod(); };
      const onKey = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') pinch(); if (e.key === 'ArrowRight' || e.key === 'd' || e.key === ' ') nod(); };
      document.addEventListener('keydown', onKey);

      function quiz() {
        st.paused = true; st.quizzes++;
        const opts = OM.g.shuffle([st.key, ...OM.g.shuffle(WORDS.filter((w) => w !== st.key)).slice(0, 2)]);
        const q = $('#m-quiz'); q.hidden = false;
        q.innerHTML = `<p><b>黃經理：</b>「你嚟講下，我頭先話咩最重要？」</p><div class="opts">${opts.map((o) => `<button class="opt" data-v="${OM.esc(o)}"><span class="l">${OM.esc(o)}</span></button>`).join('')}</div>`;
        q.querySelectorAll('.opt').forEach((b) => { b.onclick = () => {
          const ok = b.dataset.v === st.key;
          if (ok) { st.quizOk++; OM.audio.good(); flash('「啱！你有聽書。」'); } else { OM.audio.bad(); flash(`「係 ${st.key} 呀！你喺度發夢？」`); }
          q.hidden = true; st.paused = false;
        }; });
        st.answer = (correct) => { const b = [...q.querySelectorAll('.opt')].find((x) => (x.dataset.v === st.key) === correct); if (b) b.click(); };
      }

      const stop = OM.g.loop((dt) => {
        if (st.over || st.paused) return;
        st.t += dt; st.pinchCd -= dt; st.wordT -= dt;
        st.sleep = Math.min(100, st.sleep + (rise + st.t * 0.35) * dt);
        if (st.wordT <= 0) { say(); st.wordT = 1.6; }
        // boss gaze cycle: telegraph → look → away
        if (st.look > 0) {
          st.look -= dt;
          if (st.sleep >= 75) { st.misses++; st.look = 0; flash('黃經理：「醒未呀？」'); OM.audio.bad(); }
          if (st.look <= 0) { if (!st.nodded) { st.misses++; flash('黃經理：「你有冇聽？」'); } $('#m-eyes').className = 'eyes'; }
        } else if (st.tele > 0) {
          st.tele -= dt;
          if (st.tele <= 0) { st.look = 1.3; st.looks++; st.nodded = false; $('#m-eyes').className = 'eyes on'; }
        } else if ((st.nextLook -= dt) <= 0) {
          st.tele = [0.9, 0.7, 0.5][diff]; st.nextLook = 2 + Math.random() * 2.2; $('#m-eyes').className = 'eyes tele';
        }
        if (st.quiz.length && st.t >= st.quiz[0]) { st.quiz.shift(); quiz(); }
        const k = st.sleep / 100;
        $('#m-lt').style.height = k * 50 + '%'; $('#m-lb').style.height = k * 50 + '%';
        $('#m-sleep').style.width = st.sleep + '%';
        $('#m-score').textContent = `點頭 ${st.nods} · 冇反應 ${st.misses}`;
        $('#m-q').textContent = `問答 ${st.quizOk}/${st.quizzes}`;
        $('#m-time').textContent = Math.ceil(Math.max(0, dur - st.t));
        if (st.sleep >= 100) finish(true);
        else if (st.t >= dur) finish(false);
      });
      function finish(asleep) {
        st.over = true;
        const target = Math.max(4, st.looks) + 4;
        const perf = asleep ? 0 : Math.max(0, Math.min(1, (st.nods + st.quizOk * 2 - st.misses) / target + 0.15));
        done({ success: !asleep && perf >= 0.5, perf: Math.round(perf * 100) / 100, nods: st.nods, misses: st.misses, quizOk: st.quizOk, asleep,
          title: asleep ? '瞓著咗！仲扯鼻鼾……' : perf >= 0.85 ? '模範與會者！' : perf >= 0.5 ? '撐到散會' : '人喺度，魂唔喺度',
          text: asleep ? '成個會議室都聽到你扯鼻鼾。' : `點頭 ${st.nods} 次，冇反應 ${st.misses} 次，問答答啱 ${st.quizOk} 題。` });
      }
      return () => { stop(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
