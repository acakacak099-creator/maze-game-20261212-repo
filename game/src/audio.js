// Tiny WebAudio synth: drips, chimes and thuds, no audio files.
// Starts on first user gesture; silent until then.
let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.05, 'triangle', 0.10); },
  gem() { tone(1180, 0.14, 'sine', 0.5, 1760); },
  key() { tone(740, 0.12, 'square', 0.22); setTimeout(() => tone(1108, 0.18, 'square', 0.22), 90); },
  door() { tone(180, 0.35, 'sawtooth', 0.3, 90); },
  oil() { tone(520, 0.16, 'sine', 0.4, 780); },
  hurt() { tone(320, 0.28, 'sawtooth', 0.5, 110); },
  spike() { tone(900, 0.1, 'square', 0.3, 300); },
  chalk() { tone(2000, 0.05, 'triangle', 0.18, 1400); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.45), i * 120)); },
  over() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.45), i * 170)); },
  alert() { tone(1568, 0.09, 'square', 0.16); },
};
