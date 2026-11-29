// gold-eg-limit-exec: the auto-researcher's strongest gold limit-entry result (auto-6) on mid candles (no tick read).
// Owner, 28 Nov 2026: only 2025 onwards. Candles loaded as the engine loads them (warm-up); no signal before 2025-01-01.
//   node orders.mjs
import { loadSet6, atr, sig, atrPct, simulate4 } from '../auto-researcher/engine.mjs';
export const FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 21) / 1000, COST = 0.30, SEC = 1800;
// frozen genome: the group's entry with the highest 2025-now t in the auto-6 worker files (29 Nov 2026, worker-4-5)
export const RULE = { id: 'g3', group: 'xau|30m|eg|noctx|lim0.256|atr|both|none|2|0', found: 'worker-4-5',
  name: 'M30 engulf on a Wed-Fri, ATR in its busiest 70 %, limit 0.25 ATR behind the close for 6 candles, stop 2 ATR, no target, out after 8 candles',
  g: { mk: 'xau', trig: [{ kind: 'eg', follow: true }], side: 'both', hours: null, dows: [3, 4, 5], trend: 'none', vol: 'high', volP: 0.7, stop: 2, rr: 0, hold: 8, tf: '30m', ctx: null, snrDir: false, entry: { kind: 'lim', k: 0.25, wait: 6 }, stopMode: 'atr' } };
const passes = (D, g, i) => {
  if (g.dows && !g.dows.includes(D.dow[i + 1])) return false;
  const p = atrPct(D)[i]; if (!(p === p) || !(p >= 1 - g.volP)) return false; return true; };
export const sigOk = (D, g, a, i) => { if (!(a[i] > 0)) return 0; const s = sig(D, g.trig[0], i); return s && passes(D, g, i) ? s : 0; };
// every signal (filled on mid or not): its limit level, waiting window and the mid outcome; and the engine's chain on mid
export function candidates(set, g, lo, hi) {
  const D = set[g.tf], a = atr(D), out = []; let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    const s = sigOk(D, g, a, i); if (!s) continue; const A = a[i], L = D.c[i] - s * g.entry.k * A, dist = g.stop * A;
    if (COST / dist > 0.5) continue;
    let fi = -1, fill = null;
    for (let j = i + 1; j <= i + g.entry.wait && j < hi; j++) { if (s > 0 ? D.o[j] <= L : D.o[j] >= L) { fi = j; fill = D.o[j]; break; } if (s > 0 ? D.l[j] <= L : D.h[j] >= L) { fi = j; fill = L; break; } }
    const c = { i, ts: D.t[i] + SEC, side: s, L, D: dist, waitEnd: D.t[Math.min(i + g.entry.wait, D.n - 1)] + SEC, chain: i + 1 >= free };
    if (fi >= 0) { const stop = fill - s * dist; let ex = null, j = fi;
      if (s > 0 ? D.l[fi] <= stop : D.h[fi] >= stop) ex = stop;
      else for (j = fi + 1; j <= fi + g.hold && j < D.n; j++) { if (s > 0 ? D.o[j] <= stop : D.o[j] >= stop) { ex = D.o[j]; break; } if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; } }
      if (ex == null) { j = Math.min(fi + g.hold, D.n - 1); ex = D.c[j]; }
      Object.assign(c, { fiT: D.t[fi], fillM: fill, midR: +(((ex - fill) * s - COST) / dist).toFixed(4), exitBar: j, cut: fi + g.hold > D.n - 1 });
      if (c.chain) free = Math.min(j, D.n - 1) + 1;
    } else if (c.chain) free = i + 1 + g.entry.wait;
    out.push(c);
  }
  return out;
}
export const idxOf = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
export async function build() {
  const set = await loadSet6('xau', process.env.AUTO_CACHE || '/tmp/xau-cache', false), D = set['30m']; D.cost = COST; D.costRel = 0;
  const lo = idxOf(D, FROM), hi = idxOf(D, TO), C = candidates(set, RULE.g, lo, hi), e = simulate4(set, RULE.g, lo, hi), mid = C.filter((c) => c.chain && c.fiT != null);
  return { C: C.map((c, k) => ({ ...c, id: `g3-${String(k).padStart(4, '0')}` })), gate: { signals: C.length, midTrades: mid.length, midMean: +(mid.reduce((s, c) => s + c.midR, 0) / mid.length).toFixed(4), engineN: e.n, engineMean: +(e.sum / e.n).toFixed(4) } };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate)); }
