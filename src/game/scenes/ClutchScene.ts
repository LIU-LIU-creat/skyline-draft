import Phaser from 'phaser';
import { RoundScene } from './RoundScene';
import { SCENARIOS, type ActionKind, type ClutchAction, type Scenario } from '../data/scenarios';
import { shuffle } from '../data/roster';
import { CLUTCH_CALL_MS, ROUND_SECONDS, clutchCallPoints, clutchMultiplier, clutchRoundScore } from '../logic/scoring';
import { sfx } from '../logic/audio';
import { onDigit } from '../ui/keys';
import { C, burst, hex, panel, popup, shake, text } from '../ui/theme';

const MAP = { x: 50, y: 120, w: 640, h: 530 };
const laneX = (l: number) => MAP.x + 120 + l * 200;
const depthY = (d: number) => MAP.y + 110 + d * (MAP.h - 190);
const FEEDBACK_MS = 750;

function drawIcon(g: Phaser.GameObjects.Graphics, kind: ActionKind, x: number, y: number, col: number) {
  g.lineStyle(5, col, 1).fillStyle(col, 1);
  switch (kind) {
    case 'hold':
      g.strokePoints([new Phaser.Math.Vector2(x - 18, y - 20), new Phaser.Math.Vector2(x + 18, y - 20), new Phaser.Math.Vector2(x + 18, y + 2), new Phaser.Math.Vector2(x, y + 22), new Phaser.Math.Vector2(x - 18, y + 2)], true);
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
  protected readonly hint = 'Read the radar. Pick the right call with 1 / 2 / 3 or click!';
  protected readonly next = 'Result';
  protected readonly synergyIds = ['sync', 'bastion', 'balanced'];

  private map!: Phaser.GameObjects.Graphics;
  private queue: Scenario[] = [];
  private sc: Scenario | null = null;
  private choices: Choice[] = [];
  private age = 0;
  private answered = false;
  private streak = 0;
  private hover = -1;
  private titleText!: Phaser.GameObjects.Text;
  private cueText!: Phaser.GameObjects.Text;
  private streakText!: Phaser.GameObjects.Text;
  private countText!: Phaser.GameObjects.Text;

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
    panel(frame, MAP.x, MAP.y, MAP.w, MAP.h, C.cyan, C.panel, 0.92);
    for (let l = 0; l < 3; l++) {
      frame.fillStyle(C.panelHi, 0.8).fillRoundedRect(laneX(l) - 60, MAP.y + 80, 120, MAP.h - 130, 20);
      text(this, laneX(l), MAP.y + 96, ['LEFT', 'MID', 'RIGHT'][l], 12, C.dim, { letterSpacing: 2 });
    }
    frame.lineStyle(2, C.cyan, 0.15).lineBetween(MAP.x + 30, depthY(0.5), MAP.x + MAP.w - 30, depthY(0.5));
    frame.fillStyle(C.cyan, 1).fillCircle(MAP.x + 30, MAP.y + MAP.h - 26, 6);
    text(this, MAP.x + 42, MAP.y + MAP.h - 26, 'ALLY', 11, C.cyan, { origin: [0, 0.5] });
    const lx = MAP.x + MAP.w - 92;
    const ly = MAP.y + MAP.h - 26;
    frame.fillStyle(C.coral, 1).fillTriangle(lx, ly - 7, lx + 7, ly + 6, lx - 7, ly + 6);
    text(this, lx + 12, ly, 'ENEMY', 11, C.coral, { origin: [0, 0.5] });
    this.map = this.add.graphics().setDepth(5);
    this.titleText = text(this, MAP.x + 24, MAP.y + 30, '', 24, C.gold, { origin: [0, 0.5] }).setDepth(6);
    this.countText = text(this, MAP.x + MAP.w - 24, MAP.y + 30, '', 16, C.white, { origin: [1, 0.5] }).setDepth(6);
    this.cueText = text(this, 980, 150, '', 22, C.white, { wordWrap: { width: 500 }, align: 'center' });
    this.streakText = text(this, 980, 620, '', 24, C.gold);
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
    this.answered = false;
    this.hover = -1;
    this.titleText.setText(sc.title);
    this.countText.setText('ALLIES ' + sc.allies.length + '   ENEMIES ' + sc.enemies.length);
    this.cueText.setText(sc.cue);
    this.clearChoices();
    const order = shuffle(sc.actions.map((action, i) => ({ action, correct: i === 0 })));
    order.forEach((o, i) => {
      const y = 260 + i * 120;
      const c = this.add.container(980, y);
      const bg = this.add.graphics();
      const icon = this.add.graphics();
      drawIcon(icon, o.action.kind, -170, 0, C.cyan);
      c.add([
        bg,
        icon,
        text(this, -120, 0, o.action.label, 30, C.white, { origin: [0, 0.5] }),
        text(this, 210, 0, String(i + 1), 26, C.dim),
      ]);
      const ch: Choice = { ...o, c, bg };
      this.paint(ch, C.cyan, C.panelHi);
      c.setSize(500, 100).setInteractive({ useHandCursor: true });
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
      c.setAlpha(0).setX(1040);
      this.tweens.add({ targets: c, alpha: 1, x: 980, delay: i * 50, duration: 180, ease: 'Cubic.easeOut' });
      this.choices.push(ch);
    });
  }

  private paint(ch: Choice, stroke: number, fill: number) {
    ch.bg.clear();
    panel(ch.bg, -250, -50, 500, 100, stroke, fill, 1);
  }

  private clearChoices() {
    for (const ch of this.choices) ch.c.destroy();
    this.choices = [];
  }

  private answer(i: number) {
    if (this.phase !== 'play' || this.answered || !this.sc) return;
    this.answered = true;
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
    } else {
      this.streak = 0;
      if (ch) this.paint(ch, C.coral, 0x3d1424);
      sfx.clutchFail();
      shake(this, 0.007, 160);
      this.cueText.setText(ch ? 'BAD CALL' : 'TOO SLOW!').setColor(hex(C.coral));
    }
    this.streakText.setText(this.streak > 0 ? 'STREAK ' + this.streak + '  ·  NEXT x' + clutchMultiplier(this.streak, m).toFixed(2) : 'STREAK 0');
    this.time.delayedCall(FEEDBACK_MS, () => {
      this.cueText.setColor('#ffffff');
      this.nextCall();
    });
  }

  protected play(dt: number) {
    if (!this.answered) {
      this.age += dt;
      if (this.age >= CLUTCH_CALL_MS) this.answer(-1);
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

    const o = sc.objective;
    const ox = laneX(o.lane);
    const oy = depthY(o.depth);
    const oc = o.state === 'ours' ? C.cyan : o.state === 'theirs' ? C.coral : C.gold;
    const pr = 34 + Math.sin(time / 200) * 4;
    g.fillStyle(oc, 0.15).fillCircle(ox, oy, pr);
    g.lineStyle(3, oc, 0.9).strokeCircle(ox, oy, pr);
    g.fillStyle(oc, 1).fillRect(ox - 8, oy - 8, 16, 16);

    const ping = (x: number, y: number, col: number, i: number, enemy: boolean) => {
      const wob = Math.sin(time / 300 + i) * 3;
      const ring = ((time / 900 + i * 0.3) % 1);
      g.lineStyle(2, col, 1 - ring).strokeCircle(x, y + wob, 10 + ring * 16);
      if (enemy) g.fillStyle(col, 1).fillTriangle(x, y + wob - 12, x + 11, y + wob + 9, x - 11, y + wob + 9);
      else g.fillStyle(col, 1).fillCircle(x, y + wob, 10);
      g.fillStyle(C.white, 0.9).fillCircle(x, y + wob, 3);
    };
    sc.allies.forEach((p, i) => ping(laneX(p.lane) + ((i % 2) * 2 - 1) * 22, depthY(p.depth), C.cyan, i, false));
    sc.enemies.forEach((p, i) => ping(laneX(p.lane) + ((i % 2) * 2 - 1) * 24, depthY(p.depth), C.coral, i + 3, true));

    const preview = this.answered ? this.choices.find((c) => c.correct) : this.choices[this.hover];
    if (preview) {
      const a = preview.action;
      const from = sc.allies[0];
      const fx = laneX(from.lane);
      const fy = depthY(from.depth);
      let tx = laneX(a.lane);
      let ty = a.kind === 'fall' ? depthY(1) : a.kind === 'hold' ? fy : depthY(0.2);
      if (a.kind === 'hold') tx = fx;
      const col = this.answered ? C.green : C.gold;
      g.lineStyle(5, col, 0.9).lineBetween(fx, fy, tx, ty);
      const ang = Math.atan2(ty - fy, tx - fx);
      if (a.kind !== 'hold') {
        g.fillStyle(col, 1).fillTriangle(tx + Math.cos(ang) * 16, ty + Math.sin(ang) * 16, tx + Math.cos(ang + 2.4) * 16, ty + Math.sin(ang + 2.4) * 16, tx + Math.cos(ang - 2.4) * 16, ty + Math.sin(ang - 2.4) * 16);
      } else g.lineStyle(5, col, 1).strokeCircle(fx, fy, 40);
    }
  }

  protected score() {
    return this.phase === 'outro' ? clutchRoundScore(this.run.clutch) : this.run.clutch.points;
  }

  protected finish() {
    this.answered = true;
    for (const c of this.choices) c.c.disableInteractive();
  }
}
