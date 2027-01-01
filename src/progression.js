/* Office Madness: persistent equipment and optional, attribute-driven work
   missions. Pure gameplay rules, no UI or storage dependency. */
(function(root){
  const OM=root.OM=root.OM||{}, C=OM.core, R=OM.rpg;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const int=(n,fallback=0)=>typeof n==='number'&&Number.isFinite(n)?Math.trunc(n):fallback;
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const SLOTS={clothes:'服裝',laptop:'電腦',accessory:'配件'};
  const ITEMS=[
    {id:'shirt',name:'熨貼恤衫',english:'Smart shirt',slot:'clothes',price:240,description:'由睡衣樣變專業樣。傾偈同見客更有說服力。',stats:{charisma:8},efficiency:0},
    {id:'suit',name:'度身西裝',english:'Tailored suit',slot:'clothes',price:1250,description:'開會一企起身，成間房都望住你。',stats:{charisma:18,communication:4,negotiation:5},efficiency:0},
    {id:'basic_laptop',name:'輕便工作手提電腦',english:'Work laptop',slot:'laptop',price:580,description:'唔使等 Excel load 到天荒地老。',stats:{analysis:5,technical:5},efficiency:.12},
    {id:'pro_laptop',name:'專業工作站手提電腦',english:'Pro workstation',slot:'laptop',price:2100,description:'大型報表同時開十個視窗都冇問題。',stats:{analysis:12,focus:6,technical:10},efficiency:.25},
    {id:'headphones',name:'降噪耳機',english:'Noise-cancelling headphones',slot:'accessory',price:390,description:'隔離位開會開到震天響，你都可以集中精神。',stats:{focus:10,composure:4},efficiency:0},
    {id:'smartwatch',name:'智能手錶',english:'Smartwatch',slot:'accessory',price:680,description:'定時提醒休息、行多兩步，捱長時間工作冇咁攰。',stats:{stamina:12,composure:5,timeManagement:6},efficiency:0},
    {id:'briefcase',name:'行政公事包',english:'Executive briefcase',slot:'accessory',price:890,description:'拎住去見客，文件同氣場一樣齊整。',stats:{charisma:9,communication:8,leadership:5},efficiency:0}
  ];
  const byItem=new Map(ITEMS.map(i=>[i.id,i]));
  const MISSIONS=[
    {id:'reconcile',name:'核對上個月退款數',english:'Reconcile refunds',description:'財務突然發現個數唔啱，幫阿 Ling 搵出差額。',skills:['analysis','focus'],base:62,minutes:35,energy:5,reward:100,xp:20,success:{lingRel:7,trust:2},failure:{energy:-2,lingRel:-1}},
    {id:'pitch',name:'幫公司見客推介',english:'Client pitch',description:'黃經理話你識講嘢，叫你臨時頂更做簡報。',skills:['charisma','communication','negotiation'],base:46,minutes:50,energy:7,reward:190,xp:32,success:{trust:6,merit:3},failure:{trust:-3}},
    {id:'printer',name:'救返印表機死機',english:'Printer rescue',description:'成個部門排住隊等一張紙，其實未必係你份內事。',skills:['analysis','composure','technical'],base:67,minutes:25,energy:4,reward:70,xp:16,success:{keungRel:6,mayRel:3},failure:{energy:-2}},
    {id:'mediation',name:'調停跨部門爭執',english:'Office mediation',description:'兩個部門互相卸責，May 拜託你幫手講數。',skills:['communication','composure','charisma','leadership'],base:51,minutes:40,energy:6,reward:150,xp:26,success:{mayRel:7,jasonRel:3,trust:2},failure:{mayRel:-2,jasonRel:-1}},
    {id:'audit',name:'突擊內部審計',english:'Emergency audit',description:'上面話要即日查晒啲記錄，仲要搵到一個人負責。',skills:['analysis','focus','stamina'],base:37,day:3,minutes:75,energy:12,reward:280,xp:40,success:{trust:7,merit:4},failure:{trust:-4,energy:-3}},
    {id:'launch',name:'頂住全公司新系統上線',english:'System launch',description:'新系統冧咗，IT 話搵唔到原因，黃經理話「你試吓先」。',skills:['analysis','stamina','composure','technical'],base:39,day:4,minutes:70,energy:11,reward:260,xp:36,success:{trust:5,merit:4,keungRel:3},failure:{trust:-3,energy:-3}},
    {id:'handover',name:'帶隊完成突發交接',english:'Lead emergency handover',description:'兩個同事請假，你要帶住臨時小組交貨。',skills:['leadership','communication','timeManagement'],base:48,day:2,minSkill:['leadership',30],minutes:55,energy:8,reward:230,xp:38,success:{mayRel:5,lingRel:5,trust:5,merit:3},failure:{trust:-3,energy:-2}},
    {id:'vendor',name:'供應商臨時議價',english:'Vendor negotiation',description:'黃生要求即日慳成本，供應商偏偏話要加價。',skills:['negotiation','charisma','analysis'],base:45,day:2,minSkill:['negotiation',30],minutes:45,energy:6,reward:220,xp:34,success:{trust:6,merit:3},failure:{trust:-2,energy:-2}}
  ];
  const byMission=new Map(MISSIONS.map(m=>[m.id,m]));
  const LABELS={energy:'精神',trust:'Boss 信任',merit:'功績',lingRel:'阿 Ling 好感',mayRel:'May 好感',keungRel:'肥強 好感',jasonRel:'Jason 好感'};
  function init(s){
    const p=s.progression=obj(s.progression);
    p.owned=[...new Set(Array.isArray(p.owned)?p.owned.filter(id=>byItem.has(id)):[])];
    p.equipped=obj(p.equipped);
    for(const [slot,id] of Object.entries(p.equipped)){
      if(!Object.hasOwn(SLOTS,slot)||!p.owned.includes(id)||byItem.get(id)?.slot!==slot)delete p.equipped[slot];
    }
    p.days=obj(p.days);
    for(const key of Object.keys(p.days)){
      if(!/^\d+$/.test(key)||!Array.isArray(p.days[key]?.results)){delete p.days[key];continue;}
      const seen=new Set();
      p.days[key].results=p.days[key].results.filter(r=>{
        if(!r||!byMission.has(r.id)||seen.has(r.id))return false;
        seen.add(r.id);return true;
      }).slice(0,2);
    }
    return p;
  }
  function owned(s,id){return byItem.has(id)&&Array.isArray(s.progression?.owned)&&s.progression.owned.includes(id)}
  function equipped(s,id){return owned(s,id)&&s.progression?.equipped?.[byItem.get(id).slot]===id}
  const fail=reason=>({ok:false,reason});
  function buy(s,id){
    const item=byItem.get(id);
    if(!item)return fail('搵唔到呢件物品');
    if(owned(s,id))return fail('已擁有呢件物品，可以重新裝備');
    if(!Number.isFinite(s.money)||s.money<item.price)return fail('唔夠錢');
    const p=init(s);s.money-=item.price;p.owned.push(id);p.equipped[item.slot]=id;
    C.dayLog(s).events.push('買咗'+item.name+' −$'+item.price);
    return {ok:true,paid:item.price,item};
  }
  function equip(s,id){
    if(!owned(s,id))return fail('未擁有呢件物品');
    const item=byItem.get(id);init(s).equipped[item.slot]=id;
    return {ok:true,item};
  }
  function unequip(s,slot){
    if(!Object.hasOwn(SLOTS,slot))return fail('冇呢個裝備欄');
    const id=s.progression?.equipped?.[slot];
    if(!id||!equipped(s,id))return fail('呢個欄未有裝備');
    delete init(s).equipped[slot];
    return {ok:true,item:byItem.get(id)};
  }
  const active=s=>ITEMS.filter(i=>equipped(s,i.id));
  const baseValue=(s,key)=>clamp(int(key==='analysis'?s.analysis:s.rpg?.skills?.[key],20),0,100);
  const bonus=(s,key)=>active(s).reduce((sum,i)=>sum+(i.stats[key]||0),0);
  const effective=(s,key)=>clamp(baseValue(s,key)+bonus(s,key),0,100);
  const workMultiplier=s=>1+active(s).reduce((sum,i)=>sum+i.efficiency,0);
  function chance(s,id){
    const m=byMission.get(id);if(!m)return 0;
    const average=m.skills.reduce((sum,k)=>sum+effective(s,k),0)/m.skills.length;
    return clamp(Math.round(m.base+(average-20)*1.35),5,95);
  }
  function today(s){
    const results=s.progression?.days?.[String(s.day)]?.results;
    return {results:Array.isArray(results)?results:[],limit:2};
  }
  function energyCost(s,m){return Math.max(1,Math.round(m.energy*(1-Math.min(.30,Math.max(0,effective(s,'stamina')-20)*.005))))}
  const duration=(s,m)=>Math.max(1,Math.round(m.minutes*R.missionTimeMultiplier(s)));
  const reward=(s,m)=>Math.round(m.reward*R.missionRewardMultiplier(s));
  function available(s,id,endT){
    const m=byMission.get(id);if(!m)return fail('任務唔存在');
    if(s.over)return fail('遊戲已結束');
    if(!Number.isInteger(s.day)||s.day<1||s.day>7)return fail('返工先有任務');
    if(s.day<(m.day||1))return fail('Day '+m.day+' 解鎖');
    if(m.minSkill&&effective(s,m.minSkill[0])<m.minSkill[1])return fail((R.SKILLS.find(x=>x.key===m.minSkill[0])?.name||m.minSkill[0])+' ≥ '+m.minSkill[1]+' 解鎖');
    if(today(s).results.some(r=>r.id===id))return fail('今日做過呢個任務');
    if(today(s).results.length>=2)return fail('今日任務額已滿（2 個）');
    const cutoff=Math.min(Number.isFinite(endT)?endT:C.at(s.day,OM.CONFIG.clock.offTime),C.at(s.day,OM.CONFIG.clock.offTime));
    if(!Number.isFinite(s.t)||s.t<C.at(s.day,OM.CONFIG.clock.workStart)||s.t+duration(s,m)>cutoff)return fail('剩低時間唔夠');
    if(!Number.isFinite(s.energy)||s.energy<energyCost(s,m)+10+Math.max(0,-(m.failure.energy||0)))return fail('精神唔夠（要留低 10 點）');
    return {ok:true,energy:energyCost(s,m)};
  }
  function attempt(s,id,endT,roll=Math.random()){
    const a=available(s,id,endT);if(!a.ok)return a;
    if(!Number.isFinite(roll)||roll<0||roll>=1)return fail('任務抽選無效');
    const p=init(s),m=byMission.get(id),percent=chance(s,id),success=roll*100<percent;
    const record={id,success,chance:percent,minutes:duration(s,m),energy:a.energy,money:success?reward(s,m):0,xp:0,changes:[]};
    const change=(key,delta)=>{
      if(!Number.isFinite(s[key])){if(key.endsWith('Rel'))s[key]=20;else throw Error('Missing state field '+key);}
      const before=s[key];C.adjust(s,key,delta);
      record.changes.push([key,s[key]-before,LABELS[key]||key]);
    };
    s.t+=record.minutes;change('energy',-a.energy);
    for(const [key,n] of Object.entries(success?m.success:m.failure))change(key,n);
    if(record.money)s.money+=record.money;
    record.energy=-record.changes.filter(c=>c[0]==='energy').reduce((sum,c)=>sum+c[1],0);
    record.xp=R.award(s,'mission:'+s.day+':'+id,success?m.xp:5);
    const day=(p.days[String(s.day)]??={results:[]});
    day.results.push(record);
    C.dayLog(s).events.push(m.name+'：'+(success?'成功 +$'+record.money:'失敗')+'（'+percent+'%）');
    return {ok:true,...record};
  }
  function canDelegate(s,key,endT){
    if(s.day<1||s.over||!Object.hasOwn(OM.career.team,key))return fail('未能分工');
    if(effective(s,'leadership')<30)return fail('領導力 ≥ 30 解鎖');
    if(s.progression?.days?.[String(s.day)]?.delegation)return fail('今日已分工一次');
    if((s[key]||0)<35)return fail('同事好感要 ≥ 35');
    if(s.t+15>endT||s.t+15>C.at(s.day,OM.CONFIG.clock.offTime))return fail('剩低時間唔夠');
    const task=C.openTasks(s).filter(t=>!t.penalized&&t.due>s.t&&t.hours-t.progress>16/60).sort((a,b)=>a.due-b.due)[0];
    if(!task)return fail('冇足夠未完成工作');
    const workMinutes=Math.min(Math.floor((task.hours-task.progress)*60)-1,Math.round(30*R.teamWorkMultiplier(s)));
    if(workMinutes<=15)return fail('分工未必抵');
    return {ok:true,task,workMinutes};
  }
  function delegate(s,key,endT){
    const a=canDelegate(s,key,endT);if(!a.ok)return a;
    const p=init(s),day=p.days[String(s.day)]??={results:[]};
    a.task.hours-=a.workMinutes/60;s.t+=15;C.adjust(s,key,-2);
    const record={who:key,task:a.task.name,workMinutes:a.workMinutes,minutes:15};
    day.delegation=record;C.dayLog(s).events.push('分工：'+OM.career.team[key]+' · '+a.task.name+' −'+a.workMinutes+' 分鐘');
    return {ok:true,...record};
  }
  OM.progression={ITEMS,SLOTS,MISSIONS,init,owned,equipped,buy,equip,unequip,bonus,effective,workMultiplier,chance,today,available,attempt,energyCost,duration,reward,canDelegate,delegate};
})(typeof window!=='undefined'?window:globalThis);
