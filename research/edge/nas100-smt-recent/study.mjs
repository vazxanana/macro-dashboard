// nas100-smt-recent: SMT divergence (Nasdaq 100 vs S&P 500) at session extremes, entered at a Nasdaq M5 CHoCH, 2024 onwards.
// PREREGISTRATION.md (committed alone first) fixes the levels, the setup, the 9 cells, the costs, the periods and the tests.
//   node study.mjs discover <cache dir>   -> chosen.json  (reads no candle from 2025-07-01 on)
//   node study.mjs confirm <cache dir>    -> result.json (stdout: the tables for RESULT.md)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { clean, stats, pOne } from '../gold-robust-search/search.mjs';
import { sideStats } from '../gold-recent-search/search.mjs';
import { nyTime, dayKind } from '../orb-nas100/run.mjs';
import { nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const COST_REL = 2.7e-5, FIN_LONG = 0.62, MAX_COST_R = 0.5, M5 = 300, LOOK = 24, SW = 3, SWBACK = 48;
export const GROUPS = ['NQ', 'ES', 'BOTH'], EXITS = ['1R', '2R', 'OPP'];
export const CELLS = GROUPS.flatMap((g) => EXITS.map((x) => g + '-' + x));
export const SELECT = { n: 60, t: 1.5 };

function loadMk(dir, mk, toT) { const a = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t < toT) a.push({ t, o, h, l, c }); }
  a.sort((p, q) => p.t - q.t); const u = []; for (const b of a) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }
// the two indices on their shared candle times: N (Nasdaq), S (S&P), same index = same time
export function loadPair(dir, toT = Infinity) { const nq = loadMk(dir, 'nas100', toT), sp = new Map(loadMk(dir, 'spx500', toT).map((b) => [b.t, b])), N = [], S = [];
  for (const b of nq) { const s = sp.get(b.t); if (s) { N.push(b); S.push(s); } }
  return { N, S, idx: new Map(N.map((b, i) => [b.t, i])) }; }

const ymdShift = (y, m, d, k) => { const x = new Date(Date.UTC(y, m, d + k)); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; };
// high / low of both indices over [a, b) (New York times as unix), with the count of shared candles
function range(P, a, b) { let i = lb(P.N, a), n = 0, nh = -Infinity, nl = Infinity, sh = -Infinity, sl = Infinity;
  for (; i < P.N.length && P.N[i].t < b; i++) { n++; nh = Math.max(nh, P.N[i].h); nl = Math.min(nl, P.N[i].l); sh = Math.max(sh, P.S[i].h); sl = Math.min(sl, P.S[i].l); }
  return { n, nq: { h: nh, l: nl }, sp: { h: sh, l: sl } }; }
function lb(A, t) { let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m].t < t) lo = m + 1; else hi = m; } return lo; }

// swing lows / highs of the Nasdaq, SW candles a side, strict
export function swings(N) { const lo = new Uint8Array(N.length), hi = new Uint8Array(N.length);
  for (let i = SW; i < N.length - SW; i++) { let a = true, b = true;
    for (let j = 1; j <= SW; j++) { if (!(N[i].l < N[i - j].l && N[i].l < N[i + j].l)) a = false; if (!(N[i].h > N[i - j].h && N[i].h > N[i + j].h)) b = false; }
    lo[i] = a; hi[i] = b; }
  return { lo, hi }; }

// one window of one day: the setups of each side (after the one-a-window-a-side rule)
function windowSetups(P, SWG, day, win) { const { N, S } = P, out = [];
  const wa = win.a, wb = win.b, i0 = P.idx.get(wa); if (i0 == null) return out;   // the window's first candle must be present
  for (const side of [-1, 1]) {   // -1: the high side (a sell), +1: the low side (a buy)
    const cand = [];
    for (const lv of win.levels) { if (!lv) continue;
      const Ln = side < 0 ? lv.nq.h : lv.nq.l, Ls = side < 0 ? lv.sp.h : lv.sp.l, beyond = (b, L) => side < 0 ? b.h > L : b.l < L;
      // fresh: neither index beyond its copy from the range's end to the window, and the window's first candle opens inside
      let fresh = true; for (let i = lb(N, lv.freshFrom); i < i0; i++) if (beyond(N[i], Ln) || beyond(S[i], Ls)) { fresh = false; break; }
      if (!fresh) continue;
      if (side < 0 ? !(N[i0].o < Ln && S[i0].o < Ls) : !(N[i0].o > Ln && S[i0].o > Ls)) continue;
      // trigger: the first window candle where either index trades beyond its copy
      let x = -1; for (let i = i0; i < N.length && N[i].t < wb; i++) if (beyond(N[i], Ln) || beyond(S[i], Ls)) { x = i; break; }
      if (x < 0) continue;
      // the Nasdaq M5 CHoCH back the other way
      let e = x, nqT = false, spT = false, ent = null;
      for (let k = x; k <= x + LOOK && k < N.length; k++) {
        if (side < 0 ? N[k].h > N[e].h : N[k].l < N[e].l) e = k;
        if (beyond(N[k], Ln)) nqT = true; if (beyond(S[k], Ls)) spT = true;
        let ref = null;
        for (let i = e - 1; i >= Math.max(0, e - SWBACK); i--) { if (!(side < 0 ? SWG.lo[i] : SWG.hi[i]) || i + SW > k - 1) continue;
          const lvl = side < 0 ? N[i].l : N[i].h; let ok = true;
          for (let q = i; q <= k - 1; q++) if (side < 0 ? N[q].c < lvl : N[q].c > lvl) { ok = false; break; }
          if (ok) { ref = lvl; break; } }
        if (ref != null && (side < 0 ? N[k].c < ref : N[k].c > ref)) { ent = k; break; } }
      if (ent == null) continue;
      const group = nqT && spT ? 'BOTH' : nqT ? 'NQ' : spT ? 'ES' : null; if (!group) throw new Error('no take at ' + N[x].t);
      const entry = N[ent].c, stop = side < 0 ? N[e].h : N[e].l;   // the trade's side is the loop's side: -1 sell (high taken), +1 buy
      cand.push({ day, win: win.name, level: lv.kind, side, group, k: ent, x, entry, stop, opp: side < 0 ? lv.nq.l : lv.nq.h, risk: side * (entry - stop), pd: lv.kind === 'PD' }); }
    if (!cand.length) continue;
    cand.sort((a, b) => a.k - b.k || (b.pd - a.pd)); const s = cand[0]; if (s.risk > 0) out.push(s); }
  return out; }

// all setups of the days in [from, to) (New York days)
export function setups(P, from, to) { const SWG = swings(P.N), out = [], skipped = { window: 0 };
  for (let t = from; t < to; t += 86400) { const x = new Date(t * 1000), y = x.getUTCFullYear(), m = x.getUTCMonth(), d = x.getUTCDate();
    if (dayKind(y, m, d) !== 'trade') continue;
    let pv = null; for (let k = 1; k <= 6 && !pv; k++) { const [a, b, c] = ymdShift(y, m, d, -k), kd = dayKind(a, b, c); if (kd === 'trade' || kd === 'early') pv = [a, b, c]; }
    if (!pv) continue;
    const [py, pm, pd] = ymdShift(...pv, -1), [ey, em, ed] = ymdShift(y, m, d, -1);
    const PD = range(P, nyTime(py, pm, pd, 18, 0), nyTime(...pv, 17, 0)), ASIA = range(P, nyTime(ey, em, ed, 20, 0), nyTime(y, m, d, 0, 0)), LONr = range(P, nyTime(y, m, d, 2, 0), nyTime(y, m, d, 5, 0));
    const pdL = PD.n >= 200 ? { kind: 'PD', ...PD, freshFrom: nyTime(ey, em, ed, 18, 0) } : null;
    const asL = ASIA.n >= 0.8 * 48 ? { kind: 'ASIA', ...ASIA, freshFrom: nyTime(y, m, d, 0, 0) } : null;
    const lnL = LONr.n >= 0.8 * 36 ? { kind: 'LON', ...LONr, freshFrom: nyTime(y, m, d, 5, 0) } : null;
    const closeT = nyTime(y, m, d, 15, 55);
    for (const win of [{ name: 'LON', a: nyTime(y, m, d, 2, 0), b: nyTime(y, m, d, 5, 0), levels: [pdL, asL] }, { name: 'NY', a: nyTime(y, m, d, 8, 30), b: nyTime(y, m, d, 11, 0), levels: [pdL, lnL] }]) {
      const ws = windowSetups(P, SWG, `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, win);
      if (P.idx.get(win.a) == null) skipped.window++;
      for (const s of ws) { s.closeT = closeT; out.push(s); } } }
  return { setups: out, skipped }; }

// the trade of one setup in one exit; k = cost multiple; flip = side-flipped placebo twin (same entry, stop and target distances)
export function trade(P, s, exit, k = 1, flip = false) { const N = P.N, entry = s.entry, risk = s.risk, costR1 = COST_REL * entry / risk;
  if (costR1 > MAX_COST_R) return null;
  let tDist = exit === '1R' ? risk : exit === '2R' ? 2 * risk : s.side * (s.opp - entry); if (exit === 'OPP' && !(tDist >= risk)) return null;
  const side = flip ? -s.side : s.side, stop = entry - side * risk, target = entry + side * tDist; let px = null, how = 'time', j = s.k + 1, last = s.k;
  for (; j < N.length && N[j].t <= s.closeT; j++) { const b = N[j]; last = j;
    if (side * (b.o - stop) <= 0) { px = b.o; how = 'stop'; break; }
    if (side * (b.o - target) >= 0) { px = target; how = 'target'; break; }
    if (side > 0 ? b.l <= stop : b.h >= stop) { px = stop; how = 'stop'; break; }
    if (side > 0 ? b.h >= target : b.l <= target) { px = target; how = 'target'; break; } }
  if (px == null) px = N[last].c;
  const ts = N[s.k].t, exitT = N[last].t + M5, gross = side * (px - entry) / risk, fin = side > 0 ? k * nights(ts, exitT) * FIN_LONG / risk : 0;
  return { ts, side, how, win: s.win, level: s.level, gross, net: gross - k * costR1 - fin }; }

export function run(P, S, cell, from, to, k = 1, flip = false) { const [g, ex] = cell.split('-'), T = [];
  for (const s of S) { if (s.group !== g) continue; const x = trade(P, s, ex, k, flip); if (x && x.ts >= from && x.ts < to) T.push(x); }
  return T; }
const avg = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
export function welch(A, B) { const a = A.map((x) => x.net), b = B.map((x) => x.net); if (a.length < 2 || b.length < 2) return { diff: 0, t: 0 };
  const ma = avg(a), mb = avg(b), va = a.reduce((s, x) => s + (x - ma) ** 2, 0) / (a.length - 1), vb = b.reduce((s, x) => s + (x - mb) ** 2, 0) / (b.length - 1);
  return { diff: +(ma - mb).toFixed(4), t: +((ma - mb) / Math.sqrt(va / a.length + vb / b.length)).toFixed(3) }; }
const mix = (T) => ({ stop: T.filter((x) => x.how === 'stop').length, target: T.filter((x) => x.how === 'target').length, time: T.filter((x) => x.how === 'time').length,
  gross: +avg(T.map((x) => x.gross)).toFixed(4) });
const split = (T, f) => Object.fromEntries([...new Set(T.map(f))].sort().map((v) => { const A = T.filter((x) => f(x) === v); return [v, { n: A.length, net: +avg(A.map((x) => x.net)).toFixed(4) }]; }));
export const passesD = (st) => st.n >= SELECT.n && st.net > 0 && st.monthT >= SELECT.t;
function block(T, a, b) { return { ...stats(T, a, b), side: sideStats(T), mix: mix(T), win: split(T, (x) => x.win), level: split(T, (x) => x.level) }; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('nas100-smt-recent/study.mjs')) { const [, , stage, dir] = process.argv;
  if (stage === 'discover') { const [a, b] = PERIODS.D, P = loadPair(dir, b), { setups: S, skipped } = setups(P, U(2023, 11, 28), b), cells = [];
    for (const c of CELLS) { const T = run(P, S, c, a, b), F = run(P, S, c, a, b, 1, true), st = block(T, a, b), pst = stats(F, a, b);
      cells.push({ cell: c, D: st, chosen: passesD(st), placeboD: { ...pst, side: sideStats(F) }, placeboChosen: passesD(pst) }); }
    const diffs = {}; for (const g of ['NQ', 'ES']) for (const ex of EXITS) diffs[g + '-' + ex] = welch(run(P, S, g + '-' + ex, a, b), run(P, S, 'BOTH-' + ex, a, b));
    const out = { built: '2026-12-05', setupsD: S.filter((s) => P.N[s.k].t >= a).length, skippedWindows: skipped.window, chosen: cells.filter((x) => x.chosen).map((x) => x.cell),
      placeboChosen: cells.filter((x) => x.placeboChosen).map((x) => x.cell), diffsD: diffs, cells };
    fs.writeFileSync(path.join(HERE, 'chosen.json'), JSON.stringify(out, null, 1) + '\n');
    for (const x of cells) console.log(x.cell, JSON.stringify({ n: x.D.n, net: x.D.net, t: x.D.monthT, side: x.D.side, mix: x.D.mix, win: x.D.win, chosen: x.chosen, plc: [x.placeboD.n, x.placeboD.net, x.placeboD.monthT, x.placeboChosen] }));
    console.log('diffs D', JSON.stringify(diffs)); console.log('chosen', out.chosen, 'placebo chosen', out.placeboChosen); }
  if (stage === 'confirm') { const ch = JSON.parse(fs.readFileSync(path.join(HERE, 'chosen.json'))), P = loadPair(dir), last = P.N[P.N.length - 1].t;
    const { setups: S, skipped } = setups(P, U(2019, 11, 28), last + 1), [ca] = PERIODS.C, cb = last + 1, [da, db] = PERIODS.D, [ba, bb] = PERIODS.before;
    const cells = CELLS.map((c) => { const prev = ch.cells.find((x) => x.cell === c), TD = run(P, S, c, da, db), Dst = stats(TD, da, db);
      if (Dst.n !== prev.D.n || Dst.net !== prev.D.net) throw new Error('D differs from discover for ' + c);
      const TC = run(P, S, c, ca, cb), TB = run(P, S, c, ba, bb);
      return { cell: c, chosen: prev.chosen, D: prev.D, placeboD: prev.placeboD, C: block(TC, ca, cb), Cx2: stats(run(P, S, c, ca, cb, 2), ca, cb), Dx2: stats(run(P, S, c, da, db, 2), da, db),
        placeboC: stats(run(P, S, c, ca, cb, 1, true), ca, cb), before: block(TB, ba, bb), beforeX2: stats(run(P, S, c, ba, bb, 2), ba, bb) }; });
    const J = cells.filter((x) => x.chosen), ord = [...J].sort((a, b) => pOne(a.C.monthT) - pOne(b.C.monthT));
    ord.forEach((r, i) => { r.holm = Math.min(1, Math.max(...ord.slice(0, i + 1).map((q, j) => pOne(q.C.monthT) * (ord.length - j)))); });
    for (const r of J) { const sd = r.C.side, weak = sd.buys.net <= sd.sells.net ? sd.buys : sd.sells;
      r.tests = { T1: r.C.net > 0 && r.C.monthT >= 2 && r.holm < 0.05, T2: r.Cx2.net > 0, T3: weak.n < 10 || weak.net >= 0 };
      r.verdict = r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'HOLDS' : 'FAILS'; }
    const diffs = {}; for (const g of ['NQ', 'ES']) for (const ex of EXITS) { const c = g + '-' + ex, b = 'BOTH-' + ex;
      diffs[c] = { D: ch.diffsD[c], C: welch(run(P, S, c, ca, cb), run(P, S, b, ca, cb)), before: welch(run(P, S, c, ba, bb), run(P, S, b, ba, bb)) }; }
    const holds = J.filter((x) => x.verdict === 'HOLDS').map((x) => x.cell);
    const adds = holds.filter((c) => c !== 'BOTH' && !c.startsWith('BOTH') && diffs[c].C.diff > 0 && pOne(diffs[c].C.t) < 0.05);
    const setupsBy = (a, b) => Object.fromEntries(GROUPS.map((g) => [g, S.filter((s) => s.group === g && P.N[s.k].t >= a && P.N[s.k].t < b).length]));
    const res = { study: 'nas100-smt-recent', built: '2026-12-05', candlesTo: new Date(last * 1000).toISOString(), skippedWindows: skipped.window,
      setups: { D: setupsBy(da, db), C: setupsBy(ca, cb), before: setupsBy(ba, bb) }, chosen: ch.chosen, placeboChosen: ch.placeboChosen, holds, divergenceAdds: adds,
      verdict: holds.length ? 'PASS' : 'FAIL', diffs, cells };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
    console.log('setups', JSON.stringify(res.setups));
    for (const x of cells) console.log(x.cell, JSON.stringify({ ch: x.chosen, D: [x.D.n, x.D.net, x.D.monthT, x.D.mix.gross], Dside: x.D.side, Dx2: x.Dx2.net, C: [x.C.n, x.C.net, x.C.monthT, x.C.mix.gross, x.C.years], Cside: x.C.side, Cwin: x.C.win, Cx2: x.Cx2.net, Cmix: x.C.mix,
      plcD: [x.placeboD.net, x.placeboD.monthT], plcC: [x.placeboC.net, x.placeboC.monthT], before: [x.before.n, x.before.net, x.before.monthT, x.before.mix.gross], bside: x.before.side, bx2: x.beforeX2.net, holm: x.holm, tests: x.tests, v: x.verdict }));
    console.log('diffs', JSON.stringify(diffs)); console.log('verdict', res.verdict, holds, 'adds', adds); }
}
