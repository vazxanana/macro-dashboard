// X Charts: ready-made starts and shared charts, wide and phone (22 Dec 2026). out/ on $PORT, made-up candles; SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const { press } = require('./pro-ui.cjs');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 }, now = Math.floor(Date.now() / 1000), feed = {};
let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, make = (sec) => feed[sec] || (feed[sec] = (() => { let p = 3500; const t1 = Math.floor(now / sec) * sec; return Array.from({ length: 900 }, (_, i) => { const o = p; p += (rnd() - 0.5) * 8 + Math.sin(i / 40) * 1.5; return { time: t1 - (899 - i) * sec, open: o, high: Math.max(o, p) + rnd() * 2, low: Math.min(o, p) - rnd() * 2, close: p, volume: 50 }; }); })());
let shared = null; const T = 'B'.repeat(24);
async function open(b, w, who, path) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', deviceScaleFactor: SH ? 2 : 1 }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.setDefaultTimeout(9000);
  await p.route('**/*', async (r) => { const q = r.request(), u = new URL(q.url()); if (u.origin !== BASE) return r.abort();
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: who } });
    if (u.pathname === '/api/chart-state') { if (q.method() === 'POST') { const j = q.postDataJSON(); if (j.share) { shared = j.share; return r.fulfill({ json: { t: T } }); } return r.fulfill({ json: { saved: {}, clash: {} } }); }
      return r.fulfill({ json: u.searchParams.get('v') ? { name: shared.name, at: new Date().toISOString(), v: shared.v } : { items: {}, shares: [] } }); }
    if (u.pathname === '/md/bars') { const to = +(u.searchParams.get('to') || 9e12); return r.fulfill({ json: { bars: make(SEC[u.searchParams.get('tf')] || 3600).filter((x) => x.time < to).slice(-500) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  await p.goto(BASE + path); await p.waitForFunction(() => document.querySelector('.cp-lg b')); await p.waitForTimeout(500); p.ph = ph; p.shot = async (n) => { if (SH) { await p.waitForTimeout(500); await p.screenshot({ path: `${SH}/${n}-${w}.png` }); } }; return p;
}
const lays = async (p) => { if (p.ph) { await p.click('.cp-tabs button:last-child'); await p.click('.cp-pop button:has-text("Saved layouts")'); } else await press(p, 'sync'); await p.waitForSelector('.layp .rd'); };
const st = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cp-state')); return { n: s.n, c: s.cells.slice(0, s.n).map((x) => x.k + x.tf).join(), i: s.ind.length }; });
async function ready(b, w) {
  const p = await open(b, w, null, '/charts-pro.html'); const x = await p.$('.cp-new [data-x]'); if (x) await x.click(); await lays(p); await p.shot('a-ready'); await p.click('[data-rd="fx"]'); await p.waitForTimeout(500);
  assert.deepEqual(await st(p), { n: 4, c: 'eurusd1h,gbpusd1h,usdjpy1h,audusd1h', i: 2 }); await p.shot('b-majors'); await lays(p); await p.click('[data-rd="down"]'); await p.waitForTimeout(300); assert.equal((await st(p)).c, 'eurusd1d,eurusd4h,eurusd1h,eurusd15m');
  await lays(p); await p.click('[data-rb]'); await p.waitForTimeout(300); assert.deepEqual(await st(p), { n: 1, c: 'xau1h', i: 2 }, 'back to the charts before the first one'); assert.deepEqual(p.errs, []); await p.context().close();
}
async function share(b) {
  const p = await open(b, 1440, { u: 'ann', name: 'Ann', role: 'member', perms: {} }, '/charts-pro.html'); await press(p, 'shot'); await p.click('.cp-pop button:has-text("Share")'); await p.click('[data-sm2]'); await p.waitForSelector('.sharep .sp img'); await p.shot('c-share');
  const J = Buffer.from(shared.pic.split(',')[1], 'base64'); assert.ok(require('../../api/chart-state.js').picOf(shared.pic), 'the service takes the picture'); if (SH) fs.writeFileSync(SH + '/link-picture.jpg', J); assert.ok(!/Ann/.test(JSON.stringify(shared.v))); assert.deepEqual(p.errs, []); await p.context().close();
  for (const w of [1440, 390]) { const g = await open(b, w, null, '/charts-pro.html?v=' + T); await g.shot('d-shared'); assert.equal(await g.locator('.cp-new').count(), 0); assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await g.click('[data-vo]'); await g.waitForURL('**/pro').catch(() => {}); assert.equal(await g.evaluate(() => location.pathname), '/pro'); assert.deepEqual(g.errs, []); await g.context().close(); }
}
(async () => { const b = await chromium.launch(); try { await Promise.all([ready(b, 1440), ready(b, 390), share(b)]); console.log('PASS ready-made starts and shared charts'); } finally { await b.close(); } })().catch((e) => { console.error('FAIL', e.message.slice(0, 700), (e.stack.match(/charts-pro-share\.cjs:\d+/) || [''])[0]); process.exit(1); });
