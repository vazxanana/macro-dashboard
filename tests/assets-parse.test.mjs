// Every script the pages load must at least parse: a stray comment once swallowed the end of a function in assets/charts-pro.js and only the
// browser smoke test noticed. This reads each file the way a browser would (as a classic script) without running it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

test('every script in assets/ parses', () => {
  const dir = 'assets', bad = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(dir, f), 'utf8');
    if (/^\s*(import|export)\s/m.test(code)) continue;   // a module is checked by the page that loads it
    try { new vm.Script(code, { filename: f }); } catch (e) { bad.push(f + ': ' + e.message); }
  }
  assert.deepEqual(bad, [], 'scripts that do not parse');
});
