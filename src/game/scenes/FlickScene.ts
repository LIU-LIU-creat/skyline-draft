import Phaser from 'phaser';
import { RoundScene } from './RoundScene';
import { ROUND_SECONDS, flickHitPoints, flickRoundScore, isEchoClick, isPerfectFlick } from '../logic/scoring';
import { sfx } from '../logic/audio';
import { C, W, burst, popup, shake, text } from '../ui/theme';

interface Target {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
  overclock: boolean;
  vx: number;
  vy: number;
}

const ARENA = { x0: 90, x1: 1190, y0: 150, y1: 620 };

export class FlickScene extends RoundScene {
  protected readonly duration = ROUND_SECONDS.flick;
  protected readonly roundNo = 1;
  protected readonly title = 'PRECISION FLICKS';
  protected readonly hint = 'Click the targets fast. Hit the center for PERFECT!';
  protected readonly next = 'Dodge';
  protected readonly synergyIds = ['quickdraw', 'overclock', 'balanced'];

  private g!: Phaser.GameObjects.Graphics;
  private targets: Target[] = [];
  private combo = 0;
  private reactions: number[] = [];
  private spawnIn = 0;
  private comboText!: Phaser.GameObjects.Text;
  private accText!: Phaser.GameObjects.Text;
  private cross!: Phaser.GameObjects.Graphics;
  private lastHit: { at: number; x: number; y: number } | null = null;

  constructor() {
    super('Flick');
  }

  protected setup() {
    this.targets = [];
    this.combo = 0;
    this.reactions = [];
    this.spawnIn = 0;
    this.lastHit = null;
    const frame = this.add.graphics();
    frame.lineStyle(2, C.cyan, 0.25).strokeRoundedRect(50, 110, W - 100, 550, 16);
    this.g = this.add.graphics().setDepth(10);
    this.cross = this.add.graphics().setDepth(70);
    this.comboText = text(this, W / 2, 128, '', 26, C.gold).setDepth(20);
    this.accText = text(this, W - 28, 694, '', 15, C.dim, { origin: [1, 0.5] }).setDepth(81);
    this.input.setDefaultCursor('none');
    this.events.once('shutdown', () => this.input.setDefaultCursor('default'));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.shoot(p.x, p.y));
  }

  protected begin() {
    this.spawn();
    this.spawn();
  }

  private spawn() {
    const m = this.run.profile.modifiers;
    const progress = this.elapsed / (this.duration * 1000);
    const overclock = Math.random() < m.overclockChance;
    const r = (overclock ? 30 : 38 - progress * 8) * m.flickRadius;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries++) {
      x = Phaser.Math.Between(ARENA.x0 + r, ARENA.x1 - r);
      y = Phaser.Math.Between(ARENA.y0 + r, ARENA.y1 - r);
      if (this.targets.every((t) => Phaser.Math.Distance.Between(t.x, t.y, x, y) > 160)) break;
    }
    const a = Math.random() * Math.PI * 2;
    const sp = overclock ? 170 : 0;
    this.targets.push({ x, y, r, age: 0, life: 1900 - progress * 500, overclock, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    if (overclock) this.synergyToast('overclock', 'Golden target inbound', 6000);
  }

  private shoot(x: number, y: number) {
    if (this.phase !== 'play') return;
    const s = this.run.flick;
    const idx = this.targets.findIndex((t) => Phaser.Math.Distance.Between(t.x, t.y, x, y) <= t.r);
    if (idx < 0) {
      if (isEchoClick(this.time.now, x, y, this.lastHit)) return;
      s.misses++;
      this.combo = 0;
      sfx.miss();
      popup(this, x, y, 'MISS', C.coral, 18);
      return;
    }
    const t = this.targets.splice(idx, 1)[0];
    this.lastHit = { at: this.time.now, x, y };
    const hit = {
      offset: Phaser.Math.Distance.Between(t.x, t.y, x, y) / t.r,
      remaining: 1 - t.age / t.life,
      combo: this.combo,
      overclock: t.overclock,
    };
    const pts = flickHitPoints(hit, this.run.profile.modifiers);
    const perfect = isPerfectFlick(hit);
    s.points += pts;
    s.hits++;
    if (this.combo === 4) this.synergyToast('quickdraw', 'Bigger targets, +20% score', 0);
    if (perfect) s.perfects++;
    this.reactions.push(t.age);
    sfx.flickHit(this.combo, perfect);
    this.combo++;
    s.bestCombo = Math.max(s.bestCombo, this.combo);
    const col = t.overclock ? C.gold : perfect ? C.white : C.cyan;
    burst(this, t.x, t.y, t.overclock ? C.gold : C.cyan, perfect ? 20 : 12, perfect ? 110 : 80);
    popup(this, t.x, t.y - t.r, (t.overclock ? 'OVERCLOCK ' : perfect ? 'PERFECT ' : '') + '+' + pts, col, perfect ? 24 : 20);
    shake(this, t.overclock ? 0.005 : 0.0025);
    if (this.targets.length < 2) this.spawn();
  }

  protected play(dt: number) {
    this.spawnIn -= dt;
    const max = this.elapsed > 12000 ? 3 : 2;
    if (this.spawnIn <= 0 && this.targets.length < max) {
      this.spawn();
      this.spawnIn = 450;
    }
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.age += dt;
      t.x += (t.vx * dt) / 1000;
      t.y += (t.vy * dt) / 1000;
      if (t.x < ARENA.x0 + t.r || t.x > ARENA.x1 - t.r) t.vx *= -1;
      if (t.y < ARENA.y0 + t.r || t.y > ARENA.y1 - t.r) t.vy *= -1;
      if (t.age >= t.life) {
        this.targets.splice(i, 1);
        this.run.flick.misses++;
        this.combo = 0;
        popup(this, t.x, t.y, 'TOO SLOW', C.coral, 16);
      }
    }
    this.comboText.setText(this.combo >= 2 ? 'COMBO x' + this.combo : '');
    const s = this.run.flick;
    const tot = s.hits + s.misses;
    this.accText.setText(tot ? 'ACCURACY ' + Math.round((s.hits / tot) * 100) + '%' : '');
  }

  update(time: number, dt: number) {
    super.update(time, dt);
    const g = this.g;
    g.clear();
    for (const t of this.targets) {
      const col = t.overclock ? C.gold : C.cyan;
      const k = 1 - t.age / t.life;
      const pop = Math.min(1, t.age / 120);
      const r = t.r * (0.6 + 0.4 * pop);
      g.fillStyle(col, 0.15).fillCircle(t.x, t.y, r * 1.4);
      g.fillStyle(col, 0.9).fillCircle(t.x, t.y, r);
      g.fillStyle(C.navy, 1).fillCircle(t.x, t.y, r * 0.68);
      g.fillStyle(col, 1).fillCircle(t.x, t.y, r * 0.45);
      g.fillStyle(C.white, 1).fillCircle(t.x, t.y, r * 0.18);
      g.lineStyle(3, k < 0.3 ? C.coral : C.white, 0.9).strokeCircle(t.x, t.y, r + 4 + 36 * k);
    }
    const p = this.input.activePointer;
    this.cross.clear();
    this.cross.lineStyle(2, C.white, 1);
    this.cross.strokeCircle(p.x, p.y, 10);
    this.cross.lineBetween(p.x - 18, p.y, p.x - 6, p.y).lineBetween(p.x + 6, p.y, p.x + 18, p.y);
    this.cross.lineBetween(p.x, p.y - 18, p.x, p.y - 6).lineBetween(p.x, p.y + 6, p.x, p.y + 18);
    this.cross.fillStyle(C.gold, 1).fillCircle(p.x, p.y, 2);
  }

  protected comboLevel() {
    return this.combo;
  }

  protected score() {
    return this.phase === 'outro' ? flickRoundScore(this.run.flick) : this.run.flick.points;
  }

  protected finish() {
    const s = this.run.flick;
    s.avgReactionMs = this.reactions.length ? this.reactions.reduce((a, b) => a + b, 0) / this.reactions.length : 0;
    this.targets = [];
  }
}
