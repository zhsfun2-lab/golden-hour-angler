// Synthesised sound effects with WebAudio — no audio files.
// The context is created lazily on the first user gesture (autoplay policy);
// every call is guarded so the game never breaks when audio is unavailable
// (headless screenshots, muted tab, no AudioContext).

let ctx = null;
let muted = false;

function ac() {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}

// A short oscillator blip: freq slides from `from` to `to` over `dur`.
function blip({ from = 440, to = 440, dur = 0.12, type = 'sine', gain = 0.15, when = 0 }) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  } catch {
    /* ignore */
  }
}

// Filtered noise burst (splashes, snaps, whooshes).
function noise({ dur = 0.2, gain = 0.2, freq = 1200, type = 'bandpass', when = 0, slideTo = null }) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  } catch {
    /* ignore */
  }
}

export const sfx = {
  click() {
    blip({ from: 660, to: 520, dur: 0.06, type: 'triangle', gain: 0.1 });
  },
  cast() {
    noise({ dur: 0.35, gain: 0.12, freq: 900, slideTo: 2600 });
  },
  splash() {
    noise({ dur: 0.3, gain: 0.22, freq: 1400, slideTo: 500 });
    blip({ from: 300, to: 90, dur: 0.18, type: 'sine', gain: 0.12 });
  },
  bite() {
    blip({ from: 880, to: 880, dur: 0.1, type: 'sine', gain: 0.18 });
    blip({ from: 1318, to: 1318, dur: 0.14, type: 'sine', gain: 0.16, when: 0.09 });
  },
  reelTick() {
    blip({ from: 1200, to: 1000, dur: 0.03, type: 'square', gain: 0.04 });
  },
  snap() {
    noise({ dur: 0.15, gain: 0.3, freq: 3200, type: 'highpass' });
  },
  escape() {
    blip({ from: 420, to: 140, dur: 0.35, type: 'sawtooth', gain: 0.08 });
  },
  catch() {
    // small rising fanfare
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => blip({ from: n, to: n, dur: 0.16, type: 'triangle', gain: 0.14, when: i * 0.09 }));
  },
  coin() {
    blip({ from: 988, to: 988, dur: 0.08, type: 'sine', gain: 0.14 });
    blip({ from: 1319, to: 1319, dur: 0.16, type: 'sine', gain: 0.14, when: 0.07 });
  },
  buy() {
    blip({ from: 784, to: 988, dur: 0.12, type: 'triangle', gain: 0.14 });
  },
  denied() {
    blip({ from: 220, to: 180, dur: 0.14, type: 'square', gain: 0.08 });
  },
};
