// The council loop's inline script must stay small (11 Dec 2026). The Trade (loop) step is one big `run:` script; it was 20,482 characters on
// the last day the loop started and 20,835 after one more job line was added, and from then on every start of the workflow failed at once
// with no job (the loop's own restart and the watchdog's started nothing for hours). GitHub's limit for one step's script is not stated
// in the workflow's error, so the step is kept well under the last size known to work. Add a job to council/markets-jobs.sh (the Markets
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
  assert.match(y, /sh council\/markets-jobs\.sh "\$i"/);
  const s = fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8');
  for (const j of ['cbrates', 'options-vol', 'market-news', 'correlations', 'backdrop', 'world-data', 'crucial', 'positioning', 'inventories']) assert.match(s, new RegExp(`node council/${j}\\.mjs data`), j);
  assert.ok(!/node council\/(cbrates|options-vol|market-news|correlations|backdrop|world-data|crucial|positioning|inventories)\.mjs/.test(y), 'none of them is left in the inline script');
});

// 12 Dec 2026: the first fix put the script in scripts/, which the loop's SPARSE checkout does not fetch, and every loop run failed after
// four minutes with "cannot open scripts/markets-jobs.sh". Every file the inline script runs must sit in a directory the checkout takes.
test('every script file the Trade (loop) step runs is inside the sparse checkout', () => {
  const m = /name: Checkout code[\s\S]*?sparse-checkout: \|\n([\s\S]*?)\n\s*\n/.exec(y); assert.ok(m, 'the sparse-checkout list');
  const dirs = m[1].split('\n').map((l) => l.trim()).filter(Boolean);
  const a = y.indexOf('- name: Trade (loop)'), step = y.slice(a, y.indexOf('\n      - name:', a + 10));
  for (const f of new Set([...step.matchAll(/\b(?:sh|bash)\s+((?:council|scripts|ict|api|research|assets)\/[\w./-]+)/g)].map((x) => x[1]))) {
    assert.ok(dirs.some((d) => f === d || f.startsWith(d + '/')), f + ' is run by the loop but its folder is not in the sparse checkout: ' + dirs.join(', '));
    assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), f + ' does not exist');
  }
});

