/** Procedural WebAudio sound effects. No audio files are loaded. */
export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;
  private music: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicWanted = false;
  private nextNote = 0;
  private step = 0;
  private tempo = 112;

  /** Must be called from a user gesture to satisfy autoplay policies. */
  unlock() {
    const activation = (globalThis.navigator as Navigator | undefined)?.userActivation;
    if (activation && !activation.isActive && !this.ctx) return;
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
      this.music = this.ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    if (this.musicWanted && !this.musicTimer) this.runMusic();
  }

  get musicPlaying() {
    return this.musicWanted;
  }

  startMusic() {
    this.musicWanted = true;
    this.tempo = MUSIC_BASE_BPM;
    if (this.ctx) this.runMusic();
  }

  stopMusic() {
    this.musicWanted = false;
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    if (this.ctx && this.music) {
      const t = this.ctx.currentTime;
      this.music.gain.cancelScheduledValues(t);
      this.music.gain.setTargetAtTime(0, t, 0.15);
    }
  }

  /** Called every frame of an active round. */
  setMusicUrgency(remainingSeconds: number) {
    this.tempo = musicTempo(remainingSeconds);
  }

  private runMusic() {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    this.music!.gain.cancelScheduledValues(t);
    this.music!.gain.setTargetAtTime(0.32, t, 0.25);
    if (this.musicTimer) return;
    this.nextNote = t + 0.05;
    this.musicTimer = setInterval(() => this.schedule(), 40);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    if (this.nextNote < ctx.currentTime - 0.2) this.nextNote = ctx.currentTime + 0.02;
    while (this.nextNote < ctx.currentTime + 0.15) {
      const len = 60 / this.tempo / 4;
      if (!this.muted) this.musicStep(this.step, this.nextNote, len);
      this.nextNote += len;
      this.step = (this.step + 1) % 64;
    }
  }

  private musicStep(step: number, t: number, len: number) {
    const ctx = this.ctx!;
    const chord = MUSIC_CHORDS[Math.floor(step / 16) % MUSIC_CHORDS.length];
    const note = (freq: number, dur: number, type: OscillatorType, vol: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.music!);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
    note(chord[pattern[step % 8]], len * 0.9, 'triangle', 0.16);
    if (step % 4 === 0) note(chord[0] / 2, len * 3.5, 'sine', 0.35);
    if (step % 8 === 4) note(chord[0] / 2, len * 1.5, 'square', 0.04);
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

export const MUSIC_BASE_BPM = 112;
const MUSIC_CHORDS = [
  [220, 261.6, 329.6, 440],
  [174.6, 220, 261.6, 349.2],
  [261.6, 329.6, 392, 523.3],
  [196, 246.9, 293.7, 392],
];

/** Music speeds up gradually over the final five seconds of a round. */
export function musicTempo(remainingSeconds: number): number {
  if (remainingSeconds >= 5) return MUSIC_BASE_BPM;
  const k = 1 - Math.max(0, remainingSeconds) / 5;
  return Math.round(MUSIC_BASE_BPM + k * 28);
}

/** Combo raises the hit pitch by a semitone per step, capped at two octaves. */
export function flickPitch(combo: number): number {
  return 440 * Math.pow(2, Math.min(Math.max(combo, 0), 24) / 12);
}

export const sfx = new Synth();
