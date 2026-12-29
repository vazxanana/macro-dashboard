// X Charts for a new guest, on a wide screen and a phone (22 Dec 2026): the three things to try, the markup on gold only and without the
// council's trades, the indicator chips clear of the candles. Uses out/ on $PORT and made-up candles; LIVE=1 takes real ones, SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, now = Math.floor(Date.now() / 1000), feed = {};
const make = (sec) => feed[sec] || (feed[sec] = (() => { let p = 3500; const t1 = Math.floor(now / sec) * sec; return Array.from({ length: 1500 }, (_, i) => { const o = p; p += (rnd() - 0.5) * 8 + Math.sin(i / 40) * 1.5; return { time: t1 - (1499 - i) * sec, open: o, high: Math.max(o, p) + rnd() * 2, low: Math.min(o, p) - rnd() * 2, close: p, volume: 50 }; }); })());
async function one(b, w) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', deviceScaleFactor: process.env.SHOTS ? 2 : 1 }), p = await c.newPage(), errs = [], asked = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(9000);
  await p.route('**/*', async (r) => { const u = new URL(r.request().url()), q = u.searchParams; if (u.origin !== BASE) return r.abort(); asked.push(u.pathname);
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: null } });
    if (u.pathname === '/md/bars') { if (process.env.LIVE) { try { const x = await r.fetch({ url: 'https://aureumdesk.co.uk' + u.pathname + u.search }); return await r.fulfill({ response: x }); } catch (e) { return r.abort(); } }
      const to = +(q.get('to') || q.get('before') || 9e12); return r.fulfill({ json: { bars: make(SEC[q.get('tf')] || 3600).filter((x) => x.time < to).slice(-(+(q.get('n') || 500))) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const shot = async (n) => { if (SH) { await p.waitForTimeout(700); await p.screenshot({ path: `${SH}/${n}-${w}.png` }); } };
  await p.goto(BASE + '/charts-pro.html'); await p.waitForSelector('.cp-new .s'); await p.waitForFunction(() => document.querySelector('.cp-lg b')); await p.waitForTimeout(400);
  assert.equal(await p.locator('.cp-new .s').count(), 3); assert.ok((await p.locator('.cp-new').boundingBox()).height < (ph ? 170 : 290), 'the tips leave the chart in view'); await shot('1-new');
  if (ph) { const L = await p.locator('.cp-il > div').evaluateAll((E) => E.map((e) => e.getBoundingClientRect().top)); assert.ok(L.length > 1 && new Set(L.map(Math.round)).size === 1, 'the indicators stand in one row'); }
  await p.click('.cp-new [data-go="mk"]'); await p.waitForTimeout(900); const st = await p.evaluate(() => JSON.parse(localStorage.getItem('cp-state'))); assert.ok(st.mk.on); assert.equal(st.cells[0].k, 'xau'); assert.match(await p.innerText('.cp-new'), /Replay a past day/); await p.waitForSelector('#cp-cycle:not([hidden])'); await shot('2-markup');
  const openMk = async () => { if (ph) { await p.click('.cp-tabs button:last-child'); await p.click('.cp-pop .mkm, .cp-pop [data-k="mk"], .cp-pop button:has-text("Markup")'); } else await press(p, 'mk'); await p.waitForSelector('.cp-pop:not([hidden])'); await p.waitForTimeout(250); };
  await openMk(); const keys = await p.locator('.cp-pop [data-mk]').evaluateAll((E) => E.map((e) => e.dataset.mk)); assert.ok(keys.includes('bo') && !['ct', 'mosha', 'next', 'ict', 'news'].some((k) => keys.includes(k)), keys.join()); await shot('3-menu'); await p.keyboard.press('Escape');
  assert.ok(!asked.includes('/cdata/trades.json'), 'a guest never asks for the council\'s trades');
  await p.click('.cp-new [data-go="rp"]'); await p.waitForFunction(() => cpState().cells[0].replay); await shot('4-replay'); if (ph) { assert.ok(!(await p.locator('.cp-new').isVisible()), 'the tip is out of the replay\'s way'); await p.click('.cp-tabs [data-tab="rp"]'); await p.waitForFunction(() => !cpState().cells[0].replay); } await p.click('.cp-new [data-go="ind"]'); await p.waitForSelector('.cp-pop:not([hidden])'); assert.equal(await p.locator('.cp-new').count(), 0, 'all three tried: gone'); await shot('5-ind'); await p.keyboard.press('Escape');
  // another market: no markup, gold one press away; and the tips do not come back
  await p.goto(BASE + '/charts-pro.html?s=eurusd'); await p.waitForFunction(() => document.querySelector('.cp-lg b')); await p.waitForTimeout(700); assert.equal(await p.locator('.cp-new').count(), 0); assert.ok(await p.locator('#cp-cycle').isHidden(), 'no markup on the euro');
  await openMk(); assert.match(await p.innerText('.cp-pop'), /works on gold/); await shot('6-lock'); await p.click('[data-gold]'); await p.waitForFunction(() => cpState().cells[0].k === 'xau'); await p.waitForSelector('#cp-cycle:not([hidden])');
  if (ph) { await p.click('.cp-tabs button:first-child'); await p.waitForTimeout(400); } assert.ok(await p.locator('.cp-wl .bdg.fx').count() > 2); await shot('7-watchlist');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(process.env.LIVE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } } : {}); try { await Promise.all([1440, 390].map((w) => one(b, w))); console.log('PASS a new guest on X Charts'); } finally { await b.close(); } })().catch((e) => { console.error('FAIL', e.message.slice(0, 600), (e.stack.match(/charts-pro-guest\.cjs:\d+/) || [''])[0]); process.exit(1); });
