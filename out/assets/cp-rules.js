/* Condition alerts (24 Dec 2026, owner: "do all" on the list of what TradingView has and X Charts did not): "tell me when RSI crosses under 30
   and the price is above the average". Pure: checked and worded here, for the form on X Charts and for the one-minute timer (api/push.js), so
   both read a rule the same way. Only finished candles count, so an alert never takes itself back. No order, no broker. window.CPR / module.exports. */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./cp-core.js') : root.CPC;
  const TFS = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'], SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
  const OPS = { above: 'is above', below: 'is below', up: 'crosses above', down: 'crosses below' }, MAX_CONDS = 3, MAX_RULES = 20, fin = Number.isFinite;
  // indicators that read the same wherever the candles start: no running totals, no member's script (those live in the browser)
  const INDS = Object.keys(C.IND).filter((k) => !C.IND[k].cum && !C.IND[k].mine);
  function operand(x, num) {
    if (!x || typeof x !== 'object') return null;
    if (x.t === 'px') return { t: 'px' };
    if (x.t === 'num') { const v = x.v === '' || x.v == null || typeof x.v === 'boolean' ? NaN : +x.v; return num && fin(v) && Math.abs(v) < 1e9 ? { t: 'num', v } : null; }
    if (x.t !== 'ind' || !INDS.includes(x.i)) return null;
    const q = C.cleanInd([{ t: x.i, p: x.p }])[0], o = Number.isInteger(x.o) && x.o >= 0 && x.o < outs(x.i).length ? x.o : 0; return { t: 'ind', i: x.i, p: q.p, o };
  }
  // the channel's high and low are those of the candles BEFORE this one: with its own candle inside, a close could never be above the high
  const ofInd = (i, B, p) => { const L = C.IND[i].out(B, p); return i === 'donch' ? L.map((q, j) => ({ t: (j ? 'Lowest of ' : 'Highest of ') + p.n + ' candles before', v: q.v.map((_, k) => (k ? q.v[k - 1] : null)) })) : L; };
  const NAMES = {}; function outs(i, p) { if (p) return ofInd(i, FLAT, p).map((q) => q.t); return NAMES[i] = NAMES[i] || outs(i, C.cleanInd([{ t: i, p: {} }])[0].p); }
  const FLAT = Array.from({ length: 3 }, (_, i) => ({ time: i * 60, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const tfsOf = (k) => (C.CRYPTO.has(k) ? TFS.filter((t) => t !== '30m') : TFS);   // the coins' feed has no 30-minute candles
  // a rule as it is kept: { k, tf, all: [{ a, op, b }], every, end? } (end: seconds, the last moment it is watched); null when anything in it cannot be read (nothing is guessed)
  function clean(r) {
    if (!r || typeof r !== 'object' || typeof r.k !== 'string' || !C.BY[r.k] || !tfsOf(r.k).includes(r.tf) || !Array.isArray(r.all) || !r.all.length || r.all.length > MAX_CONDS) return null;
    const all = r.all.map((q) => { const a = operand(q && q.a, false), b = operand(q && q.b, true); return a && b && Object.prototype.hasOwnProperty.call(OPS, q.op) && JSON.stringify(a) !== JSON.stringify(b) ? { a, op: q.op, b } : null; });
    return all.every(Boolean) ? { k: r.k, tf: r.tf, all, every: r.every === true, ...(Number.isInteger(r.end) && r.end > 0 && r.end < 4e9 ? { end: r.end } : {}) } : null;
  }
  // what the timer knows of a market with little history: enough candles for the longest length to settle
  function need(r) { let n = 1; for (const q of r.all) for (const x of [q.a, q.b]) if (x.t === 'ind') n = Math.max(n, ...Object.values(x.p).filter(fin)); return Math.min(2600, 5 * n + 120); }
  const line = (x, B) => (x.t === 'num' ? B.map(() => x.v) : x.t === 'px' ? B.map((b) => b.close) : ofInd(x.i, B, x.p)[x.o].v);
  // for each candle: true, false, or null where a value is missing
  function states(r, B) {
    const L = r.all.map((q) => ({ op: q.op, a: line(q.a, B), b: line(q.b, B) }));
    return B.map((_, i) => { let all = true; for (const { op, a, b } of L) { if (!fin(a[i]) || !fin(b[i])) return null; const cr = op === 'up' || op === 'down'; if (cr && !(i && fin(a[i - 1]) && fin(b[i - 1]))) return null;
      if (!(op === 'above' ? a[i] > b[i] : op === 'below' ? a[i] < b[i] : op === 'up' ? a[i] > b[i] && a[i - 1] <= b[i - 1] : a[i] < b[i] && a[i - 1] >= b[i - 1])) all = false; } return all; });
  }
  const closed = (B, tf, now) => B.filter((b) => b.time + SEC[tf] <= now);
  // the candles on which it becomes true and that closed after `since` (seconds): a rule that stays true is said once, at its start
  function hits(r, B0, since, now) { const B = closed(B0, r.tf, now), s = states(r, B), out = []; for (let i = 1; i < B.length; i++) if (s[i] === true && s[i - 1] !== true && B[i].time + SEC[r.tf] > since) out.push({ i, t: B[i].time + SEC[r.tf], close: B[i].close }); return out; }
  // the screener: how a market stands on its last finished candle: null (not enough candles), or { on, n: candles in a row it has been true, t, close }
  function stand(r, B0, now) { const B = closed(B0, r.tf, now), s = states(r, B), i = B.length - 1; if (i < 0 || s[i] == null) return null; let n = 0; while (s[i - n] === true) n++; return { on: s[i], n, t: B[i].time + SEC[r.tf], close: B[i].close }; }
  const word = (x) => (x.t === 'px' ? 'Price' : x.t === 'num' ? String(x.v) : outs(x.i, x.p)[x.o] + (C.IND[x.i].p.length > 1 || !/\d/.test(outs(x.i, x.p)[x.o]) ? (Object.keys(x.p).length ? ' (' + Object.values(x.p).join(', ') + ')' : '') : ''));
  const words = (r) => r.all.map((q, i) => `${i ? word(q.a).replace(/^Price$/, 'price') : word(q.a)} ${OPS[q.op]} ${word(q.b)}`).join(' and ');
  const api = { TFS, tfsOf, SEC, OPS, INDS, MAX_CONDS, MAX_RULES, clean, need, states, hits, stand, closed, words, outs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CPR = api;
})(typeof self !== 'undefined' ? self : this);
