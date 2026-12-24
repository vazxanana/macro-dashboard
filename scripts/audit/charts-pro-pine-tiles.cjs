// Pine tiles on Charts Pro: a script's tables and small charts under the chart (24 Dec 2026). out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const CODE = `//@version=6
indicator("Session board", overlay = true)
h1 = tile.table.header_cell("Hour", sortable = true)
h2 = tile.table.header_cell("Average range", tile.format.price, sortable = true)
h3 = tile.table.header_cell("Volume", tile.format.volume)
h4 = tile.table.header_cell("Last seen", tile.format.datetime, display = display.none)
board = tile.table("Range by hour", "The average candle in each hour", headers = [h1, h2, h3, h4])
closes = tile.chart("Last closes", "The newest 60 candles", x_format = tile.format.datetime)
hours = tile.chart("Net move by hour", y_format = tile.format.percent)
var line1 = closes.plot("Close", color.blue, linewidth = 2, style = plot.style_area)
var line2 = closes.plot("Average", color.orange, linestyle = plot.linestyle_dashed)
var cols = hours.plot("Net", style = plot.style_columns)
var sums = array.new<float>(24, 0.0)
var n = array.new<int>(24, 0)
var net = array.new<float>(24, 0.0)
if barstate.isfirst
    for i = 0 to 23
        hours.push_x(i)
k = hour(time, "UTC")
sums.set(k, sums.get(k) + high - low)
n.set(k, n.get(k) + 1)
net.set(k, net.get(k) + (close / open - 1) * 100)
avg = ta.sma(close, 10)
if last_bar_index - bar_index < 60
    closes.push_x(time)
    line1.set_y(closes.length() - 1, close)
    line2.set_y(closes.length() - 1, avg)
if barstate.islast
    for i = 0 to 23
        cols.set_y(i, net.get(i), net.get(i) >= 0 ? color.teal : color.red)
        board.cell(0, i, str.format("{0,number,00}:00", i), tooltip = "UTC")
        board.cell(1, i, n.get(i) == 0 ? na : sums.get(i) / n.get(i), text_color = i % 2 == 0 ? color.teal : na)
        board.cell(2, i, 1234.5 * (i + 1))
        board.cell(3, i, time)`;
async function run(b, w, dark) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript((code) => { for (const who of ['ann', 'Ann']) localStorage.setItem('ms-scripts-' + who, JSON.stringify([{ id: 'til1', name: 'Session board', lang: 'pine', code, at: 1 }])); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'custom', p: {}, sid: 'til1' }] })); }, CODE);
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), n = +(u.searchParams.get('n') || 500), a = Math.max(+u.searchParams.get('from') || 0, z - n * s), L = []; for (let t = Math.ceil(a / s) * s; t < z; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return r.fulfill({ json: { bars: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await p.waitForSelector('#cp-tl td', { timeout: 12000 }); await p.waitForTimeout(700); if (dark) { await p.evaluate(() => { if (document.documentElement.dataset.theme !== 'dark') document.querySelector('#cp-b-theme').click(); }); await p.waitForTimeout(500); }
  if (SH) await p.screenshot({ path: `${SH}/tiles-${w}${dark ? '-dark' : ''}.png` });
  const T = p.locator('#cp-tl'), first = (i) => T.locator(`tbody tr:first-child td:nth-child(${i})`).innerText();
  assert.deepEqual(await T.locator('h3').allInnerTexts(), ['Range by hour', 'Last closes', 'Net move by hour']); assert.equal(await T.locator('tbody tr').count(), 24);
  assert.equal(await first(1), '00:00'); assert.equal(await first(3), '1.23K', 'a volume is shortened'); assert.equal(await T.locator('thead th').count(), 3, 'a hidden column stays away until asked for');
  await T.locator('[data-sort="1"]').click(); const top = parseFloat(await first(2)), all = (await T.locator('tbody td:nth-child(2)').allInnerTexts()).map(parseFloat).filter(Number.isFinite); assert.equal(top, Math.max(...all), 'the largest first'); assert.equal(await T.locator('thead th').nth(1).getAttribute('aria-sort'), 'descending');
  await T.locator('summary').click(); await T.locator('.tl-cols label').nth(3).click(); assert.equal(await T.locator('thead th').count(), 4); await T.locator('summary').click();
  const seen = await T.locator('canvas').evaluateAll((L) => L.map((v) => { const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })); assert.ok(seen.every((n) => n > 300), 'both charts are drawn ' + seen);
  const cv = T.locator('canvas').first(), read = () => T.locator('.tl-read').first().innerText(); await cv.scrollIntoViewIfNeeded(); const before = await read(); await cv.focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); assert.notEqual(await read(), before, 'the arrows walk the values'); assert.match(before, /Close 3,\d{3}\.\d\d/);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, 'nothing sticks out');
  const chart = async () => (await p.locator('.cp-grid').boundingBox()).height, small = await chart(); await T.locator('.tl-tog').click(); await p.waitForTimeout(150); assert.ok(await chart() > small + 100, 'hidden, the chart has its room back'); assert.equal(await T.locator('article').count(), 0);
  await p.reload(); await p.waitForSelector('#cp-tl .tl-tog', { timeout: 12000 }); assert.equal(await T.locator('.tl-tog').innerText(), 'Show', 'the choice is kept');
  // a library saved as a script of its own serves the script that imports it, whoever published it
  const lib = await p.evaluate(() => { const who = localStorage.getItem('ms-scripts-Ann') ? 'Ann' : 'ann', L = JSON.parse(localStorage.getItem('ms-scripts-' + who)); const add = (id, code) => L.push({ id, name: id, lang: 'pine', code, at: 1 });
    add('uses1', '//@version=5\nindicator("u")\nimport someone/Mine/4 as m\nplot(m.twice(close))'); add('mine1', '//@version=5\nlibrary("Mine")\nexport twice(float x) => x * 2\nvar table t = table.new(position.top_right, 1, 1)\nplot(twice(close))'); localStorage.setItem('ms-scripts-' + who, JSON.stringify(L));
    window.CPS.setWho('x'); window.CPS.setWho(who); const B = Array.from({ length: 60 }, (_, i) => ({ time: i * 3600, open: i, high: i + 1, low: i - 1, close: i, volume: 1 })), r = window.CPS.calc(B, 'uses1', null, 3600, { market: 'xau' }); return [r[0] && r[0].v[59], window.CPS.error(B, 'uses1', null, 3600, { market: 'xau' })]; });
  assert.equal(lib[0], 118, 'the saved library answers: ' + lib[1]);
  await p.evaluate(() => { localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [] })); }); assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(); try { await Promise.all([run(b, 1366, false), run(b, 1280, true), run(b, 390, false)]); console.log('PASS pine tiles'); } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
