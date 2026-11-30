// nas100-leads-exec: eight auto-6 NAS100 leads (market entry) as exact orders on mid candles (no tick read), read through the
// engine's own simulate4 (its onTrade callback), so the orders are the engine's by construction.   node orders.mjs
import { loadSet6, simulate4 } from '../auto-researcher/engine.mjs';
export const FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 21) / 1000;
// frozen genomes: the auto-6 leads (worker files of 30 Nov 2026), the best entry of each group, ranked by the check half's t;
// groups already priced at the broker (n1's M1 engulf family, n2, q1-q3, f1 / f2) are left out
export const RULES = [
  { id: 'L1', primary: true, group: 'nas100|1m|egr48|1wef48|mkt|atr|short|none|3|3', name: 'M1 return to an engulf zone (48 candles) inside a weekly failed zone, sells, quiet ATR, stop 3 ATR, 3R, 48 candles',
    g: { mk: 'nas100', trig: [{ kind: 'egr', life: 48 }], side: 'short', hours: null, dows: null, trend: 'none', vol: 'low', volP: 0.3, stop: 3, rr: 3, hold: 48, tf: '1m', ctx: { tf: '1w', kind: 'ef', life: 48 }, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L2', group: 'nas100|1m|eg|1wef48|mkt|atr|short|none|3|0.5', name: 'M1 engulf inside a weekly failed zone, sells, 01-07 UTC Wed-Fri, stop 3 ATR, 0.5R, 96 candles',
    g: { mk: 'nas100', trig: [{ kind: 'eg', follow: true }], side: 'short', hours: [1, 7], dows: [3, 4, 5], trend: 'none', vol: 'none', volP: 0.5, stop: 3, rr: 0.5, hold: 96, tf: '1m', ctx: { tf: '1w', kind: 'ef', life: 48 }, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L3', group: 'nas100|1m|choch3+|noctx|mkt|atr|both|none|0.75|4', name: 'M1 CHoCH (3 a side) followed, 04-06 UTC, quiet ATR, stop 0.75 ATR, 4R, 96 candles',
    g: { mk: 'nas100', trig: [{ kind: 'choch', P: 3, follow: true }], side: 'both', hours: [4, 6], dows: null, trend: 'none', vol: 'low', volP: 0.3, stop: 0.75, rr: 4, hold: 96, tf: '1m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L4', group: 'nas100|1m|choch3+|noctx|mkt|atr|long|none|1|0', name: 'M1 CHoCH (3 a side) followed, buys, Mon-Wed, stop 1 ATR, no target, 48 candles',
    g: { mk: 'nas100', trig: [{ kind: 'choch', P: 3, follow: true }], side: 'long', hours: null, dows: [1, 2, 3], trend: 'none', vol: 'none', volP: 0.7, stop: 1, rr: 0, hold: 48, tf: '1m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L5', group: 'nas100|1m|egr12|30mef48|mkt|atr|both|none|2|0', name: 'M1 return to an engulf zone (12 candles) inside an M30 failed zone, quiet ATR, stop 2 ATR, no target, 48 candles',
    g: { mk: 'nas100', trig: [{ kind: 'egr', life: 12 }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'low', volP: 0.3, stop: 2, rr: 0, hold: 48, tf: '1m', ctx: { tf: '30m', kind: 'ef', life: 48 }, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L6', group: 'nas100|5m|efr48|noctx|mkt|atr|both|with|1.5|1.5', name: 'M5 return to a failed engulf zone (48 candles), 01-09 UTC Mon-Wed, with the trend, quiet ATR, stop 1.5 ATR, 1.5R, 96 candles',
    g: { mk: 'nas100', trig: [{ kind: 'efr', life: 48 }], side: 'both', hours: [1, 9], dows: [1, 2, 3], trend: 'with', vol: 'low', volP: 0.3, stop: 1.5, rr: 1.5, hold: 96, tf: '5m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L7', group: 'nas100|15m|choch5+|noctx|mkt|atr|both|with|3|0', name: 'M15 CHoCH (5 a side) followed, with the trend, quiet ATR, stop 3 ATR, no target, 48 candles',
    g: { mk: 'nas100', trig: [{ kind: 'choch', P: 5, follow: true }], side: 'both', hours: null, dows: null, trend: 'with', vol: 'low', volP: 0.7, stop: 3, rr: 0, hold: 48, tf: '15m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'L8', group: 'nas100|5m|bo2any|30mef12|mkt|atr|both|none|1|6', name: 'M5 break of the last 2-a-side swing inside an M30 failed zone, stop 1 ATR, 6R, 48 candles',
    g: { mk: 'nas100', trig: [{ kind: 'bo', P: 2, bo: 'any' }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1, rr: 6, hold: 48, tf: '5m', ctx: { tf: '30m', kind: 'ef', life: 12 }, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
];
export const CAP = 600, SEED = 20261130;   // at most 600 orders a rule go to the broker's ticks (a seeded sample beyond that)
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
export function ordersOf(set, g) {
  const D = set[g.tf]; D.cost = 0; D.costRel = 0; const lo = idxOf(D, FROM), hi = idxOf(D, TO), out = [];
  const e = simulate4(set, g, lo, hi, false, (x) => out.push({ ts: D.t[x.fi], side: x.side, fillM: x.fill, D: x.dist, rr: g.rr,
    deadEnd: D.t[Math.min(x.fi + g.hold, D.n - 1)] + D.sec, cut: x.fi + g.hold > D.n - 1, midR: +x.R.toFixed(4), timeExit: x.timeExit }));
  return { out, engine: { n: e.n, mean: e.n ? +(e.sum / e.n).toFixed(4) : null } };
}
export function sample(list) { if (list.length <= CAP) return list; let a = SEED >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const v = [...list]; for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v.slice(0, CAP).sort((x, y) => x.ts - y.ts); }
export async function build() {
  const set = await loadSet6('nas100', process.env.EDGE_CACHE || '/tmp/nq-cache', true), all = [], gate = {};
  for (const L of RULES) { const { out, engine } = ordersOf(set, L.g), kept = out.filter((x) => !x.cut), s = sample(kept);
    gate[L.id] = { orders: out.length, engine, cut: out.length - kept.length, sampled: s.length, sampleMid: +(s.reduce((a, x) => a + x.midR, 0) / s.length).toFixed(4), sells: s.filter((x) => x.side < 0).length };
    s.forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(4, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length); }
