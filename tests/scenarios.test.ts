import { describe, expect, it } from 'vitest';
import { ACTION_LABELS, SCENARIOS } from '../src/game/data/scenarios';

const SPOILERS = /\b(hold|rotate|rotation|flank|push|fall|back|retreat|trade|outnumbered|surrounded|empty|open|secure|ambush|overrun|duel|escape|attack|defend|numbers)\b/i;

describe('clutch scenarios', () => {
  it('has ten unique scenarios', () => {
    expect(SCENARIOS).toHaveLength(10);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(10);
  });

  it('uses every call type as a correct answer', () => {
    expect(new Set(SCENARIOS.map((s) => s.actions[0].kind)).size).toBe(Object.keys(ACTION_LABELS).length);
  });

  for (const s of SCENARIOS) {
    describe(s.id, () => {
      it('offers three distinct valid choices', () => {
        expect(s.actions).toHaveLength(3);
        expect(new Set(s.actions.map((a) => a.kind)).size).toBe(3);
        for (const a of s.actions) {
          expect(ACTION_LABELS[a.kind]).toBeDefined();
          expect([0, 1, 2]).toContain(a.lane);
          expect(a.label).not.toMatch(/away|wrong|best|safe/i);
        }
      });
      it('does not spoil the answer before the player chooses', () => {
        expect(s.title).not.toMatch(SPOILERS);
        expect(s.cue).not.toMatch(SPOILERS);
        expect(s.cue.length).toBeLessThanOrEqual(48);
        expect(s.why.length).toBeGreaterThan(10);
      });
      it('keeps every radar coordinate in bounds for the whole call', () => {
        expect(s.allies.length).toBeGreaterThan(0);
        expect(s.enemies.length).toBeGreaterThan(0);
        expect([0, 1, 2]).toContain(s.objective.lane);
        expect(s.objective.depth).toBeGreaterThanOrEqual(0);
        expect(s.objective.depth).toBeLessThanOrEqual(1);
        for (const u of [...s.allies, ...s.enemies]) {
          expect([0, 1, 2]).toContain(u.lane);
          expect(Math.abs(u.offset)).toBeLessThanOrEqual(1);
          const end = u.depth + u.advance * 4.5;
          for (const d of [u.depth, end]) {
            expect(d).toBeGreaterThanOrEqual(0);
            expect(d).toBeLessThanOrEqual(1);
          }
          expect(Number.isFinite(u.facing)).toBe(true);
        }
      });
    });
  }
});
