// audio.js — all sound is synthesised with WebAudio: engine hum, coin chime,
// countdown beeps and a finish fanfare. No audio files, no network.
let ctx = null;
let engineOsc = null, engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function setEngine(speed, boosting) {
  if (!ctx || !engineOsc || muted) return;
  const f = 55 + Math.abs(speed) * 0.35 + (boosting ? 40 : 0);
  engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(Math.abs(speed) > 10 ? 0.045 : 0, ctx.currentTime, 0.1);
}

function blip(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export function playCoin() { blip(880, 0.12); blip(1318, 0.18, 'sine', 0.1, 0.07); }
export function playBoost() { blip(220, 0.3, 'sawtooth', 0.1); blip(440, 0.3, 'sawtooth', 0.08, 0.08); }
export function playCount(final) { blip(final ? 880 : 440, final ? 0.4 : 0.18, 'square', 0.1); }
export function playBump() { blip(120, 0.12, 'triangle', 0.12); }
export function playFinish() {
  [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.35, 'triangle', 0.12, i * 0.12));
}
export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
export function isMuted() { return muted; }
