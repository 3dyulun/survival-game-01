// Every sound in Castaway Isle, synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise started on first input.

let ctx = null;
let muted = false;
let fireNoise = null;

/** Create (or return) the shared AudioContext; called from a user gesture. */
export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(m) {
  muted = m;
  if (fireNoise) fireNoise.gain.value = muted ? 0 : 0.05;
}

/** A short tone: frequency, seconds, wave shape, volume, slide-to. */
function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A burst of filtered noise: a thud, a crackle, a splash. */
function noiseBurst(dur, filterFreq, vol = 0.2, type = 'lowpass', delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  gather() {
    noiseBurst(0.12, 900, 0.25);
    tone(320, 0.09, 'triangle', 0.12, 240);
  },
  gatherDone() {
    tone(520, 0.1, 'triangle', 0.14);
    tone(780, 0.14, 'triangle', 0.14, null, 0.08);
  },
  craft() {
    tone(440, 0.12, 'triangle', 0.16);
    tone(660, 0.12, 'triangle', 0.16, null, 0.1);
    tone(880, 0.2, 'triangle', 0.16, null, 0.2);
  },
  denied() {
    tone(180, 0.16, 'square', 0.08, 140);
  },
  swing() {
    noiseBurst(0.14, 2400, 0.1, 'bandpass');
  },
  wolfHit() {
    tone(220, 0.1, 'sawtooth', 0.12, 90);
  },
  wolfDie() {
    tone(300, 0.4, 'sawtooth', 0.14, 60);
  },
  bite() {
    noiseBurst(0.15, 500, 0.3);
    tone(140, 0.2, 'sawtooth', 0.16, 70);
  },
  growl() {
    tone(85, 0.7, 'sawtooth', 0.1, 55);
    tone(110, 0.7, 'sawtooth', 0.07, 70, 0.05);
  },
  eat() {
    tone(300, 0.07, 'triangle', 0.14, 380);
    tone(340, 0.07, 'triangle', 0.14, 420, 0.1);
  },
  cook() {
    noiseBurst(0.3, 1200, 0.15, 'highpass');
    tone(600, 0.15, 'sine', 0.1, 900, 0.1);
  },
  dawn() {
    tone(523, 0.25, 'sine', 0.12);
    tone(659, 0.25, 'sine', 0.12, null, 0.15);
    tone(784, 0.4, 'sine', 0.12, null, 0.3);
  },
  dusk() {
    tone(392, 0.3, 'sine', 0.1, 330);
    tone(311, 0.5, 'sine', 0.1, 262, 0.2);
  },
  gameOver() {
    tone(330, 0.3, 'triangle', 0.14, 294);
    tone(294, 0.3, 'triangle', 0.14, 262, 0.25);
    tone(262, 0.6, 'triangle', 0.14, 196, 0.5);
  },
  sleep() {
    tone(440, 0.4, 'sine', 0.1, 523);
    tone(523, 0.6, 'sine', 0.1, 659, 0.3);
  },
};

/** A soft looping crackle while a campfire burns nearby. */
export function setFireCrackle(on) {
  const ac = ensureAudio();
  if (!ac) return;
  if (on && !fireNoise) {
    const len = ac.sampleRate * 2;
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.25;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ac.createGain();
    gain.gain.value = muted ? 0 : 0.05;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
    fireNoise = { src, gain };
  } else if (!on && fireNoise) {
    try {
      fireNoise.src.stop();
    } catch {
      // Already stopped.
    }
    fireNoise = null;
  }
}
