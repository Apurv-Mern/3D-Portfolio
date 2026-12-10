// Tiny synthesized sound effects (WebAudio, no files). Muted state is remembered.

let ctx = null;
let master = null;
let muted = false;
try {
  muted = localStorage.getItem('ag-muted') === '1';
} catch {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'sine', vol = 0.2, to } = {}) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noise() {
  const a = ac();
  if (!a) return null;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

let rainGain = null;
function ensureRain() {
  const a = ac();
  if (!a || rainGain) return;
  const src = a.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 900;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 7000;
  rainGain = a.createGain();
  rainGain.gain.value = 0;
  src.connect(hp).connect(lp).connect(rainGain).connect(master);
  src.start();
}

export const sfx = {
  unlock: () => ac(),
  get muted() {
    return muted;
  },
  toggle() {
    muted = !muted;
    try {
      localStorage.setItem('ag-muted', muted ? '1' : '0');
    } catch {}
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  star() {
    tone(988, 0, 0.12, { type: 'square', vol: 0.08 });
    tone(1319, 0.07, 0.22, { type: 'square', vol: 0.08 });
  },
  boost() {
    tone(180, 0, 0.45, { type: 'sawtooth', vol: 0.07, to: 900 });
  },
  land(power) {
    tone(110, 0, 0.25, { type: 'sine', vol: Math.min(0.35, power * 0.02), to: 50 });
  },
  zone() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.3, { type: 'triangle', vol: 0.12 }));
  },
  crash(power) {
    tone(70 + Math.random() * 40, 0, 0.18, { type: 'square', vol: Math.min(0.12, power * 0.008), to: 40 });
  },
  /** Continuous rain hiss, level 0..1. */
  rain(level) {
    if (level <= 0 && !rainGain) return;
    ensureRain();
    if (rainGain) rainGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.3);
  },
  /** Rumble; farther strikes are quieter and later. */
  thunder(dist = 20) {
    const a = ac();
    const buf = noise();
    if (!a || !buf) return;
    const t = a.currentTime + Math.min(1.6, dist / 60);
    const src = a.createBufferSource();
    src.buffer = buf;
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 2.2);
    const g = a.createGain();
    const vol = Math.max(0.15, 0.6 - dist / 120);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    src.connect(lp).connect(g).connect(master);
    src.start(t);
    src.stop(t + 2.7);
  },
  horn() {
    tone(392, 0, 0.35, { type: 'square', vol: 0.07 });
    tone(494, 0, 0.35, { type: 'square', vol: 0.07 });
  },
};
