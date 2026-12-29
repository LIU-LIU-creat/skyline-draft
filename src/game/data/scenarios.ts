export type Lane = 0 | 1 | 2;
export type ActionKind = 'hold' | 'rotate' | 'flank' | 'push' | 'fall' | 'trade';

export interface Ping {
  lane: Lane;
  /** 0 = enemy side (top), 1 = ally side (bottom). */
  depth: number;
}

export interface ClutchAction {
  label: string;
  kind: ActionKind;
  /** Lane the action points at, drawn on the radar. */
  lane: Lane;
}

export interface Scenario {
  id: string;
  title: string;
  cue: string;
  objective: { lane: Lane; depth: number; state: 'ours' | 'contested' | 'theirs' };
  allies: Ping[];
  enemies: Ping[];
  /** The correct answer is always listed first here; the scene shuffles display order. */
  actions: [ClutchAction, ClutchAction, ClutchAction];
}

const p = (lane: Lane, depth: number): Ping => ({ lane, depth });
const act = (label: string, kind: ActionKind, lane: Lane): ClutchAction => ({ label, kind, lane });

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'outnumbered',
    title: 'OUTNUMBERED',
    cue: 'Four enemies rush your lane. You are two.',
    objective: { lane: 0, depth: 0.55, state: 'contested' },
    allies: [p(0, 0.72), p(0, 0.8), p(2, 0.78), p(2, 0.84)],
    enemies: [p(0, 0.3), p(0, 0.36), p(0, 0.42), p(0, 0.48)],
    actions: [act('ROTATE FAST', 'rotate', 2), act('PUSH IN', 'push', 0), act('HOLD SITE', 'hold', 0)],
  },
  {
    id: 'last-stand',
    title: 'LAST STAND',
    cue: 'Site is yours. Enemies are outnumbered.',
    objective: { lane: 1, depth: 0.6, state: 'ours' },
    allies: [p(1, 0.66), p(1, 0.74), p(1, 0.82), p(0, 0.7)],
    enemies: [p(1, 0.25), p(1, 0.32)],
    actions: [act('HOLD SITE', 'hold', 1), act('FALL BACK', 'fall', 1), act('ROTATE FAST', 'rotate', 2)],
  },
  {
    id: 'open-mid',
    title: 'OPEN MID',
    cue: 'Mid is empty. Enemies stacked on the left.',
    objective: { lane: 0, depth: 0.45, state: 'theirs' },
    allies: [p(0, 0.78), p(1, 0.8), p(1, 0.86)],
    enemies: [p(0, 0.28), p(0, 0.35), p(0, 0.42), p(2, 0.2)],
    actions: [act('FLANK MID', 'flank', 1), act('PUSH LEFT', 'push', 0), act('HOLD LEFT', 'hold', 0)],
  },
  {
    id: 'collapse',
    title: 'COLLAPSE',
    cue: 'One enemy left on the site. You have numbers.',
    objective: { lane: 2, depth: 0.4, state: 'theirs' },
    allies: [p(2, 0.62), p(2, 0.7), p(2, 0.78), p(1, 0.72)],
    enemies: [p(2, 0.3)],
    actions: [act('PUSH IN', 'push', 2), act('FALL BACK', 'fall', 2), act('ROTATE FAST', 'rotate', 0)],
  },
  {
    id: 'ambush',
    title: 'AMBUSH',
    cue: 'Enemies surround your position.',
    objective: { lane: 1, depth: 0.5, state: 'theirs' },
    allies: [p(1, 0.55), p(1, 0.6)],
    enemies: [p(0, 0.5), p(2, 0.5), p(1, 0.3), p(0, 0.62), p(2, 0.62)],
    actions: [act('FALL BACK', 'fall', 1), act('HOLD SITE', 'hold', 1), act('PUSH IN', 'push', 1)],
  },
  {
    id: 'duel',
    title: 'DUEL',
    cue: 'Ally is dueling. Back them up.',
    objective: { lane: 0, depth: 0.5, state: 'contested' },
    allies: [p(0, 0.55), p(0, 0.75), p(1, 0.8)],
    enemies: [p(0, 0.42)],
    actions: [act('TRADE KILL', 'trade', 0), act('FALL BACK', 'fall', 0), act('ROTATE FAST', 'rotate', 2)],
  },
  {
    id: 'split',
    title: 'SPLIT PUSH',
    cue: 'Enemies abandoned the right site.',
    objective: { lane: 2, depth: 0.35, state: 'theirs' },
    allies: [p(1, 0.8), p(2, 0.75), p(2, 0.82)],
    enemies: [p(0, 0.6), p(0, 0.68), p(0, 0.76)],
    actions: [act('ROTATE FAST', 'rotate', 2), act('HOLD MID', 'hold', 1), act('PUSH LEFT', 'push', 0)],
  },
  {
    id: 'crossfire',
    title: 'CROSSFIRE',
    cue: 'Right lane is wide open behind them.',
    objective: { lane: 1, depth: 0.45, state: 'contested' },
    allies: [p(1, 0.72), p(2, 0.7), p(0, 0.78)],
    enemies: [p(1, 0.3), p(1, 0.36), p(0, 0.34)],
    actions: [act('FLANK RIGHT', 'flank', 2), act('PUSH MID', 'push', 1), act('FALL BACK', 'fall', 1)],
  },
  {
    id: 'anchor',
    title: 'ANCHOR DOWN',
    cue: 'Your site is secure. Let them come.',
    objective: { lane: 0, depth: 0.62, state: 'ours' },
    allies: [p(0, 0.68), p(0, 0.76), p(1, 0.7)],
    enemies: [p(0, 0.22), p(1, 0.25)],
    actions: [act('HOLD SITE', 'hold', 0), act('ROTATE FAST', 'rotate', 2), act('FALL BACK', 'fall', 0)],
  },
  {
    id: 'overrun',
    title: 'OVERRUN',
    cue: 'Five enemies incoming. Get out.',
    objective: { lane: 2, depth: 0.5, state: 'contested' },
    allies: [p(2, 0.7)],
    enemies: [p(2, 0.25), p(2, 0.32), p(2, 0.4), p(1, 0.35), p(2, 0.47)],
    actions: [act('FALL BACK', 'fall', 2), act('HOLD SITE', 'hold', 2), act('PUSH IN', 'push', 2)],
  },
];
