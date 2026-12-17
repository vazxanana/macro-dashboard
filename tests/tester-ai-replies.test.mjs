// What the AI strategy maker, the AI code assistant and the Pine engine do with realistic model replies (17 Dec 2026).
// Case by case, with no network and no provider. A case marked KNOWN GAP is still refused although a reader would expect it to be
// accepted: a later change that fixes it must flip that one expectation here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../api/_tester-draft.js');
const C = require('../api/_tester-code.js');
const PINE = require('../assets/ms-script.js');

const J = (o) => JSON.stringify(o);
const spec = (o = {}) => ({ rule: 'cross', p: { fast: 90, slow: 200 }, side: 'both', stopK: 1.5, targetR: 3, riskPct: 0.25, maxBars: 50, ...o });
const env = { TESTER_AI: 'on', TESTER_AI_PROVIDER: 'gemini', TESTER_GEMINI_API_KEY: 'k', TESTER_GEMINI_MODEL: 'm', TESTER_AI_DAILY_USD: '0.1', TESTER_AI_MONTHLY_USD: '1', TESTER_AI_MAX_CALLS_DAY: '50' };
const reply = async (fn, ...args) => { let out; const res = { status(c) { this.c = c; return this; }, json(b) { out = { status: this.c, body: b }; return this; } }; await fn(...args, res); return out; };
async function draft(text, e = env) {
  let called = false, out; const res = { status(c) { this.c = c; return this; }, json(b) { out = { status: this.c, body: b }; return this; } };
  await D.draft('2 ema cross 200 and 90', e, res, { complete: async () => { called = true; return { text, available: true }; }, draftStore: {} });
  return { ...out, called };
}
async function code(text, body = {}) {
  let out; const res = { status(c) { this.c = c; return this; }, json(b) { out = { status: this.c, body: b }; return this; } };
  await C.code({ operation: 'generate', language: 'pine', kind: 'strategy', prompt: 'EMA 90 200 cross strategy', ...body }, env, res, { complete: async () => ({ text, available: true }), draftStore: {}, store: {} });
  return out;
}
const R = require('../api/_tester-reply.js');
const RULE = 'Unsupported or invalid rule. Your setup is unchanged.';

test('draft maker: replies that are bare JSON are accepted', async () => {
  for (const text of [J(spec()), JSON.stringify(spec(), null, 2), J({ rule: 'rsi', p: { n: 14, lo: 30, hi: 70 }, side: 'both', stopK: 1.5, targetR: 2, riskPct: 0.25, maxBars: 50 })]) assert.equal((await draft(text)).status, 200);
});
test('draft maker: a reply wrapped in a code fence or a sentence is accepted', async () => {
  const wrapped = { 'code fence': '```json\n' + J(spec()) + '\n```', 'fence without a language': '```\n' + J(spec()) + '\n```', 'sentence before': 'Here is the draft:\n' + J(spec()), 'sentence after': J(spec()) + '\nLet me know.', 'sentence and fence': 'Sure!\n```json\n' + J(spec()) + '\n```\nDone.' };
  for (const [k, text] of Object.entries(wrapped)) { const r = await draft(text); assert.equal(r.status, 200, k); assert.deepEqual(r.body.draft.p, { fast: 90, slow: 200 }, k); }
});
test('draft maker: nothing is repaired, and each unreadable reply says why', async () => {
  const unreadable = { 'trailing comma': [J(spec()).replace(/\}$/, ',}'), R.WHY.not_json], 'single quotes': [J(spec()).replace(/"/g, "'"), R.WHY.not_json], 'no JSON at all': ['I could not make that rule.', R.WHY.not_json], empty: ['', R.WHY.empty], 'two objects': [J(spec()) + J(spec()), R.WHY.several] };
  for (const [k, [text, why]] of Object.entries(unreadable)) { const r = await draft(text); assert.equal(r.status, 422, k); assert.equal(r.body.error, why, k); }
});
test('draft maker: a reply that parses but breaks the rules is refused with the rule message', async () => {
  const bad = { 'extra key': J({ ...spec(), note: 'ok' }), 'missing key': J((({ maxBars, ...r }) => r)(spec())), 'number as text': J(spec({ stopK: '1.5' })), 'out of range': J(spec({ p: { fast: 500, slow: 900 } })), 'unsupported rule': J(spec({ rule: 'bollinger' })) };
  for (const [k, text] of Object.entries(bad)) { const r = await draft(text); assert.equal(r.status, 422, k); assert.equal(r.body.error, RULE, k); }
});
test('draft maker: two averages written the wrong way round are put in order, and the draft says so', async () => {
  const r = await draft(J(spec({ p: { fast: 200, slow: 90 } })));
  assert.equal(r.status, 200); assert.deepEqual(r.body.draft.p, { fast: 90, slow: 200 }); assert.match(r.body.note, /put in order/);
  const same = await draft(J(spec())); assert.equal(same.body.note, undefined);
});
test('draft maker: a clarifying question is marked as a question, not as a failure of the reply', async () => {
  const r = await draft(J({ question: 'Which market?' })); assert.equal(r.status, 422); assert.equal(r.body.error, 'Which market?'); assert.equal(r.body.kind, 'question');
});
test('draft maker: a small daily cap at the default prices says what to change; free prices still work', async () => {
  const small = { ...env, TESTER_AI_DAILY_USD: '0.01' };
  const a = await draft(J(spec()), small); assert.equal(a.status, 429); assert.equal(a.body.error, R.CEILING); assert.equal(a.called, false);
  const free = { ...small, TESTER_GEMINI_USD_PER_MTOK_IN: '0', TESTER_GEMINI_USD_PER_MTOK_OUT: '0' };
  const b = await draft(J(spec()), free); assert.equal(b.status, 200); assert.equal(b.called, true);
});

test('code assistant: a fenced or sentence-wrapped reply is accepted', async () => {
  const ok = J({ code: '//@version=5\nstrategy("x")\n', explanation: 'EMA cross' });
  for (const text of [ok, '```json\n' + ok + '\n```', 'Sure:\n' + ok]) assert.equal((await code(text)).status, 200);
});
test('code assistant: each refusal names the check that failed', async () => {
  const refused = {
    'extra field': [J({ code: 'a', explanation: 'b', language: 'pine' }), /exactly a code field and an explanation field/], 'missing explanation': [J({ code: 'a' }), /exactly a code field and an explanation field/],
    'code not text': [J({ code: ['a'], explanation: 'b' }), /had no code/], 'explanation over 4000': [J({ code: 'a', explanation: 'x'.repeat(4001) }), /explanation was too long/],
    'code over 20000': [J({ code: 'x'.repeat(20001), explanation: 'b' }), /code was too long/], 'plain Pine without JSON': ['//@version=5\nstrategy("x")\nplot(close)', new RegExp(R.WHY.not_json)], empty: ['', new RegExp(R.WHY.empty)],
  };
  for (const [k, [text, re]] of Object.entries(refused)) { const r = await code(text); assert.equal(r.status, 422, k); assert.match(r.body.error, re, k); }
});
test('code assistant: a fence or curly quotes inside the code field are removed; review keeps the source exactly', async () => {
  const fenced = J({ code: '```pine\n//@version=5\nindicator(\u201Cx\u201D)\nplot(close)\n```', explanation: 'ok' });
  const r = await code(fenced); assert.equal(r.status, 200); assert.equal(r.body.code, '//@version=5\nindicator("x")\nplot(close)');
  const src = '```odd\nkeep```';
  const v = await code(J({ code: src, explanation: 'unchanged' }), { operation: 'review', source: src, shareSource: true }); assert.equal(v.status, 200); assert.equal(v.body.code, src);
});

const bars = Array.from({ length: 600 }, (_, i) => { const c = 100 + Math.sin(i / 15) * 8 + i * 0.01; return { time: 1700000000 + i * 3600, open: c - 0.2, high: c + 0.6, low: c - 0.6, close: c, volume: 1000 }; });
const V5 = '//@version=5\n';
test('Pine engine: the usual strategy and indicator shapes run', () => {
  const ok = {
    'ema cross': V5 + 'strategy("x", overlay=true)\nfast = ta.ema(close, 90)\nslow = ta.ema(close, 200)\nif ta.crossover(fast, slow)\n    strategy.entry("L", strategy.long)\nif ta.crossunder(fast, slow)\n    strategy.entry("S", strategy.short)\nplot(fast)\nplot(slow)',
    inputs: V5 + 'strategy("x")\nlen = input.int(14, "Length")\nr = ta.rsi(close, len)\nif ta.crossover(r, 30)\n    strategy.entry("L", strategy.long)\nplot(r)',
    'exit with stop and limit': V5 + 'strategy("x", overlay=true)\natr = ta.atr(14)\nif ta.crossover(ta.ema(close,20), ta.ema(close,50))\n    strategy.entry("L", strategy.long)\n    strategy.exit("X", "L", stop=close-1.5*atr, limit=close+3*atr)',
    'indicator only': V5 + 'indicator("x", overlay=true)\nplot(ta.ema(close, 20))',
    'var and ternary': V5 + 'strategy("x")\nvar float last = na\nlast := close > open ? close : last\nplot(last)',
    'for loop': V5 + 'indicator("x")\ns = 0.0\nfor i = 0 to 9\n    s += close[i]\nplot(s/10)',
  };
  for (const [k, c] of Object.entries(ok)) assert.doesNotThrow(() => PINE.run('pine', c, bars, {}), k);
});
test('Pine engine: KNOWN GAPS, features models often use are refused with a plain message (the code assistant is now told to avoid them)', () => {
  const refused = {
    array: [V5 + 'indicator("x")\na = array.new_float(0)\narray.push(a, close)\nplot(array.size(a))', /array\.new_float is not supported/],
    'request.security': [V5 + 'indicator("x", overlay=true)\nh = request.security(syminfo.tickerid, "D", close)\nplot(h)', /request\.security is not supported/],
    'labels only': [V5 + 'indicator("x", overlay=true)\nif close > open\n    label.new(bar_index, high, "up")', /draws nothing/],
    'markdown fence in the code': ['```pine\n' + V5 + 'indicator("x")\nplot(close)\n```', /Unexpected character/],
    'smart quotes': [V5 + 'indicator(\u201Cx\u201D)\nplot(close)', /Unexpected character/],
  };
  for (const [k, [c, re]] of Object.entries(refused)) assert.throws(() => PINE.run('pine', c, bars, {}), re, k);
});
