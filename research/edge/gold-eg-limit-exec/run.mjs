// Edge research · gold-eg-limit-exec: the auto-researcher's gold M30 engulf limit at the demo broker's own bid / ask ticks (PREREGISTRATION.md).
// Paper research only.
//   node run.mjs orders              -> orders.json, fills-1..N.json (pass 1: the limit fills)
//   node run.mjs stops <probe dir>   -> stops-1..N.json (pass 2: the stop of every filled signal)
//   node run.mjs dead <probe dir>    -> marks-dead-1..N.json (pass 3: the quote at the time limit)
//   node run.mjs report <probe dir> [commit] -> result.json + RESULT.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
import { spans } from '../fade-tick-exec/run.mjs';
import { build, RULE, FROM, TO, SEC } from './orders.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ORD = path.join(HERE, 'orders.json');
export const SYM = 'XAUUSD', NEAR = 1.0, W_DAY = 0.25, W_BREAK = 2.5, FIN_LONG = 0.000148, COMM = 0.000024, ROLL_H = 22, TRIPLE_DOW = 5;
export const DEAD_AGE = 3600, N_MIN = 100, UNRES_MAX = 0.10, MAX_FILLS = 3900, MAX_MARKS = 600;
const r6 = (x) => +(+x).toPrecision(8), r4 = (v) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const inBand = (t) => { const m = (t % 86400) / 60; return m >= 20 * 60 + 55 && m < 23 * 60 + 5; };
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
export function nights(t0, t1) { let n = 0; for (let t = Math.floor(t0 / 86400) * 86400 + ROLL_H * 3600; t <= t1; t += 86400) { if (t <= t0) continue; const d = new Date(t * 1000).getUTCDay(); if (d === 0 || d === 6) continue; n += d === TRIPLE_DOW ? 3 : 1; } return n; }
const at = (M5, t) => { let lo = 0, hi = M5.length; while (lo < hi) { const m = (lo + hi) >> 1; if (M5[m].t < t) lo = m + 1; else hi = m; } return lo; };
// pass 1: windows of the wait where a 5-minute candle comes within NEAR of the limit; a buy fills when the ask <= L (dir -2)
export function fillQueries(c, M5) { const s = c.side, ts = []; for (let j = at(M5, c.ts); j < M5.length && M5[j].t < c.waitEnd; j++) { const b = M5[j]; if (s > 0 ? b.l <= c.L + NEAR : b.h >= c.L - NEAR) ts.push(b.t); }
  return spans(ts).map(([a, b], k) => [`${c.id}|f${k}`, a, b, r6(c.L), s > 0 ? -2 : 2]); }
// pass 2: from the fill, the stop's closing side (bid <= X for a buy, dir -1; ask >= X for a sell, dir 1) up to the deadline
export const deadOf = (fillT) => Math.floor(fillT / SEC) * SEC + (RULE.g.hold + 1) * SEC;
export function stopQueries(c, f, M5) { const s = c.side, X = f.px - s * c.D, dead = deadOf(f.t), ts = [];
  for (let j = Math.max(0, at(M5, f.t) - 1); j < M5.length && M5[j].t < dead; j++) { const b = M5[j]; if (b.t + 300 <= f.t) continue; const n = (inBand(b.t) ? W_BREAK : NEAR) + W_DAY * Math.max(0, (b.t - f.t) / 86400); if (s > 0 ? b.l <= X + n : b.h >= X - n) ts.push(b.t); }
  return spans(ts).map(([a, b], k) => [`${c.id}|s${k}`, Math.max(a, Math.floor(f.t)), b, r6(X), -s]); }
export const readProbe = (dir, pre) => { const F = new Map(), M = new Map(), files = [];
  for (const fn of fs.readdirSync(dir).filter((x) => x.startsWith(`ticks-${SYM}-${pre}`) && x.endsWith('.json')).sort()) {
    const P = JSON.parse(fs.readFileSync(path.join(dir, fn), 'utf8')), Q = P[SYM] || P; files.push({ file: fn, at: P.at, errors: (Q.errors || []).length });
    for (const x of Q.fills || []) if (!F.has(x[0]) || (F.get(x[0])[1] == null && x[1] != null)) F.set(x[0], x);
    for (const m of Q.marks || []) if (m[1] > 0 && !(M.get(m[0]) && M.get(m[0])[1] > 0)) M.set(m[0], m); }
  return { F, M, files }; };
// the first broker tick of a set of numbered queries; missing = a window not read
const firstOf = (F, pre, n, from = 0) => { let best = null; for (let k = 0; k < n; k++) { const x = F.get(pre + k); if (!x) return { missing: true }; if (x[1] != null && x[1] >= from && (!best || x[1] < best[1])) best = x; } return { hit: best }; };
export function fillOf(c, F) { const r = firstOf(F, `${c.id}|f`, c.nf || 0); if (r.missing) return { missing: true }; if (!r.hit) return { none: true }; const x = r.hit; return { t: x[1] / 1000, px: c.side > 0 ? x[3] : x[2], spread: x[3] - x[2] }; }
export function outcomeOf(c, f, F, M) { const s = c.side, X = f.px - s * c.D, dead = deadOf(f.t); const r = firstOf(F, `${c.id}|s`, c.ns || 0, f.t * 1000);
  if (r.missing) return { exitUnresolved: 'window not read' };
  let ex, px, atT; if (r.hit && r.hit[1] / 1000 < dead) { ex = 'stop'; px = s > 0 ? r.hit[2] : r.hit[3]; atT = r.hit[1] / 1000; }
  else { const m = M.get(dead); if (!m || !(m[1] > 0) || m[3] == null || m[3] > DEAD_AGE) return { exitUnresolved: 'no quote at the time limit', needDead: dead }; ex = 'time'; px = s > 0 ? m[1] : m[2]; atT = dead; }
  const R = (s * (px - f.px)) / c.D, fin = s > 0 ? (nights(f.t, atT) * FIN_LONG * f.px) / c.D : 0, com = (2 * COMM * f.px) / c.D;
  return { ex, px, at: atT, R, fin, com, net: R - fin - com, nights: nights(f.t, atT) }; }
// the engine's one-at-a-time chain on the broker outcomes: a signal is taken only when the last taken one is neither waiting nor open
export function chain(C, res) { const out = []; let freeT = -Infinity;
  for (const c of [...C].sort((a, b) => a.ts - b.ts)) { if (c.ts < freeT) continue; const b = res.get(c.id);
    if (!b || b.fill.missing) { out.push({ c, b, unread: 'fill window not read' }); freeT = c.waitEnd; continue; }
    if (b.fill.none) { freeT = c.waitEnd; continue; }
    out.push({ c, b }); freeT = b.o.at != null ? Math.floor(b.o.at / SEC) * SEC + SEC : c.waitEnd; }
  return out; }
export function monthT(rows) { const m = new Map(); for (const x of rows) { const k = new Date(x.ts * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x.v); }
  const v = [...m.values()]; if (v.length < 3) return { t: null, months: v.length }; const a = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - a) ** 2, 0) / (v.length - 1));
  return { t: sd > 0 ? r4(a / (sd / Math.sqrt(v.length))) : null, months: v.length }; }

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [mode, dir, commit] = process.argv.slice(2);
  const M5 = () => K.load('xau', '5m', { from: '2024-12-01' });
  if (mode === 'orders') {
    const { C, gate } = await build(), m5 = M5(), q = [];
    for (const c of C) { const f = fillQueries(c, m5); c.nf = f.length; q.push(...f); }
    fs.writeFileSync(ORD, JSON.stringify(C));
    const files = chunks(q, MAX_FILLS); files.forEach((x, k) => fs.writeFileSync(path.join(HERE, `fills-${k + 1}.json`), JSON.stringify({ fills: { [SYM]: x } })));
    console.log(JSON.stringify({ gate, queries: q.length, files: files.length, noWindow: C.filter((c) => !c.nf).length }));
  } else if (mode === 'stops') {
    const C = JSON.parse(fs.readFileSync(ORD, 'utf8')), { F } = readProbe(dir, 'gel-fills'), m5 = M5(), q = []; let filled = 0, missing = 0;
    for (const c of C) { const f = fillOf(c, F); if (f.missing) { missing++; continue; } if (f.none) continue; filled++; const s = stopQueries(c, f, m5); c.ns = s.length; q.push(...s); }
    fs.writeFileSync(ORD, JSON.stringify(C));
    const files = chunks(q, MAX_FILLS); files.forEach((x, k) => fs.writeFileSync(path.join(HERE, `stops-${k + 1}.json`), JSON.stringify({ fills: { [SYM]: x } })));
    console.log(JSON.stringify({ filled, missing, queries: q.length, files: files.length }));
  } else if (mode === 'dead') {
    const C = JSON.parse(fs.readFileSync(ORD, 'utf8')), f1 = readProbe(dir, 'gel-fills'), f2 = readProbe(dir, 'gel-stop'), ts = new Set();
    for (const c of C) { const f = fillOf(c, f1.F); if (f.missing || f.none) continue; const o = outcomeOf(c, f, f2.F, new Map()); if (o.needDead) ts.add(o.needDead); }
    const files = chunks([...ts].sort((a, b) => a - b), MAX_MARKS); files.forEach((x, k) => fs.writeFileSync(path.join(HERE, `marks-dead-${k + 1}.json`), JSON.stringify({ [SYM]: x })));
    console.log(JSON.stringify({ deadMarks: ts.size, files: files.length }));
  } else if (mode === 'report') {
    const C = JSON.parse(fs.readFileSync(ORD, 'utf8')), f1 = readProbe(dir, 'gel-fills'), f2 = readProbe(dir, 'gel-stop'), d = readProbe(dir, 'gel-dead'), res = new Map();
    for (const c of C) { const f = fillOf(c, f1.F); res.set(c.id, { fill: f, o: f.missing || f.none ? {} : outcomeOf(c, f, f2.F, d.M) }); }
    const taken = chain(C, res), done = taken.filter((x) => x.b && x.b.o && x.b.o.R != null), unres = taken.length - done.length;
    const T = (f) => { const v = done.map((x) => ({ ts: x.c.ts, v: f(x) })); return { n: v.length, mean: r4(mean(v.map((x) => x.v))), ...monthT(v) }; };
    const by = (g) => { const o = {}; for (const x of done) (o[g(x)] ||= []).push(x); return Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, { n: v.length, net: r4(mean(v.map((x) => x.b.o.net))), tick: r4(mean(v.map((x) => x.b.o.R))) }])); };
    const midChain = C.filter((c) => c.chain && c.fiT != null), filledAll = C.filter((c) => { const f = res.get(c.id).fill; return !f.missing && !f.none; }).length;
    const st = { signals: C.length, filledOnTicks: filledAll, filledOnMid: C.filter((c) => c.fiT != null).length, taken: taken.length, unresolved: unres, unresolvedShare: taken.length ? r4(unres / taken.length) : null,
      net: T((x) => x.b.o.net), tick: T((x) => x.b.o.R), mid: { n: midChain.length, mean: r4(mean(midChain.map((c) => c.midR))) }, win: r4(done.filter((x) => x.b.o.R > 0).length / done.length),
      exits: by((x) => x.b.o.ex), byYear: by((x) => new Date(x.c.ts * 1000).getUTCFullYear()), bySide: by((x) => (x.c.side > 0 ? 'buy' : 'sell')),
      fillSpreadR: r4(mean(done.map((x) => x.b.fill.spread / x.c.D))), financingR: r4(mean(done.map((x) => x.b.o.fin))) };
    const verdict = st.unresolvedShare > UNRES_MAX ? 'INCONCLUSIVE' : st.net.n < N_MIN ? 'TOO FEW' : st.net.mean > 0 && st.net.t >= 2 ? 'PASS' : 'FAIL';
    const out = { study: 'gold-eg-limit-exec', built: new Date().toISOString().slice(0, 10), commit: commit || null, window: [FROM, TO].map((t) => new Date(t * 1000).toISOString().slice(0, 10)), rule: RULE, probes: [...f1.files, ...f2.files, ...d.files], stats: st, verdict };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1));
    const sg = (v) => (v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3));
    const L = ['# The gold M30 engulf limit at the broker\'s own bid / ask ticks (result)', '', `**Verdict: ${verdict}**: ${sg(st.net.mean)}R a trade after commission and financing (n ${st.net.n}, month t ${st.net.t}); before costs ${sg(st.tick.mean)}R; on mid candles ${sg(st.mid.mean)}R (n ${st.mid.n}).`, '',
      `Run ${out.built} as pre-registered (\`PREREGISTRATION.md\`, pushed alone first). Paper research only: nothing live changed. ${RULE.name}. Found on these same years.`, '',
      `Signals ${st.signals}; limit filled on the broker's ticks ${st.filledOnTicks}, on mid candles ${st.filledOnMid}; taken one at a time ${st.taken}; exit unresolved ${st.unresolved}. Fill spread ${st.fillSpreadR}R, financing ${st.financingR}R a trade on average; ${(st.win * 100).toFixed(1)} % won.`, '',
      '| | n | Tick R | Net R |', '|---|---:|---:|---:|'];
    for (const g of [st.exits, st.byYear, st.bySide]) for (const [k, v] of Object.entries(g)) L.push(`| ${k} | ${v.n} | ${sg(v.tick)} | ${sg(v.net)} |`);
    L.push('', '## What it means', '', ...(fs.existsSync(path.join(HERE, 'MEANING.md')) ? fs.readFileSync(path.join(HERE, 'MEANING.md'), 'utf8').trim().split('\n') : ['(to be written)']), '');
    fs.writeFileSync(path.join(HERE, 'RESULT.md'), L.join('\n')); console.log(verdict, JSON.stringify(st.net), JSON.stringify(st.mid));
  } else console.log('usage: run.mjs orders | stops <dir> | dead <dir> | report <dir> [commit]');
}
