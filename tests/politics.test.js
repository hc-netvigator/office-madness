const assert=require('node:assert/strict');
require('../src/config.js');require('../src/core.js');require('../src/career.js');require('../src/rpg.js');
try{require('../src/politics.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
const {core:C,career,rpg:R,politics:P}=OM;
assert.ok(P,'Office Politics module missing');
const fresh=(day=2)=>{const s=C.newState();career.init(s);R.init(s);s.day=day;s.t=C.at(day,570);P.init(s,123);return s};
assert.equal(Object.keys(P.profiles).length,4);
assert.ok(P.events.length>=10);
let s=fresh();
assert.equal(P.next(s,s.t+44),null);
assert.equal(P.next(fresh(1),C.at(1,720)),null);
assert.equal(P.next(fresh(8),C.at(8,720)),null);
const first=P.next(s,s.t+90);
assert.ok(first);
assert.equal(first.id,P.next(JSON.parse(JSON.stringify(s)),s.t+90).id);
assert.notDeepEqual(P.routine(s,'jason').position,P.routine({...s,t:C.at(2,930)},'jason').position);
let ids=new Set();
for(let day=2;day<=7;day++){
 s.day=day;s.t=C.at(day,570);
 const e=P.next(s,s.t+90);
 assert.ok(e&&!ids.has(e.id));ids.add(e.id);
 const opts=P.choices(s,e);assert.equal(opts.length,3);
 assert.ok(opts.every(o=>o.label&&o.sub&&o.value));
 const r=P.resolve(s,e,'ignore');assert.ok(r);
 assert.equal(s.t,C.at(day,570)+r.minutes);
 assert.equal(P.next(s,s.t+90),null);
 assert.equal(P.resolve(s,e,'ignore'),null);
}
assert.equal(P.total(s).count,6);
assert.ok(P.total(s).minutes>=0);
const theft=P.events.find(e=>e.id==='credit');
s=fresh(); s.merit=20;
let lo=P.choices(s,theft).find(o=>o.value==='challenge').chance;
s.analysis=75;
let hi=P.choices(s,theft).find(o=>o.value==='challenge').chance;
assert.ok(hi>lo);
s=fresh();s.merit=20;
const ignored=P.resolve(s,theft,'ignore');
assert.ok(ignored&&s.merit<20&&P.total(s).stolen>0&&P.total(s).rivalScore>0);
s=fresh();s.merit=20;s.analysis=100;
let roll=()=>0;
const saved=P.resolve(s,theft,'challenge',roll);
assert.equal(saved.success,true);assert.ok(s.merit>20);assert.ok(P.total(s).credits>0);
s=fresh();const failed=P.resolve(s,theft,'challenge',()=>.999);
assert.equal(failed.success,false);
const blame=P.events.find(e=>e.id==='blame');
s=fresh();const job=C.addTask(s,{id:'one',name:'Report',hours:1,progress:.8,due:C.at(2,1080)});
const r=P.resolve(s,blame,'ignore');
assert.ok(r.workMinutes<0);assert.ok(job.hours>1);assert.equal(job.progress,.8);
const help=P.events.find(e=>e.id==='help');
s=fresh();const job2=C.addTask(s,{id:'two',name:'Report',hours:1,progress:.9,due:C.at(2,1080)});
const helped=P.resolve(s,help,'challenge',()=>0);
assert.ok(helped.workMinutes>0);assert.ok(job2.hours-job2.progress>0);assert.equal(job2.doneAt,null);
assert.ok(P.total(s).support>0);
const old=C.newState();old.money=321;P.init(old,22);assert.equal(old.money,321);assert.equal(P.total(old).count,0);
assert.ok(Object.values(P.profiles).every(p=>p.name&&p.role&&p.agenda));
const clone=fresh();const q=P.next(clone,clone.t+90);const a=JSON.parse(JSON.stringify(clone));const b=JSON.parse(JSON.stringify(clone));
assert.deepEqual(P.resolve(a,q,'challenge'),P.resolve(b,q,'challenge'));
assert.deepEqual(a,b);
assert.equal(P.resolve(fresh(),theft,'nonexistent'),null);
console.log('Office Politics: profiles, routines, event bounds, persistent seed, skill odds, credit theft, workload and help, deterministic resolution, and migration passed.');

let tested=0;
for(const e of P.events)for(const choice of ['ignore','trade','challenge'])for(const roll of [0,.999]){
 for(const hasTask of [true,false]){
  const s=fresh();
  if(hasTask)C.addTask(s,{id:'test',name:'Test task',hours:1,progress:.8,due:C.at(2,1080)});
  const t0=s.t;
  const r=P.resolve(s,e,choice,()=>roll);assert.ok(r,e.id+' '+choice);
  assert.ok(r.line&&r.minutes>=0&&r.minutes<=45);
  assert.equal(s.t,t0+r.minutes);
  for(const key of ['energy','trust','mayRel','keungRel','jasonRel','lingRel','merit'])
    assert.ok(Number.isFinite(s[key])&&s[key]>=0&&(key==='merit'||s[key]<=100));
  if(hasTask){assert.ok(s.tasks[0].hours>s.tasks[0].progress);assert.equal(s.tasks[0].doneAt,null);}
  else assert.equal(r.workMinutes,0);
  assert.equal(P.total(s).count,1);tested++;
 }
}
for(const id of Object.keys(P.profiles))for(const minute of [540,660,810,960]){
 const [x,y]=P.routine({...fresh(),t:C.at(2,minute)},id).position;
 assert.ok(x>=12&&x<=228&&y>=92&&y<=228);
 assert.ok(![[17,107,89,143],[150,107,221,143],[21,184,93,219],[148,184,220,219],[100,68,139,92]].some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b));
}
console.log('All '+tested+' politics outcome paths tested with/without open work; routine locations are walkable.');
