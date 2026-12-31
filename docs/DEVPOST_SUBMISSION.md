# Skyline Draft — Devpost Submission

> Draft copy for the Cloud9 × JetBrains *Sky's The Limit* Hackathon 2026.
> **Category:** Category 3 — Event Mini Game
> **Bonus:** Best AI-Powered Workflow Story (link to `AI_SHOWCASE.md`)
>
> Every `[TODO: Fill after real JetBrains IDE / Junie session]` marker must be replaced with real information before submitting.

---

## Project Name

Skyline Draft

## Tagline

Draft a squad in 15 seconds, then flick, dodge and call the clutch in a 90-second esports booth game with a live offline leaderboard.

## Elevator Pitch

Skyline Draft turns a booth visitor into an esports coach for 90 seconds. You draft five cyber-athletes, and the synergies you build change how three skill rounds play: an aim test, a dodge test and a rapid tactical-read test. Your Coach Rating lands instantly on a second-screen leaderboard that works without Wi-Fi, and one keypress resets the game for the next visitor.

---

## Project Description

### Inspiration

Booth games have a hard job. They need to pull in someone walking past, teach themselves in seconds, finish before the line gets long, and reset cleanly hundreds of times a day. Event Wi-Fi is also unreliable, so anything that depends on a server can fail at the worst moment.

We wanted a game that captures what makes esports exciting, which is building a team and then executing under pressure, in a format anyone can play with a mouse.

### What it does

Skyline Draft is a browser game with four timed phases:

1. **Speed Draft (15 seconds).** Pick five athletes from a roster of 15 original cyber-athletes across five roles: Entry, Sniper, Tactician, Anchor and Flex. Each athlete has aim, reflex and IQ stats and two traits. Matching traits unlocks six possible synergies, and the badges light up as you pick. If time runs out, the remaining slots fill automatically.
2. **Precision Flicks (25 seconds).** Click neon targets before their rings close. Centered or fast hits score PERFECT, combos raise your multiplier, and moving golden Overclock targets pay more.
3. **Pulse Dodge (25 seconds).** Steer a drone with the mouse or the keyboard. Avoid telegraphed lasers and expanding pulse rings while collecting energy orbs. A hit uses up a synergy shield or halves your streak, but never ends the round early.
4. **Clutch Calls (25 seconds).** Read an animated tactical radar and choose the right call from three options within 4.5 seconds. The prompt text never gives the answer away. After each call, an arrow replay shows why the right choice worked.

The results screen shows a Coach Rating from C to S+ with a breakdown of each round and the active synergies. The player enters a handle, or accepts a random callsign, and the score appears on the leaderboard.

### How we built it

- **TypeScript, Phaser 3 and Vite.** The game renders on a 1280×720 canvas that scales to fit any screen.
- **Pure game logic.** Synergies, scoring and the leaderboard store live in `src/game/logic/` and have no dependency on Phaser, so they can be unit tested directly.
- **Shared round lifecycle.** `RoundScene` handles the intro card, timer, HUD, combo glow, synergy toasts and outro for all three rounds.
- **Data-driven content.** The 15 athletes and 10 radar scenarios are plain TypeScript data in `src/game/data/`.
- **Two-page build.** Vite builds the game (`index.html`) and the leaderboard (`leaderboard.html`) as separate pages with relative paths, so the output can be hosted from any static host or sub-path.

### Booth-Readiness & Offline Dual-Screen Architecture

- **No tutorial needed.** Every phase uses clicks, number keys or simple movement, and each round opens with a one-line hint.
- **Nobody gets stuck.** The draft auto-fills, rounds always run their full length, and the results screen returns to the attract screen after 20 seconds of inactivity.
- **Staff hotkeys.** `R` resets to the attract screen, `F` toggles fullscreen, `M` mutes audio, and `Shift+C` clears the leaderboard after a confirmation prompt. Letter hotkeys are ignored while a player is typing a handle.
- **Live second screen.** Open `leaderboard.html` in another window of the same browser and move it to a second monitor. It shows the Top 10, runs played, top rating and top score, and highlights each new run as "NEW RECORD" or "JUST FINISHED".
- **Offline by design.** Scores are saved in `localStorage` and pushed to the leaderboard window over a `BroadcastChannel` named `skyline-draft-leaderboard`, with the `storage` event as a fallback. Once both pages are loaded, scoring and syncing need no network connection.
- **Alive from the first minute.** The board starts with ten demo scores that staff can clear.

### Original IP & Zero-Asset Procedural Design

All athlete names, roles, synergies and scenarios are original. The game ships no image or audio files. Emblems, targets, the drone, the radar and the skyline background are drawn in code. Every sound effect and the background synth loop are generated with the Web Audio API. The project does not use GRID data.

### Challenges & Testing

- **Duplicate key presses.** During browser testing, typed handles came out with doubled letters because Phaser could deliver the same native keyboard event more than once. A small input helper now handles each event exactly once.
- **Scoring balance.** We modeled four player profiles, from novice to expert, and tuned the three rounds so each contributes a similar share. In that model a novice lands on B, an average player on A, a skilled player on S, and S+ takes an excellent run with a synergistic squad.
- **Readable tactics.** The first version of Clutch Calls hinted at the answer in its text. We rewrote all ten scenarios so players have to read the radar.
- **Verification.** 68 Vitest unit tests cover synergies, scoring, the leaderboard, scenario data and the scoring curve. We also ran the production build in headless Chrome at 1920×1080, 1280×720 and 1366×768, and ran five consecutive reset-and-restart cycles. We saw no console errors, no clipped text, and no growth in listeners or timers.

### What's next

Playtesting with real booth visitors, more athletes and scenarios, and a longer endurance run on event hardware.

---

## Methodology

**Problem.** An event booth needs a game that is instantly playable, short, repeatable and reliable without a network.

**Approach.**

1. **Design around the booth first.** We fixed the constraints before building: about 90 seconds of play, mouse-first controls, no failure states that cut a run short, automatic resets and a local leaderboard.
2. **Make the draft matter.** The squad you pick feeds directly into gameplay modifiers. Quickdraw enlarges flick targets, Aero Reflex and Bastion add shields, Skyline Sync boosts clutch streaks, Overclock spawns more golden targets, and Balanced Five adds 12% to the total. A short toast shows when a synergy actually triggers.
3. **Test three competitive skills.** Aim, reaction and positioning, and fast tactical reading each get their own round.
4. **Separate rules from rendering.** Keeping game rules in pure TypeScript let us test and rebalance them without launching the game.
5. **Balance with simulation.** A deterministic model of four skill levels guided the point values and rating thresholds, and unit tests now guard that curve.
6. **Verify like a booth.** We checked layout at common laptop and monitor resolutions and repeated reset cycles in a real browser.

**JetBrains tooling in this process.** [TODO: Fill after real JetBrains IDE / Junie session] Describe where the JetBrains IDE, Junie or Air was used in the steps above and what it changed.

---

## Tooling Explanation

### Implemented stack

| Tool | Purpose |
| --- | --- |
| TypeScript 5.9 | Strictly typed game code and logic |
| Phaser 3.90 | Rendering, scenes, input and tweens |
| Vite 8 | Development server and two-page production build |
| Vitest 5 | 68 unit tests for game logic and data |
| Web Audio API | Procedural sound effects and music |
| localStorage + BroadcastChannel | Offline leaderboard storage and live sync |
| Playwright + headless Chrome | Resolution and reset-cycle checks against the production build |

### JetBrains tools used

[TODO: Fill after real JetBrains IDE / Junie session]

| JetBrains tool | What it was used for | Evidence |
| --- | --- | --- |
| WebStorm 2026.3.2 (build WS-263.9005.87) | Ran the official headless command-line inspections (`inspect.sh`, "Project Default" profile) over the whole repository on December 31, 2026. The first run reported 38 findings; 3 unused members it flagged (`Synth.musicPlaying`, `LeaderboardStore.reseed`, `LeaderboardStore.dispose`) were confirmed unused by search and removed, and a second run reported 35. The remaining findings were reviewed and left as is: dynamically assigned CSS classes, Phaser `init`/`create` lifecycle methods, grammar notes, HTML checks on a test string, and minor style suggestions. The project was also opened once in the WebStorm GUI, which stopped at license activation (non-commercial use requires a JetBrains account login), so no GUI editing, refactoring or debugging has been done in WebStorm yet. | Committed `.idea/` files generated by WebStorm (`modules.xml`, `skyline-draft.iml`, `vcs.xml`, `.gitignore`); `workspace.xml` is git-ignored |
| [Junie] | [TODO: specific task delegated to Junie and the result] | [TODO: `.junie/`, prompt and diff] |
| [Air, if used] | [TODO: specific task] | [TODO: `.air/`, screenshot] |

Remove any row for a tool that was not actually used.

**Artifacts to collect once the trial code arrives**

- [ ] Open the repository in the JetBrains IDE and commit the generated `.idea/` folder.
- [ ] If Junie is used, commit the generated `.junie/` folder. If Air is used, commit `.air/`.
- [ ] Save one or two real prompts and the resulting diffs.
- [ ] Take screenshots of the IDE showing the project, a test run or a debugging session.
- [ ] Record a 5–10 second screen clip of the IDE for the demo video.

---

## Judging Criteria Alignment

| Criterion | Where Skyline Draft addresses it |
| --- | --- |
| Technological Implementation | Typed, modular architecture, tested pure logic, procedural audio and offline sync. JetBrains usage: [TODO: Fill after real JetBrains IDE / Junie session] |
| Design | A complete loop from attract screen to results and back, with consistent visuals and feedback |
| Potential Impact | Built for event booths: short runs, no tutorial, staff hotkeys and a leaderboard that works without Wi-Fi |
| Quality of the Idea | A draft that changes how three skill rounds play, combined in one booth game |
| Presentation | A 2:30 demo video showing the full loop, live leaderboard sync and reset |

---

## Pre-submission Checklist

- [ ] Replace every `[TODO: Fill after real JetBrains IDE / Junie session]` marker in this file, `AI_SHOWCASE.md` and `docs/DEMO_VIDEO_SCRIPT.md`.
- [ ] Commit `.idea/` and `.junie/` or `.air/` after real use of those tools.
- [ ] Set the real git author identity and push to a public GitHub repository.
- [ ] Confirm the MIT License appears in the GitHub About section.
- [ ] Deploy the `dist/` build and confirm the live URL loads both `/` and `/leaderboard.html`.
- [ ] Upload the demo video to YouTube as public and confirm it is under 3 minutes.
- [ ] Select Category 3: Event Mini Game.
- [ ] Fill in the Methodology and Tooling Explanation fields.
- [ ] Add the `AI_SHOWCASE.md` link for the Best AI-Powered Workflow Story bonus.
- [ ] Confirm all submitted materials are in English.
- [ ] Submit before January 12, 2027, 11:00 am PST.
