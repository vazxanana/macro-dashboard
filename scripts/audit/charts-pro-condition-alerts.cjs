// Condition alerts on Charts Pro (24 Dec 2026): the form, the list and the site's own handler and timer (api/push.js on a database in memory). out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const P = require('../../api/push.js'), S = require('../../api/_session.js'), BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const candles = (s, n, end) => { const L = []; for (let t = Math.ceil((end - n * s) / s) * s; t < end; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return L; };
const d1 = () => { const db = new DatabaseSync(':memory:'), st = (q, a = []) => ({ bind: (...x) => st(q, x), run: async () => ({ meta: { changes: Number(db.prepare(q).run(...a).changes) } }), first: async () => db.prepare(q).get(...a) || null, all: async () => ({ results: db.prepare(q).all(...a) }) }); return { prepare: (q) => st(q), batch: async (L) => { for (const x of L) await x.run(); } }; };
S.fromRequest = async () => ({ u: 'ann' }); S.sameOrigin = () => true;
async function run(b, w, guest) {
  const ph = w < 700, db = d1(), env = { SESSION_SECRET: 'a-test-secret-of-enough-length' }, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript(() => { if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'rsi', p: { n: 9 } }, { t: 'ema', p: { n: 100 } }] })); });
  await c.route('**/*', async (r) => { const q = r.request(), u = new URL(q.url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: guest ? null : { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/api/push') { let code = 200, j; await P.handle({ method: q.method(), headers: {}, query: Object.fromEntries(u.searchParams), body: q.postData() }, { setHeader() {}, status(x) { code = x; return this; }, json(x) { j = x; } }, { env, db }); return r.fulfill({ status: code, json: j }); }
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000); return r.fulfill({ json: { bars: candles(s, +(u.searchParams.get('n') || 500), z).filter((x) => x.time >= +(u.searchParams.get('from') || 0)) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await p.waitForSelector('[data-ind="0"]', { timeout: 12000 }); await p.waitForTimeout(700);
  const shot = async (n) => { if (SH) { await p.waitForTimeout(350); await p.screenshot({ path: `${SH}/${n}-${w}.png` }); } };
  const tools = async () => { if (ph) { await p.locator('[data-tab="more"]:visible').first().click(); await p.locator('#cp-pop button', { hasText: /^\s*Tools:/ }).first().click(); } else await p.locator('#cp-b-shot').click(); await p.locator('[data-t="alerts"]').click(); };
  await tools(); await p.locator('[data-cnew]').click();
  if (guest) { assert.match(await p.locator('#cp-pop').innerText(), /Sign in/); assert.deepEqual(errs, []); await c.close(); return; }
  // it starts from the indicator on the chart, with its own length
  assert.equal(await p.locator('[data-side="a"][data-p="n"]').inputValue(), '9'); assert.match(await p.locator('.cnow').innerText(), /RSI 9 crosses below 30[\s\S]*became true \d+ times/);
  await p.locator('[data-num]').fill(''); assert.equal(await p.locator('[data-make]').isDisabled(), true); await p.locator('[data-num]').fill('45');
  await p.locator('[data-cadd]').click(); assert.match(await p.locator('.cnow b').innerText(), /^RSI 9 crosses below 45 and price is above EMA 200$/);
  const e = p.locator('.cq').nth(1).locator('[data-p="n"]'); await e.fill('50'); await e.press('Tab'); assert.match(await p.locator('.cnow b').innerText(), /EMA 50$/);
  await shot('cond-form');
  const d = await p.evaluate(() => { const L = document.querySelector('#cp-pop'); return { over: L.scrollWidth > L.clientWidth + 3, page: document.documentElement.scrollWidth > innerWidth, off: L.getBoundingClientRect().bottom > innerHeight + 1, small: [...L.querySelectorAll('*')].filter((q) => q.offsetWidth && q.textContent && parseFloat(getComputedStyle(q).fontSize) < 12).length, low: matchMedia('(pointer: coarse)').matches ? [...L.querySelectorAll('button, select, input[type="number"]')].filter((q) => q.offsetWidth && q.getBoundingClientRect().height < 43.5).map((q) => q.outerHTML.slice(0, 60)) : [] }; });
  assert.deepEqual(d, { over: false, page: false, off: false, small: 0, low: [] });
  await p.locator('[data-cx="1"]').click(); await p.locator('[data-op]').selectOption('above'); await p.locator('[data-num]').fill('0'); await p.locator('[data-side="a"]').first().selectOption('px');
  assert.match(await p.locator('.cnow').innerText(), /^Price is above 0[\s\S]*True on the last finished candle/); await p.locator('[data-make]').click(); await p.waitForSelector('.al.cd li'); assert.match(await p.locator('.al.cd li').innerText(), /Price is above 0/); await shot('cond-list');
  // the timer finds one that comes true; the open page says it once
  await p.locator('[data-cnew]').click(); await p.locator('[data-side="a"]').first().selectOption('px'); await p.locator('[data-op]').selectOption('up'); await p.locator('[data-num]').fill('10'); await p.locator('[data-make]').click(); await p.waitForFunction(() => document.querySelectorAll('.al.cd li').length === 2);
  const h = Math.floor(Date.now() / 3600e3) * 3600, at = (h + 3600 + 60) * 1000, io = { bars: async () => [5, 5, 5, 20].map((v, i) => ({ time: h + (i - 3) * 3600, open: v, high: v, low: v, close: v })), notices: async () => [], week: async () => null, health: async () => null, users: async () => ({}) };
  await P.run(env, { db, io, now: at }); await p.evaluate(() => { window.SAID = []; window.msAlertSay = (m) => window.SAID.push(m); }); await p.keyboard.press('Escape'); if (await p.locator('#cp-pop').isVisible()) await p.mouse.click(5, 5); await tools();
  await p.waitForFunction(() => /Fired/.test(document.querySelector('.al.cd')?.innerText || '')); assert.deepEqual((await p.evaluate(() => window.SAID)).filter((x) => /crosses above 10/.test(x)).length, 1);
  await p.locator('.al.cd [data-crm]').first().click(); await p.waitForFunction(() => document.querySelectorAll('.al.cd li').length === 1); assert.equal((await p.evaluate(() => window.SAID)).length, new Set(await p.evaluate(() => window.SAID)).size, 'said once');
  assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(), R = await Promise.allSettled([run(b, 1440), run(b, 390), run(b, 1280, true)]); await b.close(); const bad = R.map((r, i) => r.status === 'rejected' && `${['1440', '390', 'guest'][i]}: ${r.reason.message}`).filter(Boolean); console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'PASS condition alerts'); process.exit(bad.length ? 1 : 0); })();
