// liquidity-target-recent: untaken liquidity (previous New York day's high / low, Asia high / low) as the target of an M15 CHoCH
// on the line of closes, gold and the Nasdaq 100 CFD, 2024 onwards (PREREGISTRATION.md, committed alone first). Paper research only.
//   node study.mjs <cache dir> <extra gold file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import * as K from '../_lib/edgekit.mjs';
import { major, pivots } from '../owner-qm/run.mjs';
import { load as loadX, pOne } from '../gold-robust-search/search.mjs';
import { load as loadN } from '../nas100-recent-search/search.mjs';
import { stats, holm } from '../gold-qm-recent/study.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { B: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2026, 11, 5)] };
export const FIX = { P: 3, qP: 2, back: 60, h1P: 3, h1Back: 120, from7: 7 * 3600, before: 7200, race: 5 * 86400 };
export const SELECT = { n: 60, t: 2, sellsN: 15, finalists: 3, cN: 40 };
export const MK = { xau: { cost: () => 0.30, fin: (px) => FIN.xau.long * px }, nas100: { cost: (px) => 2.7e-5 * px, fin: () => 0.62 } };
const DAY = 86400, utcDate = (t) => Math.floor(t / DAY) * DAY;
const idxAt = (F, t) => { let a = 0, z = F.length; while (a < z) { const m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; };
const periodOf = (t) => { for (const [k, [a, b]] of Object.entries(PERIODS)) if (t >= a && t < b) return k; return null; };

// every M15 CHoCH of the line of closes with its head, stop, R, liquidity levels, group, QM and H1 target
export function events(F, mk) {
  const M = K.resample(F, 900), line = M.map((b) => ({ t: b.t, e: b.e, h: b.c, l: b.c, c: b.c })), at = new Map(M.map((b, i) => [b.e, i]));
  const { hi: qh, lo: ql } = pivots(line, FIX.qP), H = K.resample(F, 3600), hp = pivots(H, FIX.h1P), isH = new Uint8Array(H.length), isL = new Uint8Array(H.length);
  hp.hi.forEach((s) => { isH[s.i] = 1; }); hp.lo.forEach((s) => { isL[s.i] = 1; });
  const days = K.dailyNY(F), dayE = days.map((d) => d.e), out = [], skip = { time: 0, risk: 0, mid: 0 };
  for (const ev of major(line, FIX.P)) {
    if (ev.kind !== 'ChoCh') continue; const i = at.get(ev.t), s = ev.dir, T = ev.t, C = M[i].c;
    let k = 0; { let a = 0, z = dayE.length; while (a < z) { const m = (a + z) >> 1; if (dayE[m] < T) a = m + 1; else z = m; } k = a; }
    if (k < 1 || k >= days.length) continue; const e = dayE[k], d0 = utcDate(e);
    if (!(T >= d0 + FIX.from7 && T <= e - FIX.before)) { skip.time++; continue; }
    let hI = i; for (let j = Math.max(0, i - FIX.back); j <= i; j++) if (s > 0 ? line[j].c < line[hI].c : line[j].c > line[hI].c) hI = j;
    let wick = s > 0 ? Infinity : -Infinity; for (let j = Math.max(0, hI - 1); j <= i; j++) wick = s > 0 ? Math.min(wick, M[j].l) : Math.max(wick, M[j].h);
    const cost = MK[mk].cost(C), stop = wick - s * cost, R = Math.abs(C - stop);
    if (!(R >= 2 * cost)) { skip.risk++; continue; }
    // liquidity: the previous New York day's high / low, the Asia (00:00-07:00 UTC) high / low; taken = traded through since its end
    const prev = days[k - 1], j0 = idxAt(F, T), jd = idxAt(F, dayE[k - 1]), ja = idxAt(F, d0), j7 = idxAt(F, d0 + FIX.from7);
    let dh = -Infinity, dl = Infinity, ah = -Infinity, al = Infinity, sh = -Infinity, sl = Infinity;
    for (let j = jd; j < j0; j++) { dh = Math.max(dh, F[j].h); dl = Math.min(dl, F[j].l); }
    for (let j = ja; j < j7; j++) { ah = Math.max(ah, F[j].h); al = Math.min(al, F[j].l); }
    for (let j = j7; j < j0; j++) { sh = Math.max(sh, F[j].h); sl = Math.min(sl, F[j].l); }
    const lv = [{ n: 'PDH', p: prev.h, up: 1, ok: dh < prev.h }, { n: 'PDL', p: prev.l, up: -1, ok: dl > prev.l }];
    if (j7 - ja >= 12) lv.push({ n: 'AH', p: ah, up: 1, ok: sh < ah }, { n: 'AL', p: al, up: -1, ok: sl > al });
    const ahead = lv.filter((x) => x.up === s && x.ok && (x.p - C) * s > 0), far = ahead.filter((x) => (x.p - C) * s >= R).sort((a, b) => (a.p - b.p) * s);
    const group = far.length ? 'LIQ' : ahead.length ? 'MID' : 'AWAY'; if (group === 'MID') { skip.mid++; continue; }
    // the QM: the last swing of the line of closes (2 a side, confirmed by the CHoCH) before the head, between the head and the close
    const piv = s > 0 ? ql : qh; let a = 0, z = piv.length; while (a < z) { const m = (a + z) >> 1; if (piv[m].i < hI) a = m + 1; else z = m; } const q = a > 0 ? piv[a - 1] : null;
    const qm = q && (s > 0 ? q.p > line[hI].c && q.p < C : q.p < line[hI].c && q.p > C) ? q.p : null;
    // the H1 target: the nearest untaken H1 swing beyond the close (confirmed before the CHoCH, last 120 H1 candles)
    let L = idxAt(H, T) - 1; while (L >= 0 && H[L].e > T) L--; let h1 = null;
    if (L >= 0) { let mx = s > 0 ? -Infinity : Infinity; for (let j = idxAt(F, H[L].e); j < j0; j++) mx = s > 0 ? Math.max(mx, F[j].h) : Math.min(mx, F[j].l);
      for (let x = L; x >= 0 && x > L - FIX.h1Back; x--) { const p = s > 0 ? H[x].h : H[x].l;
        if ((s > 0 ? isH[x] : isL[x]) && x + FIX.h1P <= L && (s > 0 ? p > mx && p > C : p < mx && p < C) && (h1 == null || (p - h1) * s < 0)) h1 = p;
        mx = s > 0 ? Math.max(mx, H[x].h) : Math.min(mx, H[x].l); } }
    out.push({ T, s, C, stop, R, cost, exitT: e, group, liq: far.length ? far[0].p : null, liqName: far.length ? far[0].n : null, qm, h1, per: periodOf(T), j0 });
  }
  return { ev: out, skip };
}

// first touch of tp or stop from 5-minute candle j0 (stop first in one candle), within the horizon: 1 / 0 / null
function race(F, j0, s, stop, tp, until) {
  for (let j = j0; j < F.length && F[j].t < until; j++) { const f = F[j];
    if (s > 0 ? f.l <= stop : f.h >= stop) return { hit: 0, t: f.t }; if (s > 0 ? f.h >= tp : f.l <= tp) return { hit: 1, t: f.t }; }
  return null; }

export function partA(F, ev, seed = 11) {
  const rnd = K.rng(seed), out = {};
  for (const per of Object.keys(PERIODS)) {
    const E = ev.filter((x) => x.per === per), liq = E.filter((x) => x.group === 'LIQ'), ks = liq.map((x) => Math.abs(x.liq - x.C) / x.R), row = (x, k) => {
      const tp = x.C + x.s * k * x.R, r = race(F, x.j0, x.s, x.stop, tp, x.T + FIX.race); if (!r) return null;
      const r1 = race(F, x.j0, x.s, x.stop, x.C + x.s * x.R, x.T + FIX.race), r2 = race(F, x.j0, x.s, x.stop, x.C + 2 * x.s * x.R, x.T + FIX.race);
      return { hit: r.hit, fair: 1 / (1 + k), k, day: r.hit && r.t < x.exitT ? 1 : 0, h1r: r1 ? r1.hit : null, h2r: r2 ? r2.hit : null }; };
    const A = liq.map((x) => row(x, Math.abs(x.liq - x.C) / x.R)), B = E.filter((x) => x.group === 'AWAY').map((x) => ks.length ? row(x, ks[Math.floor(rnd() * ks.length)]) : null);
    const sum = (V) => { const v = V.filter(Boolean), n = v.length, m = (f) => (n ? v.reduce((a, x) => a + f(x), 0) / n : null), ex = v.map((x) => x.hit - x.fair), me = m((x) => x.hit - x.fair);
      const sd = n > 1 ? Math.sqrt(ex.reduce((a, x) => a + (x - me) ** 2, 0) / (n - 1)) : 0, q = (f) => { const w = v.filter((x) => f(x) != null); return w.length ? +(w.reduce((a, x) => a + f(x), 0) / w.length).toFixed(3) : null; };
      const kk = v.map((x) => x.k).sort((a, b) => a - b);
      return { n, unresolved: V.length - n, hit: +(m((x) => x.hit) ?? 0).toFixed(3), fair: +(m((x) => x.fair) ?? 0).toFixed(3), excess: +(me ?? 0).toFixed(3), t: sd > 0 ? +(me / (sd / Math.sqrt(n))).toFixed(2) : null,
        hitByClose: +(m((x) => x.day) ?? 0).toFixed(3), hit1R: q((x) => x.h1r), hit2R: q((x) => x.h2r), medianK: kk.length ? +kk[kk.length >> 1].toFixed(2) : null, _ex: ex }; };
    const a = sum(A), b = sum(B), w = (x, y) => { const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length, vx = x.reduce((s, v) => s + (v - mx) ** 2, 0) / (x.length - 1), vy = y.reduce((s, v) => s + (v - my) ** 2, 0) / (y.length - 1); return +((mx - my) / Math.sqrt(vx / x.length + vy / y.length)).toFixed(2); };
    const welch = a._ex.length > 1 && b._ex.length > 1 ? w(a._ex, b._ex) : null; delete a._ex; delete b._ex;
    const byLevel = {}; liq.forEach((x, i) => { if (!A[i]) return; const o = (byLevel[x.liqName] ||= { n: 0, hit: 0, fair: 0 }); o.n++; o.hit += A[i].hit; o.fair += A[i].fair; });
    for (const o of Object.values(byLevel)) { o.hit = +(o.hit / o.n).toFixed(3); o.fair = +(o.fair / o.n).toFixed(3); }
    out[per] = { liq: a, away: b, liqMinusAwayWelchT: welch, byLevel };
  }
  return out;
}

// one event, one cell: null = no trade; else the row with its net at 1x / 2x cost and its side-flipped twin
export function trade(F, x, entry, target, mk) {
  const s = x.s, stop = x.stop; let fill, jf, tf, why0 = null;
  if (entry === 'M') { fill = x.C; jf = x.j0; tf = x.T; }
  else { if (x.qm == null) return { none: 'noqm' }; const away = x.C + s * x.R;
    for (let j = x.j0; j < F.length && F[j].t < x.exitT; j++) { const f = F[j];
      if (s > 0 ? f.h >= away : f.l <= away) return { none: 'cancel', free: f.t + 300 };   // a candle that both moves 1R away and touches the QM counts as moved away
      if (s > 0 ? f.l <= x.qm : f.h >= x.qm) { fill = x.qm; tf = f.t; jf = j + 1; if (s > 0 ? f.l <= stop : f.h >= stop) why0 = f.t + 300; break; } }
    if (fill == null) return { none: 'nofill', free: x.exitT }; }
  const R = Math.abs(fill - stop), cost = MK[mk].cost(fill); if (!(R >= 2 * cost)) return { none: 'risk', free: tf + 300 };
  const tp = target === 'LIQ' ? x.liq : target === '2R' ? fill + 2 * s * R : x.h1; if (tp == null || (tp - fill) * s <= 0) return { none: 'notarget', free: tf + 300 };
  const walk = (sd, st, tpp) => { if (why0 != null && sd === s) return { x: st, t: why0, why: 'stop' };
    for (let j = jf; j < F.length; j++) { const f = F[j];
      if (f.t >= x.exitT) return { x: F[j - 1].c, t: x.exitT, why: 'close' };
      if (sd > 0 ? f.o <= st : f.o >= st) return { x: f.o, t: f.t + 300, why: 'stop' };
      if (sd > 0 ? f.o >= tpp : f.o <= tpp) return { x: f.o, t: f.t + 300, why: 'target' };
      if (sd > 0 ? f.l <= st : f.h >= st) return { x: st, t: f.t + 300, why: 'stop' };
      if (sd > 0 ? f.h >= tpp : f.l <= tpp) return { x: tpp, t: f.t + 300, why: 'target' }; }
    return null; };
  const net = (w, sd, k) => (w.x - fill) * sd / R - k * cost / R - (sd > 0 ? k * nights(tf, w.t) * MK[mk].fin(fill) / R : 0);
  const w = walk(s, stop, tp); if (!w) return { none: 'end' };
  const tw = walk(-s, 2 * fill - stop, 2 * fill - tp); if (!tw) return { none: 'end' };
  return { ts: x.T, side: s, why: w.why, net: net(w, s, 1), net2: net(w, s, 2), twin: net(tw, -s, 1), rr: Math.abs(tp - fill) / R, tx: w.t };
}
export function stream(F, ev, entry, target, mk, from, to) { const out = [], why = {}; let free = 0;
  for (const x of ev) { if (x.group !== 'LIQ' || x.T < from || x.T >= to || x.T < free) continue; const r = trade(F, x, entry, target, mk);
    if (r.none) { why[r.none] = (why[r.none] || 0) + 1; if (r.free) free = r.free; continue; } free = r.tx; out.push(r); }
  return { rows: out, why }; }
export const passesD = (d) => d.n >= SELECT.n && d.net > 0 && d.monthT >= SELECT.t && d.sells.n >= SELECT.sellsN && d.sells.net >= 0;
const S2 = (rows, f, a, b) => stats(rows.map((r) => ({ ...r, net: r[f] })), a, b);

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('liquidity-target-recent/study.mjs')) {
  const dir = process.argv[2], extra = process.argv[3] || null, res = { built: '2026-12-05', markets: {}, partA: {}, cells: [] };
  for (const mk of ['xau', 'nas100']) {
    const F = (mk === 'xau' ? loadX(dir, Infinity, extra) : loadN(dir)).filter((b) => b.t >= U(2019, 9));
    const { ev, skip } = events(F, mk), last = F[F.length - 1].t;
    res.markets[mk] = { through: new Date(last * 1000).toISOString().slice(0, 10), events: Object.fromEntries(Object.keys(PERIODS).map((p) => [p, ev.filter((x) => x.per === p).reduce((o, x) => ((o[x.group] = (o[x.group] || 0) + 1), o), {})])), skipped: skip };
    res.partA[mk] = partA(F, ev);
    for (const entry of ['M', 'L']) for (const target of ['LIQ', '2R', 'H1']) { const c = { mk, entry, target };
      for (const [p, [a, b]] of Object.entries(PERIODS)) { const { rows, why } = stream(F, ev, entry, target, mk, a, Math.min(b, last + 1));
        c[p] = stats(rows, a, Math.min(b, last + 1)); c[p].x2 = S2(rows, 'net2', a, Math.min(b, last + 1)); c[p].twin = S2(rows, 'twin', a, Math.min(b, last + 1));
        c[p].rr = rows.length ? +(rows.reduce((s, r) => s + r.rr, 0) / rows.length).toFixed(2) : null; c[p].noTrade = why; c[p]._rows = rows; }
      res.cells.push(c); console.error(mk, entry, target, 'D', c.D.n, c.D.net, c.D.monthT, '| C', c.C.n, c.C.net, c.C.monthT, '| B', c.B.n, c.B.net, c.B.monthT); }
    console.error(mk, 'events', JSON.stringify(res.markets[mk].events), 'skip', JSON.stringify(skip));
  }
  // secondary: LIQ minus 2R / H1 on the same events, per market and entry, on C (and D, B for reading)
  res.paired = [];
  for (const mk of ['xau', 'nas100']) for (const entry of ['M', 'L']) { const cell = (t) => res.cells.find((c) => c.mk === mk && c.entry === entry && c.target === t);
    for (const other of ['2R', 'H1']) { const o = { mk, entry, vs: other };
      for (const [p, [a, b]] of Object.entries(PERIODS)) { const m = new Map(cell(other)[p]._rows.map((r) => [r.ts, r])), d = cell('LIQ')[p]._rows.filter((r) => m.has(r.ts)).map((r) => ({ ts: r.ts, side: r.side, net: r.net - m.get(r.ts).net, why: 'diff' }));
        const st = stats(d, a, b); o[p] = { n: st.n, diff: st.net, monthT: st.monthT }; }
      res.paired.push(o); } }
  res.liquidityBetter = ['xau', 'nas100'].flatMap((mk) => ['M', 'L'].map((entry) => { const ps = res.paired.filter((o) => o.mk === mk && o.entry === entry);
    return { mk, entry, better: ps.every((o) => o.C.diff > 0 && o.C.monthT >= 2) }; }));
  // choose on D, judge on C
  const seen = new Set(), fin = [];
  for (const c of res.cells.filter((c) => passesD(c.D)).sort((a, b) => b.D.monthT - a.D.monthT)) { const k = c.mk + c.entry; if (seen.has(k)) continue; seen.add(k); fin.push(c); if (fin.length >= SELECT.finalists) break; }
  const ps = fin.map((c) => pOne(c.C.monthT)), hp = holm(ps);
  fin.forEach((c, i) => { c.p = +ps[i].toFixed(4); c.holm = +hp[i].toFixed(4); c.holds = c.C.n >= SELECT.cN && c.C.net > 0 && c.C.monthT >= SELECT.t && hp[i] < 0.05 && c.C.x2.net > 0 && c.C.net > c.C.twin.net; });
  res.passedD = res.cells.filter((c) => passesD(c.D)).map((c) => `${c.mk} ${c.entry} ${c.target}`);
  res.finalists = fin.map((c) => ({ mk: c.mk, entry: c.entry, target: c.target, p: c.p, holm: c.holm, holds: c.holds }));
  res.verdict = fin.some((c) => c.holds) ? 'PASS' : 'FAIL';
  for (const c of res.cells) for (const p of Object.keys(PERIODS)) delete c[p]._rows;
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(res.verdict, 'passedD', res.passedD, 'finalists', JSON.stringify(res.finalists));
  console.log(JSON.stringify(res.partA, null, 1)); console.log(JSON.stringify(res.paired)); console.log(JSON.stringify(res.liquidityBetter));
}
