// bos-london-markets: the frozen M30 BOS London rule (chosen on gold) on ten other markets, 2024 to today (PREREGISTRATION.md).
//   node study.mjs <cache dir>   -> result.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { COSTS } from '../_lib/edgekit.mjs';
import { nights } from '../../../council/fills.mjs';
import { TFS, clean, stats } from '../gold-robust-search/search.mjs';
import { G } from '../gold-bos-london-exec/orders.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const MARKETS = ['eurusd', 'gbpusd', 'usdjpy', 'audusd', 'nzdusd', 'usdcad', 'usdchf', 'eurjpy', 'xag', 'nas100'];
export const NQ = { rel: 2.7e-5, finLong: 0.62 };
export function loadMk(dir, mk) { const m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue; for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) m5.push({ t, o, h, l, c }); }
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }
export function setMk(m5, mk) { const set = {};
  for (const [tf, sec] of [...Object.entries(TFS), ['1d', 86400]]) { const D = prep(toArrays(build(m5, 300, sec)), mk); D.sec = sec; D.tf = tf;
    if (mk === 'nas100') { D.cost = 0; D.costRel = NQ.rel; } else { D.cost = COSTS[mk]; D.costRel = 0; } set[tf] = D; }
  return set; }
export function tradesMk(set, mk, from, to, flip = false) { const g = { ...G, mk }, D = set[g.tf], find = (x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  const out = []; simulate4(set, g, find(from), find(to), flip, (x) => { const ts = D.t[x.fi]; if (ts < from || ts >= to) return;
    const fin = mk === 'nas100' && x.side > 0 ? nights(ts, D.t[x.j] + D.sec) * NQ.finLong / x.dist : 0; out.push({ ts, side: x.side, net: x.R - fin, mk }); });
  return out; }
const side = (T) => { const m = (a) => a.length ? +(a.reduce((s, x) => s + x.net, 0) / a.length).toFixed(4) : null, B = T.filter((x) => x.side > 0), S = T.filter((x) => x.side < 0); return { buys: { n: B.length, net: m(B) }, sells: { n: S.length, net: m(S) } }; };

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('bos-london-markets/study.mjs')) {
  const per = {}, all = [], allF = [], allB = []; let end = 0;
  for (const mk of MARKETS) { const set = setMk(loadMk(process.argv[2], mk), mk), D = set['30m'], last = D.t[D.n - 1] + D.sec; end = Math.max(end, last);
    const P = [U(2024), last], B = [U(2020), U(2024)], T = tradesMk(set, mk, ...P), F = tradesMk(set, mk, ...P, true), TB = tradesMk(set, mk, ...B);
    all.push(...T); allF.push(...F); allB.push(...TB);
    per[mk] = { to: new Date(last * 1000).toISOString().slice(0, 10), P: { ...stats(T, ...P), ...side(T) }, flip: stats(F, ...P).net, before: stats(TB, ...B) };
    console.log(mk, per[mk].to, 'n', per[mk].P.n, 'net', per[mk].P.net, 't', per[mk].P.monthT, 'buys', JSON.stringify(per[mk].P.buys), 'sells', JSON.stringify(per[mk].P.sells), 'flip', per[mk].flip, '| 2020-23', per[mk].before.n, per[mk].before.net); }
  const P = [U(2024), end], pooled = stats(all.sort((a, b) => a.ts - b.ts), ...P), up = MARKETS.filter((m) => per[m].P.net > 0).length;
  const tests = { T1: pooled.net > 0 && pooled.monthT >= 2, T2: up >= 6, marketsUp: up };
  const r = { built: '2026-12-05', verdict: tests.T1 && tests.T2 ? 'PASS' : 'FAIL', tests, pooled: { ...pooled, ...side(all) }, pooledFlip: stats(allF.sort((a, b) => a.ts - b.ts), ...P),
    pooledBefore: stats(allB.sort((a, b) => a.ts - b.ts), U(2020), U(2024)), markets: per };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ verdict: r.verdict, tests, pooled: r.pooled, flip: r.pooledFlip.net, before: [r.pooledBefore.n, r.pooledBefore.net, r.pooledBefore.monthT] }));
}
