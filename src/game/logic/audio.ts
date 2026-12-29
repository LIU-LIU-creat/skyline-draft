/** Procedural WebAudio sound effects. No audio files are loaded. */
export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;

  /** Must be called from a user gesture to satisfy autoplay policies. */
  unlock() {
    if (!this.ctx) {
      const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.01);
    return this.muted;
  }

  private ready(): AudioContext | null {
    return this.ctx && this.master && !this.muted ? this.ctx : null;
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; delay?: number; to?: number; attack?: number } = {}) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.2, t + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, opts: { vol?: number; from?: number; to?: number; type?: BiquadFilterType; delay?: number } = {}) {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.from ?? 1000, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  click() {
    this.tone(1200, 0.05, { type: 'square', vol: 0.06, to: 1800 });
  }
  hover() {
    this.tone(900, 0.03, { type: 'sine', vol: 0.04 });
  }
  lockIn(n = 0) {
    const base = 523.25 * Math.pow(2, (n * 2) / 12);
    this.tone(base, 0.25, { type: 'triangle', vol: 0.22 });
    this.tone(base * 1.5, 0.35, { type: 'sine', vol: 0.16, delay: 0.06 });
  }
  synergy() {
    [659, 880, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.12, delay: 0.08 + i * 0.05 }));
  }
  squadLocked() {
    [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, { type: 'sawtooth', vol: 0.06, delay: i * 0.07 }));
    this.noise(0.6, { vol: 0.12, from: 400, to: 4000 });
  }
  flickHit(combo: number, perfect: boolean) {
    const f = flickPitch(combo);
    this.tone(f, 0.12, { type: 'square', vol: 0.08, to: f * 1.5 });
    this.tone(f * 2, 0.08, { type: 'sine', vol: 0.12 });
    if (perfect) this.tone(f * 3, 0.18, { type: 'triangle', vol: 0.08, delay: 0.03 });
  }
  miss() {
    this.tone(180, 0.12, { type: 'sawtooth', vol: 0.08, to: 110 });
  }
  whoosh() {
    this.noise(0.35, { vol: 0.18, from: 300, to: 2400 });
  }
  orb() {
    this.tone(1046, 0.1, { type: 'sine', vol: 0.14, to: 1568 });
  }
  laser() {
    this.tone(900, 0.3, { type: 'sawtooth', vol: 0.05, to: 120 });
    this.noise(0.25, { vol: 0.08, from: 3000, to: 600 });
  }
  shieldBreak() {
    this.noise(0.3, { vol: 0.25, from: 5000, to: 1500, type: 'highpass' });
    this.tone(1400, 0.25, { type: 'triangle', vol: 0.12, to: 500 });
  }
  hurt() {
    this.tone(140, 0.3, { type: 'square', vol: 0.12, to: 60 });
    this.noise(0.2, { vol: 0.2, from: 800, type: 'lowpass' });
  }
  clutchWin(streak: number) {
    const root = 440 * Math.pow(2, Math.min(streak, 8) / 12);
    [1, 1.25, 1.5, 2].forEach((r, i) => this.tone(root * r, 0.22, { type: 'square', vol: 0.06, delay: i * 0.05 }));
    this.tone(root * 2, 0.4, { type: 'triangle', vol: 0.12, delay: 0.2 });
  }
  clutchFail() {
    this.tone(300, 0.18, { type: 'sawtooth', vol: 0.1, to: 200 });
    this.tone(200, 0.25, { type: 'sawtooth', vol: 0.1, to: 130, delay: 0.12 });
  }
  tick(final = false) {
    this.tone(final ? 1320 : 880, final ? 0.15 : 0.06, { type: 'square', vol: 0.07 });
  }
  go() {
    this.tone(660, 0.3, { type: 'sawtooth', vol: 0.08, to: 1320 });
  }
  results() {
    [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => this.tone(f, 1.4, { type: 'triangle', vol: 0.1, delay: i * 0.04, attack: 0.02 }));
  }
}

/** Combo raises the hit pitch by a semitone per step, capped at two octaves. */
export function flickPitch(combo: number): number {
  return 440 * Math.pow(2, Math.min(Math.max(combo, 0), 24) / 12);
}

export const sfx = new Synth();
