// Edge research · structure-map: what plain market structure does, event by event (PREREGISTRATION.md). Paper research only.
//   EDGE_DATA=<5-minute cache> node run.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
import { build, toArrays, prep, struct, atr, mapUp } from '../auto-researcher/engine.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MARKETS = ['nas100', 'xau', 'usdjpy', 'usdcad'], TFS = { '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 }, UP = { '5m': '30m', '15m': '1h', '30m': '4h', '1h': '4h', '4h': '1d' };
export const PS = [3, 5], EVENTS = ['E1 BOS followed', 'E2 CHoCH followed', 'E3 CHoCH faded', 'E4 pullback 50%'], HTF = ['any', 'with', 'against'];
export const FIX = { stop: 1.5, rr: 2, hold: 48, depth: 0.5, nqCost: 2.7e-5, from: Date.UTC(2025, 0, 1) / 1000, warm: '2024-09-01' };
// the side an event trades at candle i (0 = none): closed candles only
export function sideOf(ms, e, i) {
  const b = ms.bk[i];
  if (e === 0) return b && ms.kd[i] === 1 ? b : 0; if (e === 1) return b && ms.kd[i] === 2 ? b : 0; if (e === 2) return b && ms.kd[i] === 2 ? -b : 0;
  return !b && ms.dp[i] >= FIX.depth ? ms.st[i] : 0;
}
// one cell: the engine's simulate4 exit path (next open, ATR stop, target, time limit, stop first on the fill candle), one position at a time
export function run(D, ms, e, htf, lo, hi) {
  const a = atr(D), out = []; let free = lo;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (i + 1 < free) continue; const A = a[i]; if (!(A > 0)) continue; const s = sideOf(ms, e, i); if (!s) continue;
    if (htf.mode !== 'any') { const k = htf.map[i]; if (k < 0) continue; const d = htf.ms.st[k]; if (!d || (htf.mode === 'with' ? d !== s : d === s)) continue; }
    const cst = D.costRel ? D.costRel * D.c[i] : D.cost, fi = i + 1, fill = D.o[fi], dist = FIX.stop * A, stop = fill - s * dist;
    if (!(dist > 0) || cst / dist > 0.5) { free = fi + 1; continue; }
    const tgt = fill + s * FIX.rr * dist; let ex = null, j = fi;
    if (s > 0 ? D.l[fi] <= stop : D.h[fi] >= stop) ex = stop;
    else for (j = fi + 1; j <= fi + FIX.hold && j < D.n; j++) {
      if (s > 0 ? D.o[j] <= stop : D.o[j] >= stop) { ex = D.o[j]; break; }
      if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; }
      if (s > 0 ? D.h[j] >= tgt : D.l[j] <= tgt) { ex = tgt; break; } }
    if (ex == null) { j = Math.min(fi + FIX.hold, D.n - 1); ex = D.c[j]; }
    free = Math.min(j, D.n - 1) + 1; const g = ((ex - fill) * s) / dist;
    out.push({ t: D.t[fi], g, R: g - cst / dist });
  }
  return out;
}
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null), r4 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4);
export function monthT(rows, f = (x) => x.R) { const m = new Map(); for (const x of rows) { const k = new Date(x.t * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + f(x)); } const v = [...m.values()]; if (v.length < 3) return { t: null, months: v.length, by: m };
  const a = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - a) ** 2, 0) / (v.length - 1)); return { t: sd > 0 ? a / (sd / Math.sqrt(v.length)) : null, months: v.length, by: m }; }
const pOf = (t) => { if (t == null) return 1; const x = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * x), erf = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-x * x); return t > 0 ? (1 - erf) / 2 : 1 - (1 - erf) / 2; };
const yr = (x) => new Date(x.t * 1000).getUTCFullYear();
export function statsOf(rows) {
  const mt = monthT(rows), y25 = rows.filter((x) => yr(x) === 2025), y26 = rows.filter((x) => yr(x) === 2026).sort((a, b) => a.t - b.t); let eq = 0, pk = 0, dd = 0; for (const x of y26) { eq += x.R; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  const m26 = monthT(y26).by;
  return { n: rows.length, win: rows.length ? r4(rows.filter((x) => x.R > 0).length / rows.length) : null, mean: r4(mean(rows.map((x) => x.R))), gross: r4(mean(rows.map((x) => x.g))), monthT: r4(mt.t), p: mt.t == null ? 1 : pOf(mt.t),
    y25: { n: y25.length, mean: r4(mean(y25.map((x) => x.R))) }, y26: { n: y26.length, mean: r4(mean(y26.map((x) => x.R))), total: r4(eq), losing: [...m26.values()].filter((v) => v < 0).length, months: m26.size, dd: r4(dd) } };
}
export function welch(a, b) { if (a.length < 2 || b.length < 2) return null; const ma = mean(a), mb = mean(b), va = a.reduce((s, x) => s + (x - ma) ** 2, 0) / (a.length - 1), vb = b.reduce((s, x) => s + (x - mb) ** 2, 0) / (b.length - 1), se = Math.sqrt(va / a.length + vb / b.length); return se > 0 ? (ma - mb) / se : null; }
function holm(ps) { const idx = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0; idx.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }
const sg = (v) => (v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cells = [], pool = {}; let through = 0;
  for (const mk of MARKETS) {
    const five = K.load(mk, '5m', { from: FIX.warm }).map(({ t, o, h, l, c }) => ({ t, o, h, l, c })), set = {};
    for (const [tf, sec] of Object.entries(TFS)) { const D = prep(toArrays(tf === '5m' ? five : build(five, 300, sec)), mk); D.sec = sec; D.tf = tf; if (mk === 'nas100') { D.costRel = FIX.nqCost; D.cost = 0; } set[tf] = D; }
    through = Math.max(through, five[five.length - 1].t);
    for (const tf of Object.keys(UP)) { const D = set[tf], H = set[UP[tf]], map = mapUp(D, H); let lo = 0; while (lo < D.n && D.t[lo] < FIX.from) lo++;
      for (const P of PS) { const ms = struct(D, P), hms = struct(H, P);
        for (let e = 0; e < 4; e++) for (const mode of HTF) { const rows = run(D, ms, e, { mode, map, ms: hms }, lo, D.n);
          cells.push({ mk, tf, P, event: EVENTS[e], htf: mode, ...statsOf(rows) });
          const key = EVENTS[e]; (pool[key] ||= { any: [], with: [], against: [] })[mode].push(...rows); } } }
    console.error(mk, 'done');
  }
  const hp = holm(cells.map((c) => c.p)); cells.forEach((c, i) => { c.holm = r4(hp[i]); c.holds = c.n >= 100 && c.y25.mean > 0 && c.y26.mean > 0 && c.monthT != null && c.monthT >= 2 && hp[i] < 0.05; c.p = r4(c.p); });
  const events = EVENTS.map((e) => { const P = pool[e], st = statsOf(P.any), w = P.with, a = P.against, y = (rows, Y) => rows.filter((x) => yr(x) === Y).map((x) => x.R), d25 = mean(y(w, 2025)) - mean(y(a, 2025)), d26 = mean(y(w, 2026)) - mean(y(a, 2026)), t = welch(w.map((x) => x.R), a.map((x) => x.R));
    return { event: e, n: st.n, gross: st.gross, net: st.mean, monthT: st.monthT, y25: st.y25.mean, y26: st.y26.mean, with: { n: w.length, mean: r4(mean(w.map((x) => x.R))) }, against: { n: a.length, mean: r4(mean(a.map((x) => x.R))) }, welch: r4(t), d25: r4(d25), d26: r4(d26), matters: t != null && Math.abs(t) >= 2 && Math.sign(d25) === Math.sign(d26) }; });
  const held = cells.filter((c) => c.holds), nominal = cells.filter((c) => c.p < 0.05 && c.mean > 0).length;
  const out = { study: 'structure-map', built: new Date().toISOString().slice(0, 10), window: ['2025-01-01', new Date(through * 1000).toISOString().slice(0, 10)], fixed: FIX, cells: cells.length, held: held.length, nominal, events, cellsList: cells };
  out.verdict = `${held.length} of ${cells.length} cells hold (the pre-registered bar; ${nominal} are positive at p < 0.05 before the Holm step, about ${Math.round(cells.length * 0.05 / 2)} expected by luck). ` + events.map((e) => `${e.event}: ${sg(e.gross)}R before costs, ${sg(e.net)}R after (n ${e.n.toLocaleString('en')})`).join('; ') + '.';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out));
  const top = (f, n = 12) => [...cells].filter((c) => c.n >= 100 && c.htf !== 'x').sort(f).slice(0, n), row = (c) => `| ${c.mk} | ${c.tf} | ${c.P} | ${c.event} | ${c.htf} | ${c.n} | ${(c.win * 100).toFixed(0)} % | ${sg(c.gross)} | ${sg(c.mean)} | ${c.monthT ?? 'n/a'} | ${sg(c.y25.mean)} | ${sg(c.y26.mean)} | ${sg(c.y26.total)} | ${c.y26.losing} of ${c.y26.months} | ${c.y26.dd} | ${c.holm} | ${c.holds ? 'holds' : ''} |`;
  const head = '| Market | TF | P | Event | TF above | Trades | Won | Before costs | After costs | Month t | 2025 | 2026 | 2026 total R | 2026 losing months | 2026 worst DD (R) | Holm p | |\n|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---|';
  const byMkTf = MARKETS.map((mk) => `| ${mk} | ${Object.keys(UP).map((tf) => { const v = cells.filter((c) => c.mk === mk && c.tf === tf && c.htf === 'any'); return sg(mean(v.map((c) => c.mean))); }).join(' | ')} |`);
  const meaning = fs.existsSync(path.join(HERE, 'MEANING.md')) ? fs.readFileSync(path.join(HERE, 'MEANING.md'), 'utf8').trim().split('\n') : ['(to be written)'];
  fs.writeFileSync(path.join(HERE, 'RESULT.md'), ['# What plain market structure does, event by event (result)', '', `**Verdict: ${out.verdict}**`, '', `Run ${out.built} as pre-registered (\`PREREGISTRATION.md\`, committed alone first). Paper research only: nothing live changed, no rule is proposed.`, `Entries ${out.window[0]} to ${out.window[1]}; stop ${FIX.stop} ATR, ${FIX.rr}R, ${FIX.hold} candles; after the shared costs (Nasdaq ${FIX.nqCost} of price).`, '',
    '## By event, every market, timeframe and swing size pooled', '', '| Event | Trades | Before costs | After costs | Month t | 2025 | 2026 | With the TF above | Against it | Welch t | Does it matter |', '|---|---:|---:|---:|---:|---:|---:|---|---|---:|---|',
    ...events.map((e) => `| ${e.event} | ${e.n.toLocaleString('en')} | ${sg(e.gross)} | ${sg(e.net)} | ${e.monthT ?? 'n/a'} | ${sg(e.y25)} | ${sg(e.y26)} | ${sg(e.with.mean)} (n ${e.with.n.toLocaleString('en')}) | ${sg(e.against.mean)} (n ${e.against.n.toLocaleString('en')}) | ${e.welch ?? 'n/a'} | ${e.matters ? 'yes' : 'no'} |`), '',
    '## By market and timeframe (mean of the cells, any structure above, R a trade after costs)', '', `| Market | ${Object.keys(UP).join(' | ')} |`, `|---|${Object.keys(UP).map(() => '---:').join('|')}|`, ...byMkTf, '',
    '## Cells that hold', '', ...(held.length ? [head, ...held.sort((a, b) => b.monthT - a.monthT).map(row)] : ['None.']), '',
    '## The twelve best cells by month t (most are luck: see the Holm column)', '', head, ...top((a, b) => (b.monthT ?? -9) - (a.monthT ?? -9)).map(row), '',
    '## The twelve worst cells', '', head, ...top((a, b) => (a.monthT ?? 9) - (b.monthT ?? 9)).map(row), '', '## What it means', '', ...meaning, ''].join('\n'));
  console.log(out.verdict);
}
