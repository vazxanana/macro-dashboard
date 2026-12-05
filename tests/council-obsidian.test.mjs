// node --test tests/council-obsidian.test.mjs: the council is Obsidian (owner, 4 Dec 2026: "the council will now be the obsidian",
// chose "Obsidian replaces the council's trading", 0.5 % a trade, and an "Obsidian" switch per member, off unless the owner turns it on).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { step, councilConfig, COUNCIL } from '../council/live-obsidian.mjs';
import { dropNewCouncil } from '../council/shadow-cut.mjs';
import { PT } from '../council/ctrader-mirror.mjs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = 1796000000, AT = '2100-01-01T00:00:00Z';
const ENV = { CTRADER_CLIENT_ID: 'id', CTRADER_CLIENT_SECRET: 's', CTRADER_ACCESS_TOKEN: 't', CTRADER_ACCOUNT_ID: '4242' };   // no CTRADER_LIVE: the demo needs none
const CO = { on: true, from: new Date((NOW - 3600) * 1000).toISOString(), risk: 0.005 };
const rec = (o) => ({ id: 'obsidian-f1-b' + (NOW - 60), kind: 'obsidian-f1', market: 'nas100', side: 1, t: NOW - 60, first: NOW - 30, entry: 21000, stop: 20975, target: 21075, status: 'open', float: 0.1, ...o });
function setup(records, cfg) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coobs-')); fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg));
  fs.mkdirSync(path.join(dir, 'obsidian')); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records })); return dir;
}
function fake(balance = 10000) {
  const b = { sent: [], positions: [], next: 1, px: 21002 };
  const s = { close() {}, async send(type, payload) { b.sent.push({ type, payload });
    switch (type) {
      case PT.RECONCILE_REQ: return { position: b.positions.map((x) => ({ ...x })) };
      case PT.TRADER_REQ: return { trader: { balance: balance * 100, moneyDigits: 2 } };
      case PT.SYMBOLS_LIST_REQ: return { symbol: [{ symbolId: 9, symbolName: 'NAS100' }] };
      case PT.SYMBOL_BY_ID_REQ: return { symbol: [{ symbolId: payload.symbolId[0], digits: 2, stepVolume: 10, minVolume: 10, maxVolume: 1e6 }] };
      case PT.NEW_ORDER_REQ: { const sl = payload.relativeStopLoss / 100000, p = { positionId: 500 + b.next++, price: b.px, stopLoss: +(b.px - sl).toFixed(2), tradeData: { volume: payload.volume, label: payload.label, comment: payload.comment, tradeSide: payload.tradeSide } }; b.positions.push(p); return { position: p, deal: { executionPrice: b.px } }; }
      case PT.ORDER_LIST_REQ: return { order: [] };
      default: return {};
    } } };
  b.connect = async ({ account }) => { b.account = account; return { s, ctid: 88 }; };
  return b;
}
const go = (dir, b) => step({ env: ENV, dir, now: NOW, connect: b.connect, log: () => {}, pause: async () => {}, council: true, notify: async () => { throw new Error('no alert for the demo'); } });
const news = (b) => b.sent.filter((m) => m.type === PT.NEW_ORDER_REQ).map((m) => m.payload);

test('councilConfig: off unless councilObsidian is on with a start time and the council demo account; at most 0.5 % a trade', () => {
  assert.match(councilConfig({}, ENV).off, /off/);
  assert.match(councilConfig({ councilObsidian: { on: true } }, ENV).off, /from/);
  assert.match(councilConfig({ councilObsidian: CO }, {}).off, /CTRADER_ACCOUNT_ID/);
  const L = councilConfig({ councilObsidian: { ...CO, risk: 0.05 } }, ENV);
  assert.equal(L.risk, 0.005); assert.equal(L.goldRisk, 0.005); assert.equal(L.account, '4242'); assert.equal(L.only, 'obsidian');
  assert.equal(L.from, NOW - 3600);
});

test('councilConfig: gold and per-market shares (owner, 5 Dec 2026: less risk on jumpier systems), each held to 0.05 % - 0.5 %', () => {
  const L = councilConfig({ councilObsidian: { ...CO, risk: 0.005, goldRisk: 0.0038, riskBy: { nas100: 0.003, usdcad: 0.09, xau: 0.004 } } }, ENV);
  assert.equal(L.risk, 0.005); assert.equal(L.goldRisk, 0.0038);
  assert.deepEqual(L.riskBy, { nas100: 0.003, usdcad: 0.005 });   // capped at 0.5 %; gold only through goldRisk
  const M = councilConfig({ councilObsidian: CO }, ENV); assert.equal(M.riskBy, undefined); assert.equal(M.goldRisk, 0.005);
});

test('the council demo account sizes a Nasdaq order at its own share', async () => {
  const dir = setup([rec()], { councilObsidian: { ...CO, riskBy: { nas100: 0.003 } } }), b = fake();
  await go(dir, b);
  assert.equal(news(b)[0].volume, 120);   // 10,000 x 0.3 % / $25 a unit = 1.2 units
});

test('the council demo account takes a fresh Obsidian record once, at 0.5 %, with its stop; files under live/_council; no alert', async () => {
  const dir = setup([rec()], { councilObsidian: CO }), b = fake();
  await go(dir, b); await go(dir, b);
  const n = news(b); assert.equal(n.length, 1); assert.equal(b.account, '4242');
  assert.ok(n[0].relativeStopLoss > 0, 'rule 1: the order carries its stop');
  assert.equal(n[0].volume, 200);   // 10,000 x 0.5 % / $25 a unit = 2 units
  const J = JSON.parse(fs.readFileSync(path.join(dir, COUNCIL.sub, 'obsidian.json'), 'utf8')); assert.equal(J.trades.length, 1);
  assert.ok(!fs.existsSync(path.join(dir, 'live', 'obsidian.json')), 'the live account\'s file is untouched');
});

test('a record filled before the switch is never sent; off = nothing sent', async () => {
  const b = fake();
  await go(setup([rec({ first: NOW - 7200, t: NOW - 7300 })], { councilObsidian: CO }), b);
  const r = await go(setup([rec()], { councilObsidian: { ...CO, on: false } }), b);
  assert.equal(r.skipped, 'off'); assert.equal(news(b).length, 0);
});

test('the default connection is the demo one, which refuses a live account', () => {
  const src = read('council/live-obsidian.mjs');
  assert.match(src, /if \(council\) \{ who = '_council'; connect = connect \|\| gotobiConnect; \}/);
  assert.match(read('council/gotobi.mjs'), /if \(acc\.isLive !== false\) throw Object\.assign\(new Error\('refused: not a demo account'\)/);
});

test('dropNewCouncil: with the switch on, no NEW council record is kept (live or shadow); records on file run on', () => {
  const had = new Set(['a']), list = [{ id: 'a', k: 'geg' }, { id: 'b', k: 'gtrend' }, { id: 'c', k: 'scalp', shadow: true }];
  assert.deepEqual(dropNewCouncil(list, had, { on: true }), { list: [{ id: 'a', k: 'geg' }], dropped: 2 });
  assert.equal(dropNewCouncil(list, had, { on: false }).list.length, 3);
  assert.equal(dropNewCouncil(list, had, null).list.length, 3);
  const tr = read('council/trader.mjs');
  assert.match(tr, /id: 'council-is-obsidian', apply: \(c\) => \{ c\.councilObsidian = \{ on: true, from: new Date\(\)\.toISOString\(\), risk: 0\.005 \}; \}/);
  const i = tr.indexOf('dropNewCouncil(trades, HAD_TRADES, config.councilObsidian)'), w = tr.indexOf("wr('trades.json', trades);");
  assert.ok(i > 0 && i < w, 'filtered before trades.json is written');
});

test('the loop runs the council demo pass in the Obsidian watcher', () => {
  assert.match(read('.github/workflows/council.yml'), /timeout 60 node council\/live-obsidian\.mjs data council \|\| echo "Council Obsidian \(demo\) failed"/);
});

test('Obsidian is a permission the owner sets per member, off by default; the Desk view, nav and Equinox tab follow it', () => {
  const ms = read('market-structure.html'), us = read('api/users.js'), eq = read('equinox.html');
  assert.match(ms, /window\.MS_PERM_KEYS = \[[^\]]*'obsidian'\]/);
  assert.match(ms, /desk: true, obsidian: false \},\n  reviewer:/); assert.match(ms, /desk: true, obsidian: false \} \};/);
  assert.match(us, /const PERM_KEYS = \[[^\]]*'obsidian'\]/);
  assert.match(ms, /const PERM_LABEL = \{ obsidian: 'Obsidian: the council\\'s trading desk'/);
  assert.match(ms, /obsidian: 'obsidian' \};/);
  assert.match(ms, /<section class="view adm" id="v-obsidian" aria-label="Obsidian" hidden>/);
  assert.match(ms, /html\[data-deny~="obsidian"\] \[data-go="obsidian"\]/);
  assert.match(ms, /<a href="#obsidian" data-go="obsidian">/);
  assert.match(eq, /me\.role !== 'owner' && !\(me\.perms && me\.perms\.obsidian === true\)/);
});

test('Home\'s headline reads Obsidian\'s forward record only (never a replay) for an allowed account', async () => {
  const ms = read('market-structure.html');
  assert.match(ms, /const closed = \(!PUB && window\.MS_OBS_CLOSED\) \|\| sysClosed\(\)/);
  const js = /<script id="ms-obs-js">([\s\S]*?)<\/script>/.exec(ms)[1];
  const W = { document: { documentElement: { dataset: { mode: 'admin', deny: '' } }, querySelector: () => null }, msData: { json: () => new Promise(() => {}) }, setTimeout: () => {}, setInterval: () => {} };
  new Function('window', 'document', 'setTimeout', 'setInterval', js)(W, W.document, () => {}, () => {});
  const out = W.msObsClosed([{ id: 'a', kind: 'obsidian-g1', src: 'replay', status: 'target', endT: 5, R: 6 }, { id: 'b', kind: 'obsidian-f1', src: 'live', status: 'stopped', endT: 9, R: -1 },
    { id: 'c', kind: 'obsidian-f1', src: 'live', status: 'open', R: 0.3 }, { id: 'd', kind: 'obsidian-q1', src: 'live', status: 'time', endT: 11, R: 0.4 }]);
  assert.deepEqual(out.map((x) => [x.id, x.status, x.R, x.closed]), [['b', 'loss', -1, 9], ['d', 'win', 0.4, 11]]);
});
