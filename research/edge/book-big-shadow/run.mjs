// The book's "Big Shadow" (an outside candle closing in its outer quarter, with room to the left) on D1 and H4, six markets
// (PREREGISTRATION.md, pushed first).
//   node --use-env-proxy research/edge/book-big-shadow/run.mjs fetch <dir>   OANDA mid H1 candles -> <dir>/<key>-h1.json (keep out of git)
//   node research/edge/book-big-shadow/run.mjs full <dir>                    the study -> result.json (+ prints a summary)
// Paper research: nothing here is read by the council, the mirror, the live jobs or the pages. Pure pieces are exported.
import fs from 'node:fs';
import path from 'node:path';
import { nights, FIN } from '../../../council/fills.mjs';
import { h4Start, d1End } from '../gold-h4-pinbar/run.mjs';

export const H = 3600, DAY = 86400;
export const P = { ATR_N: 14, ROOM: 7, WIDE: 10, CLOSE_Q: 0.25, ENTRY_BUF: 0.02, STOP_BUF: 0.1, ZONE_ATR: 0.5, LOOK: 100, SW: 2,
  HOLD: 20, NO_SWING_R: 3, SLIP: 0.5 };
export const WIN = { is: ['2020-01-01', '2023-12-31'], oos: ['2024-01-01', '2026-12-09'] };
export const DATA = { from: '2019-01-01', to: '2026-12-10' };   // last H1 candle starts before 2026-12-10 00:00 UTC
export const JUDGED = ['xau', 'xag', 'usdjpy', 'audusd', 'us30', 'spx500'];
export const REPLICA = ['eurusd', 'gbpusd', 'nas100'];
const FX_FIN = { long: 0, short: 0.000034 };
// spread and commission (round trip, of price) and financing a rollover (of price; credits counted as 0): PREREGISTRATION.md "Costs"
export const COST = {
  xau: { spread: 0.30, com: 0.000024, fin: { long: FIN.xau.long, short: 0 } },
  xag: { spread: 0.03, com: 0.000024, fin: { long: 0.000149, short: 0 } },
  usdjpy: { spread: 0.01, com: 0.000045, fin: { long: 0, short: 0.000112 } },
  audusd: { spread: 0.0001, com: 0.000045, fin: FX_FIN },
  us30: { spread: 2.0, com: 0, fin: { long: 0.000172, short: 0 } },
  spx500: { spread: 0.5, com: 0, fin: { long: 0.000172, short: 0 } },
  eurusd: { spread: 0.0001, com: 0.000045, fin: FX_FIN },
  gbpusd: { spread: 0.0001, com: 0.000045, fin: FX_FIN },
  nas100: { spread: 1.5, com: 0, fin: { long: 0.000172, short: 0 } },
};
export const NAMES = { xau: 'XAU/USD', xag: 'XAG/USD', usdjpy: 'USD/JPY', audusd: 'AUD/USD', us30: 'US30', spx500: 'SPX500',
  eurusd: 'EUR/USD', gbpusd: 'GBP/USD', nas100: 'NAS100' };

// candles of a timeframe from H1 rows, each with the H1 index range it holds [a, b] and its ATR(14)
export function build(h1, tf) {
  const keyOf = tf === 'D1' ? d1End : h4Start, c = [];
  h1.forEach(([t, o, h, l, cl], k) => {
    const key = keyOf(t), cur = c.at(-1);
    if (!cur || cur.key !== key) c.push({ key, time: t, open: o, high: h, low: l, close: cl, a: k, b: k });
    else { cur.high = Math.max(cur.high, h); cur.low = Math.min(cur.low, l); cur.close = cl; cur.b = k; }
  });
  const tr = c.map((x, i) => (i ? Math.max(x.high, c[i - 1].close) - Math.min(x.low, c[i - 1].close) : x.high - x.low));
  c.forEach((x, i) => { if (i >= P.ATR_N - 1) { let s = 0; for (let k = i - P.ATR_N + 1; k <= i; k++) s += tr[k]; x.atr = s / P.ATR_N; } else x.atr = null; });
  // swings, 2 a side, strict; known from the close of s + 2
  c.forEach((x, s) => { x.swH = x.swL = false;
    if (s < P.SW || s + P.SW >= c.length) return; let hi = true, lo = true;
    for (let d = 1; d <= P.SW; d++) { if (!(x.high > c[s - d].high && x.high > c[s + d].high)) hi = false; if (!(x.low < c[s - d].low && x.low < c[s + d].low)) lo = false; }
    x.swH = hi; x.swL = lo; });
  return c;
}

// Big Shadow on candle i: +1 bullish, -1 bearish, 0 none. opts.wide = widest of ten required, opts.zone = zone required.
export function bigShadow(c, i, { wide = false, zone = false } = {}) {
  if (i < Math.max(P.LOOK, P.WIDE) || !(c[i].atr > 0)) return 0;
  const x = c[i], p = c[i - 1], R = x.high - x.low;
  if (!(R > 0) || !(x.high > p.high && x.low < p.low)) return 0;
  const side = x.close >= x.low + (1 - P.CLOSE_Q) * R ? 1 : x.close <= x.low + P.CLOSE_Q * R ? -1 : 0;
  if (!side) return 0;
  let lo = Infinity, hi = -Infinity;
  for (let k = i - P.ROOM; k < i; k++) { lo = Math.min(lo, c[k].low); hi = Math.max(hi, c[k].high); }
  if (side > 0 ? !(x.low < lo) : !(x.high > hi)) return 0;
  if (wide) for (let k = i - P.WIDE + 1; k < i; k++) if (!(R > c[k].high - c[k].low)) return 0;
  if (zone) {
    let ok = false;
    for (let s = i - P.LOOK; s <= i - P.ROOM - 1 && !ok; s++) {
      if (s + P.SW > i - 1) continue;
      if (side > 0 ? c[s].swL && Math.abs(c[s].low - x.low) <= P.ZONE_ATR * x.atr : c[s].swH && Math.abs(c[s].high - x.high) <= P.ZONE_ATR * x.atr) ok = true;
    }
    if (!ok) return 0;
  }
  return side;
}

// the book's target: the nearest confirmed swing beyond the trigger in the trade's direction (null = none in 100 candles)
export function zoneTarget(c, i, side, trigger) {
  let best = null;
  for (let s = i - P.LOOK; s <= i - P.SW; s++) {
    if (s < 0) continue;
    if (side > 0 && c[s].swH && c[s].high > trigger && (best == null || c[s].high < best)) best = c[s].high;
    if (side < 0 && c[s].swL && c[s].low < trigger && (best == null || c[s].low > best)) best = c[s].low;
  }
  return best;
}

// one trade from signal candle i on its H1 candles; exit = 'zone' | 1 | 2. Returns null when the entry is not touched or the
// 20th candle is past the data.
export function simulate(h1, c, i, side, exit, cost) {
  const last = i + P.HOLD; if (last >= c.length) return null;
  const x = c[i], atr = x.atr, trig = side > 0 ? x.high + P.ENTRY_BUF * atr : x.low - P.ENTRY_BUF * atr;
  const stop = side > 0 ? x.low - P.STOP_BUF * atr : x.high + P.STOP_BUF * atr, e = c[i + 1];
  let k = -1, fill = null;
  for (let j = e.a; j <= e.b; j++) { const [, o, h, l] = h1[j];
    if (side > 0 ? h >= trig : l <= trig) { k = j; fill = side > 0 ? Math.max(o, trig) : Math.min(o, trig); break; } }
  if (k < 0) return null;
  const risk = Math.abs(fill - stop);
  let target, zoneR = null;
  if (exit === 'zone') { const z = zoneTarget(c, i, side, trig); target = z == null ? fill + side * P.NO_SWING_R * risk : z; zoneR = z == null ? null : side * (z - fill) / risk; }
  else target = fill + side * exit * risk;
  let px = null, how = null, j = k;
  const lastH1 = c[last].b;
  for (; j <= lastH1; j++) { const [, o, h, l, cl] = h1[j];
    if (side > 0 ? l <= stop : h >= stop) { px = j === k ? stop : side > 0 ? Math.min(o, stop) : Math.max(o, stop); how = 'stop'; break; }
    if (j > k && (side > 0 ? h >= target : l <= target)) { px = side > 0 ? Math.max(o, target) : Math.min(o, target); how = 'target'; break; }
    if (j === lastH1) { px = cl; how = 'time'; break; }
  }
  const entryT = h1[k][0], exitT = h1[j][0] + H, gross = side * (px - fill) / risk;
  const trans = cost.spread * (1 + P.SLIP + (how === 'target' ? 0 : P.SLIP)) + cost.com * fill;
  const nn = nights(entryT, exitT), fin = nn * (side > 0 ? cost.fin.long : cost.fin.short) * fill;
  const costR = trans / risk, finR = fin / risk;
  let ci = i + 1; while (ci < last && c[ci].b < j) ci++;
  return { i, exitCandle: ci, side, entryT, exitT, fill, stop, target, risk, exit: px, how, zoneR, nights: nn, gross, costR, finR,
    net: gross - costR - finR, net2: gross - 2 * (costR + finR) };
}

export function runStream(h1, c, cost, { wide, zone, exit }) {
  const out = []; let free = 0;
  for (let i = 1; i < c.length - 1; i++) {
    if (i < free) continue;
    const side = bigShadow(c, i, { wide, zone }); if (!side) continue;
    const tr = simulate(h1, c, i, side, exit, cost); if (!tr) continue;
    out.push(tr); free = tr.exitCandle;
  }
  return out;
}

export const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);
export const inWin = (T, [f, t]) => T.filter((x) => { const s = ymd(x.entryT); return s >= f && s <= t; });
export function monthSums(T, [f, t], key = 'net') {
  const sums = new Map();
  for (let y = +f.slice(0, 4), m = +f.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= t.slice(0, 7); m === 12 ? (y++, m = 1) : m++) sums.set(`${y}-${String(m).padStart(2, '0')}`, 0);
  for (const x of T) { const k = ymd(x.exitT).slice(0, 7); if (sums.has(k)) sums.set(k, sums.get(k) + x[key]); }
  return [...sums.values()];
}
export function tOf(v) { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); return sd ? m / (sd / Math.sqrt(n)) : 0; }
export const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); }
export function holm(ps) { const o = ps.map((p, k) => [p, k]).sort((a, b) => a[0] - b[0]), adj = new Array(ps.length); let run = 0;
  o.forEach(([p, k], r) => { run = Math.max(run, Math.min(1, (ps.length - r) * p)); adj[k] = run; }); return adj; }
const r3 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(3)), r2 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(2));
const med = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function summary(T, w) {
  const n = T.length, mean = (k) => (n ? T.reduce((a, x) => a + x[k], 0) / n : null);
  const zr = T.map((x) => x.zoneR).filter((v) => v != null);
  return { n, gross: r3(mean('gross')), net: r3(mean('net')), net2x: r3(mean('net2')), cost: r3(mean('costR')), fin: r3(mean('finR')),
    win: n ? r2(T.filter((x) => x.net > 0).length / n * 100) : null, targets: T.filter((x) => x.how === 'target').length,
    stops: T.filter((x) => x.how === 'stop').length, longs: T.filter((x) => x.side > 0).length,
    t: r2(tOf(monthSums(T, w))), tGross: r2(tOf(monthSums(T, w, 'gross'))), t2x: r2(tOf(monthSums(T, w, 'net2'))),
    ...(zr.length ? { zoneTargetR: r2(med(zr)), noSwing: T.filter((x) => x.zoneR == null && x.target != null).length } : {}) };
}

export const CONFIGS = [];
for (const tf of ['D1', 'H4']) for (const wide of [true, false]) for (const zone of [true, false]) for (const exit of ['zone', 1, 2])
  CONFIGS.push({ id: `${tf}${wide ? '-W' : ''}${zone ? '-Z' : ''}-${exit === 'zone' ? 'zone' : exit + 'R'}`, tf, wide, zone, exit });

async function fetchH1(dir) {
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync(dir, { recursive: true });
  const from = Date.parse(DATA.from + 'T00:00:00Z') / 1000, end = Date.parse(DATA.to + 'T00:00:00Z') / 1000;
  for (const key of [...JUDGED, ...REPLICA]) {
    const file = path.join(dir, `${key}-h1.json`); if (fs.existsSync(file)) { console.log(key, 'cached'); continue; }
    const m = new Map();
    for (let a = from; a < end;) {
      const b = Math.min(end, a + 4990 * H); let j = null, err = null;
      for (let k = 0; k < 6 && !j; k++) {
        try { const r = await fetch(`${BASE}bars?sym=${key}&tf=1h&from=${a}&to=${b}`, { signal: AbortSignal.timeout(40000) }); const x = r.ok ? await r.json() : null;
          if (x && Array.isArray(x.bars)) j = x; else err = x && x.error ? String(x.error) : `HTTP ${r.status}`; }
        catch (e) { err = String(e.message || e); }
        if (!j) await sleep(2500 * (k + 1));
      }
      if (!j) throw new Error(`${key} ${new Date(a * 1000).toISOString()}: ${err}`);
      for (const x of j.bars) if (!x.live && x.time >= a && x.time < b) m.set(+x.time, [+x.time, +x.open, +x.high, +x.low, +x.close]);
      a = b; await sleep(1500);
    }
    const rows = [...m.values()].sort((p, q) => p[0] - q[0]);
    fs.writeFileSync(file, JSON.stringify(rows));
    console.log(`${key} 1h: ${rows.length} candles, ${ymd(rows[0][0])} to ${ymd(rows.at(-1)[0])}`);
  }
}

function full(dir) {
  const data = {}, candles = {};
  for (const key of [...JUDGED, ...REPLICA]) {
    const h1 = JSON.parse(fs.readFileSync(path.join(dir, `${key}-h1.json`), 'utf8'));
    data[key] = { h1: h1.length, from: ymd(h1[0][0]), to: ymd(h1.at(-1)[0]) };
    candles[key] = { h1, D1: build(h1, 'D1'), H4: build(h1, 'H4') };
  }
  const out = { built: '2026-12-10',
    data: { src: 'OANDA mid H1 via the site candle proxy; D1 = 22:00-22:00 UTC days, H4 on 22/02/06/10/14/18 UTC (Sunday hours before 22:00 with the Sunday 22:00 candle)', markets: data },
    params: P, windows: WIN, costs: COST, judged: JUDGED, replica: REPLICA, configs: {} };
  const ps = [];
  for (const cf of CONFIGS) {
    const per = {}, rep = {}, poolIS = [], poolOOS = [];
    for (const key of [...JUDGED, ...REPLICA]) {
      const { h1 } = candles[key], T = runStream(h1, candles[key][cf.tf], COST[key], cf);
      const is = inWin(T, WIN.is), oos = inWin(T, WIN.oos);
      const row = { is: summary(is, WIN.is), oos: summary(oos, WIN.oos) };
      if (JUDGED.includes(key)) { per[key] = row; poolIS.push(...is); poolOOS.push(...oos); } else rep[key] = row;
    }
    const is = summary(poolIS, WIN.is), oos = summary(poolOOS, WIN.oos), p = 1 - phi(oos.t || 0); ps.push(p);
    out.configs[cf.id] = { tf: cf.tf, wide: cf.wide, zone: cf.zone, exit: cf.exit, is, oos, p: +p.toFixed(4),
      marketsPositiveOOS: JUDGED.filter((k) => per[k].oos.n && per[k].oos.net > 0).length, markets: per, replica: rep };
  }
  holm(ps).forEach((h, j) => { const x = Object.values(out.configs)[j]; x.holm = +h.toFixed(4);
    x.checks = { oosNet: x.oos.net > 0, oosT: x.oos.t >= 2 && x.holm < 0.05, is: x.is.net > 0, cost2x: x.oos.net2x > 0, n: x.oos.n >= 30, markets: x.marketsPositiveOOS >= 4 };
    x.pass = Object.values(x.checks).every(Boolean); });
  const passed = Object.entries(out.configs).filter(([, x]) => x.pass).map(([k]) => k);
  out.passed = passed; out.verdict = `${passed.length ? 'PASS' : 'FAIL'}, ${passed.length} of ${CONFIGS.length}`;
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log('verdict', out.verdict);
  for (const [k, x] of Object.entries(out.configs)) console.log(k.padEnd(16), 'IS', JSON.stringify([x.is.n, x.is.gross, x.is.net, x.is.t]), 'OOS', JSON.stringify([x.oos.n, x.oos.gross, x.oos.net, x.oos.t, x.oos.net2x]), 'holm', x.holm, 'mk+', x.marketsPositiveOOS, x.oos.zoneTargetR ?? '');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, dir] = process.argv.slice(2);
  if (!dir) throw new Error('usage: run.mjs fetch|full <dir>');
  if (cmd === 'fetch') await fetchH1(dir); else full(dir);
}
