import Phaser from 'phaser';
import { ROSTER, ROLE_COLORS, SQUAD_SIZE, TRAIT_INFO, autoFill, shuffle, type Athlete } from '../data/roster';
import { computeSquad, synergyProgress } from '../logic/synergy';
import { ROUND_SECONDS } from '../logic/scoring';
import { sfx } from '../logic/audio';
import type { Run } from '../run';
import { fadeIn, goTo } from '../ui/transition';
import { onDigit } from '../ui/keys';
import { drawEmblem } from '../ui/emblem';
import { C, H, MONO, SkyBackground, W, burst, frameDt, hex, panel, popup, shake, text } from '../ui/theme';

const CARD_W = 220;
const CARD_H = 300;
const CARD_Y = 290;
const slotX = (i: number) => 160 + i * 240;

interface Card {
  athlete: Athlete;
  c: Phaser.GameObjects.Container;
}

export class DraftScene extends Phaser.Scene {
  private run!: Run;
  private sky!: SkyBackground;
  private deck: Athlete[] = [];
  private cards: (Card | null)[] = [];
  private squad: Athlete[] = [];
  private elapsed = 0;
  private locked = false;
  private lastTick = -1;
  private timerText!: Phaser.GameObjects.Text;
  private bar!: Phaser.GameObjects.Graphics;
  private squadLayer!: Phaser.GameObjects.Container;
  private synLayer!: Phaser.GameObjects.Container;
  private prevActive = new Set<string>();

  constructor() {
    super('Draft');
  }

  init(data: { run: Run }) {
    this.run = data.run;
    this.squad = [];
    this.cards = [];
    this.elapsed = 0;
    this.locked = false;
    this.lastTick = -1;
    this.prevActive = new Set();
  }

  create() {
    this.sky = new SkyBackground(this, 0.5);
    fadeIn(this);
    sfx.startMusic();
    this.bar = this.add.graphics();
    text(this, 40, 34, 'SPEED DRAFT', 30, C.white, { origin: [0, 0.5] });
    text(this, 40, 66, 'Pick 5 athletes · Click a card or press 1-5 · Match traits for synergies', 16, C.cyan, { origin: [0, 0.5], fontStyle: 'normal' });
    this.timerText = text(this, W - 40, 46, '15', 48, C.white, { origin: [1, 0.5] });

    // Ensure the opening hand shows one of each role.
    const first = ['Entry', 'Sniper', 'Tactician', 'Anchor', 'Flex'].map((r) => shuffle(ROSTER.filter((a) => a.role === r))[0]);
    const rest = shuffle(ROSTER.filter((a) => !first.includes(a)));
    this.deck = rest;
    first.forEach((a, i) => this.placeCard(i, a, i * 60));

    this.synLayer = this.add.container(0, 0);
    this.squadLayer = this.add.container(0, 0);
    this.refresh();

    onDigit(this, 5, (i) => this.pick(i));
  }

  private placeCard(i: number, a: Athlete, delay = 0) {
    const col = ROLE_COLORS[a.role];
    const c = this.add.container(slotX(i), CARD_Y);
    const g = this.add.graphics();
    const x = -CARD_W / 2;
    const y = -CARD_H / 2;
    g.fillStyle(col, 0.12).fillRoundedRect(x - 5, y - 5, CARD_W + 10, CARD_H + 10, 18);
    panel(g, x, y, CARD_W, CARD_H, col, C.panel, 0.97);
    g.fillStyle(col, 1).fillRoundedRect(x, y, CARD_W, 34, { tl: 12, tr: 12, bl: 0, br: 0 });
    drawEmblem(g, 0, y + 92, 38, a);
    c.add(g);
    c.add(text(this, 0, y + 17, a.role.toUpperCase(), 16, C.navy, { letterSpacing: 2 }));
    c.add(text(this, x + 16, y + 17, String(i + 1), 16, C.navy));
    c.add(text(this, 0, y + 156, a.name, 26, C.white));
    c.add(text(this, 0, y + 180, a.tagline, 12, C.dim, { fontStyle: 'normal' }));

    const stats: [string, number][] = [['AIM', a.stats.aim], ['REF', a.stats.reflex], ['IQ', a.stats.iq]];
    stats.forEach(([k, v], j) => {
      const sy = y + 202 + j * 18;
      c.add(text(this, x + 18, sy, k, 11, C.dim, { origin: [0, 0.5], fontFamily: MONO }));
      g.fillStyle(C.panelHi, 1).fillRoundedRect(x + 56, sy - 4, 120, 8, 4);
      g.fillStyle(col, 1).fillRoundedRect(x + 56, sy - 4, 120 * (v / 100), 8, 4);
      c.add(text(this, x + CARD_W - 16, sy, String(v), 11, C.white, { origin: [1, 0.5], fontFamily: MONO }));
    });
    a.traits.forEach((t, j) => {
      const info = TRAIT_INFO[t];
      const tx = j === 0 ? -52 : 52;
      const ty = y + CARD_H - 24;
      g.fillStyle(info.color, 0.15).fillRoundedRect(tx - 49, ty - 13, 98, 26, 8);
      g.lineStyle(1, info.color, 0.8).strokeRoundedRect(tx - 49, ty - 13, 98, 26, 8);
      c.add(text(this, tx, ty, info.glyph + ' ' + info.label, 11, info.color));
    });

    c.setSize(CARD_W, CARD_H).setInteractive({ useHandCursor: true });
    c.on('pointerover', () => {
      if (this.locked) return;
      this.tweens.add({ targets: c, scale: 1.05, duration: 100 });
      sfx.hover();
    });
    c.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 100 }));
    c.on('pointerdown', () => this.pick(i));
    c.setAlpha(0).setScale(0.8);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, delay, duration: 220, ease: 'Back.easeOut' });
    this.cards[i] = { athlete: a, c };
  }

  private pick(i: number) {
    const card = this.cards[i];
    if (this.locked || !card || this.squad.length >= SQUAD_SIZE) return;
    this.cards[i] = null;
    card.c.disableInteractive();
    const slot = this.squad.length;
    this.squad.push(card.athlete);
    sfx.lockIn(slot);
    burst(this, card.c.x, card.c.y, ROLE_COLORS[card.athlete.role], 18, 120);
    this.tweens.killTweensOf(card.c);
    this.tweens.add({
      targets: card.c,
      x: slotX(slot),
      y: 640,
      scale: 0.3,
      alpha: 0,
      duration: 260,
      ease: 'Cubic.easeIn',
      onComplete: () => card.c.destroy(),
    });
    this.refresh();
    if (this.squad.length >= SQUAD_SIZE) {
      this.lock();
      return;
    }
    const next = this.deck.shift();
    if (next) this.time.delayedCall(200, () => !this.locked && this.placeCard(i, next));
  }

  private refresh() {
    this.synLayer.removeAll(true);
    this.squadLayer.removeAll(true);

    const prog = synergyProgress(this.squad);
    prog.forEach((p, i) => {
      const w = 196;
      const x = 32 + i * (w + 8);
      const y = 466;
      const g = this.add.graphics();
      const col = p.def.color;
      if (p.active) {
        g.fillStyle(col, 0.25).fillRoundedRect(x - 3, y - 3, w + 6, 58, 12);
        panel(g, x, y, w, 52, col, C.panelHi, 1);
      } else {
        g.fillStyle(C.panel, 0.8).fillRoundedRect(x, y, w, 52, 12);
        g.lineStyle(1, C.dim, 0.4).strokeRoundedRect(x, y, w, 52, 12);
      }
      const tc = p.active ? col : C.dim;
      this.synLayer.add([
        g,
        text(this, x + 12, y + 16, p.def.glyph + ' ' + p.def.name, 14, tc, { origin: [0, 0.5] }),
        text(this, x + w - 10, y + 16, p.have + '/' + p.need, 12, tc, { origin: [1, 0.5], fontFamily: MONO }),
        text(this, x + 12, y + 36, p.def.effect, 10, p.active ? C.white : C.dim, { origin: [0, 0.5], fontStyle: 'normal' }),
      ]);
      if (p.active && !this.prevActive.has(p.def.id)) {
        sfx.synergy();
        burst(this, x + w / 2, y + 26, col, 14, 80);
        popup(this, x + w / 2, y - 6, p.def.name.toUpperCase() + '!', col, 18);
      }
    });
    this.prevActive = new Set(prog.filter((p) => p.active).map((p) => p.def.id));

    this.squadLayer.add(text(this, 40, 548, 'YOUR SQUAD  ' + this.squad.length + ' / ' + SQUAD_SIZE, 16, C.cyan, { origin: [0, 0.5], letterSpacing: 2 }));
    for (let i = 0; i < SQUAD_SIZE; i++) {
      const x = slotX(i) - 110;
      const y = 568;
      const g = this.add.graphics();
      const a = this.squad[i];
      if (a) {
        const col = ROLE_COLORS[a.role];
        panel(g, x, y, 220, 120, col, C.panelHi, 1);
        drawEmblem(g, x + 48, y + 58, 30, a);
        this.squadLayer.add([
          g,
          text(this, x + 92, y + 38, a.name, 18, C.white, { origin: [0, 0.5] }),
          text(this, x + 92, y + 62, a.role.toUpperCase(), 12, col, { origin: [0, 0.5] }),
          text(this, x + 92, y + 88, a.traits.map((t) => TRAIT_INFO[t].glyph).join('   '), 18, C.gold, { origin: [0, 0.5] }),
        ]);
      } else {
        g.fillStyle(C.panel, 0.6).fillRoundedRect(x, y, 220, 120, 12);
        g.lineStyle(2, C.dim, 0.35).strokeRoundedRect(x, y, 220, 120, 12);
        this.squadLayer.add([g, text(this, x + 110, y + 60, '+', 40, C.dim).setAlpha(0.5)]);
      }
    }
  }

  private expire() {
    const filled = autoFill(this.squad, ROSTER);
    const added = filled.slice(this.squad.length);
    this.locked = true;
    for (const c of this.cards) c?.c.disableInteractive();
    added.forEach((a, i) => {
      this.time.delayedCall(i * 120, () => {
        this.squad.push(a);
        sfx.lockIn(this.squad.length - 1);
        const card = this.cards.findIndex((c) => c?.athlete.id === a.id);
        if (card >= 0) {
          this.cards[card]!.c.destroy();
          this.cards[card] = null;
        }
        this.refresh();
      });
    });
    this.time.delayedCall(added.length * 120 + 100, () => this.lock());
  }

  private lock() {
    this.locked = true;
    this.run.squad = [...this.squad];
    this.run.profile = computeSquad(this.run.squad);
    for (const c of this.cards) {
      if (!c) continue;
      c.c.disableInteractive();
      this.tweens.add({ targets: c.c, alpha: 0.15, duration: 200 });
    }
    sfx.squadLocked();
    shake(this, 0.006, 200);
    const banner = this.add.container(W / 2, CARD_Y).setDepth(100);
    const g = this.add.graphics();
    g.fillStyle(C.navy, 0.85).fillRect(-W / 2, -80, W, 160);
    g.fillStyle(C.gold, 1).fillRect(-W / 2, -80, W, 3).fillRect(-W / 2, 77, W, 3);
    const n = this.run.profile.active.length;
    banner.add([
      g,
      text(this, 0, -14, 'SQUAD LOCKED', 72, C.gold, { fontStyle: 'bold italic' }),
      text(this, 0, 46, n + (n === 1 ? ' SYNERGY ACTIVE' : ' SYNERGIES ACTIVE') + '  ·  GET READY', 20, C.white),
    ]);
    banner.setScale(1.6).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.time.delayedCall(1320, () => goTo(this, 'Flick', { run: this.run }));
  }

  update(_t: number, rawDt: number) {
    const dt = frameDt(this, rawDt);
    this.sky.update(dt);
    if (!this.locked) {
      this.elapsed += dt;
      const rem = Math.max(0, ROUND_SECONDS.draft - this.elapsed / 1000);
      const secs = Math.ceil(rem);
      sfx.setMusicUrgency(rem);
      this.timerText.setText(String(secs)).setColor(hex(secs <= 5 ? C.coral : C.white));
      if (secs <= 3 && secs > 0 && secs !== this.lastTick) {
        this.lastTick = secs;
        sfx.tick();
      }
      this.bar.clear();
      this.bar.fillStyle(C.navy, 0.7).fillRect(0, 0, W, 92);
      this.bar.fillStyle(C.panelHi, 1).fillRect(0, 92, W, 6);
      this.bar.fillStyle(secs <= 5 ? C.coral : C.gold, 1).fillRect(0, 92, (W * rem) / ROUND_SECONDS.draft, 6);
      this.bar.fillStyle(C.navy, 0.6).fillRect(0, 530, W, H - 530);
      if (rem <= 0) this.expire();
    }
  }
}
