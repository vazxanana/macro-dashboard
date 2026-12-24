// ninjatrader/AureumFuturesBridge.cs: its limits, and that it reads what the site writes. Its behaviour is tested by
// ninjatrader/test/Scenarios.cs (compiled and run in futures-bridge.yml).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const E = createRequire(import.meta.url)('../api/_eqx-bridge.js'), s = fs.readFileSync(new URL('../ninjatrader/AureumFuturesBridge.cs', import.meta.url), 'utf8');
test('simulated accounts only, dry run first, no labels, no key in the file', () => {
  assert.match(s, /DryRun = true;/); assert.match(s, /Options\.Mode != Mode\.Simulation\)[^\n]*return false;/);
  assert.match(s, /if \(!Ready\(a, now\)\) continue;/); assert.match(s, /stop, oco, "", NinjaTrader\.Core\.Globals\.MaxDate, null\)/);
  assert.doesNotMatch(s, /key=[a-z0-9]/i); assert.equal((s.match(/CreateOrder\(/g) || []).length, 1);
});
test('it reads the feed the site writes', () => {
  const [head, cols] = E.csv([], 1798100000).split('\n');
  assert.match(head, new RegExp(s.match(/Regex\.Match\(rows\[0\], "([^"]+)"/)[1].replace(/\\\\/g, '\\')));
  assert.equal(cols, s.match(/rows\[1\] != "([^"]+)"/)[1]);
  for (const m of ['xau', 'nas100']) { assert.ok(E.OBS.markets.includes(m)); assert.ok(s.includes(`Add("${m}"`)); }
});
