// node --test tests/home-obsidian.test.mjs: Home counts Obsidian's open trades and never answers before they are read (23 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const H = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const js = /<script id="ms-obs-js">([\s\S]*?)<\/script>/.exec(H)[1];
const recs = [{ id: 'usdcad:x', src: 'live', status: 'open', market: 'usdcad', side: 1, t: 10, entry: 1.4, stop: 1.39, target: 1.42, float: 0.5 },
  { id: 'g', src: 'live', status: 'open', side: -1, t: 20, entry: 3600, stop: 3610, target: 3580, float: null }, { id: 'r', src: 'replay', status: 'open', side: 1, t: 30, entry: 1, stop: 0 }, { id: 'c', src: 'live', status: 'stopped', side: 1, endT: 9, R: -1, entry: 1, stop: 0 }];
const boot = async (answer, deny = 'obsidianX') => {   // a member with Obsidian and without X reads the Original's small file
  const ev = [], doc = { hidden: false, documentElement: { dataset: { mode: 'admin', deny } }, querySelector: () => null, dispatchEvent: (e) => ev.push(e.type) };
  const W = { MS_OBS_WAIT: !/obsidian$/.test(deny), MS_LIVE: { items: [{ x: { id: 's', shadow: true, market: 'xau', side: 'buy' }, fl: 1 }] }, FLOAT: { open: 0, sh: 1, tot: 1, liveTot: 0, risk: 0 }, msData: { json: answer }, drawn: 0, msRenderToday() { this.drawn++; } };
  const home = /  window\.msHomeLive = function \(\) \{[\s\S]*?\n  \};/.exec(H)[0]; new Function('window', home)(W);
  assert.equal(W.msHomeLive() === null, !/obsidian$/.test(deny), 'no answer while the file is on its way');
  new Function('window', 'document', 'location', 'CustomEvent', 'setTimeout', 'setInterval', js)(W, doc, { hash: '' }, class { constructor(t) { this.type = t; } }, (f, ms) => { if (ms === 0) f(); }, () => {});
  await new Promise((r) => setTimeout(r, 5)); return { W, ev };
};

test('open Obsidian trades come first on Home, replays and closed ones never', async () => {
  const { W, ev } = await boot(async () => ({ records: recs })), L = W.msHomeLive();
  assert.deepEqual(L.items.map((i) => [i.x.id, i.x.market, i.x.side, i.fl]), [['g', 'xau', 'sell', 0], ['usdcad:x', 'usdcad', 'buy', 0.5], ['s', 'xau', 'buy', 1]]);
  assert.deepEqual([L.F.open, L.F.sh, L.F.liveTot, L.F.tot], [2, 1, 0.5, 1.5]);
  assert.equal(W.FLOAT.open, 0, 'the Council\'s own figures are untouched');
  assert.equal(W.drawn, 1); assert.deepEqual(ev, ['ms:obs', 'ms:live']); assert.equal(W.MS_OBS_CLOSED.length, 1);
});

test('a file that cannot be read does not hold Home, and an account without Obsidian never waits', async () => {
  for (const bad of [async () => null, async () => { throw new Error('x'); }]) { const { W } = await boot(bad); assert.equal(W.msHomeLive().items.length, 1); assert.equal(W.drawn, 1); }
  let asked = 0; const { W } = await boot(async () => { asked++; return { records: recs }; }, 'obsidian'); assert.equal(asked, 0); assert.equal(W.msHomeLive().F.open, 0);
});

test('the open rows of Obsidian lead to its page, not to the council\'s trade viewer', () => {
  assert.match(H, /g\.x\.obs \? '#obsidian' : '#trade\//); assert.match(H, /x\.obs \? '#obsidian' : '#trade\//);
  assert.match(H, /if \(!PUB && window\.MS_OBS_WAIT\) return;/);
});

test('the Council calendar gets Obsidian\'s closed forward trades, without the rule', async () => {
  const { W } = await boot(async () => ({ records: [...recs, { id: 'n', kind: 'obsidian-zz', market: 'nas100', src: 'live', status: 'target', side: 1, t: 1, endT: 12, entry: 5, stop: 4, target: 7, R: 2 }] }));
  assert.deepEqual(W.MS_OBS_CAL.map((x) => [x.market, x.label, x.side, x.R]), [['xau', 'XAU/USD', 'buy', -1], ['nq', 'NAS100', 'buy', 2]]);
  assert.doesNotMatch(JSON.stringify(W.MS_OBS_CAL), /obsidian-zz/, 'the rule id is never on the page');
  assert.match(H, /obs = canObs && \(CAL\.src === 'obs' \|\| !CAL\.picked\)/);
});

// Obsidian X took the council's place on Home (25 Dec 2026)
const T0 = Date.UTC(2026, 11, 24) / 1000, xr = (o) => ({ id: 'a', kind: 'obsidian-g1', market: 'xau', side: 1, t: T0 + 100, entry: 4000, stop: 3990, target: 4020, status: 'target', endT: T0 + 500, R: 2, src: 'live', ...o });
test('Home reads X: its three gold rules and V3, a shared trade once, nothing from before its record', async () => {
  const f = { 'obsidian/desk-new.json': { records: [xr(), xr({ id: 'b', kind: 'obsidian-q1' }), xr({ id: 'c', kind: 'obsidian-c1', market: 'usdcad' }), xr({ id: 'd', endT: T0 - 5 }), xr({ id: 'e', t: T0 + 200, status: 'open', R: null, endT: null, float: 0.4 })] },
    'obsidian/v3-new.json': { records: [xr({ id: 'v3-a', src: undefined, R: 1.5 }), xr({ id: 'v3-n', market: 'nas100', entry: 21000, stop: 20990, status: 'stopped', R: -1, src: undefined })] } };
  const { W } = await boot(async (p) => f[p], '');
  assert.deepEqual(W.MS_OBS_CLOSED.map((x) => [x.id, x.R]), [['v3-a', 1.5], ['v3-n', -1]]); assert.deepEqual(W.MS_OBS_OPEN.map((i) => i.x.id), ['e']);
  assert.doesNotMatch(JSON.stringify([W.MS_OBS_CAL, W.MS_OBS_OPEN]), /obsidian-/);
  const cut = structuredClone(f); cut['obsidian/desk-new.json'] = { trades: true, records: [xr({ kind: 'obsidian', t: T0 + 300 })] };   // a member's file names no rule
  assert.equal((await boot(async (p) => cut[p], '')).W.MS_OBS_CLOSED.length, 3);
});
test('Home reads X: one of its two files missing is "not read", never half a list', async () => {
  const { W } = await boot(async (p) => (/v3/.test(p) ? null : { records: [xr()] }), ''); assert.equal(W.MS_OBS_LOST, true); assert.equal(W.MS_OBS_CLOSED, undefined);
});
