const assert=require('node:assert/strict');
require('../src/config.js');require('../src/core.js');require('../src/games/bus.js');require('./commute_routes.js');
const B=OM.busLogic;
for(const diff of [0,1,2])for(const mirror of [-1,1]){
  let s=B.create(diff,mirror);
  for(let i=0;i<300&&!s.over;i++){const a=CommuteQA.plan(s,B,6,14,.17);s=CommuteQA.segment(s,a,.17,B)}
  assert.ok(s.success,'route not winnable '+JSON.stringify({diff,mirror,z:s.z,t:s.t,hits:s.hits}));
  assert.equal(s.hits,0);assert.ok(s.jumps>=2);assert.ok(s.t<s.limit);
  console.log('PASS difficulty',diff,'orientation',mirror,'time',s.t.toFixed(1),'jumps',s.jumps);
}
