// A script that imports an open-source library the site ships (pine-lib/) runs at the first try, on X Charts and in Astraea (25 Dec 2026).
// out/ on $PORT, made-up candles.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const px = (t) => 3500 + 60 * Math.sin(t / 90000), CODE = '//@version=5\nindicator("Shelf")\nimport boitoki/RCI/1 as rci\nplot(rci.calc(close, 9))', NONE = CODE.replace('boitoki/RCI', 'who/Nobody');
async function open(b, path) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }), got = [];
  await c.route('**/*', async (r) => { const u = new URL(r.request().url()); if (u.origin !== BASE) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'owner', name: 'Owner', role: 'owner' } } });
    if (u.pathname === '/api/tester') return r.fulfill({ json: { strategies: [], chats: [], files: [] } }); if (u.pathname.startsWith('/pine-lib/')) got.push(u.pathname.slice(10));
    if (u.pathname === '/md/bars') { const s = SEC[u.searchParams.get('tf')] || 3600, z = Math.floor(Date.now() / 1000), L = []; for (let t = z - (z % s) - 399 * s; t <= z; t += s) L.push({ time: t, open: px(t), high: px(t) + 4, low: px(t) - 4, close: px(t + s), volume: 100 }); return r.fulfill({ json: { bars: L, candles: L } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(9000); await p.goto(BASE + path); return { c, p, got, errs };
}
(async () => {
  const b = await chromium.launch();
  try {
    const X = await open(b, '/charts-pro.html'); await X.p.waitForTimeout(2500); await press(X.p, 'pine'); const ta = X.p.locator('#cp-sc-code'), msg = X.p.locator('#cp-sc-msg');
    assert.deepEqual(X.got, [], 'nothing is fetched before a script asks'); await ta.fill(CODE); await X.p.locator('#cp-sc-name').fill('Shelf'); await X.p.locator('.sc-top-actions [data-sc=add]').click();
    await msg.filter({ hasText: 'Saved and added' }).waitFor(); assert.deepEqual([...new Set(X.got)], ['index.json', 'boitoki/RCI.pine']); assert.equal(X.got.length, 2);
    await X.p.locator('[data-sc=run]').click(); await msg.filter({ hasText: 'Open-source library used: boitoki/RCI' }).waitFor();
    await ta.fill(NONE); await X.p.locator('[data-sc=run]').click(); await X.p.locator('[data-sc-diagnostic]').filter({ hasText: 'needs that library' }).waitFor(); assert.deepEqual(X.errs, []); await X.c.close();
    const T = await open(b, '/tester.html'); await T.p.locator('#tab-tools').click(); await T.p.locator('#toolsGrid [data-open="pineLab"]').click(); await T.p.locator('#pineSource').fill(CODE); await T.p.locator('#pineRun').click();
    await T.p.waitForFunction(() => window.PineShelf.map.has('boitoki/rci')); await T.p.waitForTimeout(2500); const said = await T.p.locator('#pineInfo').innerText().catch(() => ''); console.log('Astraea says:', said.slice(0, 200)); assert.doesNotMatch(said, /needs that library/); assert.deepEqual(T.errs, []);
    console.log('PASS a script with a shipped library runs on X Charts and in Astraea; an unknown library still says what is needed.');
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
