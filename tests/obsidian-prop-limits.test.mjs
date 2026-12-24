// The prop account simulator (research/edge/obsidian-prop-limits/sim.mjs) on made-up trades whose answers are worked out by hand.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { timeline, futures, cfd, ny, taken } from '../research/edge/obsidian-prop-limits/sim.mjs';
const D0 = Date.UTC(2023, 0, 9, 15) / 1000;   // Monday 10:00 in New York
const flat = (from, n, p = 1000) => Array.from({ length: n }, (_, i) => [from + i * 300, p, p, p, p]);
const T = (nas, trades, xau = []) => timeline({ nas100: nas, xau }, trades.map((r) => ({ mk: 'nas100', k: 'q1', s: 1, e: 1000, x: 990, g: null, ...r })));
test('the New York clock follows summer time and the day rolls at 17:00', () => {
  assert.equal(ny(Date.UTC(2023, 0, 9, 15) / 1000).m, 600); assert.equal(ny(Date.UTC(2023, 6, 10, 14) / 1000).m, 600);
  assert.equal(ny(Date.UTC(2023, 0, 9, 22) / 1000).day, ny(Date.UTC(2023, 0, 9, 21, 55) / 1000).day + 1); });
test('size and costs: $250 at a 10-point Nasdaq stop is 10 micros at most, two ticks and the commission are paid', () => {
  // one contract risks (40 + 3) ticks x $0.50 = $21.50, so 11 fit and the cap of 10 holds; +20 points: 10 x (40 - 0.50 - 1.50) = $380
  const r = futures(T(flat(D0, 30), [{ t: D0 + 300, end: D0 + 1500, px: 1020, st: 'target' }]), 0, { risk: 250, target: 380 });
  assert.equal(r.how, 'pass'); assert.equal(r.bal, 50380); assert.equal(r.n, 1); });
test('a second trade in the same market is refused while the first is open; a trade whose contract is too big is skipped', () => {
  const two = [{ t: D0 + 300, end: D0 + 3000, px: 1000, st: 'time' }, { t: D0 + 600, end: D0 + 900, px: 1020, st: 'target' }];
  assert.equal(futures(T(flat(D0, 30), two), 0, { risk: 250 }).n, 1);
  assert.equal(futures(T(flat(D0, 30), [{ t: D0 + 300, x: 800, end: D0 + 900, px: 1020, st: 'target' }]), 0, { risk: 250 }).n, 0); });
test('everything is closed at 16:00 New York, and nothing opens from 15:30', () => {
  const at = Date.UTC(2023, 0, 9, 20) / 1000, c = flat(at, 60).map((b) => b[0] >= Date.UTC(2023, 0, 9, 21) / 1000 ? [b[0], 1005, 1005, 1005, 1005] : b);
  const r = futures(T(c, [{ t: at, end: at + 90 * 60, px: 1100, st: 'target' }]), 0, { risk: 250 });
  assert.equal(r.bal, 50000 + 10 * (10 - 1 - 1.5));   // 5 points at the flat time, not the 100 of the desk's later target
  assert.equal(futures(T(c, [{ t: at + 1800, end: at + 2100, px: 1100, st: 'target' }]), 0, { risk: 250 }).n, 0); });
test('the daily limit stops the day, the trailing limit stops the account', () => {
  const loss = (t) => ({ t, end: t + 300, px: 990, st: 'stopped' }), day = 86400;
  const one = Array.from({ length: 8 }, (_, i) => loss(D0 + 600 * (i + 1)));
  assert.ok(futures(T(flat(D0, 60), one), 0, { risk: 250 }).n <= 4);
  const c = [], tr = []; for (let d = 0; d < 5; d++) { c.push(...flat(D0 + d * day, 60)); for (let i = 1; i < 5; i++) tr.push(loss(D0 + d * day + 600 * i)); }
  const r = futures(T(c, tr), 0, { risk: 250 }); assert.notEqual(r.how, 'pass'); assert.ok(r.bal >= 48300 && r.bal < 48600, String(r.bal)); });
test('CFD: ten 1 % losses reach the total or daily limit; ten 1 % wins over four days pass', () => {
  const c = [], up = [], dn = []; for (let d = 0; d < 5; d++) { c.push(...flat(D0 + d * 86400, 60)); for (let i = 1; i < 4; i++) { const t = D0 + d * 86400 + 600 * i; up.push({ t, g: 1010, end: t + 300, px: 1010.1, st: 'target' }); dn.push({ t, end: t + 300, px: 990, st: 'stopped' }); } }
  assert.equal(cfd(T(c, up), 0, { risk: 0.01, target: 0.1, gfin: 0 }).how, 'pass'); assert.equal(cfd(T(c, dn), 0, { risk: 0.01, target: 0.1, gfin: 0 }).how, 'total limit'); });
test('the simulator refuses the trades the bridges’ feed refuses', () => {
  const src = fs.readFileSync(new URL('../api/_eqx-bridge.js', import.meta.url), 'utf8'); for (const k of ['l6', 'l10', 'l11', 'l12', 'l13']) { assert.match(src, new RegExp(`obsidian-${k}'`)); assert.equal(taken({ k, t: D0 }, 'nas100'), false); }
  assert.equal(taken({ k: 'q1', t: Date.UTC(2023, 0, 9, 21) / 1000 }, 'nas100'), false); assert.equal(taken({ k: 'f1', t: Date.UTC(2023, 0, 9, 6) / 1000 }, 'nas100'), false); assert.equal(taken({ k: 'q1', t: D0 }, 'nas100'), true); });
