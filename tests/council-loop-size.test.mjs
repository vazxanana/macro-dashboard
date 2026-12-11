// The council loop's inline script must stay small (11 Dec 2026). The Trade (loop) step is one big `run:` script; it was 20,482 characters on
// the last day the loop started and 20,835 after one more job line was added, and from then on every start of the workflow failed at once
// with no job (the loop's own restart and the watchdog's started nothing for hours). GitHub's limit for one step's script is not stated
// in the workflow's error, so the step is kept well under the last size known to work. Add a job to scripts/markets-jobs.sh (the Markets
// page's data jobs) or to a script file of its own, not to the inline script.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const y = fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8');
test('the Trade (loop) step stays under the size known to start', () => {
  const a = y.indexOf('- name: Trade (loop)'); assert.ok(a > 0);
  const b = y.indexOf('\n      - name:', a + 10), step = y.slice(a, b > 0 ? b : undefined), r = step.indexOf('        run: |\n'); assert.ok(r > 0);
  // the script as GitHub hands it to the shell: the lines of the block with the block's indentation (10 spaces) taken off
  const script = step.slice(r + '        run: |\n'.length).split('\n').map((l) => l.slice(10)).join('\n');
  assert.ok(script.length < 20000, 'the Trade (loop) script is ' + script.length + ' characters; keep it under 20,000 (move jobs to a script file)');
});
test('the Markets page jobs are called from one script file, which exists and runs every one of them', () => {
  assert.match(y, /sh scripts\/markets-jobs\.sh "\$i"/);
  const s = fs.readFileSync(new URL('../scripts/markets-jobs.sh', import.meta.url), 'utf8');
  for (const j of ['cbrates', 'options-vol', 'market-news', 'correlations', 'backdrop', 'world-data', 'crucial', 'positioning', 'inventories']) assert.match(s, new RegExp(`node council/${j}\\.mjs data`), j);
  assert.ok(!/node council\/(cbrates|options-vol|market-news|correlations|backdrop|world-data|crucial|positioning|inventories)\.mjs/.test(y), 'none of them is left in the inline script');
});
