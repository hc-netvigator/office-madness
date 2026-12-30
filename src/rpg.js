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
  // Untrained skills are neutral. Keep bonuses modest to preserve review balance.
  const workMultiplier=s=>1+Math.min(.26,Math.max(0,value(s,'analysis')-20)*.0016+Math.max(0,value(s,'focus')-20)*.004);
  const energyMultiplier=s=>1-Math.min(.30,Math.max(0,value(s,'stamina')-20)*.005);
  function relationshipBonus(s){const v=value(s,'communication');return v>=70?3:v>=45?2:v>=25?1:0}
  const reactionBonus=s=>Math.min(1.2,Math.max(0,value(s,'composure')-20)*.024);
  function effects(s){
    return {
      analysis:'分析 ≥ 30：數學題提示；亦提升效率',
      focus:'工作效率 +'+Math.round((workMultiplier(s)-1)*100)+'%（含分析）',
      communication:'每次正面同事好感 +'+relationshipBonus(s),
      stamina:'工作精神消耗 −'+Math.round((1-energyMultiplier(s))*100)+'%',
      composure:'突擊檢查反應時間 +'+reactionBonus(s).toFixed(1)+' 秒'
    };
  }
  OM.rpg={SKILLS,init,value,level,points,award,daily,train,workMultiplier,energyMultiplier,relationshipBonus,reactionBonus,effects};
})(typeof window!=='undefined'?window:globalThis);
