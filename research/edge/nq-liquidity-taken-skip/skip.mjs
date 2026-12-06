// nq-liquidity-taken-skip: skip a Nasdaq trade when the day's liquidity on its side is already taken (PREREGISTRATION.md,
// committed alone first). Paper research only. Named skip.mjs (not study.mjs): the Nasdaq module copy made by
// systems-book-sizing/lists.mjs runs its own main for any process whose script ends in "study.mjs".
//   TMPDIR=<scratch> node --max-old-space-size=6000 skip.mjs <edge-data dir>      -> result.json
//   (SKIP_CACHE=<file> reuses / writes the ONQ and NQ2 lists)
import fs from 'node:fs'; import path from 'node:path';
import * as K from '../_lib/edgekit.mjs';
import { load as loadN } from '../nas100-recent-search/search.mjs';
import { events, trade } from '../liquidity-target-recent/study.mjs';
import { holm } from '../gold-qm-recent/study.mjs';
import { pOne } from '../gold-robust-search/search.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000, DAY = 86400, A7 = 7 * 3600;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], B: [U(2020), U(2024)] };
export const BAR = { t: 2, p: 0.05, minSkipped: 20 };
const idxAt = (F, t) => { let a = 0, z = F.length; while (a < z) { const m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; };

// the liquidity state at time ts from 5-minute candles closed by ts: { up: [taken...], dn: [taken...] } over the levels that exist
export function liqState(F, days, dayE, ts) {
  let a = 0, z = dayE.length; while (a < z) { const m = (a + z) >> 1; if (dayE[m] <= ts) a = m + 1; else z = m; } const k = a;
  if (k < 1 || k >= days.length) return null;
  const prev = days[k - 1], j0 = idxAt(F, ts), jd = idxAt(F, dayE[k - 1]), d0 = Math.floor(dayE[k] / DAY) * DAY;
  let dh = -Infinity, dl = Infinity; for (let j = jd; j < j0; j++) { if (F[j].h > dh) dh = F[j].h; if (F[j].l < dl) dl = F[j].l; }
  const up = [dh > prev.h], dn = [dl < prev.l];
  if (ts >= d0 + A7) { const ja = idxAt(F, d0), j7 = idxAt(F, d0 + A7);
    if (j7 - ja >= 12) { let ah = -Infinity, al = Infinity, sh = -Infinity, sl = Infinity;
      for (let j = ja; j < j7; j++) { if (F[j].h > ah) ah = F[j].h; if (F[j].l < al) al = F[j].l; }
      for (let j = j7; j < j0; j++) { if (F[j].h > sh) sh = F[j].h; if (F[j].l < sl) sl = F[j].l; }
      up.push(sh > ah); dn.push(sl < al); } }
  return { up, dn };
}
// skip flags of one trade: V1 every level on its side taken, V2 any; P1 / P2 the same on the other side (placebo)
export function flags(st, side) { const mine = side > 0 ? st.up : st.dn, other = side > 0 ? st.dn : st.up;
  return { V1: mine.every(Boolean), V2: mine.some(Boolean), P1: other.every(Boolean), P2: other.some(Boolean) }; }

// ─── measures
const mean = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null), r4 = (x) => (x == null || !Number.isFinite(x) ? x : +x.toFixed(4));
const sd = (v) => { const m = mean(v); return v.length > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)) : 0; };
export const welch = (x, y) => { if (x.length < 2 || y.length < 2) return null; const se = Math.sqrt(sd(x) ** 2 / x.length + sd(y) ** 2 / y.length); return se > 0 ? (mean(x) - mean(y)) / se : null; };
const ym = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
function monthT(T, [a, b], key) { const m = new Map(); for (const x of T) m.set(ym(x.ts), (m.get(ym(x.ts)) || 0) + x[key]); const v = [];
  for (let k = ym(a); k <= ym(b - 1); k++) v.push(m.get(k) || 0); const s = sd(v); return s > 0 ? +(mean(v) / (s / Math.sqrt(v.length))).toFixed(2) : null; }
function dd(T, key) { let eq = 0, pk = 0, d = 0; for (const x of [...T].sort((p, q) => p.exitT - q.exitT)) { eq += x[key]; pk = Math.max(pk, eq); d = Math.max(d, pk - eq); } return +d.toFixed(2); }
const grp = (T, P, key) => { const v = T.map((x) => x[key]), side = (s) => { const u = T.filter((x) => x.side === s).map((x) => x[key]); return { n: u.length, net: r4(mean(u)) }; };
  return { n: T.length, net: r4(mean(v)), total: +v.reduce((s, x) => s + x, 0).toFixed(2), buys: side(1), sells: side(-1) }; };
export function cell(L, flag, P, key = 'net') {
  const T = L.filter((x) => x.ts >= P[0] && x.ts < P[1]), kept = T.filter((x) => !x.f[flag]), skip = T.filter((x) => x.f[flag]);
  const wt = welch(kept.map((x) => x[key]), skip.map((x) => x[key]));
  return { all: { ...grp(T, P, key), monthT: monthT(T, P, key), maxDD: dd(T, key) }, kept: { ...grp(kept, P, key), monthT: monthT(kept, P, key), maxDD: dd(kept, key) },
    skipped: grp(skip, P, key), shareSkipped: T.length ? +(skip.length / T.length).toFixed(3) : null, welchT: wt == null ? null : +wt.toFixed(2),
    ddChange: +(dd(kept, key) - dd(T, key)).toFixed(2), totalChange: +(kept.reduce((s, x) => s + x[key], 0) - T.reduce((s, x) => s + x[key], 0)).toFixed(2) };
}

// ─── main
if (process.argv[1]?.endsWith('nq-liquidity-taken-skip/skip.mjs')) {
  const dir = process.argv[2], cacheF = process.env.SKIP_CACHE; let NL;
  if (cacheF && fs.existsSync(cacheF)) NL = JSON.parse(fs.readFileSync(cacheF, 'utf8'));
  else { const { nasLists } = await import('../systems-book-sizing/lists.mjs'); const n = await nasLists(dir); NL = { lists: n.lists, last: n.last }; if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(NL)); }
  // gate: the lists reproduce systems-book-sizing's n and totals on D and C
  const ref = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'systems-book-sizing', 'result.json'), 'utf8')).gate, gate = {};
  for (const s of ['ONQ', 'NQ2']) { gate[s] = {}; for (const p of ['D', 'C']) { const T = NL.lists[s].filter((t) => t.ts >= PERIODS[p][0] && t.ts < U(2027) && t.ts < PERIODS[p][1]), tot = T.reduce((a, t) => a + t.net, 0);
    gate[s][p] = { n: T.length, total: +tot.toFixed(3), refN: ref[s][p].n, refTotal: ref[s][p].total, ok: T.length === ref[s][p].n && Math.abs(tot - ref[s][p].total) <= 0.05 }; } }
  console.error('gate', JSON.stringify(gate));
  if (Object.values(gate).some((g) => !g.D.ok || !g.C.ok)) { fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify({ stopped: 'gate', gate }, null, 1) + '\n'); console.log('gate failed'); process.exit(1); }

  const F = loadN(dir).filter((b) => b.t >= U(2019, 9)), last = F.at(-1).t + 300, days = K.dailyNY(F), dayE = days.map((d) => d.e);
  // EV: liquidity-target-recent's NAS100 events, market at the CHoCH close, 2R target, one position at a time over every event
  const { ev } = events(F, 'nas100'), EV = [], evNo = {}; let free = 0;
  for (const x of ev) { if (x.T < U(2020) || x.T < free) continue; const r = trade(F, x, 'M', '2R', 'nas100');
    if (r.none) { evNo[r.none] = (evNo[r.none] || 0) + 1; if (r.free) free = r.free; continue; } free = r.tx;
    EV.push({ ts: r.ts, exitT: r.tx, side: r.side, net: r.net, net2: r.net2, group: x.group }); }
  const lists = { ONQ: NL.lists.ONQ.filter((t) => t.ts >= U(2020)), NQ2: NL.lists.NQ2.filter((t) => t.ts >= U(2020)), EV };
  const noState = {};
  for (const [s, L] of Object.entries(lists)) for (const x of L) { const st = liqState(F, days, dayE, x.ts); if (!st) noState[s] = (noState[s] || 0) + 1; x.f = st ? flags(st, x.side) : { V1: false, V2: false, P1: false, P2: false }; x.nLv = st ? st.up.length : 0; }
  // check: on EV, V1 should match that study's AWAY group closely
  const evCheck = { AWAY: EV.filter((x) => x.group === 'AWAY').length, AWAYandV1: EV.filter((x) => x.group === 'AWAY' && x.f.V1).length, LIQandV1: EV.filter((x) => x.group === 'LIQ' && x.f.V1).length };

  const res = { study: 'nq-liquidity-taken-skip', built: '2026-12-05', through: new Date((last - 300) * 1000).toISOString().slice(0, 10), gate, evNoTrade: evNo, evCheck, noState, cells: [] };
  for (const [s, L] of Object.entries(lists)) for (const v of ['V1', 'V2', 'P1', 'P2']) { const c = { list: s, variant: v };
    for (const [p, [a, b]] of Object.entries(PERIODS)) { const P = [a, Math.min(b, last)]; c[p] = cell(L, v, P, 'net'); c[p].x2 = cell(L, v, P, 'net2'); }
    res.cells.push(c); }
  // Holm over the twelve judged tests (3 lists x V1 / V2, on C and on B)
  const tests = []; for (const c of res.cells.filter((c) => c.variant[0] === 'V')) for (const p of ['C', 'B']) tests.push({ c, p, pv: pOne(c[p].welchT) });
  const hp = holm(tests.map((x) => x.pv)); tests.forEach((x, i) => { x.c[x.p].p = +x.pv.toFixed(4); x.c[x.p].holm = +hp[i].toFixed(4); });
  for (const c of res.cells.filter((c) => c.variant[0] === 'V')) {
    const ok = (p) => { const q = c[p]; return q.kept.net > q.skipped.net && q.welchT != null && q.welchT >= BAR.t && q.holm < BAR.p && q.skipped.n >= BAR.minSkipped && q.x2.kept.net > q.x2.skipped.net; };
    c.why = { C: ok('C'), B: ok('B'), D: c.D.kept.net != null && c.D.kept.net >= 0 }; c.holds = c.why.C && c.why.B && c.why.D; }
  res.held = res.cells.filter((c) => c.holds).map((c) => `${c.list} ${c.variant}`);
  res.verdict = res.cells.some((c) => c.holds && c.list !== 'EV') ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(res.verdict, 'held', res.held, 'evCheck', JSON.stringify(evCheck), 'noState', JSON.stringify(noState), 'evNo', JSON.stringify(evNo));
  for (const c of res.cells) console.log(c.list.padEnd(4), c.variant, ...['D', 'C', 'B'].map((p) => { const q = c[p];
    return `| ${p} all ${q.all.n} ${q.all.net} | kept ${q.kept.n} ${q.kept.net} (mt ${q.kept.monthT}) skip ${q.skipped.n} ${q.skipped.net} sh ${q.shareSkipped} wt ${q.welchT}${q.holm != null ? ' h' + q.holm : ''} dd ${q.all.maxDD}->${q.kept.maxDD} x2 ${q.x2.kept.net}/${q.x2.skipped.net}`; }), c.holds ?? '');
}
