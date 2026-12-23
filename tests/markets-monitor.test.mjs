// The monitor (12 Dec 2026): every market of the Markets page in one table, as a terminal's monitor shows a watchlist.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const one = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };
const line = (re) => { const m = re.exec(js); return m ? m[0] : ''; };
const ema = new Function(line(/  function ema\(xs, n\)[^\n]*/) + '\nreturn ema;')();
const num = (v) => v != null && isFinite(+v);
const sgn = (v) => (v < 0 ? '−' : '+');
const pcFn = new Function('num', 'sgn', 'return ' + line(/var pc = (function[^\n]*\});/).replace(/^var pc = /, '').replace(/;$/, ''))(num, sgn);
const clsFn = new Function('num', 'return ' + line(/var cls = (function[^\n]*\});/).replace(/^var cls = /, '').replace(/;$/, ''))(num);
const M = new Function('ema', 'num', 'esc', 'MCOLS', one('monStats') + one('monSpark') + 'var monHeat = ' + line(/function monHeat\(v, scale\)[^\n]*/).replace(/^function monHeat\(v, scale\)/, 'function (v, scale)') + ';\nreturn { monStats: monStats, monSpark: monSpark, monHeat: monHeat };')(ema, num, (s) => String(s), []);

const day = 86400, T0 = Date.UTC(2025, 0, 2) / 1000;
const series = (n, f) => Array.from({ length: n }, (_, i) => { const c = f(i); return { time: T0 + i * day, open: c, high: c * 1.01, low: c * 0.99, close: c }; });

test('the statistics: last, the changes over 1 day, 1 week, 1 month, 3 months and a year, the year so far, the 52-week range and the trend', () => {
  const D = series(400, (i) => 100 + i), s = M.monStats(D), last = 499;
  assert.equal(s.last, last); assert.ok(Math.abs(s.d1 - (499 / 498 - 1)) < 1e-12); assert.ok(Math.abs(s.w1 - (499 / 492 - 1)) < 1e-12);
  assert.ok(Math.abs(s.m1 - (499 / 469 - 1)) < 1e-12); assert.ok(Math.abs(s.m3 - (499 / 408 - 1)) < 1e-12); assert.ok(Math.abs(s.y1 - (499 / 134 - 1)) < 1e-12);
  assert.equal(s.trend, 1); assert.ok(s.pos > 0.97 && s.pos <= 1); assert.equal(s.sp.length, 40);
  const yrStart = D.filter((b) => new Date(b.time * 1000).getUTCFullYear() < new Date(D[399].time * 1000).getUTCFullYear()).pop().close; assert.ok(Math.abs(s.ytd - (499 / yrStart - 1)) < 1e-12);
  assert.equal(M.monStats(series(400, (i) => 500 - i)).trend, -1);
});

test('too few candles give nothing, a short history gives a trend of none and unavailable returns when the necessary history is missing', () => {
  assert.equal(M.monStats(series(10, () => 1)), null); assert.equal(M.monStats(null), null);
  const s = M.monStats(series(40, (i) => 50 + i)); assert.equal(s.trend, 0); assert.equal(s.y1, null); assert.equal(s.ytd,null); assert.equal(s.pos,null);
});

test('the sparkline is one path inside its box, green up and red down, and the heat grows with the move up to a cap', () => {
  const up = M.monSpark([1, 2, 3, 4]), down = M.monSpark([4, 3, 2, 1]);
  assert.match(up, /<svg class="sp" viewBox="0 0 84 22"/); assert.match(up, /var\(--up\)/); assert.match(down, /var\(--down\)/); assert.equal(M.monSpark([1, 2]), '');
  for (const m of up.matchAll(/(\d+\.\d),(\d+\.\d)/g)) { assert.ok(+m[1] >= 0 && +m[1] <= 84 && +m[2] >= 0 && +m[2] <= 22); }
  assert.equal(M.monHeat(0.0001, 0.02), ''); assert.match(M.monHeat(0.01, 0.02), /var\(--up\) 18%/); assert.match(M.monHeat(-0.5, 0.02), /var\(--down\) 36%/); assert.equal(M.monHeat(null, 0.02), '');
  assert.equal(clsFn(0.01), 'up'); assert.equal(clsFn(-0.01), 'down'); assert.equal(pcFn(0.0123, 2), '+1.23%');
});

test('the page has the mode switch, the table with sortable headings and a screen-reader caption, and a click on a row opens the market', () => {
  assert.match(html, /id="mode-one" aria-pressed="true"/); assert.match(html, /id="mode-mon" aria-pressed="false"/); assert.match(html, /<section class="card glass" id="mk-mon"[^>]*hidden>/);
  assert.match(html, /<caption class="sr">/); assert.match(html, /id="mon-h"/); assert.match(html, /id="mon-b"/);
  assert.match(js, /th\('pos', '52-week range'\)/); assert.match(js, /aria-sort=/); assert.equal(js.match(/bars\(k, '1d', MON_N\)/g).length, 2); assert.ok(+/MON_N = (\d+)/.exec(js)[1] * 5 / 6 >= 330, 'a full year of trading days once the Sunday stubs are dropped'); assert.match(js, /while \(active < 5 && idx < keys\.length\)/);
  assert.match(js, /if \(push && \(MONS\.on \|\| PAN\.on\)\) setMode\(false\);/); assert.match(js, /searchParams\.set\('view', 'monitor'\)/); assert.match(js, /initTabs\(\);\n\s+initMonitor\(\);/);
  assert.doesNotMatch(js, /localStorage\.setItem\('(?!mkLast|mkHz|mkSp|mkTab|mkWatch|mkAlerts|mkPanels|mkRisk|mkIdeas|mkFxh)/);
});

test('the movers: the biggest risers and fallers over the period, none that did not move, markets without a figure left out', () => {
  const mv = new Function('num', one('monMovers') + 'return monMovers;')(num);
  const mk = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ k, name: k.toUpperCase() }));
  const rows = { a: { d1: 0.03 }, b: { d1: -0.02 }, c: { d1: 0 }, d: { d1: 0.01 }, e: { err: true } };
  const r = mv(rows, mk, 'd1', 5);
  assert.deepEqual(r.up.map((x) => x.k), ['a', 'd']); assert.deepEqual(r.down.map((x) => x.k), ['b']); assert.equal(r.n, 4);
  assert.equal(mv(rows, mk, 'd1', 1).up.length, 1); assert.deepEqual(mv({}, mk, 'd1', 5).up, []);
  assert.match(html, /id="mon-mv"/); assert.match(js, /body\.innerHTML = html; drawMovers\(\);/);
});

test('the month names are not overwritten by the monitor\'s state (a date read "Fri 11 undefined" when both were called MON)', () => {
  assert.equal((js.match(/^\s*var MON = /gm) || []).length, 1, 'one MON');
  assert.match(js, /var MON = \['Jan'/); assert.match(js, /var MONS = \{ ser: \{\}, wl: false, calHi: true, on: false/);
});

test('the economic calendar: the next seven days by time, high impact only or with medium, and what was released in the last two days', () => {
  const calAll = new Function('num', one('calAll') + 'return calAll;')(num);
  const now = 1000000, H = 3600, cal = [
    { title: 'CPI', country: 'USD', at: now + 2 * H, impact: 'High', forecast: '0.3%', previous: '0.2%', actual: '' }, { title: 'Retail', country: 'GBP', at: now + 1 * H, impact: 'Medium' },
    { title: 'Minor', country: 'EUR', at: now + 3 * H, impact: 'Low' }, { title: 'Far', country: 'JPY', at: now + 9 * 86400, impact: 'High' },
    { title: 'Jobs', country: 'CAD', at: now - 3 * H, impact: 'High', forecast: '10K', previous: '5K', actual: '12K' }, { title: 'Old', country: 'CAD', at: now - 3 * 86400, impact: 'High' }, { title: '', country: 'USD', at: now + H, impact: 'High' }];
  const hi = calAll(cal, now, true, 7); assert.deepEqual(hi.next.map((e) => e.title), ['CPI']); assert.deepEqual(hi.recent.map((e) => e.title), ['Jobs']); assert.equal(hi.recent[0].ac, '12K');
  assert.deepEqual(calAll(cal, now, false, 7).next.map((e) => e.title), ['Retail', 'CPI']); assert.deepEqual(calAll(null, now, true).next, []);
  assert.match(html, /id="mon-cal"/); assert.match(js, /S\.cdat = c; drawNow\(\); if \(MONS\.on\)/);
});

test('the rates monitor: policy rate, the year\'s change, the ten-year yield, its slope, inflation and the real rate, highest rate first', () => {
  const rm = new Function('num', one('ratesMon') + 'return ratesMon;')(num);
  const cbr = { rates: { USD: { rate: 3.875, y1: 4.375 }, TRY: { rate: 38, y1: 50 }, JPY: { rate: 0.5, y1: 0.25 }, XXX: { rate: null } } };
  const wd = { ccys: { USD: { y10: { v: 4.2 }, cpi: { v: 3 } }, TRY: { cpi: { v: 33 } } } };
  const r = rm(cbr, wd); assert.deepEqual(r.map((x) => x.cc), ['TRY', 'USD', 'JPY']);
  assert.equal(r[1].d12, -50); assert.ok(Math.abs(r[1].slope - 0.325) < 1e-9); assert.ok(Math.abs(r[1].real - 0.875) < 1e-9);
  assert.equal(r[0].y10, null); assert.equal(r[0].slope, null); assert.equal(r[0].real, 5); assert.equal(r[2].cpi, null); assert.deepEqual(rm(null, null), []);
  assert.match(html, /id="mon-rt-b"/); assert.match(js, /if \(MONS\.on\) \{ drawCal\(\); drawRates\(\);/);
});

test('top news: one story named by several markets once, with its markets, the widest first and then the newest', () => {
  const f = new Function(one('newsAll') + 'return newsAll;')(), by = { a: 1, b: 1, c: 1 };
  const N = { a: [{ title: 'Wide', link: 'x', at: '2026-12-10T00:00:00Z' }, { title: 'Old', link: 'o', at: '2026-12-01T00:00:00Z' }], b: [{ title: 'Wide', link: 'x', at: '2026-12-10T00:00:00Z' }, { title: 'New', link: 'n', at: '2026-12-11T00:00:00Z' }], c: [{ title: 'Wide', link: 'x' }, { title: '' }] };
  const r = f(N, by, 15); assert.deepEqual(r.map((x) => x.title), ['Wide', 'New', 'Old']); assert.deepEqual(r[0].ks, ['a', 'b', 'c']); assert.equal(f(N, by, 2).length, 2); assert.deepEqual(f(null, by, 5), []);
  assert.match(html, /id="mon-nw-b"/); assert.match(js, /drawRates\(\); drawUs\(\); drawTopNews\(\);/);
});

test('the watchlist: what was stored is read back with unknown, repeated and non-text entries dropped; the star, the sidebar group and the monitor filter exist', () => {
  const wp = new Function(one('watchParse') + 'return watchParse;')(), by = { eur: 1, xau: 1, btc: 1 };
  assert.deepEqual(wp('["xau","nope","xau",5,"btc"]', by), ['xau', 'btc']); assert.deepEqual(wp('not json', by), []); assert.deepEqual(wp('{"a":1}', by), []); assert.deepEqual(wp(null, by), []);
  assert.equal(wp(JSON.stringify(Array.from({ length: 100 }, (_, i) => 'k' + i)), Object.fromEntries(Array.from({ length: 100 }, (_, i) => ['k' + i, 1]))).length, 60);
  assert.match(html, /id="m-star"/); assert.match(html, /id="mon-f"/); assert.match(js, /Your watchlist<\/p>/); assert.match(js, /localStorage\.setItem\('mkWatch'/);
  assert.match(js, /initWatch\(\); initFx\(\);\n\s+initTabs\(\);/);
});

test('price alerts: read back with bad entries dropped, hit at or above / at or below, wired to the quote and a once-a-minute check; a banner and a form exist', () => {
  const ap = new Function('num', one('alertParse') + 'return alertParse;')(num), hit = new Function('num', one('alertHit').replace(/^\s*function alertHit/, 'function alertHit') + 'return alertHit;')(num);
  const by = { xau: 1, btc: 1 };
  const r = ap('[{"k":"xau","d":"a","p":3800,"id":"i1"},{"k":"nope","d":"a","p":1},{"k":"btc","d":"z","p":1},{"k":"btc","d":"b","p":-5},{"k":"btc","d":"b","p":"45000"}]', by);
  assert.deepEqual(r.map((x) => [x.k, x.d, x.p]), [['xau', 'a', 3800], ['btc', 'b', 45000]]); assert.deepEqual(ap('bad', by), []);
  assert.equal(hit({ d: 'a', p: 100 }, 100), true); assert.equal(hit({ d: 'a', p: 100 }, 99.9), false); assert.equal(hit({ d: 'b', p: 100 }, 100), true); assert.equal(hit({ d: 'b', p: 100 }, 100.1), false); assert.equal(hit({ d: 'a', p: 1 }, null), false);
  assert.match(html, /id="al-add"/); assert.match(html, /id="al-banner"/); assert.match(js, /alertCheck\(S\.k, S\.last\);/); assert.match(js, /setInterval\(function \(\) \{ if \(!document\.hidden && ALERTS\.length\) alertPoll\(\); \}, 60000\)/); assert.match(js, /localStorage\.setItem\('mkAlerts'/);
});

test('the panels: four markets, the saved choice first, the rest filled from the open market and a few defaults without repeats; a line from the closes', () => {
  const by = Object.fromEntries(['xau', 'eur', 'nas100', 'btc', 'jpy', 'bco', 'spx500', 'us30'].map((k) => [k, 1]));
  const pd = new Function(one('panelDefaults') + 'return panelDefaults;')(), pl = new Function(one('panelLine') + 'return panelLine;')();
  assert.deepEqual(pd(null, 'us30', by), ['us30', 'xau', 'eur', 'nas100']); assert.deepEqual(pd(['btc', 'nope', 'btc'], 'xau', by), ['btc', 'xau', 'eur', 'nas100']);
  assert.deepEqual(pd(['btc', 'jpy', 'bco', 'spx500', 'xau'], 'xau', by), ['btc', 'jpy', 'bco', 'spx500']); assert.equal(new Set(pd(['xau', 'xau', 'xau'], 'xau', by)).size, 4);
  assert.equal(pl([1], 240, 60), ''); assert.match(pl([1, 2, 3, 4], 240, 60), /<svg class="pl"/); assert.match(pl([4, 3, 2], 240, 60), /var\(--down\)/);
  assert.match(html, /id="mode-pan"/); assert.match(html, /id="pan-b"/); assert.match(js, /if \(PAN\.on\) drawPanels\(\);/); assert.match(js, /localStorage\.setItem\('mkPanels'/);
});

test('the market regime: the plain word from the VIX, high-yield spread and stress index percentiles; too few gauges say nothing', () => {
  const rr = new Function('num', one('regimeRead') + 'return regimeRead;')(num);
  const mk = (a, b, c) => ({ vix: { pct: a }, hy: { pct: b }, stress: { pct: c } });
  assert.equal(rr(mk(94, 99, 90)).word, 'Stressed'); assert.equal(rr(mk(70, 60, 65)).word, 'Nervous'); assert.equal(rr(mk(50, 40, 45)).word, 'Normal'); assert.equal(rr(mk(10, 5, 20)).word, 'Calm');
  assert.equal(rr(mk(94, 99, 90)).score, 94); assert.equal(rr({ vix: { pct: 50 } }), null); assert.equal(rr(null), null); assert.equal(rr({ vix: { pct: 90 }, hy: { pct: 80 } }).word, 'Stressed');
  assert.match(html, /id="mon-rg-b"/); assert.match(js, /drawTopNews\(\); drawRegime\(\);/);
});

test('the risk planner: units from the account, the risk share and the stop distance; a stop is required; targets and the normal day are read', () => {
  const rc = new Function('num', one('riskCalc') + 'return riskCalc;')(num);
  const b = rc({ acct: 10000, riskPct: 1, entry: 3700, stop: 3680, target: 3760, norm: 60 });
  assert.equal(b.long, true); assert.equal(b.risk, 100); assert.equal(b.units, 5); assert.equal(b.dist, 20); assert.equal(b.value, 18500); assert.equal(b.r2, 3740); assert.equal(b.rr, 3); assert.ok(Math.abs(b.nd - 1 / 3) < 1e-9); assert.match(b.note, /Tight/);
  const s = rc({ acct: 10000, riskPct: 0.5, entry: 100, stop: 105, norm: 1 }); assert.equal(s.long, false); assert.equal(s.units, 10); assert.equal(s.r1, 95); assert.equal(s.r3, 85); assert.match(s.note, /Wide/);
  assert.match(rc({ acct: 10000, riskPct: 1, entry: 100, stop: '' }).err, /needs a stop/); assert.match(rc({ acct: 10000, riskPct: 1, entry: 100, stop: 100 }).err, /cannot be at the entry/);
  assert.match(rc({ acct: 0, riskPct: 1, entry: 100, stop: 90 }).err, /account/); assert.match(rc({ acct: 1, riskPct: 101, entry: 100, stop: 90 }).err, /share/);
  assert.match(rc({ acct: 10000, riskPct: 1, entry: 100, stop: 90, target: 95 }).tgErr, /above the entry/); assert.match(rc({ acct: 10000, riskPct: 1, entry: 100, stop: 110, target: 105 }).tgErr, /below the entry/);
  assert.match(html, /id="rk-s"/); assert.match(js, /localStorage\.setItem\('mkRisk'/);
});

test('the volatility column: the typical day over the last 20 days and against the year; the correlation matrix pairs markets on the days both traded', () => {
  const D = Array.from({ length: 300 }, (_, i) => { const c = 100 * Math.pow(i < 280 ? 1.002 : 1.02, 1) ** 0 * (1 + (i < 280 ? 0.002 : 0.02) * (i % 2 ? 1 : -1)); return { time: T0 + i * day, open: c, high: c, low: c, close: c }; });
  const st = M.monStats(D); assert.ok(st.v20 > 0.03 && st.vr > 1.3, 'a recent burst of movement shows as above the year'); assert.equal(M.monStats(series(40, (i) => 50 + i)).vr, null);
  const cm = new Function('pearson', one('corrMatrix') + one('corrPairs') + 'return { corrMatrix: corrMatrix, corrPairs: corrPairs };')(new Function('a', 'b', 'var n = a.length; if (n < 20) return null; var ma = a.reduce(function (s, x) { return s + x; }, 0) / n, mb = b.reduce(function (s, x) { return s + x; }, 0) / n, sab = 0, saa = 0, sbb = 0; for (var i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); } return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null;'));
  const mk = (f) => { let c = 100; return Array.from({ length: 100 }, (_, i) => [1000 + i, (c *= 1 + f(i))]); };
  const ser = { a: mk((i) => 0.01 * Math.sin(i)), b: mk((i) => 0.02 * Math.sin(i)), c: mk((i) => -0.01 * Math.sin(i)), d: mk((i) => 0.01 * Math.cos(i * 1.7)) };
  const keys = ['a', 'b', 'c', 'd'], m = cm.corrMatrix(ser, keys, 60);
  assert.equal(m[0][0], 1); assert.ok(m[0][1] > 0.99); assert.ok(m[0][2] < -0.99); assert.equal(m[0][1], m[1][0]); assert.ok(Math.abs(m[0][3]) < 0.5);
  const p = cm.corrPairs(m, keys); assert.deepEqual([p.up[0].a, p.up[0].b], ['a', 'b']); assert.ok(p.down.length >= 2); assert.equal(cm.corrMatrix({ a: [], b: [] }, ['a', 'b'], 60)[0][1], null);
  assert.match(html, /id="mon-cr-b"/); assert.match(js, /th\('v20', 'Typical day'\)/);
});

test('the Now strip: which sessions are open on a weekday, the forex week closed from Friday evening to Sunday evening, and the next high-impact release of the market\'s currencies', () => {
  const f = new Function(line(/  var SESS = [^\n]*/) + '\n' + one('sessionNow') + one('nextEvent') + '\nreturn { sessionNow: sessionNow, nextEvent: nextEvent };')();
  let r = f.sessionNow(new Date(Date.UTC(2026, 11, 16, 14, 30))); assert.deepEqual(r.open, ['London', 'New York']); assert.equal(r.overlap, true); assert.match(r.word, /most liquid/);
  r = f.sessionNow(new Date(Date.UTC(2026, 11, 16, 3, 0))); assert.deepEqual(r.open, ['Sydney', 'Tokyo']); assert.equal(r.overlap, false);
  r = f.sessionNow(new Date(Date.UTC(2026, 11, 16, 20, 0))); assert.deepEqual(r.open, ['New York']); assert.match(r.word, /only major session/);
  for (const d of [new Date(Date.UTC(2026, 11, 12, 12, 0)), new Date(Date.UTC(2026, 11, 18, 22, 5)), new Date(Date.UTC(2026, 11, 13, 21, 0))]) { r = f.sessionNow(d); assert.equal(r.closed, true); assert.deepEqual(r.open, []); }
  assert.equal(f.sessionNow(new Date(Date.UTC(2026, 11, 13, 22, 30))).closed, false);
  const now = 1000, cal = [{ title: 'CPI', country: 'USD', at: 1000 + 3600, impact: 'High' }, { title: 'Late', country: 'USD', at: 1000 + 90000, impact: 'High' }, { title: 'Minor', country: 'USD', at: 1000 + 60, impact: 'Low' }, { title: 'BoJ', country: 'JPY', at: 1000 + 600, impact: 'High' }, { title: 'OPEC', country: 'ALL', at: 1000 + 7200, impact: 'High' }];
  assert.equal(f.nextEvent(cal, ['USD'], now, 86400).title, 'CPI'); assert.equal(f.nextEvent(cal, ['JPY', 'USD'], now, 86400).title, 'BoJ'); assert.equal(f.nextEvent(cal, ['EUR'], now, 86400).title, 'OPEC'); assert.equal(f.nextEvent(cal, ['USD'], now, 60), null); assert.equal(f.nextEvent(null, ['USD'], now, 86400), null);
  assert.match(html, /id="now"/); assert.match(js, /setInterval\(drawNow, 60000\)/);
});

test('Before you act also says how busy the market is against its year and the mood of the markets (members see the mood)', () => {
  const dp = one('drawPlan');
  assert.match(dp, /How busy it is/); assert.match(dp, /v1 >= 1\.3/); assert.match(dp, /Market mood/); assert.match(dp, /regimeRead\(c\.kd\.series\)/); assert.match(dp, /monStats\(S\.D\)/);
});

test('what stands out: an outsized move against the market\'s own typical day, 52-week extremes, a busy spell and a fresh trend flip, strongest first', () => {
  const so = new Function('num', one('standOut') + 'return standOut;')(num);
  const mk = ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => ({ k, name: k.toUpperCase() }));
  const base = { last: 1, d1: 0.001, v20: 0.01, vr: 1, pos: 0.5, trend: 1, tr10: 1 };
  const rows = { a: { ...base, d1: 0.04 }, b: { ...base, pos: 0.99 }, c: { ...base, pos: 0.01 }, d: { ...base, vr: 2 }, e: { ...base, trend: -1, tr10: 1 }, f: { ...base, d1: 0.02 } };
  const r = so(rows, mk), kinds = r.map((x) => x.k + ':' + x.kind);
  assert.equal(r[0].k, 'a'); assert.match(r[0].text, /rose 4\.0% today, 4\.0 times a typical day/);
  assert.ok(kinds.includes('b:high') && kinds.includes('c:low') && kinds.includes('d:busy') && kinds.includes('e:flip')); assert.ok(!kinds.includes('f:move'), '2 typical days is not outsized');
  assert.match(r.find((x) => x.k === 'e').text, /crossed below its 200-day/); assert.equal(so({ a: { err: true }, b: { ...base } }, mk).length, 0); assert.deepEqual(so({}, mk), []);
  assert.match(html, /id="mon-so"/); assert.match(js, /drawCorrMx\(\); drawFx\(\); drawStand\(\);/); assert.match(js, /tr10:n >= 210/);
});

test('trade ideas: read back with bad entries dropped (a stop on the wrong side is not an idea); followed in R, with a close through the stop or the target counting', () => {
  const f = new Function('num', one('ideaParse') + one('ideaStatus') + 'return { ideaParse: ideaParse, ideaStatus: ideaStatus };')(num), by = { xau: 1, btc: 1 };
  const r = f.ideaParse(JSON.stringify([{ id: 'a', k: 'xau', sd: 'b', e: 100, st: 90, t: 130, u: 2, at: 5 }, { k: 'xau', sd: 'b', e: 100, st: 110 }, { k: 'nope', sd: 's', e: 1, st: 2 }, { k: 'btc', sd: 's', e: 100, st: 105 }, { k: 'btc', sd: 'x', e: 1, st: 2 }, { k: 'btc', sd: 's', e: 100, st: 0 }]), by);
  assert.deepEqual(r.map((x) => [x.k, x.sd, x.e, x.st, x.t]), [['xau', 'b', 100, 90, 130], ['btc', 's', 100, 105, null]]); assert.deepEqual(f.ideaParse('nope', by), []);
  const buy = { sd: 'b', e: 100, st: 90, t: 130, u: 2 }, sell = { sd: 's', e: 100, st: 110, t: 70, u: 1 };
  let s = f.ideaStatus(buy, 105, []); assert.equal(s.state, 'open'); assert.equal(s.r, 0.5); assert.equal(s.tR, 3); assert.equal(s.risk, 20);
  s = f.ideaStatus(buy, 95, []); assert.equal(s.r, -0.5); s = f.ideaStatus(buy, 89, []); assert.equal(s.state, 'stop'); assert.equal(s.r, -1);
  s = f.ideaStatus(buy, 120, [131]); assert.equal(s.state, 'target'); assert.equal(s.r, 3); s = f.ideaStatus(buy, 120, [88, 131]); assert.equal(s.state, 'stop', 'the stop came first');
  s = f.ideaStatus(sell, 90, []); assert.equal(s.r, 1); s = f.ideaStatus(sell, 111, []); assert.equal(s.state, 'stop'); s = f.ideaStatus(sell, 70, []); assert.equal(s.state, 'target'); assert.equal(s.r, 3);
  s = f.ideaStatus({ sd: 'b', e: 100, st: 90, t: null, u: null }, 150, []); assert.equal(s.state, 'open'); assert.equal(s.r, 5); assert.equal(s.tR, null); assert.equal(f.ideaStatus(buy, null, []).r, null);
  assert.match(html, /id="mon-id-b"/); assert.match(js, /id="rk-save"/); assert.match(js, /localStorage\.setItem\('mkIdeas'/);
});

test('today\'s brief: the next high-impact releases of any currency in the next 24 hours, soonest first, at most three', () => {
  const be = new Function('num', one('briefEvents') + 'return briefEvents;')(num), now = 1000, H = 3600;
  const cal = [{ title: 'B', country: 'GBP', at: now + 5 * H, impact: 'High' }, { title: 'A', country: 'USD', at: now + 1 * H, impact: 'High' }, { title: 'Low', country: 'USD', at: now + 2 * H, impact: 'Low' }, { title: 'Far', country: 'JPY', at: now + 30 * H, impact: 'High' },
    { title: 'Past', country: 'EUR', at: now - H, impact: 'High' }, { title: 'C', country: 'ALL', at: now + 6 * H, impact: 'High' }, { title: 'D', country: 'CAD', at: now + 7 * H, impact: 'High' }, { title: 'D2', country: 'CAD', at: now + 7 * H, impact: 'High' }, { title: 'D3', country: 'CAD', at: now + 7 * H, impact: 'High' }];
  const r = be(cal, now, 3); assert.deepEqual(r.map((x) => x.title), ['A', 'B', 'C']); assert.equal(r[2].ccy, ''); assert.equal(be(cal, now, 5).length, 4); assert.equal(be(cal, now, 5)[3].more, 2, 'three releases at one time are one line'); assert.deepEqual(be(null, now, 3), []);
  assert.match(html, /id="mon-br"/); assert.match(js, /drawIdeas\(\); drawBrief\(\);/); assert.match(one('drawBrief'), /standOut\(MONS\.rows, MK\)/);
});

test('market monitor filters combine and keep unavailable values last in either direction', () => {
  const { monScope,monSortRows } = new Function(one('monScope')+one('monSortRows')+'return {monScope,monSortRows};')();
  const btc={ k:'btc', name:'Bitcoin', grp:'Crypto', tag:'BTC' }, eth={k:'eth',name:'Ether',grp:'Crypto',tag:'ETH'}, xau={k:'xau',name:'Gold',grp:'Metals',tag:'XAU'};
  const list=[btc,eth,xau], rows={btc:{last:5},eth:{err:true},xau:{last:2}};
  assert.deepEqual(monScope(list,['btc','xau'],true,'Crypto','BÍTC'),[btc]);
  assert.deepEqual(monScope(list,['btc'],true,'Metals',''),[]);
  assert.deepEqual(monSortRows(list,rows,'last',1),[xau,btc,eth]);
  assert.deepEqual(monSortRows(list,rows,'last',-1),[btc,xau,eth]);
});

test('out-of-order daily data cannot drive a market reading, and a long gap cannot masquerade as a daily move', () => {
  const dup=series(35,(i)=>100+i); dup[34].time=dup[33].time;
  assert.equal(M.monStats(dup),null);
  const gap=series(35,(i)=>100+i); gap[34].time+=20*day;
  const r=M.monStats(gap);
  assert.equal(r.d1,null);assert.equal(r.w1,null);assert.equal(r.at,gap[34].time);
  const flat=M.monStats(series(220,()=>100)); assert.equal(flat.trend,0);
});

test('visible monitor CSV has calendar timestamp and named feed, without inventing failed-row values', () => {
  const f=new Function(one('monSource')+one('monCSV')+'return monCSV;')();
  const mk=[{k:'btc',name:'Bitcoin',tag:'BTC',grp:'Crypto',kr:'XBTUSD'},{k:'xau',name:'Gold',tag:'XAU',grp:'Metals'}];
  const csv=f(mk,{btc:{at:T0,last:200,d1:0},xau:{err:true}});
  assert.match(csv,/last daily UTC/);
  assert.match(csv,/"Kraken","available","2025-01-02T00:00:00.000Z","200","0"/);
  assert.match(csv,/"OANDA","unavailable","","",""/);
});

test('monitor excludes an active or explicitly unfinished daily candle',()=>{
  const f=new Function(one('monClosed')+'return monClosed;')();
  const D=[{time:0},{time:day,live:true},{time:2*day,confirmed:false},{time:3*day,complete:false},{time:4*day}];
  assert.deepEqual(f(D,4*day+1),[D[0]]);
  assert.deepEqual(f(D,5*day),[D[0],D[4]]);
});
test('a page left open reads again: every 10 minutes, at the start of a UTC day, after a minute when something is missing (23 Dec 2026)', () => {
  const upDue = new Function(one('upDue') + '\nreturn upDue;')(), t = Date.UTC(2026, 11, 23, 12, 0);
  assert.equal(upDue(t + 59e3, t, true), false); assert.equal(upDue(t + 60e3, t, true), true); assert.equal(upDue(t + 9 * 60e3, t, false), false); assert.equal(upDue(t + 600e3, t, false), true);
  const late = Date.UTC(2026, 11, 23, 23, 59, 50); assert.equal(upDue(late + 15e3, late, false), true, 'the previous close changes at midnight UTC');
});

test('an alert whose price was only touched between two looks still fires, and an old touch does not (23 Dec 2026)', () => {
  const f = new Function('num', one('alertHit') + one('alertWas') + one('alertRead') + 'return { was: alertWas, read: alertRead };')(num), b = (time, high, low) => ({ time, high, low });
  const C = [b(60, 105, 99), b(120, 101, 99), b(180, 104, 97)];
  assert.deepEqual(f.was({ d: 'a', p: 103, c: 100 }, C), { t: 180, p: 104 }, 'the 105 came before the alert was set'); assert.deepEqual(f.was({ d: 'b', p: 98, c: 100 }, C), { t: 180, p: 97 });
  assert.equal(f.was({ d: 'a', p: 106, c: 1 }, C), null); assert.equal(f.was({ d: 'a', p: 103, c: 0 }, C), null, 'an alert of the older kind has no start: the price now only'); assert.equal(f.was({ d: 'a', p: 1, c: 5 }, null), null);
  assert.deepEqual(f.read(60), ['1m', 4]); assert.equal(f.read(10 * 3600)[0], '5m'); assert.deepEqual(f.read(90 * 86400), ['1h', 1000]);
});
test('a saved idea sees a stop or a target reached inside a day, not only at its close', () => {
  const f = new Function('num', one('ideaStatus') + 'return ideaStatus;')(num), buy = { sd: 'b', e: 100, st: 90, t: 130, u: 1 }, sell = { sd: 's', e: 100, st: 110, t: 70, u: 1 };
  assert.equal(f(buy, 105, [[106, 89]]).state, 'stop'); assert.equal(f(buy, 105, [[131, 99]]).state, 'target'); assert.equal(f(buy, 105, [[131, 89]]).state, 'stop', 'both in one day: the stop'); assert.equal(f(buy, 105, [[129, 91]]).state, 'open');
  assert.equal(f(sell, 95, [[111, 94]]).state, 'stop'); assert.equal(f(sell, 95, [[101, 69]]).state, 'target');
});
test('the risk planner names the currency the account must be in, as the paper account reads it', () => {
  const quote = Function('return ' + /const QUOTE = (\{[^}]*\})/.exec(fs.readFileSync(new URL('../assets/cp-core.js', import.meta.url), 'utf8'))[1])(), mine = Function('return ' + /var RK_CCY = (\{[^}]*\})/.exec(js)[1])();
  const W = { EUR: 'euros', GBP: 'pounds', CHF: 'Swiss francs', AUD: 'Australian dollars', HKD: 'Hong Kong dollars', SGD: 'Singapore dollars' };
  for (const [k, c] of Object.entries(quote)) if (!/yb$/.test(k)) assert.equal(mine[k], W[c], k);
});
