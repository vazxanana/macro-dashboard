// Market profile on X Charts (2 Jan 2027): draws on an intraday chart, is gone when the indicator is, and not drawn on the daily chart.
// Own server for out/, made-up candles. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const OUT = path.join(__dirname, '../../out'), SH = process.env.SHOTS, C = require('../../assets/cp-core.js'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
const srv = http.createServer((q, r) => { const p = path.join(OUT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
async function run(b, w, O) {
  const ph = w < 700, errs = [], c = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== O) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const s = C.TF[u.searchParams.get('tf')].sec, end = Math.floor(Date.UTC(2027, 0, 1, 18) / 1000 / s) * s, v = (t) => 3500 + 14 * Math.sin(t / 9000) + 6 * Math.sin(t / 2100);
      return r.fulfill({ json: { src: 'OANDA', bars: Array.from({ length: 400 }, (_, i) => { const t = end - (399 - i) * s, o = v(t), q = v(t + s); return { time: t, open: o, high: Math.max(o, q) + 1.5, low: Math.min(o, q) - 1.5, close: q, volume: 100 }; }) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  // the overlay canvas: how many of its pixels carry the profile's orange
  const orange = () => p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('#cp-app canvas')].filter((cv) => cv.width > 200 && cv.height > 200).map((cv) => { const d = cv.getContext('2d')?.getImageData(0, 0, cv.width, cv.height).data; let n = 0; if (d) for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 20 && d[i] > 220 && d[i + 1] > 120 && d[i + 1] < 185 && d[i + 2] < 60) n++; return n; })));
  const open = async (tf, ind) => { await p.goto(O + '/charts-pro.html?s=xau'); await p.evaluate(([tf, ind]) => localStorage.setItem('cp-state', JSON.stringify({ n: 1, cells: [{ k: 'xau', tf }], ind, sess: false, brk: false })), [tf, ind]); await p.reload(); await p.waitForFunction(() => window.msCharts); await p.waitForTimeout(2500); };
  await open('15m', []); const none = await orange();
  await open('15m', [{ t: 'tpo', p: { va: 70 } }]); const drawn = await orange(); assert.ok(drawn > none + 2000, `the profile is drawn (${none} -> ${drawn})`);
  assert.match(await p.locator('#cp-app').innerText(), /TPO|Market profile|\b1\b/);
  if (SH) await p.screenshot({ path: `${SH}/tpo-${w}.png` });
  await open('1d', [{ t: 'tpo', p: { va: 70 } }]); const daily = await orange(); if (SH) await p.screenshot({ path: `${SH}/tpo-d-${w}.png` }); assert.ok(daily <= none + 200, `not drawn on the daily chart (${none}, ${drawn}, ${daily})`);
  assert.deepEqual(errs, []); console.log('X Charts market profile passed', w); await c.close();
}
(async () => { await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(); try { for (const w of [1280, 390]) await run(b, w, 'http://127.0.0.1:' + srv.address().port); } finally { await b.close(); srv.close(); } })().catch((e) => { console.error(e); process.exit(1); });
