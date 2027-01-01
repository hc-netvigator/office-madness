/* Office Madness: original rendered soundtrack + real-time procedural effects.
   The BGM asset is embedded by build.py so the downloadable single file works offline. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  const KEY='office-madness-audio-v1';
  const defaults={muted:false,music:.66,effects:.75};
  const clamp=(v,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
  let prefs={...defaults};
  try{
    const s=JSON.parse(root.localStorage.getItem(KEY)||'{}')||{};
    prefs={muted:s.muted===true,music:clamp(s.music,defaults.music),effects:clamp(s.effects,defaults.effects)};
  }catch(e){}
  let ctx=null,master=null,unlocked=false,paused=false,hidden=false,buzz=null,buzzWanted=false;
  const bgm=()=>root.document?.querySelector('#office-bgm');
  const save=()=>{try{root.localStorage.setItem(KEY,JSON.stringify(prefs));}catch(e){}};
  const canPlay=()=>unlocked&&!paused&&!hidden&&!prefs.muted;
  function ensure(){
    if(ctx)return ctx;
    try{
      const AC=root.AudioContext||root.webkitAudioContext;
      if(!AC)return null;
      ctx=new AC();
      master=ctx.createGain();master.gain.value=canPlay() ? .55*prefs.effects : 0;
      // Soft limiter protects against multiple event sounds overlapping.
      const lim=ctx.createDynamicsCompressor();
      lim.threshold.value=-14;lim.knee.value=12;lim.ratio.value=5;lim.attack.value=.003;lim.release.value=.13;
      master.connect(lim);lim.connect(ctx.destination);
    }catch(e){ctx=null;master=null;}
    return ctx;
  }
  function sync(){
    const active=canPlay(),m=bgm();
    if(m){
      m.volume=prefs.music;
      if(active&&prefs.music>0&&m.getAttribute('src')){
        if(m.paused)m.play().then(()=>{if(!canPlay()||!prefs.music)m.pause();}).catch(()=>{});
      }else m.pause();
    }
    if(ctx){
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(active ? .55*prefs.effects : 0,ctx.currentTime,.015);
      if(paused||hidden||!unlocked){if(ctx.state==='running')ctx.suspend().catch(()=>{});}
      else if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }
    if(!active||!prefs.effects)stopBuzz();
    else if(buzzWanted)startBuzz();
  }
  const fx=()=>canPlay()&&prefs.effects>0&&ensure();
  const rand=(a,b)=>a+Math.random()*(b-a);
  function out(g,pan=0){
    if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);p.connect(master);return;}
    g.connect(master);
  }
  function tone({freq=440,type='sine',dur=.15,vol=.3,pan=0,slide=0,delay=0,atk=.008}={}){
    if(!fx())return;
    try{
      const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
      o.type=type;o.frequency.setValueAtTime(Math.max(25,freq),t);
      if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(25,freq+slide),t+dur);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(atk,dur*.45));
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      o.connect(g);out(g,pan);o.start(t);o.stop(t+dur+.015);
      o.onended=()=>{o.disconnect();g.disconnect();};
    }catch(e){}
  }
  // Short filtered, decaying bursts model mechanical and environmental noises.
  // Low/high-pass and resonant body layers keep them distinct from generic beeps.
  function noise({dur=.08,vol=.25,pan=0,delay=0,hp=600,lp=10000,band=0,q=.8,atk=.003,tail=2}={}){
    if(!fx())return;
    try{
      const n=Math.max(1,Math.floor(ctx.sampleRate*dur)),b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);
      for(let i=0;i<n;i++){const t=i/n;d[i]=(Math.random()*2-1)*Math.min(1,t*dur/atk)*Math.pow(1-t,tail);}
      const s=ctx.createBufferSource(),hi=ctx.createBiquadFilter(),lo=ctx.createBiquadFilter(),g=ctx.createGain();
      s.buffer=b;hi.type='highpass';hi.frequency.value=hp;lo.type='lowpass';lo.frequency.value=lp;
      s.connect(hi);hi.connect(lo);
      let last=lo,f=null;
      if(band){f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=band;f.Q.value=q;last.connect(f);last=f;}
      last.connect(g);g.gain.value=vol;out(g,pan);s.start(ctx.currentTime+delay);
      s.onended=()=>{s.disconnect();hi.disconnect();lo.disconnect();if(f)f.disconnect();g.disconnect();};
    }catch(e){}
  }
  function startBuzz(){
    if(!fx()||buzz)return;
    try{
      const o=ctx.createOscillator(),lfo=ctx.createOscillator(),lg=ctx.createGain(),g=ctx.createGain(),f=ctx.createBiquadFilter();
      o.type='sawtooth';o.frequency.value=545;lfo.frequency.value=23;lg.gain.value=45;lfo.connect(lg);lg.connect(o.frequency);
      f.type='bandpass';f.frequency.value=1250;f.Q.value=.85;g.gain.value=0;o.connect(f);f.connect(g);g.connect(master);
      o.start();lfo.start();buzz={o,lfo,g,f,lg};
    }catch(e){buzz=null;}
  }
  function stopBuzz(){if(!buzz)return;try{buzz.o.stop();buzz.lfo.stop();Object.values(buzz).forEach(n=>n.disconnect());}catch(e){}buzz=null;}
  const punch=()=>{noise({dur:.07,vol:.27,hp:400,lp:4200});tone({freq:1180,dur:.08,vol:.14});};
  OM.audio={
    pause(on){paused=!!on;sync();},
    setHidden(on){hidden=!!on;sync();},
    unlock(){unlocked=true;ensure();sync();},
    toggleMute(){prefs.muted=!prefs.muted;save();sync();return prefs.muted;},
    setVolume(which,value){if(which==='music'||which==='effects'){prefs[which]=clamp(value,prefs[which]);save();sync();}},
    get muted(){return prefs.muted;},get settings(){return {...prefs};},
    tone,noise,
    buzzStart(){buzzWanted=true;startBuzz();},
    buzzStop(){buzzWanted=false;stopBuzz();},
    buzzLevel(v){if(buzz)buzz.g.gain.setTargetAtTime(Math.max(0,Math.min(.11,v*.11)),ctx.currentTime,.05);},
    // Original utilitarian feedback cues, not music or recordings.
    blip(){noise({dur:.035,vol:.08,hp:1400,lp:8000});tone({freq:720,type:'sine',dur:.045,vol:.07,slide:-130});},
    good(){tone({freq:880,dur:.075,vol:.12});},
    bad(){tone({freq:175,type:'triangle',dur:.18,vol:.13,slide:-55});noise({dur:.07,vol:.12,hp:800,lp:3000});},
    slap(){noise({dur:.12,vol:.42,hp:110,lp:7000});tone({freq:103,dur:.09,vol:.17,slide:-46});},
    alarm(pan){for(let i=0;i<2;i++){tone({freq:1560,type:'triangle',dur:.105,vol:.16,pan,delay:i*.19});tone({freq:2340,dur:.075,vol:.035,pan,delay:i*.19});}},
    step(pan,vol=.2){noise({dur:.095,vol:vol*.8,pan,hp:65,lp:1400,atk:.006,tail:1.6});noise({dur:.045,vol:vol*.4,pan,hp:650,lp:4200,delay:.018});tone({freq:rand(68,94),dur:.065,vol:vol*.3,pan,slide:-18});},
    cough(){for(const delay of [0,.17]){noise({dur:.14,vol:.23,hp:180,lp:2600,band:800,q:.7,atk:.012,delay});tone({freq:92,dur:.09,vol:.06,slide:28,delay});}},
    ding(){tone({freq:1046,dur:.3,vol:.12});tone({freq:2092,dur:.2,vol:.024});},
    win(){noise({dur:.17,vol:.12,hp:1100,lp:5500});tone({freq:980,dur:.22,vol:.13});},
    lose(){noise({dur:.15,vol:.15,hp:130,lp:1900});tone({freq:160,dur:.22,vol:.13,slide:-63});},
    stamp(){noise({dur:.085,vol:.35,hp:60,lp:4200});tone({freq:105,dur:.12,vol:.2,slide:-52});noise({dur:.09,vol:.1,hp:1900,lp:9000,delay:.065});},
    typeKey(){noise({dur:.04,vol:.24,hp:500,lp:9000,atk:.001,tail:3});tone({freq:rand(150,220),dur:.025,vol:.045,slide:-30});noise({dur:.028,vol:.09,hp:1200,lp:6000,delay:.055});},
    pour(){noise({dur:.42,vol:.13,hp:350,lp:5300,band:1900,q:.7,atk:.04,tail:.9});noise({dur:.17,vol:.12,hp:170,lp:2200,delay:.31});tone({freq:1320,dur:.13,vol:.04,delay:.43});},
    impact(){noise({dur:.24,vol:.35,hp:70,lp:2600});tone({freq:135,type:'triangle',dur:.16,vol:.18,slide:-72});},
    jump(){noise({dur:.13,vol:.13,hp:250,lp:2800,atk:.014});tone({freq:130,dur:.075,vol:.06,slide:120});},
    punch,
    warning(){tone({freq:510,type:'triangle',dur:.11,vol:.13});noise({dur:.15,vol:.12,hp:110,lp:1200});}
  };
})(typeof window!=='undefined'?window:globalThis);
