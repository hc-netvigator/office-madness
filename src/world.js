/* Tap-to-walk maps. Time advances only when the story accepts an action. */
(function(OM){
 const $=q=>document.querySelector(q);
 const layouts={
   title:{me:[120,175],may:[93,165],ling:[54,107],keung:[182,106],jason:[180,176],wong:[144,106]},
   office:{me:[96,166],may:[210,151],ling:[55,104],keung:[179,104],jason:[183,176],wong:[15,92]},
   pantry:{me:[99,152],may:[48,142],keung:[179,142],jason:[183,207],ling:[48,207]},
   diner:{me:[51,143],may:[48,206],keung:[186,146]},
   meeting:{me:[96,194],may:[49,194],jason:[142,194],keung:[193,194],ling:[85,119],wong:[155,119]},
   lift:{me:[120,167],keung:[151,147],may:[86,147]},roof:{me:[120,161]},
   street:{me:[71,215],keung:[159,204]},
   'bedroom-night':{me:[98,139]},bedroom:{me:[86,138]},home:{me:[119,160]},
 };
 const blocks={
   office:[[17,107,89,143],[150,107,221,143],[21,184,93,219],[148,184,220,219],[100,68,139,92]],
   pantry:[[8,149,87,187],[145,149,224,187]],
   home:[[10,70,75,152],[141,76,214,130],[166,161,236,214],[8,181,61,218]]
 };
 const floors={office:92,pantry:108,home:95,street:191,bedroom:95,lift:133};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let kind,img,canvas,actors={},speaker=null,pending=null,clock=0,prev=0,anim=0,idleAt=6,visit=null;
 const map=()=>$('#scene .map');
 const list=()=>Object.values(actors);
 let moveTimer=null,moveDelay=null;
 function stopPad(){clearInterval(moveTimer);clearTimeout(moveDelay);moveTimer=moveDelay=null}
 function scene(name){
   clear();
   kind=name;actors={};speaker=null;visit=null;idleAt=clock+6;
   const spots=layouts[kind]||layouts.office;
   for(const [id,[x,y]] of Object.entries(spots))actors[id]={id,x,y,d:x>120?-1:1,path:[],home:[x,y]};
   img=OM.pixel.room(kind);
   $('#scene').innerHTML='<div class="map"><canvas width="240" height="238" aria-label="場景"></canvas><div class="markers"></div><div class="field-controls" aria-label="移動及互動"><div class="dpad"><button data-move="up" aria-label="向上">▲</button><button data-move="left" aria-label="向左">◀</button><button data-move="down" aria-label="向下">▼</button><button data-move="right" aria-label="向右">▶</button></div><button class="interact-key" type="button">E · 互動</button></div></div>';
   canvas=$('#scene canvas');canvas.onclick=tap;
   const vec={up:[0,-16],down:[0,16],left:[-16,0],right:[16,0]};
   map().querySelectorAll('[data-move]').forEach(btn=>{
      const go=()=>direction(...vec[btn.dataset.move]);
      btn.onpointerdown=e=>{e.preventDefault();stopPad();btn.setPointerCapture?.(e.pointerId);go();moveDelay=setTimeout(()=>{moveTimer=setInterval(go,95)},220)};
      btn.onpointerup=stopPad;btn.onpointercancel=stopPad;btn.onlostpointercapture=stopPad;
      btn.onclick=e=>{if(e.detail===0)go()};
   });
   map().querySelector('.interact-key').onclick=interact;
   canvas.setAttribute('aria-label',({office:'辦公室',diner:'茶餐廳',street:'巴士站',pantry:'茶水間',meeting:'會議室',lift:'升降機大堂'})[kind]||'放工大作戰');
   paint();if(!anim)anim=requestAnimationFrame(frame);
 }
 function open(x,y){
   return x>=12&&x<=228&&y>=(floors[kind]||90)&&y<=228&&!(blocks[kind]||[]).some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b);
 }
 // Breadth-first search on a four-pixel grid. Furniture is solid.
 function route(a,tx,ty){
   const key=(x,y)=>Math.round(x/4)+60*Math.round(y/4);
   const start=key(a.x,a.y),todo=[start],from=new Map([[start,null]]);
   let best=start,dist=Infinity;
   for(let i=0;i<todo.length;i++){
     const p=todo[i],x=(p%60)*4,y=Math.floor(p/60)*4,d=Math.hypot(x-tx,y-ty);
     if(d<dist){dist=d;best=p;if(d<2.9)break;}
     for(const [u,v] of [[4,0],[-4,0],[0,4],[0,-4],[4,4],[-4,4],[-4,-4],[4,-4]]){
       const n=key(x+u,y+v);if(!from.has(n)&&open(x+u,y+v)&&(!u||!v||(open(x+u,y)&&open(x,y+v)))){todo.push(n);from.set(n,p)}
     }
   }
   const path=[];
   for(let k=best;k!==start;k=from.get(k))path.unshift([(k%60)*4,Math.floor(k/60)*4]);
   return path;
 }
 function walk(a,x,y){a.path=route(a,x,y);if(reduced.matches)land(a)}
 function land(a){if(a?.path.length){[a.x,a.y]=a.path.at(-1);a.path=[]}}
 function move(a,dt){
   let left=dt*(a===speaker?105:a.id==='me'?130:59);
   while(left>0&&a.path.length){
     const [x,y]=a.path[0],dx=x-a.x,dy=y-a.y,l=Math.hypot(dx,dy);
     if(dx)a.d=dx>0?1:-1;
     if(l<=left){a.x=x;a.y=y;left-=l;a.path.shift()}
     else{a.x+=dx*left/l;a.y+=dy*left/l;break}
   }
 }
 function paint(){if(canvas)OM.pixel.paint(canvas,img,list(),kind,clock*1000,speaker)}
 function frame(t){
   anim=requestAnimationFrame(frame);
   const dt=Math.min(.06,(t-prev)/1000);prev=t;
   if(document.hidden||!$('#menu').hidden||!$('#overlay').hidden||document.body.classList.contains('in-arcade'))return;
   clock+=dt;
   if(kind==='office'&&clock>=idleAt&&!reduced.matches){
     idleAt=clock+5;
     const p=actors.wong;
     if(p!==speaker&&p!==visit&&!p.path.length)walk(p,p.x>90?16:216,96);
   }
   if(kind==='office'&&map()?.classList.contains('free')&&!pending&&!reduced.matches&&OM.ui.state?.day>=2&&!document.body.classList.contains('in-quick')){
     for(const id of Object.keys(OM.politics.profiles)){
       const p=actors[id],routine=OM.politics.routine(OM.ui.state,id);
       if(!p||p===speaker||p===visit||p.path.length)continue;
       const [x,y]=routine.position;
       if(Math.hypot(x-p.x,y-p.y)>8)walk(p,x,y);
     }
   }
   list().forEach(p=>move(p,dt));
   if(kind==='office'&&map()?.classList.contains('free')){
     for(const pin of $('.markers').children){
       const p=actors[pin.dataset.place];if(!p||p.id==='me')continue;
       pin.dataset.x=p.x;pin.dataset.y=p.y-14;
       pin.style.left=p.x/2.4+'%';pin.style.top=(p.y-45)/2.38+'%';
     }
   }
   if(pending&&!pending.actor.path.length)complete();
   if(t-(frame.last||0)>32){paint();updateInteract();frame.last=t}
 }
 function clear(){
   stopPad();pending=null;
   $('#app').classList.remove('walking');
   $('#stage').removeAttribute('data-walk');
   if(map()){map().classList.remove('free');$('.markers').replaceChildren()}
 }
 function complete(){
   if(!pending)return;
   const {actor,done}=pending;pending=null;land(actor);
   $('#app').classList.remove('walking');$('#stage').removeAttribute('data-walk');
   done();paint();
 }
 function transition(actor,caption,done){
   if(!actor.path.length){done();return}
   pending={actor,done};$('#app').classList.add('walking');$('#stage').dataset.walk=caption+'　›';
   const cues={
     may:'May 望一望黃生間房，壓低把聲行過嚟。',wong:'皮鞋聲愈嚟愈近。黃經理手上拎住一疊紙。',jason:'Jason 收埋電話，笑住行過嚟。',ling:'阿 Ling 望吓部電腦，再望吓你。',keung:'肥強拎住杯奶茶，向你打個眼色。'
   };
   $('#dlg').dataset.walk=cues[actor.id]||caption+'……';
 }
 function face(a,b){if(!a||!b)return;a.d=a.x>b.x?-1:1;b.d=-a.d}
 function home(p){if(p&&p!==actors.me)walk(p,...p.home)}
 function approach(id){
   if(!actors.me)return;
   const a=actors[id],me=actors.me;
   speaker=a||null;
   if(kind==='office' && visit && id==='sys'){
     home(visit);visit=null;
   }
   if(!a||a===me)return;
   if(kind==='office'){
     if(visit!==a)home(visit);
     visit=a;
     if(Math.hypot(me.x-a.x,me.y-a.y)>42||Math.hypot(me.x-a.x,me.y-a.y)<18){
       const tx=me.x<141?me.x+30:me.x-30;
       walk(a,tx,me.y);
       transition(a,OM.pixel.people[id][0]+' 行緊過嚟',()=>face(a,me));
       return;
     }
     a.path=[];
   }
   face(a,me);
 }
 function tap(e){
   if(pending){complete();return}
   if(!map().classList.contains('free')||!$('#menu').hidden||!$('#overlay').hidden)return;
   const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*240/b.width,y=(e.clientY-b.top)*238/b.height;
   const near=[...$('.markers').children].find(m=>Math.hypot(+m.dataset.x-x,+m.dataset.y-y)<16);
   if(near){near.click();return}
   const direct=[...$('.markers').children].find(m=>{
     const p=actors[m.dataset.place];return p&&Math.hypot(p.x-x,p.y-15-y)<13;
   });
   if(direct){direct.click();return}
   if(open(x,y)){walk(actors.me,x,y);speaker=null}
 }
 // [pin x,y, standing x,y, label]. Options without pins stay in the list.
 const locations={
   office:{work:[57,169,98,163,'電腦'],prep:[57,169,98,163,'執枱'],slack:[158,54,139,96,'唞吓'],printer:[113,58,114,99,'影印'],
     may:[210,135,180,150,'May'],ling:[54,80,98,100,'阿 Ling'],keung:[178,80,143,100,'肥強'],jason:[179,170,143,169,'Jason'],
     packed:[58,174,96,170,'執袋'],showRoute:[117,79,118,100,'路線'],keungSignal:[178,87,143,99,'暗號'],pantry:[224,80,223,96,'茶水間']},
   home:{sleep:[41,111,85,128,'瞓覺'],relax:[201,182,153,181,'煲劇'],shop:[34,179,75,193,'網購'],work:[178,88,175,142,'OT'],course:[208,119,205,143,'Excel'],drinks:[114,75,114,110,'出街']},
   pantry:{may:[48,126,96,134,'May'],keung:[179,126,132,134,'肥強'],ling:[48,192,99,205,'阿 Ling'],jason:[183,192,133,205,'Jason'],desk:[183,188,128,189,'麵包'],rest:[114,64,113,113,'天台'],water:[32,70,48,113,'飲水'],coffee:[187,67,182,113,'咖啡'],back:[120,221,120,216,'辦公室']},
   street:{ride:[108,122,114,203,'公司車'],play:[30,139,51,209,'巴士'],taxi:[178,132,179,207,'的士'],wait:[30,139,51,209,'等車']},
   bedroom:{ride:[175,101,144,138,'公司車'],play:[83,78,92,118,'鬧鐘']},
   lift:{leave:[196,108,187,147,'走先'],home:[121,87,120,134,'返屋企'],ot:[45,96,57,147,'加班']}
 };
 function enable(opts){
   clear();speaker=null;
   if(visit){home(visit);visit=null}
   if(kind==='office')$('#caption').textContent='宏圖偉業　12/F';
   if(kind==='home')$('#caption').textContent='屋企';
   if(kind==='pantry')$('#caption').textContent='茶水間';
   const container=$('.markers');
   map().classList.add('free');
   opts.forEach((o,i)=>{
     const key=String(o.value).replace(/Rel$/,'');
     const target=locations[kind]?.[key];
     if(!target||o.disabled)return;
     const [x,y,u,v,name]=target;
     const m=document.createElement('button');m.type='button';m.className='pin';
     m.textContent=name;m.dataset.x=x;m.dataset.y=y;m.dataset.place=key;
     m.setAttribute('aria-label',o.label);
     m.style.left=x/2.4+'%';
     const peer=actors[key];
     if(peer && key!=='me'){
       m.dataset.x=peer.home[0];m.dataset.y=peer.home[1]-14;
       m.style.left=peer.home[0]/2.4+'%';
       m.style.top=(peer.home[1]-45)/2.38+'%';
     }else m.style.top=(y-14)/2.38+'%';
     m.onclick=()=>{if(!pending)choose(i)};
     container.append(m);
     o.destination={x:u,y:v,name,key};
   });
 }
 function choose(i){
   if(pending){complete();return}
   const ui=OM.ui,p=ui.pending;if(p?.type!=='choose'||!p.opts[i]||p.opts[i].disabled)return;
   const dest=p.opts[i]?.destination;
   if(!dest){ui.answer(i);return}
   const me=actors.me, peer=actors[dest.key];
   if(peer&&kind==='office'&&OM.ui.state?.day>=2&&!document.body.classList.contains('in-quick')){
     peer.path=[];
     const candidates=[[peer.x-24,peer.y],[peer.x+24,peer.y],[peer.x,peer.y+20],[peer.x,peer.y-20]].filter(([x,y])=>open(x,y));
     if(candidates.length){candidates.sort((a,b)=>Math.hypot(a[0]-me.x,a[1]-me.y)-Math.hypot(b[0]-me.x,b[1]-me.y));[dest.x,dest.y]=candidates[0]}
   }
   walk(me,dest.x,dest.y);
   transition(me,'行去'+dest.name,()=>{
     if(actors[dest.key])face(me,actors[dest.key]);else me.d=dest.x>120?1:-1;
     if(p===ui.pending)ui.answer(i);
   });
 }
 function portrait(id){
   const line=$('#dlg .line');if(!line||!OM.pixel.people[id])return;
   const cv=document.createElement('canvas');cv.width=30;cv.height=32;cv.className='portrait';
   OM.pixel.portrait(cv,id);line.prepend(cv);
 }
 function log(who,text){
   const st=OM.ui.state;if(!st)return;
   st.chat??=[];st.chat.push([st.day,OM.core.fmt(st.t),OM.pixel.people[who]?.[0]||'記事',text]);
   if(st.chat.length>120)st.chat.shift();
 }
 function fieldReady(){return !!(OM.ui.state&&$('#menu').hidden&&$('#overlay').hidden&&map()?.classList.contains('free')&&!pending)}
 function direction(dx,dy){
   if(!fieldReady())return;
   const me=actors.me;
   for(let scale=1;scale>=.25;scale-=.25){
     const x=me.x+dx*scale,y=me.y+dy*scale;
     if(open(x,y)){walk(me,x,y);speaker=null;return}
   }
 }
 function nearest(){
   if(!fieldReady())return null;
   const p=OM.ui.pending;if(p?.type!=='choose')return null;
   const me=actors.me;
   let best=null;
   p.opts.forEach((o,i)=>{
     if(o.disabled||!o.destination)return;
     const peer=actors[o.destination.key];const d=peer&&kind==='office'&&OM.ui.state?.day>=2?Math.hypot(me.x-peer.x,me.y-peer.y):Math.hypot(me.x-o.destination.x,me.y-o.destination.y);
     if(d<=30&&(!best||d<best.d))best={i,d,name:o.destination.name};
   });
   return best;
 }
 function updateInteract(){
   const btn=map()?.querySelector('.interact-key');if(!btn)return;
   const n=nearest(),label=n?'E · '+n.name:'E · 互動';
   if(btn.textContent!==label)btn.textContent=label;
   btn.disabled=!n;
 }
 function interact(){
   const n=nearest();if(n){choose(n.i);return true}return false;
 }
 function action(e){
   if(!OM.ui.state||!$('#menu').hidden||!$('#overlay').hidden)return;
   if(pending&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();complete();return;}
   if(!fieldReady()||e.metaKey||e.ctrlKey||e.altKey)return;
   const k=e.key.toLowerCase();
   const offset={arrowup:[0,-16],w:[0,-16],arrowdown:[0,16],s:[0,16],arrowleft:[-16,0],a:[-16,0],arrowright:[16,0],d:[16,0]}[k];
   if(offset){e.preventDefault();direction(...offset);return}
   if(k==='e'){e.preventDefault();if(!e.repeat)interact()}
 }
 document.addEventListener('keydown',action);
 OM.world={scene,approach,enable,choose,clear,complete,portrait,log,interact,nearest,direction,get busy(){return !!pending},get actors(){return actors}};
})(window.OM);
