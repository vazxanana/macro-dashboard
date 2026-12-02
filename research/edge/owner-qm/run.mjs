// Edge research · owner-qm: the owner's structure reading as one rule (PREREGISTRATION.md). Paper research only.
//   EDGE_DATA=<5-minute cache> node run.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MARKETS = ['xau', 'nas100', 'usdjpy', 'usdcad'], CHAINS = [['4h', '1h'], ['1h', '15m']];
export const FIX = { hp: 3, lp: 2, wait: 48, hold: 240, back: 40, nqCost: 2.7e-5, from: Date.UTC(2025, 0, 1) / 1000, warm: '2024-09-01' };
export const costOf = (mk, px) => (mk === 'nas100' ? FIX.nqCost * px : K.COSTS[mk]);

// swings P a side: known only once P later candles have closed
export function pivots(b, P) {
  const hi = [], lo = [];
  for (let i = P; i < b.length - P; i++) { let h = 1, l = 1;
    for (let k = 1; k <= P; k++) { if (b[i - k].h > b[i].h || b[i + k].h >= b[i].h) h = 0; if (b[i - k].l < b[i].l || b[i + k].l <= b[i].l) l = 0; }
    if (h) hi.push({ i, p: b[i].h }); if (l) lo.push({ i, p: b[i].l }); }
  return { hi, lo };
}
// the move of a timeframe: BO with the trend, a turn (ChoCh) only on a close beyond the protected level
export function major(b, P = FIX.hp) {
  const { hi, lo } = pivots(b, P), ev = []; let dir = 0, prot = null, lh = null, ll = null, hp = 0, lp = 0;
  const ext = (a, z, up) => { let v = up ? -Infinity : Infinity; for (let j = Math.max(0, a); j <= z; j++) v = up ? Math.max(v, b[j].h) : Math.min(v, b[j].l); return v; };
  for (let i = 0; i < b.length; i++) {
    while (hp < hi.length && hi[hp].i + P <= i) lh = hi[hp++]; while (lp < lo.length && lo[lp].i + P <= i) ll = lo[lp++];
    const c = b[i].c;
    if (dir >= 0 && lh && c > lh.p) { prot = ext(lh.i, i, false); dir = 1; ev.push({ t: b[i].e, dir, kind: 'BO', prot }); lh = null; continue; }
    if (dir <= 0 && ll && c < ll.p) { prot = ext(ll.i, i, true); dir = -1; ev.push({ t: b[i].e, dir, kind: 'BO', prot }); ll = null; continue; }
    if (dir > 0 && prot != null && c < prot) { prot = ext(i - 60, i, true); dir = -1; ev.push({ t: b[i].e, dir, kind: 'ChoCh', prot }); ll = null; continue; }
    if (dir < 0 && prot != null && c > prot) { prot = ext(i - 60, i, false); dir = 1; ev.push({ t: b[i].e, dir, kind: 'ChoCh', prot }); lh = null; }
  }
  return ev;
}
// every setup of one chain: the pullback of the move above, its head, the ChoCh and the QM (closed candles only)
export function setups(H, L, P = FIX.lp) {
  const EV = major(H), { hi, lo } = pivots(L, P), out = [], fired = new Set(); let ei = -1, dir = 0, ext = null, head = null;
  for (let i = 0; i < L.length; i++) {
    const t = L[i].e; let ch = false; while (ei + 1 < EV.length && EV[ei + 1].t <= t) { ei++; ch = true; }
    if (ei < 0) continue;
    if (ch && (EV[ei].dir !== dir || !ext)) { dir = EV[ei].dir; ext = { i, p: dir > 0 ? L[i].h : L[i].l }; head = null; continue; }
    const up = dir > 0, b = L[i];
    if (up ? b.h > ext.p : b.l < ext.p) { ext = { i, p: up ? b.h : b.l }; head = null; continue; }
    if (!head || (up ? b.l < head.p : b.h > head.p)) head = { i, p: up ? b.l : b.h };
    if (i <= head.i || fired.has(head.i)) continue;
    const opp = (up ? hi : lo).filter((s) => s.i > ext.i && s.i < head.i && s.i + P <= i), same = (up ? lo : hi).filter((s) => s.i > ext.i && s.i < head.i && (up ? s.p > head.p : s.p < head.p));
    const lv = opp[opp.length - 1], qm = same[same.length - 1]; if (!lv || !qm) continue;
    if (!(up ? b.c > lv.p : b.c < lv.p)) continue; fired.add(head.i);
    out.push({ t, side: dir, ext: ext.p, head: head.p, lvl: lv.p, qm: qm.p, close: b.c, sec: L[i].e - L[i].t });
  }
  return out;
}
// walk a position on 5-minute candles from index j0 (the candle after the fill): stop first, a gap fills at the open
function walk(F, j0, s, entry, stop, tp, until) {
  for (let j = j0; j < F.length; j++) { const f = F[j];
    if (f.t >= until) return { x: f.o, t: f.t, why: 'time' };
    if (s > 0 ? f.o <= stop : f.o >= stop) return { x: f.o, t: f.t, why: 'stop' };
    if (s > 0 ? f.l <= stop : f.h >= stop) return { x: stop, t: f.t, why: 'stop' };
    if (s > 0 ? f.h >= tp : f.l <= tp) return { x: tp, t: f.t, why: 'target' }; }
  return null;
}
const idxAt = (F, t) => { let a = 0, z = F.length; while (a < z) { const m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; };
// one setup, one entry: null = no trade
export function trade(S, F, mk, entry, m5piv) {
  const s = S.side, cost = costOf(mk, S.qm), stop = S.head - s * cost, tp = S.ext, j0 = idxAt(F, S.t), end = S.t + FIX.wait * S.sec, until0 = (t) => t + FIX.hold * S.sec;
  const mk1 = (e, t, j) => { const r = Math.abs(e - stop); if (!(r >= 2 * cost) || (s > 0 ? e >= tp : e <= tp) || (s > 0 ? e <= stop : e >= stop)) return null; const w = walk(F, j, s, e, stop, tp, until0(t)); if (!w) return null; const g = ((w.x - e) * s) / r; return { t, tx: w.t, g, R: g - cost / r, why: w.why, rr: Math.abs(tp - e) / r }; };
  if (entry === 'M') return mk1(S.close, S.t, j0);
  let inZone = -1;
  for (let j = j0; j < F.length && F[j].t < end; j++) { const f = F[j];
    const hitQ = s > 0 ? f.l <= S.qm : f.h >= S.qm, hitS = s > 0 ? f.l <= stop : f.h >= stop;
    if (entry === 'L') {
      if (hitQ) { const r = Math.abs(S.qm - stop); if (!(r >= 2 * cost)) return null; if (hitS) return { t: f.t, tx: f.t, g: -1, R: -1 - cost / r, why: 'stop', rr: Math.abs(tp - S.qm) / r }; return mk1(S.qm, f.t, j + 1); }
      if (hitS || (s > 0 ? f.h >= tp : f.l <= tp)) return null; continue; }
    // C: a 5-minute ChoCh that closes inside the zone
    if (hitS) return null; if (inZone < 0) { if (!hitQ) { if (s > 0 ? f.h >= tp : f.l <= tp) return null; continue; } inZone = j; }
    let x = inZone; for (let k = inZone; k <= j; k++) if (s > 0 ? F[k].l < F[x].l : F[k].h > F[x].h) x = k;
    if (j <= x) continue; const inside = s > 0 ? f.c <= S.qm && f.c > stop : f.c >= S.qm && f.c < stop; if (!inside) continue;
    let lv = null; for (let k = x - 1; k >= Math.max(FIX.lp, inZone - FIX.back); k--) { if (k + FIX.lp > j) continue; if (s > 0 ? m5piv.h[k] : m5piv.l[k]) { lv = s > 0 ? F[k].h : F[k].l; break; } }
    if (lv == null || !(s > 0 ? f.c > lv : f.c < lv)) continue;
    return mk1(f.c, f.e, j + 1);
  }
  return null;
}
export function stream(Ss, F, mk, entry, m5piv) { const out = []; let free = 0; for (const S of Ss) { if (S.t < FIX.from || S.t < free) continue; const r = trade(S, F, mk, entry, m5piv); free = r ? r.tx : S.t + FIX.wait * S.sec; if (r) out.push(r); } return out; }
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null), r4 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4), yr = (x) => new Date(x.t * 1000).getUTCFullYear();
export function monthT(rows) { const m = new Map(); for (const x of rows) { const k = new Date(x.t * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x.R); } const v = [...m.values()]; if (v.length < 3) return { t: null, by: m }; const a = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - a) ** 2, 0) / (v.length - 1)); return { t: sd > 0 ? a / (sd / Math.sqrt(v.length)) : null, by: m }; }
export function statsOf(rows) { const mt = monthT(rows), y25 = rows.filter((x) => yr(x) === 2025), y26 = rows.filter((x) => yr(x) === 2026).sort((a, b) => a.t - b.t); let eq = 0, pk = 0, dd = 0; for (const x of y26) { eq += x.R; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); } const m26 = monthT(y26).by, p2 = mt.t == null ? null : K.pFromT(mt.t, mt.by.size - 1), p = p2 == null ? 1 : mt.t > 0 ? p2 / 2 : 1 - p2 / 2;
  return { n: rows.length, win: rows.length ? r4(rows.filter((x) => x.R > 0).length / rows.length) : null, gross: r4(mean(rows.map((x) => x.g))), mean: r4(mean(rows.map((x) => x.R))), rr: r4(mean(rows.map((x) => x.rr))), monthT: r4(mt.t), p: Math.min(1, p), y25: { n: y25.length, mean: r4(mean(y25.map((x) => x.R))) }, y26: { n: y26.length, mean: r4(mean(y26.map((x) => x.R))), total: r4(eq), losing: [...m26.values()].filter((v) => v < 0).length, months: m26.size, dd: r4(dd) } }; }
export function welch(a, b) { if (a.length < 2 || b.length < 2) return null; const ma = mean(a), mb = mean(b), va = a.reduce((s, x) => s + (x - ma) ** 2, 0) / (a.length - 1), vb = b.reduce((s, x) => s + (x - mb) ** 2, 0) / (b.length - 1), se = Math.sqrt(va / a.length + vb / b.length); return se > 0 ? (ma - mb) / se : null; }
const sg = (v) => (v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cells = [], pool = {}, fills = {}; let through = 0;
  for (const mk of MARKETS) {
    const F = K.load(mk, '5m', { from: FIX.warm }); through = Math.max(through, F[F.length - 1].t);
    const pv = pivots(F, FIX.lp), m5piv = { h: new Uint8Array(F.length), l: new Uint8Array(F.length) }; pv.hi.forEach((s) => { m5piv.h[s.i] = 1; }); pv.lo.forEach((s) => { m5piv.l[s.i] = 1; });
    for (const [h, l] of CHAINS) { const Ss = setups(K.resample(F, K.TF[h]), K.resample(F, K.TF[l])), inWin = Ss.filter((s) => s.t >= FIX.from).length;
      for (const e of (h === '4h' ? ['L', 'C', 'M'] : ['L', 'M'])) { const rows = stream(Ss, F, mk, e, m5piv), key = `${h}>${l} ${e}`; cells.push({ mk, stream: key, setups: inWin, ...statsOf(rows) }); (pool[key] ||= []).push(...rows); (fills[key] ||= { s: 0, n: 0 }); fills[key].s += inWin; fills[key].n += rows.length; } }
    console.error(mk, 'done');
  }
  for (const [key, rows] of Object.entries(pool)) cells.push({ mk: 'all', stream: key, setups: fills[key].s, ...statsOf(rows) });
  const hp = K.holm(cells.map((c) => c.p)); cells.forEach((c, i) => { c.holm = r4(hp[i]); c.holds = c.n >= 100 && c.y25.mean > 0 && c.y26.mean > 0 && c.monthT != null && c.monthT >= 2 && hp[i] < 0.05; c.p = r4(c.p); });
  const lm = CHAINS.map(([h, l]) => { const a = pool[`${h}>${l} L`], b = pool[`${h}>${l} M`]; return { chain: `${h}>${l}`, welch: r4(welch(a.map((x) => x.R), b.map((x) => x.R))) }; });
  const held = cells.filter((c) => c.holds).length, out = { study: 'owner-qm', built: new Date().toISOString().slice(0, 10), window: ['2025-01-01', new Date(through * 1000).toISOString().slice(0, 10)], fixed: FIX, tests: cells.length, held, limitVsMarket: lm, cells };
  const P = (k) => cells.find((c) => c.mk === 'all' && c.stream === k);
  out.verdict = `${held ? 'PASS' : 'FAIL'}: ${held} of ${cells.length} streams hold. Pooled, R a trade after costs: ` + Object.keys(pool).map((k) => `${k} ${sg(P(k).mean)} (n ${P(k).n}, month t ${P(k).monthT ?? 'n/a'})`).join('; ') + '.';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out));
  const row = (c) => `| ${c.mk} | ${c.stream} | ${c.setups} | ${c.n} | ${c.win == null ? 'n/a' : (c.win * 100).toFixed(0) + ' %'} | ${c.rr ?? 'n/a'} | ${sg(c.gross)} | ${sg(c.mean)} | ${c.monthT ?? 'n/a'} | ${sg(c.y25.mean)} (${c.y25.n}) | ${sg(c.y26.mean)} (${c.y26.n}) | ${sg(c.y26.total)} | ${c.y26.losing} of ${c.y26.months} | ${c.y26.dd} | ${c.holm} | ${c.holds ? 'holds' : ''} |`;
  const meaning = fs.existsSync(path.join(HERE, 'MEANING.md')) ? fs.readFileSync(path.join(HERE, 'MEANING.md'), 'utf8').trim().split('\n') : ['(to be written)'];
  fs.writeFileSync(path.join(HERE, 'RESULT.md'), ["# The owner's structure reading as a rule: pullback, ChoCh, entry at the QM (result)", '', `**Verdict: ${out.verdict}**`, '', `Run ${out.built} as pre-registered (\`PREREGISTRATION.md\`, committed alone first). Paper research only: nothing live changed, no rule is proposed. One mechanical reading of a discretionary method: it does not judge the owner's own choice of setups.`, `Entries ${out.window[0]} to ${out.window[1]}. L = limit at the QM, C = a 5-minute ChoCh closing inside the zone, M = market at the ChoCh close (control).`, '',
    '| Market | Stream | Setups | Trades | Won | Planned R:R | Before costs | After costs | Month t | 2025 (n) | 2026 (n) | 2026 total R | 2026 losing months | 2026 worst DD (R) | Holm p | |', '|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|---:|---|---:|---:|---|',
    ...cells.filter((c) => c.mk === 'all').map(row), ...cells.filter((c) => c.mk !== 'all').map(row), '', `Limit at the QM against market at the ChoCh (Welch t on R after costs): ${lm.map((x) => `${x.chain} ${x.welch ?? 'n/a'}`).join(', ')}.`, '', '## What it means', '', ...meaning, ''].join('\n'));
  console.log(out.verdict);
}
