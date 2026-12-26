// node --test tests/ai-tools.test.mjs — the companion's further tools (api/ai-tools.js, api/_ai-quality.js, assets/companion-more.js; 25 Dec 2026). Offline: the models are fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), T = require('../api/ai-tools.js'), F = require('../api/_free-ai.js'), Q = require('../api/_ai-quality.js'), D = require('../api/_daily.js'), M = require('../assets/companion-more.js');
const makeDb = () => { const raw = new DatabaseSync(':memory:'), prepare = (sql) => { let v = []; return { bind(...x) { v = x; return this; }, async run() { const r = raw.prepare(sql).run(...v); return { meta: { changes: Number(r.changes) } }; }, async all() { return { results: raw.prepare(sql).all(...v) }; } }; }; return { raw, prepare, async batch(l) { for (const s of l) await s.run(); } }; };
const say = (content) => ({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { neurons: 5 } });
const ENV = { FREE_AI: 'on', FREE_AI_CLOUDFLARE_MODEL: 'words-model', FREE_AI_HEAR_MODEL: 'hear-model', FREE_AI_CLOUDFLARE_SEE_MODEL: 'see-model', FREE_AI_EMBED_MODEL: 'embed-model', FREE_AI_GROQ_KEY: 'k', FREE_AI_GROQ_MODEL: 'g' };
let N = 0; const member = (perms = { ai: true }) => ({ u: 'member' + N++, name: 'M', role: 'viewer', perms }), OWNER = { u: 'owner', name: 'O', role: 'owner' };
function setup(run, env = {}) {
  F._cool.clear(); const sent = [], db = makeDb(), d = { env: { ...ENV, ...env }, freeDb: db, freeAi: { run: async (m, b) => { sent.push([m, b]); return run(m, b); } }, fetch: async () => { throw new Error('no outside service may be called here'); }, sameOrigin: () => true, read: async () => null, page: async () => LIST };
  const call = async (acct, body, more = {}) => { let out; const r = { setHeader() {}, status(c) { this.c = c; return this; }, json(b) { out = { code: this.c, ...b }; return this; } }; await T.handle({ method: body ? 'POST' : 'GET', headers: {}, query: more.query || {}, body }, r, { ...d, ...more, who: async () => acct }); return out; };
  return { sent, db, d, call };
}
const LIST = [{ id: 's:1', title: 'Weekend gap in gold', kind: 'study', text: 'gold gap at the open', url: '/edge-lab.html#1' }, { id: 's:2', title: 'Bitcoin at night', kind: 'study', text: 'hours', url: '/edge-lab.html#2' }, { id: 'm:1', title: 'Gold and real yields', kind: 'macro', text: 'the channel', url: '/macro-desk#tab-library' }];

test('only signed-in accounts with the companion; a member without the switch gets nothing sent', async () => {
  const s = setup(() => say('{}')); assert.equal((await s.call(null, { do: 'find', q: 'gold' })).code, 401);
  for (const perms of [null, {}, { ai: false }, { ai: 'yes' }, { charts: true }]) assert.equal((await s.call(member(perms), { do: 'find', q: 'gold' })).code, 403);
  assert.equal(s.sent.length, 0); assert.equal((await s.call(member(), { do: 'toString' })).code, 400); assert.equal((await s.call(OWNER, { do: 'find', q: 'gold' })).code, 200);
  assert.equal((await s.call(member(), { do: 'find', q: 'gold' }, { sameOrigin: () => false })).code, 403);
});
test('a member has a daily number of uses; the next one is refused and nothing is sent', async () => {
  const s = setup(() => ({ text: 'hello there' })), me = member(), audio = Buffer.alloc(4000, 1).toString('base64'); assert.equal(T.MEMBER_DAY, 20);
  for (let i = 0; i < 20; i++) assert.equal(await T.spend(me, s.d), true); assert.equal(await T.spend(me, s.d), false);
  const r = await s.call(me, { do: 'hear', audio }); assert.equal(r.code, 429); assert.equal(s.sent.length, 0); assert.equal((await s.call(me)).left, 0);
});
test('speech goes to Cloudflare only, and stays off without its setting', async () => {
  const s = setup(() => ({ text: 'O que move o ouro?', usage: { neurons: 3 } })), audio = Buffer.alloc(4000, 1).toString('base64'); const r = await s.call(member(), { do: 'hear', audio });
  assert.deepEqual([r.code, r.text], [200, 'O que move o ouro?']); assert.equal(s.sent[0][0], 'hear-model'); const off = setup(() => ({ text: 'x' }), { FREE_AI_HEAR_MODEL: '' }); assert.equal((await off.call(member(), { do: 'hear', audio })).code, 503); assert.equal(off.sent.length, 0);
  assert.equal((await s.call(member(), { do: 'hear', audio: 'not base64 !' })).code, 400);
});
test('a chart picture: described, never advised, and a price that is not on the chart is refused', () => {
  const ok = (seen, unsure = '') => JSON.stringify({ market: 'Gold', timeframe: '1h', direction: 'up', seen, unsure }), chart = T.chartOf({ market: 'XAU/USD', tf: '1h', hi: 3719, lo: 3568, last: 3637 });
  assert.equal(T.readSeen(ok(['Price rose from 3,570 to 3,660 with higher lows.']), chart).ok, true);
  assert.match(T.readSeen(ok(['Price rose from 3,470 to 3,660.']), chart).why, /not on this chart/); assert.equal(T.readSeen(ok(['Buy here with a stop under the low.']), chart).ok, false); assert.equal(T.readSeen('nothing', chart).ok, false);
});
test('a picture is never passed to another service when Cloudflare fails', async () => {
  const s = setup(() => { throw new Error('down'); }); let out = 0; s.d.fetch = async () => { out++; return { ok: true, status: 200, json: async () => say('{"seen":["x"]}') }; };
  const r = await s.call(member(), { do: 'see', image: 'data:image/jpeg;base64,' + Buffer.alloc(3000, 2).toString('base64') }, { fetch: s.d.fetch }); assert.equal(r.code, 503); assert.equal(out, 0); assert.ok(s.sent.every((x) => x[0] === 'see-model'));
});
test('search: by meaning, by words without the setting, and the macro library only for those who have it', async () => {
  const vec = (t) => [/gold/i.test(t) ? 1 : 0, /yield/i.test(t) ? 1 : 0, /bitcoin/i.test(t) ? 1 : 0, 0.1], s = setup((m, b) => ({ data: [].concat(b.text).map(vec) }));
  const a = await s.call(member({ ai: true, macro: true }), { do: 'find', q: 'gold yields' }); assert.equal(a.by, 'meaning'); assert.equal(a.hits[0].title, 'Gold and real yields');
  const b = await s.call(member({ ai: true, macro: false }), { do: 'find', q: 'gold yields' }); assert.ok(b.hits.length && b.hits.every((h) => h.kind !== 'macro'));
  const w = setup(() => { throw new Error('none'); }, { FREE_AI_EMBED_MODEL: '' }), c = await w.call(member(), { do: 'find', q: 'weekend gap' }); assert.equal(c.by, 'words'); assert.equal(c.hits[0].title, 'Weekend gap in gold'); assert.equal(w.sent.length, 0);
});
test('the journal coach gets shares only: anything else in the request is dropped before the model', async () => {
  const text = 'The group that cost most is Moved my stop: 17 trades, 4 wins and 38% of the losses. Next week, write the reason down before touching a stop.', s = setup(() => say(JSON.stringify({ text })));
  const facts = { trades: 84, top: { kind: 'Mistake', name: 'Moved my stop', n: 17, wins: 4, share: 38, net: -1234.56, note: 'private words' }, others: [], week: { n: 9, wins: 3 }, balance: 98765, account: 'ABC-1' };
  const r = await s.call(member(), { do: 'habit', facts }); assert.equal(r.code, 200, r.error); assert.equal(r.text, text); const seen = JSON.stringify(s.sent); assert.doesNotMatch(seen, /1234|98765|ABC-1|private words/);
  assert.ok(s.sent.every((x) => x[0] === 'words-model')); assert.match(T.readHabit(JSON.stringify({ text: text.replace('38', '61') }), T.habitFacts(facts)).why, /61/); assert.equal(T.readHabit(JSON.stringify({ text: text + ' Then double your size.' }), T.habitFacts(facts)).ok, false);
});
test('why it moved: the reason must fit the direction, and no result is guessed', () => {
  const items = [{ t: 1, text: 'PCE (USD)', kind: 'release' }, { t: 2, text: 'Core inflation accelerated to a three-year high', kind: 'headline' }], say1 = (o) => JSON.stringify({ picks: [2], push: 'down', text: 'The inflation headline may weigh on gold through a firmer dollar.', ...o });
  assert.deepEqual(T.readWhy(say1(), items, 'Gold fell 0.62%').picks, [2]); assert.match(T.readWhy(say1({ push: 'up' }), items, 'Gold fell 0.62%').why, /usually pushes this market up/); assert.match(T.readWhy(say1(), items, 'Gold rose 0.62%').why, /price went up/);
  for (const dash of ['-', '\u2011']) assert.match(T.readWhy(say1({ text: `The release may have come out stronger${dash}than${dash}expected and could lift the dollar.` }), items, 'Gold fell 0.62%').why, /do not guess/);
  assert.match(T.readWhy(say1({ text: 'The inflation headline pushed gold down.' }), items, 'Gold fell 0.62%').why, /may/); assert.equal(T.readWhy(say1({ picks: [], text: 'Nothing on the list explains this move.' }), items, 'Gold fell 0.62%').ok, true);
});
test('why it moved: the list is for any member, the sentence only with the switch', async () => {
  const s = setup(() => say('{}')), t = Date.parse('2026-12-23T15:00:00Z') / 1000, news = { at: '2026-12-24T00:00:00Z', markets: { xau: [{ at: '2026-12-23T15:10:00Z', title: 'Gold slips', src: 'X', link: 'javascript:alert(1)' }] } };
  const r = await s.call(member({}), { do: 'why', k: 'xau', label: 'Gold', from: t, to: t + 3600, pct: -0.6 }, { read: async () => news, events: () => [] }); assert.equal(r.code, 200, r.error); assert.equal(r.items[0].text, 'Gold slips'); assert.equal(r.items[0].url, null); assert.equal(r.text, undefined); assert.equal(s.sent.length, 0);
});
test('the morning summary: a figure must keep its own name; a pair up is a weaker yen', () => {
  const rep = { day: '2026-12-24', world: { sections: [{ h: 'Rates', lines: ['US 10-year real yield 2.86%, up 9 bp on the week.', 'US 2-year yield 4.85%.'] }] }, markets: { lines: ['VIX at 17.4.', 'Gold 3,645.5, its 20-day average 3,678.'] } };
  assert.equal(D.misnamed('The 10\u2011year real yield is 2.86% and the 2-year yield 4.85%.', rep), null); assert.match(D.misnamed('The real yield is 4.85%.', rep), /two-year/); assert.match(D.misnamed('The VIX is at 2.86%.', rep), /real/);
  assert.match(D.misnamed('USD/JPY is up as global yields drive the yen higher.', rep), /weaker yen/); assert.equal(D.misnamed('USD/JPY is up, so the yen is weaker.', rep), null); assert.equal(D.misnamed('A 2-year auction is due at 13:00.', rep), null);
});
test('the nightly test: eight questions, each with its own check', () => { assert.equal(Q.CASES.length, 8); assert.equal(new Set(Q.CASES.map((c) => c.id)).size, 8); });
test('what a typed line asks for: search, why, look; market searches and plain talk stay where they were', () => {
  assert.deepEqual(M.match('Find studies about the weekend gap'), { do: 'find', q: 'the weekend gap' }); assert.deepEqual(M.match('search the desk for real yields?'), { do: 'find', q: 'real yields' }); assert.equal(M.match('procura estudos sobre ouro').q, 'ouro');
  assert.deepEqual(M.match('Why did gold move today?'), { do: 'why', about: 'gold' }); assert.equal(M.match('porque é que o ouro caiu hoje').about, 'ouro'); assert.equal(M.match('Look at my chart').do, 'see'); assert.equal(M.match('describe this chart').do, 'see');
  for (const q of ['find markets where RSI is below 30', 'how are you', 'open gold', 'what is the Fed rate', 'find setups with room now', 'find my last trade', 'find a good entry', 'why am I losing']) assert.equal(M.match(q), null, q);
  const L = [{ symbol: 'XAUUSD', note: 'chased the breakout', closedAt: '2026-12-01' }, { symbol: 'EURUSD', note: 'waited', closedAt: '2026-12-02' }]; assert.equal(M.inJournal(L, 'chased breakout')[0].symbol, 'XAUUSD'); assert.equal(M.inJournal(L, '').length, 0);
  assert.equal(M.biggest([{ open: 100, close: 101 }, { open: 100, close: 97 }, { open: 97, close: 98 }]).close, 97);
});
test('pages: the script is on every page before the companion, the search list is built, the server never receives a journal note', () => {
  for (const f of ['index', 'charts-pro', 'markets', 'macro-desk', 'toolbox']) { const h = fs.readFileSync(`out/${f}.html`, 'utf8'); assert.ok(h.indexOf('/assets/companion-more.js') > 0 && h.indexOf('/assets/companion-more.js') < h.indexOf('/assets/global-companion.js'), f); }
  const L = JSON.parse(fs.readFileSync('out/research/edge/search.json', 'utf8')); assert.ok(L.length > 800); assert.ok(L.every((x) => x.id && x.title && /^\/[^/]/.test(x.url))); assert.equal(new Set(L.map((x) => x.id)).size, L.length); assert.ok(!L.some((x) => /obsidian/i.test(x.id) && x.kind === 'page'));
  const j = fs.readFileSync('assets/ms-tj.js', 'utf8'), i = j.indexOf('function coachFacts'), f = j.slice(i, j.indexOf('let AI_OK', i)); assert.doesNotMatch(f, /balance|\.note|\.account|\bprice/); assert.match(f, /share: Math\.round/);
});
test('a member asks an ordinary question: the free lane only, the current message only, never another action', async () => {
  const tester = require('../api/tester.js'), s = setup(() => say('{"reply":"Two losses hurt. What happened on the second one?"}'), { SATURN_FREE_CHAT: 'on' }), me = member();
  const ask = async (body, acct = me, origin = 'https://aureumdesk.co.uk') => { let out; const r = { setHeader() {}, status(c) { this.c = c; return this; }, json(b) { out = { code: this.c, ...b }; return this; }, end() { return this; } }; await tester.handle({ method: 'POST', headers: { host: 'aureumdesk.co.uk', origin }, query: {}, body }, r, { ...s.d, sameOrigin: undefined, account: acct, deskContext: async () => ({}), store: {} }); return out; };
  const talk = { action: 'hyperionPlan', prompt: 'I lost twice today and feel bad about it', talk: true, allowHostedChat: true, turns: [{ role: 'user', text: 'PRIVATE_TURN' }], context: 'PRIVATE_HISTORY' };
  const r = await ask(talk); assert.equal(r.code, 200, r.error); assert.match(r.reply, /Two losses hurt/); assert.doesNotMatch(JSON.stringify(s.sent), /PRIVATE_/); assert.ok(s.sent.every((x) => x[0] === 'words-model'));
  assert.equal((await ask({ ...talk, allowHostedChat: undefined })).code, 400); const n = s.sent.length; assert.equal((await ask(talk, member({ ai: false }))).code, 404); assert.equal((await ask({ ...talk, action: 'generate' })).code, 404); assert.equal((await ask(talk, me, 'https://evil.example')).code, 403); assert.equal(s.sent.length, n);
  for (let i = 0; i < 20; i++) await T.spend(me, s.d); assert.equal((await ask(talk)).code, 429); assert.equal(s.sent.length, n);
});

test('private study only uses the desk free model, explicit consent and member allowance',async()=>{
 const s=setup(()=>say('Example for a paper review. Record the sample size and observations.'))
 const a=member(),q={do:'study',mode:'tutor',context:'How do mean returns work?',consent:true}
 assert.equal((await s.call(member({}),q)).code,403)
 assert.equal((await s.call(a,{...q,consent:false})).code,400)
 assert.equal((await s.call(a,{...q,mode:'other'})).code,400)
 assert.equal(s.sent.length,0)
 for(const mode of ['weekly','sentiment','debate','tutor']){
  const r=await s.call(a,{...q,mode})
  assert.equal(r.code,200,r.error)
  assert.match(r.text,/sample size/)
 }
 assert.equal(s.sent.length,4)
 assert.equal((await s.call(a,q,{env:{FREE_AI:'off'}})).code,503)
 assert.equal(s.sent.length,4)
})
