// node --test tests/companion-session.test.mjs: a trading session with the pet (assets/companion-session.js, 25 Dec 2026): what he understands, what he says about the trades, and when he keeps quiet
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), S = require('../assets/companion-session.js'), CT = require('../api/_ct-live.js');
const T0 = Date.UTC(2026, 11, 28, 9), pos = (id, more = {}) => ({ id, symbol: 'XAUUSD', side: 'buy', entry: 3600, sl: 3595, tp: 3615, openedAt: new Date(T0 + 60e3).toISOString(), units: 100, price: 3600, pnl: 0, atStop: -100, ...more });
const acc = (positions, more = {}) => [{ id: '11', live: false, currency: 'USD', balance: 10000, positions, ...more }];
const see = (s, list, from, sec = 6) => { const out = []; for (let i = 0; i <= sec; i += 2) out.push(...S.watch(s, list, from + i * 1000)); return out; };

test('what the person says: the session, the limits, a trade about to be taken', () => {
  for (const [q, c] of [['Start my session.', 'start'], ["Let's trade.", 'start'], ['End my session', 'end'], ['I’m done for today.', 'end'], ['How am I doing?', 'how'], ['Start a replay of yesterday', null], ['When does the London session open?', null], ['Stop', null]]) assert.equal(S.command(q), c, q);
  for (const [q, l] of [['three trades, stop at minus 2 percent', { trades: 3, loss: 2 }], ['At most two trades and one percent.', { trades: 2, loss: 1 }], ['3 trades, 2% and half a percent a trade', { risk: 0.5, trades: 3, loss: 2 }], ['No limits.', { none: true }], ['same as yesterday', { same: true }], ['What is gold?', null]]) assert.deepEqual(S.limits(q), l, q);
  const i = S.idea('I want to buy gold, stop five dollars, target 15'); assert.equal(i.market, 'xau'); assert.equal(i.side, 'buy'); assert.equal(i.stop.v, 5); assert.equal(i.target.v, 15);
  assert.equal(S.idea("I'm about to short euro yen with a 20 pip stop").market, 'eurjpy'); assert.equal(S.idea('buy gold, stop 5'), null, 'outside a session an order is not a talk'); assert.ok(S.idea('buy gold, stop 5', true));
  for (const q of ['Should I buy gold?', 'Why is gold going down?', 'Argue against buying gold', 'Alert me when gold hits 3650', 'What did gold do yesterday?', 'Gold headlines']) assert.equal(S.idea(q, true), null, q);
});
test('a stop is read as a price, a distance or pips, on the losing side', () => {
  assert.equal(S.level('xau', { v: 5, u: 'dollars' }, 3600, -1), 3595); assert.equal(S.level('xau', { v: 3590.5, u: '' }, 3600, -1), 3590.5); assert.ok(Math.abs(S.level('eurusd', { v: 20, u: '' }, 1.08, -1) - 1.078) < 1e-9); assert.ok(Math.abs(S.level('usdjpy', { v: 30, u: 'pip' }, 150, 1) - 150.3) < 1e-9); assert.equal(S.level('xau', { v: 0, u: '' }, 3600, -1), null);
});
test('the talk before a trade: the stop first, then the odds, what speaks against it, and never an order', () => {
  const t = S.idea('I want to buy gold, stop 5, target 15'), s = S.fresh(T0, { trades: 2 }), d = { price: 3600, size: 'For 1 percent of your demo account that is 0.20 lots.', against: ['CPI comes out in 20 min.', 'You are late.', 'Third.'] };
  const r = S.check(t, s, d).text; assert.match(r, /Buying Gold at 3,600, stop 3,595, target 3,615\. You aim to win 3 times what you risk/); assert.match(r, /0\.20 lots/); assert.match(r, /CPI.*You are late/); assert.doesNotMatch(r, /Third/); assert.match(r, /trade 1 of 2/); assert.match(r, /your call/);
  const bare = S.check(S.idea('I want to sell gold'), s, d); assert.equal(bare.ask, 'stop'); assert.match(bare.text, /Where is your stop\?/); assert.equal(S.check(S.idea('I want to buy gold, stop 3610'), s, d).ask, 'stop', 'a stop on the winning side'); assert.match(S.check(S.idea('I want to buy gold, stop 5, target 2'), null, d).text, /too little/);
  s.n = 2; assert.match(S.check(t, s, d).text, /^First: you already took 2 of your 2 trades\. The answer is no trade\./); assert.match(S.check(t, s, { ...d, price: null }).text, /can’t read the price/);
});
test('a trade is counted once, said once its figures are in, and a bot’s never', () => {
  const s = S.fresh(T0, { trades: 1, loss: 2 }); assert.deepEqual(see(s, acc([pos('9', { openedAt: new Date(T0 - 9e5).toISOString() }), pos('8', { bot: true })]), T0), []); assert.equal(s.n, 0, 'open before the session, or a bot’s');
  const one = acc([pos('9'), pos('1')]); assert.deepEqual(S.watch(s, one, T0 + 6e4), []); const L = see(s, one, T0 + 63e3); assert.equal(L.length, 1); assert.match(L[0], /^You bought Gold\. Trade 1 of 1\. It risks 1 percent\.$/); assert.equal(s.n, 1);
  assert.match(see(s, acc([pos('9'), pos('1'), pos('2', { sl: null, atStop: null })]), T0 + 9e4).join(' '), /That is trade 2\. You said 1 at most today\. It has no stop\. Set one now\./);
  const again = JSON.parse(JSON.stringify(s)); assert.deepEqual(see(again, acc([pos('9'), pos('1'), pos('2', { sl: null, atStop: null })]), T0 + 1e5), [], 'a page change repeats nothing');
});
test('near the stop, near the target, closed, the limit, and a bigger trade after a loss', () => {
  const s = S.fresh(T0, { trades: 5, loss: 2 }); see(s, acc([]), T0); see(s, acc([pos('1')]), T0 + 6e4);
  assert.match(see(s, acc([pos('1', { price: 3595.8, pnl: -84 })]), T0 + 7e4).join(' '), /^Gold is close to your stop\. Leave the stop where it is\.$/); assert.deepEqual(see(s, acc([pos('1', { price: 3595.5, pnl: -90 })]), T0 + 8e4), []);
  assert.deepEqual(S.watch(s, acc([]), T0 + 9e4), [], 'one look is not enough'); assert.deepEqual(S.watch(s, [{ id: '11', error: 'could not be read' }], T0 + 95e3), [], 'an account that could not be read closes nothing');
  const c = S.watch(s, acc([]), T0 + 99e3); assert.match(c.join(' '), /^Gold is closed, about minus 0\.9 percent\.$/); assert.equal(s.closed.length, 1);
  const big = pos('2', { openedAt: new Date(T0 + 12e4).toISOString(), atStop: -200, units: 200 }), L = see(s, acc([big]), T0 + 12e4); assert.match(L[0], /bigger than the one you just lost/);
  assert.match(see(s, acc([{ ...big, pnl: -70, price: 3599 }]), T0 + 13e4).join(' '), /Careful: you are at minus 1\.6 percent, and your limit is minus 2 percent/); assert.match(see(s, acc([{ ...big, pnl: -120, price: 3598.5 }]), T0 + 14e4).join(' '), /That is the limit you set\. You are done/); assert.deepEqual(see(s, acc([{ ...big, pnl: -125, price: 3598.4 }]), T0 + 15e4), []);
  assert.match(S.sum(s), /^2 trades today: 0 won, 1 lost, about minus 2\.1 percent\. 1 trade still open.*You kept to your 5 trades\. You reached your loss limit\.$/);
});
test('money is never said, and live and demo are never added together', () => {
  const s = S.fresh(T0, { loss: 5 }), two = (a, b) => [{ id: '11', live: false, currency: 'USD', balance: 10000, positions: a }, { id: '12', live: true, currency: 'USD', balance: 1000, positions: b }]; see(s, two([], []), T0);
  const L = see(s, two([pos('1', { pnl: 777 })], [pos('2', { pnl: -20, atStop: -30 })]), T0 + 6e4); const w = S.score(s); assert.equal(w.live, true); assert.ok(Math.abs(w.pct + 2) < 1e-9); L.push(...see(s, two([], []), T0 + 8e4), S.sum(s)); assert.doesNotMatch(L.join(' '), /777|\$|USD|dollar/);
});
test('a part taken off counts, and a trade from before the session only by what it did since', () => {
  const s = S.fresh(T0, {}), old = { openedAt: new Date(T0 - 9e6).toISOString() }; see(s, acc([pos('9', { ...old, pnl: 300 })]), T0); see(s, acc([pos('9', { ...old, pnl: 350 })]), T0 + 1e4); assert.ok(Math.abs(S.score(s).pct - 0.5) < 1e-9);
  const n = S.fresh(T0, {}); see(n, acc([]), T0); see(n, acc([pos('1', { pnl: 100 })]), T0 + 6e4); see(n, acc([pos('1', { pnl: 50, units: 50 })]), T0 + 7e4); assert.ok(Math.abs(S.score(n).pct - 1) < 1e-9, 'half banked, half running');
});
test('news ten minutes away, and yesterday’s levels, each once', () => {
  const s = S.fresh(T0, {}), E = [{ key: 'USD|CPI y/y', at: new Date(T0 + 9 * 6e4).toISOString() }, { key: 'AUD|Rate', at: new Date(T0 + 9 * 6e4).toISOString() }, { key: 'USD|NFP', at: new Date(T0 + 60 * 6e4).toISOString() }];
  assert.deepEqual(S.news(s, E, T0), ['USD CPI y/y in 9 minutes. Spreads widen, so wait for it.']); assert.deepEqual(S.news(s, E, T0 + 3e4), []); assert.deepEqual(S.news(s, null, T0), []);
  const y = { high: 3620, low: 3580 }; assert.deepEqual(S.levels(s, 'xau', y, 3600), []); assert.deepEqual(S.levels(s, 'xau', y, 3621), ['Gold is at yesterday’s high, 3,620.']); assert.deepEqual(S.levels(s, 'xau', y, 3619), []); assert.deepEqual(S.levels(s, 'xau', y, 3622), []); assert.deepEqual(S.levels(S.fresh(T0), 'xau', y, 3640), [], 'already beyond it at the start');
});
test('the server marks a bot’s trade and sends no label; the file places no orders; every page has it before the companion', () => {
  const st = { md: 2, spots: new Map(), positions: [{ id: '1', dir: 1, entry: 1, units: 5, bot: true }, { id: '2', dir: 1, entry: 1, units: 5, bot: false }] }, d = CT.detailOf(st).positions; assert.equal(d[0].bot, true); assert.equal('bot' in d[1], false); assert.equal(d[1].units, 5);
  const f = fs.readFileSync('assets/companion-session.js', 'utf8'); assert.deepEqual([...new Set(f.match(/action:'[^']+'/g))].sort(), ["action:'live'", "action:'obsidian-v3-all'"]);
  for (const p of ['index', 'charts-pro', 'markets', 'toolbox']) { const h = fs.readFileSync(`out/${p}.html`, 'utf8'); assert.equal((h.match(/companion-session\.js/g) || []).length, 1, p); assert.ok(h.indexOf('pet-desk.js') < h.indexOf('companion-session.js') && h.indexOf('companion-session.js') < h.indexOf('global-companion.js'), p); }
});
