// The charts on a phone open in the full view, for a guest and a member, and More switches to the phone view and back (24 Dec 2026).
// out/ on $PORT, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const BASE = 'http://127.0.0.1:' + (process.env.PORT || 8766), px = (t) => 3500 + 60 * Math.sin(t / 9e4), SEC = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
(async () => {
  const b = await chromium.launch();
  const open = async (who, w, h, o = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: !o.mouse, isMobile: !o.mouse, deviceScaleFactor: process.env.SHOTS ? 2 : 1 }), errs = [];
    await c.addInitScript((st) => { if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state', JSON.stringify(st)); }, { n: 1, wl: true, cells: [{ k: 'xau', tf: '1h' }], ind: [{ t: 'sma' }] });
    await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort();
      if (u.pathname === '/api/me') return r.fulfill({ json: { account: who ? { u: who, name: who, role: who === 'owner' ? 'owner' : 'member', perms: {} } : null } });
      if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, n = +(u.searchParams.get('n') || 500), e = Math.floor(Date.now() / 1000 / s) * s; return r.fulfill({ json: { bars: Array.from({ length: n }, (_, i) => { const t = e - (n - 1 - i) * s, x = px(t), q = px(t + s); return { time: t, open: x, high: Math.max(x, q) + 2, low: Math.min(x, q) - 2, close: q, volume: 100 }; }) } }); }
      if (/^\/(api|md|cdata)/.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
    const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '/charts-pro.html'); const ready = async () => { await p.waitForFunction(() => window.cpState && window.cpState().cells[0].bars > 100); await p.waitForTimeout(700); }; await ready();
    return { c, p, errs, ready, see: (s) => p.locator(s).first().isVisible(), wide: () => p.evaluate(() => innerWidth), shot: async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } };
  };
  const box = async (p, s) => p.locator(s).first().boundingBox(), clear = (a, z) => a.x + a.width <= z.x || z.x + z.width <= a.x || a.y + a.height <= z.y || z.y + z.height <= a.y;
  const phone = async (who, w, h) => {
    const t = await open(who, w, h), { p } = t, tag = `${who || 'guest'} ${w}`; assert.equal(await t.wide(), 760, tag);
    for (const s of ['#cp-b-ind', '#cp-b-more', '#cp-rail', '.cp-st', '.cp-ch .cp-sym']) assert.ok(await t.see(s), `${tag}: ${s} shows`);
    assert.ok(!(await t.see('.cp-tabs')), tag + ': no phone tabs'); assert.ok(!(await t.see('.cp-wl')), tag + ': the watchlist starts closed, though it was left open');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ': nothing sideways'); await t.shot(`full-${who || 'guest'}-${w}`);
    // sized for a finger (25 Dec 2026): what is tapped, in the phone's own pixels, and every tool in one sheet
    const real = async (q, min) => { for (const e of await p.locator(q).all()) { if (!(await e.isVisible())) continue; const r = await e.boundingBox(), z = 760 / w; assert.ok(Math.min(r.width, r.height) / z >= min, `${tag}: ${q} is ${Math.round(r.width / z)} by ${Math.round(r.height / z)}`); } };
    { const m = await box(p, '#cp-b-more'), bar = await box(p, '.cp-bar'); assert.ok(m.x + m.width <= bar.x + bar.width + 1, `${tag}: More is whole in the bar (${Math.round(m.x + m.width)} of ${Math.round(bar.x + bar.width)})`); }
    await real('.cp-bar .cp-b', 34); await real('#ms-dr-bar > button', 34); assert.ok(await p.evaluate(() => { const s = document.querySelector('.cp-st'), r = document.querySelector('#cp-st-auto, .cp-st button:last-of-type').getBoundingClientRect(); return s.scrollWidth <= s.clientWidth + 1 && r.right <= innerWidth; }), tag + ': the bottom bar is whole');
    await p.locator('[data-draw-all]').tap(); assert.equal(await p.locator('#cp-pop [data-draw-pick]').count(), 61, tag + ': every tool'); await real('#cp-pop [data-draw-star]', 34); const sheet = await box(p, '#cp-pop'); assert.ok(sheet.x >= 0 && sheet.x + sheet.width <= 761 && sheet.y > 0, tag + ': the sheet is on the screen');
    await p.locator('.cp-draw-find').fill('fibo'); assert.ok(await p.locator('#cp-pop [data-draw-pick="f"]').isVisible() && !(await p.locator('#cp-pop [data-draw-pick="t"]').count()), tag + ': the search'); await p.locator('[data-draw-tab="lines"]').tap(); await p.locator('#cp-pop [data-draw-pick="t"]').tap();
    assert.ok(await t.see('#ms-dhint'), tag + ': the tool is picked'); const hint = await box(p, '#ms-dhint'); assert.ok(hint.x >= 0 && hint.x + hint.width <= 761, tag + ': its steps are on the screen'); await p.locator('#ms-dhint button', { hasText: 'Cancel' }).tap();
    await p.locator('[data-draw-all]').tap(); assert.equal(await p.locator('[data-draw-quick="t"]').count(), 1, tag + ': last used'); await t.shot(`tools-${who || 'guest'}-${w}`); await p.locator('#cp-shade').tap({ position: { x: 300, y: 60 } }); assert.ok(!(await t.see('#cp-pop')));
    if (who === 'owner') { await p.locator('.ac-pet').first().waitFor(); assert.ok(clear(await box(p, '.ac-pet'), await box(p, '#cp-rail')), tag + ': the companion is clear of the rail'); assert.ok(!(await t.see('#mx-chat-fab')), tag + ': no button over the bottom bar'); }
    assert.equal(await p.locator('.cp-favs button').count(), 6); await p.locator('.cp-favs [data-ftf="15m"]').tap(); await p.waitForFunction(() => cpState().cells[0].tf === '15m');
    await p.locator('#cp-b-wl').tap(); await p.locator('#cp-wl-list li[data-k="xag"]').tap(); await p.waitForFunction(() => cpState().cells[0].k === 'xag'); assert.ok(!(await t.see('.cp-wl')), tag + ': a pick closes the list');
    await p.locator('#cp-b-more').tap(); const m = await box(p, '.cp-pop'); assert.ok(m.x >= 0 && m.x + m.width <= 761, tag + ': the menu is on the screen'); await t.shot(`more-${who || 'guest'}-${w}`);
    await Promise.all([p.waitForNavigation(), p.locator('.cp-pop [data-m="pview"]').tap()]); await t.ready(); assert.equal(await t.wide(), w, tag + ': the phone view'); assert.ok(await t.see('.cp-tabs')); assert.equal(await p.evaluate(() => cpState().cells[0].k), 'xag', 'the chart is kept');
    await p.reload(); await t.ready(); assert.equal(await t.wide(), w, tag + ': the choice is kept'); await p.locator('.cp-tabs [data-tab="more"]').tap(); await t.shot(`phone-more-${who || 'guest'}-${w}`);
    await Promise.all([p.waitForNavigation(), p.locator('.cp-pop [data-m="pview"]').tap()]); await t.ready(); assert.equal(await t.wide(), 760, tag + ': and back');
    // turned on its side the page fits by itself; upright again it is the full view
    const cdp = await t.c.newCDPSession(p), turn = (x, y, type, angle) => cdp.send('Emulation.setDeviceMetricsOverride', { width: x, height: y, screenWidth: x, screenHeight: y, deviceScaleFactor: 1, mobile: true, screenOrientation: { type, angle } });
    await turn(h, w, 'landscapePrimary', 90); await p.waitForFunction((x) => innerWidth === x, h); await turn(w, h, 'portraitPrimary', 0); await p.waitForFunction(() => innerWidth === 760); await p.waitForTimeout(400); assert.ok(await t.see('#cp-rail'));
    assert.deepEqual(t.errs, [], tag); await t.c.close();
  };
  const others = async () => { for (const [w, h, o] of [[820, 1180, {}], [1366, 800, { mouse: true }], [390, 800, { mouse: true }]]) { const t = await open('a', w, h, o); assert.equal(await t.wide(), w, w + ': as it was'); assert.equal(await t.p.evaluate(() => document.documentElement.dataset.pview || ''), ''); assert.deepEqual(t.errs, []); await t.c.close(); } };
  try { await Promise.all([phone('', 412, 800), phone('owner', 390, 760), phone('a', 360, 640), phone('owner', 360, 640), phone('owner', 375, 667), others()]); console.log('PASS the charts open in the full view on a phone, and More switches'); } finally { await b.close(); }
})().catch((e) => { console.error('FAIL', e.message.slice(0, 600), (e.stack.match(/full-view\.cjs:\d+/) || [''])[0]); process.exit(1); });
