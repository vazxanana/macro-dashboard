// node --test tests/macro-news.test.mjs — the macro news wire (owner, 5 Dec 2026: the FT, then "find free news api", all four chosen):
// free RSS feeds, GDELT (keyless), Finnhub and Marketaux (free keys, decision 68) into fc.press, apart from the central-bank wire;
// shown as headlines on the Macro desk and in the daily report, never read by a rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../council/macro.mjs';
import { worldReport } from '../council/daily-report.mjs';

const NOW = Date.UTC(2026, 11, 5, 12, 0) / 1000;
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${items.map(([t, l, d]) => `<item><title><![CDATA[${t}]]></title><link>${l}</link><pubDate>${new Date(d * 1000).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;

test('the sources: the FT and five free RSS feeds, GDELT keyless, Finnhub and Marketaux with a key', () => {
  assert.deepEqual(M.PRESS.map(([, , o]) => o), ['FT', 'FT', 'CNBC', 'MarketWatch', 'BBC', 'Guardian', 'FXStreet']);
  assert.ok(M.PRESS.every(([, u]) => /^https:\/\//.test(u) && !/key|token/i.test(u)), 'no key in a feed address');
  assert.match(M.GDELT_URL, /^https:\/\/api\.gdeltproject\.org\/api\/v2\/doc\/doc\?query=.*&mode=artlist&maxrecords=50&format=json&sort=datedesc&timespan=1d$/);
});

test('parsers: GDELT, Finnhub, Marketaux (with its sentiment)', () => {
  assert.deepEqual(M.parseGdelt({ articles: [{ url: 'https://www.reuters.com/a', title: 'Gold  rises', seendate: '20261205T101500Z', domain: 'reuters.com' }, { title: 'no url' }] }),
    [{ src: 'reuters.com', via: 'GDELT', title: 'Gold rises', link: 'https://www.reuters.com/a', at: Date.UTC(2026, 11, 5, 10, 15) / 1000 }]);
  assert.deepEqual(M.parseGdelt('Please limit requests to one every 5 seconds'), [], 'a rate-limit text answer is no items');
  assert.deepEqual(M.parseFinnhub([{ headline: 'Dollar slips', url: 'https://x.com/1', datetime: NOW - 60, source: 'Reuters' }]), [{ src: 'Reuters', via: 'Finnhub', title: 'Dollar slips', link: 'https://x.com/1', at: NOW - 60 }]);
  const m = M.parseMarketaux({ data: [{ title: 'Fed holds', url: 'https://y.com/2', source: 'y.com', published_at: '2026-12-05T11:00:00.000000Z', entities: [{ sentiment_score: 0.5 }, { sentiment_score: -0.1 }] }] });
  assert.equal(m[0].sent, 0.2); assert.equal(m[0].via, 'Marketaux'); assert.equal(m[0].at, Date.UTC(2026, 11, 5, 11) / 1000);
});

test('the list: last 3 days, newest first, one row per story across sources, at most four an outlet', () => {
  const a = M.parseRss(rss([['Bond yields climb', 'https://www.ft.com/content/aaa', NOW - 3600], ['Gold hits record', 'https://www.ft.com/content/bbb', NOW - 7200], ['Old story', 'https://www.ft.com/content/ccc', NOW - 5 * 86400]]), 'FT');
  assert.equal(a[0].title, 'Bond yields climb', 'CDATA titles are read');
  const b = [{ src: 'reuters.com', via: 'GDELT', title: 'Gold hits record!', link: 'https://reuters.com/z', at: NOW - 100 }, { src: 'CNBC', title: 'Dollar slips', link: 'https://www.ft.com/content/bbb?x=1', at: NOW - 50 }];
  const p = M.pressList(a.concat(b), NOW);
  assert.deepEqual(p.map((x) => x.title), ['Dollar slips', 'Gold hits record!', 'Bond yields climb'], 'the same title (any source) or the same link is one story: the FT copy of both goes');
  assert.ok(p.every((x) => !('policy' in x)), 'a headline is never a policy statement');
  const many = Array.from({ length: 20 }, (_, i) => ({ src: i % 2 ? 'BBC' : 'CNBC', title: 'story ' + i, link: 'https://b.c/' + i, at: NOW - i * 60 }));
  const l = M.pressList(many, NOW); assert.equal(l.length, 8); assert.equal(l.filter((x) => x.src === 'BBC').length, 4);
  assert.equal(M.pressList([{ src: 'X', title: 't', link: 'javascript:alert(1)', at: NOW }], NOW)[0].link, null, 'only http(s) links are kept');
});

test('a strategist run: every source read, a key never in a source line or a link, skipped without its key', async () => {
  const seen = []; const K = 'k3y-SECRET-123';
  const fake = async (url) => { seen.push(url); const ok = (b, json) => ({ ok: true, status: 200, json: async () => b, text: async () => (json ? JSON.stringify(b) : b) });
    if (url.startsWith('https://api.gdeltproject.org/')) return ok({ articles: [{ url: 'https://reuters.com/g', title: 'Gold climbs on Fed bets', seendate: '20261205T110000Z', domain: 'reuters.com' }] }, true);
    if (url.startsWith('https://finnhub.io/')) throw new Error('connect failed for ' + url);
    if (url.startsWith('https://api.marketaux.com/')) return ok({ data: [{ title: 'Inflation cools', url: 'https://m.com/1', source: 'm.com', published_at: '2026-12-05T10:00:00Z', entities: [] }] }, true);
    const f = M.PRESS.find(([, u]) => u === url); if (f) return ok(rss([[f[2] + ' headline', 'https://' + f[2].toLowerCase() + '.example/1', NOW - 1800]]));
    return { ok: false, status: 404 }; };
  const was = [process.env.FINNHUB_KEY, process.env.MARKETAUX_KEY];
  try {
    process.env.FINNHUB_KEY = K; process.env.MARKETAUX_KEY = K;
    const { data, src } = await M.gather(fake, NOW, {});
    assert.ok(seen.some((u) => u.includes('finnhub.io/api/v1/news?category=forex&token='))); assert.ok(seen.some((u) => u.includes('api.marketaux.com/v1/news/all?') && u.includes('api_token=')));
    assert.match(src['rss:GDELT'], /^ok/); assert.match(src['rss:Marketaux'], /^ok/); assert.match(src['rss:Finnhub forex'], /^failed/);
    assert.ok(!JSON.stringify(src).includes(K) && !JSON.stringify(data.press).includes(K), 'the key never leaves the request');
    const titles = data.press.map((x) => x.title); for (const t of ['FT headline', 'CNBC headline', 'FXStreet headline', 'Gold climbs on Fed bets', 'Inflation cools']) assert.ok(titles.includes(t), t);
    assert.ok(!data.rss.some((x) => x.title === 'FT headline'), 'the central-bank wire stays Fed / ECB / BoJ');
    delete process.env.FINNHUB_KEY; delete process.env.MARKETAUX_KEY; seen.length = 0;
    const r2 = await M.gather(fake, NOW, {});
    assert.ok(!seen.some((u) => /finnhub|marketaux/.test(u))); assert.match(r2.src['news:Finnhub'], /^skipped/); assert.match(r2.src['news:Marketaux'], /^skipped/);
  } finally { for (const [k, v] of [['FINNHUB_KEY', was[0]], ['MARKETAUX_KEY', was[1]]]) if (v == null) delete process.env[k]; else process.env[k] = v; }
});

test('daily report: up to five wire headlines of the last 30 hours, one an outlet first, after the central banks', () => {
  const at = (h) => new Date((NOW - h * 3600) * 1000).toISOString();
  const fc = { regime: {}, news: [{ src: 'Fed', title: 'FOMC statement', at: at(2), policy: true }],
    press: [{ src: 'FT', title: 'A', at: at(1) }, { src: 'FT', title: 'B', at: at(1.5) }, { src: 'CNBC', title: 'C', at: at(3) }, { src: 'BBC', title: 'D', at: at(4) }, { src: 'reuters.com', title: 'E', at: at(5) }, { src: 'Guardian', title: 'F', at: at(6) }, { src: 'BBC', title: 'Too old', at: at(40) }] };
  const h = worldReport({ fc, vet: null, cal: [], now: NOW }); const txt = JSON.stringify(h);
  for (const l of ['Financial Times: A', 'CNBC: C', 'BBC: D', 'reuters.com: E', 'Guardian: F']) assert.ok(txt.includes(l), l);
  assert.ok(!txt.includes('Financial Times: B') && !txt.includes('Too old')); assert.ok(txt.indexOf('FOMC statement') < txt.indexOf('Financial Times: A'));
});

test('Macro desk: the news wire list, https links only, the sources listed; the loop passes the two keys', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /<h3>News wire <small>FT, CNBC, MarketWatch, BBC, Guardian, FXStreet, GDELT, Finnhub, Marketaux · headlines only<\/small><\/h3><ul class="ev" id="press"><\/ul>/);
  assert.match(page, /n\.link && \/\^https:\\\/\\\/\/\.test\(n\.link\)/); assert.match(page, /rel="noopener noreferrer"/);
  for (const s of ["['Financial Times', ", "['GDELT', ", "['Finnhub and Marketaux', "]) assert.ok(page.includes(s), s);
  const wf = fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8');
  assert.match(wf, /FINNHUB_KEY: \$\{\{ secrets\.FINNHUB_KEY \}\}/); assert.match(wf, /MARKETAUX_KEY: \$\{\{ secrets\.MARKETAUX_KEY \}\}/);
});

test('daily report: macro headlines first; off-topic ones left out when two or more touch the macro (6 Dec 2026)', async () => {
  const { isMacroHeadline } = await import('../council/daily-report.mjs');
  assert.ok(isMacroHeadline('How the US dollar’s ‘yield supremacy’ shook off the bears'));
  assert.ok(isMacroHeadline('AI is changing the labor market — even if it’s not killing jobs'));
  assert.ok(!isMacroHeadline('Singapore on the hunt for energy security deals'));
  assert.ok(!isMacroHeadline('Jensen Huang’s Senate performance was revealing'));
  const at = (h) => new Date((NOW - h * 3600) * 1000).toISOString();
  const fc = { regime: {}, news: [], press: [{ src: 'MarketWatch', title: 'A CEO’s Senate hearing', at: at(1) }, { src: 'FT', title: 'Dollar rallies as yields climb', at: at(2) },
    { src: 'BBC', title: 'Singapore energy deals', at: at(3) }, { src: 'CNBC', title: 'Gold slips before the Fed', at: at(4) }] };
  const txt = JSON.stringify(worldReport({ fc, vet: null, cal: [], now: NOW }));
  assert.ok(txt.includes('Financial Times: Dollar rallies as yields climb') && txt.includes('CNBC: Gold slips before the Fed'));
  assert.ok(!txt.includes('Senate hearing') && !txt.includes('Singapore'));
  assert.ok(txt.indexOf('Dollar rallies') < txt.indexOf('Gold slips'));
});

test('daily report: a level label with its own bracket is not doubled (6 Dec 2026)', async () => {
  const { lvLab } = await import('../council/daily-report.mjs');
  assert.equal(lvLab('50-day average (= the 10-week average)'), '(50-day average, the 10-week average)');
  assert.equal(lvLab('20-day average'), '(20-day average)');
});

test('strategist brief: Coming up keeps the US releases, one event a country and day (6 Dec 2026)', () => {
  const pb = [['2026-12-07T13:30:00Z', 'EUR', 'ECB speech'], ['2026-12-08T03:30:00Z', 'AUD', 'Cash Rate'], ['2026-12-08T03:30:00Z', 'AUD', 'RBA Rate Statement'],
    ['2026-12-08T04:30:00Z', 'AUD', 'RBA Press Conference'], ['2026-12-09T01:00:00Z', 'NZD', 'Official Cash Rate'], ['2026-12-09T19:00:00Z', 'USD', 'Federal Funds Rate'],
    ['2026-12-09T19:30:00Z', 'USD', 'FOMC Press Conference'], ['2026-12-10T13:30:00Z', 'USD', 'Core CPI m/m'], ['2026-12-10T13:30:00Z', 'USD', 'CPI y/y']].map(([at, country, title]) => ({ at, country, title }));
  assert.deepEqual(M.comingUp(pb).map((e) => e.title), ['ECB speech', 'Cash Rate', 'Federal Funds Rate', 'Core CPI m/m']);
  assert.deepEqual(M.comingUp([]), []); assert.deepEqual(M.comingUp(null), []);
});

test('strategist brief and digest: a day with only a speech abroad is not "an event day, expect bigger moves" (6 Dec 2026)', async () => {
  const src = fs.readFileSync(new URL('../council/macro.mjs', import.meta.url), 'utf8');
  assert.ok(src.includes('targetEvent: dk.title, targetType: dk.type || null,'));
  assert.ok(src.includes("on the calendar; not a CPI, jobs or Fed day, so the move forecast stays a normal day's."));
  const { macroLines } = await import('../council/digest.mjs');
  const base = { at: '2026-12-06T13:30:00Z', target: Date.UTC(2026, 11, 7) / 1000, regime: { label: 'x' }, assets: {}, playbook: [] };
  const a = macroLines({ ...base, targetEvent: 'EUR ECB speech', targetType: null }, NOW).join('\n'), b = macroLines({ ...base, targetEvent: 'Non-Farm Payrolls', targetType: 'NFP' }, NOW).join('\n');
  assert.match(a, /EUR ECB speech on the calendar; a normal day's move expected\./); assert.match(b, /event day \(Non-Farm Payrolls\), expect bigger moves/);
});
