// gold-robust-search, family 2: seven published gold effects (trend, Asian / US hours, reversal after a large day, Monday), each
// tested as written on every period. PREREGISTRATION-family2.md (committed alone first) fixes the rules and the tests; the data
// cleaning of PREREGISTRATION.md's amendment applies (the shared loader `load` of search.mjs).
//   node family2.mjs <cache dir> [extra file]   -> result-family2.json
// Days: UTC days, a Sunday's evening candles counted with Monday (five trading days a week, so 63 / 252 trading days are about a
// quarter / a year). Daily ATR(20) (mean true range) and the 20-day standard deviation of close-to-close returns read only days
// closed before the entry's day. Every trade has a stop, checked on M5 candles from the entry candle on.
import fs from 'node:fs'; import path from 'node:path';
import { load, COST, FIN_LONG, stats, pOne, PERIODS } from './search.mjs';
import { nights } from '../../../council/fills.mjs';   // the broker's financing nights (Wednesday counts three)

const DAY = 86400, H = 3600;
export const SPAN = [PERIODS.D[0], PERIODS.C2[1]];   // 2010-01-01 to 2026-12-05 (the last day counted is 2026-12-04)

// day key of a time: the UTC day number, a Sunday counted as the Monday after it
export const dayKey = (t) => { const k = Math.floor(t / DAY), w = new Date(k * DAY * 1000).getUTCDay(); return w === 0 ? k + 1 : k; };

// helpers built once from the M5 array: times, UTC daily bars
export function context(m5) {
  const t = new Float64Array(m5.length); for (let i = 0; i < m5.length; i++) t[i] = m5[i].t;
  const days = []; for (let i = 0; i < m5.length; i++) { const b = m5[i], k = dayKey(b.t), d = days[days.length - 1];
    if (!d || d.key !== k) days.push({ key: k, o: b.o, h: b.h, l: b.l, c: b.c, i0: i, i1: i });
    else { d.h = Math.max(d.h, b.h); d.l = Math.min(d.l, b.l); d.c = b.c; d.i1 = i; } }
  const keys = new Float64Array(days.map((d) => d.key));
  return { m5, t, days, keys };
}
const lowerBound = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
// index of the first M5 candle at or after time x
export const at = (cx, x) => lowerBound(cx.t, x);
// number of days closed before the day of time ts (= the index of that day when it has candles)
export const closedBefore = (cx, ts) => lowerBound(cx.keys, dayKey(ts));
// ATR(20) of the 20 days before day index j (simple mean of the true range); null without 21 closed days
export function atr(cx, j, N = 20) { if (j < N + 1) return null; let s = 0;
  for (let i = j - N; i < j; i++) { const d = cx.days[i], pc = cx.days[i - 1].c; s += Math.max(d.h - d.l, Math.abs(d.h - pc), Math.abs(d.l - pc)); }
  return s / N; }
// sample standard deviation of the 20 close-to-close returns of the days before day index j
export function retSd(cx, j, N = 20) { if (j < N + 1) return null; const r = [];
  for (let i = j - N; i < j; i++) r.push(cx.days[i].c / cx.days[i - 1].c - 1);
  const mu = r.reduce((s, x) => s + x, 0) / N; return Math.sqrt(r.reduce((s, x) => s + (x - mu) ** 2, 0) / (N - 1)); }

// one trade: fill at the open of candle e, stop at fill -/+ dist, exit at the stop or the open of the first candle at or after X.
// Returns null when the candles end before the trade is over (still open).
export function run(cx, e, side, dist, X, k = 1) {
  const { m5 } = cx, fill = m5[e].o, stop = fill - side * dist; let j = e;
  for (; j < m5.length && m5[j].t < X; j++) { const b = m5[j];
    const beyondOpen = side > 0 ? b.o <= stop : b.o >= stop, touched = side > 0 ? b.l <= stop : b.h >= stop;
    if (beyondOpen) return close(m5[j].o, b.t, 'gap');
    if (touched) return close(stop, b.t, 'stop'); }
  if (j >= m5.length) return null;
  const x = m5[j].o; return close(x, m5[j].t, (side > 0 ? x <= stop : x >= stop) ? 'gap' : 'time');
  function close(exit, exitT, how) { const ts = m5[e].t, fin = side > 0 ? k * nights(ts, exitT) * FIN_LONG * fill : 0;
    return { ts, side, fill, stop, exit, exitT, how, dist, rawR: ((exit - fill) * side) / dist, net: ((exit - fill) * side - COST * k - fin) / dist }; }
}

// signals -> trades with no overlap: a signal while a trade of the rule is open is skipped (a trade still open at the end blocks the rest)
function book(cx, sigs, k) { const out = []; let busyTo = -Infinity;
  for (const s of sigs) { const e = at(cx, s.E); if (e >= cx.m5.length || cx.t[e] >= s.X) continue; const ts = cx.t[e];
    if (ts < busyTo) continue;
    const j = closedBefore(cx, ts), a = atr(cx, j); if (!(a > 0)) continue;
    const side = typeof s.side === 'function' ? s.side(e, j) : s.side; if (!side) continue;
    const dist = s.mult * a; if (!(dist > 0)) continue;
    const tr = run(cx, e, side, dist, s.X, k); if (!tr) { busyTo = Infinity; continue; }
    out.push(tr); busyTo = tr.exitT; }
  return out; }
// calendar days from the first candle to the last, as [day start, weekday]
function* calendar(cx) { if (!cx.m5.length) return; const a = Math.floor(cx.t[0] / DAY), z = Math.floor(cx.t[cx.t.length - 1] / DAY);
  for (let d = a; d <= z; d++) yield [d * DAY, new Date(d * DAY * 1000).getUTCDay()]; }
const cxOf = (m5, opt) => opt.ctx || context(m5);

// A1, A2 trend: Friday 20:00 UTC, the side of the close then (the last M5 close before the fill) against the daily close N trading
// days before; stop 2 x ATR; exit at the next Friday 20:00 (a new trade then)
const trend = (N) => (m5, opt = {}) => { const cx = cxOf(m5, opt), sigs = [];
  for (const [d, w] of calendar(cx)) if (w === 5) sigs.push({ E: d + 20 * H, X: d + 20 * H + 7 * DAY, mult: 2,
    side: (e, j) => { if (j < N || e < 1) return 0; const v = cx.m5[e - 1].c - cx.days[j - N].c; return v > 0 ? 1 : v < 0 ? -1 : 0; } });
  return book(cx, sigs, opt.k || 1); };
export const A1 = trend(63), A2 = trend(252);
// B1 Asian hours long: buy at 22:00 UTC Sunday to Thursday, exit 12:00 UTC the next day, stop 1 x ATR
export const B1 = (m5, opt = {}) => { const cx = cxOf(m5, opt), sigs = [];
  for (const [d, w] of calendar(cx)) if (w <= 4) sigs.push({ E: d + 22 * H, X: d + DAY + 12 * H, mult: 1, side: 1 });
  return book(cx, sigs, opt.k || 1); };
// B2 US hours short: sell at 12:00 UTC Monday to Friday, exit 20:00 UTC the same day, stop 1 x ATR
export const B2 = (m5, opt = {}) => { const cx = cxOf(m5, opt), sigs = [];
  for (const [d, w] of calendar(cx)) if (w >= 1 && w <= 5) sigs.push({ E: d + 12 * H, X: d + 20 * H, mult: 1, side: -1 });
  return book(cx, sigs, opt.k || 1); };
// C1, C2 reversal after a large day: a day's close-to-close return beyond z x the 20-day sd (days closed before the entry day, so
// the large day is the last of the twenty) -> the other way at the next day's first M5 open, exit 24 hours later, stop 1 x ATR
const reversal = (z) => (m5, opt = {}) => { const cx = cxOf(m5, opt), sigs = [];
  for (let j = 21; j < cx.days.length; j++) { const sd = retSd(cx, j); if (!(sd > 0)) continue;
    const r = cx.days[j - 1].c / cx.days[j - 2].c - 1; if (Math.abs(r) <= z * sd) continue;
    const E = cx.t[cx.days[j].i0]; sigs.push({ E, X: E + DAY, mult: 1, side: r > 0 ? -1 : 1 }); }
  return book(cx, sigs, opt.k || 1); };
export const C1 = reversal(2), C2 = reversal(2.5);
// D1 Monday short: sell at Friday 20:00 UTC, exit Monday 20:00 UTC, stop 1 x ATR
export const D1 = (m5, opt = {}) => { const cx = cxOf(m5, opt), sigs = [];
  for (const [d, w] of calendar(cx)) if (w === 5) sigs.push({ E: d + 20 * H, X: d + 3 * DAY + 20 * H, mult: 1, side: -1 });
  return book(cx, sigs, opt.k || 1); };
export const RULES = { A1, A2, B1, B2, C1, C2, D1 };

const inP = (T, [a, b]) => T.filter((x) => x.ts >= a && x.ts < b);
// Holm over the seven one-sided p values
export function holm(ps) { const ord = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  ord.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, p * (ps.length - r))); out[i] = run; }); return out; }
export function judge(rows) {   // rows: { P1, P2, P3, all, allx2 } stats per rule
  const h = holm(rows.map((r) => pOne(r.all.monthT)));
  rows.forEach((r, i) => { r.p = +pOne(r.all.monthT).toFixed(6); r.holm = +h[i].toFixed(6);
    r.tests = { T1: r.P1.net > 0 && r.P1.monthT >= 2, T2: r.P2.net > 0, T3: r.P3.net > 0, T4: r.holm < 0.05, T5: r.allx2.net > 0 };
    r.verdict = Object.values(r.tests).every(Boolean) ? 'HOLDS' : 'FAILS'; });
  return rows; }
export function evaluate(m5) { const ctx = context(m5), rows = [];
  for (const [name, f] of Object.entries(RULES)) { const T = inP(f(m5, { ctx }), SPAN), T2 = inP(f(m5, { ctx, k: 2 }), SPAN);
    const S = (L, p) => stats(inP(L, p), p[0], p[1]);
    const years = {}; for (const x of T) { const y = new Date(x.ts * 1000).getUTCFullYear(); (years[y] ||= { n: 0, sum: 0, win: 0 }); years[y].n++; years[y].sum += x.net; if (x.net > 0) years[y].win++; }
    for (const y in years) { const v = years[y]; years[y] = { n: v.n, net: +(v.sum / v.n).toFixed(4), sumR: +v.sum.toFixed(1), win: +(v.win / v.n).toFixed(4) }; }
    const exits = {}; for (const x of T) exits[x.how] = (exits[x.how] || 0) + 1;
    const row = { rule: name, P1: S(T, PERIODS.D), P2: S(T, PERIODS.C1), P3: S(T, PERIODS.C2), all: S(T, SPAN), allx2: S(T2, SPAN), years, exits };
    if (name[0] === 'A') row.sides = Object.fromEntries([['buys', 1], ['sells', -1]].map(([k, s]) => { const L = T.filter((x) => x.side === s);
      return [k, { P1: S(L, PERIODS.D), P2: S(L, PERIODS.C1), P3: S(L, PERIODS.C2), all: S(L, SPAN) }]; }));
    rows.push(row); }
  return judge(rows); }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-robust-search/family2.mjs')) { const [, , dir, extra] = process.argv;
  const m5 = load(dir, Infinity, extra || null), rows = evaluate(m5);
  const strip = (s) => { const { years, yearsUp, ...r } = s; return r; };
  const out = { built: '2026-12-05', candlesFrom: m5[0].t, candlesTo: m5[m5.length - 1].t,
    periods: { P1: PERIODS.D, P2: PERIODS.C1, P3: PERIODS.C2, all: SPAN }, rules: rows, holds: rows.filter((r) => r.verdict === 'HOLDS').map((r) => r.rule) };
  fs.writeFileSync(path.join(HERE, 'result-family2.json'), JSON.stringify(out, null, 1) + '\n');
  const f = (s) => `n ${s.n} net ${s.net.toFixed(3)} win ${s.win.toFixed(2)} t ${s.monthT.toFixed(2)}`;
  for (const r of rows) { console.log(`${r.rule}  ${r.verdict}  failed: ${Object.entries(r.tests).filter(([, v]) => !v).map(([k]) => k).join(',') || '-'}  holm ${r.holm}`);
    for (const p of ['P1', 'P2', 'P3', 'all', 'allx2']) console.log(`   ${p.padEnd(5)} ${f(r[p])}`);
    if (r.sides) for (const [k, v] of Object.entries(r.sides)) console.log(`   ${k.padEnd(5)} ` + ['P1', 'P2', 'P3'].map((p) => f(strip(v[p]))).join(' | '));
    console.log('   years ' + Object.entries(r.years).map(([y, v]) => `${y}:${v.net.toFixed(2)}`).join(' '), ' exits', JSON.stringify(r.exits)); }
  console.log('holds', out.holds);
}
