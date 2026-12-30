/* MINI GAME 5 — 扮工大師 / Look Busy!
   Stage 1 notice the boss · Stage 2 switch to the right window and type · Stage 3 answer him.
   Genuinely working is always recognised; bluffing is not always best. */
(function (root) {
  const OM = (root.OM = root.OM || {});

  /* pure outcome rules (unit-tested) */
  function evaluate(appearance, choice, p) {
    const pct = p.progressPct || 0;
    const R = (outcome, trust, extra, line, deadlineEarlier = false) => ({ outcome, trust, extra, line, deadlineEarlier, success: outcome === 'success' });
    if (appearance === 'caught') {
      if (choice === 'honest') return R('partial', -5, 1, '「咁仲有時間睇片？呢度有啲嘢，你今日幫我搞埋佢。」');
      if (choice === 'numbers') return R('partial', -3, 1, '「數係幾好……但點解你部機播緊貓？咁得閒就幫我做埋呢份。」');
      if (choice === 'clarify') return R('fail', -6, 1, '「方向？方向就係你唔好再上網！呢份嘢今日做埋佢。」');
      return R('fail', -8, 1.5, '「就快搞掂？咁好！咁你得閒啦，呢兩份都交畀你。」');
    }
    const genuine = appearance === 'genuine';
    if (choice === 'numbers') return R('success', 5, 0, '「嗯！有數有根據，好！繼續。」');
    if (choice === 'honest') {
      if (p.allDone) return R('success', genuine ? 3 : 2, 0, '「咁快？唔錯唔錯……咁你繼續。」');
      if (p.onTrack) return R('success', genuine ? 3 : 2, 0, '「OK，有進度就好。」');
      return R('partial', -1, 0, '「咁慢嘅？快手啲啦。」');
    }
    if (choice === 'bluff') {
      if (pct >= 80) return R('success', 1, 0, '「咁好，搞掂就放我枱面。」');
      return R('partial', 0, 0, '「就快搞掂？好呀！咁你五點前畀我睇啦！」', true);
    }
    // clarify
    if (appearance === 'meh') return R('partial', -1, 0, '「你望住個 mon 發吽哣咁耐，原來係唔知做乜？要有 impact 嘅！」');
    return R('success', 0, 0, '「方向？……你自己諗下啦，要有 impact，要 out of the box，明唔明？」');
  }
  OM.lookBusyRules = { evaluate };

  if (!OM.games) return;
  const CAT = `<svg viewBox="0 0 160 110" class="cat"><rect width="160" height="110" fill="#ffe7c2"/><ellipse cx="80" cy="84" rx="44" ry="24" fill="#f0a24a"/><circle cx="80" cy="54" r="28" fill="#f0a24a"/><path d="M56 40 L58 18 L72 32Z M104 40 L102 18 L88 32Z" fill="#f0a24a"/><circle cx="70" cy="52" r="4" fill="#1d1a24"/><circle cx="90" cy="52" r="4" fill="#1d1a24"/><path d="M74 64 q6 6 12 0" stroke="#1d1a24" stroke-width="2.5" fill="none"/><path d="M50 60 h-16 M50 66 h-14 M110 60 h16 M110 66 h14" stroke="#1d1a24" stroke-width="1.5"/></svg>`;

  OM.games.lookbusy = {
    start(host, params, done) {
      const { rand } = OM.g;
      const slacking = !!params.slacking;
      const warned = params.mayWarn || params.keungWarn;
      const calm = params.calm != null ? params.calm : rand(2.5, 4.5);
      const react = params.react != null ? params.react : rand(3.2, 4.4) + (warned ? 1 : 0) + Math.max(0,Math.min(1.2,params.reactionBonus||0));
      const st = { t: 0, phase: 'calm', active: slacking ? 'cat' : 'excel', typed: slacking ? 0 : 3, hearts: 0, over: false, appearance: null, arriveAt: calm + react };
      OM.debug.lookbusy = st;
      const task = OM.esc(params.taskName || '報告');
      const WINS = {
        cat: { label: '貓貓日常 EP38', body: () => `<div class="catwin">${CAT}<div class="hearts" id="l-hearts"></div><p>點心形畀 like ♥ <b id="l-hc">0</b></p></div>` },
        forum: { label: '吹水台', body: () => `<ul class="forum"><li>【求救】點樣喺 17:55 變隱形人</li><li>老細話 Work-Life Balance 好重要，然後叫我 OT</li><li>準時放工係咪犯法？（附圖）</li><li>開會討論點樣減少開會</li></ul>` },
        excel: { label: `${task}.xlsx`, body: () => `<div class="sheet" id="l-sheet">${Array.from({ length: 12 }, (_, i) => `<button class="cell" data-i="${i}">${slacking ? '' : ri(i)}</button>`).join('')}</div><p class="sheethint">${slacking ? '撳格仔打幾個數，扮下認真（<b id="l-typed">0</b>/3）' : '你真係做緊嘢，進度一路行緊。'}</p>` },
        mail: { label: 'Outlook (37)', body: () => `<ul class="forum"><li><b>黃經理</b>：FW: FW: RE: Urgent!!!</li><li><b>HR</b>：準時放工分享會（18:00–20:00）</li><li><b>IT</b>：請勿喺公司睇影片</li></ul>` },
      };
      function ri(i) { return ((i * 37 + 11) % 900) + 100; }

      host.innerHTML = `<div class="lb">
        <div class="aisle" id="l-aisle"><div class="bossfig" id="l-boss"></div><div class="cough" id="l-cough">咳咳！</div><div class="steps" id="l-steps"></div></div>
        <div class="monitor"><div class="win"><div class="wtitle" id="l-title"></div><div class="wbody" id="l-body"></div></div>
          <div class="taskbar">${Object.keys(WINS).map((k) => `<button class="tab" data-w="${k}">${OM.esc(WINS[k].label)}</button>`).join('')}</div></div>
        <p class="lbhint" id="l-hint">${slacking ? '你喺度摸魚……留意走廊有冇人行過嚟。' : '你專心做緊嘢。'}</p>
      </div>`;
      const $ = (s) => host.querySelector(s);
      function show(k) {
        st.active = k;
        $('#l-title').textContent = WINS[k].label;
        $('#l-body').innerHTML = WINS[k].body();
        host.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.w === k));
        if (k === 'excel' && slacking) {
          st.typed = 0;
          host.querySelectorAll('.cell').forEach((c) => { c.onclick = () => type(c); });
        }
      }
      function type(c) {
        if (st.over || st.phase === 'question') return;
        if (!c.textContent) { c.textContent = ri(+c.dataset.i); st.typed++; OM.audio.tone({ freq: 1200, type: 'square', dur: 0.02, vol: 0.05 }); }
        const tc = $('#l-typed'); if (tc) tc.textContent = Math.min(3, st.typed);
      }
      st.switchTo = (k) => { if (st.phase !== 'question' && slacking) show(k); };
      st.typeAny = () => { const c = [...host.querySelectorAll('.cell')].find((x) => !x.textContent); if (c) type(c); };
      host.querySelectorAll('.tab').forEach((b) => { b.onclick = () => st.switchTo(b.dataset.w); });
      const onKey = (e) => {
        if (st.phase === 'question') { const b = host.querySelectorAll('.bossq .opt')[+e.key - 1]; if (b) b.click(); return; }
        if (st.active === 'excel' && /^[0-9a-z]$/i.test(e.key)) st.typeAny();
      };
      document.addEventListener('keydown', onKey);
      show(st.active);

      let heartT = 0, stepT = 0;
      const stop = OM.g.loop((dt) => {
        if (st.over || st.phase === 'question') return;
        st.t += dt;
        if (st.active === 'cat' && (heartT -= dt) <= 0) {
          heartT = 0.6;
          const box = $('#l-hearts');
          if (box) {
            const h = document.createElement('button'); h.className = 'heart'; h.textContent = '♥';
            h.style.left = rand(8, 82) + '%'; h.style.top = rand(10, 70) + '%';
            h.onclick = () => { st.hearts++; const hc = $('#l-hc'); if (hc) hc.textContent = st.hearts; h.remove(); OM.audio.blip(); };
            box.appendChild(h); setTimeout(() => h.remove(), 1400);
          }
        }
        if (st.phase === 'calm' && st.t >= calm) {
          st.phase = 'cue';
          if (warned) { $('#l-cough').classList.add('on'); OM.audio.cough(); $('#l-hint').textContent = (params.keungWarn ? '肥強' : 'May') + '咳咗兩聲……有人嚟緊！'; }
        }
        if (st.phase === 'cue') {
          const k = Math.min(1, (st.t - calm) / react);
          const boss = $('#l-boss'); boss.style.setProperty('--k', k.toFixed(3)); boss.classList.add('on');
          if ((stepT -= dt) <= 0) { stepT = 0.5 - k * 0.25; OM.audio.step(0.6 - k * 0.6, 0.08 + k * 0.3); $('#l-steps').textContent = '咯 咯 咯'.slice(0, 1 + Math.floor(k * 5)); }
          if (st.t >= st.arriveAt) arrive();
        }
      });

      function arrive() {
        st.phase = 'question';
        if (!slacking) st.appearance = 'genuine';
        else if (st.active === 'excel' && st.typed >= 3) st.appearance = 'working';
        else if (st.active === 'excel' || st.active === 'mail') st.appearance = 'meh';
        else st.appearance = 'caught';
        const seen = { genuine: '黃經理見到你真係做緊嘢。', working: '你及時轉咗去 Excel，仲打緊字。扮得幾似！', meh: '你轉咗畫面，但望落有啲呆。', caught: '黃經理望到你個 mon 播緊貓片……' }[st.appearance];
        const opts = [
          ['honest', params.allDone ? '「今日啲嘢做晒，而家整理緊聽日用嘅資料。」' : `「${params.taskName || '份嘢'}做咗 ${params.progressPct || 0}%，照計劃進行緊。」`],
          ['bluff', '「就快搞掂啦！」'],
          ['clarify', '「其實……份嘢你想要咩方向？」'],
        ];
        if (params.knowsNumbers) opts.push(['numbers', '「我核咗 37 個數，搵到 2 個錯，改緊。」（May 話佢鍾意聽數字）']);
        const q = document.createElement('div');
        q.className = 'bossq';
        q.innerHTML = `<p class="seen">${OM.esc(seen)}</p><div class="bq"><div class="bust">${OM.pixel.bust('wong')}</div><p><b>黃經理</b>「喂，做到邊呀？」</p></div>
          <div class="opts">${opts.map(([v, l], i) => `<button class="opt" data-v="${v}"><span class="k">${i + 1}</span><span class="l">${OM.esc(l)}</span></button>`).join('')}</div>`;
        host.querySelector('.lb').appendChild(q);
        q.querySelectorAll('.opt').forEach((b) => { b.onclick = () => reply(b.dataset.v); });
        st.reply = reply;
      }
      function reply(choice) {
        if (st.over) return;
        st.over = true;
        const r = evaluate(st.appearance, choice, params);
        done({ ...r, appearance: st.appearance, choice, title: { success: '過關！', partial: '勉強過到骨', fail: '俾佢捉到！' }[r.outcome], text: '黃經理：' + r.line });
      }
      return () => { stop(); document.removeEventListener('keydown', onKey); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
