// The V3 market job after a holiday close: only the refusal "the two markets' last candles do not meet" waits and starts again;
// any other stop stays a failure. The step's own shell is run with stand-ins for node, gh and sleep.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, mkdtempSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process'; import { join } from 'node:path'; import { tmpdir } from 'node:os';
const y = readFileSync(new URL('../.github/workflows/obsidian-v3-demo.yml', import.meta.url), 'utf8');
const step = y.slice(y.indexOf('- name: Work the openings')), sh = step.slice(step.indexOf('run: |') + 7).split('\n').map((l) => l.slice(10)).join('\n').replaceAll('${{ github.repository }}', 'o/r');
function run(line, code) {
  const d = mkdtempSync(join(tmpdir(), 'v3-')), bin = (n, s) => { writeFileSync(join(d, n), '#!/bin/bash\n' + s); chmodSync(join(d, n), 0o755); };
  bin('node', `echo '${line}'; exit ${code}`); bin('gh', `echo "$@" >> ${d}/asked`); bin('sleep', `[ "$1" = 17400 ] && { /bin/sleep 2; kill $PPID; exit 1; }; echo $1 >> ${d}/slept`);
  const r = spawnSync('bash', ['-e', '-c', sh], { env: { PATH: d + ':' + process.env.PATH, RUNNER_TEMP: d }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 });
  return { code: r.status, out: r.stdout, again: existsSync(join(d, 'asked')) ? readFileSync(join(d, 'asked'), 'utf8').trim().split('\n').length : 0, slept: existsSync(join(d, 'slept')) ? readFileSync(join(d, 'slept'), 'utf8').trim() : '' };
}
test('a holiday close: waits ten minutes, starts again once, no failure', () => { const r = run('{"state":"blocked","reason":"model-prewarm-seed-unverified","opened":0}', 2); assert.equal(r.code, 0); assert.equal(r.slept, '600'); assert.equal(r.again, 1); assert.match(r.out, /seed-unverified/); });
test('any other stop stays a failure and is not started again here', () => { const r = run('{"state":"blocked","reason":"model-overlap-unverified"}', 2); assert.equal(r.code, 2); assert.equal(r.slept, ''); assert.equal(r.again, 0); });
test('a normal end is a normal end', () => { const r = run('{"state":"complete","opened":62}', 0); assert.equal(r.code, 0); assert.equal(r.slept, ''); assert.equal(r.again, 0); });
test('a log that is slow to be written is still read whole before the decision', () => { assert.doesNotMatch(sh, />\s*>\(/); assert.match(sh, /set -o pipefail[\s\S]*\| tee "\$RUNNER_TEMP\/v3\.log" \|\| code=\$\?/); });
