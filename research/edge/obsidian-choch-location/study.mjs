// obsidian-choch-location: keep an Obsidian gold trade only when an M5 line-chart CHoCH with it, in the hour before the fill, came
// off a location (its head in an H1 zone of the trade's side, or at the M15 QM). PREREGISTRATION.md (committed alone first).
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/obsidian-choch-location/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build, simulate4, prep, toArrays, struct7 } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';

const lastIdx = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (a[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };

// M5 line chart: swings of closes, 2 a side (known 2 candles later); brk[i] = +1 / -1 a close beyond the last swing close; ch[i] = that break is a CHoCH
export function lineChart(m5) {
  const n = m5.length, c = m5.map((b) => b.c), brk = new Int8Array(n), ch = new Int8Array(n); let sh = NaN, sl = NaN, d = 0;
  for (let i = 0; i < n; i++) { const k = i - 2;
    if (k >= 2) { if (c[k] > c[k - 1] && c[k] > c[k - 2] && c[k] >= c[k + 1] && c[k] >= c[k + 2]) sh = c[k]; if (c[k] < c[k - 1] && c[k] < c[k - 2] && c[k] <= c[k + 1] && c[k] <= c[k + 2]) sl = c[k]; }
    let b = 0; if (sh === sh && c[i] > sh) { b = 1; sh = NaN; } else if (sl === sl && c[i] < sl) { b = -1; sl = NaN; }
    if (b) { brk[i] = b; if (d === -b) ch[i] = b; d = b; } }
  return { brk, ch };
}

// returns (t, side) => { choch, a, b, kept }: t = the fill time (open of the fill candle), only candles closed by t are read
export function checker(m5) {
  const t5 = m5.map((b) => b.t), L = lineChart(m5);
  const H1 = build(m5, 300, 3600), Z = zones(H1).map((z) => { let brk = Infinity;
    for (let k = z.ready + 1; k < H1.length; k++) if (z.s > 0 ? H1[k].c < z.lo : H1[k].c > z.hi) { brk = H1[k].t + 3600; break; }
    return { s: z.s, lo: z.lo, hi: z.hi, made: H1[z.i].t, ready: H1[z.ready].t + 3600, brk }; });
  const D15 = prep(toArrays(build(m5, 300, 900)), 'xau'), S = struct7(D15, 2), e15 = Array.from(D15.t, (x) => x + 900);
  return (t, side) => {
    const j = lastIdx(t5, t - 300); let q = -1;   // j = the last M5 candle closed by t
    for (let k = j; k > j - 12 && k >= 0; k--) if (L.ch[k] === side) { q = k; break; }
    if (q < 0) return { choch: false, a: false, b: false, kept: false };
    let hk = q; for (let k = q; k > q - 24 && k >= 0; k--) if (side > 0 ? m5[k].l < m5[hk].l : m5[k].h > m5[hk].h) hk = k;
    const head = side > 0 ? m5[hk].l : m5[hk].h, ht = t5[hk];
    const a = Z.some((z) => z.s === side && z.made >= t - 480 * 3600 && z.ready <= ht && z.brk > t && (side > 0 ? head <= z.hi : head >= z.lo));
    let b = false; const h15 = lastIdx(e15, t);
    for (let k = lastIdx(e15, ht); k >= 0 && k > h15 - 480; k--) {
      if (S.kd[k] !== 2 || S.bk[k] !== side || !(S.qm[k] === S.qm[k])) continue;
      let ok = true; for (let x = k; x <= h15; x++) if (S.st[x] !== side) { ok = false; break; }
      b = ok && (side > 0 ? head <= S.qm[k] && head > S.hd[k] : head >= S.qm[k] && head < S.hd[k]); break; }
    return { choch: true, a, b, kept: a || b };
  };
}

function obsidian(m5, k) {   // g1, g2, g3 on the holdout harness, every fill from 2021 to the end of the candles
  const set = setOf('xau', m5, null), C = COSTS.xau, out = [], FROMB = Date.UTC(2021, 0, 1) / 1000;
  for (const L of rules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) { const D = set[L.g.tf]; let lo = 0; while (lo < D.n && D.t[lo] < FROMB) lo++;
    D.cost = C.fixed * k; D.costRel = 0;
    simulate4(set, L.g, lo, D.n, false, (x) => { const ts = D.t[x.fi], at = D.t[x.j] + D.sec, nn = nights(ts, at);
      const night = x.side > 0 ? C.finRelLong * D.o[x.fi] : C.finShort;
      out.push({ id: L.id, ts, side: x.side, net: x.R - k * nn * night / x.dist }); }); }
  return out;
}

if (process.argv[1]?.endsWith('obsidian-choch-location/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t), chk = checker(m5);
  const HOLD = Date.UTC(2025, 0, 1) / 1000, MID = Date.UTC(2023, 0, 1) / 1000;
  const tag = (L) => L.map((t) => ({ ...t, ...chk(t.ts, t.side) }));
  const T = tag(obsidian(m5, 1)), B = T.filter((t) => t.ts < HOLD), Bsel = T.filter((t) => t.ts >= HOLD), B2 = tag(obsidian(m5, 2)).filter((t) => t.ts < HOLD);
  const K = (L) => L.filter((t) => t.kept), X = (L) => L.filter((t) => !t.kept);
  const pair = (L) => ({ kept: summary(K(L)), skipped: summary(X(L)) });
  const w = welch(K(B).map((t) => t.net), X(B).map((t) => t.net)), halves = [B.filter((t) => t.ts < MID), B.filter((t) => t.ts >= MID)].map(pair), sk = summary(K(B));
  const tests = { T1: w >= 2 && K(B).length >= 30, T2: halves.every((p) => p.kept.net > p.skipped.net), T3: sk.net > 0 && sk.monthT >= 2 };
  const r = { built: '2026-12-05', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10), tested: '2021-2024',
    all: summary(B), kept: sk, skipped: summary(X(B)), shareKept: +(K(B).length / B.length).toFixed(3), welchT: +w.toFixed(3), halves,
    tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL',
    zoneOnly: summary(B.filter((t) => t.a)), qmOnly: summary(B.filter((t) => t.b)), chochNoLocation: summary(B.filter((t) => t.choch && !t.kept)), noChoch: summary(B.filter((t) => !t.choch)),
    perRule: ['g1', 'g2', 'g3'].map((id) => ({ id, ...pair(B.filter((t) => t.id === id)) })),
    sides: { buys: pair(B.filter((t) => t.side > 0)), sells: pair(B.filter((t) => t.side < 0)) },
    twiceCosts: pair(B2), selectionYears2025on: pair(Bsel) };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
