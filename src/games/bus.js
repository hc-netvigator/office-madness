/* Rush-hour commute: a continuous urban route, with a real bridge, sidewalk,
   pedestrians, construction, drainage and traffic. Metres, seconds, z forward. */
(function(root){
  const OM=root.OM=root.OM||{}, FINISH=96, HALF=3.4;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  // The footbridge ramps up and down, crossing a lower service road.
  function heightAt(z){return z<20?0:z<27?(z-20)/7*2.6:z<43?2.6:z<50?(50-z)/7*2.6:0}
  const zone=z=>z<20?'街道':z<50?'行人天橋':z<55?'落橋':z<65?'過馬路':z<80?'商店街':'巴士站';
  function create(diff=0,mirror=1,limit){
    diff=clamp(diff,0,2);const M=mirror===-1?-1:1;
    const o=(kind,x,z,w,l,h)=>({kind,x:x*M,z,w,l,h});
    const obstacles=[
      o('barrier',0,10,2.4,.45,.55),o('puddle',-1.5,16,2.45,1.28,.14),
      o('cones',1.8,23,2.05,.7,.40),o('trench',0,35,6.8,1.2,.22),
      o('barrier',-1.7,46,2.4,.55,.55),o('puddle',1.5,52,2.15,1.1,.15),
      o('barrier',1.4,72,2,.5,.55),o('trench',0,83,6.8,1.1,.22),
      o('puddle',-1.4,89,2.5,1.3,.16)
    ];
    if(diff>0)obstacles.push(o('cones',-1.9,77,2,.6,.38));
    if(diff===2)obstacles.push(o('barrier',1.85,29,1.65,.45,.55));
    const people=[
      {x:-2.2,z:6,phase:.1},{x:2,z:14,phase:1.4},{x:-1.5,z:18,phase:2},
      {x:1.8,z:29,phase:3.2},{x:-1.9,z:40,phase:4.2},{x:1.6,z:69,phase:2.7},
      {x:-1.8,z:76,phase:.5},{x:2.1,z:87,phase:3.5},{x:-1.7,z:93,phase:1.1}
    ].map((p,i)=>({...p,x:p.x*M,dir:i%2?-1:1,style:i%5,pace:.6+diff*.2}));
    people.push({x:0,z:30.8,phase:1.6,dir:1,style:1,pace:.84,amp:2.15},{x:0,z:74.6,phase:3.5,dir:-1,style:3,pace:.76,amp:2.25});
    if(diff===2)people.push({x:-.4*M,z:79,phase:3,dir:-1,style:4,pace:.9});
    return {obstacles,people,diff,t:0,limit:limit??[34,28,23][diff],x:0,y:0,z:0,v:0,ground:0,cp:0,hits:0,jumps:0,grace:.1,buffer:0,over:false,success:false,msg:'趕巴士！避開途人，跳過路障',flash:2.6,step:0,camY:0,invuln:0,stun:0,mirror:M};
  }
  function personAt(p,t){return {x:clamp(p.x+Math.sin(t*p.pace+p.phase)*(p.amp??.72),-2.9,2.9),z:p.z+Math.sin(t*.65+p.phase)*.85,style:p.style,dir:p.dir,step:t*7+p.phase}}
  function signal(s){const period=[11,10,9.5][s.diff],phase=s.t%period,red=[6,6,5.8][s.diff];return {phase,walk:phase>=red,remain:phase>=red?period-phase:red-phase}}
  function carsAt(s){
    const sig=signal(s); if(sig.walk)return [];
    const car=[];
    // Drivers approach from both directions along two independent lanes. All
    // vehicles have cleared before the pedestrian walk interval begins.
    for(const [lane,start,dir,col] of [[59,0,1,'#d95552'],[62.4,.8,-1,'#e7ae43'],[59,1.4,1,'#456c94'],[62.4,0,-1,'#e5e1dc']]){
      const age=sig.phase-start; if(age<0||age>3.8)continue;
      const x=dir*(-18+age*9.7);
      car.push({x,z:lane,w:3.8,l:1.65,dir,col});
    }
    return car;
  }
  function hit(s,why){
    if(s.invuln>0)return;
    s.hits++;s.msg=why+'！返去安全位置';s.flash=1.45;
    Object.assign(s,{x:0,z:s.cp,y:0,v:0,ground:0,buffer:0,grace:.1,invuln:.48,stun:.35});
    s.camY=heightAt(s.cp);
  }
  const intersects=(x,z,o,px=.27,pz=.25)=>Math.abs(x-o.x)<o.w/2+px&&Math.abs(z-o.z)<o.l/2+pz;
  function step(s,dt,input){
    if(s.over)return;
    s.t+=dt;s.flash-=dt;s.invuln=Math.max(0,s.invuln-dt);s.stun=Math.max(0,s.stun-dt);
    if(s.t>=s.limit){s.over=true;return;}
    if(s.stun>0)return;
    if(input.jump)s.buffer=.13;
    if(s.buffer>0&&s.grace>0){s.v=5.9;s.ground=-1;s.grace=0;s.buffer=0;s.jumps++;}
    s.buffer-=dt;
    const speed=6.8*dt/Math.max(1,Math.hypot(input.x||0,input.z||0));
    s.x=clamp(s.x+(input.x||0)*speed,-HALF+.28,HALF-.28);
    s.z=clamp(s.z+(input.z||0)*speed,0,FINISH+.5);
    s.step+=Math.hypot(input.x||0,input.z||0)*dt*13;
    if(s.ground<0){s.v-=16*dt;s.y+=s.v*dt;if(s.y<=0){s.y=0;s.v=0;s.ground=0;}}
    if(s.ground===0)s.grace=.105;else s.grace=0;
    if(s.invuln<=0){
      for(const o of s.obstacles)if(intersects(s.x,s.z,o)&&s.y<o.h){hit(s,o.kind==='puddle'?'跣到水坑':o.kind==='trench'?'踩落水渠':'撞到路障');return}
      for(const p of s.people){const q=personAt(p,s.t);if(intersects(s.x,s.z,{...q,w:.57,l:.53},.26,.24)){hit(s,'撞到途人');return}}
      for(const car of carsAt(s))if(intersects(s.x,s.z,car,.28,.28)){hit(s,'撞到車');return}
    }
    for(const cp of [20,54,66,80])if(s.z>=cp&&s.cp<cp&&s.ground===0){
      s.cp=cp;s.msg='✓ 安全位置已記錄';s.flash=.85;
    }
    if(s.z>=FINISH){s.over=true;s.success=true;}
    s.camY+=(heightAt(s.z)-s.camY)*Math.min(1,dt*8);
  }
  OM.busLogic={create,step,heightAt,personAt,signal,carsAt,FINISH};
  if(!OM.games)return;

  function render(c,s){
    const W=400,H=600,eye=s.camY+5.35,cx=s.x*.78,cz=s.z-6.0;
    function pt(x,y,z){const d=z-cz,h=eye-y,k=405/Math.max(1,d*.9+h*.436);return [200+(x-cx)*k,276+(h*.9-d*.436)*k]}
    function poly(col,pts){c.beginPath();pts.forEach(p=>c.lineTo(...p));c.closePath();c.fillStyle=col;c.fill()}
    function box(x,y,z,w,h,l,top,front,side){
      const a=x-w/2,b=x+w/2,n=z-l/2,f=z+l/2,t=y+h;
      if(n<=cz+.45)return;
      const flat=(r,q)=>pt(r,t,q);
      if(eye>t)poly(top,[flat(a,n),flat(b,n),flat(b,f),flat(a,f)]);
      const u=cx<a?a:cx>b?b:null;
      if(u!==null)poly(side||front,[flat(u,n),flat(u,f),pt(u,y,f),pt(u,y,n)]);
      poly(front,[flat(a,n),flat(b,n),pt(b,y,n),pt(a,y,n)]);
    }
    function rect(x,y,w,h,col,r=0){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    function label(str,x,y,size,col='#fff'){c.fillStyle=col;c.font='800 '+size+'px system-ui,sans-serif';c.textAlign='center';c.fillText(str,x,y)}
    const sky=c.createLinearGradient(0,0,0,320);sky.addColorStop(0,'#82c7eb');sky.addColorStop(1,'#f9e2b6');rect(0,0,W,H,sky);
    c.fillStyle='#fff0bb';c.beginPath();c.arc(307,103,30,0,7);c.fill();
    for(let i=0;i<18;i++){
      const x=i*26-25-cx*2,y=112+Math.sin(i*2.19)*35;
      rect(x,y,23,200,'#93b1c2');for(let j=0;j<9;j++)rect(x+4,y+8+j*9,15,3,'#c2d7dd');
    }
    rect(0,260,W,340,'#9aa29c');
    // Ground plane under the buildings and bridge, not empty space against sky.
    for(let z=Math.min(112,Math.ceil((s.z+55)/4)*4);z>cz+1;z-=4){
      const a=Math.max(z-4,cz+.7),b=z;
      if(a>=b)continue;
      poly(Math.floor(z/4)%2?'#a8ada7':'#a3a9a3',[pt(-24,-.09,a),pt(24,-.09,a),pt(24,-.09,b),pt(-24,-.09,b)]);
      for(const dir of [-1,1]){
        const near=dir*3.45,far=dir*5.6;
        poly('#bab9af',[pt(near,-.015,a),pt(far,-.015,a),pt(far,-.015,b),pt(near,-.015,b)]);
        poly('#8c8f8b',[pt(far,-.01,a),pt(far,-.01,b),pt(far-dir*.075,-.01,b),pt(far-dir*.075,-.01,a)]);
      }
    }
    // Shop houses and apartment blocks along the route; signs and awnings.
    const signs=['冰室','藥房','茶餐廳','便利店','麵包','報紙','花店','洗衣'];
    for(let i=17;i>=0;i--)for(const dir of [-1,1]){
      const z=i*7;if(z<cz+9||z>cz+54||z>=54&&z<=66)continue;
      const x=dir*(8.9+(i%3)*.85),h=6.5+(i*7+dir*2+14)%8;
      box(x,0,z,6.5,h,6.5,'#e0d4bb',i%3===0?'#8f9fac':i%2?'#d0c5b2':'#b0b7b3','#849698');
      for(let j=1;j<h-1;j+=1.65)for(let k=-1;k<=1;k++){
        box(x+k*1.8,j+.4,z-3.28,1.35,.84,.06,'#dce6da','#405866');
      }
      if(h>4){
        box(x,0,z-3.29,5.5,1.8,.07,'#b0b6a4','#34434a');
        box(x,1.85,z-3.7,5.8,.15,1.2,'#d8b49b',i%2?'#bd5f51':'#367d75');
        const [a,b]=pt(x,2.3,z-3.73);label(signs[(i+(dir>0?3:0))%signs.length],a,b,Math.max(6,190/(z-cz+3)),'#fff5d7');
      }
    }
    // Street under the bridge, physically separate from the crossing ahead.
    if(s.z<46&&cz<36)box(0,-.23,35,28,.19,8,'#727b83','#535d64');
    // Main crossing: full width road, two lanes, zebra paint, curbs.
    if(cz<65&&s.z+45>55){
      const near=Math.max(55,cz+.5);
      if(near<65){
        box(0,-.20,(near+65)/2,44,.19,65-near,'#555d65','#41484c');
        for(let x=-20;x<20;x+=4)box(x,.015,60.6,2.2,.018,.09,'#e4dba9','#e4dba9');
        for(let x=-2.7;x<3.0;x+=.97)box(x,.025,(near+65)/2,.60,.018,65-near,'#f0f0df','#dedecb');
      }
    }
    // Continuous pavement and bridge deck. Render short trapezoids to follow ramps.
    for(let z=Math.min(104,Math.ceil((s.z+44)/2)*2);z>cz+.6;z-=2){
      let a=Math.max(z-2,cz+.55),b=z;
      if(a<55&&b>55)b=55;else if(a<65&&b>65)a=65;else if(a>=55&&b<=65)continue;
      if(a>=b)continue;
      const y0=heightAt(a),y1=heightAt(b),bridge=a>=20&&b<=50;
      const surface=(x,y,z)=>pt(x,y+.01,z);
      poly(bridge?'#b8b9b5': Math.floor(z/2)%2?'#c6c3b5':'#c1bfb1',[surface(-HALF,y0,a),surface(HALF,y0,a),surface(HALF,y1,b),surface(-HALF,y1,b)]);
      for(const dir of [-1,1]){
        const x=dir*HALF,inside=x-dir*.18;
        poly('#8d9090',[surface(x,y0,a),surface(x,y1,b),surface(inside,y1,b),surface(inside,y0,a)]);
        if(bridge){
          poly('#75838a',[pt(x,y0+.92,a),pt(x,y1+.92,b),pt(x,y1+1.03,b),pt(x,y0+1.03,a)]);
          poly('#9babb0',[pt(x,y0+.34,a),pt(x,y1+.34,b),pt(x,y1+.41,b),pt(x,y0+.41,a)]);
          box(x,y0,a,.085,1.02,.085,'#97a7ac','#5e737b');
        }
      }
      if(!bridge){for(const x of [-1.7,0,1.7])poly('#aaa99d88',[surface(x,y0,a),surface(x+.024,y0,a),surface(x+.024,y1,b),surface(x,y1,b)])}
    }
    // Street furniture and bridge supports set the continuous route in a real district.
    for(let i=15;i>=0;i--){
      const z=6+i*6;if(z<cz+2||z>s.z+36||z>53&&z<67)continue;
      for(const dir of [-1,1]){
        const x=dir*4.35;
        if(z>=22&&z<=48){
          box(dir*3.2,0,z,.33,Math.max(.25,heightAt(z)-.05),.35,'#8d9796','#717e82');
        }else{
          box(x,0,z,.13,2.9,.13,'#929d97','#5e706c');
          box(x-dir*.22,2.85,z,.55,.13,.28,'#e6dca4','#9b9d88');
          if(i%2===0){
            box(x,0,z+1.8,.67,.49,.72,'#aab09a','#697e6a');
            box(x,.4,z+1.8,.54,.23,.55,'#76966c','#557c59');
          }else{
            box(x,0,z+2,.49,.77,.47,'#839c96','#53756d');
            box(x,.77,z+2,.54,.10,.52,'#c0cac1','#b0b9ae');
          }
        }
      }
    }
    // Signal, yellow tactile paving and bus-stop shelter.
    const sig=signal(s);
    if(54>cz&&54<s.z+40){
      for(const x of [-2.9,2.9]){
        box(x,0,54,.11,2.65,.11,'#a5b2b1','#5b6868');
        box(x,2.45,54,.43,.44,.28,'#35444a',sig.walk?'#38c982':'#d44948');
      }
      box(0,.01,54,6.65,.045,.32,'#eac65a','#d4b451');
      const [u,v]=pt(0,2.35,54.1);label(sig.walk?'● 行人綠燈':'● 紅燈 · '+Math.ceil(sig.remain)+'s',u,v,Math.max(9,172/(54-cz+3)),sig.walk?'#005c37':'#a51d27');
    }
    if(96>cz&&96<s.z+48){
      box(-2.65,0,96,.12,3.0,.12,'#c4cdd0','#6b7d7b');
      box(-2.65,2.45,96,.75,.7,.17,'#edcb5d','#c44642');
      const p=pt(-2.65,2.74,95.89);label('18',...p,Math.max(7,180/(96-cz+2)),'#fff');
      box(3.9,0,98,1.1,.45,4.5,'#989c9b','#636d6b');
      box(3.9,2.6,98,1.25,.18,5.1,'#7ba2a4','#507d81');
      // parked double decker, at curb alongside the stop
      box(6.1,.1,98,2.7,4.05,8.8,'#e36c58','#bd423c','#cc4c45');
      for(const h of [1,2.7]){box(4.72,h,98,.06,1,7.9,'#314654','#314654');box(6.1,h,93.56,2.3,1,.07,'#354b5c','#354b5c')}
      for(const z of [95,101])box(6.1,0,z,2.68,.68,.75,'#2b343b','#252c31');
    }
    function pedestrian(p){
      const q=personAt(p,s.t),y=heightAt(q.z),x=q.x,z=q.z;if(z<cz+1)return;
      const shirt=['#b76d62','#467d91','#5d6d88','#e0b05e','#796e91'][q.style],swing=Math.sin(q.step)*.13;
      const [px,py]=pt(x,y+.02,z);const scale=405/(z-cz+4);c.fillStyle='#29323a44';c.beginPath();c.ellipse(px,py,Math.max(2,scale*.32),Math.max(1,scale*.13),0,0,7);c.fill();
      const skin=['#dfac87','#c69473','#e2b895','#b98561','#e7b999'][q.style];
      for(const d of [-1,1]){
        box(x+d*.14,y+.07,z+swing*d,.24,.61,.24,'#4e5157','#333b43');
        box(x+d*.14,y,z+swing*d,.29,.15,.37,'#3a3533','#2b292b');
        box(x+d*.39,y+.59,z-swing*d,.19,.57,.22,shirt,shirt);
        box(x+d*.39,y+.48,z-swing*d,.18,.17,.21,skin,skin);
      }
      box(x,y+.63,z,.63,.62,.34,shirt,shirt);
      box(x,y+1.27,z,.49,.46,.45,skin,skin);
      box(x,y+1.59,z,.53,.17,.49,'#403a36','#302c2d');
      if(q.style%2===0)box(x+.42,y+.43,z,.24,.35,.28,'#a18466','#786149');
      if(q.style===3){box(x,y+1.51,z+.02,.60,.10,.52,'#d7aa67','#a98955');box(x,y+1.61,z,.41,.13,.39,'#c7a269','#a6834e');}
      if(q.style===4){box(x,y+1.44,z-.17,.48,.26,.14,'#4d3e35','#382f2a');box(x,y+.80,z-.22,.44,.39,.18,'#895c51','#704338');}
    }
    function obstacle(o){const {x,z,w,l,h,kind}=o,y=heightAt(z);if(z<cz+1)return;
      if(kind==='puddle'){
        const surf=(a,b)=>pt(x+a,y+.026,z+b);
        poly('#488aa6aa',[surf(-w*.48,-l*.32),surf(-w*.3,-l*.55),surf(w*.38,-l*.42),surf(w*.5,l*.27),surf(w*.1,l*.5),surf(-w*.33,l*.35)]);
        poly('#d8eff4aa',[surf(-w*.29,-l*.21),surf(w*.15,-l*.22),surf(w*.21,-l*.13),surf(-w*.23,-l*.12)]);
      }else if(kind==='trench'){
        box(x,y+.012,z,w,.025,l,'#344e5c','#213946');
        box(x,y+.042,z,w-.17,.02,l*.63,'#3c7b96','#2d6680');
        box(x,y+.07,z-l/2,w,.08,.13,'#e0cc96','#c6ae7b');box(x,y+.07,z+l/2,w,.08,.13,'#e0cc96','#c6ae7b');
      }else if(kind==='cones'){
        for(const a of [-.34,.34]){
          const xx=x+w*a;box(xx,y,z,.53,.08,.53,'#8e8b82','#4c5051');box(xx,y+.08,z,.34,.21,.34,'#fc8b36','#eb6c27');box(xx,y+.29,z,.23,.10,.23,'#fbeee0','#f8e6cc');box(xx,y+.39,z,.13,.11,.13,'#fc8b36','#eb6c27');
        }
        box(x,y+.28,z,w*.75,.045,.07,'#fbdc99','#eab65b');
      }else{
        for(const a of [-.42,.42])box(x+w*a,y,z,.12,.65,.25,'#ddd0aa','#a26b41');
        box(x,y+.28,z,w,.26,.17,'#f2d275','#e3a944');
        for(let a=-w/2+.13;a<w/2;a+=.45)box(x+a,y+.29,z-.096,.20,.24,.026,'#fff3dd','#f4e9c5');
      }
    }
    const objects=[...s.obstacles.map(o=>({z:o.z,draw:()=>obstacle(o)})),...s.people.map(p=>({z:personAt(p,s.t).z,draw:()=>pedestrian(p)})),...carsAt(s).map(a=>({z:a.z,draw:()=>{
      box(a.x,0,a.z,a.w,.67,a.l,a.col,a.col,'#575f64');
      box(a.x,.62,a.z,1.85,.56,a.l*.88,'#b3d0db','#435f6a');
      for(const dx of [-1.1,1.1])box(a.x+dx,0,a.z-.79,.55,.43,.25,'#242d32','#151b20');
      box(a.x+a.dir*1.9,.27,a.z,.13,.23,a.l*.8,'#fff0b4','#edd78e');
    }}))].filter(o=>o.z>=cz+1&&o.z<s.z+42).sort((a,b)=>b.z-a.z);
    for(const obj of objects)obj.draw();
    const [shadowX,shadowY]=pt(s.x,heightAt(s.z)+.02,s.z);c.fillStyle='#22313955';c.beginPath();c.ellipse(shadowX,shadowY,28,12,0,0,7);c.fill();
    // Articulated office runner with a satchel.
    if(s.invuln>0&&Math.sin(s.t*24)>0)c.globalAlpha=.55;
    const x=s.x,z=s.z,h=heightAt(s.z)+s.y;
    for(const d of [-1,1]){
      const swing=(s.y>.01?.26:Math.sin(s.step)*.23)*d;
      box(x+d*.17,h+.07,z+swing,.28,.65,.31,'#43476a','#283356');
      box(x+d*.17,h,z+swing,.31,.18,.48,'#342b43','#18162c');
      box(x+d*.52,h+.62,z-swing,.25,.66,.31,'#e4f4ff','#d6e9ff');
      box(x+d*.52,h+.52,z-swing,.24,.22,.29,'#ffc398','#ef9b69');
    }
    box(x,h+.68,z,.82,.74,.48,'#7eb7ff','#3165cc');
    box(x,h+.77,z-.29,.63,.55,.24,'#9b5d36','#743e32');
    box(x,h+.94,z-.425,.17,.13,.04,'#fff','#ffcd50');
    box(x,h+1.43,z,.78,.63,.69,'#ffd8ac','#ffb47a');
    box(x,h+1.61,z,.85,.54,.77,'#493853','#2a2338');
    box(x-.18,h+2.12,z+.09,.58,.13,.52,'#54405e','#413048');
    c.globalAlpha=1;
    // The actual signal stays readable from both approaches.
    if(s.z>=49&&s.z<66){rect(94,67,212,30,sig.walk?'#126442e8':'#842d32ee',9);label(sig.walk?'行人綠燈 · 快步過路':'紅燈 · 留意行車',200,88,15)}
    if(s.flash>0){rect(48,104,304,32,'#182934e8',9);label(s.msg,200,125,15)}
  }
  OM.games.bus={start(host,params,done){
    const s=create(params.diff??Math.min(2,(params.day||1)-1),Math.random()<.5?-1:1,params.total);
    OM.debug.bus=s;
    host.innerHTML=`<div class="skybus"><canvas></canvas><div class="busHud"><b></b><span></span><div><i></i></div></div>
      <div class="bpad" aria-label="方向搖桿"><i></i></div><button class="bjump">跳躍 ↑</button></div>`;
    const $=q=>host.querySelector(q),cv=$('canvas'),pad=$('.bpad'),knob=$('.bpad i'),jump=$('.bjump');
    const c=cv.getContext('2d');
    cv.width=800;cv.height=1200;c.scale(2,2);
    const keys=new Set(),input={x:0,z:0,jump:false};
    let id=null,dx=0,dz=0;
    function reset(){keys.clear();id=null;dx=dz=0;knob.style.transform='';input.jump=false;}
    function key(e){
      if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))return;
      e.preventDefault();
      if(e.type==='keyup')keys.delete(e.code);
      else if(!e.repeat){keys.add(e.code);if(e.code==='Space')input.jump=true;}
    }
    function move(e){
      if(e.pointerId!==id)return;
      const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,z=1-(e.clientY-r.top)/r.height*2;
      const m=Math.max(.65,Math.hypot(x,z));dx=x/m;dz=z/m;
      if(Math.abs(dx)<.16)dx=0;if(Math.abs(dz)<.16)dz=0;
      knob.style.transform='translate('+dx*66+'%,'+(-dz*66)+'%)';
    }
    pad.onpointerdown=e=>{id=e.pointerId;pad.setPointerCapture(id);move(e);};
    pad.onpointermove=move;
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===id){id=null;dx=dz=0;knob.style.transform='';}};
    jump.onpointerdown=e=>{e.preventDefault();input.jump=true;};
    jump.onclick=e=>{if(!e.detail)input.jump=true;};
    document.addEventListener('keydown',key);document.addEventListener('keyup',key);
    document.addEventListener('officepause',reset);window.addEventListener('blur',reset);
    const pressed=(a,b)=>Number(keys.has('Arrow'+a)||keys.has('Key'+b));
    const leave=params.leaveT??450,fmt=OM.core.fmt;
    const stop=OM.g.loop(dt=>{
      input.x=dx+pressed('Right','D')-pressed('Left','A');
      input.z=dz+pressed('Up','W')-pressed('Down','S');
      const cp=s.cp,hits=s.hits,jumps=s.jumps;
      const n=Math.ceil(dt*100);
      for(let i=0;i<n;i++){step(s,dt/n,input);input.jump=false;}
      if(hits!==s.hits)OM.audio.impact();
      else if(cp!==s.cp)OM.audio.good();
      else if(jumps!==s.jumps)OM.audio.jump();
      render(c,s);
      const now=fmt(leave+Math.floor(15*s.t/s.limit));
      $('.busHud b').textContent=now+' → '+fmt(leave+15);
      $('.busHud span').textContent=zone(s.z)+' · '+Math.max(0,Math.ceil(s.limit-s.t))+'s';
      $('.busHud i').style.width=Math.max(0,Math.min(100,s.z/FINISH*100))+'%';
      if(s.over)done({success:s.success,hits:s.hits,title:now+(s.success?'　上到車！':'　架車走咗……'),
        text:'跑咗 '+Math.round(s.z)+' / '+FINISH+' 米 · 碰撞 '+s.hits+' 次 · 用咗 '+s.t.toFixed(1)+' 秒'});
    });
    return ()=>{stop();document.removeEventListener('keydown',key);document.removeEventListener('keyup',key);
      document.removeEventListener('officepause',reset);window.removeEventListener('blur',reset);};
  }};
})(globalThis);
