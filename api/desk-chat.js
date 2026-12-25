// The Aureum Desk chatbot's endpoint, stage 2b (9 Dec 2026; the request and the answer check are api/_desk-chat.js, the knowledge is
// api/_desk-knowledge.js). OWNER ONLY for now (owner's choice: "owner only first").
//   GET  /api/desk-chat   the owner -> { enabled, reason, perDay, leftToday, cost }
//   POST /api/desk-chat   the owner, same origin; body { question, market? }
//        -> { state: 'ok', answer: { answer, points, sources }, provider, model, cached } | { state: 'off' | 'budget' | 'limit' | 'refused' | 'error', message }
// Facts are read from council-data (macro/forecast.json `press`: the news wire; macro/veteran.json `outlook.week.list`: the gold
// readings) and handed to the model with the currency profiles; the answer is CHECKED in code before it is shown (a refused answer is
// stored and not asked again). Display only: it places, changes or refuses no order, moves no stop, and no council member reads it.
// Store: the private Blob store, folder desk-chat/ (answers.json, and the adapter's own cost.json + llm-cache.json).
// Environment: key DESKCHAT_LLM_KEY, else ACADEMY_LLM_KEY, else ANTHROPIC_API_KEY / CLAUDE_API_KEY (which bring the provider's messages
//   address and format when none is set); DESKCHAT_LLM_URL / _FORMAT else the Academy's; model DESKCHAT_LLM_MODEL else ACADEMY_LLM_MODEL;
//   DESKCHAT_LLM_DAILY_USD (default 2), _MONTHLY_USD (20), _HARD_USD (100), _MAX_CALLS_DAY (100): this feature's own budgets;
//   DESKCHAT_LLM_MAX_TOKENS (2500) the output cap; DESKCHAT_PER_DAY (60) questions a day; DESKCHAT=off or DESKCHAT_LLM_STOP=1 stops it.
'use strict';
const crypto = require('node:crypto');
const S = require('./_session.js');
const LLM = require('./_academy-llm.js');
const FREE = require('./_free-ai.js');   // the free services, asked when no paid route is set up or it cannot answer
const ST = require('./_academy-store.js');
const M = require('./_desk-chat.js');
const { readFile } = require('./data.js');

const ANSWERS = 'answers.json', KEEP = 300, MAX_OUT = 2500, PER_DAY = 60, BODY_MAX = 4000;
const PROVIDER_KEYS = ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY'], PROVIDER_URL = 'https://api.anthropic.com/v1/messages';
const rootOf = (env) => (env.VERCEL_ENV && env.VERCEL_ENV !== 'production' ? 'desk-chat-preview/' : 'desk-chat/');
const TAILS = new Map();
const storeOf = (env, io = {}) => ST.make(ST.blobBackend(env, { ...io, root: rootOf(env) }), TAILS);
const off = (env) => /^off$/i.test(String(env.DESKCHAT || ''));
const stopped = (env) => /^(1|true|yes|on)$/i.test(String(env.DESKCHAT_LLM_STOP || ''));
function llmEnv(env) {
  const own = env.DESKCHAT_LLM_KEY || env.ACADEMY_LLM_KEY, alt = PROVIDER_KEYS.map((k) => env[k]).find(Boolean), key = own || alt || '';
  const out = { ...env, ACADEMY_LLM_KEY: key, ACADEMY_LLM_URL: env.DESKCHAT_LLM_URL || env.ACADEMY_LLM_URL || (!own && alt ? PROVIDER_URL : ''),
    ACADEMY_LLM_FORMAT: env.DESKCHAT_LLM_FORMAT || env.ACADEMY_LLM_FORMAT || (!own && alt ? 'messages' : ''),
    ACADEMY_LLM_DAILY_USD: env.DESKCHAT_LLM_DAILY_USD || '2', ACADEMY_LLM_MONTHLY_USD: env.DESKCHAT_LLM_MONTHLY_USD || '20', ACADEMY_LLM_HARD_USD: env.DESKCHAT_LLM_HARD_USD || '100',
    ACADEMY_LLM_MAX_CALLS_DAY: env.DESKCHAT_LLM_MAX_CALLS_DAY || '100', ACADEMY_LLM_STOP: off(env) || stopped(env) ? '1' : '' };
  const model = String(env.DESKCHAT_LLM_MODEL || env.ACADEMY_LLM_MODEL || '').trim(); if (model) out.ACADEMY_LLM_MODEL = model;
  return out;
}
const perDay = (env) => { const x = Math.round(Number(env.DESKCHAT_PER_DAY)); return String(env.DESKCHAT_PER_DAY == null ? '' : env.DESKCHAT_PER_DAY) !== '' && Number.isFinite(x) && x >= 0 ? Math.min(500, x) : PER_DAY; };
const CALLS = new Map();
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const used = (u, ms) => CALLS.get(`${u}|${dayOf(ms)}`) || 0;
function count(u, ms) { const k = `${u}|${dayOf(ms)}`; CALLS.set(k, (CALLS.get(k) || 0) + 1); if (CALLS.size > 500) for (const key of CALLS.keys()) { if (!key.endsWith(dayOf(ms))) CALLS.delete(key); } }
function errText(ans) {
  if (ans.status === 401 || ans.status === 403) return `The provider did not accept the key (${ans.status}). Check DESKCHAT_LLM_KEY / ACADEMY_LLM_KEY.`;
  if (ans.status >= 400 && ans.status < 500 && ans.status !== 408 && ans.status !== 429) return `The provider refused the request (${ans.status}${ans.errorType ? ` ${ans.errorType}` : ''})${ans.detail ? `: ${ans.detail}` : ''}. Check DESKCHAT_LLM_MODEL.`;
  return ans.partial != null ? 'The answer broke off. Try again in a minute.' : 'The assistant could not be reached. Try again in a minute.';
}
async function json(p, env, f) { try { const r = await readFile(p, env, f); return r.ok ? JSON.parse(r.buf.toString('utf8')) : null; } catch (e) { return null; } }
// the desk's own data for the facts: the news wire and the veteran's gold readings (both optional: a missing file is no facts, not an error)
// the headlines filed by market (council/market-news.mjs), each once; the dated releases of the next 45 days (council/events.mjs)
function filed(n) { const m = n && n.markets && typeof n.markets === 'object' ? n.markets : {}, seen = new Set(); return Object.values(m).flat().filter((r) => r && typeof r.title === 'string' && !seen.has(r.title) && seen.add(r.title)); }
async function upcoming(nowMs) {
  try { const E = await import('../council/events.mjs'), CC = { US: 'USD', EU: 'EUR', EZ: 'EUR', JP: 'JPY' }; return E.eventsBetween(nowMs / 1000, nowMs / 1000 + 45 * 86400).map((e) => ({ title: e.title, at: new Date(e.t * 1000).toISOString(), country: CC[e.country] || e.country })); } catch (e) { return []; }
}
async function context(env, f, d, nowMs, lite) {   // lite: the panel beside a chart (api/desk-facts.js) needs the first two files only
  const read = d.read || ((p) => json(p, env, f)), [fc, vet, snapshot, rates, us, world, news, events] = await Promise.all([...['macro/forecast.json', 'macro/veteran.json', 'snapshot.json', 'macro/cbrates.json', 'macro/us-economy.json', 'macro/world.json', 'macro/market-news.json'].map((p, i) => (lite && i > 1 ? null : read(p))), lite ? [] : upcoming(nowMs)]);
  const week = vet && vet.outlook && vet.outlook.week && Array.isArray(vet.outlook.week.list) ? vet.outlook.week.list : [];
  return { day: dayOf(nowMs), press: [...(Array.isArray(fc && fc.press) ? fc.press : []), ...filed(news)], live: { snapshot, rates, us, world, events }, claims: week.filter((x) => x && x.asset === 'gold') };
}

async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const store = d.store || storeOf(env), clock = d.now || Date.now, nowMs = clock();
  try {
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (!require('./_accounts.js').ownerLevel(acct)) return res.status(403).json({ error: 'the desk assistant is for the owner for now' });
    const lim = perDay(env), C = LLM.config(llmEnv(env)), why = off(env) ? 'switched off (DESKCHAT=off)' : FREE.unavailable(llmEnv(env), d) || (C.stop ? 'stopped (DESKCHAT_LLM_STOP)' : null);
    if (req.method === 'GET') {
      const cost = await LLM.status({ env: llmEnv(env), store, now: () => nowMs });
      return res.status(200).json({ enabled: !why, reason: why, perDay: lim, leftToday: Math.max(0, lim - used(acct.u, nowMs)),
        cost: { today: cost.today.usd, month: cost.month.usd, total: cost.total.usd, budgets: cost.budgets, callsLeftToday: cost.calls.leftToday } });
    }
    let b = req.body;
    if (typeof b === 'string') { if (b.length > BODY_MAX) return res.status(413).json({ error: 'too much data' }); try { b = JSON.parse(b || '{}'); } catch (e) { return res.status(400).json({ error: 'bad JSON' }); } }
    else if (b && JSON.stringify(b).length > BODY_MAX) return res.status(413).json({ error: 'too much data' });
    const ctx = await context(env, f, d, nowMs);
    let q; try { q = M.buildRequest(b, ctx); } catch (e) { return res.status(e.status || 400).json({ error: String(e.message || 'bad request').slice(0, 120) }); }
    if (why) return res.status(200).json({ state: 'off', message: why });
    const h = crypto.createHash('sha256').update(JSON.stringify([q.system, q.prompt])).digest('hex').slice(0, 40);
    const doc = await store.get(ANSWERS, { v: 1, rows: [] }), old = (doc.rows || []).find((r) => r && r.h === h);
    if (old) return old.answer ? res.status(200).json({ state: 'ok', answer: old.answer, provider: old.provider, model: old.model, cached: true })
      : res.status(200).json({ state: 'refused', message: 'The answer to this question did not pass the checks, and it is not asked again.', why: old.refused || [] });
    if (used(acct.u, nowMs) >= lim) return res.status(200).json({ state: 'limit', message: `You have asked ${lim} times today: ask again tomorrow (UTC).` });
    count(acct.u, nowMs);
    const ask = { system: q.system, prompt: q.prompt, cap: 'feature', maxTokens: LLM.featureCap(env.DESKCHAT_LLM_MAX_TOKENS, MAX_OUT), long: true, cacheSystem: true, schema: q.schema, schemaName: 'desk_answer', brisk: true, check: (t) => M.parseAnswer(t, q) };
    const t0 = clock();
    let ans = await (d.complete || FREE.complete)(ask, { ...d, env: llmEnv(env), store });
    ans = LLM.cutAtCap(ans, 'DESKCHAT_LLM_MAX_TOKENS');
    return res.status(200).json(await finish(ans, { q, h, acct, store, nowMs, ms: ans && ans.ms ? ans.ms : { first: null, total: clock() - t0 } }));
  } catch (e) { return res.status(e && e.status === 503 ? 503 : 500).json({ error: 'the assistant is unavailable' }); }
}
async function finish(ans, { q, h, acct, store, nowMs, ms }) {
  if (!ans || !ans.available) return { state: 'off', message: (ans && ans.reason) || 'the assistant is off' };
  if (ans.skipped === 'budget') { const w = ans.scope === 'day' || ans.scope === 'calls' ? 'daily' : ans.scope === 'month' ? 'monthly' : 'total'; return { state: 'budget', scope: ans.scope, message: `The assistant's ${w} budget is used up.` }; }
  if (ans.skipped) return { state: 'error', message: ans.skipped === 'too-long' ? 'Too much to send in one question.' : 'Nothing to ask.' };
  const billed = !!(ans.error && (ans.usage || ans.costEstimated || ans.costUsd > 0));
  if (ans.error && !billed) return { state: 'error', message: ans.free ? 'The free AI services are busy or used up for now. Try again in a minute.' : errText(ans), ms };
  if (ans.error && ans.partial != null && !ans.cut) return { state: 'error', message: errText(ans), ms };
  const p = billed ? { ok: false, why: [String(ans.error).slice(0, 160)] } : M.parseAnswer(ans.text, q);
  // a free answer costs nothing: a refused one is not kept, so the same question may be asked again
  if (ans.free && !p.ok) return { state: 'refused', message: 'The answer did not pass the checks, so it is not shown. Ask again, or put it another way.', why: p.why, ms };
  const row = { h, u: acct.u, at: new Date(nowMs).toISOString(), provider: ans.provider || null, model: ans.model || null, costUsd: ans.costUsd || 0, ...(p.ok ? { answer: p.answer } : { refused: p.why }) };
  await store.update(ANSWERS, { v: 1, rows: [] }, (D) => ({ v: 1, rows: (Array.isArray(D && D.rows) ? D.rows : []).filter((r) => r && r.h !== h).concat(row).slice(-KEEP) }));
  if (p.ok) return { state: 'ok', answer: p.answer, provider: row.provider, model: row.model, cached: !!ans.cached, ms };
  return { state: 'refused', message: 'The answer did not pass the checks, so it is not shown. It is not asked again.', why: p.why, ms };
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.llmEnv = llmEnv;
module.exports.storeOf = storeOf;
module.exports._calls = CALLS;
module.exports.context = context;
module.exports.json = json;
