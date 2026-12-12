// Council · what each market moves with (council/correlations.mjs, 11 Dec 2026): returns from daily candles, the correlation, families kept
// apart, the threshold, the 250-day figure beside the 60-day one, and the page's wording and wiring. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../council/correlations.mjs';

const DAY = 86400;
// a series of n daily candles from a list of log returns
const rowsOf = (rets, start = 1000) => { let p = 100; const out = [[(start - 1) * DAY, p, p, p, p, 1]]; rets.forEach((r, i) => { p *= Math.exp(r); out.push([(start + i) * DAY, p, p, p, p, 1]); }); return out; };
const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5; };   // mulberry32
const noise = (seed, n) => { const g = rnd(seed); return Array.from({ length: n }, () => g() * 0.02); };

test('returns: a close on the one before, a turned-round pair negated, a bad row skipped', () => {
  const m = C.returns(rowsOf([0.01, -0.02]), 1), n = C.returns(rowsOf([0.01, -0.02]), -1);
  assert.equal(m.size, 2); assert.ok(Math.abs([...m.values()][0] - 0.01) < 1e-12 && Math.abs([...n.values()][0] + 0.01) < 1e-12);
  assert.equal(C.returns([[0, 1, 1, 1, 0, 1], [DAY, 1, 1, 1, 2, 1], [2 * DAY, 1, 1, 1, 4, 1]], 1).size, 1, 'a zero close is skipped, so only the last step counts');
});

test('corr: +1 for the same moves, -1 for the opposite, none with too little in common', () => {
  const e = noise(1, 80), a = C.returns(rowsOf(e)), b = C.returns(rowsOf(e)), c = C.returns(rowsOf(e.map((x) => -x)));
  assert.ok(Math.abs(C.corr(a, b, 60) - 1) < 1e-9); assert.ok(Math.abs(C.corr(a, c, 60) + 1) < 1e-9);
  assert.equal(C.corr(a, C.returns(rowsOf(e.slice(0, 20), 1000)), 60), null);
});

test('build: with and against ranked by the 60-day figure, |r| at least 0.3, the year beside it, a family left out', () => {
  const e = noise(2, 300), f = noise(3, 300), g = noise(4, 300);
  const mk = (xs) => C.returns(rowsOf(xs));
  const maps = {
    xau: mk(e), xcu: mk(e.map((x, i) => x + f[i] * 0.2)), jpy: mk(e.map((x, i) => -x + g[i] * 0.2)),
    xag: mk(e), nas100: mk(g), spx500: mk(g.map((x, i) => x + f[i] * 0.1)), wtico: mk(f)
  };
  const o = C.build(maps, '2026-12-11T00:00:00Z');
  const xau = o.markets.xau;
  assert.equal(xau.with[0][0], 'xcu'); assert.ok(xau.with[0][1] > 0.9 && xau.with[0][2] > 0.9, 'the year\'s figure is beside it');
  assert.equal(xau.against[0][0], 'jpy'); assert.ok(xau.against[0][1] < -0.9);
  assert.ok(!xau.with.some((x) => x[0] === 'xag'), 'gold and silver are one family: not listed for each other');
  assert.equal(o.markets.nas100, undefined, 'its only twin is another equity index (same family): no row, not a list of one twin');
  assert.ok(o.markets.xau.with.every((x) => x[1] >= 0.3) && o.markets.xau.against.every((x) => x[1] <= -0.3));
  assert.equal(o.markets.wtico, undefined, 'no link of 0.3 either way: no row');
  assert.ok(o.markets.xau.with.length <= 3 && o.markets.xau.against.length <= 3);
});

test('every market the job reads is one the page has, and a currency is its pair turned round where the dollar is first', () => {
  const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
  for (const k of Object.keys(C.SERIES)) assert.ok(new RegExp(`'${k}'`).test(js) || /^[a-z]{3}$/.test(k), k);
  assert.deepEqual(C.SERIES.jpy, ['usdjpy', -1]); assert.deepEqual(C.SERIES.eur, ['eurusd', 1]);
});

test('the loop runs it on round 2 of 6 with no fetch; the card is hidden for a market with no file and says so when there is no link', () => {
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8'));
  assert.match(y, /i % 6\)\) -eq 2 \]; then timeout \d+ node council\/correlations\.mjs data \|\| echo/);
  const src = fs.readFileSync(new URL('../council/correlations.mjs', import.meta.url), 'utf8');
  assert.ok(!/fetch\(|https?:\/\//.test(src.replace(/\/\/.*$/gm, '')), 'reads files only');
  const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
  assert.match(js, /cdata\('macro\/correlations\.json'\)/); assert.match(js, /drawNews\(c\); drawCorr\(c\);/);
  assert.match(js, /Nothing has moved clearly ' \+ \(side > 0 \? 'with' : 'against'\) \+ ' it lately/);
  assert.match(html, /<section class="card glass c-corr" id="crcard"[^>]*hidden>/);
  assert.ok(/c-corr"[^>]*data-t="nw"/.test(html) && html.includes('"news news news news" "opt opt corr corr"') && html.includes('"news news" "opt corr"') && html.includes('"news" "opt" "corr"'));
});
