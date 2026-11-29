// Procedural WebAudio only: no imports, every sound is synthesised.

// Small procedural WebAudio engine. No files, no network.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoiseBuffer(ctx, seconds) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // deterministic-ish noise via a local rng
  const rng = mulberry(0x9e3779b9 ^ (seconds * 1000 | 0));
  for (let i = 0; i < len; i++) data[i] = rng() * 2 - 1;
  return buf;
}

export function createAudio() {
  let ctx = null, master = null, muted = false, windOn = false;
  let noiseBuf = null, windSrc = null, windGain = null, windFilter = null;
  let rng = mulberry(0x5eed2026);

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(ctx.destination);
      noiseBuf = createNoiseBuffer(ctx, 1.3);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function env(g, t, peak, atk, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec);
  }

  function tone(freq, type, peak, atk, dec) {
    if (!ctx) return;
    const t = now();
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq;
    const g = ctx.createGain();
    env(g, t, peak, atk, dec);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + atk + dec + 0.03);
  }

  function noiseBurst(peak, atk, dec, freq) {
    if (!ctx) return;
    const t = now();
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = ctx.createGain();
    env(g, t, peak, atk, dec);
    s.connect(f); f.connect(g); g.connect(master);
    const dur = atk + dec + 0.05;
    s.start(t); s.stop(t + dur);
  }

  function thud(mass) {
    if (!ensure()) return;
    const m = Math.min(8, Math.max(0.4, typeof mass === 'number' ? mass : 1));
    const base = 96 - m * 6;
    tone(base, 'sine', 0.55, 0.004, Math.min(0.45, 0.2 + m * 0.03));
    tone(base * 0.5, 'sine', 0.35, 0.004, 0.25);
    noiseBurst(0.28, 0.003, 0.08, 320);
    if (rng() < 0.5) creak();
  }

  function creak() {
    if (!ensure()) return;
    const t = now();
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, t);
    o.frequency.linearRampToValueAtTime(90, t + 0.16);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 240; f.Q.value = 6;
    const g = ctx.createGain();
    env(g, t, 0.14, 0.01, 0.15);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
  }

  function pop() {
    if (!ensure()) return;
    const t = now();
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    const g = ctx.createGain();
    env(g, t, 0.5, 0.005, 0.09);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.12);
    noiseBurst(0.3, 0.004, 0.05, 2600);
  }

  function boom() {
    if (!ensure()) return;
    const t = now();
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.5);
    const g = ctx.createGain();
    env(g, t, 0.7, 0.01, 0.6);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.65);
    noiseBurst(0.75, 0.004, 0.55, 420);
    noiseBurst(0.4, 0.003, 0.12, 1600);
  }

  function chime() {
    if (!ensure()) return;
    const scale = [523.25, 659.25, 783.99, 1046.5];
    let t = now();
    for (let i = 0; i < 3; i++) {
      const f = scale[i % scale.length] * (1 + (rng() - 0.5) * 0.02);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      env(g, t, 0.4, 0.005, 0.5 - i * 0.08);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.55);
    }
  }

  function click() {
    if (!ensure()) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 520;
    env(g, t, 0.28, 0.003, 0.05);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.07);
    noiseBurst(0.12, 0.003, 0.03, 3000);
  }

  function snap() {
    if (!ensure()) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1044, t);
    o.frequency.setValueAtTime(1567, t + 0.03);
    env(g, t, 0.35, 0.003, 0.1);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.12);
  }

  function startWind() {
    if (!ctx || windOn) return;
    windOn = true;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 600; windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now());
    windGain.gain.linearRampToValueAtTime(0.16, now() + 0.4);
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();
  }

  function stopWind() {
    if (!windOn || !windGain) return;
    windOn = false;
    const t = now();
    try { windGain.gain.cancelScheduledValues(t); } catch (e) {}
    windGain.gain.setValueAtTime(Math.max(0.0001, windGain.gain.value), t);
    windGain.gain.linearRampToValueAtTime(0.0001, t + 0.4);
    const src = windSrc;
    setTimeout(() => { try { src && src.stop(); } catch (e) {} }, 450);
    windSrc = null; windGain = null; windFilter = null;
  }

  return {
    unlock() { ensure(); },
    thud(mass) { thud(mass); },
    creak() { creak(); },
    pop() { pop(); },
    boom() { boom(); },
    chime() { chime(); },
    click() { click(); },
    snap() { snap(); },
    setWind(on) {
      ensure();
      if (on && !windOn) startWind();
      else if (!on && windOn) stopWind();
    },
    setMuted(m) {
      muted = !!m;
      if (master) {
        const t = now();
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(master.gain.value, t);
        master.gain.linearRampToValueAtTime(muted ? 0 : 0.35, t + 0.05);
      } else {
        master = null;
      }
    },
    muted() { return muted; }
  };
}
