// weekly-profile-recent: ICT weekly profiles (Monday / Tuesday raid of last week's extreme, the Wednesday reversal) on gold and
// the Nasdaq 100 CFD, chosen on 2024-01..2025-06, judged on 2025-07..end. PREREGISTRATION.md (committed alone first) fixes it all.
//   node research/edge/weekly-profile-recent/study.mjs <cache dir> <extra gold file>   -> result.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { clean } from '../gold-robust-search/search.mjs';
import { nyOffsetH, pFromT, holm } from '../_lib/edgekit.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
const PER = { before: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] };
const MK = {
  xau: { cost: () => 0.30, fin: (px) => FIN.xau.long * px },
  nas100: { cost: (px) => 2.7e-5 * px, fin: () => 0.62 },
};
const DAYN = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function load(dir, mk, extra) { let m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) m5.push({ t, o, h, l, c }); }
  if (extra) m5 = JSON.parse(zlib.gunzipSync(fs.readFileSync(extra))).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c })).concat(m5);
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }

// New York trading day of a moment: day number (UTC days since epoch of the date the day ends on), weekday 1-5, or null (Saturday)
function nyDay(t) { const off = nyOffsetH(t); let key = Math.floor((t - off * 3600 + 7 * 3600) / 86400);
  const wd = new Date(key * 86400e3).getUTCDay(); if (wd === 6) return null; if (wd === 0) key += 1;
  return { key, wd: wd === 0 ? 1 : wd, nyHour: new Date((t - off * 3600) * 1000).getUTCHours() }; }

// weeks: { mon, days: Map wd -> {i0, i1} (5-minute index range), i0, i1, h, l, o, c, h1: [{t,o,h,l,c,i0,i1,wd}] }
function weeks(m5) { const W = []; let cur = null;
  for (let i = 0; i < m5.length; i++) { const b = m5[i], d = nyDay(b.t); if (!d) { b.skip = true; continue; }
    b.wd = d.wd; b.nyHour = d.nyHour; const mon = d.key - (d.wd - 1);
    if (!cur || cur.mon !== mon) { cur = { mon, days: new Map(), i0: i, i1: i, h: b.h, l: b.l, o: b.o, c: b.c, h1: [] }; W.push(cur); }
    cur.i1 = i; if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c;
    const dd = cur.days.get(d.wd); if (!dd) cur.days.set(d.wd, { i0: i, i1: i, h: b.h, l: b.l, o: b.o, c: b.c }); else { dd.i1 = i; if (b.h > dd.h) dd.h = b.h; if (b.l < dd.l) dd.l = b.l; dd.c = b.c; }
    const hk = Math.floor(b.t / 3600) * 3600, last = cur.h1[cur.h1.length - 1];
    if (!last || last.t !== hk) cur.h1.push({ t: hk, o: b.o, h: b.h, l: b.l, c: b.c, i0: i, i1: i, wd: d.wd });
    else { last.i1 = i; if (b.h > last.h) last.h = b.h; if (b.l < last.l) last.l = b.l; last.c = b.c; } }
  for (let k = 0; k < W.length; k++) { const w = W[k], p = W[k - 1];
    w.prev = p && p.mon === w.mon - 7 && p.days.size >= 3 ? p : null; }
  return W; }

// one trade from 5-minute index e (entry at its open) to the week's last candle; side +1 buy / -1 sell
function run(m5, w, e, side, stop, target, mk, k = 1) { const entry = m5[e].o, dist = Math.abs(entry - stop), spec = MK[mk];
  let exit = null, xi = w.i1, how = 'time';
  for (let i = e; i <= w.i1; i++) { const b = m5[i]; if (b.skip) continue;
    if (side > 0 ? b.l <= stop : b.h >= stop) { exit = side > 0 ? Math.min(b.o, stop) : Math.max(b.o, stop); xi = i; how = 'stop'; break; }
    if (side > 0 ? b.h >= target : b.l <= target) { exit = target; xi = i; how = 'target'; break; } }
  if (exit == null) exit = m5[w.i1].c;
  const cost = spec.cost(entry), nn = side > 0 ? nights(m5[e].t, m5[xi].t + 300) : 0, fin = nn * spec.fin(entry);
  const gross = (exit - entry) * side / dist;
  return { ts: m5[e].t, side, entry, stop, target, dist, exit, how, nights: nn, gross, net: gross - k * (cost + fin) / dist }; }

function valid(m5, w, e, side, stop, target, mk) { if (e == null || e > w.i1) return false; const b = m5[e];
  if (b.wd === 5 && b.nyHour >= 16) return false; const entry = b.o, dist = Math.abs(entry - stop);
  if (!(dist > 0) || (side > 0 ? entry <= stop : entry >= stop)) return false; if (MK[mk].cost(entry) > 0.5 * dist) return false;
  if (side > 0 ? entry >= target : entry <= target) return false; return true; }

// raid of level `lv` on side (buy: low below lv; sell: high above) among H1 candles hs[from..], then a close back inside
function raidSignal(hs, startOk, lvBuy, lvSell, maxWait, sigOk) { let best = null;
  for (const [side, lv] of [[1, lvBuy], [-1, lvSell]]) { if (lv == null) continue;
    const r = hs.findIndex((x) => startOk(x) && (side > 0 ? x.l < lv : x.h > lv)); if (r < 0) continue;
    for (let j = r + 1; j <= Math.min(r + maxWait, hs.length - 1); j++) { if (!sigOk(hs[j])) break;
      if (side > 0 ? hs[j].c > lv : hs[j].c < lv) { let ext = side > 0 ? Infinity : -Infinity;
        for (let q = r; q <= j; q++) ext = side > 0 ? Math.min(ext, hs[q].l) : Math.max(ext, hs[q].h);
        const s = { side, r, j, ext, sweepT: hs[r].t }; if (!best || j < best.j) best = s; break; } } }
  return best; }

function signals(m5, W, mk) { const out = { 'A-T1': [], 'A-T2': [], 'B-T1': [], 'B-T2': [], 'C-T1': [], 'C-T2': [] }, aInfo = [];
  for (const w of W) { const hs = w.h1, P = w.prev, mon = w.days.get(1), tue = w.days.get(2); if (!hs.length) continue;
    const firstOf = (wd) => hs.findIndex((x) => x.wd === wd);
    const nextOpen = (j) => (hs[j + 1] ? hs[j + 1].i0 : null);
    // Family A
    if (P) { const sig = raidSignal(hs, (x) => x.wd <= 2, P.l, P.h, 12, (x) => x.wd <= 2);
      if (sig) { const e = nextOpen(sig.j), b = MK[mk].cost(e != null ? m5[e].o : 0), stop = sig.ext - sig.side * b;
        for (const [name, tg] of [['A-T1', sig.side > 0 ? P.h : P.l], ['A-T2', null]]) { const entry = e != null ? m5[e].o : 0;
          const target = tg != null ? tg : entry + sig.side * 2 * Math.abs(entry - stop);
          if (valid(m5, w, e, sig.side, stop, target, mk)) out[name].push({ w, e, side: sig.side, stop, target }); }
        // did the sweep extreme stay the week's extreme?
        aInfo.push({ ts: hs[sig.r].t, side: sig.side, held: sig.side > 0 ? w.l >= sig.ext : w.h <= sig.ext, full: w.days.size === 5 }); } }
    // Families B and C need Monday and Tuesday
    if (mon && tue) { const mh = Math.max(mon.h, tue.h), ml = Math.min(mon.l, tue.l), wi = firstOf(3);
      if (wi >= 0) { const e = hs[wi].i0, side = tue.c > (mh + ml) / 2 ? 1 : -1, b = MK[mk].cost(m5[e].o), stop = side > 0 ? ml - b : mh + b;
        for (const [name, tg] of [['B-T1', P ? (side > 0 ? P.h : P.l) : null], ['B-T2', null]]) { if (name === 'B-T1' && tg == null) continue;
          const entry = m5[e].o, target = tg != null ? tg : entry + side * 2 * Math.abs(entry - stop);
          if (valid(m5, w, e, side, stop, target, mk)) out[name].push({ w, e, side, stop, target }); }
        const sig = raidSignal(hs.slice(wi), (x) => x.wd === 3, ml, mh, 8, () => true);
        if (sig) { const j = sig.j + wi, nx = hs[j + 1], e2 = nx ? nx.i0 : null, b2 = MK[mk].cost(e2 != null ? m5[e2].o : 0), stop2 = sig.ext - sig.side * b2;
          for (const [name, tg] of [['C-T1', sig.side > 0 ? mh : ml], ['C-T2', null]]) { const entry = e2 != null ? m5[e2].o : 0;
            const target = tg != null ? tg : entry + sig.side * 2 * Math.abs(entry - stop2);
            if (valid(m5, w, e2, sig.side, stop2, target, mk)) out[name].push({ w, e: e2, side: sig.side, stop: stop2, target }); } } } } }
  return { out, aInfo }; }

function tradesOf(m5, sigs, mk, k = 1, flip = false) { return sigs.map((s) => { if (!flip) return run(m5, s.w, s.e, s.side, s.stop, s.target, mk, k);
  const entry = m5[s.e].o, side = -s.side; return run(m5, s.w, s.e, side, entry + (entry - s.stop), entry + (entry - s.target), mk, k); }); }

function stats(T, [from, to]) { T = T.filter((x) => x.ts >= from && x.ts < to); const last = T.length ? Math.max(...T.map((x) => x.ts)) : from;
  const end = Math.min(to - 1, Math.max(last, from)), n = T.length, mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const m = new Map(), y = new Map(); for (const x of T) { const d = new Date(x.ts * 1000), k = d.getUTCFullYear() * 12 + d.getUTCMonth();
    m.set(k, (m.get(k) || 0) + x.net); y.set(d.getUTCFullYear(), +((y.get(d.getUTCFullYear()) || 0) + x.net).toFixed(3)); }
  const a = new Date(from * 1000), b = new Date(end * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  const mu = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / Math.max(1, v.length - 1)), t = sd > 0 ? mu / (sd / Math.sqrt(v.length)) : 0;
  const p2 = pFromT(t, v.length - 1), p1 = p2 == null ? 1 : t > 0 ? p2 / 2 : 1 - p2 / 2;
  const side = (sd_) => { const S = T.filter((x) => x.side === sd_); return { n: S.length, net: +mean(S.map((x) => x.net)).toFixed(4) }; };
  return { n, net: +mean(T.map((x) => x.net)).toFixed(4), gross: +mean(T.map((x) => x.gross)).toFixed(4), win: n ? +(T.filter((x) => x.net > 0).length / n).toFixed(3) : 0,
    monthT: +t.toFixed(3), months: v.length, p1: +p1.toFixed(4), buys: side(1), sells: side(-1),
    stops: T.filter((x) => x.how === 'stop').length, targets: T.filter((x) => x.how === 'target').length, years: Object.fromEntries(y) }; }

function describe(W, m5, [from, to]) { const res = { all: { n: 0, hi: [0, 0, 0, 0, 0, 0], lo: [0, 0, 0, 0, 0, 0] } }; res.up = structuredClone(res.all); res.down = structuredClone(res.all);
  for (const w of W) { const t0 = m5[w.i0].t; if (t0 < from || t0 >= to || w.days.size !== 5) continue;
    let hi = null, lo = null; for (let i = w.i0; i <= w.i1; i++) { const b = m5[i]; if (b.skip) continue; if (b.h === w.h && hi == null) hi = b.wd; if (b.l === w.l && lo == null) lo = b.wd; }
    for (const g of ['all', w.c > w.days.get(1).o ? 'up' : 'down']) { res[g].n++; res[g].hi[hi]++; res[g].lo[lo]++; } }
  for (const g of Object.values(res)) { g.hiPct = Object.fromEntries(DAYN.slice(1).map((d, i) => [d, +(100 * g.hi[i + 1] / (g.n || 1)).toFixed(1)]));
    g.loPct = Object.fromEntries(DAYN.slice(1).map((d, i) => [d, +(100 * g.lo[i + 1] / (g.n || 1)).toFixed(1)])); delete g.hi; delete g.lo; }
  return res; }

const [dir, extra] = process.argv.slice(2); if (!dir) { console.error('usage: study.mjs <cache dir> <extra gold file>'); process.exit(1); }
const result = { study: 'weekly-profile-recent', asOf: '2026-12-05', periods: Object.fromEntries(Object.entries(PER).map(([k, [a, b]]) => [k, [new Date(a * 1000).toISOString().slice(0, 10), new Date(b * 1000).toISOString().slice(0, 10)]])),
  describe: {}, sweepHeld: {}, cells: {}, carried: [], judged: [] };
for (const mk of ['xau', 'nas100']) { const m5 = load(dir, mk, mk === 'xau' ? extra : null), W = weeks(m5);
  result.dataEnd = { ...(result.dataEnd || {}), [mk]: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 16) };
  result.describe[mk] = { before: describe(W, m5, PER.before), recent: describe(W, m5, [PER.D[0], PER.C[1]]) };
  const { out, aInfo } = signals(m5, W, mk);
  result.sweepHeld[mk] = Object.fromEntries(Object.entries(PER).map(([p, [a, b]]) => { const S = aInfo.filter((x) => x.ts >= a && x.ts < b);
    return [p, { n: S.length, heldPct: +(100 * S.filter((x) => x.held).length / (S.length || 1)).toFixed(1) }]; }));
  for (const [name, sigs] of Object.entries(out)) { const T1 = tradesOf(m5, sigs, mk), T2 = tradesOf(m5, sigs, mk, 2), TF = tradesOf(m5, sigs, mk, 1, true);
    const c = { mk, rule: name, control: name.startsWith('B') };
    for (const p of Object.keys(PER)) c[p] = { x1: stats(T1, PER[p]), x2: stats(T2, PER[p]), flip: stats(TF, PER[p]) };
    for (const p of Object.keys(PER)) { const S = T1.filter((x) => x.ts >= PER[p][0] && x.ts < PER[p][1]).sort((a, b) => b.net - a.net);   // the three best trades, and the mean without them
      c[p].top3 = S.slice(0, 3).map((x) => ({ day: new Date(x.ts * 1000).toISOString().slice(0, 13), side: x.side, net: +x.net.toFixed(2), how: x.how }));
      c[p].netWithoutTop3 = S.length > 3 ? +(S.slice(3).reduce((a, x) => a + x.net, 0) / (S.length - 3)).toFixed(4) : null; }
    result.cells[mk + ' ' + name] = c; } }
// choice on D
for (const [key, c] of Object.entries(result.cells)) { if (c.control) continue; const d = c.D.x1; if (d.n >= 15 && d.net > 0 && d.monthT >= 1.0) result.carried.push(key); }
const adj = holm(result.carried.map((k) => result.cells[k].C.x1.p1));
result.carried.forEach((key, i) => { const c = result.cells[key], C = c.C, ctrl = result.cells[c.mk + ' B-' + c.rule.split('-')[1]].C.x1;
  const lines = { n: C.x1.n >= 15, net: C.x1.net > 0, cost2x: C.x2.net > 0, holm: adj[i] < 0.05, flip: C.flip.net < C.x1.net, control: ctrl.net < C.x1.net };
  result.judged.push({ key, holmP: +adj[i].toFixed(4), lines, pass: Object.values(lines).every(Boolean) }); });
result.pass = result.judged.some((j) => j.pass);
fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(result, null, 1) + '\n');
for (const [key, c] of Object.entries(result.cells)) console.log(key.padEnd(16), ['before', 'D', 'C'].map((p) => `${p}: n ${c[p].x1.n} net ${c[p].x1.net} t ${c[p].x1.monthT} x2 ${c[p].x2.net} flip ${c[p].flip.net}`).join(' | '));
console.log('carried', result.carried, JSON.stringify(result.judged), 'PASS', result.pass);
