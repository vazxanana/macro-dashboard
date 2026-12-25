/* X Charts extras (22 Dec 2026, owner: "Do all apart from the alert"): US releases on the candles with their numbers and what gold did
   after earlier ones, the member's own closed trades with a review, "Has this happened before?" for a chosen move, and the walk-forward
   check of the strategy tester. Display only: no order, nothing written but the two on / off switches (S.xn, S.xt in assets/charts-pro.js).
   In a replay nothing after the replay's candle is shown. The arithmetic is pure and tested by tests/cp-plus.test.mjs.
   window.CPP = { mount(host), paint(chart), openTrades, openSimilar, walk } */
(function (root) {
  'use strict';
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const sd = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
  const tOf = (a, m0 = 0) => { const s = sd(a); return s ? (mean(a) - m0) / (s / Math.sqrt(a.length)) : null; };
  const median = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };

  // ---- news ----
  const TYPE = [['CPI', /^(?!.*PCE).*\bCPI\b/i], ['NFP', /non-?farm|average hourly|unemployment rate/i], ['FOMC', /federal funds|FOMC/i], ['PCE', /\bPCE\b/i], ['PPI', /\bPPI\b/i], ['RETAIL', /retail sales/i], ['ISM', /ISM manufacturing/i], ['GDP', /\bGDP\b/i]];
  const SHORT = { CPI: 'CPI', NFP: 'Jobs', FOMC: 'Fed', PCE: 'PCE', PPI: 'PPI', RETAIL: 'Retail', ISM: 'ISM', GDP: 'GDP' }, FULL = { CPI: 'US inflation (CPI)', NFP: 'US jobs report', FOMC: 'Fed decision', PCE: 'US inflation (PCE)', PPI: 'US producer prices (PPI)', RETAIL: 'US retail sales', ISM: 'ISM manufacturing', GDP: 'US GDP' };
  const ccysOf = (k) => (/^[a-z]{6}$/.test(k) ? [...new Set([k.slice(0, 3).toUpperCase(), k.slice(3).toUpperCase(), 'USD'])] : ['USD']);
  // one list, oldest first: { t (seconds), type, ccy, title, rows: [{ name, fc, res, prev, sur }], study: the row of the release study }
  function newsList(rf, ev, k) {
    const out = [], seen = new Set(), want = ccysOf(k);
    for (const type of Object.keys((rf && rf.study) || {})) for (const r of rf.study[type].rows || []) { const t = Date.parse(r.at) / 1000; if (!Number.isFinite(t)) continue;
      seen.add(type + Math.round(t / 7200)); out.push({ t, type, ccy: 'USD', title: FULL[type] || rf.study[type].name || type, study: r, rows: (r.fields || []).map((f) => ({ name: f.name, fc: f.exp, res: f.actual == null ? null : f.actual + (f.unit === '%' ? '%' : f.unit === 'k' ? 'K' : ''), prev: f.prev == null ? null : f.prev + (f.unit === '%' ? '%' : f.unit === 'k' ? 'K' : ''), sur: f.surprise })) }); }
    const by = new Map();
    for (const e of Array.isArray(ev) ? ev : []) { const [ccy, name] = String(e.key || '').split('|'), t = Date.parse(e.at) / 1000; if (!name || !want.includes(ccy) || !Number.isFinite(t)) continue;
      const ty = ccy === 'USD' ? (TYPE.find(([, re]) => re.test(name)) || [])[0] || null : null; if (ty && [-1, 0, 1].some((d) => seen.has(ty + (Math.round(t / 7200) + d)))) continue;
      const id = ccy + '|' + (ty || name) + '|' + t, row = { name, fc: e.forecast, res: e.actual, prev: e.previous, sur: null }; if (by.has(id)) { by.get(id).rows.push(row); continue; }
      by.set(id, { t, type: ty, ccy, title: ty ? FULL[ty] : ccy + ' ' + name, rows: [row], study: null }); }
    return [...out, ...by.values()].sort((a, b) => a.t - b.t);
  }
  // what gold did on the days of the earlier releases of a type, with how sure that is. before = seconds
  function past(rf, type, before) {
    const R = ((rf && rf.study && rf.study[type] && rf.study[type].rows) || []).filter((r) => Date.parse(r.at) / 1000 < before - 86400 && Number.isFinite(r.goldDay)), g = (L) => { const a = L.map((r) => r.goldDay); return { n: a.length, mean: mean(a), t: tOf(a) }; };
    const s = (r) => r.fields && r.fields[0] && r.fields[0].surprise;
    return { n: R.length, abs: median(R.map((r) => Math.abs(r.goldDay))), up: R.length ? R.filter((r) => r.goldDay > 0).length / R.length : null, above: g(R.filter((r) => s(r) > 0)), below: g(R.filter((r) => s(r) < 0)), field: R.length && R[0].fields[0] ? R[0].fields[0].name : '' };
  }
  // the candle a moment belongs to: its index in B (whole numbers), beyond the last candle a later place, before the first null
  function place(B, t, sec) {
    if (!B.length || t < B[0].time) return null; let a = 0, z = B.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (B[m].time <= t) a = m; else z = m - 1; }
    return a === B.length - 1 && t >= B[a].time + sec ? a + Math.floor((t - B[a].time) / sec) : a;
  }
  // the first hour after a release on the candles shown (30-minute candles and lower), in percent of the price before it
  function hour(B, t, sec) {
    if (sec > 1800) return null; const i = place(B, t, sec); if (i == null || i >= B.length || B[i].time !== t || B[i].time + 3600 > B[B.length - 1].time + sec) return null;
    const w = []; for (let j = i; j < B.length && B[j].time < t + 3600; j++) w.push(B[j]); const o = w[0].open; return { net: 100 * (w[w.length - 1].close / o - 1), up: 100 * (Math.max(...w.map((b) => b.high)) / o - 1), dn: 100 * (Math.min(...w.map((b) => b.low)) / o - 1) };
  }

  // ---- the member's trades ----
  const ALIAS = { gold: 'xau', xauusd: 'xau', silver: 'xag', xagusd: 'xag', nas100: 'nas100', ustec: 'nas100', us100: 'nas100', nasdaq: 'nas100', nq: 'nas100', mnq: 'nas100', spx500: 'spx500', us500: 'spx500', sp500: 'spx500', es: 'spx500', usoil: 'wtico', wti: 'wtico', xtiusd: 'wtico', btcusd: 'btc', ethusd: 'eth', solusd: 'sol', xrpusd: 'xrp', goldusd: 'xau', xaueur: 'xaueur', xaugbp: 'xaugbp', xptusd: 'xpt', xpdusd: 'xpd', ndxusd: 'nas100', ustech: 'nas100', ustech100: 'nas100', nasdaq100: 'nas100', ut100: 'nas100', mes: 'spx500', us30: 'us30', dj30: 'us30', ws30: 'us30', us2000: 'us2000', de40: 'de40', ger40: 'de40', de30: 'de40', ger30: 'de40', uk100: 'uk100', eu50: 'eu50', stoxx50: 'eu50', fr40: 'fr40', fra40: 'fr40', jp225: 'jp225', jpn225: 'jp225', au200: 'au200', aus200: 'au200', hk50: 'hk33', hk33: 'hk33', xbrusd: 'bco', ukoil: 'bco', brent: 'bco', xngusd: 'natgas', natgas: 'natgas' };
  const marketOf = (s, has) => { const k = String(s || '').toLowerCase().split('.')[0].replace(/[^a-z0-9]/g, '').replace(/(usd|100|500)(?:m|c|r|pro|raw|cash)$/, '$1'), m = ALIAS[k] || k, z = k.replace(/(?:cash|raw|pro|ecn|m|c|i)$/, ''), q = ALIAS[z] || z; return has(m) ? m : has(q) ? q : null; };
  const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v), sec = (v) => { const t = Date.parse(v) / 1000; return Number.isFinite(t) ? t : null; };
  // journal entries first (they carry the stop, the setup and the notes), then broker trades the journal does not hold
  function trades(entries, broker, has) {
    const out = [], keys = new Set();
    for (const [L, own] of [[entries, true], [broker, false]]) for (const e of L || []) {
      if (!e) continue; const key = own ? e.tradeKey || e.key : e.key; if (key && keys.has(key)) continue; if (key) keys.add(key);
      const close = sec(e.closedAt), entry = num(e.entry), exit = num(e.exit != null ? e.exit : e.exitL ? e.exitW / e.exitL : e.exitLast), side = /^(b|l)/i.test(e.side || '') ? 1 : /^s/i.test(e.side || '') ? -1 : 0; if (close == null || !side) continue;
      const stop = num(e.stop), risk = stop != null && entry != null ? (entry - stop) * side : 0;
      out.push({ mk: marketOf(e.symbol, has), sym: String(e.symbol || ''), side, open: sec(e.openedAt), close, entry, exit, stop, lots: num(e.lots), net: num(e.net), ccy: e.ccy || null, setup: e.setup || '', R: risk > 0 && exit != null ? (exit - entry) * side / risk : null }); }
    return out.sort((a, b) => a.close - b.close);
  }
  // the broker's closing deals as trades: a position closed in parts is one trade
  // (its exit is the lot-weighted average of the parts, as in the Journal: until 24 Dec 2026 it was the last part's price alone)
  function byPosition(H, acc) {
    const m = new Map(); for (const d of H) { const k = acc.id + ':' + d.positionId, lots = +d.lots || 0, w = num(d.exit) != null ? lots : 0; let g = m.get(k); if (!g) { m.set(k, { ...d, key: k, ccy: acc.currency, xw: w * (num(d.exit) || 0), xl: w }); continue; }
      g.net = g.net == null || d.net == null ? null : g.net + d.net; g.lots = (+g.lots || 0) + lots; g.xw += w * (num(d.exit) || 0); g.xl += w; if (d.closedAt > g.closedAt) { g.closedAt = d.closedAt; if (d.exit != null) g.exit = d.exit; } }
    return [...m.values()].map(({ xw, xl, ...g }) => (xl > 0 ? { ...g, exit: +(xw / xl).toPrecision(10) } : g));
  }
  // groups of one currency's closed trades; `few` = under 20, too few to say anything; t = is the average told apart from nought
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const line = (name, L) => { const v = L.map((x) => x.net); return { name, n: L.length, won: L.filter((x) => x.net > 0).length / L.length, net: v.reduce((a, b) => a + b, 0), avg: mean(v), t: tOf(v), few: L.length < 20 }; };
  function review(T, sessionOf) {
    const W = T.filter((x) => x.net != null), cur = new Map(); for (const x of W) cur.set(x.ccy || '', (cur.get(x.ccy || '') || 0) + 1);
    const ccy = [...cur].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0], L = W.filter((x) => (x.ccy || '') === ccy), by = (f, order) => { const m = new Map(); for (const x of L) { const k = f(x); if (k) m.set(k, [...(m.get(k) || []), x]); } return [...m].map(([k, v]) => line(k, v)).sort((a, b) => (order ? order.indexOf(a.name) - order.indexOf(b.name) : b.n - a.n)); };
    const SN = { asia: 'Asia', london: 'London', ny: 'New York', late: 'After New York' }, R = L.filter((x) => x.R != null).map((x) => x.R);
    const g = { session: by((x) => SN[sessionOf(x.open != null ? x.open : x.close)], ['Asia', 'London', 'New York', 'After New York']), day: by((x) => DAY[new Date(x.close * 1000).getUTCDay()], DAY), side: by((x) => (x.side > 0 ? 'Buys' : 'Sells')), market: by((x) => x.sym), setup: by((x) => x.setup) };
    const all = L.length ? line('All', L) : null, look = Object.values(g).flat().length, sure = Object.entries(g).flatMap(([k, a]) => a.map((x) => ({ ...x, kind: k }))).filter((x) => x.n >= 20 && x.t != null && Math.abs(x.t) >= 3).sort((a, b) => Math.abs(b.t) - Math.abs(a.t));
    return { ccy, all, groups: g, look, sure, other: W.length - L.length, R: { n: R.length, mean: mean(R), t: tOf(R) }, closeOnly: L.some((x) => x.open == null) };
  }

  // ---- "Has this happened before?" ----
  // the shape of the closes from a to b (each stretch on its own scale) against every earlier stretch of the same length; the closest that do not
  // overlap; what the next h candles did in units of a usual candle, against what they did after EVERY stretch of the same candles.
  function similar(B, a, b, h, o = {}) {
    const L = b - a + 1, max = o.max || 40, floor = o.floor || 0.9; if (!(L >= 10 && L <= 300)) return { error: 'Choose a move of 10 to 300 candles.' }; if (a < L + h + 60) return { error: 'There are too few earlier candles for a move this long. Choose a shorter move or a lower timeframe.' };
    const x = B.map((q) => Math.log(q.close)), tr = B.map((q, i) => (i ? Math.max(q.high, B[i - 1].close) - Math.min(q.low, B[i - 1].close) : q.high - q.low)), atr = []; let s = 0; for (let i = 0; i < B.length; i++) { s += tr[i]; if (i >= 14) s -= tr[i - 14]; atr.push(s / Math.min(14, i + 1)); }
    const P = [0], Q = [0]; const base = x[0]; for (let i = 0; i < x.length; i++) { const v = x[i] - base; x[i] = v; P.push(P[i] + v); Q.push(Q[i] + v * v); }
    const ms = (i) => { const m = (P[i + L] - P[i]) / L; return [m, Math.sqrt(Math.max(0, (Q[i + L] - Q[i]) / L - m * m))]; }, [m0, s0] = ms(a); if (!(s0 > 0)) return { error: 'This stretch does not move.' }; const sh = []; for (let j = 0; j < L; j++) sh.push((x[a + j] - m0) / s0);
    const after = (e) => (B[e + h].close - B[e].close) / (atr[e] || 1), cand = [], all = [];
    for (let i = 14; i + L - 1 + h < a; i++) { const [m, d] = ms(i), e = i + L - 1; all.push(after(e)); if (!(d > 0)) continue; let r = 0; for (let j = 0; j < L; j++) r += sh[j] * x[i + j]; r = r / (L * d); if (r >= floor) cand.push([r, i]); }
    cand.sort((p, q) => q[0] - p[0]); const gap = Math.max(L, h), hit = []; for (const [r, i] of cand) { if (hit.length >= max) break; if (hit.every((q) => Math.abs(q.i - i) >= gap)) hit.push({ i, r, end: i + L - 1, out: after(i + L - 1) }); }
    const out = hit.map((q) => q.out), bm = mean(all), up = (v) => (v.length ? v.filter((q) => q > 0).length / v.length : null);
    return { L, h, n: hit.length, searched: all.length, hits: hit, mean: mean(out), up: up(out), base: { mean: bm, up: up(all) }, t: out.length > 1 ? tOf(out, bm) : null, path: hit.map((q) => Array.from({ length: h + 1 }, (_, j) => (B[q.end + j].close - B[q.end].close) / (atr[q.end] || 1))) };
  }
  // the honest sentence about it
  function verdict(r) {
    if (!r.n) return ['neutral', 'Nothing like it', 'No earlier stretch on these candles has this shape. That says nothing about what comes next.'];
    if (r.n < 20) return ['warn', `Only ${r.n} like it`, 'Fewer than 20 is too few to say anything. Read them as examples, not as a forecast.'];
    if (r.t == null || Math.abs(r.t) < 2) return ['neutral', 'No difference from any other stretch', 'What came after these moves cannot be told from what came after every stretch of these candles.'];
    return ['good', `Price then went ${r.mean > r.base.mean ? 'higher' : 'lower'} than usual`, 'It passes the usual test of luck once. Try enough moves and one will pass by chance, so look for it again on another market or timeframe before you believe it.'];
  }
  const pure = { byPosition, newsList, past, place, hour, trades, review, similar, verdict, marketOf, ccysOf, tOf, median };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ==================== on the page ====================
  let H = null, NEWS = null, TR = null, trWait = null; const NL = new Map();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sg = (v, d = 2) => { if (v == null || !Number.isFinite(v)) return '–'; const x = Math.abs(v).toFixed(d); return (+x ? (v > 0 ? '+' : '−') : '') + x; }, pc = (v) => (v == null ? '–' : Math.round(v * 100) + '%'), cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const when = (t, c) => { const z = c ? H.tzOf(c) : 0, d = new Date((t + z) * 1000); return d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + d.toISOString().slice(11, 16); };
  const json = (u) => fetch(u, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const nowOf = (c) => { const B = H.shown(c); return c.replay && B.length ? B[B.length - 1].time + H.tfOf(c).sec : Infinity; };
  function loadNews() { if (NEWS || H.guest) return; NEWS = { rf: null, ev: null }; Promise.all([json('/cdata/macro/redfolder.json'), json('/cdata/macro/events.json')]).then(([rf, ev]) => { NEWS = { rf, ev }; NL.clear(); H.repaint(); }); }
  const newsOf = (k) => { if (!NEWS || (!NEWS.rf && !NEWS.ev)) return []; if (!NL.has(k)) NL.set(k, newsList(NEWS.rf, NEWS.ev, k)); return NL.get(k); };
  function loadTrades() {
    if (trWait) return trWait;
    return (trWait = (async () => {
      const j = await json('/api/trade-journal'), key = 'ms-tj-ct-' + H.user; let br = []; try { const x = JSON.parse(sessionStorage.getItem(key) || 'null'); if (x && Array.isArray(x.trades)) br = x.trades; } catch (e) {}
      if (!br.length) { let ses = null; try { ses = localStorage.getItem('ms-ct-sess-' + H.user); } catch (e) {}
        if (ses) { const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify({ action: 'summary', session: ses, days: 90 }) }).then((q) => (q.ok ? q.json() : null)).catch(() => null); const acc = r && r.account;
          if (r && Array.isArray(r.history)) br = byPosition(r.history, acc || {}); } }
      TR = { list: trades(j && j.entries, br, (k) => !!H.C.BY[k]), ok: !!j }; H.repaint(); return TR;
    })());
  }
  // ---- the layer over a chart: news flags at the bottom edge, trades at their prices. Real buttons, so the keyboard and a finger reach them ----
  const layer = (c) => { if (c.plus) return c.plus; const d = document.createElement('div'); d.className = 'cp-x'; d.innerHTML = '<svg aria-hidden="true"></svg><div class="cx-n" role="group" aria-label="News on this chart"></div><div class="cx-t" role="group" aria-label="Your trades on this chart"></div>'; c.host.after(d); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n) newsCard(c, b.dataset.n.split(',').map(Number), b); else if (b.dataset.tr) tradeCard(c, +b.dataset.tr, b); }); return (c.plus = d); };
  const setBtns = (box, L) => { const cur = box.children; while (cur.length > L.length) box.lastChild.remove(); while (cur.length < L.length) { const b = document.createElement('button'); b.type = 'button'; box.append(b); } L.forEach((x, i) => { const b = cur[i]; if (b.className !== x.cls) b.className = x.cls; if (b.textContent !== x.text) b.textContent = x.text; const a = x.key; if (b.dataset[a[0]] !== a[1]) { delete b.dataset.n; delete b.dataset.tr; b.dataset[a[0]] = a[1]; b.setAttribute('aria-label', x.label); b.title = x.label; } b.style.transform = `translate(${Math.round(x.x)}px, ${Math.round(x.y)}px)`; }); };
  function paint(c) {
    if (!H) return; const S = H.S, k = S.cells[c.i] && S.cells[c.i].k, on = c.i < S.n, sec0 = H.tfOf(c).sec, B = on ? H.shown(c) : [], ts = c.chart.timeScale(), r = B.length ? ts.getVisibleLogicalRange() : null, wantN = S.xn && !H.guest && sec0 <= 86400, wantT = S.xt && !H.guest && !H.view;
    if (wantN) loadNews(); if (wantT && !TR) loadTrades(); if (!c.plus && !(wantN || wantT)) return; const d = layer(c), W = c.host.clientWidth - c.chart.priceScale('right').width(), PH = H.paneH(c), N = [], T = []; let svg = '';
    d.style.width = W + 'px'; if (r && W > 0) {
      const X = (i) => ts.logicalToCoordinate(i), at = (t) => { const i = place(B, t, sec0); return i == null || i < r.from - 1 || i > r.to + 1 ? null : X(i); }, end = nowOf(c);
      if (wantN) { let last = null; const L = newsOf(k); L.forEach((e, j) => { if (sec0 >= 86400 && !['CPI', 'NFP', 'FOMC'].includes(e.type)) return; if (c.replay && e.t > end + 5 * 86400) return; const x = at(e.t); if (x == null || x < 4 || x > W - 4) return;
        if (last && x - last.x0 < 30) { last.ids.push(j); return; } N.push((last = { x0: x, ids: [j], e })); });
        for (const q of N) { const many = q.ids.length > 1, nm = many ? String(q.ids.length) : SHORT[q.e.type] || q.e.ccy, soon = q.e.t > Math.min(end, Date.now() / 1000); q.text = nm; q.cls = 'nf' + (soon ? ' soon' : ''); q.key = ['n', q.ids.join()]; q.label = many ? q.ids.length + ' releases, first ' + q.e.title : q.e.title + ', ' + when(q.e.t, c); q.x = q.x0; q.y = PH - 26; svg += `<line class="nl" x1="${q.x0.toFixed(1)}" x2="${q.x0.toFixed(1)}" y1="0" y2="${PH - 26}"/>`; } }
      if (wantT && TR) TR.list.forEach((t, j) => { if (t.mk !== k || t.close > end || T.length >= 120) return; const x = at(t.close), y = t.exit == null ? null : c.series.priceToCoordinate(t.exit); if (x == null || y == null || x < 2 || x > W - 2 || y < 6 || y > PH - 6) return;
        const x0 = t.open == null ? null : at(t.open), y0 = t.entry == null ? null : c.series.priceToCoordinate(t.entry), c0 = t.net == null ? '' : cls(t.net); if (y0 != null) svg += `<line class="tl ${c0}" x1="${(x0 == null ? x - 22 : x0).toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x.toFixed(1)}" y2="${x0 == null ? y0.toFixed(1) : y.toFixed(1)}"/>`;
        T.push({ x, y, cls: 'tm ' + c0, text: t.side > 0 ? '▲' : '▼', key: ['tr', String(j)], label: `${t.side > 0 ? 'Buy' : 'Sell'} ${t.sym}, closed ${when(t.close, c)}${t.net == null ? '' : ', ' + sg(t.net) + ' ' + (t.ccy || '')}` }); });
    }
    const s = d.firstChild; s.setAttribute('width', Math.max(0, W)); s.setAttribute('height', Math.max(0, PH)); if (s.dataset.k !== svg) { s.dataset.k = svg; s.innerHTML = svg; } setBtns(d.children[1], N); setBtns(d.children[2], T);
  }
  function newsCard(c, ids, b) {
    const k = H.S.cells[c.i].k, L = newsOf(k), end = nowOf(c), B = H.shown(c), gold = k === 'xau';
    const one = (e) => { const out = e.t < end && e.t <= Date.now() / 1000, hidden = !out && c.replay && e.t <= Date.now() / 1000, p = e.type && NEWS.rf ? past(NEWS.rf, e.type, Math.min(e.t, end)) : null, m = out ? hour(B, e.t, H.tfOf(c).sec) : null;
      const side = (g, w) => (g.n < 5 ? '' : `<li>${w} than forecast, ${g.n} times: <b class="${cls(g.mean)}">${sg(g.mean)}%</b> on average${g.t != null && Math.abs(g.t) >= 2 ? '' : ', no clear lean'}</li>`);
      return `<section><h3>${esc(e.title)}</h3><p class="cx-w">${when(e.t, c)}${out ? '' : hidden ? ' · after the replay\'s candle, so the result is hidden' : ' · not out yet'}</p>
        <table><thead><tr><th></th><th>Forecast</th><th>Result</th><th>Before</th></tr></thead><tbody>${e.rows.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td>${esc(x.fc == null ? '–' : x.fc)}</td><td><b>${esc(out && x.res != null ? x.res : '–')}</b></td><td>${esc(x.prev == null ? '–' : x.prev)}</td></tr>`).join('')}</tbody></table>
        ${m ? `<p>${esc(H.C.labelOf(k))} in the hour after: <b class="${cls(m.net)}">${sg(m.net)}%</b>, between ${sg(m.dn)}% and ${sg(m.up)}%.</p>` : ''}${gold && out && e.study && Number.isFinite(e.study.goldDay) && e.t + 86400 < end ? `<p>Gold that day: <b class="${cls(e.study.goldDay)}">${sg(e.study.goldDay)}%</b>.</p>` : ''}
        ${p && p.n >= 10 ? `<h4>Gold on the ${p.n} earlier release days</h4><ul><li>A usual day moved ${p.abs.toFixed(2)}%, up on ${pc(p.up)} of them</li>${side(p.above, esc(p.field) + ' higher')}${side(p.below, esc(p.field) + ' lower')}</ul>` : ''}</section>`; };
    const pop = H.openPop(ids.slice(0, 6).map((i) => L[i]).filter(Boolean).map(one).join('') + '<p class="cx-f">What happened before, not a forecast.</p>', b, 'cx-pop'); pop.setAttribute('aria-label', 'News');
  }
  function tradeCard(c, j, b) {
    const t = TR.list[j], d = H.C.BY[t.mk] ? H.C.BY[t.mk].dec : 2, px = (v) => (v == null ? '–' : H.C.fmtPx(v, d));
    const pop = H.openPop(`<h3>${t.side > 0 ? 'Buy' : 'Sell'} ${esc(t.sym)}</h3><p class="cx-w">Closed ${when(t.close, c)}</p><table><tbody><tr><th scope="row">Entry</th><td>${px(t.entry)}</td></tr><tr><th scope="row">Exit</th><td>${px(t.exit)}</td></tr>${t.stop != null ? `<tr><th scope="row">Stop</th><td>${px(t.stop)}</td></tr>` : ''}${t.lots != null ? `<tr><th scope="row">Lots</th><td>${t.lots}</td></tr>` : ''}<tr><th scope="row">Result</th><td><b class="${cls(t.net)}">${sg(t.net)} ${esc(t.ccy || '')}</b>${t.R == null ? '' : ` (${sg(t.R, 1)}R)`}</td></tr>${t.setup ? `<tr><th scope="row">Setup</th><td>${esc(t.setup)}</td></tr>` : ''}</tbody></table><button type="button" data-rv>Review all my trades</button>`, b, 'cx-pop');
    pop.onclick = (e) => { if (e.target.closest('[data-rv]')) openTrades(b); };
  }
  // ---- the review of the member's trades ----
  async function openTrades(anchor) {
    let all = false; const S = H.S, k = () => S.cells[S.act].k; const pop = H.openPop('<h3>Your trades</h3><p class="cx-w" role="status">Reading your journal…</p>', anchor, 'cx-pop cx-rv');
    await loadTrades(); if (pop.hidden || !pop.classList.contains('cx-rv')) return;
    const tab = (name, L) => (L.length < 2 ? '' : `<h4>${name}</h4><table><thead><tr><th></th><th>Trades</th><th>Won</th><th>Average</th><th>Total</th></tr></thead><tbody>${L.slice(0, 8).map((x) => `<tr${x.few ? ' class="few"' : ''}><th scope="row">${esc(x.name)}</th><td>${x.n}</td><td>${pc(x.won)}</td><td class="${x.few ? '' : cls(x.avg)}">${sg(x.avg)}</td><td>${sg(x.net, 0)}</td></tr>`).join('')}</tbody></table>`);
    const draw = () => { const M = TR.list.filter((t) => all || t.mk === k()), r = review(M, H.C.sessionOf), a = r.all, nm = H.C.labelOf(k()), sw = `<label><input type="checkbox" data-xt${S.xt ? ' checked' : ''}> Show them on the charts</label>`;
      const seg = `<div class="cx-s" role="group" aria-label="Which trades"><button type="button" data-w="0" aria-pressed="${!all}">${esc(nm)}</button><button type="button" data-w="1" aria-pressed="${all}">All markets</button></div>`;
      if (!a) { pop.innerHTML = `<h3>Your trades</h3>${TR.list.length ? seg : ''}<p>${!TR.ok ? 'Your journal could not be read just now. Try again in a minute.' : TR.list.length ? `No closed trades on ${esc(nm)} yet.` : 'No closed trades yet. Add one in the <a href="/#journal">Journal</a>, or connect cTrader there (view only) and they come in by themselves.'}</p>${sw}`; return; }
      const few = a.n < 20, s = r.sure[0], head = few ? ['warn', `${a.n} trade${a.n === 1 ? '' : 's'}: too few to judge`, 'From about 20 trades the averages start to mean something, from 100 they are worth acting on.'] : s ? [s.avg > 0 ? 'good' : 'bad', `${s.name}: ${s.avg > 0 ? 'your best clear result' : 'where you clearly lose'}`, `${s.n} trades, ${sg(s.avg)} ${esc(r.ccy)} on average. It is unlikely to be luck, even though ${r.look} groups were compared.`] : ['neutral', 'Nothing stands out yet', `No session, day, side, market or setup can be told from luck across the ${r.look} groups compared.`];
      pop.innerHTML = `<h3>Your trades</h3>${seg}<div class="cx-v ${head[0]}" role="status"><b>${esc(head[1])}</b><span>${head[2]}</span></div><div class="cx-k"><div><span>Trades</span><b>${a.n}</b></div><div><span>Won</span><b>${pc(a.won)}</b></div><div><span>Average</span><b class="${cls(a.avg)}">${sg(a.avg)}</b></div><div><span>Total ${esc(r.ccy)}</span><b class="${cls(a.net)}">${sg(a.net, 0)}</b></div></div>${sw}
        ${tab('By session', r.groups.session)}${tab('By weekday', r.groups.day)}${tab('Buys and sells', r.groups.side)}${all ? tab('By market', r.groups.market) : ''}${tab('By setup', r.groups.setup)}
        <p class="cx-f">After costs, in ${esc(r.ccy || 'the account currency')}. Grey rows have fewer than 20 trades.${r.closeOnly ? ' Trades read from the broker are sorted by the time they closed.' : ''}${r.other ? ` ${r.other} trades in another currency are left out.` : ''}${r.R.n >= 5 ? ` With a stop noted: ${r.R.n} trades, ${sg(r.R.mean)}R on average.` : ''} Only you see this.</p>`; };
    draw(); H.placePop(); pop.onclick = (e) => { const w = e.target.closest('[data-w]'); if (w) { all = w.dataset.w === '1'; draw(); const f = pop.querySelector(`[data-w="${all ? 1 : 0}"]`); if (f) f.focus(); } }; pop.onchange = (e) => { if (e.target.hasAttribute('data-xt')) { S.xt = e.target.checked; H.save(); H.repaint(); } };
  }
  // ---- "Has this happened before?" ----
  function openSimilar(anchor) {
    const c = H.act(), S = H.S, k = S.cells[c.i].k, tf = H.tfOf(c); let len = 40, h = 20, pick = null, res = null, busy = false, B0 = null;
    const pop = H.openPop('', anchor, 'cx-pop cx-sm'); const btn = (g, v, on, l) => `<button type="button" data-${g}="${v}" aria-pressed="${on}">${l}</button>`;
    const draw = () => H.keepFocus(() => { const r = res, V = r && !r.error ? verdict(r) : null; pop.innerHTML = `<h3>Has this happened before?</h3><p class="cx-w">${esc(H.C.labelOf(k))}, ${esc(tf.l)}. Earlier moves of the same shape, and what came next.</p><h4>The move</h4><div class="cx-s" role="group" aria-label="The move">${[20, 40, 80].map((n) => btn('l', n, !pick && len === n, 'Last ' + n)).join('')}${btn('p', 1, !!pick, 'Pick on the chart')}</div>${pick ? `<p class="cx-w">${when(pick[0], c)} to ${when(pick[1], c)}</p>` : ''}<h4>Look ahead</h4><div class="cx-s" role="group" aria-label="Candles after">${[5, 10, 20, 50].map((n) => btn('h', n, h === n, n + ' candles')).join('')}</div><button type="button" class="go" data-go${busy ? ' disabled' : ''}>${busy ? 'Looking through the history…' : 'Search'}</button>
      ${r && r.error ? `<p role="status">${esc(r.error)}</p>` : ''}${V ? `<div class="cx-v ${V[0]}" role="status"><b>${esc(V[1])}</b><span>${esc(V[2])}</span></div><div class="cx-k"><div><span>Found</span><b>${r.n}</b></div><div><span>Then rose</span><b>${pc(r.up)}</b></div><div><span>Any stretch</span><b>${pc(r.base.up)}</b></div><div><span>t</span><b>${r.t == null ? '–' : sg(r.t, 1)}</b></div></div>${r.n ? fan(r) : ''}${r.n ? `<h4>The closest</h4><div class="cx-l">${r.hits.slice(0, 6).map((q, i) => `<button type="button" data-i="${i}"><b>${when(B0[q.i].time, c)}</b><span>${Math.round(q.r * 100)}% alike, then <i class="${cls(q.out)}">${sg(q.out, 1)}</i></span></button>`).join('')}</div>` : ''}<p class="cx-f">${r.searched.toLocaleString('en-US')} stretches searched, ${when(B0[0].time, c).slice(5, 16)} onwards. Moves are counted in usual candles (14-candle average range), before costs.</p>` : ''}`; });
    const fan = (r) => { const all = r.path.flat(), hi = Math.max(1, ...all), lo = Math.min(-1, ...all), X = (j) => (300 * j / r.h).toFixed(1), Y = (v) => (100 - 100 * (v - lo) / (hi - lo)).toFixed(1), P = (a) => a.map((v, j) => X(j) + ',' + Y(v)).join(' '), mid = Array.from({ length: r.h + 1 }, (_, j) => median(r.path.map((p) => p[j])));
      return `<figure><svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="What came after each of the ${r.n} moves; the middle path ends at ${sg(mid[r.h], 1)}">${`<line x1="0" x2="300" y1="${Y(0)}" y2="${Y(0)}"/>`}${r.path.slice(0, 40).map((p) => `<polyline points="${P(p)}"/>`).join('')}<polyline class="m" points="${P(mid)}"/></svg><figcaption>The next ${r.h} candles after each one. Thick line: the middle of them, ${sg(mid[r.h], 1)} at the end.</figcaption></figure>`; };
    const same = () => H.act() === c && S.cells[c.i].k === k && H.tfOf(c) === tf && !pop.hidden && pop.classList.contains('cx-sm');
    async function go() { busy = true; res = null; draw(); if (!c.replay) await H.loadHistory(c, 6000); if (!same()) return; await new Promise((ok) => setTimeout(ok, 20)); const B = H.shown(c), z = pick ? B.findIndex((b) => b.time === pick[1]) : B.length - 1, a = pick ? B.findIndex((b) => b.time === pick[0]) : z - len + 1; B0 = B; res = a < 0 || z < 0 ? { error: 'That move is no longer on the chart. Pick it again.' } : similar(B, a, z, h); busy = false; draw(); H.placePop(); }
    draw(); H.placePop();
    pop.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
      if (D.l) { len = +D.l; pick = null; res = null; draw(); } else if (D.h) { h = +D.h; res = null; draw(); } else if (D.go != null) go();
      else if (D.p) { H.closePop(); H.note('Click the first candle of the move, then its last one. Esc stops.'); pickTwo(c, (T) => { openSimilar(anchor); openSimilar.set(T); }); }
      else if (D.i) { const q = res.hits[+D.i]; H.closePop(); c.chart.timeScale().setVisibleLogicalRange({ from: q.i - res.L, to: q.end + res.h + res.L }); H.note('From ' + when(B0[q.i].time, c) + ', and what came after.'); } };
    openSimilar.set = (T) => { pick = T; draw(); go(); };
  }
  // ---- "Why did it move?" (25 Dec 2026): one candle, and what was published around it (api/ai-tools.js). A link in time, never called the cause ----
  function pickWhy() {
    const c = H.act(); if (H.guest) return; H.note('Tap the candle you want explained. Esc stops.'); let from = null;
    const down = (e) => { from = [e.clientX, e.clientY]; }, stop = () => { c.host.removeEventListener('pointerdown', down, true); c.host.removeEventListener('click', hit, true); c.xPick = null; };
    const hit = (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return; const B = H.shown(c), i = c.chart.timeScale().coordinateToLogical(e.clientX - c.host.getBoundingClientRect().left), b = i == null ? null : B[Math.round(i)]; if (!b) return;
      const x = e.clientX, y = e.clientY; stop(); setTimeout(() => showWhy(c, B, Math.round(i), x, y), 0); };
    if (c.xPick) c.xPick(); c.xPick = stop; c.host.addEventListener('pointerdown', down, true); c.host.addEventListener('click', hit, true);
  }
  async function showWhy(c, B, i, x, y) {
    const b = B[i], k = H.S.cells[c.i].k, sec = H.tfOf(c).sec, to = b.time + sec, pct = 100 * (b.close / b.open - 1), prev = B.slice(Math.max(0, i - 50), i).map((q) => q.high - q.low), usual = prev.length >= 20 ? prev.reduce((a, v) => a + v, 0) / prev.length : 0, size = usual ? (b.high - b.low) / usual : null;
    const at = { getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0, x, y }), contains: () => false, setAttribute() {}, removeAttribute() {}, focus() {}, isConnected: true, closest: () => null };
    const head = `<h3>Why did it move?</h3><p class="cx-w">${esc(H.C.labelOf(k))}, ${esc(H.tfOf(c).l)} candle of ${when(b.time, c)}</p><p><b class="${cls(pct)}">${sg(pct)}%</b> from open to close${size == null ? '' : `, ${size.toFixed(1)} times the size of a usual candle here`}.</p>`;
    const pop = H.openPop(head + '<p role="status">Looking at what came out…</p>', at, 'cx-pop cx-why'); pop.setAttribute('aria-label', 'Why did it move');
    let html; if (sec > 7 * 86400) html = '<p role="status">This works on candles up to a week. Pick a smaller timeframe.</p>';
    else if (c.replay && to > nowOf(c)) html = '<p role="status">That candle has not closed in the replay yet.</p>';
    else { let j = null; try { const r = await fetch('/api/ai-tools', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ do: 'why', k, label: H.C.labelOf(k), from: b.time, to, pct }), signal: AbortSignal.timeout(60000) }); j = await r.json().catch(() => null); if (!r.ok) j = { error: j && j.error }; } catch (e) { j = null; }
      const L = (j && j.items) || [];
      html = !j || j.error ? `<p role="status">${esc((j && j.error) || 'That could not be read just now. Try again in a minute.')}</p>` : `${j.text ? `<div class="cx-v" role="status"><b>What may have moved it</b><span>${esc(j.text)}</span></div>` : ''}${L.length ? `<h4>What came out around it</h4><ul class="cx-wl">${L.map((q, n) => `<li${(j.picks || []).includes(n + 1) ? ' class="on"' : ''}><time>${when(q.t, c).slice(-5)}</time> ${q.url ? `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.text)}</a>` : esc(q.text)} <small>${q.kind === 'release' ? 'Release' : esc(q.src || 'Headline')}</small></li>`).join('')}</ul>` : '<p role="status">No release or headline on file around this candle.</p>'}${j.covered === false ? '<p class="cx-w">Headlines are kept for three days, so for this candle only the dated releases could be checked.</p>' : ''}<p class="cx-f">Things that happened at the same time. That does not prove a cause.</p>`; }
    if (pop.hidden || !pop.classList.contains('cx-why')) return; pop.innerHTML = head + html; H.placePop();
  }
  // two candles chosen on the chart. The page's own clicks are read: the chart library drops a second click made within half a second
  function pickTwo(c, done) {
    const T = []; let from = null; const down = (e) => { from = [e.clientX, e.clientY]; }, stop = () => { c.host.removeEventListener('pointerdown', down, true); c.host.removeEventListener('click', hit, true); c.xPick = null; };
    const hit = (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return; const B = H.shown(c), i = c.chart.timeScale().coordinateToLogical(e.clientX - c.host.getBoundingClientRect().left); if (i == null || !B[Math.round(i)]) return; const t = B[Math.round(i)].time; if (t === T[0]) return;
      T.push(t); if (T.length < 2) { H.note('Now its last candle.'); return; } stop(); T.sort((x, y) => x - y); setTimeout(() => done(T), 0); };
    if (c.xPick) c.xPick(); c.xPick = stop; c.host.addEventListener('pointerdown', down, true); c.host.addEventListener('click', hit, true);
  }
  // ---- the walk-forward check: the tester's own worker, so the page stays smooth ----
  function walk(bars, spec) {
    const src = [...document.scripts].map((s) => s.src).find((s) => /\/cp-strategy\.js/.test(s)); if (!src) return Promise.resolve({ error: 'The tester did not load. Reload the page.' });
    return new Promise((ok) => { const w = new Worker(src + (src.includes('?') ? '&' : '?') + 'discovery=1'), done = (r) => { clearTimeout(id); w.terminate(); ok(r); }, id = setTimeout(() => done({ error: 'This took too long. Use fewer candles.' }), 60000); w.onmessage = (e) => done(e.data); w.onerror = () => done({ error: 'The check could not run. Try again.' }); w.postMessage({ mode: 'walk', bars, spec }); });
  }
  function walkView(w, B) {
    if (!w) return ''; if (w.error) return `<p class="none" role="status">${esc(w.error)}</p>`; const s = w.stats, done = w.folds.filter((f) => f.pick && f.validation && f.validation.n), good = s.n >= 30 && s.t >= 2;
    const head = !done.length ? ['neutral', 'No setting paid on the training part', 'There was nothing to carry forward, so there is no result.'] : s.n < 30 ? ['warn', 'Too few trades to judge', 'Load more candles or use a lower timeframe.'] : good ? ['good', 'It kept paying on candles it had not seen', 'This is the hardest check here. Follow it on paper before you trust it.'] : s.mean > 0 ? ['neutral', 'Slightly up, but it could be luck', 'The average on unseen candles is not clear of nought.'] : ['bad', 'It stopped paying on candles it had not seen', 'The good settings were fitted to the past.'];
    return `<section class="st-card" data-walkcard><h4 class="gh first">Walk forward</h4><div class="cx-v ${head[0]}" role="status"><b>${head[1]}</b><span>${head[2]}</span></div><table class="st cmp"><thead><tr><th>Unseen part</th><th>Best before</th><th>Trades</th><th>Avg R</th></tr></thead><tbody>${w.folds.map((f) => `<tr><th scope="row">${when(B[f.start].time).slice(5, 16)} to ${when(B[Math.max(0, f.end - 1)].time).slice(5, 16)}</th><td>${f.pick ? `${f.pick.targetR}R, stop ${f.pick.stopK}` : 'none paid'}</td><td>${f.validation ? f.validation.n : '–'}</td><td class="${f.validation ? cls(f.validation.mean) : ''}">${f.validation && f.validation.n ? sg(f.validation.mean) : '–'}</td></tr>`).join('')}</tbody></table><p class="meta">${done.length ? `${s.n} trades on unseen candles, ${sg(s.mean)}R on average, t ${sg(s.t, 1)}. ${w.efficiency == null ? '' : `It kept ${Math.round(100 * w.efficiency)}% of what it made in training. `}` : ''}Three times over, the stop and target are chosen on the earlier candles only and then traded on the next ones. The newest part of the candles stays untouched.</p></section>`;
  }
  root.CPP = Object.assign({ mount(h) { H = h; }, paint, mine: () => (H && !H.guest && !H.view ? loadTrades().then((x) => x.list) : Promise.resolve([])), openTrades, openSimilar, pickWhy, walk, walkView, stopPick(c) { if (c.xPick) { c.xPick(); return true; } return false; } }, pure);
})(typeof window !== 'undefined' ? window : globalThis);
