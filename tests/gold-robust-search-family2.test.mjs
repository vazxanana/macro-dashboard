// gold-robust-search, family 2: the seven published gold effects on synthetic candles (offline, no candle cache read).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES, context, atr, closedBefore, holm, judge } from '../research/edge/gold-robust-search/family2.mjs';

// synthetic M5 gold in market hours (Sunday 21:00 to Friday 21:55 UTC), a seeded random walk with weekend gaps and some
// large days, so every rule trades and a few candles open beyond a stop
function candles(from, to, seed = 7) {
  let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out = []; let p = 1200, drift = 0;
  for (let t = from; t < to; t += 300) { const d = new Date(t * 1000), w = d.getUTCDay(), h = d.getUTCHours();
    if (w === 6 || (w === 5 && h >= 22) || (w === 0 && h < 21)) continue;
    if (h === 0 && d.getUTCMinutes() === 0) drift = rnd() < 0.08 ? (rnd() - 0.5) * 0.6 : (rnd() - 0.5) * 0.04;   // a large day now and then
    const gap = out.length && t - out[out.length - 1].t > 300 ? (rnd() - 0.5) * 30 : 0;
    const o = p + gap, c = o + (rnd() - 0.5) * 2.4 + drift, hi = Math.max(o, c) + rnd() * 1.2, lo = Math.min(o, c) - rnd() * 1.2;
    out.push({ t, o, h: hi, l: lo, c }); p = c; }
  return out; }
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
const M5 = candles(U(2018), U(2019, 6));

test('every rule trades on the synthetic candles', () => {
  const ctx = context(M5); for (const [name, f] of Object.entries(RULES)) assert.ok(f(M5, { ctx }).length > 5, name);
});

test('no look-ahead: the trades closed before a cut are the same when the candles end later', () => {
  for (const cut of [U(2019, 1, 13, 13), U(2019, 3, 5), U(2019, 4, 17, 21)]) { const part = M5.filter((b) => b.t < cut);
    for (const [name, f] of Object.entries(RULES)) { const a = f(part), b = f(M5).filter((x) => x.exitT < cut);
      assert.ok(a.length > 0, name); assert.deepEqual(a, b, name + ' cut ' + cut); } }
});

test('every trade has a stop at a distance > 0 and loses at most a little over 1R before costs, unless a candle opened beyond it', () => {
  const ctx = context(M5); let gaps = 0;
  for (const [name, f] of Object.entries(RULES)) for (const x of f(M5, { ctx })) {
    assert.ok(x.dist > 0 && Math.abs(x.fill - x.stop) > 0, name); assert.equal(Math.sign(x.fill - x.stop), x.side, name);
    assert.ok(x.exitT >= x.ts, name);
    if (x.how === 'gap') { gaps++; assert.ok(x.rawR <= -1, name); continue; }
    assert.ok(x.rawR >= -1 - 1e-9, `${name} ${x.ts} ${x.rawR}`);
    assert.ok(x.net <= x.rawR + 1e-12, name); }   // costs only take away
  assert.ok(gaps > 0, "the synthetic candles include a gap through a stop");
});

test('no two trades of one rule are open at once; a trend trade starts where the last one ended', () => {
  const ctx = context(M5);
  for (const [name, f] of Object.entries(RULES)) { const T = f(M5, { ctx }); for (let i = 1; i < T.length; i++) assert.ok(T[i].ts >= T[i - 1].exitT, name); }
});

test('the stop reads only days closed before the entry day', () => {
  const ctx = context(M5), T = RULES.B2(M5, { ctx }), x = T[T.length - 1], j = closedBefore(ctx, x.ts);
  assert.ok(ctx.days[j - 1].i1 < M5.findIndex((b) => b.t === x.ts)); assert.equal(x.dist, atr(ctx, j));
});

test('twice the cost lowers every net', () => {
  const ctx = context(M5); for (const f of Object.values(RULES)) { const a = f(M5, { ctx }), b = f(M5, { ctx, k: 2 });
    assert.equal(a.length, b.length); a.forEach((x, i) => assert.ok(b[i].net < x.net)); }
});

test('Holm and the verdict: HOLDS only with all five tests', () => {
  assert.deepEqual(holm([0.01, 0.04, 0.03]).map((p) => +p.toFixed(4)), [0.03, 0.06, 0.06]);
  const ok = { n: 500, net: 0.1, monthT: 6 }, rows = judge([{ P1: ok, P2: ok, P3: ok, all: ok, allx2: ok }, { P1: { ...ok, monthT: 1.9 }, P2: ok, P3: ok, all: ok, allx2: ok },
    { P1: ok, P2: ok, P3: ok, all: ok, allx2: { ...ok, net: -0.01 } }]);
  assert.deepEqual(rows.map((r) => r.verdict), ['HOLDS', 'FAILS', 'FAILS']);
});

test('the stored result, when there is one: each verdict follows the five tests', () => {
  const f = new URL('../research/edge/gold-robust-search/result-family2.json', import.meta.url); if (!fs.existsSync(f)) return;
  const r = JSON.parse(fs.readFileSync(f, 'utf8')); assert.equal(r.rules.length, 7);
  for (const x of r.rules) { const t = { T1: x.P1.net > 0 && x.P1.monthT >= 2, T2: x.P2.net > 0, T3: x.P3.net > 0, T4: x.holm < 0.05, T5: x.allx2.net > 0 };
    assert.deepEqual(x.tests, t, x.rule); assert.equal(x.verdict, Object.values(t).every(Boolean) ? 'HOLDS' : 'FAILS', x.rule); }
  assert.deepEqual(r.holds, r.rules.filter((x) => x.verdict === 'HOLDS').map((x) => x.rule));
});
