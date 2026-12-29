import Phaser from 'phaser';
import { RoundScene } from './RoundScene';
import { LANE_SITE, SCENARIOS, type ActionKind, type ClutchAction, type Scenario, type Unit } from '../data/scenarios';
import { shuffle } from '../data/roster';
import { CLUTCH_CALL_MS, ROUND_SECONDS, clutchCallPoints, clutchMultiplier, clutchRoundScore } from '../logic/scoring';
import { sfx } from '../logic/audio';
import { onDigit } from '../ui/keys';
import { C, burst, hex, panel, popup, shake, text } from '../ui/theme';

const MAP = { x: 50, y: 112, w: 660, h: 548 };
const FIELD = { top: MAP.y + 86, bottom: MAP.y + MAP.h - 52 };
const laneX = (l: number) => MAP.x + 120 + l * 210;
const depthY = (d: number) => FIELD.top + 20 + d * (FIELD.bottom - FIELD.top - 40);
const FEEDBACK_MS = 950;
const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

function drawIcon(g: Phaser.GameObjects.Graphics, kind: ActionKind, x: number, y: number, col: number) {
  g.lineStyle(5, col, 1).fillStyle(col, 1);
  switch (kind) {
    case 'hold':
      g.strokePoints([V(x - 18, y - 20), V(x + 18, y - 20), V(x + 18, y + 2), V(x, y + 22), V(x - 18, y + 2)], true);
      break;
    case 'rotate':
      g.beginPath().arc(x, y, 18, -Math.PI * 0.9, Math.PI * 0.5).strokePath();
      g.fillTriangle(x - 2, y + 8, x - 2, y + 28, x - 16, y + 18);
      break;
    case 'flank':
      g.beginPath().moveTo(x - 18, y + 20).lineTo(x - 18, y - 10).lineTo(x + 10, y - 10).strokePath();
      g.fillTriangle(x + 8, y - 22, x + 8, y + 2, x + 24, y - 10);
      break;
    case 'push':
      g.lineBetween(x, y + 22, x, y - 10);
      g.fillTriangle(x - 14, y - 6, x + 14, y - 6, x, y - 24);
      break;
    case 'fall':
      g.lineBetween(x, y - 22, x, y + 10);
      g.fillTriangle(x - 14, y + 6, x + 14, y + 6, x, y + 24);
      break;
    case 'trade':
      g.lineBetween(x - 18, y - 18, x + 18, y + 18).lineBetween(x + 18, y - 18, x - 18, y + 18);
      break;
  }
}

function arrow(g: Phaser.GameObjects.Graphics, pts: [number, number][], progress: number, col: number) {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(d);
    total += d;
  }
  if (total < 1) return;
  let left = total * Phaser.Math.Clamp(progress, 0, 1);
  let [x, y] = pts[0];
  let ang = 0;
  g.lineStyle(6, col, 0.95).beginPath().moveTo(x, y);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = segs[i - 1];
    if (d < 0.01) continue;
    const f = Math.min(1, left / d);
    ang = Math.atan2(pts[i][1] - y, pts[i][0] - x);
    x += (pts[i][0] - x) * f;
    y += (pts[i][1] - y) * f;
    g.lineTo(x, y);
    left -= d;
  }
  g.strokePath();
  g.fillStyle(col, 1).fillTriangle(x + Math.cos(ang) * 14, y + Math.sin(ang) * 14, x + Math.cos(ang + 2.4) * 16, y + Math.sin(ang + 2.4) * 16, x + Math.cos(ang - 2.4) * 16, y + Math.sin(ang - 2.4) * 16);
}

interface Choice {
  action: ClutchAction;
  correct: boolean;
  c: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
}

export class ClutchScene extends RoundScene {
  protected readonly duration = ROUND_SECONDS.clutch;
  protected readonly roundNo = 3;
  protected readonly title = 'CLUTCH CALLS';
  protected readonly hint = 'Read the radar. Pick the smart call with 1 / 2 / 3 or click!';
  protected readonly next = 'Result';
  protected readonly synergyIds = ['sync', 'bastion', 'balanced'];

  private map!: Phaser.GameObjects.Graphics;
  private queue: Scenario[] = [];
  private sc: Scenario | null = null;
  private choices: Choice[] = [];
  private age = 0;
  private sinceAnswer = 0;
  private answered = false;
  private streak = 0;
  private hover = -1;
  private titleText!: Phaser.GameObjects.Text;
  private cueText!: Phaser.GameObjects.Text;
  private whyText!: Phaser.GameObjects.Text;
  private streakText!: Phaser.GameObjects.Text;
  private countText!: Phaser.GameObjects.Text;
  private siteText!: Phaser.GameObjects.Text;

  constructor() {
    super('Clutch');
  }

  protected setup() {
    this.queue = shuffle(SCENARIOS);
    this.sc = null;
    this.choices = [];
    this.streak = 0;
    this.answered = true;
    this.hover = -1;
    const frame = this.add.graphics();
    panel(frame, MAP.x, MAP.y, MAP.w, MAP.h, C.cyan, 0x081228, 0.97);
    // Radar grid
    frame.lineStyle(1, C.cyan, 0.08);
    for (let x = MAP.x + 20; x < MAP.x + MAP.w - 10; x += 30) frame.lineBetween(x, FIELD.top, x, FIELD.bottom);
    for (let y = FIELD.top; y <= FIELD.bottom; y += 30) frame.lineBetween(MAP.x + 20, y, MAP.x + MAP.w - 20, y);
    const cx = MAP.x + MAP.w / 2;
    const cy = (FIELD.top + FIELD.bottom) / 2;
    frame.lineStyle(1, C.cyan, 0.14);
    for (const r of [70, 140, 200]) frame.strokeCircle(cx, cy, r);
    for (let l = 0; l < 3; l++) {
      frame.fillStyle(C.panelHi, 0.55).fillRoundedRect(laneX(l) - 70, FIELD.top, 140, FIELD.bottom - FIELD.top, 18);
      frame.lineStyle(1, C.cyan, 0.18).strokeRoundedRect(laneX(l) - 70, FIELD.top, 140, FIELD.bottom - FIELD.top, 18);
      text(this, laneX(l), FIELD.top + 14, l === 1 ? 'MID' : 'SITE ' + LANE_SITE[l], 12, C.dim, { letterSpacing: 2 });
    }
    frame.lineStyle(2, C.cyan, 0.2).lineBetween(MAP.x + 30, depthY(0.5), MAP.x + MAP.w - 30, depthY(0.5));

    const ly = MAP.y + MAP.h - 26;
    frame.fillStyle(C.cyan, 1).fillTriangle(MAP.x + 34, ly - 8, MAP.x + 42, ly + 7, MAP.x + 26, ly + 7);
    text(this, MAP.x + 50, ly, 'YOUR SQUAD', 12, C.cyan, { origin: [0, 0.5] });
    frame.fillStyle(C.coral, 1).fillPoints([V(MAP.x + 200, ly - 9), V(MAP.x + 208, ly), V(MAP.x + 200, ly + 9), V(MAP.x + 192, ly)], true);
    text(this, MAP.x + 216, ly, 'ENEMY', 12, C.coral, { origin: [0, 0.5] });
    frame.lineStyle(2, C.gold, 1).strokeCircle(MAP.x + 320, ly, 7);
    text(this, MAP.x + 334, ly, 'OBJECTIVE', 12, C.gold, { origin: [0, 0.5] });
    text(this, MAP.x + MAP.w - 24, ly, 'CONES = FACING', 12, C.dim, { origin: [1, 0.5] });

    this.map = this.add.graphics().setDepth(5);
    this.siteText = text(this, 0, 0, '', 14, C.white).setDepth(6);
    this.titleText = text(this, MAP.x + 24, MAP.y + 30, '', 22, C.gold, { origin: [0, 0.5] }).setDepth(6);
    this.countText = text(this, MAP.x + MAP.w - 24, MAP.y + 30, '', 15, C.white, { origin: [1, 0.5] }).setDepth(6);
    this.cueText = text(this, 990, 140, '', 22, C.white, { wordWrap: { width: 500 }, align: 'center' });
    this.whyText = text(this, 990, 178, '', 16, C.green, { wordWrap: { width: 500 }, align: 'center', fontStyle: 'normal' });
    this.streakText = text(this, 990, 610, '', 22, C.gold);
    onDigit(this, 3, (i) => this.answer(i));
  }

  protected begin() {
    this.nextCall();
  }

  private nextCall() {
    if (this.phase !== 'play') return;
    if (!this.queue.length) this.queue = shuffle(SCENARIOS);
    const sc = this.queue.shift()!;
    this.sc = sc;
    this.age = 0;
    this.sinceAnswer = 0;
    this.answered = false;
    this.hover = -1;
    this.titleText.setText(sc.title);
    this.countText.setText('SQUAD ' + sc.allies.length + '   ·   ENEMY ' + sc.enemies.length);
    this.cueText.setText(sc.cue).setColor('#ffffff');
    this.whyText.setText('');
    this.clearChoices();
    const order = shuffle(sc.actions.map((action, i) => ({ action, correct: i === 0 })));
    order.forEach((o, i) => {
      const y = 262 + i * 112;
      const c = this.add.container(990, y);
      const bg = this.add.graphics();
      const icon = this.add.graphics();
      drawIcon(icon, o.action.kind, -170, 0, C.cyan);
      c.add([bg, icon, text(this, -120, 0, o.action.label, 30, C.white, { origin: [0, 0.5] }), text(this, 210, 0, String(i + 1), 26, C.dim)]);
      const ch: Choice = { ...o, c, bg };
      this.paint(ch, C.cyan, C.panelHi);
      c.setSize(500, 96).setInteractive({ useHandCursor: true });
      c.on('pointerover', () => {
        if (this.answered) return;
        this.hover = i;
        c.setScale(1.03);
      });
      c.on('pointerout', () => {
        if (this.hover === i) this.hover = -1;
        c.setScale(1);
      });
      c.on('pointerdown', () => this.answer(i));
      c.setAlpha(0).setX(1050);
      this.tweens.add({ targets: c, alpha: 1, x: 990, delay: i * 50, duration: 180, ease: 'Cubic.easeOut' });
      this.choices.push(ch);
    });
  }

  private paint(ch: Choice, stroke: number, fill: number) {
    ch.bg.clear();
    panel(ch.bg, -250, -48, 500, 96, stroke, fill, 1);
  }

  private clearChoices() {
    for (const ch of this.choices) ch.c.destroy();
    this.choices = [];
  }

  private answer(i: number) {
    if (this.phase !== 'play' || this.answered || !this.sc) return;
    this.answered = true;
    this.sinceAnswer = 0;
    const s = this.run.clutch;
    const m = this.run.profile.modifiers;
    const ch = i >= 0 ? this.choices[i] : undefined;
    const correct = !!ch?.correct;
    s.total++;
    for (const c of this.choices) c.c.disableInteractive();
    const right = this.choices.find((c) => c.correct)!;
    this.paint(right, C.green, 0x0f3a33);
    if (correct) {
      const pts = clutchCallPoints(true, this.streak, this.age, m);
      s.points += pts;
      s.correct++;
      this.streak++;
      s.bestStreak = Math.max(s.bestStreak, this.streak);
      sfx.clutchWin(this.streak);
      burst(this, ch!.c.x, ch!.c.y, C.green, 20, 140);
      popup(this, ch!.c.x, ch!.c.y - 40, '+' + pts, C.green, 30);
      this.cueText.setText('GREAT CALL!').setColor(hex(C.green));
      shake(this, 0.003);
      if (this.streak === 3) this.synergyToast('sync', 'Streak multiplier boosted', 0);
      if (this.streak === 2) this.synergyToast('bastion', '+15% clutch score', 0);
    } else {
      this.streak = 0;
      if (ch) this.paint(ch, C.coral, 0x3d1424);
      sfx.clutchFail();
      shake(this, 0.007, 160);
      this.cueText.setText(ch ? 'BAD CALL' : 'TOO SLOW!').setColor(hex(C.coral));
    }
    this.whyText.setText(this.sc.why);
    this.streakText.setText(this.streak > 0 ? 'STREAK ' + this.streak + '  ·  NEXT x' + clutchMultiplier(this.streak, m).toFixed(2) : 'STREAK 0');
    this.time.delayedCall(FEEDBACK_MS, () => this.nextCall());
  }

  protected play(dt: number) {
    if (!this.answered) {
      this.age += dt;
      if (this.age >= CLUTCH_CALL_MS) this.answer(-1);
    } else this.sinceAnswer += dt;
  }

  private pos(u: Unit): [number, number] {
    const d = Phaser.Math.Clamp(u.depth + (u.advance * this.age) / 1000, 0.05, 0.95);
    return [laneX(u.lane) + u.offset * 50, depthY(d)];
  }

  private route(a: ClutchAction): [number, number][] {
    const sc = this.sc!;
    const [fx, fy] = this.pos(sc.allies[0]);
    const tx = laneX(a.lane);
    const ox = laneX(sc.objective.lane);
    const oy = depthY(sc.objective.depth);
    switch (a.kind) {
      case 'fall':
        return [[fx, fy], [fx, depthY(0.98)]];
      case 'push':
        return [[fx, fy], [tx, a.lane === sc.objective.lane ? oy : depthY(0.2)]];
      case 'rotate':
        return [[fx, fy], [fx, Math.min(fy + 30, depthY(0.95))], [tx, Math.min(fy + 30, depthY(0.95))], [tx, a.lane === sc.objective.lane ? oy : depthY(0.55)]];
      case 'flank': {
        const runner = sc.allies.find((u) => u.lane === a.lane);
        const [rx, ry] = runner ? this.pos(runner) : [fx, fy];
        return [[rx, ry], [tx, ry], [tx, depthY(0.12)], [ox, depthY(0.12)]];
      }
      case 'trade': {
        const [ex, ey] = this.pos(sc.enemies[0]);
        const back = sc.allies[sc.allies.length - 1];
        return [this.pos(back), [ex, ey]];
      }
      default:
        return [[fx, fy], [fx, fy]];
    }
  }

  update(time: number, dt: number) {
    super.update(time, dt);
    const g = this.map;
    g.clear();
    const sc = this.sc;
    if (!sc) return;
    const k = Math.max(0, 1 - this.age / CLUTCH_CALL_MS);
    g.fillStyle(C.panelHi, 1).fillRoundedRect(MAP.x + 24, MAP.y + 54, MAP.w - 48, 10, 5);
    if (k > 0.02) g.fillStyle(k < 0.35 ? C.coral : C.gold, 1).fillRoundedRect(MAP.x + 24, MAP.y + 54, (MAP.w - 48) * k, 10, 5);

    // Sweep
    const cx = MAP.x + MAP.w / 2;
    const cy = (FIELD.top + FIELD.bottom) / 2;
    const sw = (time / 900) % (Math.PI * 2);
    for (let i = 0; i < 10; i++) {
      g.fillStyle(C.cyan, 0.07 * (1 - i / 10));
      g.slice(cx, cy, 200, sw - (i + 1) * 0.07, sw - i * 0.07, false).fillPath();
    }
    g.lineStyle(2, C.cyan, 0.35).lineBetween(cx, cy, cx + Math.cos(sw) * 200, cy + Math.sin(sw) * 200);

    // Objective
    const o = sc.objective;
    const ox = laneX(o.lane);
    const oy = depthY(o.depth);
    const oc = o.state === 'ours' ? C.cyan : o.state === 'theirs' ? C.coral : C.gold;
    const ph = (time / 1000) % 1;
    g.fillStyle(oc, 0.14 + 0.06 * Math.sin(time / 160)).fillCircle(ox, oy, 36);
    g.lineStyle(3, oc, 0.95).strokeCircle(ox, oy, 36);
    g.lineStyle(2, oc, 1 - ph).strokeCircle(ox, oy, 36 + ph * 26);
    g.fillStyle(C.navy, 0.9).fillRoundedRect(ox + 26, oy - 50, 30, 20, 5);
    this.siteText.setPosition(ox + 41, oy - 40).setText(LANE_SITE[o.lane] === 'MID' ? 'M' : LANE_SITE[o.lane]).setColor(hex(oc));

    // Facing cones first so units sit on top
    const units: [Unit, boolean][] = [...sc.allies.map((u) => [u, false] as [Unit, boolean]), ...sc.enemies.map((u) => [u, true] as [Unit, boolean])];
    for (const [u, enemy] of units) {
      const [x, y] = this.pos(u);
      g.fillStyle(enemy ? C.coral : C.cyan, 0.16).slice(x, y, 46, u.facing - 0.45, u.facing + 0.45, false).fillPath();
    }
    units.forEach(([u, enemy], i) => {
      const [x, y] = this.pos(u);
      const col = enemy ? C.coral : C.cyan;
      const ring = (time / 1100 + i * 0.23) % 1;
      g.lineStyle(2, col, 0.7 * (1 - ring)).strokeCircle(x, y, 10 + ring * 14);
      g.fillStyle(col, 1).lineStyle(2, C.navy, 1);
      if (enemy) {
        const pts = [V(x, y - 12), V(x + 10, y), V(x, y + 12), V(x - 10, y)];
        g.fillPoints(pts, true).strokePoints(pts, true);
      } else {
        const f = u.facing;
        const pts = [V(x + Math.cos(f) * 13, y + Math.sin(f) * 13), V(x + Math.cos(f + 2.4) * 12, y + Math.sin(f + 2.4) * 12), V(x + Math.cos(f - 2.4) * 12, y + Math.sin(f - 2.4) * 12)];
        g.fillPoints(pts, true).strokePoints(pts, true);
      }
      g.fillStyle(C.white, 0.9).fillCircle(x, y, 2.5);
    });

    const preview = this.answered ? this.choices.find((c) => c.correct) : this.choices[this.hover];
    if (preview) {
      const a = preview.action;
      const col = this.answered ? C.green : C.gold;
      const prog = this.answered ? Math.min(1, this.sinceAnswer / 450) : 1;
      if (a.kind === 'hold') {
        const [hx, hy] = a.lane === o.lane ? [ox, oy] : this.pos(sc.allies[0]);
        g.lineStyle(6, col, 1).beginPath().arc(hx, hy, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, prog)).strokePath();
      } else arrow(g, this.route(a), prog, col);
    }
  }

  protected comboLevel() {
    return this.streak;
  }

  protected score() {
    return this.phase === 'outro' ? clutchRoundScore(this.run.clutch) : this.run.clutch.points;
  }

  protected finish() {
    this.answered = true;
    for (const c of this.choices) c.c.disableInteractive();
  }
}
