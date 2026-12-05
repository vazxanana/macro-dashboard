// gold-robust-search: a fixed grid of the owner's structure entries on gold, chosen on 2010-2019 only, then put to 2020-2024 and
// 2025-2026. PREREGISTRATION.md (committed alone first) fixes the grid, the selection and the tests.
//   node search.mjs discover <cache dir> <part 0-3>   -> discover-<part>.json (reads candles up to 2019-12-31 only)
//   node search.mjs pick                              -> finalists.json (from the four discover files)
//   node search.mjs confirm <cache dir> [extra file]  -> result.json (the finalists on every period)
// <cache dir> = the research candle cache with xau/5m-<year>.json.gz ([t, o, h, l, c] rows).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { FIN, nights } from '../../../council/fills.mjs';   // the broker's triple-swap day (review fix)

const UTCs = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const COST = 0.30, FIN_LONG = FIN.xau.long;
export const PERIODS = { D: [UTCs(2010), UTCs(2020)], C1: [UTCs(2020), UTCs(2025)], C2: [UTCs(2025), UTCs(2026, 11, 5)] };
export const TFS = { '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400 }, UP = { '15m': '1h', '30m': '4h', '1h': '4h', '4h': '1d' };
export const HOLD = { '15m': 96, '30m': 48, '1h': 48, '4h': 30 };
export const TRIGS = [{ kind: 'eg', follow: true },
  ...[12, 24, 48].flatMap((life) => ['egr', 'ef', 'efr'].map((kind) => ({ kind, life }))),
  ...[2, 3, 5].flatMap((P) => ['any', 'bos', 'choch'].map((bo) => ({ kind: 'bo', P, bo }))),
  ...[20, 50].map((N) => ({ kind: 'sweep', N, follow: true })), ...[20, 50].map((N) => ({ kind: 'brk', N }))];
export const SELECT = { n: 300, t: 3, years: 7, finalists: 5 };

// every rule of the grid, in a fixed order
export function grid() { const out = [];
  for (const tf of Object.keys(TFS)) for (const trig of TRIGS) for (const ctx of [null, { tf: UP[tf], kind: 'zone', life: 24 }])
    for (const trend of ['none', 'with']) for (const entry of [{ kind: 'mkt' }, { kind: 'lim', k: 0.5, wait: 6 }])
      for (const st of [['atr', 1.5], ['atr', 3], ['cdl', 0]]) for (const rr of [1, 2, 3]) for (const hours of [null, [7, 12], [12, 17]])
        out.push({ mk: 'xau', tf, trig: [trig], ctx, trend, entry, stopMode: st[0], stop: st[1], rr, hours, side: 'both', dows: null, vol: 'none', volP: 0.5, hold: HOLD[tf], snrDir: false });
  return out; }
export const key = (g) => [g.tf, g.trig.map((t) => t.kind + (t.life ?? '') + (t.P ?? '') + (t.bo ?? '') + (t.N ?? '')).join('&'), g.ctx ? 'ctx' + g.ctx.tf : 'noctx',
  g.trend, g.entry.kind, g.stopMode + (g.stop || ''), 'rr' + g.rr, g.hours ? g.hours.join('-') : 'allday'].join('|');
export const family = (g) => g.tf + '|' + g.trig[0].kind;

// data cleaning (amendment before any run, from the data check): no candle from Friday 21:00 to Sunday 21:00 UTC (stale weekend
// prints in 2009-2012), the two bad-tick windows of 2010, and no flat candle at 20:00-22:59 UTC before 2016 (the daily break's stale prints)
const BAD = [[Date.UTC(2010, 3, 18, 21, 0) / 1000, Date.UTC(2010, 3, 18, 22, 10) / 1000], [Date.UTC(2010, 6, 13, 14, 5) / 1000, Date.UTC(2010, 6, 13, 14, 5) / 1000]];
export function clean(b) { const d = new Date(b.t * 1000), w = d.getUTCDay(), h = d.getUTCHours();
  const flat = b.o === b.h && b.h === b.l && b.l === b.c;
  if (w === 6 || (w === 5 && h >= 22) || (w === 0 && h < 21) || (w === 5 && h === 21 && flat)) return false;   // Fri 21:00-21:59 trades in winter (review fix)
  if (BAD.some(([a, z]) => b.t >= a && b.t <= z)) return false;
  if (d.getUTCFullYear() < 2016 && h >= 20 && h <= 22 && flat) return false;
  return true; }
// extra = an optional gzipped [{t,o,h,l,c}] file that carries the last weeks the cache lacks (the cache's 2026 ends 22 Nov)
export function load(dir, toT = Infinity, extra = null) { let m5 = [];
  for (let y = 2009; y <= 2026; y++) { const f = path.join(dir, 'xau', `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t < toT) m5.push({ t, o, h, l, c }); }
  if (extra) m5 = JSON.parse(zlib.gunzipSync(fs.readFileSync(extra))).filter((b) => b.t < toT).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c })).concat(m5);   // the extra copy wins a shared time (stable sort)
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }
export function setOf(m5) { const set = {};
  for (const [tf, sec] of [...Object.entries(TFS), ['1d', 86400]]) { const D = prep(toArrays(build(m5, 300, sec)), 'xau'); D.sec = sec; D.tf = tf; D.cost = COST; D.costRel = 0; set[tf] = D; }
  return set; }

// net R of each trade of g with its fill in [from, to): the engine's R (cost included) minus a long's overnight financing
export function trades(set, g, from, to, k = 1, flip = false) { const D = set[g.tf], find = (x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  D.cost = COST; const out = [];   // the engine charges $0.30 and skips a trade whose $0.30 is over 0.5R; k > 1 adds the extra cost here, on the same trades (review fix)
  simulate4(set, g, find(from), find(to), flip, (x) => { const ts = D.t[x.fi]; if (ts < from || ts >= to) return;
    const fin = x.side > 0 ? k * nights(ts, D.t[x.j] + D.sec) * FIN_LONG * x.fill / x.dist : 0;
    out.push({ ts, side: x.side, net: x.R - (k - 1) * COST / x.dist - fin }); });
  return out; }
// mean, calendar-month t (every month of the period counted, empty = 0), years positive
export function stats(T, from, to) { const n = T.length, mean = n ? T.reduce((s, x) => s + x.net, 0) / n : 0, m = new Map(), y = new Map();
  for (const x of T) { const d = new Date(x.ts * 1000), mk = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(mk, (m.get(mk) || 0) + x.net); y.set(d.getUTCFullYear(), (y.get(d.getUTCFullYear()) || 0) + x.net); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  return { n, net: +mean.toFixed(4), win: n ? +(T.filter((x) => x.net > 0).length / n).toFixed(4) : 0, monthT: sd > 0 ? +(mu / (sd / Math.sqrt(v.length))).toFixed(3) : 0,
    yearsUp: [...y.values()].filter((s) => s > 0).length, years: Object.fromEntries([...y].map(([k, s]) => [k, +s.toFixed(1)])) }; }
export const passesD = (s) => s.n >= SELECT.n && s.net > 0 && s.monthT >= SELECT.t && s.yearsUp >= SELECT.years;
// finalists: the passing rules by month t, best first, at most one a family (timeframe + trigger kind), at most SELECT.finalists
export function pick(rows) { const seen = new Set(), out = [];
  for (const r of rows.filter((r) => passesD(r.D)).sort((a, b) => b.D.monthT - a.D.monthT)) { const f = family(r.g); if (seen.has(f)) continue; seen.add(f); out.push(r); if (out.length >= SELECT.finalists) break; }
  return out; }
export const pOne = (t) => { const a = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * a), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a); return t >= 0 ? (1 - e) / 2 : (1 + e) / 2; };
export function judge(F) {   // F: finalists with C1, C1x2, C2 stats
  const ord = [...F].sort((a, b) => pOne(a.C1.monthT) - pOne(b.C1.monthT));
  ord.forEach((r, i) => { r.holm = Math.min(1, Math.max(...ord.slice(0, i + 1).map((q, j) => pOne(q.C1.monthT) * (ord.length - j)))); });
  for (const r of F) { r.tests = { T1: r.C1.net > 0 && r.C1.monthT >= 2 && r.holm < 0.05, T2: r.C2.net > 0, T3: r.C1x2.net > 0 };
    r.verdict = r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'HOLDS' : 'FAILS'; }
  return F; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-robust-search/search.mjs')) { const [, , stage, dir, part] = process.argv;
  if (stage === 'discover') { const m5 = load(dir, PERIODS.D[1]), set = setOf(m5), G = grid(), rows = [], [a, b] = PERIODS.D; let k = 0;
    for (let i = 0; i < G.length; i++) { if (i % 4 !== +part) continue; const g = G[i];
      rows.push({ i, key: key(g), g, D: stats(trades(set, g, a, b), a, b), placeboD: stats(trades(set, g, a, b, 1, true), a, b) });
      if (++k % 500 === 0) console.error(part, k); }
    fs.writeFileSync(path.join(HERE, `discover-${part}.json`), JSON.stringify({ candlesTo: m5[m5.length - 1].t, rows: rows.map(({ g, ...r }) => r) }));
  }
  if (stage === 'pick') { const G = grid(), rows = []; for (let p = 0; p < 4; p++) for (const r of JSON.parse(fs.readFileSync(path.join(HERE, `discover-${p}.json`))).rows) rows.push({ ...r, g: G[r.i] });
    const F = pick(rows), pass = rows.filter((r) => passesD(r.D)).length, placebo = rows.filter((r) => passesD(r.placeboD)).length;
    fs.writeFileSync(path.join(HERE, 'finalists.json'), JSON.stringify({ tried: rows.length, passedD: pass, placeboPassedD: placebo, finalists: F.map((r) => ({ i: r.i, key: r.key, family: family(r.g), D: r.D, g: r.g })) }, null, 1) + '\n');
    console.log('tried', rows.length, 'passed D', pass, 'placebo passed', placebo, 'finalists', F.map((r) => r.key + ' t ' + r.D.monthT));
  }
  if (stage === 'confirm') { const fin = JSON.parse(fs.readFileSync(path.join(HERE, 'finalists.json'))), set = setOf(load(dir, Infinity, process.argv[4] || null)), [c1a, c1b] = PERIODS.C1, [c2a, c2b] = PERIODS.C2;
    const F = judge(fin.finalists.map((f) => ({ ...f, C1: stats(trades(set, f.g, c1a, c1b), c1a, c1b), C1x2: stats(trades(set, f.g, c1a, c1b, 2), c1a, c1b), C2: stats(trades(set, f.g, c2a, c2b), c2a, c2b) })));
    const r = { built: '2026-12-05', tried: fin.tried, passedD: fin.passedD, finalists: F, holds: F.filter((f) => f.verdict === 'HOLDS').map((f) => f.key) };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n'); console.log(JSON.stringify(F.map((f) => ({ key: f.key, D: f.D.net, C1: f.C1, C2: f.C2, holm: f.holm, v: f.verdict })), null, 1));
  }
}
