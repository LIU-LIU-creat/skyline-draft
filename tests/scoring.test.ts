import { describe, expect, it } from 'vitest';
import { baseModifiers } from '../src/game/logic/synergy';
import {
  accuracy, clutchCallPoints, clutchMultiplier, clutchRoundScore, coachRating, dodgeOrbPoints, dodgeRoundScore,
  flickHitPoints, flickRoundScore, isPerfectFlick, ratingRank, streakAfterHit, totalRun,
} from '../src/game/logic/scoring';
import { MUSIC_BASE_BPM, flickPitch, musicTempo } from '../src/game/logic/audio';

const m = baseModifiers();

describe('flick scoring', () => {
  const base = { offset: 0.8, remaining: 0.2, combo: 0, overclock: false };
  it('rewards precision, speed, combo and overclock', () => {
    const p = flickHitPoints(base, m);
    expect(flickHitPoints({ ...base, offset: 0.1 }, m)).toBeGreaterThan(p);
    expect(flickHitPoints({ ...base, remaining: 0.6 }, m)).toBeGreaterThan(p);
    expect(flickHitPoints({ ...base, combo: 10 }, m)).toBeGreaterThan(p);
    expect(flickHitPoints({ ...base, overclock: true }, m)).toBeGreaterThan(p * 2);
  });
  it('applies the flick modifier', () => {
    expect(flickHitPoints(base, { ...m, flickScore: 2 })).toBeCloseTo(flickHitPoints(base, m) * 2, -1);
  });
  it('flags perfect hits', () => {
    expect(isPerfectFlick({ offset: 0.2, remaining: 0.1 })).toBe(true);
    expect(isPerfectFlick({ offset: 0.9, remaining: 0.8 })).toBe(true);
    expect(isPerfectFlick(base)).toBe(false);
  });
  it('adds accuracy and reaction bonuses', () => {
    const s = { points: 1000, hits: 10, misses: 0, perfects: 0, bestCombo: 10, avgReactionMs: 300 };
    expect(flickRoundScore(s)).toBe(1500);
    expect(flickRoundScore({ ...s, misses: 10 })).toBeLessThan(1500);
    expect(flickRoundScore({ ...s, hits: 0, points: 0 })).toBe(0);
    expect(accuracy(0, 0)).toBe(0);
  });
  it('raises hit pitch with combo', () => {
    expect(flickPitch(12)).toBeCloseTo(880);
    expect(flickPitch(100)).toBe(flickPitch(24));
  });
  it('speeds up the music in the final five seconds', () => {
    expect(musicTempo(20)).toBe(MUSIC_BASE_BPM);
    expect(musicTempo(5)).toBe(MUSIC_BASE_BPM);
    expect(musicTempo(2)).toBeGreaterThan(MUSIC_BASE_BPM);
    expect(musicTempo(0)).toBeGreaterThan(musicTempo(2));
  });
});

describe('dodge scoring', () => {
  it('scales orbs with streak and halves streak on hit', () => {
    expect(dodgeOrbPoints(12, m)).toBeGreaterThan(dodgeOrbPoints(0, m));
    expect(streakAfterHit(10)).toBe(5);
  });
  it('grants a clean-run bonus', () => {
    const s = { points: 1000, orbs: 3, hitsTaken: 0, shieldsUsed: 0, bestStreak: 25 };
    expect(dodgeRoundScore(s)).toBe(1350);
    expect(dodgeRoundScore({ ...s, hitsTaken: 1 })).toBe(1000);
  });
});

describe('clutch scoring', () => {
  it('scores nothing for wrong calls', () => expect(clutchCallPoints(false, 5, 100, m)).toBe(0));
  it('chains streak multipliers', () => {
    expect(clutchMultiplier(4, m)).toBeCloseTo(1.6);
    expect(clutchMultiplier(4, { ...m, clutchStreakStep: 0.25 })).toBeCloseTo(2);
    expect(clutchMultiplier(50, m)).toBe(clutchMultiplier(5, m));
    expect(clutchCallPoints(true, 0, 0, m)).toBe(588);
    expect(clutchCallPoints(true, 4, 0, { ...m, clutchStreakStep: 0.25 })).toBe(1176);
  });
  it('rewards a flawless round', () => {
    expect(clutchRoundScore({ points: 2000, correct: 5, total: 5, bestStreak: 5 })).toBe(2400);
    expect(clutchRoundScore({ points: 2000, correct: 4, total: 5, bestStreak: 3 })).toBe(2000);
  });
});

describe('total and rating', () => {
  it('maps scores to coach ratings', () => {
    expect(coachRating(20000)).toBe('S+');
    expect(coachRating(12500)).toBe('S');
    expect(coachRating(17999)).toBe('S');
    expect(coachRating(9000)).toBe('A');
    expect(coachRating(5000)).toBe('B');
    expect(coachRating(0)).toBe('C');
    expect(ratingRank('S+')).toBeGreaterThan(ratingRank('S'));
  });
  it('sums rounds and applies the total multiplier', () => {
    const r = totalRun(
      { points: 0, hits: 0, misses: 0, perfects: 0, bestCombo: 0, avgReactionMs: 0 },
      { points: 3000, orbs: 0, hitsTaken: 1, shieldsUsed: 0, bestStreak: 0 },
      { points: 2000, correct: 1, total: 2, bestStreak: 1 },
      { ...m, totalScore: 1.1 },
    );
    expect(r).toEqual({ flick: 0, dodge: 3000, clutch: 2000, synergyBonus: 500, total: 5500, rating: 'B' });
  });
});
