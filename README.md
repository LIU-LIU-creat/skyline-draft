# Skyline Draft

A fast 90-second esports booth mini-game for the browser. Draft a five-player squad of original cyber-athletes, then prove your coaching across three skill rounds and climb a live, offline leaderboard.

Built for the Cloud9 × JetBrains *Sky's The Limit* Hackathon 2026, Category 3 (Event Mini Game).

## How to play

| Phase | Time | Goal |
| --- | --- | --- |
| Speed Draft | 15s | Pick 5 athletes. Matching traits unlock synergies that boost the rounds. Empty slots auto-fill when time runs out. |
| Round 1 · Precision Flicks | 25s | Click neon targets before their rings close. Center or fast hits score PERFECT. Golden Overclock targets move and pay more. |
| Round 2 · Pulse Dodge | 25s | Pilot a drone, dodge telegraphed lasers and pulse rings, and collect energy orbs. Hits halve your streak but never end the round. |
| Round 3 · Clutch Calls | 25s | Read the tactical radar: cyan triangles are your squad, coral diamonds are enemies, cones show facing. Pick the smart call. Consecutive correct calls build a multiplier. |

At the end you get a Coach Rating (S+, S, A, B or C) and can save your score.

### Synergies

| Synergy | Needs | Effect |
| --- | --- | --- |
| Quickdraw | 2 Quickdraw | +15% flick target size, +20% flick score |
| Aero Reflex | 2 Aero | +1 shield, +20% dodge score |
| Skyline Sync | 2 Sync | Faster clutch streak multiplier |
| Overclock | 2 Overclock | More golden targets |
| Bastion | 2 Bastion | +1 shield, +15% clutch score |
| Balanced Five | All 5 roles | +12% total score |

## Controls

- **Start:** click PLAY, or press Space / Enter
- **Draft:** click a card or press 1–5
- **Flicks:** click targets
- **Dodge:** move the mouse, or use WASD / arrow keys
- **Clutch Calls:** click an action or press 1–3
- **Results:** type a 3–10 character handle and press Enter. Leave it empty for a random callsign. Esc leaves the text field.

## Booth mode and staff hotkeys

| Key | Action |
| --- | --- |
| R | Reset instantly to the attract screen (ignored while a handle is being typed) |
| F | Toggle fullscreen |
| M | Toggle mute |
| Shift+C | Clear the leaderboard after a confirmation prompt |

The results screen returns to the attract screen after 20 seconds without input.

## Offline dual-screen leaderboard

Open `leaderboard.html` in a second window of the same browser and drag it to another monitor. The **LIVE LEADERBOARD** button on the attract screen opens it directly.

Scores are stored in `localStorage` and pushed live to the leaderboard through a `BroadcastChannel` named `skyline-draft-leaderboard`, with `storage` events as a fallback. No network connection is needed once the pages are loaded. The board starts with demo scores; staff can clear them with Shift+C.

## Development

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev       # http://localhost:5173 and /leaderboard.html
npm test          # unit tests
npm run build     # type check and production build into dist/
npm run preview   # serve the production build
```

The build uses relative paths, so `dist/` can be hosted from any static host or sub-path.

## Architecture

```
src/
  main.ts                  Phaser game setup (1280×720, FIT scaling)
  leaderboard-main.ts      Standalone leaderboard page
  game/
    booth.ts               Global staff hotkeys
    run.ts                 Per-run state
    data/                  Original roster and clutch scenarios
    logic/                 Pure game logic: synergy, scoring, leaderboard, audio
    scenes/                Attract, Draft, Flick, Dodge, Clutch, Result
    ui/                    Theme, procedural emblems, input helpers
tests/                     Vitest unit tests
```

All graphics are drawn procedurally and every sound, including the background synth loop, is synthesized with the Web Audio API. The game ships no external art or audio files.

## Submission Docs

- [AI_SHOWCASE.md](AI_SHOWCASE.md): the AI-assisted development story
- [docs/DEVPOST_SUBMISSION.md](docs/DEVPOST_SUBMISSION.md): Devpost submission copy and checklist
- [docs/DEMO_VIDEO_SCRIPT.md](docs/DEMO_VIDEO_SCRIPT.md): 2:30 demo video storyboard and voiceover

## License

MIT. See [LICENSE](LICENSE).
