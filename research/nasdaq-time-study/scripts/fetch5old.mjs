import fs from 'node:fs'; import zlib from 'node:zlib';
const BASE = 'https://aureumdesk.co.uk/md/', SEC = 300, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FROM = Date.parse('2019-01-01T00:00:00Z') / 1000, END = Date.parse('2023-12-01T00:00:00Z') / 1000; const m = new Map();
for (let a = FROM; a < END;) {
  const b = Math.min(END, a + 4999 * SEC); let j = null, err = null;
  for (let k = 0; k < 6 && !j; k++) { try { const r = await fetch(`${BASE}bars?sym=nas100&tf=5m&from=${a}&to=${b}`, { signal: AbortSignal.timeout(40000) }); const x = r.ok ? await r.json() : null; if (x && x.src === 'OANDA' && Array.isArray(x.bars)) j = x; else err = x && x.error ? String(x.error) : 'HTTP ' + r.status; } catch (e) { err = String(e.message || e); } if (!j) await sleep(2000 * (k + 1)); }
  if (!j) throw new Error(new Date(a * 1000).toISOString() + ': ' + err);
  for (const x of j.bars) if (!x.live && x.time >= a && x.time < b) m.set(+x.time, [+x.time, +x.open, +x.high, +x.low, +x.close]);
  a = b; await sleep(120);
}
const rows = [...m.values()].sort((p, q) => p[0] - q[0]);
const neu = JSON.parse(zlib.gunzipSync(fs.readFileSync('nas100-5m.json.gz'))).map((r) => r.slice(0, 5));
const all = new Map(); for (const r of rows.concat(neu)) all.set(r[0], r);
const by = {}; for (const r of [...all.values()].sort((p, q) => p[0] - q[0])) (by[new Date(r[0] * 1000).getUTCFullYear()] ||= []).push(r);
for (const [y, v] of Object.entries(by)) fs.writeFileSync(`cache/nas100/5m-${y}.json.gz`, zlib.gzipSync(JSON.stringify(v)));
console.log(Object.entries(by).map(([y, v]) => y + ':' + v.length).join(' '));
