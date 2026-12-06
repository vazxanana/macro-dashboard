// obsidian-mosha-confluence: OBS (Obsidian's gold trades, book code only), the Mosha desk's gold readings and the council's engine
// setups on gold as confirmation of each other (PREREGISTRATION.md, committed alone first). Research only; nothing live changes.
//   node study.mjs mosha <year> <cache>                 the Mosha desk's records of that year -> <cache>/mosha-<year>.json
//   node study.mjs council <cache>                      the council replay (shadow-scalp-filters, unchanged) -> <cache>/council/xau.json
//   node study.mjs obs <edge-data dir> <extra gold file> <cache>    the OBS list + the gate -> <cache>/obs.json
//   node study.mjs report <cache>                       the tests -> result.json (RESULT.md is written by hand from it)
// Every source is built by its own code (imported); this file only counts which signals came before which trade.
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import { nights, FIN } from '../../../council/fills.mjs';

const require = createRequire(import.meta.url), SOP = require('../../../assets/mosha-sop.js');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..', '..');
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000, H = 3600;
export const COST = 0.30, FINL = FIN.xau.long, END = U(2026, 10);
export const P = { E: [U(2021), U(2025)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), END] };
export const SHIFT = 72 * H;

// ─── MOSHA: the desk's own reading (deskTrades), one calendar month at a time like the tracker's own window: each month reads the
// candles of BACK[tf] days before its start up to its end, records entries in the month; outcome on M1 to the year's tail ───
async function moshaYear(Y, cache) {
  const B6 = await import('../mosha-barrier-6r/run.mjs'), { loadFns } = await import('../../../council/mosha-desk.mjs');
  const F = loadFns(), B = B6.candles(Y), t0 = Date.now();
  const fine = B['1m'].length && B['1m'][0].time <= U(Y) ? B['1m'] : B['5m'], lastT = fine.at(-1).time + (fine === B['1m'] ? 60 : 300);
  const rows = [];
  for (let m = 0; m < 12; m++) { const from = U(Y, m), until = Math.min(U(Y, m + 1), END); if (from >= until) break;
    const Bm = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v.filter((b) => b.time >= from - SOP.BACK[k] * 86400 && b.time + SOP.SEC[k] <= until)]));
    let k = 0;
    for (const r of SOP.deskTrades(Bm, F, { from, market: 'xau' })) { if (r.t < from || r.t >= until) continue; k++;
      const o = SOP.outcome(r, fine, r.t, !r.mkt), r0 = Math.abs(r.entry - r.stop), open = o.status === 'open';
      rows.push([r.t, r.side, +r.entry, +r.stop, r0, open ? (o.float ?? 0) : o.R, open ? lastT : o.endT, /^bar-(old|r6)-/.test(String(r.id)) ? 0 : 1, open ? 1 : 0]); }
    console.log('  ', Y, m + 1, k, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  fs.writeFileSync(path.join(cache, `mosha-${Y}.json`), JSON.stringify({ year: Y, fine: fine === B['1m'] ? '1m' : '5m', cols: ['t', 'side', 'entry', 'stop', 'r0', 'R', 'endT', 'main', 'open'], rows }));
  console.log('mosha', Y, rows.length, 'records', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}

// ─── COUNCIL: fetch gold's HistData M1 files from origin/council-data, then the earlier study's replay, unchanged ───
function council(cache) {
  const cdir = path.join(cache, 'candles'), odir = path.join(cache, 'council'); fs.mkdirSync(cdir, { recursive: true });
  const git = (args, enc) => execFileSync('git', args, { encoding: enc, maxBuffer: 1 << 30, cwd: ROOT });
  const names = git(['ls-tree', '--name-only', 'origin/council-data', 'research/candles/xau-histdata/'], 'utf8').split('\n').filter(Boolean)
    .filter((f) => path.basename(f).startsWith('XAUUSD_') && +path.basename(f).match(/_M1_(\d{4})/)[1] >= 2019);
  for (const f of names) { const out = path.join(cdir, path.basename(f)); if (!fs.existsSync(out)) fs.writeFileSync(out, git(['show', `origin/council-data:${f}`], 'buffer')); }
  execFileSync(process.execPath, ['--max-old-space-size=6000', path.join(HERE, '..', 'shadow-scalp-filters', 'run.mjs'), 'market', 'xau', cdir, odir], { stdio: 'inherit', cwd: ROOT });
  fs.rmSync(cdir, { recursive: true, force: true });
}

// ─── OBS: the list of systems-book-sizing (gold-systems-drawdown obsTrades), net at 1x and 2x, and the gate ───
async function obs(dir, extra, cache) {
  const { load } = await import('../gold-robust-search/search.mjs'), G = await import('../gold-systems-drawdown/study.mjs');
  const m5 = load(dir, Infinity, extra).filter((b) => b.t >= U(2019, 3));
  const L = G.obsTrades(m5).map((t) => { const w = t.run({}); return { ts: t.ts, exitT: w.exitT, side: t.side, net: G.netOf(t, w, 1), net2: G.netOf(t, w, 2) }; }).sort((a, b) => a.ts - b.ts);
  const ref = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'gold-systems-drawdown', 'result.json'), 'utf8')).baseline.OBS, gate = {};
  for (const [p, [a, b]] of Object.entries({ D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] })) { const T = L.filter((t) => t.ts >= a && t.ts < b), tot = T.reduce((s, t) => s + t.net, 0);
    gate[p] = { n: T.length, total: +tot.toFixed(3), refN: ref[p].n, refTotal: ref[p].total, ok: T.length === ref[p].n && Math.abs(tot - ref[p].total) <= 0.05 }; }
  fs.writeFileSync(path.join(cache, 'obs.json'), JSON.stringify({ gate, rows: L.map((t) => [t.ts, t.exitT, t.side, +t.net.toFixed(5), +t.net2.toFixed(5)]) }));
  console.log('obs', L.length, JSON.stringify(gate));
}

// ─── statistics ───
function lgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp); let s = 1.000000000190015; for (const c of g) s += c / ++y; return -tmp + Math.log(2.5066282746310005 * s / x); }
function betacf(a, b, x) { const qab = a + b, qap = a + 1, qam = a - 1; let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break; } return h; }
function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
export const pUpper = (t, df) => { if (!isFinite(t)) return t > 0 ? 0 : 1; const x = df / (df + t * t), tail = 0.5 * ibeta(df / 2, 0.5, x); return t > 0 ? tail : 1 - tail; };
const mean = (v) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
const varS = (v) => { const m = mean(v); return v.length > 1 ? v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) : 0; };
export function welch(A, B) { if (A.length < 2 || B.length < 2) return { t: null, df: null, p: 1 };
  const va = varS(A) / A.length, vb = varS(B) / B.length, se = Math.sqrt(va + vb), t = se > 0 ? (mean(A) - mean(B)) / se : 0;
  const df = (va + vb) ** 2 / (va ** 2 / (A.length - 1) + vb ** 2 / (B.length - 1)); return { t, df, p: pUpper(t, df) }; }
const tOf = (v) => { const sd = Math.sqrt(varS(v)); return v.length > 1 && sd > 0 ? mean(v) / (sd / Math.sqrt(v.length)) : null; };
const ymOf = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export function holm(ps) { const idx = ps.map((p, i) => i).sort((a, b) => ps[a] - ps[b]), out = new Array(ps.length); let run = 0;
  idx.forEach((i, r) => { run = Math.max(run, Math.min(1, (ps.length - r) * ps[i])); out[i] = run; }); return out; }

// ─── signals as counters: lean of a source on side s in [a, b) ───
function counter(sig) { const buy = sig.filter((x) => x[1] > 0).map((x) => x[0]).sort((a, b) => a - b), sell = sig.filter((x) => x[1] < 0).map((x) => x[0]).sort((a, b) => a - b);
  const lb = (A, x) => { let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < x) lo = m + 1; else hi = m; } return lo; };
  const cnt = (A, a, b) => lb(A, b) - lb(A, a);
  return (s, a, b) => (s > 0 ? 1 : -1) * (cnt(buy, a, b) - cnt(sell, a, b)); }

export const TESTS = [
  { id: 'T1a', base: 'OBS', by: ['MOSHA'], W: 1, kind: 'confirm' }, { id: 'T1b', base: 'OBS', by: ['MOSHA'], W: 4, kind: 'confirm' },
  { id: 'T2', base: 'OBS', by: ['MOSHA'], W: 4, kind: 'conflict' },
  { id: 'T3a', base: 'OBS', by: ['COUNCIL'], W: 1, kind: 'confirm' }, { id: 'T3b', base: 'OBS', by: ['COUNCIL'], W: 4, kind: 'confirm' },
  { id: 'T4', base: 'OBS', by: ['COUNCIL'], W: 4, kind: 'conflict' },
  { id: 'T5a', base: 'MOSHA', by: ['OBS'], W: 1, kind: 'confirm' }, { id: 'T5b', base: 'MOSHA', by: ['OBS'], W: 4, kind: 'confirm' },
  { id: 'T6', base: 'MOSHA', by: ['OBS'], W: 4, kind: 'conflict' },
  { id: 'T7a', base: 'OBS', by: ['MOSHA', 'COUNCIL'], W: 1, kind: 'confirm' }, { id: 'T7b', base: 'OBS', by: ['MOSHA', 'COUNCIL'], W: 4, kind: 'confirm' },
];

function loadAll(cache) {
  const o = JSON.parse(fs.readFileSync(path.join(cache, 'obs.json'), 'utf8'));
  const OBS = o.rows.filter((r) => r[0] < END).map(([ts, , side, net, net2]) => ({ t: ts, side, net, net2 }));
  const MOSHA = [], uniq = new Map();
  for (const f of fs.readdirSync(cache).filter((f) => /^mosha-\d{4}\.json$/.test(f)).sort()) {
    for (const [t, side, entry, stop, r0, R, endT, main] of JSON.parse(fs.readFileSync(path.join(cache, f), 'utf8')).rows) { if (!main || t >= END) continue;
      const fin = side > 0 ? nights(t, endT) * FINL * entry / r0 : 0;
      MOSHA.push({ t, side, net: R - COST / r0 - fin, net2: R - 2 * COST / r0 - 2 * fin, gross: R }); uniq.set(side + '|' + t + '|' + entry + '|' + stop, [t, side]); } }
  const cj = JSON.parse(fs.readFileSync(path.join(cache, 'council', 'xau.json'), 'utf8')), ci = (k) => cj.cols.indexOf(k);
  const COUNCIL = cj.rows.filter((r) => r[ci('filled')] != null && r[ci('filled')] < END).map((r) => [r[ci('filled')], r[ci('side')] === 'buy' ? 1 : -1]);
  return { base: { OBS, MOSHA }, sig: { OBS: OBS.map((x) => [x.t, x.side]), MOSHA: [...uniq.values()], COUNCIL },
    own: { OBS, MOSHA, COUNCIL: cj.rows.filter((r) => r[ci('filled')] != null && r[ci('filled')] < END).map((r) => ({ t: r[ci('filled')], side: r[ci('side')] === 'buy' ? 1 : -1, net: r[ci('R')] - r[ci('costR')] })) } };
}

const r4 = (x) => (x == null || !isFinite(x) ? null : +x.toFixed(4));
function groupStats(A, B, a, b) {
  const nr = (v, k = 'net') => r4(mean(v.map((x) => x[k]))), side = (v, s) => { const w = v.filter((x) => x.side === s); return { n: w.length, net: w.length ? nr(w) : null }; };
  const w1 = welch(A.map((x) => x.net), B.map((x) => x.net)), w2 = welch(A.map((x) => x.net2), B.map((x) => x.net2));
  const months = []; for (let m = ymOf(a); m < ymOf(b - 1) + 1; m++) months.push(m);
  const byM = (v) => { const S = new Map(); for (const x of v) { const m = ymOf(x.t); if (!S.has(m)) S.set(m, []); S.get(m).push(x.net); } return S; };
  const MA = byM(A), MB = byM(B), sumA = months.map((m) => (MA.get(m) || []).reduce((s, x) => s + x, 0));
  const diff = months.filter((m) => MA.has(m) && MB.has(m)).map((m) => mean(MA.get(m)) - mean(MB.get(m)));
  return { nA: A.length, nB: B.length, shareA: r4(A.length / (A.length + B.length || 1)), netA: nr(A), netB: nr(B), net2A: nr(A, 'net2'), net2B: nr(B, 'net2'),
    buysA: side(A, 1), sellsA: side(A, -1), buysB: side(B, 1), sellsB: side(B, -1), welchT: r4(w1.t), df: r4(w1.df), p: w1.p, welchT2: r4(w2.t),
    monthT_A: r4(tOf(sumA)), monthT_diff: r4(tOf(diff)), monthsDiff: diff.length };
}

export function report(cache) {
  const { base, sig, own } = loadAll(cache), C = Object.fromEntries(Object.entries(sig).map(([k, v]) => [k, counter(v)]));
  const split = (T, shift) => (x) => { const a = x.t - shift - T.W * H, b = x.t - shift, L = T.by.map((s) => C[s](x.side, a, b));
    return T.kind === 'confirm' ? L.every((l) => l > 0) : L[0] >= 0; };
  const out = { periods: Object.fromEntries(Object.entries(P).map(([k, [a, b]]) => [k, [new Date(a * 1000).toISOString().slice(0, 10), new Date(b * 1000).toISOString().slice(0, 10)]])), sources: {}, tests: {} };
  for (const [s, v] of Object.entries(own)) { out.sources[s] = {}; for (const [p, [a, b]] of Object.entries(P)) { const w = v.filter((x) => x.t >= a && x.t < b);
    out.sources[s][p] = { n: w.length, net: r4(mean(w.map((x) => x.net))), buys: w.filter((x) => x.side > 0).length, sells: w.filter((x) => x.side < 0).length }; } }
  for (const T of TESTS) { out.tests[T.id] = { ...T, periods: {} };
    for (const [p, [a, b]] of Object.entries(P)) { const rows = base[T.base].filter((x) => x.t >= a && x.t < b);
      const res = {}; for (const [nm, sh] of [['real', 0], ['placebo', SHIFT]]) { const f = split(T, sh), A = rows.filter(f), B = rows.filter((x) => !f(x)); res[nm] = groupStats(A, B, a, b); }
      out.tests[T.id].periods[p] = res; } }
  for (const p of Object.keys(P)) { const ids = TESTS.map((T) => T.id), hp = holm(ids.map((id) => out.tests[id].periods[p].real.p)); ids.forEach((id, i) => { out.tests[id].periods[p].real.holmP = r4(hp[i]); }); }
  let pass = 0;
  for (const T of TESTS) { const E = out.tests[T.id].periods.E.real, Cc = out.tests[T.id].periods.C.real, Pl = out.tests[T.id].periods.C.placebo;
    const okP = (x) => x.welchT != null && x.welchT >= 2 && x.holmP <= 0.05;
    const why = []; if (!okP(E)) why.push('E'); if (!okP(Cc)) why.push('C'); if (!(Cc.monthT_diff >= 2)) why.push('month t of the difference on C');
    if (!(Cc.netA > 0)) why.push('group A loses on C'); if (Pl.welchT != null && Pl.welchT >= 2) why.push('placebo t >= 2 on C');
    out.tests[T.id].pass = !why.length; out.tests[T.id].failed = why; if (!why.length) pass++; }
  out.passCount = pass; out.verdict = pass ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1));
  for (const T of TESTS) { const q = out.tests[T.id]; console.log(T.id, T.base, T.by.join('+'), T.W + 'h', T.kind, q.pass ? 'PASS' : 'fail: ' + q.failed.join(', '));
    for (const p of Object.keys(P)) { const r = q.periods[p].real, pl = q.periods[p].placebo;
      console.log(`  ${p} A n ${r.nA} (${(100 * r.shareA).toFixed(1)}%) ${r.netA} | B n ${r.nB} ${r.netB} | t ${r.welchT} holm ${r.holmP} mtd ${r.monthT_diff} | 2x ${r.net2A}/${r.net2B} | plc A ${pl.netA} B ${pl.netB} t ${pl.welchT}`); } }
  console.log('sources', JSON.stringify(out.sources)); console.log('verdict', out.verdict, pass);
}

const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === 'mosha') await moshaYear(+a1, a2);
else if (cmd === 'council') council(a1);
else if (cmd === 'obs') await obs(a1, a2, a3);
else if (cmd === 'report') report(a1);
