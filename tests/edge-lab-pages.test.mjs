// node --test tests/edge-lab-pages.test.mjs: the Edge Lab opens with the first 30 studies of a group, passes first (23 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = fs.readFileSync(new URL('../edge-lab.html', import.meta.url), 'utf8');

test('a group shows its first studies and says how many there are; a search still reads every study', () => {
  assert.match(P, /var STEP = 30, LIMIT = \{\}/);
  assert.match(P, /\.row\[data-far\] \{ display: none; \}/);
  assert.match(P, /textContent = max \+ ' of ' \+ list\.length \+ ' on the page'/);
  const filter = P.slice(P.indexOf('  function applyFilter() {'), P.indexOf('  function clearFilter() {'));
  assert.match(filter, /querySelectorAll\('#groups \.row\[data-topic\]'\)/, 'the filter runs over all rows, shown or not');
  assert.match(filter, /\n    page\(\);\n/);
});

test('the default order is passes first, then the newest; the old order is still offered', () => {
  const rank = new Function('return ' + /RANK = (\{[^}]+\})/.exec(P)[1])();
  assert.ok(rank.pass < rank.inc && rank.inc < rank.fail);
  assert.match(P, /<option value="">Passed first<\/option><option value="list">Main studies first<\/option>/);
});

test('a link to a study beyond the first ones shows its row, and a study\'s table is drawn when it opens', () => {
  const link = P.slice(P.indexOf('  function deepLink() {'), P.indexOf("  window.addEventListener('hashchange'"));
  assert.match(link, /row\.removeAttribute\('data-far'\)/); assert.match(link, /fillMore\(d\)/);
  assert.match(P, /more \+= \(open \? rec\.more : ''\) \+ '<\/details>'/);
});

test('a failed load says nothing about a study, and is tried again by itself (23 Dec 2026)', async () => {
  const src = P.slice(P.indexOf('  var busy = false, tries'), P.indexOf("  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-retry]')"));
  const run = async (answer) => {
    const els = {}, $ = (id) => els[id] || (els[id] = { innerHTML: '', setAttribute() {}, removeAttribute() {} }), state = { studies: { a: { status: 'ok' } }, rendered: true }, seen = [], waits = [];
    const load = new Function('$', 'state', 'getJSON', 'fromLab', 'render', 'KNOWN', 'BASE', 'setTimeout', 'clearTimeout', src + ' return load;')($, state, (u) => { seen.push(u); return answer(u); }, () => {}, () => {}, [['a']], '', (f, ms) => { waits.push(ms); return 1; }, () => {});
    load(); await new Promise((r) => setImmediate(r)); return { els, state, seen, waits };
  };
  const err = (status) => Promise.reject(Object.assign(new Error('x'), { status }));
  for (const st of [undefined, 503]) { const x = await run(() => err(st)); assert.equal(x.state.studies.a.status, 'ok'); assert.deepEqual(x.seen, ['lab.json'], 'no flood of single files'); assert.deepEqual(x.waits, [3000]); assert.match(x.els.banner.innerHTML, /tries again by itself/); }
  const y = await run((u) => (u === 'lab.json' ? err(404) : Promise.resolve({ topics: [] }))); assert.deepEqual(y.seen, ['lab.json', 'index.json']); assert.deepEqual(y.waits, []);
});
