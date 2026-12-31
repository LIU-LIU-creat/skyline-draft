import Phaser from 'phaser';
import { sfx } from '../logic/audio';

export const W = 1280;
export const H = 720;
export const C = {
  navy: 0x060d1f,
  panel: 0x0c1833,
  panelHi: 0x13244a,
  cyan: 0x00aeef,
  white: 0xffffff,
  gold: 0xffd166,
  coral: 0xff4d6d,
  green: 0x3ee6a8,
  dim: 0x7d8fb3,
};
export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const FONT = '"Trebuchet MS", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const MONO = '"Consolas", "Menlo", "DejaVu Sans Mono", monospace';

export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 20,
  color: number = C.white,
  opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> & { origin?: [number, number] } = {},
) {
  const { origin = [0.5, 0.5], ...style } = opts;
  return scene.add
    .text(x, y, s, { fontFamily: FONT, fontSize: size + 'px', color: hex(color), fontStyle: 'bold', ...style })
    .setOrigin(origin[0], origin[1]);
}

export function panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, stroke: number = C.cyan, fill: number = C.panel, alpha = 0.9) {
  g.fillStyle(fill, alpha).fillRoundedRect(x, y, w, h, 12);
  g.lineStyle(2, stroke, 0.8).strokeRoundedRect(x, y, w, h, 12);
}

export interface ButtonOpts {
  fill?: number;
  color?: number;
  stroke?: number;
  size?: number;
}

export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onClick: () => void, o: ButtonOpts = {}) {
  const fill = o.fill ?? C.cyan;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (hover: boolean) => {
    g.clear();
    g.fillStyle(fill, 0.25).fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 16);
    g.fillStyle(fill, hover ? 1 : 0.92).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
    if (o.stroke !== undefined) g.lineStyle(2, o.stroke, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
  };
  draw(false);
  const t = text(scene, 0, 0, label, o.size ?? 24, o.color ?? C.navy);
  c.add([g, t]);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerover', () => {
    draw(true);
    c.setScale(1.04);
    sfx.hover();
  });
  c.on('pointerout', () => {
    draw(false);
    c.setScale(1);
  });
  c.on('pointerdown', () => {
    sfx.unlock();
    sfx.click();
    onClick();
  });
  return { container: c, label: t };
}

export function burst(scene: Phaser.Scene, x: number, y: number, color: number, count = 14, speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const d = speed * (0.5 + Math.random() * 0.7);
    const p = scene.add.circle(x, y, 2 + Math.random() * 3, color).setDepth(50);
    scene.tweens.add({
      targets: p,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      alpha: 0,
      scale: 0.2,
      duration: 350 + Math.random() * 200,
      ease: 'Cubic.easeOut',
      onComplete: () => p.destroy(),
    });
  }
}

export function popup(scene: Phaser.Scene, x: number, y: number, s: string, color: number = C.white, size = 24) {
  const t = text(scene, x, y, s, size, color, { stroke: '#060d1f', strokeThickness: 5 }).setDepth(60);
  scene.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
}

export function shake(scene: Phaser.Scene, amount = 0.003, ms = 90) {
  scene.cameras.main.shake(ms, amount);
}

/** Frame time in ms, using the real elapsed time so rounds keep pace on slower machines. */
export const frameDt = (scene: Phaser.Scene, dt: number) => Math.min(Math.max(dt, scene.game.loop.rawDelta || 0), 100);

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Animated cyber-sky backdrop: gradient, stars, perspective grid, telemetry rings. */
export class SkyBackground {
  private readonly g: Phaser.GameObjects.Graphics;
  private stars: { x: number; y: number; s: number; p: number }[];
  private t = 0;
  constructor(scene: Phaser.Scene, private intensity = 1) {
    const bg = scene.add.graphics().setDepth(-10);
    bg.fillGradientStyle(0x0a1a3d, 0x0a1a3d, C.navy, C.navy, 1).fillRect(0, 0, W, H);
    // Distant skyline silhouette.
    let x = 0;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    bg.fillStyle(0x0d1d40, 0.9 * intensity);
    while (x < W) {
      const w = 30 + rnd() * 60;
      const h = 40 + rnd() * 150;
      bg.fillRect(x, 470 - h, w - 4, h);
      x += w;
    }
    this.g = scene.add.graphics().setDepth(-9);
    this.stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * 460, s: Math.random() * 1.6 + 0.5, p: Math.random() * 6 }));
  }

  update(dt: number) {
    this.t += dt / 1000;
    const g = this.g;
    const k = this.intensity;
    g.clear();
    for (const s of this.stars) {
      g.fillStyle(C.white, (0.25 + 0.35 * Math.sin(this.t * 2 + s.p)) * k).fillCircle(s.x, s.y, s.s);
    }
    const horizon = 470;
    g.fillStyle(C.navy, 1).fillRect(0, horizon, W, H - horizon);
    g.lineStyle(1, C.cyan, 0.22 * k);
    for (let i = -14; i <= 14; i++) g.lineBetween(W / 2 + i * 30, horizon, W / 2 + i * 160, H);
    const off = (this.t * 0.8) % 1;
    for (let i = 0; i < 10; i++) {
      const f = (i + off) / 10;
      const y = horizon + (H - horizon) * f * f;
      g.lineStyle(1, C.cyan, (0.08 + f * 0.3) * k).lineBetween(0, y, W, y);
    }
    g.lineStyle(2, C.cyan, 0.5 * k).lineBetween(0, horizon, W, horizon);
    if (k > 0.6) {
      const cx = W / 2;
      const cy = 300;
      for (let r = 0; r < 3; r++) {
        const rad = 210 + r * 70;
        const a0 = this.t * (r % 2 ? -0.3 : 0.2) + r;
        g.lineStyle(r === 1 ? 2 : 1, r === 2 ? C.gold : C.cyan, 0.18);
        for (let s = 0; s < 6; s++) {
          const st = a0 + (s * Math.PI) / 3;
          g.beginPath();
          g.arc(cx, cy, rad, st, st + 0.7);
          g.strokePath();
        }
      }
    }
  }
}
