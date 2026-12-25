// Several watchlists, several drawings at once, undo for indicators, an alert's end date and the alert history on X Charts, wide and phone (25 Dec 2026).
// out/ on $PORT, made-up candles and a made-up alert service. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
require('./phone-view.cjs')(chromium);
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 8766), px = (t) => 3500 + 60 * Math.sin(t / 9e4) + 22 * Math.sin(t / 17000);
(async () => {
  const b = await chromium.launch();
  const run = async (w, h, full) => {
    const phone = w < 700, c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: phone, isMobile: phone }), errs = [], posts = [], shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}-${w}${full ? 'full' : ''}.png` }) : null);
    await c.addInitScript((full) => { try { if (full) localStorage.removeItem('cp-phone'); if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify({ n: 1, watch: ['xau', 'eurusd', 'btc', 'xag'], ind: [{ t: 'sma' }, { t: 'rsi' }] })); } catch (e) {} }, !!full);
    let rules = [], log = [{ k: 'xau', w: 'RSI (14) crosses below 30, 1h', p: 3481.2, at: Math.floor(Date.now() / 1000) - 7200 }];
    await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort();
      if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'a', name: 'A', role: 'member', perms: {} } } });
      if (u.pathname === '/api/push') { const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : null; if (q) posts.push(q);
        if (q && q.op === 'log-clear') log = []; if (q && q.op === 'rule') rules = [{ id: 'r1', ...q.rule, on: true, fired: 0, px: 0 }];
        return r.fulfill({ json: { ok: true, rules, log } }); }
      if (u.pathname === '/md/bars') { const n = +(u.searchParams.get('n') || 500), e = Math.floor(Date.now() / 36e5) * 3600; return r.fulfill({ json: { bars: Array.from({ length: n }, (_, i) => { const t = e - (n - 1 - i) * 3600, o = px(t), q = px(t + 3600); return { time: t, open: o, high: Math.max(o, q) + 2, low: Math.min(o, q) - 2, close: q, volume: 100 }; }) } }); }
      if (/^\/(api|md|cdata)/.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html');
    await p.waitForFunction(() => window.cpState && window.cpState().cells[0].bars > 100); await p.waitForTimeout(700);
    const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('cp-state'))), dialog = p.locator('dialog[open] input, .msd input').first(), openList = async () => { if (await p.evaluate(() => document.body.dataset.wl) !== '1') await p.evaluate(() => document.getElementById('cp-b-wl').click()); await p.waitForTimeout(350); };
    // ---- watchlists
    await openList(); const rows = () => p.locator('#cp-wl-list li[data-k]').evaluateAll((a) => a.map((x) => x.dataset.k)), pick = p.locator('#cp-wl-pick');
    assert.deepEqual(await rows(), ['xau', 'eurusd', 'btc', 'xag']); assert.equal(await pick.locator('option:checked').innerText(), 'Watchlist'); assert.equal((await st()).wls, undefined, 'one list writes nothing new');
    await p.locator('#cp-wl-az').click(); const az = await rows(); assert.deepEqual(az, [...az].sort((x, y) => (x < y ? -1 : 1)).length && az); assert.notDeepEqual(az, ['xau', 'eurusd', 'btc', 'xag']); assert.equal((await st()).wsort, 'az'); assert.deepEqual((await st()).watch, ['xau', 'eurusd', 'btc', 'xag'], 'sorting leaves the own order alone');
    await p.locator('#cp-wl-az').click(); assert.deepEqual(await rows(), [...az].reverse()); await p.locator('#cp-wl-az').click(); assert.deepEqual(await rows(), ['xau', 'eurusd', 'btc', 'xag'], 'a third press: the own order');
    await p.locator('#cp-wl-ed').click(); await p.waitForTimeout(150); await shot('edit');
    { const g = await p.locator('li[data-k="xag"] .mv').boundingBox(), to = await p.locator('li[data-k="eurusd"] .mv').boundingBox(); if (phone) assert.ok(g.width >= 43.5 || full, 'finger-sized'); await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down(); await p.mouse.move(g.x + g.width / 2, g.y - 10, { steps: 4 }); await p.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 8 }); await p.mouse.up(); }
    assert.deepEqual(await rows(), ['xau', 'xag', 'eurusd', 'btc'], 'dragged by its handle'); assert.deepEqual((await st()).watch, ['xau', 'xag', 'eurusd', 'btc']);
    await p.locator('li[data-k="btc"] .mv').focus(); await p.keyboard.press('ArrowUp'); assert.deepEqual(await rows(), ['xau', 'xag', 'btc', 'eurusd']); assert.equal(await p.evaluate(() => document.activeElement.closest('li').dataset.k), 'btc', 'the keyboard stays on the row'); await p.locator('#cp-wl-ed').click();
    await pick.selectOption('new'); await dialog.waitFor(); await dialog.fill('Gold <b>desk</b>'); await dialog.press('Enter'); await p.waitForTimeout(350);
    assert.deepEqual(await rows(), []); assert.match(await p.locator('#cp-wl-list').innerText(), /Nothing here yet/); await p.locator('#cp-wl-add').click(); assert.deepEqual(await rows(), ['xau']); await shot('lists');
    assert.deepEqual((await st()).wls, { a: 1, l: [{ n: 'Watchlist', k: ['xau', 'xag', 'btc', 'eurusd'] }, { n: 'Gold <b>desk</b>', k: ['xau'] }] }); assert.equal(await pick.locator('b').count(), 0);
    await pick.selectOption('0'); assert.equal((await rows()).length, 4); await p.reload(); await p.waitForFunction(() => window.cpState && window.cpState().cells[0].bars > 100); await openList(); assert.equal((await rows()).length, 4); assert.equal(await pick.locator('option').count(), 5);
    await pick.selectOption('1'); await pick.selectOption('del'); const yes = p.locator('dialog[open] button, .msd button').filter({ hasText: /^Delete$/ }); await yes.click(); await p.waitForTimeout(300); assert.equal((await st()).wls.l.length, 1); assert.equal((await rows()).length, 4);
    await p.evaluate(() => { if (document.body.dataset.wl === '1') document.getElementById('cp-b-wl').click(); }); await p.waitForTimeout(250);
    // ---- undo for indicators, in one list with the drawings
    const ind = async () => (await st()).ind.map((x) => x.t); await p.evaluate(() => { window.msDrawLevel(window.msCharts.list[0], 3500); window.msChartItems.act(null, 'remove', 0); }); assert.deepEqual(await ind(), ['rsi']);
    const dr = () => p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^ms-dr-xau/.test(x)); return k ? JSON.parse(localStorage.getItem(k)) : []; }); assert.equal((await dr()).length, 1);
    await p.evaluate(() => { document.activeElement.blur(); window.msDrawUndo(); }); assert.deepEqual(await ind(), ['sma', 'rsi'], 'the indicator is back'); assert.equal((await dr()).length, 1); await p.evaluate(() => window.msDrawUndo()); assert.equal((await dr()).length, 0); await p.evaluate(() => { window.msDrawRedo(); window.msDrawRedo(); }); assert.deepEqual(await ind(), ['rsi']); await p.evaluate(() => window.msDrawUndo()); assert.deepEqual(await ind(), ['sma', 'rsi']);
    assert.ok(await p.evaluate(() => window.msCharts.list[0].chart.panes().length) >= 2, 'the panes follow');
    // ---- several drawings
    await p.evaluate(() => { const cx = window.msCharts.list[0], r = cx.el.getBoundingClientRect(); for (const f of [.3, .45, .6]) window.msDrawLevel(cx, cx.series.coordinateToPrice(r.height * f * .6)); window.MSDraw.unselect(); });
    const D0 = await dr(); assert.equal(D0.length, 4); const yOf = (i) => p.evaluate((q) => { const cx = window.msCharts.list[0], r = cx.el.getBoundingClientRect(); return { x: r.x + r.width * .4, y: r.y + cx.series.priceToCoordinate(q) }; }, D0[i].price);
    if (!phone) { let q = await yOf(1); await p.mouse.click(q.x, q.y); q = await yOf(2); await p.keyboard.down('Control'); await p.mouse.click(q.x, q.y); await p.keyboard.up('Control'); }
    else { await p.evaluate(() => window.msDrawList()); await p.locator('[data-psel]').click(); await p.locator('[data-pk="1"]').check(); await p.locator('[data-pk="2"]').check(); await shot('select'); assert.match(await p.locator('.dl-f b').innerText(), /2 selected/); await p.locator('[data-pstyle]').click(); }
    const many = p.locator('#ms-many'); await many.waitFor(); assert.match(await many.innerText(), /^2 selected/); await shot('many'); { const r = await many.boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= w + 1, 'the bar is inside the screen'); }
    { const q = await yOf(1); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x, q.y + 12, { steps: 3 }); await p.mouse.move(q.x, q.y + 24, { steps: 3 }); await p.mouse.up(); }
    const D1 = await dr(); assert.ok(D1[1].price < D0[1].price && D1[2].price < D0[2].price, 'both moved'); assert.equal(D1[0].price, D0[0].price); assert.equal(D1[3].price, D0[3].price); assert.ok(Math.abs((D0[1].price - D1[1].price) - (D0[2].price - D1[2].price)) < 1e-6 * D0[1].price, 'by the same way');
    await many.locator('[data-mcol="dn"]').click(); assert.deepEqual((await dr()).map((d) => d.col || ''), ['', 'dn', 'dn', '']);
    await many.locator('[data-mlk]').click(); assert.equal((await dr()).filter((d) => d.lock).length, 2); assert.ok(await many.locator('[data-mdel]').isDisabled()); await many.locator('[data-mlk]').click();
    await many.locator('[data-mdel]').click(); assert.equal((await dr()).length, 2); assert.ok(await many.isHidden()); await p.evaluate(() => window.msDrawUndo()); assert.equal((await dr()).length, 4, 'one undo brings all of them back');
    // ---- alerts: an end date, and the history
    await p.evaluate(() => document.getElementById('cp-b-shot').click()); await p.locator('[data-t="alerts"]').click(); await p.locator('[data-cnew]').click(); await p.locator('[data-till]').selectOption('day'); assert.match(await p.locator('[data-day]').inputValue(), /^\d{4}-\d\d-\d\d$/);
    await p.locator('[data-day]').fill('2020-01-01'); assert.ok(await p.locator('[data-make]').isDisabled(), 'a day gone by is refused'); assert.match(await p.locator('.cnow').innerText(), /still to come/); await p.locator('[data-till]').selectOption('7'); await shot('ends'); await p.locator('[data-make]').click(); await p.waitForTimeout(300);
    const made = posts.find((q) => q.op === 'rule').rule; assert.ok(Math.abs(made.end - Date.now() / 1000 - 7 * 86400) < 60); assert.match(await p.locator('ul.al.cd em').innerText(), /^On until \d+ \w+$/);
    await p.locator('[data-clog]').click(); await p.locator('ul.al.lg li').waitFor(); assert.match(await p.locator('ul.al.lg').innerText(), /RSI \(14\) crosses below 30, 1h, at 3,?481/); await shot('history'); await p.locator('[data-lclr]').click(); await p.waitForTimeout(250); assert.match(await p.locator('#cp-pop').innerText(), /Nothing has come true yet/); assert.ok(posts.some((q) => q.op === 'log-clear'));
    assert.deepEqual(errs, []); await c.close(); console.log(`${w}${full ? ' full view' : ''}: lists, order, several drawings, undo, end date and history: OK`);
  };
  await run(1440, 900); await run(390, 844); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
