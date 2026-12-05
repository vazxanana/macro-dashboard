// open-price-bias-recent: opening prices (New York midnight, 17:00 New York daily, weekly) as a premium / discount side filter on
// M15 engulf and CHoCH entries, gold and the Nasdaq 100 CFD, 2024 onwards. PREREGISTRATION.md (committed alone first) fixes
// everything below. Research only; ICT stays a separate edge (rule 4).
//   node study.mjs <cache dir> <extra gold file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { build, toArrays, egAt } from '../auto-researcher/engine.mjs';
import { load as loadXau } from '../gold-robust-search/search.mjs';
import { load as loadNas } from '../nas100-recent-search/search.mjs';
import { nyOffsetH, pFromT, holm } from '../_lib/edgekit.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const LEVELS = ['mid', 'day', 'week'], TRIGS = ['EG', 'CH'], MARKETS = ['xau', 'nas100'];
const COST = { xau: () => 0.30, nas100: (px) => 2.7e-5 * px }, FINL = { xau: (px) => FIN.xau.long * px, nas100: () => 0.62 };
const SESS = [{ name: 'London', from: 2, to: 7, exit: 8 }, { name: 'NewYork', from: 8, to: 15, exit: 16 }];
const H = 3600, DAY = 86400;
const local = (t) => t - nyOffsetH(t) * H;

// the three opening prices, as known at each 5-minute candle (PREREGISTRATION.md "The three opening prices")
export function levels(m5) {
  const n = m5.length, mid = new Float64Array(n).fill(NaN), day = new Float64Array(n).fill(NaN), week = new Float64Array(n).fill(NaN);
  const midKey = new Int32Array(n), dayKey = new Int32Array(n), weekKey = new Int32Array(n);
  let cm = NaN, cmK = -1, cd = NaN, cdK = -1, cw = NaN, cwK = -1;
  for (let i = 0; i < n; i++) { const L = local(m5[i].t), nd = Math.floor(L / DAY), td = Math.floor((L + 7 * H) / DAY), dow = (td + 4) % 7, wk = td - ((dow + 6) % 7);
    if (L - nd * DAY === 0) { cm = m5[i].o; cmK = nd; }
    if (td !== cdK) { cd = m5[i].o; cdK = td; }
    if (wk !== cwK) { cw = m5[i].o; cwK = wk; }
    mid[i] = cmK === nd ? cm : NaN; day[i] = cd; week[i] = cw; midKey[i] = nd; dayKey[i] = td; weekKey[i] = wk; }
  return { mid, day, week, midKey, dayKey, weekKey };
}

// M15 market structure with P = 3 (engine.mjs struct's swing and break logic), plus the CHoCH's origin as the stop
export function chochs(D, P = 3) {
  const out = []; let sh = NaN, shI = -1, sl = NaN, slI = -1, dir = 0;
  for (let i = 0; i < D.n; i++) { const k = i - P;
    if (k >= P) { let hi = true, lo = true;
      for (let j = k - P; j <= i && (hi || lo); j++) { if (j === k) continue; if (j < k ? D.h[j] >= D.h[k] : D.h[j] > D.h[k]) hi = false; if (j < k ? D.l[j] <= D.l[k] : D.l[j] < D.l[k]) lo = false; }
      if (hi) { sh = D.h[k]; shI = k; } if (lo) { sl = D.l[k]; slI = k; } }
    let b = 0; if (sh === sh && D.c[i] > sh) b = 1; else if (sl === sl && D.c[i] < sl) b = -1;
    if (b) { let o = b > 0 ? Infinity : -Infinity; for (let j = b > 0 ? shI : slI; j <= i; j++) o = b > 0 ? Math.min(o, D.l[j]) : Math.max(o, D.h[j]);
      if (dir === -b) out.push({ i, side: b, stop: o }); dir = b; if (b > 0) sh = NaN; else sl = NaN; } }
  return out;
}
export function engulfs(D) { const out = [];
  for (let i = 4; i < D.n; i++) { const [s, b] = egAt(D, i); if (!s) continue; let o = s > 0 ? Infinity : -Infinity;
    for (let j = b; j <= i; j++) o = s > 0 ? Math.min(o, D.l[j]) : Math.max(o, D.h[j]); out.push({ i, side: s, stop: o }); }
  return out; }

// one trade on the 5-minute candles: stop first in a candle that holds both, a gap beyond the stop fills at the open
function sim(m5, j0, side, entry, risk, k, exitT) { const stop = entry - side * risk, tgt = entry + side * k * risk; let j = j0;
  for (; j < m5.length && m5[j].t < exitT; j++) { const b = m5[j];
    if (side > 0) { if (b.o <= stop) return { px: b.o, t: b.t }; if (b.l <= stop) return { px: stop, t: b.t }; if (b.h >= tgt) return { px: tgt, t: b.t }; }
    else { if (b.o >= stop) return { px: b.o, t: b.t }; if (b.h >= stop) return { px: stop, t: b.t }; if (b.l <= tgt) return { px: tgt, t: b.t }; } }
  if (j < m5.length && m5[j].t < exitT + H) return { px: m5[j].o, t: m5[j].t };
  return { px: m5[j - 1].c, t: m5[j - 1].t + 300 }; }

export function signals(mk, m5) {
  const LV = levels(m5), D = toArrays(build(m5, 300, 900)), T5 = m5.map((b) => b.t), find = (x) => { let lo = 0, hi = T5.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T5[m] < x) lo = m + 1; else hi = m; } return lo; };
  const rows = [];
  for (const [trig, list] of [['EG', engulfs(D)], ['CH', chochs(D)]]) for (const s of list) { const i = s.i;
    if (i + 1 >= D.n || D.t[i + 1] !== D.t[i] + 900) continue;
    const te = D.t[i + 1], L = local(te), tod = (L % DAY + DAY) % DAY, ss = SESS.find((x) => tod >= x.from * H && tod < x.to * H); if (!ss) continue;
    const entry = D.o[i + 1], risk = Math.abs(entry - s.stop), cost = COST[mk](entry); if (!(risk > 0) || cost / risk > 0.5) continue;
    if (s.side > 0 ? s.stop >= entry : s.stop <= entry) continue;
    const exitT = te - tod + ss.exit * H, j0 = find(te); if (j0 >= m5.length || T5[j0] >= exitT) continue;
    const jl = j0 - 1, nd = Math.floor(L / DAY), td = Math.floor((L + 7 * H) / DAY), dow = (td + 4) % 7, wk = td - ((dow + 6) % 7);   // the last 5-minute candle of the signal candle
    if (jl < 0) continue;
    const lv = { mid: LV.midKey[jl] === nd ? LV.mid[jl] : NaN, day: LV.dayKey[jl] === td ? LV.day[jl] : NaN, week: LV.weekKey[jl] === wk ? LV.week[jl] : NaN };
    const R = {};
    for (const k of [1, 2]) for (const flip of [false, true]) { const side = flip ? -s.side : s.side, x = sim(m5, j0, side, entry, risk, k, exitT);
      const g = side * (x.px - entry) / risk, fin = side > 0 ? nights(te, x.t) * FINL[mk](entry) / risk : 0;
      R[(flip ? 'f' : 'r') + k] = [+(g - cost / risk - fin).toFixed(4), +(g - 2 * cost / risk - 2 * fin).toFixed(4)]; }
    const pos = {}; for (const lvn of LEVELS) { const v = lv[lvn]; pos[lvn] = v === v ? (D.c[i] < v ? -1 : D.c[i] > v ? 1 : 0) : null; }   // -1 discount, +1 premium
    rows.push({ mk, trig, ts: te, side: s.side, sess: ss.name, pos, R }); }
  return rows.sort((a, b) => a.ts - b.ts);
}

// mean, calendar-month t (every month of the period, empty = 0), win rate
export function st(T, from, to, key = 'r2', x2 = false) { const v = T.map((x) => x.R[key][x2 ? 1 : 0]), n = v.length, mean = n ? v.reduce((a, b) => a + b, 0) / n : 0;
  const m = new Map(); T.forEach((x, q) => { const d = new Date(x.ts * 1000), kk = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(kk, (m.get(kk) || 0) + v[q]); });
  const a = new Date(from * 1000), b = new Date((Math.min(to, lastT + 1) - 1) * 1000), ms = [];
  for (let kk = a.getUTCFullYear() * 12 + a.getUTCMonth(); kk <= b.getUTCFullYear() * 12 + b.getUTCMonth(); kk++) ms.push(m.get(kk) || 0);
  const mu = ms.reduce((s, x) => s + x, 0) / ms.length, sd = Math.sqrt(ms.reduce((s, x) => s + (x - mu) ** 2, 0) / (ms.length - 1)), t = sd > 0 ? mu / (sd / Math.sqrt(ms.length)) : 0;
  const sdT = n > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0;
  return { n, net: +mean.toFixed(4), win: n ? +(v.filter((x) => x > 0).length / n).toFixed(3) : 0, monthT: +t.toFixed(2), months: ms.length, sd: sdT, total: +v.reduce((s, x) => s + x, 0).toFixed(1) };
}
const welch = (a, b) => { const se = Math.sqrt((a.sd ** 2) / Math.max(a.n, 1) + (b.sd ** 2) / Math.max(b.n, 1)); return se > 0 ? +((a.net - b.net) / se).toFixed(2) : 0; };
const pOneSided = (t, df) => { const p2 = pFromT(t, df); if (p2 == null) return 1; return t > 0 ? p2 / 2 : 1 - p2 / 2; };
const strip = ({ sd, ...s }) => s;
let lastT = Infinity;

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('open-price-bias-recent/study.mjs')) {
  const [, , dir, extra] = process.argv, cells = [], ends = {};
  for (const mk of MARKETS) {
    const m5 = (mk === 'xau' ? loadXau(dir, Infinity, extra || null) : loadNas(dir)).filter((b) => b.t >= U(2019, 6));
    ends[mk] = m5[m5.length - 1].t; lastT = ends[mk] + 300; const rows = signals(mk, m5); console.error(mk, 'signals', rows.length);
    const per = (T, k, x2 = false) => Object.fromEntries(Object.entries(PERIODS).map(([p, [a, b]]) => [p, st(T.filter((x) => x.ts >= a && x.ts < b), a, b, k, x2)]));
    for (const trig of TRIGS) { const base = rows.filter((x) => x.trig === trig);
      for (const lvn of LEVELS) {
        const al = base.filter((x) => x.pos[lvn] && x.pos[lvn] === -x.side), op = base.filter((x) => x.pos[lvn] && x.pos[lvn] === x.side);
        const [da, db] = PERIODS.D, d1 = st(al.filter((x) => x.ts >= da && x.ts < db), da, db, 'r1'), d2 = st(al.filter((x) => x.ts >= da && x.ts < db), da, db, 'r2');
        const k = d1.net > d2.net ? 1 : 2, key = 'r' + k, fkey = 'f' + k;
        const C = (T, kk = key, x2 = false) => { const [a, b] = PERIODS.C; return st(T.filter((x) => x.ts >= a && x.ts < b), a, b, kk, x2); };
        const cA = C(al), cO = C(op), cN = C(base), cA2 = C(al, key, true);
        const sub = (f) => { const A = al.filter(f), O = op.filter(f), N = base.filter(f); return { aligned: strip(C(A)), opposite: strip(C(O)), none: strip(C(N)) }; };
        cells.push({ cell: `${mk}|${trig}|${lvn}`, mk, trig, level: lvn, k, chooseD: { r1: strip(d1), r2: strip(d2) },
          aligned: Object.fromEntries(Object.entries(per(al, key)).map(([p, s]) => [p, strip(s)])),
          opposite: Object.fromEntries(Object.entries(per(op, key)).map(([p, s]) => [p, strip(s)])),
          none: Object.fromEntries(Object.entries(per(base, key)).map(([p, s]) => [p, strip(s)])),
          otherK: { aligned: strip(C(al, 'r' + (3 - k))), opposite: strip(C(op, 'r' + (3 - k))), none: strip(C(base, 'r' + (3 - k))) },
          alignedX2: Object.fromEntries(Object.entries(per(al, key, true)).map(([p, s]) => [p, strip(s)])),
          noneX2C: strip(C(base, key, true)),
          flipTwin: Object.fromEntries(Object.entries(per(al, fkey)).map(([p, s]) => [p, strip(s)])),
          liftD: +(per(al, key).D.net - per(op, key).D.net).toFixed(4), welchD: welch(per(al, key).D, per(op, key).D),
          C: { aligned: cA, lift: +(cA.net - cO.net).toFixed(4), liftNone: +(cA.net - cN.net).toFixed(4), welch: welch(cA, cO), p: pOneSided(cA.monthT, cA.months - 1), x2: cA2.net },
          Cbuys: sub((x) => x.side > 0), Csells: sub((x) => x.side < 0), CLondon: sub((x) => x.sess === 'London'), CNewYork: sub((x) => x.sess === 'NewYork') });
      } } }
  const adj = holm(cells.map((c) => c.C.p));
  cells.forEach((c, q) => { c.C.holm = +adj[q].toFixed(4); c.C.aligned = strip(c.C.aligned);
    c.tests = { t1: c.C.aligned.net > 0 && c.C.holm < 0.05, t2: c.C.lift > 0 && c.C.welch >= 2, t3: c.C.x2 > 0 }; c.pass = c.tests.t1 && c.tests.t2 && c.tests.t3; });
  const out = { built: '2026-12-05', candlesTo: Object.fromEntries(Object.entries(ends).map(([k, t]) => [k, new Date(t * 1000).toISOString()])), periods: PERIODS,
    passed: cells.filter((c) => c.pass).map((c) => c.cell), verdict: cells.some((c) => c.pass) ? 'PASS' : 'FAIL', cells };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1) + '\n');
  for (const c of cells) console.log(c.cell.padEnd(16), 'k', c.k, 'D al', c.aligned.D.n, c.aligned.D.net, c.aligned.D.monthT, '| op', c.opposite.D.net, '| none', c.none.D.net,
    '|| C al', c.C.aligned.n, c.C.aligned.net, c.C.aligned.monthT, 'op', c.opposite.C.net, 'none', c.none.C.net, 'welch', c.C.welch, 'holm', c.C.holm, 'x2', c.C.x2, 'flipC', c.flipTwin.C.net,
    '|| bef al', c.aligned.before.net, c.aligned.before.monthT, 'op', c.opposite.before.net, 'none', c.none.before.net, c.pass ? 'PASS' : '');
  console.log('verdict', out.verdict, out.passed);
}
