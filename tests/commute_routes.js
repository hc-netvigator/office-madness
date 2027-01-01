/* Test-only beam planner. No collision bypass and no modifications to physics. */
(function(root){
  function segment(s,a,secs,B){
    const copy=JSON.parse(JSON.stringify(s));const n=Math.ceil(secs*120);
    for(let i=0;i<n&&!copy.over;i++)B.step(copy,secs/n,{x:a[0],z:a[1],jump:a[2]&&i===0});
    return copy;
  }
  function plan(s,B,depth=6,width=18,secs=.17){
    const actions=[[0,1,false],[-1,1,false],[1,1,false],[-1,0,false],[1,0,false],[0,0,false],[0,1,true],[-1,1,true],[1,1,true]];
    const h=s.hits;
    let beam=[{s,path:[],score:0}];
    const evaluate=(q)=>q.z-0.12*Math.abs(q.x)-(q.hits-h)*90+(q.success?100:0)-(q.over&&!q.success?100:0);
    for(let d=0;d<depth;d++){
      const pool=[],seen=new Set();
      for(const n of beam)for(const a of actions){
        if(a[2]&&n.s.ground<0)continue;
        const q=segment(n.s,a,secs,B);if(q.hits>h||q.over&&!q.success)continue;
        const path=[...n.path,a],sc=evaluate(q);
        pool.push({s:q,path,score:sc});
      }
      pool.sort((a,b)=>b.score-a.score);
      beam=[];
      for(const k of pool){const q=k.s,key=[Math.round(q.z*2),Math.round(q.x*2),Math.round(q.y*3),q.ground].join(':');if(seen.has(key))continue;seen.add(key);beam.push(k);if(beam.length>=width)break;}
      if(!beam.length)return [0,0,false];
      if(beam[0].s.success)return beam[0].path[0];
    }
    return beam[0]?.path[0]??[0,0,false];
  }
  root.CommuteQA={plan,segment};
})(globalThis);
