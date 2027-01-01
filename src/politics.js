/* Colleagues have their own interests, routines and a memory of your choices.
   All consequences are applied to the real career state, not a side score. */
(function(root){
  const OM=root.OM,C=OM.core,R=OM.rpg;
  const profiles={
    may:{name:'May',role:'辦公室情報王',english:'Office informant',agenda:'想做部門消息最靈通嘅人。你守秘密，佢就肯幫你。',routine:[
      ['整緊數據',[210,151]],['茶水間收風',[220,96]],['同同事對資料',[180,151]],['留意黃生動向',[145,96]]]},
    jason:{name:'Jason',role:'老細紅人 · 搶功高手',english:'Credit thief / boss favourite',agenda:'想快過你升職，最擅長將「大家」嘅工作變做「自己」嘅成果。',routine:[
      ['準備向老細報告',[183,176]],['探聽專案進度',[140,152]],['去老細房刷存在感',[20,96]],['準備收工前邀功',[117,100]]]},
    keung:{name:'肥強',role:'資深摸魚達人',english:'Veteran slacker',agenda:'想最少功夫準時放工，但夠熟嘅話佢知點樣解決難題。',routine:[
      ['慢慢歎奶茶',[179,104]],['觀察幾時有得食飯',[125,148]],['搵影印機盲點',[113,100]],['準備走人',[222,169]]]},
    ling:{name:'阿 Ling',role:'可靠嘅幕後功臣',english:'Helpful colleague',agenda:'想自己做嘅嘢有人認可。有人肯互相幫手，佢就會出力。',routine:[
      ['執好原始文件',[55,96]],['整理登記表',[97,148]],['幫人執手尾',[98,165]],['核對今日交收',[112,97]]]},
  };
  const option=(label,minutes,out,line,skill=null,base=0,fail={},failLine='')=>({label,minutes,out,line,skill,base,fail,failLine});
  const event=(id,who,title,text,ignore,trade,challenge)=>({id,who,title,text,options:{ignore,trade,challenge}});
  const events=[
    event('credit','jason','「我整嘅」報告','啱啱黃生將你份報告讚到天上有地下無，Jason 就話：「多謝，我通宵整㗎。」',
      option('算啦，繼續做嘢',0,{merit:-4,jasonRel:1,rival:3,stolen:1},'佢個名出現喺會議紀錄，你個名只出現喺檔案屬性。'),
      option('私下提議聯名',10,{jasonRel:5,merit:2,credits:1},'Jason 唔情願地將「我」改成「我哋」。'),
      option('攞版本紀錄公開澄清',15,{trust:3,jasonRel:-4,merit:4,credits:1,rival:-1},'黃生見到你嘅原始檔案，終於記得邊個做。','analysis',62,{trust:-3,jasonRel:-5,merit:-2,stolen:1,rival:2},'你搵得切報告，搵唔切舊版本。Jason 話你誤會咗。')),
    event('blame','jason','「唔係我跟開㗎」','黃生問點解數據對唔上。Jason 笑住話：「呢啲係佢跟嘅。」順手將更正單推畀你。',
      option('吞咗佢，自己改',5,{trust:-2,work:-20,jasonRel:1,rival:1},'多咗一張更正單，而 Jason 多咗半個鐘食飯。'),
      option('一齊逐行核對',15,{jasonRel:3,trust:1},'大家發現原來係表格有兩行公式唔同。'),
      option('冷靜追查修改紀錄',10,{trust:4,jasonRel:-4,merit:2,credits:1},'黃生認清邊個改過公式，要 Jason 自己執返。','composure',58,{trust:-2,jasonRel:-5,work:-15,rival:2},'你愈解釋佢愈覺得你推卸責任。')),
    event('help','ling','有人肯幫你','阿 Ling 見你仲望住份文件，指住一堆已經執好嘅資料：「要唔要我幫你對一部分？」',
      option('多謝，我自己做',0,{lingRel:1},'阿 Ling 點頭，返去處理自己嗰份。'),
      option('交換互相幫手',10,{lingRel:5,work:15,support:1},'你幫佢對單，佢幫你執好部分資料。'),
      option('分工加清晰指示',5,{lingRel:6,work:30,support:1},'今次真係唔使開會，兩個人已經分工合作。','communication',65,{lingRel:1,work:5},'大家理解唔同，最後要重新對一部分。')),
    event('rumour','may','茶水間秘聞','May 壓低聲：「有人話你準備辭職，仲講到有公司出咗 offer。你估邊個傳？」',
      option('唔理謠言',0,{trust:-2,mayRel:-1},'謠言今日變咗你已經買咗機票。'),
      option('請 May 幫手更正',10,{mayRel:4,trust:1},'May 用三句話成功停咗半間公司嘅故事。'),
      option('有禮貌地向老細澄清',10,{mayRel:3,trust:4,credits:1},'黃生叫大家專心做嘢。連佢自己都唔再追問。','communication',60,{trust:-1,mayRel:-2},'老細聽完，反而問多三個關於離職嘅問題。')),
    event('cover','keung','十分鐘變一個鐘','肥強話要落樓「買支水」，叫你幫手睇住部門嘅查詢電話。',
      option('唔幫手，自己忙',0,{keungRel:-3},'肥強惟有自己返去接電話。'),
      option('幫佢十分鐘',15,{keungRel:5,energy:-2},'佢返嚟仲帶咗杯奶茶畀你。'),
      option('定好替班時間兼交接',5,{keungRel:4,work:10,support:1},'佢準時返嚟，仲幫你處理咗啱啱嘅查詢。','focus',58,{keungRel:-2,energy:-2,work:-10},'交接太亂，電話轉嚟轉去又返到你部機。')),
    event('favourite','jason','老細只睇到一個人','黃生收到你哋兩份工作成果，Jason 就喺旁邊將自己做過嘅每一粒螺絲都介紹一遍。',
      option('靜靜雞做好份內事',0,{rival:2,stolen:1,merit:-2},'黃生話 Jason 「好有 ownership」。'),
      option('喺下次例會補充進度',10,{trust:2,merit:2,credits:1},'你終於有五分鐘解釋自己做過啲咩。'),
      option('用簡短數據概述自己成果',10,{trust:4,merit:4,credits:1,rival:-1},'黃生發現你先係整份數據嘅人。','charisma',58,{trust:-1,jasonRel:-3,rival:1},'黃生睇住手錶，叫你下次講簡單啲。')),
    event('secret','may','諗住同你講，唔好轉述','May 話老細想將某啲工作量轉去你個位，叫你唔好話係佢講。',
      option('當冇聽過',0,{mayRel:1},'你過咗一個難得冇做政治嘅上午。'),
      option('多謝提醒，自己預留時間',5,{mayRel:5,work:10,support:1},'你先搞掂最緊急嗰部分，避開臨時加單。'),
      option('唔透露消息來源，請求清晰分工',10,{mayRel:4,trust:3,work:15,support:1},'黃生竟然同意重新分配工作。May 話你識做。','composure',60,{trust:-2,mayRel:1,work:-10},'黃生話「有能力嘅人先做到咁多」，順手塞多份嘢畀你。')),
    event('recognition','ling','幕後功臣被忽略','阿 Ling 幫大家核對完一大疊資料，黃生卻話「呢啲行一行程式就得」。',
      option('保持低調',0,{lingRel:-2},'阿 Ling 收埋自己三頁手寫核對表。'),
      option('明確講佢做過啲咩',10,{lingRel:6,trust:1,support:1},'阿 Ling 第一次收到黃生講多謝。'),
      option('將貢獻寫入專案紀錄',10,{lingRel:7,merit:3,trust:2,credits:1,support:1},'之後每份專案進度都寫明邊個有份。','analysis',62,{lingRel:3,trust:-1},'黃生話報表太長，但阿 Ling 知道你幫過佢。')),
    event('printer','keung','影印機證人','肥強發現有人用錯新版文件，部影印機仲保留咗時間紀錄。',
      option('自己重新整過',5,{work:-10,energy:-1},'你做好新版文件，舊版仲喺群組度周圍傳。'),
      option('請佢幫手搵紀錄',10,{keungRel:5,work:15,support:1},'肥強話部機比人事部更識記名。'),
      option('對照列印時間同檔案版本',10,{keungRel:4,trust:3,work:20,support:1},'你搵到真正版本，所有人終於唔使重做。','focus',63,{keungRel:1,work:-10},'部機顯示時間慢咗一個鐘，反而要多查一次。')),
    event('coalition','may','午飯圈子','May 問你想唔想同幾個同事互通專案進度，唔使下下等黃生開會先知。',
      option('保持獨立',0,{},'少一個 group，少八十條未讀訊息。'),
      option('參加，互相分享可靠資料',10,{mayRel:4,lingRel:3,support:1},'大家開始互相提醒死線。'),
      option('主持一個五分鐘資訊交換',5,{mayRel:5,lingRel:4,keungRel:2,trust:2,support:1,work:15},'全員快過黃生嘅「五分鐘」會議散場。','communication',60,{mayRel:1,energy:-2},'肥強講到上個月訂錯外賣，資訊交換變咗茶聚。')),
    event('stealth','keung','放工之前嘅暗號','肥強聽到黃生準備「隨便傾兩句」，偷偷問你要唔要一齊提前執嘢。',
      option('唔好冒險',0,{trust:1},'今日唔行捷徑，但至少唔會畀人話縮沙。'),
      option('先處理今日交接文件',10,{keungRel:4,trust:2},'兩個人都交代得清清楚楚。'),
      option('分配好最後嘅工作，唔拖到收工',5,{keungRel:5,energy:3,work:15,support:1},'大家識得停喺啱啱好嘅時候。','focus',60,{energy:-2,work:-10},'黃生聽到你講「搞掂」，即刻問你有冇空幫多樣。')),
    event('presentation','jason','借個 PowerPoint 用吓','Jason 想借你份簡報參考，話只係借版面，但封面個名已經改成佢自己。',
      option('畀咗先算',0,{jasonRel:2,merit:-3,stolen:1,rival:2},'佢不單止借咗版面，仲借咗你成個論點。'),
      option('提供空白範本唔提供分析',5,{jasonRel:1,merit:1,credits:1},'Jason 冇得直接用你嘅結果，但至少大家仲打招呼。'),
      option('提議共同簡報，事先署名',10,{jasonRel:4,trust:3,merit:4,credits:1},'今次大家各自有份，冇人再「借」對方個名。','charisma',62,{jasonRel:-3,stolen:1,rival:2},'Jason 話下次先合作，但佢已經將你嘅構思寫入自己嘅簡報。')),
  ];
  const labels={trust:'Boss 信任',energy:'精神',merit:'功績',jasonRel:'Jason 好感',mayRel:'May 好感',lingRel:'阿 Ling 好感',keungRel:'肥強 好感'};
  const names={analysis:'分析',communication:'溝通',focus:'專注',composure:'冷靜',stamina:'耐力',charisma:'魅力'};
  function init(s,seed){
    if(!s.politics||typeof s.politics!=='object'||Array.isArray(s.politics))s.politics={};
    const p=s.politics;
    if(!Number.isInteger(p.seed))p.seed=(seed??Math.floor(Math.random()*0x7fffffff))>>>0;
    if(!Array.isArray(p.history))p.history=[];
    return p;
  }
  function routine(s,id){
    const p=profiles[id];if(!p)return null;
    const m=C.minuteOf(s.t), phase=m<660?0:m<810?1:m<960?2:3, [label,position]=p.routine[phase];
    const rel=s[id+'Rel']??20;
    return {label,position:[...position],attitude:rel>=35?'願意幫你':rel<15?'對你有意見':'普通同事'};
  }
  function hash(seed,str){let h=seed>>>0;for(const char of str)h=Math.imul(h^char.charCodeAt(0),16777619)>>>0;h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return h>>>0;}
  function next(s,endT){
    const p=init(s);
    if(s.day<2||s.day>7||endT-s.t<45||p.history.some(h=>h.day===s.day))return null;
    const pool=events.filter(e=>!p.history.some(h=>h.id===e.id));
    // Better relationships make supportive offers more likely, while rivalry draws trouble.
    const weight=e=>{const rel=s[e.who+'Rel']??20;return e.who==='jason'?(rel<25?3:rel<50?2:1):rel>=35?3:rel>=15?2:1;};
    const weighted=pool.flatMap(e=>Array(weight(e)).fill(e));
    return weighted[hash(p.seed,'event:'+s.day)%weighted.length]||null;
  }
  const target=s=>C.openTasks(s).filter(t=>!t.penalized&&t.due>s.t).sort((a,b)=>a.due-b.due)[0];
  const skillValue=(s,key)=>OM.progression?.effective(s,key)??(key==='charisma'?R.value(s,'communication'):R.value(s,key));
  function chance(s,e,opt){
    if(!opt.skill)return 100;
    const rel=s[e.who+'Rel']??20, helpful=e.who!=='jason';
    return C.clamp(Math.round(opt.base+(skillValue(s,opt.skill)-20)*.45+(rel-20)*(helpful?.23:.08)),15,95);
  }
  const signed=n=>(n>0?'+':'')+n;
  function effects(s,x){
    const parts=Object.entries(x).filter(([k,v])=>labels[k]&&v).map(([k,v])=>labels[k]+' '+signed(v));
    if(x.work&&target(s))parts.push(target(s).name+' '+(x.work>0?'分擔 ':'重做 ')+Math.abs(x.work>0?Math.round(x.work*R.teamWorkMultiplier(s)):x.work)+' 分鐘');
    if(x.stolen)parts.push('功勞被搶');
    if(x.credits)parts.push('保住功勞');
    if(x.support)parts.push('互相幫手');
    return parts.join(' · ');
  }
  function choices(s,e){
    return Object.entries(e.options).map(([value,o])=>{
      const pct=chance(s,e,o), success=effects(s,o.out),fail=effects(s,o.fail);
      return {label:o.label,sub:(o.minutes?o.minutes+' 分鐘':'唔扣時間')+(o.skill?' · '+names[o.skill]+' '+Math.round(skillValue(s,o.skill))+' · 成功率 '+pct+'%':'')+
        (success?' · '+(o.skill?'成功：':'')+success:'')+(o.skill&&fail?' · 失敗：'+fail:''),value,chance:pct};
    });
  }
  function resolve(s,e,choice,roll){
    const p=init(s);
    if(!events.includes(e)||s.day<2||s.day>7||p.history.some(h=>h.day===s.day||h.id===e.id)||!Object.hasOwn(e.options,choice))return null;
    const o=e.options[choice], pct=chance(s,e,o), value=roll?roll():hash(p.seed,'roll:'+s.day+':'+e.id+':'+choice)/0x100000000;
    const success=!o.skill||value*100<pct, out=success?o.out:o.fail;
    const deltas=[];
    for(const [key,n] of Object.entries(out)){
      if(!labels[key]||!n)continue;
      const before=s[key]??(key.endsWith('Rel')?20:0);
      s[key]=before;
      if(key==='merit')s.merit=Math.max(0,before+n);
      else C.adjust(s,key,n+(key.endsWith('Rel')&&n>0?R.relationshipBonus(s):0));
      const delta=s[key]-before;if(delta)deltas.push([labels[key],delta]);
    }
    const t=out.work&&target(s);
    let workMinutes=0;
    if(t){
      // Do not silently complete a task (only markDone in the main flow awards credit).
      const before=t.hours;
      t.hours=Math.max(Math.min(t.hours,t.progress+1/60),t.hours-(out.work>0?Math.round(out.work*R.teamWorkMultiplier(s)):out.work)/60);
      workMinutes=Math.round((before-t.hours)*60);
    }
    const r={id:e.id,who:e.who,title:e.title,day:s.day,choice,success,chance:pct,minutes:o.minutes,workMinutes,task:t?.name||null,
      credits:out.credits||0,stolen:out.stolen||0,support:out.support||0,rival:out.rival||0,line:success?o.line:o.failLine,deltas};
    p.history.push(r);s.t+=o.minutes;
    C.dayLog(s).events.push('辦公室政治：'+e.title+' · '+(success?'成功':'失敗')+' · '+o.minutes+' 分鐘'+(workMinutes?' · '+t.name+' '+(workMinutes>0?'分擔 ':'重做 ')+Math.abs(workMinutes)+' 分鐘':''));
    return r;
  }
  function total(s){
    const h=init(s).history,sum=key=>h.reduce((a,x)=>a+(Number(x[key])||0),0);
    return {count:h.length,credits:sum('credits'),stolen:sum('stolen'),support:sum('support'),minutes:sum('minutes'),rivalScore:Math.max(0,sum('rival'))};
  }
  OM.politics={profiles,events,init,next,routine,choices,resolve,total};
})(typeof window!=='undefined'?window:globalThis);
