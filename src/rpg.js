/* RPG progression: skills are gameplay modifiers, not decoration. No DOM or
   storage dependency; the existing morning checkpoint persists RPG state. */
(function (root) {
  const OM=root.OM=root.OM||{};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const integer=(n,d=0)=>Number.isFinite(Number(n))?Math.max(0,Math.floor(Number(n))):d;
  const SKILLS=[
    {key:'analysis',name:'分析',english:'Analysis',note:'計數提示、工作效率'},
    {key:'focus',name:'專注',english:'Focus',note:'工作效率'},
    {key:'communication',name:'溝通',english:'Communication',note:'同事正面好感加成'},
    {key:'stamina',name:'耐力',english:'Stamina',note:'減少工作精神消耗'},
    {key:'composure',name:'冷靜',english:'Composure',note:'突擊檢查反應時間'},
    {key:'charisma',name:'魅力',english:'Charisma',note:'人際及任務成功率'},
    {key:'technical',name:'IT 技術',english:'Technical',note:'技術任務及小遊戲時間',specialist:true},
    {key:'leadership',name:'領導力',english:'Leadership',note:'團隊分擔工作及領導任務',specialist:true},
    {key:'negotiation',name:'談判',english:'Negotiation',note:'額外任務報酬及死線談判',specialist:true},
    {key:'timeManagement',name:'時間管理',english:'Time Management',note:'縮短任務及訪問用時',specialist:true},
    {key:'stealth',name:'潛行',english:'Stealth',note:'老細發現你嘅速度',specialist:true},
  ];
  function init(s){
    if(!s.rpg||typeof s.rpg!=='object'||Array.isArray(s.rpg))s.rpg={};
    const r=s.rpg;
    r.xp=integer(r.xp);r.spent=clamp(integer(r.spent),0,Math.floor(r.xp/100)*2);
    if(!r.skills||typeof r.skills!=='object'||Array.isArray(r.skills))r.skills={};
    if(!r.earned||typeof r.earned!=='object'||Array.isArray(r.earned))r.earned={};
    if(!r.daily||typeof r.daily!=='object'||Array.isArray(r.daily))r.daily={};
    s.analysis=clamp(integer(s.analysis,20),0,100);
    for(const {key} of SKILLS)if(key!=='analysis')r.skills[key]=clamp(integer(r.skills[key],20),0,100);
    return r;
  }
  function value(s,key){return key==='analysis'?clamp(integer(s.analysis,20),0,100):clamp(integer(s.rpg?.skills?.[key],20),0,100)}
  function level(s){return 1+Math.floor(integer(s.rpg?.xp)/100)}
  function points(s){return Math.max(0,(level(s)-1)*2-integer(s.rpg?.spent))}
  function award(s,key,xp){
    const r=init(s);xp=integer(xp);
    if(xp<=0||typeof key!=='string'||!key||Object.hasOwn(r.earned,key))return 0;
    r.earned[key]=xp;r.xp+=xp;return xp;
  }
  function daily(s,key,xp,max){
    const r=init(s), day=String(s.day);r.daily[day]??={};
    const count=integer(r.daily[day][key]);if(count>=max)return 0;
    const gained=award(s,'daily:'+day+':'+key+':'+count,xp);
    if(gained)r.daily[day][key]=count+1;
    return gained;
  }
  function train(s,key){
    const r=init(s);if(!SKILLS.some(a=>a.key===key)||points(s)<1||value(s,key)>=100)return false;
    const v=Math.min(100,value(s,key)+5);
    if(key==='analysis')s.analysis=v;else r.skills[key]=v;
    r.spent++;return true;
  }
  const effective=(s,key)=>OM.progression?.effective(s,key)??value(s,key);
  // Untrained skills are neutral. Keep bonuses modest to preserve review balance.
  const workMultiplier=s=>(1+Math.min(.26,Math.max(0,effective(s,'analysis')-20)*.0016+Math.max(0,effective(s,'focus')-20)*.004))*(OM.progression?.workMultiplier(s)??1);
  const energyMultiplier=s=>1-Math.min(.30,Math.max(0,effective(s,'stamina')-20)*.005);
  function relationshipBonus(s){const v=effective(s,'communication');return (v>=70?3:v>=45?2:v>=25?1:0)+Math.min(3,Math.floor(Math.max(0,effective(s,'charisma')-20)/5))}
  const reactionBonus=s=>Math.min(1.2,Math.max(0,effective(s,'composure')-20)*.024);
  const growth=(s,key)=>Math.max(0,effective(s,key)-20);
  const technicalSeconds=s=>Math.min(8,Math.floor(growth(s,'technical')/5));
  const missionTimeMultiplier=s=>1-Math.min(.25,growth(s,'timeManagement')*.005);
  const missionRewardMultiplier=s=>1+Math.min(.20,growth(s,'negotiation')*.004);
  const stealthMultiplier=s=>1-Math.min(.35,growth(s,'stealth')*.006);
  const teamWorkMultiplier=s=>1+Math.min(.50,growth(s,'leadership')*.01);
  const negotiationThreshold=(s,base)=>Math.max(base-15,base-Math.floor(growth(s,'negotiation')/2));
  function effects(s){
    return {
      analysis:'分析 ≥ 30：數學題提示；亦提升效率、解鎖管理令對策',
      focus:'工作效率 +'+Math.round((workMultiplier(s)-1)*100)+'%（含分析） · 解鎖管理令對策',
      communication:'每次正面同事好感 +'+relationshipBonus(s)+' · 解鎖管理令對策',
      stamina:'工作精神消耗 −'+Math.round((1-energyMultiplier(s))*100)+'% · 解鎖管理令對策',
      composure:'突擊檢查反應時間 +'+reactionBonus(s).toFixed(1)+' 秒 · 解鎖管理令對策',
      charisma:'人際互動、政治及社交任務成功率；配合服裝增加好感',
      technical:'技術小遊戲時間 +'+technicalSeconds(s)+' 秒 · IT 任務成功率',
      leadership:'同事分擔工作 +'+Math.round((teamWorkMultiplier(s)-1)*100)+'% · 30 解鎖帶隊及主動分工',
      negotiation:'任務報酬 +'+Math.round((missionRewardMultiplier(s)-1)*100)+'% · 死線談判所需信任 '+negotiationThreshold(s,50)+'（原 50）',
      timeManagement:'額外任務耗時 −'+Math.round((1-missionTimeMultiplier(s))*100)+'% · 每次普通訪問至少 5 分鐘',
      stealth:'逃亡被發現速度 −'+Math.round((1-stealthMultiplier(s))*100)+'%（近身仍會被捉）'
    };
  }
  OM.rpg={SKILLS,init,value,effective,level,points,award,daily,train,workMultiplier,energyMultiplier,relationshipBonus,reactionBonus,technicalSeconds,missionTimeMultiplier,missionRewardMultiplier,stealthMultiplier,teamWorkMultiplier,negotiationThreshold,effects};
})(typeof window!=='undefined'?window:globalThis);
