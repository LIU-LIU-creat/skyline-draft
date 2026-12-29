import Phaser from 'phaser';

const FADE_MS = 180;
const leaving = new WeakSet<Phaser.Scene>();

export function fadeIn(scene: Phaser.Scene) {
  leaving.delete(scene);
  scene.cameras.main.resetFX();
  scene.cameras.main.fadeIn(FADE_MS + 60, 6, 13, 31);
}

/** Fade out, then switch scenes. Repeated calls during the fade are ignored. */
export function goTo(scene: Phaser.Scene, key: string, data?: object) {
  if (leaving.has(scene)) return;
  leaving.add(scene);
  scene.cameras.main.fadeOut(FADE_MS, 6, 13, 31);
  scene.time.delayedCall(FADE_MS, () => {
    leaving.delete(scene);
    scene.scene.start(key, data);
  });
}
