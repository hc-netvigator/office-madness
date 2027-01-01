const assert=require('node:assert/strict');
require('../src/config.js');require('../src/core.js');require('../src/career.js');require('../src/rpg.js');
// A missing module should make the first assertion fail rather than silently pass.
try{require('../src/boss.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
const {core:C,career:RPG,rpg:R,boss:B}=OM;
assert.ok(B,'Boss decisions module is missing');
const state=(day=1)=>{const s=C.newState();RPG.init(s);R.init(s);s.day=day;s.t=C.at(day,570);B.init(s,17);return s};
let s=state();
assert.ok(B.events.length>=12,'at least 12 decisions');
assert.equal(B.next(s,C.at(1,600)),null,'no event in short window');
let e=B.next(s,C.at(1,720));
assert.equal(e.id,'paperless','first day has a recognisable intro');
assert.equal(B.choices(s,e).length,3);
assert.equal(B.choices(s,e)[2].disabled,true,'skill option cannot be exploited');
assert.equal(B.resolve(s,e,'skill'),null);
const start=s.t, trust=s.trust;
const r=B.resolve(s,e,'comply');
assert.ok(r.minutes>=20);assert.equal(s.t,start+r.minutes);
assert.ok(s.trust>trust);assert.equal(B.total(s).count,1);
assert.equal(B.total(s).minutes,r.minutes);
assert.equal(B.resolve(s,e,'comply'),null,'no double rewards');
assert.equal(B.next(s,C.at(1,1080)),null,'one per day');
const restored=JSON.parse(JSON.stringify(s));restored.day=2;restored.t=C.at(2,540);
assert.equal(B.next(restored,C.at(2,720)).id,B.next(JSON.parse(JSON.stringify(restored)),C.at(2,720)).id);
const ids=new Set([e.id]);
for(let d=2;d<=7;d++){restored.day=d;restored.t=C.at(d,540);const v=B.next(restored,C.at(d,720));assert.ok(v&&!ids.has(v.id));ids.add(v.id);assert.ok(B.resolve(restored,v,'practical'))}
assert.equal(B.total(restored).count,7);
s=state();s.rpg.skills.communication=30;e=B.next(s,C.at(1,720));assert.equal(B.choices(s,e)[2].disabled,false);
assert.ok(B.resolve(s,e,'skill').skill);assert.equal(B.total(s).count,1);
s=state(3);const re=B.events.find(x=>x.rework);const task=C.addTask(s,{id:'real',name:'Real task',hours:2,due:C.at(3,1080),progress:1});
let options=B.choices(s,re);assert.match(options.find(v=>v.value==='comply').sub,/Real task/);
const z=B.resolve(s,re,'comply');assert.ok(z.rework>0);assert.equal(task.hours,2+z.rework);assert.equal(task.progress,1);
s=state(3);const empty=B.resolve(s,re,'comply');assert.equal(empty.rework,0);assert.ok(empty.minutes>0);
const old=C.newState();old.money=322;B.init(old,24);assert.equal(old.money,322);assert.equal(B.total(old).count,0);
console.log('Boss directives: variety, timing, skill gates, idempotence, save-safe history, time, trust, rework and migration passed.');
