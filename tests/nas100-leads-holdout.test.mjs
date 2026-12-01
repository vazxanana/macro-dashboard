import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const dir = new URL('../research/edge/nas100-leads-holdout/', import.meta.url);
test('nas100-leads-holdout imports the frozen genomes and its report matches result.json', async () => {
  const src = fs.readFileSync(new URL('run.mjs', dir), 'utf8');
  assert.match(src, /from '\.\.\/nas100-leads-exec\/orders\.mjs'/); assert.doesNotMatch(src, /kind: 'bo', P: 2/);
  const { rules } = await import(new URL('run.mjs', dir)); assert.deepEqual(rules().map((r) => r.id), ['L8', 'L6']);
  const r = JSON.parse(fs.readFileSync(new URL('result.json', dir), 'utf8')), md = fs.readFileSync(new URL('RESULT.md', dir), 'utf8');
  assert.equal(r.verdict, 'FAIL'); assert.match(md, /FAIL/);
  for (const x of r.rules) { for (const v of [x.net, x.gross, x.net2x]) assert.ok(md.includes(`${v >= 0 ? '+' : ''}${v}R`), `${x.id} ${v}`);
    assert.ok(md.includes(`| ${x.id} | ${x.n} |`)); assert.ok(md.includes(x.monthT.toFixed(2)));
    for (const [y, s] of Object.entries(x.years)) assert.ok(md.includes(`${y === '2021' ? '' : ''}${s.net}R`)); }
});
