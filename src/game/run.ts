import type { Athlete } from './data/roster';
import { computeSquad, type SquadProfile } from './logic/synergy';
import type { ClutchStats, DodgeStats, FlickStats } from './logic/scoring';

export interface Run {
  squad: Athlete[];
  profile: SquadProfile;
  flick: FlickStats;
  dodge: DodgeStats;
  clutch: ClutchStats;
}

export function newRun(): Run {
  return {
    squad: [],
    profile: computeSquad([]),
    flick: { points: 0, hits: 0, misses: 0, perfects: 0, bestCombo: 0, avgReactionMs: 0 },
    dodge: { points: 0, orbs: 0, hitsTaken: 0, shieldsUsed: 0, bestStreak: 0 },
    clutch: { points: 0, correct: 0, total: 0, bestStreak: 0 },
  };
}
