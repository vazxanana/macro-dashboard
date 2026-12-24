// Suggestions and the help line in both Pine editors: Charts Pro and Astraea (24 Dec 2026). out/ on $PORT, made-up candles. SHOTS=dir keeps a picture.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const CODE = 'plot(close)';
async function run(b, w, dark) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript((code) => { const D0 = Date.now; window.OFF = 0; Date.now = () => D0() + window.OFF; window.ESL = []; window.EventSource = class { constructor(u) { this.u = u; window.ESL.push(this); } addEventListener() {} close() { this.closed = true; } };  for (const who of ['ann', 'Ann']) localStorage.setItem('ms-scripts-' + who, JSON.stringify([{ id: 'til1', name: 'Alarm', lang: 'pine', code, at: 1 }])); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'custom', p: {}, sid: 'til1' }] })); }, CODE);
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), n = +(u.searchParams.get('n') || 500), a = Math.max(+u.searchParams.get('from') || 0, z - n * s), L = []; for (let t = Math.ceil(a / s) * s; t < z; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return r.fulfill({ json: { bars: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  let p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await p.waitForTimeout(3500); 
  const go = async (ta, name) => {
    const pop = p.locator('.pine-pop:popover-open'), sig = p.locator('.pine-sig'), val = () => ta.inputValue();
    await ta.fill('//@version=6\nindicator("x")\n'); await ta.press('Control+End'); await ta.pressSequentially('fast = ta.em', { delay: 15 });
    assert.equal(await pop.locator('[aria-selected=true] b').innerText(), 'ta.ema'); const a = await pop.boundingBox(), t = await ta.boundingBox(); assert.ok(a.x >= 0 && a.x + a.width <= w && a.y > t.y, name + ': the list is on the screen'); if (SH) await p.screenshot({ path: `${SH}/pine-help-${name}.png` });
    await ta.press('Enter'); assert.match(await val(), /fast = ta\.ema\(\)$/); assert.equal(await sig.locator('b').innerText(), 'source'); assert.equal(await pop.count(), 0);
    await ta.pressSequentially('close, '); assert.equal(await sig.locator('b').innerText(), 'length'); await ta.pressSequentially('9'); await ta.press('End'); await ta.press('Enter'); assert.match(await val(), /ta\.ema\(close, 9\)\n$/, 'Enter is a new line when no list is open');
    await ta.pressSequentially('plot(fas'); assert.equal(await pop.locator('b').first().innerText(), 'fast'); await ta.press('Tab'); assert.match(await val(), /plot\(fast$/, 'Tab takes it');
    await ta.press('Control+Space'); assert.ok(await pop.locator('[role=option]').count()); await ta.press('Escape'); assert.equal(await pop.count(), 0); assert.ok(await ta.isVisible(), 'Escape closes the list only');
    await ta.press('Control+z'); assert.match(await val(), /plot\(fas$/, 'undo works');
    const err = p.locator('.pine-err'); await ta.fill('//@version=6\nindicator("x")\nplot(clsoe)\n'); await ta.press('Control+End'); await err.locator('button', { hasText: 'Change to close' }).waitFor({ timeout: 6000 }); assert.match(await err.innerText(), /Line 3[\s\S]*Unknown name "clsoe"/); if (SH) await p.screenshot({ path: `${SH}/pine-err-${name}.png` });
    await err.locator('button', { hasText: 'Change to' }).click(); assert.match(await val(), /plot\(close\)/); await p.waitForTimeout(1200); assert.equal(await err.innerText(), '');
    await ta.press('Control+End'); await ta.pressSequentially('if close > open'); await ta.press('Enter'); assert.match(await val(), /if close > open\n    $/, 'a new block is indented'); await ta.press('Control+/'); await ta.pressSequentially('x = 1'); await ta.press('Control+/'); assert.match(await val(), /\n    \/\/ x = 1$|\n\/\/     x = 1$/); await ta.press('Control+/'); assert.match(await val(), /\n    x = 1$/); };
  await p.locator('#cp-b-pine').click(); await go(p.locator('#cp-sc-code'), 'charts');
  assert.deepEqual(errs, []); await c.close();
  // Astraea
  const html = fs.readFileSync('out/tester.html', 'utf8'), q = await b.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }), bad = []; q.on('pageerror', (e) => bad.push(e.message));
  await q.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.pathname === '/tester') return r.fulfill({ body: html, contentType: 'text/html' }); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'owner' } } }); if (u.pathname === '/api/tester') return r.fulfill({ json: { strategies: [], chats: [], files: [] } }); if (/^\/assets\/[\w.-]+$/.test(u.pathname) && fs.existsSync('out' + u.pathname)) return r.fulfill({ path: 'out' + u.pathname }); return r.fulfill({ status: 204 }); });
  await q.goto('https://astraea-ref.fixture.invalid/tester'); await q.locator('#tab-tools').click(); await q.locator('#toolsGrid [data-open="pineLab"]').click(); p = q; w = 1440; await go(q.locator('#pineSource'), 'astraea'); assert.deepEqual(bad, []); await q.close();
}
(async () => { const b = await chromium.launch(); try { await run(b, 1366, false); console.log('PASS pine help'); } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
