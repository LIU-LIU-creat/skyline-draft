# AI-Powered Workflow Story: Building Skyline Draft

## The challenge

Skyline Draft is a 90-second esports booth game built during a 14-day solo sprint. It needed a full game loop, three distinct mini-games, a balanced scoring system and an offline second-screen leaderboard. The goal was to use AI assistance to move quickly while keeping the code reviewable and tested.

## How the work was organized

AI assistance helped write and iterate on the code. Each change went through the same loop: describe the outcome, implement it, run the tests and the type-checked build, then check the result in a real browser. The repository history shows two stages so far: the first playable prototype and a polish pass on gameplay, audio and balance.

## Concrete examples from the codebase

### 1. Keeping game rules out of the renderer

Synergies, scoring and the leaderboard store live in `src/game/logic/` as plain TypeScript with no Phaser dependency. The scenes in `src/game/scenes/` only handle presentation and input. This split is what makes the 68 Vitest tests possible, and it kept later balance changes small.

### 2. Fixing doubled keystrokes

In a headless browser run, typing a three-letter handle produced a ten-character string of repeated letters. Logging showed Phaser delivering the same native `KeyboardEvent` more than once when several keys arrived in one frame. The fix in `src/game/ui/keys.ts` tracks handled events in a `WeakSet` and ignores repeats. The draft, clutch and results screens all use it.

### 3. Balancing the score curve with simulated players

`tests/balance.ts` models a full run for four skill levels: novice, average, skilled and expert. We used it to tune point values so the three rounds contribute similar amounts, and to set the rating thresholds. `tests/balance.test.ts` now checks that a novice gets B, an average player A, a skilled player S, and that S+ requires an excellent run with a synergistic squad.

### 4. Turning Clutch Calls into radar puzzles

The first scenarios gave the answer away in their text. All ten were rewritten with neutral prompts, and the information moved onto the radar through unit positions, movement and facing cones. `tests/scenarios.test.ts` checks that prompts contain no spoiler words, that each scenario has three distinct choices and that every unit stays on the radar.

### 5. Checking booth behavior in a real browser

We ran the production build in headless Chrome at 1920×1080, 1280×720 and 1366×768 and checked for clipped text, scrollbars and console errors. A five-cycle reset test confirmed that listener, timer and `BroadcastChannel` counts stayed constant and that scores still reached the leaderboard window. That testing also caught a case where a key pressed in the same frame as the reset key could start a new game, which `src/game/booth.ts` now prevents.

## JetBrains workflow

The game's initial prototype, polish and earlier fixes were written before any JetBrains tool was used. On December 31, 2026 (Sydney time), we used free JetBrains tools to inspect the existing repository, apply a quick-fix and add a roster integrity test.

### Tools and setup

- **WebStorm 2026.3.2** (build WS-263.9005.87): first through its headless command-line inspections, which ran without a license, and then in the GUI with a free one-year non-commercial WebStorm license.
- **Junie Lite through the JetBrains Air plugin in WebStorm.** The Junie plugin panel indicated that, as of IDE 2026.3, Junie and its free Junie Lite model had moved to the Air plugin. We installed Junie Free through Air and connected the same free JetBrains account. The workspace was "Junie Lite Only" and the model was "Lite Default Free", in "Auto" mode with Step Limit. No payment was made and no trial was used.
- **Setup:** The headless inspections ran over the repository with dedicated WebStorm config and system directories and the built-in "Project Default" inspection profile. The repository was then opened as a project in the WebStorm GUI. Anonymous statistics were declined in the initial data-sharing dialog. WebStorm generated the project files in `.idea/`; the shareable ones are committed and the user-specific `workspace.xml` is git-ignored. Junie created no `.junie/` or `.air/` folder.

### Session 1: WebStorm inspections and GUI quick-fix

- **Goal:** Find unused code and other problems in the existing game, and fix the findings that were genuine.
- **Steps:** There was no AI prompt for this session. We ran WebStorm's command-line inspector. The paths below are placeholders for the local locations used; the empty profile argument selected the project's default profile.

  ```bash
  WEBIDE_PROPERTIES=/path/to/ws.properties \
    /path/to/WebStorm-263.9005.87/bin/inspect.sh ./skyline-draft "" /path/to/inspection-output -v2 -format xml
  ```

  We reviewed the findings and searched the repository to confirm each piece of code before removing it. Later, in the WebStorm GUI, we opened the Problems tool window for `src/game/ui/theme.ts` and applied the Alt+Enter quick-fix **Make field readonly** on line 113.
- **Result:** The first inspection reported **38 findings**: 16 unused CSS selectors, 10 unused JavaScript/TypeScript symbols, 4 grammar notes, 4 fields that could be readonly, 3 HTML checks and 1 redundant local variable.
  - **Fixed in commit `954cb00`:** Removed three members that had no references in the repository: the `Synth.musicPlaying` getter in `src/game/logic/audio.ts`, and `LeaderboardStore.reseed()` and `LeaderboardStore.dispose()` in `src/game/logic/leaderboard.ts`. Re-running the inspection reported **35 findings**.
  - **GUI quick-fix in commit `b0f510c`:** Changed `private g: Phaser.GameObjects.Graphics` to `private readonly g: Phaser.GameObjects.Graphics` in `SkyBackground`. All 75 tests and the production build passed.
  - **Left unchanged:** See the rejected suggestions under "What worked and what didn't".
- **Screenshots:**

  ![WebStorm Problems tool window showing fields that can be readonly](docs/jetbrains/activated-problems.png)

  ![WebStorm Alt+Enter quick-fix: Make field readonly](docs/jetbrains/activated-quickfix.png)

  ![WebStorm editor after making the field readonly](docs/jetbrains/activated-result.png)

### Session 2: Junie Lite writes a roster integrity test

- **Goal:** Add a test that checks every athlete has a unique ID and a valid role, without changing game source code.
- **Prompt:**

  > Add a Vitest unit test in tests/ that checks every athlete in the roster data (src/game/data) has a unique id and a role that is one of the five defined roles. Do not change game source code. Run the tests.

- **Result:** Junie finished in **16 seconds** and created only `tests/roster.test.ts` (9 lines). It ran `npm test` itself and reported **7 test files, 76 tests passed**. We reviewed the change in WebStorm's Review Code view and kept it as written. Nothing was rejected. An unrelated "figma-desktop-mcp failed" message appeared during the session and did not affect the change. The test is in commit `a9875a4`.

  ```ts
  import { describe, expect, it } from 'vitest';
  import { ROLES, ROSTER } from '../src/game/data/roster';

  describe('roster data', () => {
    it('has unique athlete IDs and only defined roles', () => {
      expect(new Set(ROSTER.map((athlete) => athlete.id)).size).toBe(ROSTER.length);
      expect(ROSTER.every((athlete) => ROLES.includes(athlete.role))).toBe(true);
    });
  });
  ```

- **Screenshots:**

  ![Air plugin showing the connected Junie Lite Only workspace](docs/jetbrains/junie-lite-workspace.png)

  ![Junie model selector with the free Lite model selected](docs/jetbrains/junie-free-model.png)

  ![WebStorm code review of the test written by Junie](docs/jetbrains/junie-diff.png)

  ![Junie running npm test](docs/jetbrains/junie-test-output.png)

  ![Junie result after 16 seconds](docs/jetbrains/junie-result.png)

### What worked and what didn't

- **The prompt that worked:** "Add a Vitest unit test in tests/ that checks every athlete in the roster data (src/game/data) has a unique id and a role that is one of the five defined roles. Do not change game source code. Run the tests." This prompt named the test directory and the data to check, forbade changes to game source code, and asked Junie to run the tests. It produced `tests/roster.test.ts` in commit `a9875a4`.
- **The bug an agent caught:** Neither Junie nor WebStorm found a gameplay bug in these sessions. WebStorm did find three genuinely unused members, which we confirmed by searching the repository and removed in commit `954cb00`. It also found a field that was never reassigned, which we made readonly in commit `b0f510c`; that is a small maintainability change. Junie's new test passed on the existing roster, so it did not uncover any invalid roster data.
- **The change you rejected and why:** We did not remove the code behind WebStorm's 16 unused-CSS warnings. Those classes, such as `show`, `podium p1`, `r-A` and `fresh`, are assigned dynamically from TypeScript in `src/leaderboard-main.ts` and `src/game/booth.ts`, so deleting their styles would have broken the interface. We also kept the 7 Phaser `init` and `create` methods that WebStorm flagged as unused, because Phaser calls those scene lifecycle methods itself. The 3 HTML warnings came from a deliberate malicious string used to test leaderboard sanitization. The 4 grammar notes, 3 remaining readonly suggestions and 1 redundant local variable were left alone as minor style items. We rejected none of Junie's changes.
- **Where the JetBrains tools saved time:** One full-project inspection found unused public class members that TypeScript's `noUnusedLocals` check had not reported. The Alt+Enter quick-fix applied the readonly change directly. Junie wrote and ran the requested roster test in 16 seconds while staying within the limits of the prompt.
- **Where their output needed human review:** WebStorm's static analysis needed manual checking because it did not account for dynamically assigned CSS classes or framework callbacks. We filtered those false positives out before changing any code.
- **Takeaway:** Use JetBrains inspections to get a list of candidates, check each one against how the code actually runs, and give Junie a narrow task with explicit boundaries and a test command, then review the diff before committing it.
