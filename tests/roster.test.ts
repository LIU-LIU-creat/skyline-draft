import { describe, expect, it } from 'vitest';
import { ROLES, ROSTER } from '../src/game/data/roster';

describe('roster data', () => {
  it('has unique athlete IDs and only defined roles', () => {
    expect(new Set(ROSTER.map((athlete) => athlete.id)).size).toBe(ROSTER.length);
    expect(ROSTER.every((athlete) => ROLES.includes(athlete.role))).toBe(true);
  });
});