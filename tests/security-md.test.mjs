// node --test tests/security-md.test.mjs — the public market-data endpoints are throttled per address (10 Dec 2026 security pass).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const G = require('../api/_guard.js'), bars = require('../api/bars.js');
const res = () => { const r = { code: 0, body: null, headers: {}, chunks: [] }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.writeHead = (c) => { r.code = c; }; r.write = (x) => { r.chunks.push(x); }; r.end = () => r; return r; };
const reqOf = (ip, query) => { const l = {}; return { method: 'GET', headers: { 'x-real-ip': ip }, query, on: (e, f) => { l[e] = f; }, _close: () => l.close && l.close() }; };

test('bars: one address is limited, another is not', async () => {
  G._reset();
  let last; for (let i = 0; i < 601; i++) { last = res(); await bars(reqOf('203.0.113.1', { sym: 'nope' }), last); }
  assert.equal(last.code, 429); assert.ok(last.headers['retry-after']);
  const other = res(); await bars(reqOf('203.0.113.2', { sym: 'nope' }), other); assert.equal(other.code, 400, 'another address still gets its normal answer');
});

test('stream: at most 16 open at once per address; a closed one frees its place', async () => {
  G._reset();
  process.env.OANDA_TOKEN = 't'; process.env.OANDA_ACCOUNT_ID = '101-000-1-001';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, o) => ({ ok: true, body: (async function* () { await new Promise((ok) => o.signal.addEventListener('abort', ok)); })() });
  try {
    const stream = require('../api/stream.js'), open = [];
    for (let i = 0; i < 16; i++) { const q = reqOf('203.0.113.9', { sym: 'xau' }), r = res(); open.push({ q, p: stream(q, r), r }); }
    await new Promise((ok) => setTimeout(ok, 50));
    const ninth = res(); await stream(reqOf('203.0.113.9', { sym: 'xau' }), ninth);
    assert.equal(ninth.code, 429);
    const elsewhere = reqOf('203.0.113.10', { sym: 'xau' }), re = res(), pe = stream(elsewhere, re);
    await new Promise((ok) => setTimeout(ok, 30)); assert.equal(re.code, 200, 'another address streams normally'); elsewhere._close(); await pe;
    open[0].q._close(); await open[0].p;
    const again = reqOf('203.0.113.9', { sym: 'xau' }), ra = res(), pa = stream(again, ra);
    await new Promise((ok) => setTimeout(ok, 30)); assert.equal(ra.code, 200, 'a freed place can be used'); again._close(); await pa;
    for (const o of open.slice(1)) o.q._close(); await Promise.all(open.map((o) => o.p));
  } finally { globalThis.fetch = realFetch; delete process.env.OANDA_TOKEN; delete process.env.OANDA_ACCOUNT_ID; }
});
