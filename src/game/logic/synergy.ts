import { ROLES, SQUAD_SIZE, type Athlete, type Trait } from '../data/roster';

export interface Modifiers {
  /** Multiplier on flick target radius. */
  flickRadius: number;
  /** Multiplier on flick points. */
  flickScore: number;
  /** Chance that a spawned flick target is an Overclock target. */
  overclockChance: number;
  /** Number of hazard hits absorbed in Pulse Dodge. */
  shields: number;
  /** Multiplier on dodge points. */
  dodgeScore: number;
  /** Extra multiplier added per clutch streak step. */
  clutchStreakStep: number;
  /** Multiplier on clutch points. */
  clutchScore: number;
  /** Multiplier applied to the total score. */
  totalScore: number;
}

export interface SynergyDef {
  id: string;
  name: string;
  glyph: string;
  color: number;
  requirement: string;
  effect: string;
  /** Returns [current, needed]. */
  progress: (squad: readonly Athlete[]) => [number, number];
  apply: (m: Modifiers) => void;
}

export interface ActiveSynergy {
  id: string;
  name: string;
  glyph: string;
  color: number;
  effect: string;
}

export interface SquadProfile {
  active: ActiveSynergy[];
  modifiers: Modifiers;
  averages: { aim: number; reflex: number; iq: number };
}

const traitCount = (squad: readonly Athlete[], t: Trait) => squad.filter((p) => p.traits.includes(t)).length;
const roleCount = (squad: readonly Athlete[]) => new Set(squad.map((p) => p.role)).size;

export const SYNERGIES: readonly SynergyDef[] = [
  {
    id: 'quickdraw',
    name: 'Quickdraw',
    glyph: '◎',
    color: 0xffd166,
    requirement: '2 Quickdraw',
    effect: '+15% target size · +20% flick score',
    progress: (s) => [traitCount(s, 'Quickdraw'), 2],
    apply: (m) => {
      m.flickRadius += 0.15;
      m.flickScore += 0.2;
    },
  },
  {
    id: 'aero',
    name: 'Aero Reflex',
    glyph: '»',
    color: 0x00aeef,
    requirement: '2 Aero',
    effect: '+1 shield & +20% dodge score',
    progress: (s) => [traitCount(s, 'Aero'), 2],
    apply: (m) => {
      m.shields += 1;
      m.dodgeScore += 0.2;
    },
  },
  {
    id: 'sync',
    name: 'Skyline Sync',
    glyph: '◈',
    color: 0xb48cff,
    requirement: '2 Sync',
    effect: 'Clutch streak grows faster',
    progress: (s) => [traitCount(s, 'Sync'), 2],
    apply: (m) => {
      m.clutchStreakStep += 0.1;
    },
  },
  {
    id: 'overclock',
    name: 'Overclock',
    glyph: 'ϟ',
    color: 0xff9f43,
    requirement: '2 Overclock',
    effect: 'More golden targets',
    progress: (s) => [traitCount(s, 'Overclock'), 2],
    apply: (m) => {
      m.overclockChance += 0.12;
    },
  },
  {
    id: 'bastion',
    name: 'Bastion',
    glyph: '⬢',
    color: 0x3ee6a8,
    requirement: '2 Bastion',
    effect: '+1 shield & +15% clutch score',
    progress: (s) => [traitCount(s, 'Bastion'), 2],
    apply: (m) => {
      m.shields += 1;
      m.clutchScore += 0.15;
    },
  },
  {
    id: 'balanced',
    name: 'Balanced Five',
    glyph: '★',
    color: 0xffffff,
    requirement: 'All 5 roles',
    effect: '+12% total score',
    progress: (s) => [s.length >= SQUAD_SIZE ? roleCount(s) : Math.min(roleCount(s), ROLES.length - 1), ROLES.length],
    apply: (m) => {
      m.totalScore += 0.12;
    },
  },
];

export function baseModifiers(): Modifiers {
  return {
    flickRadius: 1,
    flickScore: 1,
    overclockChance: 0.12,
    shields: 0,
    dodgeScore: 1,
    clutchStreakStep: 0.15,
    clutchScore: 1,
    totalScore: 1,
  };
}

function average(squad: readonly Athlete[], key: keyof Athlete['stats']): number {
  if (!squad.length) return 0;
  return squad.reduce((sum, p) => sum + p.stats[key], 0) / squad.length;
}

/** Small stat-driven bonus: 80 average is neutral, capped at +/-10%. */
export function statBonus(avg: number): number {
  return Math.max(-0.1, Math.min(0.1, (avg - 80) / 100));
}

export function computeSquad(squad: readonly Athlete[]): SquadProfile {
  const modifiers = baseModifiers();
  const averages = { aim: average(squad, 'aim'), reflex: average(squad, 'reflex'), iq: average(squad, 'iq') };
  if (squad.length) {
    modifiers.flickScore += statBonus(averages.aim);
    modifiers.dodgeScore += statBonus(averages.reflex);
    modifiers.clutchScore += statBonus(averages.iq);
  }
  const active: ActiveSynergy[] = [];
  for (const def of SYNERGIES) {
    const [have, need] = def.progress(squad);
    if (have >= need) {
      def.apply(modifiers);
      active.push({ id: def.id, name: def.name, glyph: def.glyph, color: def.color, effect: def.effect });
    }
  }
  return { active, modifiers, averages };
}

export function synergyProgress(squad: readonly Athlete[]) {
  return SYNERGIES.map((def) => {
    const [have, need] = def.progress(squad);
    return { def, have: Math.min(have, need), need, active: have >= need };
  });
}
