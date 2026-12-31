// "On this chart" (indicators and drawings in one list) and the wave, cycle, callout and picture tools on X Charts, wide and phone (24 Dec 2026).
// out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 8766), px = (t) => 3500 + 60 * Math.sin(t / 9e4) + 22 * Math.sin(t / 17000);
(async () => {
  const b = await chromium.launch();
  const run = async (w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: w < 700, isMobile: w < 700 }), errs = [];
    await c.addInitScript(() => { if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, ind: [{ t: 'sma' }, { t: 'rsi' }, { t: 'macd' }] })); });
    await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort();
      if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'a', name: 'A', role: 'member', perms: {} } } });
      if (u.pathname === '/md/bars') { const n = +(u.searchParams.get('n') || 500), e = Math.floor(Date.now() / 36e5) * 3600; return r.fulfill({ json: { bars: Array.from({ length: n }, (_, i) => { const t = e - (n - 1 - i) * 3600, o = px(t), q = px(t + 3600); return { time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }; }) } }); }
      if (/^\/(api|md|cdata)/.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html');
    await p.waitForFunction(() => window.cpState && window.cpState().cells[0].bars > 100); await p.waitForTimeout(700);
    const plot = await p.evaluate(() => { const r = window.msCharts.list[0].el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }), W = plot.width - 90, H = plot.height * 0.34, at = (x, y) => p.mouse.click(plot.x + W * x, plot.y + plot.height * TOP + H * y);
    const TOP = w < 700 ? .16 : .24;   // clear of the card that says what to click next
    const saved = () => p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^ms-dr-xau/.test(x)); return k ? JSON.parse(localStorage.getItem(k)) : []; });
    const draw = async (tool, pts) => { await p.evaluate((t) => window.MSDraw.tool(t), tool); for (const q of pts) { await at(...q); await p.waitForTimeout(340); } };
    await draw('ell5', [[.1, .8], [.2, .35], [.27, .6], [.4, .1], [.48, .4], [.6, .05]]);
    await draw('cyc', [[.3, .5], [.42, .5]]);
    await draw('call', [[.5, .3], [.72, .7]]);
    const ask = p.locator('dialog[open] input, .msd input, dialog[open] textarea').first(); await ask.waitFor({ timeout: 4000 }); await ask.fill('Watch <b>this</b>'); await ask.press('Enter'); await p.waitForTimeout(300);
    const PNG = Buffer.from((await p.evaluate(() => { const k = document.createElement('canvas'); k.width = 1200; k.height = 800; const g = k.getContext('2d'); g.fillStyle = '#ff00aa'; g.fillRect(0, 0, 1200, 800); return k.toDataURL('image/png'); })).split(',')[1], 'base64');
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => window.MSDraw.tool('img'))]); await ch.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
    await p.waitForFunction(() => /where its top left corner goes/.test(document.getElementById('ms-dhint').textContent)); await at(.8, .1); await p.waitForTimeout(300);
    let L = await saved(); assert.deepEqual(L.map((d) => d.type), ['ell5', 'cyc', 'call', 'img']); assert.equal(L[2].text, 'Watch <b>this</b>'); assert.match(L[3].src, /^data:image\/webp;base64,/);
    assert.ok(L[3].src.length < 60000); const pink = await p.evaluate(([x, y]) => { const cv = window.msCharts.list[0].cv, r = cv.getBoundingClientRect(), k = cv.width / r.width; return [...cv.getContext('2d').getImageData((x - r.x) * k, (y - r.y) * k, 1, 1).data]; }, [plot.x + W * .8 + 20, plot.y + plot.height * TOP + H * .1 + 20]);
    assert.ok(pink[0] > 240 && pink[1] < 20 && pink[3] === 255, 'the picture is painted: ' + pink);
    // the list
    await p.evaluate(() => { window.MSDraw.unselect(); window.msDrawList(); }); const list = p.locator('#ms-dlist');
    assert.deepEqual(await list.locator('h4').allInnerTexts().then((a) => a.map((x) => x.replace(/\s+/g, ' ').trim())), ['Indicators 3', 'Drawings 4']);
    assert.equal(await list.locator('b b').count(), 0, 'typed words stay words');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/list-${w}.png` });
    const box = await list.boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= w + 1, 'inside the screen'); assert.ok(await list.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'nothing sideways');
    if (w < 700) assert.ok(await list.locator('button').evaluateAll((a) => a.every((x) => { const r = x.getBoundingClientRect(); return r.width >= 43.5 && r.height >= 43.5; })), 'finger-sized');
    await list.locator('[data-hd="1"]').click(); L = await saved(); assert.equal(L[1].hid, true);
    await list.locator('[data-up="1"]').click(); L = await saved(); assert.deepEqual(L.map((d) => d.type), ['ell5', 'call', 'cyc', 'img']);
    await list.locator('[data-lk="0"]').click(); assert.ok(await list.locator('[data-rm="0"]').isDisabled(), 'a locked drawing cannot be deleted');
    await list.locator('[data-rm="3"]').click(); L = await saved(); assert.equal(L.length, 3);
    await list.locator('[data-i="2"]').click(); L = await saved(); assert.ok(!L[2].hid, 'opening a hidden drawing shows it');
    const ind = () => p.evaluate(() => JSON.parse(localStorage.getItem('cp-state')).ind.map((x) => x.t + (x.off ? '-' : '')));
    await list.locator('[data-ne="1"]').click(); await list.locator('[data-nu="2"]').click(); assert.deepEqual(await ind(), ['sma', 'macd', 'rsi-']);
    await list.locator('[data-nr="0"]').click(); assert.deepEqual(await ind(), ['macd', 'rsi-']); assert.equal(await list.locator('[data-n]').count(), 2);
    await list.locator('[data-n="0"]').click(); await p.waitForTimeout(400); assert.match(await p.locator('.cp-pop').first().innerText(), /MACD/); assert.ok(await list.isHidden());
    if (process.env.SHOTS) { await p.keyboard.press('Escape'); await p.evaluate(() => window.MSDraw.unselect()); await p.screenshot({ path: `${process.env.SHOTS}/tools-${w}.png` }); }
    await p.reload(); await p.waitForFunction(() => window.cpState && window.cpState().cells[0].bars > 100); assert.equal((await saved()).length, 3, 'kept'); assert.deepEqual(errs, []); await c.close();
  };
  await Promise.all([run(1440, 900), run(390, 844)]); await b.close(); console.log('PASS on this chart');
})().catch((e) => { console.error(e); process.exit(1); });
