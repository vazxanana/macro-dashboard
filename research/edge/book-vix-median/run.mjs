// book-vix-median: two claims from trading books (PREREGISTRATION.md, committed alone first).
//   A: stand aside when the VIX is above its trailing 90th percentile (the six system lists we run + two always-in benchmarks)
//   B: price reaches the Andrews median line (5-bar fractal forks, touch within 20 candles) against two random baselines
//   node --use-env-proxy research/edge/_lib/fetch-cache.mjs xau 5m 2019   (and nas100), cache outside git (EDGE_DATA)
//   curl -o <dir>/VIXCLS.csv 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS'
//   TMPDIR=<scratch> node --max-old-space-size=6000 research/edge/book-vix-median/run.mjs <edge-data dir>   -> result.json
// Research only: no entry, stop, target or exit of any system changes. Pure pieces are exported for the test.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);
export const IS = [U(2020), U(2024)], OOS0 = U(2024);
export const LOOK = 252, PCT = 0.9, N = 20, DRAWS = 50, SEED = 20261210, STOP_BUF = 0.1, ATR_N = 14;
export const COSTS = { xau: { rt: (p) => 0.30, fin: (p, n) => FIN.xau.long * p * n }, nas100: { rt: (p) => 2.7e-5 * p, fin: (p, n) => 0.62 * n } };

// ─── stats
export const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
export const sd = (v) => { const n = v.length, m = mean(v); return n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; };
function betacf(a, b, x) { const qab = a + b, qap = a + 1, qam = a - 1; let c = 1, d = 1 - (qab * x) / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) { const m2 = 2 * m; let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break; }
  return h; }
function lgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp); let ser = 1.000000000190015; for (const c of g) ser += c / ++y; return -tmp + Math.log((2.5066282746310005 * ser) / x); }
function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b; }
// one-sided upper-tail p of Student's t
export function pUpper(t, df) { if (!(df >= 1) || !Number.isFinite(t)) return 1; const x = df / (df + t * t), p = 0.5 * ibeta(df / 2, 0.5, x); return t > 0 ? p : 1 - p; }
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }
export function welch(a, b) { if (a.length < 2 || b.length < 2) return { t: 0, df: 1 }; const va = sd(a) ** 2 / a.length, vb = sd(b) ** 2 / b.length, se = Math.sqrt(va + vb);
  return { t: se ? (mean(a) - mean(b)) / se : 0, df: (va + vb) ** 2 / ((va ** 2) / (a.length - 1) + (vb ** 2) / (b.length - 1)) }; }
export function maxDD(v) { let eq = 0, pk = 0, dd = 0; for (const x of v) { eq += x; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); } return dd; }
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r3 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(3)), r2 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(2)), r4 = (v) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(4));
// month t: values summed by calendar month (every month from a to b counted when `every`, else only months with data)
export function monthT(rows, a, b, every = true) { const m = new Map();
  if (every) for (let t = a; t < b;) { const d = new Date(t * 1000); m.set(ymd(t).slice(0, 7), 0); t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; }
  for (const [ts, v] of rows) { const k = ymd(ts).slice(0, 7); if (every && !m.has(k)) continue; m.set(k, (m.get(k) || 0) + v); }
  const v = [...m.values()], s = sd(v); return { months: v.length, t: s ? mean(v) / (s / Math.sqrt(v.length)) : 0 }; }

// ─── part A: the VIX signal
export function parseVix(csv) { return csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',')).filter(([d, v]) => d && v && v !== '.' && Number.isFinite(+v)).map(([d, v]) => ({ d, v: +v })); }
// for each VIX index k >= LOOK: high when v[k] is above the 90th percentile (rank ceil(0.9 x 252)) of the 252 closes before it
export function highFlags(vx) { const out = new Array(vx.length).fill(null), rk = Math.ceil(PCT * LOOK) - 1;
  for (let k = LOOK; k < vx.length; k++) { const w = vx.slice(k - LOOK, k).map((x) => x.v).sort((a, b) => a - b); out[k] = vx[k].v > w[rk]; } return out; }
// the class of a fill at ts: the last VIX close dated strictly before ts's UTC date
export function vixClass(vx, flags, ts) { const ds = ymd(ts); let lo = 0, hi = vx.length; while (lo < hi) { const m = (lo + hi) >> 1; if (vx[m].d < ds) lo = m + 1; else hi = m; }
  const k = lo - 1; return k >= 0 ? flags[k] : null; }

// always-in long benchmark on UTC days, 1 x ATR(14 daily) stop, out at the day's last 5-minute close
export function benchmark(m5, mk) { const days = []; let cur = null;
  for (const b of m5) { const k = Math.floor(b.t / 86400); if (!cur || cur.k !== k) { cur = { k, bars: [] }; days.push(cur); } cur.bars.push(b); }
  const C = COSTS[mk], out = [];
  for (let i = 0; i < days.length; i++) { const d = days[i], o = d.bars[0].o; d.h = Math.max(...d.bars.map((x) => x.h)); d.l = Math.min(...d.bars.map((x) => x.l)); d.c = d.bars.at(-1).c; d.o = o; }
  for (let i = ATR_N + 1; i < days.length; i++) { const d = days[i], wd = new Date(d.k * 86400000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    let s = 0; for (let k = i - ATR_N; k < i; k++) s += Math.max(days[k].h, days[k - 1].c) - Math.min(days[k].l, days[k - 1].c); const atr = s / ATR_N; if (!(atr > 0)) continue;
    const fill = d.bars[0].o, stop = fill - atr; let exit = d.bars.at(-1).c, exitT = d.bars.at(-1).t + 300, how = 'time';
    for (let j = 0; j < d.bars.length; j++) { const x = d.bars[j]; if (j > 0 && x.o <= stop) { exit = x.o; exitT = x.t; how = 'stop'; break; } if (x.l <= stop) { exit = stop; exitT = x.t + 300; how = 'stop'; break; } }
    const ts = d.bars[0].t, nn = nights(ts, exitT), cost = (C.rt(fill) + C.fin(fill, nn)) / atr, g = (exit - fill) / atr;
    out.push({ ts, exitT, side: 1, how, net: g - cost, net2: g - 2 * cost }); }
  return out; }

export function partA(lists, vx) { const flags = highFlags(vx), books = {};
  for (const [name, L] of Object.entries(lists)) { books[name] = {};
    for (const [w, a, b] of [['IS', IS[0], IS[1]], ['OOS', OOS0, Infinity]]) { const T = L.filter((x) => x.ts >= a && x.ts < b).map((x) => ({ ...x, hi: vixClass(vx, flags, x.ts) })).filter((x) => x.hi != null), o = { n: T.length };
      for (const k of ['net', 'net2']) { const H = T.filter((x) => x.hi).map((x) => x[k]), R = T.filter((x) => !x.hi).map((x) => x[k]), wt = welch(H, R);
        const day = new Map(); for (const x of T) { const d = ymd(x.ts); if (!day.has(d)) day.set(d, { hi: x.hi, s: 0 }); day.get(d).s += x[k]; }
        const dH = [...day.values()].filter((x) => x.hi).map((x) => x.s), dR = [...day.values()].filter((x) => !x.hi).map((x) => x.s), dw = welch(dH, dR);
        const all = T.map((x) => x[k]), kept = T.filter((x) => !x.hi).map((x) => x[k]);
        o[k] = { nHigh: H.length, nRest: R.length, meanHigh: r4(mean(H)), meanRest: r4(mean(R)), diff: r4(mean(H) - mean(R)), t: r2(wt.t), df: r2(wt.df), p: r4(1 - pUpper(wt.t, wt.df)),
          dayT: r2(dw.t), highDays: dH.length, all: { n: all.length, mean: r4(mean(all)), total: r2(all.reduce((p, q) => p + q, 0)), dd: r2(maxDD(all)) },
          skip: { n: kept.length, mean: r4(mean(kept)), total: r2(kept.reduce((p, q) => p + q, 0)), dd: r2(maxDD(kept)) } }; }
      books[name][w] = o; } }
  return books; }

// ─── part B: candles, fractals, forks
export function candles(m5, P) { const out = []; let cur = null;
  for (const b of m5) { const k = Math.floor((b.t + 7200) / P); if (!cur || cur.k !== k) { cur = { k, t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, end: b.t + 300 }; out.push(cur); } else { cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; cur.end = b.t + 300; } }
  const tr = out.map((x, i) => (i ? Math.max(x.h, out[i - 1].c) - Math.min(x.l, out[i - 1].c) : x.h - x.l));
  out.forEach((x, i) => { if (i >= ATR_N - 1) { let s = 0; for (let k = i - ATR_N + 1; k <= i; k++) s += tr[k]; x.atr = s / ATR_N; } else x.atr = null; });
  return out; }
export function fractal(c, i) { if (i < 2 || i + 2 >= c.length) return 0; const hi = c[i].h > c[i - 2].h && c[i].h > c[i - 1].h && c[i].h > c[i + 1].h && c[i].h > c[i + 2].h;
  const lo = c[i].l < c[i - 2].l && c[i].l < c[i - 1].l && c[i].l < c[i + 1].l && c[i].l < c[i + 2].l; return hi && lo ? 0 : hi ? 1 : lo ? -1 : 0; }
// forks in confirmation order: { c, P: [[i, p, kind] x3] }
export function forks(c) { const piv = [], out = [];
  for (let i = 2; i + 2 < c.length; i++) { const k = fractal(c, i); if (!k) continue; const p = k > 0 ? c[i].h : c[i].l, last = piv.at(-1);
    if (last && last[2] === k) { if (k > 0 ? p > last[1] : p < last[1]) piv[piv.length - 1] = [i, p, k]; continue; }
    piv.push([i, p, k]); if (piv.length >= 3) out.push({ c: i + 2, P: piv.slice(-3).map((x) => x.slice()) }); }
  return out; }
export const lineAt = (a, b, j) => a[1] + (j - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
export const mid = (P) => [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2];
// touch within c+1 .. c+N of the line through A and B (B given in bars relative to the same index frame)
export function touched(c, ci, A, B) { const s0 = Math.sign(c[ci].c - lineAt(A, B, ci));
  for (let j = ci + 1; j <= ci + N; j++) { const L = lineAt(A, B, j), x = c[j]; if (x.l <= L && L <= x.h) return 1; if (s0 && Math.sign(x.o - L) === -s0) return 1; } return 0; }

export function partB(c, f, w, r) {   // f: forks of window w; r: random source
  const pool = []; for (let i = 0; i + N < c.length; i++) if (c[i].atr > 0 && inWin(c[i].end, w)) pool.push(i);
  const rows = [];
  for (const k of f) { const ci = k.c, P = k.P, M = mid(P), real = touched(c, ci, P[0], M);
    let s1 = 0; for (let d = 0; d < DRAWS; d++) { const x = P[1][0] + r() * (P[2][0] - P[1][0]), y = P[1][1] + r() * (P[2][1] - P[1][1]); s1 += touched(c, ci, P[0], [x, y]); }
    let s2 = 0, n2 = 0; for (let d = 0; d < DRAWS; d++) { let cj = null; for (let g = 0; g < 50 && cj == null; g++) { const q = pool[Math.floor(r() * pool.length)]; if (q - (ci - P[0][0]) >= 0) cj = q; } if (cj == null) continue;
      const sc = c[cj].atr / c[ci].atr, mv = P.map(([i, p]) => [i - ci + cj, c[cj].c + (p - c[ci].c) * sc]); s2 += touched(c, cj, mv[0], mid(mv)); n2++; }
    rows.push({ t: c[ci].end, real, b1: s1 / DRAWS, b2: n2 ? s2 / n2 : null }); }
  return rows; }
export const inWin = (t, w) => (w === 'IS' ? t >= IS[0] && t < IS[1] : t >= OOS0);

// secondary: a trade toward the median line
export function lineTrade(c, k, mk) { const ci = k.c, P = k.P, M = mid(P), e = ci + 1; if (e + N - 1 >= c.length) return null;
  const entry = c[e].o, L1 = lineAt(P[0], M, e), side = L1 > entry && P[2][2] < 0 ? 1 : L1 < entry && P[2][2] > 0 ? -1 : 0; if (!side) return null;
  const stop = P[2][1] - side * STOP_BUF * c[ci].atr; if (side > 0 ? entry <= stop : entry >= stop) return null;
  const risk = Math.abs(entry - stop); let exit = null, j = e;
  for (; j <= ci + N; j++) { const x = c[j], L = lineAt(P[0], M, j);
    if (j > e && (side > 0 ? x.o <= stop : x.o >= stop)) { exit = x.o; break; }
    if (j > e && (side > 0 ? x.o >= L : x.o <= L)) { exit = x.o; break; }
    if (side > 0 ? x.l <= stop : x.h >= stop) { exit = stop; break; }
    if (side > 0 ? x.h >= L : x.l <= L) { exit = L; break; }
    if (j === ci + N) { exit = x.c; break; } }
  const C = COSTS[mk], nn = side > 0 ? nights(c[e].t, c[j].end) : 0, cost = (C.rt(entry) + (side > 0 ? C.fin(entry, nn) : 0)) / risk, g = side * (exit - entry) / risk;
  return { ts: c[e].t, side, gross: g, net: g - cost, net2: g - 2 * cost }; }

// ─── run
if (process.argv[1]?.endsWith('book-vix-median/run.mjs')) {
  process.argv[1] = 'book-vix-median-main';   // obsidian-holdout/run.mjs runs its own study when argv[1] ends with run.mjs
  const dir = process.argv[2], t0 = Date.now(), res = { study: 'book-vix-median', ran: new Date().toISOString() };
  const { load: goldLoad } = await import('../gold-robust-search/search.mjs'); const { load: nasLoad } = await import('../nas100-recent-search/search.mjs');
  const M5 = { xau: goldLoad(dir).filter((b) => b.t >= U(2019)), nas100: nasLoad(dir).filter((b) => b.t >= U(2019)) };
  res.data = Object.fromEntries(Object.entries(M5).map(([k, v]) => [k, { first: ymd(v[0].t), last: ymd(v.at(-1).t), bars: v.length }]));
  // part A
  const vf = path.join(dir, 'VIXCLS.csv');
  if (fs.existsSync(vf)) { const csv = fs.readFileSync(vf, 'utf8'), vx = parseVix(csv);
    res.vix = { source: 'FRED VIXCLS', sha256: crypto.createHash('sha256').update(csv).digest('hex'), first: vx[0].d, last: vx.at(-1).d, n: vx.length };
    const { goldLists, nasLists, gate } = await import('../systems-book-sizing/lists.mjs');
    const g = goldLists(dir, null), n = await nasLists(dir), lists = { ...g.lists, ...n.lists }, gt = gate(lists);
    res.gate = Object.fromEntries(Object.entries(gt).map(([s, x]) => [s, x.D])); console.error('lists', (Date.now() - t0) / 1000);
    lists.LG = benchmark(M5.xau, 'xau'); lists.LN = benchmark(M5.nas100, 'nas100');
    const flags = highFlags(vx); res.vix.highShare = { IS: null, OOS: null };
    for (const [w, a, b] of [['IS', IS[0], IS[1]], ['OOS', OOS0, Infinity]]) { const ks = vx.map((x, i) => [x, flags[i]]).filter(([x, f]) => f != null && x.d >= ymd(a) && (b === Infinity || x.d < ymd(b))); res.vix.highShare[w] = r3(ks.filter((x) => x[1]).length / ks.length); res.vix['days' + w] = ks.length; }
    res.A = partA(lists, vx);
    for (const [s, o] of Object.entries(res.A)) o.gateOk = s in res.gate ? res.gate[s].ok : true;
  } else res.A = null;
  // part B
  res.B = {}; res.trade = {}; const r = rng(SEED);
  for (const mk of ['xau', 'nas100']) for (const [tf, P] of [['D1', 86400], ['H4', 14400]]) { const c = candles(M5[mk], P), F = forks(c).filter((k) => k.c + N < c.length && c[k.c].atr > 0), cell = `${mk} ${tf}`;
    res.B[cell] = {}; res.trade[cell] = {};
    for (const w of ['IS', 'OOS']) { const f = F.filter((k) => inWin(c[k.c].end, w)), rows = partB(c, f, w, r), o = { forks: rows.length };
      o.rate = r4(mean(rows.map((x) => x.real))); o.b1 = r4(mean(rows.map((x) => x.b1))); const R2 = rows.filter((x) => x.b2 != null); o.b2 = r4(mean(R2.map((x) => x.b2)));
      const ci = 1.96 * Math.sqrt(0.16 / rows.length); o.near80 = o.rate >= 0.8 - ci && o.rate <= 0.8 + ci; o.ci80 = [r4(0.8 - ci), r4(0.8 + ci)];
      for (const [bk, key] of [['R1', 'b1'], ['R2', 'b2']]) { const mt = monthT(rows.filter((x) => x[key] != null).map((x) => [x.t, x.real - x[key]]), 0, 0, false);
        o[bk] = { excess: r4(mean(rows.filter((x) => x[key] != null).map((x) => x.real - x[key]))), months: mt.months, t: r2(mt.t), p: r4(pUpper(mt.t, mt.months - 1)) }; }
      res.B[cell][w] = o;
      const a = w === 'IS' ? IS[0] : OOS0, b = w === 'IS' ? IS[1] : c.at(-1).end + 1, T = f.map((k) => lineTrade(c, k, mk)).filter(Boolean), net = T.map((x) => x.net), net2 = T.map((x) => x.net2), mt = monthT(T.map((x) => [x.ts, x.net]), a, b), mt2 = monthT(T.map((x) => [x.ts, x.net2]), a, b);
      res.trade[cell][w] = { n: T.length, buys: T.filter((x) => x.side > 0).length, gross: r4(mean(T.map((x) => x.gross))), net: r4(mean(net)), net2: r4(mean(net2)), win: r3(T.filter((x) => x.net > 0).length / T.length), total: r2(net.reduce((p, q) => p + q, 0)), months: mt.months, t: r2(mt.t), t2: r2(mt2.t), p: r4(pUpper(mt.t, mt.months - 1)), dd: r2(maxDD(net)) }; }
    console.error(cell, (Date.now() - t0) / 1000); }
  // Holm: 8 A + 8 B on OOS
  const fam = [];
  const books = ['OBS', 'DOM', 'VB', 'BOS', 'NQ2', 'ONQ', 'LG', 'LN'];
  for (const s of books) { const o = res.A?.[s]?.OOS?.net; fam.push({ id: `A ${s}`, p: o && o.nHigh >= 20 && res.A[s].gateOk ? o.p : 1 }); }
  for (const cell of Object.keys(res.B)) for (const bk of ['R1', 'R2']) fam.push({ id: `B ${cell} ${bk}`, p: res.B[cell].OOS[bk].p });
  holm(fam.map((x) => x.p)).forEach((h, i) => { fam[i].holm = r4(h); });
  res.holm = fam;
  const H = Object.fromEntries(fam.map((x) => [x.id, x.holm]));
  res.passA = {}; if (res.A) for (const s of books) { const A = res.A[s], o = A.OOS.net, i = A.IS.net;
    res.passA[s] = { tested: o.nHigh >= 20 && A.gateOk, holm: H[`A ${s}`], holmOk: H[`A ${s}`] < 0.05, isSame: i.diff < 0, dayT: o.dayT < -1, ddLower: o.skip.dd < o.all.dd };
    res.passA[s].pass = res.passA[s].tested && res.passA[s].holmOk && res.passA[s].isSame && res.passA[s].dayT && res.passA[s].ddLower; }
  res.passB = {}; for (const cell of Object.keys(res.B)) for (const bk of ['R1', 'R2']) { const o = res.B[cell].OOS, i = res.B[cell].IS, rate = o.rate - o[bk === 'R1' ? 'b1' : 'b2'], ri = i.rate - i[bk === 'R1' ? 'b1' : 'b2'];
    res.passB[`${cell} ${bk}`] = { holm: H[`B ${cell} ${bk}`], excessOOS: r4(rate), excessIS: r4(ri), pass: H[`B ${cell} ${bk}`] < 0.05 && rate >= 0.05 && ri > 0 }; }
  const tc = Object.keys(res.trade), th = holm(tc.map((k) => res.trade[k].OOS.p));
  res.passTrade = Object.fromEntries(tc.map((k, i) => { const o = res.trade[k].OOS; return [k, { holm: r4(th[i]), pass: o.t >= 2 && th[i] < 0.05 && o.net2 > 0 && res.trade[k].IS.net > 0 }]; }));
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n'); console.error('done', (Date.now() - t0) / 1000);
}
