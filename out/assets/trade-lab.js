// What a trade could have been, what it costs and what a record means (24 Dec 2026, owner: "build them all"). Plain sums, no order code, shared by the
// Journal, the strategy records, the paper ticket, the position tool and the Toolbox. Tests: tests/trade-lab.test.mjs.
//   exits(trade, bars)   the same entry and stop, closed eleven ways (R, before costs)          average(list)  many trades, one line a way
//   lessons(rows)        the member's best setup, and what each habit cost
//   streak(values)       is this losing run (and this drawdown) normal for this record?
//   cost({ mk, ... })    spread, commission and overnight in money and as a share of the risk
(function (root) {
  'use strict';
  const fin = Number.isFinite, sum = (a) => a.reduce((s, v) => s + v, 0);

  // ---- ten other exits. Bars: { time, open, high, low, close }, ascending, seconds; the first one is the one after the entry. In a candle that holds the stop and the
  // target the stop counts first; a candle that opens beyond the stop is closed at its open. Trailing stops move on closed candles only, never back
  const WAYS = [['mine', 'What you did'], ['r1', 'Target 1R'], ['r2', 'Target 2R'], ['r3', 'Target 3R'], ['r5', 'Target 5R'], ['be', 'Break even at 1R, target 3R'], ['half', 'Half off at 1R, rest to 3R'],
    ['trail', 'Stop trails 1R behind'], ['swing', 'Stop behind 12 candles'], ['day', 'Out at the end of the day'], ['hold', 'Only the stop, held on']];
  function exits(x, bars) {
    const d = x.side === 'sell' ? -1 : 1, e = +x.entry, s0 = x.stop == null || x.stop === '' ? NaN : +x.stop, r = d * (e - s0), B = (bars || []).filter((b) => b.time >= x.t); if (!(r > 0) || !(e > 0) || B.length < 2) return null;
    const at = (p) => d * (p - e) / r, worst = (b) => (d > 0 ? b.low : b.high), best = (b) => (d > 0 ? b.high : b.low), hour = (t) => +new Date(t * 1000).toLocaleString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' });
    const walk = (o) => {
      let st = s0, part = 0, left = 1, top = e, hs = [];
      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (d * (b.open - st) <= 0) return { R: part + left * at(i ? b.open : st), end: b.time };
        if (d * (worst(b) - st) <= 0) return { R: part + left * at(st), end: b.time };
        const g = at(best(b));
        if (o.half && left === 1 && g >= 1) { part = .5; left = .5; st = e; if (g >= 3) return { R: part + left * 3, end: b.time }; if (d * (b.close - st) <= 0) return { R: part, end: b.time }; continue; }
        if (o.t && g >= o.t) return { R: part + left * o.t, end: b.time };
        if (o.be && g >= 1 && d * (e - st) > 0) { st = e; if (d * (b.close - st) <= 0) return { R: 0, end: b.time }; }   // back at the entry before the candle closed
        if (o.trail) { top = d * (b.close - top) > 0 ? b.close : top; const n = top - d * r; if (d * (n - st) > 0) st = n; }
        if (o.swing) { hs.push(worst(b)); if (hs.length > 12) hs.shift(); if (hs.length === 12) { const n = d > 0 ? Math.min(...hs) : Math.max(...hs); if (d * (n - st) > 0) st = n; } }
        if (o.day && i && B[i + 1] && hour(b.time) < 17 && hour(B[i + 1].time) >= 17) return { R: at(b.close), end: b.time };
      }
      const z = B[B.length - 1]; return { R: part + left * at(z.close), end: z.time, open: true };   // still running at the last candle
    };
    const O = { r1: { t: 1 }, r2: { t: 2 }, r3: { t: 3 }, r5: { t: 5 }, be: { be: 1, t: 3 }, half: { half: 1, t: 3 }, trail: { trail: 1 }, swing: { swing: 1 }, day: { day: 1 }, hold: {} };
    return WAYS.map(([k, name]) => (k === 'mine' ? { k, name, R: fin(+x.exit) && +x.exit > 0 ? at(+x.exit) : null } : { k, name, ...walk(O[k]) })).filter((v) => v.R != null).map((v) => ({ ...v, R: Math.round(v.R * 100) / 100 }));
  }
  function average(list) {
    const L = (list || []).filter((e) => e && e.some((v) => v.k === 'mine')); if (!L.length) return null;
    return { n: L.length, rows: WAYS.map(([k, name]) => { const v = L.map((e) => (e.find((q) => q.k === k) || {}).R); return { k, name, R: Math.round(sum(v) / L.length * 100) / 100, wins: v.filter((q) => q > 0).length }; }).filter((v) => fin(v.R)) };
  }
  // how long the replay looks on: as long again as the trade was held, at least a day, at most ten
  function span(open, close) { const h = Math.max(0, close - open), to = Math.min(close + Math.max(h, 86400), open + 10 * 86400); return { from: open, to: Math.max(to, close), tf: to - open <= 3 * 86400 ? '1m' : '5m' }; }

  // ---- the journal's lessons. rows: { net, setup, plan, mood, closedAt, openedAt, R } in one currency
  const BAD = { rushed: 'You felt rushed', revenge: 'You wanted the money back', fearful: 'You were afraid', greedy: 'You were greedy', bored: 'You were bored', tired: 'You were tired', unsure: 'You were unsure' };
  function lessons(rows, min = 5) {
    const T = (rows || []).filter((x) => x && fin(+x.net) && x.net !== null).sort((a, b) => (a.closedAt < b.closedAt ? -1 : 1)), by = new Map(); if (!T.length) return null;
    for (const x of T) { const k = String(x.setup || '').trim(); if (k) by.set(k.toLowerCase(), [...(by.get(k.toLowerCase()) || []), x]); }
    const S = [...by.values()].map((a) => { const w = a.filter((x) => +x.net > 0).length, l = a.filter((x) => +x.net < 0).length, R = a.map((x) => x.R).filter(fin); return { name: String(a[a.length - 1].setup).trim(), n: a.length, net: sum(a.map((x) => +x.net)), each: sum(a.map((x) => +x.net)) / a.length, win: w + l ? w / (w + l) : null, R: R.length ? sum(R) / R.length : null }; });
    const enough = S.filter((s) => s.n >= min).sort((a, b) => b.each - a.each), H = [];
    const habit = (name, f) => { const a = T.filter(f); if (a.length < 3) return; const net = sum(a.map((x) => +x.net)), rest = T.filter((x) => !a.includes(x)); H.push({ name, n: a.length, net, each: net / a.length, rest: rest.length ? sum(rest.map((x) => +x.net)) / rest.length : null }); };
    habit('You went off your plan', (x) => x.plan === 'no'); habit('You followed the plan only partly', (x) => x.plan === 'partly'); for (const m of Object.keys(BAD)) habit(BAD[m], (x) => x.mood === m);
    // seen from the clock alone: opened within half an hour of a loss, and the fourth trade of a day or later
    const ms = (s) => Date.parse(s || ''); habit('Opened within 30 minutes of a loss', (x) => { const o = ms(x.openedAt); return T.some((y) => y !== x && +y.net < 0 && o >= ms(y.closedAt) && o - ms(y.closedAt) <= 18e5); });
    const day = new Map(), late = new Set(); for (const x of T.filter((q) => q.openedAt).sort((a, b) => ms(a.openedAt) - ms(b.openedAt))) { const k = new Date(x.openedAt).toDateString(), n = (day.get(k) || 0) + 1; day.set(k, n); if (n > 3) late.add(x); } habit('Your fourth trade of a day, or later', (x) => late.has(x));
    return { n: T.length, best: enough[0] && enough[0].net > 0 ? enough[0] : null, worst: enough.length > 1 && enough[enough.length - 1].net < 0 ? enough[enough.length - 1] : null, near: enough.length ? null : S.sort((a, b) => b.n - a.n)[0] || null, min, costly: H.filter((h) => h.net < 0).sort((a, b) => a.net - b.net) };
  }

  // ---- is it normal? The record's own results in 400 other orders (a fixed shuffle, so the answer does not change between two looks): how long a run of losses and how deep
  // a fall those same results give by luck alone. values: oldest first, R or money
  function runs(v) { let now = 0, worst = 0, eq = 0, top = 0, dd = 0; for (const x of v) { if (x < 0) { now++; if (now > worst) worst = now; } else if (x > 0) now = 0; eq += x; if (eq > top) top = eq; if (top - eq > dd) dd = top - eq; } return { now, worst, dd, fall: top - eq }; }
  function streak(values) {
    const v = (values || []).map(Number).filter(fin), n = v.length, real = runs(v), out = { n, ...real }; if (n < 20) return { ...out, few: true };
    let s = 20261224; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const a = v.slice(), W = [], D = [], k = n > 2000 ? 150 : 400; for (let q = 0; q < k; q++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } const r = runs(a); W.push(r.worst); D.push(r.dd); }
    const at = (L, p) => L.sort((x, y) => x - y)[Math.min(L.length - 1, Math.floor(p * L.length))];
    return { ...out, lo: at(W, .05), hi: at(W, .95), ddHi: at(D, .95), odd: real.now > at(W, .95), deep: real.fall > at(D, .95) };
  }
  function streakLine(r, f = (x) => x.toFixed(1) + 'R') {
    if (!r || !r.n) return ''; const t = (k) => k + (k === 1 ? ' loss' : ' losses');
    if (r.few) return `${r.now ? t(r.now) + ' in a row now' : 'No losing run now'}. ${r.n} closed trades are too few to say what is normal (20 needed).`;
    const a = r.now ? `${t(r.now)} in a row now` : `No losing run now, the longest was ${r.worst}`, b = `a run of up to ${r.hi} is normal for these results`;
    return r.odd ? `Not normal: ${a}; luck alone gives at most ${r.hi} in 19 of 20 cases.` : r.deep ? `${a}, but the fall of ${f(r.fall)} from the top is deeper than luck alone gives in 19 of 20 cases (${f(r.ddHi)}).` : `${r.now ? 'Normal: ' : ''}${a}; ${b}.${r.fall > 0 ? ` Now ${f(r.fall)} under its top; a fall of up to ${f(r.ddHi)} is normal.` : ''}`;
  }

  // ---- the true cost. Read from the desk's demo broker on 22 Dec 2026 (a raw-spread account): the usual spread in price, the round-trip commission as a share of
  // the price, and the overnight charge a unit, buy and sell, in price (p) or in percent a year (y). Another broker differs: the Toolbox lets every figure be typed
  const C = { xau: [.06, 2.4e-5, -.5624, .2636, 'p'], xag: [.02, 2.4e-5, -.00763, .00005, 'p'], eurusd: [0, 4.5e-5, -.0000626, .0000183, 'p'], gbpusd: [0, 4.5e-5, -.000032, -.0000139, 'p'], audusd: [0, 4.5e-5, -.0000013, -.0000234, 'p'], nzdusd: [.00001, 4.5e-5, -.000032, .0000075, 'p'],
    usdcad: [0, 4.5e-5, .0000317, -.0000981, 'p'], usdchf: [0, 4.5e-5, .0000521, -.0001467, 'p'], usdjpy: [.001, 4.5e-5, .00641, -.01786, 'p'], eurjpy: [.004, 4.5e-5, .0029, -.00992, 'p'],
    nas100: [.8, 0, -6.44, 2.02, 'y'], spx500: [.3, 0, -6.44, 2.02, 'y'], us30: [2.8, 0, -6.44, 2.02, 'y'], us2000: [.3, 0, -6.44, 2.02, 'y'], btc: [14, 0, -15, -7.5, 'y'], eth: [3, 0, -15, -10, 'y'], sol: [.22, 0, -15, -15, 'y'] };
  // money: what is at risk between entry and stop, so no lot size and no exchange rate is needed. Gives null for a market without figures
  function cost({ mk, side, entry, stop, risk, nights = 1, spread, commission }) {
    const c = C[mk], e = +entry, r = Math.abs(e - stop); if (!c || !(e > 0) || !(r > 0) || !(risk > 0)) return null;
    const k = risk / r, sp = (spread != null ? +spread : c[0]) * k, co = (commission != null ? +commission : c[1]) * e * k, sw = (c[4] === 'y' ? e * (side === 'sell' ? c[3] : c[2]) / 36000 : side === 'sell' ? c[3] : c[2]) * k;
    return { spread: sp, commission: co, in: sp + co, night: -sw, total: sp + co - sw * nights, share: (sp + co) / risk, nightShare: -sw / risk };
  }
  function costLine(c, ccy = '$') {
    if (!c) return ''; const m = (v) => ccy + Math.abs(v).toFixed(Math.abs(v) < 10 ? 2 : 0), p = (v) => { const x = Math.abs(v) * 100; return (x < .1 ? 'under 0.1' : x < 10 ? x.toFixed(1) : x.toFixed(0)) + '%'; };
    return `Costs about ${m(c.in)} (${p(c.share)} of the risk)` + (Math.abs(c.nightShare) < .0005 ? '' : c.night > 0 ? `, plus ${m(c.night)} a night` : `, and earns ${m(c.night)} a night`);
  }
  const api = Object.freeze({ WAYS, exits, average, span, lessons, streak, streakLine, cost, costLine, markets: Object.keys(C), figures: (k) => (C[k] ? { spread: C[k][0], commission: C[k][1] } : null) });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TradeLab = api;
})(typeof window !== 'undefined' ? window : this);
