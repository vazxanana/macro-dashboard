// node --test tests/companion-live.test.mjs — the live talk with the pet (assets/companion-live.js, 25 Dec 2026): the pure parts, and what the server counts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), L = require('../assets/companion-live.js'), F = require('../api/_free-ai.js'), T = require('../api/ai-tools.js'), H = require('../api/_hyperion.js');
const run = (ear, list, over) => { const out = []; let t = 0; for (const [rms, ms] of list) for (let i = 0; i < ms / 20; i++, t += 20) { const e = ear.push(rms, over); if (e) out.push([e, t]); } return out; };

test('a sentence starts with a voice and ends after a pause; a breath inside it does not cut it', () => {
  const e = run(L.hearer(), [[0.002, 1000], [0.08, 900], [0.002, 400], [0.07, 700], [0.002, 1200]]);
  assert.deepEqual(e.map((x) => x[0]), ['start', 'end']); assert.ok(e[0][1] >= 1000 && e[0][1] <= 1150); assert.ok(e[1][1] >= 3560 && e[1][1] <= 3660);
});
test('silence, a steady fan and a click are not a voice', () => {
  assert.deepEqual(run(L.hearer(), [[0.001, 3000]]), []); assert.deepEqual(run(L.hearer(), [[0.009, 6000], [0.012, 6000]]), []); assert.deepEqual(run(L.hearer(), [[0.002, 1000], [0.3, 60], [0.002, 1000]]), []);
});
test('while the pet speaks only a clear, lasting voice cuts in', () => {
  assert.deepEqual(run(L.hearer(), [[0.02, 2000]], true), [], 'its own voice in the microphone'); const e = L.hearer(); run(e, [[0.02, 1000]], true); assert.deepEqual(run(e, [[0.12, 400]], true).map((x) => x[0]), ['start']); const s = L.hearer(); assert.deepEqual(run(s, [[0.12, 160], [0.005, 600]], true), [], 'a cough');
});
test('the sentence travels as a plain 16 kHz WAV', () => {
  const f = [Int16Array.from({ length: 320 }, (_, i) => i), new Int16Array(16000).fill(-5)], b = Buffer.from(L.wav(f), 'base64'); assert.equal(b.length, 44 + 16320 * 2); assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWAVE'); assert.equal(b.readUInt32LE(24), 16000); assert.equal(b.readUInt32LE(40), 32640); assert.equal(b.readInt16LE(44 + 2 * 7), 7); assert.equal(b.readInt16LE(44 + 2 * 400), -5);
});
test('figures are read out as a person says them', () => {
  const s = (t) => L.spoken(t).join(' ');
  assert.equal(s('Gold is 3,637.0, up 0.55% on the previous day’s close.'), 'Gold is 3637, up 0.55 percent on the previous day’s close.'); assert.equal(s('Today (UTC): +1.00R on 2 closed trades, 1 won'), 'Today, U T C: plus 1 R on 2 closed trades, 1 won.');
  assert.match(s('Buy Gold at 3,600.0, stop 3,590.5 · −0.50R'), /3600, stop 3590\.5, minus 0\.5 R/); assert.match(s('London: open, closes in 3h 20m'), /3 hours 20 minutes/); assert.match(s('EUR/USD on M15'), /euro dollar on 15 minute/); assert.equal(s('CPI in 1 h'), 'CPI in 1 hour.');
  assert.match(s('Levels:\n• First one\n• Second: 10–12'), /^Levels\. First one\. Second: 10, 12\.$/); assert.doesNotMatch(s('See [the page](https://x.invalid/a) or https://x.invalid'), /http|invalid/); assert.equal(s('Lost 10.50 of 100,000'), 'Lost 10.5 of 100000.'); assert.deepEqual(L.spoken(' \n• '), []);
});
test('a "yeah" is not a question, and an unfinished sentence is waited for', () => {
  for (const t of ['Yeah.', 'Mm-hmm.', 'OK, cool', 'Right, I see.', 'Hmm']) assert.equal(L.nod(t), true, t); for (const t of ['Yes, and silver?', 'Stop', 'What about gold?', '']) assert.equal(L.nod(t), false, t);
  for (const t of ['What is the price of', 'I think gold is,', 'Open the chart and...', 'and what about the']) assert.equal(L.open(t), true, t); for (const t of ['What is the gold price?', 'Open gold.', 'Which one is it for?', 'so', 'How are you']) assert.equal(L.open(t), false, t);
  assert.equal(L.command('Speak a bit slower please'), 'slow'); assert.equal(L.command('Faster!'), 'fast'); assert.equal(L.command('is gold moving faster today'), null);
});
test('a long answer is said in one breath, the rest waits for “go on”', () => {
  const b = L.breath(['One.', 'Two.', 'Three.', 'Four.', 'Five.']); assert.equal(b.now.length, 4); assert.deepEqual(b.rest, ['Five.']); assert.equal(L.breath(['x'.repeat(900), 'y']).now.length, 1); assert.deepEqual(L.breath([]), { now: [], rest: [] });
});
test('the talk is steered by a few plain words, and its own voice is known', () => {
  for (const [t, c] of [['Goodbye.', 'end'], ['Ok, bye bye', 'end'], ['Stop!', 'hush'], ['Saturn, stop please', 'hush'], ['Say that again.', 'again'], ['Go on.', 'more'], ['Thanks, that’s all', 'end'], ['Tchau!', 'end'], ['Where is the stop on my trade?', null], ['more about gold levels', null], ['How do I stop losing?', null], ['', null]]) assert.equal(L.command(t), c, t);
  assert.equal(L.echo('gold is three up on the day', 'Gold is 3637, up 0.5 percent on the day'), true); assert.equal(L.echo('what about silver', 'Gold is 3637, up 0.5 percent'), false); assert.equal(L.echo('gold', 'gold is up'), false, 'one word is never thrown away');
});
const makeDb = () => { const raw = new DatabaseSync(':memory:'), prepare = (sql) => { let v = []; return { bind(...x) { v = x; return this; }, async run() { const r = raw.prepare(sql).run(...v); return { meta: { changes: Number(r.changes) } }; }, async all() { return { results: raw.prepare(sql).all(...v) }; } }; }; return { raw, prepare }; };
test('the server books a live sentence by its length, not as one of the day’s answers, and never above the free units', async () => {
  F._cool.clear(); const db = makeDb(), env = { FREE_AI: 'on', FREE_AI_CLOUDFLARE_MODEL: 'w', FREE_AI_HEAR_MODEL: 'h', FREE_AI_CLOUDFLARE_CALLS_DAY: '1' }, sent = [], d = { env, freeDb: db, freeAi: { run: async (m, b) => { sent.push(b); return { text: 'gold price' }; } }, sameOrigin: () => true, who: async () => ({ u: 'owner' }) };
  const call = async (body) => { let out; await T.handle({ method: 'POST', headers: {}, query: {}, body }, { setHeader() {}, status(c) { this.c = c; return this; }, json(b) { out = { code: this.c, ...b }; return this; } }, d); return out; }, two = L.wav([new Int16Array(32000).fill(9)]);
  for (let i = 0; i < 3; i++) assert.equal((await call({ do: 'hear', live: true, audio: two })).text, 'gold price'); const row = () => db.raw.prepare("SELECT calls, units FROM free_ai_use WHERE route = 'cloudflare'").get(); assert.deepEqual({ ...row() }, { calls: 0, units: 12 });
  assert.equal((await call({ do: 'hear', live: true, audio: Buffer.alloc(4000, 1).toString('base64') })).code, 200); assert.deepEqual({ ...row() }, { calls: 1, units: 62 }, 'anything that is not that WAV is booked in full');
  db.raw.prepare('UPDATE free_ai_use SET units = 7998').run(); const n = sent.length; assert.equal((await call({ do: 'hear', live: true, audio: two })).code, 503); assert.equal(sent.length, n);
});
test('a live talk has its own daily count: it neither uses up a member’s questions nor goes on without end', async () => {
  const d = { freeDb: makeDb() }, me = { u: 'someone', perms: { ai: true } }; for (let i = 0; i < T.TALK_DAY; i++) assert.equal(await T.spend(me, d, true), true); assert.equal(await T.spend(me, d, true), false);
  assert.equal(await T.spend(me, d), true, 'the questions are still there'); assert.equal(await T.spend({ u: 'someone', perms: {} }, d, true), false, 'not without the switch');
});
test('a spoken answer is asked for in spoken words, only while the talk is on', () => {
  assert.match(H.talkSystem({ aloud: true }, { u: 'owner' }), /spoken conversation.*misheard/); assert.doesNotMatch(H.talkSystem({}, { u: 'owner' }), /spoken conversation/);
});
test('the studio voice: only the three, only with its key, and never past the day or the month', async () => {
  const V = require('../api/_pet-voice.js'), sent = [], reply = { ok: true, arrayBuffer: async () => new Uint8Array(900).fill(7).buffer }, env = { PET_VOICE_KEY: 'k', PET_VOICE_MODEL: 'm', PET_VOICE_DAY: '100', PET_VOICE_MONTH: '150' }; let now = Date.UTC(2026, 11, 25), out = reply;
  const d = { freeDb: makeDb(), now: () => now, fetch: async (u, o) => { sent.push([u, o]); if (out instanceof Error) throw out; return out; } }, owner = { u: 'owner' }, say = (text, who = owner, e = env, more = {}) => V.say({ text, ...more }, who, e, d), used = (s) => d.freeDb.raw.prepare('SELECT chars FROM pet_voice_use WHERE span = ?').get(s)?.chars;
  assert.equal(V.can({ u: 'someone', perms: { ai: true } }, env, d), false); assert.equal(V.can(owner, { PET_VOICE_KEY: 'k' }, d), false); assert.equal((await say('Hi', { u: 'someone', perms: { ai: true } })).status, 503); assert.equal((await say('Hi', { u: 'constructor' })).status, 503); assert.equal((await say('x'.repeat(421))).status, 400); assert.equal(sent.length, 0);
  const r = await say('Hello <b>there</b>.', owner, env, { pace: 1.1 }); assert.equal(Buffer.from(r.audio, 'base64').length, 900); const [u, o] = sent[0], body = JSON.parse(o.body); assert.match(u, /^https:\/\/api\.elevenlabs\.io\/v1\/text-to-speech\/\w+\/stream/); assert.equal(o.headers['xi-api-key'], 'k'); assert.deepEqual([body.text, body.model_id, body.voice_settings.speed], ['Hello b there /b .', 'm', 1.1]); assert.doesNotMatch(JSON.stringify(r), /"k"/);
  const n = body.text.length; assert.equal(used('2026-12-25'), n); out = { ok: false, status: 402 }; assert.equal((await say('y'.repeat(20))).status, 503); assert.equal(used('2026-12-25'), n, 'a refusal is not counted'); out = Error('slow'); await say('y'.repeat(20)); assert.equal(used('2026-12-25'), n + 20, 'no answer may have been charged'); out = reply;
  assert.ok((await say('z'.repeat(60))).audio); const c = sent.length; assert.equal((await say('z'.repeat(10))).status, 429); assert.equal(sent.length, c, 'the day is over: no call'); now += 864e5; assert.ok((await say('w'.repeat(40))).audio); assert.equal((await say('w'.repeat(40))).status, 429, 'the month'); assert.equal(used('2026-12-26'), 40, 'what the month refused is given back to the day');
});
test('a question made of words he just used is not his echo', () => {
  const said = 'Against it: The 20-day high is only 7 away, a place where price often turns. What is left for gold is small.'; assert.equal(L.echo('What is the gold price?', said), false); assert.equal(L.echo('a place where price often turns', said), true); assert.equal(L.echo('place where the price often turns', said), true);
});
test('what is said aloud is read as it is written down', () => {
  const D = require('../assets/pet-desk.js'), T = require('../assets/pet-tasks.js'), ask = (q) => D.parse(q, {}), one = (q) => T.plan(q, {})?.[0];
  for (const [q, k] of [['What is the trend on Eurodollar?', 'eurusd'], ['What is the trend on euro dollar?', 'eurusd'], ['How is pound yen?', 'gbpjpy'], ['Levels for euro yen.', 'eurjpy'], ['What is dollar Swiss doing?', 'usdchf'], ['How is the pound?', 'gbpusd'], ['Price of euro', 'eurusd'], ['How is the yen?', 'usdjpy']]) assert.equal(ask(q)?.market, k, q);
  for (const q of ['Which currency is the strongest?', 'Strongest currency today', 'Is the dollar strong today?']) assert.equal(ask(q)?.intent, 'strength', q);
  assert.deepEqual(one('Switch to the one hour chart.'), { do: 'chart', market: null, frame: '1h' }); assert.deepEqual(one('Open euro pound on the fifteen minute chart.'), { do: 'chart', market: 'eurgbp', frame: '15m' });
  assert.deepEqual(one('Take the RSI off.'), one('Remove the RSI.')); assert.equal(one('Take the RSI off.').do, 'unind'); assert.notEqual(one('Take the day off')?.do, 'unind');
});
test('every page with the pet has the live talk, before the pet itself', () => {
  for (const f of ['index', 'charts-pro', 'markets', 'macro-desk', 'toolbox']) { const h = fs.readFileSync(`out/${f}.html`, 'utf8'); assert.equal((h.match(/companion-live\.js/g) || []).length, 1, f); assert.ok(h.indexOf('companion-live.js') < h.indexOf('global-companion.js'), f); } assert.ok(fs.existsSync('out/assets/companion-ear.js'));
});
