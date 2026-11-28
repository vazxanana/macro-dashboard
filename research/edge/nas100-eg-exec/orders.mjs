// nas100-eg-exec: the auto-researcher's strongest NAS100 engulf results (auto-3) as exact orders on mid candles (no tick read).
// Owner, 28 Nov 2026: only 2025 onwards. Candles are read from 2024-12-01 (warm-up of the ATR, its 500-bar rank and the zones);
// no order is taken before 2025-01-01.   node orders.mjs
import * as K from '../_lib/edgekit.mjs';
import { toArrays, prep, atr, sig, atrPct, simulate } from '../auto-researcher/engine.mjs';
export const WARM = '2024-12-01', FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 21) / 1000;
// frozen genomes: the highest ALL.t entry of each group in the auto-3 worker files (version 'auto-3', 28 Nov 2026)
export const RULES = [
  { id: 'e1', group: 'nas100|eg|long|none|1.5|1', primary: true, name: 'H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 1R',
    g: { mk: 'nas100', trig: [{ kind: 'eg', follow: true }], side: 'long', hours: [17, 20], dows: null, trend: 'none', vol: 'high', volP: 0.5, stop: 1.5, rr: 1, hold: 48 } },
  { id: 'e2', group: 'nas100|eg|long|none|1.5|2', name: 'H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 2R',
    g: { mk: 'nas100', trig: [{ kind: 'eg', follow: true }], side: 'long', hours: [17, 20], dows: null, trend: 'none', vol: 'high', volP: 0.5, stop: 1.5, rr: 2, hold: 24 } },
  { id: 'e3', group: 'nas100|efr96|long|none|3|0.5', name: 'Return to a failed H1 engulf zone (96 h), 16-24 UTC, 3 ATR stop, 0.5R',
    g: { mk: 'nas100', trig: [{ kind: 'efr', life: 96 }], side: 'long', hours: [16, 0], dows: null, trend: 'none', vol: 'none', volP: 0.3, stop: 3, rr: 0.5, hold: 12 } },
];
const passes = (D, g, i) => {
  if (g.hours) { const h = D.hour[i + 1], [a, b] = g.hours; if (a <= b ? !(h >= a && h < b) : !(h >= a || h < b)) return false; }
  if (g.dows && !g.dows.includes(D.dow[i + 1])) return false;
  if (g.vol !== 'none') { const p = atrPct(D)[i]; if (!(p === p)) return false; if (g.vol === 'low' ? !(p <= g.volP) : !(p >= 1 - g.volP)) return false; }
  return true; };
// the engine's simulate(), order by order, on [lo, hi) (bar indexes), cost 0 as the search ran (trend 'none' for all three)
export function orders(D, g, lo, hi) {
  const a = atr(D), out = []; let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    let s = 0; for (const tr of g.trig) { const q = sig(D, tr, i); if (q === 0 || (s !== 0 && q !== s)) { s = 0; break; } s = q; } if (s === 0) continue;
    if (g.side === 'long' && s < 0 || g.side === 'short' && s > 0) continue;
    if (!passes(D, g, i)) continue;
    const entry = D.o[i + 1], dist = g.stop * A; if (!(dist > 0)) continue;
    const stop = entry - s * dist, tgt = entry + s * g.rr * dist;
    let ex = null, j = i + 1;
    for (; j <= i + g.hold && j < D.n; j++) { const o = j === i + 1 ? entry : D.o[j];
      if (s > 0 ? o <= stop : o >= stop) { ex = o; break; }
      if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; }
      if (s > 0 ? D.h[j] >= tgt : D.l[j] <= tgt) { ex = tgt; break; } }
    const timeExit = ex == null; if (timeExit) { j = Math.min(i + g.hold, D.n - 1); ex = D.c[j]; }
    free = j + 1;
    out.push({ ts: D.t[i + 1], side: s, fillM: entry, D: dist, rr: g.rr, deadEnd: D.t[Math.min(i + g.hold, D.n - 1)] + 3600, cut: i + g.hold > D.n - 1, midR: +(((ex - entry) * s) / dist).toFixed(4), timeExit });
  }
  return out;
}
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
// H1 from the 5-minute cache the engine's way (closed candles, at least 10 five-minute candles an hour), from WARM only
export function loadH1() {
  const five = K.load('nas100', '5m', { from: WARM });
  const D = prep(toArrays(K.resample(five, 3600).filter((b) => b.n >= 10).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))), 'nas100');
  D.cost = 0; D.costRel = 0; return D;
}
export function build() {
  const D = loadH1(), lo = idxOf(D, FROM), hi = idxOf(D, TO), all = [], gate = {};
  for (const L of RULES) { const o = orders(D, L.g, lo, hi), e = simulate(D, L.g, lo, hi);
    gate[L.id] = { orders: o.length, mean: +(o.reduce((s, x) => s + x.midR, 0) / o.length).toFixed(4), engineN: e.n, engineMean: +(e.sum / e.n).toFixed(4), timeExits: o.filter((x) => x.timeExit).length, cut: o.filter((x) => x.cut).length };
    o.filter((x) => !x.cut).forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(3, '0')}` })); }
  return { all, gate, first: D.t[0], last: D.t[D.n - 1] };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length, new Date(r.first * 1000).toISOString(), new Date(r.last * 1000).toISOString());
  const sd = (v) => { const m = v.reduce((s, x) => s + x, 0) / v.length; return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)); };
  for (const L of RULES) { const v = r.all.filter((x) => x.lead === L.id); console.log(L.id, v.length, 'sd', sd(v.map((x) => x.midR)).toFixed(2), 'median D', v.map((x) => x.D).sort((a, b) => a - b)[v.length >> 1].toFixed(1), 'first', new Date(v[0].ts * 1000).toISOString()); } }
