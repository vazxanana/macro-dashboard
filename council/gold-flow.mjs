// Order flow for Obsidian X's gold trades (25 Dec 2026, owner: "add the orderflow to obsidian X"). Shown beside a trade; it takes and skips none.
// The reading is the one tested in research/edge/order-flow: market buys minus market sells of a gold token (PAXG/USDT, keyless public data) over the
// twelve 5-minute candles before a moment. One code for each 5-minute step T: 0 no reading (fewer than 6 of the 12 traded, or level), 1 buyers, 2 sellers.
// Codes are packed four to a byte. A code uses closed candles before T only, and once written it is never changed.
//   node council/gold-flow.mjs data            adds the steps since the last run to data/obsidian/flow.json (first run: from council/gold-flow-seed.json)
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readJson, writeIfChanged } from './jsonio.mjs';
export const STEP = 300, WINDOW = 12, NEED = 6;
const HOST = 'https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=5m&limit=1000';

/** bars: Map(open time -> [bought, sold]). The code at T. */
export function codeAt(bars, T) {
  let s = 0, n = 0; for (let k = 1; k <= WINDOW; k++) { const f = bars.get(T - k * STEP); if (f && f[0] + f[1] > 0) { s += f[0] - f[1]; n++; } }
  return n < NEED || !s ? 0 : s > 0 ? 1 : 2;
}
export const pack = (codes) => { const b = Buffer.alloc(Math.ceil(codes.length / 4)); codes.forEach((c, i) => { b[i >> 2] |= c << (2 * (i & 3)); }); return b.toString('base64'); };
export const unpack = (text, n) => { const b = Buffer.from(text, 'base64'); return Array.from({ length: n }, (_, i) => (b[i >> 2] >> (2 * (i & 3))) & 3); };
export const valid = (f) => !!f && f.v === 1 && f.start % STEP === 0 && Number.isInteger(f.n) && f.n > 0 && typeof f.codes === 'string' && Buffer.from(f.codes, 'base64').length === Math.ceil(f.n / 4);

export async function klines(from, to, f = fetch) {
  const r = await f(`${HOST}&startTime=${from * 1000}&endTime=${to * 1000 - 1}`, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (!Array.isArray(j)) throw new Error('not a candle list');
  return j.map((x) => { const vol = +x[5], buy = +x[9]; if (!Number.isFinite(vol) || !Number.isFinite(buy)) throw new Error('a candle without its volume'); return [Math.round(x[0] / 1000), [buy, vol - buy]]; });
}
/** The file with every step up to `now` added; at most `max` requests a run (about 17 days). A gap in the candles stops it there: no guess is stored. */
export async function extend(file, now, f = fetch, max = 5) {
  const codes = unpack(file.codes, file.n), last = Math.floor(now / STEP) * STEP;
  let T = file.start + file.n * STEP;
  for (let k = 0; k < max && T <= last; k++) {
    const from = T - WINDOW * STEP, to = Math.min(last, from + 1000 * STEP), bars = new Map(await klines(from, to, f));
    for (; T <= to; T += STEP) {
      let whole = true; for (let i = 1; i <= WINDOW; i++) if (!bars.has(T - i * STEP)) whole = false;
      if (!whole && now - T < 86400) return { ...file, n: codes.length, codes: pack(codes) };   // a day later a missing candle counts as no trade
      codes.push(codeAt(bars, T));
    }
  }
  return { ...file, n: codes.length, codes: pack(codes) };
}
export async function run({ dir = 'data', now = Math.floor(Date.now() / 1000), f = fetch, log = console.log } = {}) {
  const at = path.join(dir, 'obsidian', 'flow.json'), had = readJson(at).value, seed = readJson(fileURLToPath(new URL('./gold-flow-seed.json', import.meta.url))).value;
  const base = valid(had) ? had : seed; if (!valid(base)) throw new Error('no order flow history');
  const next = await extend(base, now, f);
  if (next.n === base.n && valid(had)) return next;
  const out = { ...next, at: new Date((next.start + (next.n - 1) * STEP) * 1000).toISOString() };
  fs.mkdirSync(path.dirname(at), { recursive: true }); writeIfChanged(at, JSON.stringify(out) + '\n');
  log(`order flow: ${next.n - base.n} new steps, to ${out.at}`); return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('order flow: ' + e.message); process.exitCode = 1; });
