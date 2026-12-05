// obsidian-h1-direction: the Obsidian rules on 2021-2024 (obsidian-holdout's harness, imported), each trade tagged with the
// L3XUS direction call on H1 (council/eg-methods.mjs direction, H4 key levels). PREREGISTRATION.md says what passes.
// node --use-env-proxy research/edge/obsidian-h1-direction/run.mjs <candle cache dir>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS, FROM, TO, WARM, monthT } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { direction } from '../../../council/eg-methods.mjs';
export const IDS = ['f1', 'f2', 'q1', 'q2', 'q3', 'g1', 'g2', 'g3', 'c1', 'c2'];
const h4Key = (t) => Math.floor(t / 14400) * 14400;
export function h1Calls(m5) {   // H1 candles from M5 (UTC hours), the H1 call per candle, time = the candle's close
  const H1 = build(m5, 300, 3600).map((b) => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }));
  const call = direction(H1, h4Key, 14400).call; return { ends: H1.map((b) => b.time + 3600), call };
}
export function callAt(S, t) { let lo = 0, hi = S.ends.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (S.ends[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r < 0 ? 0 : S.call[r]; }
async function bars(dir, mk, tf, sec) {
  const f = path.join(dir, `${mk}-${tf}-2020-2024.json.gz`); if (fs.existsSync(f)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', map = new Map(), span = 4900 * sec;
  for (let a = WARM; a < TO; a += span) { for (let k = 0; k < 4; k++) { try { const r = await fetch(`${BASE}bars?sym=${mk}&tf=${tf}&from=${a}&to=${Math.min(a + span, TO)}`);
    if (r.ok) { for (const x of (await r.json()).bars || []) if (x.time + sec <= TO) map.set(x.time, { t: x.time, o: x.open, h: x.high, l: x.low, c: x.close }); break; } } catch {} await new Promise((s) => setTimeout(s, 1500 * (k + 1))); } }
  const rows = [...map.values()].sort((p, q) => p.t - q.t); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(rows))); return rows;
}
function trades(set, L, k) {   // obsidian-holdout runRule's own trade loop, keeping each trade
  const D = set[L.g.tf], C = COSTS[L.g.mk]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
  D.cost = C.fixed ? C.fixed * k : 0; D.costRel = C.rel ? C.rel * k : 0; const tr = [];
  simulate4(set, L.g, lo, D.n, false, (x) => { if (D.t[x.fi] >= TO) return; const ts = D.t[x.fi], at = D.t[x.j] + D.sec, n = nights(ts, at);
    const night = x.side > 0 ? (C.finRelLong ? C.finRelLong * D.o[x.fi] : C.finLong) : C.finShort;
    tr.push({ id: L.id, ts, side: x.side, net: x.R - k * n * night / x.dist }); });
  return tr;
}
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, r4 = (x) => x == null ? null : +x.toFixed(4);
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export function welch(a, b) { return (mean(a) - mean(b)) / Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length); }
export function summary(T) { const x = T.map((t) => t.net); let p = 0, pk = 0, dd = 0; for (const v of [...T].sort((a, b) => a.ts - b.ts).map((t) => t.net)) { p += v; pk = Math.max(pk, p); dd = Math.max(dd, pk - p); }
  return { n: x.length, net: r4(mean(x)), win: r4(x.filter((v) => v > 0).length / x.length), total: +p.toFixed(1), dd: +dd.toFixed(1), monthT: r4(monthT(T, 'net')) }; }
if (process.argv[1]?.endsWith('obsidian-h1-direction/run.mjs')) {
  const dir = process.argv[2] || '/tmp/obs-holdout', all = [], all2 = [];
  for (const mk of ['nas100', 'xau', 'usdcad']) { const m5 = await bars(dir, mk, '5m', 300), set = setOf(mk, m5, null), S = h1Calls(m5);
    for (const L of rules().filter((r) => r.g.mk === mk && IDS.includes(r.id))) {
      for (const [k, out] of [[1, all], [2, all2]]) for (const t of trades(set, L, k)) { t.call = callAt(S, t.ts); out.push(t); } }
    console.error(mk, 'done', m5.length); }
  const W = (T) => T.filter((t) => t.call === t.side), A = (T) => T.filter((t) => t.call === -t.side);
  const half = (T, a, b) => T.filter((t) => { const y = new Date(t.ts * 1000).getUTCFullYear(); return y >= a && y <= b; });
  const t1 = welch(W(all).map((t) => t.net), A(all).map((t) => t.net)), s = summary(W(all));
  const h = [[2021, 2022], [2023, 2024]].map(([a, b]) => { const T = half(all, a, b); return { years: `${a}-${b}`, with: summary(W(T)), against: summary(A(T)) }; });
  const T1 = t1 >= 2, T2 = s.net > 0 && s.monthT >= 2, T3 = h.every((x) => x.with.net > x.against.net);
  const perRule = IDS.map((id) => { const T = all.filter((t) => t.id === id); return { id, all: summary(T), with: summary(W(T)), against: summary(A(T)) }; });
  const r = { built: '2026-12-04', rules: IDS, all: summary(all), with: s, against: summary(A(all)), none: all.filter((t) => t.call === 0).length,
    welchT: r4(t1), halves: h, with2x: summary(W(all2)), perRule, tests: { T1, T2, T3 }, verdict: T1 && T2 && T3 ? 'PASS' : 'FAIL' };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ all: r.all, with: r.with, against: r.against, welchT: r.welchT, halves: r.halves, with2x: r.with2x, tests: r.tests, verdict: r.verdict }, null, 1));
}
