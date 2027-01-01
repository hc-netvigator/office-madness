/* A fully isolated 17:55 vignette. Reuses the actual career/boss/clock
   rules but never reads or writes the career or Arcade save. */
(function(root){
  const OM=root.OM,C=OM.core,R=OM.rpg,B=OM.boss,DAY=3;
  const scenarios=['paperless','meeting','chart','font','budget','urgent','kpi','strategy','teams','deadline','office','teamwork'];
  const OFF=C.at(DAY,18*60),DUE=C.at(DAY+1,9*60);
  function create(index=0){
    const n=((Math.trunc(index)%scenarios.length)+scenarios.length)%scenarios.length;
    const event=B.events.find(e=>e.id===scenarios[n]);
    const state=C.newState();
    OM.career.init(state);R.init(state);B.init(state,1720+n);
    Object.assign(state,{day:DAY,t:OFF-5,energy:65,trust:50});
    // A sample trained employee demonstrates how one attribute can unlock
    // a better response, without spending the player's real XP.
    const skill=event.skill[1];if(skill==='analysis')state.analysis=25;else state.rpg.skills[skill]=25;
    const task=C.addTask(state,{id:'short-report',key:'short-report',name:'聽朝季報',hours:1,progress:.75,due:DUE,assigned:C.at(DAY,9*60),penalty:{trust:-8,warning:1}});
    return {index:n,event,state,task,phase:'first',first:null,result:null,initial:{energy:state.energy,trust:state.trust}};
  }
  function firstChoices(run){return run.phase==='first'?B.choices(run.state,run.event):[]}
  function choose(run,value){
    if(run.phase!=='first')return null;
    const r=B.resolve(run.state,run.event,value);if(!r)return null;
    run.first=r;run.phase='second';return r;
  }
  const left=run=>Math.max(0,Math.round((run.task.hours-run.task.progress)*60));
  const leaveTime=(s,extra=0)=>Math.max(OFF,s.t+extra);
  function secondChoices(run){
    if(run.phase!=='second')return [];
    const s=run.state,m=left(run);
    return [
      {label:'打卡走人，聽朝再做',sub:C.fmt(leaveTime(s))+' 離開 · 季報仍欠 '+m+' 分鐘',value:'leave'},
      {label:'留低做埋季報',sub:C.fmt(leaveTime(s,m))+' 離開 · 交件完成 · 信任 +2',value:'finish'},
      {label:'先交進度同明早安排，再走',sub:C.fmt(leaveTime(s,5))+' 離開 · 仍欠 '+m+' 分鐘 · 信任 +1',value:'handoff'}
    ];
  }
  function finish(run,choice){
    if(run.phase!=='second'||!secondChoices(run).some(o=>o.value===choice))return null;
    const s=run.state,task=run.task;
    if(choice==='finish'){
      const n=left(run), w=C.workOn(task,n,1);
      task.progress+=w.gained;s.t+=w.used;task.doneAt=s.t;task.submitted=true;
      C.adjust(s,'trust',2);C.adjust(s,'energy',-C.energyCost(w.used,s.t>OFF));
      if(C.isOnTime(task.doneAt,task.due))s.stats.tasksOnTime++;
    }else if(choice==='handoff'){s.t+=5;C.adjust(s,'trust',1);C.adjust(s,'energy',-1);}
    s.t=Math.max(OFF,s.t);
    const ot=Math.max(0,s.t-OFF);
    s.stats.otMinutes=ot;s.stats.onTimeLeaves=Number(ot===0);C.dayLog(s).leave=s.t;
    const submitted=task.doneAt!=null,remaining=left(run);
    const headline=ot===0?(submitted?'準時交件之神':'準時放工之神'):ot<=5?'職場生還者':submitted?'辦公室最後一個人':'老細嘅時間管理受害者';
    const r={headline,clock:C.fmt(s.t),ot,wasted:run.first.minutes,trustDelta:s.trust-run.initial.trust,energyDelta:s.energy-run.initial.energy,remaining,done:submitted,nextDue:C.fmt(task.due),event:run.event.title,outcome:run.first.line,choice,decision:run.first.choice,task:task.name};
    run.phase='done';run.result=r;return r;
  }
  OM.quick={scenarios,create,firstChoices,choose,secondChoices,finish,left};
})(typeof window!=='undefined'?window:globalThis);
