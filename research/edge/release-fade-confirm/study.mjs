// Edge research · release-fade-confirm: the frozen NAS100 release-range fade (N5, fade, 2R) of release-minutes-recent, judged
// once on data it was never judged on: NAS100 2019 and the S&P 500 CFD (every year); DE40 reported. PREREGISTRATION.md was
// committed alone before this file. Paper research only; nothing live reads it.
//   node research/edge/release-fade-confirm/study.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { clean } from '../gold-robust-search/search.mjs';
import { releases } from '../vb-news-days/run.mjs';
import { pFromT, DATA_DIR } from '../_lib/edgekit.mjs';
import { signals, trade, ny, summ, MARKETS } from '../release-minutes-recent/study.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..', '..');
const DAY = 86400, M5 = 300, N = 5, RULE = 'fade', EXIT = '2R';
// costs (PREREGISTRATION.md "Costs"): NAS100 is already in MARKETS; the two other indices take the dearer of the repo's two figures
const FIN_IDX = (p) => (0.06 / 360) * p;
MARKETS.spx500 = { cost: (p) => Math.max(4.7e-5 * p, 0.4), fin: FIN_IDX };
MARKETS.de40 = { cost: (p) => Math.max(5e-5 * p, 1.5), fin: FIN_IDX };
export const MKS = ['nas100', 'spx500', 'de40'];
export const WINDOWS = { Y2019: ['2019-01-01', '2019-12-31'], P2020: ['2020-01-01', '2023-12-31'], D: ['2024-01-01', '2025-06-30'], C: ['2025-07-01', '2099-12-31'], ALL: ['2019-01-01', '2099-12-31'] };
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const sdv = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)) : NaN; };
const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null), r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);

export function loadMk(dir, mk, from) { const out = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t >= from) out.push({ t, o, h, l, c }); }
  out.sort((a, b) => a.t - b.t); const u = []; for (const b of out) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }

const pOne = (t, months) => (months > 1 ? (t > 0 ? pFromT(t, months - 1) / 2 : 1 - pFromT(t, months - 1) / 2) : 1);
const lite = (s) => (s.n ? { n: s.n, net: s.net, net2x: s.net2x, win: s.win, monthT: s.monthT, months: s.months, buys: s.buys, sells: s.sells } : { n: 0 });

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] || DATA_DIR;
  const rel = releases(JSON.parse(fs.readFileSync(path.join(ROOT, 'council', 'consensus-history.json'), 'utf8'))).filter((r) => r.day >= '2019-01-01');
  const relDays = new Map(); for (const r of rel) { if (!relDays.has(r.day)) relDays.set(r.day, []); relDays.get(r.day).push(r); }
  const evs = rel.map((r) => { const fomcSame = (relDays.get(r.day) || []).some((x) => x.type === 'FOMC' && x.t > r.t);
    return { ...r, clock: r.type === 'FOMC' ? '14:00' : '08:30', end: fomcSame ? ny(r.day, 14, 0) : ny(r.day, 16, 0) }; });
  const ctl = []; for (let t = Date.parse('2019-01-01T00:00:00Z') / 1000; t < Date.parse('2026-12-31T00:00:00Z') / 1000; t += DAY) { const w = new Date(t * 1000).getUTCDay(), day = ymd(t);
    if (w === 0 || w === 6 || relDays.has(day)) continue; ctl.push({ day, t: ny(day, 8, 30), clock: '08:30', end: ny(day, 16, 0) }, { day, t: ny(day, 14, 0), clock: '14:00', end: ny(day, 16, 0) }); }
  const T0 = Date.parse('2018-12-20T00:00:00Z') / 1000, res = { built: '2026-12-05', rule: 'release-minutes-recent N5 fade 2R (frozen)', windows: WINDOWS, markets: {}, tr: {} };
  for (const mk of MKS) { const bars = loadMk(dir, mk, T0), idx = new Map(bars.map((b, i) => [b.t, i])), last = ymd(bars[bars.length - 1].t);
    const ev = evs.filter((e) => e.day <= last), rows = { rel: [], flip: [], ctl: [] }; let withRange = 0, brk = 0, nights = 0;
    for (const [arr, src, flip] of [[rows.rel, ev, false], [rows.flip, ev, true], [rows.ctl, ctl.filter((c) => c.day <= last), false]]) for (const e of src) {
      const s = signals(bars, idx, e.t, N, e.end); if (arr === rows.rel && s) { withRange++; if (s.break) brk++; } const g = s?.[RULE]; if (!g) continue;
      const x = trade(bars, g, EXIT, e.end, mk, flip); if (!x) continue; if (x.net1 !== x.gross - MARKETS[mk].cost(g.entry) / x.risk) nights++;
      arr.push({ ...x, mk, day: e.day, type: e.type || 'ctl', clock: e.clock, delayMin: (bars[g.i].t + M5 - e.t) / 60 }); }
    res.markets[mk] = { first: ymd(bars[0].t), last, bars: bars.length, events: ev.length, withRange, breaks: brk, tradesWithFinancing: nights };
    res.tr[mk] = rows; }
  const TR = res.tr; delete res.tr;
  const endOf = (mk, w) => (WINDOWS[w][1] > res.markets[mk].last ? res.markets[mk].last : WINDOWS[w][1]);
  const inW = (A, w) => A.filter((x) => x.day >= WINDOWS[w][0] && x.day <= WINDOWS[w][1]);
  function matched(R, Cc) { const cm = new Map(); for (const x of Cc) { const k = x.day.slice(0, 7) + x.clock; if (!cm.has(k)) cm.set(k, []); cm.get(k).push(x.net1); }
    const dm = new Map(), all = []; for (const x of R) { const v = cm.get(x.day.slice(0, 7) + x.clock); if (!v) continue; const d = x.net1 - mean(v); all.push(d);
      const m = x.day.slice(0, 7); if (!dm.has(m)) dm.set(m, []); dm.get(m).push(d); }
    const mv = [...dm.values()].map(mean), s = sdv(mv); return { n: all.length, diff: r3(mean(all)), months: mv.length, monthT: r2(s > 0 ? mean(mv) / (s / Math.sqrt(mv.length)) : 0) }; }
  const block = (mk, R, F, Cc, a, b) => ({ ...lite(summ(R, a, b)), pOne: (() => { const s = summ(R, a, b); return s.n ? r3(pOne(s.monthT, s.months)) : null; })(),
    byType: Object.fromEntries(['CPI', 'NFP', 'FOMC'].map((ty) => { const s = summ(R.filter((x) => x.type === ty), a, b); return [ty, { n: s.n, net: s.net ?? null }]; })),
    control: (() => { const s = summ(Cc, a, b); return { n: s.n, net: s.net ?? null, net2x: s.net2x ?? null, monthT: s.monthT ?? null }; })(), matched: matched(R, Cc),
    placebo: (() => { const s = summ(F, a, b); return { n: s.n, net: s.net ?? null, monthT: s.monthT ?? null }; })(),
    medianDelayMin: R.length ? R.map((x) => x.delayMin).sort((u, v) => u - v)[Math.floor(R.length / 2)] : null });
  res.byMarket = {};
  for (const mk of MKS) { res.byMarket[mk] = {};
    for (const w of Object.keys(WINDOWS)) res.byMarket[mk][w] = block(mk, inW(TR[mk].rel, w), inW(TR[mk].flip, w), inW(TR[mk].ctl, w), WINDOWS[w][0], endOf(mk, w));
    res.byMarket[mk].byYear = {}; for (let y = 2019; y <= 2026; y++) { const a = `${y}-01-01`, b = y === 2026 ? res.markets[mk].last : `${y}-12-31`, R = TR[mk].rel.filter((x) => x.day.startsWith(String(y)));
      const s = summ(R, a, b); res.byMarket[mk].byYear[y] = { n: s.n, net: s.net ?? null, net2x: s.net2x ?? null, monthT: s.monthT ?? null }; } }
  // the one judged test: pooled U1 (NAS100 2019) + U2 (SPX500 every year)
  const pick = (mk, w) => (k) => inW(TR[mk][k], w);
  const u1 = pick('nas100', 'Y2019'), u2 = pick('spx500', 'ALL'), endP = res.markets.spx500.last;
  const P = block('pooled', [...u1('rel'), ...u2('rel')], [...u1('flip'), ...u2('flip')], [...u1('ctl'), ...u2('ctl')], '2019-01-01', endP);
  const U2 = res.byMarket.spx500.ALL;
  const bar = { nAtLeast100: P.n >= 100, net1xPositive: P.net > 0, net2xPositive: P.net2x > 0, monthTAtLeast2: P.monthT >= 2, spxNet1xPositive: U2.net > 0, spxNet2xPositive: U2.net2x > 0 };
  res.judged = { sample: 'NAS100 2019 + SPX500 2019 to the end of the data', ...P, bar, pass: Object.values(bar).every(Boolean) };
  res.verdict = res.judged.pass ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  const line = (s) => `n ${s.n} net ${s.net} (2x ${s.net2x}) t ${s.monthT} | ctl ${s.control?.net} matched ${s.matched?.diff} (t ${s.matched?.monthT}) | placebo ${s.placebo?.net}`;
  console.log('markets', JSON.stringify(res.markets));
  console.log('JUDGED', line(res.judged), 'p', res.judged.pOne, JSON.stringify(bar), res.verdict);
  for (const mk of MKS) for (const w of Object.keys(WINDOWS)) console.log(mk, w, line(res.byMarket[mk][w]), JSON.stringify(res.byMarket[mk][w].byType), 'B', JSON.stringify(res.byMarket[mk][w].buys), 'S', JSON.stringify(res.byMarket[mk][w].sells));
  for (const mk of MKS) console.log(mk, 'years', JSON.stringify(res.byMarket[mk].byYear));
}
