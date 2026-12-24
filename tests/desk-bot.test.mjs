// The desk bot (22 Dec 2026): assets/desk-bot.js, the one engine of its backtest, its paper record and a member's own try.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { COSTS } from '../research/edge/combo-grid-2/run.mjs';
const B = createRequire(import.meta.url)('../assets/desk-bot.js'), SEC = 14400, T0 = Date.UTC(2025, 0, 6) / 1000;
const rnd = (z) => () => { z = (z + 0x6D2B79F5) >>> 0; let t = Math.imul(z ^ (z >>> 15), z | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const walk = (seed, n = 1400, p = 2000, v = 0.004) => { const r = rnd(seed); return Array.from({ length: n }, (_, i) => { const o = p, c = p = p * (1 + (r() - 0.5) * 2 * v + 0.0009 * Math.sin(i / 60)); return { time: T0 + i * SEC, open: o, high: Math.max(o, c) * (1 + r() * v / 2), low: Math.min(o, c) * (1 - r() * v / 2), close: c }; }); };
const three = { xau: walk(1), eurusd: walk(2, 1400, 1.1), nas100: walk(3, 1400, 20000) }, cfg = B.clean({ markets: ['xau', 'eurusd', 'nas100'] });

test('a run carried on candle by candle gives exactly the trades of one long run: the paper bot and its backtest cannot differ', () => {
  const one = B.advance(B.fresh(cfg, 0), three, cfg); assert.ok(one.closed.length > 30, one.closed.length + ' trades');
  let st = B.fresh(cfg, 0); for (let n = 260; n <= 1400; n += n < 700 ? 37 : 1) { const cut = {}, now = {}; for (const k in three) { cut[k] = three[k].slice(0, n); if (three[k][n]) now[k] = { ...three[k][n], high: three[k][n].open, low: three[k][n].open, close: three[k][n].open }; } st = JSON.parse(JSON.stringify(B.advance(st, cut, cfg, now))); }
  assert.deepEqual(st.closed.map((x) => [x.id, x.m, x.s, x.d, x.t, x.x, x.why, x.R.toFixed(9)]), one.closed.map((x) => [x.id, x.m, x.s, x.d, x.t, x.x, x.why, x.R.toFixed(9)])); assert.ok(Math.abs(st.eq - one.eq) < 1e-6);
});
test('rule 1: every trade has a stop from its open; the stop only moves toward the price; no trade loses more than its risk, a gap and its costs', () => {
  const seen = new Map(); let st = B.fresh(cfg, 0);
  for (let n = 300; n <= 1400; n++) { const cut = {}; for (const k in three) cut[k] = three[k].slice(0, n); B.advance(st, cut, cfg); assert.ok(st.open.length <= cfg.slots); assert.equal(new Set(st.open.map((p) => p.m)).size, st.open.length, 'one a market');
    for (const p of st.open) { assert.ok(p.stop > 0 && Number.isFinite(p.stop) && p.d * (p.entry - p.stop0) > 0); const w = seen.get(p.id); if (w != null) assert.ok(p.d * (p.stop - w) >= 0, 'the stop never moves away'); seen.set(p.id, p.stop); } }
  assert.ok(seen.size > 20); assert.ok(st.closed.filter((x) => x.why === 'stop').every((x) => x.R <= -1 + 1e-9)); assert.ok([...st.closed].some((x) => x.why === 'ladder') && st.closed.some((x) => x.why === 'trail'));
  for (const bad of [{ stopAtr: 0 }, { stopAtr: -3 }, { stopAtr: 'x' }, { riskPct: 99 }, { slots: 1e9 }]) { const c = B.clean(bad); assert.ok(c.stopAtr >= 0.5 && c.riskPct <= 2 && c.slots <= 10); }
});
// one hand-made trade: strategies replaced by a fixed signal
const flat = (n = 300) => Array.from({ length: n }, (_, i) => ({ time: T0 + i * SEC, open: 100, high: 101, low: 99, close: 100 })), hand = (edit, raw = {}, sigAt = 250) => { const b = flat(); edit(b); const keep = B.STRATS.trend.read; B.STRATS.trend.read = (X) => ({ sig: X.map((_, i) => ([].concat(sigAt).includes(i) ? 1 : 0)), out: null }); try { const c = B.clean({ markets: ['xau'], strategies: ['trend'], stopAtr: 1, trailFrom: 0, protect: { cooldown: 0, guard: false, low: false, fall: false }, ...raw }); return B.advance(B.fresh(c, 0), { xau: b }, c); } finally { B.STRATS.trend.read = keep; } };
test('fills by hand: enters at the next open; the stop wins when one candle holds both; a gap fills at the open; the ladder steps down with time; costs come off', () => {
  const cost = (x) => x.cost, a = hand((b) => { b[251] = { ...b[251], open: 100.5, high: 120, low: 90 }; }); assert.equal(a.closed[0].entry, 100.5); assert.equal(a.closed[0].why, 'stop'); assert.equal(a.closed[0].x, b251() + SEC); assert.ok(Math.abs(a.closed[0].R + 1 + cost(a.closed[0])) < 1e-9);
  const g = hand((b) => { b[252] = { ...b[252], open: 90, high: 91, low: 89 }; }, { stopAtr: 2 }); assert.equal(g.closed[0].exit, 90); assert.ok(g.closed[0].R < -2, 'a gap costs more than the stop');
  const l = hand(() => {}, { stopAtr: 2, ladder: [[0, 3], [10, 0]] }); assert.equal(l.closed[0].why, 'ladder'); assert.equal(l.closed[0].held, 10); assert.equal(l.closed[0].exit, 100); assert.ok(l.closed[0].R < 0, 'break-even before costs is a small loss after them');
  function b251() { return T0 + 251 * SEC; }
});
test('the protections: losing stops pause everything, a losing market is switched off, a cooldown, and a pause ends', () => {
  const sg = [250, 255, 260, 265], crash = (b) => { for (const i of sg) if (b[i + 1]) b[i + 1] = { ...b[i + 1], low: 90 }; };
  const off = hand(crash, {}, sg); assert.equal(off.closed.length, 4);
  const on = hand(crash, { protect: { cooldown: 0, guard: { look: 60, n: 2, stop: 7 }, low: false, fall: false } }, sg); assert.equal(on.closed.length, 3, 'the third signal is skipped, the fourth comes after the pause'); assert.equal(on.held, 1); assert.match(on.locks[0].why, /2 losing stops in 60 candles/);
  const low = hand(crash, { protect: { cooldown: 0, guard: false, low: { look: 100, n: 2, stop: 500 }, fall: false } }, sg); assert.equal(low.closed.length, 2); assert.equal(low.locks[0].m, 'xau'); const fall = hand(crash, { protect: { cooldown: 0, guard: false, low: false, fall: { look: 100, n: 2, R: 2, stop: 500 } } }, sg); assert.equal(fall.closed.length, 2);
  assert.equal(B.clean({ protect: false }).protect, null);
});
test('no strategy looks ahead: a signal does not change when later candles are taken away', () => {
  for (const k of Object.keys(B.STRATS)) { const full = B.STRATS[k].read(three.xau); assert.ok((k === 'trend' ? full.out : full.sig).some(Boolean), k); for (const n of [400, 733, 1101]) { const cut = B.STRATS[k].read(three.xau.slice(0, n)); assert.deepEqual(cut.sig, full.sig.slice(0, n), k); if (cut.out) assert.deepEqual(cut.out, full.out.slice(0, n), k); } }
});
test('the costs are the desk’s own table, and the numbers count months', () => {
  for (const k of Object.keys(B.MARKETS)) assert.equal(B.MARKETS[k].cost, COSTS[k], k);
  const s = B.numbers([{ R: 1, money: 10, x: T0 }, { R: -1, money: -20, x: T0 + 90 * 86400 }], 100); assert.equal(s.months, 4); assert.equal(s.won, 0.5); assert.equal(s.t, null); assert.ok(Math.abs(s.fall - 20 / 110) < 1e-12); assert.equal(B.numbers([], 100).mean, null);
  assert.ok(!/fetch\(|XMLHttp|ctrader/i.test(fs.readFileSync(new URL('../assets/desk-bot.js', import.meta.url), 'utf8')), 'the engine reads candles and sends nothing');
});
test('the video strategies are for a try only, and the page shows the study’s own numbers', () => {
  assert.ok(B.clean({}).strategies.every((k) => !B.STRATS[k].video)); assert.equal(Object.values(B.STRATS).filter((s) => s.video).length, 5);
  const ui = fs.readFileSync(new URL('../assets/desk-bot-ui.js', import.meta.url), 'utf8'), V = JSON.parse(ui.match(/var VIDEO = (\[.*\]);/)[1]), R = JSON.parse(fs.readFileSync(new URL('../research/edge/video-12-strategies/result.json', import.meta.url), 'utf8')).rules;
  for (const v of V) { const x = R[v[0] + '_1d'] || R[v[0]]; assert.deepEqual(v.slice(3), [x.tf, x.is.n, x.is.mean, x.oos.n, x.oos.mean, x.oos.t], v[1]); } assert.ok(Object.values(R).every((x) => x.verdict === 'no edge'));
});
test('the paper job: it moves only when every market answered, keeps a record it cannot read, and knows no broker', async () => {
  const { run } = await import('../council/paper-bot.mjs'), os = await import('node:os'), path = await import('node:path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-')), f = path.join(dir, 'bot', 'state.json'), M = Object.keys(B.MARKETS), W = Object.fromEntries(M.map((m, i) => [m, walk(20 + i, 1400, 1000)]));
  let down = ''; const at = (n) => T0 + n * SEC + 60, get = (n) => async (u) => { const m = new URL(u).searchParams.get('sym'); return m === down ? { ok: false, status: 502 } : { ok: true, json: async () => ({ bars: W[m].slice(0, n + 1) }) }; }, o = (n) => ({ dir, now: at(n), get: get(n), log() {} });
  await run(o(700)); const a = JSON.parse(fs.readFileSync(f, 'utf8')); assert.equal(a.paper, true); assert.equal(a.state.open.length + a.state.closed.length, 0, 'nothing is back-filled'); for (let n = 701; n < 1000; n++) await run(o(n)); const z = JSON.parse(fs.readFileSync(f, 'utf8')); assert.ok(z.state.closed.length > 3); assert.equal(z.since, a.since); assert.ok(z.state.open.every((p) => p.stop > 0));
  down = 'gbpusd'; await run(o(1001)); assert.equal(fs.readFileSync(f, 'utf8'), JSON.stringify(z) + '\n', 'one market missing: the round waits'); down = ''; fs.writeFileSync(f, '{broken'); await assert.rejects(run(o(1002))); assert.equal(fs.readFileSync(f, 'utf8'), '{broken'); fs.rmSync(dir, { recursive: true });
  assert.ok(!/ctrader|trader\.mjs|sendAlerts/i.test(fs.readFileSync(new URL('../council/paper-bot.mjs', import.meta.url), 'utf8')));
});
test('the page promises its next look only at a candle the market trades in', () => {
  const ui = fs.readFileSync(new URL('../assets/desk-bot-ui.js', import.meta.url), 'utf8'), page = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8'), window = {};
  new Function('window', page.match(/^window\.msShut = .*$/m)[0] + page.match(/^window\.msSess = [\s\S]*?^};/m)[0])(window);
  const look = new Function('window', ui.match(/ {2}function shutAt.*\n {2}function nextLook.*\n/)[0] + 'return nextLook;')(window), at = (s) => { const r = look(Date.parse(s) / 1000, 14400); return [new Date(r.at * 1000).toISOString().slice(0, 16), r.shut]; };
  assert.deepEqual(at('2026-12-22T09:00:00Z'), ['2026-12-22T12:00', '']);
  assert.deepEqual(at('2026-12-18T22:30:00Z'), ['2026-12-21T00:00', 'weekend']);
  assert.deepEqual(at('2026-12-20T12:00:00Z'), ['2026-12-21T00:00', 'weekend']);
  assert.equal(at('2026-12-25T10:00:00Z')[1], 'Christmas Day'); assert.equal(at('2026-12-25T10:00:00Z')[0], '2026-12-28T00:00');
});
