/* Absurd management directives: each real choice changes the office-day clock,
   relationships or actual unfinished work. A seeded, non-repeating pool keeps
   morning checkpoint reloads stable; no interruptions during mini-games. */
(function(root){
  const OM=root.OM, C=OM.core, R=OM.rpg;
  const event=(id,title,quote,practical,comply,skill,extra={})=>({id,title,quote,practical,comply,skill,...extra});
  const events=[
    event('paperless','無紙化辦公室','公司要推動無紙化。你幫我將份無紙化指引印 30 份，再逐頁簽名。',
      ['先問清楚：可以用電子簽署嗎？',0,0,'你展示電子簽署。黃經理：「噢……原來可以。」'],
      ['照印 30 份',25,3,'三十份無紙化報告，最後放喺「循環再造」箱。'],
      ['溝通：用 QR code 代替印刷','communication',25,5,3,'黃經理：「好有創意！下次講係我諗嘅。」']),
    event('chart','圖表要識做人','條線跌緊唔好睇。可以調一調個圖表，令條線睇落升緊？數字唔好郁。',
      ['堅持準確，提出加註背景',5,0,'你將跌幅同原因寫清楚。老細唔情願地點頭。'],
      ['重做簡報，但保留真實數字',20,2,'標題改成「充滿上升潛力」。數據仍然係原本嗰組。'],
      ['分析：加入同比基準及預測範圍','analysis',25,5,3,'你用兩條真實基準線證明問題所在。老細話係策略調整。'],{rework:.25}),
    event('meeting','減少會議工作小組','我決定每日開一個 40 分鐘會議，討論點樣減少會議。開會之前先開個預備會議。',
      ['建議先用一頁書面議程',5,0,'你成功將預備會議變成一封 email。'],
      ['參加兩個會議',35,4,'會議結論：下次會議討論需唔需要再開會。'],
      ['溝通：試行 5 分鐘 stand-up','communication',25,5,3,'大家五分鐘搞掂。黃經理：「我本來都係咁諗。」']),
    event('deadline','昨日之前交','管理層突然話份嘢昨日已經要。你今日做好，就寫返昨日日期啦。',
      ['問清楚實際呈交時間，保留日期',5,0,'你寫明真實時間。黃經理話只係「溝通問題」。'],
      ['優先修訂版式，保留真實日期',20,2,'新封面靚咗，但原本嘅工作仲等緊你。'],
      ['冷靜：列出任務優先次序請確認','composure',25,5,3,'佢終於揀咗真正 urgent 嗰份。'],{rework:.25}),
    event('font','戰略性字體','管理層話 Arial 睇落唔夠有策略性，轉 Times New Roman。唔係，等陣，全部轉返 Arial。',
      ['先確認一頁樣板',5,0,'你等到佢揀完先改，省返一輪重做。'],
      ['照指示全部改兩次',25,3,'佢最後話：「其實原本最好。」'],
      ['專注：建立統一樣式一次套用','focus',25,5,3,'一次過搞掂。佢以為你好有耐性。'],{rework:.25}),
    event('kpi','KPI 100%','你哋 email 回覆率要 100%。以後每收到一句「收到」，都要覆返「收到收到」。',
      ['建議只回覆需要行動嘅郵件',5,0,'收件匣終於唔再自我繁殖。'],
      ['逐封回覆',30,3,'Jason 回覆你一句「收到收到收到」。'],
      ['分析：定義有效回覆率','analysis',25,5,3,'黃經理批准新 KPI；會議紀錄寫成佢建議。']),
    event('budget','節省成本','為咗慳 $20 影印費，你幫我整理一份成本節約分析，最少十頁。',
      ['先用一行算式計成本',5,0,'一個鐘人工已經貴過 $20。佢決定遲啲再研究。'],
      ['製作十頁分析',30,4,'最後多用咗 $28 影印新報告。'],
      ['分析：列出成本效益及替代方案','analysis',25,5,3,'佢大力讚賞用半頁紙慳紙。'],{rework:.25}),
    event('teams','高效溝通','全公司推動高效溝通。以後所有決定要先寄 email、Teams 訊息、再 WhatsApp 確認。',
      ['建議單一渠道，其他只做緊急通知',5,0,'老細問你可唔可以再 WhatsApp 確認一次。'],
      ['逐個渠道發同一份文件',25,3,'May 收到三次同樣嘅「只供參考」。'],
      ['溝通：建立單一更新連結','communication',25,5,3,'成個 team 終於睇到同一版本。'],{relation:'mayRel',rel:-3}),
    event('teamwork','強制快樂','公司要提升員工幸福感。你 lunch 前幫我策劃一個 compulsory 快樂工作坊。',
      ['收集同事意見，建議自願參加',5,0,'多數同事嘅意見：唔好佔用 lunch time。'],
      ['策劃強制團建',30,3,'肥強問你可唔可以將幸福感兌換加班費。'],
      ['溝通：改為自選活動','communication',25,5,3,'氣氛真係好咗，因為冇人需要被迫快樂。'],{relation:'keungRel',rel:-3}),
    event('urgent','全部都係第一優先','呢三份嘢全部第一優先。做晒先去食飯，唔好問邊份最急。',
      ['要求確認先後次序',5,0,'最後發現得一份真係有人等。'],
      ['同時開晒三份文件',25,3,'三個螢幕，每個螢幕都係未完成。'],
      ['專注：畫出優先矩陣逐一完成','focus',25,5,3,'佢終於指出一個真實死線。'],{rework:.25}),
    event('office','辦公室座位風水','我覺得你張枱位置影響部門業績。你先將 monitor 轉向窗，再搬返原位。',
      ['先請 IT 確認電線長度',5,0,'IT 話條線唔夠長。老細取消整個計劃。'],
      ['照搬兩次',25,3,'螢幕返到原位。你隻手有啲攰。'],
      ['耐力：只移動座位試擺','stamina',25,5,3,'黃經理睇完話原位最好。']),
    event('strategy','神秘的策略','幫我整一份「數碼化策略」，要有 AI、區塊鏈、元宇宙。唔好問用途，最緊要有三個 buzzword。',
      ['先確認要解決嘅業務問題',5,0,'佢停咗十秒：「即係……數碼化囉。」'],
      ['做一份概念簡報',30,3,'封面有三個 buzzword，第二頁仲係空白。'],
      ['分析：用一個真正可衡量嘅案例','analysis',25,5,3,'管理層第一次知道份簡報想解決咩。'],{rework:.25}),
  ];
  const skillNames={analysis:'分析',communication:'溝通',focus:'專注',composure:'冷靜',stamina:'耐力'};
  function init(s,seed){
    if(!s.boss||typeof s.boss!=='object'||Array.isArray(s.boss))s.boss={};
    if(!Number.isInteger(s.boss.seed))s.boss.seed=(seed??Math.floor(Math.random()*0x7fffffff))>>>0;
    if(!Array.isArray(s.boss.history))s.boss.history=[];
    return s.boss;
  }
  const target=s=>C.openTasks(s).filter(t=>!t.penalized&&t.due>s.t).sort((a,b)=>a.due-b.due)[0];
  function next(s,endT){
    const b=init(s);
    if(s.day<1||s.day>7||endT-s.t<60||b.history.some(h=>h.day===s.day))return null;
    if(s.day===1)return events[0];
    const pool=events.slice(1).filter(e=>!b.history.some(h=>h.id===e.id));
    return pool.length?pool[((b.seed+Math.imul(s.day,2654435761))>>>0)%pool.length]:null;
  }
  function choices(s,e){
    const [pl,pm,pt]=e.practical,[cl,cm,ct]=e.comply,[sl,key,threshold,sm,st]=e.skill;
    const t=e.rework&&target(s);
    const fmt=(m,tr)=>((m?m+' 分鐘':'唔扣時間')+' · 信任 '+(tr>=0?'+':'')+tr);
    return [
      {label:pl,sub:fmt(pm,pt),value:'practical'},
      {label:cl,sub:fmt(cm,ct)+' · 精神 −3'+(t?' · '+t.name+' 重做 '+C.fmtDur(e.rework*60):'')+(e.relation?' · 同事好感 −3':''),value:'comply'},
      {label:sl,sub:fmt(sm,st)+' · '+skillNames[key]+' ≥ '+threshold,value:'skill',disabled:R.value(s,key)<threshold,why:'目前 '+skillNames[key]+' '+R.value(s,key)},
    ];
  }
  function resolve(s,e,choice){
    const b=init(s);
    if(!events.includes(e)||b.history.some(h=>h.day===s.day||h.id===e.id)||!choices(s,e).some(o=>o.value===choice&&!o.disabled))return null;
    const isSkill=choice==='skill',obey=choice==='comply';
    const [,minutes,trust,line]=isSkill?[e.skill[0],e.skill[3],e.skill[4],e.skill[5]]:e[choice];
    const deltas=[];
    for(const [key,n,label] of [['trust',trust,'Boss 信任'],['energy',obey?-3:0,'精神'],[e.relation,obey?e.rel||0:0,'同事好感']]){
      if(!key||!n)continue;
      const before=s[key];C.adjust(s,key,n);deltas.push([label,s[key]-before]);
    }
    const t=obey&&e.rework&&target(s);
    const rework=t?e.rework:0;
    if(t)t.hours+=rework;
    const record={id:e.id,day:s.day,title:e.title,choice,minutes,rework,task:t?.name||null,skill:isSkill};
    b.history.push(record);
    s.t+=minutes;
    C.dayLog(s).events.push('管理荒謬令：'+e.title+' · '+minutes+' 分鐘'+(t?' · '+t.name+' 加 '+C.fmtDur(rework*60):''));
    return {...record,line,deltas};
  }
  function total(s){const h=init(s).history;return {count:h.length,minutes:h.reduce((n,r)=>n+r.minutes,0),rework:h.reduce((n,r)=>n+r.rework*60,0),avoided:h.filter(r=>r.choice!=='comply').length}}
  OM.boss={events,init,next,choices,resolve,total};
})(typeof window!=='undefined'?window:globalThis);
