// node --test tests/gold-flow.test.mjs: the order flow beside Obsidian X's gold trades (25 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as G from '../council/gold-flow.mjs';
const O = createRequire(import.meta.url)('../api/_obscut.js'), T0 = 1_800_000_000 - (1_800_000_000 % 300);
const bars = (n, f) => new Map(Array.from({ length: n }, (_, i) => [T0 + i * 300, f(i)]));
const feed = (B, calls = []) => async (u) => { const q = new URL(u).searchParams, a = +q.get('startTime') / 1000, b = +q.get('endTime') / 1000; calls.push(u);
  return { ok: true, json: async () => [...B].filter(([t]) => t >= a && t <= b).slice(0, 1000).map(([t, f]) => [t * 1000, '1', '1', '1', '1', String(f[0] + f[1]), 0, 0, 0, String(f[0])]) }; };
test('the code reads the twelve candles before the moment, never the one that is open', () => {
  const B = bars(13, (i) => (i === 12 ? [0, 1000] : [2, 1]));
  assert.equal(G.codeAt(B, T0 + 12 * 300), 1); assert.equal(G.codeAt(B, T0 + 13 * 300), 2);
  assert.equal(G.codeAt(bars(5, () => [2, 1]), T0 + 5 * 300), 0, 'fewer than six candles');
  assert.equal(G.codeAt(bars(12, () => [1, 1]), T0 + 12 * 300), 0, 'level');
});
test('packed codes come back the same', () => { const c = [0, 1, 2, 2, 1, 0, 1]; assert.deepEqual(G.unpack(G.pack(c), c.length), c); });
test('a run adds the new steps only, waits for a missing fresh candle, and a failed read changes nothing', async () => {
  const B = bars(60, (i) => (i < 30 ? [2, 1] : [1, 2])), base = { v: 1, start: T0 + 12 * 300, n: 1, codes: G.pack([1]) }, now = T0 + 60 * 300 + 5;
  const a = await G.extend(base, now, feed(B)), c = G.unpack(a.codes, a.n); assert.equal(a.n, 49); assert.equal(c[0], 1); assert.equal(c.at(-1), 2);
  c.forEach((x, i) => assert.equal(x, G.codeAt(B, base.start + i * 300)));
  assert.equal((await G.extend(a, now, feed(B))).codes, a.codes);
  const holed = new Map(B); holed.delete(T0 + 50 * 300); assert.equal((await G.extend(base, now, feed(holed))).n, 39, 'stops at the gap');
  await assert.rejects(G.extend(base, now, async () => ({ ok: false, status: 451 })));
});
test('the first run starts from the history in the repository and writes the file the page reads', async () => {
  const seed = JSON.parse(fs.readFileSync(new URL('../council/gold-flow-seed.json', import.meta.url))); assert.ok(G.valid(seed));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-')), end = seed.start + (seed.n - 1) * 300, B = new Map(Array.from({ length: 24 }, (_, i) => [end + (i - 12) * 300, [2, 1]]));
  const out = await G.run({ dir, now: end + 600, f: feed(B), log() {} }), j = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian/flow.json')));
  assert.equal(j.n, seed.n + 2); assert.equal(j.codes, out.codes); assert.deepEqual(G.unpack(j.codes, j.n).slice(-2), [1, 1]); assert.ok(G.valid(j));
  assert.ok(!G.valid({ ...j, n: j.n + 9 })); fs.rmSync(dir, { recursive: true });
});
test('the owner alone reads the file, the loop writes it, and no order job reads it', () => {
  assert.equal(O.scope('obsidian/flow.json'), 'owner');
  assert.match(fs.readFileSync('.github/workflows/council.yml', 'utf8'), /timeout 60 node council\/gold-flow\.mjs data \|\| echo/);
  for (const f of fs.readdirSync('council').filter((x) => x.endsWith('.mjs') && x !== 'gold-flow.mjs')) assert.doesNotMatch(fs.readFileSync('council/' + f, 'utf8'), /gold-flow|obsidian\/flow/, f);
});
