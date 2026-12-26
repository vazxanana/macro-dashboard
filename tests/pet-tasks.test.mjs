import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const T = req('../assets/pet-tasks.js'), D = req('../assets/pet-desk.js');

const NOW = Date.parse('2026-12-22T09:00:00Z');
function world(over = {}) {
  let mem = {}, alerts = [];
  return { now: () => NOW, load: () => structuredClone(mem), save: (m) => { mem = m; }, alerts: () => structuredClone(alerts), saveAlerts: (a) => { alerts = a; },
    price: async () => 3600, candles: async () => [{ time: NOW / 1000 - 60, high: 3601, low: 3599, close: 3600 }], events: async () => [{ key: 'USD|CPI m/m', at: '2026-12-22T13:30:00Z' }], canGo: () => true, theme() {}, look() {}, tint() {}, view() {}, chart: async () => null, ...over };
}
const say = async (q, w, last) => T.run(T.plan(q, last), w);
const kinds = (q, last) => T.plan(q, last)?.map((s) => s.do).join();

test('tasks are recognised, and questions are left for the answers', () => {
  assert.equal(kinds('open gold 15m chart'), 'chart');
  assert.equal(kinds('can you show me the eurusd chart please'), 'chart');
  assert.equal(kinds('show eurusd h4'), 'chart');
  assert.equal(kinds('alert me when gold drops below 3550'), 'alert');
  assert.equal(kinds('remind me in 30 minutes to check gold'), 'remind');
  assert.equal(kinds('buy gold now'), 'noorder');
  assert.equal(kinds('dark mode'), 'theme');
  assert.equal(kinds('open my journal'), 'go');
  assert.equal(kinds('open gold 1h chart and remind me in 10 minutes to look again'), 'chart,remind');
  for (const q of ['gold price', 'open trades', 'how did we do today', 'brief me', 'what should we do next', 'show the latest chart backtest', 'show chart layout', 'open X Charts', 'write me a pine script']) assert.equal(T.plan(q), null, q);
});

test('a chart opens on the right market and frame', async () => {
  assert.equal((await say('open gold 15m chart', world())).go, '/pro?s=xau&tf=15m');
  assert.equal((await say('chart it daily', world(), { market: 'xag' })).go, '/pro?s=xag&tf=1d');
});

test('alerts take their side from the price and fire once', async () => {
  const w = world();
  assert.match((await say('alert me when gold reaches 3650', w)).text, /at or above 3,650\.0/);
  assert.match((await say('alert me if it drops below 3550', w, { market: 'xau' })).text, /at or below 3,550\.0/);
  assert.match((await say('alert me when gold drops below 3700', w)).text, /already below/);
  assert.equal(w.alerts().length, 2);
  assert.deepEqual(await T.tick(w, true), []);
  const hit = await T.tick({ ...w, candles: async () => [{ time: NOW / 1000, high: 3661, low: 3600, close: 3660 }] }, true);
  assert.equal(hit.length, 1);
  assert.equal(w.alerts().length, 1);
});

test('reminders: in, before a release, listed, fired and cancelled', async () => {
  const w = world();
  assert.match((await say('remind me in 30 minutes to check gold', w)).text, /check gold/);
  await say('remind me 10 minutes before CPI', w);
  assert.equal(w.load().reminders[1].at, Date.parse('2026-12-22T13:20:00Z'));
  assert.match((await say('my reminders', w)).text, /1\. .*check gold/);
  const due = await T.tick({ ...w, now: () => NOW + 31 * 6e4 }, false);
  assert.deepEqual(due.map((x) => x.text), ['Reminder: check gold']);
  assert.match((await say('cancel reminder 1', w)).text, /Cancelled 1/);
  assert.match((await say('remind me to stretch', w)).text, /When\?/);
});

test('the list, the remembered sizing and sums', async () => {
  const w = world();
  await say('add review the week to my list', w);
  assert.match((await say('my list', w)).text, /1\. review the week/);
  assert.match((await say('done 1', w)).text, /Ticked off/);
  assert.match((await say('I risk 0,5%', w)).text, /you risk 0\.5%/); assert.match((await say('my account is 10,000', w)).text, /10,000/); assert.match((await say('my account is 10000,50', w)).text, /10,00[01]/);   // a decimal comma (23 Dec 2026)
  await say('my account is 10k', w); await say('I risk 1%', w);
  const ask = T.fill(D.parse('size for 50 pip stop on eurusd'), w.load());
  assert.equal(ask.account, 10000); assert.equal(ask.pct, 1);
  assert.match((await say('what is (3650-3600)*2', w)).text, /= 100/);
  assert.equal(T.sum('process.exit()'), null);
  assert.match((await say('rr entry 3600 stop 3590 target 3630', w)).text, /Buy setup: 3\.00R/);
  assert.match((await say('rr entry 3600 stop 3610 target 3630', w)).text, /opposite sides/);
});

test('it never places an order', async () => {
  for (const q of ['buy gold now', 'sell eurusd', 'close my gold position', 'place a market order']) assert.match((await say(q, world())).text, /never place/, q);
});

test('a task is checked before it is called done, retried once, and one failure does not stop the others', async () => {
  const full = world({ save() { throw new Error('QuotaExceededError'); } });
  assert.match((await say('remind me in 30 minutes to check gold', full)).text, /^Not done/);
  const silent = world({ saveAlerts() {} }); assert.match((await say('alert me when gold drops below 3550', silent)).text, /^Not done/);
  let asked = 0; const slow = world({ price: async () => (asked++ ? 3600 : null), wait: async () => {} });
  assert.match((await say('alert me when gold hits 3550', slow)).text, /^Alert set/); assert.equal(asked, 2);
  const r = await say('open gold 1h chart and remind me in 10 minutes to look again', world({ chart: async () => { throw new Error('x'); } }));
  assert.match(r.text, /chart did not change/); assert.match(r.text, /Reminder set/);
  assert.match((await say('dark mode', world({ shows: () => false }))).text, /did not take it/);
});
test('undo takes back the last kept change, once', async () => {
  const w = world(); await say('alert me when gold drops below 3550', w); await say('remind me in 30 minutes to check gold', w);
  assert.match((await say('undo that', w)).text, /^Undone/); assert.deepEqual(w.load().reminders || [], []); assert.equal(w.alerts().length, 1);
  assert.match((await say('undo', w)).text, /nothing to undo/);
});

// ---- the charts (22 Dec 2026): a fake chart page that keeps what it was told ----
function charts(over = {}) {
  const did = []; let state = 'before';
  return Object.assign(world(), { did, onDesk: () => true, shown: () => 'xau', snap: () => state, undesk: async (b) => { state = b; },
    desk: async (a) => { did.push(a); state = JSON.stringify(did); return 'did ' + a.do; }, chart: async (market, frame) => { did.push({ do: 'chart', market, frame }); state = JSON.stringify(did); return 'Showing it.'; }, ask: async (a) => 'answer ' + a.intent, ...over });
}
test('indicators, levels, several charts, replay and layouts are read from plain words', () => {
  assert.deepEqual(T.inds('rsi and ema 50 and 200'), [{ t: 'ema', n: 50 }, { t: 'ema', n: 200 }, { t: 'rsi', n: null }]);
  assert.equal(T.inds('rsi idea'), null);
  assert.deepEqual(T.plan('add ema 50, 200 and rsi 14')[0].list.map((x) => x.t + x.n), ['ema50', 'ema200', 'rsi14']);
  assert.equal(T.plan('draw a line at 3,600')[0].price, 3600);
  assert.equal(T.plan('mark yesterday’s high and low')[0].what, 'day'); assert.equal(T.plan('mark last week')[0].what, 'week');
  assert.deepEqual(T.plan('gold, silver and nasdaq side by side')[0].list.map((x) => x.k), ['xau', 'xag', 'nas100']);
  assert.deepEqual(T.plan('gold on 5m, 15m and 1h')[0].list.map((x) => x.k + x.tf), ['xau5m', 'xau15m', 'xau1h']);
  assert.equal(T.plan('start a replay from 3 days ago')[0].days, 3); assert.equal(T.plan('exit replay')[0].off, true);
  assert.equal(T.plan('save this layout as London')[0].name, 'London');
  for (const q of ['add a stop to my trade', 'compare gold and silver', 'what is the price of gold']) assert.equal(T.plan(q), null, q);
});
test('one sentence holds tasks and questions; free text stays whole and what is not understood is said', async () => {
  assert.equal(kinds('open gold 15m, add rsi and ema 200, mark yesterday’s high and low'), 'chart,ind,mark');
  assert.equal(kinds('get me ready for gold'), 'chart,mark,ask,ask'); assert.equal(T.plan('get me ready for this chart', { market: 'xag' })[0].market, 'xag'); assert.equal(T.plan('get me ready for this chart'), null);
  assert.deepEqual(T.plan('open gold 15m, tell me the levels and the next news').map((s) => s.do + (s.ask ? ':' + s.ask.intent + ':' + (s.ask.market || '') : '')), ['chart', 'ask:levels:xau', 'ask:news:']);
  assert.equal(kinds('note buy milk, eggs and bread'), 'note'); assert.equal(kinds('remind me in 10 minutes to check gold, silver'), 'remind');
  assert.match((await say('open gold 15m and fly to the moon', charts())).text, /did not understand “fly to the moon”/);
  assert.match((await say('open gold 15m and buy gold', charts())).text, /never place/);
});
test('on another page the charts open and the rest is handed over', async () => {
  let left = null; const w = world({ carry: (s) => { left = s; return true; }, ask: async () => 'x' });
  let r = await say('open gold 15m, add rsi, remind me in 5 minutes to look', w);
  assert.equal(r.go, '/pro?s=xau&tf=15m'); assert.deepEqual(left.map((s) => s.do), ['ind']); assert.match(r.text, /Reminder set/); assert.match(r.text, /1 step left/);
  r = await say('mark last week on gold', w); assert.equal(r.go, '/pro'); assert.deepEqual(left.map((s) => s.do), ['mark']);
  r = await say('add rsi', world({ carry: () => false })); assert.equal(r.go, null); assert.match(r.text, /Open it and ask me there/);
});
test('a failed step says why, the others run, and the whole run is one undo', async () => {
  const w = charts(); w.desk = async (a) => { if (a.do === 'mark') throw Object.assign(new Error('The daily candles did not load.'), { plain: true }); w.did.push(a); w.chart('xau', '1h'); return 'did ' + a.do; };
  const r = await say('add rsi, mark yesterday, alert me when gold drops below 3550', w);
  assert.match(r.text, /Not done: The daily candles/); assert.match(r.text, /Alert set/); assert.match(r.text, /2 of 3 done/); assert.equal(r.ok, false);
  assert.match((await say('undo that', w)).text, /^Undone\. The chart, your reminders/); assert.equal(w.snap(), 'before'); assert.equal(w.alerts().length, 0);
});
test('routines keep several steps under a name, and "again" repeats', async () => {
  const w = charts(); assert.match((await say('save routine london: open gold 15m, add ema 200, mark last week', w)).text, /3 steps/);
  await say('run london routine', w); assert.deepEqual(w.did.map((x) => x.do), ['chart', 'ind', 'mark']);
  await say('again', w); assert.equal(w.did.length, 6);
  assert.match((await say('my routines', w)).text, /• london: open gold/); assert.match((await say('run paris routine', w)).text, /no routine called “paris”.*london/);
  assert.match((await say('save routine bad: open gold 15m, dance', w)).text, /can’t save/);
  assert.match((await say('delete london routine', w)).text, /deleted/); assert.match((await say('my routines', w)).text, /no routines/);
});
test('a long repeated phrase is answered at once (the pattern cannot run away)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../assets/pet-tasks.js', import.meta.url), 'utf8'); assert.ok(src.includes('/^(?:(?:all|the|my) )*indicators$/')); const t = Date.now(); assert.equal(/^(?:(?:all|the|my) )*indicators$/.test('all my '.repeat(20000) + 'x'), false); assert.ok(Date.now() - t < 500);
});

// 23 Dec 2026: the Explore tools, the view and the sessions, by plain words; every "tap next" line is understood by one of the two readers
test('the newer chart tools and session reminders, and no suggestion is a dead end', async () => {
  const k = (q) => { const s = T.plan(q)?.[0]; return s && [s.do, s.k ?? s.to ?? s.city, s.on].filter((x) => x !== undefined).join(' '); };
  assert.equal(k('turn on trap spotter'), 'tool traps true'); assert.equal(k('turn off the trap spotter'), 'tool traps false'); assert.equal(k('find a chart twin'), 'tool twin true'); assert.equal(k('play big days'), 'tool days true');
  assert.equal(k('screenshot'), 'tool picture true'); assert.equal(k('mark the structure'), 'sight markup true'); assert.equal(k('zoom out'), 'sight zoom false'); assert.equal(k('chart of the day'), 'go challenge'); assert.equal(k('hide'), 'hide');
  for (const q of ['write a pine script that finds traps', 'what is a trap', 'why did my strategy fall in a trap']) assert.equal(T.plan(q), null, q);
  const now = Date.parse('2026-12-24T09:00:00Z'); assert.equal(new Date(D.opens('London', now)).toISOString(), '2026-12-28T08:00:00.000Z', 'Christmas Day and the weekend are skipped');
  assert.equal(k('tell me when london opens'), 'remind London');
  for (const i of [null, 'price', 'why', 'levels', 'trend', 'advice', 'news', 'safe', 'results', 'open', 'closed', 'pick', 'movers', 'strength', 'econ', 'calm', 'brief', 'say', 'help'])
    for (const m of ['xau', 'eurusd', 'nas100']) for (const q of D.next(i ? { intent: i, market: m } : { market: m })) assert.ok(T.plan(q) || D.parse(q), `${i} ${m}: ${q}`);
});

// 24 Dec 2026: what the companion was asked and what it set
const did = async (q, price = { xau: 3654.1, eurusd: 1.06871 }) => {
  let mem = {}, al = [];
  const env = { now: () => Date.parse('2026-12-24T06:30:00Z'), load: () => structuredClone(mem), save: (m) => { mem = structuredClone(m); }, alerts: () => al.slice(), saveAlerts: (a) => { al = a; }, price: async (k) => price[k] ?? null, wait: async () => {}, events: async () => [] };
  const r = await T24.run(T24.plan(q, {}), env);
  return { text: r.text, alerts: al.map((a) => [a.k, a.d, a.p]), min: (mem.reminders || []).map((x) => Math.round((x.at - env.now()) / 6e4)), what: (mem.reminders || []).map((x) => x.text), mem };
};
const T24 = (await import('node:module')).createRequire(import.meta.url)('../assets/pet-tasks.js');

test('an alert on a move is measured from the price now, and a price far away sets nothing', async () => {
  assert.deepEqual((await did('alert me when gold drops 1%')).alerts, [['xau', 'b', 3617.6]]);
  assert.deepEqual((await did('alert me when gold falls 20 dollars')).alerts, [['xau', 'b', 3634.1]]);
  assert.deepEqual((await did('alert me when eurusd rises 30 pips')).alerts, [['eurusd', 'a', 1.07171]]);
  assert.equal((await did('alert me if gold moves 1%')).alerts.length, 2);
  assert.deepEqual((await did('alert me when gold drops below 3600 dollars')).alerts, [['xau', 'b', 3600]]);
  assert.deepEqual((await did('alert me when gold falls under 3600 on 1h')).alerts, [['xau', 'b', 3600]]);
  assert.deepEqual((await did('alert me when gold is above 3700 and below 3600')).alerts, [['xau', 'a', 3700], ['xau', 'b', 3600]]);
  const far = await did('alert me when gold hits 37000'); assert.equal(far.alerts.length, 0); assert.match(far.text, /far from the price/);
  assert.equal((await did('alert me when gold drops 1%', {})).alerts.length, 0);
});

test('reminders read parts of an hour, a weekday and "before" as they are said', async () => {
  for (const [q, min, what] of [['remind me in 1.5 hours to check gold', 90, 'check gold'], ['remind me in half an hour', 30], ['remind me in an hour to look', 60, 'look'], ['remind me in an hour and a half', 90],
    ['remind me in 2 hours and 30 minutes to stop', 150, 'stop'], ['remind me in 2 hours 30 to stop', 150, 'stop'], ['remind me 10 minutes before london opens', 80], ['remind me in 30 minutes to close before cpi', 30, 'close before cpi']]) {
    const r = await did(q); assert.deepEqual(r.min, [min], q); if (what) assert.equal(r.what[0], what, q);
  }
  const fed = await did('remind me 1 hour before the next fed meeting'); assert.equal(new Date(Date.parse('2026-12-24T06:30:00Z') + fed.min[0] * 6e4).toISOString(), '2027-01-27T18:00:00.000Z');
  assert.deepEqual((await did('remind me 10 minutes before lunch')).min, []);
  assert.match((await did('remind me every day at 8')).text, /can’t repeat/);
  assert.equal(new Date(Date.parse('2026-12-24T06:30:00Z') + (await did('remind me on monday at 9 to journal')).min[0] * 6e4).getDay(), 1);
  assert.equal((await did('my account is 2.500')).mem.account, 2500);
});

test('an alert touched between two looks is told once, from the candles since it was set', async () => {
  const w = world(), t0 = NOW / 1000; await say('alert me when gold reaches 3650', w);
  const later = (over) => ({ ...w, now: () => NOW + 10 * 6e4, ...over }), bar = (m, high, close = 3600) => ({ time: t0 + m * 60, high, low: 3590, close });
  assert.deepEqual(await T.tick(later({ candles: async () => [bar(-2, 3655), bar(3, 3610), bar(10, 3605)] }), true), []);   // the touch came before the alert
  assert.equal(w.alerts()[0].c, t0 + 600);
  const hit = await T.tick({ ...w, now: () => NOW + 30 * 6e4, candles: async () => [bar(20, 3651), bar(30, 3605)] }, true);
  assert.match(hit[0].text, /Gold was at or above 3,650\.0 at .* \(now 3,600\.0\)/); assert.equal(w.alerts().length, 0);
  await say('alert me when gold reaches 3650', w); assert.deepEqual(await T.tick(later({ candles: async () => null }), true), []); assert.equal(w.alerts().length, 1);
});

test('session openings work for remind and wake, including city aliases', async () => {
  for (const [q, city] of [['remind me when London opens', 'London'], ['wake me at the New York session open', 'New York'], ['ping me once Tokyo starts', 'Asia']]) {
    const w = world();
    await say(q, w);
    assert.equal(w.load().reminders[0].at, D.opens(city, NOW));
  }
});
test('before needs a lead time and never silently schedules at the open', async () => {
  const w = world();
  assert.match((await say('alert me before London opens', w)).text, /How early/);
  assert.deepEqual(w.load(), {});
});
test('a quarter of an hour is fifteen minutes', async () => {
  const w = world();
  await say('remind me in a quarter of an hour to stretch', w);
  assert.deepEqual(w.load().reminders, [{ at: NOW + 900000, text: 'stretch' }]);
});
test('ambiguous cancellation lists choices and preserves all reminders', async () => {
  const w = world();
  await say('remind me in 5 minutes to stretch', w);
  await say('remind me in 10 minutes to journal', w);
  const before = w.load();
  assert.match((await say('cancel reminder', w)).text, /Which reminder[\s\S]*stretch[\s\S]*journal/);
  assert.deepEqual(w.load(), before);
  await say('cancel all reminders', w);
  assert.deepEqual(w.load().reminders, []);
});
