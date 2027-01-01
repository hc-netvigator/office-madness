/* Office Madness — game flow. Days are async scripts over one authoritative clock (state.t). */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const C = OM.core, CFG = OM.CONFIG, ui = OM.ui, S = OM.STORY, R = OM.rpg, B = OM.boss, P = OM.progression, O = OM.politics;
  const SAVE_KEY = 'office-madness-save-v1';
  let st = null, dayStart = null;

  /* ---------------- helpers ---------------- */
  const adv = (min) => { st.t += min; ui.hud(); };
  const setT = (t) => { st.t = Math.max(st.t, t); ui.hud(); };
  const log = () => C.dayLog(st);
  function change(list) { // [[key, delta, label]]
    const shown = [];
    for (const [k, d, label] of list) {
      if (!d) continue;
      const before=st[k], bonus=d>0&&k.endsWith('Rel')?R.relationshipBonus(st):0;
      C.adjust(st,k,d+bonus); shown.push([label,st[k]-before]);
    }
    ui.deltas(shown);
  }
  function gainXP(getter) {
    const before=R.level(st), gained=getter();
    if(gained){ui.toast('+'+gained+' XP','up');if(R.level(st)>before)ui.toast('LEVEL UP! Lv.'+R.level(st)+' · 狀態加點','up');ui.hud();}
  }
  const earn=(key,n)=>gainXP(()=>R.award(st,key,n));
  const earnDaily=(key,n,cap)=>gainXP(()=>R.daily(st,key,n,cap));
  const workEff=(mode,perf,location)=>Math.min(P.workMultiplier(st)>1?2:1.75,Math.round(C.efficiency({mode,perf,energy:st.energy,location})*R.workMultiplier(st)*100)/100);
  const spend = (amount, why) => { st.money -= amount; log().events.push(`${why} −$${amount}`); ui.deltas([['$', -amount]]); };
  function addTask(key, due, extra = {}) {
    const def = S.tasks[key];
    const t = C.addTask(st, { ...def, id: def.id + '-' + st.day + '-' + st.tasks.length, key, due, assigned: st.t, ...extra });
    ui.toast(`新工作：${t.name}（${C.fmtDur(t.hours * 60)}）`, 'task');
    return t;
  }
  const taskBy = (key) => st.tasks.filter((t) => t.key === key).slice(-1)[0];
  const pct = (t) => Math.round(Math.min(1, t.progress / t.hours) * 100);
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ }
  }
  function loadSave() {
    try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  /* apply penalties for tasks whose deadline has passed (once per task) */
  async function resolveDue() {
    for (const t of st.tasks) {
      if (t.penalized || t.due > st.t) continue;
      if (t.doneAt != null && C.isOnTime(t.doneAt, t.due)) continue;
      if (t.doneAt == null || !C.isOnTime(t.doneAt, t.due)) {
        t.penalized = true;
        st.stats.tasksLate++;
        const p = t.penalty || {};
        change([['trust', p.trust, 'Boss 信任']]);
        if (p.warning) { st.warnings += p.warning; ui.toast('收到警告！', 'down'); }
        log().events.push(`「${t.name}」過咗死線`);
        if (t.key === 'format' || t.key === 'extra') t.resolved = true; // small chores just get dropped
      }
    }
    checkFired();
  }
  function checkFired() { ui.hud(); if (st.warnings >= CFG.maxWarnings) st.over = 'fired'; }
  const urgentTasks = () => C.openTasks(st).filter((t) => !t.penalized && t.due <= C.at(st.day + 1, 12 * 60)).sort((a, b) => a.due - b.due);
  function markDone(t) {
    t.doneAt = st.t;
    const onTime = C.isOnTime(t.doneAt, t.due);
    if (onTime) { st.stats.tasksOnTime++; st.merit += 10; }
    earn("task:"+t.id,onTime?35:15);
    ui.toast(`完成「${t.name}」${onTime ? '' : '（遲咗）'}`, onTime ? 'up' : 'down');
    log().events.push(`完成「${t.name}」 ${C.fmt(st.t)}`);
  }

  /* ---------------- work ---------------- */
  const WORK_GAMES = {
    quickmath: { title: 'Excel 地獄：快速計數', body: () => `<p>45 秒內盡量答啱。<b>連續答啱會升級</b>（★ → ★★★）。答得越快越準，用嘅時間越少。</p><p class="small">鍵盤 1–4 或者直接撳答案。${R.effective(st,'analysis') >= CFG.work.hintAt ? '你嘅分析技能會刪走一個錯答案。' : `分析技能到 ${CFG.work.hintAt} 會解鎖提示（而家 ${R.effective(st,'analysis')}）。`}</p>` },
    emails: { title: 'Email 分類', body: () => '<p>老細、客戶、公司部門 → <b>要做</b>；廣告、中獎、可疑連結 → <b>刪走</b>。</p><p class="small">左右掃張卡、撳掣，或者 ← →。小心扮老細嘅呃人 email。</p>' },
    stamp: { title: '蓋印大作戰', body: () => '<p>文件喺輸送帶上面行。<b>只有「請批核」</b>行入黃色框嗰陣先蓋印。越嚟越快。</p><p class="small">撳「蓋印！」、撳輸送帶，或者空白鍵。蓋錯辭職信，後果自負。</p>' },
    coffee: { title: '老細嘅咖啡', body: () => '<p>記住黃經理點咩咖啡，然後<b>憑記憶</b>沖返出嚟。</p><p class="small">第二杯開始，佢會中途改主意。</p>' },
    finalfile: { title: '搵真 Final 版', body: () => '<p>黃經理要<b>一個指定檔案</b>。Drive 入面有十個「最終版」，搵啱嗰個。</p><p class="small">睇清楚版本號、尾綴同埋副檔名。拎錯 −2 秒。</p>' },
  };
  const challenges = Object.entries(OM.officeGames).map(([id, g]) => ({
    id, title: g.title, blurb: g.blurb, p: diff => ({diff}),
    body: `<p>${g.body}</p><p class="small">${g.duration} 秒內完成 ${g.target} 次，做到一半就合格。</p>`,
  }));
  for (const g of challenges.filter(g => !OM.officeGames[g.id].special)) WORK_GAMES[g.id] = {title:g.title, body:() => g.body};

  const WORK_POOLS = {
    report: ['quickmath', 'stamp', 'finalfile', 'coffee', 'printer', 'server'],
    email: ['emails', 'quickmath', 'finalfile', 'phone', 'diary', 'server'],
    deck: ['stamp', 'coffee', 'finalfile', 'emails', 'printer', 'diary', 'phone'],
  };
  const workIds = Object.keys(WORK_GAMES);
  function pickWorkGame(task) {
    return OM.g.pick(C.workOptions(workIds, WORK_POOLS[task.kind] || [],
      st.workHistory || [], st.workCycle || 0));
  }

  async function workSession(task, minutes, { location = 'office', overtime = false } = {}) {
    if (st.energy < CFG.work.minEnergyToWork) {
      await ui.say('sys', '你眼都擘唔開，打咗幾個字就瞓咗喺鍵盤度……');
      adv(Math.min(minutes, 60)); return { finished: false, used: 60, collapsed: true };
    }
    const game = pickWorkGame(task);
    const G = WORK_GAMES[game];
    const mode = await ui.choose(`做「${task.name}」（仲差 ${C.fmtDur((task.hours - task.progress) * 60)}）`, [
      { label: `專心做：${G.title}`, sub: `做得好，效率最高 ${Math.round(workEff("game",1,location)*100)}%`, value: 'game' },
      { label: 'Hea 住做（跳過小遊戲）', sub: `效率 ${Math.round(workEff('auto',0,location) * 100)}%`, value: 'auto' },
      ...(location==='office'&&!overtime&&minutes>45?[{label:'專注衝刺：45 分鐘',sub:'做完一節，可以再去搵同事或休息',value:'game-short'}]:[]),
    ]);
    let eff, perf = null;
    if (mode === 'game'||mode==='game-short') {
      st.workHistory = [...(st.workHistory || []), game].slice(1 - workIds.length);
      st.workCycle = ((st.workCycle || 0) + 1) % workIds.length;
      const technical=['printer','server','phone'].includes(game);
      const r = await ui.runGame(game, { taskName: task.name, kind: task.kind, analysis: R.effective(st,'analysis'), ...(OM.officeGames[game] ? {diff: storyDifficulty()} : {}), ...(technical?{duration:OM.officeGames[game].duration+R.technicalSeconds(st)}:{}) }, {
        tag: `工作 · 呢局代表最多 ${C.fmtDur(minutes)}`, title: G.title, body: G.body()+(technical&&R.technicalSeconds(st)?'<p class="small">IT 技術加成：+'+R.technicalSeconds(st)+' 秒</p>':''),
      });
      perf = r.perf;
      eff = workEff('game',perf,location);
      if(perf>=.5)earnDaily('work',perf>=.85?12:8,3);
      change([['analysis', CFG.work.analysisPerSession, '分析技能']]);
    } else eff = workEff('auto',0,location);
    const budget=mode==='game-short'?Math.min(45,minutes):minutes;
    const r = C.workOn(task, budget, eff);
    task.progress += r.gained;
    const before = st.t;
    adv(r.used);
    if (overtime || C.minuteOf(before) >= CFG.clock.offTime || C.dayOf(before) > st.day) { st.stats.otMinutes += r.used; log().otMinutes += r.used; }
    change([['energy', -Math.round(C.energyCost(r.used, overtime)*R.energyMultiplier(st)), '精神']]);
    ui.toast(`效率 ${Math.round(eff * 100)}% · 用咗 ${C.fmtDur(r.used)}`);
    if (r.finished) markDone(task);
    return r;
  }

  /* a block of office time: work, slack, maybe a boss encounter */
  /* short random office incidents: one line, two choices, instant effect */
  const EVENTS = [
    { who: 'may', text: '同事生日，夾錢買蛋糕，每人 $50。', opts: [['夾！', { money: -50, mayRel: 5 }, '大家都記得你有份。'], ['扮聽唔到', { mayRel: -3 }, 'May 望咗你一眼。']] },
    { who: 'wong', text: '黃經理喺 WhatsApp group 傳咗張「早晨」長輩圖。', opts: [['即刻覆「早晨黃生！」', { trust: 2 }, '黃經理覺得你好有團隊精神。'], ['已讀不回', { trust: -1 }, '黃經理：「點解得你未覆？」']] },
    { who: 'sys', text: '影印機卡紙，成條隊等緊你。', opts: [['自己拆開整', { time: 15, mayRel: 3 }, '雙手黑晒，但大家當你係英雄。'], ['靜靜雞走開', {}, '下一個人發現咗……佢望住你。']] },
    { who: 'keung', text: '「茶水間有人請食蛋撻，快啲！」', opts: [['衝去食', { energy: 8, time: 10 }, '仲係熱嘅！'], ['專心做嘢', {}, '你聽到大家喺度讚好好食……']] },
    { who: 'hr', text: '「請於今日內完成 45 分鐘網上防火課程。」', opts: [['開住條片，靜音', {}, '你部電腦學識咗防火。'], ['認真睇晒', { time: 45, energy: -3, trust: 1 }, '你而家知道滅火筒放喺邊。']] },
    { who: 'sys', text: 'IT 話你部電腦要即刻更新，需時 20 分鐘。', opts: [['等佢更新', { time: 20, energy: 4 }, '望住個進度條發呆，竟然有啲 healing。'], ['撳「稍後提醒」', {}, '佢五分鐘後再問你。']] },
    { who: 'wong', text: '「我部手機唔知點解冇聲，你幫我睇下？」', opts: [['幫佢開返聲', { trust: 3, time: 10 }, '原來佢開咗靜音。'], ['「我唔太識喎……」', { trust: -1 }, '佢去咗搵 Jason。']] },
    { who: 'keung', text: '「我中咗馬仔，請大家飲奶茶！你要凍定熱？」', opts: [['凍奶茶少甜', { energy: 6, keungRel: 3 }, '肥強記得你嘅口味。'], ['唔使喇，多謝', {}, '肥強：「咁客氣做乜。」']] },
  ];
  async function officeEvent() {
    const pool = EVENTS.filter((_,i)=>!(st.lastEvents||[]).includes(i));
    const ev = OM.g.pick(pool);
    st.lastEvents=[...(st.lastEvents||[]),EVENTS.indexOf(ev)].slice(-5);
    const pickI = await ui.choose(ev.text, ev.opts.map(([label], i) => ({ label, value: i })), ev.who === 'sys' ? null : ev.who);
    const [, eff, line] = ev.opts[pickI];
    if (eff.money) spend(-eff.money, '夾錢');
    change([['trust', eff.trust, 'Boss 信任'], ['mayRel', eff.mayRel, 'May 好感'], ['keungRel', eff.keungRel, '肥強好感'], ['energy', eff.energy, '精神']]);
    if (eff.time) adv(eff.time);
    await ui.say('sys', line);
  }

  // Optional desk visits are limited to one per location per day.
  async function visitDesk(id) {
    if(id==='pantry'){
      ui.scene('pantry','茶水間 · 小休');
      const drink=await ui.choose('小休一次。想飲啲咩？',[
        {label:'飲水',sub:'10 分鐘 · 精神 +8',value:'water'},
        {label:'買杯咖啡',sub:'15 分鐘 · $18 · 精神 +14',value:'coffee',disabled:!C.canAfford(st,18),why:'唔夠錢'},
        {label:'返回辦公室',value:'back'}
      ],null,true);
      if(drink==='water'){adv(10);change([['energy',8,'精神']]);}
      if(drink==='coffee'){spend(18,'咖啡');adv(15);change([['energy',14,'精神']]);}
      ui.scene('office','返回辦公室');return;
    }
    adv(Math.max(5,Math.round(10*R.missionTimeMultiplier(st))));
    if(id==='printer'){
      const g=challenges.find(g=>g.id==='printer');
      const r=await ui.runGame('printer',{diff:storyDifficulty(),duration:OM.officeGames.printer.duration+R.technicalSeconds(st)},{title:g.title,body:g.body,tag:'影印房 · 幫手'});
      if(r.success){rel('lingRel',4);earn('printer:'+st.day,10);await ui.say('ling','多謝！終於印得返張「此機暫停使用」。');}
      else await ui.say('sys','影印機吞埋張報修表。你同佢打成平手。');
      return;
    }
    const lines={
      may:['黃生話五點後唔開會。佢會四點五十九分打畀你。','Jason 今日問咗我三次點樣刪版本紀錄。你小心啲。','你一拎袋，黃生就有嘢畀你。執定先啦。','入數嗰行有兩個時間，唔好淨係睇金額。','會計話冇收過取消單。你問吓阿 Ling。','我想今晚六點走，試程式嗰陣幫我望多眼呀。','個客上線之前，記得先關咪。'],
      keung:['你一見到黃生行過嚟，我就咳兩聲。','怕開會瞓著？拎杯水，瞓著嗰刻自然醒。','盆栽後面係盲點。記得企定，唔好郁。','影印機會記低邊個用過，冇咁易賴人。','舊單去晒倉，得返我知擺邊。','貨𨋢部磅準到連箱膠紙都計。','到時你揮下手，我就停食薯片。'],
      jason:['我份履歷寫擅長整合資源。簡單啲講，識得問人借。','我平時改檔名，都係改最前面嗰個人名。','黃生五點五十分就出房，去洗手間都要揀時間。','我搵到封退款電郵。你想睇邊一版？','真係要寫阿 Ling 個名落去？你諗清楚。','張批核單，我影咗相。','今次我預咗兩個人嘅位。你肯唔肯同我一齊講？'],
      ling:['有冇見過一隻藍色 USB？我入面有成個人事部啲字型。','你有冇試過開份簡報，入面全部字都變晒豆腐？','你啲圖表好靚。黃生係咪又話自己諗㗎？','取消退款嗰日我喺度。我記得個時間。','張單係我簽收，唔係我批。','我幫你搵咗部手推車，轆係歪嘅，推慢啲。','今日我唔想再淨係坐喺度做紀錄。']
    };
    await ui.say(id,lines[id][st.day-1]);
    rel(id+'Rel',3);earn('visit:'+st.day+':'+id,8);
    if(id==='keung'&&st.day===3)st.flags.keungSignal=true;
    if(id==='may'&&st.day===1)st.flags.knowsNumbers=true;
  }

  async function gossip(){
    const shared=st.flags.jasonCopied;
    await ui.say('may',shared?'喂，細聲啲。你份客戶分析，係咪借咗畀 Jason？':'喂，Jason 係咪問你借過份分析？我見佢喺影印機度搵緊你份稿。');
    await ui.say('me',shared?'係呀，佢話想睇吓個格式。做咩？':'我冇畀佢喎，咩事？');
    const reply=await ui.choose(shared?'我執到份分析，連你打錯嗰個「營業鵝」都一樣。封面得佢個名喎。':'佢部機開住張空白封面，標題同你嗰份一樣。點算？',[
      {label:'「陪我去對吓版本？」',value:'proof',sub:'用 10 分鐘 · May +8'},
      {label:'「我直接問 Jason。」',value:'talk',sub:'用 5 分鐘 · May +3'},
      {label:shared?'「等佢講埋隻鵝先。」':'「睇吓佢交到啲咩先。」',value:'wait',sub:'照開工 · May −2'},
    ],'may');
    st.flags.credit=reply;
    if(reply==='proof'){
      adv(10);rel('mayRel',8);
      await ui.say('may','三點零七分嗰版係你個名。我幫你留底，聽朝一齊講。');
    }else if(reply==='talk'){
      adv(5);rel('mayRel',3);
      await ui.say('may','唔好話我講㗎，我仲同佢夾緊 Netflix。');
      await ui.say('jason','你講份分析？咁……聽日一齊講啦。');
    }else{rel('mayRel',-2);await ui.say('may','好啦。咁我返去睇住部影印機。');}
  }

  async function bossDirective(ev) {
    // This is a real conversation with the boss, not a popup over a mini-game.
    await ui.say('wong',ev.quote);
    const choice=await ui.choose('荒謬管理令 · '+ev.title,B.choices(st,ev),'wong');
    const r=B.resolve(st,ev,choice);
    if(!r)return;
    ui.hud();ui.deltas(r.deltas);
    if(r.rework)ui.toast('重做：'+r.task+' +'+C.fmtDur(r.rework*60),'task');
    if(r.skill)earn('boss-directive:'+ev.id,8);
    await ui.say('sys',r.line);
  }

  async function politicalEvent(ev) {
    await ui.say(ev.who,ev.text);
    const choice=await ui.choose('辦公室政治 · '+ev.title,O.choices(st,ev),ev.who);
    const r=O.resolve(st,ev,choice);
    if(!r)return;
    ui.hud();ui.deltas(r.deltas||[]);
    if(r.workMinutes)ui.toast((r.workMinutes>0?'同事分擔 ':'額外重做 ')+Math.abs(r.workMinutes)+' 分鐘','task');
    await ui.say('sys',r.line);
    await resolveDue();
  }
  function missionText(m){
    return '成功率 '+P.chance(st,m.id)+'% · '+P.duration(st,m)+' 分鐘 · 精神 −'+P.energyCost(st,m)+' · 成功 $'+P.reward(st,m)+' / '+m.xp+' XP';
  }
  async function missionBoard(endT){
    const v=await ui.choose('任務板 · 揀一份額外任務（每日最多兩次）',[
      ...P.MISSIONS.map(m=>{const a=P.available(st,m.id,endT);return {label:m.name,sub:missionText(m)+' · 能力：'+m.skills.map(skill=>R.SKILLS.find(x=>x.key===skill)?.name||skill).join('/')+' · '+m.description,value:m.id,disabled:!a.ok,why:a.reason}}),
      {label:'返回辦公室',value:'back'}
    ]);
    if(v==='back')return;
    const m=P.MISSIONS.find(a=>a.id===v);
    const r=P.attempt(st,v,endT);
    if(!r.ok){ui.toast(r.reason,'down');return}
    ui.hud();ui.deltas((r.changes||[]).map(([key,delta,label])=>[label,delta]));
    await ui.card({title:r.success?'任務成功！':'任務失敗',tone:r.success?'win':'review',
      body:`<h3>${OM.esc(m.name)}</h3><p>判定成功率 ${r.chance}% · 用時 ${r.minutes} 分鐘 · 精神 −${r.energy}</p><ul class="sum"><li><span>現金</span><b>${r.money>=0?'+':''}$${r.money}</b></li><li><span>經驗值</span><b>+${r.xp} XP</b></li><li><span>當前精神</span><b>${st.energy}/100</b></li></ul><p class="small">${(r.changes||[]).filter(([k])=>k!=='energy').map(([k,d,l])=>OM.esc(l)+' '+(d>0?'+':'')+d).join(' · ')}</p><p>${r.success?'能力同裝備幫到你！':'白做一場，時間同精神照扣。下一份任務可以再試。'}</p>`});
    await resolveDue();
  }

  async function delegateWork(endT){
    const options=Object.entries(OM.career.team).map(([key,name])=>{
      const a=P.canDelegate(st,key,endT);
      return {label:name,sub:a.ok?'分擔「'+a.task.name+'」 '+a.workMinutes+' 分鐘 · 交接用 15 分鐘 · 好感 −2':'好感 '+st[key]+' / 35',value:key,disabled:!a.ok,why:a.reason};
    });
    const v=await ui.choose('領導技能 · 邀請同事分工（每日一次）',[...options,{label:'自己完成',value:'back'}]);
    if(v==='back')return;
    const r=P.delegate(st,v,endT);
    if(r.ok){ui.hud();await ui.say('sys',OM.career.team[v]+' 幫你分擔「'+r.task+'」 '+r.workMinutes+' 分鐘，交接用咗 15 分鐘。');await resolveDue();}
  }

  async function workBlock(endT, { encounter = null } = {}) {
    let encountered = false, evented = false;
    while (st.t < endT - 4 && !st.over) {
      const directive=B.next(st,endT);
      if(directive){
        await bossDirective(directive);
        if(st.t>=endT-4)break;
      }
      const political=O.next(st,endT);
      if(political){await politicalEvent(political);if(st.t>=endT-4||st.over)break}
      if (endT-st.t>=45 && !evented && (log().events.filter((e) => e === 'event').length < 2) && Math.random() < 0.4) {
        evented = true; log().events.push('event');
        await officeEvent();
        if (st.t >= endT - 4) break;
      }
      const task = C.nextOpenTask(st);
      const opts = [];
      if (task) opts.push({ label: `做「${task.name}」`, sub: `${task.penalty?.warning?'逾期會收警告 · ':''}進度 ${pct(task)}% · 死線 Day ${C.dayOf(task.due)} ${C.fmt(task.due)} 前`, value: 'work' });
      else opts.push({ label: '執下 file、預備聽日嘅嘢', sub: '真係做緊嘢，不過冇咩新進度', value: 'prep' });
      opts.push({ label: '摸魚：睇片、上網', sub: '精神 +10，但可能俾人捉到', value: 'slack' });
      const available=endT-st.t;
      if(task&&available>=15&&!st.progression?.days?.[String(st.day)]?.delegation)opts.push({label:'🤝 領導技能：請同事分工',sub:'領導力 ≥ 30、好感 ≥ 35 · 交接 15 分鐘',value:'delegateWork'});
      if(P.MISSIONS.some(m=>P.available(st,m.id,endT).ok))opts.push({label:'📋 接額外任務',sub:'成功率由能力值及裝備決定 · 賺現金及 XP',value:'missions'});
      if(available>=10&&!log().officeShop)opts.push({label:'🛍 裝備商店',sub:'網購衣服、手提電腦及配件 · 10 分鐘',value:'equipmentShop'});
      const extra=['may','keung','ling','jason','printer','pantry'].filter(k=>!log().visited?.includes(k)&&available>=(k==='pantry'?15:Math.max(5,Math.round(10*R.missionTimeMultiplier(st)))));
      for(const key of extra){
        const name=key==='pantry'?'去茶水間小休':key==='printer'?'用影印機':('搵 '+OM.pixel.people[key][0]);
        opts.push({optional:true,label:name,sub:key==='pantry'?'飲水或咖啡 · 每日一次':key==='printer'?'幫同事清卡紙 · '+Math.max(5,Math.round(10*R.missionTimeMultiplier(st)))+' 分鐘':O.routine(st,key).label+' · 傾偈 '+Math.max(5,Math.round(10*R.missionTimeMultiplier(st)))+' 分鐘',value:key});
      }
      const choice = await ui.choose(`${C.fmt(st.t)} — ${C.fmt(endT)}：點用呢段時間？`, opts, null, true);
      if(choice==='delegateWork'){await delegateWork(endT);continue}
      if(choice==='missions'){await missionBoard(endT);continue}
      if(choice==='equipmentShop'){log().officeShop=true;adv(10);await equipmentShop();continue}
      if(extra.includes(choice)){
        (log().visited??=[]).push(choice);
        await visitDesk(choice);
        continue;
      }

      const doEnc = encounter && !encountered && (encounter === 'always' || (choice === 'slack' ? Math.random() < 0.6 : Math.random() < 0.3));
      if (doEnc) { encountered = true; await bossCheck(choice === 'slack', task); if (st.over) return; }

      if (choice === 'work') {
        const r = await workSession(task, endT - st.t);
        if (r.finished && !task.submitted && C.minuteOf(st.t) < 16 * 60 + 30 && st.day < 3 && task.key !== 'format' && task.key !== 'extra') await earlySubmit(task);
      } else {
        if (choice === 'slack') { change([['energy', 10, '精神']]); log().events.push('摸咗魚'); }
        setT(endT);
      }
    }
    setT(endT);
  }

  async function earlySubmit(task) {
    const v = await ui.choose(`「${task.name}」提早搞掂咗！而家 ${C.fmt(st.t)}。`, [
      { label: '即刻交畀黃經理', sub: 'Boss 信任 +4……但佢可能會覺得你好得閒', value: 'now' },
      { label: '收埋先，放工前先交', sub: '自己慢慢過，唔好咁快俾人知', value: 'hold' },
    ]);
    task.submitted = true;
    if (v === 'now') {
      change([['trust', 4, 'Boss 信任']]);
      await ui.lines([['wong', '咁快？好！咁你咁得閒，幫我將份 deck 排靚啲，放工前畀我。'], ['sys', '（做得快 = 有多啲嘢做。歡迎嚟到職場。）']]);
      addTask('format', C.at(st.day, CFG.clock.offTime));
    } else ui.toast('收埋咗。放工前會自動交。');
  }

  async function bossCheck(slacking, task) {
    const open = C.openTasks(st);
    const cur = task || open[0];
    const startOfDay = C.at(st.day, CFG.clock.workStart);
    const expected = Math.max(0, Math.min(1, (st.t - startOfDay) / (9 * 60))) * 100;
    const p = cur ? pct(cur) : 100;
    const params = {
      slacking, taskName: cur ? cur.name : '聽日嘅嘢', progressPct: p, onTrack: p >= expected - 10, allDone: !cur,
      mayWarn: st.mayRel >= 30, keungWarn: !!st.flags.keungSignal, knowsNumbers: !!st.flags.knowsNumbers, reactionBonus:R.reactionBonus(st),
    };
    await ui.say('wong',slacking?'咦？你個 mon 頭先好似郁得幾快喎。':'做到邊呀？畀我望一望。');
    const r = await ui.runGame('lookbusy', params, {
      tag: '突擊檢查', title: '扮工大師',
      body: slacking
        ? '<p>你喺度摸魚。<b>留意上面走廊</b>：腳步聲、人影、同事咳嗽。一有動靜就<b>撳下面 Excel 嗰格</b>，再打幾個數。</p><p class="small">之後要答黃經理問題。講大話未必係最好。</p>'
        : '<p>你專心做緊嘢。黃經理行緊過嚟……</p><p class="small">真係做緊嘢會被認出。之後要答佢問題。</p>',
    });
    change([['trust', r.trust, 'Boss 信任']]);
    if(r.success||r.outcome==='success')earnDaily('boss',10,2);
    log().events.push(`突擊檢查：${r.title}`);
    if (r.extra) addTask('extra', C.at(st.day, CFG.clock.offTime), { hours: r.extra });
    if (r.deadlineEarlier && cur && cur.due > C.at(st.day, 17 * 60)) { cur.due = C.at(st.day, 17 * 60); ui.toast(`「${cur.name}」死線提早到 17:00！`, 'down'); }
  }

  /* ---------------- daily segments ---------------- */
  function storyDifficulty() {
    return Math.max(0,Math.min(2,Math.floor(st.day/2)) - Number(st.energy<35||st.warnings>=2));
  }

  async function night(nightIndex) {
    st.bedT = st.t;
    ui.scene('bedroom-night', `${C.fmt(st.t)} 瞓覺`);
    let bitten = false;
    if (st.upgrades.repellentNights > 0) {
      st.upgrades.repellentNights--;
      await ui.say('sys', '你噴咗蚊怕水。一夜都冇蚊。');
    } else {
      const r = await ui.runGame('mosquito', { night: Math.min(nightIndex,st.warnings>=2?1:2), duration:nightIndex>=3?18:30 }, {
        tag: '夜晚', title: '拍蚊大作戰',
        body: `<p>有蚊！撐 <b>${nightIndex>=3?18:30} 秒</b>。蚊<b>落咗喺塊面</b>會出紅圈倒數：<b>2 秒內</b>拍走佢。佢會喺你塊面度爬。</p><p class="small">花腳蚊要拍兩下。拍空打中自己塊面 3 次，你會醒晒。</p>`,
      });
      bitten = !!r.bitten;
    }
    st.bitten = bitten;
    st.day += 1;
    const wake = C.at(st.day, CFG.clock.wake);
    let score = C.sleepScore(st.bedT, wake, bitten);
    if (st.flags.relaxed) score = Math.min(100, score + 8);
    st.flags.relaxed = false;
    st.sleepScore = score;
    st.energy = C.morningEnergy(score);
    st.t = wake;
    C.dayLog(st).sleep = { hours: Math.round(((wake - st.bedT) / 60) * 10) / 10, score, bitten };
  }

  async function morning() {
    ui.hud();
    dayStart = JSON.parse(JSON.stringify(st));
    save();
    const dc = S.dayCards[st.day];
    if (dc) await ui.card({ title: `${dc[0]}：${dc[1]}`, body: `<p class="big">${dc[2]}</p>`, button: '起身', tone: 'daycard' });
    ui.scene('bedroom', `Day ${st.day} 07:00`);
    const lvl = C.sleepLevel(st.sleepScore);
    const sl = C.dayLog(st).sleep;
    await ui.say('sys', `Day ${st.day}，07:00。琴晚瞓咗 ${sl.hours} 個鐘${sl.bitten ? '，仲俾蚊叮咗' : ''}。狀態：${CFG.sleep.levelNames[lvl]}。`);
    const delay=Math.max(0,lvl-Number(st.upgrades.smartAlarm))*10;
    const express=await ui.choose(st.day>=4?'今日點返工？':'鬧鐘響喇！撳地圖上嘅鬧鐘。',[
      {label:'自己起身，逼巴士',sub:st.day>=4?'照玩鬧鐘同巴士，慳返車費差額':'撳目的地行過去，或者用下面嘅選項',value:'play'},
      ...(st.day>=4?[{label:'預約公司車（$45）',sub:`跳過兩局 · 睡眠影響出門時間，預計 ${C.fmt(C.at(st.day,525+delay))} 到`,value:'ride',disabled:st.money<45,why:'唔夠錢'}]:[]),
    ],null,true)==='ride';
    const a = express?{wakeDelay:delay}:await ui.runGame('alarm', { blurLevel: lvl, smartAlarm: st.upgrades.smartAlarm, diff: storyDifficulty() }, {
      tag: '朝早', title: '鬧鐘大作戰',
      body: `<p>搵出響緊嘅鬧鐘，紅針入綠格就撳<b>停針</b>（空白鍵）。要中 ${storyDifficulty()+2} 次，每次反方向轉。失手扣 2 秒${storyDifficulty()===2?"兼退一格":""}。小心唔好撳咗<b>貪睡（SNOOZE）</b>，每次 +10 分鐘。隻貓會撥走個鐘，玩具鐘會扮響。</p><p class="small">瞓得越差，畫面越矇（今日：${CFG.sleep.levelNames[lvl]}${st.upgrades.smartAlarm ? '，智能鬧鐘幫你清楚一級' : ''}）。鬧鐘會震、聲音會由佢嘅方向嚟。「揉眼」可以清楚 1.6 秒，但用 3 秒時間。</p>`,
    });
    st.t = C.at(st.day, CFG.clock.wake) + a.wakeDelay;
    C.dayLog(st).alarm = a;
    ui.hud();
    adv(CFG.clock.ready);
    ui.scene('street', `${C.fmt(st.t)} 出門口`);
    if(!express) await ui.choose('巴士就嚟開！', [{label:'跑去 18 號巴士站',value:'play',sub:'撳地圖上嘅「巴士」或者呢度出發'}], null, true);
    const b = express?{success:true}:await ui.runGame('bus', { day: st.day, diff:storyDifficulty(), leaveT: C.minuteOf(st.t) }, {
      tag: '返工路上', title: '逼巴士 · 天橋障礙賽', body: BUS_INTRO,
    });
    let missed = !b.success, taxi = false;
    if (missed) {
      const v = await ui.choose('巴士開走咗。點算？', [
        { label: `截的士（$${CFG.prices.taxi}）`, sub: '快過下一班巴士好多', value: 'taxi', disabled: !C.canAfford(st, CFG.prices.taxi), why: '唔夠錢' },
        { label: '等下一班巴士', sub: `大約遲 ${CFG.clock.missedBusDelay} 分鐘`, value: 'wait' },
      ],null,true);
      taxi = v === 'taxi';
    }
    const { arrive } = C.arrival({ day: st.day, wakeDelay: a.wakeDelay, missedBus: missed, taxi });
    if (express) spend(45,'公司車'); else if (taxi) spend(CFG.prices.taxi, '的士'); else spend(CFG.prices.bus, '巴士');
    st.t = arrive;
    C.dayLog(st).bus = { success: b.success, taxi };
    // clock in
    ui.scene('office', `${C.fmt(st.t)} 打卡`);
    const late = C.lateness(st.t, st.day);
    log().arrive = st.t; log().lateMin = late.minutesLate;
    if (late.minutesLate > 0) {
      st.stats.lateDays++;
      await ui.say('sys', `打卡：${C.fmt(st.t)}。${late.label}（遲咗 ${late.minutesLate} 分鐘）。`);
      change([['trust', late.trust, 'Boss 信任']]);
      if (late.warning && st.day === 1) await ui.say('wong', '第一日就遲成咁？今次當你未識路。聽日再咁就唔係講笑。');
      else if (late.warning) { st.warnings += late.warning; ui.toast('嚴重遲到：收到警告', 'down'); checkFired(); }
    } else await ui.say('sys', `打卡：${C.fmt(st.t)}。準時！`);
    if (st.t < C.at(st.day, CFG.clock.workStart)) setT(C.at(st.day, CFG.clock.workStart));
  }

  async function lunch(kind) {
    setT(C.at(st.day, CFG.clock.lunchStart));
    ui.scene('pantry', '12:00 食晏');
    const opts = [];
    opts.push({ label: `同 May 食茶餐廳（$${CFG.prices.lunchMay}）`, sub: '同事關係 +，可能聽到有用情報', value: 'may', disabled: !C.canAfford(st, CFG.prices.lunchMay), why: '唔夠錢' });
    if (kind === 'd3') opts.push({ label: `請肥強食飯（$${CFG.prices.lunchKeung}）`, sub: '佢知道黃經理嘅巡邏路線', value: 'keung', disabled: !C.canAfford(st, CFG.prices.lunchKeung), why: '唔夠錢' });
    opts.push({ label: '喺枱度食麵包（$15）', sub: '慳錢，順手做多 30 分鐘嘢', value: 'desk' });
    const v = await ui.choose('食晏時間。', opts,null,true);
    const D = S[kind];
    if (v === 'may' || v === 'keung') {
      ui.scene('diner','金記茶餐廳');
      if(v==='keung') { const a=OM.world.actors; [a.may.x,a.keung.x]=[a.keung.x,a.may.x]; [a.may.y,a.keung.y]=[a.keung.y,a.may.y]; }
      await ui.say(v,'十二點幾成間餐廳都係人。你搶位，我去攞餐牌！');
      const r = await ui.runGame('seat', { diff: Math.min(2, st.day - 1) }, {
        tag: '12:58 茶餐廳', title: '茶餐廳搶位',
        body: '<p>午飯繁忙時間！見到<b>空位</b>即刻撳，幫同事搶位。</p><p class="small">唔好撳紙巾霸位，亦唔好同黃經理搭枱。</p>',
      });
      if (!r.success) { await ui.say('sys', '冇位……你哋買外賣返公司食，冇得唞。'); change([['energy', -5, '精神']]); }
    }
    if (v === 'may') {
      spend(CFG.prices.lunchMay, '同 May 食晏');
      await ui.lines(D.lunchMay);
      change([['mayRel', 8, 'May 好感'], ['energy', 5, '精神']]);earn('lunch:'+st.day,12);
      if (kind === 'd1') st.flags.knowsNumbers = true;
      if (kind === 'd2') st.flags.knowsPattern = true;
    } else if (v === 'keung') {
      spend(CFG.prices.lunchKeung, '請肥強食飯');
      await ui.lines(D.lunchKeung);
      change([['keungRel', 10, '肥強好感'], ['energy', 5, '精神']]);earn('lunch:'+st.day,12);
      st.flags.showRoute = true; st.flags.keungSignal = true;
    } else {
      spend(15, '麵包');
      ui.scene('office','食晏 · 自己位');
      await ui.lines(D.lunchDesk);
      const t = C.nextOpenTask(st);
      if (t) { const r = C.workOn(t, 30, CFG.work.autoEff); t.progress += r.gained; if (r.finished) markDone(t); }
    }
    setT(C.at(st.day, CFG.clock.lunchEnd));
    ui.scene('office', '13:00 開工');
  }

  /* after the 17:55 ambush: decide what to do with urgent work */
  async function afterWork() {
    setT(C.at(st.day, CFG.clock.offTime));
    // quietly hand in anything finished but held back
    st.tasks.forEach((t) => { if (t.doneAt != null) t.submitted = true; });
    await resolveDue();
    if (st.over) return;
    let otInOffice = false;
    for (;;) {
      const urgent = urgentTasks();
      if (!urgent.length) break;
      const t = urgent[0];
      ui.scene('lift','升降機大堂');
      const v = await ui.choose(`${C.fmt(st.t)}。「${t.name}」仲差 ${C.fmtDur((t.hours - t.progress) * 60)}，死線 Day ${C.dayOf(t.due)} ${C.fmt(t.due)} 前。`, [
        { label: '留喺公司 OT', sub: `每節 ${CFG.work.otSession} 分鐘，精神消耗大`, value: 'ot', disabled: st.energy < CFG.work.minEnergyToWork, why: '精神唔夠' },
        { label: '帶返屋企做', sub: `先搭車返屋企（${CFG.clock.homeCommute} 分鐘），之後喺屋企做`, value: 'home' },
        ...(otInOffice ? [] : [{ label: '唔理佢，走先', sub: '今晚自由。聽朝面對後果。', value: 'leave' }]),
      ],null,true);
      if (v === 'ot') {
        ui.scene('office', `${C.fmt(st.t)} OT 中`);
        if (!otInOffice && st.day === 1 && !st.flags.mayTip) {
          st.flags.mayTip = true;
          await ui.lines(S.d1.mayTip);
          const rep = taskBy('report'); if (rep) rep.hours = Math.max(rep.progress + 0.1, rep.hours - 0.5);
          change([['mayRel', 4, 'May 好感']]);
        }
        otInOffice = true;
        const r = await workSession(t, CFG.work.otSession, { overtime: true });
        if (r.collapsed) break;
        if (urgentTasks().length) {
          const more = await ui.choose(`${C.fmt(st.t)}。繼續？`, [
            { label: '繼續 OT', value: 'more' },
            { label: '收工返屋企（剩低嘅返屋企再算）', value: 'home' },
          ]);
          if (more === 'home') break;
        }
      } else if (v === 'leave') { log().leftUnfinished = true; break; }
      else break;
    }
    log().leave = st.t;
    if (C.minuteOf(st.t) === CFG.clock.offTime && C.dayOf(st.t) === st.day) st.stats.onTimeLeaves++;
    spend(CFG.prices.bus, '巴士');
    adv(CFG.clock.homeCommute);
  }

  async function evening() {
    ui.scene('home', `${C.fmt(st.t)} 返到屋企`);
    spend(CFG.prices.dinner, '晚飯');
    adv(30); change([['energy', 5, '精神']]);
    const done = new Set();
    for (;;) {
      const latest = C.at(st.day, CFG.clock.latestBed);
      if (st.t >= latest) { await ui.say('sys', '凌晨兩點。你唔記得自己幾時瞓著咗。'); break; }
      const urgent = urgentTasks()[0];
      const opts = [];
      if (urgent) opts.push({ label: `做「${urgent.name}」`, sub: `仲差 ${C.fmtDur((urgent.hours - urgent.progress) * 60)} · 喺屋企效率 ×${CFG.work.homeEffMult}`, value: 'work', disabled: st.energy < CFG.work.minEnergyToWork, why: '精神唔夠' });
      if (st.day === 3 && st.flags.escapedToday && !done.has('drinks')) opts.push({ label: `同 May、肥強去飲嘢（$${CFG.prices.drinks}，2 個鐘）`, sub: '慶祝準時放工！同事關係 ++', value: 'drinks', disabled: !C.canAfford(st, CFG.prices.drinks), why: '唔夠錢' });
      if (!done.has('relax')) opts.push({ label: '煲劇打機（1 個鐘）', sub: '放鬆啲，今晚瞓得好啲', value: 'relax' });
      if (!done.has('course')) opts.push({ label: `上網學 Excel（$${CFG.prices.course}，90 分鐘）`, sub: '分析技能 +6（到 30 解鎖答題提示）', value: 'course', disabled: !C.canAfford(st, CFG.prices.course), why: '唔夠錢' });
      if (!done.has('shop')) opts.push({ label: '網購（10 分鐘）', sub: '衣服、電腦、配件、蚊怕水及智能鬧鐘', value: 'shop' });
      opts.push({ label: '瞓覺', sub: `而家瞓，可以瞓 ${Math.round(((C.at(st.day + 1, CFG.clock.wake) - st.t) / 60) * 10) / 10} 個鐘`, value: 'sleep' });
      const v = await ui.choose(`${C.fmt(st.t)}，屋企。今晚做咩？`, opts,null,true);
      if (v === 'sleep') break;
      if (v === 'work') await workSession(urgent, CFG.work.otSession, { location: 'home', overtime: true });
      if (v === 'relax') { done.add('relax'); adv(60); st.flags.relaxed = true; change([['energy', 6, '精神']]); }
      if (v === 'course') { done.add('course'); spend(CFG.prices.course, 'Excel 課程'); adv(90); change([['analysis', 6, '分析技能']]);earn('course:'+st.day,15); }
      if (v === 'drinks') { ui.scene('diner','收工飲嘢'); done.add('drinks'); spend(CFG.prices.drinks, '飲嘢'); await ui.lines(S.d3.drinks); adv(120); change([['mayRel', 8, 'May 好感'], ['keungRel', 8, '肥強好感']]); ui.scene('home','返到屋企'); }
      if (v === 'shop') await shop(done);
    }
  }

  const gearDetails=i=>[...Object.entries(i.stats).map(([k,v])=>(R.SKILLS.find(x=>x.key===k)?.name||k)+' +'+v),...(i.efficiency?['工作效率 +'+Math.round(i.efficiency*100)+'%']:[])].join(' · ');
  async function equipmentShop() {
    for(;;){
      const slot=await ui.choose('裝備商店 · '+currency(Math.floor(st.money)),[
        ...Object.entries(P.SLOTS).map(([key,label])=>({label:typeof label==='string'?label:key,sub:'查看裝備及價錢',value:key})),
        {label:'離開商店',value:'back'}
      ]);
      if(slot==='back')return;
      for(;;){
        const items=P.ITEMS.filter(i=>i.slot===slot);
        const v=await ui.choose('揀選裝備 · '+currency(Math.floor(st.money)),[
          ...items.map(i=>({label:i.name+(P.equipped(st,i.id)?' ✓ 裝備中':P.owned(st,i.id)?' · 已擁有':' · $'+i.price),
            sub:gearDetails(i)+' · '+i.description+(P.owned(st,i.id)?' · 免費切換':' · 購買後自動裝備'),value:i.id,disabled:P.equipped(st,i.id)||(!P.owned(st,i.id)&&st.money<i.price),why:P.equipped(st,i.id)?'已裝備':'唔夠錢'})),
          {label:'卸下此類裝備',value:'unequip'}, {label:'返回分類',value:'back'}
        ]);
        if(v==='back')break;
        if(v==='unequip'){P.unequip(st,slot);ui.hud();continue}
        const item=items.find(i=>i.id===v);
        const r=P.owned(st,v)?P.equip(st,v):P.buy(st,v);
        if(r.ok){
          ui.toast(item.name+' 已裝備','up');if(r.paid)ui.deltas([['$',-r.paid]]);
          ui.hud();
        }else ui.toast(r.reason,'down');
      }
    }
  }
  async function shop(done) {
    adv(10);
    for (;;) {
      const v = await ui.choose(`網購。你有 $${st.money}。`, [
        { label: `蚊怕水（$${CFG.prices.repellent}）`, sub: '之後兩晚唔使拍蚊', value: 'rep', disabled: !C.canAfford(st, CFG.prices.repellent) || st.upgrades.repellentNights > 0, why: st.upgrades.repellentNights > 0 ? '已經有' : '唔夠錢' },
        { label: `智能鬧鐘（$${CFG.prices.smartAlarm}）`, sub: '會發光同震，朝早清楚一級', value: 'alarm', disabled: !C.canAfford(st, CFG.prices.smartAlarm) || st.upgrades.smartAlarm, why: st.upgrades.smartAlarm ? '已經有' : '唔夠錢' },
        { label: 'RPG 裝備商店',sub:'衣服、手提電腦、配件 · 提升能力及工作效率',value:'gear' },
        { label: '唔買喇', value: 'back' },
      ]);
      if (v === 'back') break;
      if(v==='gear')await equipmentShop();
      if (v === 'rep') { spend(CFG.prices.repellent, '蚊怕水'); st.upgrades.repellentNights = 2; }
      if (v === 'alarm') { spend(CFG.prices.smartAlarm, '智能鬧鐘'); st.upgrades.smartAlarm = true; }
    }
    done.add('shop');
  }

  /* S–D grade for "time reclaimed" today */
  function dayGrade(L, sleepHrs) {
    let sc = 25 - Math.min(25, L.lateMin || 0);
    const leftOnTime = L.leave != null && L.leave <= C.at(st.day, 18 * 60 + 10);
    sc += leftOnTime ? 35 : Math.max(0, 35 - (L.otMinutes || 0) / 6);
    const today = st.tasks.filter((t) => C.dayOf(t.due) === st.day || (C.dayOf(t.due) === st.day + 1 && C.minuteOf(t.due) <= 12 * 60));
    sc += Math.min(30, today.filter((t) => t.doneAt != null && C.isOnTime(t.doneAt, t.due)).length * 10);
    sc -= today.filter((t) => t.penalized).length * 15;
    if (sleepHrs >= 7) sc += 10;
    const g = sc >= 85 ? 'S' : sc >= 70 ? 'A' : sc >= 55 ? 'B' : sc >= 40 ? 'C' : 'D';
    return { g, score: Math.round(sc), label: { S: '準時放工之神', A: '生存專家', B: '普通打工仔', C: '公司嘅電池', D: '人肉 OT 機' }[g] };
  }

  async function endOfDay() {
    const L = log();
    const nextWake = C.at(st.day + 1, CFG.clock.wake);
    const hrs = Math.round(((nextWake - st.t) / 60) * 10) / 10;
    const leave = L.leave != null ? C.fmt(L.leave) : '—';
    const ot = L.otMinutes || 0;
    const tasks = st.tasks.filter((t) => t.assigned >= C.at(st.day, 0) || (t.doneAt == null && !t.resolved)).map((t) => {
      const s = t.doneAt != null ? (C.isOnTime(t.doneAt, t.due) ? '準時完成' : '遲咗完成') : (st.t >= t.due ? '過咗死線' : `${pct(t)}%`);
      return `<li><span>${OM.esc(t.name)}</span><b>${s}</b></li>`;
    }).join('');
    const hr = S['d' + st.day] && S['d' + st.day].hr;
    const grade = dayGrade(L, hrs);
    const directive=st.boss.history.find(h=>h.day===st.day);
    const missions=P.today(st).results, political=st.politics.history.find(h=>h.day===st.day);
    await ui.card({
      title: `Day ${st.day} 完`,
      body: `<div class="grade ${grade.g}">${grade.g}</div><p class="big">${grade.label}</p><ul class="sum">
          <li><span>返工打卡</span><b>${C.fmt(L.arrive)}${L.lateMin ? `（遲 ${L.lateMin} 分鐘）` : '（準時）'}</b></li>
          <li><span>離開公司</span><b>${leave}${ot ? `（OT ${C.fmtDur(ot)}）` : ''}</b></li>
          ${st.day<7?`<li><span>今晚瞓得</span><b>${hrs} 個鐘</b></li>`:''}
          <li><span>日薪入帳</span><b>+${currency(L.pay)}</b></li>
          ${L.bonus?`<li><span>升職獎金</span><b>+${currency(L.bonus)}</b></li>`:''}
          ${L.caseWin!=null?`<li><span>退款專案</span><b>${L.caseWin?'✓ 過關':'失手'} · 累計 ${st.caseWins}/4</b></li>`:''}
          <li><span>錢</span><b>$${st.money}</b></li>
          <li><span>Boss 信任</span><b>${st.trust}</b></li>
          <li><span>警告</span><b>${st.warnings} / ${CFG.maxWarnings}</b></li>
        </ul>
         ${missions.length?`<h3>額外任務 · ${missions.filter(r=>r.success).length}/${missions.length} 成功</h3><ul class="sum">${missions.map(r=>`<li><span>${OM.esc(P.MISSIONS.find(m=>m.id===r.id).name)} · ${r.success?'成功':'失敗'}</span><b>+$${r.money} · ${r.xp} XP</b></li>`).join('')}</ul>`:''}
         ${political?`<h3>今日辦公室政治</h3><p><b>${OM.esc(political.title)}</b> · ${OM.esc(political.line)}</p>`:''}
         ${directive ? `<h3>今日荒謬管理令</h3><p><b>${OM.esc(directive.title)}</b> · 浪費 ${C.fmtDur(directive.minutes)}${directive.rework?' · 額外重做 '+C.fmtDur(directive.rework*60):''}</p>` : ''}
        ${tasks ? `<h3>工作</h3><ul class="sum">${tasks}</ul>` : ''}
        ${hr ? `<p class="hrmail">${OM.esc(hr)}</p>` : ''}`,
      button: st.day===7?'睇結局':'瞓覺',
    });
  }

  /* ---------------- days ---------------- */
  async function day1() {
    await ui.lines(S.d1.arrive);
    await ui.lines(S.d1.jason);
    await ui.say('sys','你係由自己張枱出發嗰個。撳地板可以行，撳人名就會行埋去傾偈。搵同事通常用 10 分鐘，時間管理可以縮短；行路唔扣時間。');
    addTask('exp', C.at(1, CFG.clock.offTime));
    setT(C.at(1, 9 * 60 + 15));
    await workBlock(C.at(1, CFG.clock.lunchStart));
    await lunch('d1');
    await workBlock(C.at(1, CFG.clock.assignTime));
    ui.scene('office', '17:55');
    await ui.lines(S.d1.assign);
    addTask('report', C.at(2, CFG.clock.workStart));
    await afterWork();
  }

  async function day2() {
    await resolveDue();
    if (st.over) return;
    const rep = taskBy('report');
    if (rep && rep.doneAt != null && C.isOnTime(rep.doneAt, rep.due)) {
      await ui.lines([['wong', '季報？嗯，放低啦。'], ['sys', '黃經理掃咗兩眼，擺咗喺一疊文件最底。'], ['wong', '其實我今朝冇時間睇，下個禮拜先算。']]);
      change([['trust', 3, 'Boss 信任']]);
      if (log().lateMin > 0) await ui.say('sys', '（份報告準時交咗。遲到係另一件事。）');
    } else if (rep) {
      await ui.lines([['wong', '季報呢？我話咗 9 點前㗎嘛！'], ['wong', '今次口頭警告。今日搞掂佢。']]);
    }
    await ui.lines([['wong', '仲有，今日幫我整理埋客戶 email 數據，放工前畀我。']]);
    addTask('email', C.at(2, CFG.clock.offTime));
    await ui.lines(S.d2.ling);
    const ling = await ui.choose('幫唔幫阿 Ling？', [
      { label: '幫佢執 30 分鐘', sub: '用你自己嘅時間', value: 'yes' },
      { label: '「唔好意思，我好忙」', value: 'no' },
    ], 'ling');
    if (ling === 'yes') { st.flags.lingHelped = true; rel('lingRel',15); adv(30); await ui.lines(S.d2.lingYes); }
    else await ui.lines(S.d2.lingNo);
    await workBlock(C.at(2, CFG.clock.lunchStart));
    await lunch('d2');
    // the meeting about having fewer meetings
    ui.scene('meeting', '13:00 會議室');
    await ui.lines(S.d2.meeting);
    const m = await ui.runGame('meeting', { diff: 1 }, {
      tag: '13:00 — 14:30', title: '會議唔好瞓',
      body: '<p>眼皮越嚟越重。撳<b>「掐自己」</b>保持清醒，但<b>黃經理望住你嗰陣唔好掐</b>。</p><p>佢望過嚟（亮紅色）就撳<b>「點頭」</b>。記住佢強調嘅字，會有突擊問答。</p><p class="small">電腦：← 掐自己，→ / 空白鍵 點頭。</p>',
    });
    setT(C.at(2, 14 * 60 + 30));
    if (m.asleep) { await ui.lines(S.d2.meetingSleep); change([['trust', -6, 'Boss 信任']]); }
    else if (m.success) { await ui.lines(S.d2.meetingGood); change([['trust', 3, 'Boss 信任']]); }
    ui.scene('office', '14:30');
    await ui.lines(S.d2.jason);
    const j = await ui.choose('借唔借畀 Jason？', [
      { label: '「拎去睇啦。」', value: 'yes' },
      { label: '「我仲用緊，唔好意思。」', value: 'no' },
    ], 'jason');
    if (j === 'yes') { st.flags.jasonCopied = true; rel('jasonRel',10); await ui.lines(S.d2.jasonYes); }
    else { st.flags.jasonRival = true; rel('jasonRel',-10); await ui.lines(S.d2.jasonNo); }
    await workBlock(C.at(2, 15 * 60 + 30));
    await gossip();
    await workBlock(C.at(2, CFG.clock.assignTime), { encounter: 'always' });
    if (st.over) return;
    ui.scene('office', '17:55');
    await ui.lines(S.d2.assign);
    const deck = addTask('deck', C.at(3, CFG.clock.workStart));
    if (st.flags.lingHelped) { await ui.lines(S.d2.lingPayback); deck.hours -= 0.5; ui.toast('Presentation 少做 30 分鐘', 'up'); }
    const used = new Set();
    for (;;) {
      const v = await ui.choose('你點回應？', [
        { label: '「好，冇問題。」', value: 'ok' },
        ...(used.has('neg') ? [] : [{ label: '「可唔可以聽日 lunch 前畀你？」', sub: `要 Boss 信任 ≥ ${R.negotiationThreshold(st,55)}（而家 ${st.trust}）`, value: 'neg' }]),
        ...(used.has('may') ? [] : [{ label: '「May 可唔可以幫手整 chart 嗰部分？」', sub: '要同 May 關係夠好', value: 'may' }]),
        ...(used.has('ask') ? [] : [{ label: '「其實份 presentation 想講咩？」', value: 'ask' }]),
      ], 'me');
      if (v === 'ok') break;
      used.add(v);
      if (v === 'neg') {
        if (st.trust >= R.negotiationThreshold(st,55)) { deck.due = C.at(3, 12 * 60); await ui.say('wong', '……都得，lunch 前，唔好再遲。'); ui.toast('死線改咗：Day 3 12:00 前', 'up'); }
        else { await ui.say('wong', '管理層 10 點開會喎！你諗下先講啦。'); change([['trust', -2, 'Boss 信任']]); }
      } else if (v === 'may') {
        if (st.mayRel >= 32) { deck.hours -= 1; await ui.lines([['may', '……好啦。我幫你整埋啲 chart。'], ['may', '你欠我一餐飯。']]); change([['mayRel', -6, 'May 好感']]); ui.toast('Presentation 少做 1 個鐘', 'up'); }
        else await ui.say('may', '唔好意思，我今晚都要趕嘢……下次啦。');
      } else await ui.lines([['wong', '你自己諗下啦！要有 impact，要 out of the box！'], ['sys', '（你乜都冇問到。）']]);
    }
    await ui.lines([['sys', '18:00 正。黃經理又準時走咗。']]);
    await afterWork();
  }

  async function day3() {
    await resolveDue();
    if (st.over) return;
    const deck = taskBy('deck');
    async function deckVerdict() {
      if (!deck || deck.verdict) return;
      deck.verdict = true;
      if (deck.doneAt != null && C.isOnTime(deck.doneAt, deck.due)) {
        await ui.lines([['sys', '管理層好鍾意份 presentation 個 chart。'], ['wong', '多謝大家！個 chart 係我諗嘅 idea。'], ['sys', '（功勞俾人攞咗。不過起碼黃經理對你印象好咗。）']]);
        change([['trust', 4, 'Boss 信任']]);
      } else { await ui.lines([['wong', '份 presentation 呢？管理層等緊喎！'], ['sys', '黃經理臨時用咗上年份舊 deck。份嘢唔使再做，但佢會記住。']]); deck.resolved = true; }
    }
    if (deck && deck.due <= st.t) await deckVerdict();
    if(st.flags.credit==='proof'){
      await ui.lines([['wong','邊個做份分析？我見到兩個名喎。'],['may','睇返三點零七分嗰版，原稿係新人做嘅。'],['wong','好，咁由你講。Jason，幫手撳下一頁。']]);
      change([['trust',5,'Boss 信任']]);
    }else if(st.flags.credit==='talk'){
      await ui.lines([['jason','我改返封面喇。你講數字，我講結論，得唔得？'],['me','得。第一次見你寫「我哋」。']]);
      rel('jasonRel',5);
    }else if (st.flags.jasonCopied) {await ui.lines(S.d3.jasonSteal);await ui.say('wong','不過點解張表寫住「營業鵝」？');}
    else if(st.flags.credit==='wait')await ui.say('may','Jason 冇攞到你個檔，結果交咗張白紙，話要留白畀大家思考。');
    ui.scene('pantry', '09:30 茶水間');
    await ui.lines(S.d3.keung);
    st.flags.escapeUnlocked = true;
    change([['keungRel', 5, '肥強好感']]);
    ui.scene('office', '09:45');
    await ui.say('wong', '今日幫我核對埋季度數字，放工前畀我。');
    addTask('check', C.at(3, CFG.clock.offTime));
    setT(C.at(3, 9 * 60 + 45));
    await workBlock(C.at(3, CFG.clock.lunchStart));
    if (deck && !deck.verdict) { await resolveDue(); if (st.over) return; await deckVerdict(); }
    await lunch('d3');
    await workBlock(C.at(3, 15 * 60 + 30), { encounter: 'random' });
    if (st.over) return;
    await workBlock(C.at(3, 17 * 60 + 30));
    // prep
    ui.scene('office', '17:30');
    await ui.lines(S.d3.prep);
    const chosen = new Set();
    while (chosen.size < 2) {
      const opts = [
        { label: '執定個袋', sub: '逃走時行快 10%', value: 'packed' },
        { label: '研究黃經理巡邏路線', sub: '逃走時顯示佢嘅路線', value: 'showRoute', disabled: !!st.flags.showRoute, why: '肥強已經畫咗畀你' },
        { label: '同肥強夾暗號', sub: '黃經理行近你，肥強會咳', value: 'keungSignal', disabled: !!st.flags.keungSignal, why: '已經夾咗' },
      ].filter((o) => !chosen.has(o.value));
      if (opts.every((o) => o.disabled)) break;
      const v = await ui.choose(`準備（${chosen.size}/2）`, opts,null,true);
      chosen.add(v); st.flags[v] = true; adv(5);
    }
    await escape();
  }

  async function escape() {
    ui.scene('office', '17:50');
    await ui.lines(S.d3.jasonCaught);
    setT(C.at(3, CFG.clock.assignTime));
    ui.scene('office', '17:55');
    const r = await ui.runGame('escape', { packed: !!st.flags.packed, showRoute: !!st.flags.showRoute, keungSignal: !!st.flags.keungSignal, stealthMultiplier:R.stealthMultiplier(st) }, {
      tag: 'Day 3 · 17:55', title: '放工大逃亡',
      body: '<p>由你張枱（左下）出發。<b>18:00 先打到卡</b>：打卡機喺茶水間（左上），打完卡再去 <b>Lift</b>（右上）。18:00 前要搵位匿埋。</p><p>黃色扇形 = 黃經理視線。間格板、牆、雪櫃、影印機會擋住視線。<b>企喺盆栽度唔郁</b>就唔會俾人見到。衝會快啲，但會整出聲。</p><p class="small">手機：左下搖桿 + 「衝」。電腦：WASD / 方向鍵 + Shift。打卡企定 0.8 秒，到咗 lift 企定 1.6 秒等開門。17:58 之後黃經理會行去 lift 嗰頭搵人。</p>'+ (R.stealthMultiplier(st)<1?'<p class="small">潛行技能：被發現速度 −'+Math.round((1-R.stealthMultiplier(st))*100)+'%</p>':''),
    });
    setT(C.at(3, CFG.clock.offTime));
    if (r.escaped) {
      st.stats.escapes++; st.flags.escapedToday = true;earn('escape:'+st.day,30);
      ui.scene('lift', '18:00');
      await ui.lines(S.d3.escapedLines);
      await ui.card({ title: 'ESCAPED! — 18:00 — ON TIME!', body: '<p class="big">你準時放工喇。</p><p>今晚嘅時間，係你自己嘅。</p>', button: '落樓', tone: 'win' });
      change([['energy', 8, '精神']]);
      await resolveDue();
      log().leave = st.t; st.stats.onTimeLeaves++;
      spend(CFG.prices.bus, '巴士');
      adv(CFG.clock.homeCommute);
      return;
    }
    st.stats.caught++;
    ui.scene('office', '俾人捉到');
    await ui.say('wong', S.d3.caughtLine);
    await ui.say('wong', '客人話份報告要改少少，大概兩個鐘。唔駛急，聽朝 9 點前畀我就得！');
    const allDone = !C.openTasks(st).some((t) => t.due <= C.at(3, CFG.clock.offTime));
    const v = await ui.choose('你點應？', [
      { label: '「好……」（接受）', value: 'accept' },
      { label: '「可唔可以聽日下晝先畀你？」', sub: '要今日啲嘢做晒 + 信任 ≥ '+R.negotiationThreshold(st,50), value: 'neg' },
      { label: '「呢啲 Jason 最熟，交畀佢會快啲。」', sub: '要信任 ≥ '+R.negotiationThreshold(st,60), value: 'jason' },
      { label: '「唔好意思，我今晚有約，要準時走。」', sub: allDone ? '今日啲嘢已經做晒' : '今日啲嘢未做晒……', value: 'insist' },
    ], 'me');
    if (v === 'neg' && allDone && st.trust >= R.negotiationThreshold(st,50)) { await ui.say('wong', '……OK，聽日下晝。'); addTask('late', C.at(4, 15 * 60)); setT(C.at(3, 18 * 60 + 10)); }
    else if (v === 'jason' && st.trust >= R.negotiationThreshold(st,60)) { await ui.lines([['wong', '都啱，Jason 得閒。'], ['sys', '你走得甩。Jason 望住你嘅眼神，有啲唔妥。']]); setT(C.at(3, 18 * 60 + 5)); st.flags.jasonRival = true; rel('jasonRel',-10); }
    else if (v === 'insist' && allDone) { await ui.say('wong', '……咁好啦。下次早啲講。'); change([['trust', -4, 'Boss 信任']]); setT(C.at(3, 18 * 60 + 5)); }
    else if (v === 'insist') { await ui.say('wong', '你今日嘅嘢都未做完，仲講有約？'); change([['trust', -10, 'Boss 信任']]); addTask('late', C.at(4, CFG.clock.workStart)); setT(C.at(3, 18 * 60 + 5)); }
    else {
      if (v !== 'accept') await ui.say('wong', '唔好講咁多喇，聽朝 9 點前！');
      addTask('late', C.at(4, CFG.clock.workStart));
    }
    await afterWork();
  }

  /* The duplicate refund. One case, four working days. */
  const {team,ranks,sheet} = OM.career;
  const rel = (key,n) => change([[key,n,team[key]+' 好感']]);
  const currency = n => '$'+n.toLocaleString('en-US');
  function payroll() {
    const pay = ranks[st.rank][1]/22;
    st.money+=pay; log().pay=pay; ui.hud();
  }
  async function appraisal() {
    const r=OM.career.review(st);
    st.reviews.push(r);
    st.rank=r.to;
    const up=r.to>r.from, [job,salary]=ranks[r.to];
    const bonus=up?salary-ranks[r.from][1]:0;
    st.money+=bonus; log().bonus=bonus; ui.hud();
    ui.scene('home','人事部視像通話');
    await ui.say('hr',up ? '恭喜！個新職位嘅工作範圍？同以前一樣，再加埋你上一級嗰份。' :
      st.warnings>=2 ? '有兩次警告，今輪升職要暫緩。' : '今次未夠分。睇吓邊欄失分最多，嗰度就係我哋口中嘅「發展空間」。');
    await ui.card({title:up?'升職喇！':'今輪留任',tone:up?'win review':'review',
      body:`<div class="rating"><b>${r.score}</b> / 100　·　Day ${st.day} 評核</div>
      <h3>${job}　${currency(salary)}／月</h3>
      <p>${up?`加薪 ${currency(bonus)}，即派同額獎金。新日薪 ${currency(salary/22)}。`:'月薪維持不變。'}</p>
      <ul class="sum">${r.factors.map(([k,v,m])=>`<li><span>${k}</span><b>${v} / ${m}</b></li>`).join('')}
      <li><span>警告 ×10、逾期 ×2</span><b>−${r.penalty}</b></li></ul>
      <p class="small">今輪要 ${r.required} 分，警告少過兩次。每輪最多升一級。${st.day===4?'Day 7 再評，'+(up?'83 分升 Senior Analyst。':'70 分升 Analyst。'):''}</p>`,
      button:st.day===4?'簽收評核表':'睇今日總結'});
  }

  async function caseLunch() {
    setT(C.at(st.day,720));
    ui.scene('pantry','12:00 茶水間');
    const chat={
      mayRel:['你留意吓張單右下角。兩筆退款，係同一個客戶編號。','我將所有公式鎖咗，今次黃生唔可以用滑鼠改業績。','你估 Jason 會唔會嚟幫手？我買多咗個飯。','你講數字，我講點解。唔好又一個人頂晒。'],
      keungRel:['影印機記低晒邊個印過嘢。估唔到佢係全公司最可靠嗰個。','我搵到個紙箱，寫住「唔好掉」。全公司得呢箱未掉。','我陪你落貨倉。架𨋢一超重，你就扮唔識我。','我幫你試過支咪。收音好到隔籬食薯片都聽到。'],
      jasonRel:['我張名片印住「策略」。即係冇人知我做咩。','我驚過唔到試用期，先至成日搶住喺會議講嘢。','我留咗客戶嗰封原裝電郵。聽日畀你睇。','我寫咗張講稿，第一句係「我哋」。唔慣，練緊。'],
      lingRel:['我嗰張更正單俾人退咗三次。理由係「字體太大」。','兩張單都有我簽名。一張簽收，一張取消。','如果我唔出聲，佢哋會當我認咗。聽日我想自己講。','今日我會坐前排。你見到我擰頭，就唔好撳下一頁。'],
    };
    const k=await ui.choose('帶咗飯。今日同邊個坐？',[
      ...Object.entries(team).map(([value,name])=>({value,label:'同 '+name+' 食飯',sub:`好感 ${st[value]} → ${Math.min(100,st[value]+10)}　·　精神 +5`})),
      {label:'自己去天台透氣',value:'rest',sub:'精神 +18'},
    ],null,true);
    if(k==='rest') {ui.scene('roof','天台');await ui.say('me','風好大。呢度終於聽唔到 Teams 把聲。');change([['energy',18,'精神']]);}
    else {
      await ui.say(k.replace('Rel',''),chat[k][st.day-4]);
      rel(k,10); change([['energy',5,'精神']]);earn('lunch:'+st.day,12);
    }
    setT(C.at(st.day,780)); ui.scene('office','13:00 退款專案');
  }

  async function incident(id,ally,yes,no) {
    const g=challenges.find(x=>x.id===id);
    const help=st[ally]>=35;
    if(help) await ui.say(ally.replace('Rel',''), {
      cc:'我幫你分好通訊錄，寄之前睇多眼。',receipts:'我將啲同款單釘埋咗，試吓而家搵。',liftload:'重嗰兩箱交畀我。你負責其餘嗰啲。',mic:'我幫你拖慢個會。你睇清楚先開咪。'
    }[id]);
    const diff=help?0:st.day===7?2:1;
    const r=await ui.runGame(id,{diff},{tag:`專案 · ${['易','中','難'][diff]} ${help?'／ '+team[ally]+' 幫手':''}`,title:g.title,body:g.body});
    if (r.success) { st.caseWins++; earn('case:'+id,35); rel(ally,5); await ui.say('sys',yes); }
    else {
      await ui.say('sys',no);
      const fix=await ui.choose('想唔想補救？',[
        {label:'自己執手尾',sub:'用 45 分鐘，保住信任',value:'fix'},
        {label:'等黃生處理',sub:'Boss 信任 −5',value:'boss'},
      ]);
      if(fix==='fix') adv(45); else change([['trust',-5,'Boss 信任']]);
    }
    log().caseWin=!!r.success;
  }

  async function day4() {
    await ui.lines([['wong','有個客話收咗兩次八千蚊退款。佢仲問我哋有冇第三次。'],
      ['may','兩張單，一個編號。你睇吓份分析最尾嗰行。'],
      ['jason',st.flags.jasonCopied?'嗰份分析我借過嚟用……但係個八千唔係我加㗎。':st.flags.jasonRival?'我知你防住我。不如我哋今次對清楚邊個改過份表？':'我收到個附件，入面有兩個同名嘅分頁。']]);
    const v=await ui.choose('黃生追問份表邊個做。',[
      {label:'攤開版本紀錄，一齊署名',sub:'Jason +15　·　用 30 分鐘',value:'share'},
      {label:'交原檔，要求單獨署名',sub:'Jason −10　·　信任 +4',value:'solo'},
    ]);
    st.flags.shared=v==='share';
    if(st.flags.shared){rel('jasonRel',15);adv(30);await ui.say('jason','你真係寫埋我個名？好，原始郵件我會留底。');}
    else {rel('jasonRel',-10);change([['trust',4,'Boss 信任']]);await ui.say('jason','好呀。咁下次你自己同客解釋。');}
  }
  async function day5() {
    await ui.lines([['ling',st.flags.lingHelped?'上次你陪我執嗰疊文件，入面有張取消單。':'我搵返張取消單，但會計話收唔到正本。'],
      ['wong','咁咪寫「文員輸入錯誤」囉。唔使開多個會。'],['ling','我個名喺下面，唔代表個掣係我撳㗎。']]);
    st.flags.defended=await ui.choose('會議紀錄點寫？',[
      {label:'附上取消單，要求查清楚',sub:'阿 Ling +15　·　信任 −3',value:'proof'},
      {label:'照黃生口述打出嚟',sub:'阿 Ling −12　·　信任 +5',value:'sign'},
    ])==='proof';
    rel('lingRel',st.flags.defended?15:-12);change([['trust',st.flags.defended?-3:5,'Boss 信任']]);
    await ui.say('ling',st.flags.defended?'多謝。張正本，等我自己搵返出嚟。':'唔使幫我打埋辭職信，我自己識。');
  }
  async function day6() {
    await ui.lines([['keung','倉入面有兩箱舊單。貨𨋢四點停，黃生話五點先批搬運費。'],
      ['may','我知點解張單出兩次。個系統凌晨重試，冇檢查上次成功咗未。'],
      ['wong',st.rank?'你升咗職，自己決定點分工。':'邊個搞掂呢單，我就提名邊個。']]);
    const v=await ui.choose('下晝邊個做咩？',[
      {label:'陪肥強落倉，May 寫修正方案',sub:'肥強 +15　·　May +5　·　用 45 分鐘',value:'pair'},
      {label:'留低同 May 試程式，肥強搬箱',sub:'May +15　·　肥強 −5　·　用 15 分鐘',value:'test'},
      ...(st.rank?[{label:'簽搬運費，安排兩人同行',sub:'Analyst 權限　·　肥強 +10　·　May +10',value:'budget'}]:[]),
    ]);
    st.flags.plan=v;
    rel('keungRel',v==='pair'?15:v==='test'?-5:10);rel('mayRel',v==='pair'?5:v==='test'?15:10);
    adv(v==='pair'?45:v==='test'?15:0);
    await ui.say('keung',v==='budget'?'終於有人識用公司啲錢。':v==='pair'?'等陣行左邊，右邊嗰箱係聖誕樹。':'收工之前記住落嚟接我。');
  }
  async function day7() {
    await ui.lines([['wong','客人四點上線。如果佢問點解退多次，你就話係會員優惠。'],
      ['may',st.mayRel>=35?'我試咗三次，修正之後冇再重複過。我可以做證。':'我交咗測試表。你自己決定講幾多。'],
      ['jason',st.jasonRel>=35?'搵到第一封電郵。黃生叫人手再過一次數。我轉寄畀你。':'我份簡報冇提人手過數。你要改，自己同黃生講。'],
      ['ling',st.flags.defended?'上次你幫我寫清楚，今次我幫你講清楚。':'份會議紀錄仲寫住係我錯。今日可唔可以改返？']]);
    const proof=st.jasonRel>=35||st.lingRel>=35||st.caseWins>=2;
    const v=await ui.choose('最後一頁，點樣交代？',[
      {label:'公開兩次過數紀錄，全組署名',sub:proof?'有證據　·　信任 +6　·　阿 Ling +10':'證據未齊　·　用 60 分鐘核實　·　阿 Ling +10',value:'truth'},
      {label:'用黃生嘅「會員優惠」版本',sub:'信任 +8　·　May、阿 Ling 各 −15',value:'spin'},
      {label:'同 Jason 聯名更正，請佢主講',sub:'信任 +4　·　Jason +10',value:'joint',disabled:st.jasonRel<35,why:'Jason 好感要有 35'},
    ]);
    st.flags.verdict=v;
    if(v==='truth'){if(proof) change([['trust',6,'Boss 信任']]);else adv(60);rel('lingRel',10);rel('mayRel',5);}
    else if(v==='spin'){change([['trust',8,'Boss 信任']]);rel('mayRel',-15);rel('lingRel',-15);}
    else {rel('jasonRel',10);change([['trust',4,'Boss 信任']]);}
  }

  async function caseDay() {
    await resolveDue(); if(st.over) return;
    const i=st.day-4, at=m=>C.at(st.day,m);
    const task=addTask(['audit','trace','repair','pitch'][i],at(1080));
    if(st.rank) task.hours-=.5;
    await ui.say('sys',`今日要交「${task.name}」，18:00 前，預計 ${C.fmtDur(task.hours*60)}。${st.rank?'升職後有人分擔咗半個鐘。':''}${task.penalty.warning?'遲交會收警告。':''}`);
    await [day4,day5,day6,day7][i]();
    await workBlock(at(720));
    await caseLunch();
    if(i===3) await workBlock(at(960));
    ui.scene(i===3?'meeting':'office',i===3?'16:00 客戶會議':'13:00 退款專案');
    await incident(...[
      ['cc','mayRel','通訊錄乾乾淨淨。May 搵到兩封過數通知。','客戶收到內部草稿，仲覆咗句「加油」。'],
      ['receipts','lingRel','正副本齊晒。取消單上面個時間早過第二次過數。','正本同副本撈亂晒，會計叫你填補領表。'],
      ['liftload','keungRel','最後一箱有張批核單。系統重試之前，黃生已經叫人手過數。','超重響鐘。黃生落嚟幫手，第一樣搬走自己張批核單。'],
      ['mic','jasonRel','客戶聽晒成段解釋，要求你哋白紙黑字確認。','客戶：「我聽到你哋話會員優惠嗰句喎。」'],
    ][i]);
    if(i===3) await ui.say('wong',st.flags.verdict==='spin'?'佢話想每個月都做會員。你幫我諗諗點覆。':'好，今次我自己簽返張更正單。');
    if(i===3)ui.scene('office',C.fmt(st.t)+'　最後衝刺');
    await workBlock(at(1075),{encounter:i===1?'random':null});
    await afterWork();
  }

  /* ---------------- endings ---------------- */
  async function fired() {
    ui.scene('office', '人事部');
    await ui.lines([['hr', '你已經收到三次警告。公司決定同你「好聚好散」。'], ['hr', '我哋非常重視同事嘅 work-life balance，所以你由今日起有大量 life。']]);
    await ui.card({ title: 'GAME OVER — 被炒', body: `<p>Day ${st.day}，${C.fmt(st.t)}。</p><p>警告太多。下次試下唔好咁遲交嘢，或者唔好咁遲到。</p>`, button: '返主畫面', tone: 'lose' });
  }

  function epilogue() {
    const E = S.epilogue, f = st.flags, out = [];
    if (st.stats.escapes) out.push(E.escaped);
    out.push(f.verdict==='spin'?'客戶將「會員優惠」封信放上網。星期一，八十六個人申請做會員。':
      f.verdict==='joint'?'客人收到聯名更正信。Jason 第一次喺電郵入面將你個名排先。':
      '更正信公開咗兩次過數嘅時間。黃生批准咗新程序，以後要兩個人簽名。');
    out.push(st.jasonRel>=35?'Jason 將共用檔案改名做「我哋嘅分析」。':'Jason 喺自己部機開咗個新 folder，叫「真正嘅分析」。');
    out.push(st.keungRel>=35?'肥強將貨倉後門鎖匙交畀你，話嗰度直通巴士站。':'肥強收埋咗條放工捷徑，下次要靠自己。');
    out.push(st.mayRel>=35?E.may:'May 轉咗去隔籬組食晏，留低一張對數清單。');
    out.push(st.lingRel>=35?E.ling:'阿 Ling 以後每封電郵都會密件副本寄畀自己。');
    if (st.warnings >= 2) out.push(E.warned);
    if (st.stats.otMinutes >= 300) out.push(E.otKing);
    out.push(E.teaser);
    return out;
  }

  async function chapterEnd() {
    const s = st.stats, b=B.total(st);
    const title = s.otMinutes === 0 && s.escapes ? '準時放工之神' : s.otMinutes >= 300 ? '公司嘅免費勞工' : s.escapes ? '逃脫新手' : '辦公室生還者';
    const pending = C.openTasks(st);
    const result = st.rank===2?'連升兩級':st.rank===1?'升咗職':'保住份工';
    await ui.card({
      title: `七日結局：「${title}」`,
      body: `<div class="rating">${result}　·　${ranks[st.rank][0]}</div><ul class="sum">
          <li><span>總 OT</span><b>${C.fmtDur(s.otMinutes)}</b></li>
          <li><span>遇到荒謬指令</span><b>${b.count} 次</b></li>
          <li><span>化解指令</span><b>${b.avoided} 次</b></li>
          <li><span>管理令浪費時間</span><b>${C.fmtDur(b.minutes)}</b></li>
          <li><span>額外重做工作量</span><b>${C.fmtDur(b.rework)}</b></li>
          <li><span>遲到日數</span><b>${s.lateDays} / 7</b></li>
          <li><span>準時放工</span><b>${s.onTimeLeaves} 次</b></li>
          <li><span>逃脫 / 被捉</span><b>${s.escapes} / ${s.caught}</b></li>
          <li><span>準時交嘅工作</span><b>${s.tasksOnTime} 份</b></li>
          <li><span>Boss 信任</span><b>${st.trust}</b></li>
          <li><span>評核分數</span><b>${st.reviews.map(r=>r.score).join(' → ')}</b></li>
          <li><span>錢</span><b>$${st.money}</b></li>
        </ul>
        <h3>後來……</h3><ul class="epi">${epilogue().map((l) => `<li>${OM.esc(l)}</li>`).join('')}</ul>
        ${pending.length ? `<p class="small">仲未做完：${pending.map((t) => OM.esc(t.name)).join('、')}。逃得甩放工，唔代表唔使做。</p>` : ''}
        ${sheet(st)}`,
      button: '返主畫面',
      tone: 'win',
    });
  }

  /* ---------------- run ---------------- */
  async function career() {
    ui.init(st);
    if (st.day === 0) {
      ui.scene('bedroom-night', '入職前夜');
      await ui.lines(S.prologue);
      st.t = C.at(0, CFG.clock.firstNightBed);
      await night(0);
    }
    while (!st.over) {
      await morning();
      if (st.over) break;
      if (st.day === 1) await day1();
      else if (st.day === 2) await day2();
      else if (st.day===3) await day3();
      else await caseDay();
      if (st.over) break;
      payroll();
      if(st.day===4 || st.day===7) await appraisal();
      if(st.day<7) await evening();
      else { ui.scene('home','收工喇'); spend(CFG.prices.dinner,'晚飯'); adv(30); }
      await endOfDay();
      if (st.day >= 7) { st.over = 'chapter'; break; }
      await night(st.day);
    }
    if (st.over === 'fired') await fired();
    else if (st.over === 'chapter') await chapterEnd();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    title();
  }

  async function title() {
    st = null;
    OM.debug.state = null;
    ui.state = null;
    document.body.classList.remove('in-story','in-quick');
    document.querySelector('#toasts').replaceChildren();
    document.querySelector('#scene').dataset.name = '';
    ui.scene('title', '');
    document.body.classList.add('at-title');
    const saved = loadSave();
    const opts = [
      { label: '新事業：由 Junior 開始', sub: '七日 RPG · 荒謬管理令、同事、工作、爭升職', value: 'new' },
      { label: '小遊戲挑戰', sub: `包括放工大逃亡 · ${ARCADE.length} 個遊戲 · 易 / 中 / 難`, value: 'arcade' },
      { label: '17:55 放工挑戰', sub: '快玩 · 即刻見老細 · 唔影響事業存檔', value: 'quick' },
    ];
    if (saved && saved.day >= 1 && saved.day <= 7 && !saved.over) opts.push({ label: `繼續：由 Day ${saved.day} 朝早重新開始`, sub: '用嗰日起身嗰陣嘅狀態', value: 'cont' });
    const v = await ui.choose('放工大作戰', opts);
    document.body.classList.remove('at-title');
    OM.audio.unlock();
    if (v === 'arcade') { await arcade(); return title(); }
    if(v==='quick'){try{await quickChallenge()}catch(e){console.error(e);await ui.card({title:'快玩出錯',body:'<p>請再試一次。</p>',button:'返主畫面'})}return title();}
    begin(v === 'cont' ? saved : C.newState());
  }

  /* ---------------- short self-contained workplace challenge ---------------- */
  async function quickChallenge(){
    let index=0;
    const signed=n=>n>0?'+'+n:String(n);
    document.body.classList.add('in-quick');
    try{
      for(;;){
        const run=OM.quick.create(index);
        st=run.state;dayStart=null;
        OM.debug.state=st;ui.init(st);
        document.querySelector('#scene').dataset.name='';
        ui.scene('office','17:55　仲有五分鐘放工');
        ui.hud();
        const first=await ui.choose('17:55　·　'+run.event.title+'｜'+run.event.quote,OM.quick.firstChoices(run),'wong');
        const effect=OM.quick.choose(run,first);
        if(!effect)throw Error('無效嘅管理令選擇');
        ui.hud();ui.deltas(effect.deltas);
        const second=await ui.choose(effect.line+'　你仲有 '+OM.quick.left(run)+' 分鐘季報要做，聽朝09:00前交。點樣收工？',OM.quick.secondChoices(run),'me');
        const r=OM.quick.finish(run,second);
        if(!r)throw Error('無效嘅放工選擇');
        ui.hud();
        await ui.card({title:'17:55 放工成績單',tone:'quick-result',body:`
          <div class="qr-receipt">
            <header><span>OFFICE MADNESS / QUICK SHIFT</span><b>第 ${index+1} 宗荒謬管理令</b></header>
            <div class="qr-heading"><span>今日收工時間</span><strong>${OM.esc(r.clock)}</strong><b>${OM.esc(r.headline)}</b></div>
            <p class="qr-incident"><small>今日老細叫你⋯⋯</small><strong>${OM.esc(r.event)}</strong><span>${OM.esc(r.outcome)}</span></p>
            <div class="qr-metrics"><div><small>超時工作</small><b>${r.ot} 分</b></div><div><small>荒謬令用時</small><b>${r.wasted} 分</b></div><div><small>老細信任</small><b>${signed(r.trustDelta)}</b></div><div><small>精神</small><b>${signed(r.energyDelta)}</b></div></div>
            <p class="qr-task"><b>${r.done?'✓ 季報已交':'◷ 季報未交'}</b><br>${r.done?'明早死線已完成':'仲欠 '+r.remaining+' 分鐘工作 · 聽朝 '+OM.esc(r.nextDue)+' 前交。'}</p>
            <footer>虛構職場 · 快玩結果唔影響正式事業存檔</footer>
          </div>`,button:'繼續'});
        const next=await ui.choose('今日老細夠唔夠離譜？',[
          {label:'挑戰另一個荒謬命令',sub:'共 '+OM.quick.scenarios.length+' 個情境',value:'next'},
          {label:'再試同一關',sub:'換一個答案，睇睇後果',value:'again'},
          {label:'返主畫面',value:'back'}
        ]);
        if(next==='back')return;
        if(next==='next')index=(index+1)%OM.quick.scenarios.length;
      }
    }catch(e){if(!e?.abort)throw e}
    finally{
      document.body.classList.remove('in-quick');
      st=null;ui.state=null;OM.debug.state=null;dayStart=null;
    }
  }

  /* ---------------- mini-games-only mode ---------------- */
  const BUS_INTRO = '<p>由街道跑上天橋，再過馬路去 18 號巴士站！<b>避開行人、工程雪糕筒，跳過水坑、路障同水渠。</b>過馬路留意紅綠燈同雙向車流。</p><p>撞到障礙物、行人或車會退返安全位置，時間照計。行人同車唔可以跳過，揀空位先衝。連續路面，唔使逐格跳。</p><p class="small">電腦：WASD 或方向鍵移動，空白鍵跳。手機：方向搖桿 + 跳躍。易 34 秒 · 中 28 秒 · 難 23 秒。</p>';
  const ARCADE = [
    { id: 'escape', title: '放工大逃亡 · Escape the Boss', blurb: '躲避黃經理 · 18:00 打卡，再趕去 Lift', p: (d) => ({ showRoute: d < 2, keungSignal: d === 0, packed: d === 0 }), body: '<p>由自己張枱出發，避開黃經理嘅視線。<b>18:00 先可以去左上角打卡機打卡，再去右上角 Lift。</b> 未夠鐘就搵盆栽匿埋，撞正老細會被捉。</p><p>黃色扇形係黃經理視線。行得快啲可以衝，但衝刺有聲。企喺盆栽度唔郁可以匿埋，打卡要企定 0.8 秒，Lift 等 1.6 秒開門。</p><p class="small">電腦：WASD／方向鍵 + Shift；手機：搖桿 + 衝。易：路線、咳聲提示及執好袋；中：路線提示；難：冇提示。</p>' },
    { id: 'mosquito', title: '拍蚊大作戰', blurb: '撐 30 秒唔好俾蚊叮', p: (d) => ({ night: [0, 2, 3][d] }), body: '<p>蚊落咗喺塊面會出紅圈：<b>2 秒內</b>拍走佢。花腳蚊要拍兩下。拍中自己 3 次就輸。</p>' },
    { id: 'alarm', title: '鬧鐘大作戰', blurb: '搵鬧鐘，再挑戰反向停針', p: (d) => ({ blurLevel: [1, 2, 3][d], diff: d }), body: '<p>搵出響緊嘅鬧鐘，紅針入綠格就撳<b>停針</b>（空白鍵）。命中後反向，綠格會縮細。易／中／難要中 2／3／4 次。失手扣 2 秒，難度「難」仲會退一格。唔好撳貪睡。隻貓會撥走個鐘。</p>' },
    { id: 'bus', title: '逼巴士 · 天橋障礙賽', blurb: '閃人群、跳路障、過馬路趕巴士', p: d => ({diff:d,leaveT:450}), body:BUS_INTRO },
    { id: 'quickmath', title: 'Excel 地獄：快速計數', blurb: '越答越難', p: (d) => ({ analysis: 0, target: [8, 10, 12][d] }), body: '<p>45 秒內盡量答啱。連續答啱會升級（★ → ★★★）。</p>' },
    { id: 'emails', title: 'Email 分類', blurb: '要做定刪走', p: (d) => ({ target: [11, 14, 17][d] }), body: '<p>老細、客戶、公司部門 → <b>要做</b>；廣告、中獎、可疑連結 → <b>刪走</b>。</p>' },
    { id: 'stamp', title: '蓋印大作戰', blurb: '只蓋「請批核」', p: (d) => ({ target: [8, 10, 12][d] }), body: '<p>文件行入黃色框先蓋印，<b>只蓋「請批核」</b>。越嚟越快。</p>' },
    { id: 'coffee', title: '老細嘅咖啡', blurb: '憑記憶沖咖啡', p: (d) => ({ target: [11, 14, 17][d] }), body: '<p>記住黃經理點咩，憑記憶沖返出嚟。佢會中途改主意。</p>' },
    { id: 'finalfile', title: '搵真 Final 版', blurb: '十個最終版，得一個係真', p: (d) => ({ diff: d }), body: '<p>喺一堆「最終版」入面搵出黃經理要嗰個。拎錯 −2 秒。</p>' },
    ...challenges,
    { id: 'meeting', title: '會議唔好瞓', blurb: '掐自己、點頭、記關鍵字', p: (d) => ({ diff: d }), body: '<p>撳「掐自己」保持清醒，但佢望住你唔好掐。佢望過嚟就「點頭」。有突擊問答。</p>' },
    { id: 'seat', title: '茶餐廳搶位', blurb: '午飯時間搶位', p: (d) => ({ diff: d }), body: '<p>見到空位即刻撳。唔好撳紙巾霸位，唔好同老細搭枱。</p>' },
    { id: 'lookbusy', title: '扮工大師', blurb: '老細行埋嚟，快啲扮工', p: (d) => ({ slacking: true, taskName: '季度報告', progressPct: 60, onTrack: true, knowsNumbers: d === 0, mayWarn: d === 0, react: [4.5, 3.6, 2.6][d] }), body: '<p>你喺度摸魚。一聽到腳步聲就轉去 Excel，打幾個數，然後答黃經理。</p>' },
  ];
  const ARC_KEY = 'office-madness-arcade-v1';
  const arcLoad = () => { try { return JSON.parse(localStorage.getItem(ARC_KEY)) || {}; } catch (e) { return {}; } };
  const arcSave = (d) => { try { localStorage.setItem(ARC_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };
  const starTxt = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  function starsFor(id, r) {
    if (!r || r.forfeit) return 0;
    if (id === 'mosquito') return r.success ? (r.strikes ? 2 : 3) : 1;
    if (id === 'alarm') return r.wakeDelay === 0 ? 3 : r.success ? 2 : 1;
    if (id === 'bus') return r.success ? (r.hits ? 2 : 3) : 1;
    if (id === 'lookbusy') return { success: 3, partial: 2 }[r.outcome] || 1;
    if (id === 'escape') return r.escaped ? 3 : 1;
    return r.success ? (r.perf >= 0.85 ? 3 : 2) : 1;
  }
  async function arcade() {
    document.body.classList.add('in-arcade');
    ui.scene('title', '小遊戲挑戰');
    try {
      for (;;) {
        const data = arcLoad(), d = data.diff != null ? data.diff : 1, best = data.best || {};
        const total = ARCADE.reduce((n, g) => n + (best[(g.id==='bus'?'skybus':g.id) + ':' + d] || 0), 0);
        const v = await ui.choose(`小遊戲挑戰 · ${['易', '中', '難'][d]} · ★ ${total}/${ARCADE.length * 3}`, [
          { label: `難度：${['易', '中', '難'][d]}`, sub: '撳一下轉難度', value: '__diff' },
          ...ARCADE.map((g) => ({ label: `${g.title}　${starTxt(best[(g.id==='bus'?'skybus':g.id) + ':' + d] || 0)}`, sub: g.blurb, value: g.id })),
          { label: '返主畫面', value: '__back' },
        ]);
        if (v === '__back') return;
        if (v === '__diff') { data.diff = (d + 1) % 3; arcSave(data); continue; }
        const g = ARCADE.find((x) => x.id === v);
        const r = await ui.runGame(g.id, g.p(d), { tag: `小遊戲挑戰 · ${['易', '中', '難'][d]}`, title: g.title, body: g.body });
        const n = starsFor(g.id, r), key = (g.id==='bus'?'skybus':g.id) + ':' + d, fresh = arcLoad();
        fresh.best = fresh.best || {};
        if (n > (fresh.best[key] || 0)) { fresh.best[key] = n; arcSave(fresh); ui.toast(`新紀錄 ${starTxt(n)}`, 'up'); }
        else ui.toast(starTxt(n));
      }
    } finally { document.body.classList.remove('in-arcade'); }
  }

  function begin(state) {
    OM.career.init(state);R.init(state);B.init(state);P.init(state);O.init(state);
    st = state; dayStart = null;
    OM.debug.state = st;
    ui.state = st;
    document.body.classList.remove('at-title');
    career().catch((e) => {
      if (e && e.abort) return onAbort(e.abort);
      console.error(e);
      ui.card({ title: '出錯了', body: `<pre>${OM.esc(e.stack || e)}</pre>`, button: '返主畫面' }).then(title, title);
    });
  }
  function onAbort(reason) {
    if (reason === 'day' && dayStart) return begin(JSON.parse(JSON.stringify(dayStart)));
    if (reason === 'new' || reason === 'day') return begin(C.newState());
    title();
  }

  // Both the staff sheet and menu suspend the same game, including Arcade.
  const menu = () => document.querySelector('#menu');
  let oldFocus;
  function modal(html) {
    const m=menu();
    if(m.hidden) oldFocus=document.activeElement;
    m.innerHTML=`<div class="card" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    m.hidden=false;
    document.body.classList.add('paused');
    document.querySelectorAll('#dlg,#overlay,#stage,#journal').forEach(e=>e.inert=true);
    document.dispatchEvent(new Event('officepause'));
    OM.audio.pause(true);
    m.querySelector('.card').focus({preventScroll:true});
  }
  function closeMenu(){
    menu().hidden=true;
    document.body.classList.remove('paused');
    document.querySelectorAll('#dlg,#overlay,#stage,#journal').forEach(e=>e.inert=false);
    oldFocus?.focus({preventScroll:true});
    OM.audio.pause(false);
  }
  function openAudioSettings() {
    if(!menu().hidden)return;
    const a=OM.audio.settings;
    modal(`<h2>音量設定 · AUDIO</h2><div class="audio-mixer">
      <p>背景音樂與遊戲音效可獨立調校。設定會保留至下次開啟遊戲。</p>
      <label for="music-volume"><b>背景音樂 BGM</b><output id="music-value">${Math.round(a.music*100)}%</output></label>
      <input type="range" min="0" max="100" value="${Math.round(a.music*100)}" id="music-volume" aria-label="背景音樂音量">
      <label for="effect-volume"><b>遊戲音效 SFX</b><output id="effect-value">${Math.round(a.effects*100)}%</output></label>
      <input type="range" min="0" max="100" value="${Math.round(a.effects*100)}" id="effect-volume" aria-label="遊戲音效音量">
      <p class="small">音樂只喺你開始互動後播放。靜音按鈕會同時關閉音樂及音效。</p>
      <button class="btn primary" id="audio-close">完成 · 返回</button>
      </div>`);
    const bind=(id,key,out)=>{const x=document.getElementById(id);x.addEventListener('input',()=>{OM.audio.setVolume(key,Number(x.value)/100);document.getElementById(out).textContent=x.value+'%';});};
    bind('music-volume','music','music-value');
    bind('effect-volume','effects','effect-value');
    document.getElementById('audio-close').onclick=closeMenu;
  }
  function openMenu() {
    const arcadeMode = document.body.classList.contains('in-arcade');
    const quickMode = document.body.classList.contains('in-quick');
    if (!st && !arcadeMode) return;
    modal(`<h2>暫停</h2><div class="opts">
      <button class="opt" data-a="close"><span class="l">繼續玩</span></button>
      ${quickMode?`<button class="opt" data-a="title"><span class="l">離開快玩<small>唔影響事業存檔</small></span></button>`:arcadeMode?'':`
        <button class="opt" data-a="day"><span class="l">重新開始今日<small>${dayStart ? '返去 Day '+dayStart.day+' 朝早 07:00' : '由頭開始'}</small></span></button>
        <button class="opt" data-a="new"><span class="l">新遊戲<small>由入職前夜開始</small></span></button>
        <button class="opt" data-a="title"><span class="l">離開，返主畫面<small>${dayStart?'可以之後「繼續」今日':'第一朝起身先會存檔'}</small></span></button>`}
      </div>`);
    menu().querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      closeMenu();
      if(b.dataset.a!=='close') ui.abort(b.dataset.a);
    });
  }
  function showCareer(scroll=0){
    if(!st||document.body.classList.contains('in-arcade')||document.body.classList.contains('in-quick'))return;
    R.init(st);
    P.init(st);O.init(st);
    const progress=st.rpg.xp%100, points=R.points(st), buffs=R.effects(st), b=B.total(st), politics=O.total(st);
    const renderSkills=skills=>skills.map(({key,name,english,note})=>{
      const n=R.value(st,key),eff=P.effective(st,key);
      return `<div class="attribute"><div><b>${name} <small>${english}</small></b><strong>${eff}${eff>n?`<small class="gear-bonus">${n} +${eff-n}</small>`:''}</strong></div>
      <div class="skillbar"><i style="width:${eff}%"></i></div><p>${buffs[key]||note}</p>
      <button class="train" data-skill="${key}" ${points<1||n>=100?'disabled':''} aria-label="提升${name}">+${Math.min(5,100-n)}　加點</button></div>`;
    }).join('');
    const upgrades=[st.upgrades?.smartAlarm?'智能鬧鐘 ✓':'普通鬧鐘',
        '蚊怕水 × '+(st.upgrades?.repellentNights||0)].join('　·　');
    const gear=P.ITEMS.filter(i=>P.owned(st,i.id)).map(i=>`<div class="gear-card ${P.equipped(st,i.id)?'gear-on':''}"><b>${OM.esc(i.name)} ${P.equipped(st,i.id)?'✓':''}</b><small>${OM.esc(gearDetails(i))}</small><small>${OM.esc(i.description)}</small><div class="gear-actions"><button class="btn" ${P.equipped(st,i.id)?`data-unequip="${i.slot}"`:`data-equip="${i.id}"`}>${P.equipped(st,i.id)?'卸下':'裝備'}</button></div></div>`).join('');
    const missions=P.MISSIONS.map(m=>{const today=P.today(st).results.find(r=>r.id===m.id);return `<div class="mission-row"><div><b>${OM.esc(m.name)}</b><small> ${P.duration(st,m)} 分鐘 · $${P.reward(st,m)} · ${m.xp} XP${m.minSkill?' · '+(R.SKILLS.find(a=>a.key===m.minSkill[0])?.name||m.minSkill[0])+' ≥ '+m.minSkill[1]:''}</small></div><span class="mission-rate">${today?(today.success?'✓ 成功':'✕ 失敗'):P.chance(st,m.id)+'%'}</span></div>`}).join('');
    const npcs=Object.entries(O.profiles).map(([id,n])=>{const r=O.routine(st,id);return `<div class="npc-card"><b>${OM.pixel.bust(id)} ${n.name} · ${n.role}</b><small>${n.agenda}</small><small>而家：${r.label} · ${r.attitude}</small></div>`}).join('');
    modal(`<div class="status-header"><div><small>CHARACTER STATUS</small><h2>角色狀態 · ${st.day?"Day "+st.day+"/7":"入職前夜"}</h2></div><button type="button" class="status-close" aria-label="關閉狀態">✕</button></div>
      <div class="level-card"><div><strong>Lv. ${R.level(st)}</strong><span>${st.rpg.xp} 累積 XP</span></div><div class="xpbar"><i style="width:${progress}%"></i></div>
      <div><small>${progress}/100 XP · 下一級</small><b>可分配 ${points} 點</b></div></div>
      <div class="status-vitals"><div><small>精神 / ENERGY</small><b>${st.energy}/100</b></div><div><small>睡眠 / SLEEP</small><b>${st.sleepScore}/100</b></div><div><small>現金 / CASH</small><b>$${Number(st.money).toLocaleString('en-US')}</b></div><div><small>老細信任 / TRUST</small><b>${st.trust}/100</b></div><div><small>警告 / WARNINGS</small><b>${st.warnings}/3</b></div><div><small>超時 / OT</small><b>${Math.round(st.stats.otMinutes/60*10)/10}h</b></div></div>
      <h3>能力值 · ATTRIBUTES</h3><p class="small">每 100 XP 升一級，獲 2 點。1 點提升 5 能力值（最高 100）。選項顯示基本效果，訓練加成另計。</p>
      <div class="attributes">${renderSkills(R.SKILLS.filter(a=>!a.specialist))}</div>
      <h3>專業技能 · SPECIALIZATIONS</h3><p class="small">訓練用同一批技能點。揀主攻路線：IT 專家、團隊領袖、談判高手、效率派或準時放工達人。</p><div class="attributes">${renderSkills(R.SKILLS.filter(a=>a.specialist))}</div>
      <h3>職涯與人際 · CAREER</h3>${sheet(st)}
      <p class="small">評核：準時交嘢 40 · 信任 20 · 準時返工 15 · 人緣 12 · 專案 13。每次警告扣 10，逾期扣 2。兩次警告暫停升職。</p>
      <div class="status-vitals"><div><small>準時交件</small><b>${st.stats.tasksOnTime}</b></div><div><small>逾期交件</small><b>${st.stats.tasksLate}</b></div><div><small>遲到天數</small><b>${st.stats.lateDays}</b></div><div><small>準時放工</small><b>${st.stats.onTimeLeaves}</b></div></div>
      <h3>荒謬管理令 · BOSS MADNESS</h3><div class="status-vitals"><div><small>指令</small><b>${b.count}</b></div><div><small>化解</small><b>${b.avoided}</b></div><div><small>浪費時間</small><b>${C.fmtDur(b.minutes)}</b></div><div><small>額外重做</small><b>${C.fmtDur(b.rework)}</b></div></div>
      <h3>物品 · EQUIPMENT</h3><p class="small">${upgrades} · 工作效率加成 +${Math.round((R.workMultiplier(st)-1)*100)}%</p>
      <p class="small">到辦公室自由行動或晚上網購，購買衣服、電腦及配件。每類同時可裝備一件，已買裝備可以免費切換。</p><div class="gear-grid">${gear||'<div class="gear-card"><small>未有裝備，去商店睇吓！</small></div>'}</div>
      <h3>額外任務 · MISSIONS</h3><p class="small">辦公室任務板可接任務。成功率隨能力／裝備變化，完成賺現金、XP 及人際好感。今日嘗試 ${P.today(st).results.length}/2。</p>${missions}
      <h3>辦公室政治 · OFFICE POLITICS</h3><div class="status-vitals"><div><small>事件</small><b>${politics.count}</b></div><div><small>功勞</small><b>${politics.credits}</b></div><div><small>被搶功</small><b>${politics.stolen}</b></div><div><small>同事支援</small><b>${politics.support}</b></div><div><small>政治耗時</small><b>${politics.minutes}m</b></div><div><small>Jason 邀功</small><b>${politics.rivalScore}</b></div></div><div class="npc-grid">${npcs}</div>
      <h3>待辦工作 · QUESTS</h3>${ui.tasksPanel()}
      <p class="small">每天早上建立存檔；重新開始今日會回到朝早狀態（包括技能與 XP）。</p>
      <button class="btn primary" id="tp-close">繼續玩</button>`);
    const card=menu().querySelector('.card');card.classList.add('rpg-status');card.scrollTop=scroll;
    menu().querySelector('#tp-close').onclick=closeMenu;
    menu().querySelector('.status-close').onclick=closeMenu;
    menu().querySelectorAll('[data-equip],[data-unequip]').forEach(btn=>btn.onclick=()=>{
      const r=btn.dataset.equip?P.equip(st,btn.dataset.equip):P.unequip(st,btn.dataset.unequip);
      if(r.ok){const y=card.scrollTop;ui.hud();showCareer(y);}
    });
    menu().querySelectorAll('[data-skill]').forEach(btn=>btn.onclick=()=>{
      if(R.train(st,btn.dataset.skill)){const y=card.scrollTop;ui.hud();showCareer(y);}
    });
  }

  OM.main = { title, openMenu, showStatus:showCareer, get state() { return st; } };
  OM.test = OM.test || { forced: {} };

  document.addEventListener('DOMContentLoaded', () => {
    ui.fitHud();
    const paintMute=()=>{const e=document.querySelector('#mute'),m=OM.audio.muted;e.textContent=m?'開聲':'靜音';e.setAttribute('aria-pressed',String(m));};
    paintMute();
    document.querySelector('#mute').onclick = () => { OM.audio.toggleMute(); paintMute(); };
    document.querySelector('#audio-settings').onclick = openAudioSettings;
    // Real gestures unlock audio on browsers (especially mobile Safari).
    document.addEventListener('click',e=>{if(e.isTrusted) OM.audio.unlock();},true);
    document.addEventListener('keydown',e=>{if(e.isTrusted) OM.audio.unlock();},true);
    document.querySelector('#hud-tasks').onclick = ()=>showCareer();
    document.querySelector('#skipwalk').onclick=OM.world.complete;
    document.querySelector('#dlg').addEventListener('click',e=>{
      if(e.target.id==='dlg'&&OM.world.busy) OM.world.complete();
    });
    document.querySelector('#chatlog').onclick=()=>{
      if(!st||!menu().hidden)return;
      modal(`<h2>對話紀錄</h2><div class="transcript">${(st.chat||[]).slice().reverse().map(([d,t,n,msg])=>
        `<p><small>Day ${d}　${OM.esc(t)}　<b>${OM.esc(n)}</b></small><br>${OM.esc(msg)}</p>`).join('')||'未有對話'}</div><button class="btn primary">繼續玩</button>`);
      menu().querySelector('button').onclick=closeMenu;
    };
    document.querySelector('#hud-menu').onclick = openMenu;
    window.addEventListener('keydown', e=>{
      if(e.key.toLowerCase()==='i'&&st&&menu().hidden&&document.querySelector('#overlay').hidden){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)showCareer();return;}
      if(e.key==='Escape'){
        e.preventDefault(); e.stopImmediatePropagation();
        if(!e.repeat) menu().hidden ? openMenu() : closeMenu();
      } else if(!menu().hidden) {
        e.stopImmediatePropagation();
        if(e.key!=='Tab' && !(menu().contains(e.target) && ['BUTTON','INPUT'].includes(e.target.tagName))) e.preventDefault();
      }
    },true);
    document.addEventListener('visibilitychange',()=>{
      OM.audio.setHidden(document.hidden);
      if(document.hidden && menu().hidden && document.querySelector('#overlay').dataset.game==='1') openMenu();
    });
    title();
  });
})(typeof window !== 'undefined' ? window : globalThis);
