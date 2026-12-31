// Markets (10 Dec 2026): pick a currency or market, see everything about it. Detail: docs/notes/desk.md "Markets".
// Public: candles (/md/bars) and live quotes (/md/stream). Members: the council's macro files through /cdata (forecast, COT, week ahead).
// Every figure is computed in the browser from the candles; nothing is stored but the last market, horizon and strength period chosen (per viewer, localStorage).
// The reading is a count of signs, not advice and not a tested edge (CLAUDE.md rule 4): the page says so where it shows it.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { return v != null && isFinite(+v); };

  // ---- the catalogue: page key (as /md/bars), name, decimals (api/_oanda.js), group, the currencies whose events move it
  var CCY = {
    USD: ['US dollar', 'Federal Reserve'], EUR: ['Euro', 'European Central Bank'], GBP: ['British pound', 'Bank of England'],
    JPY: ['Japanese yen', 'Bank of Japan'], AUD: ['Australian dollar', 'Reserve Bank of Australia'], NZD: ['New Zealand dollar', 'Reserve Bank of New Zealand'],
    CAD: ['Canadian dollar', 'Bank of Canada'], CHF: ['Swiss franc', 'Swiss National Bank'], MXN: ['Mexican peso', 'Bank of Mexico'],
    ZAR: ['South African rand', 'South African Reserve Bank'], SEK: ['Swedish krona', 'Riksbank'], NOK: ['Norwegian krone', 'Norges Bank'],
    SGD: ['Singapore dollar', 'Monetary Authority of Singapore'], HKD: ['Hong Kong dollar', 'Hong Kong Monetary Authority'],
    CNH: ['Chinese yuan (offshore)', "People's Bank of China"], TRY: ['Turkish lira', 'Central Bank of Turkey'], PLN: ['Polish zloty', 'National Bank of Poland']
  };
  var nm = function (c) { return CCY[c][0] === 'Euro' ? 'euro' : CCY[c][0]; };
  var FX = { majors: 'eurusd gbpusd usdjpy audusd nzdusd usdcad usdchf' };
  // currencies (10 Dec 2026, owner: "i dont want cross currencies i want one currency only and the stats and fundamentals about them"):
  // each currency on its own, as an equal-weight index of its value against the eight majors (itself left out), built in the browser
  // from the dollar pairs' candles; 100 = its level at the close of 2019. No pair is listed; an old ?s=<pair> opens its non-dollar currency.
  var MAJ = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'], EXO = ['MXN', 'ZAR', 'SEK', 'NOK', 'SGD', 'HKD', 'CNH', 'TRY', 'PLN'];
  var DP = {};   // a currency's dollar pair: its key on /md/bars and whether the dollar comes first (then 1 / price is its value in dollars)
  MAJ.concat(EXO).forEach(function (c) { if (c === 'USD') return; var first = ['EUR', 'GBP', 'AUD', 'NZD'].indexOf(c) >= 0; DP[c] = { k: first ? c.toLowerCase() + 'usd' : 'usd' + c.toLowerCase(), inv: !first, name: first ? c + '/USD' : 'USD/' + c }; });
  var OTHER = [
    ['xau', 'Gold', 3, 'Metals', ['USD'], 'XAU', 'Spot gold in US dollars'], ['xag', 'Silver', 4, 'Metals', ['USD'], 'XAG', 'Spot silver in US dollars'],
    ['xpt', 'Platinum', 3, 'Metals', ['USD'], 'XPT', 'Spot platinum in US dollars'], ['xpd', 'Palladium', 3, 'Metals', ['USD'], 'XPD', 'Spot palladium in US dollars'],
    ['xcu', 'Copper', 5, 'Metals', ['USD'], 'CU', 'Copper in US dollars a pound'],
    ['nas100', 'Nasdaq 100', 1, 'Indices', ['USD'], 'NQ', 'US tech index, CFD'], ['spx500', 'S&P 500', 1, 'Indices', ['USD'], 'SPX', 'US large caps, CFD'],
    ['us30', 'Dow Jones 30', 1, 'Indices', ['USD'], 'DJ', 'US blue chips, CFD'], ['us2000', 'Russell 2000', 2, 'Indices', ['USD'], 'RUT', 'US small caps, CFD'],
    ['de40', 'Germany 40', 1, 'Indices', ['EUR'], 'DAX', 'German large caps, CFD'], ['uk100', 'UK 100', 1, 'Indices', ['GBP'], 'FTSE', 'UK large caps, CFD'],
    ['eu50', 'Euro Stoxx 50', 1, 'Indices', ['EUR'], 'SX5', 'Euro-area large caps, CFD'], ['fr40', 'France 40', 1, 'Indices', ['EUR'], 'CAC', 'French large caps, CFD'],
    ['jp225', 'Japan 225', 1, 'Indices', ['JPY', 'USD'], 'NKY', 'Japanese large caps in US dollars, CFD'], ['au200', 'Australia 200', 1, 'Indices', ['AUD'], 'ASX', 'Australian large caps, CFD'],
    ['hk33', 'Hong Kong 33', 1, 'Indices', ['HKD', 'CNH'], 'HSI', 'Hong Kong large caps, CFD'],
    ['bco', 'Brent crude', 3, 'Energy', ['USD'], 'BRN', 'Brent crude oil in US dollars a barrel'], ['wtico', 'WTI crude', 3, 'Energy', ['USD'], 'WTI', 'US crude oil in US dollars a barrel'],
    ['natgas', 'Natural gas', 3, 'Energy', ['USD'], 'NG', 'US natural gas in US dollars']
  ];
  // crypto (10 Dec 2026, owner: "u forgot crypto"): Kraken's candles through /md/bars?src=kraken (as X Charts), its public ticker for
  // the live quote; open every day of the week, so no Sunday candle is dropped
  var CRYPTO = [
    ['btc', 'Bitcoin', 1, 'Crypto', ['USD'], 'BTC', 'Bitcoin in US dollars, Kraken', 'XBTUSD'], ['eth', 'Ether', 2, 'Crypto', ['USD'], 'ETH', 'Ether in US dollars, Kraken', 'ETHUSD'],
    ['sol', 'Solana', 2, 'Crypto', ['USD'], 'SOL', 'Solana in US dollars, Kraken', 'SOLUSD'], ['xrp', 'XRP', 4, 'Crypto', ['USD'], 'XRP', 'XRP in US dollars, Kraken', 'XRPUSD']
  ];
  var MK = [], BY = Object.create(null);
  MAJ.concat(EXO).forEach(function (c) {
    var m = { k: c.toLowerCase(), name: CCY[c][0], ccy: c, cur: true, dec: 2, grp: MAJ.indexOf(c) >= 0 ? 'Major currencies' : 'Other currencies', fx: false, legs: [c], tag: c,
      desc: 'Index against the other major currencies, 100 = the close of 2019' };
    MK.push(m); BY[m.k] = m;
  });
  OTHER.concat(CRYPTO).forEach(function (r) { var m = { k: r[0], name: r[1], dec: r[2], grp: r[3], fx: false, legs: r[4], tag: r[5], desc: r[6], kr: r[7] || null }; MK.push(m); BY[r[0]] = m; });
  var isCry = function (k) { return !!(BY[k] && BY[k].kr); };
  var yearDays = function (k) { return isCry(k) ? 365 : 252; };   // crypto trades every day: a year of it is 365 daily candles (23 Dec 2026)
  // council keys (macro/forecast.json assets, macro/cot.json markets)
  var STRAT = { xau: 'gold', eurusd: 'eurusd', usdjpy: 'usdjpy', nas100: 'nq', spx500: 'es' };
  var COTK = { EUR: 'eur', GBP: 'gbp', JPY: 'jpy', AUD: 'aud', NZD: 'nzd', CAD: 'cad', CHF: 'chf', xau: 'gold', xag: 'silver', nas100: 'nq', spx500: 'es' };
  var GROUPS = ['Major currencies', 'Other currencies', 'Metals', 'Indices', 'Crypto', 'Energy'];
  var CSTRAT = { EUR: 'eurusd', JPY: 'usdjpy' }, PNAME = { eurusd: 'EUR/USD', usdjpy: 'USD/JPY' };   // the strategist's pairs, read for one currency
  // an old address or saved choice that names a pair: its non-dollar currency
  function legacy(k) { k = String(k || '').toLowerCase(); if (BY[k]) return k; if (/^[a-z]{6}$/.test(k)) { var b = k.slice(0, 3).toUpperCase(), q = k.slice(3).toUpperCase(); if (CCY[b] && CCY[q]) return (b === 'USD' ? q : b).toLowerCase(); } return null; }

  // ---- formatting
  var fmt = function (v, d) { return num(v) ? (+v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; };
  var sgn = function (v) { return v > 0 ? '+' : v < 0 ? '−' : ''; };
  var pc = function (v, d) { if (!num(v)) return '—'; var t = Math.abs(v * 100).toFixed(d == null ? 2 : d); if (+t >= 1000) return sgn(v) + Math.round(+t).toLocaleString('en-GB') + '%'; return (+t === 0 ? '' : sgn(v)) + t + '%'; };
  var cls = function (v) { return !num(v) || Math.abs(v) < 5e-5 ? 'flat' : v > 0 ? 'up' : 'down'; };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var when = function (t) { var d = new Date(t * 1000); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  var clock = function (t) { var d = new Date(t * 1000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  // ---- maths on candles
  function ema(xs, n) { var k = 2 / (n + 1), out = [], e = null; for (var i = 0; i < xs.length; i++) { e = e == null ? xs[i] : xs[i] * k + e * (1 - k); out.push(i >= n - 1 ? e : null); } return out; }
  function rsi(cl, n) { if (cl.length <= n) return null; var g = 0, l = 0; for (var i = 1; i <= n; i++) { var d = cl[i] - cl[i - 1]; if (d > 0) g += d; else l -= d; } g /= n; l /= n; for (i = n + 1; i < cl.length; i++) { d = cl[i] - cl[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; } return l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  function atr(b, n) { if (b.length <= n) return null; var tr = function (i) { return Math.max(b[i].high - b[i].low, Math.abs(b[i].high - b[i - 1].close), Math.abs(b[i].low - b[i - 1].close)); }; var a = 0; for (var i = 1; i <= n; i++) a += tr(i); a /= n; for (i = n + 1; i < b.length; i++) a = (a * (n - 1) + tr(i)) / n; return a; }
  function sd(xs) { if (xs.length < 2) return null; var m = xs.reduce(function (s, x) { return s + x; }, 0) / xs.length; return Math.sqrt(xs.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (xs.length - 1)); }
  function closeAt(b, t) { var c = null; for (var i = 0; i < b.length && b[i].time <= t; i++) c = b[i].close; return c; }
  // OANDA's UTC-aligned daily candles include a short Sunday candle for forex: it is part of Monday's week but too small to be a "day"
  function months(b) {
    var out = [], key = function (t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
    b.forEach(function (x) {
      var k = key(x.time), o = out[out.length - 1];
      if (o && o.k === k) { o.high = Math.max(o.high, x.high); o.low = Math.min(o.low, x.low); o.close = x.close; }
      else { var d = new Date(x.time * 1000); out.push({ k: k, time: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000, open: x.open, high: x.high, low: x.low, close: x.close }); }
    });
    return out;
  }
  function days(b) { return b.filter(function (x, i) { return i === b.length - 1 || new Date(x.time * 1000).getUTCDay() !== 0; }); }

  // ---- state
  var S = { k: null, seq: 0, D: null, M: null, last: null, bid: null, ask: null, tick: 0, es: null, hz: 'swing', tf: '1d', chart: null, series: null, lines: [], me: undefined, council: null };
  try { var h = localStorage.getItem('mkHz'); if (h === 'invest') S.hz = h; } catch (e) {}

  // ---- the list
  function renderList(q) {
    q = String(q || '').trim().toLowerCase();
    var hit = function (m) { if (!q) return true; var hay = (m.k + ' ' + m.name + ' ' + m.desc + ' ' + m.grp + ' ' + m.legs.map(function (c) { return c + ' ' + (CCY[c] ? CCY[c][0] : ''); }).join(' ')).toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); };
    var html = '', one = function (m) { return '<button type="button" class="mk" data-k="' + m.k + '"' + (m.k === S.k ? ' aria-current="true"' : '') + '><span class="badge" aria-hidden="true">' + esc(m.tag) + '</span><span><b>' + esc(m.name) + '</b><small>' + esc(m.cur ? CCY[m.ccy][1] : m.fx ? CCY[m.base][0] + ' \u00b7 ' + CCY[m.quote][0] : m.desc) + '</small></span></button>'; };
    var wl = WATCH.map(function (k) { return BY[k]; }).filter(function (m) { return m && hit(m); });
    if (wl.length) html += '<p class="grp">Your watchlist</p>' + wl.map(one).join('');
    GROUPS.forEach(function (g) {
      var ms = MK.filter(function (m) { return m.grp === g && hit(m); }); if (!ms.length) return;
      html += '<p class="grp">' + esc(g) + '</p>' + ms.map(one).join('');
    });
    $('list').innerHTML = html || '<p class="grp">No market matches</p>';
  }

  // ---- data
  // a dollar pair's candles, fetched once a visit per timeframe (the index of every currency reads the same seven pairs)
  var PC = {};
  // today's candle stays in, marked live, as on every other market: without it a currency's "since the previous close" was measured from the day before (23 Dec 2026)
  function pairBars(k, tf, n) {
    var key = k + '|' + tf, o = PC[key];
    if (!o || o.n < n) {
      var p = fetch('/md/bars?sym=' + k + '&tf=' + tf + '&n=' + n).then(function (r) { if (!r.ok) throw new Error('candles ' + r.status); return r.json(); })
        .then(function (j) { var b = (j.bars || []).filter(function (x) { return num(x.close); }); return tf === '1d' ? days(b) : b; });
      o = PC[key] = { n: n, p: p }; p.catch(function () { if (PC[key] === o) delete PC[key]; });
    }
    return o.p;
  }
  function basket(c) { return MAJ.filter(function (o) { return o !== c; }); }
  function needOf(c) { return [c].concat(basket(c)).filter(function (x) { return x !== 'USD'; }); }
  // the index from candles keyed by time, one map a currency: log(value of c) less the mean log value of the basket. Open and close are
  // exact; the high and low are estimates (c's own extreme against the basket's closes; for the dollar, the basket's extremes)
  function buildIdx(c, M, base) {
    var need = needOf(c), B = basket(c), first = M[need[0]] || {};
    return Object.keys(first).filter(function (t) { return need.every(function (cc) { return M[cc][t]; }); }).map(Number).sort(function (a, b) { return a - b; }).map(function (t) {
      var v = function (cc, f) { if (cc === 'USD') return 1; var b = M[cc][t], d = DP[cc]; return d.inv ? 1 / b[f === 'high' ? 'low' : f === 'low' ? 'high' : f] : b[f]; };
      var L = function (fc, fo) { var sm = 0; B.forEach(function (o) { sm += Math.log(v(o, fo)); }); return Math.log(v(c, fc)) - sm / B.length; };
      var o = L('open', 'open'), cl = L('close', 'close'), h = c === 'USD' ? L('close', 'low') : L('high', 'close'), lo = c === 'USD' ? L('close', 'high') : L('low', 'close');
      var e = function (x) { return 100 * Math.exp(x - base); };
      var bar = { time: t, open: e(o), high: e(Math.max(o, cl, h)), low: e(Math.min(o, cl, lo)), close: e(cl) };
      if (need.some(function (cc) { return M[cc][t].live; })) bar.live = true;
      return bar;
    });
  }
  function byTime(L) { var o = {}; L.forEach(function (b) { o[b.time] = b; }); return o; }
  // 100 = the close of 2019 (the monthly candle that starts before 25 Dec 2019), else the first month all the pairs share
  var IB = {};
  function idxBase(c) {
    if (IB[c]) return IB[c];
    var need = needOf(c);
    IB[c] = Promise.all(need.map(function (x) { return pairBars(DP[x].k, '1M', 240); })).then(function (x) {
      var M = {}; need.forEach(function (cc, i) { M[cc] = byTime(x[i]); });
      var raw = buildIdx(c, M, 0), cut = Date.UTC(2019, 11, 25) / 1000, ref = null;
      raw.forEach(function (b) { if (b.time < cut) ref = b; }); ref = ref || raw[0];
      return ref ? Math.log(ref.close / 100) : 0;
    });
    IB[c].catch(function () { delete IB[c]; });
    return IB[c];
  }
  function indexBars(c, tf, n) {
    var need = needOf(c);
    return Promise.all([idxBase(c)].concat(need.map(function (x) { return pairBars(DP[x].k, tf, n); }))).then(function (x) {
      var M = {}; need.forEach(function (cc, i) { M[cc] = byTime(x[i + 1]); }); return buildIdx(c, M, x[0]);
    });
  }
  // the currency against each other one over n daily closes (log change of the cross), and its dollar pair's last close
  function crossMoves(c, n) {
    var need = needOf(c);
    return Promise.all(need.map(function (x) { return pairBars(DP[x].k, '1d', 1300); })).then(function (x) {
      var val = { USD: [1, 1] }; need.forEach(function (cc, i) { var D = x[i], d = DP[cc]; if (D.length > n) { var a = D[D.length - 1 - n].close, b = D[D.length - 1].close; val[cc] = d.inv ? [1 / a, 1 / b] : [a, b]; } });
      var out = []; if (!val[c]) return null;
      MAJ.forEach(function (o) { if (o === c || !val[o]) return; var ch = Math.log(val[c][1] / val[o][1]) - Math.log(val[c][0] / val[o][0]); if (num(ch)) out.push({ cc: o, ch: ch }); });
      out.sort(function (a, b) { return b.ch - a.ch; });
      var own = c === 'USD' ? x[need.indexOf('EUR')] : x[0];
      return { L: out, pair: c === 'USD' ? 'EUR/USD' : DP[c].name, px: own && own.length ? own[own.length - 1].close : null, pdec: (c === 'USD' ? 'EUR' : c) === 'JPY' || DP[c === 'USD' ? 'EUR' : c].inv && own && own.length && own[own.length - 1].close > 20 ? 3 : 5 };
    });
  }
  function bars(k, tf, n) {
    if (BY[k] && BY[k].cur) return indexBars(BY[k].ccy, tf, tf === '1d' ? Math.max(n, 1300) : n);
    if (isCry(k)) {
      // Kraken gives its last 720 candles a read and no monthly candle: a month is built from the weekly candles that start in it
      var mo = tf === '1M';
      return fetch('/md/bars?src=kraken&sym=' + encodeURIComponent(k) + '&tf=' + (mo ? '1w' : tf)).then(function (r) { if (!r.ok) throw new Error('candles ' + r.status); return r.json(); }).then(function (j) {
        var b = (j.bars || []).filter(function (x) { return num(x.close); }); return mo ? months(b) : b;
      });
    }
    return fetch('/md/bars?sym=' + encodeURIComponent(k) + '&tf=' + tf + '&n=' + n).then(function (r) { if (!r.ok) throw new Error('candles ' + r.status); return r.json(); }).then(function (j) { return (j.bars || []).filter(function (b) { return num(b.close); }); });
  }
  // a read that fails hands back the last copy, and an unchanged file is not downloaded again (its ETag goes with the question), as on the Desk (23 Dec 2026)
  var GOT = {};
  function cdata(p) {
    var had = GOT[p];
    return fetch('/cdata/' + p, { credentials: 'same-origin', cache: 'no-store', headers: had && had.tag ? { 'If-None-Match': had.tag } : {} }).then(function (r) {
      if (r.status === 304 && had) return had.t;
      if (r.ok) return r.text().then(function (t) { GOT[p] = { t: t, tag: r.headers.get('ETag') || '' }; return t; });
      if (r.status < 500) { delete GOT[p]; return null; } throw 0;
    }).catch(function () { return had ? had.t : null; }).then(function (t) { try { return t == null ? null : JSON.parse(t); } catch (e) { return null; } });
  }
  function council() {
    if (S.council) return S.council;
    S.council = (window.MX_ME || Promise.resolve(null)).then(function (me) {
      S.me = me || null; if (!me) return null;
      return Promise.all([cdata('macro/forecast.json'), cdata('macro/cot.json'), cdata('macro/week-ahead.json'), cdata('macro/cache.json'), cdata('macro/hard-data.json'), cdata('macro/cbrates.json'), cdata('macro/options.json'), cdata('macro/market-news.json'), cdata('macro/correlations.json'), cdata('macro/backdrop.json'), cdata('macro/world.json'), cdata('macro/crucial.json'), cdata('macro/positioning.json'), cdata('macro/inventories.json'), cdata('macro/us-economy.json')]).then(function (x) { return { f: x[0], cot: x[1], wa: x[2], cache: x[3], hard: x[4], cbr: x[5], opt: x[6], news: x[7], corr: x[8], bd: x[9], wd: x[10], kd: x[11], ps: x[12], inv: x[13], us: x[14] }; }).then(freshRates);
    });
    return S.council;
  }

  // ---- currency strength: the eight majors from the seven dollar pairs' daily closes (public candles, loaded once a visit)
  var SP = { '1': ['1 day', 1], '5': ['1 week', 5], '21': ['1 month', 21], '63': ['3 months', 63] };
  S.sp = '21'; try { var sp0 = localStorage.getItem('mkSp'); if (SP[sp0]) S.sp = sp0; } catch (e) {}
  function strength(n) {
    // log change of each currency in dollars over n daily closes; a currency's strength = its average change against the other seven
    var R = S.str; if (!R) return null; var r = { USD: 0 }, ok = true;
    FX.majors.split(' ').forEach(function (k) {
      var D = R[k]; if (!D || D.length <= n) { ok = false; return; }
      var ch = Math.log(D[D.length - 1].close / D[D.length - 1 - n].close), b = k.slice(0, 3).toUpperCase(), q = k.slice(3).toUpperCase();
      if (q === 'USD') r[b] = ch; else r[q] = -ch;
    });
    if (!ok) return null;
    var sum = MAJ.reduce(function (a, c) { return a + r[c]; }, 0);
    return MAJ.map(function (c) { return { cc: c, v: (8 * r[c] - sum) / 7 * 100 }; }).sort(function (a, b) { return b.v - a.v; });
  }
  function drawStrength() {
    var box = $('st'), m = BY[S.k]; if (!box || !m) return;
    if (S.str === undefined) { box.innerHTML = '<p class="sub skel" style="height:120px"></p>'; return; }
    var L = strength(SP[S.sp][1]);
    if (!L) { box.innerHTML = '<p class="sub">The dollar pairs\' candles did not load; currency strength needs all seven.</p>'; return; }
    var mx = Math.max.apply(null, L.map(function (x) { return Math.abs(x.v); })) || 1, legs = m.legs;
    var rows = L.map(function (x, i) {
      var w = Math.abs(x.v) / mx * 50, on = legs.indexOf(x.cc) >= 0;
      return '<li' + (on ? ' class="on"' : '') + '><span class="cc">' + (i + 1) + '. ' + x.cc + '</span><span class="zb"><i class="' + (x.v >= 0 ? 'p' : 'n') + '" style="' + (x.v >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w.toFixed(1) + '%"></i></span><b class="' + (x.v >= 0 ? 'up' : 'down') + '">' + (x.v >= 0 ? '+' : '−') + Math.abs(x.v).toFixed(2) + '%</b></li>';
    }).join('');
    var top = L[0], bot = L[L.length - 1], span = SP[S.sp][0], best = top.cc.toLowerCase();
    var rank = function (c) { for (var i = 0; i < L.length; i++) if (L[i].cc === c) return i + 1; return 0; };
    var mine = '';
    if (m.cur) {
      mine = rank(m.ccy) ? 'The ' + esc(nm(m.ccy)) + ' ranks <b>' + ord(rank(m.ccy)) + '</b> of the eight majors over ' + span + '.' : 'The ' + esc(nm(m.ccy)) + ' is not among the eight majors; its index above measures it against them.';
    } else if (m.fx && rank(m.base) && rank(m.quote)) {
      var rb = rank(m.base), rq = rank(m.quote);
      mine = 'For ' + esc(m.name) + ': the ' + esc(nm(m.base)) + ' ranks <b>' + ord(rb) + '</b> of 8 and the ' + esc(nm(m.quote)) + ' <b>' + ord(rq) + '</b>; with the ' + (rb < rq ? 'stronger currency first, the pair rose' : 'weaker currency first, the pair fell') + ' over ' + span + '.';
    } else if (m.fx) {
      var one = rank(m.base) ? m.base : rank(m.quote) ? m.quote : null;
      mine = one ? 'For ' + esc(m.name) + ': the ' + esc(nm(one)) + ' is <b>' + ord(rank(one)) + '</b> of the eight majors over ' + span + '; the ' + esc(nm(one === m.base ? m.quote : m.base)) + ' is not among them.' : 'Neither currency of ' + esc(m.name) + ' is among the eight majors.';
    } else if (legs.some(function (c) { return rank(c); })) {
      mine = esc(m.name) + ' is priced in ' + legs.filter(function (c) { return rank(c); }).map(function (c) { return 'the ' + esc(nm(c)) + ' (' + ord(rank(c)) + ' of 8)'; }).join(' and ') + '; a weak pricing currency tends to lift what is priced in it.';
    }
    box.innerHTML = '<p class="sub st-lead">Over ' + span + ' the strongest is the <b>' + esc(nm(top.cc)) + '</b>, the weakest the <b>' + esc(nm(bot.cc)) + '</b>' + (best && best !== S.k ? ': <a href="?s=' + best + '" data-k="' + best + '">see the ' + esc(nm(top.cc)) + '</a>' : '') + '. ' + mine + '</p><ol class="zr">' + rows + '</ol>';
  }
  function loadStrength(quiet) {
    if (!quiet) { S.str = undefined; drawStrength(); }
    Promise.all(FX.majors.split(' ').map(function (k) { return bars(k, '1d', 90).then(days).catch(function () { return null; }); })).then(function (x) {
      var o = {}; FX.majors.split(' ').forEach(function (k, i) { if (x[i]) o[k] = x[i]; else if (quiet && S.str && S.str[k]) o[k] = S.str[k]; }); S.str = o; drawStrength(); if (MONS.on) drawFx();
    });
  }

  // ---- choose a market
  // a card that needs the candles says so under its heading when they did not load
  function noPx(id) {
    var h = $(id + '-t'), head = h && h.closest('.card-head'); if (!head) return;
    var p = document.createElement('p'); p.className = 'sub no-px'; p.textContent = 'Waits for the prices, which did not load.'; head.after(p);
  }
  function choose(k, push) {
    var m = BY[k]; if (!m) return; S.k = k; var my = ++S.seq;
    if (push && (MONS.on || PAN.on)) setMode(false);
    try { localStorage.setItem('mkLast', k); } catch (e) {} watchStar(); alertDraw(); drawNow(); ['rk-e', 'rk-s', 'rk-t'].forEach(function (id) { if ($(id)) $(id).value = ''; }); if ($('rk-out')) $('rk-out').innerHTML = '';
    var u = new URL(location.href); u.searchParams.set('s', k); history[push ? 'pushState' : 'replaceState'](null, '', u.pathname + u.search);
    document.title = m.name + ' · Markets · Aureum Desk';
    renderList($('q').value);
    $('m-badge').textContent = m.tag; $('m-name').textContent = m.name; $('m-desc').textContent = m.cur ? m.desc + ' · ' + CCY[m.ccy][1] : m.desc;
    var pk = m.cur ? (m.ccy === 'USD' ? 'eurusd' : DP[m.ccy].k) : k;
    ['lk-pro', 'lk-chart'].forEach(function (id) { $(id).href = '/pro?s=' + encodeURIComponent(pk); });
    $('lk-pro').textContent = m.cur ? (m.ccy === 'USD' ? 'EUR/USD' : DP[m.ccy].name) + ' in X Charts →' : 'Open in X Charts →';
    S.cross = null; if (m.cur) crossMoves(m.ccy, 21).then(function (X) { if (my === S.seq) { S.cross = X; paintQuote(); } }).catch(function () {});
    S.bad = false; S.D = S.M = null; S.last = S.bid = S.ask = null; S.tick = 0;
    ['m-px', 'm-bid', 'm-ask', 'm-spr'].forEach(function (id) { $(id).textContent = '—'; $(id).classList.add('skel'); });
    $('m-chg').textContent = ''; $('m-range').innerHTML = ''; $('m-glance').innerHTML = ''; $('m-time').textContent = '';
    ['pf', 'tc', 'lv', 'hs-m', 'hs-kv', 'rd-f', 'pl', 'fd'].forEach(function (id) { $(id).innerHTML = ''; });
    if ($('opcard')) $('opcard').hidden = true;
    if ($('nwcard')) $('nwcard').hidden = true;
    if ($('crcard')) $('crcard').hidden = true;
    if ($('bdcard')) $('bdcard').hidden = true;
    if ($('drcard')) $('drcard').hidden = true;
    if ($('kdcard')) $('kdcard').hidden = true;
    if ($('pscard')) $('pscard').hidden = true;
    document.querySelectorAll('.no-px').forEach(function (x) { x.remove(); });
    $('hs-lead').textContent = ''; $('rd-lean').textContent = '—'; $('rd-sum').textContent = 'Reading the candles…';
    drawFund(S.cdat); drawStrength(); $('ck').innerHTML = '<p class="sub skel" style="height:120px"></p>';
    stream(k);
    loadChart();
    Promise.all([bars(k, '1d', 1300), bars(k, '1M', 240).catch(function () { return []; })]).then(function (x) {
      if (my !== S.seq) return;
      S.D = isCry(k) ? x[0] : days(x[0]); S.M = x[1];
      if (!S.D.length) throw new Error('no candles');
      if (S.last == null) S.last = S.D[S.D.length - 1].close;
      drawAll(); drawDrivers();
      council().then(function (c) { if (my === S.seq) drawCouncil(c); });
    }).catch(function (e) {
      if (my !== S.seq) return; S.bad = true;
      $('rd-sum').textContent = 'The prices did not load. ';
      var rb = document.createElement('button'); rb.type = 'button'; rb.className = 'rd-again'; rb.textContent = 'Try again'; rb.onclick = function () { choose(k); }; $('rd-sum').appendChild(rb);
      ['m-px', 'm-bid', 'm-ask', 'm-spr'].forEach(function (id) { $(id).classList.remove('skel'); });
      // 23 Dec 2026: the news, the fundamentals, the macro read and positioning need no candles: they show even so
      $('ck').innerHTML = ''; ['ck', 'pl', 'pf', 'tc', 'lv', 'hs'].forEach(noPx);
      council().then(function (c) { if (my !== S.seq) return; [drawMacro, drawFund, drawOptions, drawNews, drawCorr, drawBackdrop, drawCrucial, drawPos].forEach(function (f) { try { f(c); } catch (x) {} }); });
    });
    document.getElementById('side').classList.remove('open'); $('picker').setAttribute('aria-expanded', 'false');
  }

  function drawCouncil(c) { drawMacro(c); drawFund(c); drawReading(); drawPlan(); drawCheck(); drawOptions(c); drawNews(c); drawCorr(c); drawBackdrop(c); drawCrucial(c); drawPos(c); }
  // ---- a page left open (23 Dec 2026): the candles and the council's files were read once a visit, so the next day "since the previous close" still counted from the day before,
  // and a read that had failed stayed failed. Now: again every 10 minutes and at the start of a UTC day (the monitor's 44 markets every 30), after a minute when something is missing,
  // and when the reader comes back to the tab; quietly, with the numbers on screen until the new ones are in. `upDue` is pure.
  function upDue(now, at, missing) { return Math.floor(now / 864e5) !== Math.floor(at / 864e5) || now - at >= (missing ? 6e4 : 6e5); }
  // the week's releases, or null when the file did not come: "no release" may only be said after reading the calendar (a stop can depend on it)
  function calOf(c) { var L = c && c.cache && c.cache.cal; return Array.isArray(L) && L.length ? L : null; }
  function weekOf(c) { var L = c && c.wa && c.wa.days; return Array.isArray(L) ? L : null; }
  var NOCAL = 'The calendar could not be read just now, so a release may be close: check it before a trade.';
  var UP = { at: Date.now(), mon: Date.now() };
  function empty(c) { return !!S.me && (!c || Object.keys(c).every(function (k) { return c[k] == null; })); }
  function refresh() {
    var now = Date.now(); if (document.hidden || !S.k || !upDue(now, UP.at, S.bad || (S.cdat !== undefined && (empty(S.cdat) || !!S.me && (!calOf(S.cdat) || !weekOf(S.cdat)))))) return;
    var monDue = upDue(now, UP.mon, false) && (now - UP.mon >= 18e5 || Math.floor(now / 864e5) !== Math.floor(UP.mon / 864e5)); UP.at = now;
    PC = {}; S.council = null; loadStrength(true);
    if (monDue && !MONS.busy) { UP.mon = now; MONS.started = false; if (MONS.on) loadMonitor(); if (PAN.on) PAN.keys.forEach(function (k) { panelLoad(k, true); }); else PAN.rows = {}; }
    if (S.bad) { choose(S.k); return; }
    if (!S.D) return;
    var k = S.k, my = S.seq, m = BY[k], old = S.M;
    Promise.all([bars(k, '1d', 1300), bars(k, '1M', 240).catch(function () { return old; }), m.cur ? crossMoves(m.ccy, 21).catch(function () { return S.cross; }) : null]).then(function (x) {
      if (my !== S.seq) return; var D = isCry(k) ? x[0] : days(x[0]); if (!D.length) return;
      S.D = D; S.M = x[1]; S.cross = x[2]; if (!(S.tick && now / 1000 - S.tick < 120)) S.last = D[D.length - 1].close;
      drawAll(); drawDrivers(); loadChart(true);
    }).catch(function () {}).then(council).then(function (c) { if (my === S.seq) drawCouncil(c); });
  }
  setInterval(refresh, 20000); document.addEventListener('visibilitychange', refresh);

  // ---- live quotes
  var quoteVersion = 0;
  function stopQuotes() {
    quoteVersion++;
    if (S.es) { S.es.onmessage = S.es.onerror = null; S.es.close(); S.es = null; }
    if (S.kt) { clearInterval(S.kt); S.kt = null; }
  }
  function syncQuotes() {
    if (!S.k || !BY[S.k]) return;
    if (document.hidden) {
      // Retain a selected market's live alert. Other alerts keep their own background check.
      if (!ALERTS.some(function (a) { return a.k === S.k; })) stopQuotes();
    } else if (!S.es && !S.kt) stream(S.k);
  }
  document.addEventListener('visibilitychange', syncQuotes);
  window.addEventListener('pagehide', stopQuotes);
  window.addEventListener('pageshow', function (e) { if (e.persisted) syncQuotes(); });
  function stream(k) {
    stopQuotes();
    if (document.hidden && !(ALERTS || []).some(function (a) { return a.k === k; })) return;
    var version = quoteVersion;
    if (BY[k].cur) {
      // a currency: no single quote stream; its index from the dollar pairs' last one-minute closes, every 30 seconds
      var cc = BY[k].ccy, need = needOf(cc);
      var pollI = function () {
        if (version !== quoteVersion || S.k !== k || document.hidden) return;
        Promise.all([idxBase(cc)].concat(need.map(function (x) { return fetch('/md/bars?sym=' + DP[x].k + '&tf=1m&n=1', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); }))).then(function (x) {
          if (version !== quoteVersion || S.k !== k) return; var M = {}, t = 0;
          for (var i = 0; i < need.length; i++) { var b = x[i + 1] && x[i + 1].bars && x[i + 1].bars[x[i + 1].bars.length - 1]; if (!b || !num(b.close)) return; M[need[i]] = { 0: b }; t = Math.max(t, +b.time || 0); }
          var I = buildIdx(cc, M, x[0])[0]; if (!I) return;
          S.last = I.close; S.tick = t || Date.now() / 1000;
          if (S.D && S.D.length) { var c = S.D[S.D.length - 1]; if (S.last > c.high) c.high = S.last; if (S.last < c.low) c.low = S.last; }
          paintQuote(); liveBar();
        }).catch(function () { paintLive(); });
      };
      pollI(); S.kt = setInterval(pollI, 30000); return;
    }
    if (isCry(k)) {
      // Kraken's public ticker every 10 seconds: bid, ask and the last trade (no stream for crypto on the desk's feed)
      var poll = function () {
        if (version !== quoteVersion || S.k !== k || document.hidden) return;
        fetch('https://api.kraken.com/0/public/Ticker?pair=' + BY[k].kr, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
          var res = j && j.result, v = res && res[Object.keys(res)[0]]; if (version !== quoteVersion || S.k !== k || !v || !v.b || !v.a) return;
          var b = +v.b[0], a = +v.a[0]; if (!(b > 0) || !(a >= b)) return;
          S.bid = b; S.ask = a; S.last = num(v.c && v.c[0]) && +v.c[0] > 0 ? +v.c[0] : (b + a) / 2; S.tick = Date.now() / 1000;
          if (S.D && S.D.length) { var c = S.D[S.D.length - 1]; if (S.last > c.high) c.high = S.last; if (S.last < c.low) c.low = S.last; }
          paintQuote(); liveBar();
        }).catch(function () { paintLive(); });
      };
      poll(); S.kt = setInterval(poll, 10000); return;
    }
    if (typeof EventSource !== 'function') return;
    var es = new EventSource('/md/stream?sym=' + encodeURIComponent(k)); S.es = es;
    es.onmessage = function (ev) {
      if (version !== quoteVersion || S.k !== k) return; var j; try { j = JSON.parse(ev.data); } catch (e) { return; }
      if (!num(j.b) || !num(j.a) || !(+j.b > 0) || +j.a < +j.b || (+j.t > 0 && S.tick && +j.t < S.tick)) return;
      S.bid = +j.b; S.ask = +j.a; S.last = (S.bid + S.ask) / 2; S.tick = +j.t || Date.now() / 1000;
      if (S.D && S.D.length) { var c = S.D[S.D.length - 1]; if (S.last > c.high) c.high = S.last; if (S.last < c.low) c.low = S.last; }
      paintQuote(); liveBar();
    };
    es.onerror = function () { paintLive(); };
  }
  function paintLive() {
    var age = S.tick ? Date.now() / 1000 - S.tick : Infinity, on = age < 60;
    $('live-dot').classList.toggle('on', on);
    $('live-t').textContent = on ? 'Live prices' : S.tick ? 'Quiet since ' + clock(S.tick) : (S.D ? 'Market closed or quiet' : 'Connecting…');
  }
  setInterval(function () { if (!document.hidden) paintLive(); }, 5000);
  document.addEventListener('visibilitychange',function () {
    if (!document.hidden && S.k) { paintLive(); drawNow(); }
  });

  // ---- hero
  function paintQuote() {
    var m = BY[S.k], D = S.D; if (!m) return;
    ['m-px', 'm-bid', 'm-ask', 'm-spr'].forEach(function (id) { $(id).classList.remove('skel'); });
    $('m-px').textContent = fmt(S.last, m.dec); alertCheck(S.k, S.last);
    var Q = m.cur ? curTiles(m) : [['Sell (bid)', S.bid != null ? fmt(S.bid, m.dec) : '—'], ['Buy (ask)', S.ask != null ? fmt(S.ask, m.dec) : '—'], ['Spread', null]];
    ['q1', 'q2', 'q3'].forEach(function (id, i) { $(id).textContent = Q[i][0]; });
    if (m.cur) { $('m-bid').innerHTML = Q[0][1]; $('m-ask').innerHTML = Q[1][1]; $('m-spr').innerHTML = Q[2][1]; }
    else { $('m-bid').textContent = Q[0][1]; $('m-ask').textContent = Q[1][1]; }
    if (!m.cur && S.bid != null) { var sp = S.ask - S.bid; $('m-spr').textContent = m.fx ? (sp / m.pip).toFixed(1) + ' pips' : fmt(sp, m.dec); }
    if (D && D.length > 1) {
      var prev = D[D.length - 2].close, ch = S.last / prev - 1, cur = D[D.length - 1];
      $('m-chg').className = 'chg ' + cls(ch); $('m-chg').innerHTML = (ch >= 0 ? '▲' : '▼') + ' ' + esc(pc(ch)) + '<span class="sr"> since the previous close</span>';
      var lo = Math.min(cur.low, S.last), hi = Math.max(cur.high, S.last), p = hi > lo ? (S.last - lo) / (hi - lo) : .5;
      $('m-range').innerHTML = '<small class="muted">Today\'s range</small><div class="bar"><div class="fill" style="width:' + (p * 100).toFixed(1) + '%"></div><div class="pin" style="left:' + (p * 100).toFixed(1) + '%"></div></div><div class="ends"><span>Low ' + fmt(lo, m.dec) + '</span><span>High ' + fmt(hi, m.dec) + '</span></div>';
    }
    $('m-time').textContent = S.tick ? 'Last quote ' + when(S.tick) + ' (your time). Change since the previous daily close (00:00 UTC).' : (D && D[D.length - 1].live ? 'From today\'s daily candle. No live quote yet: the market may be closed.' : D ? 'Last daily close ' + when(D[D.length - 1].time) + '. No live quote yet: the market may be closed.' : '');
    paintLive();
  }

  // a currency's tiles: its dollar pair, and the currency it gained most and least against over a month
  function curTiles(m) {
    var X = S.cross, mv = function (x) { return x ? '<span class="' + cls(x.ch) + '">' + esc(x.cc) + ' ' + pc(x.ch, 1) + '</span>' : '—'; };
    return [[m.ccy === 'USD' ? 'Against the euro' : 'Against the dollar', X && num(X.px) ? esc(X.pair) + ' ' + fmt(X.px, X.pdec) : '—'],
      ['Best against, 1 month', X ? mv(X.L[0]) : '—'], ['Worst against, 1 month', X ? mv(X.L[X.L.length - 1]) : '—']];
  }
  // a distance in the market's own unit: pips for a pair, percent for a currency's index, points for the rest
  function unit(m, d) { return m.cur ? (d / S.last * 100).toFixed(2) + '%' : m.fx ? Math.round(d / m.pip).toLocaleString('en-GB') + ' pips' : fmt(d, Math.min(m.dec, 2)); }

  // ---- everything from the daily and monthly candles
  function stats() {
    var D = S.D, M = S.M || [], cl = D.map(function (b) { return b.close; }), n = cl.length, last = S.last, t = D[n - 1].time, Y = 365 * 86400;
    var e20 = ema(cl, 20), e50 = ema(cl, 50), e200 = ema(cl, 200);
    var a14 = atr(D, 14), r14 = rsi(cl, 14);
    var lr = []; for (var i = 1; i < n; i++) lr.push(Math.log(cl[i] / cl[i - 1]));
    var v20 = sd(lr.slice(-20)), v250 = sd(lr.slice(-250));
    var yr = D.filter(function (b) { return b.time > t - Y; }), hi52 = Math.max.apply(null, yr.map(function (b) { return b.high; })), lo52 = Math.min.apply(null, yr.map(function (b) { return b.low; }));
    var y0 = new Date(t * 1000).getUTCFullYear(), ytdBase = null; D.forEach(function (b) { if (new Date(b.time * 1000).getUTCFullYear() < y0) ytdBase = b.close; });
    var ret = function (d) { var c = closeAt(D, t - d * 86400); return c ? last / c - 1 : null; };
    var mret = function (yrs) { var c = closeAt(M, t - yrs * Y); return c && M.length && M[0].time <= t - yrs * Y + 40 * 86400 ? last / c - 1 : null; };
    // weeks (Monday UTC) and the previous complete week / month
    var wk = function (s) { var d = new Date(s * 1000); return Math.floor((s - ((d.getUTCDay() + 6) % 7) * 86400) / 86400); };
    var cw = wk(t), pw = D.filter(function (b) { return wk(b.time) === cw - 7; });
    var pm = M.length > 1 ? M[M.length - 2] : null;
    // monthly seasonality: each complete month's close against the month before
    var mon = []; for (i = 0; i < 12; i++) mon.push([]);
    for (i = 1; i < M.length - 1; i++) mon[new Date(M[i].time * 1000).getUTCMonth()].push(M[i].close / M[i - 1].close - 1);
    // the worst fall from a high over the monthly closes (five years) and from the high of all the candles loaded
    var dd = 0, pk = -Infinity; M.filter(function (b) { return b.time > t - 5 * Y; }).forEach(function (b) { pk = Math.max(pk, b.high); dd = Math.min(dd, b.low / pk - 1); });
    var hiAll = M.length ? Math.max.apply(null, M.map(function (b) { return b.high; })) : null;
    return { cl: cl, e20: e20[n - 1], e50: e50[n - 1], e200: e200[n - 1], e50p: e50[n - 21], atr: a14, rsi: r14, v20: v20, v250: v250, hi52: hi52, lo52: lo52,
      r: { d1: D.length > 1 ? last / D[n - 2].close - 1 : null, w1: ret(7), m1: ret(30), m3: ret(91), m6: ret(182), ytd: ytdBase ? last / ytdBase - 1 : null, y1: ret(365), y3: mret(3), y5: mret(5), y10: mret(10) },
      prevDay: n > 1 ? D[n - 2] : null, pw: pw.length ? { high: Math.max.apply(null, pw.map(function (b) { return b.high; })), low: Math.min.apply(null, pw.map(function (b) { return b.low; })) } : null,
      pm: pm, mon: mon, dd5: dd, hiAll: hiAll, mFrom: M.length ? new Date(M[0].time * 1000).getUTCFullYear() : null, m10: M.length >= 11 ? M.slice(-11, -1).reduce(function (s, b) { return s + b.close; }, 0) / 10 : null };
  }

  function drawAll() { paintQuote(); var s = S.st = stats(); drawGlance(s); drawPerf(s); drawTech(s); drawLevels(s); drawHist(s); drawReading(); drawPlan(); if (S.me === undefined) drawMacro(undefined); }

  function drawGlance(s) {
    var m = BY[S.k], D = S.D, cur = D[D.length - 1], u = function (d) { return unit(m, d); };
    var K = [['Previous close', fmt(s.prevDay && s.prevDay.close, m.dec)], ["Today's open", fmt(cur.open, m.dec)], ['A normal day', num(s.atr) ? u(s.atr) : '—'], ['52-week high', fmt(s.hi52, m.dec)], ['52-week low', fmt(s.lo52, m.dec)], ['Trend', '<span class="' + trendWord(s)[1] + '">' + (trendWord(s)[1] === 'up' ? 'Up' : 'Down') + '</span>']];
    $('m-glance').innerHTML = K.map(function (x) { return '<div class="inner"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('');
  }
  function drawPerf(s) {
    var L = [['Today', s.r.d1], ['1 week', s.r.w1], ['1 month', s.r.m1], ['3 months', s.r.m3], ['6 months', s.r.m6], ['This year', s.r.ytd], ['1 year', s.r.y1], ['3 years', s.r.y3], ['5 years', s.r.y5], ['10 years', s.r.y10]].filter(function (x) { return num(x[1]); });
    var mx = Math.max.apply(null, L.map(function (x) { return Math.abs(x[1]); })) || 1;
    $('pf').innerHTML = L.map(function (x) { var w = Math.max(3, Math.abs(x[1]) / mx * 100); return '<div class="pt inner"><small>' + x[0] + '</small><b class="' + cls(x[1]) + '">' + pc(x[1], Math.abs(x[1]) >= .1 ? 1 : 2) + '</b><div class="spark"><span style="width:' + w.toFixed(0) + '%;background:' + (x[1] >= 0 ? 'var(--up)' : 'var(--down)') + '"></span></div></div>'; }).join('');
  }

  function trendWord(s) {
    var p = S.last, up = [p > s.e20, p > s.e50, p > s.e200, s.e50 > s.e200].filter(Boolean).length;
    return up >= 4 ? ['Up on every average', 'up'] : up === 0 ? ['Down on every average', 'down'] : p > s.e200 ? ['Up in the long run, mixed now', 'up'] : ['Down in the long run, mixed now', 'down'];
  }
  function drawTech(s) {
    var m = BY[S.k], tw = trendWord(s), vr = s.v20 && s.v250 ? s.v20 / s.v250 : null, pos = s.hi52 > s.lo52 ? (S.last - s.lo52) / (s.hi52 - s.lo52) : null;
    var atrTxt = unit(m, s.atr);
    var K = [
      ['Trend', '<span class="' + tw[1] + '">' + tw[0] + '</span>', 'Price against its 20, 50 and 200-day averages'],
      ['Momentum (RSI 14)', num(s.rsi) ? s.rsi.toFixed(0) : '—', s.rsi >= 70 ? 'Stretched up: buyers have pushed hard' : s.rsi <= 30 ? 'Stretched down: sellers have pushed hard' : 'Neither stretched up nor down'],
      ['A normal day', atrTxt, num(s.atr) ? (m.cur ? 'Average range of the index over the last 14 days (its highs and lows are estimates)' : 'Average range of the last 14 days, ' + (s.atr / S.last * 100).toFixed(2) + '% of the price') : ''],
      ['Volatility', vr ? (vr > 1.25 ? '<span class="down">High</span>' : vr < .8 ? 'Calm' : 'Normal') : '—', vr ? 'The last 20 days move ' + vr.toFixed(2) + '× the year\'s usual (' + (s.v20 * Math.sqrt(yearDays(S.k)) * 100).toFixed(1) + '% a year)' : ''],
      ['In the year\'s range', pos != null ? Math.round(pos * 100) + '%' : '—', pos != null ? (pos > .9 ? 'Near the 52-week high' : pos < .1 ? 'Near the 52-week low' : '0% = the year\'s low, 100% = its high') : ''],
      ['200-day average', fmt(s.e200, m.dec), num(s.e200) ? 'Price is ' + pc(S.last / s.e200 - 1, 1) + ' from it' : 'Not enough days yet']
    ];
    $('tc').innerHTML = K.map(function (x) { return '<div class="inner"><small>' + x[0] + '</small><b>' + x[1] + '</b><p>' + esc(x[2]) + '</p></div>'; }).join('');
  }

  function levelRows(s) {
    var m = BY[S.k], L = [];
    if (s.prevDay) L.push(['Previous day high', s.prevDay.high], ['Previous day low', s.prevDay.low]);
    if (s.pw) L.push(['Previous week high', s.pw.high], ['Previous week low', s.pw.low]);
    if (s.pm) L.push(['Previous month high', s.pm.high], ['Previous month low', s.pm.low]);
    L.push(['52-week high', s.hi52], ['52-week low', s.lo52]);
    if (num(s.e200)) L.push(['200-day average', s.e200]); if (num(s.e50)) L.push(['50-day average', s.e50]);
    if (num(s.hiAll) && s.hiAll > s.hi52 * 1.0001) L.push([(s.mFrom ? 'Highest since ' + s.mFrom : 'Highest on record'), s.hiAll]);
    return L.filter(function (x) { return num(x[1]); }).map(function (x) { return { name: x[0], px: x[1], away: x[1] / S.last - 1, atrs: s.atr ? (x[1] - S.last) / s.atr : null, dec: m.dec }; });
  }
  function drawLevels(s) {
    var m = BY[S.k], rows = levelRows(s), above = rows.filter(function (r) { return r.px > S.last; }).sort(function (a, b) { return a.px - b.px; }).slice(0, 5).reverse(),
      below = rows.filter(function (r) { return r.px <= S.last; }).sort(function (a, b) { return b.px - a.px; }).slice(0, 5);
    var tr = function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="r">' + fmt(r.px, m.dec) + '</td><td class="r ' + cls(r.away) + '">' + pc(r.away) + '</td><td class="r">' + (num(r.atrs) ? (+Math.abs(r.atrs).toFixed(1) === 0 ? '' : r.atrs > 0 ? '+' : '−') + Math.abs(r.atrs).toFixed(1) : '—') + '</td></tr>'; };
    $('lv').innerHTML = above.map(tr).join('') + '<tr class="now"><td>Price now</td><td class="r">' + fmt(S.last, m.dec) + '</td><td class="r">—</td><td class="r">—</td></tr>' + below.map(tr).join('');
  }

  function drawHist(s) {
    var cm = new Date().getUTCMonth(), avg = s.mon.map(function (xs) { return xs.length ? xs.reduce(function (a, b) { return a + b; }, 0) / xs.length : null; }), mx = Math.max.apply(null, avg.map(function (v) { return Math.abs(v || 0); })) || 1;
    $('hs-m').innerHTML = avg.map(function (v, i) { return '<div' + (i === cm ? ' class="cur"' : '') + '><span style="height:' + (v == null ? 2 : Math.max(3, Math.abs(v) / mx * 90)).toFixed(0) + '%;background:' + (v == null ? 'var(--wash-2)' : v >= 0 ? 'var(--up)' : 'var(--down)') + '"></span><small>' + MON[i][0] + '</small></div>'; }).join('');
    var xs = s.mon[cm], up = xs.filter(function (x) { return x > 0; }).length;
    $('hs-sub').textContent = s.mFrom ? 'monthly candles since ' + s.mFrom : 'monthly candles';
    $('hs-lead').innerHTML = xs.length ? 'In <b>' + MONL[cm] + '</b> it rose in <b>' + up + ' of ' + xs.length + '</b> years; the average change was <b class="' + cls(avg[cm]) + '">' + pc(avg[cm]) + '</b>.' : 'Not enough monthly history to compare months.';
    var best = avg.reduce(function (b, v, i) { return v != null && (b < 0 || v > avg[b]) ? i : b; }, -1), worst = avg.reduce(function (b, v, i) { return v != null && (b < 0 || v < avg[b]) ? i : b; }, -1);
    var K = [];
    if (best >= 0) K.push(['Best month on average', MONL[best] + ' ' + pc(avg[best], 1)]);
    if (worst >= 0) K.push(['Worst month on average', MONL[worst] + ' ' + pc(avg[worst], 1)]);
    if (s.dd5 < 0) K.push(['Deepest fall in 5 years', '<span class="down">' + pc(s.dd5, 1) + '</span>']);
    if (num(s.r.y5)) K.push(['5 years a year', pc(Math.pow(1 + s.r.y5, 1 / 5) - 1, 1)]);
    $('hs-kv').innerHTML = K.map(function (x) { return '<div class="inner"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('');
  }

  // ---- the reading: signs counted, each with its weight; the council's lean and positioning added for members
  function factors() {
    var s = S.st, m = BY[S.k], F = [], p = S.last; if (!s) return F;
    var add = function (w, t, d) { F.push({ w: w, t: t, d: d }); };
    if (S.hz === 'swing') {
      if (num(s.e200)) add(p > s.e200 ? 1 : -1, p > s.e200 ? 'Above its 200-day average' : 'Below its 200-day average', 'The long trend ' + (p > s.e200 ? 'points up' : 'points down'));
      if (num(s.e50) && num(s.e200)) add(s.e50 > s.e200 ? 1 : -1, s.e50 > s.e200 ? '50-day average above the 200-day' : '50-day average below the 200-day', 'The medium trend ' + (s.e50 > s.e200 ? 'is up' : 'is down'));
      if (num(s.e20)) add(p > s.e20 ? 1 : -1, p > s.e20 ? 'Above its 20-day average' : 'Below its 20-day average', 'The last few weeks lean ' + (p > s.e20 ? 'up' : 'down'));
      if (num(s.r.m1)) add(s.r.m1 > 0 ? 1 : -1, (s.r.m1 > 0 ? 'Up ' : 'Down ') + pc(Math.abs(s.r.m1)).replace('+', '') + ' in a month', 'Momentum over 30 days');
      if (num(s.rsi)) add(s.rsi >= 70 ? -.5 : s.rsi <= 30 ? .5 : 0, 'RSI ' + s.rsi.toFixed(0) + (s.rsi >= 70 ? ': stretched up' : s.rsi <= 30 ? ': stretched down' : ': not stretched'), s.rsi >= 70 ? 'Late buyers often meet a pullback' : s.rsi <= 30 ? 'Late sellers often meet a bounce' : 'No warning from momentum');
    } else {
      if (num(s.r.y1)) add(s.r.y1 > 0 ? 1 : -1, (s.r.y1 > 0 ? 'Up ' : 'Down ') + pc(Math.abs(s.r.y1), 1).replace('+', '') + ' over a year', 'Twelve-month momentum');
      if (num(s.m10)) add(p > s.m10 ? 1 : -1, p > s.m10 ? 'Above its 10-month average' : 'Below its 10-month average', 'The slow trend of monthly closes');
      if (num(s.r.y3)) add(s.r.y3 > 0 ? .5 : -.5, (s.r.y3 > 0 ? 'Up ' : 'Down ') + pc(Math.abs(s.r.y3), 0).replace('+', '') + ' over three years', 'The longer run');
      if (num(s.e50) && num(s.e50p)) add(s.e50 > s.e50p ? .5 : -.5, '50-day average ' + (s.e50 > s.e50p ? 'rising' : 'falling'), 'Its slope over the last month');
      var pos = s.hi52 > s.lo52 ? (p - s.lo52) / (s.hi52 - s.lo52) : null;
      if (pos != null) add(0, Math.round(pos * 100) + '% of the way up the year\'s range', pos > .9 ? 'Buying near a high: a stop has far to fall' : pos < .1 ? 'Near the year\'s low: the trend has not turned yet' : 'Room both ways');
      if (s.dd5 < -.2) add(0, 'Fell ' + pc(Math.abs(s.dd5), 0).replace('+', '') + ' at worst in 5 years', 'What holding it has cost before');
    }
    // the council (members): the strategist's next-day lean where it covers this market, the dollar's lean for other dollar pairs
    var c = S.cdat;
    if (c && c.f) {
      var a = !m.cur && STRAT[S.k] && c.f.assets && c.f.assets[STRAT[S.k]], cs = m.cur ? curStrat(m, c.f) : null;
      if (cs) add(cs.p >= .55 ? 1 : cs.p <= .45 ? -1 : 0, 'Macro strategist: ' + Math.round(cs.p * 100) + '% chance the ' + nm(m.ccy) + ' rises' + (m.ccy === 'USD' ? '' : ' against the dollar') + ' tomorrow', cs.p >= .55 || cs.p <= .45 ? 'Read from its ' + cs.from + ' call' : 'No clear lean from its ' + cs.from + ' call');
      else if (a && num(a.pUp)) add(a.pUp >= .55 ? 1 : a.pUp <= .45 ? -1 : 0, 'Macro strategist: ' + Math.round(a.pUp * 100) + '% chance of an up day', a.pUp >= .55 || a.pUp <= .45 ? 'Its drivers lean ' + (a.pUp > .5 ? 'up' : 'down') : 'No clear lean from its drivers');
      else if (m.fx && (m.base === 'USD' || m.quote === 'USD') && c.f.dxy && num(c.f.dxy.pUp)) { var pu = m.base === 'USD' ? c.f.dxy.pUp : 1 - c.f.dxy.pUp; add(pu >= .55 ? .5 : pu <= .45 ? -.5 : 0, 'Dollar lean: ' + Math.round(c.f.dxy.pUp * 100) + '% chance the dollar rises', 'For ' + m.name + ' that is ' + (pu > .5 ? 'up' : pu < .5 ? 'down' : 'even')); }
      var cot = cotFor(m, c.cot);
      cot.forEach(function (x) { if (num(x.r.pct) && (x.r.pct >= 85 || x.r.pct <= 15)) add(0, 'Speculators ' + (x.r.net >= 0 ? 'long' : 'short') + ' ' + esc(x.label) + ' at the ' + ord(x.r.pct) + ' percentile', 'Crowded positioning: context only, the desk\'s positioning study did not find an edge'); });
    }
    return F;
  }
  // the strategist's call for one currency: EUR/USD, USD/JPY (turned round) or the dollar index
  function curStrat(m, f) {
    if (!f) return null; var sk = CSTRAT[m.ccy], a = sk && f.assets && f.assets[sk];
    if (a && num(a.pUp)) return { p: m.ccy === 'JPY' ? 1 - a.pUp : a.pUp, from: PNAME[sk] };
    if (m.ccy === 'USD' && f.dxy && num(f.dxy.pUp)) return { p: f.dxy.pUp, from: 'dollar index' };
    return null;
  }
  function ord(n) { n = Math.round(n); var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function leanOf(F) { var w = F.reduce(function (a, f) { return a + f.w; }, 0), mx = F.reduce(function (a, f) { return a + Math.abs(f.w); }, 0); return { w: w, mx: mx, x: mx ? w / mx : 0 }; }
  function drawReading() {
    if (!S.st) return; var F = factors(), L = leanOf(F), m = BY[S.k];
    var word = L.x >= .34 ? ['Leans buy', 'buy'] : L.x <= -.34 ? ['Leans sell', 'sell'] : ['Mixed: wait', 'mixed'];
    $('rd-lean').textContent = word[0]; $('rd-lean').className = 'lean ' + word[1];
    var pos = F.filter(function (f) { return f.w > 0; }).length, neg = F.filter(function (f) { return f.w < 0; }).length;
    $('rd-sum').textContent = pos + ' sign' + (pos === 1 ? '' : 's') + ' up, ' + neg + ' down' + (S.hz === 'swing' ? ', for days to weeks' : ', for months to years') + (S.me ? '' : '. Sign in to add the council\'s macro read');
    $('rd-f').innerHTML = F.map(function (f) { return '<li class="inner"><i class="' + (f.w > 0 ? 'p' : f.w < 0 ? 'n' : 'z') + '" aria-hidden="true">' + (f.w > 0 ? '▲' : f.w < 0 ? '▼' : '•') + '</i><span>' + f.t + '<span class="sr">' + (f.w > 0 ? ' (a sign up)' : f.w < 0 ? ' (a sign down)' : ' (context)') + '</span><small>' + esc(f.d) + '</small></span></li>'; }).join('');
    // a half-circle gauge: left = sell, right = buy
    var a = Math.PI * (1 - (L.x + 1) / 2), cx = 50, cy = 52, r = 42, nx = cx + Math.cos(a) * (r - 6), ny = cy - Math.sin(a) * (r - 6);
    $('rd-g').innerHTML = '<defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" style="stop-color:var(--down)"/><stop offset=".5" style="stop-color:var(--wash-2)"/><stop offset="1" style="stop-color:var(--up)"/></linearGradient></defs>' +
      '<path d="M8 52 A42 42 0 0 1 92 52" fill="none" stroke="url(#gg)" stroke-width="8" stroke-linecap="round"/>' +
      '<line x1="50" y1="52" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" style="stroke:var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="52" r="5" style="fill:var(--ink)"/>';
  }

  // ---- behind the price (members)
  function cotFor(m, cot) {
    var out = []; if (!cot || !cot.markets) return out;
    var find = function (k) { return cot.markets.filter(function (r) { return r.k === k; })[0]; };
    if (!m.fx) { var ck = COTK[m.cur ? m.ccy : m.k], r = ck && find(ck); if (r) out.push({ r: r, label: m.cur ? 'the ' + nm(m.ccy) : m.name, inv: false }); return out; }
    [m.base, m.quote].forEach(function (c, i) { var r = COTK[c] && find(COTK[c]); if (r) out.push({ r: r, label: 'the ' + nm(c), ccy: c, inv: i === 1 }); });
    return out;
  }
  function drawMacro(c) {
    var m = BY[S.k], box = $('mc');
    if (c === undefined) { box.innerHTML = '<p class="sub skel" style="height:60px"></p>'; return; }
    S.cdat = c; drawNow(); if (MONS.on) { drawCal(); drawRates(); drawUs(); drawTopNews(); drawRegime(); drawBrief(); } if (PAN.on) drawPanels();
    if (!c) { box.innerHTML = '<div class="gate inner"><div style="flex:1;min-width:220px"><b>Members see more here</b><p class="sub">The council\'s macro strategist, speculators\' positioning from the weekly COT report, and this week\'s events for ' + esc(m.legs.join(' and ')) + ', with what each outcome tends to do.</p></div><a class="btn" href="/?signin=markets">Sign in</a></div>'; $('mc-sub').textContent = 'for members'; return; }
    var f = c.f || {}, legs = [], now = Date.now() / 1000;
    // this week's releases from the week-ahead file, by country code
    var rel = []; ((c.wa && c.wa.days) || []).forEach(function (d) { (d.releases || []).forEach(function (r) { if (num(r.t) && r.t > now - 3600) rel.push(r); }); });
    var evFor = function (cc) { return rel.filter(function (r) { return r.country === cc && r.impact !== 'low'; }).sort(function (a, b) { return a.t - b.t; }).slice(0, 5); };
    var evHtml = function (cc) { var L = evFor(cc); return L.length ? '<ul class="ev">' + L.map(function (r) { return '<li><time>' + esc(when(r.t)) + '</time><span><span class="imp ' + esc(r.impact || '') + '" aria-hidden="true"></span>' + esc(r.title) + (r.exp ? ' <span class="muted">· expected ' + esc(mns(r.exp)) + (r.prev ? ', before ' + esc(mns(r.prev)) : '') + '</span>' : '') + '</span></li>'; }).join('') + '</ul>' : '<span class="muted">' + (weekOf(c) ? 'No high or medium-impact release left this week' : 'This week\'s releases could not be read just now') + '</span>'; };
    var cot = cotFor(m, c.cot), cotHtml = function (x) {
      var r = x.r, dir = r.net >= 0 ? 'long' : 'short', ch = num(r.chg4) ? (r.chg4 >= 0 ? 'more long' : 'more short') + ' by ' + Math.abs(r.chg4).toLocaleString('en-GB') + ' contracts in 4 weeks' : '';
      return 'Speculators (' + esc(r.who || 'large traders') + ') are net <b>' + dir + '</b> ' + Math.abs(r.net).toLocaleString('en-GB') + ' contracts' + (num(r.pct) ? ', the <b>' + ord(r.pct) + ' percentile</b> of 3 years' : '') + (ch ? '; ' + ch : '') + '.' + (x.inv ? ' <span class="muted">This currency is the pair\'s second half: their ' + dir + ' leans the pair ' + (dir === 'long' ? 'down' : 'up') + '.</span>' : '') + (r.asOf ? ' <span class="muted">Report of ' + esc(/^\d{4}-\d\d-\d\d$/.test(r.asOf) ? dDay(r.asOf) : r.asOf) + '.</span>' : '');
    };
    var sk = m.cur ? CSTRAT[m.ccy] : STRAT[S.k], a = sk && f.assets && f.assets[sk];
    var stratHtml = a ? '<dt>Macro strategist' + (m.cur ? ' · ' + PNAME[sk] : '') + '</dt><dd><b>' + Math.round(a.pUp * 100) + '%</b> chance of an up day; a normal move is ' + (num(a.expMovePct) ? a.expMovePct.toFixed(2) + '%' : '—') + '.' + ((a.drivers || []).length ? '<ul class="ev">' + a.drivers.slice(0, 4).map(function (d) { return '<li><span class="' + (d.dir === 'up' ? 'up' : d.dir === 'down' ? 'down' : 'flat') + '">' + (d.dir === 'up' ? '▲' : d.dir === 'down' ? '▼' : '•') + '</span><span>' + esc(d.name) + (d.detail ? ' <span class="muted">· ' + esc(d.detail) + '</span>' : '') + '</span></li>'; }).join('') + '</ul>' : '') + '</dd>' : (m.cur && m.ccy === 'USD' && f.dxy && num(f.dxy.pUp) ? '<dt>Macro strategist · the dollar index</dt><dd><b>' + Math.round(f.dxy.pUp * 100) + '%</b> chance the dollar index rises tomorrow.</dd>' : '');
    // the next scripted event for this market: its outcomes and what each tends to do
    var pb = a ? (f.playbook || []).filter(function (e) { return Date.parse(e.at) / 1000 > now - 3600 && e.scenarios && m.legs.indexOf(e.country) >= 0; })[0] : null;
    var pbHtml = pb ? '<dt>Next event plan: ' + esc(pb.country + ' ' + pb.title) + ' · ' + esc(when(Date.parse(pb.at) / 1000)) + '</dt><dd><ul class="ev">' + pb.scenarios.map(function (sc) { var mv = sc.moves && sc.moves[sk]; return '<li><time>' + esc(sc.name) + (num(sc.odds) ? ' ' + Math.round(sc.odds * 100) + '%' : '') + '</time><span>' + esc(sc.when || '') + ': ' + (m.cur && mv ? esc(PNAME[sk]) + ' ' : '') + esc(mv || '—') + '</span></li>'; }).join('') + '</ul></dd>' : '';
    if (m.fx) {
      [m.base, m.quote].forEach(function (cc, i) {
        var x = cot.filter(function (y) { return y.ccy === cc; })[0];
        legs.push('<div class="leg inner"><h3><span class="badge" aria-hidden="true">' + cc + '</span>' + esc(CCY[cc][0]) + ' <span class="muted" style="font-weight:400">· ' + esc(CCY[cc][1]) + '</span></h3><dl>' +
          (x ? '<div><dt>Positioning</dt><dd>' + cotHtml(x) + '</dd></div>' : cc === 'USD' && f.dxy && num(f.dxy.pUp) ? '<div><dt>The dollar</dt><dd><b>' + Math.round(f.dxy.pUp * 100) + '%</b> chance the dollar index rises tomorrow (the strategist).</dd></div>' : '') +
          '<div><dt>This week</dt><dd>' + evHtml(cc) + '</dd></div>' + (i === 0 && stratHtml ? '<div>' + stratHtml + '</div>' : '') + (i === 0 && pbHtml ? '<div>' + pbHtml + '</div>' : '') + '</dl></div>');
      });
    } else {
      var x = cot[0];
      legs.push('<div class="leg inner"><h3><span class="badge" aria-hidden="true">' + esc(m.tag) + '</span>' + esc(m.name) + '</h3><dl>' + (stratHtml ? '<div>' + stratHtml + '</div>' : '') + (x ? '<div><dt>Positioning</dt><dd>' + cotHtml(x) + '</dd></div>' : '') + (pbHtml ? '<div>' + pbHtml + '</div>' : '') + (!stratHtml && !x ? '<div><dt>Council</dt><dd class="muted">The council does not cover this market; this week\'s releases that move it are listed beside it.</dd></div>' : '') + '</dl></div>');
      m.legs.forEach(function (cc) { if (CCY[cc]) legs.push('<div class="leg inner"><h3><span class="badge" aria-hidden="true">' + cc + '</span>' + esc(CCY[cc][0]) + ' events</h3><dl><div><dt>This week</dt><dd>' + evHtml(cc) + '</dd></div></dl></div>'); });
    }
    var rg = f.regime ? '<p class="sub" style="margin-bottom:12px">Backdrop: ' + esc(f.regime.label || '') + (num(f.regime.vix) ? ' · VIX ' + f.regime.vix.toFixed(1) : '') + (num(f.regime.us2y) ? ' · US 2-year ' + f.regime.us2y.toFixed(2) + '%' : '') + '</p>' : '';
    box.innerHTML = rg + '<div class="legs">' + legs.join('') + '</div><p class="note">The council\'s files are paper research. Its next-day lean and the positioning are context; neither is a tested edge on its own.</p>';
    $('mc-sub').textContent = f.at ? 'council read of ' + when(Date.parse(f.at) / 1000) : '';
  }

  // ---- fundamentals (10 Dec 2026, owner: "use the fundamental info that is important for the chosen currency"): for each currency of
  // the pair (or the asset and its currency) what moves it, in words (PROF), and the latest numbers the council holds: the US from FRED
  // and the hard-data file (macro/cache.json `release` + `fred`, macro/hard-data.json); the others from the economic calendar the council
  // keeps (macro/cache.json `cal` + macro/week-ahead.json), which carries the consensus and the previous print, not the actual result.
  var PROF = {
    USD: [['Fed policy and US yields', 'higher US rates draw money into dollars'], ['US jobs and inflation', 'payrolls, CPI and PCE set the Fed\'s path'], ['Risk mood', 'in a scare the dollar is bought as a haven']],
    EUR: [['The ECB against the Fed', 'the gap between euro and US two-year yields'], ['Euro-area inflation and growth', 'flash CPI and the PMIs'], ['Energy prices', 'Europe imports its energy: dearer gas weighs on the euro']],
    GBP: [['Bank of England path', 'UK services inflation and wages keep rates high or let them fall'], ['UK growth', 'monthly GDP, PMIs and retail sales'], ['Fiscal news', 'budgets and gilt yields can move the pound fast']],
    JPY: [['US-Japan yield gap', 'the wider it is, the weaker the yen (the carry trade; tested 2013-2026: this link has weakened a lot)'], ['Bank of Japan', 'each step away from ultra-low rates lifts the yen'], ['Haven and intervention', 'bought in a scare; the Ministry of Finance may sell dollars when the yen falls fast']],
    AUD: [['China and metals', 'iron ore and Chinese demand'], ['Risk appetite', 'rises with stocks, falls in a scare'], ['RBA path', 'Australian CPI and jobs']],
    NZD: [['RBNZ path', 'New Zealand CPI and jobs'], ['Dairy prices', 'the main export (Global Dairy Trade auctions)'], ['Risk appetite', 'trades like the Australian dollar']],
    CAD: [['Oil', 'Canada\'s main export: dearer oil helps the loonie (tested 2013-2026: this link has weakened a lot or nearly vanished)'], ['The US economy', 'three quarters of exports go to the US'], ['Bank of Canada path', 'Canadian CPI and jobs']],
    CHF: [['Haven flows', 'bought in a scare, like gold and the yen'], ['SNB', 'low rates and sales of francs to stop it rising too far'], ['Low inflation', 'leaves the SNB little room to tighten']],
    MXN: [['Carry', 'high Mexican rates draw money while markets are calm'], ['The US economy and trade policy', 'tariff news moves the peso'], ['Risk mood', 'sold in a scare']],
    ZAR: [['Carry and risk mood', 'a high-yield currency sold in a scare'], ['Metals', 'gold and platinum exports'], ['Local power and politics', 'load-shedding and budget news']],
    SEK: [['Riksbank path', 'Swedish CPI'], ['Euro-area growth', 'Sweden sells into Europe'], ['Risk mood', 'a small, cyclical currency']],
    NOK: [['Oil and gas', 'Norway\'s main exports'], ['Norges Bank path', 'Norwegian CPI'], ['Risk mood', 'a small, cyclical currency']],
    SGD: [['MAS band', 'Singapore steers the dollar inside a band, not with a rate'], ['Asian trade', 'exports and China']],
    HKD: [['The peg', 'held between 7.75 and 7.85 per US dollar by the HKMA'], ['US rates', 'Hong Kong rates follow the Fed']],
    CNH: [['The PBoC fixing', 'a daily reference rate steers the yuan'], ['China growth and stimulus', 'PMIs and policy news'], ['Trade with the US', 'tariff news']],
    TRY: [['Inflation and credibility', 'very high inflation keeps the lira falling over time'], ['Central bank rates', 'rate rises slow the fall']],
    PLN: [['Euro-area growth', 'Poland trades with Germany'], ['NBP path', 'Polish CPI'], ['Risk mood', 'sold in a scare']],
    xau: [['Real yields', 'the US 10-year yield after inflation: gold falls when it rises (tested 2013-2026: this link has weakened a lot)'], ['The dollar', 'a weaker dollar makes gold cheaper abroad (tested 2013-2026: still holds, weaker in the last two years)'], ['Central bank buying and havens', 'demand from reserve managers and in a scare']],
    xag: [['Gold', 'silver follows gold, with bigger swings'], ['Industry', 'solar panels and electronics use half of it'], ['The dollar and real yields', 'as for gold']],
    xpt: [['Car makers', 'catalytic converters'], ['Supply from South Africa and Russia', 'mine output']],
    xpd: [['Car makers', 'petrol catalytic converters'], ['Supply from Russia', 'the largest producer']],
    xcu: [['World growth and China', 'building and power grids'], ['Mine supply', 'Chile and Peru']],
    index: [['Earnings', 'what the companies in it make'], ['Rates', 'higher bond yields lower what future profits are worth'], ['Risk mood', 'VIX up, stocks down']],
    bco: [['OPEC+ supply', 'output quotas'], ['Demand', 'world growth, China, the driving season'], ['Stocks', 'weekly US inventories (EIA, Wednesdays)']],
    natgas: [['Weather', 'winter heating and summer cooling'], ['Storage', 'weekly US storage (EIA, Thursdays)'], ['LNG exports', 'demand from abroad']]
  };
  PROF.wtico = PROF.bco;
  PROF.btc = [['Dollar liquidity and the Fed', 'easier money and a weaker dollar have lifted it; tighter money has hurt'], ['Risk appetite', 'often moves with the Nasdaq, more sharply'], ['Fund flows', 'money into and out of the US spot bitcoin funds'], ['Supply', 'new coins halve about every four years (the halving)']];
  PROF.eth = [['Bitcoin', 'ether follows bitcoin, with bigger swings'], ['Use of the network', 'fees and activity on Ethereum'], ['Risk appetite and flows', 'the Nasdaq mood and the US spot ether funds']];
  PROF.sol = [['Bitcoin and risk appetite', 'a smaller coin: it follows the big ones and swings more'], ['Use of the network', 'activity and fees on Solana']];
  PROF.xrp = [['Bitcoin and risk appetite', 'it follows the crypto market'], ['US rules', 'court rulings and regulators\' decisions on XRP have moved it most']];
  var WATCH = { USD: 'Non-farm payrolls, CPI, PCE, the Fed decision', EUR: 'flash CPI, the PMIs, the ECB decision', GBP: 'CPI, wages, monthly GDP, the BoE decision', JPY: 'Tokyo CPI, wages, the BoJ decision, US yields', AUD: 'CPI, jobs, the RBA decision, China PMIs', NZD: 'quarterly CPI and jobs, the RBNZ decision, dairy auctions', CAD: 'CPI, jobs, the BoC decision, oil stocks', CHF: 'CPI, the SNB decision' };
  WATCH.btc = WATCH.eth = WATCH.sol = WATCH.xrp = 'US CPI and the Fed decision, the Nasdaq, news on crypto funds and rules; it trades every day, weekends too';
  var CB = { USD: 'Federal Funds Rate', EUR: 'Main Refinancing Rate', GBP: 'Official Bank Rate', JPY: 'BOJ Policy Rate', AUD: 'Cash Rate', NZD: 'Official Cash Rate', CAD: 'Overnight Rate', CHF: 'SNB Policy Rate' };
  var KIND = [
    ['rate', 'Policy rate', /(Policy Rate|Cash Rate|Bank Rate|Refinancing Rate|Overnight Rate|Federal Funds Rate|Deposit Facility Rate)$/i],
    ['cpi', 'Inflation (CPI, year)', /^(CPI y\/y|CPI Flash Estimate y\/y|National CPI y\/y|Trimmed Mean CPI q\/q|CPI q\/q)$/i],
    ['core', 'Core inflation', /^(Core CPI y\/y|Core CPI Flash Estimate y\/y|National Core CPI y\/y|Tokyo Core CPI y\/y|Median CPI y\/y)$/i],
    ['unemp', 'Unemployment', /^Unemployment Rate$/i],
    ['jobs', 'Jobs added', /^(Non-Farm Employment Change|Employment Change|Claimant Count Change)$/i],
    ['gdp', 'Growth (GDP)', /^(Prelim |Final |Revised |Flash )?GDP (q\/q|m\/m)$/i],
    ['wages', 'Wages', /^(Average Hourly Earnings m\/m|Average Earnings Index 3m\/y|Average Cash Earnings y\/y|Wage Price Index q\/q)$/i],
    ['pmi', 'Factory PMI', /^(ISM Manufacturing PMI|(Flash |Final )?Manufacturing PMI)$/i],
    ['spmi', 'Services PMI', /^(ISM Services PMI|(Flash |Final )?Services PMI)$/i],
    ['retail', 'Retail sales', /^Retail Sales (m\/m|y\/y)$/i]
  ];
  var mns = function (v) { return typeof v === 'string' ? v.replace(/^-(?=[\d.])/, '\u2212') : v; };   // the feed's hyphen as a minus sign
  function calFor(cc, c) {
    var L = [], seen = {}, now = Date.now() / 1000;
    var add = function (t, title, exp, prev, act) { var key = Math.round(t / 3600) + title; if (seen[key] || !num(t)) return; seen[key] = 1; L.push({ t: t, title: title, exp: mns(exp), prev: mns(prev), act: mns(act) }); };
    ((c && c.cache && c.cache.cal) || []).forEach(function (e) { if (e.country === cc) add(+e.at, e.title, e.forecast, e.previous, e.actual); });
    ((c && c.wa && c.wa.days) || []).forEach(function (d) { (d.releases || []).forEach(function (r) { if (r.country === cc) add(+r.t, r.title, r.exp, r.prev, r.actual); }); });
    var out = {};
    KIND.forEach(function (k) {
      var ev = L.filter(function (e) { return k[2].test(String(e.title).trim()); });
      var past = ev.filter(function (e) { return e.t <= now; }).sort(function (a, b) { return b.t - a.t; })[0], next = ev.filter(function (e) { return e.t > now; }).sort(function (a, b) { return a.t - b.t; })[0];
      if (past || next) out[k[0]] = { label: k[1], past: past, next: next };
    });
    return out;
  }
  var day = function (t) { var d = new Date(t * 1000); return d.getDate() + ' ' + MON[d.getMonth()]; };
  var ser = function (o, k) { var a = o && o[k]; return Array.isArray(a) && a.length ? a : null; };
  var lastOf = function (a) { return a ? a[a.length - 1] : null; };
  var yoy = function (a) { if (!a || a.length < 13) return null; return a[a.length - 1][1] / a[a.length - 13][1] - 1; };
  var mDay = function (iso) { var d = new Date(iso + 'T00:00:00Z'); return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  var dDay = function (iso) { var d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  function usStats(c) {
    var R = (c.cache && c.cache.release && c.cache.release.series) || {}, F = (c.cache && c.cache.fred) || {}, H = c.hard || {}, K = [];
    var pl = H.plumbing || {}, tg = (pl.rates && pl.rates.target) || pl.target, ef = pl.rates && pl.rates.effr; if (!cbOf('USD', c) && tg && num(tg.from)) K.push(['Fed funds target', tg.from.toFixed(2) + '–' + tg.to.toFixed(2) + '%', 'the Fed\'s range' + (ef && ef.day ? ' on ' + dDay(ef.day) : '')]);
    if (!cbOf('USD', c)) calStats('USD', c).filter(function (x) { return x[0] === 'Policy rate'; }).forEach(function (x) { K.push(['Fed decision', x[1], x[2]]); });
    var cpi = ser(R, 'CPIAUCSL'), core = ser(R, 'CPILFESL'), pce = ser(R, 'PCEPILFE');
    if (yoy(cpi) != null) K.push(['Inflation (CPI, year)', (yoy(cpi) * 100).toFixed(1) + '%', mDay(lastOf(cpi)[0])]);
    if (yoy(core) != null) K.push(['Core CPI, year', (yoy(core) * 100).toFixed(1) + '%', mDay(lastOf(core)[0])]);
    if (yoy(pce) != null) K.push(['Core PCE, year', (yoy(pce) * 100).toFixed(1) + '%', 'the Fed\'s target measure, ' + mDay(lastOf(pce)[0])]);
    var un = ser(R, 'UNRATE'); if (un) K.push(['Unemployment', lastOf(un)[1].toFixed(1) + '%', mDay(lastOf(un)[0])]);
    var nfp = ser(R, 'PAYEMS'); if (nfp && nfp.length > 1) { var dj = lastOf(nfp)[1] - nfp[nfp.length - 2][1]; K.push(['Jobs added', (dj >= 0 ? '+' : '−') + Math.abs(Math.round(dj)) + 'K', mDay(lastOf(nfp)[0])]); }
    var gdp = ser(R, 'A191RL1Q225SBEA'); if (gdp) K.push(['Growth (GDP)', lastOf(gdp)[1].toFixed(1) + '%', 'a year\'s pace, quarter of ' + mDay(lastOf(gdp)[0])]);
    if (H.gdpnow && num(H.gdpnow.value)) K.push(['GDPNow', H.gdpnow.value.toFixed(1) + '%', 'Atlanta Fed estimate, ' + H.gdpnow.quarter]);
    var y2 = lastOf(ser(F, 'DGS2')), y10 = lastOf(ser(F, 'DGS10')), ry = lastOf(ser(F, 'DFII10'));
    if (y2) K.push(['2-year yield', y2[1].toFixed(2) + '%', 'the market\'s Fed path, ' + dDay(y2[0])]);
    if (y10) K.push(['10-year yield', y10[1].toFixed(2) + '%', dDay(y10[0])]);
    if (ry) K.push(['Real 10-year yield', ry[1].toFixed(2) + '%', 'after inflation, ' + dDay(ry[0])]);
    return K;
  }
  function calStats(cc, c) {
    var o = calFor(cc, c), K = [];
    KIND.forEach(function (k) {
      var x = o[k[0]]; if (!x || (k[0] === 'rate' && cbOf(cc, c))) return;
      if (x.past && x.past.act) K.push([x.label, x.past.act, day(x.past.t) + (x.past.exp ? ', expected ' + x.past.exp : '')]);
      else if (x.past && (x.past.exp || x.past.prev)) K.push([x.label, x.past.prev || x.past.exp, (x.past.prev ? 'the print before ' : 'the forecast for ') + day(x.past.t) + (x.past.prev && x.past.exp ? '; ' + x.past.exp + ' was expected that day' : '') + ', the result is not in the calendar']);   // never the consensus where a result belongs (23 Dec 2026)
      else if (x.next && (x.next.prev || x.next.exp)) K.push([x.label, x.next.prev || '—', 'last print; next ' + day(x.next.t) + (x.next.exp ? ', expected ' + x.next.exp : '')]);
    });
    if (cc === 'EUR') { var e2 = lastOf(ser((c.cache && c.cache.fred) || {}, 'ECB2Y')); if (e2) K.push(['2-year yield', (+e2[1]).toFixed(2) + '%', 'euro area, ' + dDay(e2[0])]); }
    return K;
  }
  // central bank rates (macro/cbrates.json, council/cbrates.mjs: the BIS series, a few days behind a decision)
  // The BIS file runs days behind a decision: where the futures feed (macro/backdrop.json) already holds a new rate, every card on the page
  // reads that one, with the BIS figure kept beside it (23 Dec 2026: the euro was 2.75% in one card and 2.5% in three others, the yen likewise)
  function freshRates(c) {
    var R = c && c.cbr && c.cbr.rates, B = c && c.bd && c.bd.banks; if (!R || !B) return c;
    var out = {}; Object.keys(R).forEach(function (cc) {
      var r = R[cc], b = B[cc], d = r && b && num(b.rate) && num(r.rate) ? b.rate - r.rate : 0, asOf = r && Date.parse(r.asOf + 'T23:59:59Z') / 1000;
      if (!r || r.range || Math.abs(d) < .05 || Math.abs(d) > 1 || !(Date.parse(c.bd.at) / 1000 > asOf)) { out[cc] = r; return; }
      var o = calFor(cc, c).rate, dec = o && o.past && o.past.t > asOf ? new Date(o.past.t * 1000).toISOString().slice(0, 10) : null;
      out[cc] = Object.assign({}, r, { rate: b.rate, prev: r.rate, chg: Math.round(d * 100), changed: dec, bis: r.rate });
    });
    c.cbr = Object.assign({}, c.cbr, { rates: out }); return c;
  }
  function cbOf(cc, c) { var r = c && c.cbr && c.cbr.rates && c.cbr.rates[cc]; return r && num(r.rate) ? r : null; }
  var rp = function (v) { var t = (+v).toFixed(2); return (t.slice(-1) === '0' ? (+v).toFixed(t.slice(-2) === '00' ? 0 : 1) : t) + '%'; };
  var rv = function (r) { return r.range ? rp(r.range[0]).replace('%', '') + '–' + rp(r.range[1]) : rp(r.rate); };
  function rateTile(cc, c) {
    var r = cbOf(cc, c); if (!r) return cc === 'SGD' ? ['Central bank rate', 'None', 'the MAS steers the exchange rate, not a rate'] : null;
    var val = rv(r), bits = [];
    if (num(r.bis)) bits.push((r.chg > 0 ? 'raised ' : 'cut ') + Math.abs(r.chg) + ' bp' + (r.changed ? ' on ' + dDay(r.changed) : '') + ', from CondorEdge\u2019s futures feed; the BIS file still says ' + rp(r.bis));
    else if (r.changed && num(r.chg)) bits.push((r.chg > 0 ? 'raised ' : 'cut ') + Math.abs(r.chg) + ' bp on ' + dDay(r.changed) + (r.changed.slice(0, 4) !== String(new Date().getUTCFullYear()) ? ' ' + r.changed.slice(0, 4) : ''));
    else bits.push('unchanged in two years');
    if (num(r.y1) && Math.abs(r.rate - r.y1) >= 0.005) bits.push(rp(r.y1) + ' a year ago');
    // a decision the calendar holds after the BIS date: its consensus (the BIS adds the result a few days later)
    // the calendar's ECB figure is the main refinancing rate, the BIS's the deposit rate (0.15 lower): it is named.
    var mro = cc === 'EUR' ? ' (the main refinancing rate, a little above this one)' : '';
    var o = calFor(cc, c).rate, nxt = null, asOf = Date.parse(r.asOf + 'T23:59:59Z') / 1000;
    if (o && o.past && o.past.t > asOf && num(r.bis)) nxt = o.next || null;
    else if (o && o.past && o.past.t > asOf) bits.push('decision on ' + day(o.past.t) + ': ' + (o.past.act ? o.past.act + mro : o.past.exp ? 'expected ' + o.past.exp + mro : 'see the release'));
    else if (o && o.next) nxt = o.next;
    if (nxt) bits.push('next decision ' + day(nxt.t) + (nxt.exp ? ', expected ' + nxt.exp + mro : ''));
    return ['Central bank rate', val, bits.join('; ')];
  }
  function ratesWorld(m, c) {
    var R = c && c.cbr && c.cbr.rates; if (!R) return '';
    var L = Object.keys(R).filter(function (k) { return num(R[k].rate); }).map(function (k) { return { cc: k, r: R[k].rate, chg: R[k].chg, changed: R[k].changed, y1: R[k].y1 }; }).sort(function (a, b) { return b.r - a.r; });
    var cap = Math.min(Math.max.apply(null, L.map(function (x) { return x.r; })), 12) || 1, mine = m.legs;
    var rows = L.map(function (x) {
      var on = mine.indexOf(x.cc) >= 0, w = Math.max(1, Math.min(x.r, cap) / cap * 100), dir = num(x.y1) ? (x.r > x.y1 + .004 ? '▲' : x.r < x.y1 - .004 ? '▼' : '') : '';
      return '<li' + (on ? ' class="on"' : '') + '><span class="cc">' + esc(x.cc) + '</span><span class="bar"><i style="width:' + w.toFixed(1) + '%"></i></span><b>' + rv(R[x.cc]) + '</b><small class="' + (dir === '▲' ? 'up' : dir === '▼' ? 'down' : 'flat') + '" title="against a year ago">' + (dir || '·') + '</small></li>';
    }).join('');
    var gap = '';
    var gb = m.fx ? m.base : m.cur && m.ccy !== 'USD' ? m.ccy : null, gq = m.fx ? m.quote : 'USD';
    if (gb && R[gb] && R[gq]) {
      m = { base: gb, quote: gq };
      var g = R[m.base].rate - R[m.quote].rate;
      var gv = function (k) { return rv(R[k]) + (R[k].range ? ' (' + (+R[k].rate).toFixed(2) + '% mid)' : ''); };
      gap = '<p class="gap">Rate gap: <b>' + esc(m.base) + ' ' + gv(m.base) + '</b> against <b>' + esc(m.quote) + ' ' + gv(m.quote) + '</b>, ' + (Math.abs(g) < .005 ? 'no difference.' : Math.abs(g).toFixed(2) + ' points in favour of the ' + esc(g > 0 ? m.base : m.quote) + '. Holding the higher-rate currency earns about that much a year, before the broker\'s financing; a wider gap tends to draw money its way.') + '</p>';
    }
    return '<div class="world inner"><h3>Central bank rates <span class="muted">· every currency on this page, highest first' + (c.cbr.at ? ', BIS data read ' + esc(dDay(c.cbr.at.slice(0, 10))) : '') + '</span></h3>' + gap + '<ul class="wr">' + rows + '</ul><p class="watch">▲ / ▼ = higher / lower than a year ago. ' + (L.some(function (x) { return num(R[x.cc].bis); }) ? esc(L.filter(function (x) { return num(R[x.cc].bis); }).map(function (x) { return x.cc; }).join(' and ')) + ': the new rate from CondorEdge\u2019s futures feed, the BIS file follows. ' : '') + 'Singapore has no policy rate: the MAS steers its dollar inside a band. A Fed figure is its target range.</p></div>';
  }
  // the country's own numbers (11 Dec 2026, owner: "I need data that is actually important"): macro/world.json, council/world-data.mjs,
  // from the BIS and FRED. Added to each currency's tiles: inflation where the calendar gave none, the real policy rate (the rate
  // less inflation, what money really earns), whether the currency is dear or cheap against its trading partners after inflation
  // (the BIS real effective rate against its ten-year average), the ten-year yield against the US one, and unemployment where the
  // calendar gave none.
  var ymLabel = function (ym) { return ym ? MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4) : ''; };
  var pf = function (v, d) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; };
  function worldTiles(key, c, have) {
    var W = c && c.wd && c.wd.ccys && c.wd.ccys[key]; if (!W) return [];
    var out = [], has = function (re) { return have.some(function (x) { return re.test(x[0]); }); }, cb = cbOf(key, c), us = c.wd.ccys.USD;
    if (W.cpi && !has(/^Inflation/)) out.push(['Inflation (CPI, year)', pf(W.cpi.v), ymLabel(W.cpi.month) + (W.cpi.prev != null ? '; ' + pf(W.cpi.prev) + ' the month before' : '') + (W.cpi.ago3 != null ? ', ' + pf(W.cpi.ago3) + ' three months before' : '')]);
    if (W.cpi && cb && !has(/^Real policy/)) { var ucpi = key === 'USD' && have.filter(function (x) { return /^Inflation/.test(x[0]) && num(parseFloat(x[1])); })[0], cv = ucpi ? parseFloat(ucpi[1]) : W.cpi.v, cm = ucpi ? ucpi[2] : ymLabel(W.cpi.month), rr = cb.rate - cv; out.push(['Real policy rate', pf(rr), 'policy rate ' + pf(cb.rate, 2) + ' less inflation ' + pf(cv) + ' (' + cm + '): ' + (rr < -0.25 ? 'money loses value held in this currency' : rr > 0.25 ? 'money earns above inflation' : 'about level with inflation')]); }
    if (W.reer) { var v = W.reer.vs, word = Math.abs(v) < 2.5 ? 'near fair value' : (v > 0 ? pf(v, 0) + ' dear' : pf(-v, 0) + ' cheap'); out.push(['Dear or cheap', word, 'real effective rate (against trading partners, after inflation) ' + W.reer.v + ' in ' + ymLabel(W.reer.month) + ' against a ' + W.reer.years + '-year average of ' + W.reer.avg10 + '; a reading over years, not weeks: dear currencies tend to fall back, cheap ones to recover']); }
    if (W.y10 && !has(/10-year yield/)) { var g = us && us.y10 && key !== 'USD' ? W.y10.v - us.y10.v : null; out.push(['10-year yield', pf(W.y10.v, 2), ymLabel(W.y10.month) + ' average' + (key === 'EUR' ? ', Germany' : '') + (g != null ? '; ' + Math.abs(g).toFixed(2) + ' points ' + (g > 0 ? 'above' : 'below') + ' the US 10-year (' + pf(us.y10.v, 2) + ')' : '')]); }
    if (W.unemp && !has(/^Unemployment/)) out.push(['Unemployment', pf(W.unemp.v), ymLabel(W.unemp.month)]);
    return out;
  }
  function fundLeg(key, title, who, c, tag) {
    var pr = PROF[key] || [], K = c ? (key === 'USD' ? usStats(c) : calStats(key, c)) : [], rt = c && rateTile(key, c); if (rt) K.unshift(rt);
    if (c && CCY[key]) K = K.concat(worldTiles(key, c, K));
    var st = K.length ? '<div class="fstats">' + K.map(function (x) { return '<div><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b><p>' + esc(x[2]) + '</p></div>'; }).join('') + '</div>' : '';
    return '<div class="fl inner"><h3><span class="badge" aria-hidden="true">' + esc(tag || key) + '</span>' + esc(title) + '</h3>' + (who ? '<p class="who">' + esc(who) + '</p>' : '') + st +
      (pr.length ? '<ul class="drivers">' + pr.map(function (d) { return '<li><b>' + esc(d[0]) + '</b>: ' + esc(d[1]) + '</li>'; }).join('') + '</ul>' : '') + (WATCH[key] ? '<p class="watch">Watch: ' + esc(WATCH[key]) + '.</p>' : '') + '</div>';
  }
  function drawFund(c) {
    var m = BY[S.k]; if (!m) return; var H = [];
    if (m.cur) H.push(fundLeg(m.ccy, CCY[m.ccy][0], CCY[m.ccy][1], c));
    else if (m.fx) [m.base, m.quote].forEach(function (cc) { H.push(fundLeg(cc, CCY[cc][0], CCY[cc][1], c)); });
    else {
      var pk = PROF[m.k] ? m.k : m.grp === 'Indices' ? 'index' : m.k;
      H.push(fundLeg(pk, m.name, m.desc, null, m.tag));
      m.legs.forEach(function (cc) { if (CCY[cc]) H.push(fundLeg(cc, CCY[cc][0], CCY[cc][1], c)); });
    }
    // the rate gap where the council holds both two-year yields (EUR/USD)
    var gap = '';
    if (c && c.f && c.f.regime && num(c.f.regime.usEu2ySpread) && (m.cur ? m.ccy === 'EUR' || m.ccy === 'USD' : m.legs.indexOf('EUR') >= 0 && m.legs.indexOf('USD') >= 0)) gap = ' US two-year yields are ' + c.f.regime.usEu2ySpread.toFixed(2) + ' points above the euro area\'s: money earns more in dollars.';
    $('fd').classList.toggle('one', !!m.cur); $('fd').innerHTML = H.join('') + (c ? ratesWorld(m, c) : '');
    $('fd-note').textContent = c === undefined ? 'Loading the latest numbers…' : (c ? 'Central bank rates from the BIS (a few days behind a decision: a later decision shows its consensus). Inflation, the dear-or-cheap reading, ten-year yields and unemployment where the calendar gives none: BIS and FRED, a few weeks behind. US figures from official data (FRED, the Atlanta Fed); the others from the economic calendar, which gives the consensus and the previous print, not the result.' + gap : 'Sign in to see the latest numbers: every central bank\'s rate, inflation, jobs and growth for each currency.') + ' Fundamentals move prices over weeks and months; around a release the surprise against the consensus is what counts.';
  }

  // ---- macro check (10 Dec 2026, owner: "use this skill to improve the markets", the macro-fundamentals skill): its weekly review
  // in order (dollar trend, US 2 and 10-year yields and their gap, inflation expectations and the real yield, the stock market's
  // mood, the cycle, the next CPI / payrolls / central bank dates), then one bias for this market with what would prove it wrong.
  // Each line names its source (data, council, calendar, measured here, tested 2013-2026). Context, never an entry signal.
  var TESTED = {
    gold: ['Gold against the dollar still holds, but weaker in the last two years (correlation −0.38).', 'Gold against the 10-year yield has weakened a lot.', 'A dollar and 10-year trend filter did not improve a daily gold breakout strategy.'],
    CAD: ['Oil against the Canadian dollar has weakened a lot or nearly vanished.'],
    JPY: ['The yen against yields has weakened a lot or nearly vanished.', 'The books\' yen repatriation seasonality was not supported.']
  };
  function fs(F, k) { var a = ser(F, k); return a ? a.filter(function (x) { return num(x[1]); }) : null; }
  function chg(a, n) { return a && a.length > n ? a[a.length - 1][1] - a[a.length - 1 - n][1] : null; }
  function avgLast(a, n) { if (!a || a.length < n) return null; var t = 0; for (var i = a.length - n; i < a.length; i++) t += a[i][1]; return t / n; }
  var bp = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + ' bp'; };
  // daily changes keyed by date: log change for prices, plain difference for yields and the VIX
  function dchg(rows, diff) { var o = {}; for (var i = 1; i < rows.length; i++) { var a = rows[i - 1][1], b = rows[i][1]; if (num(a) && num(b) && (diff || (a > 0 && b > 0))) o[rows[i][0]] = diff ? b - a : Math.log(b / a); } return o; }
  function barRows(B) { return (B || []).map(function (b) { return [new Date(b.time * 1000).toISOString().slice(0, 10), b.close]; }); }
  function corr(A, B, from, to) {
    var xs = [], ys = []; Object.keys(A).sort().forEach(function (d) { if (d >= from && d < to && num(B[d])) { xs.push(A[d]); ys.push(B[d]); } });
    var n = xs.length; if (n < 40) return null;
    var mx = xs.reduce(function (s, v) { return s + v; }, 0) / n, my = ys.reduce(function (s, v) { return s + v; }, 0) / n, sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); syy += (ys[i] - my) * (ys[i] - my); }
    return sxx && syy ? { r: sxy / Math.sqrt(sxx * syy), n: n } : null;
  }
  // the links worth measuring for a market: [label, source ('fred:<id>' or 'bars:<key>'), difference?]
  function linksFor(m) {
    var L = [['the broad dollar index', 'fred:DTWEXBGS', false]];
    if (m.k === 'xau' || m.k === 'xag') L.push(['the real 10-year yield', 'fred:DFII10', true], ['the 10-year yield', 'fred:DGS10', true]);
    else if (m.legs.indexOf('JPY') >= 0) L.push(['the US 10-year yield', 'fred:DGS10', true]);
    else if (m.legs.indexOf('CAD') >= 0 || m.legs.indexOf('NOK') >= 0) L.push(['WTI crude oil', 'bars:wtico', false]);
    if (m.grp === 'Indices' || m.grp === 'Crypto' || ['AUD', 'NZD', 'MXN', 'ZAR'].some(function (c) { return m.legs.indexOf(c) >= 0; })) L.push(['the VIX (fear gauge)', 'fred:VIXCLS', true]);
    if (m.grp === 'Crypto') L.push(['the Nasdaq 100', 'bars:nas100', false]);
    if (m.legs.indexOf('AUD') >= 0) L.push(['copper', 'bars:xcu', false]);
    if (m.k === 'xau') L.push(['the S&P 500', 'bars:spx500', false]);
    return L.slice(0, 4);
  }
  var linkWord = function (r) { var a = Math.round(Math.abs(r) * 100) / 100; return a < .15 ? 'little link' : a < .35 ? 'some link' : a < .6 ? 'a clear link' : 'a strong link'; };
  // ---- the options market (11 Dec 2026, owner: "use all data available to improve markets"): macro/options.json, written by
  // council/options-vol.mjs from CondorEdge's keyless feeds. Members only (it loads with the council's files). Said as what the options
  // market prices, not advice and not a tested edge; the source is named on the card.
  function optRead(o, rvAnn, flip, year) {
    var sig = o.iv / Math.sqrt(year || 252), ratio = num(rvAnn) && rvAnn > 0 ? o.iv / rvAnn : null;
    var rr = num(o.rr) ? (flip ? -o.rr : o.rr) : null, r = rr == null ? null : rr / o.iv, sk;
    if (r == null) sk = null;
    else if (r <= -0.15) sk = 'Protection against a fall costs clearly more than bets on a rise.';
    else if (r <= -0.05) sk = 'Protection against a fall costs a little more than bets on a rise.';
    else if (r >= 0.15) sk = 'Bets on a rise cost clearly more than protection against a fall.';
    else if (r >= 0.05) sk = 'Bets on a rise cost a little more than protection against a fall.';
    else sk = 'Bets on a rise and protection against a fall cost about the same.';
    return { sig: sig, ratio: ratio, vs: ratio == null ? null : ratio >= 1.25 ? 'rougher' : ratio <= 0.8 ? 'calmer' : 'level', skew: sk, rr: rr };
  }
  function drawOptions(c) {
    var card = $('opcard'), box = $('op'), m = BY[S.k], s = S.st;
    if (!card || !box || !m) return;
    var o = c && c.opt && c.opt.markets && c.opt.markets[m.k];
    if (!o || !s || !num(S.last) || !num(o.iv) || o.iv <= 0) { card.hidden = true; return; }
    var flip = !!m.cur && /^USD\//.test(o.name || ''), rv = num(s.v20) ? s.v20 * Math.sqrt(yearDays(S.k)) * 100 : null, R = optRead(o, rv, flip, yearDays(S.k)), d = S.last * R.sig / 100;
    var H = [];
    H.push('<div class="inner"><h3>A normal day, as the options see it</h3><p><b>±' + R.sig.toFixed(2) + '%</b>' + (m.cur ? '' : ' (about ' + esc(unit(m, d)) + ')') + ' a day, from an implied volatility of <b>' + o.iv.toFixed(1) + '%</b> a year in ' + esc(o.name) + ' options (' + esc(o.tenor) + ').</p></div>');
    if (R.vs) H.push('<div class="inner"><h3>Options against the last 20 days</h3><p>The options price <b>' + o.iv.toFixed(1) + '%</b> a year; the last 20 days moved <b>' + rv.toFixed(1) + '%</b> a year. ' + (R.vs === 'rougher' ? 'The options market is paying for a rougher stretch than the last month delivered.' : R.vs === 'calmer' ? 'The options market expects a calmer stretch than the last month delivered.' : 'About what the last month delivered.') + '</p></div>');
    if (R.skew) H.push('<div class="inner"><h3>Which side costs more</h3><p>' + esc(R.skew) + ' <span class="sub">(25-delta risk reversal ' + (R.rr > 0 ? '+' : R.rr < 0 ? '\u2212' : '') + Math.abs(R.rr).toFixed(1) + ' volatility points' + (flip ? ', turned round to read for ' + esc(nm(m.ccy)) : '') + ')</span></p></div>');
    box.innerHTML = H.join('');
    var basis = o.basis === 'settlement' ? 'end-of-day settlement values' : o.basis === 'model' ? 'CondorEdge\'s model of the options, not a traded quote' : 'option quotes delayed by up to about 15 minutes';
    var at = Date.parse(o.at); $('op-note').innerHTML = esc(o.name) + ' options, ' + (isNaN(at) ? '' : 'as of ' + esc(when(at / 1000)) + ', ') + esc(basis) + '. Source: <a href="' + esc(o.url || 'https://condoredge.com') + '" target="_blank" rel="noopener noreferrer">CondorEdge</a>. A reading of option prices, not advice and not a tested edge.';
    card.hidden = false;
  }

  // ---- headlines (11 Dec 2026, owner: "each market should have headlines, important news of the chosen coin"): macro/market-news.json,
  // written by council/market-news.mjs; a story is filed under every market its title names. Members only (it loads with the council's files).
  function agoTxt(iso) {
    var t = Date.parse(iso); if (isNaN(t)) return ''; var m = Math.max(0, Math.round((Date.now() - t) / 6e4));
    return m < 60 ? (m < 2 ? 'just now' : m + ' min ago') : m < 48 * 60 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
  }
  function drawNews(c) {
    var card = $('nwcard'), ul = $('nw'), m = BY[S.k];
    if (!card || !ul || !m) return;
    var N = c && c.news && c.news.markets;
    if (!N) { card.hidden = true; return; }
    var rows = N[m.k] || [];
    $('nw-sub').textContent = 'the latest news that names ' + inText(m);
    ul.innerHTML = rows.length ? rows.map(function (x) {
      var safe = /^https?:\/\//.test(x.link || ''), t = esc(x.title);
      return '<li>' + (safe ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : '<span>' + t + '</span>') + '<span class="nw-m">' + esc(x.src) + ' \u00b7 ' + esc(agoTxt(x.at)) + '</span></li>';
    }).join('') : '<li><span class="sub">No headline in the last three days names ' + esc(inText(m)) + ' in the feeds the desk reads.</span></li>';
    card.hidden = false;
  }
  // ---- what it moves with (11 Dec 2026): macro/correlations.json, written by council/correlations.mjs from the council's daily candles.
  // Members only (it loads with the council's files). A market with no daily file (crypto) has no card.
  function corrRows(list, side) {
    if (!list || !list.length) return '<p class="sub">Nothing has moved clearly ' + (side > 0 ? 'with' : 'against') + ' it lately (a correlation of 0.3 or more either way).</p>';
    return '<ul class="cr-l">' + list.map(function (x) {
      var b = BY[x[0]]; if (!b) return '';
      var sg = function (v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2); };
      return '<li><a href="?s=' + esc(x[0]) + '" data-k="' + esc(x[0]) + '">' + esc(b.name) + '</a><span class="cr-r">' + sg(x[1]) + (num(x[2]) ? '<span class="cr-y">year ' + sg(x[2]) + '</span>' : '') + '</span></li>';
    }).join('') + '</ul>';
  }
  function drawCorr(c) {
    var card = $('crcard'), box = $('cr'), m = BY[S.k];
    if (!card || !box || !m) return;
    var K = c && c.corr && c.corr.markets;
    if (!K || m.kr) { card.hidden = true; return; }
    var e = K[m.k] || { 'with': [], against: [] };
    box.innerHTML = '<div class="inner"><h3>Moves with it</h3>' + corrRows(e['with'], 1) + '</div><div class="inner"><h3>Moves against it</h3>' + corrRows(e.against, -1) + '</div>';
    $('cr-t').lastChild.textContent = 'What ' + inText(m) + ' moves with';
    card.hidden = false;
  }

  // ---- its own drivers (11 Dec 2026, owner: "internet stuff that got effects in each currency differently"): the markets that
  // textbooks tie to each one (copper and gold for the Australian dollar, crude for the Canadian dollar and the krone, stocks and
  // gold for the yen and franc, platinum for the rand...) set beside how it has really moved with them. Public candles, no council file.
  // The list is a plain choice from standard references, not a tested rule; the reading is the last 60 days.
  // series that drive a market but are not a page of their own (bonds are CFD prices: a price that rises is a yield that falls)
  var DX = { usb10y: 'US 10-year bonds (price)', usb02y: 'US 2-year bonds (price)', de10yb: 'German 10-year Bunds (price)', uk10yb: 'UK 10-year gilts (price)', cn50: 'China 50 index', sg30: 'Singapore 30 index', ch20: 'Swiss 20 index', in50: 'India 50 index', corn: 'Corn', wheat: 'Wheat', soybn: 'Soybeans', sugar: 'Sugar' };
  var DRV = {
    USD: [['usb02y', -1, 'dearer bonds mean lower yields: higher US yields lift the dollar'], ['usb10y', -1, 'the 10-year yield, the other way round'], ['xau', -1, 'a dearer dollar makes gold dearer abroad'], ['spx500', -1, 'the dollar is bought as a haven in a scare'], ['eur', -1, 'the euro is the biggest weight in the dollar’s basket']],
    EUR: [['usb10y', 1, 'lower US yields help the euro'], ['de10yb', -1, 'dearer Bunds mean lower German yields, which weigh on the euro'], ['de40', 1, 'a growth currency, close to the German market'], ['bco', -1, 'Europe imports its energy'], ['natgas', -1, 'dearer gas hurts euro-area industry'], ['gbp', 1, 'moves with its neighbour, the pound']],
    GBP: [['uk10yb', -1, 'dearer gilts mean lower UK yields, which weigh on the pound'], ['usb10y', 1, 'lower US yields help the pound'], ['spx500', 1, 'trades with risk appetite'], ['eur', 1, 'moves with its neighbour, the euro'], ['uk100', 1, 'its home market']],
    JPY: [['usb10y', 1, 'dearer US bonds mean lower US yields, a narrower gap and a stronger yen'], ['spx500', -1, 'bought in a scare, sold when stocks run'], ['xau', 1, 'both are havens'], ['jp225', -1, 'a weak yen lifts Japanese exporters'], ['bco', -1, 'Japan imports its oil']],
    AUD: [['xcu', 1, 'China’s building demand'], ['xau', 1, 'Australia mines gold'], ['cn50', 1, 'China is its biggest customer'], ['spx500', 1, 'a risk currency'], ['au200', 1, 'its home market'], ['usb02y', 1, 'lower US yields narrow the rate gap']],
    NZD: [['aud', 1, 'its neighbour and twin'], ['cn50', 1, 'China is its biggest customer'], ['spx500', 1, 'a risk currency'], ['xcu', 1, 'Chinese demand'], ['usb02y', 1, 'lower US yields narrow the rate gap']],
    CAD: [['wtico', 1, 'oil is its main export'], ['bco', 1, 'the world price of oil'], ['us30', 1, 'three quarters of exports go to the US'], ['spx500', 1, 'moves with risk appetite'], ['natgas', 1, 'a gas exporter too'], ['usb10y', -1, 'rising US yields pull money south']],
    CHF: [['xau', 1, 'both are havens'], ['spx500', -1, 'bought in a scare'], ['eur', 1, 'its biggest trading partner’s currency'], ['de10yb', 1, 'lower euro-area yields push money into francs'], ['ch20', -1, 'a strong franc hurts Swiss exporters']],
    NOK: [['bco', 1, 'oil and gas are its main exports'], ['natgas', 1, 'Norway sells gas to Europe'], ['spx500', 1, 'a small, cyclical currency'], ['eur', 1, 'Europe is its main market']],
    SEK: [['eur', 1, 'Sweden sells into Europe'], ['de40', 1, 'German demand'], ['spx500', 1, 'a small, cyclical currency'], ['de10yb', -1, 'lower euro-area yields weigh on the krona']],
    MXN: [['spx500', 1, 'sold in a scare'], ['us30', 1, 'four fifths of exports go to the US'], ['wtico', 1, 'Mexico exports crude'], ['usb02y', 1, 'lower US yields narrow the carry']],
    ZAR: [['xau', 1, 'gold exports'], ['xpt', 1, 'platinum exports'], ['xpd', 1, 'palladium exports'], ['xcu', 1, 'metal exports to China'], ['spx500', 1, 'a high-yield currency, sold in a scare'], ['in50', 1, 'moves with emerging-market mood']],
    CNH: [['xcu', 1, 'China uses half the world’s copper'], ['cn50', 1, 'its home market'], ['hk33', 1, 'Hong Kong shows how investors read China'], ['spx500', 1, 'moves with global risk mood'], ['bco', -1, 'China imports its oil']],
    PLN: [['eur', 1, 'Poland trades with Germany'], ['de40', 1, 'German demand'], ['eu50', 1, 'euro-area mood'], ['de10yb', -1, 'lower euro-area yields weigh on the zloty']],
    SGD: [['sg30', 1, 'its home market'], ['cn50', 1, 'Asian trade and China'], ['jp225', 1, 'Asian exports']],
    TRY: [['bco', -1, 'Turkey imports its energy'], ['spx500', 1, 'sold with other emerging currencies in a scare'], ['eur', 1, 'Europe is its main market']],
    xau: [['usd', -1, 'gold is priced in dollars'], ['usb10y', 1, 'dearer bonds mean lower yields, which help gold that pays none'], ['xag', 1, 'silver follows gold'], ['chf', 1, 'another haven'], ['jpy', 1, 'another haven'], ['spx500', -1, 'bought when stocks fall']],
    xag: [['xau', 1, 'follows gold'], ['xcu', 1, 'half of it goes to industry'], ['usd', -1, 'priced in dollars'], ['usb10y', 1, 'lower yields help metals that pay none']],
    xcu: [['cn50', 1, 'China is the biggest buyer'], ['cnh', 1, 'the yuan’s mood'], ['spx500', 1, 'tracks world growth'], ['aud', 1, 'Australia sells metals to China'], ['usd', -1, 'priced in dollars']],
    xpt: [['xau', 1, 'precious metals move together'], ['xpd', 1, 'both feed car exhausts'], ['zar', 1, 'South Africa mines most of it'], ['de40', 1, 'German car makers']],
    xpd: [['xpt', 1, 'both feed car exhausts'], ['xau', 1, 'precious metals move together'], ['zar', 1, 'South Africa is the second producer'], ['de40', 1, 'German car makers']],
    bco: [['cad', 1, 'oil is Canada’s main export'], ['nok', 1, 'oil is Norway’s main export'], ['usd', -1, 'priced in dollars'], ['spx500', 1, 'demand follows growth'], ['wtico', 1, 'the US price of oil']],
    natgas: [['wtico', 1, 'both are energy'], ['bco', 1, 'both are energy'], ['nok', 1, 'Norway sells gas to Europe']],
    btc: [['nas100', 1, 'trades as a risk asset, with tech stocks'], ['usd', -1, 'a stronger dollar tightens money for every risk asset'], ['xau', 1, 'both are sold as stores of value'], ['usb02y', 1, 'lower US yields ease money']],
    eth: [['btc', 1, 'follows bitcoin, with bigger swings'], ['nas100', 1, 'trades with tech stocks']],
    sol: [['btc', 1, 'follows bitcoin, with bigger swings'], ['eth', 1, 'a rival network that moves with ether']],
    xrp: [['btc', 1, 'follows the crypto market'], ['eth', 1, 'moves with the big coins']],
    nas100: [['btc', 1, 'both are risk assets'], ['jpy', -1, 'the yen is bought in a scare'], ['usb10y', 1, 'lower yields raise what future profits are worth']],
    spx500: [['xcu', 1, 'copper tracks world growth'], ['jpy', -1, 'the yen is bought in a scare'], ['usb10y', 1, 'lower yields raise what future profits are worth']]
  };
  DRV.wtico = DRV.bco.map(function (x) { return x[0] === 'wtico' ? ['bco', 1, 'the world price of oil'] : x; });   // never itself: it stood here with a correlation of +1.00 (23 Dec 2026)
  function pearson(a, b) {
    var n = a.length; if (n < 20) return null; var ma = a.reduce(function (s, x) { return s + x; }, 0) / n, mb = b.reduce(function (s, x) { return s + x; }, 0) / n, sab = 0, saa = 0, sbb = 0;
    for (var i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null;
  }
  // 60-day correlation of daily moves and the 21-day change of two daily series, matched by day
  function driverRead(own, drv) {
    var d = function (t) { return Math.floor(t / 86400); }, mp = {}; drv.forEach(function (b) { mp[d(b.time)] = b.close; });
    var xs = own.filter(function (b) { return mp[d(b.time)] != null; }).slice(-61); if (xs.length < 25) return null;
    var ra = [], rb = []; for (var i = 1; i < xs.length; i++) { var a0 = xs[i - 1].close, a1 = xs[i].close, b0 = mp[d(xs[i - 1].time)], b1 = mp[d(xs[i].time)]; if (a0 > 0 && b0 > 0) { ra.push(Math.log(a1 / a0)); rb.push(Math.log(b1 / b0)); } }
    var ch = function (B) { return B.length > 21 ? B[B.length - 1].close / B[B.length - 22].close - 1 : null; };
    return { r: pearson(ra, rb), own: ch(own), drv: ch(drv) };
  }
  function drvWord(sign, r) {
    if (r == null) return ['not enough days', 'flat'];
    var x = r * sign; return x >= 0.3 ? ['moving as expected', 'up'] : x <= -0.3 ? ['moving the opposite way lately', 'down'] : ['not linked lately', 'flat'];
  }
  // a market inside a sentence: the euro, gold, WTI crude, Nasdaq 100
  function inText(m) { return m.cur ? 'the ' + nm(m.ccy) : m.grp === 'Indices' || /^[A-Z]{2,}\b/.test(m.name) ? m.name : m.grp === 'Energy' && /^Brent/.test(m.name) || m.fx ? m.name : m.name.toLowerCase(); }
  function drawDrivers() {
    var card = $('drcard'), box = $('dr'), m = BY[S.k]; if (!card || !box || !m) return;
    var key = m.cur ? m.ccy : m.k, L = DRV[key]; if (!L || !S.D) { card.hidden = true; return; }
    var my = S.seq, k0 = S.k; card.hidden = false; box.innerHTML = '<p class="sub skel" style="height:80px"></p>';
    $('dr-t').lastChild.textContent = 'What drives ' + inText(m) + ' in particular';
    Promise.all(L.map(function (x) { return bars(x[0], '1d', 300).then(function (b) { return isCry(x[0]) ? b : days(b); }).catch(function () { return null; }); })).then(function (R) {
      if (my !== S.seq || k0 !== S.k) return;
      var own = S.D, held = 0, seen = 0, rows = L.map(function (x, i) {
        var b = BY[x[0]] ? { name: BY[x[0]].name, link: 1 } : DX[x[0]] ? { name: DX[x[0]] } : null, rd = R[i] && R[i].length > 30 ? driverRead(own, R[i]) : null; if (!b) return '';
        var w = drvWord(x[1], rd && rd.r), sg = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2); };
        if (rd && rd.r != null) { seen++; if (w[1] === 'up') held++; }
        return '<li><div>' + (b.link ? '<a href="?s=' + esc(x[0]) + '" data-k="' + esc(x[0]) + '">' + esc(b.name) + '</a>' : '<strong>' + esc(b.name) + '</strong>') + '<span class="dr-w">' + esc(x[2]) + ' (expected ' + (x[1] > 0 ? 'together' : 'opposite') + ')</span></div>' +
          '<div class="dr-r"><span class="dr-v ' + w[1] + '">' + esc(w[0]) + '</span><span class="cr-y">' + (rd && rd.r != null ? 'correlation ' + sg(rd.r) : '') + (rd && num(rd.drv) ? ' · ' + esc(b.name) + ' ' + (rd.drv >= 0 ? '+' : '−') + Math.abs(rd.drv * 100).toFixed(1) + '% over a month' : '') + '</span></div></li>';
      }).join('');
      box.innerHTML = (seen ? '<p class="dr-sum"><b>' + held + ' of ' + seen + '</b> usual links are holding over the last 60 days.</p>' : '') + '<ul class="dr-l">' + rows + '</ul>';
    });
  }
  // ---- the crucial numbers (11 Dec 2026, owner: "I want crucial data for each one"): macro/crucial.json, council/crucial.mjs, FRED's keyless
  // series. Which series sits beside which market is a plain choice from standard references, with the reason on each line.
  var KD = {
    USD: [['dollar', 'the trade-weighted dollar itself'], ['real10', 'higher real yields pull money into dollars'], ['be10', 'what the bond market expects inflation to be'], ['curve', 'a flat or inverted curve signals a slowing economy']],
    EUR: [['eugas', 'the euro area\u2019s energy bill'], ['dollar', 'the other side of the euro against the dollar'], ['real10', 'higher US real yields pull money out of euros'], ['vix', 'fear lifts the dollar against the euro']],
    GBP: [['dollar', 'the other side of the pound against the dollar'], ['real10', 'higher US real yields pull money out of pounds'], ['vix', 'fear lifts the dollar against the pound']],
    JPY: [['real10', 'higher US yields widen the gap that pushes the yen down'], ['vix', 'the yen is bought in a scare'], ['jpgas', 'Japan imports its gas: a dearer bill weighs on the yen'], ['curve', 'a flat US curve means falling yields ahead']],
    AUD: [['iron', 'Australia\u2019s biggest export'], ['copper', 'Chinese building demand'], ['vix', 'a risk currency: it falls when fear rises']],
    NZD: [['vix', 'a risk currency: it falls when fear rises'], ['dollar', 'the other side of the kiwi against the dollar']],
    CAD: [['crude', 'US crude stocks: a build weighs on oil, the loonie\u2019s main export'], ['gas', 'Canada exports gas as well as oil'], ['wheat', 'Canada is one of the biggest wheat exporters'], ['vix', 'moves with risk mood']],
    CHF: [['vix', 'the franc is bought in a scare'], ['stress', 'money seeks safety when financial stress rises'], ['real10', 'higher US real yields pull money out of francs']],
    NOK: [['crude', 'US crude stocks: a build weighs on oil, the krone\u2019s main export'], ['eugas', 'Norway sells its gas to Europe'], ['vix', 'a small, cyclical currency'], ['dollar', 'the other side of the krone against the dollar']],
    SEK: [['vix', 'a small, cyclical currency'], ['hy', 'tight credit hits small open economies first']],
    MXN: [['vix', 'sold in a scare'], ['hy', 'credit stress spreads to emerging currencies'], ['dollar', 'the other side of the peso against the dollar']],
    ZAR: [['iron', 'South Africa exports iron ore'], ['copper', 'metal exports to China'], ['vix', 'a high-yield currency, sold in a scare'], ['hy', 'credit stress spreads to emerging currencies']],
    CNH: [['copper', 'China uses half the world\u2019s copper'], ['iron', 'China\u2019s building and steel demand'], ['dollar', 'the other side of the yuan against the dollar']],
    PLN: [['eugas', 'Poland buys energy and sells to Germany'], ['vix', 'sold in a scare']],
    TRY: [['eugas', 'Turkey imports its energy'], ['vix', 'sold in a scare'], ['hy', 'credit stress spreads to emerging currencies']],
    SGD: [['dollar', 'the other side of the Singapore dollar against the dollar'], ['vix', 'moves with Asian risk mood']],
    HKD: [['dollar', 'the Hong Kong dollar is pegged to it']],
    xau: [['real10', 'what gold competes with: gold tends to fall when it rises'], ['be10', 'gold is the classic inflation hedge'], ['dollar', 'gold is priced in dollars'], ['stress', 'gold is bought when financial stress rises']],
    xag: [['real10', 'as for gold'], ['dollar', 'priced in dollars'], ['copper', 'half of silver goes to industry']],
    xpt: [['dollar', 'priced in dollars'], ['copper', 'industrial demand'], ['vix', 'bought less in a scare']],
    xpd: [['dollar', 'priced in dollars'], ['copper', 'industrial demand'], ['vix', 'bought less in a scare']],
    xcu: [['copper', 'the monthly average of the price itself'], ['dollar', 'priced in dollars'], ['iron', 'the other metal of China\u2019s building boom'], ['vix', 'industrial metals fall in a scare']],
    bco: [['crude', 'the number oil traders wait for every Wednesday: a build weighs on the price, a draw lifts it'], ['cushing', 'the delivery point of the US futures contract: low stocks tighten the front of the curve'], ['gasoline', 'stocks of the fuel most oil is turned into'], ['util', 'how hard refiners are running: high use pulls crude in'], ['dollar', 'oil is priced in dollars'], ['vix', 'demand fears show up as fear']],
    natgas: [['ngstor', 'the number gas traders wait for every Thursday: how much is in the ground against a normal winter'], ['gas', 'the US price itself (Henry Hub)'], ['eugas', 'Europe\u2019s price, which pulls on US exports'], ['jpgas', 'Japan\u2019s LNG price']],
    btc: [['dollar', 'a weaker dollar and easier money have lifted it'], ['real10', 'higher real yields make holding no yield costlier'], ['vix', 'it sells off with other risk assets'], ['fci', 'financial conditions: looser is better for risk assets']],
    index: [['vix', 'fear: high readings mean stocks are being sold'], ['hy', 'credit stress comes before stock falls'], ['curve', 'a flat or inverted curve warns of a slowdown'], ['real10', 'higher real yields cut what future profits are worth'], ['fci', 'financial conditions: looser is better for stocks']]
  };
  KD.wtico = KD.bco; KD.eth = KD.sol = KD.xrp = KD.btc;
  var KDIDX = ['nas100', 'spx500', 'us30', 'us2000', 'de40', 'uk100', 'eu50', 'fr40', 'jp225', 'au200', 'hk33'];
  function kdWord(p) { return p == null ? '' : p >= 85 ? 'near the top of its range over the last year' : p <= 15 ? 'near the bottom of its range over the last year' : 'in the middle of its range over the last year'; }
  function kdFmt(x) { var d = x.v >= 1000 ? 0 : x.kind === 'diff' ? 2 : (x.v >= 100 ? 1 : 2); return x.v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/^-/, '\u2212') + (x.unit === '%' ? '%' : x.unit ? ' ' + x.unit : ''); }
  // the inventory readings carry the week's change and the five-year average for the same week
  function kdFive(d) { var a = Math.abs(d.vsAvg), fm = function (v) { return d.unit === 'Bcf' ? Math.round(v).toLocaleString('en-GB') : v.toFixed(d.unit === '%' ? 1 : 2); }; return (d.vsAvg === 0 ? 'level with' : fm(a) + (d.unit === '%' ? ' points' : ' ' + d.unit) + (d.vsAvg > 0 ? ' above' : ' below')) + ' the five-year average for the week (' + fm(d.avg5) + ')'; }
  function kdChg(x, v) { if (v == null) return ''; var a = Math.abs(v), t = x.kind === 'diff' ? (a >= 100 ? Math.round(a).toLocaleString('en-GB') : a.toFixed(2)) : a.toFixed(1) + '%'; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + t; }
  function drawCrucial(c) {
    var card = $('kdcard'), box = $('kd'), m = BY[S.k]; if (!card || !box || !m) return;
    var S_ = c && (c.kd || c.inv) ? Object.assign({}, c.kd && c.kd.series, c.inv && c.inv.series) : null, L = m.cur ? KD[m.ccy] : KD[m.k] || (KDIDX.indexOf(m.k) >= 0 ? KD.index : null);
    if (!S_ || !L) { card.hidden = true; return; }
    var rows = L.map(function (x) {
      var d = S_[x[0]]; if (!d) return '';
      var mo = d.freq === 'm' ? d.ch1 : d.ch2, per = d.freq === 'm' ? 'a month' : d.freq === 'w' ? 'four weeks' : 'a month';
      return '<li><div><strong>' + esc(d.label) + '</strong><span class="dr-w">' + esc(x[1]) + '</span></div><div class="dr-r"><span class="dr-v">' + esc(kdFmt(d)) + '</span><span class="cr-y">' + esc(dDay(d.date)) + (d.group && d.ch1 != null ? ' \u00b7 ' + esc(kdChg(d, d.ch1)) + ' on the week' : '') + (mo != null ? ' \u00b7 ' + esc(kdChg(d, mo)) + ' over ' + per : '') + (d.ch4 != null ? ' \u00b7 ' + esc(kdChg(d, d.ch4)) + ' over a year' : '') + '</span><span class="cr-y">' + (d.group && d.avg5 != null ? esc(kdFive(d)) : esc(kdWord(d.pct))) + '</span></div></li>';
    }).join('');
    if (!rows) { card.hidden = true; return; }
    box.innerHTML = '<ul class="dr-l">' + rows + '</ul>';
    $('kd-t').lastChild.textContent = 'The crucial numbers for ' + inText(m);
    card.hidden = false;
  }
  // ---- who is positioned (11 Dec 2026, owner: "more more more"): macro/positioning.json, council/positioning.mjs, the CFTC's weekly reports for
  // the markets the COT desk does not cover (crude, gas, copper, platinum, palladium, bitcoin, ether, peso, rand, dollar index, Russell, Dow).
  // Who holds what, as of a Tuesday: no signal and no test.
  var POSK = { bco: 'wtico' };
  function posWord(p) { return p == null ? 'with too little history to rank' : p >= 90 ? 'near the most long, or least short, they have been in three years' : p <= 10 ? 'near the most short, or least long, they have been in three years' : p >= 70 ? 'towards the top of their three-year range' : p <= 30 ? 'towards the bottom of their three-year range' : 'in the middle of their three-year range'; }
  // what a week's change did to the position: a short that fell further grew, it was not "cut" (23 Dec 2026)
  function posTurn(net, chg) {
    if (!chg) return 'no change'; var was = net - chg;
    if (was > 0 && net < 0) return 'turned from net long to net short'; if (was < 0 && net > 0) return 'turned from net short to net long';
    return (chg > 0) === (net > 0) ? 'the net ' + (net > 0 ? 'long' : 'short') + ' grew' : 'the net ' + ((net || was) > 0 ? 'long' : 'short') + ' shrank';
  }
  function drawPos(c) {
    var card = $('pscard'), box = $('ps'), m = BY[S.k]; if (!card || !box || !m) return;
    var K = c && c.ps && c.ps.markets, e = K && K[POSK[m.k] || m.k];
    if (!e || m.kr && !K[m.k]) { card.hidden = true; return; }
    var big = function (v) { return (v < 0 ? '\u2212' : '') + Math.abs(Math.round(v)).toLocaleString('en-GB'); };
    var net = e.net >= 0 ? 'long' : 'short';
    var tiles = [['Net position', big(e.net), net + ' ' + big(Math.abs(e.net)) + ' contracts'], ['Share of open interest', e.pctOI == null ? '\u2014' : (e.pctOI < 0 ? '\u2212' : '') + Math.abs(e.pctOI).toFixed(1) + '%', 'net position against all open contracts'],
      ['Against three years', e.pct == null ? '\u2014' : ord(e.pct) + ' percentile', e.pct == null ? 'not enough history' : 'higher than ' + e.pct + '% of the last three years\u2019 weeks'], ['Last week', e.chg1 == null ? '\u2014' : (e.chg1 >= 0 ? '+' : '\u2212') + big(Math.abs(e.chg1)), e.chg1 == null ? '' : posTurn(e.net, e.chg1) + (e.chg4 == null ? '' : '; over four weeks ' + (e.chg4 >= 0 ? '+' : '\u2212') + big(Math.abs(e.chg4)))]];
    box.innerHTML = '<p class="ps-sum">' + esc(e.who.charAt(0).toUpperCase() + e.who.slice(1)) + ' are net <b>' + net + '</b>, ' + esc(posWord(e.pct)) + '.' + (POSK[m.k] ? ' (The US crude contract; Brent follows it.)' : '') + (e.late ? ' This week\u2019s report was published late.' : '') + '</p><div class="fstats">' + tiles.map(function (x) { return '<div><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b><p>' + esc(x[2]) + '</p></div>'; }).join('') + '</div>';
    $('ps-sub').textContent = 'as of ' + dDay(e.asOf) + ' (published two or three days later); changes are against the report a week earlier';
    card.hidden = false;
  }
  // ---- the backdrop (11 Dec 2026): macro/backdrop.json, written by council/backdrop.mjs from CondorEdge's keyless macro feeds and one
  // MCP call a day for the central banks' meeting odds. Which readings sit around which market is a plain choice, not a tested rule.
  // The dollar and the yield curve are FRED's (macro/crucial.json): CondorEdge's feeds of those two, and of liquidity, stood still for weeks
  // under a fresh time stamp, as did the changes beside its other readings, so neither is shown (24 Dec 2026).
  var BD_LABEL = { fed: 'The Fed\u2019s rate pricing', inflation: 'Inflation expected over 5 years', risk: 'Global risk appetite',
    breadth: 'US stock market breadth', vix: 'Stock market volatility (VIX)', erp: 'Stocks against bonds (equity risk premium)', credit: 'Credit spreads (BBB)' }, BD_FRED = ['dollar', 'curve'];
  function bdPick(m) {
    if (m.kr) return ['risk', 'dollar', 'vix', 'fed'];
    if (m.cur) return m.ccy === 'USD' ? ['fed', 'curve', 'dollar', 'inflation'] : ['dollar', 'fed'];
    if (['xau', 'xag', 'xpt', 'xpd'].indexOf(m.k) >= 0) return ['fed', 'dollar', 'inflation', 'risk'];
    if (['nas100', 'spx500', 'us30', 'us2000'].indexOf(m.k) >= 0) return ['risk', 'vix', 'breadth', 'erp', 'credit'];
    if (m.grp === 'Indices') return ['risk', 'vix', 'credit', 'dollar'];
    if (m.k === 'natgas' || m.k === 'bco' || m.k === 'wtico') return ['risk', 'dollar'];
    return ['risk', 'dollar', 'vix'];
  }
  function bdOdds(mt) {
    var p = [['hike', mt.hike], ['hold', mt.hold], ['cut', mt.cut]].filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    return p.length ? p.map(function (x) { return Math.round(x[1]) + '% ' + x[0]; }).join(', ') : 'no odds';
  }
  function bdDay(iso) { var d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function bdFred(d) {
    if (!d || !num(d.v)) return '';
    var ch = [d.ch1 != null ? kdChg(d, d.ch1) + ' on the week' : '', d.ch2 != null ? kdChg(d, d.ch2) + ' over a month' : ''].filter(Boolean).join(', ');
    return '<div class="inner"><h3>' + esc(d.label) + '</h3><p><b>' + esc(kdFmt(d)) + '</b>' + (d.pct == null ? '' : ' \u00b7 ' + esc(kdWord(d.pct))) + '</p><p class="bd-d">' + esc(dDay(d.date) + (ch ? ': ' + ch : '')) + '</p></div>';
  }
  function drawBackdrop(c) {
    var card = $('bdcard'), box = $('bd'), m = BY[S.k], B = c && c.bd;
    if (!card || !box || !m) return;
    if (!B || !B.items) { card.hidden = true; return; }
    var H = [], bank = m.cur && B.banks && B.banks[m.ccy];
    if (bank && bank.meetings && bank.meetings.length) {
      H.push('<div class="inner"><h3>' + esc(bank.bank) + '</h3><p>Policy rate <b>' + (num(bank.rate) ? bank.rate.toFixed(2) + '%' : '\u2014') + '</b>' + (bank.theme ? ' \u00b7 ' + esc(bank.theme) : '') + '</p>'
        + bank.meetings.slice(0, 3).map(function (mt, i) { return '<p class="bd-m"><b>' + esc(bdDay(mt.day)) + '</b>' + (i === 0 ? ' (next)' : '') + ': ' + esc(bdOdds(mt)) + '</p>'; }).join('')
        + '<p class="bd-d">The odds the futures curve prices for each meeting.</p></div>');
    }
    bdPick(m).forEach(function (k) {
      if (BD_FRED.indexOf(k) >= 0) { var fr = bdFred(c.kd && c.kd.series && c.kd.series[k]); if (fr) H.push(fr); return; }
      var it = B.items[k]; if (!it) return;
      H.push('<div class="inner"><h3>' + esc(BD_LABEL[k] || it.name) + '</h3><p><b>' + esc(it.value) + '</b> \u00b7 ' + esc(it.regime) + '</p>'
        + (it.text ? '<p class="bd-t">' + esc(it.text.replace(/(^|[\s(])-(?=\d)/g, '$1\u2212')) + '</p>' : '') + '</div>');
    });
    if (!H.length) { card.hidden = true; return; }
    box.innerHTML = H.join('');
    $('bd-note').innerHTML = 'Readings from <a href="' + esc(B.url || 'https://condoredge.com') + '" target="_blank" rel="noopener noreferrer">CondorEdge</a>, a reading of public data and futures prices: not advice and not a tested edge.' + (bdPick(m).some(function (k) { return BD_FRED.indexOf(k) >= 0; }) ? ' The dollar index and the yield curve are from the St. Louis Fed (FRED).' : '');
    card.hidden = false;
  }
  function drawCheck() {
    var box = $('ck'), m = BY[S.k], c = S.cdat; if (!box || !m) return;
    if (c === undefined || !S.st) { box.innerHTML = '<p class="sub skel" style="height:120px"></p>'; return; }
    if (!c) { box.innerHTML = '<div class="gate inner"><div style="flex:1;min-width:220px"><b>Members see the weekly macro check here</b><p class="sub">The dollar\'s trend, US yields and their gap, inflation expectations and the real yield, the market\'s mood, the next big dates, how this market has moved with each, and what would prove the reading wrong.</p></div><a class="btn" href="/?signin=markets">Sign in</a></div>'; return; }
    var F = (c.cache && c.cache.fred) || {}, f = c.f || {}, R = [], src = function (t) { return '<span class="src">' + esc(t) + '</span>'; };
    var row = function (h, body, from) { R.push('<li><b>' + esc(h) + '</b><span>' + body + '</span>' + src(from) + '</li>'); };
    // 1. the dollar's trend
    var dx = fs(F, 'DTWEXBGS');
    if (dx && dx.length > 50) { var d1 = chg(dx, 21), a50 = avgLast(dx, 50), lx = lastOf(dx); row('Dollar trend', 'The broad dollar index is ' + (lx[1] > a50 ? 'above' : 'below') + ' its 50-day average and ' + (d1 >= 0 ? 'up ' : 'down ') + Math.abs(d1 / (lx[1] - d1) * 100).toFixed(1) + '% in a month: ' + (lx[1] > a50 && d1 > 0 ? 'a rising dollar.' : lx[1] < a50 && d1 < 0 ? 'a falling dollar.' : 'no clear trend.'), 'data, ' + dDay(lx[0])); }
    // 2. US yields and the gap between them
    var y2 = fs(F, 'DGS2'), y10 = fs(F, 'DGS10');
    if (y2 && y10) { var a2 = lastOf(y2), a10 = lastOf(y10), gap = a10[1] - a2[1]; row('US yields', '2-year ' + a2[1].toFixed(2) + '% (' + bp(chg(y2, 21)) + ' in a month), 10-year ' + a10[1].toFixed(2) + '% (' + bp(chg(y10, 21)) + '). The 10-year is ' + Math.abs(Math.round(gap * 100)) + ' bp ' + (gap >= 0 ? 'above' : 'below') + ' the 2-year: ' + (gap < 0 ? 'an inverted curve, which has come before slowdowns.' : gap < .5 ? 'a flat curve.' : 'a normal, upward curve.'), 'data, ' + dDay(a10[0])); }
    // 3. inflation expectations and the real yield
    var be = fs(F, 'T10YIE'), ry = fs(F, 'DFII10');
    if (be && ry) { var b0 = lastOf(be), r0 = lastOf(ry); row('Inflation and real yield', 'Markets expect ' + b0[1].toFixed(2) + '% inflation a year over ten years (' + bp(chg(be, 21)) + ' in a month); the 10-year yield after inflation is ' + r0[1].toFixed(2) + '% (' + bp(chg(ry, 21)) + '). A rising real yield is a headwind for gold and growth stocks.', 'data, ' + dDay(r0[0])); }
    // 4. the stock market's mood
    var vx = fs(F, 'VIXCLS'), v3 = fs(F, 'VXVCLS');
    if (vx) { var v0 = lastOf(vx), tr = v3 ? v0[1] / lastOf(v3)[1] : null; row('Market mood', 'The VIX is ' + v0[1].toFixed(1) + ': ' + (v0[1] < 16 ? 'calm' : v0[1] < 25 ? 'normal' : v0[1] < 35 ? 'stressed' : 'panic') + (num(tr) ? (tr > 1 ? '; near-term fear above the three-month, a sign of stress now.' : '; near-term fear below the three-month, the usual shape.') : '.'), 'data, ' + dDay(v0[0])); }
    // 5. the cycle: the council's own read of the backdrop
    if (f.regime && f.regime.label) row('Cycle and backdrop', esc(f.regime.label) + (num(f.regime.curve10y3m) ? '; the 10-year less the 3-month bill: ' + f.regime.curve10y3m.toFixed(2) + ' points' : '') + (c.hard && c.hard.gdpnow && num(c.hard.gdpnow.value) ? '; the Atlanta Fed sees growth at ' + c.hard.gdpnow.value.toFixed(1) + '% a year this quarter' : '') + '.', 'council');
    // 6. the next big dates: US CPI, payrolls, the Fed, and this market's other central bank
    var us = calFor('USD', c), D = [], nx = function (o, name) { if (o && o.next) D.push([o.next.t, name + ' ' + day(o.next.t)]); };
    nx(us.cpi, 'US CPI'); nx(us.jobs, 'payrolls'); nx(us.rate, 'the Fed');
    m.legs.forEach(function (cc) { if (cc !== 'USD' && CCY[cc]) { var o = calFor(cc, c); nx(o.rate, CB_SHORT[cc] || ('the ' + CCY[cc][1])); nx(o.cpi, cc + ' CPI'); } });
    D.sort(function (a, b) { return a[0] - b[0]; });
    if (!D.length) {
      // none of the big four left in the calendar (it covers the current week): the high-impact releases left for this market's currencies
      var now2 = Date.now() / 1000, cc2 = m.legs.indexOf('USD') >= 0 ? m.legs : m.legs.concat('USD');
      ((c.cache && c.cache.cal) || []).filter(function (e) { return +e.at > now2 && cc2.indexOf(e.country) >= 0 && /high/i.test(e.impact || ''); }).sort(function (a, b) { return a.at - b.at; }).slice(0, 4)
        .forEach(function (e) { D.push([+e.at, e.country + ' ' + e.title + ' ' + day(+e.at)]); });
    }
    row('Next dates', D.length ? D.map(function (x) { return esc(x[1]); }).join(' · ') : calOf(c) ? 'No high-impact release left in the calendar the council holds; it covers the current week.' : NOCAL, 'calendar');
    // 7. one bias for this market and what would prove it wrong
    var Fc = factors(), Lw = leanOf(Fc), s = S.st, side = Lw.x >= .34 ? 'buy' : Lw.x <= -.34 ? 'sell' : null, swing = S.hz === 'swing', lv, txt;
    if (swing) {
      if (side === 'buy' && s.pw) txt = 'Leans buy while it holds above last week\'s low, <b>' + fmt(s.pw.low, m.dec) + '</b>; a daily close below it proves the view wrong.';
      else if (side === 'sell' && s.pw) txt = 'Leans sell while it stays below last week\'s high, <b>' + fmt(s.pw.high, m.dec) + '</b>; a daily close above it proves the view wrong.';
      else if (s.pw) txt = 'No bias: wait for a daily close above last week\'s high, <b>' + fmt(s.pw.high, m.dec) + '</b>, or below its low, <b>' + fmt(s.pw.low, m.dec) + '</b>.';
    } else if (num(s.e200)) {
      lv = fmt(s.e200, m.dec);
      txt = side === 'buy' ? 'Leans buy for months while it holds above its 200-day average, <b>' + lv + '</b>; a weekly close below it proves the view wrong.' : side === 'sell' ? 'Leans sell for months while it stays below its 200-day average, <b>' + lv + '</b>; a weekly close above it proves the view wrong.' : 'No bias for months: the signs disagree; the 200-day average, <b>' + lv + '</b>, is the line to watch.';
    }
    // measured links: correlations of daily changes, the last year and its two halves
    var links = linksFor(m), mine = dchg(barRows(S.D), false), today = new Date().toISOString().slice(0, 10);
    var y1 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), h1 = new Date(Date.now() - 182 * 864e5).toISOString().slice(0, 10);
    var lk = links.map(function (L) {
      var ref = null;
      if (L[1].indexOf('fred:') === 0) { var a = fs(F, L[1].slice(5)); if (a) ref = dchg(a, L[2]); }
      else { var k = L[1].slice(5); if (k === S.k) return ''; if (S.rel && S.rel[k]) ref = dchg(barRows(S.rel[k]), false); else { relLoad(k); return '<li><b>' + esc(L[0]) + '</b><span class="muted">reading…</span></li>'; } }
      if (!ref) return '';
      var all = corr(mine, ref, y1, today), old = corr(mine, ref, y1, h1), now6 = corr(mine, ref, h1, today); if (!all) return '';
      var trend = old && now6 ? (Math.abs(now6.r) < Math.abs(old.r) - .1 ? 'weaker in the last six months (' + sg2(now6.r) + ' against ' + sg2(old.r) + ')' : Math.abs(now6.r) > Math.abs(old.r) + .1 ? 'stronger in the last six months (' + sg2(now6.r) + ' against ' + sg2(old.r) + ')' : 'about the same in both halves of the year') : '';
      return '<li><b>' + esc(L[0]) + '</b><span><b class="' + (all.r >= 0 ? 'up' : 'down') + '">' + sg2(all.r) + '</b> over a year (' + all.n + ' days): ' + linkWord(all.r) + ', ' + (all.r >= 0 ? 'moving together' : 'moving opposite') + (trend ? '; ' + trend : '') + '.</span></li>';
    }).join('');
    var tk = m.k === 'xau' ? 'gold' : m.legs.indexOf('CAD') >= 0 ? 'CAD' : m.legs.indexOf('JPY') >= 0 ? 'JPY' : null, T = tk ? TESTED[tk] : [];
    box.innerHTML = '<div class="ck-grid"><div class="inner ck-a"><h3>Weekly review</h3><ol class="ck">' + R.join('') + '</ol></div>' +
      '<div class="ck-b"><div class="inner"><h3>' + (side ? 'Bias, and what proves it wrong' : 'Bias') + ' ' + src('the reading, ' + (swing ? 'days to weeks' : 'months to years')) + '</h3><p class="ck-bias">' + (txt || '—') + '</p></div>' +
      (lk ? '<div class="inner"><h3>How it has moved with them ' + src('measured here') + '</h3><ul class="ck-l">' + lk + '</ul><p class="watch">Correlation of daily changes, −1 to +1. It describes the past year; links come and go.</p></div>' : '') +
      (T.length ? '<div class="inner"><h3>Tested on 2013–2026 data ' + src('the desk\'s macro study') + '</h3><ul class="ck-t">' + T.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      '</div></div>';
  }
  var sg2 = function (r) { return (r >= 0 ? '+' : '−') + Math.abs(r).toFixed(2); };
  var CB_SHORT = { EUR: 'the ECB', GBP: 'the BoE', JPY: 'the BoJ', AUD: 'the RBA', NZD: 'the RBNZ', CAD: 'the BoC', CHF: 'the SNB', SEK: 'the Riksbank', NOK: 'Norges Bank', MXN: 'Banxico', ZAR: 'the SARB', PLN: 'the NBP', TRY: 'the CBRT' };
  function relLoad(k) {
    S.rel = S.rel || {}; if (S.rel[k] !== undefined) return; S.rel[k] = null;
    bars(k, '1d', 420).then(function (b) { S.rel[k] = isCry(k) ? b : days(b); drawCheck(); }).catch(function () { S.rel[k] = []; drawCheck(); });
  }

  // ---- the day's range, forecast (13 Dec 2026, from the Nasdaq study: a day's range follows the recent ranges, so tomorrow's can be
  // forecast and a stop sized to it). Fitted on this market's own daily candles: ln range of a day against the ln range of the day
  // before, the mean of the last 5 and the mean of the last 22 days (least squares). It returns the forecast, a usual band, and how
  // far a buy or a sell stop from the open would have needed to sit to be hit on 1 day in 4 and 1 day in 10 (the market's own record,
  // in units of the forecast). A planning aid: on the Nasdaq 100 (2007-2026, fitted before 2024, scored after) it explained about 29 %
  // of the next range, typical error about a third. `now` is in seconds; a candle younger than a day is today's, still forming.
  function rangeFit(D, now) {
    if (!D || D.length < 120) return null;
    var live = now - D[D.length - 1].time < 86400, H = (live ? D.slice(0, D.length - 1) : D.slice()).filter(function (b) { return b.open > 0 && b.high > b.low; });
    if (H.length < 100) return null;
    var y = H.map(function (b) { return Math.log((b.high - b.low) / b.open); }), mean = function (a) { return a.reduce(function (s2, v) { return s2 + v; }, 0) / a.length; };
    var feat = function (i) { return [1, y[i - 1], mean(y.slice(i - 5, i)), mean(y.slice(i - 22, i))]; }, X = [], T = [];
    for (var i = 22; i < y.length; i++) { X.push(feat(i)); T.push(y[i]); }
    var k = 4, A = []; for (var a = 0; a < k; a++) { A.push(new Array(k + 1).fill(0)); }
    for (var r = 0; r < X.length; r++) for (a = 0; a < k; a++) { for (var b2 = 0; b2 < k; b2++) A[a][b2] += X[r][a] * X[r][b2]; A[a][k] += X[r][a] * T[r]; }
    for (var c = 0; c < k; c++) { var pv = c; for (r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[pv][c])) pv = r; var tmp = A[c]; A[c] = A[pv]; A[pv] = tmp; if (Math.abs(A[c][c]) < 1e-12) return null; for (r = 0; r < k; r++) if (r !== c) { var f = A[r][c] / A[c][c]; for (var j = c; j <= k; j++) A[r][j] -= f * A[c][j]; } }
    var co = A.map(function (row, q) { return row[k] / row[q]; }), dot = function (x) { return x.reduce(function (s2, v, q) { return s2 + v * co[q]; }, 0); };
    var res = X.map(function (x, q) { return T[q] - dot(x); }), sdr = Math.sqrt(res.reduce(function (s2, v) { return s2 + v * v; }, 0) / (res.length - 4));
    var next = dot([1, y[y.length - 1], mean(y.slice(-5)), mean(y.slice(-22))]), fc = Math.exp(next);
    var adv = [], ab = []; for (i = 22; i < H.length; i++) { var fi = Math.exp(dot(feat(i))), dn = (H[i].open - H[i].low) / H[i].open, upd = (H[i].high - H[i].open) / H[i].open; adv.push(dn / fi, upd / fi); ab.push(dn, upd); }
    adv.sort(function (p1, p2) { return p1 - p2; }); var q = function (pp) { return adv[Math.floor(pp * (adv.length - 1))]; };
    var cur = live ? D[D.length - 1] : null;
    var hit = function (d) { var c2 = 0; for (var z = 0; z < ab.length; z++) if (ab[z] >= d) c2++; return c2 / ab.length; };   // the share of days a stop this far (a fraction of the open) would have been hit
    return { fc: fc, lo: Math.exp(next - sdr), hi: Math.exp(next + sdr), k75: q(0.75), k90: q(0.9), hit: hit, n: H.length, live: live, open: cur ? cur.open : null, hiNow: cur ? cur.high : null, loNow: cur ? cur.low : null };
  }  // end rangeFit

  // ---- before you act: a stop from the normal range, the nearest levels, the spread, the next event
  function drawPlan() {
    var s = S.st; if (!s || !num(s.atr)) return; var m = BY[S.k], L = leanOf(factors()), p = S.last, st = 1.5 * s.atr;
    var u = function (d) { var n = Math.round(d / m.pip); return m.fx ? n + (n === 1 ? ' pip' : ' pips') : fmt(d, Math.min(m.dec, 2)) + ' points'; };
    var rows = levelRows(s), up = rows.filter(function (r) { return r.px > p; }).sort(function (a, b) { return a.px - b.px; })[0], dn = rows.filter(function (r) { return r.px < p; }).sort(function (a, b) { return b.px - a.px; })[0];
    var side = L.x >= .34 ? 'buy' : L.x <= -.34 ? 'sell' : null;
    var H = [];
    if (m.cur) {
      var X = S.cross, pr = X && num(X.px) ? X : null, pip = pr ? (/JPY/.test(pr.pair) ? .01 : .0001) : null, pips = pr ? Math.round(st / p * pr.px / pip) : null;
      var against = X && X.L.length ? (side === 'sell' ? X.L[0] : X.L[X.L.length - 1]) : null;
      H.push('<div class="inner"><h3>Trading one currency</h3><p>A currency is bought or sold in a pair: to buy the ' + esc(nm(m.ccy)) + ', buy a pair with it first or sell one with it second.' + (side && against ? ' Over a month it ' + (side === 'buy' ? 'gained least' : 'gained most') + ' against the <b>' + esc(nm(against.cc)) + '</b>; ' + (side === 'buy' ? 'a buy' : 'a sell') + ' against a currency moving the other way says the most about the ' + esc(nm(m.ccy)) + ' itself.' : '') + '</p></div>');
      H.push('<div class="inner"><h3>Where the stop would go</h3><p>One and a half normal days of the index: <b>' + (st / p * 100).toFixed(2) + '%</b>.' + (pips ? ' In ' + esc(pr.pair) + ' at ' + fmt(pr.px, pr.pdec) + ' that is about <b>' + pips.toLocaleString('en-GB') + ' pips</b>.' : '') + ' Size the trade so this stop costs what you accept to lose.</p></div>');
    } else H.push('<div class="inner"><h3>Where the stop would go</h3><p>One and a half normal days: <b>' + u(st) + '</b> (' + (st / p * 100).toFixed(2) + '%). A buy\'s stop near <b>' + fmt(p - st, m.dec) + '</b>, a sell\'s near <b>' + fmt(p + st, m.dec) + '</b>. Size the trade so this stop costs what you accept to lose.</p></div>');
    // today's range, forecast from the market's own recent ranges (13 Dec 2026): how big a day to expect, how much is done, where a stop would sit
    var rf = S.D ? rangeFit(S.D, Date.now() / 1000) : null;
    if (rf) {
      var pu = function (fr) { return m.cur ? (fr * 100).toFixed(2) + '%' : u(fr * (rf.live && rf.open ? rf.open : p)); }, base = rf.live && rf.open ? rf.open : p;
      var done = rf.live && rf.open ? (Math.max(rf.hiNow, p) - Math.min(rf.loNow, p)) / rf.open / rf.fc : null;
      H.push('<div class="inner"><h3>' + (rf.live ? 'Today\'s expected range' : 'Expected range of the next full day') + '</h3><p>About <b>' + pu(rf.fc) + '</b>' + (m.cur ? '' : ' (' + (rf.fc * 100).toFixed(2) + '% of the price)') + ', usually between ' + pu(rf.lo) + ' and ' + pu(rf.hi) + '.' + (done != null ? ' So far <b>' + Math.round(done * 100) + '%</b> of it is done.' : '') +
        ' Over this market\'s last ' + rf.n + ' days a stop <b>' + pu(rf.k75 * rf.fc) + '</b> from the open (' + rf.k75.toFixed(2) + ' × the expected range) was hit on 1 day in 4, and <b>' + pu(rf.k90 * rf.fc) + '</b> (' + rf.k90.toFixed(2) + ' ×) on 1 day in 10.' + (function () { var h = rf.hit(st / base); return ' The stop in "Where the stop would go" (' + (st / base * 100).toFixed(1) + '% of the price) would have been hit on ' + (h < 0.01 ? 'fewer than 1 day in 100' : '1 day in ' + Math.round(1 / h)) + '.'; })() + '</p><details><summary>How this is worked out</summary><p>Fitted on this market\'s own daily candles from yesterday\'s and the last 5 and 22 days\' ranges. On the Nasdaq 100 over 2007-2026 the same method explained about 29% of the next range, with a typical error near a third: a planning aid, not a signal. Wild days need a wider stop or a smaller size.</p></details></div>');
    }
    H.push('<div class="inner"><h3>Room to the next level</h3><p>' + (up ? 'Above: <b>' + esc(up.name) + '</b> at ' + fmt(up.px, m.dec) + ' (' + u(up.px - p) + ').' : 'No level above inside the year: price is at highs.') + ' ' + (dn ? 'Below: <b>' + esc(dn.name) + '</b> at ' + fmt(dn.px, m.dec) + ' (' + u(p - dn.px) + ').' : 'No level below inside the year: price is at lows.') + (side && (side === 'buy' ? up : dn) ? (function (x) { return x < 0.25 ? ' A ' + side + ' starts right at a level: little room before it.' : ' A ' + side + ' meets its first level after ' + x.toFixed(1) + '× the stop' + (x < 1 ? ', less room than it risks.' : '.'); })((side === 'buy' ? up.px - p : p - dn.px) / st) : '') + '</p></div>');
    if (S.bid != null) { var sp = S.ask - S.bid; H.push('<div class="inner"><h3>What the spread costs</h3><p>The spread is <b>' + (sp / s.atr * 100).toFixed(1) + '%</b> of a normal day and <b>' + (sp / st * 100).toFixed(1) + '%</b> of that stop' + (sp / st > .1 ? ': expensive for a short trade.' : '.') + '</p></div>'); }
    var c = S.cdat, nx = null;
    if (c && c.wa) { var now = Date.now() / 1000; (c.wa.days || []).forEach(function (d) { (d.releases || []).forEach(function (r) { if (num(r.t) && r.t > now && r.impact === 'high' && m.legs.indexOf(r.country) >= 0 && (!nx || r.t < nx.t)) nx = r; }); }); }
    H.push('<div class="inner"><h3>Event risk</h3><p>' + (nx ? 'Next high-impact release: <b>' + esc(nx.country + ' ' + nx.title) + '</b>, ' + esc(when(nx.t)) + '. Prices jump and spreads widen around it.' : c && !weekOf(c) ? NOCAL : c ? 'No high-impact release for ' + esc(m.legs.join(' or ')) + ' left this week.' : 'Sign in to see this week\'s releases for ' + esc(m.legs.join(' and ')) + '.') + '</p></div>');
    // the market's own mood and how busy it is against its year (13 Dec 2026): two more things to weigh before acting
    var ms = S.D && S.D.length >= 60 ? monStats(S.D) : null;
    if (ms && num(ms.vr) && num(ms.v20)) {
      var v1 = Math.round(ms.vr * 10) / 10, vw = v1 >= 1.3 ? 'busier than its year: expect wider swings, so a smaller size or a wider stop keeps the loss the same' : v1 <= 0.7 ? 'quieter than its year: moves are small now, and quiet spells often end with a bigger one' : 'about as busy as usual for the year';
      H.push('<div class="inner"><h3>How busy it is</h3><p>The last 20 days moved <b>\u00b1' + (ms.v20 * 100).toFixed(2) + '%</b> a day, <b>' + ms.vr.toFixed(1) + ' \u00d7</b> its usual: ' + vw + '.</p></div>');
    }
    var rg = c && c.kd && c.kd.series ? regimeRead(c.kd.series) : null;
    if (rg) H.push('<div class="inner"><h3>Market mood</h3><p><b>' + esc(rg.word) + '.</b> ' + esc(rg.line) + '</p></div>');
    $('pl').innerHTML = H.join('');
  }

  // ---- the chart
  var TFS = { '1h': [3600, 500], '4h': [14400, 500], '1d': [86400, 700], '1w': [604800, 400] };
  // the chart's colours from the site's tokens (light or dark, the member's tint), read when the chart is made
  function theme() {
    var cs = getComputedStyle(document.documentElement), v = function (n, d) { return (cs.getPropertyValue(n) || '').trim() || d; };
    return { ink3: v('--au-ink-3', '#8E939B'), line: v('--au-line', 'rgba(128,128,128,.16)'), soft: v('--line-soft', 'rgba(128,128,128,.08)'), strong: v('--au-line-strong', 'rgba(128,128,128,.3)'),
      label: v('--au-surface-2', '#23262A'), up: v('--au-gain', '#4CC38A'), down: v('--au-loss', '#F2726A'), accent: v('--au-accent', '#9DB4D3'), warn: v('--au-warn', '#E8B04B') };
  }
  function loadChart(quiet) {
    var k = S.k, tf = S.tf, my = S.seq;
    if (!window.LightweightCharts) { setTimeout(function () { if (my === S.seq) loadChart(); }, 200); return; }
    var box = $('chart'), m = BY[k];
    if (!S.chart) {
      var T = theme();
      S.chart = LightweightCharts.createChart(box, { autoSize: true, layout: { background: { type: 'solid', color: 'transparent' }, textColor: T.ink3, fontFamily: 'Inter, system-ui, sans-serif', fontSize: 11 },
        grid: { vertLines: { color: T.soft }, horzLines: { color: T.line } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, rightOffset: 4 },
        crosshair: { vertLine: { color: T.strong, labelBackgroundColor: T.label }, horzLine: { color: T.strong, labelBackgroundColor: T.label } }, handleScale: { axisPressedMouseMove: { time: true, price: false } } });
      S.series = S.chart.addCandlestickSeries({ upColor: T.up, downColor: T.down, borderVisible: false, wickUpColor: T.up, wickDownColor: T.down });
      S.lines = [[T.accent, 20], [T.warn, 50], [T.ink3, 200]].map(function (x) { return { n: x[1], s: S.chart.addLineSeries({ color: x[0], lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }) }; });
    }
    if (!quiet) { $('ch-empty').hidden = false; $('ch-empty').textContent = 'Loading candles…'; }
    S.chart.applyOptions({ timeScale: { timeVisible: tf === '1h' || tf === '4h', secondsVisible: false } });
    S.series.applyOptions({ priceFormat: { type: 'price', precision: m.dec, minMove: Math.pow(10, -m.dec) } });
    bars(k, tf, TFS[tf][1]).then(function (b) {
      if (my !== S.seq || tf !== S.tf) return;
      if (tf === '1d' && !isCry(k)) b = days(b);
      S.cb = b.map(function (x) { return { time: x.time, open: x.open, high: x.high, low: x.low, close: x.close }; });
      S.series.setData(S.cb);
      var cl = S.cb.map(function (x) { return x.close; });
      S.lines.forEach(function (l) { var e = ema(cl, l.n); l.s.setData(S.cb.map(function (x, i) { return e[i] == null ? { time: x.time } : { time: x.time, value: e[i] }; })); });
      if (!quiet) S.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, S.cb.length - (tf === '1w' ? 160 : 140)), to: S.cb.length + 4 });
      $('ch-empty').hidden = S.cb.length > 0; if (!S.cb.length) $('ch-empty').textContent = 'No candles for this timeframe.';
      box.setAttribute('aria-label', m.name + ' price chart, ' + ({ '1h': 'hourly', '4h': 'four-hour', '1d': 'daily', '1w': 'weekly' })[tf] + ' candles, last ' + fmt(cl[cl.length - 1], m.dec));
    }).catch(function () { if (my === S.seq && !quiet) { $('ch-empty').hidden = false; $('ch-empty').textContent = 'The candles did not load. Try again in a moment.'; } });
  }
  function liveBar() {
    if (!S.cb || !S.cb.length || !S.series) return; var b = S.cb[S.cb.length - 1], sec = TFS[S.tf][0], t = Math.floor(S.tick);
    if (t >= b.time + sec) { if (S.tf === '1w') return; var nb = { time: Math.floor(t / sec) * sec, open: S.last, high: S.last, low: S.last, close: S.last }; if (nb.time <= b.time) return; S.cb.push(nb); b = nb; }
    else { b.close = S.last; if (S.last > b.high) b.high = S.last; if (S.last < b.low) b.low = S.last; }
    try { S.series.update(b); } catch (e) {}
  }

  // ---- wiring

  // ---- the page in tabs (12 Dec 2026, owner: "the markets i want more organised"): about eighteen cards in one column made the page 14,000 px
  // tall on a phone. The hero and the reading stay on top; under them four tabs, each showing the cards that belong together (markets.html
  // `data-t` on a card, the grid areas of each tab in the page's CSS). Overview: crucial numbers, chart, plan, the council's read.
  // Fundamentals: the country's numbers, macro check, drivers, backdrop, positioning. Technicals: strength, performance, indicators,
  // levels, history. News: headlines, options, correlations. The choice is kept per viewer (localStorage `mkTab`).
  var TABS = ['ov', 'fu', 'te', 'nw'];
  function setTab(t, save) {
    var g = $('mk-grid'), bar = $('mk-tabs'); if (!g || !bar || TABS.indexOf(t) < 0) return;
    g.dataset.tab = t;
    [].forEach.call(bar.querySelectorAll('[role=tab]'), function (b) { var on = b.dataset.tab === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    if (save) try { localStorage.setItem('mkTab', t); } catch (e) {}
  }
  function initTabs() {
    var bar = $('mk-tabs'); if (!bar) return;
    var t0 = 'ov'; try { var sv = localStorage.getItem('mkTab'); if (TABS.indexOf(sv) >= 0) t0 = sv; } catch (e) {}
    setTab(t0, false);
    bar.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[role=tab]'); if (b) { setTab(b.dataset.tab, true); if (bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: 'start' }); } });
    bar.addEventListener('keydown', function (e) {
      var i = TABS.indexOf(($('mk-grid') || {}).dataset && $('mk-grid').dataset.tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -99 : e.key === 'End' ? 99 : 0;
      if (!d) return; e.preventDefault(); var n = Math.max(0, Math.min(TABS.length - 1, Math.abs(d) > 1 ? (d < 0 ? 0 : TABS.length - 1) : i + d));
      setTab(TABS[n], true); var nb = $('tab-' + TABS[n]); if (nb) nb.focus();
    });
  }

  // ---- the monitor (12 Dec 2026, owner: "goal is to become like bloomberg terminal"): every market of the page in one table, the way a
  // terminal's monitor shows a watchlist: last, change over a day, week, month, three months, the year so far and a year, where it sits
  // in its 52-week range, the trend and a small chart. Daily candles only (public data); loaded five at a time and drawn as they arrive.
  var MONS = { ser: {}, wl: false, calHi: true, on: false, rows: {}, started: false, busy: false, sort: null, dir: 1, raf: 0, group:'', query:'' };
  // a year of trading days and the Sunday stubs that are dropped after (about one candle in six): 300 reached back to January only, so the year's columns were empty (23 Dec 2026)
  var MON_N = 420;
  var MCOLS = [['d1', '1D', 0.02], ['w1', '1W', 0.04], ['m1', '1M', 0.08], ['m3', '3M', 0.15], ['ytd', 'YTD', 0.25], ['y1', '1Y', 0.30]];
  function monClosed(rows, now) {
    return (Array.isArray(rows) ? rows : []).filter(function (b) {
      return b && b.live !== true && b.complete !== false && b.confirmed !== false &&
        Number.isFinite(b.time) && b.time + 86400 <= now;
    });
  }
  function monStats(D) {
    if (!Array.isArray(D)) return null;
    // Use real calendar anchors across weekday and seven-day markets.
    var clean = [], prior = -Infinity;
    for (var i = 0; i < D.length; i++) {
      var bar = D[i];
      if (!bar || !Number.isFinite(bar.time) || bar.time <= prior) return null;
      prior = bar.time;
      if (Number.isFinite(bar.close) && bar.close > 0) clean.push(bar);
    }
    if (clean.length < 30) return null;
    var cl = clean.map(function (b) { return b.close; }), n = cl.length, last = cl[n - 1], at = clean[n - 1].time, day = 86400;
    function anchor(cutoff, tolerance) {
      for (var j = n - 2; j >= 0; j--) if (clean[j].time <= cutoff) return cutoff - clean[j].time <= tolerance ? clean[j].close : null;
      return null;
    }
    var change = function (base) { return base > 0 ? last / base - 1 : null; };
    var period = function (days) { return change(anchor(at - days * day, 5 * day)); };
    var yr = new Date(at * 1000).getUTCFullYear(), base = anchor(Date.UTC(yr, 0, 1) / 1000 - 1, 5 * day);
    var first = at - 364 * day, fullRange = clean[0].time <= first + 5 * day;
    var win = clean.filter(function (b) { return b.time >= first; });
    var hi = Math.max.apply(null, win.map(function (b) { return Number.isFinite(b.high) ? Math.max(b.high,b.close) : b.close; }));
    var lo = Math.min.apply(null, win.map(function (b) { return Number.isFinite(b.low) ? Math.min(b.low,b.close) : b.close; }));
    var e50 = ema(cl, 50), e200 = ema(cl, 200), a = e50[e50.length - 1], b2 = e200[e200.length - 1];
    var direction = function (x,y) { return x != null && y != null && Math.abs(x-y) > Math.max(1,Math.abs(x),Math.abs(y))*1e-10 ? Math.sign(x-y) : 0; };
    var ar = []; for (var q = 1; q < n; q++) ar.push(Math.abs(cl[q] / cl[q - 1] - 1));
    var mean = function (v) { return v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null; }, v20 = ar.length >= 20 ? mean(ar.slice(-20)) : null, vy = ar.length >= 60 ? mean(ar.slice(-250)) : null;
    return { at:at, last:last, d1:at - clean[n - 2].time <= 6 * day ? change(cl[n - 2]) : null, w1:period(7), m1:period(30), m3:period(91), ytd:change(base), y1:period(365),
      pos:fullRange && hi > lo ? (last - lo) / (hi - lo) : null, trend:direction(a,b2), trendReady:a != null && b2 != null,
      sp:cl.slice(-40), v20:v20, vr:vy > 0 && v20 != null ? v20 / vy : null, tr10:n >= 210 ? direction(e50[n - 11],e200[n - 11]) : 0 };
  }
  function monSortRows(list, rows, key, dir) {
    if (!key) return list.slice();
    return list.slice().sort(function (a,b) {
      if (key === 'name') return a.name.localeCompare(b.name) * dir;
      var x = (rows[a.k] || {})[key], y = (rows[b.k] || {})[key], xx = Number.isFinite(x), yy = Number.isFinite(y);
      return xx !== yy ? (xx ? -1 : 1) : xx && x !== y ? (x - y) * dir : a.name.localeCompare(b.name);
    });
  }
  function monScope(list, watch, watchOnly, group, search) {
    var words = String(search || '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return list.filter(function (m) {
      var hay = [m.k,m.tag,m.name,m.grp].join(' ').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
      return (!watchOnly || watch.includes(m.k)) && (!group || m.grp === group) && words.every(function (w) { return hay.includes(w); });
    });
  }
  function monSource(m) {
    return m.kr ? 'Kraken' : m.cur ? 'Derived currency index' : 'OANDA';
  }
  function monCSV(list, rows) {
    var fields = ['market','symbol','asset group','series','state','last daily UTC','last','1D return','1W return','1M return','3M return','YTD return','1Y return','typical day','52-week range position','trend'];
    var quote = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g,'""') + '"'; };
    var lines = list.map(function (m) {
      var r = rows[m.k], stamp = r && Number.isFinite(r.at) ? new Date(r.at * 1000).toISOString() : '';
      var values = ['last','d1','w1','m1','m3','ytd','y1','v20','pos','trend'].map(function (k) { return Number.isFinite(r && r[k]) ? r[k] : ''; });
      return [m.name,m.tag,m.grp,monSource(m),!r?'pending':r.err?'unavailable':'available',stamp].concat(values).map(quote).join(',');
    });
    return [fields.join(',')].concat(lines).join('\r\n') + '\r\n';
  }
  // the same rows for a spreadsheet's clipboard (tabs) and as JSON (22 Dec 2026)
  function monTSV(list, rows) { return monCSV(list, rows).trim().split('\r\n').map(function (l, i) { return (i ? l.slice(1, -1).split('","') : l.split(',')).map(function (x) { return x.replace(/""/g, '"').replace(/[\t\r\n]/g, ' '); }).join('\t'); }).join('\n'); }
  function monJSON(list, rows, at) { return JSON.stringify({ at: at, note: 'Changes are fractions: 0.01 = 1%. Daily candles, public data.', markets: list.map(function (m) { var r = rows[m.k], o = { market: m.name, symbol: m.tag, group: m.grp, series: monSource(m), lastDaily: r && num(r.at) ? new Date(r.at * 1000).toISOString() : null }; [['last', 'last'], ['d1', 'day'], ['w1', 'week'], ['m1', 'month'], ['m3', 'months3'], ['ytd', 'ytd'], ['y1', 'year'], ['v20', 'typicalDay'], ['pos', 'rangePosition'], ['trend', 'trend']].forEach(function (f) { o[f[1]] = r && num(r[f[0]]) ? r[f[0]] : null; }); return o; }) }, null, 2); }
  function visibleMon() { return monSortRows(monScope(MK,WATCH,MONS.wl,MONS.group,MONS.query),MONS.rows,MONS.sort,MONS.dir); }
  function monSpark(v) {
    if (!v || v.length < 3) return '';
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), up = v[v.length - 1] >= v[0];
    var pts = v.map(function (x, i) { return (i / (v.length - 1) * 84).toFixed(1) + ',' + (21 - (x - mn) / (mx - mn || 1) * 20).toFixed(1); });
    return '<svg class="sp" viewBox="0 0 84 22" aria-hidden="true"><path d="M' + pts.join('L') + '" style="stroke:var(--' + (up ? 'up' : 'down') + ')"/></svg>';
  }
  function monHeat(v, scale) { if (!num(v)) return ''; var k = Math.min(1, Math.abs(v) / scale) * 36; return k < 1 ? '' : ' style="background:color-mix(in srgb, var(--' + (v > 0 ? 'up' : 'down') + ') ' + k.toFixed(0) + '%, transparent)"'; }
  function monRow(m) {
    var r = MONS.rows[m.k];
    if (!r || r.err) return '<tr class="m" data-k="' + esc(m.k) + '" tabindex="0"><td class="nm"><b>' + esc(m.name) + '</b><span>' + esc(m.tag) + '</span></td><td colspan="11" style="text-align:left;color:var(--faint)">' + (r ? 'no candles' : 'loading…') + '</td></tr>';
    var dec = m.dec != null ? m.dec : 2, cells = MCOLS.map(function (c) { return '<td class="h ' + cls(r[c[0]]) + '"' + monHeat(r[c[0]], c[2]) + '>' + pc(r[c[0]], c[0] === 'd1' ? 2 : 1) + '</td>'; }).join('');
    var stamp = new Date(r.at * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), delayed = Date.now() / 1000 - r.at > 4 * 86400;
    return '<tr class="m" data-k="' + esc(m.k) + '" tabindex="0"><td class="nm"><b>' + esc(m.name) + '</b><span>' + esc(m.tag) + ' · ' + monSource(m) + '</span></td><td>' + fmt(r.last, dec) + '<br><span class="mon-date" data-delayed="' + delayed + '" title="Daily candle timestamp (UTC)">' + stamp + (delayed ? ' · Older data' : '') + '</span></td>' + cells +
      '<td class="vl" title="' + (r.vr != null ? 'The last 20 days against the year: ' + r.vr.toFixed(2) + ' times the usual daily move' : '') + '">' + (r.v20 != null ? '\u00b1' + (r.v20 * 100).toFixed(2) + '%' + (r.vr != null && r.vr >= 1.3 ? ' <i class="hot">\u25b2</i>' : r.vr != null && r.vr <= 0.7 ? ' <i class="cold">\u25bc</i>' : '') : '\u2014') + '</td>' +
      '<td>' + (r.pos != null ? '<span class="rg" title="' + Math.round(r.pos * 100) + '% of the way from the 52-week low to the high"><i style="left:calc(' + (r.pos * 100).toFixed(0) + '% - 1px)"></i></span>' : '—') + '</td>' +
      '<td class="tr ' + (r.trend > 0 ? 'up' : r.trend < 0 ? 'down' : 'flat') + '" title="' + (r.trend > 0 ? '50-day average above the 200-day' : r.trend < 0 ? '50-day average below the 200-day' : r.trendReady ? '50-day and 200-day averages are effectively equal' : 'not enough candles') + '">' + (r.trend > 0 ? '▲' : r.trend < 0 ? '▼' : '·') + '</td><td>' + monSpark(r.sp) + '</td></tr>';
  }
  function drawMonitor() {
    if (!MONS.on) return;
    var head = $('mon-h'), body = $('mon-b'); if (!head || !body) return;
    var sk = MONS.sort, ar = function (k) { return sk === k ? (MONS.dir > 0 ? 'ascending' : 'descending') : 'none'; };
    var th = function (k, label, first) { return '<th scope="col" aria-sort="' + ar(k) + '"><button type="button" data-s="' + k + '">' + esc(label) + (sk === k ? (MONS.dir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>'; };
    var sortFocus = head.contains(document.activeElement) && document.activeElement.dataset.s;
    head.innerHTML = '<tr>' + th('name', 'Market') + th('last', 'Last daily close') + MCOLS.map(function (c) { return th(c[0], c[1]); }).join('') + th('v20', 'Typical day') + th('pos', '52-week range') + th('trend', 'Trend') + '<th scope="col">40 days</th></tr>';
    var html = '', visible = visibleMon(), loaded = visible.filter(function (m) { var r=MONS.rows[m.k]; return r && !r.err; }).length;
    var failed = visible.filter(function (m) { return MONS.rows[m.k] && MONS.rows[m.k].err; }).length;
    var pending = visible.length - loaded - failed;
    var focusKey = body.contains(document.activeElement) && document.activeElement.dataset.k;
    if (!visible.length) html = '<tr><td colspan="12" class="sub">' + (MONS.wl && !WATCH.length ? 'Your watchlist is empty. Choose a market and press its star to add it.' : 'No markets match these filters.') + '</td></tr>';
    else if (sk) html = visible.map(monRow).join('');
    else GROUPS.forEach(function (g) { var ms = visible.filter(function (m) { return m.grp === g; }); if (ms.length) html += '<tr class="g"><th colspan="12" scope="rowgroup">' + esc(g) + '</th></tr>' + ms.map(monRow).join(''); });
    body.innerHTML = html; drawMovers();
    if (focusKey) Array.from(body.querySelectorAll('tr[data-k]')).find(function (r) { return r.dataset.k === focusKey; })?.focus({preventScroll:true});
    if (sortFocus) Array.from(head.querySelectorAll('button[data-s]')).find(function (x) { return x.dataset.s === sortFocus; })?.focus({preventScroll:true});
    $('mon-csv').disabled = $('mon-json').disabled = $('mon-copy').disabled = !loaded;
    $('mon-retry').disabled = MONS.busy || !failed; $('mon-retry').hidden = !failed;
    var summary=loaded + ' available' + (pending ? ' · ' + pending + ' loading' : '') + (failed ? ' · ' + failed + ' unavailable' : '');
    if ($('mon-coverage').textContent !== summary) $('mon-coverage').textContent = summary;
    drawCorrMx(); drawFx(); drawStand(); drawIdeas(); drawBrief();
    $('mon-sub').textContent = visible.length + ' matching markets · daily candles';
  }
  // the movers (12 Dec 2026): the five markets that rose most and the five that fell most over the period of the sorted column (1D when none is)
  function monMovers(rows, mk, key, n) {
    var L = mk.map(function (m) { var r = rows[m.k]; return r && num(r[key]) ? { k: m.k, name: m.name, v: +r[key] } : null; }).filter(Boolean);
    L.sort(function (a, b) { return b.v - a.v || a.name.localeCompare(b.name); });
    return { up: L.filter(function (x) { return x.v > 0; }).slice(0, n), down: L.filter(function (x) { return x.v < 0; }).reverse().slice(0, n), n: L.length };
  }
  function drawMovers() {
    var box = $('mon-mv'); if (!box) return;
    var key = MONS.sort && MCOLS.some(function (c) { return c[0] === MONS.sort; }) ? MONS.sort : 'd1', lab = MCOLS.filter(function (c) { return c[0] === key; })[0][1];
    var M = monMovers(MONS.rows, visibleMon().filter(function (m) { const r=MONS.rows[m.k]; return r && Number.isFinite(r.at) && Date.now()/1000-r.at <= 4*86400; }), key, 5); if (!M.up.length && !M.down.length) { box.innerHTML = ''; return; }
    var chips = function (a) { return a.length ? a.map(function (x) { return '<button type="button" class="mv ' + cls(x.v) + '" data-k="' + x.k + '"><span>' + esc(x.name) + '</span><b>' + pc(x.v, 1) + '</b></button>'; }).join('') : '<span class="sub">none</span>'; };
    box.innerHTML = '<div class="mv-r"><span class="mv-h">Up, ' + esc(lab) + '</span>' + chips(M.up) + '</div><div class="mv-r"><span class="mv-h">Down, ' + esc(lab) + '</span>' + chips(M.down) + '</div>';
  }
  // ---- the economic calendar of every currency (12 Dec 2026, step 4 of the road to a terminal): the council's calendar (macro/cache.json `cal`,
  // the weekly Forex Factory feed the macro job keeps) as one list on the monitor: what is next, by day, and what was released with its
  // actual against the forecast. `calAll` is pure.
  var CAL_CCY = { USD: 1, EUR: 1, GBP: 1, JPY: 1, AUD: 1, NZD: 1, CAD: 1, CHF: 1, CNY: 1, CNH: 1, ALL: 1 };
  function calAll(cal, now, hi, ahead) {
    var ok = function (e) { var im = String(e.impact || '').toLowerCase(); return im === 'high' || (!hi && im === 'medium'); };
    var L = (cal || []).filter(function (e) { return e && e.title && num(+e.at) && ok(e); }).map(function (e) { return { t: +e.at, title: String(e.title), ccy: String(e.country || ''), hi: String(e.impact).toLowerCase() === 'high', fc: e.forecast || '', pv: e.previous || '', ac: e.actual || '' }; });
    L.sort(function (a, b) { return a.t - b.t || a.ccy.localeCompare(b.ccy); });
    var end = now + (ahead || 7) * 86400;
    return { next: L.filter(function (e) { return e.t > now && e.t <= end; }), recent: L.filter(function (e) { return e.t <= now && e.t > now - 2 * 86400; }).reverse().slice(0, 12) };
  }
  function drawCal() {
    var box = $('mon-cal'); if (!box) return;
    var c = S.cdat; box.hidden = false;
    if (c === undefined) { $('mon-cal-b').innerHTML = '<p class="sub skel" style="height:60px"></p>'; return; }
    if (!calOf(c)) { $('mon-cal-b').innerHTML = '<p class="sub">' + (c ? 'The calendar could not be read just now. This page tries again every minute.' : 'The calendar is for signed-in members.') + '</p>'; return; }
    var hi = MONS.calHi !== false, R = calAll(c.cache.cal, Date.now() / 1000, hi, 7), html = '', last = '';
    var row = function (e) { var d = new Date(e.t * 1000), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      var nums = (e.ac ? '<span class="cl-a">' + esc(e.ac) + '</span>' : '') + (e.fc ? '<span class="cl-f">forecast ' + esc(e.fc) + '</span>' : '') + (e.pv ? '<span class="cl-p">before ' + esc(e.pv) + '</span>' : '');
      return '<li class="' + (e.hi ? 'hi' : '') + '"><span class="cl-t">' + hm + '</span><span class="cl-c">' + esc(e.ccy) + '</span><span class="cl-n">' + esc(e.title) + '</span><span class="cl-v">' + nums + '</span></li>'; };
    if (R.next.length) { R.next.forEach(function (e) { var d = new Date(e.t * 1000), dl = DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; if (dl !== last) { html += (last ? '</ul>' : '') + '<h3 class="cl-d">' + esc(dl) + '</h3><ul class="cl">'; last = dl; } html += row(e); }); html += '</ul>'; }
    else html = '<p class="sub">Nothing ' + (hi ? 'high-impact ' : '') + 'is scheduled in the next seven days in the calendar the council holds. The source publishes next week\u2019s list at the weekend.</p>';
    if (R.recent.length) html += '<h3 class="cl-d">Released in the last two days</h3><ul class="cl">' + R.recent.map(row).join('') + '</ul>';
    $('mon-cal-b').innerHTML = html;
    [].forEach.call($('mon-cal-f').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String((b.dataset.h === '1') === hi)); });
    $('mon-cal-s').textContent = 'times in your time zone';
  }
  // ---- the rates monitor (12 Dec 2026, step 5 of the road to a terminal): every currency's policy rate, its change over a year, the ten-year yield,
  // the slope between them, inflation and the real policy rate (rate less inflation), from macro/cbrates.json and macro/world.json. `ratesMon` is pure.
  function ratesMon(cbr, wd) {
    var R = (cbr && cbr.rates) || {}, W = (wd && wd.ccys) || {}, out = [];
    Object.keys(R).forEach(function (cc) {
      var r = R[cc]; if (!r || !num(r.rate)) return; var w = W[cc] || {}, y = w.y10 && num(w.y10.v) ? +w.y10.v : null, cpi = w.cpi && num(w.cpi.v) ? +w.cpi.v : null;
      out.push({ cc: cc, rate: +r.rate, d12: num(r.y1) ? Math.round((r.rate - r.y1) * 100) : null, changed: r.changed || null, y10: y, slope: y == null ? null : y - r.rate, cpi: cpi, real: cpi == null ? null : r.rate - cpi });
    });
    return out.sort(function (a, b) { return b.rate - a.rate || a.cc.localeCompare(b.cc); });
  }
  function drawRates() {
    var box = $('mon-rt'); if (!box) return; var c = S.cdat;
    if (c === undefined) { box.hidden = true; return; }
    var L = ratesMon(c && c.cbr, c && c.wd); if (!L.length) { box.hidden = true; return; } box.hidden = false;
    var p2 = function (v) { return num(v) ? (+v).toFixed(2) + '%' : '\u2014'; }, sp = function (v, d) { return num(v) ? (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d == null ? 2 : d) : '\u2014'; };
    var cl = function (v) { return !num(v) || Math.abs(v) < .005 ? '' : v > 0 ? ' up' : ' down'; };
    $('mon-rt-b').innerHTML = L.map(function (x) { var m = BY[x.cc.toLowerCase()];
      return '<tr' + (m ? ' class="m" tabindex="0" data-k="' + m.k + '"' : '') + '><th scope="row">' + esc(x.cc) + '</th><td>' + p2(x.rate) + '</td><td class="' + cl(x.d12) + '">' + (x.d12 == null ? '\u2014' : sp(x.d12 / 100) + ' pt') + '</td><td>' + p2(x.y10) + '</td><td class="' + cl(x.slope) + '">' + sp(x.slope) + '</td><td>' + p2(x.cpi) + '</td><td class="' + cl(x.real) + '">' + sp(x.real) + '</td></tr>'; }).join('');
  }
  // ---- top news across markets (12 Dec 2026, step 6 of the road to a terminal): the headlines of macro/market-news.json of every market in one list, a story
  // that names several markets first (the more markets it touches the more it matters), then the newest. `newsAll` is pure.
  function newsAll(N, by, n) {
    var seen = Object.create(null), out = [];
    Object.keys(N || {}).forEach(function (k) {
      (N[k] || []).forEach(function (x) {
        if (!x || !x.title) return; var id = x.link || x.title, e = seen[id];
        if (!e) { e = seen[id] = { title: String(x.title), src: x.src || '', link: x.link || '', at: x.at || '', ks: [] }; out.push(e); }
        if (e.ks.indexOf(k) < 0 && by[k]) e.ks.push(k);
      });
    });
    out.sort(function (a, b) { return b.ks.length - a.ks.length || (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
    return out.slice(0, n || 15);
  }
  function drawTopNews() {
    var box = $('mon-nw'); if (!box) return; var c = S.cdat;
    if (c === undefined) { box.hidden = true; return; }
    var L = newsAll(c && c.news && c.news.markets, BY, 15); if (!L.length) { box.hidden = true; return; } box.hidden = false;
    $('mon-nw-b').innerHTML = L.map(function (x) {
      var safe = /^https?:\/\//.test(x.link), t = esc(x.title);
      var tags = x.ks.slice(0, 4).map(function (k) { return '<button type="button" class="tg" data-k="' + k + '">' + esc(BY[k].tag || BY[k].name) + '</button>'; }).join('');
      return '<li>' + (safe ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>' : '<span>' + t + '</span>') + '<span class="nw-m">' + esc(x.src) + (x.at ? ' \u00b7 ' + esc(agoTxt(x.at)) : '') + '</span><span class="nw-t">' + tags + '</span></li>';
    }).join('');
  }
  // ---- the watchlist (12 Dec 2026, step 7 of the road to a terminal): a star on every market keeps it in a list of the viewer's own (localStorage `mkWatch`,
  // never sent anywhere); the list opens the sidebar, and the monitor can show only it. `watchParse` reads what was stored and drops unknown markets.
  function watchParse(raw, by) {
    var a; try { a = JSON.parse(raw); } catch (e) { return []; } if (!Array.isArray(a)) return [];
    var seen = Object.create(null), out = []; a.forEach(function (k) { if (typeof k === 'string' && by[k] && !seen[k]) { seen[k] = 1; out.push(k); } }); return out.slice(0, 60);
  }
  var WATCH = [];
  function watchSave() { try { localStorage.setItem('mkWatch', JSON.stringify(WATCH)); } catch (e) {} }
  function watchStar() {
    var b = $('m-star'); if (!b) return; var on = WATCH.indexOf(S.k) >= 0, m = BY[S.k];
    b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '\u2605' : '\u2606'; b.title = on ? 'Remove from your watchlist' : 'Add to your watchlist';
    b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + (m ? m.name : 'this market') + (on ? ' from' : ' to') + ' your watchlist');
  }
  function watchToggle(k) {
    var i = WATCH.indexOf(k); if (i >= 0) WATCH.splice(i, 1); else if (BY[k]) WATCH.push(k); watchSave(); watchStar(); renderList($('q').value); if (MONS.on) drawMonitor();
  }
  function initWatch() {
    try { WATCH = watchParse(localStorage.getItem('mkWatch'), BY); } catch (e) { WATCH = []; }
    var b = $('m-star'); if (b) b.addEventListener('click', function () { watchToggle(S.k); });
    var f = $('mon-f'); if (f) f.addEventListener('click', function (e) { var x = e.target.closest && e.target.closest('button[data-w]'); if (!x) return; setWatchOnly(x.dataset.w === '1'); });
    watchStar(); initAlerts(); initRisk(); initIdeas(); drawNow(); setInterval(drawNow, 60000); renderList($('q').value);
  }
  function setWatchOnly(on) {
    MONS.wl = !!on; var f = $('mon-f'); if (f) [].forEach.call(f.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String((x.dataset.w === '1') === MONS.wl)); });
    drawMonitor();
  }
  // ---- price alerts (12 Dec 2026, step 8 of the road to a terminal): "tell me when this market is at or above / at or below a price". Kept in the browser
  // (`mkAlerts`, up to 20; a signed-in member's also go to the server for their phone, `alertPhone`) and checked while the page is open: the open market on every tick, every market about once a minute and when
  // the tab is opened again, from all candles since its last check (a currency's index is only checked while it is open). A fired alert shows in a banner and is removed. `alertParse`, `alertHit`.
  function alertParse(raw, by) {
    var a; try { a = JSON.parse(raw); } catch (e) { return []; } if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && by[x.k] && (x.d === 'a' || x.d === 'b') && num(x.p) && +x.p > 0; }).map(function (x) { return { k: x.k, d: x.d, p: +x.p, c: num(x.c) && +x.c > 0 ? +x.c : 0, id: String(x.id || x.k + x.d + x.p) }; }).slice(0, 20);
  }
  function alertHit(a, price) { return num(price) && (a.d === 'a' ? price >= a.p : price <= a.p); }
  // the candles since the alert was last checked (`c`, seconds): the first one that reached it. A price that only touched the level between two looks, or while the
  // tab was hidden or closed, used to be missed (23 Dec 2026)
  function alertWas(a, candles) {
    if (!(a.c > 0)) return null;
    for (var i = 0; i < (candles || []).length; i++) { var b = candles[i], p = a.d === 'a' ? b.high : b.low; if (b.time >= a.c && alertHit(a, p)) return { t: b.time, p: +p }; }
    return null;
  }
  // how to read them: one-minute candles for eight hours, then wider ones
  function alertRead(gap) { return gap < 480 * 60 ? ['1m', Math.ceil(gap / 60) + 3] : gap < 900 * 300 ? ['5m', Math.ceil(gap / 300) + 3] : ['1h', Math.min(1000, Math.ceil(gap / 3600) + 3)]; }
  var ALERTS = [], AL = { poll: 0 };
  function alertSave() { try { var r = JSON.stringify(ALERTS); localStorage.setItem('mkAlerts', r); AL.raw = r; } catch (e) {} }
  // the stored list is the one that counts: the companion and other tabs write it too. It was read once, so an alert set through the companion on this
  // page was never checked and the next save erased it (24 Dec 2026). Read again before every use; a browser that keeps nothing stays with the list in memory
  function alertPull() { try { var r = localStorage.getItem('mkAlerts') || '[]'; if (r === AL.raw) return false; AL.raw = r; ALERTS = alertParse(r, BY); return true; } catch (e) { return false; } }
  // to the member's phone too, when notifications are on (assets/push.js, 24 Dec 2026): sent when the member adds or removes one, not when it fires here, so the phone hears it as well
  function alertPhone() { if (window.MXPush) window.MXPush.sync('markets', ALERTS.map(function (a) { return { k: a.k, d: a.d, p: a.p, c: a.c, id: a.id }; })); }
  function alertFire(a, price, was) {
    alertPull(); if (!ALERTS.some(function (x) { return x.id === a.id; })) return;   // told already, in another tab
    var m = BY[a.k]; ALERTS = ALERTS.filter(function (x) { return x.id !== a.id; }); alertSave();
    var box = $('al-banner'); if (box) { box.hidden = false; var li = document.createElement('div'); li.className = 'al-hit'; li.setAttribute('role', 'status');
      var b = document.createElement('b'), btn = function (t, k, v, l) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.dataset[k] = v; if (l) x.setAttribute('aria-label', l); return x; }; b.textContent = m.name;   // text, not markup
      li.append(b, ' ' + (was ? 'was ' : 'is ') + (a.d === 'a' ? 'at or above ' : 'at or below ') + fmt(a.p, m.dec) + (was ? ' on ' + when(was.t) : '') + ' (now ' + fmt(price, m.dec) + ') ', btn('Open', 'k', m.k), ' ', btn('\u2715', 'x', '1', 'Dismiss'));
      box.appendChild(li); }
    alertCue(m.name + (was ? ' was ' : ' is ') + (a.d === 'a' ? 'at or above ' : 'at or below ') + fmt(a.p, m.dec));
    alertDraw();
  }
  // a tab in the background says it in its title until you come back, and as a browser notice when you allowed one (asked at the first alert)
  function alertCue(text) {
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Price alert', { body: text, icon: '/icons/icon-192.png' }); } catch (e) {}
    if (!document.hidden) return;
    if (AL.was == null) AL.was = document.title;
    clearInterval(AL.flash); var on = true; document.title = '\ud83d\udd14 ' + text;
    AL.flash = setInterval(function () { on = !on; document.title = on ? '\ud83d\udd14 ' + text : AL.was; }, 1000);
  }
  function alertSeen() { if (document.hidden || AL.was == null) return; clearInterval(AL.flash); document.title = AL.was; AL.was = null; }
  function alertCheck(k, price) { if (alertPull()) alertDraw(); ALERTS.filter(function (a) { return a.k === k && alertHit(a, price); }).forEach(function (a) { alertFire(a, price); }); }
  function alertDraw() {
    var row = $('al-list'); if (!row) return; var mine = ALERTS.filter(function (a) { return a.k === S.k; }), m = BY[S.k];
    row.innerHTML = mine.map(function (a) { return '<span class="al-chip">' + (a.d === 'a' ? '\u25b2 ' : '\u25bc ') + fmt(a.p, m ? m.dec : 2) + ' <button type="button" data-id="' + esc(a.id) + '" aria-label="Remove this alert">\u2715</button></span>'; }).join('');
    var n = $('al-n'); if (n) n.textContent = ALERTS.length ? ALERTS.length + ' alert' + (ALERTS.length === 1 ? '' : 's') + ' set' : '';
  }
  function alertPoll() {
    if (alertPull()) alertDraw();
    var now = Math.floor(Date.now() / 1000), ks = {}; ALERTS.forEach(function (a) { if (BY[a.k] && !BY[a.k].cur) ks[a.k] = Math.min(ks[a.k] || now, a.c || now); });
    Object.keys(ks).forEach(function (k) {
      var how = alertRead(now - ks[k]);
      bars(k, how[0], how[1]).then(function (b) {
        var z = b && b[b.length - 1]; if (!z || !num(z.close)) return;
        alertPull();
        ALERTS.filter(function (a) { return a.k === k; }).forEach(function (a) { if (alertHit(a, +z.close)) return alertFire(a, +z.close); var w = alertWas(a, b); if (w) alertFire(a, +z.close, w); else a.c = Math.max(a.c, Math.min(now, z.time)); });
        alertSave();
      }).catch(function () {});
    });
  }
  function initAlerts() {
    alertPull();
    var add = $('al-add'), px = $('al-px'), dir = $('al-dir'); if (!add) return;
    add.addEventListener('click', function () {
      var p = window.msNum(px.value, S.last); if (!(p > 0)) { $('al-n').textContent = 'Type the price as a number, for example 4,050.5.'; px.focus(); return; }
      alertPull(); if (ALERTS.length >= 20) { $('al-n').textContent = 'You can keep up to 20 alerts.'; return; }
      ALERTS.push({ k: S.k, d: dir.value === 'b' ? 'b' : 'a', p: p, c: Math.floor(Date.now() / 1000), id: S.k + Date.now() }); alertSave(); alertPhone(); px.value = ''; alertDraw();
      try { if ('Notification' in window && Notification.permission === 'default') { var ask = Notification.requestPermission(); if (ask && ask.catch) ask.catch(function () {}); } } catch (e) {}
      if (S.last != null) alertCheck(S.k, S.last);
    });
    px.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add.click(); } });
    $('al-list').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-id]'); if (b) { alertPull(); ALERTS = ALERTS.filter(function (a) { return a.id !== b.dataset.id; }); alertSave(); alertPhone(); alertDraw(); } });
    $('al-banner').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (!b) return; if (b.dataset.k) choose(b.dataset.k, true); var li = b.closest('.al-hit'); if (li) li.remove(); if (!$('al-banner').children.length) $('al-banner').hidden = true; });
    if (!AL.poll) AL.poll = setInterval(alertPoll, 60000);   // in the background too (23 Dec 2026): that is when an alert is needed
    document.addEventListener('visibilitychange', function () { alertSeen(); if (!document.hidden) alertPoll(); });
    var other = function (e) { if (e.type === 'mk:alerts' || e.key === 'mkAlerts') { alertPull(); alertDraw(); } }; document.addEventListener('mk:alerts', other); addEventListener('storage', other);
    if (ALERTS.length) alertPoll();
    alertDraw();
  }
  // ---- the market regime (12 Dec 2026, owner: "critical features or info that help decision making"): the few numbers that say whether markets are calm or stressed, from
  // macro/crucial.json (each has its 1-year percentile `pct`). Fear (VIX, credit spreads, the St. Louis stress index) read as stress when high; the dollar, real yields and the curve
  // are shown with their place in the year's range, not read as good or bad. `regimeRead` is pure: the plain overall word from the three stress gauges.
  var REG = [['vix', 'Stock market fear (VIX)', 1], ['hy', 'High-yield credit spread', 1], ['ig', 'Investment-grade credit spread', 1], ['stress', 'Financial stress index', 1], ['fci', 'Financial conditions index', 1],
    ['dollar', 'US dollar (broad index)', 0], ['real10', 'US 10-year real yield', 0], ['be10', 'Inflation priced in, 10 years', 0], ['curve', 'US yield curve (10-year less 2-year)', 0]];
  function regimeRead(ser) {
    var g = ['vix', 'hy', 'stress'].map(function (k) { return ser && ser[k] && num(ser[k].pct) ? +ser[k].pct : null; }).filter(function (x) { return x != null; });
    if (g.length < 2) return null;
    var avg = g.reduce(function (a, b) { return a + b; }, 0) / g.length;
    return { score: Math.round(avg), word: avg >= 80 ? 'Stressed' : avg >= 60 ? 'Nervous' : avg >= 30 ? 'Normal' : 'Calm',
      line: avg >= 80 ? 'Fear and credit spreads are near the top of their range for the year: markets are paying up for safety, and moves tend to be larger and less orderly.' : avg >= 60 ? 'Fear and credit spreads are above the middle of the year\u2019s range: size trades smaller and expect wider swings.' : avg >= 30 ? 'Fear and credit spreads are in the middle of the year\u2019s range: nothing in them argues for more or less risk.' : 'Fear and credit spreads are near the bottom of their range: markets are relaxed, which can also mean complacent.' };
  }
  function drawRegime() {
    var box = $('mon-rg'), c = S.cdat; if (!box) return;
    var ser = c && c.kd && c.kd.series; if (c === undefined || !ser) { box.hidden = true; return; }
    var R = regimeRead(ser); box.hidden = false;
    var rows = REG.filter(function (r) { return ser[r[0]] && num(ser[r[0]].v); }).map(function (r) {
      var x = ser[r[0]], p = num(x.pct) ? Math.max(0, Math.min(100, +x.pct)) : null;
      return '<li><span class="rg-n">' + esc(r[1]) + '</span><b class="rg-v">' + esc(kdFmt(x)) + '</b><span class="rg-bar" aria-hidden="true">' + (p == null ? '' : '<i style="left:' + p + '%"></i>') + '</span><span class="rg-p">' + (p == null ? '' : p + '% of the year\u2019s range') + '</span></li>'; }).join('');
    $('mon-rg-b').innerHTML = (R ? '<p class="rg-top"><b class="rg-w ' + (R.score >= 60 ? 'down' : R.score < 30 ? 'up' : '') + '">' + esc(R.word) + '</b> ' + esc(R.line) + '</p>' : '') + '<ul class="rgl">' + rows + '</ul><p class="sub">From the St. Louis Fed (FRED), read ' + esc(c.kd.at ? dDay(String(c.kd.at).slice(0, 10)) : 'recently') + '. A bar shows where today sits between the year\u2019s low and high. Not advice.</p>';
  }
  // ---- the risk planner (12 Dec 2026, owner: features that help decisions): from an account, the share of it you will risk, an entry and a stop, how many units to buy or sell,
  // what is lost if the stop is hit, the 1R / 2R / 3R prices, the reward against the risk of a target, and the stop against the market's normal day. Every trade has a stop
  // (CLAUDE.md rule 1): there is no way to size a trade without one. `riskCalc` is pure; the two numbers kept in the browser are the account and the risk share (`mkRisk`).
  function riskCalc(o) {
    var acct = +o.acct, rp = +o.riskPct, e = +o.entry, st = +o.stop, tg = o.target === '' || o.target == null ? null : +o.target;
    if (!(acct > 0)) return { err: 'Enter your account size.' }; if (!(rp > 0 && rp <= 100)) return { err: 'Enter the share of the account to risk, for example 1.' };
    if (!(e > 0)) return { err: 'Enter an entry price.' }; if (!(st > 0)) return { err: 'A trade needs a stop: enter one.' }; if (e === st) return { err: 'The stop cannot be at the entry.' };
    var long = st < e, dist = Math.abs(e - st), risk = acct * rp / 100, units = risk / dist, R = function (n) { return long ? e + n * dist : e - n * dist; };
    var out = { long: long, dist: dist, distPct: dist / e, risk: risk, units: units, value: units * e, valuePct: units * e / acct, r1: R(1), r2: R(2), r3: R(3), nd: num(o.norm) && o.norm > 0 ? dist / o.norm : null, rr: null, tgErr: null };
    if (tg != null) { if (!(tg > 0)) out.tgErr = 'The target must be a price.'; else if (long ? tg <= e : tg >= e) out.tgErr = 'A ' + (long ? 'buy' : 'sell') + ' needs its target ' + (long ? 'above' : 'below') + ' the entry.'; else out.rr = Math.abs(tg - e) / dist; }
    out.note = out.nd == null ? '' : out.nd < 0.5 ? 'Tight: the stop is under half a normal day\u2019s move, so ordinary noise is likely to hit it.' : out.nd > 3 ? 'Wide: the stop is over three normal days\u2019 moves away; the size shrinks to keep the loss at the share you chose.' : '';
    return out;
  }
  // the currency an index is priced in, where it is not the dollar (as `QUOTE` in assets/cp-core.js; the Nikkei there is a dollar contract)
  var RK_CCY = { de40: 'euros', eu50: 'euros', fr40: 'euros', nl25: 'euros', es35: 'euros', uk100: 'pounds', ch20: 'Swiss francs', au200: 'Australian dollars', hk33: 'Hong Kong dollars', sg30: 'Singapore dollars' };
  var RK = { last: null };
  function riskDraw() {
    var out = $('rk-out'); if (!out) return; var m = BY[S.k]; if (!m) return;
    if (m.cur) { out.innerHTML = '<p class="sub">A currency here is an index of its value against the eight majors, which cannot be bought. Size the pair on X Charts, or choose a market such as gold or an index.</p>'; return; }
    var norm = S.D && S.D.length > 15 ? atr(S.D, 14) : null, entry = $('rk-e').value.trim() === '' ? S.last : window.msNum($('rk-e').value, S.last), st0 = window.msNum($('rk-s').value, entry), tg1 = $('rk-t').value.trim() === '' ? '' : window.msNum($('rk-t').value, entry);
    var r = riskCalc({ acct: window.msNum($('rk-a').value), riskPct: window.msNum($('rk-r').value, 1), entry: entry, stop: st0, target: tg1, norm: norm });
    if (r.err) { RK.last = null; out.innerHTML = '<p class="sub">' + esc(r.err) + '</p>'; return; }
    RK.last = { k: S.k, long: r.long, e: +entry, st: st0, t: tg1 > 0 && !r.tgErr ? tg1 : null, u: r.units, now: +entry === S.last };
    var f = function (v) { return fmt(v, m.dec); }, d0 = function (v) { return (+v).toLocaleString('en-GB', { maximumFractionDigits: 0 }); };
    out.innerHTML = '<p class="rk-top"><b>' + (r.long ? 'Buy' : 'Sell') + ' ' + (+r.units).toLocaleString('en-GB', { maximumFractionDigits: r.units >= 100 ? 0 : r.units >= 1 ? 2 : 4 }) + ' units</b> of ' + esc(m.name) + ' at ' + f(+entry) + ', stop ' + f(st0) + '</p><ul class="rk"><li><span>If the stop is hit you lose</span><b>' + d0(r.risk) + '</b></li><li><span>Stop distance</span><b>' + f(r.dist) + ' (' + (r.distPct * 100).toFixed(2) + '%)</b></li>' +
      (r.nd != null ? '<li><span>Against a normal day\u2019s move</span><b>' + r.nd.toFixed(2) + ' \u00d7</b></li>' : '') + '<li><span>Position value</span><b>' + d0(r.value) + ' (' + (r.valuePct * 100).toFixed(0) + '% of the account)</b></li><li><span>1R, 2R, 3R prices</span><b>' + f(r.r1) + ' \u00b7 ' + f(r.r2) + ' \u00b7 ' + f(r.r3) + '</b></li>' +
      (r.rr != null ? '<li><span>Reward against risk</span><b>' + r.rr.toFixed(2) + ' : 1</b></li>' : '') + '</ul><p class="sub">' + esc(m.name) + ' is priced in ' + (RK_CCY[S.k] || 'dollars') + ': enter the account in ' + (RK_CCY[S.k] || 'dollars') + ' too, or the size is wrong.</p>' + (r.tgErr ? '<p class="sub">' + esc(r.tgErr) + '</p>' : '') + (r.note ? '<p class="sub">' + esc(r.note) + '</p>' : '') +
      (r.valuePct > 1 ? '<p class="sub">The position is bigger than the account: it needs leverage. Units are ounces, barrels, coins or index points as the market is quoted.</p>' : '<p class="sub">Units are ounces, barrels, coins or index points as the market is quoted. A planning aid, not advice; paper trading and demo accounts only.</p>') + '<p><button type="button" id="rk-save" class="rk-save">Save as an idea</button></p>';
  }
  function initRisk() {
    var a = $('rk-a'), r = $('rk-r'); if (!a || !r) return;
    try { var sv = JSON.parse(localStorage.getItem('mkRisk') || 'null'); if (sv && +sv.a > 0) a.value = sv.a; if (sv && +sv.r > 0) r.value = sv.r; } catch (e) {}
    if (!r.value) r.value = '1';
    var go = function (save) { if (save) try { localStorage.setItem('mkRisk', JSON.stringify({ a: a.value, r: r.value })); } catch (e) {} riskDraw(); };
    ['rk-a', 'rk-r'].forEach(function (id) { $(id).addEventListener('input', function () { go(true); }); }); ['rk-e', 'rk-s', 'rk-t'].forEach(function (id) { $(id).addEventListener('input', function () { go(false); }); });
    var d = $('rk'); if (d) d.addEventListener('toggle', function () { if (d.open) riskDraw(); });
  }
  // ---- the correlation matrix (12 Dec 2026, owner: features that help decisions): how the daily returns of a handful of markets move together over the last 60 days both traded.
  // Two markets that move together are one bet held twice; two that move opposite hedge each other. `corrMatrix` and `corrPairs` are pure.
  function corrMatrix(ser, keys, n) {
    var ret = {};
    keys.forEach(function (k) { var a = ser[k] || [], m = {}; for (var i = 1; i < a.length; i++) if (a[i - 1][1] > 0) m[a[i][0]] = a[i][1] / a[i - 1][1] - 1; ret[k] = m; });
    var mat = keys.map(function () { return keys.map(function () { return null; }); });
    for (var i = 0; i < keys.length; i++) for (var j = i; j < keys.length; j++) {
      if (i === j) { mat[i][j] = 1; continue; }
      var days = Object.keys(ret[keys[i]]).filter(function (d) { return ret[keys[j]][d] != null; }).map(Number).sort(function (a, b) { return a - b; }).slice(-(n || 60));
      var c = pearson(days.map(function (d) { return ret[keys[i]][d]; }), days.map(function (d) { return ret[keys[j]][d]; })); mat[i][j] = mat[j][i] = c;
    }
    return mat;
  }
  function corrPairs(mat, keys) {
    var out = []; for (var i = 0; i < keys.length; i++) for (var j = i + 1; j < keys.length; j++) if (mat[i][j] != null) out.push({ a: keys[i], b: keys[j], r: mat[i][j] });
    return { up: out.filter(function (x) { return x.r >= 0.7; }).sort(function (x, y) { return y.r - x.r; }).slice(0, 4), down: out.filter(function (x) { return x.r <= -0.4; }).sort(function (x, y) { return x.r - y.r; }).slice(0, 3) };
  }
  var CORR_DEF = ['xau', 'eur', 'jpy', 'gbp', 'nas100', 'spx500', 'btc', 'wtico'];
  function drawCorrMx() {
    var box = $('mon-cr'); if (!box) return;
    var keys = (WATCH.length >= 3 ? WATCH : CORR_DEF).filter(function (k) { return BY[k]; }).slice(0, 10), have = keys.filter(function (k) { return MONS.ser[k] && MONS.ser[k].length > 40; });
    if (have.length < keys.length) { box.hidden = false; $('mon-cr-b').innerHTML = '<p class="sub skel" style="height:80px"></p>'; return; }
    var M = corrMatrix(MONS.ser, keys, 60), P = corrPairs(M, keys), nm2 = function (k) { return esc(BY[k].name); }; box.hidden = false;
    var cell = function (v) { if (v == null) return '<td>\u2014</td>'; var a = Math.min(1, Math.abs(v)); return '<td style="background:color-mix(in srgb, var(--' + (v >= 0 ? 'accent' : 'down') + ') ' + Math.round(a * 45) + '%, transparent)">' + (v >= 0 ? '' : '\u2212') + Math.abs(v).toFixed(2) + '</td>'; };
    var head = '<tr><td></td>' + keys.map(function (k) { return '<th scope="col">' + esc(BY[k].tag || BY[k].name) + '</th>'; }).join('') + '</tr>';
    var body = keys.map(function (k, i) { return '<tr><th scope="row">' + esc(BY[k].tag || BY[k].name) + '</th>' + M[i].map(function (v, j) { return i === j ? '<td class="self">1</td>' : cell(v); }).join('') + '</tr>'; }).join('');
    var say = function (x, w) { return nm2(x.a) + ' and ' + nm2(x.b) + ' (' + (x.r >= 0 ? '+' : '\u2212') + Math.abs(x.r).toFixed(2) + ')' + w; };
    $('mon-cr-b').innerHTML = (P.up.length ? '<p class="cr-s"><b>Move together:</b> ' + P.up.map(function (x) { return say(x, ''); }).join('; ') + '. Holding both is mostly one bet.</p>' : '<p class="cr-s">None of these move closely together right now.</p>') +
      (P.down.length ? '<p class="cr-s"><b>Move opposite:</b> ' + P.down.map(function (x) { return say(x, ''); }).join('; ') + '. They tend to offset each other.</p>' : '') +
      '<div class="mon-wrap"><table class="cr"><caption class="sr">Correlation of daily returns between ' + keys.length + ' markets over the last 60 days both traded</caption>' + head + body + '</table></div><p class="sub">Daily returns over the last 60 days both markets traded; 1 = move together, \u22121 = move opposite. ' + (WATCH.length >= 3 ? 'Your watchlist.' : 'A default set: star three or more markets to use your own.') + ' Past behaviour, not a forecast.</p>';
  }
  // ---- the currency heatmap (22 Dec 2026, owner: "Improve Markets and Macro"): each major against each other one, from the seven dollar pairs the strength card
  // already reads. Row against column: green = the row's currency gained on the column's. Strongest first. `fxCross` is pure.
  function fxCross(R, n) {
    if (!R) return null; var now = { USD: 0 }, was = { USD: 0 }, ok = true;
    FX.majors.split(' ').forEach(function (k) { var D = R[k]; if (!D || D.length <= n) { ok = false; return; } var a = Math.log(D[D.length - 1].close), z = Math.log(D[D.length - 1 - n].close), b = k.slice(0, 3).toUpperCase(), q = k.slice(3).toUpperCase(); if (q === 'USD') { now[b] = a; was[b] = z; } else { now[q] = -a; was[q] = -z; } });
    if (!ok) return null;
    var L = MAJ.map(function (c) { return { c: c, s: MAJ.reduce(function (t, o) { return t + (now[c] - was[c]) - (now[o] - was[o]); }, 0) }; }).sort(function (x, y) { return y.s - x.s; }).map(function (x) { return x.c; });
    return { cc: L, ch: L.map(function (r) { return L.map(function (c) { return r === c ? null : Math.exp((now[r] - now[c]) - (was[r] - was[c])) - 1; }); }), px: L.map(function (r) { return L.map(function (c) { return r === c ? null : Math.exp(now[r] - now[c]); }); }) };
  }
  var FXH = { n: '5', px: false }; try { var fx0 = JSON.parse(localStorage.getItem('mkFxh') || 'null'); if (fx0 && SP[fx0.n]) FXH = { n: String(fx0.n), px: !!fx0.px }; } catch (e) {}
  function drawFx() {
    var box = $('mon-fx'); if (!box) return; var X = fxCross(S.str, SP[FXH.n][1]); box.hidden = !X; if (!X) return;
    Array.from(box.querySelectorAll('[data-n]')).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.n === FXH.n)); }); box.querySelector('[data-px]').setAttribute('aria-pressed', String(FXH.px));
    var sc = { '1': .006, '5': .012, '21': .025, '63': .05 }[FXH.n], pct = function (v) { return Math.abs(v) < 5e-5 ? '0.00%' : (v > 0 ? '+' : '\u2212') + Math.abs(v * 100).toFixed(2) + '%'; };
    $('mon-fx-b').innerHTML = '<p class="cr-s">Over ' + SP[FXH.n][0] + ' the <b>' + esc(nm(X.cc[0])) + '</b> was the strongest and the <b>' + esc(nm(X.cc[7])) + '</b> the weakest: ' + X.cc[0] + ' against ' + X.cc[7] + ' ' + pct(X.ch[0][7]) + '. Numbers are ' + (FXH.px ? 'rates, coloured by their change' : 'per cent') + '.</p><div class="mon-wrap" tabindex="0" role="region" aria-label="Currency heatmap"><table class="fxh"><caption class="sr">' + (FXH.px ? 'The rate of the row’s currency in the column’s, coloured by its change' : 'Change of the row’s currency against the column’s') + ' over ' + SP[FXH.n][0] + ', strongest currency first</caption><thead><tr><td></td>' + X.cc.map(function (c) { return '<th scope="col">' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      X.cc.map(function (r, i) { return '<tr><th scope="row">' + r + '</th>' + X.cc.map(function (c, j) { var v = X.ch[i][j], p = X.px[i][j]; return v == null ? '<td class="self"></td>' : '<td' + monHeat(v, sc) + '>' + (FXH.px ? p.toFixed(p >= 20 ? 1 : p >= 1 ? 3 : 4) : pct(v).slice(0, -1)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function initFx() {
    var box = $('mon-fx'); if (!box) return;
    box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.n) FXH.n = b.dataset.n; else if (b.dataset.px) FXH.px = !FXH.px; else return; try { localStorage.setItem('mkFxh', JSON.stringify(FXH)); } catch (x) {} drawFx(); });
  }
  // the US economy and the yield curve (assets/us-economy.js, council/us-economy.mjs)
  function drawUs() { var box = $('mon-us'), d = S.cdat && S.cdat.us; if (!box || !window.MXEcon) return; box.hidden = !d; if (d && box.dataset.at !== d.at) { box.dataset.at = window.MXEcon.mount($('mon-us-b'), d) ? d.at : ''; box.hidden = !box.dataset.at; } }
  // ---- the "Now" strip (13 Dec 2026, owner: features that help decisions): which trading sessions are open (Sydney, Tokyo, London, New York, each 08:00 to 17:00 on its own clock,
  // 09:00 to 18:00 in Tokyo) and the next high-impact release of the market's currencies, with a countdown. Thin hours and release minutes are where spreads widen and stops are hit.
  // `sessionNow` and `nextEvent` are pure. Crypto trades around the clock; the strip says so.
  var SESS = [['Sydney', 'Australia/Sydney', 8, 17], ['Tokyo', 'Asia/Tokyo', 9, 18], ['London', 'Europe/London', 8, 17], ['New York', 'America/New_York', 8, 17]];
  function sessionNow(d) {
    // the two days forex and gold do not trade: the trading day runs from 17:00 to 17:00 New York, so each starts the evening before (tests/session-hours.test.mjs)
    var shut = function (d) { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(+d + 252e5); return p === '12/25' ? 'Christmas Day' : p === '1/1' ? 'New Year’s Day' : ''; };
    var wk = d.getUTCDay(), hm = d.getUTCHours() * 60 + d.getUTCMinutes();
    // the forex week: from Sunday 22:00 UTC to Friday 22:00 UTC
    var closed = wk === 6 || (wk === 5 && hm >= 22 * 60) || (wk === 0 && hm < 22 * 60);
    if (!closed && shut(d)) return { closed: true, open: [], overlap: false, word: shut(d) + ': forex and gold are closed, and most other markets with them.' };
    var open = closed ? [] : SESS.filter(function (x) {
      var parts; try { parts = new Intl.DateTimeFormat('en-GB', { timeZone: x[1], hour: 'numeric', minute: 'numeric', hour12: false, weekday: 'short' }).formatToParts(d); } catch (e) { return false; }
      var g = function (t) { var f = parts.filter(function (p) { return p.type === t; })[0]; return f ? f.value : ''; }, h = +g('hour') % 24 + (+g('minute')) / 60, day = g('weekday');
      return day !== 'Sat' && day !== 'Sun' && h >= x[2] && h < x[3];
    }).map(function (x) { return x[0]; });
    var both = open.indexOf('London') >= 0 && open.indexOf('New York') >= 0;
    return { closed: closed, open: open, overlap: both, word: closed ? 'The forex week is closed (it reopens on Sunday evening, UTC).' : !open.length ? 'No major session is open: thin trading, wide spreads.' : both ? 'London and New York are both open: the most liquid hours of the day.' : open.length === 1 ? open[0] + ' is the only major session open: quieter trading.' : open.join(' and ') + ' are open.' };
  }
  function nextEvent(cal, legs, now, ahead) {
    var best = null; (cal || []).forEach(function (e) {
      var t = +e.at; if (!(t > now && t <= now + (ahead || 86400) * 1) || String(e.impact).toLowerCase() !== 'high') return;
      if (legs.indexOf(e.country) < 0 && e.country !== 'ALL') return; if (!best || t < +best.at) best = e;
    }); return best;
  }
  function inTxt(sec) { var m = Math.round(sec / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
  function drawNow() {
    if (document.hidden) return;
    var box = $('now'), m = BY[S.k], c = S.cdat; if (!box || !m) return;
    var d = new Date(), t = d.getTime() / 1000, bits = [];
    if (isCry(S.k)) bits.push('Crypto trades around the clock, weekends included.');
    else { var ss = sessionNow(d); bits.push(ss.word); }
    var cal = calOf(c), ev = cal ? nextEvent(cal, m.legs || [], t, 86400) : null;
    if (ev) { var gap = +ev.at - t; bits.push('<b class="' + (gap < 7200 ? 'down' : '') + '">' + esc(ev.country === 'ALL' ? '' : ev.country + ' ') + esc(ev.title) + ' in ' + inTxt(gap) + '</b>' + (gap < 7200 ? ': prices often jump and spreads widen around it, so many traders stand aside.' : '.')); }
    else if (c && !cal) bits.push(NOCAL);
    else if (c) bits.push('No high-impact release for ' + esc((m.legs || []).join(' / ') || 'this market') + ' in the next 24 hours.');
    box.innerHTML = bits.map(function (x, i) { return '<span' + (i ? '' : ' class="now-s"') + '>' + (i ? x : esc(x)) + '</span>'; }).join(' ');
  }
  // ---- what stands out (13 Dec 2026, owner: features that help decisions): a scan of every market on the monitor for the things worth a look today. An outsized move (today's change
  // against the market's own typical day), a market at the top or bottom of its 52-week range, a jump in how busy it is, a fresh flip of the 50-day average across the 200-day. `standOut` is pure.
  function standOut(rows, mk) {
    var out = [], fm = function (v) { return (v > 0 ? '+' : '\u2212') + Math.abs(v * 100).toFixed(1) + '%'; };
    mk.forEach(function (m) {
      var r = rows[m.k]; if (!r || r.err || !num(r.last)) return;
      if (num(r.d1) && num(r.v20) && r.v20 > 0 && Math.abs(r.d1) >= 2.5 * r.v20 && Math.abs(r.d1) >= 0.004) { var z = Math.abs(r.d1) / r.v20; out.push({ k: m.k, kind: 'move', score: 60 + z * 5, text: m.name + (r.d1 > 0 ? ' rose ' : ' fell ') + fm(r.d1).replace(/^[+\u2212]/, '') + ' today, ' + z.toFixed(1) + ' times a typical day.' }); }
      if (num(r.pos) && r.pos >= 0.97) out.push({ k: m.k, kind: 'high', score: 50 + r.pos * 10, text: m.name + ' is at the top of its 52-week range.' });
      if (num(r.pos) && r.pos <= 0.03) out.push({ k: m.k, kind: 'low', score: 50 + (1 - r.pos) * 10, text: m.name + ' is at the bottom of its 52-week range.' });
      if (num(r.vr) && r.vr >= 1.6) out.push({ k: m.k, kind: 'busy', score: 40 + r.vr * 5, text: m.name + ' has been ' + r.vr.toFixed(1) + ' times busier than usual over the last 20 days.' });
      if (r.trend && r.tr10 && r.trend !== r.tr10) out.push({ k: m.k, kind: 'flip', score: 55, text: m.name + '\u2019s 50-day average crossed ' + (r.trend > 0 ? 'above' : 'below') + ' its 200-day in the last two weeks.' });
    });
    return out.sort(function (a, b) { return b.score - a.score; });
  }
  function drawStand() {
    var box = $('mon-so'); if (!box) return;
    var L = standOut(MONS.rows, MK), got = Object.keys(MONS.rows).length;
    if (got < MK.length) { box.hidden = false; box.innerHTML = '<p class="sub">Scanning ' + got + ' of ' + MK.length + ' markets\u2026</p>'; return; }
    box.hidden = false;
    box.innerHTML = L.length ? '<h3 class="so-h">What stands out today</h3><ul class="so">' + L.slice(0, 10).map(function (x) { return '<li><button type="button" data-k="' + x.k + '" class="so-' + x.kind + '">' + esc(x.text) + '</button></li>'; }).join('') + '</ul>' : '<h3 class="so-h">What stands out today</h3><p class="sub">Nothing unusual: no outsized move, no market at a 52-week extreme, no jump in activity and no fresh trend flip.</p>';
  }
  // ---- the trade ideas blotter (13 Dec 2026, owner: features that help decisions): an idea saved from the risk planner (market, side, entry, stop, target, units) is followed on the monitor in R, the
  // multiple of the risk taken (1 R = the stop distance): +1 R is a gain as big as the loss at the stop. An idea is judged on the latest price and on the candles since it was saved (`ideaWalk`), so a touch of
  // the stop or target counts. Browser only (`mkIdeas`, up to 20), paper and demo, a stop is required. `ideaParse` and `ideaStatus` are pure.
  function ideaParse(raw, by) {
    var a; try { a = JSON.parse(raw); } catch (e) { return []; } if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && by[x.k] && (x.sd === 'b' || x.sd === 's') && num(x.e) && num(x.st) && +x.e > 0 && +x.st > 0 && (x.sd === 'b' ? +x.st < +x.e : +x.st > +x.e); })
      .map(function (x) { return { id: String(x.id || x.k + x.at), k: x.k, sd: x.sd, e: +x.e, st: +x.st, t: num(x.t) && +x.t > 0 ? +x.t : null, u: num(x.u) ? +x.u : null, at: num(x.at) ? +x.at : 0, f: x.f === 1 ? 1 : 0, ft: num(x.ft) ? +x.ft : 0, s: x.s === 'stop' || x.s === 'target' ? x.s : null, c: num(x.c) && +x.c > 0 ? +x.c : Math.floor((num(x.at) ? +x.at : 0) / 1000) }; }).slice(0, 20);
  }
  // an idea starts when price reaches its entry (23 Dec 2026): a buy at 4,300 saved with gold at 4,400 showed its target reached at once. `f` = the entry was reached,
  // `ft` that candle, `s` how it ended, `c` read up to here (seconds). In the candle that reached the entry the stop counts and the target does not: the order inside it is not known.
  function ideaWalk(i, candles) {
    var long = i.sd === 'b', prev = null;
    for (var n = 0; n < (candles || []).length && !i.s; n++) {
      var b = candles[n]; if (b.time < i.c) { prev = b.close; continue; }
      if (i.f !== 1) { var lo = prev == null ? b.low : Math.min(b.low, prev), hi = prev == null ? b.high : Math.max(b.high, prev); if (lo <= i.e && i.e <= hi) { i.f = 1; i.ft = b.time; } }
      if (i.f === 1) { if (long ? b.low <= i.st : b.high >= i.st) i.s = 'stop'; else if (i.t != null && b.time > i.ft && (long ? b.high >= i.t : b.low <= i.t)) i.s = 'target'; }
      prev = b.close;
    }
    return i;
  }
  function ideaRead(gap) { return gap < 40 * 86400 ? alertRead(gap) : ['1d', Math.min(1000, Math.ceil(gap / 86400) + 3)]; }
  function ideaPoll() {
    var now = Math.floor(Date.now() / 1000), ks = {}; IDEAS.forEach(function (i) { if (!i.s && BY[i.k]) ks[i.k] = Math.min(ks[i.k] || now, i.c || now); });
    Object.keys(ks).forEach(function (k) {
      var how = ideaRead(now - ks[k]);
      bars(k, how[0], how[1]).then(function (b) {
        var z = b && b[b.length - 1]; if (!z) return;
        IDEAS.forEach(function (i) { if (i.k === k && !i.s) { ideaWalk(i, b); i.c = Math.max(i.c, Math.min(now, z.time)); } }); ideaSave(); if (MONS.on) { drawIdeas(); drawBrief(); }
      }).catch(function () {});
    });
  }
  function ideaStatus(i, last, closes) {
    var long = i.sd === 'b', d = Math.abs(i.e - i.st), pnl = function (p) { return (long ? p - i.e : i.e - p) / d; };
    var beyondStop = function (p) { return long ? p <= i.st : p >= i.st; }, beyondTgt = function (p) { return i.t != null && (long ? p >= i.t : p <= i.t); };
    // each finished day is [high, low], the latest price a number; a day that reached both counts as the stop, since the order inside it is not known
    if (i.f === 0 && !i.s) return { state: 'wait', r: null, tR: i.t != null ? Math.abs(i.t - i.e) / d : null, risk: i.u != null ? i.u * d : null };
    var seq = i.s ? [] : (closes || []).concat(num(last) ? [last] : []), state = i.s || 'open';
    for (var n = 0; n < seq.length; n++) { var x = seq[n], hi = Array.isArray(x) ? x[0] : x, lo = Array.isArray(x) ? x[1] : x; if (beyondStop(long ? lo : hi)) { state = 'stop'; break; } if (beyondTgt(long ? hi : lo)) { state = 'target'; break; } }
    var r = state === 'stop' ? -1 : state === 'target' ? pnl(i.t) : num(last) ? pnl(last) : null;
    return { state: state, r: r, tR: i.t != null ? Math.abs(i.t - i.e) / d : null, risk: i.u != null ? i.u * d : null };
  }
  var IDEAS = [];
  function ideaSave() { try { localStorage.setItem('mkIdeas', JSON.stringify(IDEAS)); } catch (e) {} }
  function drawIdeas() {
    var box = $('mon-id'); if (!box) return; var now = Math.floor(Date.now() / 86400000);
    if (!IDEAS.length) { box.hidden = false; $('mon-id-b').innerHTML = '<p class="sub">No ideas yet. In a market\u2019s Risk planner, enter an entry, a stop and a target and press \u201cSave as an idea\u201d: it is followed here in R (1 R = the loss at the stop).</p>'; return; }
    box.hidden = false;
    $('mon-id-b').innerHTML = '<div class="mon-wrap"><table class="mon id"><thead><tr><th scope="col">Idea</th><th scope="col">Entry</th><th scope="col">Stop</th><th scope="col">Target</th><th scope="col">Last</th><th scope="col">Now</th><th scope="col"></th></tr></thead><tbody>' + IDEAS.map(function (i) {
      var m = BY[i.k], row = MONS.rows[i.k], last = i.k === S.k && S.last != null ? S.last : row && num(row.last) ? row.last : null;
      var st = ideaStatus(i, last), word = st.state === 'wait' ? 'Waiting for the entry' : st.state === 'stop' ? 'Stop reached' : st.state === 'target' ? 'Target reached' : 'Open', r = st.r;
      return '<tr class="m" data-k="' + i.k + '"><td class="nm"><b>' + esc(m.name) + '</b><span>' + (i.sd === 'b' ? 'buy' : 'sell') + (i.u != null ? ', ' + i.u.toLocaleString('en-GB', { maximumFractionDigits: 2 }) + ' units' : '') + '</span></td><td>' + fmt(i.e, m.dec) + '</td><td>' + fmt(i.st, m.dec) + '</td><td>' + (i.t != null ? fmt(i.t, m.dec) + (st.tR != null ? ' <small>(' + st.tR.toFixed(1) + ' R)</small>' : '') : '\u2014') + '</td><td>' + (last != null ? fmt(last, m.dec) : '\u2014') + '</td><td class="' + (r == null ? '' : r > 0.005 ? 'up' : r < -0.005 ? 'down' : 'flat') + '"><b>' + (r == null ? '\u2014' : (r > 0 ? '+' : r < 0 ? '\u2212' : '') + Math.abs(r).toFixed(2) + ' R') + '</b> <small>' + word + '</small></td><td><button type="button" class="id-x" data-id="' + esc(i.id) + '" aria-label="Remove this idea">\u2715</button></td></tr>'; }).join('') + '</tbody></table></div><p class="sub">An idea starts when price reaches its entry, then its stop and target are read from the candles since you saved it. A candle that reached both counts as the stop. A planning log on paper and demo accounts, never an order.</p>';
  }
  function initIdeas() {
    try { IDEAS = ideaParse(localStorage.getItem('mkIdeas'), BY); } catch (e) { IDEAS = []; }
    if (IDEAS.length) ideaPoll(); setInterval(function () { if (!document.hidden && IDEAS.length) ideaPoll(); }, 60000);
    var b = $('mon-id-b'); if (b) b.addEventListener('click', function (e) { var x = e.target.closest && e.target.closest('button[data-id]'); if (x) { IDEAS = IDEAS.filter(function (i) { return i.id !== x.dataset.id; }); ideaSave(); drawIdeas(); return; } var tr = e.target.closest && e.target.closest('tr.m'); if (tr) choose(tr.dataset.k, true); });
    var out = $('rk-out'); if (out) out.addEventListener('click', function (e) {
      var sv = e.target.closest && e.target.closest('#rk-save'); if (!sv || !RK.last) return;
      if (IDEAS.length >= 20) { sv.textContent = 'You can keep up to 20 ideas'; return; }
      var L = RK.last; IDEAS.push({ id: L.k + Date.now(), k: L.k, sd: L.long ? 'b' : 's', e: L.e, st: L.st, t: L.t, u: L.u, at: Date.now(), f: L.now ? 1 : 0, ft: 0, s: null, c: Math.floor(Date.now() / 1000) }); ideaSave(); sv.textContent = 'Saved: see it on the Monitor'; sv.disabled = true; if (MONS.on) drawIdeas();
    });
  }
  // ---- today's brief (13 Dec 2026, owner: features that help decisions): the top of the monitor says in four lines what to know before anything else: the mood of the markets, the next
  // high-impact releases of any currency, the three things that stand out most, and where your saved ideas and alerts stand. `briefEvents` is pure; the rest reuses the cards below it.
  function briefEvents(cal, now, n) {
    var L = (cal || []).filter(function (e) { return e && num(+e.at) && +e.at > now && +e.at <= now + 86400 && String(e.impact).toLowerCase() === 'high'; }).sort(function (a, b) { return +a.at - +b.at; }), out = [], seen = {};
    L.forEach(function (e) { var k = e.at + '|' + e.country, o = seen[k]; if (o) { o.more++; return; } o = seen[k] = { t: +e.at, ccy: e.country === 'ALL' ? '' : e.country, title: String(e.title), more: 0 }; out.push(o); });
    out.sort(function (a, b) { return a.t - b.t || (b.ccy === 'USD') - (a.ccy === 'USD'); });   // the same minute: the US release first
    return out.slice(0, n || 3);
  }
  function drawBrief() {
    var box = $('mon-br'); if (!box) return; var c = S.cdat, now = Date.now() / 1000, L = [];
    var rg = c && c.kd && c.kd.series ? regimeRead(c.kd.series) : null;
    if (rg) L.push('<li><b>Mood: ' + esc(rg.word) + '.</b> ' + esc(rg.line) + '</li>');
    var ev = calOf(c) ? briefEvents(calOf(c), now, 3) : null;
    if (ev) L.push('<li><b>Next 24 hours:</b> ' + (ev.length ? ev.map(function (e) { return esc((e.ccy ? e.ccy + ' ' : '') + e.title) + (e.more ? ' and ' + e.more + ' more' : '') + ' in ' + inTxt(e.t - now); }).join('; ') + '.' : 'no high-impact release is scheduled.') + '</li>');
    else if (c) L.push('<li><b>Next 24 hours:</b> the calendar could not be read just now.</li>');
    var got = Object.keys(MONS.rows).length, so = got >= MK.length ? standOut(MONS.rows, MK).slice(0, 3) : null;
    if (so) L.push('<li><b>Stands out:</b> ' + (so.length ? so.map(function (x) { return esc(x.text.replace(/\.$/, '')); }).join('; ') + '.' : 'nothing unusual today.') + '</li>');
    else L.push('<li><b>Stands out:</b> scanning ' + got + ' of ' + MK.length + ' markets\u2026</li>');
    var open = 0, wait = 0, hit = 0; IDEAS.forEach(function (i) { var row = MONS.rows[i.k], last = i.k === S.k && S.last != null ? S.last : row && num(row.last) ? row.last : null, st = ideaStatus(i, last); if (st.state === 'open') open++; else if (st.state === 'wait') wait++; else hit++; });
    L.push('<li><b>Yours:</b> ' + (IDEAS.length ? open + ' trade idea' + (open === 1 ? '' : 's') + ' open' + (wait ? ', ' + wait + ' waiting for the entry' : '') + (hit ? ', ' + hit + ' at its stop or target' : '') : 'no trade ideas saved') + '; ' + (ALERTS.length ? ALERTS.length + ' price alert' + (ALERTS.length === 1 ? '' : 's') + ' set' : 'no price alerts') + '; ' + (WATCH.length ? WATCH.length + ' market' + (WATCH.length === 1 ? '' : 's') + ' on your watchlist' : 'no watchlist yet') + '.</li>');
    box.hidden = false; box.innerHTML = '<h3 class="br-h">Today in four lines</h3><ul class="br">' + L.join('') + '</ul>';
  }
  function monDraw() { if (MONS.raf) return; MONS.raf = requestAnimationFrame(function () { MONS.raf = 0; drawMonitor(); }); }
  function loadMonitor(retry) {
    if (MONS.busy || (MONS.started && !retry)) return;
    var keys=(retry || MK.map(function (m) { return m.k; })).filter(function(k){return BY[k];}), idx=0, active=0, now=Date.now()/1000;
    if (!keys.length) return;
    MONS.started = true; MONS.busy = true;
    if (retry) keys.forEach(function (k) { delete MONS.rows[k]; delete MONS.ser[k]; });
    function pump() {
      while (active < 5 && idx < keys.length) (function (k) {
        active++;
        bars(k, '1d', MON_N).then(function (b) { var D=monClosed(b,now); return isCry(k) ? D : days(D); })
          .then(function (D) {
            var row=monStats(D);
            MONS.rows[k] = row || {err:true};
            MONS.ser[k] = row ? D.slice(-260).filter(function(b){return Number.isFinite(b.close)&&b.close>0;}).map(function (b) { return [Math.floor(b.time/86400),b.close,Number.isFinite(b.high)?b.high:b.close,Number.isFinite(b.low)?b.low:b.close]; }) : [];
          }).catch(function () { if (MONS.rows[k] && !MONS.rows[k].err) return; MONS.rows[k]={err:true}; MONS.ser[k]=[]; })
          .then(function () { active--; if (!active && idx===keys.length) MONS.busy=false; monDraw(); pump(); });
      })(keys[idx++]);
    }
    drawMonitor(); pump();
  }
  // ---- the panels (12 Dec 2026, step 9 of the road to a terminal): four panels side by side, each on a market of its own choosing (a terminal's workspace). A panel
  // shows the price, the changes, a 120-day line, the 52-week range, the trend, the latest headline and the next release of the market's currency. The choice is kept in the
  // browser (`mkPanels`). `panelDefaults` and `panelLine` are pure.
  function panelDefaults(saved, cur, by) {
    var out = [], add = function (k) { if (typeof k === 'string' && by[k] && out.indexOf(k) < 0 && out.length < 4) out.push(k); };
    (Array.isArray(saved) ? saved : []).forEach(add);
    [cur, 'xau', 'eur', 'nas100', 'btc', 'jpy', 'bco', 'spx500'].forEach(add);
    return out;
  }
  function panelLine(closes, w, h) {
    var v = (closes || []).slice(-120); if (v.length < 3) return '';
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), up = v[v.length - 1] >= v[0];
    var pts = v.map(function (x, i) { return (i / (v.length - 1) * w).toFixed(1) + ',' + ((h - 1) - (x - mn) / (mx - mn || 1) * (h - 2)).toFixed(1); });
    return '<svg class="pl" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="M' + pts.join('L') + '" style="stroke:var(--' + (up ? 'up' : 'down') + ')"/></svg>';
  }
  var PAN = { on: false, keys: [], rows: {} };
  function panelLoad(k, again) {
    if (PAN.rows[k] && !again) return; if (!PAN.rows[k]) PAN.rows[k] = { wait: true };
    bars(k, '1d', MON_N).then(function (b) { var D=monClosed(b,Date.now()/1000); return isCry(k) ? D : days(D); }).then(function (D) { PAN.rows[k] = { st: monStats(D), line: (D || []).map(function (x) { return x.close; }) }; }).catch(function () { if (!(PAN.rows[k] && PAN.rows[k].st)) PAN.rows[k] = { err: true }; }).then(function () { if (PAN.on) drawPanels(); });
  }
  function drawPanels() {
    var box = $('pan-b'); if (!box) return; var c = S.cdat;
    box.innerHTML = PAN.keys.map(function (k, i) {
      var m = BY[k], r = PAN.rows[k] || {}, st = r.st, head = '';
      var opts = MK.map(function (x) { return '<option value="' + x.k + '"' + (x.k === k ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      var news = c && c.news && c.news.markets && c.news.markets[k] && c.news.markets[k][0];
      var ev = null, now = Date.now() / 1000, cc = m.legs && m.legs[0];
      if (c && c.cache && c.cache.cal && cc) c.cache.cal.forEach(function (e) { if (e.country === cc && String(e.impact).toLowerCase() === 'high' && +e.at > now && (!ev || +e.at < +ev.at)) ev = e; });
      var body = r.err || (r.st === null && !r.wait) ? '<p class="sub">No candles for this market just now.</p>' : !st ? '<p class="sub skel" style="height:90px"></p>' :
        '<div class="pn-px"><b class="num">' + fmt(st.last, m.dec) + '</b><span class="chg ' + cls(st.d1) + '">' + pc(st.d1, 2) + '</span></div>' + panelLine(r.line, 240, 60) +
        '<div class="pn-st">' + [['1W', st.w1], ['1M', st.m1], ['3M', st.m3], ['YTD', st.ytd]].map(function (x) { return '<span><small>' + x[0] + '</small><b class="' + cls(x[1]) + '">' + pc(x[1], 1) + '</b></span>'; }).join('') + '</div>' +
        '<p class="pn-r">' + (num(st.pos) ? '52-week range: ' + Math.round(st.pos * 100) + '% of the way up' : '') + (st.trend ? (num(st.pos) ? ' \u00b7 trend ' : 'Trend ') + (st.trend > 0 ? 'up' : 'down') : '') + '</p>' +
        (news ? '<p class="pn-n">' + (/^https?:\/\//.test(news.link || '') ? '<a href="' + esc(news.link) + '" target="_blank" rel="noopener noreferrer">' + esc(news.title) + '</a>' : esc(news.title)) + '</p>' : '') +
        (ev ? '<p class="pn-e">Next: ' + esc(cc) + ' ' + esc(ev.title) + ', ' + esc(when(+ev.at)) + '</p>' : '');
      return '<section class="pn card glass" aria-label="Panel ' + (i + 1) + '"><div class="pn-h"><select data-i="' + i + '" aria-label="Market for panel ' + (i + 1) + '">' + opts + '</select><button type="button" data-open="' + k + '">Open</button></div>' + body + '</section>';
    }).join('');
  }
  function setPanels(on) {
    var g = $('mk-grid'), mn = $('mk-mon'), pn = $('mk-pan'); if (!g || !mn || !pn) return;
    PAN.on = !!on; if (on) { MONS.on = false; mn.style.display = 'none'; mn.hidden = true; g.style.display = 'none'; pn.hidden = false;
      $('mode-one').setAttribute('aria-pressed', 'false'); $('mode-mon').setAttribute('aria-pressed', 'false');
      var saved = null; try { saved = JSON.parse(localStorage.getItem('mkPanels')); } catch (e) {}
      PAN.keys = panelDefaults(PAN.keys.length ? PAN.keys : saved, S.k, BY); PAN.keys.forEach(panelLoad); drawPanels(); }
    else pn.hidden = true;
    $('mode-pan').setAttribute('aria-pressed', on ? 'true' : 'false');
    var u = new URL(location.href); if (on) u.searchParams.set('view', 'panels'); else if (u.searchParams.get('view') === 'panels') u.searchParams.delete('view'); history.replaceState(null, '', u.pathname + u.search);
  }
  function initPanels() {
    var b = $('mode-pan'), box = $('pan-b'); if (!b || !box) return;
    b.addEventListener('click', function () { setPanels(true); });
    box.addEventListener('change', function (e) { var sel = e.target.closest && e.target.closest('select[data-i]'); if (!sel || !BY[sel.value]) return; PAN.keys[+sel.dataset.i] = sel.value; try { localStorage.setItem('mkPanels', JSON.stringify(PAN.keys)); } catch (x) {} panelLoad(sel.value); drawPanels(); });
    box.addEventListener('click', function (e) { var o = e.target.closest && e.target.closest('button[data-open]'); if (o) choose(o.dataset.open, true); });
    if (new URLSearchParams(location.search).get('view') === 'panels') setPanels(true);
  }
  function setMode(on) {
    MONS.on = !!on; var g = $('mk-grid'), mn = $('mk-mon'); if (!g || !mn) return;
    if (PAN.on) { PAN.on = false; if ($('mk-pan')) $('mk-pan').hidden = true; if ($('mode-pan')) $('mode-pan').setAttribute('aria-pressed', 'false'); }
    g.style.display = on ? 'none' : ''; mn.style.display = on ? '' : 'none'; mn.hidden = !on;
    $('mode-one').setAttribute('aria-pressed', on ? 'false' : 'true'); $('mode-mon').setAttribute('aria-pressed', on ? 'true' : 'false');
    var u = new URL(location.href); if (on) u.searchParams.set('view', 'monitor'); else u.searchParams.delete('view'); history.replaceState(null, '', u.pathname + u.search);
    if (on) { loadMonitor(); drawMonitor(); drawCal(); drawRates(); drawUs(); drawTopNews(); drawRegime(); drawIdeas(); drawBrief(); }
  }
  function initMonitor() {
    var one = $('mode-one'), mon = $('mode-mon'); if (!one || !mon) return;
    one.addEventListener('click', function () { setMode(false); }); mon.addEventListener('click', function () { setMode(true); });
    var head = $('mon-h'), body = $('mon-b');
    $('mon-group').addEventListener('change', function () { MONS.group = this.value; drawMonitor(); });
    $('mon-query').addEventListener('input', function () { MONS.query = this.value; drawMonitor(); });
    $('mon-reset').addEventListener('click', function () {
      MONS.group=''; MONS.query=''; MONS.sort=null; MONS.dir=1; MONS.wl=false;
      $('mon-group').value=''; $('mon-query').value='';
      $('mon-f').querySelectorAll('button[data-w]').forEach(function (b) { b.setAttribute('aria-pressed',String(b.dataset.w==='0')); });
      drawMonitor();
    });
    $('mon-retry').addEventListener('click', function () {
      loadMonitor(visibleMon().filter(function (m) { return MONS.rows[m.k]?.err; }).map(function (m) { return m.k; }));
    });
    var save = function (text, type, name) { var href = URL.createObjectURL(new Blob([text], { type: type })), link = document.createElement('a'); link.href = href; link.download = name; document.body.append(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(href); }, 4000); };
    $('mon-csv').addEventListener('click', function () { if (!this.disabled) save(monCSV(visibleMon(), MONS.rows), 'text/csv;charset=utf-8', 'aureumdesk-market-monitor.csv'); });
    $('mon-json').addEventListener('click', function () { if (!this.disabled) save(monJSON(visibleMon(), MONS.rows, new Date().toISOString()), 'application/json', 'aureumdesk-market-monitor.json'); });
    $('mon-copy').addEventListener('click', function () {
      if (this.disabled) return; var b = this, say = function (t) { b.textContent = t; clearTimeout(b.t); b.t = setTimeout(function () { b.textContent = 'Copy for a spreadsheet'; }, 2500); };
      try { navigator.clipboard.writeText(monTSV(visibleMon(), MONS.rows)).then(function () { say('Copied: paste it in a sheet'); }, function () { say('Copy was refused: use the CSV'); }); } catch (e) { say('Copy was refused: use the CSV'); }
    });
    head.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-s]'); if (!b) return; var k = b.dataset.s, d0 = k === 'name' ? 1 : -1; if (MONS.sort !== k) { MONS.sort = k; MONS.dir = d0; } else if (MONS.dir === d0) MONS.dir = -d0; else { MONS.sort = null; MONS.dir = 1; } drawMonitor(); head.querySelector('button[data-s="'+k+'"]')?.focus({preventScroll:true}); });
    var rt = $('mon-rt-b'); if (rt) rt.addEventListener('click', function (e) { var tr = e.target.closest && e.target.closest('tr.m'); if (tr) choose(tr.dataset.k, true); });
    var nw = $('mon-nw-b'); if (nw) nw.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-k]'); if (b && BY[b.dataset.k]) choose(b.dataset.k, true); });
    var cf = $('mon-cal-f'); if (cf) cf.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-h]'); if (b) { MONS.calHi = b.dataset.h === '1'; drawCal(); } });
    var so = $('mon-so'); if (so) so.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-k]'); if (b && BY[b.dataset.k]) choose(b.dataset.k, true); });
    var mv = $('mon-mv'); if (mv) mv.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-k]'); if (b) choose(b.dataset.k, true); });
    var open = function (tr) { if (tr && tr.dataset.k) { choose(tr.dataset.k, true); } };
    body.addEventListener('click', function (e) { open(e.target.closest && e.target.closest('tr.m')); });
    body.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var tr = e.target.closest && e.target.closest('tr.m'); if (tr) { e.preventDefault(); open(tr); } } });
    if (new URLSearchParams(location.search).get('view') === 'monitor') setMode(true);
    initPanels();
  }
  // ---- the command bar (12 Dec 2026, owner: "like a Bloomberg terminal"): "/" or Ctrl+K opens a box; type a market ("gold", "eurusd", "btc"), a
  // view ("monitor", "news", "levels") or a place ("pro", "macro") and Enter goes there. Pure matching in `cmdFind`, so a test can run it.
  var CMD_ALIAS = { oil: 'wtico', crude: 'wtico', wti: 'wtico', brent: 'bco', gas: 'natgas', ng: 'natgas', nq: 'nas100', nasdaq: 'nas100', es: 'spx500', sp500: 'spx500', spx: 'spx500', spy: 'spx500',
    dow: 'us30', dj: 'us30', russell: 'us2000', dax: 'de40', ftse: 'uk100', cac: 'fr40', nikkei: 'jp225', hsi: 'hk33', cable: 'gbp', fiber: 'eur', loonie: 'cad', kiwi: 'nzd', aussie: 'aud',
    swissy: 'chf', dollar: 'usd', buck: 'usd', yen: 'jpy', euro: 'eur', pound: 'gbp', sterling: 'gbp', bitcoin: 'btc', ether: 'eth', ethereum: 'eth', xbt: 'btc', cu: 'xcu', peso: 'mxn', rand: 'zar', lira: 'try' };
  var CMD_VIEWS = [
    { w: ['calendar', 'cal', 'eco', 'economic', 'releases', 'events'], kind: 'mode', focus: 'mon-cal', label: 'Economic calendar', sub: 'Every currency\u2019s releases, on the monitor' },
    { w: ['regime', 'risk', 'vix', 'stress', 'fear', 'credit', 'spreads'], kind: 'mode', focus: 'mon-rg', label: 'Market regime', sub: 'Calm or stressed: fear, credit, dollar, real yields' },
    { w: ['scan', 'scanner', 'standout', 'unusual', 'signals', 'alerts'], kind: 'mode', focus: 'mon-so', label: 'What stands out', sub: 'Outsized moves, 52-week extremes, busy markets, trend flips' },
    { w: ['ideas', 'trades', 'blotter', 'journal', 'positions', 'pnl'], kind: 'mode', focus: 'mon-id', label: 'My trade ideas', sub: 'Saved plans followed in R against the stop and target' },
    { w: ['brief', 'today', 'summary', 'morning', 'briefing'], kind: 'mode', focus: 'mon-br', label: 'Today in four lines', sub: 'Mood, next releases, what stands out, your ideas' },
    { w: ['rates', 'yields', 'policy', 'inflation', 'bonds'], kind: 'mode', focus: 'mon-rt', label: 'Rates and inflation', sub: 'Policy rates, yields and real rates of every currency' },
    { w: ['fed', 'treas', 'curve', 'yieldcurve', 'treasury', 'econ', 'economy', 'useconomy', 'cpi', 'pce', 'payrolls', 'nfp', 'gdp', 'unemployment'], kind: 'mode', focus: 'mon-us', label: 'US economy and yield curve', sub: 'The Fed, inflation, jobs, growth and Treasury yields' },
    { w: ['heat', 'heatmap', 'fx', 'fxmatrix', 'matrix', 'crossrates', 'crosses'], kind: 'mode', focus: 'mon-fx', label: 'Currency heatmap', sub: 'Every major against every other, strongest first' },
    { w: ['export', 'download', 'csv', 'json', 'excel', 'sheets'], kind: 'mode', focus: 'mon-x', label: 'Export the monitor', sub: 'CSV, JSON, or copy for a spreadsheet' },
    { w: ['panels', 'workspace', 'multi', 'split', 'four'], kind: 'panels', label: 'Panels', sub: 'Four markets side by side' },
    { w: ['watchlist', 'watch', 'favourites', 'favorites', 'mine'], kind: 'mode', wl: true, label: 'My watchlist', sub: 'The monitor with only the markets you starred' },
    { w: ['wire', 'topnews', 'top', 'stories'], kind: 'mode', focus: 'mon-nw', label: 'Top news', sub: 'The biggest stories across every market' },
    { w: ['monitor', 'mon', 'all', 'table'], kind: 'mode', label: 'Monitor', sub: 'Every market in one table' },
    { w: ['one', 'single', 'market'], kind: 'one', label: 'One market', sub: 'Back to a single market' },
    { w: ['overview', 'ov', 'numbers', 'crucial', 'chart', 'plan'], kind: 'tab', tab: 'ov', label: 'Overview', sub: 'Crucial numbers, chart, plan, the council’s read' },
    { w: ['fundamentals', 'fu', 'fundamental', 'country', 'drivers', 'backdrop', 'positioning', 'cot'], kind: 'tab', tab: 'fu', label: 'Fundamentals', sub: 'Country numbers, drivers, backdrop, positioning' },
    { w: ['technicals', 'te', 'technical', 'levels', 'strength', 'indicators', 'history', 'performance'], kind: 'tab', tab: 'te', label: 'Technicals', sub: 'Strength, performance, indicators, levels, history' },
    { w: ['news', 'nw', 'headlines', 'options', 'volatility', 'vol', 'correlations'], kind: 'tab', tab: 'nw', label: 'News', sub: 'Headlines, options, correlations' },
    { w: ['pro', 'charts', 'charting'], kind: 'link', href: '/pro', label: 'X Charts', sub: 'The full charts' },
    { w: ['macro', 'macrodesk', 'veteran'], kind: 'link', href: '/macro-desk', label: 'Macro desk', sub: 'Event playbook, briefing, calls' },
    { w: ['desk', 'home'], kind: 'link', href: '/', label: 'The Desk', sub: 'Home' }
  ];
  function cmdFind(q, markets, byKey) {
    var n = String(q || '').trim().toLowerCase().replace(/[^a-z0-9& ]/g, ' ').replace(/\s+/g, ' ').trim(), out = [];
    if (!n) return CMD_VIEWS.slice(0, 6).map(function (v) { return { kind: v.kind, tab: v.tab, href: v.href, focus: v.focus, wl: v.wl, label: v.label, sub: v.sub, score: 0 }; });
    var nn = n.replace(/ /g, '');
    CMD_VIEWS.forEach(function (v) {
      var sc = 0; v.w.forEach(function (w) { if (w === nn) sc = Math.max(sc, 96); else if (w.indexOf(nn) === 0 && nn.length >= 2) sc = Math.max(sc, 78); });
      if (sc) out.push({ kind: v.kind, tab: v.tab, href: v.href, focus: v.focus, wl: v.wl, label: v.label, sub: v.sub, score: sc });
    });
    var al = CMD_ALIAS[nn], lg = legacy(nn);
    markets.forEach(function (m) {
      var name = m.name.toLowerCase(), sc = 0;
      if (al === m.k) sc = 100; else if (lg === m.k) sc = 95; else if (m.k === nn || (m.tag || '').toLowerCase() === nn) sc = 92;
      else if (name === n) sc = 90; else if (name.indexOf(n) === 0) sc = 80; else if (name.split(' ').some(function (w) { return w.indexOf(n) === 0; })) sc = 70;
      else if (n.length >= 3 && (name.indexOf(n) >= 0 || m.desc.toLowerCase().indexOf(n) >= 0)) sc = 40;
      if (sc) out.push({ kind: 'market', k: m.k, label: m.name, sub: (m.tag || '') + ' · ' + m.grp, score: sc });
    });
    return out.sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
  }
  var CMD = { open: false, items: [], i: 0, from: null };
  function cmdDraw() {
    var ul = $('cmd-l'), q = $('cmd-q'); if (!ul) return;
    CMD.items = cmdFind(q.value, MK, BY); if (CMD.i >= CMD.items.length) CMD.i = 0;
    ul.innerHTML = CMD.items.length ? CMD.items.map(function (it, i) {
      return '<li role="option" id="cmd-o' + i + '" data-i="' + i + '" aria-selected="' + (i === CMD.i ? 'true' : 'false') + '"><span class="cmd-t">' + esc(it.label) + '</span><span class="cmd-s">' + esc(it.sub) + '</span><span class="cmd-k" aria-hidden="true">' + (it.kind === 'market' ? 'market' : it.kind === 'link' ? 'page' : 'view') + '</span></li>';
    }).join('') : '<li class="cmd-none" role="presentation">Nothing matches “' + esc(q.value.trim()) + '”. Try a market (gold, eurusd, btc) or a view (monitor, news, levels).</li>';
    q.setAttribute('aria-activedescendant', CMD.items.length ? 'cmd-o' + CMD.i : '');
    var a = $('cmd-o' + CMD.i); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
  }
  function cmdClose() { var b = $('cmd'); if (!b || !CMD.open) return; CMD.open = false; b.hidden = true; $('cmd-q').setAttribute('aria-expanded', 'false'); if (CMD.from && CMD.from.focus) try { CMD.from.focus(); } catch (e) {} }
  function cmdRun(it) {
    if (!it) return; cmdClose();
    if (it.kind === 'market') { choose(it.k, true); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (it.kind === 'mode') { setMode(true); if (it.wl != null || !it.focus) setWatchOnly(!!it.wl); if (it.focus && $(it.focus) && $(it.focus).scrollIntoView) $(it.focus).scrollIntoView({ block: 'start' }); }
    else if (it.kind === 'one') setMode(false);
    else if (it.kind === 'panels') setPanels(true);
    else if (it.kind === 'tab') { if (MONS.on) setMode(false); setTab(it.tab, true); var bar = $('mk-tabs'); if (bar && bar.scrollIntoView) bar.scrollIntoView({ block: 'start' }); }
    else if (it.kind === 'link') location.href = it.href;
  }
  function cmdOpen() {
    var b = $('cmd'); if (!b) return; CMD.from = document.activeElement; CMD.open = true; CMD.i = 0; b.hidden = false;
    var q = $('cmd-q'); q.value = ''; q.setAttribute('aria-expanded', 'true'); cmdDraw(); q.focus();
  }
  function initCmd() {
    var b = $('cmd'); if (!b) return;
    var q = $('cmd-q'), ul = $('cmd-l'), op = $('cmd-open');
    if (op) op.addEventListener('click', cmdOpen);
    document.addEventListener('keydown', function (e) {
      var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (!CMD.open && ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')))) { e.preventDefault(); cmdOpen(); }
    });
    b.addEventListener('mousedown', function (e) { if (e.target === b) { e.preventDefault(); cmdClose(); } });
    q.addEventListener('input', function () { CMD.i = 0; cmdDraw(); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); cmdClose(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (CMD.items.length) { CMD.i = (CMD.i + 1) % CMD.items.length; cmdDraw(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (CMD.items.length) { CMD.i = (CMD.i + CMD.items.length - 1) % CMD.items.length; cmdDraw(); } }
      else if (e.key === 'Enter') { e.preventDefault(); cmdRun(CMD.items[CMD.i]); }
      else if (e.key === 'Tab') { e.preventDefault(); }
    });
    ul.addEventListener('mousemove', function (e) { var li = e.target.closest && e.target.closest('li[data-i]'); if (li && +li.dataset.i !== CMD.i) { CMD.i = +li.dataset.i; [].forEach.call(ul.children, function (c) { c.setAttribute('aria-selected', c === li ? 'true' : 'false'); }); } });
    ul.addEventListener('click', function (e) { var li = e.target.closest && e.target.closest('li[data-i]'); if (li) cmdRun(CMD.items[+li.dataset.i]); });
  }
  function segs(id, key, cb) {
    $(id).addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      [].forEach.call($(id).querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      cb(b.dataset[key]);
    });
  }
  function start() {
    renderList('');
    $('list').addEventListener('click', function (e) { var b = e.target.closest('.mk'); if (b) choose(b.dataset.k, true); });
    $('q').addEventListener('input', function () { renderList(this.value); if (this.value) { $('side').classList.add('open'); $('picker').setAttribute('aria-expanded', 'true'); } });
    $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = $('list').querySelector('.mk'); if (b) { choose(b.dataset.k, true); this.value = ''; renderList(''); } } });
    $('picker').addEventListener('click', function () { var o = $('side').classList.toggle('open'); this.setAttribute('aria-expanded', String(o)); });
    segs('tf', 'tf', function (v) { S.tf = v; loadChart(); });
    [].forEach.call($('hz').querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.h === S.hz)); });
    initWatch(); initFx();
    initTabs();
    initMonitor();
    initCmd();
    segs('hz', 'h', function (v) { S.hz = v; try { localStorage.setItem('mkHz', v); } catch (e) {} drawReading(); drawPlan(); drawCheck(); });
    [].forEach.call($('sp').querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.n === S.sp)); });
    segs('sp', 'n', function (v) { S.sp = v; try { localStorage.setItem('mkSp', v); } catch (e) {} drawStrength(); });
    $('st').addEventListener('click', function (e) { var a = e.target.closest('a[data-k]'); if (a && BY[a.dataset.k]) { e.preventDefault(); choose(a.dataset.k, true); scrollTo({ top: 0, behavior: 'smooth' }); } });
    $('cr').addEventListener('click', function (e) { var a = e.target.closest('a[data-k]'); if (a && BY[a.dataset.k]) { e.preventDefault(); choose(a.dataset.k, true); scrollTo({ top: 0, behavior: 'smooth' }); } });
    window.addEventListener('popstate', function () { var k = legacy(new URLSearchParams(location.search).get('s')); if (k && k !== S.k) choose(k, false); });
    var k = legacy(new URLSearchParams(location.search).get('s')); if (!k) { try { k = legacy(localStorage.getItem('mkLast')); } catch (e) { k = null; } }
    choose(k || 'eur', false);
    loadStrength();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
