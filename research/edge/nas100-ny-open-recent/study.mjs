// nas100-ny-open-recent: ten fixed cells at the New York cash open on the NAS100 CFD, chosen on 2024-01 to 2025-06, judged on
// 2025-07 onwards. PREREGISTRATION.md (and its amendment 1) were committed alone first and fix every cell, cost and test.
//   node study.mjs discover <cache dir>   -> chosen.json  (reads no candle from 2025-07-01 on)
//   node study.mjs confirm <cache dir>    -> result.json + RESULT.md tables (stdout)
import fs from 'node:fs'; import path from 'node:path';
import { load } from '../nas100-recent-search/search.mjs';
import { stats, pOne } from '../gold-robust-search/search.mjs';
import { sideStats } from '../gold-recent-search/search.mjs';
import { nyTime, dayKind } from '../orb-nas100/run.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const COST_REL = 2.7e-5, MAX_COST_R = 0.5, NS = 78, M5 = 300;
export const CELLS = ['B5', 'B15', 'B30', 'F5', 'F15', 'F30', 'S2R', 'SMID', 'G1', 'G2'];
export const SELECT = { n: 60, t: 1.5, sells: 15 };

// one day's context: session candles (index 0 = 09:30 New York), overnight range, previous close
export function dayContext(byT, y, m, d) {
  if (dayKind(y, m, d) !== 'trade') return { skip: 'calendar' };
  const T0 = nyTime(y, m, d, 9, 30), s = []; let have = 0;
  for (let i = 0; i < NS; i++) { const b = byT.get(T0 + i * M5) || null; s.push(b); if (b) have++; }
  if (!s[0] || !s[NS - 1] || have < 72) return { skip: 'candles' };
  let onH = -Infinity, onL = Infinity, onN = 0;
  for (let t = T0 - 15.5 * 3600; t < T0; t += M5) { const b = byT.get(t); if (b) { onN++; onH = Math.max(onH, b.h); onL = Math.min(onL, b.l); } }
  let pc = null;
  for (let k = 1; k <= 5 && pc == null; k++) { const x = new Date(Date.UTC(y, m, d - k)), kd = dayKind(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
    if (kd === 'trade' || kd === 'early') { const b = byT.get(nyTime(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), 15, 55)); if (b) pc = b.c; } }
  return { T0, s, on: onN >= 100 ? { h: onH, l: onL } : null, pc };
}

// a signal: { side, ei (entry candle index), stop, target (price or null), tR (target in R or null) }
function orbRange(s, N) { const k = N / 5; let H = -Infinity, L = Infinity; for (let i = 0; i < k; i++) if (s[i]) { H = Math.max(H, s[i].h); L = Math.min(L, s[i].l); }
  return H > -Infinity ? { H, L, k } : null; }
function firstBreak(s, r) { const last = 29;   // the 11:55 candle
  for (let i = r.k; i <= last; i++) { const b = s[i]; if (!b) continue; if (b.c > r.H) return { i, dir: 1 }; if (b.c < r.L) return { i, dir: -1 }; }
  return null; }
export function signal(cell, cx) { const s = cx.s;
  if (cell[0] === 'B' || cell[0] === 'F') { const N = +cell.slice(1), r = orbRange(s, N); if (!r) return null; const br = firstBreak(s, r); if (!br) return null;
    if (cell[0] === 'B') return { side: br.dir, ei: br.i + 1, stop: br.dir > 0 ? r.L : r.H, target: null, tR: 2 };
    let ext = br.dir > 0 ? -Infinity : Infinity;
    for (let j = br.i; j <= Math.min(br.i + 6, NS - 2); j++) { const b = s[j]; if (!b) continue; ext = br.dir > 0 ? Math.max(ext, b.h) : Math.min(ext, b.l);
      if (j > br.i && (br.dir > 0 ? b.c < r.H : b.c > r.L)) return { side: -br.dir, ei: j + 1, stop: ext, target: br.dir > 0 ? r.L : r.H, tR: null }; }
    return null; }
  if (cell[0] === 'S') { if (!cx.on) return null; const { h: H, l: L } = cx.on, o = s[0].o; if (o < L || o > H) return null;
    let dir = 0, ext = 0;
    for (let j = 0; j <= 11; j++) { const b = s[j]; if (!b) continue;
      if (!dir) { const up = b.h > H, dn = b.l < L; if (up && dn) return null; if (!up && !dn) continue; dir = up ? 1 : -1; ext = up ? -Infinity : Infinity; }
      let hi = -Infinity, lo = Infinity; for (let q = 0; q <= j; q++) if (s[q]) { hi = Math.max(hi, s[q].h); lo = Math.min(lo, s[q].l); }
      ext = dir > 0 ? hi : lo;
      if (dir > 0 ? b.c < H : b.c > L) return { side: -dir, ei: j + 1, stop: ext, target: cell === 'SMID' ? (H + L) / 2 : null, tR: cell === 'S2R' ? 2 : null }; }
    return null; }
  if (cell[0] === 'G') { if (cx.pc == null) return null; const o = s[0].o, gap = o / cx.pc - 1; if (Math.abs(gap) < 0.002) return null;
    if (!s[11]) return null; const mv = s[11].c - o; if (mv === 0) return null; const dir = Math.sign(mv), gs = Math.sign(gap);
    if ((cell === 'G1') !== (dir === gs)) return null;
    let hi = -Infinity, lo = Infinity; for (let q = 0; q <= 11; q++) if (s[q]) { hi = Math.max(hi, s[q].h); lo = Math.min(lo, s[q].l); }
    return { side: dir, ei: 12, stop: dir > 0 ? lo : hi, target: null, tR: null }; }
  throw new Error('cell ' + cell);
}

// the trade: k = cost multiple, flip = the side-flipped placebo twin (stop and target mirrored at the same distances)
export function trade(cx, sg, k = 1, flip = false) { const s = cx.s, e = s[sg.ei]; if (!e || sg.ei >= NS) return null;
  const entry = e.o; let side = sg.side, risk = side * (entry - sg.stop); if (!(risk > 0)) return null;
  let tDist = sg.tR != null ? sg.tR * risk : sg.target != null ? side * (sg.target - entry) : null; if (tDist != null && !(tDist > 0)) return null;
  if (flip) side = -side; const stop = entry - side * risk, target = tDist != null ? entry + side * tDist : null;
  const costR = k * COST_REL * entry / risk; if (costR > MAX_COST_R) return null;
  let px = null, how = 'time';
  for (let j = sg.ei; j < NS && px == null; j++) { const b = s[j]; if (!b) continue;
    if (j > sg.ei && side * (b.o - stop) <= 0) { px = b.o; how = 'stop'; break; }
    if (target != null && j > sg.ei && side * (b.o - target) >= 0) { px = target; how = 'target'; break; }
    if (side > 0 ? b.l <= stop : b.h >= stop) { px = stop; how = 'stop'; break; }
    if (target != null && (side > 0 ? b.h >= target : b.l <= target)) { px = target; how = 'target'; break; } }
  if (px == null) px = s[NS - 1].c;
  return { ts: e.t, side, how, gross: side * (px - entry) / risk, costR, net: side * (px - entry) / risk - costR }; }

export function days(m5, from, to) { const byT = new Map(m5.map((b) => [b.t, b])), out = [], skip = { calendar: 0, candles: 0 };
  for (let t = from; t < to; t += 86400) { const x = new Date(t * 1000), cx = dayContext(byT, x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
    if (cx.skip) { if (cx.skip !== 'calendar') skip[cx.skip]++; continue; } out.push(cx); }
  return { days: out, skipped: skip.candles }; }
export function run(D, cell, from, to, k = 1, flip = false) { const T = [];
  for (const cx of D) { const sg = signal(cell, cx); if (!sg) continue; const x = trade(cx, sg, k, flip); if (x && x.ts >= from && x.ts < to) T.push(x); }
  return T; }
const mix = (T) => ({ stop: T.filter((x) => x.how === 'stop').length, target: T.filter((x) => x.how === 'target').length, time: T.filter((x) => x.how === 'time').length,
  gross: T.length ? +(T.reduce((s, x) => s + x.gross, 0) / T.length).toFixed(4) : 0 });
export const passesD = (st, sd) => st.n >= SELECT.n && st.net > 0 && st.monthT >= SELECT.t && (sd.sells.n < SELECT.sells || sd.sells.net >= 0);

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('nas100-ny-open-recent/study.mjs')) { const [, , stage, dir] = process.argv;
  if (stage === 'discover') { const [a, b] = PERIODS.D, m5 = load(dir, b), { days: D, skipped } = days(m5, U(2023, 11, 20), b), cells = [];
    for (const c of CELLS) { const T = run(D, c, a, b), P = run(D, c, a, b, 1, true), st = stats(T, a, b), sd = sideStats(T), pst = stats(P, a, b), psd = sideStats(P);
      cells.push({ cell: c, D: st, Dside: sd, Dmix: mix(T), chosen: passesD(st, sd), placeboD: pst, placeboDside: psd, placeboChosen: passesD(pst, psd) }); }
    const out = { built: '2026-12-05', daysD: D.filter((x) => x.T0 >= a).length, skippedDays: skipped, chosen: cells.filter((x) => x.chosen).map((x) => x.cell),
      placeboChosen: cells.filter((x) => x.placeboChosen).map((x) => x.cell), cells };
    fs.writeFileSync(path.join(HERE, 'chosen.json'), JSON.stringify(out, null, 1) + '\n');
    for (const x of cells) console.log(x.cell, JSON.stringify({ n: x.D.n, net: x.D.net, t: x.D.monthT, side: x.Dside, mix: x.Dmix, chosen: x.chosen, plc: { net: x.placeboD.net, t: x.placeboD.monthT, ch: x.placeboChosen } }));
    console.log('chosen', out.chosen, 'placebo chosen', out.placeboChosen); }
  if (stage === 'confirm') { const ch = JSON.parse(fs.readFileSync(path.join(HERE, 'chosen.json'))), m5 = load(dir), last = m5[m5.length - 1].t;
    const { days: D, skipped } = days(m5, U(2019, 11, 20), last + 1), [ca] = PERIODS.C, cb = last + 1, [da, db] = PERIODS.D, [ba, bb] = PERIODS.before;
    const cells = CELLS.map((c) => { const prev = ch.cells.find((x) => x.cell === c), TC = run(D, c, ca, cb), TD = run(D, c, da, db), TB = run(D, c, ba, bb), PC = run(D, c, ca, cb, 1, true);
      const Dst = stats(TD, da, db); if (Dst.n !== prev.D.n || Dst.net !== prev.D.net) throw new Error('D differs from discover for ' + c);
      return { cell: c, chosen: prev.chosen, D: Dst, Dside: sideStats(TD), Dmix: mix(TD), C: stats(TC, ca, cb), Cside: sideStats(TC), Cmix: mix(TC), Cx2: stats(run(D, c, ca, cb, 2), ca, cb),
        placeboD: prev.placeboD, placeboC: stats(PC, ca, cb), before: stats(TB, ba, bb), beforeSide: sideStats(TB), beforeMix: mix(TB) }; });
    const J = cells.filter((x) => x.chosen), ord = [...J].sort((a, b) => pOne(a.C.monthT) - pOne(b.C.monthT));
    ord.forEach((r, i) => { r.holm = Math.min(1, Math.max(...ord.slice(0, i + 1).map((q, j) => pOne(q.C.monthT) * (ord.length - j)))); });
    for (const r of J) { r.tests = { T1: r.C.net > 0 && r.C.monthT >= 2 && r.holm < 0.05, T2: r.Cx2.net > 0, T3: r.Cside.sells.n >= 10 && r.Cside.sells.net >= 0 };
      r.verdict = r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'HOLDS' : 'FAILS'; }
    const res = { study: 'nas100-ny-open-recent', built: '2026-12-05', candlesTo: new Date(last * 1000).toISOString(), skippedDays: skipped, chosen: ch.chosen, placeboChosen: ch.placeboChosen,
      holds: J.filter((x) => x.verdict === 'HOLDS').map((x) => x.cell), verdict: J.some((x) => x.verdict === 'HOLDS') ? 'PASS' : 'FAIL', cells };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
    for (const x of cells) console.log(x.cell, JSON.stringify({ chosen: x.chosen, D: [x.D.n, x.D.net, x.D.monthT], C: [x.C.n, x.C.net, x.C.monthT, x.C.years], Cside: x.Cside, Cx2: x.Cx2.net, Cmix: x.Cmix,
      plcC: [x.placeboC.net, x.placeboC.monthT], before: [x.before.n, x.before.net, x.before.monthT], bside: x.beforeSide, holm: x.holm, tests: x.tests, v: x.verdict }));
    console.log('verdict', res.verdict, res.holds); }
}
