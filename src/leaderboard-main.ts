import './leaderboard.css';
import { leaderboard, sessionStats, type LeaderboardEvent } from './game/logic/leaderboard';

const $ = (id: string) => document.getElementById(id)!;
const store = leaderboard();
const rows = $('rows');
const banner = $('banner');
const fmt = (n: number) => n.toLocaleString('en-US');
let highlight: string | null = null;
let bannerTimer: number | undefined;

const ratingClass = (r: string) => 'r-' + r.replace('+', 'p');

function render() {
  const state = store.getState();
  const stats = sessionStats(state);
  $('runs').textContent = fmt(stats.runs);
  $('best-rating').textContent = stats.bestRating ?? '-';
  $('best-score').textContent = fmt(stats.bestScore);
  rows.replaceChildren();
  const top = store.top(10);
  if (!top.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'The board is open. Be the first coach!';
    rows.append(li);
    return;
  }
  top.forEach((e, i) => {
    const li = document.createElement('li');
    li.className = 'row' + (i < 3 ? ' podium p' + (i + 1) : '') + (e.id === highlight ? ' fresh' : '');
    const cells: [string, string][] = [
      ['rank', String(i + 1)],
      ['handle', e.handle],
      ['rating ' + ratingClass(e.rating), e.rating],
      ['num score', fmt(e.score)],
    ];
    for (const [cls, val] of cells) {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = val;
      li.append(s);
    }
    rows.append(li);
  });
}

function announce(ev: LeaderboardEvent) {
  if (ev.type === 'add') {
    highlight = ev.entry.id;
    const rank = store.rankOf(ev.entry.id);
    banner.textContent = (ev.record ? 'NEW RECORD! ' : 'JUST FINISHED · ') + ev.entry.handle + ' · ' + fmt(ev.entry.score) + (rank ? ' · #' + rank : '');
    banner.className = 'banner show' + (ev.record ? ' record' : '');
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => {
      banner.className = 'banner';
      highlight = null;
      render();
    }, 8000);
  } else if (ev.type === 'clear') {
    highlight = null;
    banner.className = 'banner';
  }
  render();
}

store.subscribe(announce);
render();

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyF') {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }
  if (e.code === 'KeyC' && e.shiftKey && window.confirm('Clear the local leaderboard? This removes every saved score.')) store.clear();
});
