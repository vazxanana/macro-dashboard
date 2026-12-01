// nas100-ef30-exec: the auto-6 lead nas100|30m|ef12 as exact orders on mid candles (no tick read), read through the engine's own
// simulate4 (the nas100-leads-exec reader), so the orders are the engine's by construction.   node orders.mjs
import { loadSet6 } from '../auto-researcher/engine.mjs';
import { ordersOf, FROM, TO } from '../nas100-leads-exec/orders.mjs';
export { FROM, TO };
// the frozen genome (worker files of 1 Dec 2026, 19:24 UTC)
export const RULES = [{ id: 'L11', primary: true, group: 'nas100|30m|ef12|noctx|mkt|atr|both|none|1.5|2',
  name: 'M30 engulf zone (12 candles) fails, traded the way of the failure, stop 1.5 ATR, 2R, 24 candles',
  g: { mk: 'nas100', trig: [{ kind: 'ef', life: 12 }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1.5, rr: 2, hold: 24, tf: '30m', ctx: null, snrDir: false, entry: { kind: 'mkt' }, stopMode: 'atr' } }];
export async function build() {
  const set = await loadSet6('nas100', process.env.EDGE_CACHE || '/tmp/nq-cache', false), all = [], gate = {};
  for (const L of RULES) { const { out, engine } = ordersOf(set, L.g), kept = out.filter((x) => !x.cut);
    gate[L.id] = { orders: out.length, engine, cut: out.length - kept.length, sent: kept.length, mid: +(kept.reduce((a, x) => a + x.midR, 0) / kept.length).toFixed(4), sells: kept.filter((x) => x.side < 0).length };
    kept.forEach((x, k) => all.push({ ...x, lead: L.id, id: `${L.id}-${String(k).padStart(4, '0')}` })); }
  return { all, gate };
}
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) { const r = await build(); console.log(JSON.stringify(r.gate, null, 1), r.all.length); }
