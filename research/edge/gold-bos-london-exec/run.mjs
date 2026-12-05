// Edge research · gold-bos-london-exec: the M30 BOS pullback in London hours at the demo broker's own bid / ask ticks
// (PREREGISTRATION.md and its amendment). Paper research only. gold-auto6-exec's passes with a limit-fill pass in front.
//   node run.mjs orders <cache dir> <extra>          -> orders.json, marks-place-1.json            (pass 1: tag bosl-place-1)
//   node run.mjs entry <cache dir> <extra> <probe>   -> fills-entry-<k>.json                       (pass 2: bosl-entry-<k>)
//   node run.mjs exits <cache dir> <extra> <probe>   -> fills-exit-<k>.json (+ the time-limit marks) (pass 3: bosl-exit-<k>)
//   node run.mjs dead <cache dir> <extra> <probe>    -> marks-dead-<k>.json (only if a time-limit quote is missing)
//   node run.mjs report <cache dir> <extra> <probe> [commit] -> result.json + RESULT.md
// <probe> = a folder holding council-data research/probe/ticks-XAUUSD-bosl-*.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, idxOf, G, KEY } from './orders.mjs';
import { load } from '../gold-robust-search/search.mjs';
import { spans } from '../fade-tick-exec/run.mjs';
import { nights } from '../../../council/fills.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SYM = 'XAUUSD', W = 0.5, W_BREAK = 2.5, W_DAY = 0.25, FIN_LONG = 0.000148, COMM = 0.000024;
export const PLACE_AGE = 60, DEAD_AGE = 3600, UNRES_MAX = 0.10, MAX_FILLS = 3500, MAX_MARKS = 600, T2_FROM = Date.UTC(2025, 6, 1) / 1000;
// the daily break band 20:55-23:04 UTC (gold-auto6-exec's inBand)
export const inBand = (t) => { const m = (t % 86400) / 60; return m >= 20 * 60 + 55 && m < 23 * 60 + 5; };
const r6 = (x) => +(+x).toPrecision(8), r4 = (v) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const pct = (a, p) => { const v = [...a].sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(p * (v.length - 1) + 0.5))] : null; };
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const ORD = path.join(HERE, 'orders.json');

// a quote [t, bid, ask, age, spread] no older than `age` seconds
export const quote = (M, t, age) => { const m = M.get(t); return m && m[1] > 0 && m[2] > 0 && m[3] != null && m[3] <= age ? m : null; };
// the broker limit: the mid limit moved by the basis b0 (broker mid less the candle open at the placement), to the cent away from the market
export function placeOf(o, M) { const m = quote(M, o.tPlace, PLACE_AGE); if (!m) return null; const b0 = (m[1] + m[2]) / 2 - o.open1, x = o.L + b0;
  return { b0, Lb: o.side > 0 ? Math.floor(x * 100 + 1e-6) / 100 : Math.ceil(x * 100 - 1e-6) / 100, spread: m[2] - m[1] }; }
// pass 2: the limit's queries [id, t0, t1, Lb, dir], dir -2 = ask <= Lb (a buy), 2 = bid >= Lb (a sell), over the 5-minute candles of
// [tPlace, expiry) within W of the mid limit; the scan ends at the first candle 3 W through it
export function entryQueries(o, Lb, M5, from = 0) {
  const s = o.side, near = []; let j = from;
  for (; j < M5.length && M5[j].t < o.expiry; j++) { const b = M5[j]; if (b.t < o.tPlace) continue;
    if (s > 0 ? b.l <= o.L + W : b.h >= o.L - W) near.push(b.t);
    if (s > 0 ? b.l < o.L - 3 * W : b.h > o.L + 3 * W) break; }
  return spans(near).map(([a, b], k) => [`${o.id}|e${k}`, a, Math.min(b, o.expiry), r6(Lb), s > 0 ? -2 : 2]);
}
// the first hit among an order's queries (null when none; undefined when a query was not read)
export function firstHit(F, pre, n, fromMs = -Infinity, toMs = Infinity) { let best = null;
  for (let k = 0; k < n; k++) { const x = F.get(pre + k); if (!x) return undefined; if (x[1] != null && x[1] >= fromMs && x[1] < toMs && (!best || x[1] < best[1])) best = x; }
  return best; }
// the tick fill of an order: { A, at (sec), ms, spread } or { none: true } or undefined (not read)
export function fillOf(o, F) { if (!o.ne) return o.ne === 0 ? { none: true } : undefined; const h = firstHit(F, `${o.id}|e`, o.ne); if (h === undefined) return undefined; if (!h) return { none: true };
  return { A: o.side > 0 ? h[3] : h[2], ms: h[1], at: h[1] / 1000, spread: h[3] - h[2] }; }
// the time limit of a tick fill: the close of the 48th M30 candle after the one that holds the fill tick
export function deadOf(D30, at) { const k = idxOf(D30, Math.floor(at) + 1) - 1; return D30.t[Math.min(k + G.hold, D30.n - 1)] + D30.sec; }
// pass 3: gold-auto6-exec's stop / target windows, from the fill second on (levels looked for on the candles at level - b0)
export function exitQueries(o, A, M5, from = 0, b0 = 0) {
  const s = o.side, t0 = Math.floor(o.fillAt), X = A - s * o.D, T = A + s * o.rr * o.D, Xc = X - b0, Tc = T - b0, nS = [], nT = [];
  for (let j = from; j < M5.length && M5[j].t < o.deadEnd; j++) { const b = M5[j]; if (b.t + 300 <= t0) continue; const n = (inBand(b.t) ? W_BREAK : W) + W_DAY * Math.max(0, (b.t - t0) / 86400);
    if (s > 0 ? b.l <= Xc + n : b.h >= Xc - n) nS.push(b.t); if (s > 0 ? b.h >= Tc - n : b.l <= Tc + n) nT.push(b.t);
    if (b.t >= t0 && (s > 0 ? b.l < Xc - 3 * n || b.h > Tc + 3 * n : b.h > Xc + 3 * n || b.l < Tc - 3 * n)) break; }
  const q = [], sp = (v) => spans(v).map(([a, b]) => [Math.max(a, t0), Math.min(b, o.deadEnd)]).filter(([a, b]) => b > a);
  const S = sp(nS), Tg = sp(nT);
  S.forEach(([a, b], k) => q.push([`${o.id}|s${k}`, a, b, r6(X), -s]));
  Tg.forEach(([a, b], k) => q.push([`${o.id}|t${k}`, a, b, r6(T), 2 * s]));
  return { q, ns: S.length, nt: Tg.length };
}
// one order at the ticks
export function tickOrder(o, P, F, MD) {
  const pl = placeOf(o, P); if (!pl) return { placeUnresolved: true };
  const f = fillOf(o, F); if (f === undefined) return { entryUnread: true }; if (f.none) return { noFill: true };
  const s = o.side, A = f.A, T = A + s * o.rr * o.D, start = f.ms, dead = o.deadEnd * 1000;
  const S = firstHit(F, `${o.id}|s`, o.ns || 0, start, dead), Gh = firstHit(F, `${o.id}|t`, o.nt || 0, start, dead);
  if (S === undefined || Gh === undefined) return { A, exitUnresolved: 'window not read' };
  const done = (ex, px, at) => { const R = (s * (px - A)) / o.D, n = s > 0 ? nights(f.at, at) : 0, fin = (n * FIN_LONG * A) / o.D, com = (2 * COMM * A) / o.D;
    return { A, fillAt: f.at, ex, px, at, R, fin, nights: n, com, net: R - fin - com, spreadR: f.spread / o.D, better: (s * (pl.Lb - A)) / o.D }; };
  const cl = (x) => (s > 0 ? x[2] : x[3]);
  if (S && (!Gh || S[1] <= Gh[1])) return done('stop', cl(S), S[1] / 1000);
  if (Gh) return done('target', T, Gh[1] / 1000);
  const d = quote(MD, o.deadEnd, DEAD_AGE); if (!d) return { A, needDead: true, exitUnresolved: 'no quote at the time limit' };
  return done('time', s > 0 ? d[1] : d[2], o.deadEnd);
}
// calendar-month t: every month from `from` to the last month counted, an empty month = 0 (gold-recent-search's stats)
export function monthT(rows, from, to) { const m = new Map(); for (const x of rows) { const d = new Date(x.ts * 1000), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(k, (m.get(k) || 0) + x.v); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = []; for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  if (v.length < 3) return { t: null, months: v.length }; const mu = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  return { t: sd > 0 ? mu / (sd / Math.sqrt(v.length)) : null, months: v.length }; }
export function stats(rows, from, to) {
  const placed = rows.filter((x) => !x.b.placeUnresolved), filled = placed.filter((x) => !x.b.noFill && !x.b.entryUnread), res = filled.filter((x) => x.b.R != null);
  const T = (list, f, tsOf) => { const d = list.map((x) => ({ ts: tsOf(x), v: f(x) })), mt = monthT(d, from, to); return { n: d.length, mean: r4(mean(d.map((x) => x.v))), monthT: r4(mt.t), months: mt.months }; };
  const tickTs = (x) => x.b.fillAt, midTs = (x) => x.mid.ts, midNet = (x) => x.mid.net;
  const by = (f) => { const o = {}; for (const x of res) (o[f(x)] ||= []).push(x); return Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, { n: v.length, tick: r4(mean(v.map((x) => x.b.R))), net: r4(mean(v.map((x) => x.b.net))), midNetBoth: r4(mean(v.filter((x) => x.mid).map((x) => x.mid.net))) }])); };
  const both = res.filter((x) => x.mid), mids = rows.filter((x) => x.mid), sp = res.map((x) => x.b.spreadR);
  const why = {}; for (const x of filled) if (x.b.exitUnresolved) why[x.b.exitUnresolved] = (why[x.b.exitUnresolved] || 0) + 1;
  const unres = rows.length - placed.length + (filled.length - res.length) + rows.filter((x) => x.b.entryUnread).length;
  return { orders: rows.length, placeUnresolved: rows.length - placed.length, entryUnread: rows.filter((x) => x.b.entryUnread).length, exitUnresolved: filled.length - res.length, unresolvedWhy: why,
    unresolvedShare: rows.length ? r4(unres / rows.length) : null,
    fills: { both: placed.filter((x) => x.mid && x.b.R !== undefined && !x.b.noFill).length, midOnly: placed.filter((x) => x.mid && x.b.noFill).length, tickOnly: placed.filter((x) => !x.mid && !x.b.noFill && !x.b.entryUnread).length, neither: placed.filter((x) => !x.mid && x.b.noFill).length },
    net: T(res, (x) => x.b.net, tickTs), tick: T(res, (x) => x.b.R, tickTs),
    mid: T(mids, midNet, midTs), midGross: T(mids, (x) => x.mid.R, midTs),
    sameOrders: { n: both.length, midNet: r4(mean(both.map(midNet))), tickNet: r4(mean(both.map((x) => x.b.net))), tickMinusMid: r4(mean(both.map((x) => x.b.R - x.mid.R))) },
    tickOnly: { n: res.filter((x) => !x.mid).length, net: r4(mean(res.filter((x) => !x.mid).map((x) => x.b.net))) },
    win: res.length ? r4(res.filter((x) => x.b.R > 0).length / res.length) : null, financingR: r4(mean(res.map((x) => x.b.fin))), commissionR: r4(mean(res.map((x) => x.b.com))), nights: r4(mean(res.map((x) => x.b.nights))),
    entrySpreadR: { median: r4(pct(sp, 0.5)), p90: r4(pct(sp, 0.9)) }, limitBetterR: r4(mean(res.map((x) => x.b.better))),
    exits: by((x) => x.b.ex), byYear: by((x) => new Date(x.b.fillAt * 1000).getUTCFullYear()), bySide: by((x) => (x.side > 0 ? 'buy' : 'sell')) };
}
export const readProbe = (dir, pre) => { const F = new Map(), M = new Map(), files = [];
  if (!dir || !fs.existsSync(dir)) return { F, M, files };
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(`ticks-${SYM}-${pre}`) && x.endsWith('.json')).sort()) {
    const P = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), Q = P[SYM] || P; files.push({ file: f, at: P.at, errors: (Q.errors || []).length, skipped: Q.skipped || 0 });
    for (const x of Q.fills || []) if (!F.has(x[0]) || (F.get(x[0])[1] == null && x[1] != null)) F.set(x[0], x);
    for (const m of Q.marks || []) if (m[1] > 0 && !(M.get(m[0]) && M.get(m[0])[1] > 0)) M.set(m[0], m); }
  return { F, M, files }; };
const sg = (v) => (v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3));

function resultMd(o) {
  const p = o.T1stats, q = o.T2stats, L = ['# The M30 BOS pullback in London hours at the broker\'s own ticks (result)', '', `**Verdict: ${o.verdict}**`, '',
    `Run ${o.built} as pre-registered (\`PREREGISTRATION.md\` and its amendment, each committed alone before any tick was read). Paper research`,
    'only: nothing live changed. The rule is `gold-recent-search`\'s one survivor (key `' + KEY + '`), chosen on 2024-01 to 2025-06.', '',
    '## What was run', '',
    `Every limit order of the rule placed ${o.window[0]} to ${o.window[1]} (${p.orders} orders). The limit is moved onto the broker's price basis`,
    'at placement; a buy fills at the first ASK at or below it (a sell: the BID at or above), stop 3 ATR and 2R from that fill, closing-side',
    'ticks for both, else the quote at the 48th M30 close. Net = tick R less commission (0.000024 of the price a side) and, on a buy,',
    'financing (0.000148 of the price a night, `council/fills.mjs` nights). Month t counts every calendar month (an empty month = 0).', '',
    '| Period | Orders | No placement quote | Exit unresolved | Fills: both / mid only / tick only / neither | Trades at the ticks | Won | Mid net R (n, month t) | Tick R | Net R at the ticks (month t) | Test |',
    '|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---|'];
  for (const [nm, s, tst] of [['2025-01-01 to the end', p, `T1 ${o.tests.T1 ? 'passes' : 'fails'}`], ['2025-07-01 to the end', q, `T2 ${o.tests.T2 ? 'passes' : 'fails'}`]])
    L.push(`| ${nm} | ${s.orders} | ${s.placeUnresolved} | ${s.exitUnresolved} | ${s.fills.both} / ${s.fills.midOnly} / ${s.fills.tickOnly} / ${s.fills.neither} | ${s.net.n} | ${s.win == null ? 'n/a' : (s.win * 100).toFixed(1) + ' %'} | ${sg(s.mid.mean)} (${s.mid.n}, ${s.mid.monthT}) | ${sg(s.tick.mean)} | ${sg(s.net.mean)} (${s.net.monthT ?? 'n/a'}) | ${tst} |`);
  L.push('', `On the ${p.sameOrders.n} orders filled both on mid and at the ticks: mid net ${sg(p.sameOrders.midNet)}R, tick net ${sg(p.sameOrders.tickNet)}R (tick minus mid before costs ${sg(p.sameOrders.tickMinusMid)}R). The ${p.tickOnly.n} orders filled only at the ticks: ${sg(p.tickOnly.net)}R net. Entry spread in R: median ${p.entrySpreadR.median}, 90th percentile ${p.entrySpreadR.p90}; commission ${p.commissionR}R, financing ${p.financingR}R a trade (${p.nights} nights on average). Unresolved: ${JSON.stringify(p.unresolvedWhy)}.`, '',
    '| 2025-01-01 to the end | n | Tick R | Net R | Mid net R (same orders) |', '|---|---:|---:|---:|---:|');
  for (const grp of [p.exits, p.byYear, p.bySide]) for (const [k, v] of Object.entries(grp)) L.push(`| ${k} | ${v.n} | ${sg(v.tick)} | ${sg(v.net)} | ${sg(v.midNetBoth)} |`);
  L.push('', '## What it means', '', ...o.meaning, '');
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [mode, cache, extra, dir, commit] = process.argv.slice(2);
  if (!['orders', 'entry', 'exits', 'dead', 'report'].includes(mode)) { console.log('usage: run.mjs orders|entry|exits|dead|report <cache dir> <extra> [probe dir] [commit]'); process.exit(1); }
  const { set, all, gate } = build(cache, extra), D30 = set[G.tf];
  if (mode === 'orders') {
    const rows = all.map(({ i, tPlace, side, L, D, atr, rr, close, open1, expiry, cut, mid, id }) => ({ id, i, tPlace, side, L, D, atr, rr, close, open1, expiry, cut, mid }));
    fs.writeFileSync(ORD, JSON.stringify(rows));
    const ts = [...new Set(rows.map((o) => o.tPlace))].sort((a, b) => a - b), files = chunks(ts, MAX_MARKS);
    files.forEach((c, k) => fs.writeFileSync(path.join(HERE, `marks-place-${k + 1}.json`), JSON.stringify({ [SYM]: c })));
    console.log(JSON.stringify({ gate, placeFiles: files.length }));
    process.exit(0);
  }
  const O = JSON.parse(fs.readFileSync(ORD, 'utf8')), M5 = load(cache, Infinity, extra).filter((b) => b.t >= Date.UTC(2024, 11, 1) / 1000);
  const P = readProbe(dir, 'bosl-place').M, E = readProbe(dir, 'bosl-entry'), X = readProbe(dir, 'bosl-exit'), Dd = readProbe(dir, 'bosl-dead');
  const F = new Map([...E.F, ...X.F]), MD = new Map([...X.M]); for (const [k, v] of Dd.M) if (!MD.has(k)) MD.set(k, v);
  if (mode === 'entry') {
    const files = [[]]; let none = 0, nq = 0, p = 0;
    for (const o of O) { const pl = placeOf(o, P); if (!pl) { none++; o.ne = null; continue; }
      while (p < M5.length && M5[p].t + 300 <= o.tPlace) p++;
      const q = entryQueries(o, pl.Lb, M5, p); o.ne = q.length; o.Lb = pl.Lb; o.b0 = pl.b0; nq += q.length;
      if (files[files.length - 1].length + q.length > MAX_FILLS) files.push([]); files[files.length - 1].push(...q); }
    fs.writeFileSync(ORD, JSON.stringify(O));
    files.forEach((q, k) => fs.writeFileSync(path.join(HERE, `fills-entry-${k + 1}.json`), JSON.stringify({ fills: { [SYM]: q } })));
    console.log(JSON.stringify({ noPlaceQuote: none, noWindow: O.filter((o) => o.ne === 0).length, queries: nq, files: files.length }));
  } else if (mode === 'exits') {
    const files = [[]]; let nq = 0, filled = 0, p = 0;
    for (const o of O) { const f = placeOf(o, P) ? fillOf(o, F) : null; if (!f || f.none) { o.ns = o.nt = 0; continue; } filled++;
      o.fillAt = f.at; o.A = f.A; o.deadEnd = deadOf(D30, f.at);
      while (p < M5.length && M5[p].t + 300 <= o.fillAt) p++;
      const r = exitQueries(o, f.A, M5, Math.max(0, p - 1), o.b0); o.ns = r.ns; o.nt = r.nt; nq += r.q.length;
      if (files[files.length - 1].length + r.q.length > MAX_FILLS) files.push([]); files[files.length - 1].push(...r.q); }
    fs.writeFileSync(ORD, JSON.stringify(O));
    const dead = [...new Set(O.filter((o) => o.deadEnd).map((o) => o.deadEnd))].sort((a, b) => a - b);
    files.forEach((q, k) => fs.writeFileSync(path.join(HERE, `fills-exit-${k + 1}.json`), JSON.stringify({ ...(k === 0 ? { [SYM]: dead } : {}), fills: { [SYM]: q } })));
    console.log(JSON.stringify({ filledAtTicks: filled, queries: nq, deadMarks: dead.length, files: files.length }));
  } else if (mode === 'dead') {
    const ts = [...new Set(O.filter((o) => tickOrder(o, P, F, MD).needDead).map((o) => o.deadEnd))].sort((a, b) => a - b), files = chunks(ts, MAX_MARKS);
    files.forEach((c, k) => fs.writeFileSync(path.join(HERE, `marks-dead-${k + 1}.json`), JSON.stringify({ [SYM]: c })));
    console.log(JSON.stringify({ deadMarks: ts.length, files: files.length }));
  } else if (mode === 'report') {
    const rows = O.map((o) => { const mid = o.mid ? { ...o.mid, net: o.mid.R - (o.side > 0 ? nights(o.mid.ts, o.mid.exitAt) * FIN_LONG * o.mid.fill / o.D : 0) } : null;
      return { id: o.id, ts: o.tPlace, side: o.side, mid, b: tickOrder(o, P, F, MD) }; });
    const end = D30.t[D30.n - 1] + D30.sec, from = all[0] ? Math.min(...all.map((o) => o.tPlace)) : 0, FROM1 = Date.UTC(2025, 0, 1) / 1000;
    const st1 = stats(rows, FROM1, end), st2 = stats(rows.filter((x) => x.ts >= T2_FROM), T2_FROM, end);
    const unres = st1.unresolvedShare > UNRES_MAX;
    const tests = { T1: st1.net.mean > 0 && st1.net.monthT >= 2, T2: st2.net.mean > 0 };
    const verdict = unres ? 'INCONCLUSIVE' : tests.T1 && tests.T2 ? 'PASS' : 'FAIL';
    const out = { study: 'gold-bos-london-exec', key: KEY, g: G, built: new Date().toISOString().slice(0, 10), commit: commit || null, gate, window: [new Date(FROM1 * 1000).toISOString().slice(0, 10), new Date(end * 1000).toISOString().slice(0, 10)], firstOrder: new Date(from * 1000).toISOString(),
      probes: [...readProbe(dir, 'bosl-place').files, ...E.files, ...X.files, ...Dd.files], tests, T1stats: st1, T2stats: st2,
      orders: rows.map((x) => ({ id: x.id, ts: x.ts, side: x.side, midR: x.mid ? r4(x.mid.R) : null, midNet: x.mid ? r4(x.mid.net) : null, tick: x.b.R != null ? { R: r4(x.b.R), net: r4(x.b.net), ex: x.b.ex, fillAt: x.b.fillAt, spreadR: r4(x.b.spreadR) } : Object.keys(x.b).filter((k) => x.b[k] === true || typeof x.b[k] === 'string')[0] || null })) };
    out.verdict = `${verdict}: at the broker's own XAUUSD bid and ask, after commission and financing: 2025-01-01 to the end ${sg(st1.net.mean)}R a trade (n ${st1.net.n}, month t ${st1.net.monthT}; mid ${sg(st1.mid.mean)}R, n ${st1.mid.n}); 2025-07-01 to the end ${sg(st2.net.mean)}R (n ${st2.net.n}, month t ${st2.net.monthT}; mid ${sg(st2.mid.mean)}R). T1 ${tests.T1 ? 'passes' : 'fails'}, T2 ${tests.T2 ? 'passes' : 'fails'}.`;
    out.meaning = fs.existsSync(path.join(HERE, 'MEANING.md')) ? fs.readFileSync(path.join(HERE, 'MEANING.md'), 'utf8').trim().split('\n') : ['(to be written)'];
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1) + '\n'); fs.writeFileSync(path.join(HERE, 'RESULT.md'), resultMd(out)); console.log(out.verdict);
  }
}
