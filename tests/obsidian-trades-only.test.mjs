// node --test tests/obsidian-trades-only.test.mjs — Obsidian, trades only (5 Dec 2026, owner: "Regarding obsidian I don't want which
// strategy is being used or marks on the charts of the strategy, the can see only trades ( only the ones i choose can see it )").
// /cdata: the owner reads every Obsidian file whole; a member the owner allows (perms.obsidian) reads obsidian/desk.json cut to its
// trades; everyone else gets not found. The pages draw no rule text, rule filter, log or chart marks for Obsidian.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../api/data.js'), S = require('../api/_session.js'), O = require('../api/_obscut.js'), A = require('../api/_accounts.js');

const ENV = { CTRADER_LINK_KEY: 'link-key-fake-0123456789' }, sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const DESK = { v: 1, desk: 'obsidian', at: '2026-12-05T08:00:00Z', since: '2026-01-01', through: '2026-12-05', markets: ['xau', 'usdcad'],
  note: 'Obsidian holds the auto-researcher rules g1-g3', counts: { 'obsidian-g1': 4 }, read: { xau: 1 }, feed: 'oanda', detail: { dir: 'obsidian/detail', by: 'day' },
  records: [
    { id: 'usdcad:obsidian-c1-s1796417100', market: 'usdcad', kind: 'obsidian-c1', label: 'M15 CHoCH (3 a side) faded, stop 2 ATR, 2R', h: '15m', l: '5m', case: null,
      side: -1, t: 1796417100, entry: 1.42224, stop: 1.423951, target: 1.418817, r0: 0.001711, until: 1796634000, status: 'open', R: null, endT: null, exit: null,
      mfe: 0.339, float: -0.748, first: 1796417101, src: 'live', log: [{ t: 1796417100, text: 'An M15 candle closed above the last swing high' }],
      marks: [{ kind: 'zone', top: 1.43, bot: 1.42, a: 1796417100, at: 1796417100, label: 'M15 break candle' }] },
    { id: 'xau:obsidian-g1-b1796000000', market: 'xau', kind: 'obsidian-g1', label: 'M30 engulf failure (12-candle zones)', h: '30m', side: 1, t: 1796000000,
      entry: 4100, stop: 4090, target: 4120, status: 'target', R: 2, endT: 1796010000, exit: 4120, src: 'live', log: [], marks: [] }] };
const FILES = { 'obsidian/desk.json': Buffer.from(JSON.stringify(DESK)), 'obsidian/detail/2026-12-04.json': Buffer.from('{"records":[]}'),
  'research/forward/obsidian.json': Buffer.from('{"byKind":{"obsidian-g1":{}}}') };
const USERS = { allowed: { name: 'Allowed', role: 'viewer', hash: sha('a-pw'), perms: { obsidian: true } }, xmember: { name: 'X', role: 'viewer', hash: sha('x-pw'), perms: { obsidian: true, obsidianX: true } },
  plain: { name: 'Plain', role: 'reviewer', hash: sha('p-pw'), perms: { obsidian: false } }, none: { name: 'None', role: 'viewer', hash: sha('n-pw') } };
const deps = { builtIns: {}, blobUsers: async () => ({ users: USERS }) };
function res() { const r = { code: 0, body: null, headers: {} };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = (b) => { r.body = b ?? null; return r; }; return r; }
const fetchOf = async (u) => { const f = Object.keys(FILES).find((k) => String(u).includes(`/council-data/${k}?`) || String(u).includes(`/contents/${k}?`));
  const b = f && FILES[f]; return b ? { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) } : { ok: false, status: 404 }; };
const cookieFor = (u) => { const R = USERS[u], tok = u === 'owner' ? S.issue(ENV, 'owner', A.OWNER_HASH, S.account('owner')) : S.issue(ENV, u, R.hash, S.account(u, R));
  return `${S.COOKIE}=${encodeURIComponent(tok)}`; };
const ask = async (p, who, paperStore) => { S._cache.users = null; const r = res();
  await data.handle({ method: 'GET', headers: { host: 'x.test', ...(who ? { cookie: cookieFor(who) } : {}) }, query: { p } }, r, { env: ENV, fetch: fetchOf, deps, paperStore }); return r; };
const RULE = /obsidian-|CHoCH|engulf|ATR|zone|swing|label|marks|"log"|"h"|"l"|g1|c1|detail|counts|note/;

test('the owner reads every Obsidian file whole', async () => {
  for (const p of Object.keys(FILES)) { const r = await ask(p, 'owner'); assert.equal(r.code, 200, p); assert.ok(Buffer.compare(r.body, FILES[p]) === 0, p); }
});

test('a member the owner allows reads the desk file as trades only, and nothing else of Obsidian', async () => {
  const r = await ask('obsidian/desk.json', 'allowed'); assert.equal(r.code, 200);
  const s = r.body.toString('utf8'), j = JSON.parse(s);
  assert.doesNotMatch(s, RULE, 'no rule name, rule text, log, mark or timeframe');
  assert.equal(j.records.length, 2);
  const [a, b] = j.records;
  assert.deepEqual({ market: a.market, side: a.side, t: a.t, entry: a.entry, stop: a.stop, target: a.target, status: a.status },
    { market: 'usdcad', side: -1, t: 1796417100, entry: 1.42224, stop: 1.423951, target: 1.418817, status: 'open' }, 'the trade itself, with its stop');
  assert.equal(b.R, 2); assert.equal(b.exit, 4120); assert.equal(a.kind, 'obsidian'); assert.match(a.id, /^o[A-Za-z0-9_-]{14}$/);
  assert.equal((await ask('obsidian/desk.json', 'allowed')).body.toString('utf8'), s, 'stable ids from one read to the next');
  assert.match(r.headers.etag, /^"o-/); assert.equal(r.headers['cache-control'], 'private, no-store');
  for (const p of ['obsidian/detail/2026-12-04.json', 'research/forward/obsidian.json']) assert.equal((await ask(p, 'allowed')).code, 404, p);
});

test('a member without the Obsidian switch, and a visitor, read no Obsidian file', async () => {
  for (const who of ['plain', 'none']) for (const p of Object.keys(FILES)) assert.equal((await ask(p, who)).code, 404, `${who} ${p}`);
  for (const p of Object.keys(FILES)) assert.equal((await ask(p)).code, 401, p);
});

test('the cut throws on a file that is not a desk file (the server answers 503, never the whole file)', () => {
  assert.throws(() => O.cut(Buffer.from('{"x":1}'), 'k')); assert.throws(() => O.cut(Buffer.from('nope'), 'k'));
  assert.equal(O.scope('obsidian/desk.json'), 'desk'); assert.equal(O.scope('OBSIDIAN/detail/x.json'), 'owner'); assert.equal(O.scope('trades.json'), null);
});

test('the pages carry no Obsidian rule text and draw no rule, log or marks for it', () => {
  const dt = fs.readFileSync(new URL('../assets/desk-trades.js', import.meta.url), 'utf8');
  const obs = dt.match(/\n\s*obsidian: \{[^\n]*/)[0];
  assert.doesNotMatch(obs, /auto-researcher|engulf|CHoCH|ATR|\bg[1-3]\b|\bc[12]\b|rules? that passed/i, 'the desk entry names no rule');
  assert.doesNotMatch(dt, /'obsidian-[a-z0-9]+':/i, 'no Obsidian rule names in the public script');
  assert.match(dt, /TRADES_ONLY/); assert.match(fs.readFileSync(new URL('../assets/desk-live.js', import.meta.url), 'utf8'), /TRADES_ONLY|tradesOnly/);
});

test('Obsidian V3 checks access before private KV and never falls back to public files', async () => {
  const path = 'obsidian/v3.json';
  let reads = 0;
  const paperStore = { get: async (key, type) => {
    reads++;
    assert.equal(key, 'obsidian-v3-043c34464cc5');
    assert.equal(type, 'arrayBuffer');
    return new TextEncoder().encode(JSON.stringify({ ...DESK, v: 3 })).buffer;
  } };
  assert.equal((await ask(path, null, paperStore)).code, 401);
  assert.equal((await ask(path, 'plain', paperStore)).code, 404);
  assert.equal(reads, 0);
  assert.equal((await ask(path, 'owner')).code, 503);
  const owner = await ask(path, 'owner', paperStore), allowed = await ask(path, 'allowed', paperStore);
  assert.equal(owner.code, 200);
  assert.equal(allowed.code, 200);
  assert.deepEqual(JSON.parse(owner.body), { ...DESK, v: 3 });
  const result = JSON.parse(allowed.body);
  assert.equal(result.v, 3);
  assert.equal(result.trades, true);
  assert.equal(result.records.length, DESK.records.length);
  assert.ok(result.records.every(r => !r.log && !r.marks && !r.label && r.kind === 'obsidian'));
  assert.equal(allowed.headers['cache-control'], 'private, no-store');
  assert.notEqual(owner.headers.etag, allowed.headers.etag);
  assert.equal(reads, 2);
});

test('V3 newer trades: joined for an allowed member too, and the history alone when they cannot be read', async () => {
  const src = fs.readFileSync(new URL('../api/data.js', import.meta.url), 'utf8');
  assert.match(src, /if \(d\.paperMore\) try \{ bytes = await d\.paperMore\(bytes\); \} catch/);
});

test('Home reads a small copy: the forward trades only, for the same people', async () => {
  const live = DESK.records[1].src; DESK.records.push({ ...DESK.records[0], id: 'xau:obsidian-g1-replay', src: 'replay' });
  FILES['obsidian/desk.json'] = Buffer.from(JSON.stringify(DESK));
  const own = await ask('obsidian/home.json', 'owner'), mem = await ask('obsidian/home.json', 'allowed');
  assert.equal(own.code, 200); assert.equal(mem.code, 200); assert.equal(live, 'live');
  const a = JSON.parse(own.body.toString('utf8')), b = JSON.parse(mem.body.toString('utf8'));
  assert.equal(a.records.length, 2, 'no replay row'); assert.equal(b.records.length, 2);
  assert.equal(a.records[0].id, DESK.records[0].id); assert.match(b.records[0].id, /^o[A-Za-z0-9_-]{14}$/);
  assert.doesNotMatch(mem.body.toString('utf8'), RULE, 'no rule for a member');
  assert.ok(!/label|"log"|marks/.test(own.body.toString('utf8')));
  assert.equal(b.records[0].stop, 1.423951, 'every trade with its stop');
  assert.match(own.headers.etag, /^"h-/); assert.equal(mem.headers['cache-control'], 'private, no-store');
  for (const who of ['plain', 'none']) assert.equal((await ask('obsidian/home.json', who)).code, 404, who);
  assert.equal((await ask('obsidian/home.json')).code, 401);
});

test('X\'s small copies: open trades and those closed since its own record ends, for the owner alone (25 Dec 2026)', async () => {
  const cut = O.NEW_SINCE, row = (id, status, endT) => ({ ...DESK.records[0], id, status, endT }), many = { ...DESK, detail: { a: 1 }, records: [row('old', 'stopped', cut - 1), row('new', 'target', cut), row('run', 'open', null)] };
  FILES['obsidian/desk.json'] = Buffer.from(JSON.stringify(many));
  const own = await ask('obsidian/desk-new.json', 'owner'); assert.equal(own.code, 200);
  assert.deepEqual(JSON.parse(own.body).records.map((r) => r.id), ['new', 'run']); assert.equal(JSON.parse(own.body).at, DESK.at); assert.equal(JSON.parse(own.body).detail, undefined);
  assert.equal(own.headers['cache-control'], 'private, no-store');
  const paperStore = { get: async () => new TextEncoder().encode(JSON.stringify({ ...many, v: 3 })).buffer };
  assert.deepEqual(JSON.parse((await ask('obsidian/v3-new.json', 'owner', paperStore)).body).records.map((r) => r.id), ['new', 'run']);
  for (const p of Object.keys(O.NEWER)) { assert.equal((await ask(p, 'allowed', paperStore)).code, 404, p); assert.equal((await ask(p, 'plain', paperStore)).code, 404); assert.equal((await ask(p, null, paperStore)).code, 401); }
  for (const p of Object.keys(O.NEWER)) { const r = await ask(p, 'xmember', paperStore), t = r.body.toString('utf8'); assert.equal(r.code, 200, p); assert.equal(JSON.parse(t).trades, true); assert.doesNotMatch(t, RULE, p); }   // the X switch: trades only
  assert.equal(JSON.parse(O.newer(Buffer.from(JSON.stringify({ records: [row('a', 'stopped', 1), row('b', 'stopped', 2)] })))).records.length, 1, 'never empty');
  assert.match(fs.readFileSync(new URL('../assets/desk-trades.js', import.meta.url), 'utf8'), /const goldCut = Date\.UTC\(2026,11,24\)\/1000;/, 'the page and the server cut at the same day');
  FILES['obsidian/desk.json'] = Buffer.from(JSON.stringify(DESK));
});
