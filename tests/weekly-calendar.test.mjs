import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { weeklyCalendar } from '../cloudflare/src/weekly-calendar.mjs';

const now = Date.parse('2027-01-01T07:00:00Z');
const url = 'https://fixture.invalid/api/weekly-calendar';
const item = { title: 'Core CPI', country: 'USD', date: '2027-01-01T08:30:00-05:00', impact: 'High', forecast: 'private extra' };
const expected = { title: item.title, date: '2027-01-01T13:30:00.000Z', country: 'USD' };
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
function fixture() {
  const memory = new Map(), calls = [];
  const cache = { match: k => memory.get(k.url)?.clone(), put: (k, v) => memory.set(k.url, v) };
  const ask = async (minute, reply, query = '') => {
    const request = new Request(url + query, { headers: { cookie: 'session=example' } });
    const fetcher = (target, options) => { calls.push({ target, options }); return reply(); };
    return (await weeklyCalendar(request, { cache, now: now + minute * 60000, fetcher, mirror:null })).json();
  };
  return { ask, calls };
}

test('fixed public source, filters, deduplicates, strips extra fields and shares the cache across queries', async () => {
  const { ask, calls } = fixture();
  const result = await ask(0, () => Response.json([null, item, item, { ...item, country: 'AUD', impact: 'Low' },
    { ...item, country: '<div>' }, { ...item, date: '2025-01-06T00:00:00Z' }, { ...item, date: '2027-01-02' }]), '?sym=gold');
  assert.deepEqual(result, { status: 'current', at: now, events: [expected] });
  assert.deepEqual(await ask(12, null), result);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].target, 'https://nfs.faireconomy.media/ff_calendar_thisweek.json');
  assert.equal(calls[0].options.redirect, 'manual');
  assert.equal(calls[0].options.headers, undefined);
});

test('rate limits preserve a timestamped stale copy for at most six hours and retry after five minutes', async () => {
  const { ask, calls } = fixture();
  await ask(0, () => Response.json([item]));
  const result = await ask(16, () => new Response('', { status: 429 }));
  assert.deepEqual(result, { status: 'cached', at: now, events: [expected] });
  assert.deepEqual(await ask(20, null), result);
  assert.equal(calls.length, 2);
  assert.deepEqual(await ask(358, () => Response.json([])), result);
  assert.equal((await ask(360, null)).status, 'unavailable');
  assert.equal((await ask(364, () => Response.json([item]))).status, 'current');
});

test('an empty high-impact schedule differs from an outage, and invalid payloads back off', async () => {
  const { ask, calls } = fixture();
  const offline = await ask(0, () => new Response('error'));
  assert.deepEqual(offline, { status: 'unavailable', at: null, events: [] });
  assert.deepEqual(await ask(4, null), offline);
  assert.equal(calls.length, 1);
  assert.equal((await ask(5, () => Response.json([{ ...item, impact: 'Medium' }]))).status, 'current');
  assert.equal((await weeklyCalendar(new Request(url, { method: 'POST' }))).status, 405);
  assert.equal((await weeklyCalendar(new Request(url, { method: 'HEAD' }), { now, fetcher: () => Response.json([item]) })).body, null);
});

test('built and source charts use the same read-only route and retain built-in dates offline', async () => {
  assert.match(read('cloudflare/src/worker.mjs'), /orig\.pathname === '\/api\/weekly-calendar'\) return weeklyCalendar\(request\)/);
  for (const name of ['market-structure.html', 'out/assets/desk/desk-part-1.js', 'assets/cp-markup.js', 'out/assets/cp-markup.js']) {
    const text = read(name);
    assert.doesNotMatch(text, /nfs\.faireconomy\.media\/ff_calendar_thisweek/);
    assert.match(text, /'\/api\/weekly-calendar'/);
    const cp = name.includes('cp-markup');
    const start = text.indexOf('async function loadNews()');
    const end = text.indexOf(cp ? '// the currencies a market moves with' : 'const newsWarned', start);
    assert.ok(start > 0 && end > start);
    const context = vm.createContext({
      NEWS_URL: '/api/weekly-calendar', newsAt: 0, newsBusy: false, GV: 0, HOST: null, window: {},
      shortName: () => 'CPI', instCur: () => ['USD'], builtinNews: () => [{ t: 1, title: 'Builtin', cur: 'USD', short: 'NFP' }],
      renderNews() {}, panes: {}, getJSON: async () => context.data, fetch: async () => Response.json(context.data)
    });
    vm.runInContext(text.slice(start, end), context);
    for (const status of ['current', 'cached', 'unavailable']) {
      context.newsAt = 0;
      context.data = { status, at: now, events: [expected] };
      await context.loadNews();
      assert.deepEqual(Array.from(context.NEWS, x => x.title), status === 'unavailable' ? ['Builtin'] : ['Builtin', 'Core CPI']);
      if (!cp && status === 'cached') assert.match(context.newsSrc, /cached as of/);
    }
  }
});
test('a cold region can read a public backup but cannot expose headers or stale rows',async()=>{
 const request=new Request(url+'?name=test',{headers:{cookie:'session=private'}});
 const fetcher=async()=>new Response(null,{status:429});
 const load=async(at,row)=> (await weeklyCalendar(request,{now,fetcher,mirror:async (u,options)=>{
  assert.equal(u,'https://raw.githubusercontent.com/vazxanana/macro-dashboard/public-calendar-cache/week.json');
  assert.equal(options.headers,undefined);
  return Response.json({at,events:[row]});
 }})).json();
 assert.deepEqual(await load(now-1000,{...expected,private:'ignored'}),{status:'cached',at:now-1000,events:[expected]});
 for(const at of [now+1000,now-21600000])assert.equal((await load(at,expected)).status,'unavailable');
 assert.equal((await load(now,{...expected,date:'no date'})).status,'unavailable');
});
test('chart fallback matches scheduled tier-one USD releases without assuming the first Friday',async()=>{
 const {EVENTS}=await import('../council/events.mjs');
 const known=EVENTS.filter(e=>e.tier===1&&e.country==='USD'&&!e.approx&&e.at>='2026').map(e=>e.type+e.t).sort();
 for(const name of ['assets/cp-markup.js','out/assets/cp-markup.js','market-structure.html','out/assets/desk/desk-part-1.js']){
  const text=read(name),rows=vm.runInNewContext(text.match(/const scheduledReleases = .*?;/)[0]+text.slice(text.indexOf('function builtinNews()'),text.indexOf('async function loadNews()'))+';builtinNews()');
  assert.deepEqual(Array.from(rows,e=>e.short+e.t).sort(),known);
  assert.equal(rows.find(e=>e.short==='NFP'&&e.t>=Date.UTC(2027,0,1)/1000).t,Date.UTC(2027,0,8,13,30)/1000);
 }
});

test('neither provider nor backup follows a redirect or treats its body as calendar data', async () => {
  const seen=[];
  const fetcher=async (u,opts)=>{
    seen.push([u,opts.redirect]);
    return Response.json(seen.length===1?[item]:{at:now,events:[expected]},
      {status:302,headers:{Location:'https://fixture.invalid/untrusted'}});
  };
  const result=await weeklyCalendar(new Request(url),{now,fetcher});
  assert.equal((await result.json()).status,'unavailable');
  assert.deepEqual(seen.map(([,mode])=>mode),['manual','manual']);
});
