import { describe, expect, it } from 'vitest';
import { ROSTER } from '../src/game/data/roster';
import { seedState } from '../src/game/logic/leaderboard';
import { coachRating } from '../src/game/logic/scoring';
import { computeSquad } from '../src/game/logic/synergy';
import { SKILLS, simulate } from './balance';

const squad = (...ids: string[]) => computeSquad(ids.map((id) => ROSTER.find((a) => a.id === id)!)).modifiers;
const casual = squad('volt', 'halo', 'oracle', 'cobalt', 'kestrel');
const loose = squad('volt', 'kestrel', 'rivet', 'halo', 'glint');
const tuned = squad('volt', 'halo', 'oracle', 'cobalt', 'prism');

describe('scoring curve', () => {
  it('lands first-time players in B or A', () => {
    expect(simulate(SKILLS.novice, casual).rating).toBe('B');
    expect(simulate(SKILLS.average, casual).rating).toBe('A');
  });
  it('rewards skilled play with S', () => {
    expect(simulate(SKILLS.skilled, casual).rating).toBe('S');
  });
  it('reserves S+ for an excellent run with a synergistic squad', () => {
    expect(simulate(SKILLS.expert, loose).rating).toBe('S');
    expect(simulate(SKILLS.expert, tuned).rating).toBe('S+');
  });
  it('keeps the three rounds roughly balanced', () => {
    const r = simulate(SKILLS.average, casual);
    const parts = [r.flick, r.dodge, r.clutch];
    expect(Math.max(...parts) / Math.min(...parts)).toBeLessThan(1.5);
  });
  it('seeds a believable demo leaderboard', () => {
    const { entries } = seedState(0);
    for (const e of entries) expect(e.rating).toBe(coachRating(e.score));
    expect(entries[0].rating).toBe('S');
    expect(entries.filter((e) => e.rating === 'A' || e.rating === 'B').length).toBeGreaterThanOrEqual(6);
  });
});
