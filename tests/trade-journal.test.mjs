// node --test tests/trade-journal.test.mjs: the members' trade journal (api/trade-journal.js, 6 Dec 2026). Each account reads and
// writes only its own entries; a cTrader trade is one entry by its key; the fields are cleaned; a member may delete an entry. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { handle, check, blobStore, pathOf, _reset } = require('../api/trade-journal.js');

const T0 = Date.UTC(2026, 11, 6, 20, 0, 0);
const mk = () => { _reset(); const db = new Map(); return { db, get: async (u) => (db.get(u) || []).slice(), put: async (u, v) => { db.set(u, JSON.parse(JSON.stringify(v))); } }; };
const call = async (store, method, who, body, extra = {}) => { const out = {}; const res = { setHeader() {}, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return out; } };
  await handle({ method, body }, res, { env: {}, store, who: async () => who, sameOrigin: () => true, now: T0, ...extra }); return out; };
const MARIA = { u: 'maria', role: 'viewer' }, FRED = { u: 'fred', role: 'reviewer' };
const CT = { src: 'ct', key: '77:5', symbol: 'xauusd', side: 'buy', lots: 0.1, entry: 4000, exit: 4012.5, net: 125, ccy: 'USD', account: '12345678', live: true, closedAt: '2026-12-04T15:00:00Z' };

test('any signed-in account may keep a journal; a guest may not; posts must come from the site', async () => {
  const s = mk();
  assert.equal((await call(s, 'GET', null)).code, 401);
  assert.equal((await call(s, 'GET', MARIA)).code, 200);
  assert.equal((await call(s, 'POST', MARIA, { save: CT }, { sameOrigin: () => false })).code, 403);
  assert.equal((await call(s, 'POST', { u: 'Bad Key' }, { save: CT })).code, 403);
  assert.equal((await call(s, 'PUT', MARIA, {})).code, 405);
});

test('a cTrader trade is one entry by its key: a second save changes it; the account key stays on the server', async () => {
  const s = mk();
  const a = await call(s, 'POST', MARIA, { save: { ...CT, setup: 'H1 QM', rating: 4, plan: 'yes', mood: 'calm', tags: 'london, qm, QM', notes: 'waited for the M5 CHoCH' } });
  assert.equal(a.code, 200, JSON.stringify(a.body));
  const e = a.body.entry;
  assert.equal(e.u, undefined); assert.equal(e.symbol, 'XAUUSD'); assert.equal(e.account, '5678', 'the last four digits of the login only');
  assert.deepEqual(e.tags, ['london', 'qm']); assert.equal(e.rating, 4); assert.equal(e.plan, 'yes'); assert.equal(e.createdAt, new Date(T0).toISOString());
  const b = await call(s, 'POST', MARIA, { save: { ...CT, setup: 'H1 QM', rating: 2, lesson: 'took profit too early' } }, { now: T0 + 60e3 });
  assert.equal(b.code, 200); assert.equal(b.body.entry.id, e.id); assert.equal(b.body.entry.rating, 2); assert.equal(b.body.entry.createdAt, e.createdAt);
  assert.equal(s.db.get('maria').length, 1); assert.equal(s.db.get('maria')[0].u, 'maria');
});

test('each account reads and changes only its own entries', async () => {
  const s = mk();
  const a = await call(s, 'POST', MARIA, { save: { src: 'manual', symbol: 'NAS100', side: 'sell', closedAt: '2026-12-03T14:30:00Z', net: -40 } });
  await call(s, 'POST', FRED, { save: { ...CT } });
  const g = await call(s, 'GET', MARIA); assert.equal(g.body.entries.length, 1); assert.equal(g.body.entries[0].symbol, 'NAS100');
  assert.equal((await call(s, 'POST', FRED, { remove: a.body.entry.id })).code, 404, 'another account cannot remove it');
  assert.equal((await call(s, 'POST', FRED, { save: { id: a.body.entry.id, src: 'manual', symbol: 'X', side: 'buy', closedAt: '2026-12-03T14:30:00Z' } })).code, 404);
  assert.equal((await call(s, 'POST', MARIA, { remove: a.body.entry.id })).code, 200);
  assert.equal((await call(s, 'GET', MARIA)).body.entries.length, 0);
});

test('fields are checked and cleaned', () => {
  assert.match(check({ ...CT, key: 'x' }).error, /account and position/);
  assert.match(check({ ...CT, symbol: '' }).error, /symbol/);
  assert.match(check({ ...CT, side: 'long' }).error, /buy or sell/);
  assert.match(check({ ...CT, closedAt: 'soon' }).error, /date/);
  assert.match(check({ ...CT, rating: 7 }).error, /1 to 5/);
  const e = check({ ...CT, mood: 'angry', plan: 'maybe', notes: 'a\u0000b'.repeat(2000), tags: Array.from({ length: 20 }, (_, i) => 't' + i), ccy: 'usd', lots: -1 }).entry;
  assert.equal(e.mood, null); assert.equal(e.plan, null); assert.equal(e.notes.length, 4000); assert.doesNotMatch(e.notes, /\u0000/);
  assert.equal(e.tags.length, 8); assert.equal(e.ccy, null); assert.equal(e.lots, null);
  assert.equal(check({ src: 'manual', symbol: 'eurusd', side: 'buy', closedAt: '2026-12-01T10:00:00Z' }).entry.key, undefined);
});

test('an entry keeps its source; the journal has a size limit and an hourly limit', async () => {
  const s = mk();
  const a = await call(s, 'POST', MARIA, { save: { src: 'manual', symbol: 'EURUSD', side: 'buy', closedAt: '2026-12-01T10:00:00Z' } });
  assert.equal((await call(s, 'POST', MARIA, { save: { ...CT, id: a.body.entry.id } })).code, 409);
  const full = await call(s, 'POST', MARIA, { save: { src: 'manual', symbol: 'GBPUSD', side: 'buy', closedAt: '2026-12-01T10:00:00Z' } }, { perAccount: 1 });
  assert.equal(full.code, 409); assert.match(full.body.error, /full/);
  const s2 = mk(); let last;
  for (let i = 0; i < 4; i++) last = await call(s2, 'POST', FRED, { save: { src: 'manual', symbol: 'XAUUSD', side: 'buy', closedAt: '2026-12-01T10:00:00Z' } }, { postHour: 3 });
  assert.equal(last.code, 429);
});

test('the store: one private file per account, read from the origin, never saved over after a failed read', async () => {
  assert.equal(pathOf('maria'), 'journal-trades/maria.json');
  const puts = [], blob = { list: async () => ({ blobs: [{ pathname: 'journal-trades/maria.json', url: 'https://store.test/journal-trades/maria.json' }] }), put: async (p, body, o) => { puts.push([p, o]); } };
  let asked = null; const st = blobStore({ BLOB_READ_WRITE_TOKEN: 't' }, { blob, fetch: async (u) => { asked = u; return { ok: false, status: 500 }; } });
  await assert.rejects(st.get('maria'), /read 500/); assert.match(asked, /cache=0/);
  await st.put('maria', []); assert.equal(puts[0][1].access, 'private'); assert.equal(puts[0][1].allowOverwrite, true);
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8');
  assert.match(w, /import tradeJournal from '\.\.\/\.\.\/api\/trade-journal\.js'/); assert.match(w, /'trade-journal': tradeJournal/);
});

test('import: many at once, the same trade once, a bad row counted, undone except where notes were written', async () => {
  const T = require('../api/trade-journal.js'); T._reset(); let file = [];
  const d = { env: { BLOB_READ_WRITE_TOKEN: 'x' }, store: { get: async () => JSON.parse(JSON.stringify(file)), put: async (u, l) => { file = l; } }, who: async () => ({ u: 'demo' }), sameOrigin: () => true };
  const call = async (body) => { const r = { code: 0, setHeader() {}, status(c) { this.code = c; return this; }, json(j) { this.j = j; return this; } }; await T.handle({ method: 'POST', body }, r, d); return r; };
  const t = (i, o = {}) => ({ ref: 'fabcde' + i, symbol: 'XAUUSD', side: 'buy', closedAt: '2026-03-02T10:00:00Z', net: i, ...o });
  let r = await call({ saveMany: [t(1), t(2), t(2), t(3, { side: 'x' }), { symbol: 'EURUSD', side: 'buy', closedAt: '2026-03-02T10:00:00Z' }], imp: 'iabcde1' });
  assert.equal(r.code, 200); assert.deepEqual([r.j.added.length, r.j.dup, r.j.bad], [2, 1, 2]); assert.equal(file.length, 2); assert.ok(file.every((x) => x.u === 'demo' && x.src === 'manual'));
  r = await call({ saveMany: [t(1), t(2)], imp: 'iabcde2' }); assert.deepEqual([r.j.added.length, r.j.dup], [0, 2]);
  assert.equal((await call({ saveMany: Array(501).fill(t(1)), imp: 'iabcde1' })).code, 400); assert.equal((await call({ saveMany: [t(9)], imp: '../x' })).code, 400);
  file[0].updatedAt = '2099-01-01T00:00:00.000Z';
  r = await call({ removeImport: 'iabcde1' }); assert.deepEqual([r.j.removed, r.j.kept, file.length], [1, 1, 1]);
});
