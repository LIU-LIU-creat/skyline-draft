import Phaser from 'phaser';
import { RoundScene } from './RoundScene';
import { ROUND_SECONDS, dodgeOrbPoints, dodgeRoundScore, dodgeStreakMultiplier, dodgeSurvivalPoints, streakAfterHit } from '../logic/scoring';
import { sfx } from '../logic/audio';
import { C, burst, popup, shake, text } from '../ui/theme';

const A = { x: 60, y: 110, w: 1160, h: 550 };
const DRONE_R = 14;

interface Laser { x1: number; y1: number; x2: number; y2: number; age: number; warn: number; fire: number; fired: boolean }
interface Pulse { x: number; y: number; age: number; warn: number; r: number; gap: number }
interface Orb { x: number; y: number; age: number }

function distToSeg(px: number, py: number, l: Laser) {
  const dx = l.x2 - l.x1;
  const dy = l.y2 - l.y1;
  const t = Phaser.Math.Clamp(((px - l.x1) * dx + (py - l.y1) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - (l.x1 + t * dx), py - (l.y1 + t * dy));
}

export class DodgeScene extends RoundScene {
  protected readonly duration = ROUND_SECONDS.dodge;
  protected readonly roundNo = 2;
  protected readonly title = 'PULSE DODGE';
  protected readonly hint = 'Move with mouse or WASD. Dodge lasers, grab energy orbs!';
  protected readonly next = 'Clutch';
  protected readonly synergyIds = ['aero', 'bastion', 'balanced'];

  private g!: Phaser.GameObjects.Graphics;
  private d = { x: 640, y: 385, vx: 0, vy: 0 };
  private lasers: Laser[] = [];
  private pulses: Pulse[] = [];
  private orbs: Orb[] = [];
  private trail: { x: number; y: number }[] = [];
  private streak = 0;
  private shields = 0;
  private invuln = 0;
  private laserIn = 0;
  private pulseIn = 0;
  private orbIn = 0;
  private useKeys = false;
  private orbCombo = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private info!: Phaser.GameObjects.Text;
  private shieldText!: Phaser.GameObjects.Text;

  constructor() {
    super('Dodge');
  }

  protected setup() {
    this.d = { x: 640, y: 385, vx: 0, vy: 0 };
    this.lasers = [];
    this.pulses = [];
    this.orbs = [];
    this.trail = [];
    this.streak = 0;
    this.invuln = 0;
    this.laserIn = 600;
    this.pulseIn = 2500;
    this.orbIn = 0;
    this.useKeys = false;
    this.orbCombo = 0;
    this.shields = this.run.profile.modifiers.shields;
    const frame = this.add.graphics();
    frame.fillStyle(C.panel, 0.5).fillRoundedRect(A.x, A.y, A.w, A.h, 16);
    frame.lineStyle(2, C.cyan, 0.35).strokeRoundedRect(A.x, A.y, A.w, A.h, 16);
    frame.lineStyle(1, C.cyan, 0.07);
    for (let x = A.x + 40; x < A.x + A.w; x += 40) frame.lineBetween(x, A.y, x, A.y + A.h);
    for (let y = A.y + 40; y < A.y + A.h; y += 40) frame.lineBetween(A.x, y, A.x + A.w, y);
    this.g = this.add.graphics().setDepth(10);
    const maskShape = this.make.graphics({}, false).fillRect(A.x, A.y, A.w, A.h);
    const mask = maskShape.createGeometryMask();
    this.g.setMask(mask);
    // The mask shape is not on the display list, so release it (and the mask) explicitly.
    this.events.once('shutdown', () => {
      this.g.clearMask(true);
      maskShape.destroy();
    });
    this.info = text(this, A.x + 18, A.y + 22, '', 18, C.gold, { origin: [0, 0.5] }).setDepth(20);
    this.shieldText = text(this, A.x + A.w - 18, A.y + 22, '', 18, C.cyan, { origin: [1, 0.5] }).setDepth(20);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('pointermove', () => (this.useKeys = false));
    this.input.setDefaultCursor('crosshair');
    this.events.once('shutdown', () => this.input.setDefaultCursor('default'));
  }

  private spawnLaser() {
    const kind = Math.random();
    let l: Omit<Laser, 'age' | 'warn' | 'fire' | 'fired'>;
    if (kind < 0.4) {
      const y = Phaser.Math.Clamp(this.d.y + Phaser.Math.Between(-60, 60), A.y + 20, A.y + A.h - 20);
      l = { x1: A.x, y1: y, x2: A.x + A.w, y2: y };
    } else if (kind < 0.8) {
      const x = Phaser.Math.Clamp(this.d.x + Phaser.Math.Between(-80, 80), A.x + 20, A.x + A.w - 20);
      l = { x1: x, y1: A.y, x2: x, y2: A.y + A.h };
    } else {
      const x = Phaser.Math.Between(A.x, A.x + A.w);
      l = { x1: x, y1: A.y, x2: Phaser.Math.Clamp(x + Phaser.Math.Between(-500, 500), A.x, A.x + A.w), y2: A.y + A.h };
    }
    this.lasers.push({ ...l, age: 0, warn: 900, fire: 350, fired: false });
  }

  private spawnPulse() {
    // Spawn away from the drone so the player has time to react.
    let x = 0;
    let y = 0;
    for (let i = 0; i < 10; i++) {
      x = Phaser.Math.Between(A.x + 100, A.x + A.w - 100);
      y = Phaser.Math.Between(A.y + 80, A.y + A.h - 80);
      if (Math.hypot(x - this.d.x, y - this.d.y) > 220) break;
    }
    this.pulses.push({ x, y, age: 0, warn: 700, r: 0, gap: Math.random() * Math.PI * 2 });
    sfx.whoosh();
  }

  private spawnOrb() {
    this.orbs.push({ x: Phaser.Math.Between(A.x + 50, A.x + A.w - 50), y: Phaser.Math.Between(A.y + 60, A.y + A.h - 50), age: 0 });
  }

  private hit() {
    if (this.invuln > 0) return;
    const s = this.run.dodge;
    this.invuln = 1200;
    if (this.shields > 0) {
      this.shields--;
      s.shieldsUsed++;
      const src = this.run.profile.active.some((x) => x.id === 'aero') && (s.shieldsUsed === 1 || !this.run.profile.active.some((x) => x.id === 'bastion')) ? 'aero' : 'bastion';
      this.synergyToast(src, 'Shield absorbed a hit', 0);
      sfx.shieldBreak();
      burst(this, this.d.x, this.d.y, C.cyan, 22, 110);
      popup(this, this.d.x, this.d.y - 30, 'SHIELD!', C.cyan, 24);
      shake(this, 0.004, 120);
    } else {
      s.hitsTaken++;
      this.orbCombo = 0;
      this.streak = streakAfterHit(this.streak);
      sfx.hurt();
      burst(this, this.d.x, this.d.y, C.coral, 22, 110);
      popup(this, this.d.x, this.d.y - 30, 'STREAK HALVED', C.coral, 22);
      shake(this, 0.008, 180);
      this.cameras.main.flash(120, 255, 77, 109, false);
    }
  }

  protected play(dt: number) {
    const sec = dt / 1000;
    const m = this.run.profile.modifiers;
    const s = this.run.dodge;
    const prog = this.elapsed / (this.duration * 1000);
    const k = this.keys;
    const kx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const ky = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (kx || ky) this.useKeys = true;
    const d = this.d;
    let tvx: number;
    let tvy: number;
    if (this.useKeys) {
      const len = Math.hypot(kx, ky) || 1;
      tvx = (kx / len) * 560;
      tvy = (ky / len) * 560;
    } else {
      const p = this.input.activePointer;
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const dist = Math.hypot(dx, dy);
      const sp = Math.min(900, dist * 9);
      tvx = dist > 1 ? (dx / dist) * sp : 0;
      tvy = dist > 1 ? (dy / dist) * sp : 0;
    }
    const ease = 1 - Math.exp(-sec * 14);
    d.vx += (tvx - d.vx) * ease;
    d.vy += (tvy - d.vy) * ease;
    d.x = Phaser.Math.Clamp(d.x + d.vx * sec, A.x + DRONE_R, A.x + A.w - DRONE_R);
    d.y = Phaser.Math.Clamp(d.y + d.vy * sec, A.y + DRONE_R, A.y + A.h - DRONE_R);
    this.trail.push({ x: d.x, y: d.y });
    if (this.trail.length > 14) this.trail.shift();

    this.streak += sec;
    s.bestStreak = Math.max(s.bestStreak, this.streak);
    s.points += dodgeSurvivalPoints(sec, this.streak, m);
    this.invuln -= dt;

    this.laserIn -= dt;
    if (this.laserIn <= 0) {
      this.spawnLaser();
      if (prog > 0.5 && Math.random() < 0.4) this.spawnLaser();
      this.laserIn = 1300 - prog * 600;
    }
    this.pulseIn -= dt;
    if (this.pulseIn <= 0) {
      this.spawnPulse();
      this.pulseIn = 3200 - prog * 1400;
    }
    this.orbIn -= dt;
    if (this.orbIn <= 0 && this.orbs.length < 4) {
      this.spawnOrb();
      this.orbIn = 700;
    }

    for (const l of this.lasers) {
      l.age += dt;
      if (l.age >= l.warn) {
        if (!l.fired) {
          l.fired = true;
          sfx.laser();
        }
        if (distToSeg(d.x, d.y, l) < 10 + DRONE_R * 0.7) this.hit();
      }
    }
    this.lasers = this.lasers.filter((l) => l.age < l.warn + l.fire);

    for (const p of this.pulses) {
      p.age += dt;
      if (p.age > p.warn) {
        p.r += 260 * sec;
        const dist = Math.hypot(d.x - p.x, d.y - p.y);
        const ang = Math.atan2(d.y - p.y, d.x - p.x);
        const inGap = Math.abs(Phaser.Math.Angle.Wrap(ang - p.gap)) < 0.45;
        if (!inGap && Math.abs(dist - p.r) < 8 + DRONE_R * 0.6) this.hit();
      }
    }
    this.pulses = this.pulses.filter((p) => p.r < 520);

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      if (Math.hypot(o.x - d.x, o.y - d.y) < 30) {
        const pts = dodgeOrbPoints(this.streak, m);
        s.points += pts;
        s.orbs++;
        this.orbCombo++;
        sfx.orb();
        burst(this, o.x, o.y, C.cyan, 10, 50);
        popup(this, o.x, o.y - 16, '+' + pts, C.cyan, 18);
        this.orbs.splice(i, 1);
      } else if (o.age > 6000) this.orbs.splice(i, 1);
    }

    this.info.setText('STREAK ' + this.streak.toFixed(1) + 's  ·  x' + dodgeStreakMultiplier(this.streak).toFixed(2) + '  ·  ORBS ' + s.orbs + (this.orbCombo >= 5 ? '  ·  COMBO ' + this.orbCombo : ''));
    this.shieldText.setText(this.shields > 0 ? 'SHIELD ' + '⬢'.repeat(this.shields) : '');
  }

  update(time: number, dt: number) {
    super.update(time, dt);
    const g = this.g;
    g.clear();
    for (const o of this.orbs) {
      const pulse = 1 + Math.sin(o.age / 120) * 0.15;
      const fade = o.age > 5000 ? 0.4 + 0.4 * Math.sin(o.age / 50) : 1;
      g.fillStyle(C.cyan, 0.2 * fade).fillCircle(o.x, o.y, 20 * pulse);
      g.fillStyle(C.cyan, fade).fillCircle(o.x, o.y, 10 * pulse);
      g.fillStyle(C.white, fade).fillCircle(o.x - 3, o.y - 3, 3);
    }
    for (const l of this.lasers) {
      if (l.age < l.warn) {
        const blink = 0.25 + 0.5 * Math.abs(Math.sin(l.age / 70));
        g.lineStyle(2, C.coral, blink).lineBetween(l.x1, l.y1, l.x2, l.y2);
        g.lineStyle(20, C.coral, 0.06 + 0.1 * (l.age / l.warn)).lineBetween(l.x1, l.y1, l.x2, l.y2);
      } else {
        g.lineStyle(30, C.coral, 0.25).lineBetween(l.x1, l.y1, l.x2, l.y2);
        g.lineStyle(16, C.coral, 0.9).lineBetween(l.x1, l.y1, l.x2, l.y2);
        g.lineStyle(5, C.white, 1).lineBetween(l.x1, l.y1, l.x2, l.y2);
      }
    }
    for (const p of this.pulses) {
      if (p.age <= p.warn) {
        g.lineStyle(3, C.coral, 0.8).strokeCircle(p.x, p.y, 12 + (p.age / p.warn) * 20);
        g.fillStyle(C.coral, 0.8).fillCircle(p.x, p.y, 6);
      } else {
        const fade = Phaser.Math.Clamp(1 - p.r / 560, 0.2, 1);
        g.lineStyle(18, C.coral, 0.2 * fade);
        g.beginPath().arc(p.x, p.y, p.r, p.gap + 0.45, p.gap - 0.45 + Math.PI * 2).strokePath();
        g.lineStyle(6, C.coral, fade);
        g.beginPath().arc(p.x, p.y, p.r, p.gap + 0.45, p.gap - 0.45 + Math.PI * 2).strokePath();
      }
    }
    this.trail.forEach((t, i) => g.fillStyle(C.cyan, (i / this.trail.length) * 0.3).fillCircle(t.x, t.y, 4 + i * 0.6));
    const d = this.d;
    const flash = this.invuln > 0 && Math.floor(this.invuln / 80) % 2 === 0;
    if (this.shields > 0) g.lineStyle(3, C.cyan, 0.7 + Math.sin(time / 150) * 0.2).strokeCircle(d.x, d.y, 26);
    if (!flash) {
      const ang = Math.hypot(d.vx, d.vy) > 30 ? Math.atan2(d.vy, d.vx) : -Math.PI / 2;
      const pt = (a: number, r: number) => new Phaser.Math.Vector2(d.x + Math.cos(ang + a) * r, d.y + Math.sin(ang + a) * r);
      g.fillStyle(C.white, 0.15).fillCircle(d.x, d.y, 22);
      g.fillStyle(C.white, 1).fillPoints([pt(0, 20), pt(2.4, 16), pt(Math.PI, 7), pt(-2.4, 16)], true);
      g.fillStyle(C.gold, 1).fillCircle(d.x, d.y, 5);
    }
  }

  protected comboLevel() {
    return this.orbCombo;
  }

  protected score() {
    return this.phase === 'outro' ? dodgeRoundScore(this.run.dodge) : this.run.dodge.points;
  }

  protected finish() {
    this.lasers = [];
    this.pulses = [];
    this.orbs = [];
    this.run.dodge.points = Math.round(this.run.dodge.points);
  }
}
