// gold-ef24-exec: the researcher's gold result (xau|ef24|long|none|3|4) as exact orders on mid candles, no tick read.
// The owner (28 Nov 2026): only 2025 onwards. Candles are loaded from WARM (a warm-up of about two months for ATR(14) and the
// 24-candle zones); no order before FROM is made, counted or reported.   node orders.mjs
import * as K from '../_lib/edgekit.mjs';
import { toArrays, prep, atr, sig, simulate } from '../auto-researcher/engine.mjs';
import { nights, FIN } from '../../../council/fills.mjs';
export const WARM = '2024-11-01', FROM = Date.UTC(2025, 0, 1) / 1000, TO = Date.UTC(2026, 10, 20) / 1000;
// the exact genome (auto-3 worker 1 lane 9, the group's highest ALL t): an H1 engulf zone up to 24 candles old fails (a close
// through its far side), long only; entry on a Tuesday, Wednesday or Thursday (UTC); no hour, trend or volatility filter;
// stop 3 x ATR(14), target 4R, out after 240 H1 candles, one at a time
export const G = { mk: 'xau', trig: [{ kind: 'ef', life: 24 }], side: 'long', hours: null, dows: [2, 3, 4], trend: 'none', vol: 'none', volP: 0.5, stop: 3, rr: 4, hold: 240 };
export function loadH1(from = WARM) {
  const five = K.load('xau', '5m', { from });
  const bars = K.resample(five, 3600).filter((b) => b.n >= 10).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }));   // as the engine's loadMarket
  return prep(toArrays(bars), 'xau');
}
export function orders(D, from = FROM, to = TO, partial = false) {
  // the one-at-a-time chain starts at FROM, as the engine's simulate starts at its window (no 2024 trade is made or carried)
  const a = atr(D), out = [], lo = D.t.findIndex((x) => x >= from); let free = lo;
  for (let i = Math.max(lo - 1, 210); i < D.n - 1; i++) {
    if (i + 1 < free) continue;
    const A = a[i]; if (!(A > 0)) continue;
    if (sig(D, G.trig[0], i) !== 1) continue;                       // a failed sell zone = a buy (the rule is long only)
    if (!G.dows.includes(D.dow[i + 1])) continue;                   // the entry day
    const t = D.t[i + 1], s = 1, entry = D.o[i + 1], dist = G.stop * A; if (!(dist > 0) || D.cost / dist > 0.5) continue;
    const stop = entry - s * dist, tgt = entry + s * G.rr * dist;
    let ex = null, j = i + 1;
    for (; j <= i + G.hold && j < D.n; j++) { const o = j === i + 1 ? entry : D.o[j];
      if (o <= stop) { ex = o; break; } if (D.l[j] <= stop) { ex = stop; break; } if (D.h[j] >= tgt) { ex = tgt; break; } }
    const timeExit = ex == null, whole = i + G.hold < D.n; if (timeExit) { j = Math.min(i + G.hold, D.n - 1); ex = D.c[j]; }
    free = j + 1;
    if (t < from || t >= to) continue;
    if (timeExit && !whole && !partial) continue;                               // its 240 candles are not all on file: not an order of the window
    out.push({ ts: t, side: s, fillM: entry, D: dist, stop, tgt, deadEnd: D.t[Math.min(i + G.hold, D.n - 1)] + 3600, midR: +(((ex - entry) * s - D.cost) / dist).toFixed(4), timeExit });
  }
  return out;
}
export const finR = (o, at) => (nights(o.ts, at) * FIN.xau.long * o.fillM) / o.D;   // a gold buy pays the demo's rollover each night held
if (process.argv[1] && process.argv[1].endsWith('orders.mjs')) {
  const D = loadH1(), lo = D.t.findIndex((x) => x >= FROM);
  const g = orders(D, FROM, Infinity, true), e = simulate(D, G, lo, D.n);
  console.log('gate 2025 on: orders', g.length, 'mean', (g.reduce((s, x) => s + x.midR, 0) / g.length).toFixed(4), '| engine n', e.n, 'mean', (e.sum / e.n).toFixed(4));
  const o = orders(D); const m = o.reduce((s, x) => s + x.midR, 0) / o.length, sd = Math.sqrt(o.reduce((s, x) => s + (x.midR - m) ** 2, 0) / (o.length - 1));
  console.log('window orders', o.length, 'mid mean R', m.toFixed(4), 'sd', sd.toFixed(3), 'time exits', o.filter((x) => x.timeExit).length, 'targets', o.filter((x) => x.midR > 3).length, 'last bar', new Date(D.t[D.n - 1] * 1000).toISOString(), 'median D', o.map((x) => x.D).sort((p, q) => p - q)[o.length >> 1].toFixed(3));
}
