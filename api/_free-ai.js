// The free AI lane (24 Dec 2026, owner: "fix and improve the AI inside our app, add more free ai api"). The site's AI features ask a
// configured paid route first when one is approved (api/_academy-llm.js); with none, or when it cannot answer, they ask the free
// services below, one after the other. Every service is a fixed address with its own key and model setting: no model name is written
// here, and nothing a browser sends can choose an address, a key or a model.
//
// Who may be on the list: a service whose own terms say it neither trains on what it is sent nor keeps it (docs/hosted-ai-policy.md
// "The free lane" has the source and date of each). A free offer that trains on prompts, or is not allowed for users in the UK, stays out.
//
// What keeps it free: every call is booked in the site's database BEFORE it is sent, against a daily number of calls and, for the
// site's own host, against a daily number of units below the free allowance (its paid plan would charge above it). No database, no call.
//
// FREE_AI_<NAME>_EFFORT (low, medium or high) = how long that service's models may think over a chat answer (req.brisk); unset = their own way.
// Settings: FREE_AI=on (anything else = off), and per service FREE_AI_<NAME>_KEY / _MODEL (one model, or up to three with commas: the
// next is asked when the first fails) / _CALLS_DAY. ACADEMY_LLM_STOP (and each feature's own switch) stops this lane too.
'use strict';
const LLM = require('./_academy-llm.js');

const ROUTES = Object.freeze([
  { id: 'cloudflare', label: 'Cloudflare', binding: true, model: 'FREE_AI_CLOUDFLARE_MODEL', calls: 400, units: 8000, perK: 75, signup: null },
  { id: 'groq', label: 'Groq', key: 'FREE_AI_GROQ_KEY', model: 'FREE_AI_GROQ_MODEL', url: 'https://api.groq.com/openai/v1/chat/completions', calls: 90, signup: 'https://console.groq.com/keys' },
  { id: 'ollama', label: 'Ollama Cloud', key: 'FREE_AI_OLLAMA_KEY', model: 'FREE_AI_OLLAMA_MODEL', url: 'https://ollama.com/v1/chat/completions', calls: 40, signup: 'https://ollama.com/settings/keys' },
  // the site's older free route: an exact ":free" model only, and only with the provider told not to keep or train on anything
  { id: 'openrouter', label: 'OpenRouter', key: 'testeropenrouter', model: 'TESTER_OPENROUTER_FREE_MODEL', url: 'https://openrouter.ai/api/v1/chat/completions', calls: 40, signup: 'https://openrouter.ai/settings/keys',
    ok: (m) => /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*:free$/.test(m) && !m.startsWith('openrouter/'),
    body: { provider: { allow_fallbacks: false, data_collection: 'deny', zdr: true, max_price: { prompt: 0, completion: 0, request: 0, image: 0 } } } },
].map(Object.freeze));

// the site's own host hands these in (cloudflare/src/worker.mjs): the inference binding and the database
let HOST = { ai: null, db: null };
const use = (h) => { HOST = { ai: (h && h.ai) || null, db: (h && h.db) || null }; };

const text = (v) => String(v == null ? '' : v).trim();
const on = (v) => /^on$/i.test(text(v));
const stopped = (env) => /^(1|true|yes|on)$/i.test(text(env.ACADEMY_LLM_STOP));
const modelsOf = (r, env) => text(env[r.model]).split(',').map(text).filter((m) => m && m.length <= 160 && !/\s/.test(m) && (!r.ok || r.ok(m))).slice(0, 3);
const capOf = (r, env) => { const n = Number(text(env[`FREE_AI_${r.id.toUpperCase()}_CALLS_DAY`]) || r.calls); return Number.isInteger(n) && n >= 0 ? Math.min(n, 5000) : r.calls; };
const effortOf = (r, env) => { const e = text(env[`FREE_AI_${r.id.toUpperCase()}_EFFORT`]).toLowerCase(); return ['low', 'medium', 'high'].includes(e) ? e : ''; };
const dbOf = (d) => (d && 'freeDb' in d ? d.freeDb : HOST.db);
const aiOf = (d) => (d && 'freeAi' in d ? d.freeAi : HOST.ai);
const state = (r, env, d) => (!modelsOf(r, env).length ? 'needs-model' : r.binding ? (aiOf(d) ? 'ready' : 'not-connected') : text(env[r.key]) ? 'ready' : 'needs-key');
const ready = (env, d) => (on(env.FREE_AI) && !stopped(env) && dbOf(d) ? ROUTES.filter((r) => state(r, env, d) === 'ready') : []);

// ---- the daily count ----------------------------------------------------------------------------------------------------
const CREATE = 'CREATE TABLE IF NOT EXISTS free_ai_use (day TEXT NOT NULL, route TEXT NOT NULL, calls INTEGER NOT NULL, units INTEGER NOT NULL, fails INTEGER NOT NULL, last TEXT, PRIMARY KEY(day, route))';
const BOOK = 'INSERT INTO free_ai_use (day, route, calls, units, fails) VALUES (?1, ?2, ?6, ?3, 0) ON CONFLICT(day, route) DO UPDATE SET calls = calls + ?6, units = units + ?3 WHERE (?6 = 0 OR calls < ?4) AND units + ?3 <= ?5';
const MADE = new WeakMap();
function table(db) {
  let p = MADE.get(db);
  if (!p) { p = db.prepare(CREATE).run().catch((e) => { MADE.delete(db); throw e; }); MADE.set(db, p); }
  return p;
}
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
async function book(db, day, r, env, units, n = 1) {   // n 0: a sentence of a live talk counts by its units alone, or a long talk would use up the day's number of answers
  const calls = capOf(r, env), top = r.units || 1e9; if (calls < 1 || units > top) return false;
  await table(db); const x = await db.prepare(BOOK).bind(day, r.id, units, calls, top, n).run();
  return !!(x && x.meta && x.meta.changes === 1);
}
const settle = (db, day, r, delta, why) => db.prepare('UPDATE free_ai_use SET units = MAX(0, units + ?3), fails = fails + ?4, last = ?5 WHERE day = ?1 AND route = ?2')
  .bind(day, r.id, Math.round(delta), why ? 1 : 0, why || 'ok').run().catch(() => null);

// ---- one call -----------------------------------------------------------------------------------------------------------
const TRY_MS = 26000, ALL_MS = 50000, SLOW_MS = 55000,   // SLOW_MS: a job with nobody waiting (req.slow) may take this long a try, twice that in all
  TEXT_MAX = 20000;
const COOL = new Map();   // route + model -> when it may be asked again, in this copy of the site (a full or failing service is left alone for a minute)
const fail = (why, status) => Object.assign(new Error(why), { why, status: status || null });
function late(p, ms) { let t; return Promise.race([p, new Promise((ok, no) => { t = setTimeout(() => no(fail('no answer in time')), ms); })]).finally(() => clearTimeout(t)); }
async function call(r, model, q, env, d, ms) {
  const body = { max_tokens: q.maxOut, messages: [...(q.system ? [{ role: 'system', content: q.system }] : []), { role: 'user', content: q.image ? [{ type: 'text', text: q.prompt }, { type: 'image_url', image_url: { url: q.image } }] : q.prompt }], ...(q.json && !q.image ? { response_format: { type: 'json_object' } } : {}), ...(q.effort ? { reasoning_effort: q.effort } : {}), ...(q.image ? { chat_template_kwargs: { enable_thinking: false } } : {}), ...(r.body || {}) };
  let j;
  if (r.binding) {
    try { j = await late(Promise.resolve(aiOf(d).run(model, body)), ms); } catch (e) { throw e && e.why ? e : fail('the service refused the request', 503); }
  } else {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      // redirect: 'manual': the key is never sent on to another address
      const res = await (d.fetch || fetch)(r.url, { method: 'POST', redirect: 'manual', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${text(env[r.key])}` }, body: JSON.stringify({ model, ...body }) });
      if (!res.ok) { try { await res.body?.cancel(); } catch (e) { /* nothing to read */ } throw fail(res.status === 429 ? 'its free limit is reached' : res.status === 401 || res.status === 403 ? 'the key was not accepted' : res.status === 402 ? 'it asks for payment' : res.status === 404 ? 'the model is not offered' : `error ${res.status}`, res.status); }
      j = await res.json();
    } catch (e) { throw e && e.why ? e : fail(ctl.signal.aborted ? 'no answer in time' : 'it could not be reached'); } finally { clearTimeout(t); }
  }
  const c = j && Array.isArray(j.choices) && j.choices[0], m = c && c.message, raw = m ? m.content : j && j.response;
  const out = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? JSON.stringify(raw) : '';
  const u = (j && j.usage) || {}, stop = c && c.finish_reason === 'length' ? 'length' : m && m.refusal ? 'refusal' : 'end';
  return { text: out.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, TEXT_MAX), stop, tokensIn: +u.prompt_tokens || 0, tokensOut: +u.completion_tokens || 0, units: Number.isFinite(+u.neurons) && u.neurons != null ? Math.ceil(+u.neurons) : null };
}

// ask(req, d) -> the adapter's own answer shape (free: true, costUsd: 0), or { available: false, reason } when the lane is off.
// req.check(text) -> { ok, why? }: an answer that fails the feature's checks is asked for once more from the next service, told what was wrong
// req.only: '<service>' = that service or nothing (a member's own figures or picture never travel down the list)
// req.image: a picture as a data address; it goes to the host's own picture model only (FREE_AI_CLOUDFLARE_SEE_MODEL)
async function ask(req, d = {}) {
  const env = d.env || process.env, image = text(req && req.image), only = image ? 'cloudflare' : req && req.only, list = ready(image ? seeing(env) : env, d).filter((r) => !only || r.id === only); if (!list.length) return { available: false, reason: 'no free AI service is switched on' };
  const system = text(req && req.system), prompt = text(req && req.prompt); if (!prompt) return { available: true, skipped: 'empty' };
  if (system.length + prompt.length > LLM.PROMPT_MAX_LONG) return { available: true, skipped: 'too-long', limitChars: LLM.PROMPT_MAX_LONG };
  const db = dbOf(d), clock = d.now || Date.now, t0 = Date.now(), maxOut = Math.max(16, Math.min(8000, Math.round(+(req.maxTokens) || 700)));
  const tried = []; let last = null, note = '', full = 0, picks = 0;
  for (const r of list) for (const model of modelsOf(r, image ? seeing(env) : env)) {
    const left = (req.slow ? 2 * SLOW_MS : ALL_MS) - (Date.now() - t0), k = r.id + '|' + model; if (left < 4000 || picks >= 5) break;
    if (COOL.get(k) > Date.now()) { tried.push({ id: r.id, why: 'resting after an error' }); continue; }
    const q = { system, prompt: prompt + note, image, maxOut, json: req.json === undefined ? /\bJSON\b/.test(system) : !!req.json, effort: req.brisk || image ? effortOf(r, env) : '' };
    const day = dayOf(clock()), est = r.units ? Math.ceil((LLM.estimateTokens(system + q.prompt) + (image ? 2000 : 0) + maxOut) * r.perK / 1000) : 0;
    let ok = false; try { ok = await book(db, day, r, env, est); } catch (e) { return last || { available: true, error: 'the count of free AI calls could not be read; nothing was sent', status: 503, guardUnavailable: true }; }
    if (!ok) { full++; tried.push({ id: r.id, why: 'today’s free allowance is used' }); break; }
    picks++;
    let a; try { a = await call(r, model, q, env, d, Math.min(req.slow ? SLOW_MS : TRY_MS, left)); } catch (e) {
      await settle(db, day, r, 0, e.why || 'error'); COOL.set(k, Date.now() + 60000); if (COOL.size > 50) COOL.delete(COOL.keys().next().value);
      tried.push({ id: r.id, why: e.why || 'error', status: e.status || null }); continue;
    }
    const bad = !a.text ? (a.stop === 'length' ? 'the answer was cut off' : 'an empty answer') : a.stop === 'length' ? 'the answer was cut off' : null;
    await settle(db, day, r, a.units == null ? 0 : a.units - est, bad);
    if (bad) { tried.push({ id: r.id, why: bad }); continue; }
    const secret = r.key && text(env[r.key]); if (secret && a.text.includes(secret)) { tried.push({ id: r.id, why: 'an unusable answer' }); continue; }
    let c = null; if (typeof req.check === 'function') { try { c = req.check(a.text); } catch (e) { c = { ok: false }; } }
    const out = { available: true, free: true, text: a.text, stop: a.stop, cached: false, usage: { tokensIn: a.tokensIn, tokensOut: a.tokensOut, estimated: false }, costUsd: 0, provider: r.label, model, ms: { first: null, total: Date.now() - t0 } };
    if (!c || c.ok) return out;
    const again = !!last; last = out; if (again) return out;   // two answers failed the checks: the caller shows its own message
    const why = (Array.isArray(c.why) ? c.why.join('; ') : text(c.why)).slice(0, 300); tried.push({ id: r.id, why: 'did not pass the checks' });
    note = `\n\nA first answer to this was refused by the checks${why ? ` (${why})` : ''}. Write it again so that it passes, following every rule above.`;
  }
  if (last) return last;
  if (full && full === tried.length) return { available: true, free: true, skipped: 'budget', scope: 'day' };
  return { available: true, free: true, error: 'no free AI service answered', status: tried.some((x) => x.status === 429) ? 429 : 503, tried };
}

const seeing = (env) => ({ ...env, FREE_AI_CLOUDFLARE_MODEL: env.FREE_AI_CLOUDFLARE_SEE_MODEL });
// ---- the host's own speech and meaning models (25 Dec 2026): the same daily units, booked the same way before anything is sent ----
// tool(model setting, units to book, body, d) -> the model's result, or null when it is off, full or failing
async function tool(setting, est, body, d = {}, n = 1) {
  const env = d.env || process.env, r = ROUTES[0], model = modelsOf(r, { [r.model]: env[setting] })[0], db = dbOf(d);
  if (!model || !aiOf(d) || !db || !on(env.FREE_AI) || stopped(env)) return null;
  const day = dayOf((d.now || Date.now)()), units = Math.max(1, Math.ceil(est)); try { if (!await book(db, day, r, env, units, n)) return null; } catch (e) { return null; }
  try { const j = await late(Promise.resolve(aiOf(d).run(model, body)), TRY_MS), used = j && j.usage && j.usage.neurons; await settle(db, day, r, Number.isFinite(+used) && used != null ? Math.ceil(+used) - units : 0, null); return j || null; }
  catch (e) { await settle(db, day, r, 0, 'error'); return null; }
}
const canHear = (env, d) => !!(on(env.FREE_AI) && !stopped(env) && text(env.FREE_AI_HEAR_MODEL) && aiOf(d) && dbOf(d));
const canEmbed = (env, d) => !!(on(env.FREE_AI) && !stopped(env) && text(env.FREE_AI_EMBED_MODEL) && aiOf(d) && dbOf(d));
const canSee = (env, d) => ready(seeing(env), d).some((r) => r.binding);
// up to a minute of speech (base64) -> the words, or null
// secs: how long it is, when that is known (a live talk's sentence): about 47 units a minute, booked with a margin
async function hear(audio, hint, d, secs) { const j = await tool('FREE_AI_HEAR_MODEL', secs ? 1 + secs : 50, { audio, initial_prompt: hint }, d, secs ? 0 : 1); return j && typeof j.text === 'string' ? j.text.replace(/\s+/g, ' ').trim() : null; }
// up to 100 short texts -> one list of numbers each, or null
async function embed(texts, d) { const j = await tool('FREE_AI_EMBED_MODEL', LLM.estimateTokens(texts.join(' ')) * 1.2 / 1000 + 1, { text: texts }, d); return j && Array.isArray(j.data) && j.data.length === texts.length ? j.data : null; }

// ---- the paid route first, then the free lane: what the features call ------------------------------------------------------
// why no AI can answer, or null
function unavailable(env, d) { const C = LLM.config(env), paid = LLM.unavailable(C); return paid && ready(env, d).length ? null : paid; }
const settled = (a) => !!a && a.available !== false && (!!a.text || a.costUsd > 0 || !!a.usage || !!a.costEstimated || a.stop === 'refusal' || ['empty', 'too-long'].includes(a.skipped));
async function complete(req, d = {}) {
  const env = d.env || process.env; let a = null;
  if (!LLM.unavailable(LLM.config(env))) { a = await LLM.complete(req, d); if (settled(a) || stopped(env)) return a; }
  const f = await ask(req, d); return f.available ? f : a || { available: false, reason: LLM.unavailable(LLM.config(env)) || f.reason };
}
async function stream(req, d = {}, onText) {
  const env = d.env || process.env;
  if (!LLM.unavailable(LLM.config(env))) { const a = await LLM.stream(req, d, onText); if (settled(a) || a.partial != null || stopped(env)) return a; }
  const f = await complete(req, d); if (f && f.text && typeof onText === 'function') { try { onText(f.text); } catch (e) { /* display only */ } } return f;
}

// ---- the owner's view -----------------------------------------------------------------------------------------------------
async function status(env, d = {}) {
  const db = dbOf(d), day = dayOf((d.now || Date.now)()); let rows = [], counted = !!db;
  if (db) { try { await table(db); rows = (await db.prepare('SELECT route, calls, units, fails, last FROM free_ai_use WHERE day = ?1').bind(day).all()).results || []; } catch (e) { counted = false; } }
  return { on: on(env.FREE_AI) && !stopped(env), counted, day, services: ROUTES.map((r) => { const u = rows.find((x) => x.route === r.id) || {}, cap = capOf(r, env);
    const left = Math.max(0, Math.min(1 - (u.calls || 0) / (cap || 1), r.units ? 1 - (u.units || 0) / r.units : 1));
    return { id: r.id, label: r.label, state: state(r, env, d), keyName: r.key || null, signup: r.signup, calls: u.calls || 0, callsDay: cap, leftPct: Math.round(100 * left), fails: u.fails || 0, last: u.last || null }; }) };
}
// one short real question to one service; the answer itself is not returned
async function probe(id, env, d = {}) {
  const r = ROUTES.find((x) => x.id === id); if (!r || !ready(env, d).includes(r)) return { ok: false, why: 'not ready' };
  const t0 = Date.now(), day = dayOf((d.now || Date.now)()), db = dbOf(d), est = r.units ? 25 : 0;
  if (!await book(db, day, r, env, est)) return { ok: false, why: 'today’s free allowance is used' };
  try { const a = await call(r, modelsOf(r, env)[0], { system: 'Return only JSON: {"reply":"ok"}.', prompt: 'Reply with ok.', maxOut: 300, json: true }, env, d, 20000), ok = /\bok\b/i.test(a.text);
    await settle(db, day, r, a.units == null ? 0 : a.units - est, ok ? null : 'an unusable answer'); for (const k of [...COOL.keys()]) if (ok && k.startsWith(id + '|')) COOL.delete(k);
    return ok ? { ok: true, ms: Date.now() - t0 } : { ok: false, why: 'an unusable answer' };
  } catch (e) { await settle(db, day, r, 0, e.why || 'error'); return { ok: false, why: e.why || 'error' }; }
}
module.exports = { hear, embed, canEmbed, canHear, canSee, dbOf, dayOf, ROUTES, use, ready, ask, complete, stream, unavailable, status, probe, _cool: COOL };
