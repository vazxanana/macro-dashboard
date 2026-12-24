// node --test tests/cp-ideas.test.mjs: Explore on Charts Pro (23 Dec 2026): odds, ghosts, mood, big days, the words, the clip.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), I = req('../assets/cp-ideas.js'), Y = req('../assets/cp-story.js'), C = req('../assets/cp-core.js'), T = req('../assets/pet-tasks.js');
const b = (i, o, h, l, c) => ({ time: 1.7e9 + i * 3600, open: o, high: h, low: l, close: c, volume: 1 }), flat = (n) => Array.from({ length: n }, (_, i) => b(i, 100, 101, 99, 100));

test('a trade: the stop is read first, the target pays its multiple, an unfinished one is not counted', () => {
  const B = [...flat(3), b(3, 100, 105, 97, 104)];
  assert.equal(I.trade(B, 3, 100, 98, 1, 2, 48), -1, 'one candle holds both'); assert.equal(I.trade([...flat(3), b(3, 100, 105, 99, 104)], 3, 100, 98, 1, 2, 48), 2); assert.equal(I.trade([...flat(3), b(3, 100, 101, 95, 96)], 3, 100, 102, -1, 2, 48), 2);
  assert.equal(I.trade([...flat(3), b(3, 100, 105, 99, 104)], 3, 100, 98, 1, 2, 48, true), null, 'the candle of the touch cannot pay the target'); assert.equal(I.trade(flat(10), 3, 100, 98, 1, 2, 48), null); assert.equal(I.trade(flat(10), 3, 100, 98, 1, 2, 5), 0); assert.equal(I.trade(flat(10), 3, 100, 100, 1, 2, 5), null);
});
test('odds: counted by kind, never from a candle before the signal, and the words follow the spread', () => {
  const B = [...flat(20), b(20, 100, 104, 100, 103), ...Array.from({ length: 5 }, (_, i) => b(21 + i, 103, 110, 102.5, 109))]; const o = I.breakOdds(B, [{ breakIdx: 20, dir: 1, structure: false }, { breakIdx: 25, dir: 1, structure: true }]); assert.equal(o.bo.n, 1); assert.equal(o.bo.won, 1); assert.equal(o.ch.n, 0, 'the last candle has no next open');
  const z = I.zoneOdds([...flat(20), b(20, 105, 106, 101, 104), b(21, 104, 112, 103, 111)], [{ dir: 1, lo: 99, hi: 102, touchIdx: 20 }, { dir: 1, lo: 99, hi: 102, touchIdx: null }]); assert.equal(z.n, 1); assert.equal(z.mean, 2);
  assert.equal(I.oddsWord(I.sums(Array(12).fill(2)))[0], 'few'); const half = (w, n) => I.sums([...Array(w).fill(2), ...Array(n - w).fill(-1)]); assert.equal(I.oddsWord(half(33, 100))[0], 'flat'); assert.equal(I.oddsWord(half(15, 100))[0], 'bad'); assert.equal(I.oddsWord(half(60, 100))[0], 'good'); assert.ok(Math.abs(half(1, 3).need - 1 / 3) < 1e-9);
  for (const w of ['few', 'flat', 'bad', 'good']) assert.doesNotMatch(JSON.stringify([half(5, 12), half(33, 100), half(15, 100), half(60, 100)].map(I.oddsWord)), /\bedge\b/i, w);
});
test('the study numbers on the card are the study\'s own', () => {
  const E = JSON.parse(fs.readFileSync('research/edge/structure-map/result.json', 'utf8')).events, s = JSON.stringify(E), md = fs.readFileSync('research/edge/structure-map/RESULT.md', 'utf8'), mi = (v) => '−' + Math.abs(v).toFixed(3);
  for (const [k, n] of [['bo', 'E1 BOS followed'], ['ch', 'E2 CHoCH followed']]) { const x = I.STUDY[k]; assert.ok(s.includes(String(x.n)), k); assert.ok(md.includes(`| ${n} | ${x.n.toLocaleString('en-US')} | ${mi(x.before)} | ${mi(x.after)} |`), k); }
});
test('ghosts: the same shape is found, a trade without an opening time or from the last candles is not used', () => {
  const wave = (i) => 100 + 5 * Math.sin(i / 5), B = Array.from({ length: 300 }, (_, i) => b(i, wave(i), wave(i) + .5, wave(i) - .5, wave(i))), at = (t) => Math.round((t - 1.7e9) / 3600), per = Math.round(2 * Math.PI * 5), e = 299 - per * 4, tr = (i, o = {}) => ({ open: 1.7e9 + i * 3600, close: 1.7e9 + (i + 5) * 3600, net: 10, R: 1, side: 1, ...o });
  const g = I.ghosts(B, [tr(e + 1), tr(e + 1 + 16, { net: -5 }), tr(295), { ...tr(e + 1), open: null }], at); assert.equal(g.hits.length, 1); assert.equal(g.won, 1); assert.equal(g.tried, 2); assert.ok(g.hits[0].r > .9); assert.ok(g.hits[0].path.length > 5); assert.equal(I.ghosts(flat(100), [tr(40)], at).hits.length, 0);
});
test('mood: fast, quiet, usual, and nothing when the market is closed', () => {
  const mk = (k) => Array.from({ length: 200 }, (_, i) => { const r = i > 196 ? k : 1; return b(i, 100, 100 + r, 100 - r, 100); }), now = 1.7e9 + 200 * 3600; assert.equal(I.mood(mk(3), 3600, now).k, 'fast'); assert.equal(I.mood(mk(.3), 3600, now).k, 'quiet'); assert.equal(I.mood(mk(1), 3600, now).k, 'usual'); assert.equal(I.mood(mk(3), 3600, now + 86400), null); assert.equal(I.mood(mk(3).slice(0, 30), 3600, now), null);
});
test('big days: known markets, headlines in order and inside the day', () => {
  assert.ok(I.DAYS.length >= 10); for (const d of I.DAYS) { assert.ok(C.BY[d.k], d.id); const t = d.L.map((x) => I.stamp(d.day, x[0])); assert.ok(t.every(Number.isFinite)); assert.deepEqual(t, [...t].sort((a, c) => a - c)); assert.ok(I.stamp(d.day, d.from) <= t[t.length - 1]); assert.ok(![0, 6].includes(new Date(d.day).getUTCDay()), d.id); } assert.equal(new Set(I.DAYS.map((d) => d.id)).size, I.DAYS.length);
});
test('words to the chart', () => {
  const has = (k) => !!C.BY[k], go = (q) => I.command(q, has, (x) => T.plan(x)), one = (k, tf) => ({ do: 'charts', list: [{ ...(k && { k }), ...(tf && { tf }) }] });
  for (const [q, w] of [['Gold, 15 minutes, mark the structure', [one('xau', '15m'), { do: 'markup', on: true }]], ['euro dollar one hour', [one('eurusd', '1h')]], ['dollar yen daily', [one('usdjpy', '1d')]], ['EUR/USD', [one('eurusd')]], ['the S&P', [one('spx500')]], ['fifteen minutes', [one(null, '15m')]], ['hide the zones', [{ do: 'markup', on: false }]], ['zoom out', [{ do: 'zoom', v: -1 }]], ['back to live', [{ do: 'replay', off: true }]], ['the yen shock', [{ do: 'day', id: 'yen' }]], ['good morning', []], ['', []]]) assert.deepEqual(go(q), w, q);
  assert.deepEqual(go('add rsi')[0].list, [{ t: 'rsi', n: null }]); for (const q of ['buy gold now', 'sell one lot', 'close my trade']) assert.ok(go(q).every((s) => s.do === 'charts' || s.do === 'noorder'), q + ' never becomes an order');
});
test('the clip: prices only, the count runs to the end and the words are true', () => {
  const L = Array.from({ length: 60 }, (_, i) => b(i, 100 + i * .1, 101 + i * .1, 99 + i * .1, 100.1 + i * .1)); assert.equal(Y.scene(L, 0).at, 1); assert.equal(Y.scene(L, 15).at, 60); let p = 0; for (let t = 0; t <= 15; t += .25) { const a = Y.scene(L, t).at; assert.ok(a >= p); p = a; } assert.equal(Y.lineOf('Gold', L), 'Gold is up 6.00%, near its high.');
  const now = Math.floor(1.7e9 / 86400) * 86400, D = Array.from({ length: 80 }, (_, i) => ({ time: now - 7200 + i * 300 })); assert.ok(Y.dayOf(D).every((x) => x.time >= now)); assert.equal(Y.dayOf(D.slice(0, 30)).length, 30, 'a day just begun shows the last 24 hours');
});
// 23 Dec 2026: a stop jumped by a gap was counted as exactly −1R, while the study the panel quotes books the open
test('the odds book a jumped stop at the open, for a buy and a sell, never on the entry candle', () => {
  const k = (open, high, low, close) => ({ open, high, low, close });
  assert.equal(I.trade([k(100, 101, 99, 100), k(95, 96, 94, 95)], 0, 100, 98, 1, 2, 48), -2.5);
  assert.equal(I.trade([k(100, 101, 99, 100), k(105, 106, 104, 105)], 0, 100, 102, -1, 2, 48), -2.5);
  assert.equal(I.trade([k(100, 101, 99, 100), k(99, 100, 90, 95)], 0, 100, 98, 1, 2, 48), -1);
  assert.equal(I.trade([k(97, 101, 97, 100)], 0, 100, 98, 1, 2, 48, true), -1);
});
