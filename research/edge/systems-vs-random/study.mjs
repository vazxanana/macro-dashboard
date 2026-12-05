// systems-vs-random: do the six gold and Nasdaq systems beat random entries taken the same way? (PREREGISTRATION.md, committed alone first)
//   TMPDIR=<scratch> node --max-old-space-size=6000 study.mjs <edge-data dir> <extra gold file>      -> result.json
//   (SVR_CACHE=<file> reuses / writes the trade templates)
// The trade lists are built by the same imported functions as systems-book-sizing (gold-systems-drawdown, nas100-systems-drawdown);
// thin wrappers here only keep, for each trade, the fields those builders compute (fill, stop, target, time-exit deadline).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { pathToFileURL } from 'node:url';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { rules as obsRules, setOf as obsSetOf } from '../obsidian-holdout/run.mjs';
import { load as goldLoad, setOf as grsSetOf } from '../gold-robust-search/search.mjs';
import { G as BOS_G } from '../gold-bos-london-exec/orders.mjs';
import { walkEngine, domList, vbList, netOf } from '../gold-systems-drawdown/study.mjs';
import { load as nasLoad } from '../nas100-recent-search/search.mjs';
import { gate } from '../systems-book-sizing/lists.mjs';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), EDGE = path.join(HERE, '..'), ROOT = path.join(HERE, '..', '..', '..');
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const SYS = ['OBS', 'DOM', 'VB', 'BOS', 'NQ2', 'ONQ'];
export const MK = { OBS: 'xau', DOM: 'xau', VB: 'xau', BOS: 'xau', NQ2: 'nas', ONQ: 'nas' };
export const DRAWS = 200, SEED = 20261205;
const GOLD_COST = 0.30, FINL = FIN.xau.long, NAS_REL = 2.7e-5, NAS_FIN = 0.62;

// ─── templates: { sys, mk, rule, ts, side, fill, dist, stop, tgt, deadline, pub, pub2 } ───
function engineTpl(sys, rule, set, g, from) {
  const D = set[g.tf]; D.cost = GOLD_COST; D.costRel = 0; let lo = 0; while (lo < D.n && D.t[lo] < from) lo++;
  const out = []; simulate4(set, g, lo, D.n, false, (x) => { const ts = D.t[x.fi]; if (ts < from) return;
    const t = { side: x.side, ts, fill: x.fill, dist: x.dist }, w = walkEngine(D, x, g.hold, {});
    out.push({ sys, rule, ts, side: x.side, fill: x.fill, dist: x.dist, stop: x.stop, tgt: x.tgt, deadline: D.t[Math.min(x.fi + g.hold, D.n - 1)] + D.sec, exitT: w.exitT, pub: netOf(t, w, 1), pub2: netOf(t, w, 2) }); });
  return out;
}
export function goldTemplates(m5) {
  const out = { OBS: [], BOS: [], DOM: [], VB: [] }, oset = obsSetOf('xau', m5, null);
  for (const L of obsRules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) out.OBS.push(...engineTpl('OBS', L.id, oset, L.g, U(2021)));
  out.BOS = engineTpl('BOS', 'bos', grsSetOf(m5), BOS_G, U(2020));
  for (const t of domList(m5)) { const w = t.run({}); out.DOM.push({ sys: 'DOM', rule: 'dom4', ts: t.ts, side: t.side, fill: t.fill, dist: t.dist, stop: t.fill - t.side * t.dist, tgt: t.fill + t.side * 4 * t.dist, deadline: t.ts + 2 * 86400, exitT: w.exitT, pub: netOf(t, w, 1), pub2: netOf(t, w, 2) }); }
  for (const t of vbList(m5)) { const w = t.run({}); out.VB.push({ sys: 'VB', rule: 'vb', ts: t.ts, side: t.side, fill: t.fill, dist: t.dist, stop: t.fill - t.side * t.dist, tgt: null, deadline: Math.floor(t.ts / 86400) * 86400 + 21 * 3600, exitT: w.exitT, pub: netOf(t, w, 1), pub2: netOf(t, w, 2) }); }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.ts - b.ts);
  return out;
}
async function nasModule() {   // the Nasdaq study's source unchanged, one export line appended (as systems-book-sizing/lists.mjs); its run
  // block is switched off because this file is also called study.mjs (its guard tests the script name)
  const src = fs.readFileSync(path.join(EDGE, 'nas100-systems-drawdown', 'study.mjs'), 'utf8').replace("if (process.argv[1]?.endsWith('study.mjs'))", 'if (false)')
    .replaceAll("'../../../", `'${pathToFileURL(ROOT).href}/`).replaceAll("from '../", `from '${pathToFileURL(EDGE).href}/`) + '\nexport { candH1, cand4, cand7 };\n';
  const f = path.join(os.tmpdir(), `svr-nas-${process.pid}.mjs`); fs.writeFileSync(f, src);
  try { return await import(pathToFileURL(f).href); } finally { fs.unlinkSync(f); }
}
export async function nasTemplates(m5) {
  const N = await nasModule(), set = {};
  for (const [tf, sec] of [['5m', 300], ['15m', 900], ['30m', 1800], ['1h', 3600]]) { const D = prep(toArrays(tf === '5m' ? m5 : build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = N.COST_REL; set[tf] = D; }
  const find = (D, x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  const out = {};
  for (const [sys, book] of [['NQ2', 'N'], ['ONQ', 'O']]) { const tr = [];
    for (const L of N.RULESET[book]) { const D = set[L.tf], lo = find(D, U(2020));
      const cands = L.kind === 'h1' ? N.candH1(D, L.g, lo, D.n) : L.kind === 's4' ? N.cand4(set, L.g, lo, D.n) : N.cand7(set, L.g, lo, D.n);
      // N.sequence's loop, unchanged, keeping the candidate's fields
      const hold = Math.max(1, Math.round(L.g.hold) - (L.kind === 'h1' ? 1 : 0)); let free = 0;
      for (const c of cands) { if (c.i + 1 < free) continue; if (c.block != null) { free = c.block; continue; }
        const x = N.exitOf(D, c, hold, {}); free = Math.min(x.j, D.n - 1) + 1; if (x.cut) continue;
        const ts = D.t[c.fi], exitT = D.t[x.j] + D.sec, nt = c.side > 0 ? nights(ts, exitT) : 0, fin = nt * N.FIN_LONG / c.dist, cR = c.cst / c.dist;
        tr.push({ sys, rule: L.id, ts, exitT, side: c.side, fill: c.fill, dist: c.dist, stop: c.stop, tgt: c.tgt, deadline: D.t[Math.min(c.fi + hold, D.n - 1)] + D.sec, pub: x.R - fin, pub2: x.R - cR - 2 * fin }); } }
    out[sys] = (book === 'O' ? tr.filter(N.liveFilter) : tr).sort((a, b) => a.ts - b.ts || a.exitT - b.exitT); }
  return out;
}

// ─── market arrays, H1 ATR at each 5-minute open, pools by (month, UTC hour) ───
const ymOf = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export function marketOf(m5) {
  const n = m5.length, T = new Float64Array(n), O = new Float64Array(n), H = new Float64Array(n), L = new Float64Array(n), C = new Float64Array(n);
  m5.forEach((b, i) => { T[i] = b.t; O[i] = b.o; H[i] = b.h; L[i] = b.l; C[i] = b.c; });
  // H1 candles from the 5-minute candles; ATR(t) = mean true range of the 14 last H1 candles completed before t
  const hb = []; for (let i = 0; i < n; i++) { const k = Math.floor(T[i] / 3600); const last = hb[hb.length - 1];
    if (!last || last.k !== k) hb.push({ k, h: H[i], l: L[i], c: C[i] }); else { last.h = Math.max(last.h, H[i]); last.l = Math.min(last.l, L[i]); last.c = C[i]; } }
  const atrH = new Float64Array(hb.length).fill(NaN); let sum = 0; const tr = hb.map((b, j) => (j ? Math.max(b.h - b.l, Math.abs(b.h - hb[j - 1].c), Math.abs(b.l - hb[j - 1].c)) : b.h - b.l));
  for (let j = 0; j < hb.length; j++) { sum += tr[j]; if (j >= 14) sum -= tr[j - 14]; if (j >= 14) atrH[j] = sum / 14; }   // atrH[j]: over H1 candles j-13..j
  const ATR = new Float64Array(n).fill(NaN); let j = -1;
  for (let i = 0; i < n; i++) { while (j + 1 < hb.length && (hb[j + 1].k + 1) * 3600 <= T[i]) j++; if (j >= 0) ATR[i] = atrH[j]; }
  const pools = new Map(); for (let i = 0; i < n; i++) { const key = ymOf(T[i]) * 24 + new Date(T[i] * 1000).getUTCHours(); if (!pools.has(key)) pools.set(key, []); pools.get(key).push(i); }
  return { n, T, O, H, L, C, ATR, pools };
}
const firstAtOrAfter = (M, t) => { let lo = 0, hi = M.n; while (lo < hi) { const m = (lo + hi) >> 1; if (M.T[m] < t) lo = m + 1; else hi = m; } return lo; };

// ─── the one walk (both the real trade re-walked and every random entry) ───
export function walk(M, s, i0, stop, tgt, last) {
  if (s > 0 ? M.L[i0] <= stop : M.H[i0] >= stop) return { ex: stop, k: i0 };
  for (let j = i0 + 1; j <= last; j++) {
    if (s * (M.O[j] - stop) <= 0) return { ex: M.O[j], k: j };
    if (s > 0 ? M.L[j] <= stop : M.H[j] >= stop) return { ex: stop, k: j };
    if (tgt != null && (s > 0 ? M.H[j] >= tgt : M.L[j] <= tgt)) return { ex: tgt, k: j };
  }
  return { ex: M.C[last], k: last };
}
export function netR(mk, s, fill, dist, ex, t0, t1, k = 1) {
  const g = (s * (ex - fill)) / dist;
  if (mk === 'xau') return g - k * GOLD_COST / dist - (s > 0 ? k * FINL * fill * nights(t0, t1) / dist : 0);
  return g - k * NAS_REL * fill / dist - (s > 0 ? k * NAS_FIN * nights(t0, t1) / dist : 0);
}
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

// one real trade: its re-walk and its DRAWS random twins -> { real, real2, rand: Float64Array(DRAWS), rand2, i0 }
export function matchTrade(M, x, r, isVB, draws = DRAWS) {
  let i0 = firstAtOrAfter(M, Math.floor(x.ts / 300) * 300);
  for (let i = i0; i < M.n && M.T[i] < x.deadline; i++) if (M.L[i] <= x.fill && M.H[i] >= x.fill) { i0 = i; break; }
  let last = firstAtOrAfter(M, x.deadline) - 1; if (last < i0) last = i0;
  const w = walk(M, x.side, i0, x.stop, x.tgt, last), te = M.T[w.k] + 300;
  const real = netR(x.mk, x.side, x.fill, x.dist, w.ex, x.ts, te, 1), real2 = netR(x.mk, x.side, x.fill, x.dist, w.ex, x.ts, te, 2);
  const kAtr = x.dist / M.ATR[i0], tgtR = x.tgt != null ? (x.side * (x.tgt - x.fill)) / x.dist : null, hb = last - i0;
  const key = ymOf(M.T[i0]) * 24 + new Date(M.T[i0] * 1000).getUTCHours();
  let pool = M.pools.get(key).filter((i) => M.ATR[i] > 0 && (isVB ? true : i + hb <= M.n - 1));
  const rand = new Float64Array(draws), rand2 = new Float64Array(draws);
  if (!(kAtr > 0) || !pool.length) return null;
  for (let d = 0; d < draws; d++) { const i = pool[Math.floor(r() * pool.length)], s = x.side, fill = M.O[i], dist = kAtr * M.ATR[i], stop = fill - s * dist, tgt = tgtR != null ? fill + s * tgtR * dist : null;
    const lst = isVB ? Math.max(i, firstAtOrAfter(M, Math.floor(M.T[i] / 86400) * 86400 + 21 * 3600) - 1) : i + hb;
    const v = walk(M, s, i, stop, tgt, Math.min(lst, M.n - 1)), t1 = M.T[v.k] + 300;
    rand[d] = netR(x.mk, s, fill, dist, v.ex, M.T[i], t1, 1); rand2[d] = netR(x.mk, s, fill, dist, v.ex, M.T[i], t1, 2); }
  return { real, real2, rand, rand2, i0, hb, kAtr };
}

// ─── statistics ───
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sdOf = (v) => { const n = v.length, m = mean(v); return n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; };
// one-sided p of Student's t (upper tail), df >= 1: regularised incomplete beta by continued fraction
function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - (qab * x) / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) { const m2 = 2 * m; let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break; }
  return h; }
function lgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp); let ser = 1.000000000190015; for (const c of g) ser += c / ++y; return -tmp + Math.log((2.5066282746310005 * ser) / x); }
function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b; }
export function pUpper(t, df) { if (!(df >= 1) || !Number.isFinite(t)) return t === Infinity ? 0 : 1; const x = df / (df + t * t), p = 0.5 * ibeta(df / 2, 0.5, x); return t > 0 ? p : 1 - p; }
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }

// rows: [{ ts, side, pub, pub2, real, real2, rand, rand2 }] of one system; P: [a, b) by fill time
export function summarise(rows, [a, b], side = 0) {
  const R = rows.filter((x) => x.ts >= a && x.ts < b && (!side || x.side === side)); if (!R.length) return { n: 0 };
  const months = []; for (let k = ymOf(a); k <= ymOf(b - 1); k++) months.push(k);
  const one = (kr, kp, kd) => {
    const real = mean(R.map((x) => x[kr])), pub = mean(R.map((x) => x[kp])), lists = new Float64Array(DRAWS);
    for (const x of R) for (let d = 0; d < DRAWS; d++) lists[d] += x[kd][d]; for (let d = 0; d < DRAWS; d++) lists[d] /= R.length;
    const randMean = mean([...lists]), mm = new Map(months.map((k) => [k, 0]));
    for (const x of R) { let s = 0; for (let d = 0; d < DRAWS; d++) s += x[kd][d]; mm.set(ymOf(x.ts), (mm.get(ymOf(x.ts)) || 0) + x[kr] - s / DRAWS); }
    const v = [...mm.values()], sd = sdOf(v), t = sd > 0 ? mean(v) / (sd / Math.sqrt(v.length)) : 0, atOrAbove = [...lists].filter((q) => q >= real).length;
    return { real: +real.toFixed(4), pub: +pub.toFixed(4), randMean: +randMean.toFixed(4), randSD: +sdOf([...lists]).toFixed(4), excess: +(real - randMean).toFixed(4), excessPub: +(pub - randMean).toFixed(4),
      monthT: +t.toFixed(2), months: v.length, pT: +pUpper(t, v.length - 1).toFixed(5), beatShare: +([...lists].filter((q) => q < real).length / DRAWS).toFixed(3), pDraw: +((1 + atOrAbove) / (DRAWS + 1)).toFixed(4) };
  };
  const F = R.filter((x) => Number.isFinite(x.flip)), flipMean = F.length ? +mean(F.map((x) => x.flip)).toFixed(4) : null;
  return { n: R.length, x1: one('real', 'pub', 'rand'), x2: one('real2', 'pub2', 'rand2'), randFlipped: flipMean };
}

// ─── run ───
if (process.argv[1]?.endsWith('systems-vs-random/study.mjs')) {
  const t0 = Date.now(), dir = process.argv[2], extra = process.argv[3] || null;
  const gm5 = goldLoad(dir, Infinity, extra).filter((b) => b.t >= U(2019, 3)), nm5 = nasLoad(dir), END = nm5.at(-1).t + 300;
  const cacheF = process.env.SVR_CACHE; let TPL;
  if (cacheF && fs.existsSync(cacheF)) TPL = JSON.parse(fs.readFileSync(cacheF, 'utf8'));
  else { TPL = { ...goldTemplates(gm5), ...(await nasTemplates(nm5)) }; for (const s of SYS) for (const x of TPL[s]) x.mk = MK[s]; if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(TPL)); }
  console.error('templates', Object.fromEntries(SYS.map((s) => [s, TPL[s].length])), (Date.now() - t0) / 1000);
  // gate: the published net R against systems-book-sizing's gate
  const G = gate(Object.fromEntries(SYS.map((s) => [s, TPL[s].map((x) => ({ ts: x.ts, net: x.pub }))])));
  if (Object.values(G).some((g) => !g.D.ok || !g.C.ok)) { fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify({ stopped: 'gate', gate: G }, null, 1) + '\n'); console.log('gate failed', JSON.stringify(G)); process.exit(1); }
  const MKT = { xau: marketOf(gm5), nas: marketOf(nm5) }; console.error('markets', (Date.now() - t0) / 1000);
  const P = { early: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), END] }, r = rng(SEED), r2 = rng(SEED + 1), rows = {}, dropped = {};
  for (const s of SYS) { rows[s] = []; dropped[s] = 0;
    for (const x of TPL[s]) { if (x.ts < U(2020) || x.ts >= END) continue; const m = matchTrade(MKT[x.mk], x, r, s === 'VB'); if (!m) { dropped[s]++; continue; }
      // described, not part of the bar: the same random draw with the side flipped (own seed stream, so the judged draws are unchanged)
      const y = { ...x, side: -x.side, stop: x.fill + x.side * x.dist, tgt: x.tgt != null ? 2 * x.fill - x.tgt : null }, f = matchTrade(MKT[x.mk], y, r2, s === 'VB');
      rows[s].push({ ts: x.ts, side: x.side, rule: x.rule, pub: x.pub, pub2: x.pub2, real: m.real, real2: m.real2, rand: m.rand, rand2: m.rand2, flip: f ? mean([...f.rand]) : NaN }); }
    console.error(s, rows[s].length, (Date.now() - t0) / 1000); }
  const res = {}; for (const s of SYS) { res[s] = {}; for (const p of Object.keys(P)) res[s][p] = { all: summarise(rows[s], P[p]), buys: summarise(rows[s], P[p], 1), sells: summarise(rows[s], P[p], -1) }; }
  // re-walk check on C (flag > 0.05R a trade)
  const rewalk = Object.fromEntries(SYS.map((s) => { const c = res[s].C.all.x1; return [s, { pub: c.pub, real: c.real, diff: +(c.real - c.pub).toFixed(4), flag: Math.abs(c.real - c.pub) > 0.05 }]; }));
  // tests on C
  const pC = SYS.map((s) => res[s].C.all.x1.pT), hp = holm(pC);
  const tests = SYS.map((s, i) => { const c = res[s].C.all; const bar = { excess: c.x1.excess > 0, holm: hp[i] < 0.05, excess2x: c.x2.excess > 0, pDraw: c.x1.pDraw < 0.05 };
    return { sys: s, n: c.n, real: c.x1.real, randMean: c.x1.randMean, excess: c.x1.excess, monthT: c.x1.monthT, p: c.x1.pT, holm: +hp[i].toFixed(5), excess2x: c.x2.excess, pDraw: c.x1.pDraw, beatShare: c.x1.beatShare, bar, beatsDrift: Object.values(bar).every(Boolean) }; });
  const verdict = tests.some((t) => t.beatsDrift) ? 'PASS' : 'FAIL';
  const out = { study: 'systems-vs-random', built: '2026-12-05', end: new Date(END * 1000).toISOString(), draws: DRAWS, seed: SEED, periods: P, gate: G, dropped, rewalk, verdict,
    beatsDrift: tests.filter((t) => t.beatsDrift).map((t) => t.sys), tests, systems: res, seconds: (Date.now() - t0) / 1000 };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify({ verdict, tests: tests.map((t) => [t.sys, t.n, t.real, t.randMean, t.excess, t.monthT, t.holm, t.excess2x, t.pDraw, t.beatsDrift]), rewalk }));
}
