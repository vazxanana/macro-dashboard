// nas100-l9l10-exec: the two paper rules of the Obsidian desk (L9, L10) as exact orders on mid candles (no tick read), read
// through the engine's own simulate4 (the nas100-leads-exec reader), so the orders are the engine's by construction.
//   node orders.mjs
import { loadSet6 } from '../auto-researcher/engine.mjs';
import { ordersOf, FROM, TO } from '../nas100-leads-exec/orders.mjs';
import { OBS_NEW } from '../../../council/edge-desks-2.mjs';
export { FROM, TO };
// frozen genomes: the desk's own (council/edge-desks-2.mjs OBS_NEW); L9 is primary (the wider stop)
export const RULES = OBS_NEW.filter((L) => L.id === 'L9' || L.id === 'L10').map((L) => ({ ...L, primary: L.id === 'L9' }));   // L12 / L13 joined OBS_NEW on 3 Dec 2026: not this study's
export async function build() {
  const set = await loadSet6('nas100', process.env.EDGE_CACHE || '/tmp/nq-cache', false), all = [], gate = {};
  for (const L of RULES) { const { out, engine } = ordersOf(set, L.g), kept = out.filter((x) => !x.cut);
    gate[L.id] = { orders: out.length, engine, cut: out.length - kept.length, sent: kept.length, mid: +(kept.reduce((a, x) => a + x.midR, 0) / kept.length).toFixed(4), sells: kept.filter((x) => x.side < 0).length };
    kept.forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(4, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length); }
