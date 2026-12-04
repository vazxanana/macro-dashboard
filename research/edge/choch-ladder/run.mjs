// research/edge/choch-ladder/run.mjs - the CHoCH ladder on gold (PREREGISTRATION.md). node run.mjs [out.json]
import fs from 'node:fs';
import { load, resample, holm, pFromT } from '../_lib/edgekit.mjs';

const FROM = '2020-01-01', TO = '2026-11-21', OOS = Date.UTC(2024, 0, 1) / 1000;
const COST = 0.30, LIFE = 48, NORM = 200;

// structure on closes, streaming: returns per-candle events and the swing lists
export function structure(B) {
  const C = B.map((b) => b.c); const n = C.length;
  const ev = []; const lows = [], highs = []; // confirmed swings {i, v}
  let tr = C[Math.min(10, n - 1)] > C[0] ? 1 : -1;
  let ext = 0, pbx = null, prot = 0, lastBo = null, sum = 0;
  const mv = new Array(n).fill(0);
  for (let j = 1; j < n; j++) {
    sum += Math.abs(C[j] - C[j - 1]); if (j > NORM) sum -= Math.abs(C[j - NORM] - C[j - NORM - 1]);
    mv[j] = sum / Math.min(j, NORM);
  }
  for (let j = 11; j < n; j++) {
    const c = C[j]; const better = tr === 1 ? c > C[ext] : c < C[ext];
    if (better) {
      if (pbx != null && Math.abs(C[ext] - C[pbx]) >= mv[j]) {
        ev.push({ j, k: 'BO', d: tr, lvl: C[ext], from: ext });
        (tr === 1 ? highs : lows).push({ i: ext, v: C[ext], at: j });
        (tr === 1 ? lows : highs).push({ i: pbx, v: C[pbx], at: j });
        prot = pbx; lastBo = ext;
      }
      ext = j; pbx = null;
    } else {
      if (pbx == null || (tr === 1 ? c < C[pbx] : c > C[pbx])) pbx = j;
      if ((tr === 1 && c < C[prot]) || (tr === -1 && c > C[prot])) {
        ev.push({ j, k: 'CHoCH', d: -tr, lvl: C[prot], head: ext, qm: lastBo });
        (tr === 1 ? highs : lows).push({ i: ext, v: C[ext], at: j });
        tr = -tr; const old = ext; prot = old; ext = j; pbx = null; lastBo = null;
      }
    }
  }
  return { ev, lows, highs };
}

export function bars() {
  const m5 = load('xau', '5m', { from: FROM, to: TO });
  return { m5, m15: resample(m5, 900), h1: resample(m5, 3600), h4: resample(m5, 14400) };
}

// one rung: entry timeframe X, target timeframe U
export function rung(X, U, m5, cost = COST, keep = null) {
  const SX = structure(X), SU = structure(U);
  const trades = []; let busyTo = -Infinity;
  const chochAgainst = SX.ev.filter((e) => e.k === 'CHoCH');
  let k5 = 0;
  for (const e of SX.ev) {
    if (e.k !== 'CHoCH' || e.qm == null) continue;
    const tC = X[e.j].e; if (tC <= busyTo) continue;
    const d = e.d; // trade direction: -1 sell after CHoCH down
    const qm = X[e.qm].c, headC = X[e.head].c;
    if (!(d === -1 ? qm > e.lvl && qm < headC : qm < e.lvl && qm > headC)) continue;
    let wick = d === -1 ? -Infinity : Infinity;
    for (let i = e.qm; i <= e.j; i++) wick = d === -1 ? Math.max(wick, X[i].h) : Math.min(wick, X[i].l);
    if (keep && !keep(e, d, X)) continue;
    const stop = wick - d * COST, risk = Math.abs(stop - qm);
    if (!(risk > 0)) continue;
    // target: newest confirmed U swing in the trade's direction, known by tC, beyond the entry, >= 1R
    const list = d === -1 ? SU.lows : SU.highs; let tgt = null;
    for (let q = list.length - 1; q >= 0; q--) {
      const s = list[q]; if (U[s.at].e > tC) continue;
      if (d === -1 ? s.v < qm : s.v > qm) { tgt = s.v; break; }
    }
    if (tgt == null || Math.abs(tgt - qm) < risk) continue;
    // order life: until LIFE X candles, an X close beyond the head, or a CHoCH the other way on X
    let endT = X[Math.min(e.j + LIFE, X.length - 1)].e;
    for (let i = e.j + 1; i < X.length && X[i].e <= endT; i++) if (d === -1 ? X[i].c > headC : X[i].c < headC) { endT = X[i].e; break; }
    const opp = chochAgainst.find((o) => o.j > e.j && o.d === -d);
    if (opp && X[opp.j].e < endT) endT = X[opp.j].e;
    // fill on M5
    while (k5 < m5.length && m5[k5].t < tC) k5++;
    let fill = -1;
    for (let i = k5; i < m5.length && m5[i].t < endT; i++) if (d === -1 ? m5[i].h >= qm : m5[i].l <= qm) { fill = i; break; }
    if (fill < 0) continue;
    // manage on M5: stop, target, or the next opposite CHoCH on X
    const oppAfter = chochAgainst.find((o) => o.d === -d && X[o.j].e > m5[fill].t);
    const exitT = oppAfter ? X[oppAfter.j].e : Infinity;
    let R = null, why = null, end = null;
    for (let i = fill; i < m5.length; i++) {
      const b = m5[i];
      if (b.e > exitT) { const px = X[oppAfter.j].c; R = d * (px - qm) / risk; why = 'choch'; end = exitT; break; }
      const hitS = d === -1 ? b.h >= stop : b.l <= stop;
      if (hitS) { const px = d === -1 ? Math.max(stop, i === fill ? stop : b.o) : Math.min(stop, i === fill ? stop : b.o); R = d * (px - qm) / risk; why = 'stop'; end = b.e; break; }
      if (i === fill) continue;
      const hitT = d === -1 ? b.l <= tgt : b.h >= tgt;
      if (hitT) { R = Math.abs(tgt - qm) / risk; why = 'target'; end = b.e; break; }
    }
    if (R == null) continue;
    const net = R - cost / risk;
    trades.push({ t: m5[fill].t, d, entry: qm, stop, tgt, risk, R, net, why, rr: Math.abs(tgt - qm) / risk });
    busyTo = end;
  }
  return trades;
}

export function monthT(tr) {
  const m = new Map(); for (const x of tr) { const k = new Date(x.t * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x.net); }
  const v = [...m.values()]; const n = v.length; if (n < 3) return { n, t: null };
  const mu = v.reduce((a, b) => a + b, 0) / n; const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1));
  return { n, t: mu / (sd / Math.sqrt(n)) };
}
const sum = (tr, f = (x) => x.net) => tr.reduce((a, x) => a + f(x), 0);

if (import.meta.url === `file://${process.argv[1]}`) {
  const D = bars();
  const tests = [['T1 M5->M15', D.m5, D.m15], ['T2 M15->H1', D.m15, D.h1], ['T3 H1->H4', D.h1, D.h4]];
  const out = {}; const ps = [];
  for (const [name, X, U] of tests) {
    const all = rung(X, U, D.m5); const all2 = rung(X, U, D.m5, COST * 2);
    const is = all.filter((x) => x.t < OOS), oos = all.filter((x) => x.t >= OOS), oos2 = all2.filter((x) => x.t >= OOS);
    const mt = monthT(oos); const p = mt.t == null ? 1 : (mt.t > 0 ? pFromT(mt.t, mt.n - 1) : 1);
    ps.push(p);
    const by = (tr, w) => tr.filter((x) => x.why === w).length;
    out[name] = {
      is: { n: is.length, mean: is.length ? sum(is) / is.length : null, gross: is.length ? sum(is, (x) => x.R) / is.length : null },
      oos: { n: oos.length, mean: oos.length ? sum(oos) / oos.length : null, gross: oos.length ? sum(oos, (x) => x.R) / oos.length : null,
        win: oos.length ? oos.filter((x) => x.net > 0).length / oos.length : null, monthT: mt.t, months: mt.n,
        x2: oos2.length ? sum(oos2) / oos2.length : null, rrMedian: oos.length ? oos.map((x) => x.rr).sort((a, b) => a - b)[oos.length >> 1] : null,
        exits: { target: by(oos, 'target'), stop: by(oos, 'stop'), choch: by(oos, 'choch') } },
      p,
    };
  }
  const H = holm(ps); Object.keys(out).forEach((k, i) => {
    const o = out[k]; o.holm = H[i];
    o.pass = o.oos.n >= 100 && o.oos.mean > 0 && o.oos.monthT >= 2 && o.holm < 0.05 && o.is.mean > 0 && o.oos.x2 > 0;
  });
  const res = { built: new Date().toISOString().slice(0, 10), verdict: Object.values(out).some((o) => o.pass) ? 'PASS' : 'FAIL', tests: out };
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
}
