// The desk chatbot, stage 2 (9 Dec 2026): request builder, answer check, owner-only endpoint. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const M = require('../api/_desk-chat.js'), H = require('../api/desk-chat.js'), ST = require('../api/_academy-store.js');

const ctx = { day: '2026-12-09', press: [{ title: 'Fed holds rates', at: '2026-12-08', source: 'FT' }], claims: [] };
const mem = () => { let doc = {}; return { get: async (k, dflt) => doc[k] || dflt, update: async (k, dflt, fn) => { doc[k] = fn(doc[k] || dflt); return doc[k]; } }; };
const res = () => { const r = { code: 0, body: null, h: {}, setHeader(k, v) { r.h[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const env = { BLOB_READ_WRITE_TOKEN: 'x', testeropenrouter: 'k', DESKCHAT_LLM_KEY: 'k', DESKCHAT_LLM_URL: 'https://openrouter.ai/api/v1/messages', DESKCHAT_LLM_MODEL: 'm1', DESKCHAT_LLM_FORMAT: 'messages', ACADEMY_LLM_PAID_URL:'https://openrouter.ai/api/v1/messages', ACADEMY_LLM_PAID_MODEL:'m1', ACADEMY_LLM_USD_PER_MTOK_IN:'0.01', ACADEMY_LLM_USD_PER_MTOK_OUT:'0.1' };

test('buildRequest refuses bad bodies and builds facts', () => {
  assert.throws(() => M.buildRequest({}, ctx), (e) => e.status === 400);
  assert.ok(M.buildRequest({ question: 'x'.repeat(500) }, ctx).question.length <= M.LIM.question);
  const q = M.buildRequest({ question: 'What drives the euro?', market: 'EURUSD' }, ctx);
  assert.ok(q.system && q.prompt && q.schema);
  assert.match(q.factsText, /EUR/);
});
test('parseAnswer refuses invented figures and trade talk', () => {
  const q = M.buildRequest({ question: 'What drives the euro?', market: 'EURUSD' }, ctx);
  const bad = (a) => assert.equal(M.parseAnswer(JSON.stringify(a), q).ok, false);
  bad({ answer: 'The euro will reach 1.2345 soon.', points: [], sources: [] });
  bad({ answer: 'You should buy the euro now.', points: [], sources: [] });
  bad({ answer: 'ok', points: [], sources: [{ kind: 'headline', ref: 'not there' }] });
  assert.equal(M.parseAnswer('not json', q).ok, false);
});
test('endpoint: owner only, off without key, same origin', async () => {
  const base = { env, store: mem(), sameOrigin: () => true, read: async () => null };
  let r = res(); await H.handle({ method: 'GET', headers: {} }, r, { ...base, who: async () => null }); assert.equal(r.code, 401);
  r = res(); await H.handle({ method: 'GET', headers: {} }, r, { ...base, who: async () => ({ u: 'bob' }) }); assert.equal(r.code, 403);
  r = res(); await H.handle({ method: 'GET', headers: {} }, r, { ...base, who: async () => ({ u: 'owner' }) }); assert.equal(r.code, 200); assert.equal(r.body.enabled, true);
  r = res(); await H.handle({ method: 'POST', headers: {}, body: { question: 'hi' } }, r, { ...base, sameOrigin: () => false, who: async () => ({ u: 'owner' }) }); assert.equal(r.code, 403);
  r = res(); await H.handle({ method: 'POST', headers: {}, body: { question: 'What drives the euro?', market: 'EURUSD' } }, r, { ...base, env: { BLOB_READ_WRITE_TOKEN: 'x' }, who: async () => ({ u: 'owner' }) });
  assert.equal(r.body.state, 'off');
});
test('endpoint: a checked answer is shown and cached; a refused one is not asked again', async () => {
  let calls = 0;
  const good = { answer: 'The euro is driven by the central bank and growth.', points: [], sources: [] };
  const d = { env, store: mem(), sameOrigin: () => true, read: async () => null, who: async () => ({ u: 'owner' }),
    complete: async () => { calls++; return { available: true, text: JSON.stringify(good), provider: 'p', model: 'm' }; } };
  const post = () => { const r = res(); return H.handle({ method: 'POST', headers: {}, body: { question: 'What drives the euro?', market: 'EURUSD' } }, r, d).then(() => r); };
  let r = await post(); assert.equal(r.body.state, 'ok'); r = await post(); assert.equal(r.body.cached, true); assert.equal(calls, 1);
  d.complete = async () => { calls++; return { available: true, text: JSON.stringify({ answer: 'Buy it at 9.99 now.', points: [], sources: [] }) }; };
  const d2 = { ...d, store: mem() }; const r2 = res();
  await H.handle({ method: 'POST', headers: {}, body: { question: 'Another euro question?', market: 'EURUSD' } }, r2, d2); assert.equal(r2.body.state, 'refused');
});
test('registered in the worker', () => {
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8');
  assert.match(w, /import deskChat from '\.\.\/\.\.\/api\/desk-chat\.js'/); assert.match(w, /'desk-chat': deskChat/);
});
