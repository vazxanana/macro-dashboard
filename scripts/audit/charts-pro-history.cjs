// Charts Pro: scrolling a long way back (23 Dec 2026, owner: "Let's increase that numbers"): node scripts/audit/charts-pro-history.cjs (needs out/)
// Made-up candles with a closed weekend and a five-day holiday; nothing leaves the machine. It scrolls until the limit, checks that the view
// stays on the same candle, that a closed market never ends the history, and prints what a read and a price cost at that size.
const fs = require('fs'), { chromium } = require('playwright'), SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
require('./phone-view.cjs')(chromium);
const NOW = Date.UTC(2026, 11, 23, 12) / 1000, shut = (t) => { const d = new Date(t * 1000), w = d.getUTCDay(), h = d.getUTCHours(); return w === 6 || (w === 5 && h >= 22) || (w === 0 && h < 23) || (t >= Date.UTC(2026, 11, 9) / 1000 && t < Date.UTC(2026, 11, 14) / 1000); };
let START = 0; const px = (t) => 3000 + 200 * Math.sin(t / 9e5) + 20 * Math.sin(t / 7e3);
const made = (sec, from, to) => { const out = []; for (let t = Math.ceil(from / sec) * sec; t <= to; t += sec) if (t >= START && (sec > 3600 || !shut(t))) { const o = px(t), c = px(t + sec); out.push({ time: t, open: o, high: Math.max(o, c) + 1, low: Math.min(o, c) - 1, close: c, volume: 100 }); } return out; };
(async () => { const b = await chromium.launch(), fails = [];
  const one = async (name, ctx, tf, rate, ind, want, mk, own) => { const c = await b.newContext({ ...ctx, serviceWorkers: 'block' }), p = await c.newPage(), bad = (m) => fails.push(name + ': ' + m); let reads = 0; p.on('pageerror', (e) => bad(e.message)); p.setDefaultTimeout(60000);
    await p.clock.install({ time: NOW * 1000 });
    await c.addInitScript((st) => { localStorage.setItem('cp-state', JSON.stringify(st)); if (st.own) localStorage.setItem('ms-scripts-' + st.who, JSON.stringify([{ id: 'zones1', name: 'Zones', lang: 'pine', code: st.own, at: 1 }])); window.ESL = []; window.EventSource = class { constructor(u) { this.u = u; this.L = {}; window.ESL.push(this); } addEventListener(k, f) { this.L[k] = f; } close() {} }; }, { n: 1, cells: [{ k: 'xau', tf }], ind, ...(mk ? { mk: { on: true } } : {}), ...(own ? { own, who: 'M' } : {}) });
    await c.route(/.*/, async (r) => { const u = new URL(r.request().url()), q = u.searchParams; if (u.origin !== 'https://cp.test') return r.abort(); if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'macro', name: 'M', role: 'viewer', perms: {} } } });
      if (u.pathname === '/md/bars') { const sec = SEC[q.get('tf')] || 3600; if (q.get('tf') === tf) reads++; let f = +q.get('from'), to = Math.min(NOW, +q.get('to') || NOW); if (!f) { f = to - 5 * 86400 - (+q.get('n') || 500) * sec; } f = Math.max(f, to - 4999 * sec); let B = made(sec, f, to); if (!q.get('from')) B = B.slice(-(+q.get('n') || 500)); return r.fulfill({ json: { src: 'OANDA', bars: B } }); }
      // the page has no hook for a test: one is added to the script as it is served here
      if (/charts-pro\.js$/.test(u.pathname)) { let t = fs.readFileSync('out/assets/charts-pro.js', 'utf8').replace('  window.cpState = ', '  window.cpHistoryTest = { c: () => act(), older: () => older(act()), size: () => act().bars.length, view: () => act().chart.timeScale().getVisibleLogicalRange().from, bars: () => act().bars, ended: () => act().noOld, drawMs: () => { const t0 = performance.now(); draw(act()); return performance.now() - t0; }, tick: () => { const t0 = performance.now(); act().indAt = 0; tickCell(act()); return performance.now() - t0; } };\n  window.cpState = '); if (process.env.MAX) t = t.replace(/MAX_OLD = \d+/, `MAX_OLD = ${process.env.MAX}`).replace(/deepest\(c\) \{?\)? ?return/, 'MAX_OLD) return'); return r.fulfill({ body: t, contentType: 'text/javascript' }); }
      const f = 'out' + (u.pathname === '/pro' ? '/charts-pro.html' : u.pathname); return !/^\/(api|md|cdata)\//.test(u.pathname) && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.fulfill({ status: 404, json: {} }); });
    try { await p.goto('https://cp.test/pro'); await p.waitForFunction(() => /O\s*[\d,.]+/.test(document.querySelector('.cp-lg')?.textContent || '')); await p.waitForTimeout(500);
      const s = await c.newCDPSession(p); if (rate > 1) await s.send('Emulation.setCPUThrottlingRate', { rate });
      if (own) await p.evaluate(() => { const E = window.MS_SCRIPT, run = E.run; window.RUNS = 0; E.run = function () { window.RUNS++; return run.apply(E, arguments); }; });
      const r = await p.evaluate(async () => { const T = window.cpHistoryTest, L = []; let n = 0; const f0 = T.size(); for (let i = 0; i < 90; i++) { const a = T.size(), v = T.view(), t0 = performance.now(); await T.older(); const z = T.size(); if (z === a) break; n = z; const w = T.view(); L.push({ z, ms: performance.now() - t0, draw: window.RUNS == null ? T.drawMs() : 0, off: Math.abs((w - v) - (z - a)) }); }
        const G = []; for (let i = 0; i < 12; i++) G.push(T.tick()); const B = T.bars(); let gap = 0; for (let i = 1; i < B.length; i++) if (!(B[i].time > B[i - 1].time)) gap++; return { f0, n, L, gap, first: B[0].time, tick: G.sort((x, y) => x - y)[6], end: T.ended() }; });
      console.log(name.padEnd(16), tf, `${r.n} candles back to ${new Date(r.first * 1000).toISOString().slice(0, 10)}, ${reads} reads, last redraw ${Math.round(r.L.at(-1)?.draw)} ms, a price ${r.tick.toFixed(1)} ms`);
      // a member's own script follows the view (owner: "once I add my indicator, the chart gets stuck at October 8th")
      if (own) { const at = async (from) => { await p.evaluate((f) => window.cpHistoryTest.c().chart.timeScale().setVisibleLogicalRange({ from: f, to: f + 200 }), from); await p.clock.runFor(300); await p.waitForTimeout(300);
          return p.evaluate((f) => { const c = window.cpHistoryTest.c(), row = c.rows.find((x) => x.d.mine); const v = row.vals[0].v, L = [...c.pineLayers.values()][0].layer, D = L.rows.filter((d) => d.drawing === 'label'), near = D.filter((d) => d.x + L.shift >= f && d.x + L.shift <= f + 200);
            return { line: v.slice(f, f + 200).filter((x) => x != null).length, labels: near.length, wrong: near.filter((d) => Math.abs(d.y - c.bars[d.x + L.shift].high) > 1e-6).length, len: v.length === c.bars.length, stretch: L.bars.length }; }, from); };
        const runs = await p.evaluate(() => window.RUNS); console.log(`  script runs while ${r.L.length} reads landed: ${runs}`); if (runs > 4 && r.L.length > 10) bad(`the script ran ${runs} times while history loaded`);
        for (const f of [0, 40000, r.n - 250]) { const q = await at(f); console.log(`  the script at candle ${f}: ${q.line} of 200 line points, ${q.labels} labels, worked out on ${q.stretch}`); if (q.line < 190 || !q.labels || q.wrong || !q.len || q.stretch > 19000) bad(`the script at candle ${f}: ${JSON.stringify(q)}`); } }
      if (START && !(r.end && r.first - START < 3 * 86400)) bad('did not reach the first candle there is, or went on asking'); if (r.n < want) bad(`stopped at ${r.n} candles, wanted ${want}`); if (r.gap) bad('candles out of order'); if (r.L.some((x) => x.off > 1)) bad('the view moved off its candle');
    } catch (e) { bad(e.message.split('\n')[0]); } await c.close(); };
  const desk = { viewport: { width: 1366, height: 800 } }, phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, ind = [{ t: 'ema', p: { n: 20 } }, { t: 'ema', p: { n: 200 } }, { t: 'rsi', p: { n: 14 } }], W = +process.env.WANT || 0;
  await one('desk', desk, '1m', 1, ind, W || 100000); await one('desk + markup', desk, '5m', 1, ind, W || 100000, true); await one('phone', phone, '1m', 1, ind, W || 12000);
  const zones = `//@version=5
indicator("Zones", overlay=true, max_labels_count=500)
ph = ta.pivothigh(high, 5, 5)
if not na(ph)
    label.new(bar_index - 5, ph, "H")
plot(ta.sma(close, 5))`;
  await one('desk + own script', desk, '5m', 1, [{ t: 'custom', sid: 'zones1', p: {} }], W || 100000, false, zones);
  START = NOW - 30 * 86400; await one('a short history', desk, '1m', 1, ind, 20000);
  await b.close(); console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'PASS charts scroll a long way back'); process.exit(fails.length ? 1 : 0); })();
