import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const D = new URL('../research/edge/auto6-leads-holdout/', import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, D), 'utf8'));
test('auto6-leads-holdout: 82 frozen leads, each with a tier, and the report matches the result', () => {
  const L = J('leads.json').leads, R = J('result.json'), md = fs.readFileSync(new URL('RESULT.md', D), 'utf8');
  assert.equal(L.length, 82); assert.equal(R.rules.length, 82); assert.deepEqual(R.rules.map((r) => r.id).sort(), L.map((l) => l.id).sort());
  for (const r of R.rules) { assert.ok(['survives', 'held up', 'did not repeat'].includes(r.tier), r.id);
    if (r.tier === 'survives') assert.ok(r.net > 0 && r.monthT >= 2 && r.holm < 0.05);
    if (r.tier === 'held up') assert.ok(r.n >= 100 && r.net > 0 && r.monthT >= 1 && r.net2x > 0); }
  assert.equal(R.survives, 1); assert.equal(R.heldUp, 2); assert.equal(R.didNotRepeat, 79);
  assert.match(md, /1 of 82 survives, 2 held up, 79 did not repeat/); assert.equal(R.rules.find((r) => r.id === 'A23').tier, 'survives');
  assert.ok(R.rules.find((r) => r.id === 'A23').net2x < 0); assert.doesNotMatch(md, /is an edge/);
});
test('auto6-leads-holdout: the runner is not named run.mjs (the imported obsidian runner starts itself for that name)', () => {
  assert.ok(fs.existsSync(new URL('holdout.mjs', D))); assert.ok(!fs.existsSync(new URL('run.mjs', D)));
});
