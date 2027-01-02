// Order flow on X Charts (2 Jan 2027): opens from Tools on a crypto chart only, reads both Kraken feeds, follows the market, closes its
// sockets, and leaves the chart alone. Own server for out/, made-up candles and trades. SHOTS=dir keeps pictures.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const OUT = path.join(__dirname, '../../out'), SH = process.env.SHOTS, T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
const srv = http.createServer((q, r) => { const p = path.join(OUT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
async function run(b, w, O) {
  const ph = w < 700, errs = [], socks = [], c = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.origin !== O) return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ann', name: 'Ann', role: 'member', perms: {} } } });
    if (u.pathname === '/md/bars') { const end = Math.floor(Date.now() / 3600000) * 3600; return r.fulfill({ json: { src: 'Kraken', bars: Array.from({ length: 200 }, (_, i) => ({ time: end - (199 - i) * 3600, open: 47000, high: 47100, low: 46900, close: 47000 + (i % 9) * 10, volume: 5 })) } }); }
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  await c.routeWebSocket(/kraken\.com/, (ws) => {
    const s = { url: ws.url(), closed: false }; socks.push(s); ws.onClose(() => { s.closed = true; });
    ws.onMessage((m) => { const sub = JSON.parse(m), ts = new Date().toISOString();
      if (s.url.includes('futures')) ws.send(JSON.stringify({ feed: 'trade', product_id: sub.product_ids[0], side: 'sell', type: 'liquidation', price: 47000, qty: 2, time: Date.now(), uid: 'x' }));
      else ws.send(JSON.stringify({ channel: 'trade', type: 'snapshot', data: [['buy', 47010, 1.5, 1], ['sell', 47000, 0.2, 2]].map(([side, price, qty, trade_id]) => ({ symbol: sub.params.symbol[0], side, price, qty, trade_id, timestamp: ts })) })); });
  });
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const tools = () => p.evaluate(() => document.querySelector('#cp-b-shot').click());   // the Tools button, wherever the layout keeps it
  await p.goto(O + '/charts-pro.html?s=btc'); await p.waitForFunction(() => window.msCharts); await p.waitForTimeout(1500);
  const canvases = await p.locator('#cp-app canvas').count();
  await tools(); await p.click('#cp-pop [data-t="flow"]');
  await p.waitForFunction(() => /Liquidations/.test(document.querySelector('#cp-flow')?.innerText || '') && /\$94,000/.test(document.querySelector('#cp-flow').innerText));
  const text = await p.locator('#cp-flow').innerText(); assert.match(text, /Longs/); assert.match(text, /\+1\.3/); assert.match(text, /\$70,515/);
  assert.ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no sideways scroll');
  if (SH) await p.screenshot({ path: `${SH}/flow-${w}.png` });
  await p.click('#cp-flow .ct-x'); await p.waitForTimeout(500);
  assert.ok(await p.locator('#cp-flow').isHidden()); assert.ok(socks.length === 2 && socks.every((s) => s.closed), 'both sockets closed');
  assert.equal(await p.locator('#cp-app canvas').count(), canvases, 'the chart is as it was');
  await p.goto(O + '/charts-pro.html?s=xau'); await p.waitForFunction(() => window.msCharts); await p.waitForTimeout(1000); await tools();
  assert.equal(await p.locator('#cp-pop [data-t="flow"]').count(), 0, 'crypto only');
  assert.deepEqual(errs, []); console.log('X Charts order flow passed', w); await c.close();
}
(async () => { await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(); try { for (const w of [1280, 390]) await run(b, w, 'http://127.0.0.1:' + srv.address().port); } finally { await b.close(); srv.close(); } })().catch((e) => { console.error(e); process.exit(1); });
