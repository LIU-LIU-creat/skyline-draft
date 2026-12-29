export type Role = 'Entry' | 'Sniper' | 'Tactician' | 'Anchor' | 'Flex';
export type Trait = 'Quickdraw' | 'Aero' | 'Sync' | 'Overclock' | 'Bastion';

export const ROLES: readonly Role[] = ['Entry', 'Sniper', 'Tactician', 'Anchor', 'Flex'];

export const ROLE_COLORS: Record<Role, number> = {
  Entry: 0xff4d6d,
  Sniper: 0xffd166,
  Tactician: 0x00aeef,
  Anchor: 0x3ee6a8,
  Flex: 0xb48cff,
};

export const TRAIT_INFO: Record<Trait, { glyph: string; color: number; label: string }> = {
  Quickdraw: { glyph: '◎', color: 0xffd166, label: 'Quickdraw' },
  Aero: { glyph: '»', color: 0x00aeef, label: 'Aero' },
  Sync: { glyph: '◈', color: 0xb48cff, label: 'Sync' },
  Overclock: { glyph: 'ϟ', color: 0xff9f43, label: 'Overclock' },
  Bastion: { glyph: '⬢', color: 0x3ee6a8, label: 'Bastion' },
};

export interface Athlete {
  id: string;
  name: string;
  role: Role;
  traits: [Trait, Trait];
  /** 0-100 ratings that feed the squad's gameplay modifiers. */
  stats: { aim: number; reflex: number; iq: number };
  tagline: string;
}

const a = (
  id: string,
  name: string,
  role: Role,
  traits: [Trait, Trait],
  aim: number,
  reflex: number,
  iq: number,
  tagline: string,
): Athlete => ({ id, name, role, traits, stats: { aim, reflex, iq }, tagline });

export const ROSTER: readonly Athlete[] = [
  a('volt', 'VOLT', 'Entry', ['Quickdraw', 'Aero'], 88, 92, 58, 'First through every gate'),
  a('kestrel', 'KESTREL', 'Entry', ['Aero', 'Overclock'], 80, 95, 62, 'Dives before you blink'),
  a('rivet', 'RIVET', 'Entry', ['Overclock', 'Quickdraw'], 91, 84, 60, 'Never stops pushing'),
  a('halo', 'HALO', 'Sniper', ['Quickdraw', 'Sync'], 97, 70, 74, 'One shot, one skyline'),
  a('glint', 'GLINT', 'Sniper', ['Quickdraw', 'Overclock'], 95, 76, 66, 'Sees the glint first'),
  a('zenith', 'ZENITH', 'Sniper', ['Bastion', 'Quickdraw'], 93, 64, 80, 'Holds the highest perch'),
  a('oracle', 'ORACLE', 'Tactician', ['Sync', 'Bastion'], 66, 70, 98, 'Reads the next three moves'),
  a('cipher', 'CIPHER', 'Tactician', ['Sync', 'Quickdraw'], 78, 72, 94, 'Decodes every rotation'),
  a('lumen', 'LUMEN', 'Tactician', ['Sync', 'Aero'], 70, 82, 92, 'Lights the way forward'),
  a('bastille', 'BASTILLE', 'Anchor', ['Bastion', 'Sync'], 72, 74, 86, 'The wall that never moves'),
  a('cobalt', 'COBALT', 'Anchor', ['Bastion', 'Aero'], 76, 84, 78, 'Cold steel, fast feet'),
  a('anvil', 'ANVIL', 'Anchor', ['Bastion', 'Overclock'], 82, 72, 76, 'Absorbs the pressure'),
  a('prism', 'PRISM', 'Flex', ['Sync', 'Overclock'], 82, 82, 84, 'Every role, every color'),
  a('zephyr', 'ZEPHYR', 'Flex', ['Aero', 'Sync'], 78, 90, 80, 'Rides the updraft'),
  a('nova', 'NOVA', 'Flex', ['Overclock', 'Aero'], 86, 88, 70, 'Burns bright on demand'),
];

export const SQUAD_SIZE = 5;

export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Fill remaining squad slots, preferring roles the squad is still missing. */
export function autoFill(squad: readonly Athlete[], pool: readonly Athlete[], rng: () => number = Math.random): Athlete[] {
  const out = [...squad];
  const taken = new Set(out.map((p) => p.id));
  const candidates = shuffle(pool.filter((p) => !taken.has(p.id)), rng);
  while (out.length < SQUAD_SIZE && candidates.length) {
    const roles = new Set(out.map((p) => p.role));
    const idx = candidates.findIndex((p) => !roles.has(p.role));
    out.push(candidates.splice(idx >= 0 ? idx : 0, 1)[0]);
  }
  return out;
}
