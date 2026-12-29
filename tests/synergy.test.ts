import { describe, expect, it } from 'vitest';
import { ROLES, ROSTER, autoFill, type Athlete } from '../src/game/data/roster';
import { baseModifiers, computeSquad, statBonus, synergyProgress } from '../src/game/logic/synergy';
import { SCENARIOS } from '../src/game/data/scenarios';

const pick = (...ids: string[]): Athlete[] => ids.map((id) => ROSTER.find((a) => a.id === id)!);
const ids = (s: Athlete[]) => computeSquad(s).active.map((x) => x.id);

describe('roster', () => {
  it('has at least 12 unique athletes covering every role', () => {
    expect(ROSTER.length).toBeGreaterThanOrEqual(12);
    expect(new Set(ROSTER.map((a) => a.id)).size).toBe(ROSTER.length);
    for (const r of ROLES) expect(ROSTER.some((a) => a.role === r)).toBe(true);
  });

  it('auto-fills to five without duplicates and prefers missing roles', () => {
    const out = autoFill(pick('volt'), ROSTER);
    expect(out).toHaveLength(5);
    expect(out[0].id).toBe('volt');
    expect(new Set(out.map((a) => a.role)).size).toBe(5);
  });
});

describe('synergy', () => {
  it('returns base modifiers for an empty squad', () => {
    const p = computeSquad([]);
    expect(p.active).toEqual([]);
    expect(p.modifiers).toEqual(baseModifiers());
  });

  it('unlocks Quickdraw with two Quickdraw athletes', () => {
    expect(ids(pick('volt'))).not.toContain('quickdraw');
    const p = computeSquad(pick('volt', 'halo'));
    expect(p.active.map((s) => s.id)).toContain('quickdraw');
    expect(p.modifiers.flickRadius).toBeCloseTo(1.15);
  });

  it('stacks shields from Aero Reflex and Bastion', () => {
    const p = computeSquad(pick('cobalt', 'kestrel', 'anvil'));
    expect(p.modifiers.shields).toBe(2);
  });

  it('Skyline Sync raises the clutch streak step', () => {
    expect(computeSquad(pick('oracle', 'cipher')).modifiers.clutchStreakStep).toBeGreaterThan(baseModifiers().clutchStreakStep);
  });

  it('Balanced Five needs one of each role', () => {
    const balanced = computeSquad(pick('volt', 'halo', 'oracle', 'cobalt', 'prism'));
    expect(balanced.active.map((s) => s.id)).toContain('balanced');
    expect(balanced.modifiers.totalScore).toBeCloseTo(1.1);
    expect(ids(pick('volt', 'kestrel', 'halo', 'oracle', 'cobalt'))).not.toContain('balanced');
  });

  it('caps stat bonuses', () => {
    expect(statBonus(80)).toBe(0);
    expect(statBonus(100)).toBe(0.1);
    expect(statBonus(0)).toBe(-0.1);
  });

  it('reports progress toward each synergy', () => {
    const q = synergyProgress(pick('volt')).find((s) => s.def.id === 'quickdraw')!;
    expect(q).toMatchObject({ have: 1, need: 2, active: false });
  });
});

describe('scenarios', () => {
  it('each has three distinct actions and valid lanes', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(8);
    for (const s of SCENARIOS) {
      expect(new Set(s.actions.map((a) => a.label)).size).toBe(3);
      for (const p of [...s.allies, ...s.enemies]) expect([0, 1, 2]).toContain(p.lane);
    }
  });
});
