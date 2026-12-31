// node --test tests/bot-guard.test.mjs: the risky-trade alert, the daily loss limit and the Sunday message, offline
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), G = require('../api/_bot-guard.js'), W = require('../api/_bot-week.js'), P = require('../api/push.js');
const d1 = () => { const sql = new DatabaseSync(':memory:'); return { raw: sql, prepare(q) { let a = []; const s = { bind(...v) { a = v; return s; }, async first() { return sql.prepare(q).get(...a) ?? null; }, async run() { return { meta: { changes: Number(sql.prepare(q).run(...a).changes) } }; }, async all() { return { results: sql.prepare(q).all(...a) }; } }; return s; } }; };
const NOW = Date.parse('2026-12-28T10:03:00Z'), old = new Date(NOW - 3600e3).toISOString();
const pos = (o = {}) => ({ id: 'p1', symbol: 'XAUUSD', side: 'buy', sl: 3990, openedAt: old, pnl: 0, atStop: -100, ...o });
const acc = (o = {}) => ({ key: 'k1', id: '77', kind: 'demo', balance: 10000, floating: 0, today: { net: 0, n: 0 }, positions: [], ...o });
const pass = async (db, list, now = NOW, u = 'owner') => { const said = []; const r = await G.run({ db, u, now, read: async () => list, tell: async (m) => { said.push(m); } }); return { r, said }; };

test('no stop, or more at risk than the limit: told once a trade, without a balance or an account number', async () => {
  const db = d1(), list = [acc({ positions: [pos(), pos({ id: 'p2', sl: null, atStop: null }), pos({ id: 'p3', atStop: -300 }), pos({ id: 'p4', atStop: null }), pos({ id: 'p5', sl: null, openedAt: new Date(NOW - 20e3).toISOString() })] })];
  const a = await pass(db, list); assert.deepEqual(a.said.map((m) => m.title), ['No stop: XAUUSD buy', 'Big risk: XAUUSD buy']); assert.match(a.said[1].body, /3\.0%/); assert.doesNotMatch(JSON.stringify(a.said), /10000|77|k1/);
  assert.equal((await pass(db, list, NOW + 3e5)).said.length, 1, 'only the fresh one, once it has gone over a minute without a stop');
  await G.set(db, 'owner', { bigBps: 0, brakeBps: 0 }); assert.equal((await pass(db, [acc({ key: 'k9', positions: [pos({ sl: null })] })])).said.length, 0);
});
test('a message that could not be sent is tried again', async () => {
  const db = d1(), list = [acc({ positions: [pos({ sl: null })] })]; await assert.rejects(G.run({ db, u: 'owner', now: NOW, read: async () => list, tell: async () => { throw Error('down'); } })); assert.equal((await pass(db, list)).said.length, 1);
});
test('the daily limit: closed and open together, demo only, until the UTC day ends; off until set', async () => {
  const db = d1(), down = acc({ balance: 9800, today: { net: -200, n: 2 }, floating: -110, positions: [pos({ pnl: -110 })] });
  await pass(db, [down]); assert.deepEqual(await G.held(db, NOW), []);
  await G.set(db, 'owner', { bigBps: 200, brakeBps: 300 });
  const a = await pass(db, [down, acc({ ...down, key: 'live', id: '9', kind: 'live' })]); assert.deepEqual(await G.held(db, NOW), [{ key: 'k1', id: '77', lostBps: 310 }]); assert.equal(a.said.length, 1); assert.match(a.said[0].body, /3\.1%.*3%.*keep their stops/);
  assert.equal((await pass(db, [acc()], NOW + 3e5)).said.length, 0); assert.ok(await G.isHeld(db, 'k1', NOW + 3e5), 'a recovery the same day does not start the bots again');
  assert.ok(!await G.isHeld(db, 'k1', NOW + 864e5));
  await G.set(db, 'owner', { bigBps: 200, brakeBps: 500 }); assert.ok(!await G.isHeld(db, 'k1', NOW), 'a higher limit lets it go on');
});
test('a figure that was not read is never a zero, and holds nothing', async () => {
  for (const o of [{ today: null }, { balance: null }, { floating: null, positions: [pos()] }, { error: 'x' }]) assert.equal(G.look(acc(o), 200, NOW).lostBps, null);
  const db = d1(); await G.set(db, 'owner', { bigBps: 200, brakeBps: 50 }); await pass(db, [acc({ today: null, floating: -5000, positions: [pos()] })]); assert.deepEqual(await G.held(db, NOW), []);
  assert.equal(await G.run({ db, u: 'owner', now: NOW, read: async () => null, tell: async () => assert.fail() }), null);
});
test('another account with full access gets the alert, never the owner\'s limit; settings are checked', async () => {
  const db = d1(); await G.set(db, 'owner', { bigBps: 200, brakeBps: 50 }); const a = await pass(db, [acc({ key: 'm', balance: 9000, today: { net: -1000, n: 1 }, positions: [pos({ sl: null })] })], NOW, 'macro'); assert.equal(a.said.length, 1); assert.deepEqual(await G.held(db, NOW), []);
  for (const o of [{}, { bigBps: 10, brakeBps: 0 }, { bigBps: 200, brakeBps: 1001 }, { bigBps: 200.5, brakeBps: 0 }, { bigBps: NaN, brakeBps: 0 }]) await assert.rejects(G.set(db, 'owner', o));
});
test('the guard sends no order: it has no broker message of its own', () => { const s = fs.readFileSync(new URL('../api/_bot-guard.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../api/_bot-week.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /_REQ|WebSocket|closePosition|amend/i); });
test('risky trades ring at night too', () => { const night = Date.parse('2026-12-23T23:00:00Z'); assert.equal(P.wants({ quiet: true }, 'risk', night), true); assert.equal(P.wants({ quiet: true }, 'desk', night), false); });

const deal = (positionId, net, o = {}) => ({ positionId, net, gross: net + 2, commission: -2, swap: 0, side: 'buy', entry: 4000, exit: 4000 + net / 10, closedAt: '2026-12-25T12:00:00.000Z', ...o });
test('Sunday from 17:00 in London, once', () => { assert.equal(W.weekOf(Date.parse('2026-12-27T16:59:00Z')), null); assert.equal(W.weekOf(Date.parse('2026-12-27T17:00:00Z')), '2026-12-27'); assert.equal(W.weekOf(Date.parse('2026-12-28T17:00:00Z')), null); assert.equal(W.weekOf(Date.parse('2027-06-06T16:10:00Z')), '2027-06-06'); });
test('one line a bot: money, costs, trades in parts counted once, hand trades left out', () => {
  const owns = new Map([['1', { bot: 'v3', R: 1 }], ['2', { bot: 'v3', R: -1 }], ['3', { bot: 'original', R: 1 }]]);
  const L = W.lines({ owns, now: Date.parse('2026-12-27T17:00:00Z'), on: ['v3', 'breakouts'], accounts: [{ currency: 'USD', history: [deal('1', 50), deal('1', 30), deal('2', -20), deal('99', 5000), deal('3', 9, { closedAt: '2026-12-01T00:00:00.000Z' })] }] });
  assert.deepEqual(L, ['V3: +60.00 USD after 6.00 of costs, 2 trades. Too early to judge (2 of 30 trades).', 'Original: no trade closed. Too early to judge (1 of 30 trades).', 'Breakouts: no trade closed. Too early to judge (0 of 30 trades).']);
});
test('judged only from 30 trades, against the range its tests leave open', () => {
  assert.equal(W.verdict('v3', Array(30).fill(0.4)), 'As its tests said'); assert.equal(W.verdict('xd', Array(40).fill(-1)), 'No test of this mix to compare with'); assert.equal(W.verdict('v3', Array(30).fill(-0.5)), 'Worse than its tests said'); assert.equal(W.verdict('original', Array(100).fill(1)), 'Better than its tests said');
  assert.equal(+W.v3R({ side: 'buy', entry: 4000, exit: 4020, gross: 200, net: 198 }, { entryReference: 400000, lossTicks: 1000 }).toFixed(2), 1.98);
});
test('accounts that cannot be read: no message, tried again; then sent once', async () => {
  const db = d1(), said = [], now = Date.parse('2026-12-27T17:00:00Z'), go = (read) => W.run({ db, now, read, file: async (p) => (p === 'live/_council/obsidian.json' ? { trades: [{ positionId: '5', seenAt: '2026-12-25T10:00:00Z', R: 1 }, { positionId: '4', seenAt: '2026-12-20T10:00:00Z', R: 1 }] } : null), tell: async (m) => said.push(m) });
  assert.deepEqual(await go(async () => null), { unread: true }); assert.equal(said.length, 0);
  await go(async () => [{ currency: 'EUR', history: [deal('5', 10), deal('4', 10)] }, { error: true }]); await go(async () => []); assert.equal(said.length, 1); assert.match(said[0].body, /^Obsidian X: \+10\.00 EUR after 2\.00 of costs, 1 trade\. .*\nOne account could not be read/);
});
test('the reading closes as soon as every open trade has its figures, and names each account as the Live page does', async () => {
  const L = require('../api/ctrader-link.js'), env = { CTRADER_CLIENT_ID: 'a', CTRADER_CLIENT_SECRET: 'b', CTRADER_LINK_KEY: 'k'.repeat(40) }; let aborted = 0;
  const live = async ({ accounts, write, signal, detail }) => { assert.equal(detail, true); assert.deepEqual(accounts.map((a) => a.live), [false, true]); signal.addEventListener('abort', () => { aborted++; }); const A = (p) => ({ accounts: accounts.map((a) => ({ ...a, balance: 1, positions: [p] })) }); write(A({ sl: 1, pnl: null, atStop: null })); assert.equal(aborted, 0); write(A({ sl: 1, pnl: 2, atStop: -1 })); assert.equal(aborted, 1); };
  const r = await L.readGuard({ env, deps: { store: { get: async () => ({ accessToken: 't', exp: Date.now() + 1e6, scope: 'trade' }) }, readAccounts: async () => [{ id: 77, live: false, demoEligible: true }, { id: 88, live: true }], liveStream: live } }).catch((e) => assert.fail(e));
  assert.deepEqual(r.map((a) => [a.id, a.kind, a.key]), [['77', 'demo', L._t.linkedKey(env, { id: 77, live: false, demoEligible: true })], ['88', 'live', L._t.linkedKey(env, { id: 88, live: true })]]);
  assert.equal(await L.readGuard({ env, deps: { store: { get: async () => null } } }), null);
});
test('Sunday: X and Y by the present switches, a trade without a plan stays V3', async () => {
  const d = d1(), X = require('../api/_xy-demo.js'), now = Date.parse('2027-01-03T17:05:00Z'), key = 'K'.repeat(43); await X.ensure(d);
  await X.setAccount(d, { key, kind: 'demo', accountId: '77', enabled: true, epoch: 0, riskBps: 25, now: now - 864e5, plan: 'y' });
  await d.prepare('CREATE TABLE obsidian_v3_demo_journal (position_id TEXT, intent_json TEXT)').run();
  for (const [id, o] of [['1', { plan: 'y' }], ['2', {}]]) await d.prepare('INSERT INTO obsidian_v3_demo_journal VALUES (?,?)').bind(id, JSON.stringify({ ...o, entryReference: 400000, lossTicks: 1000 })).run();
  const deal = (positionId, net) => ({ positionId, net, gross: net, side: 'buy', entry: 4000, exit: 4010, closedAt: '2027-01-02T10:00:00.000Z' }); let said = null;
  await W.run({ db: d, now, file: async () => null, read: async () => [{ currency: 'USD', history: [deal('1', 50), deal('2', 20)] }], tell: async (m) => { said = m.body; } });
  assert.match(said, /V3: \+20\.00 USD.*\n.*Obsidian Y \(your accounts\): \+50\.00 USD.*No test of this mix/); assert.doesNotMatch(said, /Obsidian X/);
});
