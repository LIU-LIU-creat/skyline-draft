import type Phaser from 'phaser';

/**
 * Phaser can emit the same native KeyboardEvent more than once when several
 * keys land in one frame. This listener handles each event exactly once.
 */
export function onKeyDown(scene: Phaser.Scene, handler: (e: KeyboardEvent) => void) {
  const seen = new WeakSet<KeyboardEvent>();
  scene.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
    if (seen.has(e)) return;
    seen.add(e);
    handler(e);
  });
}

export function onDigit(scene: Phaser.Scene, max: number, handler: (i: number) => void) {
  onKeyDown(scene, (e) => {
    if (e.repeat) return;
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m && Number(m[1]) <= max) handler(Number(m[1]) - 1);
  });
}
