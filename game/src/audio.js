// SKYWARD ARENA — procedural WebAudio: chimes, gusts and a victory fanfare.
// No audio files; every sound is synthesized on the first user gesture.
'use strict';

let audioCtx = null;
let muted = false;

function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

const sfx = {
  play()    { tone(520, 0.12, 'triangle', 0.07, 780); },
  harmony() { tone(660, 0.14, 'sine', 0.08); setTimeout(() => tone(990, 0.18, 'sine', 0.08), 70); },
  attack()  { tone(220, 0.16, 'sawtooth', 0.05, 90); },
  hurt()    { tone(160, 0.2, 'square', 0.05, 70); },
  draw()    { tone(880, 0.07, 'sine', 0.04, 1180); },
  turn()    { tone(440, 0.1, 'triangle', 0.05, 554); },
  win()     { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.09), i * 130)); },
  lose()    { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.08), i * 180)); },
};
