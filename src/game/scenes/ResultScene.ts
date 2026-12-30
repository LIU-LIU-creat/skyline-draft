import Phaser from 'phaser';
import { boothState } from '../booth';
import { ROLE_COLORS } from '../data/roster';
import { sfx } from '../logic/audio';
import { HANDLE_MAX, HANDLE_MIN, leaderboard, randomCallsign, resolveHandle, sanitizeHandle } from '../logic/leaderboard';
import { accuracy, totalRun, type CoachRating, type RunBreakdown } from '../logic/scoring';
import { newRun, type Run } from '../run';
import { fadeIn, goTo } from '../ui/transition';
import { onKeyDown } from '../ui/keys';
import { drawEmblem } from '../ui/emblem';
import { frameDt, C, H, MONO, SkyBackground, W, burst, button, fmt, hex, panel, text } from '../ui/theme';

const IDLE_MS = 20000;
const RATING_COLORS: Record<CoachRating, number> = { 'S+': C.gold, S: C.gold, A: C.cyan, B: C.green, C: C.coral };

export class ResultScene extends Phaser.Scene {
  private run!: Run;
  private res!: RunBreakdown;
  private sky!: SkyBackground;
  private handle = '';
  private fallback = '';
  private saved = false;
  private savedId: string | null = null;
  private idle = IDLE_MS;
  private idleText!: Phaser.GameObjects.Text;
  private inputText!: Phaser.GameObjects.Text;
  private inputBg!: Phaser.GameObjects.Graphics;
  private status!: Phaser.GameObjects.Text;
  private board!: Phaser.GameObjects.Container;
  private saveBtn!: Phaser.GameObjects.Container;
  private leaving = false;

  constructor() {
    super('Result');
  }

  init(data: { run: Run }) {
    this.run = data.run;
    this.handle = '';
    this.saved = false;
    this.savedId = null;
    this.idle = IDLE_MS;
    this.leaving = false;
  }

  create() {
    const r = this.run;
    this.res = totalRun(r.flick, r.dodge, r.clutch, r.profile.modifiers);
    this.fallback = randomCallsign();
    this.sky = new SkyBackground(this, 0.6);
    fadeIn(this);
    sfx.stopMusic();
    sfx.results();

    const g = this.add.graphics();
    panel(g, 40, 40, 640, 600, C.cyan, C.panel, 0.92);
    panel(g, 710, 40, 530, 600, C.gold, C.panel, 0.92);

    // Rating
    text(this, 170, 84, 'COACH RATING', 18, C.cyan, { letterSpacing: 3 });
    const rc = RATING_COLORS[this.res.rating];
    const ring = this.add.circle(170, 200, 90, rc, 0.12).setStrokeStyle(4, rc);
    const rating = text(this, 170, 200, this.res.rating, 110, rc, { fontStyle: 'bold italic' }).setScale(2).setAlpha(0);
    this.tweens.add({ targets: rating, scale: 1, alpha: 1, duration: 400, ease: 'Back.easeOut', onComplete: () => burst(this, 170, 200, rc, 26, 150) });
    this.tweens.add({ targets: ring, scale: 1.06, duration: 900, yoyo: true, repeat: -1 });

    text(this, 310, 120, 'TOTAL SCORE', 16, C.dim, { origin: [0, 0.5], letterSpacing: 2 });
    const total = text(this, 310, 170, '0', 60, C.gold, { origin: [0, 0.5] });
    this.tweens.addCounter({ from: 0, to: this.res.total, duration: 1000, ease: 'Cubic.easeOut', onUpdate: (tw) => total.setText(fmt(tw.getValue() ?? 0)) });
    text(this, 310, 230, this.res.synergyBonus ? 'Includes +' + fmt(this.res.synergyBonus) + ' Balanced Five bonus' : 'Draft all 5 roles for a +12% bonus', 15, C.dim, { origin: [0, 0.5], fontStyle: 'normal' });

    const rows: [string, number, string][] = [
      ['FLICK', this.res.flick, Math.round(accuracy(r.flick.hits, r.flick.misses) * 100) + '% acc · ' + r.flick.perfects + ' perfect · x' + r.flick.bestCombo + ' combo'],
      ['DODGE', this.res.dodge, r.dodge.orbs + ' orbs · ' + r.dodge.bestStreak.toFixed(1) + 's best streak · ' + r.dodge.hitsTaken + ' hits'],
      ['CLUTCH', this.res.clutch, r.clutch.correct + '/' + r.clutch.total + ' calls · ' + r.clutch.bestStreak + ' best streak'],
    ];
    rows.forEach(([name, val, detail], i) => {
      const y = 330 + i * 58;
      g.fillStyle(C.panelHi, 1).fillRoundedRect(64, y - 24, 592, 48, 10);
      text(this, 82, y, name, 18, C.cyan, { origin: [0, 0.5] });
      text(this, 190, y, detail, 14, C.white, { origin: [0, 0.5], fontStyle: 'normal' });
      text(this, 640, y, fmt(val), 22, C.gold, { origin: [1, 0.5] });
    });

    text(this, 64, 512, 'SQUAD SYNERGIES', 14, C.cyan, { origin: [0, 0.5], letterSpacing: 2 });
    const syn = r.profile.active;
    text(this, 64, 540, syn.length ? syn.map((s) => s.glyph + ' ' + s.name).join('   ') : 'No synergies unlocked', 15, C.white, { origin: [0, 0.5], wordWrap: { width: 590 } });
    r.squad.forEach((a, i) => {
      const x = 120 + i * 120;
      drawEmblem(g, x, 584, 16, a);
      text(this, x, 618, a.name, 12, ROLE_COLORS[a.role]);
    });

    // Handle entry
    text(this, 740, 78, 'ENTER YOUR HANDLE', 18, C.gold, { origin: [0, 0.5], letterSpacing: 2 });
    this.inputBg = this.add.graphics();
    this.inputText = text(this, 760, 134, '', 32, C.white, { origin: [0, 0.5], fontFamily: MONO });
    const zone = this.add.zone(900, 134, 320, 60).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => !this.saved && this.setTyping(true));
    this.saveBtn = button(this, 1140, 134, 140, 60, 'SAVE', () => this.save(), { fill: C.gold, size: 22 }).container;
    this.status = text(this, 740, 186, '', 14, C.dim, { origin: [0, 0.5], fontStyle: 'normal' });

    text(this, 740, 232, 'TOP 5', 18, C.cyan, { origin: [0, 0.5], letterSpacing: 2 });
    this.board = this.add.container(0, 0);
    this.renderBoard();
    const unsub = leaderboard().subscribe(() => this.renderBoard());

    button(this, 975, 580, 400, 70, 'PLAY AGAIN', () => this.again(), { size: 32 });

    this.idleText = text(this, W / 2, H - 40, '', 16, C.dim, { fontStyle: 'normal' });

    this.setTyping(true);
    onKeyDown(this, (e) => this.onKey(e));
    const wake = () => (this.idle = IDLE_MS);
    this.input.on('pointermove', wake);
    this.input.on('pointerdown', wake);
    this.events.once('shutdown', () => {
      unsub();
      boothState.typing = false;
    });
  }

  private setTyping(on: boolean) {
    boothState.typing = on;
    this.renderInput();
  }

  private renderInput() {
    const on = boothState.typing;
    this.inputBg.clear();
    panel(this.inputBg, 740, 104, 320, 60, on ? C.gold : C.dim, C.navy, 1);
    if (this.saved) {
      this.inputText.setText(this.handle).setColor(hex(C.green));
      return;
    }
    if (this.handle) this.inputText.setText(this.handle + (on ? '_' : '')).setColor('#ffffff');
    else this.inputText.setText(this.fallback).setColor(hex(C.dim));
    this.status.setText(on ? HANDLE_MIN + '-' + HANDLE_MAX + ' characters · Enter to save · Esc to leave' : 'Click the box to type a handle').setColor(hex(C.dim));
  }

  private onKey(e: KeyboardEvent) {
    this.idle = IDLE_MS;
    if (e.key === 'Enter' && !e.repeat) {
      if (!this.saved) this.save();
      else this.again();
      return;
    }
    if (!boothState.typing || this.saved) return;
    if (e.key === 'Escape') return this.setTyping(false);
    if (e.key === 'Backspace') {
      this.handle = this.handle.slice(0, -1);
      return this.renderInput();
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      this.handle = sanitizeHandle(this.handle + e.key);
      sfx.click();
      this.renderInput();
    }
  }

  private save() {
    if (this.saved) return;
    const h = this.handle ? resolveHandle(this.handle) : this.fallback;
    if (!h) {
      this.status.setText('Handle needs at least ' + HANDLE_MIN + ' characters').setColor(hex(C.coral));
      sfx.miss();
      return;
    }
    this.saved = true;
    this.handle = h;
    const entry = leaderboard().add(h, this.res.total, this.res.rating);
    this.savedId = entry.id;
    this.setTyping(false);
    this.saveBtn.setVisible(false).disableInteractive();
    const rank = leaderboard().rankOf(entry.id);
    this.status.setText('Saved! ' + (rank ? 'You rank #' + rank + ' on the board.' : 'Keep climbing!')).setColor(hex(C.green));
    sfx.synergy();
    this.renderBoard();
  }

  private renderBoard() {
    this.board.removeAll(true);
    const top = leaderboard().top(5);
    if (!top.length) this.board.add(text(this, 975, 330, 'No scores yet', 18, C.dim));
    top.forEach((e, i) => {
      const y = 278 + i * 50;
      const mine = e.id === this.savedId;
      const g = this.add.graphics();
      g.fillStyle(mine ? C.gold : C.panelHi, mine ? 0.25 : 1).fillRoundedRect(740, y - 21, 470, 42, 8);
      if (mine) g.lineStyle(2, C.gold, 1).strokeRoundedRect(740, y - 21, 470, 42, 8);
      this.board.add([
        g,
        text(this, 766, y, String(i + 1), 18, i === 0 ? C.gold : C.dim),
        text(this, 800, y, e.handle, 20, C.white, { origin: [0, 0.5], fontFamily: MONO }),
        text(this, 1060, y, e.rating, 18, RATING_COLORS[e.rating]),
        text(this, 1196, y, fmt(e.score), 20, C.gold, { origin: [1, 0.5] }),
      ]);
    });
    // If the saved run landed below the visible top 5, still show the player their own row.
    if (this.savedId && top.length && !top.some((e) => e.id === this.savedId)) {
      const mine = leaderboard().getState().entries.find((e) => e.id === this.savedId);
      if (mine) {
        const rank = leaderboard().rankOf(mine.id);
        const y = 521;
        const g = this.add.graphics();
        g.fillStyle(C.gold, 0.25).fillRoundedRect(740, y - 17, 470, 34, 8);
        g.lineStyle(2, C.gold, 1).strokeRoundedRect(740, y - 17, 470, 34, 8);
        this.board.add([
          g,
          text(this, 766, y, String(rank), 18, C.gold),
          text(this, 800, y, mine.handle + '  (YOU)', 20, C.white, { origin: [0, 0.5], fontFamily: MONO }),
          text(this, 1060, y, mine.rating, 18, RATING_COLORS[mine.rating]),
          text(this, 1196, y, fmt(mine.score), 20, C.gold, { origin: [1, 0.5] }),
        ]);
      }
    }
  }

  private again() {
    if (this.leaving) return;
    this.leaving = true;
    boothState.typing = false;
    goTo(this, 'Draft', { run: newRun() });
  }

  update(_t: number, dt: number) {
    dt = frameDt(this, dt);
    this.sky.update(dt);
    this.idle -= dt;
    this.idleText.setText('Returning to start in ' + Math.max(0, Math.ceil(this.idle / 1000)) + 's');
    if (this.idle <= 0 && !this.leaving) {
      this.leaving = true;
      boothState.typing = false;
      goTo(this, 'Attract');
    }
  }
}
