// MeridianX Academy: the OPTIONAL language-model adapter (module, not an endpoint). OFF by default: without env ACADEMY_LLM_KEY
// nothing here ever touches the network and every caller is told "not available" (never a made-up answer).
//
// Two callers: the commentary route (`explain`) and the analyst route (`analyse`, api/_academy-analyst.js builds and checks
// its request and answer). Neither changes a statistic of the deterministic engine: the analyst's answers are stored apart
// and labelled (docs/llm.md). No model name is written in the repo: the model id comes from the environment only.
//
//   ACADEMY_LLM_KEY            the key; unset = the adapter is off
//   ACADEMY_LLM_URL            the HTTPS endpoint the request is POSTed to
//   ACADEMY_LLM_MODEL          the model id sent in the request body
//   ACADEMY_LLM_FORMAT         the wire format:
//                                'chat' (default)  { model, messages: [system, user], max_tokens }, key as "Authorization: Bearer <key>",
//                                                  answer in choices[0].message.content, usage.prompt_tokens / completion_tokens
//                                'messages'        { model, max_tokens, system, messages: [user] }, key in "x-api-key", an API version
//                                                  header, answer in content[] text blocks, usage.input_tokens / output_tokens
//   ACADEMY_LLM_AUTH_HEADER    header that carries the key (default by format; "Authorization" is sent as "Bearer <key>", any other bare)
//   ACADEMY_LLM_API_VERSION    'messages' only: the value of the API version header (default API_VERSION below)
//   ACADEMY_LLM_HEADERS        optional JSON object of extra request headers
//   ACADEMY_LLM_BODY           optional JSON object of extra request body fields the provider documents (it can never replace the
//                              model, the messages, the system text or the output cap, and can never switch streaming on)
//   ACADEMY_LLM_MAX_TOKENS_FIELD  'chat' only: 'max_tokens' (default) or 'max_completion_tokens' (providers that dropped the first)
//   ACADEMY_LLM_SYSTEM_ROLE    'chat' only: 'system' (default) or 'developer'
//   ACADEMY_LLM_JSON_SCHEMA=1  also send the caller's answer schema in the format's own structured-output field (off by default)
//   ACADEMY_LLM_PROVIDER       a label shown beside every answer (default: the endpoint's host name)
//   ACADEMY_LLM_DAILY_USD      daily budget (default 0.50)      ACADEMY_LLM_MONTHLY_USD   monthly budget (default 5)
//   ACADEMY_LLM_HARD_USD       lifetime hard stop (default 25)  ACADEMY_LLM_STOP=1        kill switch: no call at all
//   ACADEMY_LLM_MAX_CALLS_DAY  provider calls a day, all routes together (default 20)
//   ACADEMY_LLM_USD_PER_MTOK_IN / _OUT   price per million tokens (defaults 10 / 50: high on purpose, so the ledger over-counts
//                              until the owner sets the provider's real prices)
//   ACADEMY_LLM_USD_PER_MTOK_CACHE_READ / _CACHE_WRITE   price of input tokens the provider reports as read from / written to
//                              its prompt cache (defaults: the input price / twice the input price)
//   ACADEMY_LLM_MAX_TOKENS     output cap per commentary call (default 700)
//   ACADEMY_LLM_ANALYST_MAX_TOKENS   output cap per analyst call (default 4000; a model that reasons before answering spends
//                              output tokens on that too)
//   (17 Nov 2026) A caller with its own cap (the edge analyst, the trade reviewer, the ChronosTrade coach) passes cap: 'feature'
//   and its maxTokens, read from its own variable: up to OUT_CEILING. A model that always reasons before it answers counts that
//   reasoning as output, so a small cap can end the call with stop 'length' and no usable answer; an answer cut at the cap is
//   returned with stop 'length' and is NEVER cached (the next ask, after the cap is raised, is a new call). The reasoning effort
//   is set without a code change through ACADEMY_LLM_BODY, e.g. {"output_config":{"effort":"low"}}: it is merged with the
//   adapter's own output_config.format when ACADEMY_LLM_JSON_SCHEMA is on.
//   ACADEMY_LLM_TIMEOUT_MS     time allowed for one call, retries included (default 45000)
//   ACADEMY_LLM_RETRIES        retries after a 408 / 429 / 5xx / 529 answer or a failed connection (default 1, at most 3)
//
// Before every call: tokens are estimated (characters / 4), the cost ledger in the store (cost.json: per-day and per-month spend
// and request counts) is checked against the budgets and the daily call cap, and the estimated cost is RESERVED in the ledger in
// the same locked step (two calls cannot both squeeze under the limit). Answers are cached by a hash of the prompt
// (llm-cache.json, capped) and identical requests in flight share one call. After the call the reservation is corrected to the
// usage the provider reports (never a price per model in this file: prices come from the environment), or kept as the estimate
// when it reports none. A call the provider refused (an HTTP error) is not billed and gives its reservation back. A call that
// timed out may have been billed: its estimate stays in the ledger. Out of budget -> { skipped: 'budget' }, no call.
// The key is sent in one request header and nowhere else: it is cut out of every error text before it is returned.
//
// Streaming (17 Nov 2026, ChronosTrade's coach: "he needs to be faster"): stream(req, d, onText) is complete() with the text
// handed over as the provider writes it ('messages' format: `stream: true`, server-sent events; thinking deltas are never handed
// over). Same reservation, ledger correction, refusal and output-cap handling; a stream that breaks off or times out after it
// started keeps its reservation as billed. req.cacheSystem marks the system text for the provider's prompt cache.
'use strict';
const crypto = require('node:crypto');
const HOSTED = require('./_hosted-ai-policy.js');

const CACHE_KEY = 'llm-cache.json', COST_KEY = 'cost.json', CACHE_MAX = 200, PROMPT_MAX = 24000, PROMPT_MAX_LONG = 80000, TEXT_MAX = 20000;
const API_VERSION = '2026-10-21', VERSION_HEADER = 'anthropic-version';   // the 'messages' wire format needs a version header on every request
const RETRY_STATUS = [408, 429, 500, 502, 503, 504, 529], RETRY_WAIT_MS = 400, RETRY_AFTER_MAX_S = 8;
const OUT_CEILING = 16000;   // the most output a 'feature' caller may ask for in one call
const RESERVED_BODY = ['model', 'messages', 'system', 'stream', 'max_tokens', 'max_completion_tokens', 'n', 'models', 'fallbacks', 'route', 'routing'];
const FAKE_PROVIDER = 'fake-test';   // reserved: only a dependency injected by the local dev server or a test may carry this label
const INFLIGHT = new Map();   // prompt hash -> the promise of the one call in flight
const pos = (v, d) => { const x = Number(v); return v != null && v !== '' && Number.isFinite(x) && x >= 0 ? x : d; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const on = (v) => /^(1|true|yes|on)$/i.test(String(v || ''));
const estimateTokens = (s) => Math.ceil(String(s == null ? '' : s).length / 4);

function paidRoute(env, id, url, model) {
  if(!id||HOSTED.blockedPricedModel(id,model))return false;
  if(String(env.ACADEMY_LLM_PAID_MODEL||'').trim()!==model||
    String(env.ACADEMY_LLM_PAID_URL||'').trim()!==url)return false;
  const rates=[env.ACADEMY_LLM_USD_PER_MTOK_IN,env.ACADEMY_LLM_USD_PER_MTOK_OUT];
  return rates.every(n=>n!=null&&String(n).trim()!==''&&Number.isFinite(Number(n))&&Number(n)>=0)&&rates.some(n=>Number(n)>0);
}

function config(env = process.env) {
  const json = (v) => { try { const j = v ? JSON.parse(v) : {}; return isObj(j) ? j : {}; } catch (e) { return {}; } };
  const key = String(env.ACADEMY_LLM_KEY || '').trim(), url = String(env.ACADEMY_LLM_URL || '').trim(), model = String(env.ACADEMY_LLM_MODEL || '').trim();
  const format = env.ACADEMY_LLM_FORMAT === 'messages' ? 'messages' : 'chat', inPrice = pos(env.ACADEMY_LLM_USD_PER_MTOK_IN, 10);
  let host = ''; try { host = new URL(url).hostname; } catch (e) { host = ''; }
  const label = String(env.ACADEMY_LLM_PROVIDER || '').replace(/[^\w .:/-]/g, '').trim().slice(0, 60);
  const id=HOSTED.hostedProvider(env,url,key,format);
  const paid=paidRoute(env,id,url,model), quota=id==='openrouter'&&env[HOSTED.PRIVATE_QUOTA]===true&&HOSTED.quotaApproved(env,url,model);
  return { key, url, model, paid, quota, enabled: !!model&&(paid||quota), format,
    authHeader: String(env.ACADEMY_LLM_AUTH_HEADER || (format === 'messages' ? 'x-api-key' : 'Authorization')).trim() || 'Authorization', extra: json(env.ACADEMY_LLM_HEADERS), body: json(env.ACADEMY_LLM_BODY),
    apiVersion: format === 'messages' ? String(env.ACADEMY_LLM_API_VERSION || API_VERSION).trim() : '',
    tokensField: format === 'chat' && env.ACADEMY_LLM_MAX_TOKENS_FIELD === 'max_completion_tokens' ? 'max_completion_tokens' : 'max_tokens',
    systemRole: format === 'chat' && env.ACADEMY_LLM_SYSTEM_ROLE === 'developer' ? 'developer' : 'system', jsonSchema: on(env.ACADEMY_LLM_JSON_SCHEMA),
    provider: label && label !== FAKE_PROVIDER ? label : host && host !== FAKE_PROVIDER ? host : 'provider not named',
    daily: pos(env.ACADEMY_LLM_DAILY_USD, 0.5), monthly: pos(env.ACADEMY_LLM_MONTHLY_USD, 5), hard: pos(env.ACADEMY_LLM_HARD_USD, 25), stop: on(env.ACADEMY_LLM_STOP),
    maxCallsDay: Math.round(pos(env.ACADEMY_LLM_MAX_CALLS_DAY, 20)),
    inPrice: quota ? 0 : inPrice, outPrice: quota ? 0 : pos(env.ACADEMY_LLM_USD_PER_MTOK_OUT, 50), cacheReadPrice: quota ? 0 : pos(env.ACADEMY_LLM_USD_PER_MTOK_CACHE_READ, inPrice), cacheWritePrice: quota ? 0 : pos(env.ACADEMY_LLM_USD_PER_MTOK_CACHE_WRITE, inPrice * 2),
    maxOut: clamp(pos(env.ACADEMY_LLM_MAX_TOKENS, 700), 16, 4000), analystMaxOut: clamp(pos(env.ACADEMY_LLM_ANALYST_MAX_TOKENS, 4000), 256, 16000),
    timeoutMs: clamp(pos(env.ACADEMY_LLM_TIMEOUT_MS, 45000), 2000, 55000), retries: quota ? 0 : clamp(pos(env.ACADEMY_LLM_RETRIES, 1), 0, 3) };
}
// why the adapter cannot answer, or null when it is switched on
function unavailable(C) {
  if (!C.key) return 'no language-model key configured';
  if (!C.url || !C.model) return 'the language-model endpoint or model name is not configured';
  if (!/^https:\/\//i.test(C.url)) return 'the language-model endpoint must be an https address';
  if (!C.enabled) return 'no approved hosted language model is configured; no provider request was sent';
  return null;
}
// the label shown beside an answer: the injected one (the local fake), else the configured one
const providerOf = (C, d) => (d && typeof d.provider === 'string' && d.provider ? d.provider : C.provider);

// ---- the cost ledger ----------------------------------------------------------------------------------------------------
const bucket = () => ({ usd: 0, requests: 0, tokensIn: 0, tokensOut: 0, cacheHits: 0, skipped: 0, errors: 0, retries: 0, unconfirmed: 0 });
const emptyLedger = () => ({ v: 1, days: {}, months: {}, total: bucket(), updatedAt: null });
function ledgerOf(L) { const o = L && typeof L === 'object' && !Array.isArray(L) ? L : emptyLedger(); o.days = o.days || {}; o.months = o.months || {}; o.total = { ...bucket(), ...(o.total || {}) }; return o; }
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
// add to today's, this month's and the lifetime bucket
function bump(L, now, d) {
  const day = dayOf(now), mon = day.slice(0, 7);
  for (const b of [(L.days[day] = { ...bucket(), ...(L.days[day] || {}) }), (L.months[mon] = { ...bucket(), ...(L.months[mon] || {}) }), L.total])
    for (const k of Object.keys(d)) b[k] = k === 'usd' ? Math.max(0, r6((b[k] || 0) + d[k])) : Math.max(0, (b[k] || 0) + d[k]);
  L.updatedAt = new Date(now).toISOString(); return L;
}
// which limit (if any) a call of this estimated cost would break: the kill switch and the lifetime stop, the day, the month, the calls a day
function over(L, C, now, est) {
  const day = dayOf(now), d = L.days[day] || bucket(), m = L.months[day.slice(0, 7)] || bucket();
  if (C.stop || L.total.usd + est > C.hard + 1e-12) return 'hard-stop';
  if (d.usd + est > C.daily + 1e-12) return 'day';
  if (m.usd + est > C.monthly + 1e-12) return 'month';
  if (C.maxCallsDay != null && (d.requests || 0) + 1 > C.maxCallsDay) return 'calls';
  return null;
}
// the estimated cost of one call before it is made: the prompt at the input price, the whole output cap at the output price
function estimate(C, system, prompt, maxOut) { const tokensIn = estimateTokens(system) + estimateTokens(prompt); return { tokensIn, maxTokensOut: maxOut, usd: r6((tokensIn * C.inPrice + maxOut * C.outPrice) / 1e6) }; }
// the ledger and budgets as the page shows them (GET ?get=cost)
async function status(d = {}) {
  const env = d.env || process.env, C = config(env), now = d.now ? d.now() : Date.now(), L = ledgerOf(await d.store.get(COST_KEY, emptyLedger())), day = dayOf(now), mon = day.slice(0, 7);
  const today = { ...bucket(), ...(L.days[day] || {}) }, month = { ...bucket(), ...(L.months[mon] || {}) }, off = unavailable(C);
  return { enabled: !off, reason: off, provider: off ? null : providerOf(C, d), fake: !off && providerOf(C, d) === FAKE_PROVIDER, format: off ? null : C.format,
    budgets: { dailyUsd: C.daily, monthlyUsd: C.monthly, hardUsd: C.hard, stop: C.stop }, calls: { maxPerDay: C.maxCallsDay, today: today.requests || 0, leftToday: Math.max(0, C.maxCallsDay - (today.requests || 0)) },
    prices: { usdPerMTokIn: C.inPrice, usdPerMTokOut: C.outPrice, usdPerMTokCacheRead: C.cacheReadPrice, usdPerMTokCacheWrite: C.cacheWritePrice, maxTokens: C.maxOut, analystMaxTokens: C.analystMaxOut },
    today, month, total: L.total, remaining: { dayUsd: Math.max(0, r6(C.daily - today.usd)), monthUsd: Math.max(0, r6(C.monthly - month.usd)), hardUsd: Math.max(0, r6(C.hard - L.total.usd)) },
    days: L.days, months: L.months, updatedAt: L.updatedAt };
}

// ---- the request and the answer, per wire format ---------------------------------------------------------------------------
// q = { system, prompt, maxOut, schema?, schemaName? }
function request(C, q, legacyPrompt, legacyMaxOut) {
  if (typeof q === 'string' || q == null) q = { system: q || '', prompt: legacyPrompt, maxOut: legacyMaxOut };   // request(C, system, prompt, maxOut): the older call shape
  const headers = { 'Content-Type': 'application/json', ...(C.quota?{}:C.extra) };
  headers[C.quota?'Authorization':C.authHeader] = (C.quota||/^authorization$/i.test(C.authHeader)) ? `Bearer ${C.key}` : C.key;
  if (C.apiVersion && !Object.keys(headers).some((h) => h.toLowerCase() === VERSION_HEADER)) headers[VERSION_HEADER] = C.apiVersion;
  const more = { ...(C.quota?{}:C.body || {}) }; for (const k of RESERVED_BODY) delete more[k];
  if (new URL(C.url).hostname==='openrouter.ai') more.provider={...(isObj(more.provider)?more.provider:{}),allow_fallbacks:false};
  if (C.quota) more.provider={allow_fallbacks:false, data_collection:'deny', zdr:true, max_price:{prompt:0,completion:0,request:0,image:0}};
  let body;
  if (C.format === 'messages') {
    // cacheSystem: the fixed system text as one block marked for the provider's prompt cache (a repeated call reads it from the
    // cache; a text under the provider's minimum cacheable length is simply not cached)
    const sys = q.system ? (q.cacheSystem ? [{ type: 'text', text: q.system, cache_control: { type: 'ephemeral' } }] : q.system) : null;
    body = { ...more, model: C.model, max_tokens: q.maxOut, ...(sys ? { system: sys } : {}), messages: [{ role: 'user', content: q.prompt }] };
    if (q.schema && C.jsonSchema) body.output_config = { ...(isObj(more.output_config) ? more.output_config : {}), format: { type: 'json_schema', schema: q.schema } };
    if (q.stream) body.stream = true;   // only the adapter's own stream() sets it (ACADEMY_LLM_BODY can never switch it on)
  } else {
    body = { ...more, model: C.model, [C.tokensField || 'max_tokens']: q.maxOut, messages: [...(q.system ? [{ role: C.systemRole || 'system', content: q.system }] : []), { role: 'user', content: q.prompt }] };
    if (q.schema && C.jsonSchema) body.response_format = { type: 'json_schema', json_schema: { name: q.schemaName || 'answer', strict: true, schema: q.schema } };
  }
  return { headers, body: JSON.stringify(body) };
}
// The answer text, why the model stopped and the token usage, out of either response shape.
//   stop: 'end' (a finished answer) | 'length' (cut off at the output cap) | 'refusal' (the provider or the model declined) | 'other' | null (not said)
//   tokensIn counts every input token billed; cacheRead / cacheWrite are the parts of it the provider prices differently.
function parse(j) {
  let text = '', raw = null, refusal = null;
  if (j && Array.isArray(j.choices) && j.choices[0]) {
    const c = j.choices[0], m = c.message || {}; raw = c.finish_reason == null ? null : String(c.finish_reason);
    text = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('') : typeof c.text === 'string' ? c.text : '';
    if (typeof m.refusal === 'string' && m.refusal) refusal = m.refusal;
  } else if (j && Array.isArray(j.content)) {
    text = j.content.map((p) => (p && p.type === 'text' && typeof p.text === 'string' ? p.text : '')).join(''); raw = j.stop_reason == null ? null : String(j.stop_reason);
    if (raw === 'refusal') refusal = (j.stop_details && (j.stop_details.explanation || j.stop_details.category)) || 'refusal';
  } else if (j && typeof j.output_text === 'string') text = j.output_text;
  const u = (j && j.usage) || {}, n = (v) => { const x = Number(v); return v != null && Number.isFinite(x) && x >= 0 ? x : null; };
  let tin = null, cacheRead = 0, cacheWrite = 0;
  if (u.input_tokens != null) { cacheRead = n(u.cache_read_input_tokens) || 0; cacheWrite = n(u.cache_creation_input_tokens) || 0; const base = n(u.input_tokens); tin = base == null ? null : base + cacheRead + cacheWrite; }   // reported beside input_tokens, not inside it
  else if (u.prompt_tokens != null) { tin = n(u.prompt_tokens); cacheRead = Math.min(tin || 0, n(u.prompt_tokens_details && u.prompt_tokens_details.cached_tokens) || 0); }   // reported inside prompt_tokens
  const tout = n(u.output_tokens != null ? u.output_tokens : u.completion_tokens);   // reasoning tokens are part of both counts
  const stop = refusal ? 'refusal' : raw == null ? null : ['end_turn', 'stop', 'stop_sequence'].includes(raw) ? 'end' : ['max_tokens', 'length', 'model_context_window_exceeded'].includes(raw) ? 'length' : ['refusal', 'content_filter'].includes(raw) ? 'refusal' : 'other';
  return { text: String(text || '').trim().slice(0, TEXT_MAX), tokensIn: tin, tokensOut: tout, cacheRead, cacheWrite, stop, stopRaw: raw, refusal: refusal ? String(refusal).slice(0, 300) : null, model: j && typeof j.model === 'string' ? j.model.slice(0, 120) : null };
}
const costOf = (C, u) => r6(((u.tokensIn - u.cacheRead - u.cacheWrite) * C.inPrice + u.cacheRead * C.cacheReadPrice + u.cacheWrite * C.cacheWritePrice + u.tokensOut * C.outPrice) / 1e6);
// an error body in either shape: { error: { type, message, code } } (also { type: 'error', error: {…} }) -> { type, message }
function errorOf(j) { const e = j && isObj(j.error) ? j.error : null; return e ? { type: typeof e.type === 'string' ? e.type : typeof e.code === 'string' ? e.code : null, message: typeof e.message === 'string' ? e.message : null } : { type: null, message: j && typeof j.error === 'string' ? j.error : null }; }
const header = (r, name) => { try { return r && r.headers && typeof r.headers.get === 'function' ? r.headers.get(name) : null; } catch (e) { return null; } };

// ---- streaming ('messages' format) ------------------------------------------------------------------------------------------
// The provider answers with server-sent events. Only text reaches the caller: a text_delta is handed to onText as it arrives;
// thinking / signature deltas (a model that reasons first) are ignored. message_start carries the input usage and the model,
// message_delta the stop reason and the output usage (cumulative), an `error` event a failure in the middle of the answer.
function sseApply(acc, ev, emit) {
  let j; try { j = JSON.parse(ev.data); } catch (e) { return; }
  const type = (j && j.type) || ev.event, n = (v) => { const x = Number(v); return v != null && Number.isFinite(x) && x >= 0 ? x : null; };
  if (type === 'message_start' && isObj(j.message)) {
    const m = j.message, u = m.usage || {}; if (typeof m.model === 'string') acc.model = m.model.slice(0, 120);
    if (n(u.input_tokens) != null) acc.tokensIn = n(u.input_tokens); acc.cacheRead = n(u.cache_read_input_tokens) || acc.cacheRead; acc.cacheWrite = n(u.cache_creation_input_tokens) || acc.cacheWrite;
    if (n(u.output_tokens) != null) acc.tokensOut = n(u.output_tokens);
  } else if (type === 'content_block_start' && isObj(j.content_block)) {
    if (j.content_block.type === 'text' && typeof j.content_block.text === 'string' && j.content_block.text) emit(j.content_block.text);
  } else if (type === 'content_block_delta' && isObj(j.delta)) {
    if (j.delta.type === 'text_delta' && typeof j.delta.text === 'string') emit(j.delta.text);   // thinking_delta, signature_delta: not text
  } else if (type === 'message_delta') {
    const dl = j.delta || {}, u = j.usage || {}; if (dl.stop_reason != null) acc.stopRaw = String(dl.stop_reason); if (isObj(dl.stop_details)) acc.stopDetails = dl.stop_details;
    if (n(u.output_tokens) != null) acc.tokensOut = n(u.output_tokens); if (n(u.input_tokens) != null) acc.tokensIn = n(u.input_tokens);
    if (n(u.cache_read_input_tokens) != null) acc.cacheRead = n(u.cache_read_input_tokens); if (n(u.cache_creation_input_tokens) != null) acc.cacheWrite = n(u.cache_creation_input_tokens);
  } else if (type === 'error') { const e = errorOf(j); acc.error = { type: e.type || 'stream_error', message: e.message }; }
}
// a whole SSE text (or the events of one chunk) -> [{ event, data }]; `rest` = an unfinished event at the end
function sseSplit(text) {
  const parts = String(text).split(/\r?\n\r?\n/), rest = parts.pop(), out = [];
  for (const p of parts) { let event = '', data = []; for (const line of p.split(/\r?\n/)) { if (line.startsWith('event:')) event = line.slice(6).trim(); else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, '')); } if (data.length) out.push({ event, data: data.join('\n') }); }
  return { events: out, rest };
}
// the parts of a response body: a web ReadableStream, an async iterable, or a whole string
async function* chunksOf(body) {
  if (body == null) return;
  if (typeof body === 'string' || body instanceof Uint8Array) { yield body; return; }
  if (typeof body.getReader === 'function') { const rd = body.getReader(); try { for (;;) { const { done, value } = await rd.read(); if (done) return; yield value; } } finally { try { rd.releaseLock(); } catch (e) { /* already released */ } } }
  if (body[Symbol.asyncIterator]) { for await (const c of body) yield c; }
}
// read the stream of one successful response -> { ok: true, j, first, total } | { ok: false, midStream, billed: true, timeout, type, message, partial, j }
async function readStream(r, sink, t0) {
  const acc = { text: '', tokensIn: null, cacheRead: 0, cacheWrite: 0, tokensOut: null, stopRaw: null, stopDetails: null, model: null, error: null };
  const dec = new TextDecoder(); let buf = '', first = null;
  const emit = (t) => { if (!t || acc.text.length >= TEXT_MAX) return; if (first == null) first = Date.now() - t0; const add = t.slice(0, TEXT_MAX - acc.text.length); acc.text += add; try { sink(add); } catch (e) { /* the caller's display is not the stream */ } };
  const j = () => ({ model: acc.model, stop_reason: acc.stopRaw, ...(acc.stopDetails ? { stop_details: acc.stopDetails } : {}), content: [{ type: 'text', text: acc.text }],
    usage: { ...(acc.tokensIn != null ? { input_tokens: acc.tokensIn, cache_read_input_tokens: acc.cacheRead, cache_creation_input_tokens: acc.cacheWrite } : {}), ...(acc.tokensOut != null ? { output_tokens: acc.tokensOut } : {}) } });
  try {
    for await (const c of chunksOf(r.body)) {
      buf += typeof c === 'string' ? c : dec.decode(c, { stream: true });
      const { events, rest } = sseSplit(buf); buf = rest;
      for (const ev of events) { sseApply(acc, ev, emit); if (acc.error) break; }
      if (acc.error) break;
    }
    if (!acc.error && buf.trim()) for (const ev of sseSplit(buf + '\n\n').events) sseApply(acc, ev, emit);
  } catch (e) {
    const timeout = !!e && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { ok: false, midStream: true, billed: true, timeout, status: 200, type: timeout ? 'timeout' : 'stream_broken', message: null, retryAfterS: null, partial: acc.text, first, total: Date.now() - t0, j: j() };
  }
  if (acc.error) return { ok: false, midStream: true, billed: true, timeout: false, status: 200, type: acc.error.type, message: acc.error.message, retryAfterS: null, partial: acc.text, first, total: Date.now() - t0, j: j() };
  return { ok: true, j: j(), first, total: Date.now() - t0 };
}

// One call with a bounded retry. A 408 / 429 / 5xx / 529 answer or a failed connection is tried again (C.retries times, inside
// the one time limit), waiting for Retry-After when the provider names a short one. A retry reserves nothing more: the first
// reservation stands for the whole call. -> { ok, j, attempts } | { ok: false, status, type, message, retryAfterS, billed, timeout, attempts }
async function send(C, rq, d, sink) {
  const F = d.fetch || fetch, sleep = d.sleep || ((ms) => new Promise((r) => setTimeout(r, ms))), t0 = Date.now(), left = () => C.timeoutMs - (Date.now() - t0);
  let last = { ok: false, status: 0, type: null, message: null, retryAfterS: null, billed: false, timeout: false }, attempts = 0;
  for (let n = 0; n <= C.retries; n++) {
    if (left() < 500) break;
    attempts++;
    let r;
    try { r = await F(C.url, { method: 'POST', redirect: 'manual', headers: rq.headers, body: rq.body, signal: AbortSignal.timeout(Math.max(500, left())) }); }
    catch (e) {
      const timeout = !!e && (e.name === 'TimeoutError' || e.name === 'AbortError');
      last = { ok: false, status: 0, type: timeout ? 'timeout' : 'network', phase:'headers', message: null, retryAfterS: null, billed: timeout, timeout };   // a request that timed out was sent: it may be billed
      if (timeout) break;
      if (n < C.retries) await sleep(Math.min(RETRY_WAIT_MS * 2 ** n, Math.max(0, left() - 500)));
      continue;
    }
    if (r && r.ok && sink) return { ...(await readStream(r, sink, t0)), attempts, requestId: header(r, 'request-id') || header(r, 'x-request-id') };
    if (r && r.ok) { try { return { ok: true, j: await r.json(), attempts, requestId: header(r, 'request-id') || header(r, 'x-request-id') }; } catch (e) { const timeout = e?.name === 'TimeoutError' || e?.name === 'AbortError'; return { ok: false, status: r.status || 200, type: timeout ? 'timeout' : 'unreadable', phase:'body', message: null, retryAfterS: null, billed: true, timeout, attempts }; } }
    let j = null; try { j = r && typeof r.json === 'function' ? await r.json() : null; } catch (e) { j = null; }
    const status = (r && r.status) || 0, ra = parseFloat(header(r, 'retry-after'));
    // Only the explicitly no-charge OpenRouter route classifies its 429s.
    // Translate documented wire values into fixed enums; never propagate the
    // vendor's message, metadata, provider identifiers, or remedy hint.
    const quota429 = C.quota === true && status === 429 && C.url === 'https://openrouter.ai/api/v1/chat/completions';
    const source = quota429 ? j?.error?.metadata?.limit_source : null;
    const quotaRateLimit = source === 'upstream_provider_shared_pool' ? 'upstream-capacity'
      : source === 'openrouter_free_tier_per_minute' ? 'free-per-minute' : null;
    const err = quota429 ? { type: null, message: null } : errorOf(j);
    last = { ok: false, status, type: err.type, message: err.message, retryAfterS: Number.isFinite(ra) && ra >= 0 ? ra : null, billed: false, timeout: false, requestId: quota429 ? null : header(r, 'request-id') || header(r, 'x-request-id') || (j && typeof j.request_id === 'string' ? j.request_id : null), quotaRateLimit };
    if (!RETRY_STATUS.includes(status) || n >= C.retries) break;
    if (last.retryAfterS != null && last.retryAfterS > RETRY_AFTER_MAX_S) break;   // a long wait is the owner's call, not a silent one
    const wait = last.retryAfterS != null ? last.retryAfterS * 1000 : RETRY_WAIT_MS * 2 ** n;
    if (wait > left() - 500) break;
    await sleep(wait);
  }
  return { ...last, attempts };
}

// complete({ system, prompt, maxTokens, cap?: 'analyst', long?, schema?, schemaName?, fresh? }, { env, store, fetch, now, sleep, provider }) ->
//   { available: false, reason }                                     the adapter is off (no key / endpoint): no call, no ledger write
//   { available: true, skipped: 'budget', scope: 'day'|'month'|'hard-stop'|'calls' }   over a limit: no call
//   { available: true, skipped: 'too-long' | 'empty' }               nothing sent
//   { available: true, error, status?, errorType?, detail?, retryAfterS?, attempts }   the call failed (not billed: the reservation is given back;
//                                                                    timed out or unreadable: the estimate stays, costUsd says so)
//   { available: true, text, stop, cached, deduped?, usage: { tokensIn, tokensOut, estimated }, costUsd, provider, model }
//   fresh skips cache reads; noCache skips cache reads, writes, and in-flight sharing.
//   acceptReply(text, stop) optionally validates both cached and new answers before reuse.
async function complete(req, d = {}) {
  const P = prep(req, d); if (P.early) return P.early;
  const { C, q } = P;
  if (q.noCache) return run(C, q, d);
  if (INFLIGHT.has(q.h)) return INFLIGHT.get(q.h).then((r) => (r && r.text != null ? { ...r, deduped: true } : r));
  const p = run(C, q, d).finally(() => INFLIGHT.delete(q.h));
  INFLIGHT.set(q.h, p); return p;
}
// the checks every call makes before anything is reserved or sent -> { early } (an answer without a call) | { C, q }
function prep(req, d) {
  const env = d.env || process.env, C = config(env), why = unavailable(C);
  if (why) return { early: { available: false, reason: why } };
  if (C.quota && typeof d.reserve!=='function') return { early: { available:true, error:'Shared AI credit guard unavailable.', status:503, guardUnavailable:true } };
  if (!d.store) throw new Error('the adapter needs the store for its cost ledger');
  const system = String((req && req.system) || ''), prompt = String((req && req.prompt) || '').trim();
  if (!prompt) return { early: { available: true, skipped: 'empty' } };
  const limit = req && req.long ? PROMPT_MAX_LONG : PROMPT_MAX;
  if (system.length + prompt.length > limit) return { early: { available: true, skipped: 'too-long', limitChars: limit } };
  const top = req && req.cap === 'analyst' ? C.analystMaxOut : req && req.cap === 'feature' ? OUT_CEILING : C.maxOut, maxOut = Math.max(16, Math.min(top, Math.round(pos(req && req.maxTokens, top))));
  const schema = req && isObj(req.schema) ? req.schema : null;
  const h = crypto.createHash('sha256').update(JSON.stringify([C.quota?'hosted-quota-v1':'paid-only-v1', C.url, C.model, C.format, system, prompt, maxOut, schema && C.jsonSchema ? 1 : 0,...(req?.cacheScope?[req.cacheScope]:[])])).digest('hex').slice(0, 40);
  return { C, q: { system, prompt, maxOut, h, schema, schemaName: req && req.schemaName, fresh: !!(req && req.fresh), noCache: C.quota || !!(req && req.noCache), acceptReply: req && typeof req.acceptReply === 'function' ? req.acceptReply : null, cacheSystem: !!(req && req.cacheSystem) } };
}
// stream(req, d, onText): the same call as complete(), with the answer's text handed to onText(piece) as the provider writes it
// ('messages' format; the 'chat' format makes one ordinary call and hands the whole text over at once). Same budget reservation,
// ledger correction, cache and answer shape as complete(), plus ms: { first, total } (milliseconds to the first text and to the
// end). A stream that breaks off or times out in the middle may have been billed: its estimate stays in the ledger (unconfirmed)
// and the answer is an error with the text received so far in `partial` (never cached, never shown as an answer).
// A stream is never shared with another caller in flight (each caller has its own display).
async function stream(req, d = {}, onText) {
  const t0 = Date.now(), sink = typeof onText === 'function' ? onText : () => {};
  const P = prep(req, d); if (P.early) return P.early;
  const { C, q } = P;
  if (C.format !== 'messages') { const r = await run(C, q, d); if (r && r.text) { try { sink(r.text); } catch (e) { /* display only */ } } return r && r.available ? { ...r, ms: { first: r.text ? Date.now() - t0 : null, total: Date.now() - t0 } } : r; }
  return run(C, { ...q, stream: true }, d, sink, t0);
}
async function run(C, q, d, sink, t00) {
  const t0 = t00 || Date.now(), msOf = (o) => (sink ? { ms: { first: o && o.first != null ? o.first : null, total: Date.now() - t0 } } : {});
  const store = d.store, clock = d.now || Date.now, provider = providerOf(C, d);
  const clean = (s) => (s == null ? null : String(s).split(C.key).join('[key removed]').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300));
  const cacheable = (text, stop) => {
    if (q.noCache || (stop && stop !== 'end')) return false;
    try { return !q.acceptReply || q.acceptReply(text, stop) === true; } catch { return false; }
  };
  if (!q.fresh && !q.noCache) {
    const cache = await store.get(CACHE_KEY, { v: 1, rows: [] }), hit = cache && Array.isArray(cache.rows) ? cache.rows.find((r) => r && r.h === q.h && cacheable(r.text, r.stop)) : null;
    if (hit) { await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), clock(), { cacheHits: 1 })); if (sink) { try { sink(hit.text); } catch (e) { /* display only */ } } return { available: true, text: hit.text, stop: hit.stop || null, cached: true, usage: hit.usage || null, costUsd: 0, provider: hit.provider || provider, model: hit.model || null, ...msOf({ first: Date.now() - t0 }) }; }
  }
  const E = estimate(C, q.system, q.prompt, q.maxOut), estIn = E.tokensIn, est = E.usd;
  let scope = null;
  const reservationAt = clock();
  await store.update(COST_KEY, emptyLedger(), (raw) => { const L = ledgerOf(raw), now = reservationAt; scope = over(L, C, now, est); return scope ? bump(L, now, { skipped: 1 }) : bump(L, now, { usd: est, requests: 1 }); });
  if (scope) return { available: true, skipped: 'budget', scope, estimateUsd: est };
  if (d.reserve) {
    let extra;
    try { extra = await d.reserve(E); } catch { /* no reservation, no provider call */ }
    if (extra?.state !== 'reserved') {
      await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), reservationAt, { usd: -est, requests: -1, skipped: 1 }));
      return extra?.state === 'limit' ? { available: true, skipped: 'budget', scope: 'credit-fence' }
        : { available: true, error: 'Shared AI credit guard unavailable.', status: 503, guardUnavailable: true };
    }
  }
  const out0 = await send(C, request(C, q), d, sink);
  if (!out0.ok && out0.midStream) {   // the answer started and broke off (or timed out): it may be billed, the estimate stays
    await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), reservationAt, { errors: 1, unconfirmed: 1, ...(out0.attempts > 1 ? { retries: out0.attempts - 1 } : {}) }));
    return { available: true, status: 200, error: out0.timeout ? 'the language-model call timed out in the middle of the answer' : 'the language-model answer broke off', ...(out0.type ? { errorType: clean(out0.type) } : {}), ...(out0.message ? { detail: clean(out0.message) } : {}),
      partial: String(out0.partial || '').slice(0, TEXT_MAX), attempts: out0.attempts, provider, costUsd: est, costEstimated: true, ...msOf(out0) };
  }
  if (!out0.ok) {
    const more = { ...(out0.attempts > 1 ? { retries: out0.attempts - 1 } : {}) };
    const base = { available: true, status: out0.status, ...(out0.quotaRateLimit ? {quotaRateLimit:out0.quotaRateLimit} : {}), ...(out0.phase ? { transportPhase:out0.phase } : {}), ...(out0.type ? { errorType: clean(out0.type) } : {}), ...(out0.message ? { detail: clean(out0.message) } : {}), ...(out0.retryAfterS != null ? { retryAfterS: out0.retryAfterS } : {}), ...(out0.requestId ? { requestId: clean(out0.requestId) } : {}), attempts: out0.attempts, provider };   // requestId: the provider's own id of the failed request, for its support
    if (out0.billed) {   // sent, and its cost is not known: the estimate stays in the ledger rather than under-counting
      await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), reservationAt, { errors: 1, unconfirmed: 1, ...more }));
      return { ...base, error: out0.timeout ? 'the language-model call timed out' : 'the language model returned an answer that could not be read', costUsd: est, costEstimated: true, ...msOf(null) };
    }
    await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), reservationAt, { usd: -est, requests: -1, errors: 1, ...more }));
    return { ...base, error: 'the language-model call failed', ...msOf(null) };
  }
  const out = parse(out0.j);
  // the call was made: charge what the provider reports, or the estimate when it reports nothing
  const tokensIn = out.tokensIn != null ? out.tokensIn : estIn, tokensOut = out.tokensOut != null ? out.tokensOut : estimateTokens(out.text), estimated = out.tokensIn == null || out.tokensOut == null;
  const cost = costOf(C, { tokensIn, tokensOut, cacheRead: out.tokensIn != null ? out.cacheRead : 0, cacheWrite: out.tokensIn != null ? out.cacheWrite : 0 });
  await store.update(COST_KEY, emptyLedger(), (L) => bump(ledgerOf(L), reservationAt, { usd: cost - est, tokensIn, tokensOut, ...(out.text ? {} : { errors: 1 }), ...(out0.attempts > 1 ? { retries: out0.attempts - 1 } : {}) }));
  const usage = { tokensIn, tokensOut, estimated, ...(out.cacheRead ? { cacheRead: out.cacheRead } : {}), ...(out.cacheWrite ? { cacheWrite: out.cacheWrite } : {}) };
  if (!out.text) return { available: true, error: out.stop === 'refusal' ? 'the provider declined to answer' : out.stop === 'length' ? 'the answer was cut off at the output cap before any text' : 'the language model returned no text', status: 200, stop: out.stop, ...(out.refusal ? { detail: clean(out.refusal) } : {}), usage, costUsd: cost, provider, model: out.model, ...msOf(out0) };
  if (cacheable(out.text, out.stop)) await store.update(CACHE_KEY, { v: 1, rows: [] }, (c) => { const rows = (c && Array.isArray(c.rows) ? c.rows : []).filter((r) => r && r.h !== q.h).concat({ h: q.h, at: new Date(clock()).toISOString(), text: out.text, usage, stop: out.stop, provider, model: out.model }); return { v: 1, rows: rows.slice(-CACHE_MAX) }; });
  return { available: true, text: out.text, stop: out.stop, cached: false, usage, costUsd: cost, provider, model: out.model, ...(out0.attempts > 1 ? { attempts: out0.attempts } : {}), ...msOf(out0) };
}

// A feature caller's view of an answer cut at the output cap: it is billed and not usable, so it becomes an error that names the
// variable to raise (the caller then stores it as refused, never pays for it twice). Any other answer is returned as it is.
function cutAtCap(ans, capVar) {
  if (!ans || ans.stop !== 'length' || ans.error) return ans;
  return { ...ans, text: undefined, cut: true, error: `the answer was cut off at the output cap (${capVar}): raise it, or lower the reasoning effort in ACADEMY_LLM_BODY` };
}
// a feature's output cap from its own variable (default d, 256 to OUT_CEILING)
const featureCap = (v, d) => clamp(pos(v, d), 256, OUT_CEILING);

module.exports = { OUT_CEILING, cutAtCap, featureCap, config, unavailable, providerOf, estimateTokens, estimate, complete, stream, status, emptyLedger, COST_KEY, CACHE_KEY, API_VERSION, VERSION_HEADER, FAKE_PROVIDER, PROMPT_MAX, PROMPT_MAX_LONG, _inflight: INFLIGHT, _t: { parse, request, over, bump, ledgerOf, send, errorOf, costOf, sseSplit, sseApply, readStream } };
