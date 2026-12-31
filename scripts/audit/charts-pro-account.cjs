// Two browsers of one member, one of another, and a guest: the charts follow the account, nothing drawn is lost, a link shows one view and
// changes nothing (22 Dec 2026). Uses out/ served on $PORT, the real handler (api/chart-state.js) with a store in memory, made-up candles.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), A = require('../../api/chart-state.js');
const { press } = require('./pro-ui.cjs');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, m = new Map(), store = { get: async (p) => (m.has(p) ? JSON.parse(m.get(p)) : null), put: async (p, v) => { m.set(p, JSON.stringify(v)); }, del: async (p) => { m.delete(p); } };
const SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const bars = (q) => { const s = SEC[q.get('tf')] || 3600, n = 500, t1 = Math.floor(Date.now() / 1000 / s) * s; return Array.from({ length: n }, (_, i) => { const p = 3000 + 40 * Math.sin(i / 9); return { time: t1 - (n - 1 - i) * s, open: p, high: p + 5, low: p - 5, close: p + 2, volume: 100 }; }); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const device = async (who, vp = { width: 1366, height: 800 }, mobile = false, ctx = null) => {
    const c = ctx || await b.newContext({ viewport: vp, hasTouch: mobile, isMobile: mobile }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(who + ': ' + e.message));
    await p.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort();
      if (u.pathname === '/api/me') return r.fulfill({ json: { account: who ? { u: who, name: who, role: 'viewer', perms: {} } : null } });
      if (u.pathname === '/api/chart-state') { const o = { h: {}, setHeader() {}, status(x) { this.code = x; return this; }, json(x) { this.body = x; return this; } };
        await A.handle({ method: r.request().method(), headers: {}, query: Object.fromEntries(u.searchParams), body: r.request().postData() }, o, { env: {}, store, who: async () => (who ? { u: who } : null), sameOrigin: () => true }); return r.fulfill({ status: o.code, json: o.body }); }
      if (u.pathname === '/md/bars') return r.fulfill({ json: { bars: bars(u.searchParams) } });
      if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
    p.go = async (q = '') => { await p.goto(BASE + '/charts-pro.html' + q); await p.waitForFunction(() => window.cpState && cpState().cells[0]?.bars > 100, null, { timeout: 15000 }); };
    p.line = (mk, price) => p.evaluate(([k, y]) => { const L = JSON.parse(localStorage.getItem('ms-dr-' + k) || '[]'); L.push({ type: 'h', price: y }); localStorage.setItem('ms-dr-' + k, JSON.stringify(L)); MSDraw.reload([k]); CPSYNC.touch(); }, [mk, price]);
    p.prices = (mk) => p.evaluate((k) => MSDraw.saved(k).map((d) => d.price).sort((x, y) => x - y), mk);
    p.synced = async (f, what) => { const end = Date.now() + 9000; while (Date.now() < end) { if (f(JSON.parse(m.get(`chart-state/${who}.json`) || '{"items":{}}').items)) return; await p.waitForTimeout(150); } assert.fail('not on the account: ' + what); };
    p.back = async () => { await p.reload(); await p.waitForFunction(() => window.cpState && cpState().cells[0]?.bars > 100); }; p.ctx = c; return p; };
  const lap = await device('ann'); await lap.go();
  await press(lap, 'sync'); await lap.click('[data-ly="2x1"]'); await lap.click('[data-ln]'); await lap.fill('dialog.msd input', 'Morning'); await lap.keyboard.press('Enter'); await lap.waitForSelector('[data-lo]'); await lap.keyboard.press('Escape');
  await lap.line('xau', 3010); await lap.synced((i) => i.lays && i['d:xau'] && i.state && JSON.parse(i.state.v).lay === '2x1', 'layout, drawing');
  // a second screen of the same size opens the same charts; a phone keeps its one chart but has the drawings and the layouts
  const pc = await device('ann'); await pc.go(); assert.deepEqual(await pc.evaluate(() => [cpState().lay, CPSYNC.layouts().map((x) => x.name)]), ['2x1', ['Morning']]); assert.deepEqual(await pc.prices('xau'), [3010]);
  const ph = await device('ann', { width: 390, height: 844 }, true); await ph.go(); assert.equal(await ph.evaluate(() => cpState().n), 1); assert.deepEqual(await ph.prices('xau'), [3010]);
  await ph.synced((i) => JSON.parse(i.state.v).lay === '2x1', 'the phone does not change the laptop\'s number of charts');
  // both draw before either has seen the other: both drawings stay
  await lap.line('xau', 3020); await pc.line('xau', 2990); await lap.waitForTimeout(8000); await lap.back(); await pc.back(); await lap.back();
  assert.deepEqual(await lap.prices('xau'), [2990, 3010, 3020]); assert.deepEqual(await pc.prices('xau'), [2990, 3010, 3020]);
  // deleting reaches the other device
  await lap.evaluate(() => { localStorage.setItem('ms-dr-xau', '[]'); MSDraw.reload(['xau']); CPSYNC.touch(); }); await lap.synced((i) => i['d:xau'].v === '[]', 'the deletion'); await pc.back(); assert.deepEqual(await pc.prices('xau'), []);
  // another member on the same browser neither sees nor receives ann's charts, and ann's come back
  await lap.line('xau', 3030); await lap.synced((i) => /3030/.test(i['d:xau'].v), 'a new line'); const bob = await device('bob', null, false, lap.ctx); await bob.go(); assert.deepEqual(await bob.prices('xau'), []); assert.equal((await bob.evaluate(() => CPSYNC.layouts())).length, 0);
  await bob.waitForTimeout(3500); assert.ok(!/3030|Morning/.test(m.get('chart-state/bob.json') || '')); await lap.back(); assert.deepEqual(await lap.prices('xau'), [3030]);
  // a link: made in the page, opened by a guest and by bob; neither's own charts change
  await press(lap, 'shot'); await lap.click('[data-t="link"]'); await lap.click('[data-sm2]'); const url = await lap.inputValue('.su input'), q = '?v=' + new URL(url).searchParams.get('v'); if (process.env.SHOTS) await lap.screenshot({ path: process.env.SHOTS + '/share.png' });
  const g = await device(null); await g.go(q); assert.deepEqual(await g.prices('xau'), [3030]); assert.equal(await g.evaluate(() => cpState().lay), '2x1'); assert.equal(await g.evaluate(() => localStorage.getItem('cp-state')), null); assert.match(await g.innerText('.cp-vw'), /Your own charts are not changed/);
  if (process.env.SHOTS) { await g.screenshot({ path: process.env.SHOTS + '/view.png' }); const gm = await device(null, { width: 390, height: 844 }, true); await gm.go(q); await gm.screenshot({ path: process.env.SHOTS + '/view-m.png' }); await lap.keyboard.press('Escape'); await press(lap, 'sync'); await lap.waitForTimeout(200); await lap.screenshot({ path: process.env.SHOTS + '/lays.png' }); }
  const b2 = await device('bob'); await b2.go(); const was = await b2.evaluate(() => localStorage.getItem('cp-state')); await b2.go(q); await b2.click('[data-vk]'); assert.equal(await b2.evaluate(() => localStorage.getItem('cp-state')), was);
  await b2.go(); assert.deepEqual(await b2.prices('xau'), [3030]); assert.equal((await b2.evaluate(() => CPSYNC.layouts())).length, 1);
  for (const p of [lap, ph, g]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  assert.deepEqual(errs, []); await b.close(); console.log('PASS charts follow the account; drawings of both devices stay; a link changes nothing');
})().catch((e) => { console.error('FAIL', e.message.slice(0, 700), (e.stack.match(/charts-pro-account\.cjs:\d+/) || [''])[0]); process.exit(1); });
