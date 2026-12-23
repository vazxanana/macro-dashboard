// 23 Dec 2026: the money per unit of price is not taken from a reading close to the entry when a better one is known
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../api/_ct-live.js');
const at = (px) => ({ bid: px, ask: px }), read = (p, seen, gross) => L.calibrate(p, { gross, net: gross }, at(seen));
test('a reading near the entry does not replace one taken further away; a further one does', () => {
  let p = read({ dir: 1, entry: 4000, sl: 3990 }, 4010, 10); assert.equal(+p.k.toFixed(6), 1);
  p = read(p, 4000.2, 0.6); assert.equal(+p.k.toFixed(6), 1, 'would have been 3'); assert.equal(+L.atStop(p).toFixed(2), -9.6);
  p = read(p, 4020, 20.4); assert.equal(+p.k.toFixed(6), 1.02, 'further away: followed');
  p = read(p, 4019, 19.2); assert.ok(Math.abs(p.k - 19.2 / 19) < 1e-9, 'about as far: a slow change of the conversion rate is followed');
});
test('with the units known, only a price 0.1 % away corrects them', () => {
  let p = read({ dir: -1, entry: 4000, sl: 4010, kUnits: 1 }, 3999.8, 0.6); assert.equal(p.k, 1); assert.equal(+L.atStop(p).toFixed(2), +(0.6 - 10.2).toFixed(2));
  p = read(p, 3990, 9); assert.equal(+p.k.toFixed(6), 0.9);
});
test('with nothing better yet, a near reading is used, and the first far one replaces it', () => {
  let p = read({ dir: 1, entry: 4000 }, 4000.2, 0.6); assert.equal(+p.k.toFixed(6), 3); p = read(p, 4005, 5); assert.equal(+p.k.toFixed(6), 1);
});
test('a price subscription counts only once cTrader confirmed it', () => {
  assert.match(fs.readFileSync(new URL('../api/ctrader-link.js', import.meta.url), 'utf8'), /\.then\(\(\) => want\.forEach\(\(x\) => st\.subscribed\.add\(x\)\), \(\) => \{\}\)/);
});
