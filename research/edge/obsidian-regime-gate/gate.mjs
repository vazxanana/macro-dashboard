// obsidian-regime-gate: regime gates known at the signal for the Obsidian gold book (g1-g3) and the Nasdaq book O (f1, L8, L9, M1).
// PREREGISTRATION.md (committed alone first) fixes the gates, the periods and the pass bar.
//   node --max-old-space-size=6000 research/edge/obsidian-regime-gate/gate.mjs <edge-data dir> <extra gold file>   -> result.json
// The trades come from the rules' own frozen code (imported); this file only tags each trade with daily regime values.
import fs from 'node:fs'; import path from 'node:path';
import { simulate4, simulate7, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { rules as obsRules, setOf as obsSetOf } from '../obsidian-holdout/run.mjs';
import { load as goldLoad } from '../gold-robust-search/search.mjs';
import { obsTrades as refObsTrades, netOf as refNetOf } from '../gold-systems-drawdown/study.mjs';
import { load as nasLoad } from '../nas100-recent-search/search.mjs';
import { RULESET, liveFilter, COST_REL, FIN_LONG } from '../nas100-systems-drawdown/study.mjs';
import { dailyNY } from '../_lib/edgekit.mjs';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const P = { S: [U(2020), U(2023)], J: [U(2023), U(2025)], I: [U(2025), U(2027)], C: [U(2025, 6), U(2027)] };
const START = U(2019, 6), GOLD_COST = 0.30, FINL = FIN.xau.long, DAY = 86400;
export const GATES = ['A200', 'W200', 'X50', 'VOL', 'TREND', 'SELF', 'MOM', 'XMOM'];

// ─── trade lists ───
function goldBook(m5, flip) {
  const set = obsSetOf('xau', m5, null), out = [];
  for (const L of obsRules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) {
    const D = set[L.g.tf]; D.cost = GOLD_COST; D.costRel = 0; let lo = 0; while (lo < D.n && D.t[lo] < START) lo++;
    simulate4(set, L.g, lo, D.n, flip, (x) => { const ts = D.t[x.fi], exitT = D.t[x.j] + D.sec;
      const fin = x.side > 0 ? nights(ts, exitT) * FINL * x.fill / x.dist : 0;
      out.push({ rule: L.id, ts, sig: D.t[x.i] + D.sec, exitT, side: x.side, net: x.R - fin, net2: x.R - GOLD_COST / x.dist - 2 * fin }); });
  }
  return out.sort((a, b) => a.ts - b.ts);
}
function nasSet(m5) { const set = {};
  for (const [tf, sec] of [['5m', 300], ['15m', 900], ['30m', 1800], ['1h', 3600]]) { const D = prep(toArrays(tf === '5m' ? m5 : build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = COST_REL; set[tf] = D; }
  return set; }
function nasBook(set, flip) {
  const out = [];
  for (const L of RULESET.O) { const D = set[L.tf]; let lo = 0; while (lo < D.n && D.t[lo] < START) lo++;
    (L.kind === 's7' ? simulate7 : simulate4)(set, L.g, lo, D.n, flip, (x) => {
      if (x.timeExit && x.fi + L.g.hold > D.n - 1) return;   // the drawdown study drops a time exit cut by the data's end
      const ts = D.t[x.fi], exitT = D.t[x.j] + D.sec, fin = x.side > 0 ? nights(ts, exitT) * FIN_LONG / x.dist : 0, cR = COST_REL * D.c[x.i] / x.dist;
      const t = { rule: L.id, ts, sig: D.t[x.i] + D.sec, exitT, side: x.side, net: x.R - fin, net2: x.R - cR - 2 * fin }; if (liveFilter(t)) out.push(t); }); }
  return out.sort((a, b) => a.ts - b.ts);
}

// ─── daily regime values ───
function dailyOf(m5) {
  const d = dailyNY(m5).filter((x) => x.n >= 24), n = d.length, c = d.map((x) => x.c), e = d.map((x) => x.e);
  const sma = (L) => { const o = new Array(n).fill(NaN); let s = 0; for (let i = 0; i < n; i++) { s += c[i]; if (i >= L) s -= c[i - L]; if (i >= L - 1) o[i] = s / L; } return o; };
  const s50 = sma(50), s100 = sma(100), s200 = sma(200), atr = new Array(n).fill(NaN), rv = new Array(n).fill(NaN), tr = new Array(n).fill(NaN);
  for (let i = 1; i < n; i++) tr[i] = Math.max(d[i].h - d[i].l, Math.abs(d[i].h - c[i - 1]), Math.abs(d[i].l - c[i - 1]));
  for (let i = 14; i < n; i++) { let s = 0; for (let k = i - 13; k <= i; k++) s += tr[k]; atr[i] = s / 14; }
  const lr = c.map((x, i) => (i ? Math.log(x / c[i - 1]) : NaN));
  for (let i = 20; i < n; i++) { const v = lr.slice(i - 19, i + 1), m = v.reduce((a, b) => a + b, 0) / 20; rv[i] = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / 19); }
  const ts = c.map((x, i) => Math.abs(x - s100[i]) / atr[i]);
  const hiHalf = (v) => v.map((x, i) => { if (!(x === x)) return null; const prev = []; for (let k = Math.max(0, i - 252); k < i; k++) if (v[k] === v[k]) prev.push(v[k]);
    if (prev.length < 120) return null; prev.sort((a, b) => a - b); const m = prev.length % 2 ? prev[prev.length >> 1] : (prev[prev.length / 2 - 1] + prev[prev.length / 2]) / 2; return x >= m ? 1 : 0; });
  return { n, e, c, s50, s200, volHi: hiHalf(rv), trendHi: hiHalf(ts), ret21: c.map((x, i) => (i >= 21 ? x / c[i - 21] - 1 : NaN)), first: d[0].date, last: d[n - 1].date };
}
const lastClosed = (Dd, s) => { let lo = 0, hi = Dd.n; while (lo < hi) { const m = (lo + hi) >> 1; if (Dd.e[m] <= s) lo = m + 1; else hi = m; } return lo - 1; };
// the book's own closed trades: SELF at time s = sum of the last 60 net R closed by s
function selfOf(book) { const E = [...book].sort((a, b) => a.exitT - b.exitT), ex = E.map((t) => t.exitT), pre = [0]; for (const t of E) pre.push(pre.at(-1) + t.net);
  return (s) => { let lo = 0, hi = ex.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ex[m] <= s) lo = m + 1; else hi = m; } return lo < 60 ? null : (pre[lo] - pre[lo - 60] >= 0 ? 1 : 0); }; }
// gate value at signal time s for a trade of side `side`: 1 = the condition is true, 0 = false, null = unknown
export function gateValue(g, M, X, self, s, side) {
  const k = lastClosed(M, s); if (k < 0) return null; const ok = (v) => (v === v && v != null);
  switch (g) {
    case 'A200': return ok(M.s200[k]) ? (M.c[k] > M.s200[k] ? 1 : 0) : null;
    case 'W200': return ok(M.s200[k]) ? ((M.c[k] > M.s200[k] ? 1 : -1) === side ? 1 : 0) : null;
    case 'X50': return ok(M.s200[k]) && ok(M.s50[k]) ? (M.s50[k] > M.s200[k] ? 1 : 0) : null;
    case 'VOL': return M.volHi[k];
    case 'TREND': return M.trendHi[k];
    case 'SELF': return self(s);
    case 'MOM': return ok(M.ret21[k]) && M.ret21[k] !== 0 ? (Math.sign(M.ret21[k]) === side ? 1 : 0) : null;
    case 'XMOM': { const j = lastClosed(X, s); return j >= 0 && ok(X.ret21[j]) ? (X.ret21[j] > 0 ? 1 : 0) : null; }
  }
}

// ─── measures ───
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null), r4 = (x) => (x == null || !Number.isFinite(x) ? x ?? null : +x.toFixed(4));
const ym = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const inP = (L, [a, b]) => L.filter((t) => t.ts >= a && t.ts < b);
export function measure(T, [a, b], last, key = 'net') {
  const m = new Map(); let tot = 0; for (const t of T) { const r = t[key] * (t.w ?? 1); tot += r; m.set(ym(t.ts), (m.get(ym(t.ts)) || 0) + r); }
  const v = []; for (let k = ym(a); k <= ym(Math.min(b, last) - 1); k++) v.push(m.get(k) || 0);
  const mu = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  let eq = 0, pk = 0, dd = 0; for (const t of [...T].sort((p, q) => p.exitT - q.exitT)) { eq += t[key] * (t.w ?? 1); pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  const side = (s) => { const q = T.filter((t) => t.side === s); return { n: q.length, net: r4(mean(q.map((t) => t[key]))) }; };
  return { n: T.length, net: r4(mean(T.map((t) => t[key]))), total: r4(tot), monthT: sd > 0 ? r4(mu / (sd / Math.sqrt(v.length))) : null, maxDD: r4(dd), buys: side(1), sells: side(-1) };
}
export function welch(a, b) { if (a.length < 3 || b.length < 3) return null; const ma = mean(a), mb = mean(b), va = a.reduce((s, x) => s + (x - ma) ** 2, 0) / (a.length - 1), vb = b.reduce((s, x) => s + (x - mb) ** 2, 0) / (b.length - 1);
  return (ma - mb) / Math.sqrt(va / a.length + vb / b.length); }
export const pOne = (t) => { if (t == null) return 1; const z = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * z), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z); return t > 0 ? (1 - e) / 2 : (1 + e) / 2; };
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

// ─── one book ───
function study(name, book, flipped, M, X, last, seed) {
  const self = selfOf(book), PN = Object.keys(P), out = { base: {}, base2x: {}, gates: {} };
  for (const p of PN) { out.base[p] = measure(inP(book, P[p]), P[p], last); out.base2x[p] = measure(inP(book, P[p]), P[p], last, 'net2'); }
  for (const g of GATES) {
    const tag = (t) => gateValue(g, M, X, self, t.sig, t.side), T = book.map((t) => ({ ...t, v: tag(t) })), known = T.filter((t) => t.v != null);
    const S1 = inP(known, P.S).filter((t) => t.v === 1), S0 = inP(known, P.S).filter((t) => t.v === 0);
    const tradeV = mean(S1.map((t) => t.net)) >= mean(S0.map((t) => t.net)) ? 1 : 0, G = { tradeHalf: tradeV === 1 ? 'in' : 'out', unknown: {}, share: {}, periods: {} };
    for (const p of PN) { const all = inP(T, P[p]), k = all.filter((t) => t.v != null), tr = k.filter((t) => t.v === tradeV), sa = k.filter((t) => t.v !== tradeV);
      G.unknown[p] = all.length - k.length; G.share[p] = r4(tr.length / Math.max(1, k.length));
      // the book with the gate: unknown trades are taken as usual
      const gated = all.filter((t) => t.v !== (1 - tradeV)), reduced = all.map((t) => ({ ...t, w: t.v === 1 - tradeV ? 0.5 : 1 }));
      G.periods[p] = { trade: measure(tr, P[p], last), standAside: measure(sa, P[p], last), trade2x: measure(tr, P[p], last, 'net2'), standAside2x: measure(sa, P[p], last, 'net2'),
        welchT: r4(welch(tr.map((t) => t.net), sa.map((t) => t.net))),
        bookGated: (({ n, total, maxDD, monthT }) => ({ n, total, maxDD, monthT }))(measure(gated, P[p], last)),
        bookReduced: (({ total, maxDD, monthT }) => ({ total, maxDD, monthT }))(measure(reduced, P[p], last)) }; }
    const J = G.periods.J; G.p = r4(pOne(J.welchT));
    // time-shift placebo on J
    const [a, b] = P.J, span = b - a, r = rng(seed + GATES.indexOf(g)), jt = inP(T, P.J).filter((t) => t.v != null); let ge = 0, draws = 0;
    for (let d = 0; d < 500; d++) { const off = 60 * DAY + r() * (span - 120 * DAY), tr = [], sa = [];
      for (const t of jt) { const s2 = a + ((t.sig - a + off) % span), v = gateValue(g, M, X, self, s2, t.side); if (v == null) continue; (v === tradeV ? tr : sa).push(t.net); }
      const tt = welch(tr, sa); if (tt == null) continue; draws++; if (tt >= J.welchT) ge++; }
    G.placebo = { draws, p: r4(ge / Math.max(1, draws)) };
    // side-flipped twin on J: the reversed trades, the same gate (side gates read the reversed side), the same halves
    const F = inP(flipped, P.J).map((t) => ({ ...t, v: gateValue(g, M, X, self, t.sig, t.side) })).filter((t) => t.v != null), ft = F.filter((t) => t.v === tradeV), fs_ = F.filter((t) => t.v !== tradeV);
    G.flipTwin = { trade: { n: ft.length, net: r4(mean(ft.map((t) => t.net))) }, standAside: { n: fs_.length, net: r4(mean(fs_.map((t) => t.net))) }, welchT: r4(welch(ft.map((t) => t.net), fs_.map((t) => t.net))) };
    out.gates[g] = G; console.error(name, g, G.tradeHalf, 'S', G.periods.S.trade.net, G.periods.S.standAside.net, 'J', J.trade.net, J.standAside.net, 't', J.welchT, 'plac', G.placebo.p);
  }
  const hp = holm(GATES.map((g) => out.gates[g].p));
  GATES.forEach((g, i) => { const G = out.gates[g], J = G.periods.J; G.holm = r4(hp[i]);
    G.holds = (J.welchT ?? -9) >= 2 && J.trade.net > 0 && G.holm < 0.05;
    G.proposal = G.holds && J.trade2x.net > 0 && G.placebo.p < 0.10; });
  out.held = GATES.filter((g) => out.gates[g].holds); out.proposal = GATES.filter((g) => out.gates[g].proposal);
  return out;
}

if (process.argv[1]?.endsWith('obsidian-regime-gate/gate.mjs')) {
  const t0 = Date.now(), dir = process.argv[2], extra = process.argv[3] || null, res = { study: 'obsidian-regime-gate', built: '2026-12-05', periods: P, gates: GATES, checks: {}, books: {} };
  let nm5 = nasLoad(dir); const nasDaily = dailyOf(nm5);
  // gold
  let gm5 = goldLoad(dir, Infinity, extra).filter((b) => b.t >= U(2018, 5)); const goldDaily = dailyOf(gm5), gLast = gm5.at(-1).t + 300;
  const gb = goldBook(gm5.filter((b) => b.t >= U(2019, 3)), false); console.error('gold book', gb.length, (Date.now() - t0) / 1000);
  // check against the drawdown study's own list, fills from 2021-02-01 to 2023-12-31
  { const ref = refObsTrades(gm5.filter((b) => b.t >= U(2019, 3))).map((t) => ({ rule: t.rule, ts: t.ts, side: t.side, net: refNetOf(t, t.run({}), 1) })), w = [U(2021, 1), U(2024)];
    const A = inP(gb, w), B = inP(ref, w), key = (t) => t.rule + ':' + t.ts + ':' + t.side, mB = new Map(B.map((t) => [key(t), t.net])); let same = 0, worst = 0;
    for (const t of A) if (mB.has(key(t))) { same++; worst = Math.max(worst, Math.abs(mB.get(key(t)) - t.net)); }
    res.checks.gold = { mine: { n: A.length, net: r4(mean(A.map((t) => t.net))) }, drawdownStudy: { n: B.length, net: r4(mean(B.map((t) => t.net))) }, matched: same, worstNetDiff: worst };
    console.error('gold check', JSON.stringify(res.checks.gold)); }
  const gbF = goldBook(gm5.filter((b) => b.t >= U(2019, 3)), true); console.error('gold flipped', gbF.length, (Date.now() - t0) / 1000);
  res.data = { gold: { first: goldDaily.first, last: new Date(gLast * 1000).toISOString() } };
  gm5 = null;
  res.books.gold = study('gold', gb, gbF, goldDaily, nasDaily, gLast, 101);
  // Nasdaq book O
  const nLast = nm5.at(-1).t + 300, set = nasSet(nm5); nm5 = null;
  const nb = nasBook(set, false); console.error('nas book', nb.length, (Date.now() - t0) / 1000);
  { const A = inP(nb, [U(2020), U(2024)]); res.checks.nasdaq = { mine: { n: A.length, total: r4(A.reduce((s, t) => s + t.net, 0)) }, drawdownStudy: { n: 3182, total: -135.539 } }; console.error('nas check', JSON.stringify(res.checks.nasdaq)); }
  const nbF = nasBook(set, true); console.error('nas flipped', nbF.length, (Date.now() - t0) / 1000);
  res.data.nasdaq = { last: new Date(nLast * 1000).toISOString() };
  res.books.nasdaqO = study('nasO', nb, nbF, nasDaily, goldDaily, nLast, 202);
  res.verdict = res.books.gold.held.length || res.books.nasdaqO.held.length ? 'PASS' : 'FAIL'; res.seconds = (Date.now() - t0) / 1000;
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(res.verdict, 'gold held', res.books.gold.held, 'proposal', res.books.gold.proposal, '| nasO held', res.books.nasdaqO.held, 'proposal', res.books.nasdaqO.proposal);
}
