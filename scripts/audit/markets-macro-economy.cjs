'use strict';
// The US economy card on both pages, the currency heatmap, the exports, the command bar and the per-market correlation card, at one width (W, or both). CDATA=dir uses real council files; SHOTS=dir saves pictures.
const assert = require('node:assert/strict'), fs = require('node:fs'), { chromium } = require('playwright');
const origin = 'https://economy.fixture.invalid', day = 86400, now = Math.floor(Date.now() / 864e5) * day, CD = process.env.CDATA, SH = process.env.SHOTS;
const drift = { eurusd: 4e-4, gbpusd: 2e-4, audusd: -3e-4, nzdusd: -5e-4, usdcad: 1e-4, usdchf: -2e-4, usdjpy: 6e-4 }, base = { usdjpy: 157, xau: 4300 };
const bars = (k) => Array.from({ length: 400 }, (_, i) => { const c = (base[k] || 1.1) * Math.exp((drift[k] || 1e-4) * i + 0.004 * Math.sin(i / 5)); return { time: now - (400 - i) * day, open: c, high: c * 1.002, low: c * 0.998, close: c }; });
const corr = { v: 1, at: new Date().toISOString(), markets: { xau: { with: [['xag', 0.82, 0.79]], against: [['bco', -0.61, -0.44]] } } };
(async () => {
  const b = await chromium.launch(); try {
    for (const w of (process.env.W ? [+process.env.W] : [1366, 390])) for (const theme of SH ? ['light', 'dark'] : ['light']) {
      const c = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, hasTouch: w < 500, isMobile: w < 500, serviceWorkers: 'block' }), errs = [];
      await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin }); await c.addInitScript((t) => { localStorage.setItem('msPrefs', JSON.stringify({ theme: t })); }, theme);
      await c.route('**/*', (r) => { const u = new URL(r.request().url()), p = u.pathname; if (u.origin !== origin) return r.abort();
        if (p === '/markets') return r.fulfill({ path: 'out/markets.html' }); if (p === '/macro-desk') return r.fulfill({ path: 'out/macro-desk.html' });
        if (p === '/api/me') return r.fulfill({ json: { ok: true, account: 'macro', name: 'Macro', role: 'member', perms: {} } });
        if (p === '/cdata/macro/us-economy.json') return r.fulfill({ path: 'tests/fixtures/us-economy.json' });
        if (p.startsWith('/cdata/')) { const f = CD && CD + p.slice(6); return f && fs.existsSync(f) ? r.fulfill({ path: f }) : p.endsWith('correlations.json') ? r.fulfill({ json: corr }) : r.fulfill({ status: 404 }); }
        if (p === '/md/bars') return r.fulfill({ json: { bars: bars(u.searchParams.get('sym')) } });
        if (/^\/assets\/(?:pages\/)?[\w.-]+$/.test(p) && fs.existsSync('out' + p)) return r.fulfill({ path: 'out' + p }); return r.fulfill({ status: 204 }); });
      const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); const q = (s) => pg.locator(s), shot = async (s, n) => { if (SH) await q(s).screenshot({ path: `${SH}/${n}-${w}-${theme}.png` }); };
      const wide = (t) => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth).then((x) => assert.ok(x <= 1, t + ' scrolls sideways by ' + x + ' px'));
      const curve = async (s) => { const n = await q(s + ' .ue-h').count(); assert.equal(n, 11); assert.equal(await q(s + ' .ue-t tr[data-k]').count(), 13); await q(s + ' .ue-p').scrollIntoViewIfNeeded(); await q(s + ' .ue-h').nth(8).hover(); assert.match(await q(s + ' .ue-tip').innerText(), /10Y[\s\S]*4\.98%[\s\S]*5\.07%[\s\S]*4\.12%/); const box = await q(s + ' .ue-tip').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= w); };
      await pg.goto(origin + '/markets?view=monitor&s=xau'); await q('#mon-us .ue-p svg').waitFor(); await q('#mon-fx .fxh').waitFor();
      await curve('#mon-us'); await shot('#mon-us', 'us');
      assert.equal(await q('#mon-fx tbody tr').count(), 8); const order = await q('#mon-fx tbody th').allInnerTexts(); assert.ok(order.includes('EUR') && order.includes('JPY'));
      await q('#mon-fx [data-n="21"]').click(); assert.match(await q('#mon-fx-b').innerText(), /Over 1 month/); await shot('#mon-fx', 'fx'); await q('#mon-fx [data-px]').click(); assert.match(await q('#mon-fx-b').innerText(), /JPY[\s\S]*\d{3}\.\d/); await wide('Markets');
      if (w < 500) for (const s of ['#mon-fx [data-n="21"]', '#mon-json', '#mon-copy', '#mon-us summary']) assert.ok((await q(s).first().boundingBox()).height >= 43.5, s + ' is a small tap');
      await pg.waitForFunction(() => !document.getElementById('mon-json').disabled && !/loading/.test(document.getElementById('mon-coverage').textContent)); await q('#mon-query').fill('xau');
      const dl = pg.waitForEvent('download'); await q('#mon-json').click(); const j = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8')); assert.deepEqual(j.markets.map((m) => m.symbol), ['XAU']); assert.equal(typeof j.markets[0].week, 'number');
      await q('#mon-copy').click(); await pg.getByText('Copied: paste it in a sheet').waitFor(); assert.match(await pg.evaluate(() => navigator.clipboard.readText()), /^market\tsymbol[\s\S]*Gold\tXAU/); await shot('#mon-x', 'x');
      for (const [k, id] of [['curve', 'mon-us'], ['heat', 'mon-fx'], ['export', 'mon-x']]) { await pg.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await pg.keyboard.press('Control+k'); await q('#cmd-q').fill(k); await q('#cmd-q').press('Enter'); await pg.waitForFunction((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, id); }
      await pg.goto(origin + '/markets?s=xau'); await q('#mk-tabs').waitFor(); await pg.waitForFunction(() => document.querySelector('#cr') && document.querySelector('#cr').textContent.trim().length > 20); if (!CD) assert.match(await q('#cr').textContent(), /Brent[\s\S]*0\.61/i);
      await pg.goto(origin + '/macro-desk'); await q('#go-s-econ').waitFor(); assert.match(await q('#one-s-econ').textContent(), /Core PCE 3\.3% · unemployment 4\.0%/); await shot('#s-econ', 'fold'); await q('#go-s-econ').click(); await q('#c-econ .ue-p svg').waitFor(); await curve('#c-econ'); await wide('Macro desk'); await shot('#c-econ', 'macro');
      assert.deepEqual(errs, []); await c.close(); console.log(w + (SH ? ' ' + theme : '') + ' ok');
    }
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
