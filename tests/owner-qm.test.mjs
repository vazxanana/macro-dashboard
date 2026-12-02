// owner-qm: the owner's structure reading as one rule. Closed candles only, a stop on every trade, the report against result.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { major, setups, trade, stream, pivots, statsOf, FIX, MARKETS } from '../research/edge/owner-qm/run.mjs';
import * as K from '../research/edge/_lib/edgekit.mjs';
const DIR = new URL('../research/edge/owner-qm/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', DIR), 'utf8')), MD = fs.readFileSync(new URL('RESULT.md', DIR), 'utf8');
const seeded = (n, seed = 11) => { let s = seed, p = 2000; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, B = []; for (let i = 0; i < n; i++) { const o = p; p += (r() - 0.5) * 3 + Math.sin(i / 300) * 0.25; const t = Date.UTC(2025, 0, 6) / 1000 + i * 300; B.push({ t, o, h: Math.max(o, p) + r(), l: Math.min(o, p) - r(), c: p, e: t + 300 }); } return B; };
const F = seeded(60000), H = K.resample(F, 3600), L = K.resample(F, 900);

test('the move above: a turn needs a close beyond the protected level, not an inside swing', () => {
  const ev = major(H); assert.ok(ev.length > 5);
  for (let k = 1; k < ev.length; k++) { assert.ok(ev[k].t > ev[k - 1].t); if (ev[k].kind === 'ChoCh') assert.equal(ev[k].dir, -ev[k - 1].dir); else assert.ok(ev[k].dir === ev[k - 1].dir || ev[k - 1].dir === 0 || ev[k].kind === 'BO'); }
  assert.ok(ev.some((e) => e.kind === 'ChoCh') && ev.some((e) => e.kind === 'BO'));
});
test('a setup: the QM lies between the head and the level the ChoCh closed beyond; the target is the pullback start', () => {
  const S = setups(H, L); assert.ok(S.length > 10);
  for (const s of S) { const up = s.side > 0;
    assert.ok(up ? s.head < s.qm : s.head > s.qm, 'QM not beyond the head'); assert.ok(up ? s.close > s.lvl : s.close < s.lvl, 'ChoCh is a close beyond the level');
    assert.ok(up ? s.ext > s.lvl && s.ext > s.qm : s.ext < s.lvl && s.ext < s.qm, 'the pullback started beyond both'); }
});
test('no look-ahead: setups before a cut are the same when every later candle changes', () => {
  const cut = 40000, F2 = F.map((b, i) => (i > cut ? { ...b, o: b.o + 50, h: b.h + 80, l: b.l + 20, c: b.c + 55 } : b));
  const a = setups(K.resample(F, 3600), K.resample(F, 900)).filter((s) => s.t <= F[cut - 60].t), b = setups(K.resample(F2, 3600), K.resample(F2, 900)).filter((s) => s.t <= F[cut - 60].t);
  assert.ok(a.length > 5); assert.deepEqual(a, b);
});
test('every trade has its stop on the losing side, costs are charged, one at a time', () => {
  const S = setups(H, L).map((s) => ({ ...s, t: s.t })), pv = pivots(F, FIX.lp), m5 = { h: new Uint8Array(F.length), l: new Uint8Array(F.length) }; pv.hi.forEach((s) => { m5.h[s.i] = 1; }); pv.lo.forEach((s) => { m5.l[s.i] = 1; });
  for (const e of ['L', 'C', 'M']) { const rows = stream(S, F, 'xau', e, m5); for (let k = 0; k < rows.length; k++) { const x = rows[k]; assert.ok(x.R < x.g, 'cost'); assert.ok(x.g >= -1.6, 'a loss is about one risk'); assert.ok(x.tx >= x.t); if (k) assert.ok(x.t >= rows[k - 1].tx, 'one at a time'); } }
  const one = S.find((s) => trade(s, F, 'xau', 'L', m5)); if (one) { const tiny = { ...one, qm: one.head + one.side * 0.01 }; assert.equal(trade(tiny, F, 'xau', 'L', m5), null, 'risk under twice the cost is no trade'); }
});
test('the report says what the file says, and is never called an edge', () => {
  assert.equal(R.study, 'owner-qm'); assert.equal(R.tests, 25); assert.equal(R.cells.length, 25); assert.deepEqual(MARKETS, ['xau', 'nas100', 'usdjpy', 'usdcad']);
  assert.equal(R.held, R.cells.filter((c) => c.holds).length); assert.equal(R.held, 0); assert.match(R.verdict, /^FAIL: 0 of 25/); assert.ok(MD.includes(R.verdict));
  for (const c of R.cells.filter((x) => x.mk === 'all')) assert.ok(MD.includes(`| all | ${c.stream} | ${c.setups} | ${c.n} |`));
  assert.ok(!/\bis an edge\b|proven edge/i.test(MD)); assert.match(MD, /does not judge the owner's own choice/);
  const s = statsOf([{ t: Date.UTC(2026, 0, 2) / 1000, R: 1, g: 1.1, rr: 2 }, { t: Date.UTC(2026, 1, 2) / 1000, R: -1, g: -0.9, rr: 2 }]); assert.deepEqual([s.n, s.y26.total, s.y26.losing], [2, 0, 1]);
  const pre = fs.readFileSync(new URL('PREREGISTRATION.md', DIR), 'utf8'); assert.match(pre, /before any result/);
});
