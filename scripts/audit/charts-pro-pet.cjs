// The pet's hands on the charts in a browser: a request made on another page opens the charts and carries on there, each step is really on the
// chart, "undo that" puts everything back and leaves the member's own line alone (22 Dec 2026). Uses out/ on $PORT, made-up candles.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, now = Date.parse('2026-12-16T12:00:00Z') / 1000;   // a fixed Wednesday noon, for the page's clock too: no run meets midnight or a weekend
const PRO = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../out/charts-pro.html'), 'utf8');
const mid = (s) => (s === 'eurusd' ? 1.16 : s === 'xag' ? 50 : s === 'nas100' ? 24000 : 3600);
const candles = (s, tf, n, to) => { const d = SEC[tf] || 3600, end = Math.floor(Math.min(now, to) / d) * d, m = mid(s); return Array.from({ length: n }, (_, i) => { const t = end - (n - 1 - i) * d, f = (x) => m * (1 + 0.01 * Math.sin(x / 40000)); const o = f(t), c = f(t + d); return { time: t, open: o, high: Math.max(o, c) + m * 0.001, low: Math.min(o, c) - m * 0.001, close: c, volume: 50 }; }); };
(async () => { const b = await chromium.launch(); try { for (const w of process.env.W ? [+process.env.W] : [1366, 390]) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 860 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'UTC' }); await c.clock.install({ time: now * 1000 }); const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  // what the companion says unasked is switched off (its own "stop volunteering"): the remark runs on a timer and could land where a reply is awaited
  await p.addInitScript(() => { if (!localStorage.getItem('aureum.saturn.proactive.v1:macro')) localStorage.setItem('aureum.saturn.proactive.v1:macro', JSON.stringify({ quiet: true })); if (!localStorage.getItem('cp-state')) { localStorage.setItem('cp-state', JSON.stringify({ n: 1, cells: [{ k: 'eurusd', tf: '1h' }], ind: [] })); localStorage.setItem('ms-dr-xau', JSON.stringify([{ type: 'h', price: 3611 }])); } });
  await p.route('**/*', async (r) => { const u = new URL(r.request().url()), q = u.searchParams; if (u.origin !== BASE) return r.abort();
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'macro', name: 'Macro', role: 'viewer', perms: {} } } });
    // two hours ahead: later the same day for "get me ready", and too far off for the half-hour heads-up
    if (u.pathname === '/cdata/macro/events.json') return r.fulfill({ json: [{ key: 'USD|CPI m/m', at: new Date((now + 7200) * 1000).toISOString() }] });
    if (u.pathname === '/md/bars') return r.fulfill({ json: { bars: candles(q.get('sym'), q.get('tf'), Math.min(1500, +(q.get('n') || 500)), +(q.get('to') || 9e12)) } });
    if (u.pathname === '/pro') return r.fulfill({ contentType: 'text/html', body: PRO });
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const field = p.locator('#aureumCompanion form textarea').first();
  const ask = async (q) => { if (!(await field.isVisible())) await p.locator('.ac-pet').first().click(); await field.fill(q); await field.press('Enter'); };
  const last = () => p.locator('[data-role=assistant]').last().innerText();
  const said = async (re) => { await p.waitForFunction((s) => new RegExp(s).test([...document.querySelectorAll('[data-role=assistant]')].pop()?.innerText || ''), re.source, { timeout: 20000 }).catch(async () => { throw Error('expected ' + re + ' but read: ' + (await last().catch(() => 'nothing'))); }); return last(); };
  const st = () => p.evaluate(() => ({ ...cpState(), lines: MSDraw.saved('xau').map((d) => d.price) }));
  await p.goto(BASE + '/toolbox.html'); await p.locator('.ac-pet').first().waitFor();
  await ask('open gold 15m, add rsi and ema 200, mark yesterday’s high and low'); await said(/Opening the 15-minute Gold chart/); await p.waitForURL(/\/pro\?s=xau&tf=15m/);
  const t = await said(/previous day high/); assert.match(t, /added RSI/); assert.match(t, /3,\d\d\d\.\d/); assert.equal(await p.evaluate(() => msDrawState().sel), null, 'no edit bar for a line the pet drew'); assert.match(t, /added EMA|Exponential average/);
  let s = await st(); assert.equal(s.cells[0].k + s.cells[0].tf, 'xau15m'); assert.deepEqual(s.ind.slice().sort(), ['ema', 'rsi']); assert.equal(s.lines.length, 3);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/pet-${w}.png` });
  await ask('undo that'); await said(/Undone\. The chart/); s = await st(); assert.deepEqual(s.ind, []); assert.deepEqual(s.lines, [3611], 'the member’s own line stays');
  await ask('gold, silver and nasdaq side by side'); await said(/Showing Gold|Showing XAU/); s = await st(); assert.equal(s.n, 3); assert.deepEqual(s.cells.slice(0, 3).map((x) => x.k), ['xau', 'xag', 'nas100']);
  await ask('undo that'); await said(/Undone/); assert.equal((await st()).n, 1);
  await ask('draw a line at 99999'); await said(/far from the price/); assert.equal((await st()).lines.length, 1);
  await ask('start a replay from 2 days ago'); await said(/Replay started/); assert.ok((await st()).cells[0].replay);
  await ask('mark last week'); await said(/replay is running/); await ask('exit replay'); await said(/back on live/);
  await ask('save this layout as Test'); await said(/Saved this layout/); await ask('open silver 1h'); await said(/Showing/); await ask('open layout Test'); await said(/Opened your layout/); assert.equal((await st()).cells[0].k, 'xau');
  await ask('save routine morning: open gold 1h, add vwap'); await said(/2 steps/); await ask('run morning routine'); await said(/added VWAP/); assert.equal((await st()).cells[0].tf, '1h');
  await ask('buy gold'); await said(/never place/);
  await ask('get me ready for gold'); const g = await said(/previous day high[\s\S]*/); assert.match(g, /last week low/); assert.match(g, /CPI/);
  // the Explore switches, tap-next buttons and a plain word when the conversation cannot be reached (23 Dec 2026)
  await ask('turn on trap spotter'); await said(/trap spotter is on/); assert.match(await p.evaluate(() => localStorage.getItem('cp-ideas')), /"traps":true/); await ask('undo that'); await said(/Undone/); assert.doesNotMatch(await p.evaluate(() => localStorage.getItem('cp-ideas')), /"traps":true/);
  await ask('mark the structure'); await said(/structure is marked/); await ask('zoom out'); await said(/Further out/); await ask('gold price'); await said(/Gold is/); const nx = p.locator('.ac-next button'); assert.equal(await nx.count(), 3);
  await nx.nth(1).click(); await said(/levels \(price/); await ask('i lost three in a row'); await said(/Step away/); assert.equal(await p.locator('.ac-next').count(), 1, 'one set of buttons at a time');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert.deepEqual(errs, []); await c.close();
} console.log('PASS the pet acts on the charts, carries on across pages and takes it back'); } finally { await b.close(); } })().catch((e) => { console.error('FAIL', e.message.slice(0, 900), (e.stack.match(/charts-pro-pet\.cjs:\d+/) || [''])[0]); process.exit(1); });
