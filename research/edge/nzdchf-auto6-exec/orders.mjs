// nzdchf-auto6-exec: the auto-researcher's strongest NZD/USD and USD/CHF market-entry results (auto-6) as exact orders on mid candles (no tick read).
// Owner, 28 Nov 2026: only 2025 onwards. Candles are loaded as the engine loads them; no order before 2025-01-01.   node orders.mjs
import { loadSet6, atr, sig, atrPct, simulate4 } from '../auto-researcher/engine.mjs';
export const FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 21) / 1000;
export const COSTS = { nzdusd: 0.00007, usdchf: 0.00007 };   // the engine's own round trip (edgekit COSTS)
export const SYMS = { nzdusd: 'NZDUSD', usdchf: 'USDCHF' };
// frozen genomes: per market, the market-entry group with the highest 2025-now t in the auto-6 worker files (29 Nov 2026), its best entry
export const RULES = [
  { id: 'n1', group: 'nzdusd|1h|egr96|noctx|mkt|atr|both|none|1.5|2', primary: true, found: 'worker-4',
    name: 'NZD/USD H1 return to an engulf zone (96 candles), Mon-Wed, stop 1.5 ATR, 2R, out after 8 candles',
    g: { mk: 'nzdusd', trig: [{ kind: 'egr', life: 96 }], side: 'both', hours: null, dows: [1, 2, 3], trend: 'none', vol: 'none', volP: 0.7, stop: 1.5, rr: 2, hold: 8, tf: '1h', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
  { id: 'c1', group: 'usdchf|1h|eg|noctx|mkt|atr|both|none|3|3', found: 'worker-3-2',
    name: 'USD/CHF H1 engulf followed, entry 08-14 UTC, stop 3 ATR, 3R, out after 8 candles',
    g: { mk: 'usdchf', trig: [{ kind: 'eg', follow: true }], side: 'both', hours: [8, 14], dows: null, trend: 'none', vol: 'none', volP: 0.3, stop: 3, rr: 3, hold: 8, tf: '1h', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } },
];
const passes = (D, g, i) => {
  if (g.hours) { const h = D.hour[i + 1], [a, b] = g.hours; if (a <= b ? !(h >= a && h < b) : !(h >= a || h < b)) return false; }
  if (g.dows && !g.dows.includes(D.dow[i + 1])) return false;
  if (g.vol !== 'none') { const p = atrPct(D)[i]; if (!(p === p)) return false; if (g.vol === 'low' ? !(p <= g.volP) : !(p >= 1 - g.volP)) return false; }
  return true; };
const ma200 = (D) => { const o = new Float64Array(D.n).fill(NaN); let s = 0; for (let i = 0; i < D.n; i++) { s += D.c[i]; if (i >= 200) s -= D.c[i - 200]; if (i >= 199) o[i] = s / 200; } return o; };
// the engine's simulate4(), order by order, on [lo, hi) (market entry, ATR stop, the engine's cost and its cost skip)
export function orders(set, g, lo, hi, COST) {
  const D = set[g.tf], a = atr(D), M = g.trend === 'none' ? null : ma200(D), out = []; let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    let s = 0; for (const tr of g.trig) { const q = sig(D, tr, i); if (q === 0 || (s !== 0 && q !== s)) { s = 0; break; } s = q; } if (s === 0) continue;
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
    out.push({ ts: D.t[fi], side: s, fillM: fill, D: dist, rr: g.rr, deadEnd: D.t[Math.min(fi + g.hold, D.n - 1)] + (D.sec || 3600), cut: fi + g.hold > D.n - 1, midR: +(((ex - fill) * s - COST) / dist).toFixed(4), timeExit });
  }
  return out;
}
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
export async function build() {
  const all = [], gate = {}, sets = {};
  for (const L of RULES) { const mk = L.g.mk, COST = COSTS[mk]; sets[mk] ||= await loadSet6(mk, process.env.EDGE_CACHE || '/tmp/nc-cache', false);
    const set = sets[mk], D = set[L.g.tf]; D.cost = COST; D.costRel = 0; const lo = idxOf(D, FROM), hi = idxOf(D, TO), o = orders(set, L.g, lo, hi, COST), e = simulate4(set, L.g, lo, hi);
    gate[L.id] = { orders: o.length, mean: +(o.reduce((s, x) => s + x.midR, 0) / o.length).toFixed(4), engineN: e.n, engineMean: +(e.sum / e.n).toFixed(4), timeExits: o.filter((x) => x.timeExit).length, cut: o.filter((x) => x.cut).length, sells: o.filter((x) => x.side < 0).length };
    o.filter((x) => !x.cut).forEach((x, k) => all.push({ ...x, lead: L.id, mk, sym: SYMS[mk], id: `${L.id}-${String(k).padStart(5, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate), r.all.length);
  for (const L of RULES) { const v = r.all.filter((x) => x.lead === L.id); const Ds = v.map((x) => x.D).sort((a, b) => a - b); console.log(L.id, v.length, 'median D', Ds[v.length >> 1].toFixed(5), 'p10', Ds[Math.floor(v.length * 0.1)].toFixed(5)); } }
