import Phaser from 'phaser';
import { ROSTER, ROLE_COLORS } from '../data/roster';
import { leaderboard } from '../logic/leaderboard';
import { sfx } from '../logic/audio';
import { newRun } from '../run';
import { frameDt, C, H, SkyBackground, W, burst, button, fmt, panel, popup, text } from '../ui/theme';
import { fadeIn, goTo } from '../ui/transition';
import { drawEmblem } from '../ui/emblem';

export class AttractScene extends Phaser.Scene {
  private sky!: SkyBackground;
  private demo!: Phaser.GameObjects.Graphics;
  private t = 0;
  private target = { x: 0, y: 0, age: 0 };
  private cursor = { x: 900, y: 400 };
  private started = false;

  constructor() {
    super('Attract');
  }

  create() {
    this.started = false;
    this.t = 0;
    this.sky = new SkyBackground(this, 1);
    fadeIn(this);
    sfx.stopMusic();

    // Branding
    text(this, 90, 110, 'ESPORTS BOOTH CHALLENGE', 18, C.gold, { origin: [0, 0.5], letterSpacing: 4 });
    const t1 = text(this, 86, 180, 'SKYLINE', 104, C.white, { origin: [0, 0.5], fontStyle: 'bold italic' });
    const t2 = text(this, 86, 278, 'DRAFT', 104, C.cyan, { origin: [0, 0.5], fontStyle: 'bold italic' });
    t2.setShadow(0, 0, '#00aeef', 24, false, true);
    this.tweens.add({ targets: [t1, t2], x: '+=6', duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    text(this, 92, 352, 'Draft your squad. Flick. Dodge. Call the clutch.', 22, C.white, { origin: [0, 0.5], fontStyle: 'normal' });

    const steps = ['15s DRAFT', 'FLICK', 'DODGE', 'CLUTCH'];
    steps.forEach((s, i) => {
      const x = 92 + i * 128;
      const g = this.add.graphics();
      panel(g, x, 384, 118, 34, i === 0 ? C.gold : C.cyan, C.panel, 0.9);
      text(this, x + 59, 401, s, 15, i === 0 ? C.gold : C.white);
    });

    const play = button(this, 272, 500, 360, 84, 'PLAY (90s)', () => this.start(), { size: 40 });
    this.tweens.add({ targets: play.label, scale: 1.06, duration: 600, yoyo: true, repeat: -1 });
    text(this, 272, 566, 'Click or press SPACE / ENTER', 16, C.dim, { fontStyle: 'normal' });

    button(this, 272, 612, 260, 40, 'LIVE LEADERBOARD ↗', () => window.open('./leaderboard.html', 'skyline-leaderboard'), {
      fill: C.panel,
      color: C.cyan,
      stroke: C.cyan,
      size: 16,
    });

    // Preview demo panel
    const frame = this.add.graphics();
    panel(frame, 700, 110, 500, 470, C.cyan, C.panel, 0.95);
    text(this, 724, 138, 'LIVE PREVIEW', 14, C.cyan, { origin: [0, 0.5], letterSpacing: 3 });
    const dot = this.add.circle(1172, 138, 6, C.coral);
    this.tweens.add({ targets: dot, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    this.demo = this.add.graphics();
    this.respawn();

    // Roster strip inside preview
    ROSTER.filter((_, i) => i % 3 === 0).forEach((a, i) => {
      const x = 760 + i * 95;
      const g = this.add.graphics();
      drawEmblem(g, x, 520, 24, a);
      text(this, x, 560, a.name, 12, ROLE_COLORS[a.role]);
    });

    // Top score ticker
    const top = text(this, 950, 612, '', 18, C.gold);
    const refresh = () => {
      const e = leaderboard().top(1)[0];
      top.setText(e ? 'TOP COACH  ' + e.handle + '  ·  ' + fmt(e.score) : 'BE THE FIRST COACH ON THE BOARD');
    };
    refresh();
    const unsub = leaderboard().subscribe(refresh);
    this.events.once('shutdown', unsub);

    text(this, W / 2, H - 24, 'R Reset  ·  F Fullscreen  ·  M Mute', 15, C.dim, { fontStyle: 'normal' });

    this.input.keyboard?.on('keydown-SPACE', () => this.start());
    this.input.keyboard?.on('keydown-ENTER', () => this.start());
  }

  private respawn() {
    this.target = { x: 760 + Math.random() * 380, y: 200 + Math.random() * 250, age: 0 };
  }

  private start() {
    if (this.started) return;
    this.started = true;
    sfx.unlock();
    sfx.go();
    goTo(this, 'Draft', { run: newRun() });
  }

  update(_t: number, dt: number) {
    dt = frameDt(this, dt);
    this.sky.update(dt);
    this.t += dt;
    const tg = this.target;
    tg.age += dt;
    this.cursor.x += (tg.x - this.cursor.x) * Math.min(1, dt / 110);
    this.cursor.y += (tg.y - this.cursor.y) * Math.min(1, dt / 110);
    if (tg.age > 750) {
      burst(this, tg.x, tg.y, C.cyan, 12, 60);
      popup(this, tg.x, tg.y - 20, 'PERFECT +' + (200 + Math.floor(Math.random() * 150)), C.gold, 18);
      this.respawn();
    }
    const g = this.demo;
    g.clear();
    g.lineStyle(1, C.cyan, 0.12);
    for (let x = 720; x < 1200; x += 40) g.lineBetween(x, 165, x, 480);
    for (let y = 165; y <= 480; y += 40) g.lineBetween(720, y, 1180, y);
    const t = this.target;
    const k = Math.min(1, t.age / 750);
    g.fillStyle(C.cyan, 0.2).fillCircle(t.x, t.y, 34);
    g.fillStyle(C.cyan, 1).fillCircle(t.x, t.y, 20);
    g.fillStyle(C.white, 1).fillCircle(t.x, t.y, 7);
    g.lineStyle(3, C.white, 0.8).strokeCircle(t.x, t.y, 50 - 28 * k);
    const c = this.cursor;
    g.lineStyle(2, C.gold, 1);
    g.lineBetween(c.x - 14, c.y, c.x - 5, c.y).lineBetween(c.x + 5, c.y, c.x + 14, c.y);
    g.lineBetween(c.x, c.y - 14, c.x, c.y - 5).lineBetween(c.x, c.y + 5, c.x, c.y + 14);
  }
}
