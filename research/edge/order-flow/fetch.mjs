// Order flow study: downloads and caches the raw files, then writes 5-minute rows (see lib.mjs) to <dir>/<name>.json.
//   node --use-env-proxy research/edge/order-flow/fetch.mjs <dir> <gold|nas|btc|paxg|xauperp> [fromYear] [toYear]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const [dir, what, y0 = '2020', y1 = '2026'] = process.argv.slice(2), raw = path.join(dir, 'raw'); fs.mkdirSync(raw, { recursive: true });
const p2 = (n) => String(n).padStart(2, '0'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = Date.now();
async function file(url, name) {
  const f = path.join(raw, name); if (fs.existsSync(f)) return f;
  let last = '';
  for (let k = 0; k < 7; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (r.status === 404) { fs.writeFileSync(f, ''); return f; }
      if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); return f; }
      last = 'HTTP ' + r.status;
    } catch (e) { last = String(e.cause?.code || e.message); }
    await sleep(1500 * 2 ** k);
  }
  throw new Error(`${name}: ${last}`);
}
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); })); }

const DUKA = { gold: ['XAUUSD', 1000], nas: ['USATECHIDXUSD', 1000] };
const BIN = { btc: ['futures/um', 'BTCUSDT', 2020, 1], paxg: ['spot', 'PAXGUSDT', 2020, 8], xauperp: ['futures/um', 'XAUUSDT', 2025, 12] };
let rows = [], missing = [];
if (DUKA[what]) {
  const [sym, pt] = DUKA[what], jobs = [];
  for (let d = Date.UTC(+y0, 0, 1); d < Math.min(Date.UTC(+y1 + 1, 0, 1), now - 86400e3); d += 86400e3) {
    const t = new Date(d); if (t.getUTCDay() === 6) continue;
    for (const s of ['BID', 'ASK']) jobs.push([`https://datafeed.dukascopy.com/datafeed/${sym}/${t.getUTCFullYear()}/${p2(t.getUTCMonth())}/${p2(t.getUTCDate())}/${s}_candles_min_1.bi5`, `${sym}_${t.toISOString().slice(0, 10)}_${s}`, d / 1000, s]);
  }
  await pool(jobs, 5, (j) => file(j[0], j[1]).catch((e) => missing.push(e.message)));
  const by = new Map();
  for (const [, name, base, s] of jobs) {
    const f = path.join(raw, name); if (!fs.existsSync(f) || !fs.statSync(f).size) continue;
    const b = execFileSync('xz', ['--format=lzma', '-dc'], { input: fs.readFileSync(f), maxBuffer: 1 << 26 });
    for (let o = 0; o + 24 <= b.length; o += 24) {
      const v = b.readFloatBE(o + 20); if (!(v > 0)) continue;
      const t = base + b.readInt32BE(o), [op, cl, lo, hi] = [4, 8, 12, 16].map((k) => b.readInt32BE(o + k) / pt);
      if (lo > Math.min(op, cl) || hi < Math.max(op, cl)) throw new Error('field order: ' + name);
      if (!by.has(t)) by.set(t, {}); by.get(t)[s] = [op, hi, lo, cl, v];
    }
  }
  let c = null;
  for (const t of [...by.keys()].sort((a, b) => a - b)) {
    const { BID: b, ASK: a } = by.get(t); if (!a || !b) continue;             // a one-sided minute is dropped
    const k = t - (t % 300);
    if (!c || c[0] !== k) { c = [k, ...b.slice(0, 4), ...a.slice(0, 4), 0, 0]; rows.push(c); }
    for (const [i, x] of [[1, b], [5, a]]) { c[i + 1] = Math.max(c[i + 1], x[1]); c[i + 2] = Math.min(c[i + 2], x[2]); c[i + 3] = x[3]; }
    c[9] += b[4]; c[10] += a[4];
  }
} else {
  const [kind, sym, y, m] = BIN[what], jobs = [], N = new Date(now), url = (p, tag) => `https://data.binance.vision/data/${kind}/${p}/klines/${sym}/5m/${sym}-5m-${tag}.zip`;
  for (let d = new Date(Date.UTC(y, m - 1, 1)); d < Date.UTC(N.getUTCFullYear(), N.getUTCMonth(), 1); d.setUTCMonth(d.getUTCMonth() + 1)) jobs.push([url('monthly', d.toISOString().slice(0, 7)), d.toISOString().slice(0, 7)]);
  for (let d = Date.UTC(N.getUTCFullYear(), N.getUTCMonth(), 1); d < now - 86400e3; d += 86400e3) { const g = new Date(d).toISOString().slice(0, 10); jobs.push([url('daily', g), g]); }
  await pool(jobs, 6, (j) => file(j[0], `${what}_${j[1]}.zip`).catch((e) => missing.push(e.message)));
  for (const [, g] of jobs) {
    const f = path.join(raw, `${what}_${g}.zip`); if (!fs.existsSync(f) || !fs.statSync(f).size) { missing.push('none: ' + g); continue; }
    for (const line of execFileSync('unzip', ['-p', f], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')) {
      const x = line.split(',').map(Number); if (!(x[0] > 0)) continue;                        // header or blank
      const t = Math.round(x[0] > 1e14 ? x[0] / 1e6 : x[0] / 1e3), p = [x[1], x[2], x[3], x[4]];   // spot files are in microseconds from 2025
      rows.push([t, ...p, ...p, x[9], x[5] - x[9]]);
    }
  }
  rows.sort((a, b) => a[0] - b[0]);
}
fs.writeFileSync(path.join(dir, `${what}${y0 === '2020' && y1 === '2026' ? '' : `-${y0}-${y1}`}.json`), JSON.stringify(rows));
console.log(what, rows.length, rows.length ? `${new Date(rows[0][0] * 1000).toISOString()} .. ${new Date(rows.at(-1)[0] * 1000).toISOString()}` : '', 'missing', missing.length, missing.slice(0, 5).join(' | '));
