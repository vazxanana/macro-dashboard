/* The desk bot (22 Dec 2026, owner: "See how this bot is made and replicate and add to the desk", a link to an open-source trading bot).
   Written here from that project's published ideas (strategies that only read candles, a timed profit ladder, a trailing stop, trade slots,
   protections that pause the bot, one engine for the backtest and the running bot); none of its code is used.
   advance(state, bars) is the whole bot: the backtest starts it from nothing, the council's job (council/paper-bot.mjs) carries it on from
   its last state, the Desk's page runs it on a member's own settings. So a test and the running bot can never follow different rules.
   Paper only: nothing here can send an order. Every trade has a stop from the moment it opens, and the stop only ever moves toward the price. */
(function (root) {
  'use strict';
  var fin = Number.isFinite, NIGHT = 86400;
  function ema(a, n) { var o = new Array(a.length).fill(null), k = 2 / (n + 1), p = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) p = s / n; } else p = a[i] * k + p * (1 - k); if (i >= n - 1) o[i] = p; } return o; }
  function atr(B, n) { var o = new Array(B.length).fill(null), a = 0; for (var i = 1; i < B.length; i++) { var c = B[i - 1].close, t = Math.max(B[i].high - B[i].low, Math.abs(B[i].high - c), Math.abs(B[i].low - c)); if (i <= n) { a += t / n; if (i === n) o[i] = a; } else { a = (a * (n - 1) + t) / n; o[i] = a; } } return o; }
  function rsi(a, n) { var o = new Array(a.length).fill(null), g = 0, l = 0; for (var i = 1; i < a.length; i++) { var d = a[i] - a[i - 1], u = Math.max(0, d), w = Math.max(0, -d); if (i <= n) { g += u / n; l += w / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; } if (i >= n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return o; }
  function adx(B, n) { var o = new Array(B.length).fill(null), tr = 0, p = 0, m = 0, x = 0, k = 0;
    for (var i = 1; i < B.length; i++) { var up = B[i].high - B[i - 1].high, dn = B[i - 1].low - B[i].low, c = B[i - 1].close, t = Math.max(B[i].high - B[i].low, Math.abs(B[i].high - c), Math.abs(B[i].low - c)), a = up > dn && up > 0 ? up : 0, b = dn > up && dn > 0 ? dn : 0;
      if (i <= n) { tr += t; p += a; m += b; } else { tr += t - tr / n; p += a - p / n; m += b - m / n; }
      if (i >= n) { var s = p + m, d = tr > 0 && s > 0 ? 100 * Math.abs(p - m) / s : 0; k++; x = k <= n ? x + d / n : (x * (n - 1) + d) / n; if (k >= n) o[i] = x; } }
    return o; }
  // a strategy reads candles and answers, for each one, 1 (buy), -1 (sell) or 0; `out` says when a trade of that side should be left
  var STRATS = {
    trend: { name: 'Trend cross', what: 'The 20 average crosses the 50, on the side of the 200 average, while the trend is strong enough (ADX 20). Leaves when they cross back.',
      read: function (B) { var c = B.map(function (b) { return b.close; }), a = ema(c, 20), b = ema(c, 50), s = ema(c, 200), x = adx(B, 14), g = B.map(function () { return 0; }), out = g.slice();
        for (var i = 1; i < B.length; i++) { if (a[i - 1] == null || b[i - 1] == null) continue; var d = a[i] > b[i] && a[i - 1] <= b[i - 1] ? 1 : a[i] < b[i] && a[i - 1] >= b[i - 1] ? -1 : 0; out[i] = -d; if (d && s[i] != null && x[i] >= 20 && d * (c[i] - s[i]) > 0) g[i] = d; } return { sig: g, out: out }; } },
    pullback: { name: 'Pullback', what: 'In an uptrend (price and the 50 average above the 200), RSI 14 dips under 40 and comes back over it: a buy. A downtrend is the mirror, at 60.',
      read: function (B) { var c = B.map(function (b) { return b.close; }), f = ema(c, 50), s = ema(c, 200), r = rsi(c, 14), g = B.map(function () { return 0; });
        for (var i = 1; i < B.length; i++) { if (s[i] == null || r[i - 1] == null) continue; if (r[i - 1] < 40 && r[i] >= 40 && c[i] > s[i] && f[i] > s[i]) g[i] = 1; else if (r[i - 1] > 60 && r[i] <= 60 && c[i] < s[i] && f[i] < s[i]) g[i] = -1; } return { sig: g, out: null }; } },
    breakout: { name: 'Breakout', what: 'A candle closes beyond the highest or lowest price of the 40 before it, on the side of the 200 average.',
      read: function (B) { var c = B.map(function (b) { return b.close; }), s = ema(c, 200), g = B.map(function () { return 0; });
        for (var i = 40; i < B.length; i++) { if (s[i] == null) continue; var h = -Infinity, l = Infinity; for (var j = i - 40; j < i; j++) { if (B[j].high > h) h = B[j].high; if (B[j].low < l) l = B[j].low; } if (c[i] > h && c[i] > s[i]) g[i] = 1; else if (c[i] < l && c[i] < s[i]) g[i] = -1; } return { sig: g, out: null }; } },
    // from the owner's video of twelve strategies (research/edge/video-12-strategies: none of them holds); for a member's own try, never in the running bot
    v1: { video: 1, name: 'EMA 20 over 50', what: 'Buys when the 20 average crosses over the 50. Leaves when they cross back.',
      read: function (B) { var c = B.map(function (b) { return b.close; }), a = ema(c, 20), b = ema(c, 50), g = B.map(function () { return 0; }), out = g.slice(); for (var i = 1; i < B.length; i++) { if (b[i - 1] == null) continue; var d = a[i] > b[i] && a[i - 1] <= b[i - 1] ? 1 : a[i] < b[i] && a[i - 1] >= b[i - 1] ? -1 : 0; g[i] = d; out[i] = -d; } return { sig: g, out: out }; } },
    v2: { video: 1, name: 'Breakout of 20', what: 'Buys a close over the highest price of the last 20 candles. Leaves on a close under the lowest of the last 10.',
      read: function (B) { var g = B.map(function () { return 0; }), out = g.slice(), box = function (i, n) { var h = -Infinity, l = Infinity; for (var j = i - n; j < i; j++) { if (B[j].high > h) h = B[j].high; if (B[j].low < l) l = B[j].low; } return [h, l]; }; for (var i = 20; i < B.length; i++) { var c = B[i].close, x = box(i, 20), y = box(i, 10); g[i] = c > x[0] ? 1 : c < x[1] ? -1 : 0; out[i] = c < y[1] ? 1 : c > y[0] ? -1 : 0; } return { sig: g, out: out }; } },
    v3: { video: 1, name: 'Bollinger reversion', what: 'Buys a close more than two deviations under the 20 average. Leaves when price is back at the average.',
      read: function (B) { var g = B.map(function () { return 0; }), out = g.slice(); for (var i = 19; i < B.length; i++) { var m = 0, v = 0, j; for (j = i - 19; j <= i; j++) m += B[j].close / 20; for (j = i - 19; j <= i; j++) v += Math.pow(B[j].close - m, 2) / 20; var c = B[i].close, s = Math.sqrt(v); g[i] = c < m - 2 * s ? 1 : c > m + 2 * s ? -1 : 0; out[i] = c >= m ? 1 : -1; } return { sig: g, out: out }; } },
    v4: { video: 1, name: 'RSI 2 pullback', what: 'Buys when RSI 2 is under 10 and price is over its 200 average. Leaves on a close over the 5 average.',
      read: function (B) { var c = B.map(function (b) { return b.close; }), r = rsi(c, 2), g = B.map(function () { return 0; }), out = g.slice(), s = 0, f = 0; for (var i = 0; i < B.length; i++) { s += c[i]; f += c[i]; if (i >= 200) s -= c[i - 200]; if (i >= 5) f -= c[i - 5]; if (i >= 4) out[i] = c[i] > f / 5 ? 1 : c[i] < f / 5 ? -1 : 0; if (i < 199) continue; g[i] = r[i] < 10 && c[i] > s / 200 ? 1 : r[i] > 90 && c[i] < s / 200 ? -1 : 0; } return { sig: g, out: out }; } },
    v6: { video: 1, name: 'Liquidity sweep', what: 'Buys when a candle dips under the last swing low and closes back over it.',
      read: function (B) { var g = B.map(function () { return 0; }), lo = null, hi = null; for (var i = 10; i < B.length; i++) { var p = i - 5, L = true, H = true; for (var j = p - 5; j <= i; j++) if (j !== p) { if (B[j].low <= B[p].low) L = false; if (B[j].high >= B[p].high) H = false; } if (L) lo = B[p].low; if (H) hi = B[p].high; if (lo != null && B[i].low < lo) { if (B[i].close > lo) g[i] = 1; lo = null; } if (hi != null && B[i].high > hi) { if (B[i].close < hi) g[i] = g[i] ? 0 : -1; hi = null; } } return { sig: g, out: null }; } }
  };
  // a market's cost of a round trip in price (the desk's own table) and its financing a night as a share of the price
  var MARKETS = { xau: { name: 'Gold', cost: 0.30, dec: 2, fin: [0.000148, 0] }, eurusd: { name: 'EUR/USD', cost: 0.00006, dec: 5 }, gbpusd: { name: 'GBP/USD', cost: 0.00008, dec: 5 }, usdjpy: { name: 'USD/JPY', cost: 0.008, dec: 3 }, audusd: { name: 'AUD/USD', cost: 0.00006, dec: 5 }, usdcad: { name: 'USD/CAD', cost: 0.00007, dec: 5 }, nas100: { name: 'Nasdaq 100', cost: 1.0, dec: 1 }, spx500: { name: 'S&P 500', cost: 0.4, dec: 1 } };
  var DEFAULTS = { sec: 14400, strategies: ['trend', 'pullback', 'breakout'], markets: Object.keys(MARKETS), start: 10000, riskPct: 0.5, slots: 4, atrN: 14, stopAtr: 2.5, sides: 'both',
    ladder: [[0, 3], [30, 2], [60, 1], [120, 0]], trailFrom: 1.5, trailBy: 1,
    protect: { cooldown: 2, guard: { look: 60, n: 4, stop: 30 }, low: { look: 180, n: 4, stop: 60 }, fall: { look: 120, n: 8, R: 6, stop: 60 } } };
  // settings from anywhere come back inside these limits: a stop is always there, the risk and the slots are capped
  function clean(c) {
    c = c && typeof c === 'object' ? c : {}; var D = DEFAULTS, n = function (v, d, lo, hi) { v = v === '' || v == null ? NaN : +v; return fin(v) ? Math.min(hi, Math.max(lo, v)) : d; }, o = { sec: [3600, 14400, 86400].indexOf(+c.sec) >= 0 ? +c.sec : D.sec };
    var pick = function (L, all, d) { var x = Array.isArray(L) ? all.filter(function (k) { return L.indexOf(k) >= 0; }) : []; return x.length ? x : d.slice(); };
    o.strategies = pick(c.strategies, Object.keys(STRATS), D.strategies); o.markets = pick(c.markets, Object.keys(MARKETS), D.markets);
    o.start = n(c.start, D.start, 100, 1e8); o.riskPct = n(c.riskPct, D.riskPct, 0.05, 2); o.slots = Math.round(n(c.slots, D.slots, 1, 10)); o.atrN = 14; o.stopAtr = n(c.stopAtr, D.stopAtr, 0.5, 10); o.sides = ['both', 'buy', 'sell'].indexOf(c.sides) >= 0 ? c.sides : 'both';
    var L = (Array.isArray(c.ladder) ? c.ladder : D.ladder).filter(function (r) { return Array.isArray(r) && fin(+r[0]) && fin(+r[1]) && +r[0] >= 0 && +r[1] >= 0; }).map(function (r) { return [Math.round(+r[0]), +r[1]]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 8); o.ladder = L.length ? L : D.ladder.map(function (r) { return r.slice(); });
    o.trailFrom = n(c.trailFrom, D.trailFrom, 0, 20); o.trailBy = n(c.trailBy, D.trailBy, 0.2, 20);
    if (c.protect === false) o.protect = null; else { var p = c.protect || {}, g = function (k, f) { if (p[k] === false) return null; var q = p[k] || {}, d = D.protect[k], z = {}; f.forEach(function (x) { z[x[0]] = n(q[x[0]], d[x[0]], x[1], x[2]); }); return z; };
      o.protect = { cooldown: Math.round(n(p.cooldown, D.protect.cooldown, 0, 500)), guard: g('guard', [['look', 1, 2000], ['n', 1, 50], ['stop', 1, 2000]]), low: g('low', [['look', 1, 5000], ['n', 1, 50], ['stop', 1, 2000]]), fall: g('fall', [['look', 1, 5000], ['n', 1, 200], ['R', 0.5, 100], ['stop', 1, 2000]]) }; }
    return o;
  }
  function fresh(cfg, at) { return { v: 1, start: cfg.start, eq: cfg.start, at: at || 0, seq: 0, open: [], wait: [], closed: [], locks: [] }; }
  function nights(a, b) { var n = 0; for (var d = Math.floor(a / NIGHT) * NIGHT + 79200; d < b; d += NIGHT) { if (d <= a) continue; var w = new Date(d * 1000).getUTCDay(); if (w >= 1 && w <= 5) n += w === 3 ? 3 : 1; } return n; }
  function ladderR(cfg, held) { var r = Infinity; cfg.ladder.forEach(function (x) { if (held >= x[0]) r = x[1]; }); return r; }
  function shut(st, cfg, p, px, t, why) {
    var M = MARKETS[p.m], f = M.fin ? M.fin[p.d > 0 ? 0 : 1] : 0.00008, cost = (M.cost + nights(p.t, t) * f * p.entry) / p.risk, R = p.d * (px - p.entry) / p.risk - cost, money = R * p.money;
    st.eq += money; st.closed.push({ id: p.id, m: p.m, s: p.s, d: p.d, t: p.t, entry: p.entry, stop0: p.stop0, exit: px, x: t, why: why, R: R, cost: cost, money: money, eq: st.eq, held: p.held }); st.open.splice(st.open.indexOf(p), 1);
  }
  // the protections, read from the closed trades when one closes; each writes a lock with its reason and its end
  function guard(st, cfg, t) {
    var P = cfg.protect; if (!P) return; var last = st.closed[st.closed.length - 1], s = cfg.sec, lock = function (scope, n, why) { st.locks.push({ m: scope, at: t, until: t + n * s, why: why }); };
    var since = function (n, m) { var L = []; for (var i = st.closed.length - 1; i >= 0 && st.closed[i].x > t - n * s; i--) if (!m || st.closed[i].m === m) L.push(st.closed[i]); return L.reverse(); }, sum = function (L) { return L.reduce(function (a, x) { return a + x.R; }, 0); };
    if (P.cooldown) lock(last.m, P.cooldown, 'Cooling down after a trade');
    if (P.guard) { var g = since(P.guard.look).filter(function (x) { return (x.why === 'stop' || x.why === 'trail') && x.R < 0; }); if (g.length >= P.guard.n && g[g.length - 1] === last) lock('all', P.guard.stop, g.length + ' losing stops in ' + P.guard.look + ' candles'); }
    if (P.low) { var q = since(P.low.look, last.m); if (q.length >= P.low.n && sum(q) < 0) lock(last.m, P.low.stop, q.length + ' trades lost ' + Math.abs(sum(q)).toFixed(1) + 'R together'); }
    if (P.fall) { var w = since(P.fall.look), e = 0, k = 0, f = 0; w.forEach(function (x) { e += x.R; k = Math.max(k, e); f = Math.max(f, k - e); }); if (w.length >= P.fall.n && k - e >= P.fall.R) lock('all', P.fall.stop, 'Down ' + (k - e).toFixed(1) + 'R from the peak'); }
  }
  function locked(st, m, t) { return st.locks.filter(function (l) { return l.until > t && (l.m === 'all' || l.m === m); })[0] || null; }
  function fill(st, cfg, m, b) {
    for (var i = st.wait.length - 1; i >= 0; i--) { var w = st.wait[i]; if (w.m !== m || w.t >= b.time) continue; st.wait.splice(i, 1);
      if (b.time - w.t > 5 * NIGHT) continue;   // a candle that comes days late (a feed gap) is not the next open
      var risk = cfg.stopAtr * w.atr, stop = b.open - w.d * risk; if (!(risk > 0) || !(stop > 0)) continue;
      st.open.push({ id: ++st.seq, m: m, s: w.s, d: w.d, t: b.time, entry: b.open, risk: risk, stop0: stop, stop: stop, best: b.open, held: 0, money: st.eq * cfg.riskPct / 100, last: b.open }); }
  }
  // one closed candle for one open trade: the stop first, then the ladder, then the trail for the NEXT candle
  function manage(st, cfg, p, b) {
    var d = p.d, first = b.time === p.t, why = p.stop === p.stop0 ? 'stop' : 'trail', k = ladderR(cfg, p.held), tgt = p.entry + d * k * p.risk;
    if (!first && p.leave) return shut(st, cfg, p, b.open, b.time, 'signal');
    if (!first && d * (b.open - p.stop) <= 0) return shut(st, cfg, p, b.open, b.time, why);
    if (!first && d * (b.open - tgt) >= 0) return shut(st, cfg, p, b.open, b.time, 'ladder');
    if (d > 0 ? b.low <= p.stop : b.high >= p.stop) return shut(st, cfg, p, p.stop, b.time + cfg.sec, why);
    var far = d > 0 ? b.high : b.low; if (fin(tgt) && d * (far - tgt) >= 0) return shut(st, cfg, p, tgt, b.time + cfg.sec, 'ladder');
    p.held++; p.last = b.close; if (d * (far - p.best) > 0) p.best = far;
    if (cfg.trailFrom > 0 && d * (p.best - p.entry) >= cfg.trailFrom * p.risk) { var s = p.best - d * cfg.trailBy * p.risk; if (d * (s - p.stop) > 0) p.stop = s; }
  }
  // bars: { market: [closed candles, oldest first] }; now: { market: the candle still forming } only opens what is waiting, at its open
  function advance(st, bars, cfg, now) {
    var K = cfg.markets.filter(function (m) { return bars[m] && bars[m].length > 220; }), X = {}, T = new Set(), was = st.at;
    // a market the settings no longer name still has its open trade managed to its end
    st.open.forEach(function (p) { if (K.indexOf(p.m) < 0 && bars[p.m] && bars[p.m].length) K.push(p.m); });
    K.forEach(function (m) { var B = bars[m], S = {}; cfg.strategies.forEach(function (k) { S[k] = STRATS[k].read(B); }); X[m] = { B: B, S: S, A: atr(B, cfg.atrN), i: 0 }; B.forEach(function (b) { if (b.time > was) T.add(b.time); }); });
    Array.from(T).sort(function (a, b) { return a - b; }).forEach(function (t) {
      var here = K.filter(function (m) { var x = X[m]; while (x.i < x.B.length && x.B[x.i].time < t) x.i++; return x.i < x.B.length && x.B[x.i].time === t; });
      here.forEach(function (m) { fill(st, cfg, m, X[m].B[X[m].i]); });
      here.forEach(function (m) { st.open.filter(function (p) { return p.m === m; }).forEach(function (p) { var n = st.closed.length; manage(st, cfg, p, X[m].B[X[m].i]); if (st.closed.length > n) guard(st, cfg, st.closed[n].x); }); });
      here.forEach(function (m) { var x = X[m], i = x.i, end = t + cfg.sec;
        st.open.forEach(function (p) { if (p.m === m && x.S[p.s] && x.S[p.s].out && x.S[p.s].out[i] === p.d) p.leave = true; });
        if (cfg.markets.indexOf(m) < 0 || x.A[i] == null || st.open.some(function (p) { return p.m === m; }) || st.wait.some(function (w) { return w.m === m; })) return;
        for (var q = 0; q < cfg.strategies.length; q++) { var s = cfg.strategies[q], d = x.S[s].sig[i]; if (!d || (cfg.sides === 'buy' && d < 0) || (cfg.sides === 'sell' && d > 0)) continue;
          if (st.open.length + st.wait.length >= cfg.slots) { st.full = (st.full || 0) + 1; return; } var l = locked(st, m, end); if (l) { st.held = (st.held || 0) + 1; return; }
          st.wait.push({ m: m, s: s, d: d, t: t, atr: x.A[i] }); return; } });
      st.at = t;
    });
    if (now) Object.keys(now).forEach(function (m) { if (now[m] && now[m].time > st.at) fill(st, cfg, m, now[m]); });
    st.locks = st.locks.filter(function (l) { return l.until > st.at - 60 * cfg.sec; });
    return st;
  }
  function numbers(L, start) {
    var n = L.length, R = L.map(function (x) { return x.R; }), sum = R.reduce(function (a, b) { return a + b; }, 0), g = 0, l = 0, w = 0, e = start || 1, pk = e, dd = 0, M = {};
    L.forEach(function (x) { if (x.R > 0) { g += x.R; w++; } else l -= x.R; e += x.money; pk = Math.max(pk, e); dd = Math.max(dd, (pk - e) / pk); var k = new Date(x.x * 1000).toISOString().slice(0, 7); M[k] = (M[k] || 0) + x.R; });
    // t over months, empty months of the span counted as 0: trades that overlap are not separate evidence
    var keys = Object.keys(M).sort(), v = []; if (keys.length) { var y = +keys[0].slice(0, 4), m = +keys[0].slice(5), end = keys[keys.length - 1]; for (;;) { var k = y + '-' + String(m).padStart(2, '0'); v.push(M[k] || 0); if (k >= end) break; if (++m > 12) { m = 1; y++; } } }
    var mu = v.reduce(function (a, b) { return a + b; }, 0) / (v.length || 1), sd = Math.sqrt(v.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / Math.max(1, v.length - 1));
    return { n: n, won: n ? w / n : null, mean: n ? sum / n : null, total: sum, pf: l > 0 ? g / l : null, t: v.length > 5 && sd > 0 ? mu / sd * Math.sqrt(v.length) : null, months: v.length, fall: dd, ret: start ? (e - start) / start : null };
  }
  function by(L, key) { var o = {}; L.forEach(function (x) { (o[x[key]] = o[x[key]] || []).push(x); }); return o; }
  function backtest(bars, raw, from) { var cfg = clean(raw), st = fresh(cfg, from || 0); advance(st, bars, cfg); return { cfg: cfg, state: st, stats: numbers(st.closed, cfg.start) }; }
  var api = { STRATS: STRATS, MARKETS: MARKETS, DEFAULTS: DEFAULTS, clean: clean, fresh: fresh, advance: advance, backtest: backtest, numbers: numbers, by: by, locked: locked, ladderR: ladderR, ema: ema, rsi: rsi, atr: atr, adx: adx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MXBot = api;
})(typeof window !== 'undefined' ? window : this);
