import type Phaser from 'phaser';
import { sfx } from './logic/audio';
import { leaderboard } from './logic/leaderboard';

/** While true, letter hotkeys are ignored so a player can type their handle. */
export const boothState = { typing: false };

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

export function resetToAttract(game: Phaser.Game) {
  boothState.typing = false;
  sfx.stopMusic();
  // Drop keys queued in this same frame so they cannot leak into the fresh screen.
  const kb = game.input.keyboard as unknown as { queue?: KeyboardEvent[] } | null;
  if (kb?.queue) kb.queue.length = 0;
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
  game.scene.start('Attract');
}

let toastTimer: number | undefined;
export function toast(msg: string) {
  let el = document.getElementById('booth-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'booth-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 1400);
}

export function confirmClear() {
  if (window.confirm('Clear the local leaderboard? This removes every saved score.')) {
    leaderboard().clear();
    toast('LEADERBOARD CLEARED');
  }
}

export function installBoothHotkeys(game: Phaser.Game) {
  const unlock = () => sfx.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', (e) => {
    unlock();
    if (boothState.typing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.code) {
      case 'KeyR':
        resetToAttract(game);
        toast('RESET');
        break;
      case 'KeyF':
        toggleFullscreen();
        break;
      case 'KeyM':
        toast(sfx.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
        break;
      case 'KeyC':
        if (e.shiftKey) confirmClear();
        break;
    }
  });
}
