// node --test tests/cp-guest.test.mjs: a guest's three things to try and the watchlist's marks (22 Dec 2026). Offline.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), G = R('../assets/cp-guest.js'), B = R('../assets/cp-badge.js'), C = R('../assets/cp-core.js');
test('the tips: all three first, then what is left, then never again', () => {
  assert.deepEqual(G.left(null).map((s) => s[0]), ['mk', 'rp', 'ind']); assert.equal(G.left('seen').length, 3);
  assert.deepEqual(G.left('mk').map((s) => s[0]), ['rp', 'ind']); assert.equal(G.left('mk,rp,ind'), null); assert.equal(G.left('off'), null);
});
test('every market has a mark, and the first watchlist has no two alike', () => {
  for (const m of C.MARKETS) { const h = B.badge(m.k, m); assert.match(h, /^<i class="bdg[^>]*aria-hidden="true">.+<\/i>$/, m.k); if (m.group === 'fx') assert.match(h, /class="bdg fx"/, m.k); }
  const W = C.normState(null).watch.map((k) => B.badge(k, C.BY[k])); assert.ok(W.length > 5); assert.equal(new Set(W).size, W.length);
  assert.match(B.badge('zz', { label: '<b>' }), />b</, 'only letters and figures of a label are written');
});
test('ready-made starts: known markets and timeframes, a layout of the right size, nothing else changed', () => {
  const base = C.normState({ cells: [{ k: 'xag', tf: '4h' }], ind: [{ t: 'rsi' }], theme: 'dark', syn: { k: true, tf: true } });
  for (const R of C.READY) { const s = C.readyState(base, R.id), n = C.normState(s); assert.equal(R.cells.length, C.layOf(R.lay).n, R.id); assert.equal(n.lay, R.lay); assert.deepEqual(n.cells.slice(0, n.n).map((c) => [c.k, c.tf]), R.cells.map(([k, tf]) => [k === 'here' ? 'xag' : k, tf])); assert.deepEqual(n.ind, base.ind); assert.deepEqual(n.watch, base.watch); assert.equal(n.theme, 'dark'); assert.ok(!n.syn.k && !n.syn.tf); }
  assert.equal(base.cells[0].tf, '4h', 'the state it was given is not touched'); assert.equal(C.readyState(base, 'nope'), null);
});
