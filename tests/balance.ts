import type { Modifiers } from '../src/game/logic/synergy';
import {
  clutchCallPoints, dodgeOrbPoints, dodgeSurvivalPoints, flickHitPoints, streakAfterHit, totalRun,
} from '../src/game/logic/scoring';

export interface Skill {
  flickHits: number;
  flickMisses: number;
  flickOffset: number;
  flickRemaining: number;
  reactionMs: number;
  orbs: number;
  dodgeHits: number;
  calls: number;
  callAccuracy: number;
  callMs: number;
}

export const SKILLS = {
  novice: { flickHits: 18, flickMisses: 10, flickOffset: 0.55, flickRemaining: 0.4, reactionMs: 900, orbs: 12, dodgeHits: 5, calls: 6, callAccuracy: 0.6, callMs: 3000 },
  average: { flickHits: 24, flickMisses: 7, flickOffset: 0.45, flickRemaining: 0.5, reactionMs: 750, orbs: 16, dodgeHits: 3, calls: 7, callAccuracy: 0.7, callMs: 2400 },
  skilled: { flickHits: 30, flickMisses: 4, flickOffset: 0.35, flickRemaining: 0.58, reactionMs: 620, orbs: 20, dodgeHits: 1, calls: 8, callAccuracy: 0.85, callMs: 1900 },
  expert: { flickHits: 34, flickMisses: 3, flickOffset: 0.3, flickRemaining: 0.62, reactionMs: 560, orbs: 23, dodgeHits: 1, calls: 9, callAccuracy: 0.9, callMs: 1700 },
} satisfies Record<string, Skill>;

/** Deterministic model of a full run for a given skill profile. */
export function simulate(s: Skill, m: Modifiers) {
  let fp = 0;
  let combo = 0;
  let best = 0;
  const missEvery = s.flickMisses ? Math.max(1, Math.round(s.flickHits / s.flickMisses)) : Infinity;
  const ocEvery = Math.max(1, Math.round(1 / m.overclockChance));
  for (let i = 0; i < s.flickHits; i++) {
    fp += flickHitPoints({ offset: s.flickOffset, remaining: s.flickRemaining, combo, overclock: i % ocEvery === ocEvery - 1 }, m);
    combo++;
    best = Math.max(best, combo);
    if ((i + 1) % missEvery === 0) combo = 0;
  }
  let dp = 0;
  let streak = 0;
  let shields = m.shields;
  let taken = 0;
  let bestStreak = 0;
  const hitTimes = Array.from({ length: s.dodgeHits }, (_, i) => ((i + 1) * 25) / (s.dodgeHits + 1));
  const orbTimes = Array.from({ length: s.orbs }, (_, i) => ((i + 0.5) * 25) / s.orbs);
  const step = 0.1;
  for (let t = 0; t < 25 - 1e-9; t += step) {
    streak += step;
    bestStreak = Math.max(bestStreak, streak);
    dp += dodgeSurvivalPoints(step, streak, m);
    while (orbTimes.length && orbTimes[0] <= t) {
      orbTimes.shift();
      dp += dodgeOrbPoints(streak, m);
    }
    while (hitTimes.length && hitTimes[0] <= t) {
      hitTimes.shift();
      if (shields > 0) shields--;
      else {
        taken++;
        streak = streakAfterHit(streak);
      }
    }
  }
  let cp = 0;
  let cs = 0;
  let correct = 0;
  let bestC = 0;
  const wrong = Math.round(s.calls * (1 - s.callAccuracy));
  const wrongAt = new Set(Array.from({ length: wrong }, (_, i) => Math.floor(((i + 1) * s.calls) / (wrong + 1))));
  for (let i = 0; i < s.calls; i++) {
    const ok = !wrongAt.has(i);
    if (ok) {
      cp += clutchCallPoints(true, cs, s.callMs, m);
      cs++;
      correct++;
      bestC = Math.max(bestC, cs);
    } else cs = 0;
  }
  return totalRun(
    { points: fp, hits: s.flickHits, misses: s.flickMisses, perfects: 0, bestCombo: best, avgReactionMs: s.reactionMs },
    { points: dp, orbs: s.orbs, hitsTaken: taken, shieldsUsed: m.shields - shields, bestStreak },
    { points: cp, correct, total: s.calls, bestStreak: bestC },
    m,
  );
}
