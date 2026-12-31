// Saturn makes an indicator from plain words on the real chart page: preview, approve, change in words, undo. Uses out/ on $PORT, made-up candles.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, now = Date.parse('2026-12-15T12:00:00Z') / 1000;   // a fixed Tuesday noon, for the page's clock too: the made-up candles are the same on every run
const PRO = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../out/charts-pro.html'), 'utf8');
const mid = (s) => (s === 'eurusd' ? 1.16 : s === 'nas100' ? 24000 : 3600), wave = (t) => 0.012 * Math.sin(t / 90000) + 0.004 * Math.sin(t / 17000) + 0.0015 * Math.sin(t / 2900);
const candles = (s, tf, n, to) => { const d = SEC[tf] || 3600, m = mid(s), out = []; for (let t = Math.floor(Math.min(now, to) / d) * d; out.length < n; t -= d) { const w = new Date(t * 1000).getUTCDay(); if (w === 0 || w === 6) continue; const o = m * (1 + wave(t)), c = m * (1 + wave(t + d)); out.push({ time: t, open: o, high: Math.max(o, c) + m * 0.0006, low: Math.min(o, c) - m * 0.0006, close: c, volume: 50 }); } return out.reverse(); };
(async () => { const b = await chromium.launch(), times = []; try { for (const w of process.env.W ? [+process.env.W] : [1366, 390]) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 860 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'UTC' }); await c.clock.install({ time: now * 1000 }); const p = await c.newPage(), errs = [], posts = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  // what the companion says unasked is switched off (its own "stop volunteering"): the remark runs on a timer and could be read as the answer
  await p.addInitScript(() => { if (!localStorage.getItem('aureum.saturn.proactive.v1:owner')) localStorage.setItem('aureum.saturn.proactive.v1:owner', JSON.stringify({ quiet: true })); if (!localStorage.getItem('cp-state')) { localStorage.setItem('cp-state', JSON.stringify({ n: 1, cells: [{ k: 'xau', tf: '1h' }], ind: [] })); localStorage.setItem('ms-dr-xau', JSON.stringify([{ type: 'h', price: 3611 }])); } });
  await p.route('**/*', async (r) => { const q0 = r.request(), u = new URL(q0.url()), q = u.searchParams; if (u.origin !== BASE) return r.abort(); if (q0.method() !== 'GET') posts.push(u.pathname + ' ' + (q0.postData() || '').slice(0, 200));
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'owner', name: 'Owner', role: 'admin', perms: {} } } });
    if (u.pathname === '/cdata/macro/events.json') return r.fulfill({ json: [{ key: 'USD|CPI m/m', at: new Date((now + 3600) * 1000).toISOString() }] });
    if (u.pathname === '/md/bars') return r.fulfill({ json: { bars: candles(q.get('sym'), q.get('tf'), Math.min(1500, +(q.get('n') || 500)), +(q.get('to') || 9e12)) } });
    if (u.pathname === '/pro') return r.fulfill({ contentType: 'text/html', body: PRO });
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const field = p.locator('#aureumCompanion form textarea').first();
  const say = async (q, re) => { if (!(await field.isVisible())) await p.locator('.ac-pet').first().click(); await p.evaluate(() => document.querySelectorAll('[data-role=assistant]').forEach((x) => { x.dataset.old = '1'; })); const t0 = Date.now(); await field.fill(q); await field.press('Enter');
    await p.waitForFunction(() => { const a = [...document.querySelectorAll('[data-role=assistant]')].pop(); return a && !a.dataset.old && document.querySelector('#aureumCompanion')?.dataset.working !== 'true'; }, null, { timeout: 25000 }).catch(() => { throw Error('no answer to: ' + q); });
    times.push(Date.now() - t0); const t = await p.locator('[data-role=assistant]').last().innerText(); assert.match(t, re, q); if (process.env.TALK) console.log('> ' + q + '\n' + t + '\n'); return t; };
  const st = () => p.evaluate(() => ({ ind: cpState().ind, cells: cpState().cells.map((x) => x.k + x.tf), act: cpState().act, draws: MSDraw.saved('xau').map((d) => d.type), scripts: CPS.list().length }));
  await p.goto(BASE + '/pro?s=xau&tf=1h'); await p.locator('.ac-pet').first().waitFor(); await p.waitForFunction(() => window.AureumSaturnIndicators && window.msCharts?.list?.[0]?.bars?.().length > 50);
  const code = () => p.evaluate(() => CPS.list().map((x) => x.code));
  await say('make an indicator that marks candles where volume is twice its average', /average of how many candles\? Nothing was made/);
  await say('make an indicator that marks a pin bar', /I don’t know “pin bar”/); assert.deepEqual([(await st()).ind, (await st()).scripts], [[], 0]);
  const t = await say('make an indicator that shows when rsi is below 30 and price is above the 50 ema', /Preview, not on the chart yet[\s\S]*RSI 14 is below 30 and close is above EMA 50[\s\S]*would have marked \d+/);
  let s = await st(); assert.deepEqual([s.ind, s.scripts], [[], 0], 'a preview adds nothing');
  await say('approve?', /without a question/); assert.equal((await st()).scripts, 0);
  await say('make an indicator that shows when rsi is below 30 and price is above the 50 ema', /Preview/);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ind-${w}.png` });
  await say('approve', /Applied/); s = await st(); assert.deepEqual([s.ind, s.scripts], [['custom'], 1]); assert.match((await code())[0], /s1 < 30/);
  await say('change 30 to 40', /Changed: RSI threshold is now 40[\s\S]*below 40/); assert.match((await code())[0], /s1 < 30/, 'the chart keeps the old one until approval');
  await say('use sma instead', /SMA averages/); await say('undo', /version before/); await say('approve', /Applied/); s = await st(); assert.deepEqual([s.ind, s.scripts], [['custom'], 1]); assert.match((await code())[0], /s1 < 40[\s\S]*|ta\.ema/); assert.match((await code())[0], /ta\.ema\(close, 50\)/);
  await say('undo', /version before is back/); assert.match((await code())[0], /s1 < 30/); assert.equal((await st()).ind.length, 1);
  await say('undo', /Removed/); s = await st(); assert.deepEqual([s.ind, s.scripts], [[], 0]);
  await say('create an indicator of the difference between ema 20 and ema 50 as a histogram', /pane of its own/); await say('make it red', /Changed: colour red/); await say('yes', /Applied/); assert.match((await code())[0], /color\.red, style=plot\.style_histogram/);
  await say('create an indicator showing 2 atr bands around the ema 20', /middle ± 2 × ATR 14/); await say('cancel', /Dropped/); assert.equal((await st()).scripts, 1);
  // the planner keeps its own crosses
  await say('make me an indicator that marks the ema 9 and 21 cross', /Plan ready|Nothing is drawn yet/); await say('cancel', /Dropped/);
  assert.ok(!posts.some((x) => /order|trade|ctrader/i.test(x)), posts.join('\n')); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert.deepEqual(errs, []); await c.close();
} console.log('PASS indicators from plain words: preview, approve, change, undo on the real page'); } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
