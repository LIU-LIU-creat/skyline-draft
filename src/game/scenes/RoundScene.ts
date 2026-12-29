import Phaser from 'phaser';
import type { Run } from '../run';
import { sfx } from '../logic/audio';
import { C, H, SkyBackground, W, fmt, frameDt, panel, text } from '../ui/theme';
import { fadeIn, goTo } from '../ui/transition';

export const COMBO_GLOW_AT = 5;

const INTRO_MS = 1600;
const OUTRO_MS = 1300;

/** Shared lifecycle for the three timed rounds: intro card, play, outro, next scene. */
export abstract class RoundScene extends Phaser.Scene {
  protected run!: Run;
  protected elapsed = 0;
  protected phase: 'intro' | 'play' | 'outro' = 'intro';
  private sky!: SkyBackground;
  private hud!: Phaser.GameObjects.Graphics;
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private lastTick = -1;
  private glow!: Phaser.GameObjects.Graphics;
  private glowLevel = 0;
  private toastBox: Phaser.GameObjects.Container | null = null;
  private toastAt = new Map<string, number>();

  protected abstract readonly duration: number;
  protected abstract readonly roundNo: number;
  protected abstract readonly title: string;
  protected abstract readonly hint: string;
  protected abstract readonly next: string;
  protected abstract readonly synergyIds: string[];

  protected abstract setup(): void;
  protected abstract play(dt: number): void;
  protected abstract score(): number;
  protected abstract finish(): void;
  protected begin(): void {}
  protected abstract comboLevel(): number;
  protected toastAnchor: [number, number] = [900, 42];

  init(data: { run: Run }) {
    this.run = data.run;
    this.elapsed = 0;
    this.phase = 'intro';
    this.lastTick = -1;
    this.glowLevel = 0;
    this.toastBox = null;
    this.toastAt = new Map();
  }

  create() {
    fadeIn(this);
    this.sky = new SkyBackground(this, 0.45);
    this.glow = this.add.graphics().setDepth(90);
    this.hud = this.add.graphics().setDepth(80);
    text(this, 28, 30, 'ROUND ' + this.roundNo + ' / 3', 14, C.cyan, { origin: [0, 0.5] }).setDepth(81);
    text(this, 28, 56, this.title, 26, C.white, { origin: [0, 0.5] }).setDepth(81);
    this.timerText = text(this, W / 2, 44, String(this.duration), 44, C.white).setDepth(81);
    text(this, W - 28, 28, 'SCORE', 14, C.cyan, { origin: [1, 0.5] }).setDepth(81);
    this.scoreText = text(this, W - 28, 56, '0', 30, C.gold, { origin: [1, 0.5] }).setDepth(81);

    const active = this.run.profile.active.filter((s) => this.synergyIds.includes(s.id));
    let bx = 28;
    if (!active.length) {
      text(this, bx, H - 26, 'No synergy for this round', 14, C.dim, { origin: [0, 0.5] }).setDepth(81);
    }
    for (const s of active) {
      const t = text(this, bx + 14, H - 26, s.glyph + '  ' + s.name + ' · ' + s.effect, 15, s.color, { origin: [0, 0.5] }).setDepth(82);
      const g = this.add.graphics().setDepth(81);
      panel(g, bx, H - 42, t.width + 28, 32, s.color, C.panel, 0.95);
      bx += t.width + 40;
    }

    this.setup();
    this.showCard('ROUND ' + this.roundNo, this.title, this.hint, INTRO_MS);
    sfx.go();
    this.time.delayedCall(INTRO_MS, () => {
      this.phase = 'play';
      sfx.startMusic();
      this.begin();
    });
  }

  private showCard(kicker: string, title: string, sub: string, ms: number) {
    const c = this.add.container(W / 2, H / 2).setDepth(100);
    const g = this.add.graphics();
    g.fillStyle(C.navy, 0.82).fillRect(-W / 2, -110, W, 220);
    g.fillStyle(C.cyan, 1).fillRect(-W / 2, -110, W, 3).fillRect(-W / 2, 107, W, 3);
    c.add([g, text(this, 0, -62, kicker, 20, C.cyan), text(this, 0, -10, title, 60, C.white), text(this, 0, 52, sub, 24, C.gold)]);
    c.setAlpha(0).setScale(0.9);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: ms - 250, duration: 250, onComplete: () => c.destroy() });
  }

  /** Micro-toast announcing that a drafted synergy just did something. */
  protected synergyToast(id: string, detail: string, cooldownMs = 4000) {
    const s = this.run.profile.active.find((x) => x.id === id);
    if (!s) return;
    const last = this.toastAt.get(id);
    if (last !== undefined && this.elapsed - last < cooldownMs) return;
    this.toastAt.set(id, this.elapsed);
    this.toastBox?.destroy();
    const c = this.add.container(W / 2, 0).setDepth(95);
    const kicker = text(this, 0, -9, 'DRAFTED SYNERGY ACTIVE', 10, C.dim, { letterSpacing: 2 });
    const body = text(this, 0, 9, s.glyph + ' ' + s.name + ' · ' + detail, 15, s.color);
    const w = Math.max(kicker.width, body.width) + 36;
    const g = this.add.graphics();
    panel(g, -w / 2, -22, w, 44, s.color, C.navy, 0.95);
    c.add([g, kicker, body]);
    const [tx, ty] = this.toastAnchor;
    c.setPosition(tx, ty - 10).setAlpha(0);
    this.toastBox = c;
    this.tweens.add({ targets: c, alpha: 1, y: ty, duration: 160, ease: 'Cubic.easeOut' });
    this.tweens.add({
      targets: c,
      alpha: 0,
      delay: 1300,
      duration: 250,
      onComplete: () => {
        if (this.toastBox === c) this.toastBox = null;
        c.destroy();
      },
    });
  }

  private drawGlow(time: number, dt: number) {
    const combo = this.phase === 'play' ? this.comboLevel() : 0;
    const target = combo >= COMBO_GLOW_AT ? Math.min(1, 0.55 + (combo - COMBO_GLOW_AT) * 0.06) : 0;
    this.glowLevel += (target - this.glowLevel) * Math.min(1, dt / 150);
    const g = this.glow;
    g.clear();
    if (this.glowLevel < 0.02) return;
    const pulse = 0.8 + 0.2 * Math.sin(time / 140);
    const col = combo >= 10 ? C.gold : C.cyan;
    for (let i = 0; i < 8; i++) {
      const a = this.glowLevel * pulse * 0.09 * (1 - i / 8);
      const inset = i * 5;
      g.lineStyle(6, col, a).strokeRect(inset, inset, W - inset * 2, H - inset * 2);
    }
    g.lineStyle(3, col, this.glowLevel * 0.8).strokeRect(1.5, 1.5, W - 3, H - 3);
  }

  protected get remaining() {
    return Math.max(0, this.duration - this.elapsed / 1000);
  }

  update(_t: number, rawDt: number) {
    const dt = frameDt(this, rawDt);
    this.sky.update(dt);
    if (this.phase === 'play') {
      this.elapsed += dt;
      this.play(dt);
      sfx.setMusicUrgency(this.remaining);
      const secs = Math.ceil(this.remaining);
      if (secs <= 3 && secs > 0 && secs !== this.lastTick) {
        this.lastTick = secs;
        sfx.tick();
      }
      if (this.remaining <= 0) {
        this.phase = 'outro';
        this.finish();
        sfx.setMusicUrgency(this.duration);
        sfx.tick(true);
        this.showCard('TIME!', fmt(this.score()), this.title + ' COMPLETE', OUTRO_MS);
        this.time.delayedCall(OUTRO_MS - 180, () => goTo(this, this.next, { run: this.run }));
      }
    }
    this.drawGlow(_t, dt);
    const frac = this.remaining / this.duration;
    this.hud.clear();
    this.hud.fillStyle(C.navy, 0.75).fillRect(0, 0, W, 84);
    this.hud.fillStyle(C.panelHi, 1).fillRect(0, 84, W, 6);
    this.hud.fillStyle(frac < 0.2 ? C.coral : C.cyan, 1).fillRect(0, 84, W * frac, 6);
    this.timerText.setText(String(Math.ceil(this.remaining))).setColor(frac < 0.2 ? '#ff4d6d' : '#ffffff');
    this.scoreText.setText(fmt(this.score()));
  }
}
