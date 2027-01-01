// Saturn's chart planner on the real chart page (29 Dec 2026): one message becomes a plan, nothing is drawn before "approve", every part is then
// on the chart as an editable drawing, one word changes one part, undo takes back only that, also after a reload. Uses out/ on $PORT, made-up candles.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }, now = Date.parse('2026-12-15T12:00:00Z') / 1000;   // a fixed Tuesday noon, for the page's clock too: the made-up candles are the same on every run (on some dates they hold no demand zone)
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
  // the exact day / zone / EMA / RSI sentence belongs to the established composite study (assets/pet-tasks.js ownsRequest): the planner's own
  // journey starts from the same request in words that study does not claim
  const study = 'mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50';
  const full = 'on this chart mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50';
  await p.goto(BASE + '/pro?s=xau&tf=1h'); await p.locator('.ac-pet').first().waitFor(); await p.waitForFunction(() => window.AureumSaturnPlanner && window.msCharts?.list?.[0]?.bars?.().length > 50);
  await say(study, /composite|consecutive completed bars|previous UTC day/i); assert.doesNotMatch(await p.locator('[data-role=assistant]').last().innerText(), /Nothing is drawn yet/); await say('cancel composite', /./);
  await say(full, /Nothing is drawn yet/); let s = await st(); assert.deepEqual([s.draws, s.ind], [['h'], []], 'a preview draws nothing');
  await say('approve?', /without a question/); assert.equal((await st()).draws.length, 1);
  await say('approve', /checked each one[\s\S]*CPI/); s = await st(); assert.deepEqual(s.draws, ['h', 'hr', 'x', 'hr', 'x', 'r', 'x']); assert.deepEqual(s.ind.slice().sort(), ['custom', 'ema', 'ema']); assert.equal(s.scripts, 1);
  assert.equal(await p.evaluate(() => msDrawState().sel), null, 'no edit bar for a drawing Saturn made');
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/planner-${w}.png` });
  await say('just change the slow one to 55', /EMA 55/); await say('do it', /Done/); assert.match(await p.evaluate(() => CPS.list()[0].code), /close, 55/); s = await st(); assert.equal(s.ind.length, 3); assert.equal(s.scripts, 1);
  await say('undo only your last change', /Put back/); assert.match(await p.evaluate(() => CPS.list()[0].code), /close, 50/);
  await p.reload(); await p.waitForFunction(() => window.AureumSaturnPlanner && window.msCharts?.list?.[0]?.bars?.().length > 50); assert.equal((await st()).draws.length, 7, 'kept over a reload');
  await say('undo your last change', /Taken back/); s = await st(); assert.deepEqual([s.draws, s.ind, s.scripts], [['h'], [], 0], 'only the member’s own line is left');
  // the drawings are native: one the member changed is kept
  await say('last 3 demand zones, support and resistance, the fib of the last swing and a trend line', /Plan ready/); await say('approve', /Done/); const n = (await st()).draws.length; assert.ok(n > 6);
  await p.evaluate(() => { const L = MSDraw.saved('xau'), i = L.findIndex((d) => d.type === 'r'); L[i].cc = '#ff0000'; MSDraw.unselect(); }); await say('undo', /Left in place: 1 drawing/); assert.deepEqual((await st()).draws, ['h', 'r']);
  // one question, another chart, and an order that is never taken
  await say('mark ema crosses and the london range', /Which two averages/); await say('9 and 21', /Plan ready/); await say('cancel', /Dropped/);
  await say('nasdaq 15m: demand zone, vwap and asia high low', /NAS100 15m/); await say('approve', /Done/); assert.equal((await st()).cells[0], 'nas10015m'); await say('undo', /Taken back/);
  await say('open gold 1h', /Showing/); await say('mark yesterday high and low, demand, then buy 1 lot of gold', /never place or change orders/); await say('no', /Dropped/);
  if (!ph) { await say('gold and nasdaq side by side', /Showing/); await say('on panel 2 box the last 20 candles and add vwap', /panel 2/); await say('approve', /Done/); assert.equal((await st()).act, 1); assert.ok(await p.evaluate(() => MSDraw.saved('nas100').some((d) => d.type === 'r'))); }
  assert.ok(!posts.some((x) => /order|trade|ctrader/i.test(x)), posts.join('\n')); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert.deepEqual(errs, []); await c.close();
} times.sort((a, z) => a - z); console.log(`PASS the planner draws, edits and takes back on the real page; ${times.length} answers, median ${times[times.length >> 1]} ms, 95th ${times[Math.floor(times.length * 0.95)]} ms`); } finally { await b.close(); } })().catch((e) => { console.error('FAIL', e.message.slice(0, 1500), (e.stack.match(/saturn-planner\.cjs:\d+/) || [''])[0]); process.exit(1); });
