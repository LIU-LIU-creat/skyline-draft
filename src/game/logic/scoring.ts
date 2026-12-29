import type { Modifiers } from './synergy';

export type CoachRating = 'S+' | 'S' | 'A' | 'B' | 'C';
export const RATINGS: readonly CoachRating[] = ['S+', 'S', 'A', 'B', 'C'];

export const ROUND_SECONDS = { draft: 15, flick: 25, dodge: 25, clutch: 25 } as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ---------- Flick ----------
export interface FlickHit {
  /** Distance from center as a fraction of the radius (0 = dead center). */
  offset: number;
  /** Fraction of the target lifetime still remaining (1 = instant). */
  remaining: number;
  combo: number;
  overclock: boolean;
}

export function isPerfectFlick(hit: Pick<FlickHit, 'offset' | 'remaining'>): boolean {
  return hit.offset <= 0.35 || hit.remaining >= 0.7;
}

export function flickComboMultiplier(combo: number): number {
  return 1 + Math.min(combo, 20) * 0.05;
}

export function flickHitPoints(hit: FlickHit, m: Modifiers): number {
  const base = hit.overclock ? 100 : 40;
  const precision = 1 + (1 - clamp01(hit.offset)) * 0.5;
  const speed = 1 + clamp01(hit.remaining) * 0.5;
  const perfect = isPerfectFlick(hit) ? 1.25 : 1;
  return Math.round(base * precision * speed * perfect * flickComboMultiplier(hit.combo) * m.flickScore);
}

export interface FlickStats {
  points: number;
  hits: number;
  misses: number;
  perfects: number;
  bestCombo: number;
  avgReactionMs: number;
}

export function accuracy(hits: number, misses: number): number {
  const total = hits + misses;
  return total === 0 ? 0 : hits / total;
}

export function flickRoundScore(s: FlickStats): number {
  if (s.hits === 0) return 0;
  const acc = accuracy(s.hits, s.misses);
  const accBonus = Math.round(s.points * 0.2 * acc);
  const reactionBonus = s.avgReactionMs > 0 ? Math.round(clamp01((900 - s.avgReactionMs) / 600) * 400) : 0;
  return Math.round(s.points + accBonus + reactionBonus);
}

// ---------- Dodge ----------
export function dodgeStreakMultiplier(streakSeconds: number): number {
  return 1 + Math.min(Math.floor(streakSeconds / 3), 8) * 0.15;
}

export function dodgeOrbPoints(streakSeconds: number, m: Modifiers): number {
  return Math.round(70 * dodgeStreakMultiplier(streakSeconds) * m.dodgeScore);
}

export function dodgeSurvivalPoints(seconds: number, streakSeconds: number, m: Modifiers): number {
  return 25 * seconds * dodgeStreakMultiplier(streakSeconds) * m.dodgeScore;
}

/** A hazard hit without a shield halves the streak. */
export function streakAfterHit(streakSeconds: number): number {
  return streakSeconds * 0.5;
}

export interface DodgeStats {
  points: number;
  orbs: number;
  hitsTaken: number;
  shieldsUsed: number;
  bestStreak: number;
}

export function dodgeRoundScore(s: DodgeStats): number {
  const clean = s.hitsTaken === 0 && s.points > 0 ? 400 : 0;
  return Math.round(s.points + clean);
}

// ---------- Clutch ----------
export const CLUTCH_CALL_MS = 4500;

export function clutchMultiplier(streak: number, m: Modifiers): number {
  return 1 + Math.min(streak, 10) * m.clutchStreakStep;
}

export function clutchCallPoints(correct: boolean, streak: number, reactionMs: number, m: Modifiers): number {
  if (!correct) return 0;
  const speed = 1 + clamp01(1 - reactionMs / CLUTCH_CALL_MS) * 0.5;
  return Math.round(220 * speed * clutchMultiplier(streak, m) * m.clutchScore);
}

export interface ClutchStats {
  points: number;
  correct: number;
  total: number;
  bestStreak: number;
}

export function clutchRoundScore(s: ClutchStats): number {
  const flawless = s.total >= 3 && s.correct === s.total ? 500 : 0;
  return Math.round(s.points + flawless);
}

// ---------- Total ----------
export interface RunBreakdown {
  flick: number;
  dodge: number;
  clutch: number;
  synergyBonus: number;
  total: number;
  rating: CoachRating;
}

export const RATING_THRESHOLDS: readonly [CoachRating, number][] = [
  ['S+', 16000],
  ['S', 12000],
  ['A', 8500],
  ['B', 5000],
  ['C', 0],
];

export function coachRating(total: number): CoachRating {
  for (const [rating, min] of RATING_THRESHOLDS) if (total >= min) return rating;
  return 'C';
}

export function ratingRank(r: CoachRating): number {
  return RATINGS.length - RATINGS.indexOf(r);
}

export function totalRun(flick: FlickStats, dodge: DodgeStats, clutch: ClutchStats, m: Modifiers): RunBreakdown {
  const f = flickRoundScore(flick);
  const d = dodgeRoundScore(dodge);
  const c = clutchRoundScore(clutch);
  const subtotal = f + d + c;
  const synergyBonus = Math.round(subtotal * (m.totalScore - 1));
  const total = subtotal + synergyBonus;
  return { flick: f, dodge: d, clutch: c, synergyBonus, total, rating: coachRating(total) };
}
