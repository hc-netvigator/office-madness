/* MINI GAME 2 — 鬧鐘大作戰 / Alarm Panic
   Worse sleep → blurrier room. Find the ringing alarm, press OFF (not SNOOZE). */
(function (root) {
  const OM = (root.OM = root.OM || {});

  const SPR = {
    alarm: `<svg viewBox="0 0 64 64"><circle cx="16" cy="12" r="9" fill="#ffd23f" stroke="#1d1a24" stroke-width="3"/><circle cx="48" cy="12" r="9" fill="#ffd23f" stroke="#1d1a24" stroke-width="3"/><circle cx="32" cy="36" r="22" fill="#ff4b3e" stroke="#1d1a24" stroke-width="3"/><circle cx="32" cy="36" r="16" fill="#fff"/><path d="M32 36 V25 M32 36 L40 40" stroke="#1d1a24" stroke-width="3" stroke-linecap="round"/><path d="M18 58 l4 -6 M46 58 l-4 -6" stroke="#1d1a24" stroke-width="3"/></svg>`,
    clock: `<svg viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="46" rx="6" fill="#b5713d" stroke="#1d1a24" stroke-width="3"/><circle cx="32" cy="32" r="15" fill="#fff"/><path d="M32 32 V22 M32 32 L38 36" stroke="#1d1a24" stroke-width="3" stroke-linecap="round"/></svg>`,
    phone: `<svg viewBox="0 0 64 64"><rect x="18" y="6" width="28" height="52" rx="6" fill="#2a2a35"/><rect x="21" y="12" width="22" height="38" rx="2" fill="#7fd1ff"/><circle cx="32" cy="54" r="2" fill="#888"/></svg>`,
    remote: `<svg viewBox="0 0 64 64"><rect x="22" y="4" width="20" height="56" rx="8" fill="#3b3b46"/><circle cx="32" cy="14" r="4" fill="#ff4b3e"/><g fill="#bbb"><circle cx="27" cy="26" r="2.5"/><circle cx="37" cy="26" r="2.5"/><circle cx="27" cy="34" r="2.5"/><circle cx="37" cy="34" r="2.5"/><circle cx="27" cy="42" r="2.5"/><circle cx="37" cy="42" r="2.5"/></g></svg>`,
    glasses: `<svg viewBox="0 0 64 64"><rect x="6" y="20" width="52" height="26" rx="13" fill="#5b3a8c" stroke="#1d1a24" stroke-width="3"/><path d="M6 33 H58" stroke="#3c2560" stroke-width="2"/></svg>`,
    mug: `<svg viewBox="0 0 64 64"><rect x="12" y="18" width="32" height="38" rx="4" fill="#fff" stroke="#1d1a24" stroke-width="3"/><path d="M44 26 q12 0 12 10 q0 10 -12 10" fill="none" stroke="#1d1a24" stroke-width="3"/><path d="M22 6 q4 6 0 10 M32 6 q4 6 0 10" stroke="#aaa" stroke-width="2" fill="none"/></svg>`,
    books: `<svg viewBox="0 0 64 64"><rect x="8" y="40" width="48" height="12" fill="#2a8c5a"/><rect x="12" y="28" width="42" height="12" fill="#3d7bd9"/><rect x="6" y="16" width="46" height="12" fill="#e08a1e"/></svg>`,
    sock: `<svg viewBox="0 0 64 64"><path d="M22 6 H40 V36 L52 46 Q58 56 46 58 L26 50 Q18 46 22 36Z" fill="#ff9fb2" stroke="#1d1a24" stroke-width="3"/></svg>`,
    toy: `<svg viewBox="0 0 64 64"><path d="M14 14 L22 26 L10 26Z M50 14 L42 26 L54 26Z" fill="#ff4b3e" stroke="#1d1a24" stroke-width="3"/><circle cx="32" cy="38" r="20" fill="#ff4b3e" stroke="#1d1a24" stroke-width="3"/><circle cx="32" cy="38" r="14" fill="#fff"/><path d="M32 38 V28 M32 38 L39 42" stroke="#1d1a24" stroke-width="3" stroke-linecap="round"/></svg>`,
    bear: `<svg viewBox="0 0 64 64"><circle cx="18" cy="16" r="8" fill="#a8743f"/><circle cx="46" cy="16" r="8" fill="#a8743f"/><circle cx="32" cy="32" r="20" fill="#c08a52"/><circle cx="25" cy="29" r="2.5" fill="#1d1a24"/><circle cx="39" cy="29" r="2.5" fill="#1d1a24"/><ellipse cx="32" cy="39" rx="7" ry="5" fill="#e6c49a"/></svg>`,
  };
  // slots in % of the room (x, y)
  const SLOTS = [[8, 12], [32, 8], [58, 14], [80, 10], [14, 40], [40, 36], [66, 42], [84, 38], [8, 70], [30, 72], [54, 68], [78, 72]];

  OM.games.alarm = {
    start(host, params, done) {
      const { shuffle } = OM.g;
      const diff = params.diff != null ? params.diff : 1;
      const limit = params.timeLimit || [34, 30, 25][diff];
      const level = Math.max(0, (params.blurLevel || 0) - (params.smartAlarm ? 1 : 0));
      const blur = OM.core.blurFor(level) + [0.6, 1.2, 2][diff]; // never perfectly sharp: you just woke up
      const st = { elapsed: 0, snoozes: 0, ringing: true, quietT: 0, over: false, rubT: 0, rubCd: 0, ringT: 0, panel: false, decoyTaps: 0, moveT: [7, 5.5, 4][diff], fakeT: 2, hold: 0, holding: false };
      OM.debug.alarm = st;

      host.innerHTML = `<div class="alarm">
          <div class="ahead">
            <div class="atimer"><i id="a-bar"></i></div>
            <button class="btn small" id="a-rub">揉眼 <small>(−3 秒)</small></button>
          </div>
          <div class="room ${params.smartAlarm ? 'smart' : ''}" id="a-room"><div class="shelf s1"></div><div class="shelf s2"></div><div class="tablet"></div><div class="items" id="a-items"></div></div>
          <p class="ahint" id="a-hint">朦朦朧朧……鬧鐘喺邊？留意邊樣嘢喺度震，同埋聲從邊邊嚟。</p>
        </div>`;
      const items = host.querySelector('#a-items'), room = host.querySelector('#a-room'), hint = host.querySelector('#a-hint');
      const names = ['toy', 'clock', 'phone', 'remote', 'glasses', 'mug', 'books', 'sock', 'bear', 'toy'].slice(0, 7 + diff * 1.5 | 0);
      let alarmSlot = 0;
      function layout() {
        const slots = shuffle(SLOTS.slice());
        alarmSlot = slots[0];
        items.innerHTML = [['alarm', slots[0]]].concat(names.map((n, i) => [n, slots[i + 1]])).map(([n, [x, y]]) =>
          `<button class="obj ${n === 'alarm' ? 'ringing' : ''}" data-obj="${n}" style="left:${x}%;top:${y}%" aria-label="${n === 'alarm' ? '鬧鐘' : '雜物'}">${SPR[n]}</button>`).join('');
        items.querySelectorAll('.obj').forEach((b) => { b.onclick = () => tap(b); });
      }
      function moveAlarm() {
        const a = items.querySelector('[data-obj=alarm]');
        const others = [...items.querySelectorAll('.obj:not([data-obj=alarm])')];
        if (!a || !others.length) return;
        const o = others[Math.floor(Math.random() * others.length)];
        [a.style.left, o.style.left] = [o.style.left, a.style.left];
        [a.style.top, o.style.top] = [o.style.top, a.style.top];
        alarmSlot = [parseFloat(a.style.left), parseFloat(a.style.top)];
        hint.textContent = '隻貓撥咗個鬧鐘去第二度！';
      }
      function setBlur() { room.style.filter = st.rubT > 0 ? 'none' : `blur(${blur}px)`; }
      function tap(b) {
        if (st.over || st.panel) return;
        if (b.dataset.obj !== 'alarm') {
          st.decoyTaps++;
          hint.textContent = b.dataset.obj === 'toy' ? '呢個係貓貓玩具鐘！' : ['唔係呢個……', '呢個係' + ({ clock: '舊時鐘', phone: '手機', remote: '遙控', glasses: '眼鏡盒', mug: '杯', books: '書', sock: '襪', bear: '公仔' }[b.dataset.obj]) + '……', '鬧鐘仲響緊！'][st.decoyTaps % 3];
          st.elapsed += 1; // fumbling costs time
          b.classList.add('nope'); setTimeout(() => b.classList.remove('nope'), 300);
          return;
        }
        if (!st.ringing) return;
        openPanel();
      }
      function openPanel() {
        st.panel = true;
        const snoozeFirst = Math.random() < 0.5;
        const wrap = document.createElement('div');
        wrap.className = 'clockpanel';
        wrap.style.filter = level ? `blur(${(blur * 0.45).toFixed(1)}px)` : 'none';
        const snooze = `<button class="cbtn snooze" id="a-snooze">貪睡<br><b>SNOOZE</b></button>`;
        const off = `<button class="cbtn off" id="a-off">OFF<small>撳住</small><i></i></button>`;
        wrap.innerHTML = `<div class="face"><span>0${7}:${String(st.snoozes * 10).padStart(2, '0')}</span></div><div class="cbtns">${snoozeFirst ? snooze + off : off + snooze}</div>`;
        room.parentNode.appendChild(wrap);
        // OFF must be held for 0.8 s; letting go early does nothing
        const offB = wrap.querySelector('#a-off');
        offB.onpointerdown = (e) => { e.preventDefault(); st.holding = true; st.hold = 0; };
        offB.onpointerup = offB.onpointerleave = offB.onpointercancel = () => { if (st.holding && st.hold < 0.8) hint.textContent = '要撳住 OFF 唔好放！'; st.holding = false; st.hold = 0; offB.style.setProperty('--h', 0); };
        st.offBtn = offB; st.offWrap = wrap;
        // the panel closes itself if you dither — you dozed off again
        st.panelT = [5, 4, 3][diff];
        wrap.querySelector('#a-snooze').onclick = () => {
          wrap.remove(); st.panel = false; st.snoozes++;
          OM.audio.bad();
          if (st.snoozes >= 2) { finish('snoozed-out'); return; }
          st.ringing = false; st.quietT = 2.2;
          hint.textContent = 'zZz……（貪睡咗 10 分鐘）';
        };
      }
      host.querySelector('#a-rub').onclick = () => {
        if (st.rubCd > 0 || st.over) return;
        st.rubT = 1.6; st.rubCd = 3.5; st.elapsed += 3; setBlur();
      };
      layout(); setBlur();

      const stop = OM.g.loop((dt) => {
        if (st.over) return;
        st.elapsed += dt;
        if (st.rubT > 0) { st.rubT -= dt; if (st.rubT <= 0) setBlur(); }
        if (st.rubCd > 0) st.rubCd -= dt;
        if (st.panel && st.holding) {
          st.hold += dt; st.offBtn.style.setProperty('--h', Math.min(1, st.hold / 0.8));
          if (st.hold >= 0.8) { st.offWrap.remove(); st.panel = false; st.holding = false; finish('off'); return; }
        } else if (st.panel && (st.panelT -= dt) <= 0) { st.offWrap.remove(); st.panel = false; hint.textContent = '你又矇咗……個鐘仲響緊！'; }
        // the cat keeps knocking the alarm somewhere else
        if (!st.panel && st.ringing && (st.moveT -= dt) <= 0) { st.moveT = [7, 5.5, 4][diff]; moveAlarm(); }
        // the toy clock twitches now and then to fool you
        if ((st.fakeT -= dt) <= 0) { st.fakeT = 2 + Math.random() * 2; items.querySelectorAll('[data-obj=toy],[data-obj=phone]').forEach((b) => { b.classList.add('ringing'); setTimeout(() => b.classList.remove('ringing'), 600); }); }
        host.querySelector('#a-rub').disabled = st.rubCd > 0;
        if (!st.ringing) {
          st.quietT -= dt;
          if (st.quietT <= 0) { st.ringing = true; layout(); hint.textContent = '又響！今次撳啱個掣啦……'; }
        } else {
          st.ringT -= dt;
          if (st.ringT <= 0) { st.ringT = 0.65; OM.audio.alarm((alarmSlot[0] / 100) * 1.6 - 0.8); }
        }
        items.querySelectorAll('[data-obj=alarm]').forEach((b) => { b.style.visibility = st.ringing ? '' : 'hidden'; });
        host.querySelector('#a-bar').style.width = Math.max(0, 100 - (st.elapsed / limit) * 100) + '%';
        if (st.elapsed >= limit) finish('timeout');
      });

      function finish(how) {
        if (st.over) return;
        st.over = true;
        let delay = st.snoozes * 10, title, text, success = false;
        if (how === 'off') {
          if (st.snoozes === 0 && st.elapsed <= 15) { success = true; title = '準時起身！'; text = '07:00 起身，時間充裕。'; }
          else if (st.snoozes === 0) { success = true; delay += 5; title = '終於撳熄咗'; text = '摸咗好耐，遲咗 5 分鐘起身。'; }
          else { title = '撳錯貪睡……'; text = `遲咗 ${delay} 分鐘起身。`; }
        } else if (how === 'snoozed-out') { delay += 5; title = '貪睡兩次，瞓過籠！'; text = `遲咗 ${delay} 分鐘起身。`; }
        else { delay += 15; title = '鬧鐘自己停咗……'; text = `你瞓過籠，遲咗 ${delay} 分鐘起身。`; }
        done({ success, wakeDelay: delay, snoozes: st.snoozes, how, title, text });
      }
      const release = () => { if(st.holding) st.offBtn.onpointercancel(); };
      document.addEventListener('officepause',release);
      return () => { stop(); document.removeEventListener('officepause',release); };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
