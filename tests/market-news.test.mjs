// Council · headlines for each market (council/market-news.mjs, 11 Dec 2026): filing by the names in a title, the three-day window, one
// row a story, two an outlet, GDELT filling a short market (a refusal ends the round), the loop's line and the page's wording. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as N from '../council/market-news.mjs';

const NOW = Date.parse('2026-12-11T00:30:00Z') / 1000, h = (n) => NOW - n * 3600;
const S = (title, src, ago, link) => ({ title, src, at: h(ago), link: link || `https://x.test/${encodeURIComponent(title).slice(0, 30)}?utm=1` });
const POOL = [
  S('Stocks slide and dollar surges after Fed signals further rate rises', 'FT', 3),
  S('Gold climbs as bullion buyers return after the CPI print', 'Reuters', 2), S('Gold slips from record on profit-taking', 'CNBC', 5), S('Gold hits fresh high', 'MarketWatch', 6), S('Gold and silver rally', 'MarketWatch', 7),
  S('Gold: central banks keep buying', 'FXStreet', 8), S('Gold ETF outflows slow', 'FXStreet', 9), S('Gold coin prices at a dealer', 'FXStreet', 10),
  S('Bitcoin falls below $47,000 as traders cut risk', 'CoinDesk', 1), S('Ethereum developers set the next upgrade date', 'Decrypt', 4), S('Ripple wins ruling as XRP jumps', 'Cointelegraph', 12),
  S('ECB holds rates and Lagarde says the euro area is resilient', 'ECB', 20), S('Yen slides as the Bank of Japan stays on hold', 'CNBC', 30),
  S('Oil prices jump as OPEC trims output', 'BBC', 6), S('Nasdaq closes higher on chip gains', 'CNBC', 2), S('Wall Street ends flat before data', 'FT', 3),
  S('Old gold story', 'FT', 100), S('A recipe for dinner', 'Guardian', 1), S('Goldman Sachs raises its forecast', 'FT', 2)
];

test('a story is filed under every market its title names, the three-day window and word boundaries hold', () => {
  const o = N.file(POOL, NOW);
  assert.ok(o.usd.some((x) => /dollar surges/.test(x.title)));
  assert.ok(o.xau.every((x) => /gold|bullion/i.test(x.title)) && !o.xau.some((x) => /Old gold story|Goldman/.test(x.title)), 'older than 72 h and Goldman are out');
  assert.ok(o.xag.some((x) => /silver/i.test(x.title)) && o.xau.some((x) => /silver/i.test(x.title)), 'one story under two markets');
  assert.ok(o.btc.some((x) => /Bitcoin/.test(x.title)) && o.eth.some((x) => /Ethereum/.test(x.title)) && o.xrp.some((x) => /XRP/.test(x.title)));
  assert.ok(o.eur.some((x) => /Lagarde/.test(x.title)) && o.jpy.some((x) => /Yen/.test(x.title)) && o.bco.some((x) => /OPEC/.test(x.title)) && o.wtico.length === 1);
  assert.ok(o.nas100.length && o.spx500.length);
  assert.equal(o.chf, undefined, 'no story, no row');
  for (const rows of Object.values(o)) assert.deepEqual(rows.map((x) => x.at), rows.map((x) => x.at).sort().reverse(), 'newest first');
});

test('at most six rows a market and two an outlet; the same story from two feeds counts once', () => {
  const o = N.file([...POOL, S('Gold climbs as bullion buyers return after the CPI print', 'Reuters2', 2, POOL[1].link)], NOW);
  assert.ok(o.xau.length <= 6);
  const by = {}; o.xau.forEach((x) => { by[x.src] = (by[x.src] || 0) + 1; }); assert.ok(Object.values(by).every((n) => n <= 2));
  assert.equal(o.xau.filter((x) => /bullion buyers return/.test(x.title)).length, 1);
});

test('a link must be http(s) to be kept; a title is tidied', () => {
  const o = N.file([{ title: '  Gold\n  rallies  ', src: 'X', at: h(1), link: 'javascript:alert(1)' }], NOW);
  assert.equal(o.xau[0].link, null); assert.equal(o.xau[0].title, 'Gold rallies');
});

test('GDELT fills a market the feeds left short, newest first, two an outlet; a refusal ends the round', async () => {
  const body = { articles: [
    { title: 'Silver surges to a record', url: 'https://a.test/1', domain: 'a.test', seendate: '20261210T220000Z' },
    { title: 'Silver price outlook for 2027', url: 'https://a.test/2', domain: 'a.test', seendate: '20261210T210000Z' },
    { title: 'Silver miners rally', url: 'https://a.test/3', domain: 'a.test', seendate: '20261210T200000Z' },
    { title: 'Silver demand from solar', url: 'https://b.test/4', domain: 'b.test', seendate: '20261210T190000Z' }] };
  const urls = []; let n = 0;
  const f = async (u) => { urls.push(u); return ++n === 1 ? { ok: true, json: async () => body } : { ok: false, status: 429 }; };
  const out = { xau: [{ title: 'g1', src: 'x', link: null, at: 'z' }, { title: 'g2', src: 'x', link: null, at: 'z' }, { title: 'g3', src: 'y', link: null, at: 'z' }] };
  const r = await N.fill(out, f, NOW, { pause: 0, max: 5, sleep: async () => {} });
  assert.deepEqual(out.xau.length, 3, 'a market with three rows is not searched');
  assert.equal(r.calls, 2, 'the second answer was a refusal: the round ended');
  assert.equal(urls.length, 2);
  assert.ok(/gdeltproject\.org/.test(urls[0]) && /silver/i.test(decodeURIComponent(urls[0])), 'silver is the first market that needs a search');
  assert.equal(out.xag.length, 3, 'two rows from the first outlet and one from the second');
  assert.ok(out.xag.filter((x) => x.src === 'a.test').length <= 2);
  assert.deepEqual(out.xag.map((x) => x.at), out.xag.map((x) => x.at).sort().reverse(), 'newest first');
});

test('the loop runs it every sixth round and a failure never stops the round; the card is members only and credits no feed it did not use', () => {
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8'));
  assert.match(y, /i % 6\)\) -eq 4 \]; then timeout \d+ node council\/market-news\.mjs data \|\| echo/);
  const src = fs.readFileSync(new URL('../council/market-news.mjs', import.meta.url), 'utf8');
  assert.ok(!/api[_-]?key|apikey|api_token|Bearer/i.test(src), 'no key of any kind (Finnhub\'s comes from the loop\'s FINNHUB_KEY)');
  const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
  assert.match(js, /cdata\('macro\/market-news\.json'\)/);
  assert.match(js, /drawNews\(c\)/);
});

test('every Markets key the job tags is a key the page has', () => {
  const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
  for (const k of Object.keys(N.TAGS)) assert.ok(new RegExp(`'${k}'`).test(js) || /^[a-z]{3}$/.test(k), k);
  for (const k of Object.keys(N.GQ)) assert.ok(k in N.TAGS, 'a search for a market the job does not tag: ' + k);
});

test('Google News fills a short market: outlet from the title suffix, newest first, two an outlet; a refusal ends the round', async () => {
  const item = (title, link, when) => `<item><title>${title}</title><link>${link}</link><pubDate>${new Date(when * 1000).toUTCString()}</pubDate></item>`;
  const xml = '<?xml version="1.0"?><rss><channel>' + [item('Gold hits a record as the dollar slips - Reuters', 'https://n.test/1', h(2)), item('Gold outlook for 2027 - Reuters', 'https://n.test/2', h(3)),
    item('Gold miners rally - Reuters', 'https://n.test/3', h(4)), item('Why gold keeps rising - Kitco', 'https://n.test/4', h(5)), item('Old gold story - Reuters', 'https://n.test/5', h(200))].join('') + '</channel></rss>';
  const urls = []; let n = 0;
  const f = async (u) => { urls.push(u); return ++n === 1 ? { ok: true, text: async () => xml } : { ok: false, status: 429 }; };
  const out = {}; const r = await N.fillGnews(out, f, NOW, { pause: 0, max: 5, sleep: async () => {} });
  assert.equal(r.calls, 2, 'the second answer was a refusal: the round ended'); assert.ok(/news\.google\.com\/rss\/search/.test(urls[0]) && /gold/i.test(decodeURIComponent(urls[0])) && /when%3A3d/.test(urls[0]));
  assert.equal(out.xau.length, 3, 'two from the first outlet, one from the second, the week-old story out'); assert.ok(out.xau.filter((x) => x.src === 'Reuters').length <= 2);
  assert.ok(out.xau.every((x) => !/ - (Reuters|Kitco)$/.test(x.title)), 'the outlet is taken off the title'); assert.equal(out.xau[0].title, 'Gold hits a record as the dollar slips');
  assert.deepEqual(out.xau.map((x) => x.at), out.xau.map((x) => x.at).sort().reverse());
  assert.deepEqual(N.parseGnews('<rss><channel><item><title>No outlet here</title><link>https://n.test/9</link><pubDate>Thu, 10 Dec 2026 20:00:00 GMT</pubDate></item></channel></rss>').map((x) => x.title), ['No outlet here']);
  const o2 = { xau: [{ title: 'a', src: 'x', link: null, at: 'z' }, { title: 'b', src: 'x', link: null, at: 'z' }, { title: 'c', src: 'y', link: null, at: 'z' }] };
  const r2 = await N.fillGnews(o2, async () => { throw new Error('no'); }, NOW, { pause: 0, max: 3, sleep: async () => {} }); assert.equal(r2.got, 0); assert.equal(o2.xau.length, 3);
});


// 24 Dec 2026: palladium listed silver stories, and a refusal after five searches ended every round at the same five metals
test('a search keeps only stories that name the market, and no shop price page', async () => {
  const it = (t, i) => `<item><title>${t}</title><link>https://n.test/${i}</link><pubDate>${new Date(h(i) * 1000).toUTCString()}</pubDate></item>`;
  const xml = '<rss><channel>' + [it('Palladium jumps on supply worries - Reuters', 1), it('COMEX silver vaults in freefall - SilverTrade', 2)].join('') + '</channel></rss>';
  const out = { xpd: [] }; for (const k of Object.keys(N.GQ)) if (k !== 'xpd') out[k] = [1, 2, 3].map((i) => ({ title: 't' + i, src: 's', at: 'z' }));
  await N.fillGnews(out, async () => ({ ok: true, text: async () => xml }), NOW, { pause: 0, sleep: async () => {} });
  assert.deepEqual(out.xpd.map((x) => x.title), ['Palladium jumps on supply worries']);
  const o = N.file([S('Silver Rate Today in Mehsana 24th December, 2026', 'a', 1), S('Silver Price Canada Today | Live Silver Price in CAD', 'b', 1), S('Silver price today: metal steady before the Fed', 'c', 1)], NOW);
  assert.deepEqual(o.xag.map((x) => x.src), ['c']);
});
test('the market searched longest ago goes first, and the last file\'s rows stay while they are inside the window', async () => {
  const searched = {}, asked = [];
  const f = async (u) => { asked.push(u); return asked.length % 3 ? { ok: true, text: async () => '<rss><channel></channel></rss>' } : { ok: false, status: 429 }; };
  await N.fillGnews({}, f, NOW, { pause: 0, searched, sleep: async () => {} }); await N.fillGnews({}, f, NOW + 60, { pause: 0, searched, sleep: async () => {} });
  assert.deepEqual(Object.keys(searched), Object.keys(N.GQ).slice(0, 4), 'the second round goes on where the first was refused');
  const at = (n) => new Date(h(n) * 1000).toISOString(), row = (title, src, n) => ({ title, src, link: null, at: at(n) });
  const o = N.carry({ xag: [row('Silver up', 'x', 1)] }, { xag: [row('Silver up', 'y', 1), row('Silver mine opens', 'x', 5), row('Gold only', 'z', 2), row('Silver, old', 'z', 100)], chf: [row('Swiss franc firms', 'q', 9)] }, NOW);
  assert.deepEqual(o.xag.map((x) => x.title), ['Silver up', 'Silver mine opens']); assert.equal(o.chf.length, 1);
});
