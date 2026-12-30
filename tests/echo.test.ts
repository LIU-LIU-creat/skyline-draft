import { describe, expect, it } from 'vitest';
import { ECHO_CLICK_MS, isEchoClick } from '../src/game/logic/scoring';

describe('double-click echo guard', () => {
  const hit = { at: 1000, x: 400, y: 300 };
  it('ignores a second click right on the target that was just hit', () => {
    expect(isEchoClick(1040, 405, 302, hit)).toBe(true);
  });
  it('counts a miss that is far from the last hit', () => {
    expect(isEchoClick(1040, 600, 300, hit)).toBe(false);
  });
  it('counts a miss that comes after the echo window', () => {
    expect(isEchoClick(1000 + ECHO_CLICK_MS + 1, 400, 300, hit)).toBe(false);
  });
  it('counts misses before any hit', () => {
    expect(isEchoClick(1000, 400, 300, null)).toBe(false);
  });
});
