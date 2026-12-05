// gold-bos-london-regime: does the M30 BOS London rule work only when gold's daily range is large? (PREREGISTRATION.md)
//   node study.mjs <cache dir> <extra file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { load, setOf, trades } from '../gold-robust-search/search.mjs';
import { G } from '../gold-bos-london-exec/orders.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { E: [U(2010), U(2020)], F: [U(2020), U(2024)], R: [U(2024), U(2026, 11, 5)] };
export const LOOK = 500, ATR_N = 14;

// per complete daily candle i: V = ATR14 / close, its percentile among the previous LOOK values, and the close against its 200-day average
export function dailyRegime(D) { const tr = [], V = [], pct = [], above = [];
  for (let i = 0; i < D.n; i++) { tr.push(i ? Math.max(D.h[i] - D.l[i], Math.abs(D.h[i] - D.c[i - 1]), Math.abs(D.l[i] - D.c[i - 1])) : D.h[i] - D.l[i]);
    V.push(i >= ATR_N - 1 ? tr.slice(i - ATR_N + 1, i + 1).reduce((s, x) => s + x, 0) / ATR_N / D.c[i] : null);
    if (i >= ATR_N - 1 + LOOK) { const prev = V.slice(i - LOOK, i); pct.push(prev.filter((x) => x < V[i]).length / LOOK); } else pct.push(null);
    if (i >= 199) { let s = 0; for (let k = i - 199; k <= i; k++) s += D.c[k]; above.push(D.c[i] > s / 200); } else above.push(null); }
  return { V, pct, above }; }
// the last daily candle complete before time ts
export function lastDay(D, ts) { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] + D.sec <= ts) lo = m + 1; else hi = m; } return lo - 1; }
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export function welch(a, b) { if (a.length < 2 || b.length < 2) return 0; const se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length); return se > 0 ? (mean(a) - mean(b)) / se : 0; }
const S = (a) => ({ n: a.length, net: +mean(a).toFixed(4), t: a.length > 1 ? +(mean(a) / (sd(a) / Math.sqrt(a.length))).toFixed(2) : 0 });

export function tag(set, T) { const D = set['1d'], R = dailyRegime(D);
  return T.map((x) => { const i = lastDay(D, x.ts); return { ...x, pct: i >= 0 ? R.pct[i] : null, above: i >= 0 ? R.above[i] : null }; }).filter((x) => x.pct !== null); }
export function split(T) { const hi = T.filter((x) => x.pct >= 0.5).map((x) => x.net), lo = T.filter((x) => x.pct < 0.5).map((x) => x.net);
  const th = (a, b) => T.filter((x) => x.pct >= a && x.pct < b).map((x) => x.net);
  return { high: S(hi), low: S(lo), welch: +welch(hi, lo).toFixed(2),
    thirds: { low: S(th(0, 1 / 3)), mid: S(th(1 / 3, 2 / 3)), high: S(th(2 / 3, 1.01)) },
    ma200: { above: S(T.filter((x) => x.above === true).map((x) => x.net)), below: S(T.filter((x) => x.above === false).map((x) => x.net)) } }; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-bos-london-regime/study.mjs')) {
  const set = setOf(load(process.argv[2], Infinity, process.argv[3] || null)), per = {}, tagged = {};
  for (const [p, [a, b]] of Object.entries(PERIODS)) { tagged[p] = tag(set, trades(set, G, a, b)); per[p] = split(tagged[p]); }
  const EF = tagged.E.concat(tagged.F), hiEF = EF.filter((x) => x.pct >= 0.5).map((x) => x.net), loEF = EF.filter((x) => x.pct < 0.5).map((x) => x.net);
  const tests = { T1: per.E.high.net > per.E.low.net && per.F.high.net > per.F.low.net, T2: welch(hiEF, loEF) >= 2, T3: per.E.high.net > 0 && per.F.high.net > 0 };
  const r = { built: '2026-12-05', rule: G, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL', tests, pooledEF: { high: S(hiEF), low: S(loEF), welch: +welch(hiEF, loEF).toFixed(2) }, periods: per };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ verdict: r.verdict, tests, pooledEF: r.pooledEF, periods: per }, null, 1));
}
