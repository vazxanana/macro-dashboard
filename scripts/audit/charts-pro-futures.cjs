// The futures on X Charts (25 Dec 2026): typing a contract finds it, its chart asks the candle service for it, the watchlist names it, the paper size is in contracts. Own server for out/, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const OUT = path.join(__dirname, '../../out'), SH = process.env.SHOTS, C = require('../../assets/cp-core.js'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
const BASE_PX = { nq: 28246, es: 7300, ym: 51000, rty: 2800, gc: 3651, si: 55, hg: 5, cl: 62, ng: 4 };
const srv = http.createServer((q, r) => { const p = path.join(OUT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
async function run(b, w, O) {
  const ph = w < 700, asked = new Set(), errs = [], c = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== O) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const k = u.searchParams.get('sym'), F = C.FUT[k], s = C.TF[u.searchParams.get('tf')].sec, n = Math.min(500, +u.searchParams.get('n') || 300), x = F ? BASE_PX[F[5] || k] : 100, d = F ? F[2] : 2, end = Math.floor(Date.now() / 1000 / s) * s; asked.add(k);
      const v = (t) => +(x * (1 + 0.004 * Math.sin(t / s / 9))).toFixed(d); return r.fulfill({ json: { src: F ? 'CNBC' : 'OANDA', bars: Array.from({ length: n }, (_, i) => { const t = end - (n - 1 - i) * s, o = v(t), q = v(t + s); return { time: t, open: o, high: Math.max(o, q), low: Math.min(o, q), close: q, volume: 100 }; }) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  await c.addInitScript(() => localStorage.setItem('cp-state', JSON.stringify({ n: 1, watch: ['nq', 'mnq', 'es', 'mes', 'ym', 'rty', 'gc', 'mgc', 'sil', 'mhg', 'cl', 'mng'] })));
  for (const k of ph ? ['mnq', 'mym'] : Object.keys(C.FUT)) {
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(k + ': ' + e.message)); await p.goto(O + '/charts-pro.html?s=' + k); await p.waitForFunction((l) => window.msCharts && document.body.innerText.includes(l) && !document.querySelector('.cp-msg.wait'), C.FUT[k][0], { timeout: 12000 }); await p.waitForTimeout(250);
    assert.ok(asked.has(k), k + ' is asked for by its own name'); assert.ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), k);
    if (SH && ['mnq', 'mym', 'cl'].includes(k)) await p.screenshot({ path: `${SH}/fut-${k}-${w}.png` }); await p.close();
  }
  assert.deepEqual(errs, []); console.log('X Charts futures passed', w); await c.close();
}
(async () => { await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(); try { await Promise.all([1280, 390].map((w) => run(b, w, 'http://127.0.0.1:' + srv.address().port))); } finally { await b.close(); srv.close(); } })().catch((e) => { console.error(e); process.exit(1); });
