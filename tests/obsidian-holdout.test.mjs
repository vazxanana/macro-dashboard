import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const dir = new URL('../research/edge/obsidian-holdout/', import.meta.url);
test('obsidian-holdout imports the frozen genomes and its report matches result.json', async () => {
  const { rules, IDS, holm } = await import(new URL('run.mjs', dir));
  assert.deepEqual(rules().map((r) => r.id), IDS); assert.equal(IDS.length, 13);
  const r = JSON.parse(fs.readFileSync(new URL('result.json', dir), 'utf8')), md = fs.readFileSync(new URL('RESULT.md', dir), 'utf8');
  assert.equal(r.verdict, 'FAIL'); assert.match(md, /FAIL, 0 of 13/);
  for (const x of r.rules) { assert.ok(md.includes(`| ${x.id} | ${x.market} ${x.tf} | ${x.n} |`)); assert.ok(md.includes(x.monthT.toFixed(2)));
    for (const v of [x.net, x.gross, x.net2x]) assert.ok(md.includes(`${v >= 0 ? '+' : ''}${v}R`)); assert.equal(x.pass, false); }
  const h = holm([{ p: 0.01, net: 0.1, monthT: 2.5 }, { p: 0.06, net: 0.1, monthT: 2 }]); assert.equal(h[0].pass, true); assert.equal(h[1].pass, false);
});
