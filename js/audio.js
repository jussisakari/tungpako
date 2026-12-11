// audio.js – all sounds are made with code (no sound files).
// The "tung tung tung" knocking gets louder when a Tung-Tung comes closer.

let ctx = null, master = null, noiseBuf = null, wind = null;

export function initAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // the wind: noise that never stops, very quiet
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 400;
  wind = ctx.createGain();
  wind.gain.value = 0.02;
  src.connect(f).connect(wind).connect(master);
  src.start();
  wind.filter = f;
}

function noise(t, dur, vol, type, freq, q = 1) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
  return f;
}
function tone(t, freq, dur, vol, type = 'sine', to = null) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  // one wooden "TUNG"
  knock(vol = 0.5, pitch = 1) {
    if (!ctx || vol < 0.01) return;
    const t = ctx.currentTime;
    tone(t, 190 * pitch, 0.22, vol, 'sine', 95 * pitch);
    tone(t, 410 * pitch, 0.06, vol * 0.4, 'triangle', 300 * pitch);
    noise(t, 0.04, vol * 0.5, 'bandpass', 1800, 2);
  },
  step(vol = 0.08) {
    if (!ctx) return;
    noise(ctx.currentTime, 0.07, vol, 'lowpass', 900 + Math.random() * 300);
  },
  poof() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const f = noise(t, 0.6, 0.5, 'lowpass', 3000);
    f.frequency.exponentialRampToValueAtTime(200, t + 0.5);
    tone(t, 600, 0.3, 0.15, 'triangle', 120);
  },
  jump() { if (ctx) tone(ctx.currentTime, 300, 0.18, 0.12, 'triangle', 700); },
  beep(high = false) { if (ctx) tone(ctx.currentTime, high ? 1046 : 660, 0.15, 0.15, 'square'); },
  scary() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 140, 0.8, 0.3, 'sawtooth', 60);
    tone(t, 147, 0.8, 0.2, 'sawtooth', 62);
  },
  fanfare() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(t + i * 0.13, f, i === 5 ? 0.7 : 0.18, 0.15, 'square'));
    [262, 330, 392].forEach((f) => tone(t + 0.65, f, 0.8, 0.08, 'triangle'));
  },
  click() { if (ctx) tone(ctx.currentTime, 880, 0.06, 0.1, 'triangle'); },
  // how windy: 0 = calm, 1 = falling from the sky
  setWind(k) {
    if (!wind) return;
    wind.gain.setTargetAtTime(0.02 + k * 0.25, ctx.currentTime, 0.3);
    wind.filter.frequency.setTargetAtTime(400 + k * 1400, ctx.currentTime, 0.3);
  },
};

// The Tung-Tung drum beat: "tung - tung - tung - (pause)".
// danger = 0..1, how close the nearest Tung-Tung is.
let beatT = 0, beatI = 0;
export function drumBeat(dt, danger) {
  beatT += dt;
  const step = 0.2;
  while (beatT >= step) {
    beatT -= step;
    beatI = (beatI + 1) % 6;
    if (beatI < 3 && danger > 0.02) sfx.knock(Math.min(0.7, danger * 0.75), beatI === 2 ? 0.85 : 1);
  }
}
