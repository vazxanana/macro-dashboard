// gold-bos-london-exec: the M30 BOS pullback in London hours (gold-recent-search, key 30m|bo2bos|noctx|none|lim|atr3|rr2|7-12)
// as exact orders on the cleaned mid candles of gold-robust-search (no tick read). Every LIMIT order the engine places from
// 2025-01-01, filled on the mid candles or not, in the engine's own order (its `free` rule: a filled trade blocks to its exit,
// an unfilled limit to its expiry).   node orders.mjs <cache dir> <extra file>
import fs from 'node:fs'; import path from 'node:path';
import { atr, sig, simulate4 } from '../auto-researcher/engine.mjs';
import { load, setOf, trades } from '../gold-robust-search/search.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const KEY = '30m|bo2bos|noctx|none|lim|atr3|rr2|7-12', FROM = Date.UTC(2025, 0, 1) / 1000, COST = 0.30;
// the rule's exact g, read from gold-recent-search/result.json
export const G = JSON.parse(fs.readFileSync(path.join(HERE, '../gold-recent-search/result.json'), 'utf8')).finalists.find((f) => f.key === KEY).g;
const hourOk = (D, g, i) => { const h = D.hour[i + 1], [a, b] = g.hours; return a <= b ? h >= a && h < b : h >= a || h < b; };
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };

// simulate4() order by order on [lo, D.n), unfilled limits kept. Per order: the signal candle i, the moment the limit is placed
// (tPlace = open of i + 1), its mid level L, the risk D = stop x ATR (fixed: the stop is D from the fill), its expiry (end of
// candle i + wait), and the mid result (null when the limit never fills on the mid candles).
export function orders(set, g = G, lo) {
  const D = set[g.tf], a = atr(D), sec = D.sec, out = [], hi = D.n; let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    let s = 0; for (const tr of g.trig) { const q = sig(D, tr, i); if (q === 0 || (s !== 0 && q !== s)) { s = 0; break; } s = q; } if (s === 0) continue;
    if (g.hours && !hourOk(D, g, i)) continue;
    const L = D.c[i] - s * g.entry.k * A, dist = g.stop * A, cut = i + g.entry.wait + g.hold > D.n - 1;
    const o = { i, tPlace: D.t[i + 1], side: s, L, D: dist, atr: A, rr: g.rr, close: D.c[i], open1: D.o[i + 1], expiry: D.t[Math.min(i + g.entry.wait, D.n - 1)] + sec, cut, mid: null };
    let fi = -1, fill = null;
    for (let j = i + 1; j <= i + g.entry.wait && j < hi; j++) { if (s > 0 ? D.o[j] <= L : D.o[j] >= L) { fi = j; fill = D.o[j]; break; } if (s > 0 ? D.l[j] <= L : D.h[j] >= L) { fi = j; fill = L; break; } }
    if (fi < 0) { free = i + 1 + g.entry.wait; out.push(o); continue; }
    const stop = fill - s * dist;
    if (!(dist > 0) || COST / dist > 0.5) { free = fi + 1; o.costSkip = true; out.push(o); continue; }
    const tgt = fill + s * g.rr * dist; let ex = null, j = fi;
    if (s > 0 ? D.l[fi] <= stop : D.h[fi] >= stop) ex = stop;
    else for (j = fi + 1; j <= fi + g.hold && j < D.n; j++) {
      if (s > 0 ? D.o[j] <= stop : D.o[j] >= stop) { ex = D.o[j]; break; }
      if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; }
      if (s > 0 ? D.h[j] >= tgt : D.l[j] <= tgt) { ex = tgt; break; } }
    const timeExit = ex == null; if (timeExit) { j = Math.min(fi + g.hold, D.n - 1); ex = D.c[j]; }
    free = Math.min(j, D.n - 1) + 1;
    o.mid = { fi, ts: D.t[fi], fill, ex, exitAt: D.t[Math.min(j, D.n - 1)] + sec, R: ((ex - fill) * s - COST) / dist, timeExit };
    out.push(o);
  }
  return out;
}

// the gate: the filled orders must be exactly the engine's simulate4 trades (and gold-recent-search's trades()) on 2025-01-01..end
export function build(dir, extra) {
  const set = setOf(load(dir, Infinity, extra)), D = set[G.tf]; D.cost = COST; D.costRel = 0;
  const lo = idxOf(D, FROM), all = orders(set, G, lo).filter((o) => o.tPlace >= FROM);
  const e = simulate4(set, G, lo, D.n), filled = all.filter((o) => o.mid), T = trades(set, G, FROM, D.t[D.n - 1] + 1);
  const gate = { orders: all.length, cut: all.filter((o) => o.cut).length, midFilled: filled.length, midMean: +(filled.reduce((s, o) => s + o.mid.R, 0) / filled.length).toFixed(4),
    engineN: e.n, engineMean: +(e.sum / e.n).toFixed(4), searchN: T.length, sells: all.filter((o) => o.side < 0).length,
    first: new Date(D.t[0] * 1000).toISOString(), last: new Date(D.t[D.n - 1] * 1000).toISOString() };
  all.forEach((o, k) => { o.id = `b${String(k).padStart(4, '0')}`; });
  return { set, all, gate };
}

if (process.argv[1] && process.argv[1].endsWith('gold-bos-london-exec/orders.mjs')) {
  const { all, gate } = build(process.argv[2], process.argv[3] || null); console.log(JSON.stringify(gate, null, 1));
  const Ds = all.map((o) => o.D).sort((a, b) => a - b); console.log('median D', Ds[all.length >> 1].toFixed(2), 'p10', Ds[Math.floor(all.length * 0.1)].toFixed(2));
}
