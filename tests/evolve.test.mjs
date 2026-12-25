// node --test tests/evolve.test.mjs: the Obsidian desk's evolution (council/evolve.mjs, council/evolve-rules.mjs; owner, 22 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as E from '../council/evolve-rules.mjs';
import { turn, fresh, valid, run, vixAt, dailyAt, updateLog } from '../council/evolve.mjs';
import { step, PAPER_ONLY, lateNas, f1Late } from '../council/live-obsidian.mjs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 3, 9) / 1000, DAY = 86400;
let seq = 0;
const tr = (t, side, R, o = {}) => ({ id: 'x' + seq++, kind: 'obsidian-g1', side, t, entry: 4000, stop: 4000 - side * 20, target: 4000 + side * 60, status: R == null ? 'open' : 'stopped', ...(R == null ? {} : { R, endT: t + 600 }), src: 'live', ...o });
// `days` days from `from`: buys that win, sells that make `sell` (with a little spread, so t is finite)
const world = (from, days, sell, per = 4) => Array.from({ length: days }, (_, d) => Array.from({ length: per }, (_, k) => [tr(from + d * DAY + k * 1200, 1, 0.4 + (k % 2) * 0.2), tr(from + d * DAY + k * 1200 + 600, -1, sell + ((d + k) % 3 - 1) * 0.15)])).flat(2);
const IDEA = { rule: 'g1', dim: 'side', val: 'sell' };

test('the exam is pinned: changing it is the owner’s decision, not the engine’s', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(E.JUDGE)), { slots: 3, propose: { n: 20, days: 8, t: -1, share: 0.6, spare: 1.25, recent: 90 }, n: 60, days: 20, t: 3, maxDays: 120, rollEvery: 20, alike: 0.7, maxSkips: 6 });
  assert.throws(() => { 'use strict'; E.JUDGE.t = 0; }); assert.throws(() => { E.JUDGE.propose.t = 0; }); assert.throws(() => { E.DIMS.vix = () => 'x'; });
  const src = read('council/evolve.mjs'); assert.doesNotMatch(src, /writeFile|config\.json['"`]\s*\)\s*,|spawn|PT\.|NEW_ORDER/);
  for (const f of E.LOGGED_ONLY) assert.ok(!(f in E.DIMS), f + ' failed as a filter: logged, never proposed');
});
test('the judge counts what the bot sends', () => {
  assert.deepEqual([...E.PAPER].sort(), PAPER_ONLY.map((k) => k.replace('obsidian-', '')).sort());
  for (let h = 0; h < 24; h++) for (const [kind, market] of [['obsidian-f1', 'nas100'], ['obsidian-l8', 'nas100'], ['obsidian-g1', undefined], ['obsidian-c1', 'usdcad'], ['obsidian-l6', 'nas100']]) {
    const r = tr(Date.UTC(2026, 11, 3, h) / 1000, 1, 1, { kind, market }); assert.equal(E.traded(r), !(PAPER_ONLY.includes(kind) || lateNas(r) || f1Late(r)), kind + h); }
});
test('two ideas on the same trades: the first to pass takes them, the other starts again on what is left', () => {
  const S = fresh(T0), past = world(T0, 20, -0.6), t1 = T0 + 20 * DAY; S.running = [{ ...IDEA, start: t1 }, { rule: 'xau', dim: 'side', val: 'sell', start: t1 }];
  turn(S, past.concat(world(t1 + DAY, 22, -0.6)), t1 + 23 * DAY); assert.equal(S.champion.v, '1.1'); assert.equal(S.champion.skips.length, 1);
  assert.equal(S.running.find((x) => x.rule === 'xau').start, t1 + 23 * DAY); assert.equal(E.saved({ rule: 'xau', dim: 'side', val: 'sell' }, past, T0, [IDEA]).length, 0);
});
test('a version can only leave trades out: no stop, target, size or entry in an idea', () => {
  for (const bad of [{ rule: 'g1', dim: 'stop', val: 'wider' }, { rule: 'g1', dim: 'constructor', val: 'x' }, { rule: 'xau', dim: 'rule', val: 'all' }, { rule: '../x', dim: 'side', val: 'buy' }, null]) assert.ok(!E.validIdea(bad));
  assert.ok(E.validIdea(IDEA) && E.validIdea({ rule: 'xau', dim: 'side', val: 'sell' }));
});
test('the loop: propose, test on new trades only, promote, then back out when the left-out trades win', () => {
  const S = fresh(T0), past = world(T0, 20, -0.6), t1 = T0 + 20 * DAY; let recs = past;
  assert.match(turn(S, recs, t1)[0], /^proposed: .*sell side/); assert.equal(S.champion.skips.length, 0);
  const c = S.running[0]; assert.equal(c.now, undefined);
  turn(S, recs, t1 + 60); assert.equal(S.running.find((x) => x.start === c.start).now.n, 0, 'the trades that suggested it are never counted');
  recs = past.concat(world(t1 + DAY, 14, -0.6)); turn(S, recs, t1 + 15 * DAY); assert.equal(S.champion.v, '1.0', '56 trades over 14 days is not a reading');
  recs = past.concat(world(t1 + DAY, 22, -0.6)); const did = turn(S, recs, t1 + 23 * DAY);
  assert.ok(did.some((x) => /^version 1\.1/.test(x)), did.join()); assert.equal(S.champion.v, '1.1'); assert.ok(valid(S));
  assert.equal(S.versions[0].state, 'kept for rollback'); assert.equal(S.learn[c.dim].passed, 1);
  assert.match(E.skipFor(S.champion, tr(t1, -1, null), recs), /left out by version 1\.1/); assert.equal(E.skipFor(S.champion, tr(t1, 1, null), recs), null);
  recs = recs.concat(world(t1 + 24 * DAY, 6, 0.8)); const back = turn(S, recs, t1 + 31 * DAY);
  assert.ok(back.some((x) => /Back out/.test(x))); assert.equal(S.champion.v, '1.2'); assert.equal(S.champion.skips.length, 0); assert.equal(S.learn[c.dim].passed, 0);
  for (let k = 0; k < 4; k++) turn(S, recs, t1 + (32 + k) * DAY); assert.ok(!S.running.some((x) => E.keyOf(x) === E.keyOf(c)), 'a buried idea does not come back');
});
test('an idea that does not hold is buried, once, and its trades under another name count as the same idea', () => {
  const S = fresh(T0), past = world(T0, 20, -0.6), t1 = T0 + 20 * DAY; turn(S, past, t1); const c = S.running[0];
  const recs = past.concat(world(t1 + DAY, 22, 0.1)); const did = turn(S, recs, t1 + 23 * DAY);
  assert.ok(did.some((x) => /^buried/.test(x))); assert.equal(S.champion.v, '1.0');
  const P = E.propose(past, { taken: [IDEA] }); assert.ok(!P.some((x) => x.dim === 'side' && x.val === 'sell'), 'gold sells ARE rule g1 sells here');
  assert.ok(E.keyOf(c));
});
test('one reading: it is fixed by the first 60 trades, whatever comes later; an open trade in the sample is waited for', () => {
  const bad = world(T0, 20, -0.6, 3), later = world(T0 + 21 * DAY, 30, 2), a = E.judge(IDEA, T0, bad, T0 + 21 * DAY), b = E.judge(IDEA, T0, bad.concat(later), T0 + 60 * DAY);
  assert.equal(a.status, 'promoted'); assert.deepEqual(b, a);
  const wait = bad.concat(tr(T0 + 5 * DAY + 5, -1, null)); assert.equal(E.judge(IDEA, T0, wait, T0 + 21 * DAY).status, 'running');
  assert.equal(E.judge(IDEA, T0, [], T0 + 121 * DAY).status, 'buried');
  assert.equal(E.saved(IDEA, bad.map((r) => ({ ...r, src: 'replay' })), T0).length, 0, 'a replayed trade is never evidence');
});
test('what it learns: a kind of idea that keeps dying is tried later', () => {
  const recs = world(T0, 20, -0.6), key = (l) => E.propose(recs, { learn: l }).find((x) => x.rule === 'g1' && x.dim === 'side').rank;
  assert.ok(key({ side: { tried: 8, passed: 0 } }) < key({}) && key({ side: { tried: 4, passed: 4 } }) > key({}));
});
test('the market state is what was known at the entry', () => {
  const t = Date.UTC(2026, 11, 16, 15) / 1000, rows = [['2026-12-14', 20], ['2026-12-15', 21], ['2026-12-16', 99], ['2026-12-17', 99]];
  assert.deepEqual(vixAt(rows, t), { vix: 21, vixDate: '2026-12-15' }); assert.equal(vixAt([['2026-11-01', 20]], t).vix, null);
  const bars = Array.from({ length: 260 }, (_, i) => ({ time: t - (260 - i) * DAY, close: 100 + i * 0.1 + (i % 2) })), jump = { time: t - 3600, close: 1 };
  assert.deepEqual(dailyAt(bars.concat(jump), t), dailyAt(bars, t), 'the day still running is not used'); assert.equal(dailyAt(bars, t).trend, 'up');
  assert.deepEqual(dailyAt([], t), { trend: null, vol: null });
});
test('the log: a stamp is written once, the result once, a gap is filled, replayed trades stay out', () => {
  const M = {}, r = tr(T0, 1, null), now = T0 + 60; updateLog(M, [r, tr(T0, 1, 1, { src: 'replay' })], {}, now); const e = M['2026-12'].trades[0];
  assert.equal(M['2026-12'].trades.length, 1); assert.equal(e.vix, null); assert.ok(!('net' in e)); assert.ok(!e.late);
  updateLog(M, [{ ...r, status: 'stopped', R: -1, endT: T0 + 900, entry: 1 }], { vix: [['2026-12-02', 18]] }, now + 900);
  assert.equal(e.vix, 18); assert.equal(e.entry, 4000); assert.equal(e.net, -1.01);
});
const boot = (state) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evo-')); fs.mkdirSync(path.join(dir, 'obsidian', 'evolve'), { recursive: true });
  if (state !== undefined) fs.writeFileSync(path.join(dir, 'obsidian', 'evolve', 'state.json'), typeof state === 'string' ? state : JSON.stringify(state)); return dir; };
test('files: a damaged state is left alone, an old desk is logged and not judged, evolve.on false stops the turns', async () => {
  const recs = world(T0, 20, -0.6), now = T0 + 20 * DAY, feeds = async () => ({}), desk = (dir, at) => fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: new Date(at * 1000).toISOString(), records: recs }));
  let dir = boot('{"v":1'); desk(dir, now); assert.match((await run(dir, { now, feeds })).skipped, /state\.json/); assert.equal(fs.readFileSync(path.join(dir, 'obsidian/evolve/state.json'), 'utf8'), '{"v":1');
  dir = boot(); desk(dir, now - 7 * 3600); let r = await run(dir, { now, feeds }); assert.equal(r.running, 0); assert.equal(r.added, recs.length);
  dir = boot(); desk(dir, now); fs.writeFileSync(path.join(dir, 'config.json'), '{"evolve":{"on":false}}'); r = await run(dir, { now, feeds }); assert.equal(r.running, 0);
  dir = boot(); desk(dir, now); r = await run(dir, { now, feeds }); assert.equal(r.running, 1);
});

// ─── reach: the council's demo account leaves a trade out; the owner's real-money account and a member's never do ───
const NOW = 1798000000, AT = new Date((NOW - 5) * 1000).toISOString();
const champ = { ...fresh(NOW), champion: { v: '1.1', skips: [{ rule: 'f1', dim: 'side', val: 'buy', since: NOW - DAY }] } };
const rec = { id: 'obsidian-f1-b' + (NOW - 60), kind: 'obsidian-f1', market: 'nas100', side: 1, t: NOW - 60, first: NOW - 30, entry: 21000, stop: 20975, target: 21075, status: 'open', float: 0, src: 'live' };
const from = new Date((NOW - 3600) * 1000).toISOString();
async function sees(cfg, opt, state = champ) {
  const dir = boot(state); fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg)); fs.writeFileSync(path.join(dir, 'obsidian', 'desk.json'), JSON.stringify({ at: AT, records: [rec] }));
  let asked = 0; const r = await step({ env: { CTRADER_CLIENT_ID: 'i', CTRADER_CLIENT_SECRET: 's', CTRADER_ACCESS_TOKEN: 't', CTRADER_ACCOUNT_ID: '4242', CTRADER_LIVE: 'on' }, dir, now: NOW, log() {}, pause: async () => {}, notify: async () => {}, connect: async () => { asked++; throw new Error('stop here'); }, ...opt }).catch(() => null);
  const f = path.join(dir, opt.council ? 'live/_council/obsidian.json' : opt.who ? `live/${opt.who}/obsidian.json` : 'live/obsidian.json'); const J = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { trades: [] };
  return { asked, r, skip: J.trades.find((t) => t.status === 'skip') };
}
const CO = { councilObsidian: { on: true, from, risk: 0.005, book: 'original' } };   // with Obsidian X on the account (25 Dec 2026) no version applies
test('reach: council demo only, and only ever a skip', async () => {
  const c = await sees(CO, { council: true }); assert.equal(c.asked, 0); assert.match(c.skip.why, /left out by version 1\.1/);
  for (const state of ['{broken', { champion: { v: '9', skips: [{ rule: 'f1', dim: 'stop', val: 'none' }] } }, { champion: null }, { ...champ, champion: { v: '1.1', skips: [] } }]) { const x = await sees(CO, { council: true }, state); assert.equal(x.asked, 1); assert.ok(!x.skip); }
  const off = await sees({ ...CO, evolve: { on: false } }, { council: true }); assert.equal(off.asked, 1);
  const live = await sees({ live: { on: true, only: 'obsidian', account: '*7653', from } }, {}); assert.ok(!live.skip); assert.equal(live.asked, 1, JSON.stringify(live.r));
  const orig = await sees({}, { original: { ref: 'original-abc123', on: true, at: NOW - 3600 } }); assert.ok(!orig.skip); assert.equal(orig.asked, 1, JSON.stringify(orig.r));   // the unchanged desk on a demo account
  const src = read('council/live-obsidian.mjs'); assert.equal(src.match(/evolve', 'state\.json/g).length, 1); assert.match(src, /if \(council && !x && \(cfg\.evolve \|\| \{\}\)\.on !== false\)/);
});
test('no member reads the evolution files', () => {
  const O = createRequire(import.meta.url)('../api/_obscut.js');
  for (const f of ['obsidian/evolve/state.json', 'obsidian/evolve/log-2026-12.json']) assert.ok(O.scope(f) && O.scope(f) !== 'desk', f);
});
test('the loop runs it, and its public log names no rule', () => {
  assert.match(read('.github/workflows/council.yml'), /timeout 60 node council\/evolve\.mjs data \|\| echo/);
  assert.doesNotMatch(read('council/evolve.mjs').split('\n').filter((l) => l.includes('console.')).join(), /did|describe|idea\b(?! )/);
});
