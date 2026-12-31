// The settings of a member's own Pine indicator on X Charts: times, colours, ticks, headings, dates (24 Dec 2026). out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const { named } = require('./pro-ui.cjs');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SH = process.env.SHOTS, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000) + 22 * Math.sin(t / 17000) + 7 * Math.sin(t / 4100);
const CODE = `//@version=5
indicator("Session Range", overlay=true)
g = "RANGE LINES"
look = input.int(90, "Lookback Mins", minval=1)
lc = input.color(color.new(#ffffff, 50), "Range Line Color", group=g)
lw = input.int(2, "Range Line Width", minval=1, maxval=4, group=g)
s1 = input.bool(true, "S1", group=g)
t1 = input.session("2100-2300:23456", "T1", group=g)
c1 = input.color(#f23645, "C1", group=g)
s2 = input.bool(false, "S2", group=g)
t2 = input.session("0200-0800", "T2", group=g)
c2 = input.color(#089981, "C2", group=g)
z = input.string("America/New_York", "Time zone", group="CLOCK")
from = input.time(timestamp("2026-01-05 00:00"), "From", group="CLOCK")
s3 = input.bool(true, "S3", inline="three", group="ONE ROW")
t3 = input.session("1300-1700", "", inline="three", group="ONE ROW")
c3 = input.color(#ff9800, "", inline="three", group="ONE ROW")
in1 = s1 and not na(time(timeframe.period, t1))
in2 = s2 and not na(time(timeframe.period, t2 + ":1234567", z))
plot(s3 and not na(time(timeframe.period, t3)) ? close : na, "Three", color=c3, style=plot.style_linebr)
plot(in1 ? close : na, "One", color=c1, linewidth=lw, style=plot.style_linebr)
plot(in2 ? close : na, "Two", color=c2, linewidth=lw, style=plot.style_linebr)`;
async function run(b, w, dark) {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 810 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', timezoneId: 'Europe/London', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SH ? 2 : 1 });
  await c.addInitScript((code) => { for (const who of ['ann', 'Ann']) localStorage.setItem('ms-scripts-' + who, JSON.stringify([{ id: 'rng1', name: 'Session Range', lang: 'pine', code, at: 1 }])); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'custom', p: {}, sid: 'rng1' }] })); }, CODE);
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), n = +(u.searchParams.get('n') || 500), a = Math.max(+u.searchParams.get('from') || 0, z - n * s), L = []; for (let t = Math.ceil(a / s) * s; t < z; t += s) { const o = px(t), q = px(t + s); L.push({ time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }); } return r.fulfill({ json: { bars: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); await named(p, '.cp-il [data-ind="0"]'); await p.waitForTimeout(700);
  const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('cp-state')).ind[0].in || {}), at = (k, more = '') => p.locator(`.ind1 [data-in="${k}"]${more}`), said = (k) => at(k, '[data-ses="a"]').evaluate((n) => n.closest('.sp').querySelector('small').textContent);
  await p.locator('[data-ind="0"] span').first().click(); await p.waitForSelector('.ind1 .sp');
  if (SH) { await p.waitForTimeout(350); await p.screenshot({ path: `${SH}/inputs-${w}.png` }); }
  assert.deepEqual(await p.locator('.ind1 .ipane h5').allInnerTexts(), ['RANGE LINES', 'CLOCK', 'ONE ROW']);
  assert.equal(await at('T1', '[data-ses="a"]').inputValue(), '21:00'); assert.equal(await at('T1', '[data-ses="b"]').inputValue(), '23:00'); assert.equal(await at('C1').getAttribute('type'), 'color'); assert.equal(await at('C1').inputValue(), '#f23645');
  assert.equal(await said('T1'), 'New York time, 02:00–04:00 on your clock'); assert.equal(await at('From').getAttribute('type'), 'datetime-local');
  await at('T1', '[data-ses="b"]').fill('2230'); await p.keyboard.press('Tab'); assert.equal(await at('T1', '[data-ses="b"]').inputValue(), '22:30'); assert.equal((await kept()).T1, '2100-2230:23456', 'the days stay'); assert.equal(await said('T1'), 'New York time, 02:00–03:30 on your clock');
  await at('Range Line Color').fill('#00bcd4'); assert.match((await kept())['Range Line Color'], /^#00bcd4(7f|80)$/, 'a new colour keeps how see-through it was'); await at('C1').fill('#ff9800'); assert.equal((await kept()).C1, '#ff9800');
  await at('S2').check(); assert.equal((await kept()).S2, true); await at('Time zone').selectOption('Europe/London'); await p.waitForTimeout(80); assert.equal(await said('T2'), 'London time', 'the same clock as here needs no second pair'); await at('Time zone').selectOption('Asia/Tokyo'); assert.match(await said('T2'), /^Tokyo time, 1?\d?\d:00–/);
  await at('From').fill('2026-07-01T09:00'); assert.equal((await kept()).From, Date.UTC(2026, 6, 1, 8), 'typed on the chart\'s clock, summer time');
  await at('T2', '[data-ses="a"]').fill('25:00'); await p.keyboard.press('Tab'); assert.equal((await kept()).T2, undefined, 'a time that is none changes nothing'); assert.equal(await at('T2', '[data-ses="a"]').inputValue(), '02:00');
  await at('T2', '[data-ses="a"]').focus(); await p.keyboard.press('ArrowUp'); assert.equal((await kept()).T2, '0215-0800', 'the up arrow moves it by 15 minutes');
  const il = await p.locator('.ind1 .il').evaluate((n) => [...n.children].map((q) => { const f = q.querySelector('input').getBoundingClientRect(); return Math.round(f.top + f.height / 2); })); assert.equal(il.length, 3); assert.ok(Math.max(...il) - Math.min(...il) <= 2, 'one row: ' + il); assert.equal(await p.locator('.ind1 .il .swi input').getAttribute('aria-label'), 'c3', 'an input with no title is called by its name in the script');
  const d = await p.evaluate(() => { const L = document.querySelector('.ind1'), g = (s) => [...new Set([...L.querySelectorAll(s)].map((n) => Math.round(n.getBoundingClientRect().left)))], t = L.querySelector('.ipane .tk'), i = t.querySelector('input').getBoundingClientRect(), n = t.querySelector('span').getBoundingClientRect();
    return { over: L.scrollWidth > L.clientWidth + 1, page: document.documentElement.scrollWidth > innerWidth, col: g('.ipane > label > :is(input[type="number"], input[type="color"], select), .ipane > .sp input[data-ses="a"]').length, near: n.left - i.right < 14, small: [...L.querySelectorAll('.ipane *')].filter((q) => q.childNodes.length && q.textContent && parseFloat(getComputedStyle(q).fontSize) < 12).length, low: matchMedia('(pointer: coarse)').matches ? [...L.querySelectorAll('.sp input, .swi input, .ipane .tk')].filter((q) => q.getBoundingClientRect().height < 43.5).length : 0 }; });
  assert.deepEqual(d, { over: false, page: false, col: 1, near: true, small: 0, low: 0 });
  if (SH) { await p.locator('.ind1 .ipane').evaluate((n) => n.lastElementChild.scrollIntoView()); await p.waitForTimeout(250); await p.screenshot({ path: `${SH}/inputs-end-${w}.png` }); }
  await p.click('.ind1 [data-icancel]'); assert.deepEqual(await kept(), {}, 'Cancel puts it back');
  if (!ph) { // a brush stroke the browser takes away ends there; the next press draws again
    const bx = await p.locator('.cp-host, .cp-ch').first().boundingBox(), x0 = bx.x + bx.width * 0.4, y0 = bx.y + bx.height * 0.5, st = () => p.evaluate(() => window.MSDraw.state().draft); await p.evaluate(() => { window.MSDraw.tool('brush'); addEventListener('gotpointercapture', (e) => { window.CAP = [e.target, e.pointerId]; }, true); });
    await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 + 30, y0 + 20, { steps: 3 }); assert.equal(await st(), true, 'drawing'); await p.evaluate(() => window.CAP[0].releasePointerCapture(window.CAP[1])); await p.mouse.move(x0 + 60, y0 + 30, { steps: 2 }); assert.equal(await st(), false, 'the lost stroke ended'); await p.mouse.up(); await p.evaluate(() => window.MSDraw.tool(null)); }
  assert.deepEqual(errs, []); await c.close();
}
(async () => { const b = await chromium.launch(), bad = []; await Promise.all([[1440, false], [390, true]].map(([w, d]) => run(b, w, d).catch((e) => bad.push(w + ': ' + e.message)))); await b.close(); if (bad.length) { console.error('FAIL\n' + bad.join('\n')); process.exit(1); } console.log('PASS script inputs'); })();
