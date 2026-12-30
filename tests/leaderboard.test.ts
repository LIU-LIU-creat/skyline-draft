import { describe, expect, it } from 'vitest';
import {
  LeaderboardStore, MAX_ENTRIES, STORAGE_KEY, parseState, resolveHandle, sanitizeHandle, sessionStats,
  type ChannelLike, type LeaderboardEvent, type StorageLike,
} from '../src/game/logic/leaderboard';

function memStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

function bus() {
  const members: ChannelLike[] = [];
  return () => {
    const ch: ChannelLike = {
      onmessage: null,
      postMessage: (msg) => members.filter((o) => o !== ch).forEach((o) => o.onmessage?.({ data: structuredClone(msg) } as MessageEvent)),
      close: () => void members.splice(members.indexOf(ch), 1),
    };
    members.push(ch);
    return ch;
  };
}

const make = (storage = memStorage(), channel: ChannelLike | null = null, events: EventTarget | null = null) =>
  new LeaderboardStore({ storage, channel, events, now: () => 1_000_000 });

describe('leaderboard', () => {
  it('seeds demo scores on first launch and persists them', () => {
    const st = memStorage();
    const s = make(st);
    expect(s.top(10)).toHaveLength(10);
    expect(s.top(10).every((e) => e.demo)).toBe(true);
    expect(parseState(st.data.get(STORAGE_KEY)!)).not.toBeNull();
  });

  it('inserts runs in score order and reloads from storage', () => {
    const st = memStorage();
    const s = make(st);
    const e = s.add('tester', 99999, 'S+');
    expect(e.handle).toBe('TESTER');
    expect(s.rankOf(e.id)).toBe(1);
    const again = make(st);
    expect(again.top(1)[0].id).toBe(e.id);
    expect(sessionStats(again.getState())).toEqual({ runs: 11, bestRating: 'S+', bestScore: 99999 });
  });

  it('stays empty after clearing, even across reloads', () => {
    const st = memStorage();
    make(st).clear();
    const s = make(st);
    expect(s.top()).toEqual([]);
    expect(sessionStats(s.getState()).bestRating).toBeNull();
  });

  it('broadcasts new runs to other tabs', () => {
    const st = memStorage();
    const join = bus();
    const game = make(st, join());
    const board = make(st, join());
    const seen: LeaderboardEvent[] = [];
    board.subscribe((e) => seen.push(e));
    const e = game.add('NOVA', 50000, 'S+');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ type: 'add', record: true });
    expect(board.top(1)[0].id).toBe(e.id);
    game.clear();
    expect(board.top()).toEqual([]);
  });

  it('falls back to storage events and de-duplicates', () => {
    const st = memStorage();
    const target = new EventTarget();
    const join = bus();
    const game = make(st, join());
    const board = make(st, join(), target);
    const seen: LeaderboardEvent[] = [];
    board.subscribe((e) => seen.push(e));
    game.add('ECHO', 20000, 'S+');
    const fire = () => target.dispatchEvent(Object.assign(new Event('storage'), { key: STORAGE_KEY, newValue: st.getItem(STORAGE_KEY) }));
    fire();
    expect(seen).toHaveLength(1);

    const solo = make(st);
    solo.add('SOLO', 30000, 'S+');
    fire();
    expect(seen).toHaveLength(2);
    expect(seen[1]).toMatchObject({ type: 'add', entry: { handle: 'SOLO' } });
  });

  it('caps stored entries', () => {
    const s = make();
    for (let i = 0; i < MAX_ENTRIES + 5; i++) s.add('P' + (100 + i), i, 'C');
    expect(s.getState().entries).toHaveLength(MAX_ENTRIES);
  });

  it('ignores corrupt storage', () => {
    expect(parseState('{nope')).toBeNull();
    expect(parseState('{"version":2,"entries":[]}')).toBeNull();
  });

  it('validates handles', () => {
    expect(sanitizeHandle('ab c!defghijkl')).toBe('ABCDEFGHIJ');
    expect(resolveHandle('', () => 0.042)).toBe('SKY-042');
    expect(resolveHandle('ab')).toBeNull();
    expect(resolveHandle('abc')).toBe('ABC');
  });
});

describe('leaderboard hardening', () => {
  it('sanitizes handles and values loaded from storage', () => {
    const st = memStorage();
    st.data.set(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        runs: 2,
        lastId: 'x',
        entries: [
          { id: 'x', handle: '<img src=x onerror=alert(1)>', score: -40.6, rating: 'B', at: 'soon' },
          { id: 'y', handle: '<<<>>>', score: 10, rating: 'C', at: 5 },
        ],
      }),
    );
    const s = make(st);
    const entries = s.getState().entries;
    expect(entries.map((e) => e.handle)).toEqual(['SKY-000', 'IMGSRCXONE']);
    expect(entries.every((e) => /^[A-Z0-9_-]{1,10}$/.test(e.handle))).toBe(true);
    expect(entries.find((e) => e.id === 'x')).toMatchObject({ score: 0, at: 0 });
  });

  it('sanitizes handles received over the broadcast channel', () => {
    const st = memStorage();
    const join = bus();
    const board = make(st, join());
    const other = join();
    const state = { version: 1, runs: 1, lastId: 'z', entries: [{ id: 'z', handle: '<b>nova</b>', score: 100, rating: 'C', at: 1 }] };
    other.postMessage({ type: 'add', entry: state.entries[0], record: false, state });
    expect(board.top(1)[0].handle).toBe('BNOVAB');
  });

  it('keeps saved scores readable when storage writes fail (quota exceeded)', () => {
    const data = new Map<string, string>([
      [STORAGE_KEY, JSON.stringify({ version: 1, runs: 1, lastId: null, entries: [{ id: 'q', handle: 'QUOTA', score: 7000, rating: 'B', at: 1 }] })],
    ]);
    const full: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };
    const globals = globalThis as { localStorage?: unknown };
    const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { value: full, configurable: true });
    try {
      const s = new LeaderboardStore({ channel: null, events: null });
      expect(s.top(1)[0].handle).toBe('QUOTA');
      s.add('NEWONE', 9000, 'A');
      expect(s.top(1)[0].handle).toBe('NEWONE');
    } finally {
      if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
      else delete globals.localStorage;
    }
  });
});
