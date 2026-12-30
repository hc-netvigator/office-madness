/* Skyway Sprint. Metres, seconds, Y up, Z towards the terminus. */
(function(root){
  const OM=root.OM=root.OM||{};
  const last=12;
  function create(diff=0,mirror=1,limit){
    const xs=[0,0,2,0,0,-2,-2,0,0,2,0,-2,0];
    const ys=[0,.35,.7,.7,.7,1.1,1.5,1.5,1.5,1.85,1.5,1.9,2.25];
    const pads=xs.map((x,i)=>{
      const safe=i%4===0;
      return {x:x*mirror,base:x*mirror,z:i*5,y:ys[i],w:safe?5.4:([4,3.5,3][diff]-(i===6?.45:0)),
        length:safe?4.4:[3.95,3.55,3.25][diff],safe,
        move:i===5||i===10||(diff===2&&i===2),
        crumble:i===7||i===11||(diff>0&&i===3),life:null};
    });
    return {pads,diff,t:0,limit:limit||[45,36,29][diff],x:0,y:0,z:0,v:0,ground:0,cp:0,hits:0,
      grace:.1,buffer:0,over:false,success:false,msg:'向前行，跳上第一格！',flash:2.6,step:0,camY:0};
  }
  const on=(p,x,z)=>Math.abs(x-p.x)<=p.w/2+.13&&Math.abs(z-p.z)<=p.length/2+.13;
  function step(s,dt,input){
    if(s.over)return;
    s.t+=dt;s.flash-=dt;
    if(s.t>=s.limit){s.over=true;return;}
    for(const [i,p] of s.pads.entries()){
      if(p.move){
        const old=p.x;
        p.x=p.base+Math.sin(s.t*(1.4+.35*s.diff)+i)*(.85+s.diff*.25);
        if(s.ground===i)s.x+=p.x-old;
      }
      if(p.life!==null)p.life-=dt;
    }
    if(input.jump)s.buffer=.14;
    if(s.buffer>0&&s.grace>0){
      s.v=10;s.ground=-1;s.grace=0;s.buffer=0;s.jumps=(s.jumps||0)+1;
    }
    s.buffer-=dt;
    const speed=7.05*dt/Math.max(1,Math.hypot(input.x,input.z));
    s.x+=input.x*speed;s.z+=input.z*speed;
    s.step+=Math.hypot(input.x,input.z)*dt*13;
    if(s.ground>=0){
      const p=s.pads[s.ground];
      if(!on(p,s.x,s.z)||p.life!==null&&p.life<=0)s.ground=-1;
    }
    if(s.ground<0){
      s.grace-=dt;
      const prev=s.y;
      s.v-=24*dt;s.y+=s.v*dt;
      if(s.v<=0)s.pads.forEach((p,i)=>{
        if((p.life===null||p.life>0)&&prev>=p.y&&s.y<=p.y&&on(p,s.x,s.z)){
          s.ground=i;s.y=p.y;s.v=0;
          if(p.crumble&&p.life===null)p.life=[2.5,1.75,1.25][s.diff];
          if(p.safe&&i>s.cp){s.cp=i;s.msg='✓ 已存低位置　'+i/4+' / 3';s.flash=1.2;}
          if(i===last){s.success=true;s.over=true;}
        }
      });
    }
    if(s.ground>=0)s.grace=.105;
    if(s.y<s.camY-3.3){
      const p=s.pads[s.cp];s.hits++;
      Object.assign(s,{x:p.x,y:p.y,z:p.z,ground:s.cp,v:0,grace:.1,buffer:0,flash:1.05,msg:'跌咗！返去旗仔再嚟'});
      s.pads.forEach(p=>p.life=null);
    }
    if(s.ground>=0)s.camY+=(s.y-s.camY)*Math.min(1,dt*9);
  }
  OM.busLogic={create,step};
  if(!OM.games)return;

  // Perspective projection with a fixed chase camera. Draw visible faces back to front.
  function render(c,s){
    const W=400,H=600,eye=s.camY+5.2,cx=s.x*.83,cz=s.z-5.8;
    function pt(x,y,z){
      const d=z-cz,h=eye-y,k=405/(d*.9+h*.436);
      return [200+(x-cx)*k,285+(h*.9-d*.436)*k];
    }
    function poly(col,pts){
      c.beginPath();pts.forEach(p=>c.lineTo(...p));c.closePath();c.fillStyle=col;c.fill();
    }
    function box(x,y,z,w,h,l,top,front,side){
      const a=x-w/2,b=x+w/2,n=z-l/2,f=z+l/2,t=y+h;
      if(f<=cz+.4)return;
      const flat=(r,q)=>pt(r,t,q);
      if(eye>t)poly(top,[flat(a,n),flat(b,n),flat(b,f),flat(a,f)]);
      const u=cx<a?a:cx>b?b:null;
      if(u!==null)poly(side||front,[flat(u,n),flat(u,f),pt(u,y,f),pt(u,y,n)]);
      if(n>cz)poly(front,[flat(a,n),flat(b,n),pt(b,y,n),pt(a,y,n)]);
    }
    function rect(x,y,w,h,col,r=0){
      c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
    }
    function label(str,x,y,size,col='#fff'){
      c.fillStyle=col;c.font='900 '+size+'px system-ui,sans-serif';c.textAlign='center';c.fillText(str,x,y);
    }
    const sky=c.createLinearGradient(0,0,0,300);
    sky.addColorStop(0,'#57cafa');sky.addColorStop(.52,'#c5f0ff');sky.addColorStop(1,'#ffecb7');
    rect(0,0,W,H,sky);
    c.fillStyle='#fff3b8';c.beginPath();c.arc(302,94,32,0,7);c.fill();
    for(let i=0;i<24;i++){
      const x=i*19-12-cx*3,y=98+Math.sin(i*62)*34;
      rect(x,y,18,180,'#88b9de');
      for(let j=0;j<6;j++)rect(x+4,y+6+j*10,10,4,'#bae0f2');
    }
    rect(0,165,400,435,'#66c9da');
    // The elevated walkway crosses a busy avenue.
    box(0,-7,s.z+28,18,1,66,'#677996','#3c425b');
    for(let z=Math.floor(s.z/5)*5+40;z>s.z-9;z-=5){
      for(const x of [-5,0,5])box(x,-6,z,.13,.01,2.8,'#fff4ce','#fff');
    }
    for(let i=0;i<8;i++){
      const x=[-6,-2,2,6][i%4],z=((i*17+(x>0?-1:1)*s.t*6+500)%85)-8;
      if(z<s.z-6||z>s.z+38)continue;
      box(x,-6,z,1.8,.65,3.6,'#ff6267','#cb3946');
      box(x,-5.35,z,1.55,.55,2,'#fff','#23425e');
    }
    for(let i=14;i>=-1;i--)for(const dir of [-1,1]){
      const z=i*6;if(z<cz+7||z>cz+58)continue;
      const h=8+((i*13+dir*10+30)%9),x=dir*(12+(i%3));
      box(x,-6,z,5,h,5.7,'#ecf6ff',i%2?'#8ab3ca':'#a7c5de','#608bb5');
      for(let j=0;j<h-1;j+=2){
        box(x,j-5,z-2.87,4,.77,.06,'#edeec8','#4676a1');
        box(x-dir*2.51,j-5,z,.04,.77,4.7,'#fff','#5277a0','#3c628e');
      }
    }
    // Project the shop signs on the two sides of the avenue.
    const shops=['冰室','茶樓','藥房','餅家','找換','電器'];
    for(let i=6;i>0;i--){
      const z=i*11,dir=i%2?1:-1;
      if(z<cz+9||z>cz+40)continue;
      const [a,b]=pt(dir*7.5,4.65,z),unit=405/(z-cz);
      rect(a-unit*.61,b,unit*1.22,unit*3.9,'#27304d',unit*.1);
      rect(a-unit*.53,b+.08*unit,unit*1.06,unit*3.73,dir===1?'#dc394c':'#087479',unit*.08);
      const name=shops[i-1];
      for(let j=0;j<2;j++)label(name[j],a,b+unit*(1.57+j*1.28),unit*.88,'#fff4bb');
    }
    // Red double-decker at the finish.
    const end=s.pads[last],y=end.y;
    box(0,y-.4,64,8,.4,5,'#bdcce4','#6c7597');
    for(const x of [-1.3,1.3])box(x,y,63,.55,1,1,'#151930','#151930');
    box(0,y+.45,64,3.9,4.8,3.5,'#ff9085','#ed4141','#ab2a41');
    for(const h of [1.42,3.12])box(0,y+h,62.21,3.5,1.32,.06,'#152744','#192f50');
    box(0,y+4.55,62.18,3.2,.52,.08,'#211f32','#211f32');
    const [bx,by]=pt(0,y+4.63,62.1);
    label('18  中環',bx,by,Math.max(5,151/(64-cz)),'#ffdd55');
    for(const x of [-1.35,1.35])box(x,y+.8,62.16,.55,.32,.1,'#fff','#fff4aa');
    for(let i=last;i>=0;i--){
      const p=s.pads[i],{x,y,z,w,length:l}=p;
      if(z<cz+1.8||p.life!==null&&p.life<=0)continue;
      const colors=p.safe?['#68e5a3','#1a9e82','#20766b']:p.move?['#cbb0ff','#8055d9','#553f9f']:
        p.crumble?[p.life!==null&&Math.sin(p.life*21)<0?'#ff6655':'#ffba66','#dd5d32','#aa4143']:['#62d7ff','#2786d5','#205baf'];
      box(x,y-.75,z,w,.64,l,...colors);
      box(x,y-.11,z,w,.11,l,colors[0],'#f5fdff','#e0ebff');
      const surface=(a,b)=>pt(x+a,y+.01,z+b);
      for(const side of [-1,1]){
        const u=side*(w/2-.17);
        poly('#ffffff99',[surface(u,-l*.44),surface(u,l*.44),surface(u+.08,l*.44),surface(u+.08,-l*.44)]);
      }
      if(i<last){
        const dx=s.pads[i+1].x-x,angle=Math.atan2(dx,5);
        poly('#fff',[[0,.78],[.76,-.5],[0,-.12],[-.76,-.5]].map(([a,b])=>surface(a*Math.cos(angle)+b*Math.sin(angle),b*Math.cos(angle)-a*Math.sin(angle))));
      }
      if(p.move||p.crumble){
        const [a,b]=surface(0,-l*.35);
        label(p.move?'↔':'⚠',a,b,Math.max(9,205/(z-cz+2)),'#492e68');
      }
      if(p.safe&&i<last){
        const a=x-w/2+.25;
        box(a,y,z+.8,.08,2.25,.08,'white','#33304d');
        box(a+.52,y+1.45,z+.8,1,.76,.06,'white',s.cp>=i?'#00765d':'#ff4047');
        const [u,v]=pt(a+.5,y+1.65,z+.74);
        label(String(i/4),u,v,Math.max(7,175/(z+.8-cz)));
      }
      if(on(p,s.x,s.z)&&s.y>=y){
        const [a,b]=pt(s.x,y+.02,s.z),r=32/(1+.12*(s.y-y));
        c.fillStyle='#14285166';c.beginPath();c.ellipse(a,b,r,r*.57,0,0,7);c.fill();
      }
    }
    // Articulated office runner with a satchel.
    if(s.y<s.camY-1.1)c.globalAlpha=.5;
    const x=s.x,z=s.z,h=s.y;
    for(const d of [-1,1]){
      const swing=(s.ground<0?.26:Math.sin(s.step)*.23)*d;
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
    if(s.flash>0){rect(66,70,268,34,'#15142ede',12);label(s.msg,200,93,16);}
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
      if(hits!==s.hits)OM.audio.bad();
      else if(cp!==s.cp)OM.audio.good();
      else if(jumps!==s.jumps)OM.audio.blip();
      render(c,s);
      const now=fmt(leave+Math.floor(15*s.t/s.limit));
      $('.busHud b').textContent=now+' → '+fmt(leave+15);
      $('.busHud span').textContent='旗仔 '+s.cp/4+'/3　'+Math.max(0,Math.ceil(s.limit-s.t))+'s';
      $('.busHud i').style.width=Math.max(0,Math.min(100,s.z/60*100))+'%';
      if(s.over)done({success:s.success,hits:s.hits,title:now+(s.success?'　上到車！':'　架車走咗……'),
        text:'去到第 '+Math.max(0,Math.min(12,Math.round(s.z/5)))+' 格 · 跌咗 '+s.hits+' 次 · 用咗 '+s.t.toFixed(1)+' 秒'});
    });
    return ()=>{stop();document.removeEventListener('keydown',key);document.removeEventListener('keyup',key);
      document.removeEventListener('officepause',reset);window.removeEventListener('blur',reset);};
  }};
})(globalThis);
