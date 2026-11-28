// usdjpy-ef48-exec: the researcher's USD/JPY engulf-failure buy (auto-3 group usdjpy|ef48|long|none|3|4) as exact orders on OANDA
// mid H1 candles, no tick read. Owner (28 Nov 2026): only 2025 onwards; candles are loaded from LOAD_FROM (warm-up for the ATR,
// its 500-reading percentile and the 48-candle zones), no order before FROM.   node orders.mjs
import * as K from '../_lib/edgekit.mjs';
import { prep, toArrays, atr, atrPct, sig, simulate } from '../auto-researcher/engine.mjs';
import { nights } from '../../../council/fills.mjs';
export const LOAD_FROM = '2024-11-15', FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 18) / 1000;
// the exact genome (auto-3 worker-2-1, highest all-window t of the group): an H1 engulf zone up to 48 candles old fails (a close
// through its far side), bought at the next H1 open; buys only, any hour and weekday, no trend filter, the H1 ATR in the lower half
// of its last 500 readings, stop 3 x ATR(14), target 4R, out after 48 H1 candles, one position at a time
export const G = { mk: 'usdjpy', trig: [{ kind: 'ef', life: 48 }], side: 'long', hours: null, dows: null, trend: 'none', vol: 'low', volP: 0.5, stop: 3, rr: 4, hold: 48 };
// the demo's USD/JPY swap on a long (ctrader/symbols.json, 28 Nov 2026): +0.725 pips (0.01 yen) a unit a rollover, Wednesday three (a credit)
export const SWAP_LONG = 0.725 * 0.01;
export function loadH1() {
  const five = K.load('usdjpy', '5m', { from: LOAD_FROM });
  return prep(toArrays(K.resample(five, 3600).filter((b) => b.n >= 10).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))), 'usdjpy');
}
const pass = (D, g, i) => { const p = atrPct(D)[i]; return p === p && p <= g.volP; };
export function orders(D, g = G, from = FROM, to = TO) {
  const a = atr(D), out = []; let free = 0;
  for (let i = 210; i < D.n - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    if (sig(D, g.trig[0], i) !== 1) continue;                      // a failed sell zone = a buy (the rule is long only)
    if (!pass(D, g, i)) continue;
    const t = D.t[i + 1], s = 1, entry = D.o[i + 1], dist = g.stop * A; if (!(dist > 0) || D.cost / dist > 0.5) continue;
    const stop = entry - dist, tgt = entry + g.rr * dist;
    let ex = null, j = i + 1;
    for (; j <= i + g.hold && j < D.n; j++) { const o = j === i + 1 ? entry : D.o[j];
      if (o <= stop) { ex = o; break; } if (D.l[j] <= stop) { ex = stop; break; } if (D.h[j] >= tgt) { ex = tgt; break; } }
    const timeExit = ex == null; if (timeExit) { j = Math.min(i + g.hold, D.n - 1); ex = D.c[j]; }
    free = j + 1;
    if (t < from || t >= to) continue;
    out.push({ ts: t, side: s, fillM: entry, D: dist, stop, tgt, deadEnd: D.t[Math.min(i + g.hold, D.n - 1)] + 3600, midR: +(((ex - entry) * s - D.cost) / dist).toFixed(4), timeExit });
  }
  return out;
}
export const finR = (o, at) => -(nights(o.ts, at) * SWAP_LONG) / o.D;   // a USD/JPY buy is CREDITED the demo's swap each night held (negative cost)
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) {
  const D = loadH1(), lo = D.t.findIndex((x) => x >= FROM), hi = D.t.findIndex((x) => x >= TO);
  const o = orders(D), e = simulate(D, G, lo, hi);
  const m = o.reduce((s, x) => s + x.midR, 0) / o.length, sd = Math.sqrt(o.reduce((s, x) => s + (x.midR - m) ** 2, 0) / (o.length - 1));
  console.log('first candle', new Date(D.t[0] * 1000).toISOString(), '| gate: orders', o.length, 'mean', m.toFixed(4), '| engine n', e.n, 'mean', (e.sum / e.n).toFixed(4));
  console.log('sd', sd.toFixed(3), 'time exits', o.filter((x) => x.timeExit).length, 'targets', o.filter((x) => x.midR > 3).length, 'cost', D.cost, 'median D', o.map((x) => x.D).sort((p, q) => p - q)[o.length >> 1].toFixed(4));
}
