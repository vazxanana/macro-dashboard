// eurjpy-xag-auto6-exec: the auto-researcher's two strongest EUR/JPY market-entry results (auto-6) as exact orders on mid candles
// (no tick read). Silver has no auto-6 result in the worker files (29 Nov 2026). Owner, 28 Nov 2026: only 2025 onwards. Candles are
// loaded as the engine loads them (warm-up of the ATR, its 500-bar rank, the 200-candle average); no order before 2025-01-01.
//   node orders.mjs
import { loadSet6, atr, sig, atrPct, simulate4 } from '../auto-researcher/engine.mjs';
export const FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 21) / 1000, COST = 0.010;
// frozen genomes: per group, the entry with the highest 2025-now t in the auto-6 worker files (29 Nov 2026)
export const RULES = [
  { id: 'e1', group: 'eurjpy|30m|eg|noctx|mkt|atr|both|against|3|1', primary: true, found: 'worker-6-6',
    name: 'M30 engulf against the 200-candle average, entry 09-17 UTC, stop 3 ATR, 1R, out after 48 candles',
    g: { mk: 'eurjpy', trig: [{ kind: 'eg', follow: true }], side: 'both', hours: [9, 17], dows: null, trend: 'against', vol: 'none', volP: 0.3, stop: 3, rr: 1, hold: 48, tf: '30m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'e2', group: 'eurjpy|5m|choch5-|noctx|mkt|atr|long|none|1.5|6', found: 'worker-4-5',
    name: 'M5 CHoCH (5 a side) faded, buys only, ATR in its top 30 %, stop 1.5 ATR, 6R, out after 96 candles',
    g: { mk: 'eurjpy', trig: [{ kind: 'choch', P: 5, follow: false }], side: 'long', hours: null, dows: null, trend: 'none', vol: 'high', volP: 0.3, stop: 1.5, rr: 6, hold: 96, tf: '5m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
];
const passes = (D, g, i) => {
  if (g.hours) { const h = D.hour[i + 1], [a, b] = g.hours; if (a <= b ? !(h >= a && h < b) : !(h >= a || h < b)) return false; }
  if (g.dows && !g.dows.includes(D.dow[i + 1])) return false;
  if (g.vol !== 'none') { const p = atrPct(D)[i]; if (!(p === p)) return false; if (g.vol === 'low' ? !(p <= g.volP) : !(p >= 1 - g.volP)) return false; }
  return true; };
const ma200 = (D) => { const o = new Float64Array(D.n).fill(NaN); let s = 0; for (let i = 0; i < D.n; i++) { s += D.c[i]; if (i >= 200) s -= D.c[i - 200]; if (i >= 199) o[i] = s / 200; } return o; };
// the engine's simulate4(), order by order, on [lo, hi) (market entry, ATR stop, the engine's EUR/JPY cost and its cost skip)
export function orders(set, g, lo, hi) {
  const D = set[g.tf], a = atr(D), M = g.trend === 'none' ? null : ma200(D), out = [], sec = D.sec || (D.t[1] - D.t[0]); let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    let s = 0; for (const tr of g.trig) { const q = sig(D, tr, i); if (q === 0 || (s !== 0 && q !== s)) { s = 0; break; } s = q; } if (s === 0) continue;
    if (g.side === 'long' && s < 0 || g.side === 'short' && s > 0) continue;
    if (M) { const m = M[i]; if (!(m === m)) continue; const up = D.c[i] > m ? 1 : -1; if (g.trend === 'with' ? up !== s : up === s) continue; }
    if (!passes(D, g, i)) continue;
    const fi = i + 1, fill = D.o[fi], dist = g.stop * A, stop = fill - s * dist;
    if (!(dist > 0) || COST / dist > 0.5) { free = fi + 1; continue; }
    const tgt = fill + s * g.rr * dist; let ex = null, j = fi;
    if (s > 0 ? D.l[fi] <= stop : D.h[fi] >= stop) ex = stop;
    else for (j = fi + 1; j <= fi + g.hold && j < D.n; j++) {
      if (s > 0 ? D.o[j] <= stop : D.o[j] >= stop) { ex = D.o[j]; break; }
      if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; }
      if (s > 0 ? D.h[j] >= tgt : D.l[j] <= tgt) { ex = tgt; break; } }
    const timeExit = ex == null; if (timeExit) { j = Math.min(fi + g.hold, D.n - 1); ex = D.c[j]; }
    free = Math.min(j, D.n - 1) + 1;
    out.push({ ts: D.t[fi], side: s, fillM: fill, D: dist, rr: g.rr, deadEnd: D.t[Math.min(fi + g.hold, D.n - 1)] + sec, cut: fi + g.hold > D.n - 1, midR: +(((ex - fill) * s - COST) / dist).toFixed(4), timeExit });
  }
  return out;
}
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
export async function build() {
  const set = await loadSet6('eurjpy', process.env.EDGE_CACHE || '/tmp/ej6-cache', false), all = [], gate = {};
  for (const L of RULES) { const D = set[L.g.tf]; D.cost = COST; D.costRel = 0; const lo = idxOf(D, FROM), hi = idxOf(D, TO), o = orders(set, L.g, lo, hi), e = simulate4(set, L.g, lo, hi);
    gate[L.id] = { orders: o.length, mean: +(o.reduce((s, x) => s + x.midR, 0) / o.length).toFixed(4), engineN: e.n, engineMean: +(e.sum / e.n).toFixed(4), timeExits: o.filter((x) => x.timeExit).length, cut: o.filter((x) => x.cut).length, sells: o.filter((x) => x.side < 0).length,
      first: new Date(D.t[0] * 1000).toISOString(), last: new Date(D.t[D.n - 1] * 1000).toISOString() };
    o.filter((x) => !x.cut).forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(5, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length);
  for (const L of RULES) { const v = r.all.filter((x) => x.lead === L.id); const Ds = v.map((x) => x.D).sort((a, b) => a - b); console.log(L.id, v.length, 'median D', Ds[v.length >> 1].toFixed(3), 'p10', Ds[Math.floor(v.length * 0.1)].toFixed(3)); } }
