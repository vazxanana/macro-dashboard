// node --test tests/free-ai.test.mjs — the free AI lane (api/_free-ai.js) and its owner page (api/ai-status.js). Offline; the count is a real SQLite table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), F = require('../api/_free-ai.js'), S = require('../api/ai-status.js'), H = require('../api/_hyperion.js'), M = require('../api/_desk-chat.js');
const makeDb = () => { const raw = new DatabaseSync(':memory:'); return { raw, prepare(sql) { let v = []; return { bind(...x) { v = x; return this; }, async run() { return { meta: { changes: Number(raw.prepare(sql).run(...v).changes) } }; }, async all() { return { results: raw.prepare(sql).all(...v) }; } }; } }; };
const say = (content, more = {}) => ({ choices: [{ finish_reason: 'stop', message: { content }, ...more }], usage: { prompt_tokens: 10, completion_tokens: 5, neurons: 7.2 } });
const ENV = { FREE_AI: 'on', FREE_AI_CLOUDFLARE_MODEL: 'fixture-one,fixture-two', FREE_AI_GROQ_KEY: 'fixture-key', FREE_AI_GROQ_MODEL: 'fixture-three' };
const setup = (run, over = {}) => { F._cool.clear(); const sent = [], db = makeDb(); return { sent, db, d: { env: { ...ENV, ...over }, freeDb: db, freeAi: { run: async (m, b) => { sent.push([m, b]); return run(m, b, sent.length); } }, fetch: async () => { throw new Error('no network in tests'); } } }; };
const ask = { system: 'Return JSON only.', prompt: 'hello', maxTokens: 400 };

test('off by default, and never without the count', async () => {
  const s = setup(() => say('x'));
  for (const over of [{ FREE_AI: undefined }, { FREE_AI: 'yes' }, { ACADEMY_LLM_STOP: 'on' }, { FREE_AI_CLOUDFLARE_MODEL: '', FREE_AI_GROQ_KEY: '' }]) assert.equal((await F.ask(ask, { ...s.d, env: { ...ENV, ...over } })).available, false);
  assert.equal((await F.ask(ask, { ...s.d, freeDb: null })).available, false);
  const broken = { prepare: () => ({ bind() { return this; }, run: async () => { throw new Error('down'); } }) };
  assert.equal((await F.ask(ask, { ...s.d, freeDb: broken })).guardUnavailable, true); assert.equal(s.sent.length, 0);
});
test('an answer: JSON asked for, no cost, counted, the booked units put right', async () => {
  const s = setup(() => say('{"a":1}')), a = await F.ask(ask, s.d);
  assert.deepEqual([a.text, a.costUsd, a.free, a.provider], ['{"a":1}', 0, true, 'Cloudflare']); assert.deepEqual(s.sent[0][1].response_format, { type: 'json_object' });
  assert.deepEqual({ ...s.db.raw.prepare('SELECT calls, units, fails, last FROM free_ai_use').get() }, { calls: 1, units: 8, fails: 0, last: 'ok' });
});
test('the next model, then the next service, answers when one fails; the failed one rests', async () => {
  const s = setup((m) => { if (m === 'fixture-one') throw new Error('overloaded'); return say('two'); });
  assert.equal((await F.ask(ask, s.d)).text, 'two'); assert.equal((await F.ask(ask, s.d)).text, 'two'); assert.deepEqual(s.sent.map((x) => x[0]), ['fixture-one', 'fixture-two', 'fixture-two']);
  const g = setup(() => { throw new Error('x'); }); let req; g.d.fetch = async (u, o) => { req = [u, o]; return { ok: true, status: 200, json: async () => say('groq') }; };
  const a = await F.ask(ask, g.d); assert.equal(a.provider, 'Groq'); assert.equal(req[0], 'https://api.groq.com/openai/v1/chat/completions'); assert.equal(req[1].redirect, 'manual'); assert.equal(req[1].headers.Authorization, 'Bearer fixture-key');
});
test('the daily cap stops a service before anything is sent', async () => {
  const s = setup(() => say('x'), { FREE_AI_GROQ_KEY: '', FREE_AI_CLOUDFLARE_CALLS_DAY: '2' });
  await F.ask(ask, s.d); await F.ask(ask, s.d); const a = await F.ask(ask, s.d); assert.deepEqual([a.skipped, a.scope, s.sent.length], ['budget', 'day', 2]);
  const u = setup(() => say('x'), { FREE_AI_GROQ_KEY: '' }); await F.ask(ask, u.d); u.db.raw.exec('UPDATE free_ai_use SET units = 7990'); assert.equal((await F.ask(ask, u.d)).skipped, 'budget'); assert.equal(u.sent.length, 1);
  assert.ok(F.ROUTES.find((r) => r.id === 'cloudflare').units <= 9000, 'below the host\'s free 10,000 a day');
});
test('an answer the checks refuse is asked for once more, told why; then it stops', async () => {
  const s = setup((m, b, n) => say(n === 1 ? 'bad' : 'good')), check = (t) => ({ ok: t === 'good', why: ['the figure 9 is not in the facts'] });
  assert.equal((await F.ask({ ...ask, check }, s.d)).text, 'good'); assert.match(s.sent[1][1].messages[1].content, /refused by the checks \(the figure 9/);
  const t = setup(() => say('bad')); let more = 0; t.d.fetch = async () => { more++; return { ok: true, json: async () => say('bad') }; };
  assert.equal((await F.ask({ ...ask, check }, t.d)).text, 'bad'); assert.equal(t.sent.length + more, 2);
});
test('cut-off, empty and key-bearing answers are never handed on; a provider\'s words are not repeated', async () => {
  const s = setup((m) => (m === 'fixture-one' ? { choices: [{ finish_reason: 'length', message: { content: 'half' } }] } : say('')));
  s.d.fetch = async () => ({ ok: true, json: async () => say('the key is fixture-key') }); const a = await F.ask(ask, s.d); assert.equal(a.text, undefined); assert.equal(a.error, 'no free AI service answered');
  const q = setup(() => { throw new Error('SECRET DETAIL'); }); q.d.fetch = async () => ({ ok: false, status: 429, body: null }); const b = await F.ask(ask, q.d); assert.equal(b.status, 429); assert.doesNotMatch(JSON.stringify(b), /SECRET|fixture-key/);
});
test('the older free route: an exact free model only, told not to keep or train', async () => {
  const env = { FREE_AI: 'on', testeropenrouter: 'k', TESTER_OPENROUTER_FREE_MODEL: 'vendor/model' }, s = setup(() => say('x'));
  assert.equal(F.ready(env, s.d).length, 0); assert.equal(F.ready({ ...env, TESTER_OPENROUTER_FREE_MODEL: 'openrouter/free:free' }, s.d).length, 0);
  let body; await F.ask(ask, { ...s.d, env: { ...env, TESTER_OPENROUTER_FREE_MODEL: 'vendor/model:free' }, fetch: async (u, o) => { body = JSON.parse(o.body); return { ok: true, json: async () => say('x') }; } });
  assert.deepEqual([body.provider.data_collection, body.provider.zdr, body.provider.max_price.prompt], ['deny', true, 0]);
});
test('the companion: the owner\'s talk goes with the question, another account sends its message only and needs its consent', async () => {
  const s = setup(() => say('{"reply":"Take a breath."}'), { SATURN_FREE_CHAT: 'on', TESTER_AI_PRIVATE_FREE: 'openrouter' }), deps = { ...s.d, saturnStrictOrigin: true, talk: { turns: [{ role: 'user', text: 'I trade gold' }] } };
  assert.equal((await H.plan('I had a bad day', s.d.env, deps, undefined, { u: 'owner' })).reply, 'Take a breath.'); assert.match(s.sent[0][1].messages[1].content, /I trade gold/);
  await assert.rejects(H.plan('I had a bad day', s.d.env, deps, undefined, { u: 'fred' })); await assert.rejects(H.plan('I had a bad day', s.d.env, { ...deps, privateChat: true }, undefined, { u: 'luxus' })); assert.equal(s.sent.length, 1);
  await H.plan('I had a bad day', s.d.env, { ...deps, privateChat: true }, undefined, { u: 'fred' }); assert.equal(s.sent[1][1].messages[1].content, 'I had a bad day');
  await assert.rejects(H.plan('I had a bad day', { ...s.d.env, TESTER_AI: 'off' }, deps, undefined, { u: 'owner' })); assert.equal(s.sent.length, 2);
});
test('desk assistant: a wrong source is left out, a wrong figure still refuses the answer', () => {
  const q = M.buildRequest({ question: 'What moves gold?' }, { day: '2026-12-24' }), a = (answer) => JSON.stringify({ answer, points: [], sources: [{ kind: 'cycle', ref: 'XAU' }, { kind: 'nonsense', ref: 'x' }, { kind: 'profile', ref: 'XAU' }] });
  const ok = M.parseAnswer(a('Gold is priced in dollars, so the dollar matters.'), q); assert.equal(ok.ok, true); assert.deepEqual(ok.answer.sources, [{ kind: 'profile', ref: 'XAU' }]);
  assert.equal(M.parseAnswer(a('Gold stands at 98765 dollars this morning.'), q).ok, false);
});
test('the owner\'s page: owner only, no key or model in it, a test is counted', async () => {
  const s = setup(() => say('{"reply":"ok"}')), go = async (u, method = 'GET', body) => { const r = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await S.handle({ method, body, headers: {} }, r, { ...s.d, who: async () => u && { u }, sameOrigin: () => method === 'POST' }); return r; };
  assert.equal((await go(null)).code, 401); assert.equal((await go('fred')).code, 403);
  const v = await go('owner'); assert.equal(v.code, 200); assert.doesNotMatch(JSON.stringify(v.body), /fixture-(key|one|two|three)/); assert.deepEqual(v.body.services.map((x) => x.state), ['ready', 'ready', 'needs-model', 'needs-model']);
  const t = await go('owner', 'POST', { test: 'cloudflare' }); assert.equal(t.body.ok, true); assert.equal(t.body.status.services[0].calls, 1); assert.equal((await go('owner', 'POST', { test: 'cloudflare' })).code, 429); assert.equal((await go('owner', 'POST', { test: 'x' })).code, 400);
});
test('the site hands over its inference only through the counted lane', () => {
  const w = readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8'); assert.equal((w.match(/\benv\.AI\b/g) || []).length, 1); assert.match(w, /freeAi\.use\(\{ ai: env\.AI, db: env\.STORE_DB \}\)/); assert.doesNotMatch(w, /toMarkdown/);
  assert.equal(existsSync(new URL('../cloudflare/src/ai-binding.mjs', import.meta.url)), false);
});

test('chat answers think shorter when the setting says so; other work is left alone', async () => {
  const s = setup(() => say('{"reply":"x"}'), { FREE_AI_CLOUDFLARE_EFFORT: 'low' }); await F.ask({ ...ask, brisk: true }, s.d); await F.ask(ask, s.d);
  assert.equal(s.sent[0][1].reasoning_effort, 'low'); assert.equal('reasoning_effort' in s.sent[1][1], false);
  const t = setup(() => say('x'), { FREE_AI_CLOUDFLARE_EFFORT: 'anything' }); await F.ask({ ...ask, brisk: true }, t.d); assert.equal('reasoning_effort' in t.sent[0][1], false);
});
const LIVE = { day: '2026-12-24', press: [], claims: [{ claim: 'PRIVATE CLAIM', p: 0.5 }], live: { snapshot: { at: '2026-12-24T18:53:21.000Z', markets: { xau: { label: 'XAU/USD', price: 3210.4 } } }, rates: { rates: { USD: { bank: 'Federal Reserve', rate: 4.125, changed: '2026-12-10', chg: 25, asOf: '2026-12-15' } } },
  us: { fed: { lo: 4, hi: 4.25 }, econ: { cpi: { label: 'CPI', sub: 'over a year', unit: '%', v: 3.7, date: '2026-11-01', prev: 3.6 } } }, events: [{ title: 'Jobless Claims', at: '2026-12-31T13:30:00Z', country: 'USD' }, { title: 'CPI', at: '2027-01-13T13:30:00Z', country: 'USD' }, { title: 'CPI', at: '2027-02-11T13:30:00Z', country: 'USD' }] } };
test('the facts say what stands now, each with its time, and which week a release is in', () => {
  const f = M.buildRequest({ question: 'What moves gold?' }, LIVE).factsText;
  assert.match(f, /XAU\/USD 3,210, read 2026-12-24 18:53 UTC/); assert.match(f, /4% to 4\.25% as published up to 2026-12-15, last changed 2026-12-10 \(raised by 25 basis points\)/); assert.match(f, /CPI \(over a year\): 3\.7% for 2026-11/);
  assert.match(f, /Jobless Claims \(USD\), due 2026-12-31 13:30 UTC, in 7 days, next week/); assert.match(f, /CPI \(USD\), due 2027-01-13 13:30 UTC, in 20 days\n/); assert.doesNotMatch(f, /2027-02-11/);
  assert.match(M.buildRequest({ question: 'What moves gold?' }, { day: '2026-12-24' }).factsText, /Gold/i);
});
test('a wrong figure takes its own sentence or point out; figures written the Portuguese way are read; an instruction refuses everything', () => {
  const q = M.buildRequest({ question: 'What moves gold?' }, LIVE), go = (answer, points = []) => M.parseAnswer(JSON.stringify({ answer, points, sources: [] }), q);
  const a = go('Gold stands at 3,210 dollars. The Fed rate is 4% to 4.25%. Some see 3,999 next.', ['CPI is 3.7%', 'Resistance is 3,888']); assert.equal(a.ok, true); assert.doesNotMatch(a.answer.answer, /3,999/); assert.deepEqual(a.answer.points, ['CPI is 3.7%']);
  assert.equal(go('O ouro está em 3.210 e a taxa da Fed vai de 4% a 4,25%.').ok, true); assert.equal(go('O ouro está em 3.999 e a taxa é 4,75%.').ok, false);
  assert.equal(go('Gold is pushed by real yields – the 2‑year Treasury is high.').ok, false);
  assert.equal(go('Gold stands at 3,210 dollars. You should buy gold now.').ok, false);
});
test('the companion answers a market question from the facts, and shows them when no answer holds up', async () => {
  const run = (answer, u = 'owner', prompt = 'What is moving gold this week?') => { const s = setup(() => say(answer), { SATURN_FREE_CHAT: 'on', TESTER_AI_PRIVATE_FREE: 'openrouter' }); return H.plan(prompt, s.d.env, { ...s.d, saturnStrictOrigin: true, privateChat: u !== 'owner', deskContext: async () => ({ ...LIVE }), talk: { turns: [{ role: 'user', text: 'EARLIER TALK' }] } }, undefined, { u }).then((r) => ({ r, s })); };
  const good = JSON.stringify({ answer: 'Gold stands at 3,210 dollars while US yields are high.', points: [], sources: [] });
  let x = await run(good); assert.equal(x.r.grounded, true); assert.match(x.r.reply, /3,210/); assert.match(x.s.sent[0][1].messages[1].content, /EARLIER TALK/); assert.match(x.s.sent[0][1].messages[1].content, /PRIVATE CLAIM/);
  x = await run(good, 'fred'); assert.doesNotMatch(x.s.sent[0][1].messages[1].content, /EARLIER TALK|PRIVATE CLAIM/);
  x = await run(JSON.stringify({ answer: 'OPEC pushed gold to 9,999 dollars.', points: [], sources: [] })); assert.equal(x.r.source, 'desk-facts'); assert.doesNotMatch(x.r.reply, /OPEC|9,999/); assert.match(x.r.reply, /3,210/);
  x = await run('{"reply":"That hurts."}', 'owner', 'I lost three gold trades today'); assert.equal(x.r.reply, 'That hurts.'); assert.doesNotMatch(x.s.sent[0][1].messages[1].content, /FACTS/);
});
