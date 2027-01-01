const A=require('node:assert/strict')
require('../src/config.js');require('../src/core.js');require('../src/career.js');require('../src/rpg.js');require('../src/boss.js');
try{require('../src/quick.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
const {core:C,quick:Q}=OM;
A.ok(Q,'quick challenge missing')
let run=Q.create(0); A.equal(C.fmt(run.state.t),'17:55'); A.equal(run.event.id,'paperless')
A.equal(Q.firstChoices(run).length,3); A.equal(Q.firstChoices(run)[2].disabled,false)
A.equal(Q.secondChoices(run).length,0);A.equal(Q.finish(run,'leave'),null);
const b=JSON.stringify(run.state);
let x=Q.choose(run,'practical');A.ok(x); A.equal(x.minutes,0)
A.equal(Q.choose(run,'comply'),null);A.equal(Q.secondChoices(run).length,3)
const r=Q.finish(run,'leave');A.equal(r.clock,'18:00');A.equal(r.ot,0);A.equal(r.trustDelta,0);A.equal(r.remaining,15);A.equal(r.done,false);A.equal(r.nextDue,'09:00');A.equal(Q.finish(run,'finish'),null);
run=Q.create(0);Q.choose(run,'comply');const o=Q.finish(run,'finish');A.equal(o.wasted,25);A.equal(o.clock,'18:35');A.equal(o.ot,35);A.equal(o.done,true);A.equal(o.remaining,0);A.ok(o.trustDelta>0);A.ok(o.energyDelta<0)
run=Q.create(0);Q.choose(run,'skill');const q=Q.finish(run,'handoff');A.equal(q.clock,'18:05');A.equal(q.remaining,15);A.ok(q.trustDelta>r.trustDelta);
A.notEqual(JSON.stringify(r),JSON.stringify(o));A.notEqual(Q.create(1).event.id,Q.create(0).event.id)
for(let k=0;k<Q.scenarios.length;k++){const s=Q.create(k);Q.choose(s,'comply');const p=Q.finish(s,'leave');A.ok(p.ot>=0&&p.remaining>=15);A.equal(p.nextDue,'09:00')}
A.equal(JSON.stringify(Q.create(0).state),b,'replay fresh fixture')
console.log('Quick challenge: real choice deltas, deadline preservation, no duplicate finishes, fresh replay and scenario rotation passed.')
let branches=0;
for(let k=0;k<Q.scenarios.length;k++){
  for(const response of ['practical','comply','skill'])for(const exit of ['leave','finish','handoff']){
    const run=Q.create(k),before=run.state.t,originalTask=run.task.due;
    const chosen=Q.choose(run,response);A.ok(chosen);
    A.equal(run.state.t-before,chosen.minutes);A.equal(run.task.due,originalTask);
    const result=Q.finish(run,exit);A.ok(result);
    A.equal(run.task.due,originalTask);A.equal(result.ot,run.state.t-C.at(run.state.day,1080));
    A.equal(result.wasted,chosen.minutes);A.equal(result.remaining,Q.left(run));
    A.equal(result.done,exit==='finish');A.ok(result.done?result.remaining===0:result.remaining>=15);
    branches++;
  }
}
console.log(branches+' scenario/decision/exit paths passed.')
