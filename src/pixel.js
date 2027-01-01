/* Shared low-resolution artwork for the map and conversation portraits. */
(function(OM){
let c;
const ink='#39253f',cream='#fff3ce',shade='#976c68',wood='#d48452',sun='#ffc979',dark='#684455',teal='#367886';
function r(x,y,w,h,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)}
function box(x,y,w,h,col,edge=ink){r(x,y,w,h,edge);r(x+1,y+1,w-2,h-2,col)}
function line(x,y,w,col){r(x,y,w,1,col)}
function txt(t,x,y,color,size=6){c.font='bold '+size+'px monospace';c.fillStyle=color;c.textAlign='center';c.fillText(t,x,y)}
function pot(x,y){
 r(x-8,y-2,16,3,'#59384966');box(x-5,y-8,11,9,'#e07d54');box(x-6,y-10,13,4,'#ffba78');r(x-3,y-6,2,4,sun);
 for(let i=0;i<7;i++){let a=x+(i%3-1)*5,b=y-12-Math.floor(i/3)*5;r(a-1,b,3,y-b-9,'#315952');r(a-4,b-3,8,5,'#29534f');r(a-3,b-5,6,6,'#478a63');r(a-2,b-5,4,2,'#a4c963')}
}
function backdrop(kind){
 r(0,0,240,238,'#f0bc86');r(0,0,240,5,dark);r(0,5,240,3,'#a16a68');r(0,8,240,1,cream);
 for(let x of [8,78,165]){
 box(x,13,66,45,dark);r(x+2,15,62,40,'#ffa579');r(x+2,24,62,29,'#ffdb96');
 for(let i=0;i<8;i++){let h=8+(i*17+x)%22,a=x+3+i*7;r(a,54-h,8,h,i%2?'#a47c96':'#766588');r(a+1,53-h,5,1,'#685979');for(let j=0;j<h-2;j+=5){r(a+2,55-h+j,2,2,'#ffc980');r(a+5,55-h+j,1,2,'#d6a191')}}
 for(let j=0;j<4;j++){r(x+1,14+3*j,64,2,'#f9daac');line(x+1,16+3*j,64,'#ae776d')}
 r(x+31,14,3,42,dark);r(x+34,14,1,41,cream);box(x-2,55,70,5,'#ffe0a1',dark);
 }
 box(147,20,15,16,cream);r(154,23,1,6,ink);r(154,28,4,1,ink);r(154,29,1,4,'#d94f45');
 r(0,65,240,7,dark);r(0,66,240,2,wood);
 for(let i=0;i<10;i++)for(let j=0;j<10;j++){
 let x=i*24,y=72+17*j;r(x,y,24,17,(i+j)%2?'#97b0ab':'#a1bcb2');line(x,y,24,'#809b99');r(x,y,1,17,'#839e99');
 for(let k=0;k<3;k++)line(x+(i*3+j*7+k*9)%18,y+3+k*5,4,'#ffffff26')}
 for(let x of [8,78,165])for(let i=0;i<48;i++){line(x+i/2,72+i,29,'#ffdf8240');line(x+33+i/2,72+i,28,'#ffdf8240')}
 if(kind!=='office'&&kind!=='title')return;
 for(const x of [4,188]){
 box(x,55,48,30,'#b97453');r(x+1,56,46,7,sun);r(x+2,64,44,18,dark);
 for(let i=0;i<5;i++){r(x+4+i*5,67-i%2*2,4,14,['#e36b57','#f3be64','#69aba2'][i%3]);line(x+4+i*5,76,4,cream)}
 box(x+30,66,15,15,'#fac085');r(x+35,70,5,2,dark);
 }
 pot(15,58);pot(228,60);box(195,42,20,14,'#f3d294');r(197,44,16,6,teal);r(202,47,8,3,'#7bc689');
 box(29,47,15,9,cream);r(29,48,15,2,'#f05b54');r(31,51,9,1,shade);
 box(146,48,15,32,'#e7e4c7');box(148,38,11,15,'#59a6c2');r(150,40,3,9,'#b1e5de');r(148,58,10,10,dark);r(150,58,2,4,'#74cbe7');r(155,58,2,4,'#fd7777');
}
function desk(x,y,i){
 r(x+3,y+5,63,34,'#40274155');box(x,y,62,35,'#a6604b');box(x+3,y+19,17,15,'#ce8353');r(x+8,y+26,7,2,dark);r(x+22,y+20,36,14,dark);
 box(x,y,62,23,'#eab16b');line(x+1,y+1,60,cream);line(x+1,y+20,60,'#ad5c46');
 for(let k=0;k<5;k++)line(x+4+(k%2)*37,y+3+k*4,14,'#d79358');
 box(x+24,y+6,14,5,dark);r(x+29,y+3,5,5,ink);
 box(x+17,y-12,28,17,'#55415a');r(x+19,y-10,24,13,'#254764');r(x+19,y-10,24,2,'#7fc7be');
 for(let j=0;j<4;j++)line(x+21,y-6+j*2,4+(i+j*5)%14,j%2?'#ffc66b':'#8de6c9');
 box(x+21,y+12,21,6,'#fff1c7');for(let k=0;k<6;k++)r(x+23+k*3,y+13,2,3,'#ac8d83');
 box(x+44,y+12,4,5,cream);
 box(x+4,y+4,10,12,cream);line(x+6,y+7,6,'#ac9891');line(x+6,y+10,5,'#ac9891');r(x+7,y+2,5,3,'#ff8070');
 box(x+50,y+5,9,6,cream);box(x+50,y+3,7,9,i%2?'#f48767':'#f7eecc');r(x+51,y+4,5,2,'#774538');
}
const people={
 wong:['黃經理','#485071','#a97158','#ffe0a0'],hr:['人事部','#ca6279','#58333d','#9d524e'],
 me:['你','#498ae4','#31253b','#553c4a'],may:['May','#ad76cb','#482937','#894951'],jason:['Jason','#238797','#56313a','#9b5540'],ling:['阿 Ling','#35976f','#9d4936','#ec8246'],keung:['肥強','#e59534','#302536','#5b4053']};
function person(id,x,y,facing=1,walk=false,portrait=false){
 const [name,baseShirt,hair,shine]=people[id],shirt=id==='me'&&OM.ui?.state&&OM.progression?.equipped(OM.ui.state,'suit')?'#303c57':id==='me'&&OM.ui?.state&&OM.progression?.equipped(OM.ui.state,'shirt')?'#e7e7db':baseShirt,girl=id==='may'||id==='ling'||id==='hr',skin='#ffca93',blink=!portrait&&(Date.now()+id.length*671)%3600<110;
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(facing,1);
 if(!portrait){r(-9,-2,18,3,'#49264655');r(-6,-3,12,5,'#49264644')}
 let step=walk?Math.sin(Date.now()/67):0;
 for(let d of [-1,1]){let foot=step*d>0?2:0;r(d*3-2,-8-foot,5,8,ink);r(d*3-1,-7-foot,3,4,'#484468');r(d*3,-2-foot,4,2,ink)}
 if(Math.abs(step)>.6)c.translate(0,-1);
 if(girl)box(-10,-26,20,18,hair);
 box(-7,-15,14,10,shirt);r(-4,-14,8,2,cream);r(-2,-12,4,2,cream);r(0,-10,1,4,ink);
 for(let d of [-1,1]){let a=d<0?-9:5,b=-13+Math.round(d*step*2);box(a,b,5,9,shirt);r(a+1,b+5,3,3,skin)}
 r(-7,-30,14,17,ink);r(-10,-27,20,12,ink);r(-8,-29,16,15,hair);r(-9,-26,18,10,hair);
 r(-7,-24,15,9,skin);r(-5,-16,11,2,skin);r(-9,-20,2,3,'#ee9e73');
 r(-8,-27,16,4,hair);r(-8,-24,4,3,hair);r(-8,-22,2,4,hair);r(-4,-25,3,3,hair);r(5,-24,3,2,hair);
 r(-5,-28,9,1,shine);r(-7,-27,4,2,shine);r(-8,-26,2,3,shine);
 if(id==='me'&&shirt==='#303c57'){r(-4,-13,8,8,'#47536a');r(-2,-13,4,6,'#b46a4e')}
 if(id==='wong'){r(-7,-27,14,6,skin);r(-5,-29,10,4,skin);r(-2,-13,4,6,'#d5464d')}
 if(id==='jason'){r(2,-31,5,4,hair);r(5,-32,3,2,hair)}
 if(id==='may'){r(-9,-23,4,2,'#ffca63');r(-8,-24,2,4,'#ffdf72')}
 for(let e of [-3,4]){r(e,blink?-19:-21,2,blink?1:3,ink);if(!blink)r(e,-21,1,1,'#fff');r(e-1,-17,3,1,'#f18e77');
 if(id==='may'||id==='wong'){line(e-2,-22,6,ink);line(e-2,-18,6,ink);r(e-2,-21,1,3,ink);r(e+3,-21,1,3,ink)}}
 if(id==='may'||id==='wong')r(0,-21,3,1,ink);r(1,-16,2,1,'#a24e54');c.restore();
}
function floor(x,y,w,h,col){
 box(x,y,w,h,col,dark);
 for(let j=1;j<h-2;j+=9)line(x+1,y+j,w-2,'#ffffff26');
}
function seat(x,y,col='#42877c'){
 box(x-12,y-18,24,17,col);line(x-10,y-16,20,'#ffffff77');box(x-13,y-7,26,10,col);
 r(x-11,y+3,4,4,dark);r(x+7,y+3,4,4,dark);
}
function table(x,y,w){
 r(x+3,y+8,w,33,'#49264644');
 for(let a of [x+4,x+w-9])box(a,y+22,6,15,wood);
 box(x,y,w,28,wood);box(x,y,w,24,'#ffd391');line(x+1,y+1,w-2,cream);
 for(let a of [x+7,x+w-21]){
   box(a,y+6,14,10,cream);r(a+2,y+8,10,5,'#da7e41');r(a+4,y+9,5,2,'#76a154');
   box(a+15,y+3,5,8,'#c7753f');line(a+16,y+4,3,cream);
 }
}
function flat(night){
 floor(0,71,240,169,'#d19a72');
 for(let j=0;j<7;j++)for(let i=0;i<6;i++)r(10+i*44+j%2*22,72+j*27,1,8,shade);
 floor(65,128,105,77,'#548d94');box(70,132,95,69,'#75b9b0','#a4d3bd');
 for(let i=0;i<7;i++)line(81,143+i*7,72,'#94c7b0');
 box(12,72,59,76,dark);box(12,67,59,12,wood);box(14,76,55,65,'#ffe9c7');
 box(24,78,34,14,cream,shade);box(14,96,55,48,'#376c9e');r(15,99,53,36,'#669edd');
 for(let i=0;i<4;i++)r(18+i*14,99,5,36,'#7fb4ec');r(15,96,53,5,'#c1dbec');
 box(75,80,18,23,wood);box(75,80,18,11,sun);box(79,75,10,11,'#ef4e42');r(81,77,6,5,cream);
 pot(108,82);pot(225,94);desk(146,91,1);
 box(164,99,24,3,'#292439');
 box(173,163,57,48,'#a4534a');box(177,159,49,25,'#e57d63');box(177,182,49,20,'#fc9e73');
 for(let x of [171,220])box(x,177,12,29,'#c36852');box(185,172,14,14,'#fee692');box(200,181,8,11,'#9da5dc');
 box(13,187,42,30,'#ae6246');box(13,187,42,16,sun);box(21,165,27,28,'#443454');r(23,167,23,21,'#374678');r(25,170,18,12,'#93ded7');
 txt('PLAY',34,178,ink);pot(62,216);
 if(night){
  r(0,0,240,238,'#23174966');
  for(let x of [8,78,165]){
   r(x+2,16,62,39,'#303563');for(let j=0;j<6;j++){
    const h=10+(x+j*13)%22,a=x+3+j*10;r(a,55-h,9,h,'#1d2145');
    for(let k=0;k<h-4;k+=5)r(a+2,57-h+k,4,2,(j+k)%3?'#ffcd7b':'#545484');
   }
   r(x+31,15,3,40,dark);r(x+2,15,62,3,shade)
  }
  r(189,20,7,7,'#ffe2a4');r(192,19,6,6,'#303563');r(81,77,6,5,'#ffac63');
  const g=c.createRadialGradient(84,80,0,84,80,34);g.addColorStop(0,'#ffe08d66');g.addColorStop(1,'#ffe08d00');r(50,46,68,68,g);
 }
}
function kitchen(diner){
 floor(0,70,240,170,'#e9c28d');
 for(let x=0;x<240;x+=20)for(let y=72;y<238;y+=16)r(x,y,19,15,((x/20+y/16)|0)%2?'#d1ad89':'#f3d6a3');
 box(5,60,230,40,wood);box(5,59,230,16,cream);
 for(let i=0;i<6;i++){box(8+i*38,77,34,21,'#d8925c');r(21+i*38,80,7,2,shade)}
 if(diner){
  box(64,8,112,22,'#bc3b42');txt('金   記   茶   餐   廳',120,23,cream,11);
  for(let i=0;i<4;i++){box(32+48*i,37,34,29,'#fff4b8');txt(['常餐','奶茶','多士','蛋撻'][i],49+48*i,48,ink,8);txt(['$60','$18','$22','$12'][i],49+48*i,59,'#d54a49',8)}
 }else{
  box(10,38,35,56,'#b8dee0');line(11,58,33,dark);r(39,45,2,9,dark);r(39,62,2,17,dark);
  box(63,44,34,22,cream);box(66,47,22,16,'#425067');r(91,49,3,4,wood);
  box(174,39,24,28,ink);r(177,44,18,4,'#f2b076');r(180,53,13,12,cream);
  pot(223,66);
 }
 for(let x of [17,153]){seat(x+28,139);seat(x+32,208);table(x,149,65)}
 pot(12,227);pot(228,228);
}
function street(){
 r(0,0,240,238,'#94d9ed');
 for(let i=0;i<9;i++){
   let a=i*29,h=i*41%57;
   box(a,h,29,87,['#ba8483','#aa9fb0','#dab68e'][i%3],dark);
   for(let j=h+4;j<89;j+=13)for(let k=3;k<25;k+=8)box(a+k,j,6,9,'#476780',shade)
 }
 r(0,90,240,148,'#b2b1ab');r(0,114,240,78,'#53516a');
 for(let i=0;i<10;i++){r(i*28,149,17,2,cream);r(i*28,115,30,2,'#ffe266');r(i*28,187,30,2,'#ffe266');r(i*28,192,1,46,shade)}
 box(0,65,240,44,'#b49c82');for(let j=0;j<5;j++){box(3+j*48,65,44,41,teal);r(24+j*48,67,2,38,ink);box(1+j*48,61,48,15,j%2?'#027576':'#cc4b4a');txt(['餅店','冰室','藥房','茶記','士多'][j],25+48*j,72,cream,9)}
 for(let x of [77,166])box(x,153,20,21,ink);
 box(48,84,154,80,'#e44148');box(49,82,152,5,'#ff7865');
 for(let y of [93,125])for(let i=0;i<6;i++){box(54+i*24,y,22,21,'#293a58');r(56+i*24,y+2,18,4,'#77a6b4')}
 box(56,117,141,6,cream);box(174,123,24,40,'#263247');r(185,125,2,37,shade);
 box(165,90,32,15,ink);txt('18 中環',181,101,sun,7);
 box(28,130,4,77,dark);box(17,125,26,26,'#db4050');box(20,128,20,20,cream);txt('18',30,142,ink,11);
}
function interior(kind){
 if(kind==='lift'){
  box(66,8,108,116,'#41384f');box(73,30,94,94,'#94b5b9');r(119,31,2,92,ink);
  txt('▼  12 / F',120,23,'#ffad4c',10);box(179,66,10,23,ink);r(182,71,4,5,sun);pot(50,123);pot(198,123);
 }else{
  box(56,9,129,72,'#fff3cf');r(61,14,119,61,'#303c60');txt('KPI   /   Q3',120,28,cream,10);
  for(let k=0;k<7;k++)r(74+k*14,64-(k*9%28),10,4+k*9%28,k===6?'#ff845e':'#62ceb9');
  pot(17,100);pot(224,100);
  for(let x of [48,96,144,192])seat(x,186);table(21,128,198);
 }
}
function room(kind){
 const img=document.createElement('canvas');img.width=240;img.height=238;c=img.getContext('2d');
 backdrop(kind);
 if(kind==='street')street();
 if(kind==='roof'){
   r(0,0,240,111,'#82d5ee');r(0,76,240,34,'#ffce92');
   for(let i=0;i<18;i++){let h=16+((i*23)%55);box(i*14,111-h,15,h,'#867c98');for(let k=0;k<h-5;k+=6)line(i*14+3,115-h+k,8,'#ffdea7')}
   box(0,109,240,15,'#e7c89e');r(0,110,240,4,cream);
   for(let i=0;i<3;i++)pot(18+i*24,146);
   box(170,140,46,12,wood);box(170,154,46,10,sun);
 }
 if(['home','bedroom-night','bedroom'].includes(kind))flat(kind!=='bedroom');
 if(kind==='pantry'||kind==='diner')kitchen(kind==='diner');
 if(kind==='meeting'||kind==='lift')interior(kind);
 if(kind==='office'||kind==='title'){
   pot(11,128);pot(229,128);seat(55,169,'#735998');seat(185,169,'#735998');
   pot(12,217);pot(227,217);
   box(105,65,28,24,'#e6dfc9');box(109,54,20,15,cream);line(111,59,16,shade);box(108,72,22,6,dark);r(110,76,17,8,cream);
 }
 return img;
}
function portrait(canvas,id){
 if(!people[id])return;
 c=canvas.getContext('2d');c.clearRect(0,0,30,32);person(id,15,33,1,false,true);
}
function paint(canvas,img,actors,kind,t,active){
 c=canvas.getContext('2d');c.drawImage(img,0,0);
 const layers=actors.map(p=>({y:p.y,draw:()=>person(p.id,p.x,p.y,p.d,p.path.length>0)}));
 if(kind==='office'||kind==='title'){
  for(const [x,y,i] of [[23,104,1],[154,104,2],[27,180,0],[154,180,1]]){
   layers.push({y:y+9,draw:()=>desk(x,y,i)});
  }
 }
 layers.sort((a,b)=>a.y-b.y).forEach(l=>l.draw());
 if(active){
  const a=active.x,b=active.y-45+Math.round(Math.sin(t/160));
  box(a-7,b,15,12,active.path.length?'#ffdb55':cream);r(a-1,b+11,3,3,ink);txt(active.path.length?'!':'•••',a,b+9,ink,8);
 }
}
const icons={};
function bust(id){
 if(!people[id])return '';
 if(!icons[id]){
   const cv=document.createElement('canvas');cv.width=30;cv.height=32;
   portrait(cv,id);icons[id]=cv.toDataURL();
 }
 return `<img alt="${people[id][0]}" src="${icons[id]}">`;
}
OM.pixel={paint,room,portrait,people,bust};
})(window.OM);
