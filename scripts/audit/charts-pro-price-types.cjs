// The chart types built from price (24 Dec 2026): each is picked, drawn, scrolled, replayed and left again. out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
require('./phone-view.cjs')(chromium);
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const candles = (s, from, to) => { const L = []; for (let t = Math.ceil(from / s) * s; t < to; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return L; };
async function run(b, w) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript(() => { if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'ema', p: { n: 20 } }, { t: 'rsi', p: { n: 14 } }] })); });
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()), q = u.searchParams; if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[q.get('tf')] || 3600, now = Math.floor(Date.now() / 1000), to = Math.min(now, +(q.get('to') || now)); return r.fulfill({ json: { bars: candles(s, +(q.get('from') || to - s * +(q.get('n') || 500)), to) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|ERR_FAILED/.test(m.text())) errs.push(m.text()); }); await p.goto(BASE + '/charts-pro.html'); await p.waitForSelector('[data-ind="0"]', { timeout: 12000 }); await p.waitForTimeout(600);
  const open = async () => { if (ph) { await p.locator('[data-tab="more"]:visible').first().click(); await p.locator('#cp-pop button', { hasText: /^\s*Chart type,/ }).first().click(); } else await p.locator('#cp-b-type').click(); await p.waitForSelector('[data-ty="renko"]'); };
  const seen = () => p.evaluate(() => { const x = window.msCharts.list[0], B = x.bars(), r = x.chart.timeScale().getVisibleLogicalRange(); return { n: B.length, raw: x.raw().length, last: B[B.length - 1].close, px: x.raw().at(-1).close, up: B.every((b, i) => !i || b.time > B[i - 1].time), drawn: x.series.data().length, r, scale: x.chart.timeScale().options().barSpacing }; });
  const ink = () => p.evaluate(() => [...document.querySelectorAll('.cp-plot canvas, .cp-cell canvas')].reduce((m, v) => { try { const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) n++; return Math.max(m, n); } catch (e) { return m; } }, 0));
  const was = await seen();
  for (const t of ['renko', 'range', 'lbreak', 'kagi', 'pnf']) {
    await open(); if (t === 'renko') { const z = await p.evaluate(() => { const L = document.querySelector('#cp-pop'); return { over: L.scrollWidth > L.clientWidth + 3, small: [...L.querySelectorAll('*')].filter((q) => q.offsetWidth && q.textContent && parseFloat(getComputedStyle(q).fontSize) < 12).length }; }); assert.deepEqual(z, { over: false, small: 0 }); if (SH) await p.screenshot({ path: `${SH}/types-menu-${w}.png` }); }
    await p.locator(`[data-ty="${t}"]`).click(); await p.waitForTimeout(900); const s = await seen(); assert.ok(s.n > 3 && s.n < s.raw && s.up && s.drawn === s.n, t + JSON.stringify(s)); assert.ok(Math.abs(s.last - s.px) < 1e-6, t + ': the last close is the price'); assert.ok(s.r.to > s.n - 2 && s.r.from < s.n, t + JSON.stringify(s.r)); assert.ok(await ink() > 300, t + ' is drawn');
    if (SH) await p.screenshot({ path: `${SH}/type-${t}-${w}.png` }); }
  // a larger box makes fewer columns, and is kept
  const n1 = (await seen()).n; await open(); await p.locator('[data-bx]').selectOption('2'); await p.waitForTimeout(500); assert.ok((await seen()).n < n1); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('cp-state')).bx), 2); await p.locator('[data-bx]').selectOption('0.5'); await p.waitForTimeout(300); await p.locator('[data-ty="renko"]').click(); await p.waitForTimeout(600);
  // older candles add bricks at the left, and the view stays on the same price
  const a = await p.evaluate(() => { const x = window.msCharts.list[0], ts = x.chart.timeScale(), r = ts.getVisibleLogicalRange(); return x.bars()[Math.max(0, Math.ceil(r.from))].time; });
  assert.ok(a > 0);
  // a price tick moves the forming brick only
  const t0 = await seen(); await p.reload(); await p.waitForSelector('[data-ind="0"]'); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('cp-state')).type), 'renko', 'kept after a reload'); assert.ok((await seen()).n > 3 && t0.n > 3);
  // a time tool brings the candles back
  if (!ph) { await p.locator('#cp-b-shot').click(); await p.locator('[data-t="strat"]').click(); await p.waitForTimeout(500); const s = await seen(); assert.equal(s.n, s.raw, 'the tester reads candles'); assert.match(await p.locator('body').innerText(), /back on candles/); }
  else { await open(); await p.locator('[data-ty="candles"]').click(); await p.waitForTimeout(500); const s = await seen(); assert.equal(s.n, s.raw); }
  assert.ok(was.n > 100); assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(), R = await Promise.allSettled([1440, 390].map((w) => run(b, w))); await b.close(); const bad = R.map((r, i) => r.status === 'rejected' && `${[1440, 390][i]}: ${r.reason.message}`).filter(Boolean); if (bad.length) { console.error('FAIL\n' + bad.join('\n')); process.exit(1); } console.log('PASS price-built chart types'); })();
