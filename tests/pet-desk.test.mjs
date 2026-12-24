import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../assets/pet-desk.js');

const NOW = Date.parse('2026-12-22T09:00:00Z');   // a Tuesday
const rec = (o) => ({ id: 'obsidian-x', src: 'live', status: 'target', side: 1, entry: 3600, stop: 3590, target: 3620, R: 2, endT: NOW / 1000 - 600, ...o });
const deps = (files = {}) => ({
  now: () => NOW,
  json: async (p) => { if (!(p in files)) throw Error('404'); return files[p]; },
  bars: async (sym) => ({ bars: Array.from({ length: 30 }, (_, i) => ({ open: 100, high: 102, low: 99, close: sym === 'usdjpy' ? 150 : 100 + i / 100 })) })
});
const ask = async (q, files, last) => P.run(P.parse(q, last), deps(files));

test('questions are read as what they ask, and commands are left alone', () => {
  const is = (q, intent, market) => { const a = P.parse(q); assert.equal(a?.intent, intent, q); if (market) assert.equal(a.market, market, q); };
  is('Brief me', 'brief'); is('how did we do this week?', 'results'); is('open trades', 'open'); is('gold price', 'price', 'xau'); is('how is cable', 'price', 'gbpusd');
  is('levels for nasdaq', 'levels', 'nas100'); is('trend on EUR/USD', 'trend', 'eurusd'); is('when is CPI', 'news'); is('is london open?', 'session'); is('is the bot running', 'health');
  for (const q of ['buy gold now', 'close my gold position', 'add RSI to the gold chart', 'open Charts Pro', 'show the latest chart backtest', 'write me a Pine script for an engulfing pattern', 'what should we do next']) assert.equal(P.parse(q), null, q);
});

test('results count the forward record only, and follow-ups keep the question', async () => {
  const files = { 'obsidian/desk.json': { records: [rec(), rec({ R: -1, status: 'stopped' }), rec({ src: 'replay', R: 50 }), rec({ status: 'open', R: null, float: 0.5 })] } };
  assert.match(await ask('how did we do today', files), /Today \(UTC\): \+1\.00R on 2 closed trades, 1 won/);
  const open = await ask('open trades', files);
  assert.match(open, /Buy Gold at 3,600\.0, stop 3,590\.0, target 3,620\.0 · \+0\.50R/);
  assert.deepEqual([P.parse('and silver?', { intent: 'levels', market: 'xau' }).intent, P.parse('and silver?', { intent: 'levels', market: 'xau' }).market], ['levels', 'xag']);
  assert.match(await ask('open trades', {}), /can’t read/);
});

test('position size needs a stop and is rounded down', async () => {
  assert.match(await ask('size for 1% of 10000 with a 50 pip stop on eurusd'), /0\.20 lots/);
  assert.match(await ask('lot size, risk $100, stop $5 on gold'), /0\.20 lots/);
  assert.match(await ask('size for 0,5% of 10,000 with a 50 pip stop on eurusd'), /0\.10 lots/);   // a decimal comma (23 Dec 2026)
  assert.match(await ask('lot size risk $100 30 pips on usdjpy'), /0\.50 lots/);
  assert.match(await ask('lot size for eurusd risk $100, stop is not set'), /Where is the stop/);
  assert.match(await ask('lot size risk $100 stop 20 on nasdaq'), /differ between brokers/);
});

test('calendar, sessions, price and the heads-up', async () => {
  const files = { 'macro/events.json': [{ id: 'a', key: 'USD|CPI m/m', at: '2026-12-22T09:20:00Z', forecast: '0.3%' }, { id: 'b', key: 'GBP|GDP q/q', at: '2026-12-23T07:00:00Z' }] };
  assert.match(await ask('next news', files), /USD CPI m\/m .*in 20 min/);
  assert.match(await ask('when is gdp', files), /GBP GDP/);
  assert.match(await ask('sessions', {}), /London: open, closes in 8h 0m/);
  assert.match(P.sessions(Date.parse('2026-12-26T09:00:00Z')), /weekend/);
  assert.match(await ask('gold price'), /Gold is 100\.3, up 0\.01%/);
  assert.match(P.headsUp(files['macro/events.json'], NOW).text, /USD CPI m\/m in 20 min/);
  assert.equal(P.headsUp(files['macro/events.json'], NOW - 3600e3), null);
});

test('the brief puts the day together and never names a rule', async () => {
  const b = await ask('brief me', { 'obsidian/desk.json': { records: [rec({ label: 'SECRET RULE', kind: 'obsidian-zz' })] }, 'health.json': { at: '2026-12-22T08:55:00Z', brief: { status: 'bad', line: '1 problem' } } });
  assert.match(b, /Gold is/); assert.match(b, /\+2\.00R/); assert.match(b, /Needs a look: 1 problem/);
  assert.doesNotMatch(b, /SECRET|obsidian-zz/);
});

test('a two-hour Sunday is no day, a closed market is not "today", and an exact size is not rounded down (23 Dec 2026)', async () => {
  // 40 calendar days to `end`, no Saturday; Sundays move 1, other days 20
  const world = (now, end) => ({ now: () => Date.parse(now), json: async () => { throw Error('404'); }, bars: async (k, tf, n) => { const L = []; for (let i = 40; i >= 0; i--) { const t = Date.parse(end) / 1000 - i * 86400, d = new Date(t * 1000).getUTCDay(); if (d === 6) continue; const h = d === 0 ? 1 : 20, c = 3600 + (d === 5 ? 10 : 0); L.push({ time: t, open: c, high: c + h / 2, low: c - h / 2, close: c }); } return { bars: L.slice(-n) }; } });
  const mon = world('2026-12-21T09:00:00Z', '2026-12-21T00:00:00Z'), say = (q, w) => P.run(P.parse(q), w), lv = await say('gold levels', mon);
  assert.match(lv, /Previous day: high 3,620\.0*, low 3,600\.0*, close 3,610/); assert.match(lv, /today has used (?:8\d|9\d|100)%/);
  assert.match(await say('gold price', mon), /Gold is 3,600\.0*, down 0\.28%/); assert.match(await say('movers', mon), /movers today:\n.*−0\.28%/);
  const sat = world('2026-12-19T12:00:00Z', '2026-12-18T00:00:00Z'); assert.match(await say('gold price', sat), /Gold closed at 3,610\.0* on Friday,? 18 December, .*That day’s range/); assert.match(await say('movers', sat), /closed\. Biggest movers on Friday/); assert.doesNotMatch(await say('gold levels', sat), /[Tt]oday/); assert.match(await say('brief me', sat), /Gold closed at/);
  assert.match(await ask('lot size risk $15 with a 75 pip stop on eurusd'), /0\.02 lots/);
});

// 23 Dec 2026, owner: "Improve the PET": everyday questions, slips of the finger, and never a buy or sell call
test('everyday questions, typos and feelings are understood', () => {
  const is = (q, intent, last) => assert.equal(P.parse(q, last)?.intent, intent, q);
  for (const [q, i] of [['why is gold falling', 'why'], ['what moved gold today', 'why'], ['should i buy gold', 'advice'], ['is it safe to trade now', 'safe'], ['whats on tomorrow', 'news'], ['any red folder today', 'news'], ['am i winning this month', 'results'],
    ['last 5 trades', 'closed'], ['best trade this week', 'pick'], ['gold vs silver', 'versus'], ['strongest currency', 'strength'], ['how volatile is gold', 'range'], ['fed rate', 'bank'], ["what's inflation", 'econ'], ['i lost 3 trades in a row', 'calm'],
    ['what is a pullback', 'term'], ['is the market open', 'session'], ['thanks', 'say'], ['gold headlines', 'heads'], ['nasdaq trnd', 'trend'], ['gold levls', 'levels'], ['preço do ouro', 'price']]) is(q, i);
  is('how far to 3650', 'gap', { intent: 'price', market: 'xau' }); assert.equal(P.parse('how far to 3650'), null, 'no market, no guess');
  assert.equal(P.parse('is it a good idea to hold'), null, 'a plain word is never "corrected" into a market');
  for (const q of ['write me a pine script', 'explain my last backtest', 'why', 'what is the market', 'test an engulfing strategy on gold for me']) assert.equal(P.parse(q), null, q);
});
test('a size can be given in pieces', async () => {
  let a = P.parse('calculate lot size for gold'); assert.match(await P.run(a, deps()), /How much money/);
  a = P.parse('$100', a); assert.match(await P.run(a, deps()), /Where is the stop/);
  a = P.parse('stop 5', a); assert.match(await P.run(a, deps()), /0\.20 lots/);
});
test('why: the move first, headlines as what came with it, and a wrong premise is put right', async () => {
  const at = new Date(NOW - 36e5).toISOString(), files = { 'macro/market-news.json': { markets: { xau: [{ title: 'Gold climbs as the dollar slips', src: 'X', at }, { title: 'Old story', src: 'X', at: '2026-12-01T00:00:00Z' }] } }, 'macro/events.json': [] };
  const t = await P.run(P.parse('why is gold falling'), { ...deps(files), bars: async () => ({ bars: Array.from({ length: 30 }, (_, i) => ({ open: 100, high: 102, low: 99, close: i === 29 ? 102 : 100 })) }) }); assert.match(t, /it is up, not down/); assert.match(t, /Gold climbs/); assert.doesNotMatch(t, /Old story/); assert.match(t, /does not prove/);
  assert.match(await ask('why is gold falling'), /can’t read the headlines/); assert.doesNotMatch(await ask('why is gold falling'), /same time/);
  assert.match(await ask('should i buy gold', files), /don’t give buy or sell calls[\s\S]*No entry without a stop/);
});
test('trades, rates and strength come from the desk’s files only', async () => {
  const files = { 'obsidian/desk.json': { records: [rec(), rec({ R: -1, status: 'stopped', side: -1 }), rec({ src: 'replay', R: 50 })] }, 'macro/cbrates.json': { rates: { USD: { bank: 'Federal Reserve', rate: 4.125, range: [4, 4.25], chg: 25, changed: '2026-12-10', asOf: '2026-12-15' } } } };
  assert.match(await ask('best trade this month', files), /\+2\.00R/); assert.match(await ask('worst trade this month', files), /Sell Gold.*−1\.00R/);
  assert.equal((await ask('last 5 trades', files)).split('\n• ').length, 3); assert.match(await ask('average win this month', files), /average win was \+2\.00R, the average loss −1\.00R/);
  assert.match(await ask('fed rate', files), /4\.00% to 4\.25%.*up 0\.25/); assert.match(await ask('fed rate', {}), /can’t read/); assert.match(await ask('strongest currency', {}), /strongest first/);
  for (const i of [null, { intent: 'price', market: 'eurusd' }, { intent: 'why', market: 'xau' }, { intent: 'news' }, { intent: 'pick' }, { intent: 'calm' }, { intent: 'brief' }]) assert.ok(P.next(i).length >= 2);
});

test('telling me something is conversation, and the line of facts holds nothing private', async () => {
  for (const q of ['i think gold is going to fall today', 'do you think gold goes up', 'can we talk', 'i was looking at my results and i am not sure what to make of any of it really']) assert.equal(P.parse(q), null, q);
  assert.ok(P.small(P.parse('hello'))); assert.ok(P.small(P.parse("i'm angry"))); assert.ok(!P.small(P.parse('dxy'))); assert.ok(!P.small(P.parse('gold price')));
  const m = await P.mood(deps({ 'macro/events.json': [], 'obsidian/desk.json': { records: [rec({ status: 'open' })] } })); assert.match(m, /Gold is 100/); assert.doesNotMatch(m, /R\b.*trade|stop|account/);
});

test('24 Dec 2026: the stop is the number after "stop", a price is measured from the entry, cash in words is read', async () => {
  for (const q of ['lot size risk $100 stop $5 on gold', '$5 stop on gold, $100 risk', 'lot size $5 stop $100 risk gold', 'size gold stop 5 risk $100', 'size for risk 100 dollars gold stop 5']) assert.match(await ask(q), /stop \$5 away: 0\.20 lots/, q);
  assert.match(await ask('lot size on gold risk $100 stop'), /Where is the stop/);
  assert.match(await ask('risk 100 dollars 50 pips eurusd'), /0\.20 lots/);
  assert.match(await ask('size for 1% of 10000 gold entry 3650 stop 3640'), /entry 3,650\.0\.\nRisking \$100 \(1%\) on Gold with a stop \$10 away: 0\.10 lots/);
});

test('24 Dec 2026: positioning finds the file\'s own market names', async () => {
  const row = (k) => ({ k, who: 'managed money', asOf: '2026-12-16', net: 1200, chg1: -30 }), files = { 'macro/cot.json': { markets: ['gold', 'eur', 'jpy', 'nq'].map(row) } };
  for (const q of ['cot gold', 'positioning euro', 'cot nasdaq']) assert.match(await ask(q, files), /net 1,200 contracts, -30/, q);
  assert.match(await ask('positioning yen', files), /futures are on the JPY itself/);
});

test('24 Dec 2026: the announced dates answer "when is CPI" after the weekly calendar ends, and equal council/events.mjs', async () => {
  const files = { 'macro/events.json': [{ id: 'a', key: 'USD|GDP q/q', at: '2026-12-23T13:30:00Z' }] };
  assert.match(await ask('when is cpi', files), /USD CPI · 13 January, Wed 13:30 UTC/);
  assert.match(await ask('when is the next fed meeting', files), /FOMC rate decision · 27 January, Wed 19:00 UTC/);
  assert.match(await ask('news tomorrow', files), /GDP q\/q/);
  const { EVENTS } = await import('../council/events.mjs'), got = P.withSched([{ at: '2026-12-24T00:00:00Z' }]).filter((e) => e.sched).map((e) => Date.parse(e.at) / 1000).sort((a, b) => a - b);
  assert.deepEqual(got, EVENTS.filter((e) => ['CPI', 'NFP', 'FOMC', 'PCE', 'ECB', 'BOJ'].includes(e.type) && e.at > '2026-12-24').map((e) => e.t).sort((a, b) => a - b));
});

test('24 Dec 2026: opening hours of a named day', async () => {
  assert.match(await ask('is the market open on christmas'), /Friday 25 December is Christmas Day: forex and gold are closed\. They reopen on Sunday/);
  assert.match(await ask('is the market open tomorrow'), /Wednesday 23 December: forex and gold are open\./);
  assert.match(await ask('is the market open on thursday'), /open until 17:00 in New York at the latest, then closed for Christmas Day/);
  assert.match(await ask('is gold open on saturday'), /closed for the weekend/);
});
