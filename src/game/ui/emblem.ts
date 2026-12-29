import type Phaser from 'phaser';
import { ROLE_COLORS, type Athlete } from '../data/roster';
import { C } from './theme';

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Procedural cyber-athlete helmet emblem. */
export function drawEmblem(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a: Athlete) {
  const col = ROLE_COLORS[a.role];
  const h = hash(a.id);
  g.fillStyle(col, 0.18).fillCircle(x, y, r * 1.15);
  // shoulders
  g.fillStyle(col, 0.55).fillRoundedRect(x - r * 0.95, y + r * 0.45, r * 1.9, r * 0.6, r * 0.25);
  // helmet
  g.fillStyle(C.panelHi, 1).fillCircle(x, y - r * 0.1, r * 0.72);
  g.lineStyle(Math.max(2, r * 0.1), col, 1).strokeCircle(x, y - r * 0.1, r * 0.72);
  // visor
  const vw = r * (0.8 + (h % 3) * 0.12);
  g.fillStyle(col, 1).fillRoundedRect(x - vw / 2, y - r * 0.28, vw, r * 0.3, r * 0.12);
  g.fillStyle(C.white, 0.8).fillRect(x - vw / 2 + r * 0.1, y - r * 0.22, vw * 0.3, r * 0.08);
  // crest variants
  const v = h % 4;
  g.fillStyle(col, 1);
  if (v === 0) g.fillTriangle(x - r * 0.2, y - r * 0.75, x + r * 0.2, y - r * 0.75, x, y - r * 1.15);
  if (v === 1) g.fillRect(x - r * 0.08, y - r * 1.1, r * 0.16, r * 0.4);
  if (v === 2) {
    g.fillTriangle(x - r * 0.6, y - r * 0.5, x - r * 0.3, y - r * 0.7, x - r * 0.8, y - r * 1.05);
    g.fillTriangle(x + r * 0.6, y - r * 0.5, x + r * 0.3, y - r * 0.7, x + r * 0.8, y - r * 1.05);
  }
  if (v === 3) g.fillCircle(x, y - r * 0.95, r * 0.14);
}
