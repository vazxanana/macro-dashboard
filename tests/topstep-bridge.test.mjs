// topstep/AureumTopstepBridge.mjs against a stand-in for the TopstepX API with a small simulated broker.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { Bridge, TEMPLATE, wrong, windowOf, dayOf, snap, parseFeed } from '../topstep/AureumTopstepBridge.mjs';
const E = createRequire(import.meta.url)('../api/_eqx-bridge.js');
const URLF = 'https://aureumdesk.co.uk/api/eqx-bridge?key=owner.x&feed=obsidian', G = 'CON.F.US.MGC.G27', N = 'CON.F.US.MNQ.H27';
const cfg = (x = {}) => ({ ...TEMPLATE, userName: 'u', apiKey: 'k', feedUrl: URLF, accounts: { A1: 48000 }, dryRun: false, riskDollars: 300, dailyLoss: 500, maxContracts: 3, ...x });
const row = (id, m, side, e, s, t, state = 'open') => ({ id, desk: 'g1', market: m, side, entry: e, stop: s, target: t, filled: 1, state });
const BUY = row('b1', 'xau', 'buy', 4000, 3990, 4030), SELL = row('s1', 'xau', 'sell', 4000, 4010, 3970), NAS = row('n1', 'nas100', 'buy', 25000, 24960, 25100);
function world(c = cfg(), names = ['A1']) {
  const w = { now: Date.UTC(2027, 0, 12, 15), rows: [], gold: 4000, nas: 25000, log: [], sent: [], no: () => false, file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ts-')), 's.json'), seq: 1,
    acc: names.map((n, i) => ({ id: i + 1, name: n, balance: 50000, canTrade: true, isVisible: true, simulated: true })), pos: [], ord: [] };
  const px = (id) => (id === G ? w.gold + 25 : w.nas + 100), move = (a, id, q) => { const p = w.pos.find((x) => x.accountId === a && x.contractId === id), h = (p ? (p.type === 1 ? p.size : -p.size) : 0) + q; w.pos = w.pos.filter((x) => x !== p); if (h) w.pos.push({ id: w.seq++, accountId: a, contractId: id, type: h > 0 ? 1 : 2, size: Math.abs(h), averagePrice: p ? p.averagePrice : px(id) }); };
  w.move = move; w.held = (a = 1, id = G) => w.pos.filter((p) => p.accountId === a && p.contractId === id).reduce((s, p) => s + (p.type === 1 ? p.size : -p.size), 0); w.live = (a = 1) => w.ord.filter((o) => o.accountId === a && o.status === 1);
  w.match = () => { for (const o of w.ord.filter((x) => x.status === 1)) { const q = px(o.contractId), buy = o.side === 0; if (o.type === 4 ? (buy ? q >= o.stopPrice : q <= o.stopPrice) : (buy ? q <= o.limitPrice : q >= o.limitPrice)) { o.status = 2; move(o.accountId, o.contractId, buy ? o.size : -o.size); } } };
  const ok = (j) => ({ status: 200, text: JSON.stringify({ success: true, errorCode: 0, errorMessage: null, ...j }) }), refuse = { status: 200, text: JSON.stringify({ success: false, errorCode: 2, errorMessage: 'refused' }) };
  w.http = async (url, b) => {
    if (w.no(url, b)) return b && url.includes('/Order/place') ? refuse : { status: 500, text: '' };
    if (url === URLF) return { status: 200, text: E.csv(w.rows, Math.floor(w.now / 1000)) };
    if (url.includes('/md/bars')) return { status: 200, text: JSON.stringify({ bars: [{ time: Math.floor(w.now / 6e4) * 60, close: url.includes('=xau') ? w.gold : w.nas }] }) };
    const p = url.split('.com/api')[1]; if (p === '/Auth/loginKey') return ok({ token: 't' }); if (p === '/Account/search') return ok({ accounts: w.acc });
    if (p === '/Contract/search') return ok({ contracts: b.searchText === 'MGC' ? [{ id: 'CON.F.US.MGC.Z26', activeContract: false, tickSize: 0.1, tickValue: 1 }, { id: G, name: 'MGCG7', activeContract: true, tickSize: 0.1, tickValue: 1 }] : [{ id: N, name: 'MNQH7', activeContract: true, tickSize: 0.25, tickValue: 0.5 }] });
    if (p === '/History/retrieveBars') return ok({ bars: [{ t: new Date(w.now - 1e3).toISOString(), c: px(b.contractId) }, { t: new Date(w.now - 9e3).toISOString(), c: 1 }] });
    if (p === '/Position/searchOpen') return ok({ positions: w.pos.filter((x) => x.accountId === b.accountId) }); if (p === '/Order/searchOpen') return ok({ orders: w.live(b.accountId) });
    if (p === '/Order/place') { w.sent.push(b); if (b.type === 2) move(b.accountId, b.contractId, b.side === 0 ? b.size : -b.size); else w.ord.push({ id: w.seq++, status: 1, fillVolume: 0, ...b }); return ok({ orderId: w.seq }); }
    if (p === '/Order/cancel') { w.ord.find((o) => o.id === b.orderId).status = 3; return ok({}); } if (p === '/Position/closeContract') { move(b.accountId, b.contractId, -w.held(b.accountId, b.contractId)); return ok({}); }
    throw new Error('unknown call ' + p);
  };
  w.boot = async (cc = c) => { w.b = new Bridge(cc, { now: () => w.now, sleep: async (ms) => { w.now += ms; }, http: w.http, file: w.file, say: (t) => w.log.push(t) }); await w.b.start(); };
  w.run = async (s) => { for (let i = 0; i < s; i += 5) { w.now += 5e3; w.match(); if (i % 10 === 0) await w.b.prices(); await w.b.round(); } };
  w.go = async (cc) => { await w.boot(cc); await w.run(60); }; w.flat = (a = 1) => !w.pos.some((p) => p.accountId === a) && !w.live(a).length;
  return w;
}
test('opens in every named account with the levels moved onto the contract, a stop, and no tag', async () => {
  const w = world(cfg({ accounts: { A1: 48000, A2: 48000 } }), ['A1', 'A2']); await w.go(); w.rows = [BUY, NAS]; await w.run(15);
  for (const a of [1, 2]) { assert.equal(w.held(a), 2); assert.equal(w.held(a, N), 3); const g = w.live(a).filter((o) => o.contractId === G); assert.deepEqual(g.map((o) => [o.type, o.side, o.size, o.stopPrice ?? o.limitPrice]), [[4, 1, 2, 4015]]); }
  assert.ok(w.sent.every((o) => !('customTag' in o)));
});
test('stop hit: nothing is left, and the trade is not taken twice', async () => { const w = world(); await w.go(); w.rows = [BUY]; await w.run(15); const n = w.sent.length; w.gold = 3989; await w.run(15); assert.ok(w.flat()); w.gold = 4000; await w.run(60); assert.equal(w.sent.length, n); });
test('the target is reached, the desk closes, the flat time comes: the bridge closes', async () => {
  let w = world(); await w.go(); w.rows = [BUY]; await w.run(15); w.gold = 4030; await w.run(5); assert.ok(w.flat()); assert.ok(w.log.some((x) => x.includes('the target')));
  w = world(); await w.go(); w.rows = [BUY]; await w.run(15); w.rows = [{ ...BUY, state: 'closed' }]; await w.run(20); assert.ok(w.flat());
  w = world(); await w.go(); w.rows = [BUY]; await w.run(15); w.now = Date.UTC(2027, 0, 12, 21, 0, 0); await w.run(10); assert.ok(w.flat());
});
test('a stop that is refused, cancelled or loosened: the position is closed', async () => {
  let w = world(); w.no = (u, b) => b && b.type === 4; await w.go(); w.rows = [BUY]; await w.run(15); assert.ok(w.sent.length && w.flat());
  for (const f of [(o) => { o.status = 3; }, (o) => { o.stopPrice = 3900; }]) { w = world(); await w.go(); w.rows = [BUY]; await w.run(15); f(w.live().find((o) => o.type === 4)); await w.run(10); assert.ok(w.flat()); }
});
test('a refused entry is tried once; an unreadable account opens nothing', async () => {
  let w = world(), tries = 0; w.no = (u, b) => b && b.type === 2 && ++tries > 0; await w.go(); w.rows = [BUY]; await w.run(60); assert.equal(tries, 1); assert.ok(w.flat()); assert.deepEqual(w.b.st.acc.A1.open, {});
  w = world(cfg(), ['A1', 'A2']); w.no = (u, b) => u.includes('/Position/searchOpen') && b.accountId === 2; await w.go(); w.rows = [BUY]; await w.run(30); assert.equal(w.sent.length, 0);
});
test('a live account, or one whose kind is unknown, is refused; dry run sends nothing', async () => {
  for (const s of [false, undefined]) { const w = world(); w.acc[0].simulated = s; await w.go(); w.rows = [BUY]; await w.run(30); assert.equal(w.sent.length, 0); assert.ok(w.log.some((x) => x.includes('REFUSED'))); }
  const w = world(cfg({ dryRun: true })); await w.go(); w.rows = [BUY]; await w.run(30); assert.equal(w.sent.length, 0); assert.ok(w.log.some((x) => x.includes('dry run, nothing sent'))); assert.equal(TEMPLATE.dryRun, true);
});
test('never opposite ways across accounts, and never touches a position that is not its own', async () => {
  let w = world(cfg(), ['A1', 'HAND']); w.move(2, 'CON.F.US.GCE.G27', 1); await w.go(); w.rows = [SELL]; await w.run(30); assert.equal(w.sent.length, 0);
  w = world(); w.move(1, G, 1); await w.go(); w.rows = [BUY]; await w.run(30); assert.equal(w.sent.length, 0); assert.equal(w.held(), 1);
});
test('a restart keeps the trade and its stop, and puts back a stop that never went in', async () => {
  const w = world(); await w.go(); w.rows = [BUY]; await w.run(15); const n = w.sent.length; await w.go(); assert.equal(w.held(), 2); assert.equal(w.sent.length, n);
  const s = JSON.parse(fs.readFileSync(w.file, 'utf8')); s.acc.A1.open.xau.bracket = false; fs.writeFileSync(w.file, JSON.stringify(s)); w.ord = []; await w.go(); assert.equal(w.held(), 2); assert.ok(w.live().some((o) => o.type === 4 && o.stopPrice === 4015));
});
test('daily loss and floor close and block the account', async () => {
  let w = world(); await w.go(); w.rows = [BUY]; await w.run(15); w.acc[0].balance = 49499; await w.run(10); assert.ok(w.flat()); w.rows = [NAS]; await w.run(20); assert.ok(w.flat()); w.now = Date.UTC(2027, 0, 12, 23, 10); await w.run(70); assert.ok(w.held(1, N) > 0, 'next trading day');
  w = world(); await w.go(); w.rows = [BUY]; await w.run(15); w.acc[0].balance = 47990; await w.run(10); assert.ok(w.flat()); w.acc[0].balance = 50000; w.rows = [NAS]; w.now += 864e5; await w.run(70); assert.ok(w.flat(), 'the floor stays');
  w = world(cfg({ accounts: { A1: 49900 } })); await w.go(); w.rows = [BUY]; await w.run(20); assert.equal(w.sent.length, 0, 'no room above the floor');
});
test('clock, settings, rounding, feed', () => {
  const c = cfg(), W = (...a) => windowOf(Date.UTC(...a), c); assert.deepEqual([W(2027, 0, 12, 20, 29), W(2027, 0, 12, 20, 30), W(2027, 0, 12, 21), W(2027, 0, 12, 23, 6), W(2027, 0, 15, 23, 10), W(2027, 0, 17, 23, 10), W(2027, 6, 13, 20), W(2026, 11, 24, 17, 50)], ['trade', 'noentry', 'flat', 'trade', 'flat', 'trade', 'flat', 'flat']);
  assert.equal(dayOf(Date.UTC(2027, 0, 12, 22)), '2027-01-12'); assert.equal(dayOf(Date.UTC(2027, 0, 12, 23)), '2027-01-13');
  assert.equal(wrong(c), null); for (const x of [{ feedUrl: 'https://evil.example/api/eqx-bridge?feed=obsidian' }, { apiKey: '' }, { accounts: { A: 0 } }, { markets: ['usdcad'] }, { dailyLoss: 10 }, { flatTime: '17:00' }, { dryRun: 'no' }]) assert.ok(wrong(cfg(x)), JSON.stringify(x));
  assert.equal(snap(100.03, 0.25, true), 100.25); assert.equal(snap(100.03, 0.25, false), 100); assert.equal(parseFeed(E.csv([BUY, row('x', 'xau', 'buy', 1, 2, 3)], 1000), 1e6).length, 1); assert.throws(() => parseFeed(E.csv([], 1000), 2e6));
});
