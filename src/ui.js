/* Office Madness — UI shell: HUD, scenes, dialogue, choices, cards, mini-game overlay.
   Every waiting prompt is exposed on OM.ui.pending so automated tests can drive the game. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* what a forfeited mini game counts as */
  const FORFEIT = {
    mosquito: { bitten: true }, alarm: { wakeDelay: 20, snoozes: 0 }, bus: { hits: 0 },
    cc: { perf:0 }, receipts: { perf:0 }, liftload: { perf:0 }, mic: { perf:0 },
    printer: { perf: 0 }, phone: { perf: 0 }, diary: { perf: 0 }, server: { perf: 0 },
    quickmath: { perf: 0 }, emails: { perf: 0 }, stamp: { perf: 0 }, coffee: { perf: 0 }, finalfile: { perf: 0 }, seat: { perf: 0 }, meeting: { perf: 0, asleep: true },
    lookbusy: { outcome: 'fail', trust: -6, extra: 1, deadlineEarlier: false, appearance: 'caught', line: '' },
    escape: { escaped: false, reason: 'seen' },
  };

  const SPEAKERS = {
    me: { name: '你', color: '#3d7bd9' },
    wong: { name: '黃經理', color: '#e0392b' },
    may: { name: 'May', color: '#8e5cc7' },
    keung: { name: '肥強', color: '#e08a1e' },
    hr: { name: 'HR 部', color: '#6b6577' },
    jason: { name: 'Jason', color: '#1f6f8b' },
    ling: { name: '阿 Ling', color: '#e0662b' },
  };

  const ui = {
    pending: null,
    state: null,

    init(state) { this.state = state; document.body.classList.add('in-story'); this.bindKeys(); this.fitHud(); },
    /* overlays sit below the HUD so 選單 always stays reachable */
    fitHud() {
      const set = () => document.documentElement.style.setProperty('--hudh', $('#hud').offsetHeight + 'px');
      set();
      if (!this._hudRO) { this._hudRO = new ResizeObserver(set); this._hudRO.observe($('#hud')); }
    },

    bindKeys() {
      if (this._keys) return;
      this._keys = true;
      document.addEventListener('keydown', (e) => {
        if ($('#overlay').dataset.game === '1') return; // mini games own the keyboard
        const p = this.pending;
        if (!p) return;
        if ((e.key === 'Enter' || e.key === ' ') && (p.type === 'say' || p.type === 'card')) { e.preventDefault(); this.answer(); }
        if (p.type === 'choose' && /^[1-9]$/.test(e.key)) {
          const btn = document.querySelectorAll('#dlg .opt')[+e.key - 1];
          if (btn && !btn.disabled) btn.click();
        }
      });
    },

    /* resolve the current prompt (used by clicks and by tests) */
    answer(v) {
      const p = this.pending;
      if (!p || p.type==='playing') return false;
      if (p.type === 'choose') {
        let opt = typeof v === 'number' ? p.opts[v] : p.opts.find((o) => o.label === v || o.value === v || (typeof v === 'string' && o.label.includes(v)));
        if (!opt || opt.disabled) return false;
        if(this.state)OM.world.log('me',opt.label);
        OM.world.clear();
        this.pending = null; OM.audio.blip(); p.resolve(opt.value);
        return true;
      }
      OM.world.clear(); this.pending = null; p.resolve(v);
      return true;
    },

    hud() {
      const s = this.state;
      if (!s) return;
      const C = OM.core;
      const area=$('#scene').dataset.name;
      const roomName={office:'宏圖偉業　12/F',bedroom:'睡房',home:'屋企',street:'巴士站',diner:'金記茶餐廳',pantry:'茶水間',lift:'升降機大堂',meeting:'會議室',roof:'天台'};
      if(roomName[area])$('#caption').textContent=roomName[area];
      $('#hud-day').textContent = document.body.classList.contains('in-quick')?'快玩 · 17:55':s.day ? `Day ${s.day}` : '入職前夜';
      $('#hud-clock').textContent = C.fmt(s.t);
      $('#hud-energy i').style.width = s.energy + '%';
      $('#hud-energy').dataset.low = s.energy < OM.CONFIG.work.lowEnergy ? '1' : '';
      $('#hud-energy b').textContent = s.energy;
      $('#hud-money').textContent = '$' + s.money;
      $('#hud-trust').textContent = s.trust;
      $('#hud-warn').textContent = '⚠'.repeat(s.warnings) || '—';
      $('#hud-warn').dataset.n = s.warnings;
      const clock = document.querySelector('#scene .wallclock');
      if (clock) clock.textContent = C.fmt(s.t);
      const week = $('#week');
      if(week.dataset.day!==String(s.day)) {
        week.dataset.day=s.day;
        week.innerHTML=Array.from({length:7},(_,i)=>`<i class="${i+1===s.day?'today':i<s.day?'past':''}"></i>`).join('');
      }
      const open = C.openTasks(s);
      $('#hud-tasks').textContent = `狀態 · Lv.${OM.rpg.level(s)}${OM.rpg.points(s)>0?' +':''}`;
      $('#hud-tasks').setAttribute('aria-label',`角色狀態，${open.length} 個任務，${OM.rpg.points(s)} 點可分配`);
    },

    scene(name, caption) {
      const sc = $('#scene');
      if (sc.dataset.name !== name) { OM.world.scene(name); sc.dataset.name = name; }
      $('#caption').textContent = caption || '';
      this.hud();
    },

    actor(who) {
      if(!this.state)return;
      OM.world.approach(who);
      OM.world.portrait(who);
      const key=who+'Rel',s=this.state;
      const job=OM.core.nextOpenTask(s);
      $('#bond').textContent=key in s ? '♥ '+SPEAKERS[who].name+'　'+s[key] :
        job ? job.name+'　'+Math.floor(job.progress/job.hours*100)+'%' : OM.career.ranks[s.rank][0];
    },

    /* register a waiting prompt; ui.abort() rejects it so the story can be restarted */
    _wait(p) {
      if (this.abortReq) { const r = this.abortReq; this.abortReq = null; p.reject(Object.assign(new Error('abort'), { abort: r })); return; }
      this.pending = p;
    },
    abort(reason) {
      OM.world.clear();
      if (this._gameCleanup) { try { this._gameCleanup(); } catch (e) { /* ignore */ } this._gameCleanup = null; }
      OM.audio.buzzStop();
      const ov = $('#overlay'); ov.hidden = true; ov.innerHTML = ''; ov.dataset.game = '';
      const p = this.pending; this.pending = null;
      if (p && p.reject) p.reject(Object.assign(new Error('abort'), { abort: reason }));
      else this.abortReq = reason;
    },

    say(who, text) {
      return new Promise((resolve, reject) => {
        const sp = SPEAKERS[who];
        OM.world.clear();
        $('#dlg').scrollTop=0;
        $('#dlg').innerHTML = `
          <div class="line ${sp ? '' : 'narr'}" data-testid="say">
            ${sp ? `<div class="who" style="--c:${sp.color}">${esc(sp.name)}</div>` : ''}
            <p>${esc(text)}</p><span class="more" aria-hidden="true">▼</span>
          </div>`;
        this.actor(who);
        OM.world.log(who,text);
        const box = $('#dlg .line');
        box.onclick = () => OM.world.busy ? OM.world.complete() : this.answer();
        this._wait({ type: 'say', who, text, resolve, reject });
        this.hud();
      });
    },

    async lines(arr) {
      for (const l of arr) {
        if (typeof l === 'function') await l();
        else await this.say(l[0], l[1]);
      }
    },

    choose(prompt, opts, who, explore=false) {
      return new Promise((resolve, reject) => {
        const sp = SPEAKERS[who];
        OM.world.clear();
        $('#dlg').scrollTop=0;
        $('#dlg').innerHTML = `
          <div class="line ask">${sp ? `<div class="who" style="--c:${sp.color}">${esc(sp.name)}</div>` : ''}<p>${esc(prompt)}</p></div>
          <div class="opts">${opts.map((o, i) => `
            <button class="opt" data-i="${i}" ${o.disabled ? 'disabled' : ''}>
              <span class="k">${i + 1}</span><span class="l">${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}${o.disabled && o.why ? `<small class="why">${esc(o.why)}</small>` : ''}</span>
            </button>`).join('')}</div>`;
        this.actor(who);
        if(explore) OM.world.enable(opts);
        if(opts.some(o=>o.optional)){
          const more=document.createElement('details');
          more.className='sidequests';
          more.innerHTML='<summary>自由行動 · 同事、購物、休息</summary>';
          $('#dlg .opts').append(more);
          $('#dlg').querySelectorAll('.opt').forEach((b,i)=>{if(opts[i].optional)more.append(b)});
          more.ontoggle=()=>{if(more.open)more.scrollIntoView({block:'nearest'})};
        }
        if(who) OM.world.log(who,prompt);
        $('#dlg').querySelectorAll('.opt').forEach((b) => { b.onclick = () => OM.world.choose(+b.dataset.i); });
        this._wait({ type: 'choose', prompt, opts, resolve, reject, labels: opts.map((o) => o.label) });
        this.hud();
      });
    },

    card({ title, body, button = '繼續', tone = '' }) {
      return new Promise((resolve, reject) => {
        const ov = $('#overlay');
        ov.hidden = false; ov.dataset.game = '';
        ov.innerHTML = `<div class="card ${tone}" role="dialog" aria-label="${esc(title)}">
          <h2>${esc(title)}</h2><div class="cbody">${body}</div>
          <button class="btn primary" id="card-ok">${esc(button)}</button></div>`;
        const done = () => { ov.hidden = true; ov.innerHTML = ''; resolve(); };
        $('#card-ok').onclick = () => this.answer();
        $('#card-ok').focus({preventScroll:true});
        this._wait({ type: 'card', title, resolve: done, reject });
      });
    },

    toast(text, kind = '') {
      const t = document.createElement('div');
      t.className = 'toast ' + kind; t.textContent = text;
      const box = $('#toasts');
      box.appendChild(t);
      while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => t.remove(), 2600);
    },

    /* delta toasts like "Boss 信任 −5" */
    deltas(list) {
      for (const [label, v] of list) if (v) this.toast(`${label} ${v > 0 ? '+' : '−'}${Math.abs(v)}`, v > 0 ? 'up' : 'down');
      this.hud();
    },

    tasksPanel() {
      const s = this.state, C = OM.core;
      const rows = C.openTasks(s).map((t) => {
        const pct = Math.round(Math.min(1, t.progress / t.hours) * 100);
        const st = t.doneAt != null ? (C.isOnTime(t.doneAt, t.due) ? '已完成' : '遲咗完成') : (s.t >= t.due ? '過咗死線' : '進行中');
        return `<li><div><b>${esc(t.name)}</b><small>死線：Day ${C.dayOf(t.due)} ${C.fmt(t.due)} 前 · ${st}</small></div>
          <div class="bar"><i style="width:${pct}%"></i></div><span class="num">${pct}%</span></li>`;
      }).join('') || '<li><small>暫時冇工作。好事嚟㗎。</small></li>';
      return `<ul class="tasks">${rows}</ul>`;
    },

    /* mini game host: intro card → game (with 重玩 / 放棄) → result banner */
    runGame(name, params, intro) {
      return new Promise((resolve, reject) => {
        const forced = OM.test && OM.test.forced && OM.test.forced[name] && OM.test.forced[name].shift();
        if (forced) { resolve(forced); return; }
        const ov = $('#overlay');
        ov.hidden = false; ov.dataset.game = '';
        ov.innerHTML = `<div class="card gameintro">
            <p class="tag">${esc(intro.tag || '小遊戲')}</p><h2>${esc(intro.title)}</h2>
            <div class="cbody">${intro.body}</div>
            <button class="btn primary" id="g-start">開始</button></div>`;
        let finished = false;
        const launch = () => {
          finished = false;
          const body = $('#g-body');
          body.inert=false;
          body.innerHTML = '';
          let cleanup = null;
          const done = (result) => {
            if (finished) return; finished = true;
            if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } }
            this._gameCleanup = null;
            OM.audio.buzzStop();
            result.success ? OM.audio.win() : OM.audio.lose();
            body.inert=true;
            const banner = document.createElement('div');
            banner.className = 'banner ' + (result.success ? 'ok' : 'ko');
            banner.innerHTML = `<h3>${esc(result.title)}</h3>${result.text ? `<p>${esc(result.text)}</p>` : ''}
              <div class="brow"><button class="btn" id="g-again">再玩一次</button><button class="btn primary" id="g-done">繼續</button></div>`;
            $('#game-root').appendChild(banner);
            const fin = () => { ov.hidden = true; ov.innerHTML = ''; ov.dataset.game = ''; resolve(result); };
            $('#g-done').onclick = () => this.answer();
            $('#g-again').onclick = () => { this.pending = null; banner.remove(); launch(); };
            this._wait({ type: 'card', title: result.title, resolve: fin, reject, result });
          };
          cleanup = OM.games[name].start(body, params, done) || null;
          this._gameCleanup = cleanup;
          this.activeGame = { name, params, done };
          this._wait({type:"playing", reject});
        };
        const start = () => {
          this.pending = null;
          OM.audio.unlock();
          ov.dataset.game = '1';
          ov.innerHTML = `<div class="game" id="game-root" data-game="${esc(name)}">
              <div class="gbar"><b>${esc(intro.title)}</b><button class="gb" id="g-retry" type="button">重玩</button><button class="gb" id="g-quit" type="button">放棄</button></div>
              <div class="gbody" id="g-body"></div></div>`;
          $('#g-retry').onclick = () => { if (finished) return; finished = true; if (this._gameCleanup) { try { this._gameCleanup(); } catch (e) { /* ignore */ } } OM.audio.buzzStop(); launch(); };
          $('#g-quit').onclick = () => { if (!finished) this.activeGame.done({ ...FORFEIT[name], forfeit: true, success: false, title: '放棄咗', text: '當輸計。' }); };
          launch();
        };
        $('#g-start').onclick = () => this.answer();
        this._wait({ type: 'card', title: 'intro:' + name, resolve: start, reject });
      });
    },
  };

  OM.ui = ui;
  OM.esc = esc;
})(typeof window !== 'undefined' ? window : globalThis);
