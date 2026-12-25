// Order flow study: the desk's own 5-minute mid prices (Amendment 1), as lib.mjs rows with ask = bid and no flow.
//   node --use-env-proxy research/edge/order-flow/prices.mjs <dir> <xau|nas100>
import fs from 'node:fs';
import path from 'node:path';
const [dir, sym] = process.argv.slice(2), end = Math.floor(Date.now() / 86400e3) * 86400, W = 4900 * 300, jobs = [], by = new Map();
for (let a = Date.UTC(2020, 0, 1) / 1000; a < end; a += W) jobs.push(a);
async function one(a) {
  for (let k = 0; k < 6; k++) {
    try { const r = await fetch(`https://aureumdesk.co.uk/md/bars?sym=${sym}&tf=5m&from=${a}&to=${Math.min(end, a + W)}`, { signal: AbortSignal.timeout(30000) });
      if (r.ok) { for (const b of (await r.json()).bars || []) if (!b.live && b.time < end) by.set(b.time, [b.open, b.high, b.low, b.close]); return; } } catch { /* again */ }
    await new Promise((r) => setTimeout(r, 1500 * (k + 1)));
  }
  throw new Error(`window ${a} failed`);
}
let i = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) await one(jobs[i++]); }));
const rows = [...by].sort((x, y) => x[0] - y[0]).map(([t, p]) => [t, ...p, ...p, 0, 0]);
fs.writeFileSync(path.join(dir, sym + '.json'), JSON.stringify(rows)); console.log(sym, rows.length, new Date(rows[0][0] * 1000).toISOString(), new Date(rows.at(-1)[0] * 1000).toISOString());
