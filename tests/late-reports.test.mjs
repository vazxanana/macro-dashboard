// node --test tests/late-reports.test.mjs: a morning report or week plan that is late never speaks of "today" or "this week" (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('an older morning report names its day', () => {
  const f = new Function(/  function drDay\(t, old\)[^\n]*/.exec(rd('macro-desk.html'))[0] + '\nreturn drDay;')();
  assert.equal(f('Today, Wed 23 Dec (London time)', true), 'Wed 23 Dec (London time)'); assert.equal(f('Today, Wed 23 Dec (London time)', false), 'Today, Wed 23 Dec (London time)');
  assert.equal(f('Dollar up. Today: CPI at 13:30.', true), 'Dollar up. That day: CPI at 13:30.'); assert.equal(f(null, true), '');
});
test('the week brief of a week that is over drops its expectations', () => { assert.match(rd('assets/ms-tj.js'), /over \? 'The last week on file'[\s\S]*expect && !over/); });
test('the device list says when it could not be read, also for an answer that is not JSON', () => {
  assert.match(rd('market-structure.html'), /fetch\(API \+ 'passkey'[^\n]*r\.json\(\) : null; \}\)\.catch\(/);
});
