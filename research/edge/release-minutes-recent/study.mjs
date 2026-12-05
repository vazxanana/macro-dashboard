// Edge research · release-minutes-recent: break or fade the first N-minute range after US CPI, payrolls and FOMC on the
// NAS100 CFD and gold, 2024 onwards, against the same rules on days with no release at the same New York clock time.
// PREREGISTRATION.md was committed alone before this file. Paper research only; nothing live reads it.
//   node research/edge/release-minutes-recent/study.mjs [dataDir] [goldExtra.json.gz]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { load as loadNas } from '../nas100-recent-search/search.mjs';
import { load as loadXau, clean } from '../gold-robust-search/search.mjs';
import { releases } from '../vb-news-days/run.mjs';
import { pFromT, DATA_DIR } from '../_lib/edgekit.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..', '..');
const DAY = 86400, M5 = 300;
export const PERIODS = { P2020: ['2020-01-01', '2023-12-31'], D: ['2024-01-01', '2025-06-30'], C: ['2025-07-01', '2099-12-31'] };
export const MARKETS = { nas100: { cost: (p) => 2.7e-5 * p, fin: () => 0.62 }, xau: { cost: () => 0.30, fin: (p) => FIN.xau.long * p } };
export const NS = [5, 15], RULES = ['break', 'fade'], EXITS = ['1R', '2R', 'session'];
const TGT = { '1R': 1, '2R': 2, session: null };
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const sdv = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)) : NaN; };
const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null), r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);

// New York wall clock -> unix seconds (IANA zone)
const FMT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
function nyOffsetSec(t) { const p = Object.fromEntries(FMT.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 1000 - Math.floor(t / 60) * 60; }
export function ny(day, hh, mm) { const g = Date.parse(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`) / 1000;
  return g - nyOffsetSec(g + 5 * 3600); }   // offset read at about the same instant (no DST switch on a weekday)

// one exit of a position entered at the close of bars[i]; returns { exit, exitT }
function run(bars, i, side, entry, stop, tR, end) {
  const risk = Math.abs(entry - stop), tgt = tR == null ? null : entry + side * tR * risk;
  let last = null;
  for (let j = i + 1; j < bars.length && bars[j].t + M5 <= end; j++) { const b = bars[j]; last = b;
    if (side > 0) { if (b.o <= stop) return { exit: b.o, exitT: b.t }; if (b.l <= stop) return { exit: stop, exitT: b.t + M5 };
      if (tgt != null && b.o >= tgt) return { exit: b.o, exitT: b.t }; if (tgt != null && b.h >= tgt) return { exit: tgt, exitT: b.t + M5 }; }
    else { if (b.o >= stop) return { exit: b.o, exitT: b.t }; if (b.h >= stop) return { exit: stop, exitT: b.t + M5 };
      if (tgt != null && b.o <= tgt) return { exit: b.o, exitT: b.t }; if (tgt != null && b.l <= tgt) return { exit: tgt, exitT: b.t + M5 }; } }
  return last ? { exit: last.c, exitT: last.t + M5 } : { exit: entry, exitT: bars[i].t + M5 };
}

// the break and fade signals of one event: T (unix), N minutes, bars + index map, session end, bar length
export function signals(bars, idx, T, N, end, bar = M5) {
  const rng = []; for (let t = T; t < T + N * 60; t += bar) { const k = idx.get(t); if (k == null) return null; rng.push(bars[k]); }
  const hi = Math.max(...rng.map((b) => b.h)), lo = Math.min(...rng.map((b) => b.l));
  const lastOpen = Math.min(T + 120 * 60 - bar, end - 30 * 60 - bar);
  let k0 = null; for (let t = T + N * 60; t <= lastOpen; t += bar) if (idx.has(t)) { k0 = idx.get(t); break; }
  if (k0 == null) return { hi, lo };
  let brk = null, fade = null, ext = null;
  for (let k = k0; k < bars.length && bars[k].t <= lastOpen; k++) { const b = bars[k];
    if (!brk) { if (b.c > hi) brk = { i: k, side: 1, entry: b.c, stop: lo }; else if (b.c < lo) brk = { i: k, side: -1, entry: b.c, stop: hi };
      if (brk) { ext = brk.side > 0 ? Math.max(...bars.slice(k0, k + 1).map((x) => x.h)) : Math.min(...bars.slice(k0, k + 1).map((x) => x.l)); }
      continue; }
    ext = brk.side > 0 ? Math.max(ext, b.h) : Math.min(ext, b.l);
    if (b.c < hi && b.c > lo) { fade = { i: k, side: -brk.side, entry: b.c, stop: ext }; break; } }
  return { hi, lo, break: brk, fade };
}

// trade of one signal and exit; null if skipped (cost over 0.5R)
export function trade(bars, sig, exit, end, mk, flip = false) {
  let { i, side, entry, stop } = sig; const risk = Math.abs(entry - stop); if (!(risk > 0)) return null;
  if (flip) { side = -side; stop = entry - side * risk; }
  const M = MARKETS[mk], c = M.cost(entry) / risk; if (c > 0.5) return null;
  const { exit: px, exitT } = run(bars, i, side, entry, stop, TGT[exit], end);
  const gross = side * (px - entry) / risk, fin = side > 0 ? nights(bars[i].t + M5, exitT) * M.fin(entry) / risk : 0;
  return { side, gross, net1: gross - c - fin, net2: gross - 2 * c - 2 * fin, risk };
}

// calendar-month t (every month of [a, b] counted, empty = 0)
export function monthT(T, a, b, key = 'net1') { const m = new Map(); for (const x of T) { const k = x.day.slice(0, 7); m.set(k, (m.get(k) || 0) + x[key]); }
  const v = []; for (let d = new Date(a + 'T00:00:00Z'); d <= new Date(b + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1, 1)) v.push(m.get(d.toISOString().slice(0, 7)) || 0);
  const mu = mean(v), sd = sdv(v); return { months: v.length, t: sd > 0 ? mu / (sd / Math.sqrt(v.length)) : 0 }; }
export function summ(T, a, b) { const n = T.length; if (!n) return { n: 0 };
  const mt = monthT(T, a, b), buys = T.filter((x) => x.side > 0), sells = T.filter((x) => x.side < 0), sum = (A) => A.reduce((s, x) => s + x.net1, 0);
  return { n, net: r3(mean(T.map((x) => x.net1))), net2x: r3(mean(T.map((x) => x.net2))), gross: r3(mean(T.map((x) => x.gross))), win: r2(T.filter((x) => x.net1 > 0).length / n),
    sumR: r2(sum(T)), monthT: r2(mt.t), months: mt.months, buys: { n: buys.length, net: r3(mean(buys.map((x) => x.net1))) }, sells: { n: sells.length, net: r3(mean(sells.map((x) => x.net1))) } }; }
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((x, y) => x[0] - y[0]), out = Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }

function loadM1(dir) { const out = [];
  for (let y = 2020; y <= 2026; y++) { const f = path.join(dir, 'xau', `1m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) { const b = { t, o, h, l, c }; if (clean(b)) out.push(b); } }
  out.sort((a, b) => a.t - b.t); const u = []; for (const b of out) if (!u.length || u[u.length - 1].t !== b.t) u.push(b); return u; }
// M1 runner: the same as run() on 60-second bars
function runBar(bars, i, side, entry, stop, tR, end, bar) { const risk = Math.abs(entry - stop), tgt = tR == null ? null : entry + side * tR * risk; let last = null;
  for (let j = i + 1; j < bars.length && bars[j].t + bar <= end; j++) { const b = bars[j]; last = b;
    if (side > 0) { if (b.o <= stop) return b.o; if (b.l <= stop) return stop; if (tgt != null && b.o >= tgt) return b.o; if (tgt != null && b.h >= tgt) return tgt; }
    else { if (b.o >= stop) return b.o; if (b.h >= stop) return stop; if (tgt != null && b.o <= tgt) return b.o; if (tgt != null && b.l <= tgt) return tgt; } }
  return last ? last.c : entry; }

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] || DATA_DIR, extra = process.argv[3] || path.join(dir, '..', 'oh', 'xau-5m-2025-2026.json.gz');
  const rel = releases(JSON.parse(fs.readFileSync(path.join(ROOT, 'council', 'consensus-history.json'), 'utf8'))).filter((r) => r.day >= '2020-01-01');
  const relDays = new Map(); for (const r of rel) { if (!relDays.has(r.day)) relDays.set(r.day, []); relDays.get(r.day).push(r); }
  const T0 = Date.parse('2019-12-20T00:00:00Z') / 1000;
  const data = { nas100: loadNas(dir).filter((b) => b.t >= T0), xau: loadXau(dir, Infinity, fs.existsSync(extra) ? extra : null).filter((b) => b.t >= T0) };
  const res = { built: '2026-12-05', periods: PERIODS, markets: {}, events: {}, chosen: [], m1: {} };
  // event list per market with session end
  const evs = rel.map((r) => { const fomcSame = (relDays.get(r.day) || []).some((x) => x.type === 'FOMC' && x.t > r.t);
    return { ...r, clock: r.type === 'FOMC' ? '14:00' : '08:30', end: fomcSame ? ny(r.day, 14, 0) : ny(r.day, 16, 0) }; });
  // control: weekdays from 2020 with no release, 08:30 and 14:00 NY
  const ctl = []; for (let t = Date.parse('2020-01-01T00:00:00Z') / 1000; t < Date.parse('2026-12-31T00:00:00Z') / 1000; t += DAY) { const d = new Date(t * 1000), w = d.getUTCDay(), day = ymd(t);
    if (w === 0 || w === 6 || relDays.has(day)) continue; ctl.push({ day, t: ny(day, 8, 30), clock: '08:30', end: ny(day, 16, 0) }, { day, t: ny(day, 14, 0), clock: '14:00', end: ny(day, 16, 0) }); }
  const per = (day) => Object.entries(PERIODS).find(([, [a, b]]) => day >= a && day <= b)?.[0];
  const cells = {};   // key -> { rel: {exit: trades[]}, flip: {...}, ctl: {...} }
  for (const mk of Object.keys(MARKETS)) { const bars = data[mk], idx = new Map(bars.map((b, i) => [b.t, i])), lastDay = ymd(bars[bars.length - 1].t);
    res.markets[mk] = { first: ymd(bars[0].t), last: lastDay, bars: bars.length };
    const ev = evs.filter((e) => e.day <= lastDay); res.events[mk] = { total: ev.length, byPeriod: {} };
    for (const N of NS) { const sigR = ev.map((e) => ({ e, s: signals(bars, idx, e.t, N, e.end) })), sigC = ctl.filter((c) => c.day <= lastDay).map((e) => ({ e, s: signals(bars, idx, e.t, N, e.end) }));
      res.events[mk][`N${N}_withRange`] = sigR.filter((x) => x.s).length;
      for (const rule of RULES) for (const exit of EXITS) { const key = `${mk}|N${N}|${rule}|${exit}`, c = (cells[key] = { rel: [], flip: [], ctl: [] });
        for (const [arr, src, flip] of [[c.rel, sigR, false], [c.flip, sigR, true], [c.ctl, sigC, false]]) for (const { e, s } of src) { const g = s?.[rule]; if (!g) continue;
          const x = trade(bars, g, exit, e.end, mk, flip); if (x) arr.push({ ...x, day: e.day, type: e.type || 'ctl', clock: e.clock, entryT: bars[g.i].t + M5, delayMin: (bars[g.i].t + M5 - e.t) / 60 }); } } }
    for (const p of Object.keys(PERIODS)) res.events[mk].byPeriod[p] = ev.filter((e) => per(e.day) === p).length; }
  const endOf = (mk, p) => (p === 'C' ? res.markets[mk].last : PERIODS[p][1]);
  const inP = (T, p) => T.filter((x) => per(x.day) === p);
  // matched difference: release net minus the same cell's control mean at the same clock in the same month
  function matched(c, p) { const cm = new Map(); for (const x of inP(c.ctl, p)) { const k = x.day.slice(0, 7) + x.clock; if (!cm.has(k)) cm.set(k, []); cm.get(k).push(x.net1); }
    const dm = new Map(), all = []; for (const x of inP(c.rel, p)) { const v = cm.get(x.day.slice(0, 7) + x.clock); if (!v) continue; const d = x.net1 - mean(v); all.push(d);
      const m = x.day.slice(0, 7); if (!dm.has(m)) dm.set(m, []); dm.get(m).push(d); }
    const mv = [...dm.values()].map(mean), s = sdv(mv); return { n: all.length, diff: r3(mean(all)), months: mv.length, monthT: r2(s > 0 ? mean(mv) / (s / Math.sqrt(mv.length)) : 0) }; }
  res.cells = {};
  for (const [key, c] of Object.entries(cells)) { const mk = key.split('|')[0], o = {};
    for (const p of Object.keys(PERIODS)) { const a = PERIODS[p][0], b = endOf(mk, p), R = inP(c.rel, p);
      o[p] = { ...summ(R, a, b), byType: Object.fromEntries(['CPI', 'NFP', 'FOMC'].map((ty) => [ty, summ(R.filter((x) => x.type === ty), a, b)]).map(([ty, s]) => [ty, { n: s.n, net: s.net }])),
        control: (() => { const s = summ(inP(c.ctl, p), a, b); return { n: s.n, net: s.net, net2x: s.net2x }; })(), matched: matched(c, p),
        medianDelayMin: R.length ? R.map((x) => x.delayMin).sort((u, v) => u - v)[Math.floor(R.length / 2)] : null }; }
    res.cells[key] = o; }
  // choose one exit a cell on D, judge on C
  const judged = [];
  for (const mk of Object.keys(MARKETS)) for (const N of NS) for (const rule of RULES) {
    const best = EXITS.map((ex) => ({ ex, s: res.cells[`${mk}|N${N}|${rule}|${ex}`].D })).filter((x) => x.s.n).sort((u, v) => v.s.net - u.s.net)[0]; if (!best) continue;
    const key = `${mk}|N${N}|${rule}|${best.ex}`, c = cells[key], C = res.cells[key].C, D = res.cells[key].D;
    const flipD = summ(inP(c.flip, 'D'), PERIODS.D[0], PERIODS.D[1]), flipC = summ(inP(c.flip, 'C'), PERIODS.C[0], endOf(mk, 'C'));
    const p1 = C.n ? (C.monthT > 0 ? pFromT(C.monthT, C.months - 1) / 2 : 1 - pFromT(C.monthT, C.months - 1) / 2) : 1;
    judged.push({ cell: `${mk}|N${N}|${rule}`, exit: best.ex, D: { n: D.n, net: D.net, net2x: D.net2x, monthT: D.monthT }, C: { n: C.n, net: C.net, net2x: C.net2x, monthT: C.monthT, months: C.months, buys: C.buys, sells: C.sells },
      matchedC: C.matched, placebo: { D: { n: flipD.n, net: flipD.net, monthT: flipD.monthT }, C: { n: flipC.n, net: flipC.net, monthT: flipC.monthT } }, pOne: r3(p1) }); }
  const ph = holm(judged.map((j) => j.pOne)); judged.forEach((j, i) => { j.holm = r3(ph[i]);
    j.pass = j.C.n >= 30 && j.C.net > 0 && j.C.net2x > 0 && j.holm < 0.05 && j.matchedC.diff > 0 && j.D.net > 0; });
  res.chosen = judged; res.passes = judged.filter((j) => j.pass).length;
  // reported only: gold on M1 candles, exit from the M5 choice
  const m1 = loadM1(dir), i1 = new Map(m1.map((b, i) => [b.t, i])), lastM1 = ymd(m1[m1.length - 1].t); res.m1.last = lastM1;
  for (const j of judged.filter((x) => x.cell.startsWith('xau'))) { const [, Ns, rule] = j.cell.split('|'), N = +Ns.slice(1), out = [];
    for (const e of evs.filter((x) => x.day <= lastM1)) { const s = signals(m1, i1, e.t, N, e.end, 60), g = s?.[rule]; if (!g) continue; const risk = Math.abs(g.entry - g.stop), c = 0.30 / risk; if (!(risk > 0) || c > 0.5) continue;
      const px = runBar(m1, g.i, g.side, g.entry, g.stop, TGT[j.exit], e.end, 60), gross = g.side * (px - g.entry) / risk; out.push({ day: e.day, side: g.side, gross, net1: gross - c, net2: gross - 2 * c }); }
    res.m1[`${j.cell}|${j.exit}`] = Object.fromEntries(['D', 'C', 'P2020'].map((p) => [p, (({ n, net, net2x, monthT }) => ({ n, net, net2x, monthT }))(summ(inP(out, p), PERIODS[p][0], p === 'C' ? lastM1 : PERIODS[p][1]))])); }
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify({ markets: res.markets, events: res.events, chosen: judged, m1: res.m1 }, null, 1));
}
