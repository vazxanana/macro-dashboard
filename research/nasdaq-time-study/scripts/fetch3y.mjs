import fs from 'node:fs'; import zlib from 'node:zlib';
const BASE = 'https://aureumdesk.co.uk/md/', SEC = 300, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const END = Math.floor(Date.now() / 1000 / 3600) * 3600 - 7200, FROM = Date.parse('2023-12-01T00:00:00Z') / 1000;
const m = new Map();
for (let a = FROM; a < END;) {
  const b = Math.min(END, a + 4999 * SEC); let j = null, err = null;
  for (let k = 0; k < 6 && !j; k++) {
    try { const r = await fetch(`${BASE}bars?sym=nas100&tf=5m&from=${a}&to=${b}`, { signal: AbortSignal.timeout(40000) }); const x = r.ok ? await r.json() : null;
      if (x && x.src === 'OANDA' && Array.isArray(x.bars)) j = x; else err = x && x.error ? String(x.error) : 'HTTP ' + r.status; } catch (e) { err = String(e.message || e); }
    if (!j) await sleep(2000 * (k + 1));
  }
  if (!j) throw new Error(new Date(a * 1000).toISOString() + ': ' + err);
  for (const x of j.bars) if (!x.live && x.time >= a && x.time < b) m.set(+x.time, [+x.time, +x.open, +x.high, +x.low, +x.close, +x.volume || 0]);
  a = b; await sleep(120);
}
const rows = [...m.values()].sort((p, q) => p[0] - q[0]);
fs.writeFileSync('nas100-5m.json.gz', zlib.gzipSync(JSON.stringify(rows)));
console.log(rows.length, new Date(rows[0][0] * 1000).toISOString(), new Date(rows.at(-1)[0] * 1000).toISOString());
