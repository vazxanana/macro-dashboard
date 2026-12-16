// Two rules from trading books on gold and the NAS100 CFD (PREREGISTRATION.md, pushed first).
//   node --use-env-proxy research/edge/book-ema-fib/run.mjs fetch <dir>   OANDA mid H1 -> <dir>/<sym>-h1.json (keep out of git)
//   node research/edge/book-ema-fib/run.mjs full <dir>                    the study -> result.json (+ a printed summary)
// Rule A: both 200 EMAs (H1, H4) on one side, an H4 swing breaks, the H1 retest closes back on the break side.
// Rule B: a cluster of Fibonacci levels of H1 swings, the H4 side (EMA 50), a bullish / bearish close back out of the cluster.
// Paper research only: nothing live reads this file.
import fs from 'node:fs';
import path from 'node:path';
import { nights, FIN } from '../../../council/fills.mjs';

export const H = 3600, H4 = 4 * H;
export const WIN = { is: ['2020-01-01', '2023-12-31'], oos: ['2024-01-01', '2026-12-09'] };
export const K = 3, ATR_N = 14, WATCH = 48, HOLD = 120, SEEDS = 40;
export const MK = {
  xau: { name: 'gold', rt: () => 0.60, fin: (px) => FIN.xau.long * px },
  nas100: { name: 'NAS100', rt: (px) => 2 * 2.7e-5 * px, fin: () => 0.62 },
};

// ---- candles and indicators ----------------------------------------------------------------------------------------
export function ema(v, n) {
  const out = new Array(v.length).fill(null); if (v.length < n) return out;
  let s = 0; for (let i = 0; i < n; i++) s += v[i]; let e = s / n; out[n - 1] = e; const k = 2 / (n + 1);
  for (let i = n; i < v.length; i++) { e = v[i] * k + e * (1 - k); out[i] = e; }
  return out;
}
export function atr(c, n = ATR_N) {
  const out = new Array(c.length).fill(null); if (c.length <= n) return out;
  const tr = c.map((x, i) => (i ? Math.max(x.h, c[i - 1].c) - Math.min(x.l, c[i - 1].c) : x.h - x.l));
  let a = 0; for (let i = 1; i <= n; i++) a += tr[i]; a /= n; out[n] = a;
  for (let i = n + 1; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; }
  return out;
}
// H4 from H1 on UTC buckets 00/04/../20; `at` = the moment it can be read (its last H1 candle's close)
export function toH4(h1) {
  const out = []; let cur = null;
  for (const x of h1) {
    const k = Math.floor(x.t / H4) * H4;
    if (!cur || cur.t !== k) { cur = { t: k, o: x.o, h: x.h, l: x.l, c: x.c, at: x.t + H }; out.push(cur); }
    else { cur.h = Math.max(cur.h, x.h); cur.l = Math.min(cur.l, x.l); cur.c = x.c; cur.at = x.t + H; }
  }
  return out;
}
// confirmed swings, 3 a side: { i, type 'H'|'L', p, ci } (ci = index of the candle whose close confirms it)
export function swings(c, k = K) {
  const out = [];
  for (let s = k; s < c.length - k; s++) {
    let hi = true, lo = true;
    for (let j = 1; j <= k; j++) { if (!(c[s].h > c[s - j].h && c[s].h > c[s + j].h)) hi = false; if (!(c[s].l < c[s - j].l && c[s].l < c[s + j].l)) lo = false; }
    if (hi) out.push({ i: s, type: 'H', p: c[s].h, ci: s + k });
    if (lo) out.push({ i: s, type: 'L', p: c[s].l, ci: s + k });
  }
  return out.sort((a, b) => a.ci - b.ci || a.i - b.i);
}
// for each H1 index, the index of the last H4 candle read-able at that H1 candle's close (-1 if none)
function h4Index(h1, h4) {
  const out = new Array(h1.length); let j = -1;
  for (let i = 0; i < h1.length; i++) { const m = h1[i].t + H; while (j + 1 < h4.length && h4[j + 1].at <= m) j++; out[i] = j; }
  return out;
}

export function prep(raw, mk) {
  const c = raw.map(([t, o, h, l, cl]) => ({ t, o, h, l, c: cl }));
  const h4 = toH4(c), close = c.map((x) => x.c), h4c = h4.map((x) => x.c);
  return { mk, c, h4, A: atr(c), e200: ema(close, 200), e20: ema(close, 20), h4e200: ema(h4c, 200), h4e50: ema(h4c, 50),
    hx: h4Index(c, h4), sw1: swings(c), sw4: swings(h4) };
}

// ---- one trade on H1 candles ---------------------------------------------------------------------------------------
// entry at the open of candle e; stop fixed; tgt = R multiple or null; alt = exit after a close through EMA(20)
export function manage(D, e, side, stop, tgt, alt = false, k = 1) {
  const c = D.c; if (e >= c.length) return null;
  const entry = c[e].o, risk = side * (entry - stop); if (!(risk > 0)) return null;
  const target = tgt == null ? null : entry + side * tgt * risk, last = e + HOLD - 1; if (last >= c.length) return null;
  let exit = null, how = null, j = e, exitT = null;
  for (; j <= last; j++) {
    const x = c[j];
    if (side > 0 ? x.l <= stop : x.h >= stop) { exit = side > 0 ? Math.min(x.o, stop) : Math.max(x.o, stop); how = 'stop'; exitT = x.t + H / 2; break; }
    if (target != null && (side > 0 ? x.h >= target : x.l <= target)) { exit = side > 0 ? Math.max(x.o, target) : Math.min(x.o, target); how = 'target'; exitT = x.t + H / 2; break; }
    if (alt && D.e20[j] != null && (side > 0 ? x.c < D.e20[j] : x.c > D.e20[j]) && j + 1 < c.length) { j++; exit = c[j].o; how = 'ema20'; exitT = c[j].t; break; }
    if (j === last) { exit = x.c; how = 'time'; exitT = x.t + H; break; }
  }
  if (exit == null) return null;
  const M = MK[D.mk], entryT = c[e].t, nn = side > 0 ? nights(entryT, exitT) : 0;
  const gross = side * (exit - entry) / risk, cost = M.rt(entry) / risk, fin = side > 0 ? nn * M.fin(entry) / risk : 0;
  return { e, exitIdx: j, side, entryT, exitT, entry, stop, risk, riskAtr: null, exit, how, gross, cost, fin,
    net: gross - k * (cost + fin), net2: gross - 2 * (cost + fin) };
}

// ---- rule A --------------------------------------------------------------------------------------------------------
// signals: { r (retest H1 index), side, stop } in time order, plus counts
export function signalsA(D) {
  const { c, h4, hx, sw4, A } = D, sig = [], n = { breaks: 0, retests: 0, sideOk: 0 };
  // H4 breaks: for each H4 candle, the most recent confirmed unbroken swing high / low
  let lastH = null, lastL = null, s = 0; const breaks = [];
  for (let b = 0; b < h4.length; b++) {
    while (s < sw4.length && sw4[s].ci <= b - 1) { const w = sw4[s++]; if (w.type === 'H') lastH = { ...w }; else lastL = { ...w }; }
    if (lastH && h4[b].c > lastH.p) { breaks.push({ b, side: 1, L: lastH.p }); lastH = null; }
    if (lastL && h4[b].c < lastL.p) { breaks.push({ b, side: -1, L: lastL.p }); lastL = null; }
  }
  let i0 = 0;
  for (const br of breaks) {
    n.breaks++;
    const at = h4[br.b].at; while (i0 < c.length && c[i0].t < at) i0++;
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i < Math.min(c.length - 1, i0 + WATCH); i++) {
      const x = c[i], a = A[i]; if (a == null) break;
      lo = Math.min(lo, x.l); hi = Math.max(hi, x.h);
      if (br.side > 0 ? x.c < br.L : x.c > br.L) break;   // failed break
      const touch = br.side > 0 ? x.l <= br.L + 0.25 * a : x.h >= br.L - 0.25 * a;
      if (!touch) continue;
      n.retests++;
      const j = hx[i], ok = D.e200[i] != null && j >= 0 && D.h4e200[j] != null
        && (br.side > 0 ? x.c > D.e200[i] && h4[j].c > D.h4e200[j] : x.c < D.e200[i] && h4[j].c < D.h4e200[j]);
      if (ok) { n.sideOk++; sig.push({ r: i, side: br.side, stop: br.side > 0 ? lo - 0.1 * a : hi + 0.1 * a, atr: a }); }
      break;
    }
  }
  sig.sort((p, q) => p.r - q.r);
  return { sig, n };
}

// ---- rule B --------------------------------------------------------------------------------------------------------
const RET = [0.382, 0.5, 0.618, 0.786], EXT = [1.272, 1.618];
// the buy-side and sell-side Fibonacci levels from the confirmed swings list (time order)
export function levels(sw) {
  const out = { buy: [], sell: [] }, H_ = sw.filter((x) => x.type === 'H'), L_ = sw.filter((x) => x.type === 'L');
  const hl = H_.at(-1), ll = L_.at(-1);
  if (hl) {
    const lows = L_.filter((x) => x.i < hl.i).slice(-3);
    lows.forEach((L, k) => { if (hl.p > L.p) for (const r of RET) out.buy.push({ p: hl.p - r * (hl.p - L.p), src: 'r' + k }); });
  }
  if (ll) {
    const highs = H_.filter((x) => x.i < ll.i).slice(-3);
    highs.forEach((Hh, k) => { if (Hh.p > ll.p) for (const r of RET) out.sell.push({ p: ll.p + r * (Hh.p - ll.p), src: 'r' + k }); });
  }
  // completed legs, by pivot index order: a swing high then the first swing low after it (down leg), and the mirror
  const piv = [...sw].sort((a, b) => a.i - b.i), down = [], up = [];
  for (let q = 0; q < piv.length; q++) {
    const nx = piv.slice(q + 1).find((x) => x.type !== piv[q].type); if (!nx) continue;
    if (piv[q].type === 'H' && nx.p < piv[q].p) down.push([piv[q], nx]);
    if (piv[q].type === 'L' && nx.p > piv[q].p) up.push([piv[q], nx]);
  }
  // keep only legs whose second pivot is the first opposite pivot (avoid duplicates from repeated same-type pivots)
  const uniq = (legs) => { const m = new Map(); for (const g of legs) m.set(g[1].i + ':' + g[1].type, g); return [...m.values()].sort((a, b) => a[1].i - b[1].i); };
  uniq(down).slice(-2).forEach(([Hh, L], k) => { for (const e of EXT) out.buy.push({ p: Hh.p - e * (Hh.p - L.p), src: 'e' + k }); });
  uniq(up).slice(-2).forEach(([L, Hh], k) => { for (const e of EXT) out.sell.push({ p: L.p + e * (Hh.p - L.p), src: 'e' + k }); });
  return out;
}
// every maximal group within the band holding two sources: [{ lo, hi }]
export function clusters(lv, band) {
  const v = [...lv].sort((a, b) => a.p - b.p), out = []; let lastJ = -1;
  for (let a = 0; a < v.length; a++) {
    let j = a; while (j + 1 < v.length && v[j + 1].p - v[a].p <= band) j++;
    if (j <= lastJ) continue;   // contained in the previous group
    lastJ = j;
    const srcs = new Set(v.slice(a, j + 1).map((x) => x.src));
    if (srcs.size >= 2) out.push({ lo: v[a].p, hi: v[j].p });
  }
  return out;
}
export function signalsB(D) {
  const { c, h4, hx, sw1, A } = D, sig = [], n = { clusterCandles: 0, triggers: 0, sideOk: 0 }, used = new Set();
  let s = 0, cur = [], lv = null;
  for (let i = 1; i < c.length - 1; i++) {
    let changed = false;
    while (s < sw1.length && sw1[s].ci <= i - 1) { cur.push(sw1[s++]); changed = true; }
    if (changed || !lv) lv = levels(cur.slice(-40));
    const a = A[i - 1]; if (a == null) continue;
    const prev = c[i - 1].c, x = c[i], j = hx[i];
    const buyCl = clusters(lv.buy, 0.25 * a).filter((z) => z.hi < prev).sort((p, q) => q.hi - p.hi);
    const sellCl = clusters(lv.sell, 0.25 * a).filter((z) => z.lo > prev).sort((p, q) => p.lo - q.lo);
    if (buyCl.length || sellCl.length) n.clusterCandles++;
    const A_i = A[i];
    for (const [side, list] of [[1, buyCl], [-1, sellCl]]) {
      const z = list.find((q) => (side > 0 ? x.l <= q.hi && x.c > q.hi && x.c > x.o : x.h >= q.lo && x.c < q.lo && x.c < x.o));
      if (!z) continue;
      const key = `${side}:${z.lo.toFixed(5)}:${z.hi.toFixed(5)}`; if (used.has(key)) continue;
      n.triggers++;
      const ok = j >= 0 && D.h4e50[j] != null && (side > 0 ? h4[j].c > D.h4e50[j] : h4[j].c < D.h4e50[j]);
      if (!ok) continue;
      const stop = side > 0 ? z.lo - 0.25 * A_i : z.hi + 0.25 * A_i;
      if (side > 0 ? x.l <= stop : x.h >= stop) continue;
      n.sideOk++; used.add(key);
      sig.push({ r: i, side, stop, atr: A_i });
    }
  }
  return { sig, n };
}

// ---- streams -------------------------------------------------------------------------------------------------------
export function stream(D, sig, tgt, alt = false) {
  const out = []; let free = 0;
  for (const g of sig) {
    if (g.r + 1 < free) continue;
    const tr = manage(D, g.r + 1, g.side, g.stop, tgt, alt); if (!tr) continue;
    if (tr.risk < 2 * MK[D.mk].rt(tr.entry)) continue;   // risk under two round trips: skipped
    tr.riskAtr = tr.risk / g.atr; out.push(tr); free = tr.exitIdx + 1;
  }
  return out;
}

export const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);
export const inWin = (T, [f, t]) => T.filter((x) => { const s = ymd(x.entryT); return s >= f && s <= t; });
export function monthT(T, [f, t], key = 'net') {
  const sums = new Map();
  for (let y = +f.slice(0, 4), m = +f.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= t.slice(0, 7); m === 12 ? (y++, m = 1) : m++) sums.set(`${y}-${String(m).padStart(2, '0')}`, 0);
  for (const x of T) { const k = ymd(x.exitT).slice(0, 7); if (sums.has(k)) sums.set(k, sums.get(k) + x[key]); }
  const v = [...sums.values()], n = v.length, m = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
  return { months: n, t: sd ? m / (sd / Math.sqrt(n)) : 0 };
}
export const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); }
export function holm(ps) { const o = ps.map((p, k) => [p, k]).sort((a, b) => a[0] - b[0]), adj = new Array(ps.length); let run = 0;
  o.forEach(([p, k], r) => { run = Math.max(run, Math.min(1, (ps.length - r) * p)); adj[k] = run; }); return adj; }
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r3 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(3)), r2 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(2));
export function summary(T, w) {
  const n = T.length, mean = (k) => (n ? T.reduce((a, x) => a + x[k], 0) / n : null), mt = monthT(T, w), mg = monthT(T, w, 'gross'), m2 = monthT(T, w, 'net2');
  let eq = 0, pk = 0, dd = 0; for (const x of T) { eq += x.net; pk = Math.max(pk, eq); dd = Math.min(dd, eq - pk); }
  const ra = T.map((x) => x.riskAtr).sort((a, b) => a - b);
  return { n, gross: r3(mean('gross')), net: r3(mean('net')), net2x: r3(mean('net2')), cost: r3(mean('cost')), fin: r3(mean('fin')),
    total: r2(T.reduce((a, x) => a + x.net, 0)), win: n ? r2(T.filter((x) => x.net > 0).length / n * 100) : null,
    stops: T.filter((x) => x.how === 'stop').length, targets: T.filter((x) => x.how === 'target').length,
    other: T.filter((x) => x.how !== 'stop' && x.how !== 'target').length, buys: T.filter((x) => x.side > 0).length,
    riskAtrMedian: r2(ra[Math.floor(ra.length / 2)]), months: mt.months, t: r2(mt.t), tGross: r2(mg.t), t2x: r2(m2.t), dd: r2(dd) };
}
// same-side random entries in the OOS window: same side, stop distance in ATR units, target, cap and costs
export function baseline(D, real, tgt, [f, t]) {
  const c = D.c, idx = []; for (let i = 1; i < c.length - HOLD; i++) { const s = ymd(c[i].t); if (s >= f && s <= t && D.A[i - 1] != null) idx.push(i); }
  const means = [];
  for (let s = 1; s <= SEEDS; s++) {
    const r = rng(s), T = [];
    for (const x of real) {
      let tr = null;
      for (let k = 0; k < 20 && !tr; k++) { const e = idx[Math.floor(r() * idx.length)], stop = c[e].o - x.side * x.riskAtr * D.A[e - 1]; tr = manage(D, e, x.side, stop, tgt); }
      if (tr) T.push(tr.net);
    }
    means.push(T.length ? T.reduce((a, b) => a + b, 0) / T.length : 0);
  }
  return means;
}

// ---- fetch and run -------------------------------------------------------------------------------------------------
async function fetchH1(dir) {
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync(dir, { recursive: true });
  const end = Math.floor(Date.parse('2026-12-10T00:00:00Z') / 1000);
  for (const sym of Object.keys(MK)) {
    const m = new Map();
    for (let a = Math.floor(Date.parse('2019-01-01T00:00:00Z') / 1000); a < end;) {
      const b = Math.min(end, a + 4990 * H); let j = null, err = null;
      for (let k = 0; k < 6 && !j; k++) {
        try { const r = await fetch(`${BASE}bars?sym=${sym}&tf=1h&from=${a}&to=${b}`, { signal: AbortSignal.timeout(40000) }); const x = r.ok ? await r.json() : null;
          if (x && Array.isArray(x.bars)) j = x; else err = x && x.error ? String(x.error) : `HTTP ${r.status}`; }
        catch (e) { err = String(e.message || e); }
        if (!j) await sleep(2500 * (k + 1));
      }
      if (!j) throw new Error(`${sym} ${new Date(a * 1000).toISOString()}: ${err}`);
      for (const x of j.bars) if (!x.live && x.time >= a && x.time < b) m.set(+x.time, [+x.time, +x.open, +x.high, +x.low, +x.close]);
      a = b; await sleep(1500);
    }
    const rows = [...m.values()].sort((p, q) => p[0] - q[0]);
    fs.writeFileSync(path.join(dir, `${sym}-h1.json`), JSON.stringify(rows));
    console.log(`${sym} 1h: ${rows.length} candles, ${ymd(rows[0][0])} to ${ymd(rows.at(-1)[0])}`);
  }
}

export const TESTS = [
  { id: 'A-xau', rule: 'A', mk: 'xau', tgt: 2 }, { id: 'A-nas', rule: 'A', mk: 'nas100', tgt: 2 },
  { id: 'B1-xau', rule: 'B', mk: 'xau', tgt: 1 }, { id: 'B1-nas', rule: 'B', mk: 'nas100', tgt: 1 },
  { id: 'B2-xau', rule: 'B', mk: 'xau', tgt: 2 }, { id: 'B2-nas', rule: 'B', mk: 'nas100', tgt: 2 },
];

function full(dir) {
  const D = {}, S = {};
  for (const mk of Object.keys(MK)) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, `${mk}-h1.json`), 'utf8'));
    D[mk] = prep(raw, mk); S[mk] = { A: signalsA(D[mk]), B: signalsB(D[mk]) };
  }
  const out = { built: '2026-12-10',
    data: Object.fromEntries(Object.entries(D).map(([k, x]) => [k, { src: 'OANDA mid H1 via the site proxy', from: ymd(x.c[0].t), to: ymd(x.c.at(-1).t), h1: x.c.length, h4: x.h4.length }])),
    costs: { xau: { roundTrip: 0.60, financingLong: FIN.xau.long + ' x price a night' }, nas100: { roundTrip: '5.4e-5 x price', financingLong: '0.62 points a night' }, shorts: 'no financing' },
    windows: WIN, counts: Object.fromEntries(Object.entries(S).map(([k, x]) => [k, { A: x.A.n, B: x.B.n }])), tests: {}, alternative: {} };
  const ps = [];
  for (const T of TESTS) {
    const all = stream(D[T.mk], S[T.mk][T.rule].sig, T.tgt), oos = inWin(all, WIN.oos), is = inWin(all, WIN.is);
    const so = summary(oos, WIN.oos), si = summary(is, WIN.is), bl = baseline(D[T.mk], oos, T.tgt, WIN.oos), sorted = [...bl].sort((a, b) => a - b);
    const p = 1 - phi(so.t || 0); ps.push(p);
    const years = {}; for (const x of [...is, ...oos]) (years[ymd(x.entryT).slice(0, 4)] ||= []).push(x);
    const side = (X, s, w) => summary(X.filter((x) => x.side === s), w);
    out.tests[T.id] = { rule: T.rule, market: MK[T.mk].name, target: T.tgt + 'R', oos: so, is: si, p: +p.toFixed(4),
      bySide: { oosBuy: side(oos, 1, WIN.oos), oosSell: side(oos, -1, WIN.oos), isBuy: side(is, 1, WIN.is), isSell: side(is, -1, WIN.is) },
      baseline: { beaten: bl.filter((m) => so.net > m).length, of: bl.length, median: r3((sorted[19] + sorted[20]) / 2), p5: r3(sorted[1]), p95: r3(sorted[38]) },
      years: Object.fromEntries(Object.entries(years).map(([y, X]) => [y, { n: X.length, net: r3(X.reduce((a, x) => a + x.net, 0) / X.length) }])) };
  }
  holm(ps).forEach((h, j) => { const x = Object.values(out.tests)[j]; x.holm = +h.toFixed(4);
    x.checks = { n: x.oos.n >= 30, oosNet: x.oos.net > 0, oosT: x.oos.t >= 2 && x.holm < 0.05, is: x.is.net > 0, cost2x: x.oos.net2x > 0, baseline: x.baseline.beaten >= 38 };
    x.pass = Object.values(x.checks).every(Boolean); });
  for (const mk of Object.keys(MK)) {   // rule A's alternative exit: reported, never judged
    const all = stream(D[mk], S[mk].A.sig, null, true);
    out.alternative['A-' + (mk === 'xau' ? 'xau' : 'nas') + '-ema20exit'] = { is: summary(inWin(all, WIN.is), WIN.is), oos: summary(inWin(all, WIN.oos), WIN.oos) };
  }
  const k = Object.values(out.tests).filter((x) => x.pass).length;
  out.verdict = k ? `PASS, ${k} of 6` : 'FAIL, 0 of 6';
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify(out.counts));
  for (const [id, x] of Object.entries(out.tests)) console.log(id, JSON.stringify({ is: [x.is.n, x.is.net, x.is.t], oos: [x.oos.n, x.oos.net, x.oos.t, x.oos.net2x, x.oos.gross], holm: x.holm, bl: x.baseline, checks: x.checks }));
  for (const [id, x] of Object.entries(out.alternative)) console.log(id, JSON.stringify({ is: [x.is.n, x.is.net, x.is.t], oos: [x.oos.n, x.oos.net, x.oos.t] }));
  console.log(out.verdict);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, dir] = process.argv.slice(2);
  if (!dir) throw new Error('usage: run.mjs fetch|full <dir>');
  if (cmd === 'fetch') await fetchH1(dir); else full(dir);
}
