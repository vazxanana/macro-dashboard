// node --test tests/ms-tj.test.mjs: the pure parts of the member's journal and week brief (assets/ms-tj.js, 6 Dec 2026). Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { groupDeals, merge, stats, pickHeadlines, noted } = require('../assets/ms-tj.js');

const ACC = { id: '77', login: '1001234', live: true, currency: 'USD' };
const deal = (o) => ({ id: 'd' + Math.random(), positionId: '5', symbol: 'XAUUSD', side: 'buy', lots: 0.1, entry: 4000, exit: 4010, closedAt: '2026-12-04T10:00:00.000Z', gross: 10, swap: 0, commission: -0.5, net: 9.5, ...o });

test('a position closed in parts is one trade: lots and result summed, the exit weighted by lots, the last close time', () => {
  const t = groupDeals([deal({ lots: 0.1, exit: 4010, net: 9.5 }), deal({ lots: 0.3, exit: 4020, net: 59, closedAt: '2026-12-04T12:00:00.000Z' }), deal({ positionId: '6', side: 'sell', net: -12 })], ACC);
  assert.equal(t.length, 2);
  const p = t.find((x) => x.key === '77:5');
  assert.equal(p.lots, 0.4); assert.equal(p.net, 68.5); assert.equal(p.exit, 4017.5); assert.equal(p.closedAt, '2026-12-04T12:00:00.000Z'); assert.equal(p.parts, 2);
  assert.equal(p.src, 'ct'); assert.equal(p.ccy, 'USD'); assert.equal(p.account, '1001234'); assert.equal(p.live, true);
  assert.match(p.key, /^[0-9]{1,20}:[0-9]{1,20}$/, 'the key the journal server accepts');
});

test('the list: saved entries keep their notes and take the broker\'s facts; unsaved broker trades are pending', () => {
  const tr = groupDeals([deal({}), deal({ positionId: '9', net: -5 })], ACC);
  const rows = merge([{ id: 'e1', src: 'ct', key: '77:5', symbol: 'XAUUSD', side: 'buy', net: 1, closedAt: '2026-12-04T10:00:00.000Z', setup: 'QM' }, { id: 'e2', src: 'manual', symbol: 'NAS100', side: 'sell', net: 20, closedAt: '2026-12-05T10:00:00.000Z' }], tr);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].id, 'e2', 'newest first');
  const s = rows.find((x) => x.id === 'e1'); assert.equal(s.net, 9.5); assert.equal(s.setup, 'QM'); assert.ok(!s.pending);
  assert.equal(rows.find((x) => x.key === '77:9').pending, true);
  assert.equal(noted(s), true); assert.equal(noted(rows.find((x) => x.key === '77:9')), false);
});

test('statistics in one currency: win rate without break-evens, averages, profit factor, by setup and by plan', () => {
  const R = [{ net: 100, ccy: 'USD', setup: 'QM', plan: 'yes' }, { net: -50, ccy: 'USD', setup: 'QM', plan: 'no' }, { net: 0, ccy: 'USD' }, { net: 30, ccy: 'USD', setup: 'BO', plan: 'yes' },
    { net: 999, ccy: 'EUR' }, { net: null, ccy: 'USD', pending: true }];
  const S = stats(R);
  assert.equal(S.ccy, 'USD'); assert.equal(S.n, 4); assert.equal(S.wins, 2); assert.equal(S.losses, 1);
  assert.equal(S.winRate, 2 / 3); assert.equal(S.net, 80); assert.equal(S.avgWin, 65); assert.equal(S.avgLoss, -50); assert.equal(S.pf, 2.6); assert.equal(S.exp, 20);
  assert.equal(S.other, 1, 'the EUR trade is not summed with the dollars'); assert.equal(S.open, 1);
  assert.deepEqual(S.bySetup.map((g) => [g.k, g.n, g.net]), [['QM', 2, 50], ['BO', 1, 30]]);
  assert.deepEqual(S.byPlan.map((g) => [g.k, g.n, g.net]), [['yes', 2, 130], ['no', 1, -50]]);
  assert.equal(stats([]).n, 0); assert.equal(stats([]).winRate, null); assert.equal(stats([{ net: 5 }]).pf, null);
});

test('headlines: markets and the economy first, two an outlet at most, http(s) links only', () => {
  const P = [
    { src: 'MarketWatch', title: 'Moderate drinkers live longer', link: 'https://a/1', at: '2026-12-06T19:00:00Z' },
    { src: 'FT', title: 'Fed set to raise rates as inflation sticks', link: 'https://a/2', at: '2026-12-06T18:00:00Z' },
    { src: 'FT', title: 'Gold slips as the dollar firms', link: 'https://a/3', at: '2026-12-06T17:00:00Z' },
    { src: 'FT', title: 'Treasury yields climb', link: 'https://a/4', at: '2026-12-06T16:00:00Z' },
    { src: 'Bad', title: 'Stocks rally', link: 'javascript:alert(1)', at: '2026-12-06T20:00:00Z' },
  ];
  assert.deepEqual(pickHeadlines(P, 5).map((p) => p.link), ['https://a/2', 'https://a/3', 'https://a/1']);
  assert.deepEqual(pickHeadlines(null), []);
});

test('the Desk wires the Journal view, its links and the script; nothing in it places an order', () => {
  const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /<script src="\/assets\/ms-tj\.js" defer><\/script>/);
  assert.match(html, /<section class="view" id="v-journal" aria-label="Journal" hidden><\/section>/);
  assert.match(html, /const VIEWS = \[[^\]]*'journal'\]/);
  assert.match(html, /v === 'journal' && document.documentElement.dataset.role === 'owner'[^\n]+\/live#live-journal/);
  assert.match(html, /v === 'journal' && window\.msTradeJournal/);
  assert.ok((html.match(/href="#journal"/g) || []).length >= 3, 'header tabs, foot menu and Home places');
  const js = fs.readFileSync(new URL('../assets/ms-tj.js', import.meta.url), 'utf8');
  for (const a of js.matchAll(/action: '([a-z-]+)'/g)) assert.ok(['balances', 'summary', 'live', 'session', 'start'].includes(a[1]), 'read-only cTrader actions only: ' + a[1]);
  assert.doesNotMatch(js, /start-trade|trade-test|trade-account/);
});

// 6 Dec 2026 (owner: "On journal they can connect they ctrader from there, and hide the one in the profile to connect the bot")
test('the Journal links cTrader (view only) itself, and cTrader sends the member back to it', () => {
  const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  const js = fs.readFileSync(new URL('../assets/ms-tj.js', import.meta.url), 'utf8');
  assert.match(js, /id="tj-cn"/); assert.match(js, /action: 'session'/); assert.match(js, /action: 'start' \}/); assert.match(js, /sessionStorage\.setItem\('ms-tj-back', '1'\)/);
  assert.doesNotMatch(js, /href="#profile">Connect cTrader/); assert.match(js, /class="tj-chip tj-conn" href="#journal"/);
  assert.match(html, /tj = sessionStorage\.getItem\('ms-tj-back'\) === '1'/); assert.match(html, /history\.replaceState\(null, '', location\.pathname \+ '#journal'\)/);
  // the Profile's trading card waits for the owner's word on the Users page
  assert.match(html, /const allowed = \(A\) => !!\(A && A\.u && A\.u !== 'owner' && \(tailOf\(A\) \|\| \(A\.perms && A\.perms\.liveTrade === 'yes'\)\)\)/);
});

test('the week card leaves out money-advice letters', () => {
  const T = ['I retired at 45 with $5 million. Why can I only justify splurging?', 'My friend of 35 years is obsessed with my mortgage', 'Is it fair to ask for a loan?', 'Fed holds rates', 'IMF raises its forecast'].map((title, i) => ({ title, link: 'https://x/' + i, src: 's' + i, at: '2026-12-23' }));
  assert.deepEqual(pickHeadlines(T, 5).map((p) => p.title), ['Fed holds rates', 'IMF raises its forecast']);
});
