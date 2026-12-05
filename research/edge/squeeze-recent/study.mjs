// squeeze-recent: a quiet candle (D1 NR4, H4 NR7, H1 Bollinger squeeze), then the break of its box, on gold and the Nasdaq 100,
// chosen on 2024-01 to 2025-06 (D), judged on 2025-07 to the end (C). PREREGISTRATION.md (committed alone first) fixes everything.
//   node study.mjs discover <cache dir> <extra gold file>   -> chosen.json (reads candles before 2025-07-05 only; fills before 2025-07-01)
//   node study.mjs confirm  <cache dir> <extra gold file>   -> result.json (every cell on D, C, 2020-2023; the tests on C)
// <cache dir> holds xau/5m-<year>.json.gz and nas100/5m-<year>.json.gz ([t, o, h, l, c] rows). Research only: nothing live reads it.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { clean } from '../gold-robust-search/search.mjs';
import { FIN, nights } from '../../../council/fills.mjs';
import { pFromT, holm } from '../_lib/edgekit.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const MARKETS = ['xau', 'nas100'];
export const TRIGGERS = ['d1nr4', 'h4nr7', 'h1sq'];
export const RRS = [1, 2];
export const BAR_D = { n: 50, net: 0, t: 2.0 };
const M5 = 300, H = 3600, DAY = 86400, MAX_COST_R = 0.25;
const costOf = (mk, px) => mk === 'xau' ? 0.30 : 2.7e-5 * px;            // a round trip, in price
const finOf = (mk, px) => mk === 'xau' ? FIN.xau.long * px : 0.62;       // a buy's financing a rollover, in price

export function load(dir, mk, toT = Infinity, extra = null) { let m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t < toT) m5.push({ t, o, h, l, c }); }
  if (extra) m5 = JSON.parse(zlib.gunzipSync(fs.readFileSync(extra))).filter((b) => b.t < toT).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c })).concat(m5);
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }

// candles of a key function, with their M5 index span; counted when they hold at least min M5 candles
function agg(m5, keyOf, endOf, min) { const out = []; let cur = null;
  for (let i = 0; i < m5.length; i++) { const b = m5[i], k = keyOf(b.t);
    if (!cur || cur.k !== k) { if (cur) out.push(cur); cur = { k, i0: i, i1: i + 1, o: b.o, h: b.h, l: b.l, c: b.c, n: 1, end: endOf(k) }; }
    else { cur.i1 = i + 1; cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; cur.n++; } }
  if (cur) out.push(cur); return out.filter((x) => x.n >= min); }
const dayKey = (t) => { let k = Math.floor((t + 2 * H) / DAY); const w = new Date(k * DAY * 1000).getUTCDay(); if (w === 0) k += 1; if (w === 6) k += 2; return k; };
export function frames(m5) {
  return { d1: agg(m5, dayKey, (k) => k * DAY - 2 * H + DAY, 150), h4: agg(m5, (t) => Math.floor((t + 2 * H) / (4 * H)), (k) => k * 4 * H - 2 * H + 4 * H, 24),
    h1: agg(m5, (t) => Math.floor(t / H), (k) => k * H + H, 6) }; }
const firstAt = (m5, t) => { let lo = 0, hi = m5.length; while (lo < hi) { const m = (lo + hi) >> 1; if (m5[m].t < t) lo = m + 1; else hi = m; } return lo; };

// signals: { at (first M5 index of the order window), until (exclusive), hi, lo, capKind, cap (D1: last M5 index of the exit day) }
export function signals(m5, F, trig) { const S = [];
  if (trig === 'd1nr4') { const D = F.d1;
    for (let k = 3; k + 1 < D.length; k++) { const r = D[k].h - D[k].l; if (!(r < D[k - 1].h - D[k - 1].l && r < D[k - 2].h - D[k - 2].l && r < D[k - 3].h - D[k - 3].l)) continue;
      S.push({ t: D[k].end, at: D[k + 1].i0, until: D[k + 1].i1, hi: D[k].h, lo: D[k].l, cap: k + 2 < D.length ? D[k + 2].i1 - 1 : -1 }); } }
  if (trig === 'h4nr7') { const C = F.h4;
    for (let k = 6; k < C.length; k++) { const r = C[k].h - C[k].l; let ok = true; for (let j = 1; j <= 6; j++) if (!(r < C[k - j].h - C[k - j].l)) { ok = false; break; }
      if (ok) S.push({ t: C[k].end, at: firstAt(m5, C[k].end), until: firstAt(m5, C[k].end + 8 * H), hi: C[k].h, lo: C[k].l, capSec: 24 * H }); } }
  if (trig === 'h1sq') { const C = F.h1, w = new Array(C.length).fill(NaN);
    for (let k = 19; k < C.length; k++) { let s = 0; for (let j = k - 19; j <= k; j++) s += C[j].c; const mu = s / 20; let v = 0; for (let j = k - 19; j <= k; j++) v += (C[j].c - mu) ** 2;
      w[k] = 4 * Math.sqrt(v / 20) / mu; }   // population sd, the usual Bollinger band
    for (let k = 19 + 119; k < C.length; k++) { let mn = Infinity; for (let j = k - 119; j < k; j++) mn = Math.min(mn, w[j]); if (!(w[k] <= mn)) continue;
      let hi = -Infinity, lo = Infinity; for (let j = k - 5; j <= k; j++) { hi = Math.max(hi, C[j].h); lo = Math.min(lo, C[j].l); }
      S.push({ t: C[k].end, at: firstAt(m5, C[k].end), until: firstAt(m5, C[k].end + 6 * H), hi, lo, capSec: 12 * H }); } }
  return S; }

// the daily trend at each M5 index: +1 when the previous counted day's close is above the average of the last 50 counted closes, -1 below
export function trendOf(m5, F) { const D = F.d1, tr = new Int8Array(m5.length);
  for (let k = 50; k < D.length; k++) { let s = 0; for (let j = k - 50; j < k; j++) s += D[j].c; const mu = s / 50, v = D[k - 1].c > mu ? 1 : D[k - 1].c < mu ? -1 : 0;
    const a = D[k].i0, b = k + 1 < D.length ? D[k + 1].i0 : m5.length; for (let i = a; i < b; i++) tr[i] = v; }
  return tr; }

// the trades of one cell. flip = the side-flipped twin; trend = only the side with the daily trend is ordered
export function run(m5, S, mk, rr, { flip = false, trend = null, from = -Infinity, to = Infinity } = {}) { const out = []; let busy = 0;
  const lastT = m5[m5.length - 1].t;
  for (const s of S) { if (s.at < busy || s.at >= m5.length) continue; if (s.t < from - 3 * DAY || s.t >= to) continue;
    const box = s.hi - s.lo; if (!(box > 0) || costOf(mk, s.hi) > MAX_COST_R * box) continue;
    const allowUp = !trend || trend[s.at] > 0, allowDn = !trend || trend[s.at] < 0; if (!allowUp && !allowDn) continue;
    let done = false;
    for (let i = s.at; i < s.until && i < m5.length; i++) { const b = m5[i], up = allowUp && b.h >= s.hi, dn = allowDn && b.l <= s.lo; if (!up && !dn) continue;
      const brk = up && dn ? (Math.abs(b.o - s.hi) <= Math.abs(b.o - s.lo) ? 1 : -1) : up ? 1 : -1;   // the break's direction
      const e = brk > 0 ? Math.max(b.o, s.hi) : Math.min(b.o, s.lo), risk = brk > 0 ? e - s.lo : s.hi - e, side = flip ? -brk : brk;
      const st = e - side * risk, tg = e + side * rr * risk;
      let cap; if (s.cap !== undefined) cap = s.cap; else { const lim = b.t + s.capSec; cap = lim > lastT + M5 ? -1 : firstAt(m5, lim - M5 + 1) - 1; }
      if (cap < i) { busy = s.until; done = true; break; }   // no exit candle inside the data: dropped
      let x = null, j = i;
      if (side > 0 ? b.l <= st : b.h >= st) x = st;   // the fill candle can hit the stop, not the target
      if (x == null) for (j = i + 1; j <= cap; j++) { const c = m5[j];
        if (side > 0 ? c.o <= st : c.o >= st) { x = c.o; break; } if (side > 0 ? c.l <= st : c.h >= st) { x = st; break; }
        if (side > 0 ? c.o >= tg : c.o <= tg) { x = c.o; break; } if (side > 0 ? c.h >= tg : c.l <= tg) { x = tg; break; }
        if (j === cap) { x = c.c; break; } }
      if (x == null) { j = cap; x = m5[cap].c; }
      const gross = side * (x - e) / risk, cost = costOf(mk, e) / risk, fin = side > 0 ? nights(b.t, m5[j].t + M5) * finOf(mk, e) / risk : 0;
      if (b.t >= from && b.t < to) out.push({ ts: b.t, side, gross, cost, fin, net: gross - cost - fin, net2: gross - 2 * cost - 2 * fin, exitT: m5[j].t });
      busy = Math.max(j + 1, s.until); done = true; break; }
    if (!done) busy = s.until; }
  return out; }

// mean, calendar-month t (every month of the period, an empty one 0), one-sided p, sides apart, at 1x and 2x cost
export function stats(T, from, to) { const n = T.length, mean = (k) => n ? T.reduce((s, x) => s + x[k], 0) / n : 0, m = new Map();
  for (const x of T) { const d = new Date(x.ts * 1000), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(k, (m.get(k) || 0) + x.net); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1)), t = sd > 0 ? mu / (sd / Math.sqrt(v.length)) : 0;
  const p2 = pFromT(t, v.length - 1), side = (sg) => { const S = T.filter((x) => x.side === sg); return { n: S.length, net: S.length ? +(S.reduce((s, x) => s + x.net, 0) / S.length).toFixed(4) : null }; };
  return { n, net: +mean('net').toFixed(4), gross: +mean('gross').toFixed(4), net2x: +mean('net2').toFixed(4), cost: +mean('cost').toFixed(4), fin: +mean('fin').toFixed(4),
    win: n ? +(T.filter((x) => x.net > 0).length / n).toFixed(3) : 0, total: +T.reduce((s, x) => s + x.net, 0).toFixed(2), months: v.length, monthT: +t.toFixed(3),
    p1: p2 == null ? 1 : +(t > 0 ? p2 / 2 : 1 - p2 / 2).toFixed(5), buys: side(1), sells: side(-1) }; }
export const passesD = (s) => s.n >= BAR_D.n && s.net > BAR_D.net && s.monthT >= BAR_D.t;
export const cellKey = (mk, trig, rr) => `${mk}|${trig}|${rr}R`;

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('squeeze-recent/study.mjs')) { const [, , stage, dir, extra] = process.argv;
  if (stage === 'discover') { const [a, b] = PERIODS.D, rows = [], chosen = {};
    for (const mk of MARKETS) { const m5 = load(dir, mk, b + 4 * DAY, mk === 'xau' ? extra : null), F = frames(m5);
      for (const trig of TRIGGERS) { const S = signals(m5, F, trig);
        for (const rr of RRS) { const D = stats(run(m5, S, mk, rr, { from: a, to: b }), a, b), P = stats(run(m5, S, mk, rr, { from: a, to: b, flip: true }), a, b);
          rows.push({ key: cellKey(mk, trig, rr), mk, trig, rr, D, passD: passesD(D), twinD: P, twinPassD: passesD(P) }); console.error(cellKey(mk, trig, rr), JSON.stringify(D)); } }
      const best = rows.filter((r) => r.mk === mk && r.passD).sort((x, y) => y.D.monthT - x.D.monthT)[0]; chosen[mk] = best ? best.key : null; }
    fs.writeFileSync(path.join(HERE, 'chosen.json'), JSON.stringify({ built: '2026-12-05', bar: BAR_D, chosen, passedD: rows.filter((r) => r.passD).length, twinsPassedD: rows.filter((r) => r.twinPassD).length, rows }, null, 1) + '\n');
    console.log('chosen', JSON.stringify(chosen)); }
  if (stage === 'confirm') { const ch = JSON.parse(fs.readFileSync(path.join(HERE, 'chosen.json'))), cells = [], ends = {};
    for (const mk of MARKETS) { const m5 = load(dir, mk, Infinity, mk === 'xau' ? extra : null), F = frames(m5), tr = trendOf(m5, F); ends[mk] = m5[m5.length - 1].t;
      const [ca] = PERIODS.C, cb = ends[mk] + 1;
      for (const trig of TRIGGERS) { const S = signals(m5, F, trig);
        for (const rr of RRS) { const key = cellKey(mk, trig, rr), o = { key, mk, trig, rr };
          for (const [nm, [a, b]] of [['D', PERIODS.D], ['C', [ca, cb]], ['before', PERIODS.before]]) { o[nm] = stats(run(m5, S, mk, rr, { from: a, to: b }), a, b); o['twin' + nm] = stats(run(m5, S, mk, rr, { from: a, to: b, flip: true }), a, b); }
          if (ch.chosen[mk] === key) { o.chosen = true; o.trendD = stats(run(m5, S, mk, rr, { from: PERIODS.D[0], to: PERIODS.D[1], trend: tr }), ...PERIODS.D); o.trendC = stats(run(m5, S, mk, rr, { from: ca, to: cb, trend: tr }), ca, cb); }
          cells.push(o); console.error(key, JSON.stringify(o.C)); } } }
    const J = cells.filter((c) => c.chosen), adj = holm(J.map((c) => c.C.p1));
    J.forEach((c, i) => { const s = c.C; c.holmP = +adj[i].toFixed(5);
      c.tests = { T1: s.net > 0 && adj[i] < 0.05, T2: s.net2x > 0, T3: [s.buys, s.sells].every((x) => x.n < 20 || x.net >= -0.10), T4: s.net > c.twinC.net };
      c.verdict = Object.values(c.tests).every(Boolean) ? 'PASS' : 'FAIL'; });
    const r = { built: '2026-12-05', candlesTo: ends, bar: ch.bar, chosen: ch.chosen, passedD: ch.passedD, twinsPassedD: ch.twinsPassedD, verdict: J.some((c) => c.verdict === 'PASS') ? 'PASS' : 'FAIL', cells };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify({ verdict: r.verdict, judged: J.map((c) => ({ key: c.key, C: c.C, twinC: c.twinC.net, holm: c.holmP, tests: c.tests, trendC: c.trendC })) }, null, 1)); }
}
