/* Office Madness — synthesized sound (WebAudio). No audio files needed. */
(function (root) {
  const OM = (root.OM = root.OM || {});
  let ctx = null, master = null, muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function tone({ freq = 440, type = 'sine', dur = 0.15, vol = 0.3, pan = 0, slide = 0, delay = 0 }) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
      o.connect(g); node.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* ignore */ }
  }
  function noise({ dur = 0.08, vol = 0.25, pan = 0, delay = 0, hp = 600 }) {
    if (muted || !ensure()) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      const g = ctx.createGain(); g.gain.value = vol;
      let node = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
      src.connect(f); f.connect(g); node.connect(master);
      src.start(ctx.currentTime + delay);
    } catch (e) { /* ignore */ }
  }

  /* continuous mosquito buzz: one oscillator, volume set every frame */
  let buzz = null;
  function buzzStart() {
    if (muted || !ensure() || buzz) return;
    try {
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 620;
      lfo.frequency.value = 23; lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.value = 0; o.connect(g); g.connect(master);
      o.start(); lfo.start();
      buzz = { o, lfo, g };
    } catch (e) { buzz = null; }
  }
  function buzzLevel(v) { if (buzz) buzz.g.gain.setTargetAtTime(Math.max(0, Math.min(0.12, v * 0.12)), ctx.currentTime, 0.05); }
  function buzzStop() {
    if (!buzz) return;
    try { buzz.o.stop(); buzz.lfo.stop(); } catch (e) { /* ignore */ }
    buzz = null;
  }

  OM.audio = {
    pause(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()).catch(()=>{}); },
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    toggleMute() { muted = !muted; if (muted) buzzStop(); return muted; },
    get muted() { return muted; },
    tone, noise, buzzStart, buzzLevel, buzzStop,
    blip() { tone({ freq: 660, type: 'triangle', dur: 0.07, vol: 0.15 }); },
    good() { tone({ freq: 660, dur: 0.1, vol: 0.2 }); tone({ freq: 990, dur: 0.16, vol: 0.2, delay: 0.09 }); },
    bad() { tone({ freq: 220, type: 'square', dur: 0.18, vol: 0.12, slide: -60 }); },
    slap() { noise({ dur: 0.09, vol: 0.5, hp: 300 }); },
    alarm(pan) { for (let i = 0; i < 3; i++) tone({ freq: 1320, type: 'square', dur: 0.07, vol: 0.12, pan, delay: i * 0.12 }); },
    step(pan, vol = 0.2) { noise({ dur: 0.05, vol, pan, hp: 150 }); },
    cough() { noise({ dur: 0.12, vol: 0.3, hp: 900 }); noise({ dur: 0.1, vol: 0.25, hp: 900, delay: 0.18 }); },
    ding() { tone({ freq: 1046, dur: 0.6, vol: 0.2 }); tone({ freq: 784, dur: 0.8, vol: 0.2, delay: 0.35 }); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.18, vol: 0.2, delay: i * 0.1 })); },
    lose() { [392, 330, 262].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.25, vol: 0.18, delay: i * 0.16 })); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
