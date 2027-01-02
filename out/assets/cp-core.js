/* X Charts, the pure part (1 Dec 2026, owner: "Do a separate app that is only charts like tradingview but better").
   No DOM here: the market list, the timeframes, the quick-type parsers, the indicator maths, Heikin-Ashi, the session of a
   moment, the day-range statistic and the saved layout's check. window.CPC on the page, module.exports for the tests.
   Display only: nothing here places, changes or refuses an order. */
(function () {
  'use strict';
  // [key, decimals, group]: the candle service's own list (api/_oanda.js LIST; tests/charts-pro.test.mjs compares them)
  // Futures (nq and gc first; the rest 25 Dec 2026, owner: "add the other futures like mnq mgc es etc"). A micro trades at the price of its big
  // contract, so it reads the big contract's candles (of): key: [label, name, decimals, dollars a full point, smallest step, of]
  const FUT = {
    nq: ['NQ', 'Nasdaq 100 E-mini', 2, 20, 0.25], mnq: ['MNQ', 'Micro Nasdaq 100', 2, 2, 0.25, 'nq'], es: ['ES', 'S&P 500 E-mini', 2, 50, 0.25], mes: ['MES', 'Micro S&P 500', 2, 5, 0.25, 'es'],
    ym: ['YM', 'Dow Jones E-mini', 0, 5, 1], mym: ['MYM', 'Micro Dow Jones', 0, 0.5, 1, 'ym'], rty: ['RTY', 'Russell 2000 E-mini', 1, 50, 0.1], m2k: ['M2K', 'Micro Russell 2000', 1, 5, 0.1, 'rty'],
    gc: ['GC', 'Gold', 1, 100, 0.1], mgc: ['MGC', 'Micro gold', 1, 10, 0.1, 'gc'], si: ['SI', 'Silver', 3, 5000, 0.005], sil: ['SIL', 'Micro silver', 3, 1000, 0.005, 'si'], hg: ['HG', 'Copper', 4, 25000, 0.0005], mhg: ['MHG', 'Micro copper', 4, 2500, 0.0005, 'hg'],
    cl: ['CL', 'Crude oil WTI', 2, 1000, 0.01], mcl: ['MCL', 'Micro crude oil WTI', 2, 100, 0.01, 'cl'], ng: ['NG', 'Natural gas', 3, 10000, 0.001], mng: ['MNG', 'Micro natural gas', 3, 1000, 0.001, 'ng'],
  };
  const RAW = [
    ['xau', 3, 'metal'], ['xag', 4, 'metal'], ['xpt', 3, 'metal'], ['xpd', 3, 'metal'], ['xcu', 5, 'metal'], ['xaueur', 3, 'metal'], ['xaugbp', 3, 'metal'], ['xauxag', 3, 'metal'], ['xaucnh', 2, 'metal'],
    ['nas100', 1, 'index'], ['spx500', 1, 'index'], ['us30', 1, 'index'], ['us2000', 2, 'index'], ['de40', 1, 'index'], ['uk100', 1, 'index'], ['eu50', 1, 'index'], ['fr40', 1, 'index'],
    ['ch20', 1, 'index'], ['nl25', 2, 'index'], ['es35', 1, 'index'], ['jp225', 1, 'index'], ['au200', 1, 'index'], ['hk33', 1, 'index'], ['cn50', 1, 'index'], ['sg30', 1, 'index'], ['in50', 1, 'index'],
    ['bco', 3, 'energy'], ['wtico', 3, 'energy'], ['natgas', 3, 'energy'],
    ['usb02y', 3, 'bond'], ['usb05y', 3, 'bond'], ['usb10y', 3, 'bond'], ['usb30y', 3, 'bond'], ['de10yb', 3, 'bond'], ['uk10yb', 3, 'bond'],
    ['corn', 3, 'ag'], ['wheat', 3, 'ag'], ['soybn', 3, 'ag'], ['sugar', 4, 'ag'],
    ['eurusd', 5, 'fx'], ['gbpusd', 5, 'fx'], ['audusd', 5, 'fx'], ['nzdusd', 5, 'fx'], ['usdjpy', 3, 'fx'], ['usdcad', 5, 'fx'], ['usdchf', 5, 'fx'],
    ['eurgbp', 5, 'fx'], ['eurjpy', 3, 'fx'], ['eurchf', 5, 'fx'], ['euraud', 5, 'fx'], ['eurcad', 5, 'fx'], ['eurnzd', 5, 'fx'],
    ['gbpjpy', 3, 'fx'], ['gbpchf', 5, 'fx'], ['gbpaud', 5, 'fx'], ['gbpcad', 5, 'fx'], ['gbpnzd', 5, 'fx'],
    ['audjpy', 3, 'fx'], ['audnzd', 5, 'fx'], ['audcad', 5, 'fx'], ['audchf', 5, 'fx'], ['nzdjpy', 3, 'fx'], ['nzdcad', 5, 'fx'], ['nzdchf', 5, 'fx'],
    ['cadjpy', 3, 'fx'], ['cadchf', 5, 'fx'], ['chfjpy', 3, 'fx'],
    ['usdmxn', 5, 'fx'], ['usdzar', 5, 'fx'], ['usdsek', 5, 'fx'], ['usdnok', 5, 'fx'], ['usdsgd', 5, 'fx'], ['usdhkd', 5, 'fx'], ['usdcnh', 5, 'fx'], ['usdtry', 5, 'fx'], ['usdpln', 5, 'fx'],
    ...Object.keys(FUT).map((k) => [k, FUT[k][2], 'futures']),
    // crypto (5 Dec 2026, step 1c): Kraken's candles through the site's own candle service (/md/bars?src=kraken), as the Desk had them
    ['btc', 1, 'crypto'], ['eth', 2, 'crypto'], ['sol', 2, 'crypto'], ['xrp', 4, 'crypto'],
  ];
  const NAMES = { btc: 'Bitcoin', eth: 'Ether', sol: 'Solana', xrp: 'XRP', xau: 'Gold', xag: 'Silver', xpt: 'Platinum', xpd: 'Palladium', xcu: 'Copper', xaueur: 'Gold in euros', xaugbp: 'Gold in pounds', xaucnh: 'Gold in yuan (offshore)', xauxag: 'Gold / silver ratio',
    nas100: 'Nasdaq 100', spx500: 'S&P 500', us30: 'Dow Jones 30', us2000: 'Russell 2000', de40: 'DAX 40', uk100: 'FTSE 100', eu50: 'Euro Stoxx 50', fr40: 'CAC 40', ch20: 'Swiss 20', nl25: 'Netherlands 25',
    es35: 'Spain 35', jp225: 'Nikkei 225', au200: 'Australia 200', hk33: 'Hong Kong 33', cn50: 'China A50', sg30: 'Singapore 30', in50: 'India 50',
    bco: 'Brent crude oil', wtico: 'WTI crude oil', natgas: 'Natural gas', usb02y: 'US 2-year note', usb05y: 'US 5-year note', usb10y: 'US 10-year note', usb30y: 'US 30-year bond',
    de10yb: 'German 10-year Bund', uk10yb: 'UK 10-year Gilt', corn: 'Corn', wheat: 'Wheat', soybn: 'Soybeans', sugar: 'Sugar' };
  const LABELS = { nas100: 'NAS100', spx500: 'SPX500', us30: 'US30', us2000: 'US2000', de40: 'DE40', uk100: 'UK100', eu50: 'EU50', fr40: 'FR40', ch20: 'CH20', nl25: 'NL25', es35: 'ES35', jp225: 'JP225',
    au200: 'AU200', hk33: 'HK33', cn50: 'CN50', sg30: 'SG30', in50: 'IN50', bco: 'BRENT', wtico: 'WTI', natgas: 'NATGAS', usb02y: 'US 2Y', usb05y: 'US 5Y', usb10y: 'US 10Y', usb30y: 'US 30Y',
    de10yb: 'BUND', uk10yb: 'GILT', corn: 'CORN', wheat: 'WHEAT', soybn: 'SOYBEAN', sugar: 'SUGAR', xcu: 'COPPER' };
  for (const k of Object.keys(FUT)) { LABELS[k] = FUT[k][0]; NAMES[k] = FUT[k][1] + ' futures (delayed)'; }
  const GROUPS = [['metal', 'Metals'], ['index', 'Indices'], ['futures', 'Futures'], ['fx', 'Forex'], ['energy', 'Energy'], ['bond', 'Bonds'], ['ag', 'Agriculture'], ['crypto', 'Crypto']];
  const labelOf = (k) => LABELS[k] || (k.length === 6 ? (k.slice(0, 3) + '/' + k.slice(3)).toUpperCase() : (k.slice(0, 3) + '/USD').toUpperCase());
  const CCY = { eur: 'Euro', usd: 'US dollar', gbp: 'Pound', jpy: 'Yen', aud: 'Australian dollar', nzd: 'New Zealand dollar', cad: 'Canadian dollar', chf: 'Swiss franc', mxn: 'Mexican peso', zar: 'South African rand',
    sek: 'Swedish krona', nok: 'Norwegian krone', sgd: 'Singapore dollar', hkd: 'Hong Kong dollar', cnh: 'Chinese yuan', try: 'Turkish lira', pln: 'Polish zloty' };
  const MARKETS = RAW.map(([k, dec, group]) => ({ k, dec, group, label: labelOf(k), name: NAMES[k] || ((CCY[k.slice(0, 3)] || k.slice(0, 3).toUpperCase()) + ' / ' + (CCY[k.slice(3)] || k.slice(3).toUpperCase())) }));
  const BY = Object.create(null); for (const m of MARKETS) BY[m.k] = m;
  // a crypto market has Kraken's own timeframes only (720 candles a read, no older window, no live stream)
  // the currency a market's price is in, as the feed quotes it (api/_oanda.js: the Nikkei, China 50 and India 50 there are dollar contracts)
  const QUOTE = { de40: 'EUR', eu50: 'EUR', fr40: 'EUR', nl25: 'EUR', es35: 'EUR', de10yb: 'EUR', uk100: 'GBP', uk10yb: 'GBP', ch20: 'CHF', au200: 'AUD', hk33: 'HKD', sg30: 'SGD' };
  const quoteOf = (k) => { const m = BY[k]; return m && m.group === 'fx' || /^xau(eur|gbp|cnh|xag)$/.test(k) ? k.slice(-3).toUpperCase() : QUOTE[k] || 'USD'; };
  // [market, +1 multiply | -1 divide]: one unit of a currency in dollars. null = dollars already
  const usdLeg = (c) => (c === 'USD' ? null : c === 'XAG' ? ['xag', 1] : /^(EUR|GBP|AUD|NZD)$/.test(c) ? [c.toLowerCase() + 'usd', 1] : ['usd' + c.toLowerCase(), -1]);
  // a market as the paper account wants it (label, decimals, how a size is said); it knew the Desk's 21 markets only, so the other 59 had their
  // stop rounded to two decimals (23 Dec 2026)
  const UNIT = { xcu: 'lb', bco: 'barrels', wtico: 'barrels', natgas: 'MMBtu', corn: 'bushels', wheat: 'bushels', soybn: 'bushels', sugar: 'lb' };
  const instOf = (k) => { const m = BY[k]; if (!m) return null; const leg = usdLeg(quoteOf(k)), o = { label: m.label, name: m.name, dec: m.dec };
    if (m.group === 'fx') return { ...o, size: !leg ? 'fx' : k.startsWith('usd') ? 'fxquote' : 'cross', ...(leg ? { quote: leg } : {}) };
    if (FUT[k]) return { ...o, size: 'futures', unit: m.label, pv: FUT[k][3] };
    return { ...o, size: 'units', unit: UNIT[k] || (m.group === 'metal' ? 'oz' : 'units'), ...(leg ? { quote: leg } : {}) }; };
  const NOSTREAM_X = new Set(['xaucnh']);   // worked out from two markets: no tick stream, read every few seconds like crypto (16 Dec 2026)
  const CRYPTO = new Set(['btc', 'eth', 'sol', 'xrp']), CRYPTO_TF = ['1m', '5m', '15m', '1h', '4h', '1d'];
  const FUTURES = new Set(Object.keys(FUT));
  const tfOk = (k, tf) => FUTURES.has(k) ? !!TF[tf] && !TF[tf].own && TF[tf].sec >= 60 && TF[tf].sec <= 86400 : !CRYPTO.has(k) || CRYPTO_TF.includes(tf) || !!(TF[tf] && TF[tf].own && baseTf(tf, k));
  // a session: 0 = weekend closed; metals and indices also pause 17:00-18:00 New York (not modelled per market here)
  const cmp = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function matchMarkets(q, n = 12) {
    const s = cmp(q); if (!s) return MARKETS.slice(0, n);
    const sc = (m) => { const k = cmp(m.k), l = cmp(m.label), nm = cmp(m.name); return k === s || l === s ? 0 : k.startsWith(s) || l.startsWith(s) ? 1 : nm.startsWith(s) ? 2 : k.includes(s) || l.includes(s) ? 3 : nm.includes(s) ? 4 : 9; };
    return MARKETS.map((m, i) => [sc(m), i, m]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map((x) => x[2]);
  }

  // timeframes the candle service takes (api/bars.js TF), by group
  const TFS = [
    { id: '5s', sec: 5, l: '5s', g: 'Seconds' }, { id: '10s', sec: 10, l: '10s', g: 'Seconds' }, { id: '15s', sec: 15, l: '15s', g: 'Seconds' }, { id: '30s', sec: 30, l: '30s', g: 'Seconds' },
    { id: '1m', sec: 60, l: '1m', g: 'Minutes' }, { id: '2m', sec: 120, l: '2m', g: 'Minutes' }, { id: '5m', sec: 300, l: '5m', g: 'Minutes' }, { id: '10m', sec: 600, l: '10m', g: 'Minutes' },
    { id: '15m', sec: 900, l: '15m', g: 'Minutes' }, { id: '30m', sec: 1800, l: '30m', g: 'Minutes' },
    { id: '1h', sec: 3600, l: '1h', g: 'Hours' }, { id: '2h', sec: 7200, l: '2h', g: 'Hours' }, { id: '3h', sec: 10800, l: '3h', g: 'Hours' }, { id: '4h', sec: 14400, l: '4h', g: 'Hours' },
    { id: '6h', sec: 21600, l: '6h', g: 'Hours' }, { id: '8h', sec: 28800, l: '8h', g: 'Hours' }, { id: '12h', sec: 43200, l: '12h', g: 'Hours' },
    { id: '1d', sec: 86400, l: 'D', g: 'Days and longer' }, { id: '1w', sec: 604800, l: 'W', g: 'Days and longer' }, { id: '1M', sec: 2678400, l: 'M', g: 'Days and longer' },
    { id: '1Y', sec: 31536000, l: 'Y', g: 'Days and longer' },   // made from the monthly candles (yearOf), as on the Desk
  ];
  const STD = Object.create(null); for (const t of TFS) STD[t.id] = t;
  // a timeframe of the member's own (24 Dec 2026, owner: "add custom timeframes"): 7m, 45m, 90m, 5h, 2d, 3w, 3M. The candle service does not
  // have them, so each is built from the largest timeframe it does have that fits a whole number of times (base). Candles start where the
  // service's own do: from midnight UTC each day (the last candle of a day is shorter when the day does not divide), from Monday for weeks,
  // from January for months; days are counted in weekdays, so a Sunday evening belongs to Monday. TF answers for these ids as well.
  const TFU = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, M: 2678400 }, MAX_RATIO = 120, OWNS = new Map(), MY_TF = 12;
  // whole units -> the id everyone uses for that length ("60m" -> "1h", "7d" -> "1w", "12M" -> "1Y"), or null for a length that is not served
  function tfId(n, u) {
    if (!Number.isInteger(n) || n < 1 || !TFU[u]) return null;
    if (u === 'M') return n === 12 ? '1Y' : n < 12 ? n + 'M' : null;
    if (u === 'w' || (u === 'd' && n % 7 === 0)) { const w = u === 'w' ? n : n / 7; return w <= 26 ? w + 'w' : null; }
    if (u === 'd') return n <= 30 ? n + 'd' : null;
    const sec = n * TFU[u]; if (sec > 86400 || sec % 5) return null; if (sec === 86400) return '1d';
    return sec % 3600 === 0 ? sec / 3600 + 'h' : sec % 60 === 0 ? sec / 60 + 'm' : sec + 's';
  }
  const baseIn = (t, list) => { let b = null; for (const x of list) if (x.sec < t.sec && (t.u === 'M' ? x.id === '1M' || x.id === '1d' : t.u === 'w' ? x.id === '1w' || x.id === '1d' : t.u === 'd' ? x.id === '1d' : x.sec < 86400 && t.sec % x.sec === 0) && (!b || x.sec > b.sec)) b = x; return b && t.sec / b.sec <= MAX_RATIO ? b.id : null; };
  function ownTf(id) {
    if (typeof id !== 'string') return undefined; if (OWNS.has(id)) return OWNS.get(id);
    const m = /^([1-9]\d{0,4})([smhdwM])$/.exec(id); if (!m || tfId(+m[1], m[2]) !== id) return undefined;
    const u = m[2], n = +m[1], t = { id, sec: n * TFU[u], l: u === 'd' ? n + 'D' : u === 'w' ? n + 'W' : id, g: u === 's' ? 'Seconds' : u === 'm' ? 'Minutes' : u === 'h' ? 'Hours' : 'Days and longer', own: true, n, u };
    t.base = baseIn(t, TFS); if (!t.base) return undefined;
    t.cbase = u === 'M' || u === 'w' ? null : baseIn(t, TFS.filter((x) => CRYPTO_TF.includes(x.id)));   // crypto: 720 candles a read, so no weeks or months
    if (OWNS.size > 500) OWNS.clear(); OWNS.set(id, t); return t;
  }
  const TF = new Proxy(STD, { get: (o, k) => o[k] || ownTf(k), has: (o, k) => k in o || !!ownTf(k) });
  // the timeframe the service is asked for: a year is read from months, an own timeframe from its base
  function baseTf(id, k) { const t = TF[id]; return !t ? null : id === '1Y' ? '1M' : !t.own ? id : CRYPTO.has(k) ? t.cbase : t.base; }
  // the service dates a month by its candle's first day, which is the last day of the month before; two days on is inside the month either way
  const monthOf = (t) => { const d = new Date((t + 2 * 86400) * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  // the candle of an own timeframe a time falls in: [start, end)
  function ownSpan(t, at, k) {
    const day = Math.floor(at / 86400);
    if (t.u === 'M') { const m = Math.floor(monthOf(at) / t.n) * t.n; return [Date.UTC(Math.floor(m / 12), m % 12, 1) / 1000, Date.UTC(Math.floor((m + t.n) / 12), (m + t.n) % 12, 1) / 1000]; }
    if (t.u === 'w') { const w = Math.floor((day + 3) / 7 / t.n) * t.n; return [(w * 7 - 3) * 86400, ((w + t.n) * 7 - 3) * 86400]; }
    if (t.u === 'd') {
      if (CRYPTO.has(k)) { const d = Math.floor(day / t.n) * t.n; return [d * 86400, (d + t.n) * 86400]; }
      const w = Math.floor((day + 3) / 7), wd = (day + 3) % 7, i = wd === 6 ? (w + 1) * 5 : w * 5 + Math.min(wd, 4), b = Math.floor(i / t.n) * t.n, dayOf = (x) => Math.floor(x / 5) * 7 + ((x % 5) + 5) % 5 - 3;
      return [dayOf(b) * 86400, (dayOf(b + t.n - 1) + 1) * 86400];
    }
    const s = day * 86400 + Math.floor((at - day * 86400) / t.sec) * t.sec; return [s, Math.min(s + t.sec, (day + 1) * 86400)];
  }
  function ownBars(B, id, k) {
    const t = TF[id], out = []; let o = null;
    for (const b of B || []) { const s = ownSpan(t, b.time, k)[0];
      if (o && o.time === s) { if (b.high > o.high) o.high = b.high; if (b.low < o.low) o.low = b.low; o.close = b.close; o.volume += b.volume || 0; }
      else out.push(o = { time: s, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }); }
    return out;
  }
  // when the newest candle ends: an own timeframe's last candle of the day is shorter than the rest
  const tfEnd = (id, time, k) => { const t = TF[id]; return t && t.own ? ownSpan(t, time, k)[1] : time + (t ? t.sec : 0); };
  // why a typed timeframe cannot be shown, in words; '' when it can
  function tfWhy(n, u, k) {
    if (!Number.isInteger(n) || n < 1) return 'Enter a whole number.';
    const id = tfId(n, u);
    if (!id) return u === 'M' ? 'Months go up to 12.' : u === 'w' ? 'Weeks go up to 26.' : u === 'd' ? 'Days go up to 30.' : n * TFU[u] > 86400 ? 'That is longer than a day: use days.' : 'Seconds go in steps of 5.';
    if (!TF[id]) return 'No candles of ours fit that length. Try a rounder number.';
    return k && !tfOk(k, id) ? `${labelOf(k)} has no candles for that length.` : '';
  }
  // "15" = 15m, "60" = 1h, "240" = 4h, "4h", "30s", "d", "w", "1M" (capital M = month), and any other length: "7" = 7m, "90" = 90m, "2d", "3w"; null when no such timeframe
  function parseTf(q) {
    const s = String(q || '').trim(); if (!s) return null;
    if (/^(1?d|day)$/i.test(s)) return '1d'; if (/^(1?w|week)$/i.test(s)) return '1w'; if (s === 'M' || s === '1M' || /^(mo|month)$/i.test(s)) return '1M'; if (/^(1?y|year)$/i.test(s)) return '1Y';
    const m = /^(\d{1,5})\s*(mo|[smhdw]?)$/i.exec(s); if (!m) return null;
    const u = m[2] === 'M' || /^mo$/i.test(m[2]) ? 'M' : m[2].toLowerCase() || 'm', id = tfId(+m[1], u);
    return id && TF[id] ? id : null;
  }
  // how many candles a look-in asks for (23 Dec 2026): the last four, plus every one since the last look that was answered (`at`, ms). It was
  // always four, so a 1-minute chart came back from half an hour in a hidden tab with a hole in it. 0 = too long ago: load the chart again.
  const since = (at, now, sec) => { const n = 4 + Math.max(0, Math.floor((now - (at || now)) / 1000 / sec)); return n > 4900 ? 0 : n; };
  const pollSec = (sec) => (sec <= 60 ? 2 : sec <= 900 ? 4 : sec <= 3600 ? 8 : 30);

  // ---- candles ----
  const fin = (v) => typeof v === 'number' && Number.isFinite(v);
  const clean = (rows) => (Array.isArray(rows) ? rows : []).filter((b) => b && fin(+b.time) && fin(+b.open) && fin(+b.high) && fin(+b.low) && fin(+b.close))
    .map((b) => ({ time: +b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: fin(+b.volume) ? +b.volume : 0 }));
  // join two candle lists by time (the newer copy of a candle wins), ascending
  function merge(a, b) {
    const m = new Map(); for (const x of a) m.set(x.time, x); for (const x of b) m.set(x.time, x);
    return [...m.values()].sort((x, y) => x.time - y.time);
  }
  // fold a price into the candles: the last candle while the tick is inside its slot, a new candle at the slot it belongs to
  // (intraday only: a day, week or month candle is never opened from a tick, the next read brings it)
  function fold(bars, sec, t, px, id, k) {
    if (!bars.length || !fin(px) || !fin(t)) return false;
    const last = bars[bars.length - 1];
    if (t < last.time) return false;
    if (id && TF[id] && TF[id].own && sec < 86400) { const at = ownSpan(TF[id], t, k)[0]; if (at > last.time) { bars.push({ time: at, open: px, high: px, low: px, close: px, volume: 0 }); return true; } sec = 86400; }
    if (t < last.time + sec || sec >= 86400) { last.close = px; if (px > last.high) last.high = px; if (px < last.low) last.low = px; return true; }
    const time = last.time + Math.floor((t - last.time) / sec) * sec;
    bars.push({ time, open: px, high: px, low: px, close: px, volume: 0 }); return true;
  }
  // a higher timeframe on a lower chart (15 Dec 2026): the candles are folded into buckets of `sec` seconds (UTC), an indicator is
  // worked out on those, and each lower candle reads the value of the last WHOLE bucket before its own, so nothing repaints and
  // nothing looks ahead. up[j] = the bucket a candle j sits in.
  const HTF = { h1: 3600, h4: 14400, d1: 86400, w1: 604800 };
  function resample(bars, sec) {
    const out = [], up = new Array(bars.length); let key = null;
    for (let j = 0; j < bars.length; j++) {
      const b = bars[j], k = Math.floor((b.time + (sec === 604800 ? 345600 : 0)) / sec);   // a week starts on Monday (the epoch was a Thursday)
      if (k !== key) { out.push({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }); key = k; }
      else { const a = out[out.length - 1]; if (b.high > a.high) a.high = b.high; if (b.low < a.low) a.low = b.low; a.close = b.close; a.volume += b.volume || 0; }
      up[j] = out.length - 1;
    }
    return { bars: out, up };
  }
  function htfValues(v, up) { const r = new Array(up.length); for (let j = 0; j < up.length; j++) { const k = up[j] - 1; r[j] = k >= 0 ? v[k] : null; } return r; }
  function heikin(bars) {
    const out = []; let po = null, pc = null;
    for (const b of bars) {
      const c = (b.open + b.high + b.low + b.close) / 4, o = po == null ? (b.open + b.close) / 2 : (po + pc) / 2;
      out.push({ time: b.time, open: o, close: c, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c) }); po = o; pc = c;
    }
    return out;
  }

  // ---- indicators: each returns arrays as long as the candles, null where there is no value yet ----
  const closes = (B) => B.map((b) => b.close);
  function sma(v, n) { const o = new Array(v.length).fill(null); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function ema(v, n) { const o = new Array(v.length).fill(null), k = 2 / (n + 1); let e = null, s = 0; for (let i = 0; i < v.length; i++) { if (i < n) { s += v[i]; if (i === n - 1) { e = s / n; o[i] = e; } } else { e = v[i] * k + e * (1 - k); o[i] = e; } } return o; }
  function wma(v, n) { const o = new Array(v.length).fill(null), d = n * (n + 1) / 2; for (let i = n - 1; i < v.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += v[i - j] * (n - j); o[i] = s / d; } return o; }
  function stdev(v, n) { const m = sma(v, n), o = new Array(v.length).fill(null); for (let i = n - 1; i < v.length; i++) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - m[i]) ** 2; o[i] = Math.sqrt(s / n); } return o; }
  function bb(B, n = 20, k = 2) { const v = closes(B), m = sma(v, n), sd = stdev(v, n); return { mid: m, up: m.map((x, i) => (x == null ? null : x + k * sd[i])), dn: m.map((x, i) => (x == null ? null : x - k * sd[i])) }; }
  function tr(B) { return B.map((b, i) => (i ? Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)) : b.high - b.low)); }
  function rma(v, n) { const o = new Array(v.length).fill(null); let e = null, s = 0; for (let i = 0; i < v.length; i++) { if (i < n) { s += v[i]; if (i === n - 1) { e = s / n; o[i] = e; } } else { e = (e * (n - 1) + v[i]) / n; o[i] = e; } } return o; }
  const atr = (B, n = 14) => rma(tr(B), n);
  function rsi(B, n = 14) {
    const v = closes(B), up = [0], dn = [0]; for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; up.push(Math.max(d, 0)); dn.push(Math.max(-d, 0)); }
    const u = rma(up.slice(1), n), d = rma(dn.slice(1), n), o = new Array(v.length).fill(null);
    for (let i = 1; i < v.length; i++) if (u[i - 1] != null) o[i] = d[i - 1] === 0 ? 100 : 100 - 100 / (1 + u[i - 1] / d[i - 1]);
    return o;
  }
  function macd(B, f = 12, s = 26, g = 9) {
    const v = closes(B), a = ema(v, f), b = ema(v, s), line = a.map((x, i) => (x == null || b[i] == null ? null : x - b[i]));
    const st = line.findIndex((x) => x != null), sig = new Array(v.length).fill(null);
    if (st >= 0) ema(line.slice(st), g).forEach((x, i) => { sig[st + i] = x; });
    return { line, sig, hist: line.map((x, i) => (x == null || sig[i] == null ? null : x - sig[i])) };
  }
  function stoch(B, n = 14, d = 3) {
    const k = new Array(B.length).fill(null);
    for (let i = n - 1; i < B.length; i++) { let h = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { if (B[j].high > h) h = B[j].high; if (B[j].low < l) l = B[j].low; } k[i] = h === l ? 50 : (B[i].close - l) / (h - l) * 100; }
    const st = k.findIndex((x) => x != null), dd = new Array(B.length).fill(null); if (st >= 0) sma(k.slice(st), d).forEach((x, i) => { dd[st + i] = x; });
    return { k, d: dd };
  }
  function donch(B, n = 20) { const up = new Array(B.length).fill(null), dn = up.slice(); for (let i = n - 1; i < B.length; i++) { let h = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { if (B[j].high > h) h = B[j].high; if (B[j].low < l) l = B[j].low; } up[i] = h; dn[i] = l; } return { up, dn, mid: up.map((x, i) => (x == null ? null : (x + dn[i]) / 2)) }; }
  // UTC-day VWAP from the feed's actual candle volume. Gaps carry neither
  // a point nor weight, and no cumulative volume carries into the next day.
  // the bands: the volume-weighted standard deviation of the day's typical prices, times k, around the VWAP
  // where a VWAP starts again: each UTC day, each week (from Sunday, so the Sunday evening open belongs to the week it opens) or each month
  const vwapFrom = (t, a) => { if (!a) return Math.floor(t / 86400); if (a === 1) return Math.floor((Math.floor(t / 86400) + 4) / 7); const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  function vwapBands(B, k, a) {
    const mid = vwap(B, a), up = [], dn = []; let day = null, W = 0, Q = 0, prev = null;
    B.forEach((b, i) => { const m = mid[i]; if (m == null) { up.push(null); dn.push(null); return; }
      const d = vwapFrom(b.time, a); if (d !== day) { day = d; W = 0; Q = 0; prev = null; }
      const y = b.high / 3 + b.low / 3 + b.close / 3, w = b.volume; W += w; Q += prev == null ? 0 : w * (y - prev) * (y - m); prev = m;
      const sd = Math.sqrt(Math.max(0, Q / W)) * k; up.push(m + sd); dn.push(m - sd); });
    return { mid, up, dn };
  }
  function vwap(B, a) {
    let day=null,scale=0,total=0,average=0;
    return B.map(b=>{
      if(!fin(b.time))return null;
      const d=vwapFrom(b.time,a);
      if(d!==day){day=d;scale=0;total=0;average=0;}
      const volume=b.volume;
      if(!fin(volume)||volume<=0||!fin(b.high)||!fin(b.low)||!fin(b.close))return null;
      if(volume>scale){total*=scale/volume;scale=volume;}
      const w=volume/scale, next=total+w, typical=b.high/3+b.low/3+b.close/3;
      average=total>0?average*(total/next)+typical*(w/next):typical;
      total=next;return average;
    });
  }
  function supertrend(B, n = 10, k = 3) {
    const a = atr(B, n), o = new Array(B.length).fill(null), dir = new Array(B.length).fill(0); let fu = null, fl = null, d = 1;
    for (let i = 0; i < B.length; i++) {
      if (a[i] == null) continue; const m = (B[i].high + B[i].low) / 2, bu = m + k * a[i], bl = m - k * a[i], pc = i ? B[i - 1].close : B[i].close;
      fu = fu == null || bu < fu || pc > fu ? bu : fu; fl = fl == null || bl > fl || pc < fl ? bl : fl;
      d = B[i].close > fu ? 1 : B[i].close < fl ? -1 : d; o[i] = d > 0 ? fl : fu; dir[i] = d;
    }
    return { line: o, dir };
  }
  // ---- more studies (1 Dec 2026) ----
  const from = (v) => v.findIndex((x) => x != null);
  // a study of a study: run f on the part of v that has values, put the result back in place
  function over(v, f) { const st = from(v), o = new Array(v.length).fill(null); if (st >= 0) f(v.slice(st)).forEach((x, i) => { o[st + i] = x; }); return o; }
  // half the length and its root rounded down, as TradingView does (rounded up before 23 Dec 2026: another line at 9, 21 or 55)
  function hma(v, n) { const a = wma(v, Math.max(1, Math.floor(n / 2))), b = wma(v, n), d = v.map((_, i) => (a[i] == null || b[i] == null ? null : 2 * a[i] - b[i])); return over(d, (x) => wma(x, Math.max(1, Math.floor(Math.sqrt(n))))); }
  function keltner(B, n = 20, k = 2) { const m = ema(closes(B), n), a = atr(B, n); return { mid: m, up: m.map((x, i) => (x == null || a[i] == null ? null : x + k * a[i])), dn: m.map((x, i) => (x == null || a[i] == null ? null : x - k * a[i])) }; }
  // Ichimoku with the spans drawn at the current candle (not moved 26 candles ahead: the chart has no candles there to hold them)
  function ichimoku(B, a = 9, b = 26, c = 52) { const t = donch(B, a).mid, k = donch(B, b).mid, sb = donch(B, c).mid; return { tenkan: t, kijun: k, spanA: t.map((x, i) => (x == null || k[i] == null ? null : (x + k[i]) / 2)), spanB: sb }; }
  function adx(B, n = 14) {
    const pd = [0], md = [0]; for (let i = 1; i < B.length; i++) { const u = B[i].high - B[i - 1].high, d = B[i - 1].low - B[i].low; pd.push(u > d && u > 0 ? u : 0); md.push(d > u && d > 0 ? d : 0); }
    const t = rma(tr(B), n), p = rma(pd, n), m = rma(md, n), pdi = t.map((x, i) => (x == null || !x ? null : 100 * p[i] / x)), mdi = t.map((x, i) => (x == null || !x ? null : 100 * m[i] / x));
    const dx = pdi.map((x, i) => (x == null || mdi[i] == null ? null : x + mdi[i] === 0 ? 0 : 100 * Math.abs(x - mdi[i]) / (x + mdi[i])));
    return { adx: over(dx, (x) => rma(x, n)), pdi, mdi };
  }
  function cci(B, n = 20) { const tp = B.map((b) => (b.high + b.low + b.close) / 3), m = sma(tp, n), o = new Array(B.length).fill(null); for (let i = n - 1; i < B.length; i++) { let d = 0; for (let j = i - n + 1; j <= i; j++) d += Math.abs(tp[j] - m[i]); d /= n; o[i] = d === 0 ? 0 : (tp[i] - m[i]) / (0.015 * d); } return o; }
  function willr(B, n = 14) { const d = donch(B, n); return d.up.map((h, i) => (h == null ? null : h === d.dn[i] ? -50 : -100 * (h - B[i].close) / (h - d.dn[i]))); }
  function obv(B) { const o = []; let s = 0; for (let i = 0; i < B.length; i++) { if (i) s += B[i].close > B[i - 1].close ? B[i].volume : B[i].close < B[i - 1].close ? -B[i].volume : 0; o.push(s); } return o; }
  function mfi(B, n = 14) { const tp = B.map((b) => (b.high + b.low + b.close) / 3), o = new Array(B.length).fill(null); for (let i = n; i < B.length; i++) { let up = 0, dn = 0; for (let j = i - n + 1; j <= i; j++) { const f = tp[j] * (B[j].volume > 0 ? B[j].volume : 1); if (tp[j] > tp[j - 1]) up += f; else if (tp[j] < tp[j - 1]) dn += f; } o[i] = dn === 0 ? 100 : 100 - 100 / (1 + up / dn); } return o; }
  // the list the page offers: where it draws ('price' = on the candles, 'osc' = its own band) and its settings
  // ---- the second set (24 Dec 2026, the owner's "do all" list): the published formulas, as TradingView's own versions of them read ----
  const zip = (a, b, f) => a.map((x, i) => (x == null || b[i] == null ? null : f(x, b[i]))), nn = (x) => (Number.isFinite(x) ? x : null), lagOf = (v, k) => v.map((_, i) => (i >= k ? v[i - k] : null)), hl2 = (B) => B.map((b) => (b.high + b.low) / 2), vol1 = (b) => (b.volume > 0 ? b.volume : 1);
  const roc = (v, n) => v.map((x, i) => (i >= n && v[i - n] ? 100 * (x / v[i - n] - 1) : i >= n ? 0 : null)), sumN = (v, n) => { const m = sma(v, n); return m.map((x) => (x == null ? null : x * n)); };
  const X = {
    dema(v, n) { const a = ema(v, n), b = over(a, (x) => ema(x, n)); return zip(a, b, (x, y) => 2 * x - y); },
    tema(v, n) { const a = ema(v, n), b = over(a, (x) => ema(x, n)), c = over(b, (x) => ema(x, n)); return a.map((x, i) => (c[i] == null ? null : 3 * (x - b[i]) + c[i])); },
    vwma(B, n) { const a = sma(B.map((b) => b.close * vol1(b)), n), w = sma(B.map(vol1), n); return zip(a, w, (x, y) => x / y); },
    lsma(v, n) { const w = wma(v, n), m = sma(v, n); return zip(w, m, (x, y) => 3 * x - 2 * y); },   // the end of the best straight line
    alma(v, n) { const m = 0.85 * (n - 1), q = n / 6, W = Array.from({ length: n }, (_, i) => Math.exp(-((i - m) ** 2) / (2 * q * q))), t = W.reduce((a, x) => a + x, 0); return v.map((_, i) => { if (i < n - 1) return null; let s = 0; for (let j = 0; j < n; j++) s += W[j] * v[i - n + 1 + j]; return s / t; }); },
    vortex(B, n) { const T = sma(tr(B), n), P = sma(B.map((b, i) => (i ? Math.abs(b.high - B[i - 1].low) : 0)), n), M = sma(B.map((b, i) => (i ? Math.abs(b.low - B[i - 1].high) : 0)), n), f = (x, y) => (y ? x / y : 0); return [zip(P, T, f), zip(M, T, f)]; },
    trix(v, n) { let e = ema(v.map((x) => Math.log(Math.max(1e-12, x))), n); for (let k = 0; k < 2; k++) e = over(e, (x) => ema(x, n)); return zip(e, lagOf(e, 1), (x, y) => 10000 * (x - y)); },
    tsi(v, a, b, g) { const d = v.map((x, i) => (i ? x - v[i - 1] : null)), two = (q) => over(over(q, (x) => ema(x, a)), (x) => ema(x, b)), t = zip(two(d), two(d.map((x) => (x == null ? null : Math.abs(x)))), (x, y) => (y ? 100 * x / y : 0)); return [t, over(t, (x) => ema(x, g))]; },
    uo(B, a, b, c) { const bp = B.map((x, i) => (i ? x.close - Math.min(x.low, B[i - 1].close) : 0)), t = B.map((x, i) => (i ? Math.max(x.high, B[i - 1].close) - Math.min(x.low, B[i - 1].close) : 0)), f = (n) => zip(sma(bp, n), sma(t, n), (x, y) => (y ? x / y : 0.5)), [p, q, r] = [f(a), f(b), f(c)], w = Math.max(a, b, c); return p.map((x, i) => (i < w || x == null || q[i] == null || r[i] == null ? null : 100 * (4 * x + 2 * q[i] + r[i]) / 7)); },
    cmo(v, n) { const d = v.map((x, i) => (i ? x - v[i - 1] : 0)), a = sma(d, n), b = sma(d.map(Math.abs), n); return zip(a, b, (x, y) => (y > 1e-12 ? 100 * x / y : 0)).map((x, i) => (i < n ? null : x)); },
    ppo(v, f, s, g) { const l = zip(ema(v, f), ema(v, s), (x, y) => (y ? 100 * (x - y) / y : 0)), q = over(l, (x) => ema(x, g)); return [l, q, zip(l, q, (x, y) => x - y)]; },
    copp(v, a, b, n) { return over(zip(roc(v, a), roc(v, b), (x, y) => x + y), (x) => wma(x, n)); },
    kst(v, n) { const L = [[10, 10], [15, 10], [20, 10], [30, 15]].map(([r, n]) => over(roc(v, r), (x) => sma(x, n))), k = v.map((_, i) => (L.some((q) => q[i] == null) ? null : L.reduce((t, q, j) => t + (j + 1) * q[i], 0))); return [k, over(k, (x) => sma(x, n))]; },
    crsi(B, a, b, n) { let s = 0; const st = B.map((x, i) => { const d = i ? Math.sign(x.close - B[i - 1].close) : 0; s = !d ? 0 : d > 0 ? (s > 0 ? s + 1 : 1) : (s < 0 ? s - 1 : -1); return { close: s }; }), r = roc(closes(B), 1), p = rsi(B, a), q = rsi(st, b); return B.map((_, i) => { if (i <= n || p[i] == null || q[i] == null) return null; let k = 0; for (let j = i - n; j < i; j++) if (r[j] < r[i]) k++; return (p[i] + q[i] + 100 * k / n) / 3; }); },
    rvgi(B, n) { const w = (v) => v.map((x, i) => (i < 3 ? null : (x + 2 * v[i - 1] + 2 * v[i - 2] + v[i - 3]) / 6)), a = over(w(B.map((b) => b.close - b.open)), (x) => sma(x, n)), h = over(w(B.map((b) => b.high - b.low)), (x) => sma(x, n)), r = zip(a, h, (x, y) => (y ? x / y : 0)); return [r, over(r, (x) => w(x))]; },
    mass(B, n) { const e = ema(B.map((b) => b.high - b.low), 9), f = over(e, (x) => ema(x, 9)); return over(zip(e, f, (x, y) => (y ? x / y : 1)), (x) => sumN(x, n)); },
    force(B, n) { return over(B.map((b, i) => (i ? (b.close - B[i - 1].close) * vol1(b) : null)), (x) => ema(x, n)); },
    eom(B, n) { const h = hl2(B); return over(B.map((b, i) => (i ? 10000 * (h[i] - h[i - 1]) * (b.high - b.low) / vol1(b) : null)), (x) => sma(x, n)); },
    ad(B) { let s = 0; return B.map((b) => { const r = b.high - b.low; s += r ? ((2 * b.close - b.low - b.high) / r) * (b.volume || 0) : 0; return s; }); },
    pvt(B) { let s = 0; return B.map((b, i) => { if (i && B[i - 1].close) s += (b.close / B[i - 1].close - 1) * (b.volume || 0); return s; }); },
    // the day's pivot and its levels from the whole day before; null until a day has gone by. A daily or longer candle reads the candle before it
    piv(B, a) { const o = [[], [], [], [], []]; let k = null, h = 0, l = 0, c = 0, L = null; for (const b of B) { const d = vwapFrom(b.time, a); if (d !== k) { if (k != null) { const p = (h + l + c) / 3; L = [p, 2 * p - l, 2 * p - h, p + h - l, p - h + l]; } k = d; h = b.high; l = b.low; } h = Math.max(h, b.high); l = Math.min(l, b.low); c = b.close; for (let j = 0; j < 5; j++) o[j].push(L ? L[j] : null); } return o; },
  };
  const one = (t, v, x) => [{ t, v: v.map(nn), ...x }];
  const IND = {
    sma: { name: 'Moving average (SMA)', on: 'price', p: [['n', 'Length', 50]], out: (B, p) => [{ t: 'SMA ' + p.n, v: sma(closes(B), p.n) }] },
    ema: { name: 'Exponential average (EMA)', on: 'price', p: [['n', 'Length', 20]], out: (B, p) => [{ t: 'EMA ' + p.n, v: ema(closes(B), p.n) }] },
    wma: { name: 'Weighted average (WMA)', on: 'price', p: [['n', 'Length', 20]], out: (B, p) => [{ t: 'WMA ' + p.n, v: wma(closes(B), p.n) }] },
    bb: { name: 'Bollinger Bands', on: 'price', p: [['n', 'Length', 20], ['k', 'Width', 2]], fill: [1, 2], out: (B, p) => { const r = bb(B, p.n, p.k); return [{ t: 'BB mid', v: r.mid, dim: 1 }, { t: 'BB upper', v: r.up }, { t: 'BB lower', v: r.dn }]; } },
    donch: { name: 'Donchian channel', on: 'price', p: [['n', 'Length', 20]], fill: [0, 1], out: (B, p) => { const r = donch(B, p.n); return [{ t: 'High ' + p.n, v: r.up }, { t: 'Low ' + p.n, v: r.dn }]; } },
    vwap: { name: 'VWAP (feed volume)', on: 'price', cum: true, p: [['a', 'Starts again each', 0, 0, 2, null, ['Day', 'Week', 'Month']], ['k', 'Bands multiplier', 1, 0.1, 10]], fill: [1, 2], out: (B, p) => { const r = vwapBands(B, (p && p.k) || 1, (p && p.a) || 0); return [{ t: ['VWAP', 'VWAP week', 'VWAP month'][(p && p.a) || 0], v: r.mid }, { t: 'Upper band', v: r.up, dim: 1, off: 1 }, { t: 'Lower band', v: r.dn, dim: 1, off: 1 }]; } },
    st: { name: 'SuperTrend', on: 'price', p: [['n', 'ATR length', 10], ['k', 'Multiplier', 3]], out: (B, p) => [{ t: 'SuperTrend', v: supertrend(B, p.n, p.k).line }] },
    hma: { name: 'Hull average (HMA)', on: 'price', p: [['n', 'Length', 21]], out: (B, p) => [{ t: 'HMA ' + p.n, v: hma(closes(B), p.n) }] },
    kc: { name: 'Keltner channel', on: 'price', p: [['n', 'Length', 20], ['k', 'Width', 2]], fill: [1, 2], out: (B, p) => { const r = keltner(B, p.n, p.k); return [{ t: 'KC mid', v: r.mid, dim: 1 }, { t: 'KC upper', v: r.up }, { t: 'KC lower', v: r.dn }]; } },
    ichi: { name: 'Ichimoku (cloud at the current candle)', on: 'price', p: [['a', 'Conversion', 9], ['b', 'Base', 26], ['c', 'Span B', 52]], fill: [2, 3], out: (B, p) => { const r = ichimoku(B, p.a, p.b, p.c); return [{ t: 'Conversion', v: r.tenkan }, { t: 'Base', v: r.kijun }, { t: 'Span A', v: r.spanA }, { t: 'Span B', v: r.spanB }]; } },
    rsi: { name: 'RSI', on: 'osc', p: [['n', 'Length', 14]], lv: [30, 70], fill: 'lv', out: (B, p) => [{ t: 'RSI ' + p.n, v: rsi(B, p.n) }] },
    macd: { name: 'MACD', on: 'osc', p: [['f', 'Fast', 12], ['s', 'Slow', 26], ['g', 'Signal', 9]], lv: [0], out: (B, p) => { const r = macd(B, p.f, p.s, p.g); return [{ t: 'MACD', v: r.line }, { t: 'Signal', v: r.sig }, { t: 'Histogram', v: r.hist, hist: 1 }]; } },
    stoch: { name: 'Stochastic', on: 'osc', p: [['n', 'Length', 14], ['d', 'Smooth', 3]], lv: [20, 80], fill: 'lv', out: (B, p) => { const r = stoch(B, p.n, p.d); return [{ t: '%K', v: r.k }, { t: '%D', v: r.d }]; } },
    adx: { name: 'ADX with +DI and −DI', on: 'osc', p: [['n', 'Length', 14]], lv: [25], out: (B, p) => { const r = adx(B, p.n); return [{ t: 'ADX', v: r.adx }, { t: '+DI', v: r.pdi }, { t: '−DI', v: r.mdi }]; } },
    cci: { name: 'CCI', on: 'osc', p: [['n', 'Length', 20]], lv: [-100, 100], fill: 'lv', out: (B, p) => [{ t: 'CCI ' + p.n, v: cci(B, p.n) }] },
    willr: { name: 'Williams %R', on: 'osc', p: [['n', 'Length', 14]], lv: [-80, -20], fill: 'lv', out: (B, p) => [{ t: '%R ' + p.n, v: willr(B, p.n) }] },
    mfi: { name: 'Money flow (MFI, tick volume)', on: 'osc', p: [['n', 'Length', 14]], lv: [20, 80], fill: 'lv', out: (B, p) => [{ t: 'MFI ' + p.n, v: mfi(B, p.n) }] },
    obv: { name: 'On-balance volume (tick volume)', on: 'osc', cum: true, p: [], out: (B) => [{ t: 'OBV', v: obv(B) }] },
    atr: { name: 'ATR (average true range)', on: 'osc', p: [['n', 'Length', 14]], out: (B, p) => [{ t: 'ATR ' + p.n, v: atr(B, p.n) }] },
    smma: { name: 'Smoothed average (SMMA, RMA)', on: 'price', p: [['n', 'Length', 14]], out: (B, p) => one('SMMA ' + p.n, rma(closes(B), p.n)) },
    dema: { name: 'Double exponential average (DEMA)', on: 'price', p: [['n', 'Length', 20]], out: (B, p) => one('DEMA ' + p.n, X.dema(closes(B), p.n)) },
    tema: { name: 'Triple exponential average (TEMA)', on: 'price', p: [['n', 'Length', 20]], out: (B, p) => one('TEMA ' + p.n, X.tema(closes(B), p.n)) },
    vwma: { name: 'Volume weighted average (VWMA)', on: 'price', p: [['n', 'Length', 20]], out: (B, p) => one('VWMA ' + p.n, X.vwma(B, p.n)) },
    lsma: { name: 'Linear regression line (LSMA)', on: 'price', p: [['n', 'Length', 25, 2]], out: (B, p) => one('LSMA ' + p.n, X.lsma(closes(B), p.n)) },
    alma: { name: 'Arnaud Legoux average (ALMA)', on: 'price', p: [['n', 'Length', 9, 2]], out: (B, p) => one('ALMA ' + p.n, X.alma(closes(B), p.n)) },
    env: { name: 'Envelope (average ± percent)', on: 'price', p: [['n', 'Length', 20], ['k', 'Percent', 1, 0.1, 50]], fill: [1, 2], out: (B, p) => { const m = sma(closes(B), p.n), f = (q) => m.map((x) => (x == null ? null : x * (1 + q * p.k / 100))); return [{ t: 'Envelope mid', v: m, dim: 1 }, { t: 'Envelope upper', v: f(1) }, { t: 'Envelope lower', v: f(-1) }]; } },
    gator: { name: 'Alligator', on: 'price', p: [['a', 'Jaw', 13], ['b', 'Teeth', 8], ['c', 'Lips', 5]], out: (B, p) => { const h = hl2(B); return [{ t: 'Jaw', v: lagOf(rma(h, p.a), 8) }, { t: 'Teeth', v: lagOf(rma(h, p.b), 5) }, { t: 'Lips', v: lagOf(rma(h, p.c), 3) }]; } },
    piv: { name: 'Pivot points (classic)', on: 'price', cum: true, p: [['a', 'From the', 0, 0, 2, null, ['Day before', 'Week before', 'Month before']]], out: (B, p) => X.piv(B, (p && p.a) || 0).map((v, i) => ({ t: ['Pivot', 'R1', 'S1', 'R2', 'S2'][i], v, dim: i ? 1 : 0 })) },
    roc: { name: 'Rate of change (ROC)', on: 'osc', p: [['n', 'Length', 9]], lv: [0], out: (B, p) => one('ROC ' + p.n, roc(closes(B), p.n)) },
    mom: { name: 'Momentum', on: 'osc', p: [['n', 'Length', 10]], lv: [0], out: (B, p) => { const c = closes(B); return one('Momentum ' + p.n, zip(c, lagOf(c, p.n), (x, y) => x - y)); } },
    ppo: { name: 'Percentage price oscillator (PPO)', on: 'osc', p: [['f', 'Fast', 12], ['s', 'Slow', 26], ['g', 'Signal', 9]], lv: [0], out: (B, p) => { const r = X.ppo(closes(B), p.f, p.s, p.g); return [{ t: 'PPO', v: r[0] }, { t: 'Signal', v: r[1] }, { t: 'Histogram', v: r[2], hist: 1 }]; } },
    trix: { name: 'TRIX', on: 'osc', p: [['n', 'Length', 18]], lv: [0], out: (B, p) => one('TRIX ' + p.n, X.trix(closes(B), p.n)) },
    tsi: { name: 'True strength index (TSI)', on: 'osc', p: [['a', 'Long', 25], ['b', 'Short', 13], ['g', 'Signal', 13]], lv: [-25, 25], fill: 'lv', out: (B, p) => { const r = X.tsi(closes(B), p.a, p.b, p.g); return [{ t: 'TSI', v: r[0] }, { t: 'Signal', v: r[1] }]; } },
    uo: { name: 'Ultimate oscillator', on: 'osc', p: [['a', 'Short', 7], ['b', 'Middle', 14], ['c', 'Long', 28]], lv: [30, 70], fill: 'lv', out: (B, p) => one('Ultimate', X.uo(B, p.a, p.b, p.c)) },
    cmo: { name: 'Chande momentum (CMO)', on: 'osc', p: [['n', 'Length', 9]], lv: [-50, 50], fill: 'lv', out: (B, p) => one('CMO ' + p.n, X.cmo(closes(B), p.n)) },
    crsi: { name: 'Connors RSI', on: 'osc', p: [['a', 'RSI length', 3], ['b', 'Streak length', 2], ['c', 'Rank length', 100]], lv: [10, 90], fill: 'lv', out: (B, p) => one('Connors RSI', X.crsi(B, p.a, p.b, p.c)) },
    copp: { name: 'Coppock curve', on: 'osc', p: [['a', 'Long ROC', 14], ['b', 'Short ROC', 11], ['n', 'Average', 10]], lv: [0], out: (B, p) => one('Coppock', X.copp(closes(B), p.a, p.b, p.n)) },
    kst: { name: 'Know sure thing (KST)', on: 'osc', p: [['n', 'Signal', 9]], lv: [0], out: (B, p) => { const r = X.kst(closes(B), p.n); return [{ t: 'KST', v: r[0] }, { t: 'Signal', v: r[1] }]; } },
    rvgi: { name: 'Relative vigor index', on: 'osc', p: [['n', 'Length', 10]], lv: [0], out: (B, p) => { const r = X.rvgi(B, p.n); return [{ t: 'RVGI', v: r[0] }, { t: 'Signal', v: r[1] }]; } },
    elder: { name: 'Bull and bear power (Elder ray)', on: 'osc', p: [['n', 'Length', 13]], lv: [0], out: (B, p) => { const e = ema(closes(B), p.n); return [{ t: 'Bull power', v: zip(B.map((b) => b.high), e, (x, y) => x - y) }, { t: 'Bear power', v: zip(B.map((b) => b.low), e, (x, y) => x - y) }]; } },
    vortex: { name: 'Vortex', on: 'osc', p: [['n', 'Length', 14]], lv: [1], out: (B, p) => { const r = X.vortex(B, p.n); return [{ t: 'VI+', v: r[0] }, { t: 'VI−', v: r[1] }]; } },
    bbp: { name: 'Bollinger %B', on: 'osc', p: [['n', 'Length', 20], ['k', 'Width', 2]], lv: [0, 1], fill: 'lv', out: (B, p) => { const r = bb(B, p.n, p.k); return one('%B', B.map((b, i) => (r.up[i] == null ? null : r.up[i] > r.dn[i] ? (b.close - r.dn[i]) / (r.up[i] - r.dn[i]) : 0.5))); } },
    bbw: { name: 'Bollinger band width', on: 'osc', p: [['n', 'Length', 20], ['k', 'Width', 2]], out: (B, p) => { const r = bb(B, p.n, p.k); return one('Band width %', r.mid.map((m, i) => (m == null ? null : m ? 100 * (r.up[i] - r.dn[i]) / m : 0))); } },
    sd: { name: 'Standard deviation', on: 'osc', p: [['n', 'Length', 20]], out: (B, p) => one('St dev ' + p.n, stdev(closes(B), p.n)) },
    mass: { name: 'Mass index', on: 'osc', p: [['n', 'Length', 25]], lv: [26.5, 27], out: (B, p) => one('Mass ' + p.n, X.mass(B, p.n)) },
    ad: { name: 'Accumulation / distribution (tick volume)', on: 'osc', cum: true, p: [], out: (B) => one('A/D', X.ad(B)) },
    cho: { name: 'Chaikin oscillator (tick volume)', on: 'osc', cum: true, p: [['f', 'Fast', 3], ['s', 'Slow', 10]], lv: [0], out: (B, p) => { const a = X.ad(B); return one('Chaikin', zip(ema(a, p.f), ema(a, p.s), (x, y) => x - y)); } },
    pvt: { name: 'Price volume trend (tick volume)', on: 'osc', cum: true, p: [], out: (B) => one('PVT', X.pvt(B)) },
    force: { name: 'Force index (tick volume)', on: 'osc', p: [['n', 'Length', 13]], lv: [0], out: (B, p) => one('Force ' + p.n, X.force(B, p.n)) },
    eom: { name: 'Ease of movement (tick volume)', on: 'osc', p: [['n', 'Length', 14]], lv: [0], out: (B, p) => one('EOM ' + p.n, X.eom(B, p.n)) },
    // the Desk's volume profile (assets/ms-vprof.js draws it over the chart for the candles in view): no line of its own here
    vprof: { name: 'Volume profile (visible range)', on: 'price', cum: true, vp: 1, p: [['rows', 'Rows', 60, 10, 200], ['va', 'Value area %', 70, 10, 99]], out: () => [] },
    // drawn by assets/charts-pro.js (tpoPaint): each day's time at price
    tpo: { name: 'Market profile (TPO, intraday)', on: 'price', cum: true, vp: 1, p: [['va', 'Value area %', 70, 10, 99]], out: () => [] },
    // a member's own script (assets/cp-scripts.js, window.CPS): on the price, or in a pane of its own
    custom: { name: 'My indicator', on: 'price', cum: true, mine: 1, p: [], out: (B,p,x,baseSec,ctx) => (typeof window !== 'undefined' && window.CPS && x && x.sid ? window.CPS.calc(B,x.sid,x.in,baseSec,ctx) : []) },
    customosc: { name: 'My indicator', on: 'osc', cum: true, mine: 1, p: [], out: (B,p,x,baseSec,ctx) => (typeof window !== 'undefined' && window.CPS && x && x.sid ? window.CPS.calc(B,x.sid,x.in,baseSec,ctx) : []) },
  };
  // the Desk's other studies (4 Dec 2026, "the charts and chart pro should be one"): its own library, copied into the built page as
  // window.MS_IND_DEF (scripts/charts-pro-page.mjs, "@ms-ind"), one source. Each becomes a Pro indicator: the Desk's settings are its
  // inputs (with their decimals), its lines its outputs; an oscillator gets a pane of its own. Display only.
  const DESK_ADD = ['psar', 'kama', 'chand', 'delta', 'cvd', 'rvol', 'stochrsi', 'ao', 'aroon', 'fisher', 'chop', 'sqz', 'zscore', 'rexp', 'cmf', 'er', 'vhf', 'kalman', 'garch'];
  const PLAB = { len: 'Length', mult: 'Multiplier', step: 'Step', max: 'Maximum', fast: 'Fast', slow: 'Slow', k: 'K', d: 'D', rsi: 'RSI length', stoch: 'Stochastic length', bb: 'BB width', kc: 'KC width', gain: 'Speed' };
  function addDesk(D) {
    if (!D || typeof D !== 'object') return 0; let n = 0;
    for (const k of DESK_ADD) { const d = D[k]; if (!d || IND[k] || typeof d.calc !== 'function') continue;
      const p = Object.entries(d.p || {}).map(([key, v]) => (Number.isInteger(v) ? [key, PLAB[key] || key, v] : [key, PLAB[key] || key, v, 0.001, 10, 3]));
      const label = d.name.replace(/ \(.*$/, '');
      IND[k] = { name: d.name, on: d.osc ? 'osc' : 'price', desk: 1, cum: k === 'cvd' || undefined, p,
        out: (B, q) => { let r = []; try { r = d.calc(B, Object.assign({}, d.p, q)) || []; } catch (e) { r = []; }
          return r.map((o, i) => ({ t: o.title || (i ? label + ' ' + (i + 1) : label), v: o.v || [], hist: o.hist ? 1 : 0, dots: o.dots ? 1 : 0, dash: o.dash ? 1 : 0, col: typeof o.color === 'string' ? o.color : null, dim: !o.title && !o.hist && i > 0 ? 1 : 0 })); } };
      n++; }
    return n;
  }
  if (typeof window !== 'undefined' && window.MS_IND_DEF) addDesk(window.MS_IND_DEF);
  const hexOk = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  // chart colours chosen by the member: candle body, border and wick for rising and falling candles, the chart's background, grid on / off
  const COL_KEYS = ['up', 'dn', 'bUp', 'bDn', 'wUp', 'wDn', 'bg'];
  function cleanCol(r) { const o = {}; if (!r || typeof r !== 'object') return o; for (const k of COL_KEYS) if (hexOk(r[k])) o[k] = r[k].toLowerCase(); if (r.grid === true) o.grid = true; return o; }
  // relative luminance of a #rrggbb colour (0 black, 1 white): the ink on a custom background is chosen from it
  function lum(hex) { if (!hexOk(hex)) return 0; const f = (i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); }
  const PRESETS = [
    { id: 'theme', name: 'Theme', col: {} },
    { id:'lagoon', name:'Lagoon', col:{bg:'#f8fafc',up:'#0c9387',dn:'#29384f',bUp:'#087b73',bDn:'#202f44',wUp:'#176e67',wDn:'#334761'} },
    { id:'eclipse', name:'Eclipse', col:{bg:'#0e1624',up:'#46d5be',dn:'#f1837e',bUp:'#50d7bf',bDn:'#f58f88',wUp:'#79dccc',wDn:'#f0a6a2'} },
    { id:'amber', name:'Amber', col:{bg:'#14171f',up:'#edc074',dn:'#8f9dba',bUp:'#f2ce91',bDn:'#a3b1cb',wUp:'#dabc87',wDn:'#b4c2d9'} },
    { id: 'classic', name: 'Green / red', col: { up: '#26a69a', dn: '#ef5350' } },
    { id: 'paper', name: 'Paper', col: { up: '#9aa0a8', dn: '#16181b', bUp: '#16181b', bDn: '#16181b', wUp: '#16181b', wDn: '#16181b', bg: '#f7f8fa' } },
    { id: 'blue', name: 'Blue / orange', col: { up: '#4c9be8', dn: '#f08a3c' } },
    { id: 'soft', name: 'Soft', col: { up: '#5f9f8f', dn: '#c4807a', bUp: '#5f9f8f', bDn: '#c4807a', wUp: '#7aa89d', wDn: '#cc9a95', bg: '#f1f0ec' } },
    { id: 'dim', name: 'Dim', col: { up: '#58a595', dn: '#b8736d', bUp: '#58a595', bDn: '#b8736d', wUp: '#6f9c92', wDn: '#a8847f', bg: '#15181d' } },
    { id: 'night', name: 'Night', col: { up: '#e6e9ee', dn: '#5b6472', bUp: '#e6e9ee', bDn: '#8a93a1', wUp: '#b4bac4', wDn: '#8a93a1', bg: '#0b0c0e' } },
  ];
  // how many of the newest candles a study needs for its LAST value to equal the value from the whole history (to float noise):
  // a tick then recomputes that tail, not twelve thousand candles. A running total (cum) needs them all (null).
  function tailOf(x) { const d = IND[x.t]; if (!d || d.cum) return null; let m = 1; for (const [key] of d.p) if (key !== 'k') m = Math.max(m, +x.p[key] || 1); return Math.max(1500, m * 40); }
  // saved setups (1 Dec 2026): a name with the indicators, colours and chart type of that moment; eight at most
  function cleanSets(a) { const out = []; for (const x of Array.isArray(a) ? a : []) { if (!x || out.length >= 8) continue; const name = String(x.name == null ? '' : x.name).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24); if (!name || out.some((y) => y.name === name)) continue;
    out.push({ name, ind: cleanInd(x.ind), col: cleanCol(x.col), type: TYPES.includes(x.type) ? x.type : 'candles' }); } return out; }
  // the candles as CSV text (UTC times), for a spreadsheet
  function csv(B, dec) { const f = (v) => (+v).toFixed(dec); return 'time_utc,open,high,low,close,volume\n' + B.map((b) => `${new Date(b.time * 1000).toISOString().slice(0, 19).replace('T', ' ')},${f(b.open)},${f(b.high)},${f(b.low)},${f(b.close)},${Math.round(b.volume || 0)}`).join('\n') + '\n'; }
  // TradingView-style settings (15 Dec 2026): the price an average or oscillator reads (source), its line style, and the timeframes it shows on
  const SRC_LIST = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'], SRC_OK = new Set(['sma', 'ema', 'wma', 'bb', 'hma', 'rsi', 'macd']);
  // the settings window's Style and Visibility tabs (23 Dec 2026): each line on or off with its own width and style, the precision, what the
  // price scale and the status line show, and the groups of timeframes the indicator is hidden on
  const LINES = 12, VIS = ['s', 'm', 'h', 'd', 'w', 'mo'];
  const visOf = (sec) => (sec < 60 ? 's' : sec < 3600 ? 'm' : sec < 86400 ? 'h' : sec < 604800 ? 'd' : sec < 2419200 ? 'w' : 'mo');
  const hiddenOn = (x) => (Array.isArray(x.hv) ? x.hv : x.tfs === 'm' ? ['h', 'd', 'w', 'mo'] : x.tfs === 'h' ? ['s', 'm', 'd', 'w', 'mo'] : x.tfs === 'd' ? ['s', 'm', 'h'] : []);
  const lineOn = (x, k, o) => (x.on && typeof x.on[k] === 'boolean' ? x.on[k] : !(o && o.off));
  const perLine = (a, ok) => { if (!Array.isArray(a)) return null; const r = a.slice(0, LINES).map((v) => (ok(v) ? v : null)); return r.some((v) => v != null) ? r : null; };
  const levelsOf = (x) => x.lvs || IND[x.t].lv || [];
  // the member's own defaults, one an indicator ("Save as default"): what a new one starts from
  function cleanDefs(r) { const o = {}; if (r && typeof r === 'object') for (const k of Object.keys(IND)) if (!IND[k].mine && Object.prototype.hasOwnProperty.call(r, k) && r[k] && typeof r[k] === 'object') { const x = cleanInd([{ ...r[k], t: k }])[0]; if (x) { delete x.off; o[k] = x; } } return o; }
  function cleanInd(a) {
    const out = [];
    for (const x of Array.isArray(a) ? a : []) {
      const d = x && IND[x.t]; if (!d || out.length >= 8) continue;
      const p = {}; for (const [key, , def, mn = 1, mx = 500, dc] of d.p) { const v = +(x.p && x.p[key]); p[key] = fin(v) && v >= mn && v <= mx ? (dc != null ? +v.toFixed(dc) : key === 'k' ? Math.round(v * 10) / 10 : Math.round(v)) : def; }
      const o = { t: x.t, p };
      if (d.mine) { if (typeof x.sid !== 'string' || !/^[a-z0-9]{4,40}$/i.test(x.sid)) continue; o.sid = x.sid; }   // which of the member's scripts
      // the member's own colours (1 Dec 2026): a colour a line (null = the default), and a background where the indicator has a band
      if (Array.isArray(x.c)) { const c = x.c.slice(0, LINES).map((v) => (hexOk(v) ? v.toLowerCase() : null)); if (c.some(Boolean)) o.c = c; }
      if (d.fill && x.fill && hexOk(x.fill.c)) { const a = +x.fill.a; o.fill = { c: x.fill.c.toLowerCase(), a: fin(a) && a >= 0.02 && a <= 0.6 ? Math.round(a * 100) / 100 : 0.12 }; }
      if (x.off === true) o.off = true;   // kept in the list, not drawn
      if (x.w === 2 || x.w === 3) o.w = x.w;   // line width (1 = thin, the default)
      if (SRC_OK.has(x.t) && SRC_LIST.includes(x.src) && x.src !== 'close') o.src = x.src;
      if (x.ls === 'dot' || x.ls === 'dash') o.ls = x.ls;
      if (d.mine && x.in && typeof x.in === 'object') { const m = {}; let n = 0; for (const k of Object.keys(x.in)) { const v = x.in[k]; if (n < 200 && k.length <= 60 && (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length<=256))) { m[k] = v; n++; } } if (n) o.in = m; }   // the member's own values for the script's inputs
      if (x.htf in HTF) o.htf = x.htf;   // worked out on a higher timeframe
      if (x.tfs === 'm' || x.tfs === 'h' || x.tfs === 'd') o.tfs = x.tfs;   // show on minutes only / hours only / days and longer only
      { const on = perLine(x.on, (v) => typeof v === 'boolean'), lw = perLine(x.lw, (v) => v === 1 || v === 2 || v === 3), lt = perLine(x.lt, (v) => ['', 'dot', 'dash', 'step', 'pts'].includes(v)); if (on) o.on = on; if (lw) o.lw = lw; if (lt) o.lt = lt; }
      if (d.lv && Array.isArray(x.lvs)) { const v = x.lvs.slice(0, d.lv.length).map(Number); if (v.length === d.lv.length && v.every((n) => fin(n) && Math.abs(n) <= 10000) && (v.length < 2 || v[0] < v[1]) && v.join() !== d.lv.join()) o.lvs = v; }   // the member's own levels, the lower one first
      if (Number.isInteger(x.dp) && x.dp >= 0 && x.dp <= 6) o.dp = x.dp;
      if (typeof x.pl === 'boolean') o.pl = x.pl;   // labels on the price scale
      for (const k of ['nov', 'noi', 'nlv', 'nod']) if (x[k] === true) o[k] = true;   // no values / no inputs in the status line, no level lines, no script drawings
      if (Array.isArray(x.hv)) { const h = VIS.filter((k) => x.hv.includes(k)); delete o.tfs; if (h.length) o.hv = h; }
      out.push(o);
    }
    return out;
  }

  // ---- reading helpers ----
  // which trading session a moment falls in (UTC clock, the council's own split): Asia 22-07, London 07-12, New York 12-21
  // the time axis (6 Dec 2026): a new day reads "Thu 4 Dec", a new month "Dec 2026", a year "2026", the hours "14:00" (en-GB; the chart's
  // times are already shifted to the viewer's clock, so they are read as UTC here). Anything else falls back to the chart's own label.
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const two = (n) => String(n).padStart(2, '0');
  function tickLabel(t, type) {
    if (typeof t !== 'number' || !Number.isFinite(t)) return null; const d = new Date(t * 1000);
    if (type === 0) return String(d.getUTCFullYear()); if (type === 1) return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    if (type === 2) return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()];
    if (type === 3) return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()); if (type === 4) return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds());
    return null;
  }
  // the crosshair's time (6 Dec 2026): "Fri 4 Dec 18:00" within the day, "Fri 4 Dec 2026" on a daily or longer candle, seconds under a minute
  function crossLabel(t, sec) {
    if (typeof t !== 'number' || !Number.isFinite(t)) return ''; const day = tickLabel(t, 2);
    return sec >= 86400 ? day + ' ' + new Date(t * 1000).getUTCFullYear() : day + ' ' + tickLabel(t, sec < 60 ? 4 : 3);
  }
  // time zones (22 Dec 2026, a member: "add timezone settings"): '' is the device's own clock. The offset is asked for at the candle's own
  // moment, so a summer candle reads in summer time in the winter too. An unknown name falls back to the device
  const ZONES = [['UTC', 'UTC'], ['America/Los_Angeles', 'Los Angeles'], ['America/Denver', 'Denver'], ['America/Chicago', 'Chicago'], ['America/New_York', 'New York'], ['America/Toronto', 'Toronto'], ['America/Sao_Paulo', 'São Paulo'],
    ['Europe/London', 'London'], ['Europe/Lisbon', 'Lisbon'], ['Europe/Paris', 'Paris'], ['Europe/Berlin', 'Frankfurt'], ['Europe/Zurich', 'Zurich'], ['Africa/Lagos', 'Lagos'], ['Africa/Johannesburg', 'Johannesburg'], ['Europe/Athens', 'Athens'], ['Europe/Istanbul', 'Istanbul'], ['Africa/Nairobi', 'Nairobi'], ['Asia/Riyadh', 'Riyadh'],
    ['Asia/Dubai', 'Dubai'], ['Asia/Karachi', 'Karachi'], ['Asia/Kolkata', 'Mumbai'], ['Asia/Dhaka', 'Dhaka'], ['Asia/Bangkok', 'Bangkok'], ['Asia/Singapore', 'Singapore'], ['Asia/Kuala_Lumpur', 'Kuala Lumpur'], ['Asia/Hong_Kong', 'Hong Kong'], ['Asia/Shanghai', 'Shanghai'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland']];
  const zoneOk = (z) => z === '' || ZONES.some(([k]) => k === z), ZF = Object.create(null), ZC = new Map();
  function zoneOffset(z, t) {
    if (z === 'UTC') return 0; const dev = () => -60 * new Date(t * 1000).getTimezoneOffset() || 0; if (!z || !zoneOk(z)) return dev();
    const h = Math.floor(t / 900), key = z + h, hit = ZC.get(key); if (hit != null) return hit;
    try {
      const f = ZF[z] || (ZF[z] = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })), p = {};
      for (const x of f.formatToParts(new Date(h * 900000))) p[x.type] = +x.value;
      const o = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 1000 - h * 900; if (ZC.size > 20000) ZC.clear(); ZC.set(key, o); return o;
    } catch (e) { return dev(); }
  }
  // an input of a script as its settings field (24 Dec 2026, a member: times as times and colours as colours, like the platform the script came from)
  const SES = /^([01]\d|2[0-3])([0-5]\d)-([01]\d|2[0-3])([0-5]\d)(:[1-7]+)?$/, ZONE_TXT = /^(?:Etc\/)?(?:UTC|GMT)(?:[+-]\d{1,2}(?::?\d{2})?)?$|^(?:Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Za-z_]+(?:\/[A-Za-z_]+)?$/;
  function sesParts(v) { const m = SES.exec(String(v)); return m ? { a: m[1] + ':' + m[2], b: m[3] + ':' + m[4], days: m[5] || '' } : null; }
  // a time as people type it (9, 930, 9:30, 21.30) as 'HH:MM', always 24 hours: the browser's own time field cuts AM / PM off in a narrow box
  function clock24(v) { const m = /^(\d{1,2})(?:[:.h ]?([0-5]\d))?$/.exec(String(v).trim()); return m && +m[1] < 24 ? two(+m[1]) + ':' + (m[2] || '00') : null; }
  const clockStep = (v, d) => { const c = clock24(v); if (!c) return null; const m = (+c.slice(0, 2) * 60 + +c.slice(3) + d + 1440) % 1440; return two(Math.floor(m / 60)) + ':' + two(m % 60); };
  const sesJoin = (a, b, days) => { const v = String(clock24(a)).replace(':', '') + '-' + String(clock24(b)).replace(':', '') + (days || ''); return SES.test(v) ? v : null; };
  // '#rrggbb' of a script's colour and what follows it (its see-through part), so that a new colour keeps it
  function colParts(v) {
    const s = String(v), h = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s), h3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s), r = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s), x2 = (n) => Math.min(255, Math.round(n)).toString(16).padStart(2, '0');
    if (h) return { hex: '#' + h[1].toLowerCase(), a: (h[2] || '').toLowerCase() }; if (h3) return { hex: ('#' + h3[1] + h3[1] + h3[2] + h3[2] + h3[3] + h3[3]).toLowerCase(), a: '' };
    return r ? { hex: '#' + x2(+r[1]) + x2(+r[2]) + x2(+r[3]), a: r[4] != null && +r[4] < 1 ? x2(+r[4] * 255) : '' } : null;
  }
  // which field an input gets; older scripts declare a time range, a colour or a time zone as plain text, so the value tells too
  function fieldOf(q, v) {
    if (q.options && q.options.length) return 'list'; if (q.kind === 'bool') return 'tick'; if (q.when) return 'date'; if (q.kind === 'int' || q.kind === 'float') return 'number';
    if ((q.kind === 'session' || q.kind === 'string' && sesParts(q.def)) && sesParts(v)) return 'times'; if ((q.kind === 'color' || q.kind === 'string' && colParts(q.def)) && colParts(v)) return 'colour';
    return q.kind === 'string' && ZONE_TXT.test(q.def) ? 'zone' : q.kind === 'timeframe' ? 'frame' : 'text';
  }
  // the same times on another clock, or '' when nothing changes or the zone is not known
  function onClock(v, zone, mine, t) {
    const p = sesParts(v); if (!p) return ''; const z = zone === 'Etc/UTC' || zone === 'GMT' ? 'UTC' : zone; if (!z || !zoneOk(z)) return ''; const d = zoneOffset(mine, t) - zoneOffset(z, t); if (!d) return '';
    const f = (q) => { const m = ((+q.slice(0, 2) * 60 + +q.slice(3) + Math.round(d / 60)) % 1440 + 1440) % 1440; return two(Math.floor(m / 60)) + ':' + two(m % 60); }; return f(p.a) + '–' + f(p.b);
  }
  const offLabel = (o) => { const a = Math.abs(Math.round(o / 60)), m = a % 60; return 'UTC' + (a ? (o < 0 ? '−' : '+') + Math.floor(a / 60) + (m ? ':' + two(m) : '') : ''); };
  // the price scale's numbers where the page writes them (a phone, 6 Dec 2026): the chart's own steps, 1, 2, 2.5 and 5 times a power of
  // ten, the smallest that keeps two numbers at least 30 px apart
  function scaleTicks(lo, hi, px, gap = 30) {
    if (!(hi > lo) || !(px > 0)) return []; const min = (hi - lo) * gap / px, e = Math.pow(10, Math.floor(Math.log10(min)));
    let step = [1, 2, 2.5, 5, 10].map((m) => m * e).find((x) => x >= min * (1 - 1e-9)) || 10 * e; const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9 && out.length < 200; v += step) out.push(+v.toFixed(10));
    return out;
  }
  const TICK_CHARS = 10;   // "Thu 14 Dec": the axis spaces its labels for this many characters, so they never run into each other
  const sessionOf = (t) => { const h = new Date(t * 1000).getUTCHours(); return h >= 22 || h < 7 ? 'asia' : h < 12 ? 'london' : h < 21 ? 'ny' : 'late'; };
  // today's range against the average range of the n complete days before it (weekend stubs left out)
  // The days a market really trades (23 Dec 2026). Forex, metals and indices reopen on Sunday evening, so their UTC Sunday candle holds two hours and is
  // no day of its own; crypto trades all weekend: all = CRYPTO.has(market).
  const dowOf = (b) => new Date(b.time * 1000).getUTCDay();
  const tradeDays = (days, all) => { const D = days || []; return all ? D.slice() : D.filter((b) => { const w = dowOf(b); return w !== 0 && w !== 6; }); };
  // the last complete trading day, and last week's trading days: a five-day market's week opens on Sunday evening, crypto's on Monday
  const prevDay = (days, now, all) => tradeDays(days, all).filter((b) => b.time < Math.floor(now / 86400) * 86400).pop() || null;
  const prevWeek = (days, now, all) => { const o = all ? 3 : 4, wk = (t) => Math.floor((Math.floor(t / 86400) + o) / 7), w = wk(now) - 1; return tradeDays(days, all).filter((b) => wk(b.time) === w); };
  // session breaks (25 Dec 2026): the candles of B from a to z that open a new trading day. The day turns at 17:00 New York, as forex, metals and indices do; at midnight UTC for crypto
  const NYOFF = new Map(), nyOff = (t) => { const d = Math.floor(t / 86400); if (!NYOFF.has(d)) { if (NYOFF.size > 20000) NYOFF.clear(); NYOFF.set(d, zoneOffset('America/New_York', d * 86400 + 43200)); } return NYOFF.get(d); };
  const tradeDay = (t, all) => Math.floor((all ? t : t + nyOff(t) + 7 * 3600) / 86400);
  // market profile (TPO): for each trading day that reaches into B[a..z], how many 30-minute periods traded at each of 24 price rows,
  // the busiest row (POC, nearest the middle on a tie) and the rows around it that hold va % of the periods
  function marketProfile(B, a, z, all, va = 70, rows = 24) {
    const day = (j) => tradeDay(B[j].time, all), out = [];
    let j = Math.max(0, a); while (j > 0 && day(j - 1) === day(j)) j--;
    while (j <= z && j < B.length) {
      let k = j, lo = B[j].low, hi = B[j].high; while (k + 1 < B.length && day(k + 1) === day(j)) { k++; lo = Math.min(lo, B[k].low); hi = Math.max(hi, B[k].high); }
      if (hi > lo) {
        const step = (hi - lo) / rows, row = (p) => Math.min(rows - 1, Math.floor((p - lo) / step)), seen = new Set(), n = Array(rows).fill(0);
        for (let i = j; i <= k; i++) { const half = Math.floor(B[i].time / 1800); for (let r = row(B[i].low); r <= row(B[i].high); r++) { const key = half + ':' + r; if (!seen.has(key)) { seen.add(key); n[r]++; } } }
        let poc = 0; for (let r = 1; r < rows; r++) if (n[r] > n[poc] || (n[r] === n[poc] && Math.abs(r - rows / 2) < Math.abs(poc - rows / 2))) poc = r;
        const all_ = n.reduce((s, v) => s + v, 0); let vlo = poc, vhi = poc, acc = n[poc];
        while (acc < all_ * va / 100 && (vlo > 0 || vhi < rows - 1)) { const dn = vlo > 0 ? n[vlo - 1] : -1, up = vhi < rows - 1 ? n[vhi + 1] : -1; if (up >= dn) acc += n[++vhi]; else acc += n[--vlo]; }
        out.push({ a: j, z: k, lo, step, n, max: n[poc], poc, vlo, vhi });
      }
      j = k + 1;
    }
    return out;
  }
  function dayBreaks(B, a, z, all) { const o = []; for (let j = Math.max(1, a); j <= z && j < B.length; j++) if (tradeDay(B[j].time, all) !== tradeDay(B[j - 1].time, all)) o.push(j); return o; }
  function dayRange(days, n = 14, all = false) {
    const D = tradeDays(days, all);
    if (D.length < 3) return null; const last = D[D.length - 1], prev = D.slice(-1 - n, -1); if (!prev.length) return null;
    const avg = prev.reduce((s, b) => s + (b.high - b.low), 0) / prev.length, now = last.high - last.low;
    return { avg, now, share: avg > 0 ? now / avg : null, n: prev.length, prevHigh: prev[prev.length - 1].high, prevLow: prev[prev.length - 1].low, prevClose: prev[prev.length - 1].close, open: last.open, day: last.time };
  }
  // the two days forex and gold do not trade: the trading day runs from 17:00 to 17:00 New York, so each starts the evening before (tests/session-hours.test.mjs)
  const holiday = function (t) { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(t * 1000 + 252e5); return p === '12/25' ? 'Christmas Day' : p === '1/1' ? 'New Year’s Day' : ''; };
  const weekend = (t) => { const d = new Date(t * 1000), w = d.getUTCDay(), h = d.getUTCHours(); return w === 6 || (w === 5 && h >= 22) || (w === 0 && h < 22); };
  const fmtPx = (v, dec) => (fin(v) ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : '—');
  // the saved layout, checked field by field (a stored value is never trusted)
  // one year's candle from its monthly candles (UTC calendar years; the service has no yearly candle)
  function yearOf(B) { const out = []; B = B || []; const m0 = B.length ? monthOf(B[0].time) % 12 : 0; for (const b of B || []) { const y = Math.floor(monthOf(b.time) / 12), t = Date.UTC(y, 0, 1) / 1000, o = out[out.length - 1];
    if (o && o.time === t) { o.high = Math.max(o.high, b.high); o.low = Math.min(o.low, b.low); o.close = b.close; o.volume = (o.volume || 0) + (b.volume || 0); }
    else out.push({ time: t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }); }
    return m0 > 0 ? out.slice(1) : out; }   // a first year read from mid-year is a part year: left out, never merged over the whole one
  // layouts (22 Dec 2026, a member's picture of a layout panel): a grid of up to nine charts, or one large chart beside or above small ones.
  // a = each chart's place in the CSS grid (row start / column start / row end / column end), in the order the charts are kept
  const MAX_CHARTS = 9, MIXED = {
    l12: { n: 3, name: 'One large on the left, two on the right', c: '1.4fr 1fr', r: '1fr 1fr', a: ['1/1/3/2', '1/2/2/3', '2/2/3/3'] },
    l13: { n: 4, name: 'One large on the left, three on the right', c: '1.8fr 1fr', r: '1fr 1fr 1fr', a: ['1/1/4/2', '1/2/2/3', '2/2/3/3', '3/2/4/3'] },
    r21: { n: 3, name: 'Two on the left, one large on the right', c: '1fr 1.4fr', r: '1fr 1fr', a: ['1/1/2/2', '2/1/3/2', '1/2/3/3'] },
    t12: { n: 3, name: 'One large on top, two below', c: '1fr 1fr', r: '1.4fr 1fr', a: ['1/1/2/3', '2/1/3/2', '2/2/3/3'] },
    t13: { n: 4, name: 'One large on top, three below', c: '1fr 1fr 1fr', r: '1.6fr 1fr', a: ['1/1/2/4', '2/1/3/2', '2/2/3/3', '2/3/3/4'] },
    b21: { n: 3, name: 'Two on top, one large below', c: '1fr 1fr', r: '1fr 1.4fr', a: ['1/1/2/2', '1/2/2/3', '2/1/3/3'] } };
  function layOf(id) {
    if (typeof id !== 'string') return null; if (Object.prototype.hasOwnProperty.call(MIXED, id)) return { id, ...MIXED[id] };
    const m = /^([1-4])x([1-4])$/.exec(id); if (!m || m[1] * m[2] > MAX_CHARTS) return null;
    const fr = (n) => Array(+n).fill('minmax(0, 1fr)').join(' '); return { id, n: m[1] * m[2], name: m[1] * m[2] === 1 ? 'One chart' : `${m[1]} across, ${m[2]} down`, c: fr(m[1]), r: fr(m[2]), a: null };
  }
  // ready-made starts (22 Dec 2026): markets and timeframes only; indicators, colours and drawings stay as they are. 'here' = the market in use
  const READY = [
    { id: 'down', name: 'Top down', what: 'This market on the day, 4 hours, 1 hour and 15 minutes', lay: '2x2', cells: [['here', '1d'], ['here', '4h'], ['here', '1h'], ['here', '15m']] },
    { id: 'gold', name: 'Gold day', what: 'Gold on 5 minutes, with the hour and 4 hours beside it', lay: 'l12', cells: [['xau', '5m'], ['xau', '1h'], ['xau', '4h']] },
    { id: 'fx', name: 'Major currencies', what: 'Euro, pound, yen and Australian dollar on the hour', lay: '2x2', cells: [['eurusd', '1h'], ['gbpusd', '1h'], ['usdjpy', '1h'], ['audusd', '1h']] },
    { id: 'ix', name: 'Stock indices', what: 'Nasdaq, S&P 500, Dow and DAX on 15 minutes', lay: '2x2', cells: [['nas100', '15m'], ['spx500', '15m'], ['us30', '15m'], ['de40', '15m']] },
    { id: 'one', name: 'One clean chart', what: 'This market on the hour, nothing beside it', lay: '1x1', cells: [['here', '1h']] }];
  function readyState(state, id) {
    const R = READY.find((x) => x.id === id); if (!R) return null; const s = JSON.parse(JSON.stringify(state)), here = (s.cells[s.act] || s.cells[0]).k;
    R.cells.forEach(([k, tf], i) => { s.cells[i] = { k: k === 'here' ? here : k, tf }; }); s.lay = R.lay; s.n = layOf(R.lay).n; s.act = 0; s.syn = { ...s.syn, k: false, tf: false }; return s;
  }
  const layFor = (n) => (typeof n === 'number' && [, '1x1', '2x1', 'l12', '2x2'][n]) || null;
  // what the charts of a layout share: each its own switch. A layout saved before the switches had one "Sync" for the last three
  const SYN_KEYS = ['k', 'tf', 'cross', 'time', 'range', 'type'], SYN_DEF = { k: false, tf: false, cross: true, time: true, range: true, type: true };
  function cleanSyn(v, old) { const o = { ...SYN_DEF }; if (old === false) o.cross = o.time = o.range = false; if (v && typeof v === 'object') for (const k of SYN_KEYS) if (typeof v[k] === 'boolean') o[k] = v[k]; return o; }
  const DEF = { n: 1, act: 0, lay: '1x1', syn: { ...SYN_DEF }, tz: '', favInd: [], indDef: {}, type: 'candles', vol: true, sess: false, brk: false, lvl: true, wl: true, log: false, pct: false, ba: false, say: false, asnd: true, lg: true, wm: true, inv: false, xn: true, xt: false, favTf: [], myTf: [],
    cells: [{ k: 'xau', tf: '1h' }, { k: 'nas100', tf: '15m' }, { k: 'eurusd', tf: '15m' }, { k: 'usdjpy', tf: '15m' }, { k: 'gbpusd', tf: '15m' }, { k: 'xag', tf: '1h' }, { k: 'spx500', tf: '15m' }, { k: 'audusd', tf: '15m' }, { k: 'usdcad', tf: '15m' }],
    ind: [{ t: 'ema', p: { n: 20 } }, { t: 'ema', p: { n: 50 } }], watch: ['xau', 'xag', 'nas100', 'spx500', 'eurusd', 'gbpusd', 'usdjpy', 'audusd', 'usdcad', 'wtico'] };
  const TYPES = ['candles', 'hollow', 'heikin', 'bars', 'line', 'step', 'area', 'baseline', 'volc', 'hilo', 'renko', 'range', 'lbreak', 'kagi', 'pnf'];   // bars (OHLC), step line and baseline added 15 Dec 2026; the last five are built from price (cp-types.js, 24 Dec 2026)
  // the Desk's chart markups (assets/cp-markup.js): on / off and the Desk's switches, each a boolean (4 Dec 2026)
  const MK_KEYS = ['bo', 'hist', 'ibos', 'origin', 'cf', 'vr', 'htf', 'zones', 'cycle', 'mosha', 'next', 'detail', 'clean', 'ict', 'sess', 'news', 'kl', 'piv', 'ct'];
  function cleanMk(m) { const o = { on: false, show: {} }; if (!m || typeof m !== 'object') return o; o.on = m.on === true;
    if (m.show && typeof m.show === 'object') for (const k of MK_KEYS) if (typeof m.show[k] === 'boolean') o.show[k] = m.show[k]; return o; }
  // the indicators window's groups and the line under each name (22 Dec 2026, a member asked for the list on the left)
  const IND_CATS = [['trend', 'Trend'], ['mom', 'Momentum'], ['vola', 'Volatility'], ['vol', 'Volume']];
  const IND_INFO = { smma: ['trend', 'A slow average that forgets old closes little by little'], dema: ['trend', 'An exponential average with part of its delay taken out'], tema: ['trend', 'An exponential average with most of its delay taken out'], vwma: ['trend', 'An average that weighs busy candles more'], lsma: ['trend', 'Where the best straight line through the closes ends'], alma: ['trend', 'A smooth average that leans on the newest closes'], env: ['vola', 'An average with a line a fixed percent either side'], gator: ['trend', 'Three slow averages, moved ahead: apart in a trend, tangled without one'], piv: ['trend', 'The day before\'s middle, with two levels above and two below'], roc: ['mom', 'The change over the last candles, in percent'], mom: ['mom', 'The change over the last candles, in price'], ppo: ['mom', 'MACD in percent, so markets can be compared'], trix: ['mom', 'The change of an average smoothed three times'], tsi: ['mom', 'The moves smoothed twice, against their size'], uo: ['mom', 'Buying pressure over three lengths in one line'], cmo: ['mom', 'Up moves against down moves, −100 to 100'], crsi: ['mom', 'A short RSI, the run of up or down closes and the size of the last move'], copp: ['mom', 'Two rates of change, smoothed: made for slow charts'], kst: ['mom', 'Four rates of change in one line, with its signal'], rvgi: ['mom', 'Whether candles close away from where they opened'], elder: ['mom', 'How far the high and the low stand from the average'], vortex: ['trend', 'Which side the moves are stretching to'], bbp: ['vola', 'Where the close sits between the Bollinger Bands'], bbw: ['vola', 'How wide the Bollinger Bands are, in percent'], sd: ['vola', 'How far the closes spread around their average'], mass: ['vola', 'Whether the candles\' ranges are widening'], ad: ['vol', 'Volume added by where each candle closes in its range'], cho: ['vol', 'The speed of accumulation / distribution'], pvt: ['vol', 'Volume added by the size of each move'], force: ['vol', 'The move times its volume, smoothed'], eom: ['vol', 'How far price moves for the volume it takes'],
    sma: ['trend', 'The average close of the last candles'], ema: ['trend', 'An average that weighs recent closes more'], wma: ['trend', 'An average weighted step by step to the newest close'], hma: ['trend', 'A smooth average with less delay'], st: ['trend', 'A line that flips side when the trend turns'],
    ichi: ['trend', 'Conversion and base lines with their cloud'], adx: ['trend', 'How strong a trend is, and which side leads'], rsi: ['mom', 'Speed of the moves, 0 to 100'], macd: ['mom', 'The gap between two averages, with its signal'], stoch: ['mom', 'Where the close sits in the recent range'],
    cci: ['mom', 'Distance of the price from its own average'], willr: ['mom', 'The close against the recent high'], bb: ['vola', 'An average with bands that widen when the price moves more'], kc: ['vola', 'An average with bands set by the true range'], donch: ['vola', 'The highest high and lowest low of the last candles'], atr: ['vola', 'The size of a usual candle'],
    vwap: ['vol', 'The day\'s average price, weighted by volume'], mfi: ['vol', 'Speed of the moves, weighted by volume'], obv: ['vol', 'Volume added on up closes, taken off on down closes'], vprof: ['vol', 'Where the volume traded, by price'], tpo: ['vol', 'How long price stayed at each level, day by day'],
    psar: ['trend', 'Dots that trail the price and flip when it turns'], kama: ['trend', 'An average that slows down in a quiet market'], chand: ['trend', 'A trailing line set by the true range'], aroon: ['trend', 'How long since the last high and the last low'],
    stochrsi: ['mom', 'Where the RSI sits in its own range'], ao: ['mom', 'A fast average less a slow one, as bars'], fisher: ['mom', 'Turning points of the price, sharpened'], zscore: ['mom', 'How unusual the price is against its average'],
    chop: ['vola', 'High in a range, low in a trend'], sqz: ['vola', 'Quiet bands, then the push out of them'], rexp: ['vola', 'This candle\'s range against a usual one'],
    delta: ['vol', 'Buying less selling, estimated from the candle'], cvd: ['vol', 'The estimated delta added up over the day'], rvol: ['vol', 'Volume against its usual level'], cmf: ['vol', 'Volume weighted by where the close sits'],
    er: ['trend', 'How straight the price travelled: 1 is a line, 0 is noise'], vhf: ['trend', 'High in a trend, low when the price goes nowhere'], kalman: ['trend', 'A smooth line that learns from each close'], garch: ['vola', 'The usual size of the next candle, wider after a shock'] };
  const INDUSABLE = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(IND, k) && !IND[k].mine;
  // several watchlists (25 Dec 2026): { a: the open one, l: [{ n: name, k: markets }] }. S.watch is always the open list; null until there is a second one
  const MAX_LISTS = 10, MAX_WATCH = 40, WSORT = ['az', 'za', 'up', 'dn'];
  function cleanLists(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.l)) return null;
    const l = r.l.slice(0, MAX_LISTS).filter((x) => x && Array.isArray(x.k)).map((x, i) => ({ n: String(x.n == null ? '' : x.n).replace(/\s+/g, ' ').trim().slice(0, 24) || 'List ' + (i + 1), k: [...new Set(x.k.filter((k) => BY[k]))].slice(0, MAX_WATCH) }));
    return l.length ? { a: Number.isInteger(r.a) && r.a >= 0 && r.a < l.length ? r.a : 0, l } : null;
  }
  // the open list in the order asked for; chg(k): the day's change in percent, or null where it is not known yet (those stand last)
  function sortWatch(L, how, chg) {
    if (!WSORT.includes(how)) return L.slice(); const name = (k) => String((BY[k] || {}).label || k);
    if (how === 'az' || how === 'za') return L.slice().sort((a, b) => name(a).localeCompare(name(b), 'en') * (how === 'az' ? 1 : -1));
    return L.map((k) => [k, chg(k)]).sort((a, b) => (fin(b[1]) - fin(a[1])) || (fin(a[1]) ? (a[1] - b[1]) * (how === 'up' ? -1 : 1) : 0)).map((x) => x[0]);
  }
  // a market's flag and note in the watchlist (25 Dec 2026): { k: { c: 1 to 6, n: words } }
  function cleanFlags(r) { const o = {}; if (!r || typeof r !== 'object') return o; for (const k of Object.keys(r).slice(0, 400)) { const x = r[k]; if (!BY[k] || !x || typeof x !== 'object') continue; const c = Number.isInteger(x.c) && x.c >= 1 && x.c <= 6 ? x.c : 0, n = String(x.n == null ? '' : x.n).replace(/\s+/g, ' ').trim().slice(0, 140); if (c || n) o[k] = { ...(c ? { c } : {}), ...(n ? { n } : {}) }; } return o; }
  // the rows and columns of a layout as the member dragged them: { layout: { c: [shares], r: [shares] } }, only where they fit that layout
  const tracks = (t) => (String(t || '1fr').match(/[\d.]+(?=fr)/g) || ['1']).map(Number);
  function cleanSizes(r) { const o = {}; if (!r || typeof r !== 'object') return o; for (const id of Object.keys(r).slice(0, 40)) { const L = layOf(id), x = r[id]; if (!L || !x) continue; const ok = (v, t) => Array.isArray(v) && v.length === tracks(t).length && v.every((n) => Number.isFinite(n) && n >= 0.1 && n <= 20) ? v.slice() : null, c = ok(x.c, L.c), w = ok(x.r, L.r); if (c || w) o[L.id] = { ...(c ? { c } : {}), ...(w ? { r: w } : {}) }; } return o; }
  // the line between track i and the next, moved by d (a share of all the tracks): the two beside it change, each keeps a tenth of them
  function moveTrack(T, i, d) { const sum = T.reduce((a, b) => a + b, 0), two = T[i] + T[i + 1], least = Math.min(two / 2, sum * 0.12), a = Math.max(least, Math.min(two - least, T[i] + d * sum)); const o = T.slice(); o[i] = +a.toFixed(4); o[i + 1] = +(two - a).toFixed(4); return o; }
  function normState(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, s = JSON.parse(JSON.stringify(DEF));
    { const L = layOf(r.lay); if (L && (r.n == null || L.n === r.n)) { s.lay = L.id; s.n = L.n; } else if (layFor(r.n)) { s.n = r.n; s.lay = layFor(r.n); } }
    s.syn = cleanSyn(r.syn, r.sync); if (typeof r.tz === 'string' && zoneOk(r.tz)) s.tz = r.tz;
    s.indDef = cleanDefs(r.indDef);
    if (Array.isArray(r.favInd)) s.favInd = [...new Set(r.favInd.filter((k) => INDUSABLE(k)))];   // starred indicators
    if (Array.isArray(r.cells)) r.cells.slice(0, MAX_CHARTS).forEach((c, i) => { if (c && BY[c.k]) s.cells[i].k = c.k; if (c && TF[c.tf]) s.cells[i].tf = c.tf; if (c && TYPES.includes(c.type)) s.cells[i].type = c.type; });
    s.cells.forEach((c) => { if (!tfOk(c.k, c.tf)) c.tf = '1h'; });
    if (Number.isInteger(r.act) && r.act >= 0 && r.act < s.n) s.act = r.act;
    for (const k of ['vol', 'sess', 'brk', 'lvl', 'wl', 'log', 'pct', 'ba', 'say', 'asnd', 'lg', 'wm', 'inv', 'xn', 'xt']) if (typeof r[k] === 'boolean') s[k] = r[k];   // lg: the open / high / low / close readout, wm: the market's name behind the candles (15 Dec 2026)
    if (Array.isArray(r.myTf)) s.myTf = [...new Set(r.myTf.filter((t) => TF[t] && TF[t].own))].slice(0, MY_TF);   // the member's own timeframes
    if (Array.isArray(r.favTf)) s.favTf = [...new Set(r.favTf.filter((t) => TF[t]))].slice(0, 8);   // favourite timeframes   // say: the price read out (round 19)
    if (s.log && s.pct) s.pct = false;   // one price-scale mode
    if (Array.isArray(r.cells)) r.cells.slice(0, MAX_CHARTS).forEach((c, i) => { if (c && BY[c.cmp] && c.cmp !== s.cells[i].k) s.cells[i].cmp = c.cmp; });   // a compare line
    if (TYPES.includes(r.type)) s.type = r.type;
    if ([0.5, 1, 2, 4].includes(r.bx)) s.bx = r.bx;   // the box size of Renko and the other price-built types, beside the automatic one
    if (r.theme === 'light' || r.theme === 'dark' || r.theme === 'midnight') s.theme = r.theme;
    if (Array.isArray(r.ind)) s.ind = cleanInd(r.ind);
    s.col = cleanCol(r.col); s.sets = cleanSets(r.sets);
    if (Array.isArray(r.watch)) { const w = [...new Set(r.watch.filter((k) => BY[k]))].slice(0, MAX_WATCH); if (w.length) s.watch = w; }
    { const w = cleanLists(r.wls); if (w) { s.wls = w; s.watch = w.l[w.a].k.slice(); } if (WSORT.includes(r.wsort)) s.wsort = r.wsort; }
    { const f = cleanFlags(r.wf), z = cleanSizes(r.gs); if (Object.keys(f).length) s.wf = f; if (Object.keys(z).length) s.gs = z; if (Number.isFinite(r.wlw) && r.wlw >= 240 && r.wlw <= 560) s.wlw = Math.round(r.wlw); }
    s.mk = cleanMk(r.mk);
    if (Array.isArray(r.sal) && typeof window !== 'undefined' && window.CPSA) s.sal = window.CPSA.clean(r.sal);   // the scripts' alerts switched on
    return s;
  }
  // "Show only this chart" (6 Dec 2026): the chart asked for takes the first place (the one a single-chart layout shows), the first
  // chart takes its place; the others stay. A small chart (narrower than 560 px or lower than 340 px) gets the short legend.
  function soloCells(cells, i) { const s = (cells || []).map((c) => Object.assign({}, c)); if (Number.isInteger(i) && i > 0 && i < s.length) [s[0], s[i]] = [s[i], s[0]]; return s; }
  const smallCell = (w, h) => w > 0 && h > 0 && (w < 560 || h < 340);
  // a phone stacks the charts of a grid (two at most) only while each gets 300 px of height; below that it shows the chart in use
  // and a switch between them (6 Dec 2026). gridH: the grid's height plus the switch's own when it shows.
  const PHONE_MAX = 2, STACK_MIN_H = 300;
  const phoneOne = (n, gridH) => n > 1 && gridH > 0 && gridH < Math.min(n, PHONE_MAX) * STACK_MIN_H;
  const noStream = (k) => FUTURES.has(k) || CRYPTO.has(k) || NOSTREAM_X.has(k);
  // a small line of the closes as an SVG path, for the stat cards (dashboard look); null with fewer than two numbers
  function spark(vals, w = 120, h = 34, pad = 2) {
    const v = (vals || []).filter(fin); if (v.length < 2) return null;
    const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
    return v.map((y, i) => (i ? 'L' : 'M') + (pad + (w - 2 * pad) * i / (v.length - 1)).toFixed(1) + ' ' + (pad + (h - 2 * pad) * (1 - (y - lo) / r)).toFixed(1)).join('');
  }
  // Use the same closed higher-timeframe preparation as the Astraea Pine editor.
  function runChartStrategy(engine, htf, script, bars, baseSec, options) {
    if (script.lang !== 'pine') return engine.run(script.lang, script.code, bars, options);
    if (!htf) throw Error('The Pine data adapter did not load. Reload the page.');
    const timeframeInputs={...(options?.timeframeInputs||{})};
    const frames=typeof htf.inputTimeframes==='function'?htf.inputTimeframes(script.code):[];
    if(options?.inputs){
      for(const req of frames){
        const label=req.title?.slice(0,40)||req.name;
        if(!Object.hasOwn(timeframeInputs,req.name)&&Object.hasOwn(options.inputs,label)&&req.options.includes(options.inputs[label]))
          timeframeInputs[req.name]=options.inputs[label];
      }
    }
    // open: the editor, the charts and the tester (22 Dec 2026). Any published script runs: request.security for every expression, tables,
    // fills, colours; what cannot be served (a market with no feed here) reads na and is named in the notes.
    const open=options?.open===true;
    const ready=open?null:htf.prepare(script.code,bars,engine,baseSec,undefined,timeframeInputs,options);
    const result=open?htf.runScript(script.code,bars,engine,baseSec,options.rows,{scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true,versionedMarginDefaults:true,budget:6e7,...options,timeframeInputs}):engine.run('pine',ready.source,ready.bars,{scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true,requireVerifiedStrategyCash:true,strictChartSyntax:true,...options,timeframeInputs,baseSec,externalSeries:ready.externalSeries});
    // The HTF binder rewrites a selected declaration to a literal to
    // prevent runtime and feed selections from disagreeing. Keep its field.
    if(Array.isArray(result.inputs))for(const req of frames){
      const k=req.title?.slice(0,40)||req.name;
      const found=result.inputs.find(row=>row.k===k&&row.kind==='timeframe');
      if(found)found.options=req.options.slice();
      else if(!result.inputs.some(row=>row.k===k))result.inputs.push({k,kind:'timeframe',def:req.defaultValue,options:req.options.slice()});
    }
    return result;
  }
  // A member's own script is worked out again over every candle it is given, so on a long chart it gets a stretch of them: the newest SCRIPT_N, or, when
  // the view is further back, a stretch around the view (23 Dec 2026, owner: with an indicator on, the chart stopped in October). n = candles on the
  // chart, a..b = the view, cur = the stretch in use as [from, to) or null. A stretch still good for the view is kept, so scrolling inside it runs nothing.
  const SCRIPT_N = 17000, SCRIPT_WARM = 1500;
  function scriptSpan(n, a, b, cur) {
    if (n <= SCRIPT_N) return [0, n];
    a = Math.max(0, Math.min(n - 1, Math.floor(a))); b = Math.max(a, Math.min(n, Math.ceil(b)));
    // a view wider than a stretch shows the script on its newer part
    if (b - a > SCRIPT_N - SCRIPT_WARM) a = b - (SCRIPT_N - SCRIPT_WARM);
    const good = (w) => (w[0] === 0 || a - w[0] >= SCRIPT_WARM) && b <= w[1];
    if (cur && cur[1] - cur[0] <= SCRIPT_N + 2000 && good(cur)) return cur;
    const last = [n - SCRIPT_N, n]; if (good(last)) return last;
    const from = Math.max(0, Math.min(n - SCRIPT_N, Math.round(a - Math.max(SCRIPT_WARM, (SCRIPT_N - (b - a)) * 0.7)))); return [from, from + SCRIPT_N];
  }
  // the script's lines on the whole chart again: empty outside its stretch. Its drawings keep the stretch's own candles (outs.bars)
  function spread(outs, w, n, bars) {
    if (w[0] === 0 && w[1] === n) return outs;
    const pad = (v) => { if (!v) return v; const o = new Array(n).fill(null); for (let i = 0; i < v.length; i++) o[w[0] + i] = v[i]; return o; }, r = outs.map((o) => ({ ...o, v: pad(o.v), cols: pad(o.cols) }));
    r.drawings = outs.drawings; r.strategy = outs.strategy; r.tiles = outs.tiles; r.alerts = outs.alerts; r.error = outs.error; r.bars = bars; r.before = w[0]; return r;
  }
  // Pure simulated marker adapter for the Add-to-chart path. Keep
  // stopless and open trades; drop legacy end-of-history force closes.
  function pineTradeMarkers(result,bars,offset,up,down){
    if(!result||!bars.length)return [];
    const seen=new Set(),out=[];
    function entry(t){
      if(!Number.isInteger(t.i)||!bars[t.i]||![-1,1].includes(t.dir))return;
      const key=t.ticket??[t.id,t.i,t.dir,t.entry].join('|');
      if(seen.has(key))return;seen.add(key);
      const buy=t.dir===1;
      out.push({time:bars[t.i].time+offset,position:buy?'belowBar':'aboveBar',shape:buy?'arrowUp':'arrowDown',color:buy?up:down,text:buy?'Sim buy':'Sim sell'});
    }
    for(const t of (result.trades||[]).slice(-150)){
      entry(t);
      if(t.why==='end'||!Number.isInteger(t.j)||!bars[t.j])continue;
      const move=t.dir*(t.exit-t.entry),change=Number.isFinite(t.pnl)?t.pnl:move;
      out.push({time:bars[t.j].time+offset,position:'inBar',shape:'circle',color:change>=0?up:down,text:'Sim exit'});
    }
    for(const t of (result.terminal?.openTrades||[]).slice(-100))entry(t);
    return out.sort((a,b)=>a.time-b.time);
  }
  // Local research receipt. Never include source, names, order ledger, or prices.
  async function runReceipt(result, candles, context, lowerCandles) {
    const n = value => Number.isFinite(value) ? value : null;
    const iso = time => Number.isFinite(time) ? new Date(time * 1000).toISOString() : null;
    const stats = sample => ({ ratedTrades: n(sample?.n), winRateFraction: n(sample?.winRate),
      averageR: n(sample?.mean), totalR: n(sample?.total), worstDrawdownR: n(sample?.maxDD) });
    async function coverage(rows) {
      if (!Array.isArray(rows) || !rows.length) return null;
      const snapshot = { count: rows.length, firstOpenUtc: iso(rows[0].time),
        lastOpenUtc: iso(rows[rows.length - 1].time), sha256: null };
      if (globalThis.crypto?.subtle) try {
        const input = JSON.stringify(rows.map(b => [b.time,b.open,b.high,b.low,b.close,n(b.volume)]));
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        snapshot.sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
      } catch { /* an unavailable fingerprint must not break reporting */ }
      return snapshot;
    }
    const settings = {};
    for (const key of ['atrN','stopK','targetR','maxBars','costPct','slipPct','spreadPts','leverage','entryK','entryWait',
      'trailK','beR','partialR','partialPct','swapLong','swapShort','stopOutPct','oos','riskPct','startBal','trendSec','baseSec']) {
      if (Number.isFinite(result.spec?.[key])) settings[key] = result.spec[key];
    }
    for (const key of ['rule','side','entryType','targetMode']) {
      const value = result.spec?.[key]; if (typeof value === 'string' && /^[a-z0-9-]+$/.test(value)) settings[key] = value;
    }
    settings.parameters = Object.fromEntries(Object.entries(result.spec?.p || {}).filter(([k,v])=>/^[a-z0-9_]+$/i.test(k)&&Number.isFinite(v)));
    const account = result.account ? { startBalance: n(result.account.startBal), returnFraction: n(result.account.ret),
      worstDrawdownFraction: n(result.account.maxDD), assumedRiskPct: n(result.account.riskPct) } : null;
    const receipt = { format: 'aureumdesk.charts-pro.receipt', version: 1, simulated: true, runAtUtc: context.runAtUtc,
      chart: { market: context.market, interval: context.interval, seconds: n(context.frameSeconds),
        feed: context.feed, replay: context.replay, openCandleMayBeIncluded: context.openCandleMayBeIncluded },
      execution: { mode: context.mode, language: context.language || null, magnifierInterval: context.lowerInterval || null,
        scriptFirst: result.scriptFirst === true, minimumTick: n(context.minTick), pointValue: n(context.pointValue) },
      settingsScope: 'Chart tester settings; script declarations and inputs are not included.', settings, summary: { executions: n(result.executionCount ?? result.trades?.length),
        withoutDefinedRisk: result.unratedTrades?.length || 0, skippedEntries: n(result.skipped),
        all: stats(result.stats), earlier: stats(result.inSample), holdout: stats(result.outSample), account },
      limits: ['Historical simulation only, not a forecast or a TradingView parity check.',
        'Fingerprints identify ordered chart input candles, not feed equivalence; no source or raw candles are included.'] };
    [receipt.chartCandles, receipt.magnifierCandles] = await Promise.all([coverage(candles),coverage(lowerCandles)]);
    return receipt;
  }
  // Compare only local receipts on proven identical closed inputs; different
  // strategies are allowed, but a matched data window is not a parity claim.
  const hashOK = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  function runCanPin(r) {
    return r?.version === 1 && r.chart?.openCandleMayBeIncluded === false &&
      hashOK(r.chartCandles?.sha256) && (!r.execution?.magnifierInterval || hashOK(r.magnifierCandles?.sha256));
  }
  function compareRunReceipts(baseline, latest) {
    if (!baseline || !latest) return null;
    const reasons = [], a = baseline.summary || {}, b = latest.summary || {};
    const fields = (a,b,keys) => keys.every(k => a?.[k] === b?.[k]);
    const coverage = (a,b) => hashOK(a?.sha256) && fields(a,b,['sha256','count','firstOpenUtc','lastOpenUtc']);
    if (!fields(baseline.chart, latest.chart,['market','interval','seconds','feed','replay'])) reasons.push('The chart, feed or replay mode changed.');
    if (baseline.chart?.openCandleMayBeIncluded !== false || latest.chart?.openCandleMayBeIncluded !== false) reasons.push('At least one run can include an open chart candle.');
    if (!hashOK(baseline.chartCandles?.sha256) || !hashOK(latest.chartCandles?.sha256)) reasons.push('A chart candle fingerprint is unavailable.');
    else if (!coverage(baseline.chartCandles, latest.chartCandles)) reasons.push('The ordered chart candles differ.');
    const x = baseline.execution || {}, y = latest.execution || {};
    if (x.magnifierInterval !== y.magnifierInterval ||
        ((x.magnifierInterval || y.magnifierInterval) && !coverage(baseline.magnifierCandles,latest.magnifierCandles)))
      reasons.push('The magnifier setting or lower candles differ.');
    if (!fields(x,y,['mode','language','minimumTick','pointValue','scriptFirst'])) reasons.push('The execution mode or contract assumptions changed.');
    const matched = reasons.length === 0;
    const sameHoldout = Number.isFinite(baseline.settings?.oos) && baseline.settings.oos === latest.settings?.oos;
    const sameAccount = a.account && b.account && fields(a.account,b.account,['startBalance','assumedRiskPct']);
    const allRated = a.withoutDefinedRisk === 0 && b.withoutDefinedRisk === 0 && a.all?.ratedTrades > 0 && b.all?.ratedTrades > 0;
    const stable = (o) => Object.entries(o || {}).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => [k,v && typeof v === 'object' ? stable(v) : v]);
    const settingsChanged = JSON.stringify(stable(baseline.settings)) !== JSON.stringify(stable(latest.settings));
    const metric = (label, av, bv, unit, compare = true) => {
      const first=Number.isFinite(av)?av:null, second=Number.isFinite(bv)?bv:null;
      return { label, baseline:first, latest:second, unit, delta:matched&&compare&&first!==null&&second!==null?second-first:null };
    };
    return { matched, reasons, settingsChanged, sameHoldout, allRated, sameAccount:!!sameAccount, rows: [
      metric('Executions',a.executions,b.executions,'count'),
      metric('Rated trades',a.all?.ratedTrades,b.all?.ratedTrades,'count'),
      metric('Total rated R',a.all?.ratedTrades ? a.all.totalR : null,b.all?.ratedTrades ? b.all.totalR : null,'R',allRated),
      metric('Holdout avg R',a.holdout?.averageR,b.holdout?.averageR,'R',sameHoldout&&allRated),
      metric('Worst rated drawdown',a.all?.ratedTrades ? a.all.worstDrawdownR : null,b.all?.ratedTrades ? b.all.worstDrawdownR : null,'R',allRated),
      metric('Account return',a.account?.returnFraction,b.account?.returnFraction,'pct',sameAccount)
    ] };
  }
  const api = { marketProfile, noStream, tickLabel, crossLabel, scaleTicks, TICK_CHARS, FUT, since, sesParts, sesJoin, clock24, clockStep, colParts, fieldOf, onClock, ZONES, zoneOk, zoneOffset, offLabel, MAX_CHARTS, MIXED, layOf, layFor, READY, readyState, SYN_KEYS, cleanSyn, IND_CATS, IND_INFO, SRC_LIST, SRC_OK, phoneOne, PHONE_MAX, STACK_MIN_H, soloCells, smallCell, CRYPTO, CRYPTO_TF, FUTURES, tfOk, yearOf, tfId, tfWhy, tfEnd, baseTf, ownSpan, ownBars, MY_TF, DESK_ADD, addDesk, MK_KEYS, cleanMk, MARKETS, BY, GROUPS, TFS, TF, TYPES, HTF, resample, htfValues, IND, DEF, labelOf, matchMarkets, parseTf, pollSec, clean, merge, fold, heikin, sma, ema, wma, stdev, bb, tr, rma, atr, rsi, macd, stoch, donch, vwap, supertrend, hma, keltner, ichimoku, adx, cci, willr, obv, mfi, cleanInd, cleanSets, tailOf, csv, cleanCol, COL_KEYS, PRESETS, lum, hexOk, sessionOf, dayRange, weekend, holiday, fmtPx, normState , spark, runChartStrategy, SCRIPT_N, scriptSpan, spread, pineTradeMarkers, runReceipt, runCanPin, compareRunReceipts, VIS, visOf, hiddenOn, lineOn, vwapBands, levelsOf, cleanDefs, quoteOf, usdLeg, instOf, tradeDays, prevDay, prevWeek, MAX_LISTS, MAX_WATCH, cleanLists, sortWatch, cleanFlags, cleanSizes, tracks, moveTrack, tradeDay, dayBreaks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.CPC = api;
})();
