// A script with a pane of its own: what it sends to the price chart, and a label's tooltip (24 Dec 2026). out/ on $PORT, made-up candles. SHOTS=dir keeps a picture.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const CODE = `//@version=6
indicator("Own pane", overlay=false)
plot(ta.rsi(close, 14), "rsi")
plot(ta.ema(close, 10), "ema", force_overlay=true)
plotshape(bar_index % 9 == 0, "mark", shape.circle, location.bottom, color.green)
barcolor(color.yellow)
if barstate.islast
    label.new(bar_index-80, 50, "Tip here", tooltip="Hello tip\\nsecond line")
`;
async function run(b, w, dark) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript((code) => { for (const who of ['ann', 'Ann']) localStorage.setItem('ms-scripts-' + who, JSON.stringify([{ id: 'til1', name: 'Session board', lang: 'pine', code, at: 1 }])); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'customosc', p: {}, sid: 'til1' }] })); }, CODE);
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), n = +(u.searchParams.get('n') || 500), a = Math.max(+u.searchParams.get('from') || 0, z - n * s), L = []; for (let t = Math.ceil(a / s) * s; t < z; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return r.fulfill({ json: { bars: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await p.waitForTimeout(3500); 
  const tip = p.locator('.cp-tip.pine:visible'), box = await p.locator('.cp-grid').boundingBox(); let hit = false;
  for (let y = box.y + box.height * 0.76; y < box.y + box.height - 30 && !hit; y += 8) for (let x = box.x + 200; x < box.x + 380 && !hit; x += 18) { await p.mouse.move(x, y); hit = (await tip.count()) > 0; }
  assert.ok(hit, 'the label answers the pointer'); assert.equal(await tip.textContent(), 'Hello tip\nsecond line'); if (SH) await p.screenshot({ path: `${SH}/pine-draw-${w}.png` });
  await p.mouse.move(box.x + box.width / 2, box.y + 200); assert.equal(await tip.count(), 0, 'and goes with it');
  const yellow = await p.locator('.cp-grid canvas').evaluateAll((L) => L.filter((v) => v.width && v.height).map((v) => { const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 180 && d[i + 2] < 90 && d[i + 3] > 200) n++; return n; }));
  assert.ok(Math.max(...yellow) > 300, 'barcolor colours the price candles ' + yellow); assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(); try { await run(b,1366,false); console.log('PASS pine drawings'); } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
