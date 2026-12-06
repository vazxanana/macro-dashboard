// systems-combination-matrix: our own signal sources as confirmation of each other (PREREGISTRATION.md, 5 Dec 2026).
//   node --max-old-space-size=6000 study.mjs sources <edge-data dir> <extra gold file> <work dir>   every source's trades -> <work>/sources.json
//   node study.mjs report <work dir>                                                                  tags, tests -> result.json (+ RESULT tables on stdout)
// Every source is rebuilt with the repository's committed code (imported); nothing here changes a rule. ENG = setups-promote/replay.mjs
// run unchanged into <work>/eng/xau_<year>.json (see PREREGISTRATION.md). No ICT anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PER = { E: [U(2021), U(2025)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] };   // each market's own end (END) cuts C
export const END = { xau: U(2026, 10), nas: U(2026, 10, 24) };   // gold: ENG's candles end 2026-10-31; Nasdaq: its last candle (2026-11-23)
export const GOLD = ['OBS', 'DOM', 'VB', 'BOS', 'EGD', 'MSD', 'ENG'], NAS = ['ONQ', 'NQ2'];
export const SKIP = new Set(['OBS|ENG']);   // the sister study's pair
const COST = 0.30, FINL = FIN.xau.long;
const goldNet = (side, entry, r0, t, endT, R, k) => R - k * COST / r0 - (side > 0 ? k * nights(t, endT) * FINL * entry / r0 : 0);

// ─── sources ───
async function sources(dataDir, extra, work) {
  const { goldLists, nasLists, gate } = await import('../systems-book-sizing/lists.mjs');
  const t0 = Date.now(), lap = (w) => console.error(w, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  const g = goldLists(dataDir, extra); lap('gold lists'); const a1 = process.argv[1]; process.argv[1] = 'lists';   // the Nasdaq study's source runs its own main when argv[1] ends in study.mjs (as this file does)
  const n = await nasLists(dataDir); process.argv[1] = a1; lap('nas lists');
  const lists = { ...g.lists, ...n.lists }, gt = gate(lists); console.error('gate', JSON.stringify(gt));
  if (Object.values(gt).some((s) => !s.D.ok || !s.C.ok)) { fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify({ stopped: 'gate', gate: gt }, null, 1)); process.exit(1); }
  const out = { gate: gt, src: {} };
  for (const [s, L] of Object.entries(lists)) out.src[s] = L.map((t) => ({ t: t.ts, x: t.exitT, side: t.side > 0 ? 1 : -1, net: t.net, net2: t.net2, rule: t.rule }));
  // the desks: candles from the same 5-minute gold list
  const { load } = await import('../gold-robust-search/search.mjs'), K = await import('../_lib/edgekit.mjs');
  const m5 = load(dataDir, Infinity, extra).filter((b) => b.t >= U(2019) && b.t < END.xau);
  const desk = (a) => a.map((b) => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }));
  const B = { '5m': desk(m5), '15m': desk(K.resample(m5, 900)), '30m': desk(K.resample(m5, 1800)), '1h': desk(K.resample(m5, 3600)), '4h': desk(K.resample(m5, 14400)), '1d': desk(K.dailyNY(m5)) };
  const { egTrades, msnrTrades } = await import('../../../council/edge-desks.mjs'), EM = await import('../../../council/eg-methods.mjs');
  const o = { from: U(2020), market: 'xau' }, row = (tr, read) => ({ t: tr.t, x: tr.endT, side: tr.side, entry: tr.entry, stop: tr.stop, r0: tr.r0, R: tr.R, rule: read + ':' + (tr.kind || ''), status: tr.status });
  const eg = [], ms = [];
  for (const [read, f] of [['eg', () => egTrades(B, o)], ['method', () => EM.methodTrades(B, o)], ['sop3', () => EM.sopTrades3(B, o)], ['ef', () => EM.efTrades(B, o)]]) { const r = f(); lap(read + ' ' + r.length); eg.push(...r.map((tr) => row(tr, read))); }
  for (const [read, f] of [['msnr', () => msnrTrades(B, o)], ['snr', () => EM.snrTrades(B, o)]]) { const r = f(); lap(read + ' ' + r.length); ms.push(...r.map((tr) => row(tr, read))); }
  const fin = (L) => L.filter((r) => r.status !== 'open' && r.R != null && r.x != null && r.r0 > 0 && r.side * (r.entry - r.stop) > 0)
    .map((r) => ({ t: r.t, x: r.x, side: r.side, net: goldNet(r.side, r.entry, r.r0, r.t, r.x, r.R, 1), net2: goldNet(r.side, r.entry, r.r0, r.t, r.x, r.R, 2), gross: r.R, rule: r.rule })).sort((a, b) => a.t - b.t);
  out.src.EGD = fin(eg); out.src.MSD = fin(ms);
  out.deskOpen = { EGD: eg.filter((r) => r.status === 'open').length, MSD: ms.filter((r) => r.status === 'open').length };
  // ENG: the replay's rows kept as setups-promote/analyze.mjs keeps them
  const CUR = { rscalp: (x) => x.session !== 'newyork' && x.rr >= 3, intraday: (x) => x.d1 === 'against' && x.rr <= 10 && x.session !== 'asia', rintra: (x) => x.session !== 'late',
    swing: (x) => x.d1 === 'against', position: () => false, m30m1: (x) => x.d1 === 'with', scalp: (x) => x.d1 === 'against' && x.session !== 'asia' && x.session !== 'overlap', rswing: () => true };
  const eng = [];
  for (const f of fs.readdirSync(path.join(work, 'eng')).filter((f) => /^xau_\d{4}\.json$/.test(f)).sort()) { const j = JSON.parse(fs.readFileSync(path.join(work, 'eng', f), 'utf8'));
    for (const r of j.rows) { const x = Object.fromEntries(j.cols.map((c, i) => [c, r[i]]));
      if (x.status !== 'closed' || x.R == null || !(x.rr >= 1.2) || x.dupScalp || !CUR[x.k](x)) continue;
      const side = x.side === 'buy' ? 1 : -1; eng.push({ t: x.filled, x: x.closed, side, net: goldNet(side, x.entry, x.r0, x.filled, x.closed, x.R, 1), net2: goldNet(side, x.entry, x.r0, x.filled, x.closed, x.R, 2), gross: x.R, rule: 'eng:' + x.k }); } }
  out.src.ENG = eng.sort((a, b) => a.t - b.t);
  out.counts = Object.fromEntries(Object.entries(out.src).map(([s, L]) => [s, Object.fromEntries([2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => [y, L.filter((t) => t.t >= U(y) && t.t < U(y + 1)).length]))]));
  console.error(JSON.stringify(out.counts));
  fs.writeFileSync(path.join(work, 'sources.json'), JSON.stringify(out));
}

// ─── statistics ───
function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const v of c) s += v / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
  for (let m = 1; m <= 200; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break; } return h; }
function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
export const pOne = (t, df) => !Number.isFinite(t) || !(df > 0) ? null : t > 0 ? 0.5 * ibeta(df / 2, 0.5, df / (df + t * t)) : 1 - 0.5 * ibeta(df / 2, 0.5, df / (df + t * t));
const mean = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const vr = (a) => { if (a.length < 2) return null; const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1); };
export function welch(a, b) { if (a.length < 2 || b.length < 2) return { t: null, df: null, p: null, diff: a.length && b.length ? mean(a) - mean(b) : null };
  const va = vr(a) / a.length, vb = vr(b) / b.length, se = Math.sqrt(va + vb), t = se > 0 ? (mean(a) - mean(b)) / se : null, df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1));
  return { t, df, p: pOne(t, df), diff: mean(a) - mean(b) }; }
const monthT = (L, key = 'net') => { const m = new Map(); for (const x of L) { const k = new Date(x.t * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x[key]); } const v = [...m.values()]; if (v.length < 2) return null; const s = Math.sqrt(vr(v)); return s > 0 ? mean(v) / (s / Math.sqrt(v.length)) : null; };
export function holm(ps) { const o = ps.map((p, i) => [p == null ? 1 : p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, (ps.length - r) * p)); out[i] = run; }); return out; }
export function bh(ps, q = 0.05) { const o = ps.map((p, i) => [p == null ? 1 : p, i]).sort((a, b) => a[0] - b[0]), m = ps.length; let kmax = -1; o.forEach(([p], r) => { if (p <= q * (r + 1) / m) kmax = r; });
  const out = new Array(m).fill(false); for (let r = 0; r <= kmax; r++) out[o[r][1]] = true; return out; }

// ─── the tag ───
const nyOff = (t) => { const d = new Date(t * 1000), y = d.getUTCFullYear(), m2 = new Date(Date.UTC(y, 2, 1)).getUTCDay(), n1 = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  const a = Date.UTC(y, 2, 1 + ((7 - m2) % 7) + 7, 7) / 1000, b = Date.UTC(y, 10, 1 + ((7 - n1) % 7), 6) / 1000; return t >= a && t < b ? 4 : 5; };
// the start of t's New York trading day: the last 17:00 New York at or before t; a Friday-17:00-to-Sunday start is the Sunday reopen's (Monday's) day
export function nyDayStart(t) { const off = nyOff(t), local = t - off * 3600, day = Math.floor((local - 17 * 3600) / 86400); return day * 86400 + 17 * 3600 + off * 3600; }
export const WIN = { W4: (t) => t - 4 * 3600, WD: (t) => nyDayStart(t) };
// B's fills as sorted times; the most recent fill(s) strictly before tA and at or after lo
function lastIn(B, lo, tA) { let a = 0, b = B.length; while (a < b) { const m = (a + b) >> 1; if (B[m].t < tA) a = m + 1; else b = m; } const i = a - 1; if (i < 0 || B[i].t < lo) return 0;
  const tt = B[i].t; let s = 0; for (let j = i; j >= 0 && B[j].t === tt; j--) s |= B[j].side > 0 ? 1 : 2; return s; }   // bit 1 = buy, bit 2 = sell
export function tag(A, B, win) { return A.map((x) => { const s = lastIn(B, win(x.t), x.t); if (!s) return 'alone'; const same = x.side > 0 ? 1 : 2; return s === same ? 'conf' : 'confl'; }); }
const shift = (B, d) => B.map((b) => ({ ...b, t: b.t + d })).sort((a, b) => a.t - b.t);
const flip = (B) => B.map((b) => ({ ...b, side: -b.side }));

function cells(A, tags, key) { const out = {};
  for (const [p, [a, b]] of Object.entries(PER)) { const pick = (c) => A.filter((x, i) => tags[i] === c && x.t >= a && x.t < Math.min(b, x.end));
    const C = pick('conf'), L = pick('alone'), X = pick('confl'), v = (S) => S.map((x) => x[key]), w = welch(v(C), v(L)), wx = welch(v(X), v(L));
    out[p] = { n: C.length + L.length + X.length, nConf: C.length, nAlone: L.length, nConfl: X.length, conf: mean(v(C)), alone: mean(v(L)), confl: mean(v(X)), t: w.t, df: w.df, p: w.p, diff: w.diff, tConfl: wx.t,
      mtConf: monthT(C, key), buys: { conf: mean(v(C.filter((x) => x.side > 0))), nConf: C.filter((x) => x.side > 0).length, alone: mean(v(L.filter((x) => x.side > 0))), nAlone: L.filter((x) => x.side > 0).length },
      sells: { conf: mean(v(C.filter((x) => x.side < 0))), nConf: C.filter((x) => x.side < 0).length, alone: mean(v(L.filter((x) => x.side < 0))), nAlone: L.filter((x) => x.side < 0).length } }; }
  return out; }
const rawPass = (c) => c.E.t != null && c.C.t != null && c.E.t >= 2 && c.C.t >= 2 && c.D.diff != null && c.D.diff > 0;

function report(work) {
  const S = JSON.parse(fs.readFileSync(path.join(work, 'sources.json'), 'utf8')), src = {};
  for (const [s, L] of Object.entries(S.src)) { const mk = NAS.includes(s) ? 'nas' : 'xau'; src[s] = L.filter((x) => x.t >= U(2020) && x.t < END[mk]).map((x) => ({ ...x, end: END[mk] })); }
  const rows = [];
  for (const [mk, list] of [['xau', GOLD], ['nas', NAS]]) {
    for (const a of list) for (const b of list) if (a !== b && !SKIP.has(a + '|' + b)) rows.push({ mk, a, b, kind: 'pair' });
    if (list.length > 2) for (const a of list) rows.push({ mk, a, b: 'AGREE2', kind: 'agree2' }); }
  // AGREE2: k = distinct other sources whose most recent fill in the window is on A's side; compared with no other fill at all
  const agreeTags = (A, others, win) => { const T = others.map((B) => tag(A, B, win)); return A.map((x, i) => { const k = T.filter((t) => t[i] === 'conf').length, any = T.some((t) => t[i] !== 'alone'); return k >= 2 ? 'conf' : !any ? 'alone' : 'other'; }); };
  const tests = [];
  for (const r of rows) for (const [wn, win] of Object.entries(WIN)) {
    const A = src[r.a], list = r.mk === 'xau' ? GOLD : NAS, others = list.filter((s) => s !== r.a);
    const tg = (mod) => r.kind === 'pair' ? tag(A, mod(src[r.b]), win) : agreeTags(A, others.map((s) => mod(src[s])), win);
    const real = tg((B) => B), sh = tg((B) => shift(B, 3 * 86400)), fl = tg(flip);
    tests.push({ mk: r.mk, a: r.a, b: r.b, win: wn, real: cells(A, real, 'net'), real2: cells(A, real, 'net2'), shift: cells(A, sh, 'net'), flip: cells(A, fl, 'net') }); }
  const hE = holm(tests.map((x) => x.real.E.p)), hC = holm(tests.map((x) => x.real.C.p)), bE = bh(tests.map((x) => x.real.E.p)), bC = bh(tests.map((x) => x.real.C.p));
  tests.forEach((x, i) => { const c = x.real; x.holmE = hE[i]; x.holmC = hC[i]; x.bhE = bE[i]; x.bhC = bC[i];
    x.why = [];
    if (!(c.E.nConf >= 20 && c.E.nAlone >= 20 && c.C.nConf >= 20 && c.C.nAlone >= 20)) x.why.push('n');
    if (!(c.E.t >= 2 && c.C.t >= 2)) x.why.push('t');
    if (!(x.holmE < 0.05 && x.holmC < 0.05)) x.why.push('holm');
    if (!(c.D.diff > 0)) x.why.push('D sign');
    if (!(c.E.conf > 0 && c.C.conf > 0)) x.why.push('confirmed not > 0');
    x.placeboShift = rawPass(x.shift); x.placeboFlip = rawPass(x.flip);
    if (x.placeboShift || x.placeboFlip) x.why.push('placebo');
    x.pass = x.why.length === 0; });
  const passed = tests.filter((x) => x.pass);
  const r4 = (v) => v == null || !Number.isFinite(v) ? null : +v.toFixed(4);
  const slim = (o) => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'number' ? r4(v) : v));
  const sys = Object.fromEntries(Object.entries(src).map(([s, L]) => [s, Object.fromEntries(Object.entries(PER).map(([p, [a, b]]) => { const T = L.filter((x) => x.t >= a && x.t < Math.min(b, x.end)); return [p, { n: T.length, net: r4(mean(T.map((x) => x.net))), net2: r4(mean(T.map((x) => x.net2))), mt: r4(monthT(T)) }]; }))]));
  const res = { study: 'systems-combination-matrix', built: new Date().toISOString().slice(0, 10), preregistration: 'PREREGISTRATION.md', periods: { E: '2021-01-01..2024-12-31', D: '2024-01-01..2025-06-30', C: '2025-07-01..2026-10-31 (gold) / 2026-11-23 (Nasdaq)' },
    gate: S.gate, counts: S.counts, deskOpen: S.deskOpen, systems: sys, nTests: tests.length, nPass: passed.length, passed: passed.map((x) => `${x.a}|${x.b} ${x.win}`),
    nRawE: tests.filter((x) => x.real.E.t >= 2).length, nRawC: tests.filter((x) => x.real.C.t >= 2).length, nRawBoth: tests.filter((x) => rawPass(x.real)).length,
    nBhBoth: tests.filter((x) => x.bhE && x.bhC).length, nPlaceboShift: tests.filter((x) => x.placeboShift).length, nPlaceboFlip: tests.filter((x) => x.placeboFlip).length,
    tests: slim(tests) };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res));
  console.log(JSON.stringify({ nTests: res.nTests, nPass: res.nPass, passed: res.passed, nRawE: res.nRawE, nRawC: res.nRawC, nRawBoth: res.nRawBoth, nBhBoth: res.nBhBoth, shift: res.nPlaceboShift, flip: res.nPlaceboFlip }));
  console.log(JSON.stringify(sys));
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'sources') await sources(...args);
else if (cmd === 'report') report(...args);
