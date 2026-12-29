export type Lane = 0 | 1 | 2;
export type Site = 'A' | 'B' | 'MID';
export type ActionKind = 'hold' | 'rotate' | 'flank' | 'push' | 'fall' | 'trade';

export const LANE_SITE: readonly Site[] = ['A', 'MID', 'B'];

export interface Unit {
  lane: Lane;
  /** 0 = enemy side (top), 1 = ally side (bottom). */
  depth: number;
  /** Lateral offset inside the lane, -1..1. */
  offset: number;
  /** Movement per second in depth units (negative = toward enemy side). */
  advance: number;
  /** Facing in radians; 0 = right, PI/2 = down. */
  facing: number;
}

export interface ClutchAction {
  label: string;
  kind: ActionKind;
  lane: Lane;
}

export interface Scenario {
  id: string;
  /** Neutral header. Must never hint at the answer. */
  title: string;
  /** Neutral prompt. Must never hint at the answer. */
  cue: string;
  objective: { lane: Lane; depth: number; state: 'ours' | 'contested' | 'theirs' };
  allies: Unit[];
  enemies: Unit[];
  /** The correct answer is always listed first here; the scene shuffles display order. */
  actions: [ClutchAction, ClutchAction, ClutchAction];
  /** Shown only after the player answers. */
  why: string;
}

const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;
const LEFT = Math.PI;
const RIGHT = 0;

const ally = (lane: Lane, depth: number, offset = 0, facing = UP, advance = -0.01): Unit => ({ lane, depth, offset, advance, facing });
const foe = (lane: Lane, depth: number, offset = 0, facing = DOWN, advance = 0.025): Unit => ({ lane, depth, offset, advance, facing });
const act = (label: string, kind: ActionKind, lane: Lane): ClutchAction => ({ label, kind, lane });

export const ACTION_LABELS: Record<ActionKind, string> = {
  hold: 'HOLD SITE',
  rotate: 'ROTATE FAST',
  flank: 'FLANK',
  push: 'PUSH IN',
  fall: 'FALL BACK',
  trade: 'TRADE KILL',
};

const A = (kind: ActionKind, lane: Lane, label?: string) => act(label ?? ACTION_LABELS[kind], kind, lane);

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'c01',
    title: 'SITE A CONTACT',
    cue: 'Read the radar. Make the call.',
    objective: { lane: 0, depth: 0.55, state: 'contested' },
    allies: [ally(0, 0.7, -0.3), ally(0, 0.78, 0.3), ally(2, 0.72, -0.2), ally(2, 0.8, 0.3)],
    enemies: [foe(0, 0.22, -0.4), foe(0, 0.28, 0.4), foe(0, 0.34, -0.2), foe(0, 0.4, 0.3), foe(0, 0.18, 0.1)],
    actions: [A('rotate', 2), A('push', 0), A('hold', 0)],
    why: 'Site A was overrun. Regrouping at B kept your numbers.',
  },
  {
    id: 'c02',
    title: 'MID CONTACT',
    cue: 'The clock is running. What is the call?',
    objective: { lane: 1, depth: 0.62, state: 'ours' },
    allies: [ally(1, 0.66, -0.5), ally(1, 0.66, 0.5), ally(1, 0.78, 0), ally(1, 0.84, -0.4)],
    enemies: [foe(1, 0.2, -0.3), foe(1, 0.26, 0.3)],
    actions: [A('hold', 1), A('fall', 1), A('rotate', 2)],
    why: 'You held the site with twice their numbers.',
  },
  {
    id: 'c03',
    title: 'SITE A CONTACT',
    cue: 'Scan every lane before you commit.',
    objective: { lane: 0, depth: 0.4, state: 'theirs' },
    allies: [ally(0, 0.75, -0.3), ally(0, 0.82, 0.3), ally(1, 0.7, 0)],
    enemies: [foe(0, 0.3, -0.4, DOWN, 0.01), foe(0, 0.3, 0.4, DOWN, 0.01), foe(0, 0.4, 0, DOWN, 0.01)],
    actions: [A('flank', 1, 'FLANK MID'), A('push', 0), A('hold', 0)],
    why: 'Their eyes were on A. Mid was wide open behind them.',
  },
  {
    id: 'c04',
    title: 'SITE B CONTACT',
    cue: 'Your squad is waiting on you.',
    objective: { lane: 2, depth: 0.35, state: 'theirs' },
    allies: [ally(2, 0.6, -0.4, UP, -0.02), ally(2, 0.6, 0.4, UP, -0.02), ally(2, 0.72, 0, UP, -0.02), ally(2, 0.8, -0.3, UP, -0.02)],
    enemies: [foe(2, 0.28, 0, DOWN, 0)],
    actions: [A('push', 2), A('fall', 2), A('rotate', 0)],
    why: 'Four against one. Taking B was free.',
  },
  {
    id: 'c05',
    title: 'MID CONTACT',
    cue: 'Trust what the radar shows you.',
    objective: { lane: 1, depth: 0.5, state: 'theirs' },
    allies: [ally(1, 0.55, -0.25, UP, 0), ally(1, 0.6, 0.25, UP, 0)],
    enemies: [foe(0, 0.5, 0.5, RIGHT, 0), foe(2, 0.5, -0.5, LEFT, 0), foe(1, 0.25, 0), foe(0, 0.62, 0.4, RIGHT, 0), foe(2, 0.62, -0.4, LEFT, 0)],
    actions: [A('fall', 1), A('hold', 1), A('push', 1)],
    why: 'Surrounded on three sides. Backing out saved the squad.',
  },
  {
    id: 'c06',
    title: 'SITE A CONTACT',
    cue: 'Read the radar. Make the call.',
    objective: { lane: 0, depth: 0.5, state: 'contested' },
    allies: [ally(0, 0.58, 0, UP, 0), ally(0, 0.72, -0.4), ally(0, 0.76, 0.4)],
    enemies: [foe(0, 0.42, 0, DOWN, 0.01)],
    actions: [A('trade', 0), A('fall', 0), A('rotate', 2)],
    why: 'Your teammate was in a duel with backup right behind.',
  },
  {
    id: 'c07',
    title: 'SITE B CONTACT',
    cue: 'The clock is running. What is the call?',
    objective: { lane: 2, depth: 0.3, state: 'theirs' },
    allies: [ally(1, 0.75, -0.3), ally(1, 0.8, 0.3), ally(1, 0.86, 0)],
    enemies: [foe(0, 0.55, -0.3, DOWN, 0.03), foe(0, 0.62, 0.3, DOWN, 0.03), foe(0, 0.7, 0, DOWN, 0.03)],
    actions: [A('rotate', 2), A('hold', 1), A('push', 0)],
    why: 'They left B empty. A fast rotation took it.',
  },
  {
    id: 'c08',
    title: 'MID CONTACT',
    cue: 'Scan every lane before you commit.',
    objective: { lane: 1, depth: 0.42, state: 'contested' },
    allies: [ally(1, 0.75, -0.3), ally(1, 0.8, 0.3), ally(2, 0.72, 0)],
    enemies: [foe(1, 0.3, -0.4, DOWN, 0.01), foe(1, 0.36, 0.3, DOWN, 0.01), foe(0, 0.34, 0, DOWN, 0.01)],
    actions: [A('flank', 2, 'FLANK B'), A('push', 1), A('fall', 1)],
    why: 'The B lane ran straight behind their line.',
  },
  {
    id: 'c09',
    title: 'SITE A CONTACT',
    cue: 'Your squad is waiting on you.',
    objective: { lane: 0, depth: 0.64, state: 'ours' },
    allies: [ally(0, 0.68, -0.5), ally(0, 0.68, 0.5), ally(0, 0.8, 0)],
    enemies: [foe(0, 0.18, -0.2), foe(1, 0.2, 0)],
    actions: [A('hold', 0), A('rotate', 2), A('fall', 0)],
    why: 'A was yours and you outnumbered them. Hold and wait.',
  },
  {
    id: 'c10',
    title: 'SITE B CONTACT',
    cue: 'Trust what the radar shows you.',
    objective: { lane: 2, depth: 0.5, state: 'contested' },
    allies: [ally(2, 0.72, 0, UP, 0)],
    enemies: [foe(2, 0.22, -0.4, DOWN, 0.035), foe(2, 0.28, 0.4, DOWN, 0.035), foe(2, 0.36, 0, DOWN, 0.035), foe(1, 0.32, 0.4, DOWN, 0.03), foe(2, 0.44, 0.2, DOWN, 0.03)],
    actions: [A('fall', 2), A('hold', 2), A('push', 2)],
    why: 'One against five. Falling back was the only play.',
  },
];
