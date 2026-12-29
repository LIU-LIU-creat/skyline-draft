import Phaser from 'phaser';
import './style.css';
import { installBoothHotkeys } from './game/booth';
import { leaderboard } from './game/logic/leaderboard';
import { AttractScene } from './game/scenes/AttractScene';
import { DraftScene } from './game/scenes/DraftScene';
import { FlickScene } from './game/scenes/FlickScene';
import { DodgeScene } from './game/scenes/DodgeScene';
import { ClutchScene } from './game/scenes/ClutchScene';
import { ResultScene } from './game/scenes/ResultScene';
import { C, H, W } from './game/ui/theme';

leaderboard();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: C.navy,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  input: { keyboard: { capture: [32, 37, 38, 39, 40, 8] } },
  scene: [AttractScene, DraftScene, FlickScene, DodgeScene, ClutchScene, ResultScene],
});

installBoothHotkeys(game);

if (import.meta.env.DEV) (window as unknown as { __skyline: Phaser.Game }).__skyline = game;
