// nas100-systems-drawdown: levers that do not touch the entries, on the Nasdaq rules we run (PREREGISTRATION.md, committed alone first).
//   node study.mjs <candle cache dir>   (the research cache: <dir>/nas100/5m-<year>.json.gz)   -> result.json
// Entries are the engine's own (simulate / simulate4 / simulate7, copied entry loops checked against the engine with no lever).
import fs from 'node:fs'; import path from 'node:path';
import { simulate4, simulate7, build, prep, toArrays, atr, sma, sig, atrPct, ctxOk, snrArr, struct7, mapUp, zones } from '/workspace/macro-dashboard/research/edge/auto-researcher/engine.mjs';
import { load } from '/workspace/macro-dashboard/research/edge/nas100-recent-search/search.mjs';
import { orders as h1Orders } from '/workspace/macro-dashboard/research/edge/nq1-leads-exec/orders.mjs';
import { RULES as EG15 } from '/workspace/macro-dashboard/research/edge/nas100-eg15-exec/orders.mjs';
import { RULES as NLX } from '/workspace/macro-dashboard/research/edge/nas100-leads-exec/orders.mjs';
import { NQ1_LEADS, OBS_NEW, OBS_QM } from '/workspace/macro-dashboard/council/edge-desks-2.mjs';
import { NAS_LATE, F1_SKIP_HOURS } from '/workspace/macro-dashboard/council/live-obsidian.mjs';
import { releases } from '/workspace/macro-dashboard/research/edge/vb-news-days/run.mjs';
import { nights } from '/workspace/macro-dashboard/council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), ROOT = path.join(HERE, '..', '..', '..');
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const COST_REL = 2.7e-5, FIN_LONG = 0.62;
export const PERIODS = { before: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] };
export const LEVERS = {
  daily: [2, 3, 4], weekly: [4, 6, 8], cap: [1, 2, 3], stop: ['BE1', 'BE2', 'LK'], partial: [1, 1.5], time: [0.5, 0.75], news: [1], dow: [1], scale: [10, 20, 40] };
const g = (L) => ({ hours: null, dows: null, vol: 'none', volP: 0.5, trend: 'none', ...L.g });
export const RULESET = {
  N: [...NQ1_LEADS.filter((L) => L.id === 'l1' || L.id === 'l5').map((L) => ({ id: L.id, kind: 'h1', tf: '1h', g: { mk: 'nas100', ...L.g } }))],
  O: [{ id: 'f1', kind: 's4', ...EG15.find((L) => L.id === 'f1') }, { id: 'L8', kind: 's4', ...NLX.find((L) => L.id === 'L8') },
    { id: 'L9', kind: 's4', ...OBS_NEW.find((L) => L.id === 'L9') }, { id: 'M1', kind: 's7', ...OBS_QM[0] }].map((L) => ({ ...L, tf: L.g.tf, g: g(L) })),
};

// ─── candidates: every order the rule would place if it were flat (the entry loop of the engine, `free` left to the sequencer) ───
const passes = (D, gg, i) => {
  if (gg.hours) { const h = D.hour[i + 1], [a, b] = gg.hours; if (a <= b ? !(h >= a && h < b) : !(h >= a || h < b)) return false; }
  if (gg.dows && !gg.dows.includes(D.dow[i + 1])) return false;
  if (gg.vol !== 'none') { const p = atrPct(D)[i]; if (!(p === p)) return false; if (gg.vol === 'low' ? !(p <= gg.volP) : !(p >= 1 - gg.volP)) return false; }
  return true; };
const ma200 = (D) => (D.ind.__ma200 ||= sma(D.c, 200));
function sideOf(D, gg, i, set) {
  let s = 0; for (const tr of gg.trig) { const q = tr.kind === 'snr' ? snrArr(set, D).fire[i] : sig(D, tr, i); if (q === 0 || (s !== 0 && q !== s)) return 0; s = q; }
  if (gg.side === 'long' && s < 0 || gg.side === 'short' && s > 0) return 0;
  if (gg.trend !== 'none') { const m = ma200(D)[i]; if (!(m === m)) return 0; const up = D.c[i] > m ? 1 : -1; if (gg.trend === 'with' ? up !== s : up === s) return 0; }
  return s; }
// simulate (H1 leads): market at the next open, ATR stop, target allowed on the fill candle, cost on the entry price
export function candH1(D, gg, lo, hi) { const a = atr(D), out = [];
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) { const A = a[i]; if (!(A > 0)) continue; const s = sideOf(D, gg, i); if (!s || !passes(D, gg, i)) continue;
    const fill = D.o[i + 1], dist = gg.stop * A, cst = COST_REL * fill; if (!(dist > 0) || cst / dist > 0.5) continue;
    out.push({ i, fi: i + 1, side: s, fill, dist, stop: fill - s * dist, tgt: gg.rr > 0 ? fill + s * gg.rr * dist : null, cst, fillBarTgt: true }); }
  return out; }
export function cand4(set, gg, lo, hi) { const D = set[gg.tf], a = atr(D), out = [];
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) { const A = a[i]; if (!(A > 0)) continue; const s = sideOf(D, gg, i, set); if (!s) continue;
    if (gg.ctx && !ctxOk(set, D, gg, i, s)) continue; if (gg.snrDir && snrArr(set, D).side[i] !== s) continue; if (!passes(D, gg, i)) continue;
    const cst = COST_REL * D.c[i]; let fi = i + 1, fill = D.o[i + 1];
    if (gg.entry.kind !== 'mkt') { const L = gg.entry.kind === 'lim' ? D.c[i] - s * gg.entry.k * A : (D.h[i] + D.l[i]) / 2; fi = -1;
      for (let j = i + 1; j <= i + gg.entry.wait && j < hi; j++) { if (s > 0 ? D.o[j] <= L : D.o[j] >= L) { fi = j; fill = D.o[j]; break; } if (s > 0 ? D.l[j] <= L : D.h[j] >= L) { fi = j; fill = L; break; } }
      if (fi < 0) { out.push({ i, block: i + 1 + gg.entry.wait }); continue; } }
    const stop = gg.stopMode === 'atr' ? fill - s * gg.stop * A : (s > 0 ? D.l[i] - 0.1 * A : D.h[i] + 0.1 * A), dist = (fill - stop) * s;
    if (!(dist > 0) || cst / dist > 0.5) { out.push({ i, block: fi + 1 }); continue; }
    out.push({ i, fi, side: s, fill, dist, stop, tgt: gg.rr > 0 ? fill + s * gg.rr * dist : null, cst, fillBarTgt: false }); }
  return out; }
export function cand7(set, gg, lo, hi) { const D = set[gg.tf], H = set[gg.up], a = atr(D), S = struct7(D, gg.P), out = [];
  const up = H ? mapUp(D, H) : null, HS = H ? struct7(H, gg.upP) : null, Z = H && (gg.inzone || gg.noOpp) ? zones(H, gg.life).st : null;
  for (let i = Math.max(lo - 1, 210); i < hi - 1; i++) {
    if (S.kd[i] !== 2 || !(S.qm[i] === S.qm[i])) continue; const A = a[i]; if (!(A > 0)) continue; const s = S.bk[i];
    if (gg.side === 'long' && s < 0 || gg.side === 'short' && s > 0) continue;
    if (gg.trend !== 'none') { const m = ma200(D)[i]; if (!(m === m)) continue; const u = D.c[i] > m ? 1 : -1; if (gg.trend === 'with' ? u !== s : u === s) continue; }
    if (!passes(D, gg, i)) continue; const L = S.qm[i], head = S.hd[i];
    if (gg.align || Z) { const k = up ? up[i] : -1; if (k < 0) continue; if (gg.align && HS.st[k] !== s) continue;
      if (Z) { const P = s > 0 ? 'Zb' : 'Zs', O = s > 0 ? 'Zs' : 'Zb';
        if (gg.inzone) { const t = Z[P + 'T'][k], b = Z[P + 'B'][k]; if (!(t === t && L <= t + 0.1 * A && L >= b - 0.1 * A)) continue; }
        if (gg.noOpp) { const t = Z[O + 'T'][k], b = Z[O + 'B'][k], d = Math.abs(head - L); if (t === t && (s > 0 ? b > L && b < L + d : t < L && t > L - d)) continue; } } }
    const cst = COST_REL * D.c[i]; let fi = -1, fill = L;
    for (let j = i + 1; j <= i + gg.wait && j < hi; j++) { if (S.bk[j] || (s < 0 ? D.c[j] > head : D.c[j] < head)) break;
      if (s < 0 ? D.o[j] >= L : D.o[j] <= L) { fi = j; fill = D.o[j]; break; } if (s < 0 ? D.h[j] >= L : D.l[j] <= L) { fi = j; break; } }
    if (fi < 0) continue;
    const stop = head - s * 0.1 * A, dist = (fill - stop) * s; if (!(dist > 0) || cst / dist > 0.5) { out.push({ i, block: fi + 1 }); continue; }
    out.push({ i, fi, side: s, fill, dist, stop, tgt: gg.rr > 0 ? fill + s * gg.rr * dist : null, cst, fillBarTgt: false }); }
  return out; }

// ─── the exit, with the exit levers (stop toward profit, a half off at +xR, a shorter time limit); none = the engine's exit ───
export function exitOf(D, c, hold, lv = {}) {
  const s = c.side, R = (p) => (p - c.fill) * s / c.dist, trig = lv.stop === 'BE1' ? 1 : lv.stop === 'BE2' || lv.stop === 'LK' ? 2 : null;
  const useTrig = trig != null && !(c.tgt != null && trig >= R(c.tgt) - 1e-9), moveTo = lv.stop === 'LK' ? c.fill + s * c.dist : c.fill;
  const pLv = lv.partial && !(c.tgt != null && lv.partial >= R(c.tgt) - 1e-9) ? c.fill + s * lv.partial * c.dist : null;
  let stop = c.stop, next = null, part = null, ex = null, j = c.fi;
  const bar = (k, first) => {
    if (!first && (s > 0 ? D.o[k] <= stop : D.o[k] >= stop)) return D.o[k];
    if (s > 0 ? D.l[k] <= stop : D.h[k] >= stop) return stop;
    if (first && !c.fillBarTgt) return null;
    if (pLv != null && !part && (s > 0 ? D.h[k] >= pLv : D.l[k] <= pLv)) part = { k, px: pLv };
    if (c.tgt != null && (s > 0 ? D.h[k] >= c.tgt : D.l[k] <= c.tgt)) return c.tgt;
    if (useTrig && (s > 0 ? D.h[k] : D.l[k]) * s >= (c.fill + s * trig * c.dist) * s) next = moveTo;
    return null; };
  ex = bar(c.fi, true);
  if (ex == null) for (j = c.fi + 1; j <= c.fi + hold && j < D.n; j++) { if (next != null && (next - stop) * s > 0) stop = next; ex = bar(j, false); if (ex != null) break; }
  const te = ex == null; if (te) { j = Math.min(c.fi + hold, D.n - 1); ex = D.c[j]; }
  const cut = te && c.fi + hold > D.n - 1, gross = part ? 0.5 * R(part.px) + 0.5 * R(ex) : R(ex);
  return { j, R: gross - c.cst / c.dist, part: part ? part.k : null, cut, te };
}
// one position at a time a rule: the engine's `free`
export function sequence(D, rule, cands, lv = {}) {
  const hold = Math.max(1, Math.round(rule.g.hold * (lv.time || 1)) - (rule.kind === 'h1' ? 1 : 0)), out = [];   // simulate's time exit is i + hold = fill + hold - 1
  let free = 0;
  for (const c of cands) { if (c.i + 1 < free) continue; if (c.block != null) { free = c.block; continue; }
    const x = exitOf(D, c, hold, lv); free = Math.min(x.j, D.n - 1) + 1; if (x.cut) continue;
    const ts = D.t[c.fi], exitT = D.t[x.j] + D.sec, nt = c.side > 0 ? (x.part != null ? 0.5 * nights(ts, D.t[x.part] + D.sec) + 0.5 * nights(ts, exitT) : nights(ts, exitT)) : 0;
    const fin = nt * FIN_LONG / c.dist, cR = c.cst / c.dist;
    out.push({ rule: rule.id, ts, exitT, side: c.side, R: x.R, net: x.R - fin, net2: x.R - cR - 2 * fin, w: 1 }); }
  return out; }

// ─── measures ───
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, r3 = (x) => x == null || !Number.isFinite(x) ? x : +x.toFixed(3);
const mk = (ts) => new Date(ts * 1000).toISOString().slice(0, 7), dk = (ts) => new Date(ts * 1000).toISOString().slice(0, 10);
export function tOf(v) { const n = v.length, m = mean(v); if (n < 3) return null; const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)); return sd > 0 ? m / (sd / Math.sqrt(n)) : null; }
export function monthsOf([a, b], last) { const out = []; for (let t = a; t < Math.min(b, last); ) { const d = new Date(t * 1000); out.push(d.toISOString().slice(0, 7)); t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; } return out; }
export function measure(tr, P, last, key = 'net') {
  const v = tr.filter((x) => x.ts >= P[0] && x.ts < P[1]), val = (x) => x[key] * x.w, months = monthsOf(P, last), mm = new Map(months.map((m) => [m, 0]));
  for (const x of v) mm.set(mk(x.ts), (mm.get(mk(x.ts)) || 0) + val(x));
  const byExit = [...v].sort((p, q) => p.exitT - q.exitT); let cum = 0, peak = 0, dd = 0, run = 0, streak = 0; const dd_ = new Map();
  for (const x of byExit) { cum += val(x); peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); run = x[key] < 0 ? run + 1 : 0; streak = Math.max(streak, run); dd_.set(dk(x.exitT), (dd_.get(dk(x.exitT)) || 0) + val(x)); }
  const tot = v.reduce((s, x) => s + val(x), 0), side = (sd) => { const u = v.filter((x) => x.side === sd); return { n: u.length, net: r3(mean(u.map(val))) }; };
  return { n: v.length, total: r3(tot), net: r3(v.length ? tot / v.length : null), monthT: r3(tOf([...mm.values()])), maxDD: r3(dd), streak, worstMonth: r3(Math.min(...mm.values())),
    worstDay: r3(dd_.size ? Math.min(...dd_.values()) : 0), calmar: r3(dd > 0 ? tot / dd : null), buys: side(1), sells: side(-1), months: mm }; }
const strip = (m) => { const { months, ...rest } = m; return rest; };
export function pairT(a, b) { const v = [...a.months.keys()].map((k) => (a.months.get(k) || 0) - (b.months.get(k) || 0)); return tOf(v); }
export const pOne = (t) => { if (t == null) return 1; const z = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * z), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z); return t > 0 ? (1 - e) / 2 : (1 + e) / 2; };

// ─── book levers on a trade list (state carries across period edges) ───
const weekKey = (ts) => { const d = new Date(ts * 1000), dow = (d.getUTCDay() + 6) % 7; return dk(ts - dow * 86400); };
export function bookLever(tr, lever, p, ctx) {
  const all = [...tr].sort((a, b) => a.ts - b.ts || a.exitT - b.exitT), kept = [];
  for (const x of all) {
    if (lever === 'news' && ctx.relDays.has(dk(x.ts))) continue;
    if (lever === 'dow' && new Date(x.ts * 1000).getUTCDay() === p) continue;
    if (lever === 'daily' || lever === 'weekly') { const key = lever === 'daily' ? dk : weekKey, k0 = key(x.ts);
      const s = kept.reduce((acc, y) => acc + (y.exitT <= x.ts && key(y.exitT) === k0 ? y.net * y.w : 0), 0); if (s <= -p) continue; }
    if (lever === 'cap' && kept.filter((y) => y.exitT > x.ts).length >= p) continue;
    if (lever === 'scale') { const closed = kept.filter((y) => y.exitT <= x.ts).sort((a, b) => a.exitT - b.exitT).slice(-p); const s = closed.reduce((acc, y) => acc + y.net, 0);
      kept.push({ ...x, w: closed.length >= p && s < 0 ? 0.5 : 1 }); continue; }
    kept.push(x); }
  return kept; }
export const liveFilter = (x) => { const h = new Date(x.ts * 1000).getUTCHours(); return !(h >= NAS_LATE[0] && h < NAS_LATE[1]) && !(x.rule === 'f1' && F1_SKIP_HOURS.includes(h)); };
function rngOf(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ─── main ───
if (process.argv[1]?.endsWith('study.mjs')) {
  const dir = process.argv[2]; const m5 = load(dir), last = m5.at(-1).t + 300, set = {};
  for (const [tf, sec] of [['5m', 300], ['15m', 900], ['30m', 1800], ['1h', 3600]]) { const D = prep(toArrays(tf === '5m' ? m5 : build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = COST_REL; set[tf] = D; }
  const find = (D, x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  const rel = releases(JSON.parse(fs.readFileSync(path.join(ROOT, 'council', 'consensus-history.json'), 'utf8'))), relDays = new Set(rel.map((r) => r.day));
  const C0 = {}, checks = {};
  for (const book of ['N', 'O']) for (const L of RULESET[book]) { const D = set[L.tf], lo = find(D, U(2020)), hi = D.n;
    C0[L.id] = L.kind === 'h1' ? candH1(D, L.g, lo, hi) : L.kind === 's4' ? cand4(set, L.g, lo, hi) : cand7(set, L.g, lo, hi);
    const mine = sequence(D, L, C0[L.id]);
    // the check: no lever = the engine's (or the H1 study's) own trades
    let ref; if (L.kind === 'h1') { const o = h1Orders(D, L.g, lo, hi).filter((x) => !x.cut); ref = { n: o.length, sum: o.reduce((s, x) => s + x.midR - COST_REL * x.fillM / x.D, 0) }; }
    else { const e = (L.kind === 's4' ? simulate4 : simulate7)(set, L.g, lo, hi); ref = { n: e.n, sum: e.sum }; }
    checks[L.id] = { study: { n: mine.length, sumR: r3(mine.reduce((s, x) => s + x.R, 0)) }, engine: { n: ref.n, sumR: r3(ref.sum) } };
    console.error(L.id, JSON.stringify(checks[L.id])); }
  const ruleTrades = (book, lv = {}) => RULESET[book].flatMap((L) => sequence(set[L.tf], L, C0[L.id], lv));
  const bookTrades = (book, lv = {}) => { const t = ruleTrades(book, lv); return book === 'O' ? t.filter(liveFilter) : t; };
  const PN = Object.keys(PERIODS), res = { built: '2026-12-05', candles: { first: m5[0].t, last }, checks, releaseDays: relDays.size, books: {} };
  for (const book of ['N', 'O']) {
    const base = bookTrades(book), bm = Object.fromEntries(PN.map((p) => [p, measure(base, PERIODS[p], last)])), out = { rules: {}, base: {}, base2x: {}, levers: {} };
    for (const L of RULESET[book]) out.rules[L.id] = Object.fromEntries(PN.map((p) => [p, strip(measure(base.filter((x) => x.rule === L.id), PERIODS[p], last))]));
    for (const p of PN) { out.base[p] = strip(bm[p]); out.base2x[p] = strip(measure(base, PERIODS[p], last, 'net2')); }
    const allDD = measure(base, [U(2020), U(2027)], last); out.allYears = strip(allDD); out.riskFor20pct = r3(20 / allDD.maxDD);
    // levers: every setting on every period; the setting is chosen on D only
    for (const [lever, settings] of Object.entries(LEVERS)) {
      if (book === 'N' && lever === 'cap' ) { /* two rules: K = 1 only */ }
      const rows = [];
      for (const s0 of settings) { if (book === 'N' && lever === 'cap' && s0 !== 1) continue;
        let s = s0;
        if (lever === 'dow') { const by = [1, 2, 3, 4, 5].map((d) => { const v = base.filter((x) => x.ts >= PERIODS.D[0] && x.ts < PERIODS.D[1] && new Date(x.ts * 1000).getUTCDay() === d); return { d, net: mean(v.map((x) => x.net)), n: v.length }; });
          const w = by.sort((a, b) => a.net - b.net)[0]; out.dowD = by.map((x) => ({ ...x, net: r3(x.net) })); if (!(w.net < 0)) { rows.push({ setting: null, note: 'no weekday below zero on D' }); continue; } s = w.d; }
        const tr = ['stop', 'partial', 'time'].includes(lever) ? bookTrades(book, { [lever]: s }) : bookLever(base, lever, s, { relDays });
        const m = Object.fromEntries(PN.map((p) => [p, measure(tr, PERIODS[p], last)]));
        rows.push({ setting: s, tr, m }); }
      const ok = rows.filter((r) => r.m); const best = ok.sort((a, b) => (b.m.D.calmar ?? -1e9) - (a.m.D.calmar ?? -1e9))[0];
      const L = { settings: rows.map((r) => r.m ? { setting: r.setting, ...Object.fromEntries(PN.map((p) => [p, { n: r.m[p].n, total: r.m[p].total, net: r.m[p].net, maxDD: r.m[p].maxDD, calmar: r.m[p].calmar, streak: r.m[p].streak, worstMonth: r.m[p].worstMonth, monthT: r.m[p].monthT }])) } : { setting: null, note: r.note }) };
      if (!best || !(best.m.D.calmar > bm.D.calmar)) { L.chosen = null; L.note = best ? 'no setting beats the baseline Calmar on D' : L.settings[0]?.note; out.levers[lever] = L; continue; }
      L.chosen = best.setting; L.D = strip(best.m.D); L.C = strip(best.m.C); L.before = strip(best.m.before); L.C2x = strip(measure(best.tr, PERIODS.C, last, 'net2'));
      L.pairT = { D: r3(pairT(best.m.D, bm.D)), C: r3(pairT(best.m.C, bm.C)), before: r3(pairT(best.m.before, bm.before)) };
      L.holds = best.m.C.calmar >= 1.10 * bm.C.calmar && best.m.C.maxDD <= bm.C.maxDD && (L.pairT.C ?? 0) > -1.0 && best.m.before.maxDD <= bm.before.maxDD;
      L.checks = { calmarC: best.m.C.calmar >= 1.10 * bm.C.calmar, ddC: best.m.C.maxDD <= bm.C.maxDD, pairC: (L.pairT.C ?? 0) > -1.0, ddBefore: best.m.before.maxDD <= bm.before.maxDD };
      L.p = r3(pOne(L.pairT.C));
      // placebo for the skip / halving levers: the same count at random, on the whole list, Calmar on C
      if (['daily', 'weekly', 'cap', 'news', 'dow', 'scale'].includes(lever)) { const rnd = rngOf(20261205 + lever.length * 97 + (book === 'O' ? 1 : 0)), b0 = [...base].sort((a, b) => a.ts - b.ts);
        const nSkip = lever === 'scale' ? best.tr.filter((x) => x.w < 1).length : base.length - best.tr.length; let ge = 0;
        for (let d = 0; d < 500; d++) { const pick = new Set(); while (pick.size < nSkip) pick.add(Math.floor(rnd() * b0.length));
          const t2 = lever === 'scale' ? b0.map((x, k) => (pick.has(k) ? { ...x, w: 0.5 } : x)) : b0.filter((_, k) => !pick.has(k)); const mC = measure(t2, PERIODS.C, last); if ((mC.calmar ?? -1e9) >= best.m.C.calmar) ge++; }
        L.placebo = { skipped: nSkip, draws: 500, shareAtLeast: r3(ge / 500) }; }
      out.levers[lever] = L; console.error(book, lever, L.chosen, L.holds, JSON.stringify(L.checks)); }
    if (book === 'N') { // overlap of l1 and l5
      const a = base.filter((x) => x.rule === 'l1'), b = base.filter((x) => x.rule === 'l5'), ov = {};
      for (const p of PN) { const P = PERIODS[p], A = a.filter((x) => x.ts >= P[0] && x.ts < P[1]), B = b.filter((x) => x.ts >= P[0] && x.ts < P[1]);
        const together = B.filter((x) => A.some((y) => y.ts <= x.ts && y.exitT > x.ts)).length, day = (v) => { const m = new Map(); for (const x of v) m.set(dk(x.exitT), (m.get(dk(x.exitT)) || 0) + x.net); return m; };
        const da = day(A), db = day(B), keys = [...new Set([...da.keys(), ...db.keys()])], xa = keys.map((k) => da.get(k) || 0), xb = keys.map((k) => db.get(k) || 0);
        const ma = mean(xa), mb = mean(xb), cov = xa.reduce((s, x, k) => s + (x - ma) * (xb[k] - mb), 0), corr = cov / Math.sqrt(xa.reduce((s, x) => s + (x - ma) ** 2, 0) * xb.reduce((s, x) => s + (x - mb) ** 2, 0));
        const lossA = [...da.entries()].filter(([, v]) => v < 0).map(([k]) => k), both = lossA.filter((k) => (db.get(k) || 0) < 0).length, l5loss = [...db.values()].filter((v) => v < 0).length;
        ov[p] = { l5OpenedWhileL1Open: together, l5n: B.length, dailyCorr: r3(corr), l1LosingDays: lossA.length, l5LosingDays: l5loss, losingDaysInCommon: both,
          ddL1: measure(A, P, last).maxDD, ddL5: measure(B, P, last).maxDD, ddBook: bm[p].maxDD }; }
      out.overlap = ov; }
    res.books[book] = out; }
  const judged = []; for (const b of ['N', 'O']) for (const [k, L] of Object.entries(res.books[b].levers)) if (L.chosen != null) judged.push({ b, k, L });
  const ord = [...judged].sort((x, y) => x.L.p - y.L.p); ord.forEach((x, k) => { x.L.holm = r3(Math.min(1, Math.max(...ord.slice(0, k + 1).map((q, j) => q.L.p * (ord.length - j))))); x.L.raisesNet = x.L.holm < 0.05 && x.L.pairT.C > 0; });
  res.held = judged.filter((x) => x.L.holds).map((x) => `${x.b}:${x.k}`); res.verdict = res.held.length ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n'); console.log(res.verdict, res.held.join(' '));
}
