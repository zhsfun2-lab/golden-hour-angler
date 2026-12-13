// All sound is synthesized with WebAudio: no audio files, no network.
// The context is created lazily on the first user gesture; every call is
// guarded so a headless or muted browser never throws.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** A short oscillator blip: frequency slides from `from` to `to`. */
  blip(from, to, seconds, type, gain) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + seconds);
      g.gain.setValueAtTime(gain || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  /** Filtered noise burst, for splashes and the cast whoosh. */
  noise(seconds, filterFreq, gain) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq || 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(t);
    } catch { /* see blip */ }
  }

  cast() { this.noise(0.35, 900, 0.12); this.blip(300, 700, 0.18, 'sine', 0.06); }
  splash() { this.noise(0.4, 1600, 0.25); }
  bite() { this.blip(880, 1320, 0.12, 'square', 0.12); this.blip(1320, 1760, 0.1, 'square', 0.1); }
  hook() { this.blip(220, 440, 0.12, 'triangle', 0.18); }
  reelTick() { this.blip(1400, 1400, 0.03, 'square', 0.05); }
  snap() { this.noise(0.15, 3000, 0.2); this.blip(500, 90, 0.25, 'sawtooth', 0.12); }
  escape() { this.blip(400, 140, 0.4, 'sine', 0.12); }
  coin() { this.blip(988, 988, 0.08, 'sine', 0.12); setTimeout(() => this.blip(1319, 1319, 0.14, 'sine', 0.12), 70); }
  catch() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, n, 0.22, 'triangle', 0.14), i * 90));
  }
}
