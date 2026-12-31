// node --test tests/live-obsidian.test.mjs: the Obsidian desk on the live account (council/live-obsidian.mjs, 29 Nov 2026).
// Only with config live.only = 'obsidian'; fresh open records sent once with the desk's risk; the smallest volume when the share
// is under it; never past the room before the permanent -50 % stop; every position with a stop; closed with its record.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { step, candidates, totalGate, OBS } from '../council/live-obsidian.mjs';
import { modeOf, liveConfig, originalAccount, fetchOriginal } from '../council/live.mjs';
import { PT, seal } from '../council/ctrader-mirror.mjs';

const AT = '2100-01-01T00:00:00Z';   // a desk file written "now" for every test clock (stale files: own test)
const NOW = 1796000000, ENV = { CTRADER_LIVE: 'on', CTRADER_CLIENT_ID: 'id', CTRADER_CLIENT_SECRET: 's', CTRADER_ACCESS_TOKEN: 't' };
const CFG = { live: { on: true, account: '*7653', risk: 0.005, goldRisk: 0.05, only: 'obsidian', start: 200, stopAt: 0.5 } };
const rec = (o) => ({ id: 'obsidian-f1-b' + (NOW - 60), kind: 'obsidian-f1', market: 'nas100', side: 1, t: NOW - 60, first: NOW - 30, entry: 21000, stop: 20975, target: 21075, status: 'open', float: 0.1, ...o });
function setup(records, cfg = CFG) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lvobs-')); fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg));
  fs.mkdirSync(path.join(dir, 'obsidian')); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records })); return dir;
}
function fake({ balance = 200, stopOnFill = true, minVolume = 10, lose = false } = {}) {
  const b = { sent: [], positions: [], next: 1, px: 21002, lose };
  const s = { close() {}, async send(type, payload) { b.sent.push({ type, payload });
    switch (type) {
      case PT.RECONCILE_REQ: return { position: b.positions.map((x) => ({ ...x })) };
      case PT.TRADER_REQ: return { trader: { balance: balance * 100, moneyDigits: 2 } };
      case PT.SYMBOLS_LIST_REQ: return { symbol: [{ symbolId: 9, symbolName: 'NAS100' }, { symbolId: 4, symbolName: 'XAUUSD' }] };
      case PT.SYMBOL_BY_ID_REQ: return { symbol: [{ symbolId: payload.symbolId[0], digits: 2, stepVolume: 10, minVolume, maxVolume: 1e6 }] };
      case PT.NEW_ORDER_REQ: { const sl = payload.relativeStopLoss / 100000, p = { positionId: 500 + b.next++, price: b.px, stopLoss: stopOnFill ? +(b.px - sl).toFixed(2) : 0, tradeData: { symbolId: payload.symbolId, volume: payload.volume, label: payload.label, comment: payload.comment, tradeSide: payload.tradeSide, openTimestamp: NOW * 1000 + 1000 } }; b.positions.push(p); if (b.lose) { b.lose = false; throw new Error('timeout waiting for the answer'); } return { deal: { executionPrice: b.px }, position: { positionId: p.positionId, price: b.px } }; }
      case PT.AMEND_POSITION_SLTP_REQ: { const p = b.positions.find((x) => x.positionId === payload.positionId); p.stopLoss = payload.stopLoss; return {}; }
      case PT.CLOSE_POSITION_REQ: { b.positions = b.positions.filter((x) => x.positionId !== payload.positionId); return { deal: { executionPrice: b.px } }; }
      default: throw new Error('unexpected ' + type);
    } } };
  b.connect = async ({ account }) => { b.account = account; return { s, ctid: 88 }; };
  return b;
}
const go = (dir, b, now = NOW) => step({ env: ENV, dir, now, connect: b.connect, log: () => {}, pause: async () => {} });
const news = (b) => b.sent.filter((m) => m.type === PT.NEW_ORDER_REQ).map((m) => m.payload);
const J = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'live', 'obsidian.json'), 'utf8'));

test('only with live.only = obsidian; the earlier live rules are then off', async () => {
  const b = fake(); for (const cfg of [{ live: { ...CFG.live, only: undefined } }, { live: { ...CFG.live, on: false } }]) { const r = await go(setup([rec()], cfg), b); assert.equal(r.skipped, 'off'); }
  assert.equal(news(b).length, 0);
  assert.match(modeOf('live', CFG, ENV, { dir: '.', name: 'nq' }).off, /Obsidian desk only/);
  assert.equal(modeOf('live', { live: { ...CFG.live, only: undefined } }, ENV, { dir: '.', name: 'nq' }).off, null);
  assert.equal(liveConfig(CFG).only, 'obsidian');
});

test('a fresh open record is sent once, at the desk risk, with stop and target measured from the fill', async () => {
  const dir = setup([rec()]), b = fake({ balance: 10000 });
  await go(dir, b); await go(dir, b);
  const n = news(b); assert.equal(n.length, 1); assert.equal(b.account, '*7653');
  assert.equal(n[0].tradeSide, 1); assert.equal(n[0].relativeStopLoss, 25 * 100000); assert.equal(n[0].relativeTakeProfit, 75 * 100000);
  assert.equal(n[0].volume, 200);   // 10,000 x 0.5 % / $25 a unit = 2 units (cTrader volume in hundredths)
  const t = J(dir).trades[0]; assert.equal(t.status, 'open'); assert.equal(t.stop, 20977); assert.equal(t.target, 21077);
});

test('stale, far or wrong-side records are never sent', () => {
  assert.equal(candidates([rec({ t: NOW - OBS.fresh - 1 })], NOW).length, 0);
  assert.equal(candidates([rec({ first: NOW - OBS.fresh - 1 })], NOW).length, 0);
  assert.equal(candidates([rec({ float: 0.6 })], NOW).length, 0);
  assert.equal(candidates([rec({ stop: 21010 })], NOW).length, 0);
  assert.equal(candidates([rec({ status: 'stop' })], NOW).length, 0);
  assert.equal(candidates([rec({ market: undefined, id: 'obsidian-g1-x' })], NOW)[0].id, 'obsidian-g1-x');   // no market = gold
});

test('every trade: the smallest volume when the share is under it, but never past the room before the -50 % stop', async () => {
  const dir = setup([rec(), rec({ id: 'obsidian-g2-b1', kind: 'obsidian-g2', market: 'xau', stop: 20940, entry: 21000 })], { live: { ...CFG.live, goldMax: undefined } }), b = fake({ balance: 200, minVolume: 10 });   // two markets: one position a market and side
  await go(dir, b);
  const n = news(b); assert.equal(n.length, 2); assert.equal(n[0].volume, 10);   // 0.1 unit x $25 = $2.50 (1.25 %), over 0.5 %, sent
  const T = J(dir).trades; assert.equal(T.length, 2); assert.equal(T[1].status, 'open', 'room left: $100 before the line');
  const dir2 = setup([rec({ stop: 19500 })]), b2 = fake({ balance: 200, minVolume: 1000 }); await go(dir2, b2);   // 10 units x $1,500 > the $30 left before the default 15 % daily stop
  assert.equal(news(b2).length, 0); assert.match(J(dir2).trades[0].why, /past the 30.00 left before the permanent or daily stop/);
});

test('the permanent stop: halted at -50 % once trading, never re-armed by itself; waiting for the deposit before', async () => {
  const dir = setup([]); fs.mkdirSync(path.join(dir, 'live'));
  assert.match(totalGate(dir, 50, liveConfig(CFG), NOW, false).why, /waiting for the deposit/);
  assert.ok(!fs.existsSync(path.join(dir, 'live', 'halt.json')));
  assert.equal(totalGate(dir, 150, liveConfig(CFG), NOW, true).ok, true);
  const h = totalGate(dir, 100, liveConfig(CFG), NOW, true); assert.equal(h.halted, true);
  assert.equal(totalGate(dir, 400, liveConfig(CFG), NOW + 60, true).halted, true, 'stays halted');
  assert.equal(totalGate(dir, 400, liveConfig({ live: { ...CFG.live, resume: new Date((NOW + 3600) * 1000).toISOString() } }), NOW + 7200, true).ok, true);
  const d2 = setup([rec()]); fs.mkdirSync(path.join(d2, 'live')); fs.writeFileSync(path.join(d2, 'live', 'halt.json'), JSON.stringify({ at: new Date(NOW * 1000).toISOString(), balance: 90, start: 200 }));
  const b = fake({ balance: 300 }); await go(d2, b); assert.equal(news(b).length, 0); assert.match(J(d2).trades[0].why, /stopped for good/);
});

test('rule 1: no stop at the broker -> amended; closed with its record; a broker close is booked', async () => {
  const dir = setup([rec()]), b = fake({ balance: 10000, stopOnFill: false });
  await go(dir, b); assert.ok(b.sent.some((m) => m.type === PT.AMEND_POSITION_SLTP_REQ)); assert.ok(b.positions[0].stopLoss > 0);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ status: 'time', R: 0.4 })] }));
  await go(dir, b, NOW + 600); assert.equal(b.positions.length, 0); assert.equal(J(dir).trades[0].status, 'closed'); assert.equal(J(dir).trades[0].deskStatus, 'time');
  const d2 = setup([rec()]), b2 = fake({ balance: 10000 }); await go(d2, b2); b2.positions = []; await go(d2, b2, NOW + 60); assert.equal(J(d2).trades[0].status, 'closed-broker');
});

test('nothing to do = no connection', async () => {
  let called = 0; const r = await step({ env: ENV, dir: setup([rec({ status: 'stop' })]), now: NOW, connect: async () => { called++; }, log: () => {} });
  assert.equal(called, 0); assert.ok(r.nothing);
});

test('2 % a trade and nothing before 00:00 UK on 30 Nov 2026 (owner rule live-obsidian-2pct)', async () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes("risk: 0.02, goldRisk: 0.02, from: '2026-11-30T00:00:00Z'"));
  const from = '2026-11-30T00:00:00Z', F = Date.parse(from) / 1000, cfg = { live: { ...CFG.live, risk: 0.02, goldRisk: 0.02, from } };
  assert.equal(liveConfig(cfg).risk, 0.02); assert.equal(liveConfig(cfg).from, F);
  const b = fake({ balance: 10000 }); const r = await go(setup([rec({ t: F - 120, first: F - 60 })], cfg), b, F - 30); assert.equal(r.skipped, 'waiting'); assert.equal(news(b).length, 0);
  assert.equal(candidates([rec({ t: F - 60, first: F })], F + 60, new Set(), F).length, 0, 'a record filled before the start is never sent');
  const dir = setup([rec({ t: F + 60, first: F + 90 })], cfg); await go(dir, b, F + 120);
  assert.equal(news(b)[0].volume, 800);   // 10,000 x 2 % / $25 = 8 units
});

test('no gold on the live account (owner rule live-obsidian-no-gold)', async () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes("skip: ['xau'], risk: 0.02, dayStop: 0.2"));
  const cfg = { live: { ...CFG.live, risk: 0.02, skip: ['xau'] } }; assert.deepEqual(liveConfig(cfg).skip, ['xau']);
  const gold = rec({ id: 'obsidian-g2-b1', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3980, target: 4040 });
  assert.equal(candidates([gold, rec()], NOW, new Set(), 0, ['xau']).length, 1);
  const dir = setup([gold, rec()], cfg), b = fake({ balance: 10000 }); await go(dir, b);
  const n = news(b); assert.equal(n.length, 1); assert.equal(n[0].volume, 800);   // the Nasdaq record only, 2 %
  assert.ok(!J(dir).trades.some((t) => t.market === 'xau'));
});

test('the daily stop: no new order once 20 % under the day start, and no trade past that line', async () => {
  const cfg = { live: { ...CFG.live, risk: 0.02, dayStop: 0.2 } };
  const dir = setup([rec()], cfg); fs.mkdirSync(path.join(dir, 'live'));
  const day = new Date(NOW * 1000).toISOString().slice(0, 10);
  fs.writeFileSync(path.join(dir, 'live', 'day.json'), JSON.stringify({ day, start: 500 }));
  const b = fake({ balance: 400 }); await go(dir, b); assert.equal(news(b).length, 0); assert.match(J(dir).trades[0].why, /daily stop/);
  const d2 = setup([rec({ stop: 20900 })], cfg); fs.mkdirSync(path.join(d2, 'live'));   // $100 risk a unit, smallest 0.1 unit = $10
  fs.writeFileSync(path.join(d2, 'live', 'day.json'), JSON.stringify({ day, start: 500 }));
  const b2 = fake({ balance: 405, minVolume: 10 }); await go(d2, b2); assert.equal(news(b2).length, 0); assert.match(J(d2).trades[0].why, /daily stop/);
  const d3 = setup([rec()], cfg), b3 = fake({ balance: 500, minVolume: 10 }); await go(d3, b3); assert.equal(news(b3).length, 1);
});

test('risk by market: Nasdaq 3 %, others 1 %, gold at the smallest volume (owner rule live-obsidian-risk-by-market)', async () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes("skip: [], risk: 0.01, goldMin: true, riskBy: { nas100: 0.03 }"));
  const cfg = { live: { ...CFG.live, skip: [], risk: 0.01, goldMin: true, riskBy: { nas100: 0.03 }, dayStop: 0.2 } };
  assert.equal(liveConfig(cfg).riskBy.nas100, 0.03); assert.equal(liveConfig({ live: { ...cfg.live, riskBy: { nas100: 0.5 } } }).riskBy.nas100, 0.03);
  const gold = rec({ id: 'obsidian-g2-b1', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3975, target: 4050 });
  const dir = setup([rec(), gold], cfg), b = fake({ balance: 10000, minVolume: 10 }); await go(dir, b);
  const n = news(b); assert.equal(n.length, 2);
  assert.equal(n[0].volume, 1200);   // Nasdaq: 10,000 x 3 % / $25 = 12 units
  assert.equal(n[1].volume, 10);     // gold: the smallest volume
});

test('gold only when it risks 2 % of the balance or less (owner rule live-obsidian-gold-max-2)', async () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes('goldMin: true, goldMax: 0.02'));
  const cfg = { live: { ...CFG.live, skip: [], risk: 0.01, goldMin: true, goldMax: 0.02, dayStop: 0.2 } };
  assert.equal(liveConfig(cfg).goldMax, 0.02);
  const wide = rec({ id: 'obsidian-g2-b1', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3975, target: 4050 });   // 1 oz = $25 = 5 % of $500
  const near = rec({ id: 'obsidian-g2-b2', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3992, target: 4016 });   // 1 oz = $8 = 1.6 %
  const dir = setup([wide, near], cfg), b = fake({ balance: 500, minVolume: 100 }); await go(dir, b);
  const n = news(b); assert.equal(n.length, 1); assert.equal(n[0].volume, 100);
  const t = J(dir).trades; assert.match(t.find((x) => x.id === wide.id).why, /over 2.0 % of the balance/); assert.equal(t.find((x) => x.id === near.id).status, 'open');
});

test('gold cap 2.5 % (owner rule live-obsidian-gold-max-2.5)', async () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes('goldMin: true, goldMax: 0.025'));
  const cfg = { live: { ...CFG.live, skip: [], risk: 0.01, goldMin: true, goldMax: 0.025, dayStop: 0.2 } };
  assert.equal(liveConfig(cfg).goldMax, 0.025);
  const over = rec({ id: 'obsidian-g2-c1', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3987, target: 4026 });   // $13 = 2.6 %
  const under = rec({ id: 'obsidian-g2-c2', kind: 'obsidian-g2', market: undefined, entry: 4000, stop: 3988, target: 4024 });  // $12 = 2.4 %
  const dir = setup([over, under], cfg), b = fake({ balance: 500, minVolume: 100 }); await go(dir, b);
  assert.equal(news(b).length, 1);
  const t = J(dir).trades; assert.match(t.find((x) => x.id === over.id).why, /over 2.5 % of the balance/); assert.equal(t.find((x) => x.id === under.id).status, 'open');
});

test('the permanent stop at a balance of $600 (owner rule live-obsidian-stop-600)', () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.ok(T.includes('stopLine: 600, dayStop: 0.2'));
  const L = liveConfig({ live: { ...CFG.live, stopLine: 600, dayStop: 0.2 } }); assert.equal(L.stopLine, 600);
  const dir = setup([]); fs.mkdirSync(path.join(dir, 'live'));
  assert.match(totalGate(dir, 500, L, NOW, false).why, /waiting for the deposit/);
  const g = totalGate(dir, 1000, L, NOW, false); assert.equal(g.ok, true); assert.equal(g.room, 400);
  assert.equal(totalGate(dir, 600, L, NOW, true).halted, true); assert.equal(totalGate(dir, 2000, L, NOW + 60, true).halted, true);
});

test('an order whose answer is lost is adopted from the broker, never sent twice', async () => {
  const dir = setup([rec()]), b = fake({ balance: 10000, lose: true });
  await go(dir, b); assert.equal(news(b).length, 1); assert.equal(J(dir).trades[0].status, 'error'); assert.equal(J(dir).trades[0].unsure, true);
  for (const k of ['label', 'comment', 'clientOrderId']) assert.equal(k in news(b)[0], false, `no ${k} at the broker (owner, 4 Dec 2026)`);
  assert.equal(b.positions[0].tradeData.label, undefined);
  await go(dir, b, NOW + 20); assert.equal(news(b).length, 1, 'not sent again');
  const t = J(dir).trades[0]; assert.equal(t.status, 'open'); assert.ok(t.adopted); assert.equal(t.positionId, String(b.positions[0].positionId)); assert.ok(t.riskUsd > 0);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ status: 'time', R: 0.2 })] }));
  await go(dir, b, NOW + 600); assert.equal(b.positions.length, 0, 'closed with its record'); assert.equal(J(dir).trades[0].status, 'closed');
});

test('a position of ours with no record at all is adopted and kept on a stop (rule 1)', async () => {
  const dir = setup([]), b = fake({ balance: 10000 });
  fs.mkdirSync(path.join(dir, 'live')); fs.writeFileSync(path.join(dir, 'live', 'obsidian.json'), JSON.stringify({ trades: [{ id: 'x1', status: 'sending', seenAt: new Date(NOW * 1000).toISOString() }] }));
  b.positions.push({ positionId: 77, price: 21000, stopLoss: 0, tradeData: { volume: 10, label: 'lv-obs', comment: 'lv-obs x1', tradeSide: 1 } });
  await go(dir, b, NOW + 30);
  assert.ok(b.positions.length === 0 || b.positions[0].stopLoss > 0, 'a stop was set or the position closed');
});

test('a stale desk file sends nothing new; paused and rules off are recorded as seen, never sent later', async () => {
  const dir = setup([rec()]); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: new Date((NOW - 600) * 1000).toISOString(), records: [rec()] }));
  const b = fake({ balance: 10000 }); await go(dir, b); assert.equal(news(b).length, 0);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: new Date(NOW * 1000).toISOString(), records: [rec()] }));
  await go(dir, b, NOW + 10); assert.equal(news(b).length, 1, 'sent once the desk is fresh again');
  const d2 = setup([rec()], { live: { ...CFG.live, paused: true } }), b2 = fake({ balance: 10000 }); await go(d2, b2); assert.equal(news(b2).length, 0); assert.match(J(d2).trades[0].why, /paused/);
  fs.writeFileSync(path.join(d2, 'config.json'), JSON.stringify(CFG)); await go(d2, b2, NOW + 20); assert.equal(news(b2).length, 0, 'not sent after un-pausing');
  const d3 = setup([rec()], { live: { ...CFG.live, rulesOff: ['f1'] } }), b3 = fake({ balance: 10000 }); await go(d3, b3); assert.equal(news(b3).length, 0); assert.match(J(d3).trades[0].why, /rule is off/);
});

test('the day start is read on every connected pass, not only at the first signal', async () => {
  const dir = setup([]); fs.mkdirSync(path.join(dir, 'live'));
  fs.writeFileSync(path.join(dir, 'live', 'obsidian.json'), JSON.stringify({ trades: [{ id: 'o1', status: 'open', positionId: '9', stop: 20975, riskUsd: 10 }] }));
  const b = fake({ balance: 1000 }); b.positions.push({ positionId: 9, price: 21000, stopLoss: 20975, tradeData: { volume: 100, label: 'lv-obs', comment: 'lv-obs o1', tradeSide: 1 } });
  await go(dir, b); assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'live', 'day.json'), 'utf8')).start, 1000);
});

test('the Nasdaq leads L6 / L11 are paper only, L8 is live (owner, 1 Dec 2026)', async () => {
  const M = await import('../council/live-obsidian.mjs'), now = 2e9;
  const r = { id: 'x', kind: 'obsidian-l6', market: 'nas100', status: 'open', t: now - 10, first: now - 5, side: 1, entry: 100, stop: 90, target: 160 };
  assert.equal(M.candidates([r], now).length, 0);
  assert.equal(M.candidates([{ ...r, kind: 'obsidian-l11' }], now).length, 0);
  for (const k of ['obsidian-l8', 'obsidian-l9', 'obsidian-m1']) assert.equal(M.candidates([{ ...r, kind: k }], now).length, 1);
  assert.deepEqual(M.PAPER_ONLY, ['obsidian-l6', 'obsidian-l10', 'obsidian-l11', 'obsidian-l12', 'obsidian-l13']);
  assert.equal(M.candidates([{ ...r, kind: 'obsidian-f1' }], now).length, 1);
});

test('L10 is paper only, and no Nasdaq entry filled at 20:00-23:59 UTC is sent', async () => {
  const M = await import('../council/live-obsidian.mjs'), day = Date.UTC(2026, 11, 2) / 1000;
  const r = (h, o) => ({ id: 'x' + h, kind: 'obsidian-f1', market: 'nas100', status: 'open', t: day + h * 3600, first: day + h * 3600 + 5, side: 1, entry: 100, stop: 90, target: 160, ...o });
  for (const k of ['obsidian-l10']) assert.equal(M.candidates([r(3, { kind: k })], day + 3 * 3600 + 10).length, 0);
  for (const h of [20, 21, 23]) assert.equal(M.candidates([r(h)], day + h * 3600 + 10).length, 0, 'hour ' + h);
  for (const h of [0, 3, 14, 19]) assert.equal(M.candidates([r(h)], day + h * 3600 + 10).length, 1, 'hour ' + h);
  assert.equal(M.candidates([r(21, { market: 'usdcad', kind: 'obsidian-c1' })], day + 21 * 3600 + 10).length, 1);   // other markets are not held
  assert.equal(M.candidates([r(3, { market: 'usdjpy', kind: 'obsidian-j2' })], day + 3 * 3600 + 10).length, 0);   // USD/JPY left Obsidian (owner, 3 Dec 2026)
});

// 2 Dec 2026 (owner: "the big losses was mine", "i want to improve the bot", "do all")
test('the bot books its own results from the broker\'s deals and names a position added to by hand', async () => {
  const { bookNets, ownBook, needsNet } = await import('../council/live-obsidian.mjs');
  const iso = (t) => new Date(t * 1000).toISOString();
  const T = [{ id: 'a', positionId: '11', status: 'closed-broker', openedAt: iso(NOW - 3600), closedAt: iso(NOW - 60), volume: 21, riskUsd: 13.59 },
    { id: 'b', positionId: '12', status: 'closed', openedAt: iso(NOW - 3000), closedAt: iso(NOW - 30), volume: 10, riskUsd: 10 },
    { id: 'c', positionId: '13', status: 'closed', openedAt: iso(NOW - 3000), closedAt: iso(NOW - 30), volume: 10, riskUsd: 5 },
    { id: 'd', status: 'skip' }, { id: 'e', positionId: '14', status: 'open', riskUsd: 9 }];
  let asked = null;
  const s = { async send(type, p) { assert.equal(type, PT.DEAL_LIST_REQ); asked = p; return { deal: [
    { positionId: 11, closePositionDetail: { grossProfit: -2900, swap: 0, commission: -137, moneyDigits: 2, closedVolume: 42 } },
    { positionId: 12, closePositionDetail: { grossProfit: 1500, swap: -10, commission: -40, moneyDigits: 2, closedVolume: 5 } },
    { positionId: 12, closePositionDetail: { grossProfit: 1500, swap: 0, commission: -40, moneyDigits: 2, closedVolume: 5 } },
    { positionId: 99, closePositionDetail: { grossProfit: -99900, moneyDigits: 2, closedVolume: 1 } }, { positionId: 12 }] }; } };
  assert.equal(await bookNets(s, 88, T, NOW), 2); assert.ok(asked.toTimestamp - asked.fromTimestamp <= 7 * 86400e3 + 120e3);
  assert.equal(T[0].net, -30.37); assert.equal(T[0].R, -2.23); assert.match(T[0].byHand, /added by hand/);
  assert.equal(T[1].net, 29.1); assert.equal(T[1].R, 2.91); assert.equal(T[1].byHand, undefined);
  assert.equal(T[2].net, undefined); assert.equal(T[2].netTries, 1); assert.ok(needsNet(T[2], NOW));
  // another account's (the owner's hand) deal is never counted; an unread result counts as a full loss
  assert.deepEqual(ownBook(T), { net: +(-30.37 + 29.1 - 5).toFixed(2), n: 3, assumed: 1 });
  assert.deepEqual(ownBook(T, NOW - 45), { net: 24.1, n: 2, assumed: 1 });
  for (let i = 0; i < 9; i++) T[2].netTries = i; T[2].netTries = 6; assert.equal(needsNet(T[2], NOW), false, 'not asked for ever');
});
test('count own: hand losses on the same account never stop the bot for good; its own losses do (owner rule live-count-own)', () => {
  const T = fs.readFileSync(new URL('../council/trader.mjs', import.meta.url), 'utf8'); assert.match(T, /id: 'live-count-own', apply: \(c\) => \{ c\.live = \{ \.\.\.\(c\.live \|\| \{\}\), count: 'own' \}; \}/);
  // owner, 3 Dec 2026: "resume the live account": the rule names a time after the 1 Dec halt
  const rs = T.match(/id: 'live-resume-2026-12-03', apply: \(c\) => \{ c\.live = \{ \.\.\.\(c\.live \|\| \{\}\), resume: '([^']+)' \}; \}/); assert.ok(rs); assert.ok(Date.parse(rs[1]) > Date.parse('2026-12-01T15:30:35.000Z'));
  const L = liveConfig({ live: { ...CFG.live, count: 'own', start: 1000, stopLine: 600 } }); assert.equal(L.count, 'own');
  assert.equal(liveConfig({ live: { ...CFG.live, count: 'x' } }).count, undefined);
  const dir = setup([]); fs.mkdirSync(path.join(dir, 'live'));
  // the balance is $4 after trades by hand, the bot itself is +18: not halted, and it may risk no more than the balance holds
  let g = totalGate(dir, 4.11, L, NOW, true, 'live', { net: 18.02 }); assert.equal(g.ok, true); assert.equal(g.budget, 400); assert.equal(g.room, 4.11);
  g = totalGate(dir, 5000, L, NOW, true, 'live', { net: -150 }); assert.equal(g.ok, true); assert.equal(g.room, 250);
  g = totalGate(dir, 5000, L, NOW, true, 'live', { net: -400 }); assert.equal(g.halted, true); assert.match(g.why, /own trades have lost 400\.00/);
  assert.equal(totalGate(dir, 5000, L, NOW + 60, true, 'live', { net: 0 }).halted, true, 'stays halted until a resume');
  assert.match(totalGate(dir, 5000, L, NOW + 60, true, 'live', { net: 0 }).why, /own trades had lost 400\.00 of a budget of 400/);
  assert.equal(totalGate(dir, 5000, { ...L, resume: new Date((NOW + 3600) * 1000).toISOString() }, NOW + 7200, true, 'live', { net: 0 }).ok, true);
  // a stop line above the start (the owner's $250 line on a $200 start): the budget is stopAt of the start
  const d2 = setup([]); fs.mkdirSync(path.join(d2, 'live')); assert.equal(totalGate(d2, 300, liveConfig({ live: { ...CFG.live, count: 'own', stopLine: 250 } }), NOW, true, 'live', { net: 0 }).budget, 100);
  // without the setting nothing changes
  const d3 = setup([]); fs.mkdirSync(path.join(d3, 'live')); assert.equal(totalGate(d3, 100, liveConfig(CFG), NOW, true, 'live', { net: 50 }).halted, true);
});
test('a pass books the result of a trade the broker closed, and records the fill gap on a new order', async () => {
  const cfg = { live: { ...CFG.live, count: 'own' } }, r = rec({}), dir = setup([r], cfg), b = fake({ balance: 2000 });
  await go(dir, b); let t = J(dir).trades[0]; assert.equal(t.status, 'open'); assert.equal(t.gapR, 0.08); assert.equal(t.lateS, 60);   // filled 2 points above a 25-point risk
  b.positions = []; const send0 = b.connect; let deals = 0;
  b.connect = async (o) => { const c = await send0(o), inner = c.s.send; c.s.send = async (type, p) => (type === PT.DEAL_LIST_REQ ? (deals++, { deal: [{ positionId: Number(t.positionId), closePositionDetail: { grossProfit: -250, commission: -6, moneyDigits: 2, closedVolume: t.volume } }] }) : inner(type, p)); return c; };
  await go(dir, b, NOW + 30); t = J(dir).trades[0]; assert.equal(t.status, 'closed-broker'); assert.equal(t.net, -2.56); assert.equal(deals, 1);
  await go(dir, b, NOW + 60); assert.equal(deals, 1, 'booked once, no more connections for it');
});

test('a member test trade: smallest volume, a stop on the order, closed at once', async () => {
  const { testTrade } = await import('../council/live-obsidian.mjs');
  const { PT } = await import('../council/ctrader-mirror.mjs');
  const sent = []; const now = 1796250000;
  const s = { send: async (pt, m) => { sent.push([pt, m]);
    if (pt === PT.SYMBOLS_LIST_REQ) return { symbol: [{ symbolId: 6, symbolName: 'NAS100' }, { symbolId: 7, symbolName: 'EURUSD' }] };
    if (pt === PT.SYMBOL_BY_ID_REQ) return { symbol: [{ digits: 5, minVolume: 1 }] };
    if (pt === PT.NEW_ORDER_REQ) return { deal: { executionPrice: 25000 }, position: { positionId: 9 } };
    if (pt === PT.RECONCILE_REQ) return { position: [{ positionId: 9, stopLoss: 24900, tradeData: { label: 'lv-obs-test', volume: 1 } }] };
    if (pt === PT.CLOSE_POSITION_REQ) return { deal: { executionPrice: 24999 } };
    return {}; } };
  const r = await testTrade(s, 1, [{ id: 'x', kind: 'obsidian-f1', market: 'nas100', entry: 25000, t: now - 60 }], now);
  const o = sent.find(([pt]) => pt === PT.NEW_ORDER_REQ)[1];
  assert.equal(r.ok, true); assert.equal(o.volume, 1); assert.ok(o.relativeStopLoss > 0); assert.equal(o.orderType, 1);
  assert.equal(o.symbolId, 7, 'EUR/USD, not the Nasdaq (fees)'); assert.equal(o.relativeStopLoss, 300); assert.equal(r.market, 'EURUSD');
  assert.ok(sent.some(([pt]) => pt === PT.CLOSE_POSITION_REQ)); assert.equal(r.closed, 24999);
});

test('f1 entries filled in the 06:00 UTC hour are not sent live; its other hours and other rules at 06:00 are', async () => {
  const { F1_SKIP_HOURS, f1Late } = await import('../council/live-obsidian.mjs');
  assert.deepEqual(F1_SKIP_HOURS, [6]);
  const at = (h, m = 5) => Date.UTC(2026, 11, 3, h, m) / 1000;
  for (const h of [3, 4, 5]) { const t = at(h); assert.equal(candidates([rec({ kind: 'obsidian-f1', t, first: t })], t + 30).length, 1, 'f1 at ' + h); }
  const t6 = at(6);
  assert.equal(f1Late({ kind: 'obsidian-f1', t: t6 }), true);
  assert.equal(candidates([rec({ kind: 'obsidian-f1', t: t6, first: t6 })], t6 + 30).length, 0);
  assert.equal(candidates([rec({ kind: 'obsidian-f1', t: at(6, 55), first: at(6, 55) })], at(6, 55) + 30).length, 0);
  assert.equal(candidates([rec({ kind: 'obsidian-l8', t: t6, first: t6 })], t6 + 30).length, 1, 'another rule at 06:00 still goes');
});

// ─── the upgrades of 3 Dec 2026 (owner: "All") ───
const { dayOwnR, losingRun, sameSide, resultR, openEvent, closeEvent, DAY_CAP_R, RUN_N, UNTIL_GRACE } = await import('../council/live-obsidian.mjs');
const isoAt = (t) => new Date(t * 1000).toISOString();
const seed = (dir, trades, sub = 'live') => { fs.mkdirSync(path.join(dir, sub), { recursive: true }); fs.writeFileSync(path.join(dir, sub, 'obsidian.json'), JSON.stringify({ trades })); };
const lost = (i, o = {}) => ({ id: 'old' + i, kind: 'obsidian-f1', market: 'nas100', side: 1, status: 'closed-broker', positionId: String(100 + i), closedAt: isoAt(NOW - 3000 + i), riskUsd: 10, net: -10, R: -1, closeAlerted: true, ...o });

test('one position a market and side: a second rule on the same move is skipped and never sent later; the other side and another market still go', async () => {
  const dir = setup([rec(), rec({ id: 'obsidian-l8-b1', kind: 'obsidian-l8' }), rec({ id: 'obsidian-q3-s1', kind: 'obsidian-q3', side: -1, stop: 21025, target: 20925 })]), b = fake({ balance: 100000 });
  await go(dir, b);
  const T = J(dir).trades; assert.equal(news(b).length, 2); assert.deepEqual(T.map((t) => t.status), ['open', 'skip', 'open']); assert.match(T[1].why, /one position a market and side/);
  await go(dir, b, NOW + 20); assert.equal(news(b).length, 2, 'the skipped record is not sent on a later pass');
  assert.equal(sameSide(T, 'nas100', 1), true); assert.equal(sameSide(T, 'xau', 1), false);
});

test('the time limit is kept: a position whose desk record is gone is closed after its limit, not before', async () => {
  const dir = setup([rec({ until: NOW + 600 })]), b = fake({ balance: 100000 });
  await go(dir, b); assert.equal(J(dir).trades[0].until, NOW + 600);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [] }));   // the record left the desk
  await go(dir, b, NOW + 600 + UNTIL_GRACE - 5); assert.equal(J(dir).trades[0].status, 'open'); assert.equal(b.positions.length, 1);
  await go(dir, b, NOW + 600 + UNTIL_GRACE + 5); const t = J(dir).trades[0]; assert.equal(t.status, 'closed'); assert.match(t.why, /time limit/); assert.equal(b.positions.length, 0);
});

test('sent before: a record whose comment is on the broker\'s own order list is not sent again; a failed list read changes nothing', async () => {
  const dir = setup([rec()]), b = fake({ balance: 100000 }), c0 = b.connect;
  b.connect = async (o) => { const c = await c0(o), inner = c.s.send; c.s.send = async (type, p) => (type === PT.ORDER_LIST_REQ ? { order: [{ tradeData: { label: OBS.label, comment: OBS.label + ' ' + rec().id } }, { tradeData: { label: 'other', comment: 'x' } }] } : inner(type, p)); return c; };
  await go(dir, b); assert.equal(news(b).length, 0); assert.match(J(dir).trades[0].why, /already sent/);
  const dir2 = setup([rec()]), b2 = fake({ balance: 100000 }); await go(dir2, b2); assert.equal(news(b2).length, 1, 'the fake refuses the list read: the order goes as before');
});

test('a losing run: three losing bot trades in a row on a market today stop that market for the day, another market still trades', async () => {
  const run3 = [lost(1), lost(2), lost(3)];
  assert.equal(losingRun(run3, NOW, 'nas100'), 3); assert.equal(losingRun(run3, NOW, 'xau'), 0); assert.equal(RUN_N, 3);
  assert.equal(losingRun([lost(1), lost(2, { net: 5, R: 0.5 }), lost(3)], NOW, 'nas100'), 1, 'a winner breaks the run');
  assert.equal(losingRun(run3.map((t) => ({ ...t, closedAt: isoAt(NOW - 2 * 86400) })), NOW, 'nas100'), 0, 'yesterday does not count');
  assert.equal(resultR({ status: 'closed', deskR: 0.4 }), 0.4); assert.equal(resultR({ status: 'closed-broker' }), -1, 'a result not read counts as a loss');
  const dir = setup([rec(), rec({ id: 'obsidian-g2-b1', kind: 'obsidian-g2', market: 'xau', entry: 4000, stop: 3990, target: 4020 })]), b = fake({ balance: 100000 }); seed(dir, run3);
  await go(dir, b); const T = J(dir).trades.slice(3);
  assert.equal(news(b).length, 1); assert.equal(T[0].status, 'skip'); assert.match(T[0].why, /3 losing trades in a row/); assert.equal(T[1].status, 'open');
});

test('a member account: no new trade once the bot\'s own trades of the day have lost 3R; the owner\'s account has no such cap; hand-altered trades are not counted', async () => {
  const cfg = { ...CFG, liveMembers: { carlos: { on: true, account: '*0557' } } };
  const day = [lost(1, { market: 'xau' }), lost(2, { market: 'usdcad' }), lost(3, { market: 'xau', R: -1.2 })];
  assert.deepEqual(dayOwnR(day, NOW), { R: -3.2, n: 3 }); assert.equal(DAY_CAP_R, 3);
  assert.equal(dayOwnR([...day, lost(4, { byHand: 'x', R: -9 })], NOW).R, -3.2);
  const dir = setup([rec()], cfg), b = fake({ balance: 100000 }); seed(dir, day, path.join('live', 'carlos'));
  await step({ env: ENV, dir, now: NOW, connect: b.connect, log: () => {}, pause: async () => {}, who: 'carlos' });
  const t = JSON.parse(fs.readFileSync(path.join(dir, 'live', 'carlos', 'obsidian.json'), 'utf8')).trades[3];
  assert.equal(news(b).length, 0); assert.equal(t.status, 'skip'); assert.match(t.why, /lost 3\.20R on this account today/);
  const own = setup([rec()], cfg), b2 = fake({ balance: 100000 }); seed(own, day); await go(own, b2); assert.equal(news(b2).length, 1, 'the owner keeps the balance daily stop instead');
});

test('alerts: the owner\'s account sends one message on an open and one on a close with its R; a member account sends none; nothing without a topic', async () => {
  const dir = setup([rec()]), b = fake({ balance: 100000 }), got = [];
  const run = (now, o = {}) => step({ env: ENV, dir, now, connect: b.connect, log: () => {}, pause: async () => {}, notify: async (ev) => { got.push(...ev); }, ...o });
  await run(NOW); assert.equal(got.length, 1); assert.match(got[0].title, /Live trade opened: Nasdaq 100 buy \(f1\)/); assert.match(got[0].msg, /stop 20977/); assert.ok(!/\$|balance/i.test(got[0].title + got[0].msg), 'no money in an alert');
  b.positions.length = 0;   // the broker closed it; its deal cannot be read by the fake, so the message waits for the result
  await run(NOW + 60); assert.equal(got.length, 1);
  const f = path.join(dir, 'live', 'obsidian.json'), S = JSON.parse(fs.readFileSync(f, 'utf8')); Object.assign(S.trades[0], { net: 12.5, R: 0.5 }); fs.writeFileSync(f, JSON.stringify(S));
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ id: 'obsidian-f1-b9', t: NOW + 100, first: NOW + 100 })] }));
  await run(NOW + 120); assert.equal(got.filter((e) => /closed/.test(e.title)).length, 1); assert.match(got.find((e) => /closed/.test(e.title)).title, /\+0\.50R/);
  await run(NOW + 140); assert.equal(got.filter((e) => /closed/.test(e.title)).length, 1, 'once');
  assert.match(closeEvent({ market: 'xau', side: -1, kind: 'obsidian-g1', status: 'closed-broker', R: -1 }).title, /Gold sell \(g1\) -1\.00R/); assert.match(openEvent({ market: 'usdcad', side: 1, kind: 'obsidian-c1', fill: 1.4, stop: 1.39 }).msg, /no target/);
  const md = setup([rec()], { ...CFG, liveMembers: { carlos: { on: true, account: '*0557' } } }), bm = fake({ balance: 100000 }), gm = [];
  await step({ env: ENV, dir: md, now: NOW, connect: bm.connect, log: () => {}, pause: async () => {}, who: 'carlos', notify: async (ev) => { gm.push(...ev); } });
  assert.equal(news(bm).length, 1); assert.equal(gm.length, 0);
  const src = fs.readFileSync(new URL('../council/live-obsidian.mjs', import.meta.url), 'utf8'); assert.match(src, /if \(!topic && !\(tgTok && tgChat\)\) return;/); assert.match(src, /COUNCIL_ALERTS === 'off'/);
});

test('paper against live: the desk\'s own result is put beside a closed live trade once its record has ended', async () => {
  const dir = setup([rec()]), b = fake({ balance: 100000 }); await go(dir, b); b.positions.length = 0;
  await go(dir, b, NOW + 60); assert.equal(J(dir).trades[0].status, 'closed-broker'); assert.equal(J(dir).trades[0].deskR, undefined);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ status: 'stopped', R: -1 }), rec({ id: 'obsidian-f1-b9', t: NOW + 100, first: NOW + 100 })] }));
  await go(dir, b, NOW + 120); assert.equal(J(dir).trades[0].deskR, -1); assert.equal(J(dir).trades[0].deskStatus, 'stopped');
});

// 4 Dec 2026 (owner: no footprints at the broker): the record is saved as 'sending' before the order goes; a pass that ends before
// the answer leaves it, and the next pass finds the ONE matching unmarked position. Two that could be it: none is adopted
test('no marks: a pass lost after the send leaves a sending record that finds its position; two candidates: none adopted', async () => {
  const dir = setup([rec()]), b = fake({ balance: 10000 });
  await go(dir, b); const t0 = J(dir).trades[0]; assert.equal(t0.status, 'open'); assert.ok(t0.sentAt); assert.equal(t0.symbolId, 9);
  // the same pass, had it died after the send: the record still says 'sending' and holds no position id
  const lost = { ...t0, status: 'sending' }; delete lost.positionId; delete lost.fill;
  fs.writeFileSync(path.join(dir, 'live', 'obsidian.json'), JSON.stringify({ trades: [lost] }));
  await go(dir, b, NOW + 20); assert.equal(news(b).length, 1, 'never sent twice'); const t = J(dir).trades[0];
  assert.equal(t.status, 'open'); assert.equal(t.positionId, String(b.positions[0].positionId)); assert.ok(t.adopted);
  // a second unmarked position of the same size and side opened in the same seconds (a hand trade): which one is ours is unknown
  b.positions.push({ ...b.positions[0], positionId: 999, tradeData: { ...b.positions[0].tradeData } });
  fs.writeFileSync(path.join(dir, 'live', 'obsidian.json'), JSON.stringify({ trades: [lost] }));
  await go(dir, b, NOW + 40); assert.equal(J(dir).trades[0].positionId, undefined, 'none guessed'); assert.equal(news(b).length, 1);
});

// Obsidian Original on the owner's demo accounts (22 Dec 2026, the Live page's switches)
const ORI = { ref: 'original-0123456789ab', id: '77', on: true, at: NOW - 600, token: 'x' };
const goO = (dir, b, o = {}, now = NOW) => step({ env: { ...ENV, CTRADER_LIVE: '' }, dir, now, original: { ...ORI, ...o }, connect: b.connect, log: () => {}, pause: async () => {}, notify: async () => { throw new Error('no alerts'); } });
const JO = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'live', ORI.ref, 'obsidian.json'), 'utf8'));
test('Original on a demo account: 0.5 % with a stop, own files, no live switch needed; nothing from before it was turned on', async () => {
  const dir = setup([rec()], { live: { on: false } }), b = fake({ balance: 10000 });
  await goO(dir, b); await goO(dir, b);
  const n = news(b); assert.equal(n.length, 1); assert.equal(n[0].volume, 200); assert.equal(n[0].relativeStopLoss, 25 * 100000);
  assert.ok(!('label' in n[0] || 'comment' in n[0] || 'clientOrderId' in n[0])); assert.equal(JO(dir).trades[0].status, 'open'); assert.ok(!fs.existsSync(path.join(dir, 'live', 'obsidian.json')));
  const late = fake({ balance: 10000 }); await goO(setup([rec()], {}), late, { at: NOW - 10 }); assert.equal(news(late).length, 0);
});
test('Original off: no new trade and no connection, but an open one is still guarded and closed with its record', async () => {
  const idle = fake(), d0 = setup([rec()], {}); await goO(d0, idle, { on: false }); assert.equal(idle.sent.length, 0); assert.ok(!fs.existsSync(path.join(d0, 'live')));
  const dir = setup([rec()], {}), b = fake({ balance: 10000 }); await goO(dir, b);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ status: 'stop', R: -1 }), rec({ id: 'obsidian-f1-b' + (NOW - 5), t: NOW - 5, side: -1, stop: 21025, target: 20925 })] }));
  await goO(dir, b, { on: false }); assert.equal(news(b).length, 1); assert.equal(b.positions.length, 0); assert.equal(JO(dir).trades.length, 1); assert.equal(JO(dir).trades[0].status, 'closed');
});
test('Original never trades a live account, a missing one or the council\'s own demo account', () => {
  const list = [{ ctidTraderAccountId: 77, traderLogin: 5557777, isLive: false }, { ctidTraderAccountId: 88, traderLogin: 1, isLive: true }, { ctidTraderAccountId: 99, traderLogin: 2 }];
  assert.equal(originalAccount(list, '77', '123').traderLogin, 5557777);
  for (const [id, council] of [['88', ''], ['99', ''], ['5', ''], ['77', '77'], ['77', '5557777'], ['77', '*7777']]) assert.throws(() => originalAccount(list, id, council));
});
test('the runner reads its list from the site, and a refusal is no list', async () => {
  const J1 = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 403, headers: { get: () => 'application/json' }, json: async () => body });
  const a = { ref: ORI.ref, id: '77', on: true, at: 1797800000000 };
  assert.deepEqual(await fetchOriginal(ENV, J1({ accounts: [a, a, { ...a, ref: '../x' }, { ...a, id: 'abc' }], box: seal({ accessToken: 'tok' }, ENV) })), [{ ref: ORI.ref, id: '77', on: true, at: 1797800000, token: 'tok' }]);
  assert.equal(await fetchOriginal(ENV, J1({}, false)), null);
});
test('Original beside V3 and the breakouts: their same-size orders are not taken for its own, sent or lost; a net account is refused', async () => {
  const withList = (b, order) => { const c = b.connect; b.connect = async (x) => { const r = await c(x), send = r.s.send; r.s.send = async (t, p) => (t === PT.ORDER_LIST_REQ ? { order } : send(t, p)); return r; }; return b; };
  // V3 sent the same trade moments ago: the Original still sends its own
  for (const [orderType, n] of [[5, 1], ['STOP', 1], [1, 0]]) { const dir = setup([rec()], {}), b = withList(fake({ balance: 10000 }), [{ orderId: 1, positionId: 900, orderType, tradeData: { symbolId: 9, volume: 200, tradeSide: 1 } }]); await goO(dir, b); assert.equal(news(b).length, n, 'type ' + orderType); }
  // its own answer was lost: only a plain market order's position is adopted
  for (const [kinds, pid] of [[{ 900: 5, 901: 1 }, '901'], [{ 900: 5 }, undefined]]) {
    const dir = setup([rec()], {}), sentAt = new Date(NOW * 1000).toISOString(), at = NOW * 1000, p = (id) => ({ positionId: +id, price: 21002, stopLoss: 20977, tradeData: { symbolId: 9, volume: 200, tradeSide: 1, openTimestamp: at } });
    fs.mkdirSync(path.join(dir, 'live', ORI.ref), { recursive: true }); fs.writeFileSync(path.join(dir, 'live', ORI.ref, 'obsidian.json'), JSON.stringify({ trades: [{ id: rec().id, kind: 'f1', market: 'nas100', side: 1, status: 'sending', symbolId: 9, volume: 200, sentAt, seenAt: sentAt, digits: 2 }] }));
    const b = withList(fake({ balance: 10000 }), Object.entries(kinds).map(([id, orderType]) => ({ positionId: +id, orderType }))); b.positions = Object.keys(kinds).map(p); await goO(dir, b, {}, NOW + 20);
    assert.equal(JO(dir).trades[0].positionId, pid); assert.equal(b.positions.length, Object.keys(kinds).length, 'nothing is closed'); }
  const net = fake({ balance: 10000 }), c = net.connect; net.connect = async (x) => { const r = await c(x), send = r.s.send; r.s.send = async (t, p) => { const v = await send(t, p); return t === PT.TRADER_REQ ? { trader: { ...v.trader, accountType: 1 } } : v; }; return r; };
  const d = setup([rec()], {}); await goO(d, net, { shared: true }); assert.equal(news(net).length, 0); assert.match(JO(d).trades[0].why, /hedged/); const alone = setup([rec()], {}); await goO(alone, net); assert.equal(news(net).length, 1);
});

test('Original past the daily loss limit: no new trade, the open one is still looked after', async () => {
  const none = fake({ balance: 10000 }), d0 = setup([rec()], {}); await goO(d0, none, { held: true }); assert.equal(news(none).length, 0);
  const dir = setup([rec()], {}), b = fake({ balance: 10000 }); await goO(dir, b); assert.equal(b.positions.length, 1);
  fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec({ status: 'stop', R: -1 }), rec({ id: 'obsidian-f1-b' + (NOW - 5), t: NOW - 5, side: -1, stop: 21025, target: 20925 })] }));
  await goO(dir, b, { held: true }); assert.equal(news(b).length, 1); assert.equal(b.positions.length, 0);
});
