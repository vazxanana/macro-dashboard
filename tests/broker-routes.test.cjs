// A broker imported by the Worker but left out of HANDLERS answers 404 (Capital.com and Deribit did, 2 Jan 2027).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
test('every broker the panel offers has a route in the Worker', () => {
  const root = path.join(__dirname, '..'), panel = fs.readFileSync(path.join(root, 'assets/cp-broker.js'), 'utf8'), worker = fs.readFileSync(path.join(root, 'cloudflare/src/worker.mjs'), 'utf8');
  const names = [...panel.matchAll(/api: '\/api\/([a-z]+)'/g)].map((m) => m[1]), list = /export const HANDLERS = \{([\s\S]*?)\n\};/.exec(worker)[1].split(/[\s,]+/);
  assert.equal(names.length, 6);
  for (const n of names) assert.ok(list.includes(n), n);
});
