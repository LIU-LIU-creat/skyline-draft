import { RATINGS, coachRating, ratingRank, type CoachRating } from './scoring';

export const CHANNEL_NAME = 'skyline-draft-leaderboard';
export const STORAGE_KEY = 'skyline-draft.leaderboard.v1';
export const MAX_ENTRIES = 50;
export const HANDLE_MIN = 3;
export const HANDLE_MAX = 10;

export interface LeaderboardEntry {
  id: string;
  handle: string;
  score: number;
  rating: CoachRating;
  at: number;
  demo?: boolean;
}

export interface LeaderboardState {
  version: 1;
  entries: LeaderboardEntry[];
  runs: number;
  lastId: string | null;
}

export type LeaderboardEvent =
  | { type: 'add'; entry: LeaderboardEntry; record: boolean; state: LeaderboardState }
  | { type: 'clear'; state: LeaderboardState }
  | { type: 'sync'; state: LeaderboardState };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ChannelLike {
  postMessage(msg: unknown): void;
  onmessage: ((ev: MessageEvent) => void) | null;
  close(): void;
}

export interface LeaderboardOptions {
  storage?: StorageLike;
  channel?: ChannelLike | null;
  /** Target that receives 'storage' events (usually window). */
  events?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null;
  now?: () => number;
}

const SEED: [string, number][] = [
  ['AURORA', 16820],
  ['NIMBUS-7', 14240],
  ['QUASAR', 12960],
  ['STRATO', 11370],
  ['PIXELFOX', 10450],
  ['SKY-314', 9620],
  ['COMET', 8840],
  ['DRIFT-21', 7910],
  ['IONIC', 7180],
  ['GLIDER', 6340],
];

export function seedState(now: number): LeaderboardState {
  const entries = SEED.map(([handle, score], i) => ({
    id: 'demo-' + i,
    handle,
    score,
    rating: coachRating(score),
    at: now - (i + 1) * 7 * 60_000,
    demo: true,
  }));
  return { version: 1, entries, runs: entries.length, lastId: null };
}

export function sanitizeHandle(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, HANDLE_MAX);
}

export function randomCallsign(rng: () => number = Math.random): string {
  return 'SKY-' + String(Math.floor(rng() * 1000)).padStart(3, '0');
}

/** Empty input falls back to a random callsign; too-short input is rejected. */
export function resolveHandle(raw: string, rng: () => number = Math.random): string | null {
  const h = sanitizeHandle(raw);
  if (h.length === 0) return randomCallsign(rng);
  return h.length >= HANDLE_MIN ? h : null;
}

export function sortEntries(entries: readonly LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((x, y) => y.score - x.score || x.at - y.at);
}

function isEntry(e: unknown): e is LeaderboardEntry {
  const x = e as LeaderboardEntry;
  return !!x && typeof x.id === 'string' && typeof x.handle === 'string' && Number.isFinite(x.score) && RATINGS.includes(x.rating);
}

/**
 * Stored or broadcast entries are untrusted (anyone can edit localStorage).
 * Re-apply the handle rules and drop impossible values before anything is rendered.
 */
function cleanEntry(e: LeaderboardEntry): LeaderboardEntry {
  const out: LeaderboardEntry = {
    id: e.id.slice(0, 64),
    handle: sanitizeHandle(e.handle) || 'SKY-000',
    score: Math.max(0, Math.round(e.score)),
    rating: e.rating,
    at: Number.isFinite(e.at) ? e.at : 0,
  };
  if (e.demo === true) out.demo = true;
  return out;
}

export function parseState(raw: string | null): LeaderboardState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as LeaderboardState;
    if (!s || s.version !== 1 || !Array.isArray(s.entries)) return null;
    return {
      version: 1,
      entries: sortEntries(s.entries.filter(isEntry).map(cleanEntry)).slice(0, MAX_ENTRIES),
      runs: Number.isFinite(s.runs) ? s.runs : s.entries.length,
      lastId: typeof s.lastId === 'string' ? s.lastId : null,
    };
  } catch {
    return null;
  }
}

export function sessionStats(state: LeaderboardState): { runs: number; bestRating: CoachRating | null; bestScore: number } {
  let bestRating: CoachRating | null = null;
  for (const e of state.entries) if (!bestRating || ratingRank(e.rating) > ratingRank(bestRating)) bestRating = e.rating;
  return { runs: state.runs, bestRating, bestScore: state.entries[0]?.score ?? 0 };
}

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function defaultStorage(): StorageLike {
  try {
    const s = globalThis.localStorage;
    // Only probe readability. A write probe fails when the quota is full and would
    // hide scores that are already saved; failed writes are caught in write().
    s.getItem(STORAGE_KEY);
    return s;
  } catch {
    return memoryStorage();
  }
}

function defaultChannel(): ChannelLike | null {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  } catch {
    return null;
  }
}

export class LeaderboardStore {
  private storage: StorageLike;
  private channel: ChannelLike | null;
  private events: LeaderboardOptions['events'];
  private now: () => number;
  private listeners = new Set<(e: LeaderboardEvent) => void>();
  private state: LeaderboardState;
  private counter = 0;

  constructor(opts: LeaderboardOptions = {}) {
    this.storage = opts.storage ?? defaultStorage();
    this.channel = opts.channel !== undefined ? opts.channel : defaultChannel();
    this.events = opts.events !== undefined ? opts.events : typeof window !== 'undefined' ? window : null;
    this.now = opts.now ?? Date.now;
    const existing = parseState(this.read());
    this.state = existing ?? seedState(this.now());
    if (!existing) this.write(this.state);
    if (this.channel) this.channel.onmessage = (ev) => this.receive(ev.data as LeaderboardEvent);
    this.events?.addEventListener('storage', this.onStorage);
  }

  private read(): string | null {
    try {
      return this.storage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private write(s: LeaderboardState) {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      /* quota or privacy mode: keep in memory */
    }
  }

  private onStorage = (ev: Event) => {
    const e = ev as StorageEvent;
    if (e.key !== STORAGE_KEY) return;
    const next = parseState(e.newValue);
    if (!next) return;
    this.receive(this.diff(next));
  };

  private diff(next: LeaderboardState): LeaderboardEvent {
    if (next.entries.length === 0 && next.runs === 0) return { type: 'clear', state: next };
    if (next.lastId && next.lastId !== this.state.lastId) {
      const entry = next.entries.find((x) => x.id === next.lastId);
      if (entry) return { type: 'add', entry, record: next.entries[0]?.id === entry.id, state: next };
    }
    return { type: 'sync', state: next };
  }

  private receive(ev: LeaderboardEvent) {
    if (!ev || !ev.state) return;
    const next = parseState(JSON.stringify(ev.state));
    if (!next) return;
    // De-duplicate when both BroadcastChannel and storage events arrive.
    if (JSON.stringify(next) === JSON.stringify(this.state)) return;
    this.state = next;
    this.emit({ ...ev, state: next } as LeaderboardEvent);
  }

  private emit(ev: LeaderboardEvent) {
    for (const l of this.listeners) l(ev);
  }

  private commit(ev: LeaderboardEvent) {
    this.state = ev.state;
    this.write(ev.state);
    try {
      this.channel?.postMessage(ev);
    } catch {
      /* channel closed */
    }
    this.emit(ev);
  }

  getState(): LeaderboardState {
    return this.state;
  }

  top(n = 10): LeaderboardEntry[] {
    return this.state.entries.slice(0, n);
  }

  rankOf(id: string): number {
    return this.state.entries.findIndex((e) => e.id === id) + 1;
  }

  add(handle: string, score: number, rating: CoachRating): LeaderboardEntry {
    // Re-read so concurrent tabs don't overwrite each other.
    const current = parseState(this.read()) ?? this.state;
    const at = this.now();
    const entry: LeaderboardEntry = {
      id: at.toString(36) + '-' + (this.counter++).toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      handle: sanitizeHandle(handle) || randomCallsign(),
      score: Math.max(0, Math.round(score)),
      rating,
      at,
    };
    const entries = sortEntries([...current.entries, entry]).slice(0, MAX_ENTRIES);
    const state: LeaderboardState = { version: 1, entries, runs: current.runs + 1, lastId: entry.id };
    this.commit({ type: 'add', entry, record: entries[0]?.id === entry.id, state });
    return entry;
  }

  clear() {
    this.commit({ type: 'clear', state: { version: 1, entries: [], runs: 0, lastId: null } });
  }

  reseed() {
    this.commit({ type: 'sync', state: seedState(this.now()) });
  }

  subscribe(fn: (e: LeaderboardEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  dispose() {
    this.listeners.clear();
    this.events?.removeEventListener('storage', this.onStorage);
    this.channel?.close();
  }
}

let shared: LeaderboardStore | null = null;
export function leaderboard(): LeaderboardStore {
  return (shared ??= new LeaderboardStore());
}
