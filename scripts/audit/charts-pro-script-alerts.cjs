// A script's own alerts on Charts Pro: listed, switched on, said on a live tick and on a closed candle, once each (24 Dec 2026). out/ on $PORT, made-up candles. SHOTS=dir keeps a picture.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const CODE = `//@version=6
indicator("Alarm", overlay=true)
plot(ta.sma(close, 3), "Avg")
alertcondition(close > 9000, "Too high", "{{ticker}} closed at {{close}}, avg {{plot(\\"Avg\\")}}")
alertcondition(close < 0, "Never", "never")
if close > 9000
    alert("Now above: " + str.tostring(close))
if barstate.islast
    log.info("Seen {0}", bar_index)
`;
async function run(b, w, dark) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript((code) => { const D0 = Date.now; window.OFF = 0; Date.now = () => D0() + window.OFF; window.ESL = []; window.EventSource = class { constructor(u) { this.u = u; window.ESL.push(this); } addEventListener() {} close() { this.closed = true; } };  for (const who of ['ann', 'Ann']) localStorage.setItem('ms-scripts-' + who, JSON.stringify([{ id: 'til1', name: 'Alarm', lang: 'pine', code, at: 1 }])); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'custom', p: {}, sid: 'til1' }] })); }, CODE);
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), n = +(u.searchParams.get('n') || 500), a = Math.max(+u.searchParams.get('from') || 0, z - n * s), L = []; for (let t = Math.ceil(a / s) * s; t < z; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return r.fulfill({ json: { bars: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await p.waitForTimeout(3500); 
  const tick = (v, off = 0) => p.evaluate(([v, off]) => { window.OFF = off; const t = Math.floor(Date.now() / 1000); for (const e of window.ESL) if (!e.closed && e.onmessage) e.onmessage({ data: JSON.stringify({ b: v - 0.1, a: v + 0.1, t }) }); }, [v, off]);
  const said = () => p.locator('#ms-toasts .ms-toast').allInnerTexts(), open = async () => { await press(p, 'shot'); await p.locator('.cp-pop [data-t="alerts"]').click(); };
  // prices keep coming, as they do live: a busy page skips a tick and reads the next one
  const ticks = async (v, off, n) => { for (let j = 0; j < 30; j++) { await tick(v, off); await p.waitForTimeout(300); if (n != null && (await said()).length >= n) break; if (n == null && j > 5) break; } };
  await open(); const boxes = p.locator('.sal input'); assert.deepEqual(await p.locator('.sal .snd').allInnerTexts().then((L) => L.map((x) => x.trim())), ['Too high', 'Never', 'Its own alert() messages']);
  await boxes.nth(0).check(); await boxes.nth(2).check(); if (SH) await p.screenshot({ path: `${SH}/script-alerts.png` }); await p.keyboard.press('Escape');
  await ticks(3500, 0); assert.deepEqual(await said(), [], 'nothing old is said');
  await ticks(9100, 0, 1); let L = await said(); assert.equal(L.length, 1, 'alert() speaks on the tick: ' + L); assert.match(L[0], /Alarm[\s\S]*Now above: 9100/);
  await ticks(9150, 0); assert.equal((await said()).length, 1, 'once a candle');
  await ticks(3500, 3600e3, 2); L = await said(); assert.ok(L.some((x) => /XAUUSD closed at 9150, avg \d/.test(x)), 'the condition is read on the closed candle: ' + L); assert.equal(L.length, 2);
  await p.reload(); await p.waitForTimeout(3500); await open(); assert.equal(await p.locator('.sal input:checked').count(), 2, 'kept'); await p.locator('.sal input').nth(0).uncheck(); assert.equal(await p.locator('.sal input:checked').count(), 1);
  assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch({ args: [] }); try { await run(b, 1366, false); console.log('PASS script alerts'); } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
