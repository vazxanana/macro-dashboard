// nas100-m1-exec: the Obsidian desk's rule M1 (council/edge-desks-2.mjs OBS_QM) as exact orders on mid candles, read through the
// engine's own simulate7, so the orders are the engine's by construction. No tick is read here.
//   node orders.mjs
import { loadSet6, simulate7 } from '../auto-researcher/engine.mjs';
import { FROM, TO, idxOf } from '../nas100-leads-exec/orders.mjs';
import { OBS_QM } from '../../../council/edge-desks-2.mjs';
export { FROM, TO };
export const RULES = OBS_QM.map((L) => ({ ...L, primary: true }));
export function ordersOf(set, g) {
  const D = set[g.tf]; D.cost = 0; D.costRel = 0; const lo = idxOf(D, FROM), hi = idxOf(D, TO), out = [];
  const e = simulate7(set, g, lo, hi, false, (x) => out.push({ ts: D.t[x.fi], side: x.side, fillM: x.fill, D: x.dist, rr: g.rr,
    deadEnd: D.t[Math.min(x.fi + g.hold, D.n - 1)] + D.sec, cut: x.fi + g.hold > D.n - 1, midR: +x.R.toFixed(4), timeExit: x.timeExit }));
  return { out, engine: { n: e.n, mean: e.n ? +(e.sum / e.n).toFixed(4) : null } };
}
export async function build() {
  const set = await loadSet6('nas100', process.env.EDGE_CACHE || '/tmp/nq-cache', false), all = [], gate = {};
  for (const L of RULES) { const { out, engine } = ordersOf(set, L.g), kept = out.filter((x) => !x.cut);
    gate[L.id] = { orders: out.length, engine, cut: out.length - kept.length, sent: kept.length, mid: kept.length ? +(kept.reduce((a, x) => a + x.midR, 0) / kept.length).toFixed(4) : null };
    kept.forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(4, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length); }
