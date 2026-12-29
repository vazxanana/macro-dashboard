// News flags, the member's trades, similar moves and the walk-forward check in a browser, on a wide screen and a phone; and that a replay hides
// what had not happened yet (22 Dec 2026). Uses out/ on $PORT, made-up candles and files.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SEC = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, SH = process.env.SHOTS;
let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, now = Math.floor(Date.now() / 1000), N = 9000, s0 = 900, t1 = Math.floor(now / s0) * s0; let p0 = 3000;
const ALL = Array.from({ length: N }, (_, i) => { const o = p0; p0 += (rnd() - 0.5) * 6; return { time: t1 - (N - 1 - i) * s0, open: o, high: Math.max(o, p0) + rnd() * 2, low: Math.min(o, p0) - rnd() * 2, close: p0, volume: 50 }; });
const at = (i) => new Date(ALL[N + i].time * 1000).toISOString(), px = (i) => ALL[N + i].close;
const rows = [{ at: at(-60), goldDay: 0.8, fields: [{ name: 'Core CPI m/m', unit: '%', exp: '0.3%', actual: 0.2, prev: 0.3, surprise: -0.1 }] }, ...Array.from({ length: 30 }, (_, i) => ({ at: new Date((now - (i + 2) * 30 * 86400) * 1000).toISOString(), goldDay: i % 3 - 1, fields: [{ name: 'Core CPI m/m', unit: '%', exp: '0.3%', actual: 0.3, prev: 0.3, surprise: i % 2 ? 0.1 : -0.1 }] }))];
const J = Array.from({ length: 24 }, (_, i) => ({ symbol: 'XAUUSD', side: i % 2 ? 'sell' : 'buy', lots: 0.1, entry: px(-50 + i) + 1, exit: px(-48 + i), stop: px(-50 + i) - 20 * (i % 2 ? -1 : 1), net: i % 3 ? 12 : -9, ccy: 'USD', openedAt: at(-50 + i), closedAt: at(-48 + i), setup: 'QM' }));
(async () => { const b = await chromium.launch(); try { for (const w of [1366, 390]) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 860 }, hasTouch: ph, isMobile: ph }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(9000);
  await p.addInitScript(() => { if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, cells: [{ k: 'xau', tf: '15m' }], xt: true, ind: [] })); });
  await p.route('**/*', async (r) => { const u = new URL(r.request().url()), q = u.searchParams; if (u.origin !== BASE) return r.abort();
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'viewer', perms: {} } } }); if (u.pathname === '/api/trade-journal') return r.fulfill({ json: { entries: J } });
    if (u.pathname === '/cdata/macro/redfolder.json') return r.fulfill({ json: { study: { CPI: { rows }, PPI: { rows: [{ ...rows[0], at: at(-14) }, ...rows.slice(1)] } } } }); if (u.pathname === '/cdata/macro/events.json') return r.fulfill({ json: [{ key: 'USD|Non-Farm Payrolls', at: new Date((t1 + 3 * s0) * 1000).toISOString(), forecast: '50K', previous: '60K', actual: null }] });
    if (u.pathname === '/md/bars') { const to = +(q.get('to') || q.get('before') || 9e12), L = SEC[q.get('tf')] === 900 || !q.get('tf') ? ALL : ALL.filter((x) => x.time % (SEC[q.get('tf')] || 3600) === 0); return r.fulfill({ json: { bars: L.filter((x) => x.time < to).slice(-Math.min(5000, +(q.get('n') || 500))) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  await p.goto(BASE + '/charts-pro.html'); await p.waitForSelector('.cp-x .nf'); await p.waitForTimeout(400); const shot = (n) => SH && p.screenshot({ path: `${SH}/${n}-${w}.png` });
  const F = ph ? 'PPI' : 'CPI', flags = await p.locator('.cp-x .nf').evaluateAll((L) => L.map((x) => [x.textContent, x.className])); assert.ok(flags.some((f) => f[0] === F)); await shot('plus');
  await p.locator('.cp-x .nf', { hasText: F }).last().click(); let t = await p.innerText('.cx-pop'); assert.match(t, /0\.2%/); assert.match(t, /earlier release days/); assert.match(t, /not a forecast/); await shot('news'); await p.keyboard.press('Escape');
  // a phone opens on fewer candles: the older trades come in with Zoom out
  if (ph) for (let i = 0; i < 6 && !(await p.locator('.cp-x .tm').count()); i++) { await p.getByRole('button', { name: 'Zoom out' }).click(); await p.waitForTimeout(250); } await p.waitForSelector('.cp-x .tm');
  const tools = async (k) => { if (ph) { await p.click('.cp-tabs button:last-child'); await p.click('.cp-pop [data-k="tools"], .cp-pop button:has-text("Tools:")'); } else await press(p, 'shot'); await p.click(`[data-t="${k}"]`); };
  await tools('trades'); await p.waitForSelector('.cx-k'); t = await p.innerText('.cx-rv'); assert.match(t, /Nothing stands out yet/); assert.match(t, /24/); await shot('trades'); await p.keyboard.press('Escape');
  await tools('similar'); await p.click('.cx-sm [data-go]'); await p.waitForSelector('.cx-sm .cx-v', { timeout: 15000 }); t = await p.innerText('.cx-sm'); assert.match(t, /stretches searched/); await shot('similar'); if (await p.locator('.cx-l button').count()) { await p.locator('.cx-l button').first().click(); await p.waitForTimeout(300); }
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  if (!ph) {
    // a move picked on the chart with two clicks
    await tools('similar'); await p.click('.cx-sm [data-p]'); const bx = await p.locator('.cp-host').first().boundingBox(); await p.mouse.click(bx.x + bx.width * 0.35, bx.y + 200); await p.waitForTimeout(400); await p.mouse.click(bx.x + bx.width * 0.55, bx.y + 200); await p.waitForSelector('.cx-sm .cx-v, .cx-sm [role=status]', { timeout: 15000 }); assert.match(await p.innerText('.cx-sm'), / to /); await p.keyboard.press('Escape');
    // the replay stands before the release: no result, no trade that had not closed
    await p.reload(); await p.waitForSelector('.cp-x .tm'); const seen = await p.locator('.cp-x .tm').count(); await p.click('#cp-b-rp'); const y = await p.locator('.cp-x .nf', { hasText: 'CPI' }).last().boundingBox(); await p.mouse.click(y.x - 60, bx.y + 250); await p.waitForFunction(() => cpState().cells[0].replay);
    await p.waitForTimeout(500); assert.equal(await p.locator('.cp-x .tm').count(), 0, 'no trade from after the replay\'s candle (' + seen + ' before)'); const cpi = p.locator('.cp-x .nf.soon', { hasText: 'CPI' }); assert.ok(await cpi.count(), 'the release is known to be coming'); await cpi.last().click(); t = await p.innerText('.cx-pop'); assert.match(t, /result is hidden/); assert.ok(!/0\.2%/.test(t), t); await shot('replay');
    // the walk-forward check
    await p.reload(); await p.waitForSelector('.cp-x .nf'); await tools('strat'); await p.click('[data-run]'); await p.waitForSelector('[data-walk]', { timeout: 20000 }); await p.click('[data-walk]'); await p.waitForSelector('[data-walkcard]', { timeout: 50000 }); t = await p.innerText('[data-run-result]'); assert.match(t, /Unseen part/i); await p.locator('[data-walkcard]').scrollIntoViewIfNeeded(); await shot('walk'); }
  assert.deepEqual(errs, []); await c.close(); } console.log('PASS news, trades, similar moves and walk forward'); } finally { await b.close(); } })().catch(async (e) => { console.error('FAIL', e.message.slice(0, 700), (e.stack.match(/charts-pro-plus\.cjs:\d+/) || [''])[0]); process.exit(1); });
