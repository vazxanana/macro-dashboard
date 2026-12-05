// Edge research · gold-bos-london-forward: the forward paper record of the M30 BOS pullback in London hours (PREREGISTRATION.md).
// Paper research only: nothing trades, nothing live reads it.
//   node run.mjs baseline <cache dir> <extra file>   (once: baseline.json = the rule's trades on 2025-07-01 to 2026-12-04)
//   node run.mjs run <candle dir> [out.json]         (the forward record; <candle dir>/xau-5m.json.gz rows [t,o,h,l,c])
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { rng } from '../auto-researcher/engine.mjs';
import { load, setOf, clean } from '../gold-robust-search/search.mjs';
import { orders, idxOf, G } from '../gold-bos-london-exec/orders.mjs';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const START = Date.UTC(2026, 11, 7) / 1000, COMM = 0.000024, DRAWS = 20000, SEED = 20261205, MIN_N = 20, CHECKS = [50, 100];
export const BASE_FROM = Date.UTC(2025, 6, 1) / 1000, BASE_TO = Date.UTC(2026, 11, 5) / 1000;
const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null), r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const iso = (t) => new Date(t * 1000).toISOString();

// net R of one closed order (mid R after $0.30, less commission both sides and a buy's financing)
export function netOf(o) { const m = o.mid; return m.R - 2 * COMM * m.fill / o.D - (o.side > 0 ? nights(m.ts, m.exitAt) * FIN.xau.long * m.fill / o.D : 0); }
// every order from `from`: closed trades, pending ones (limit alive or trade open at the last candle), unfilled, cost-skipped
export function ledger(set, from) { const D = set[G.tf], last = D.t[D.n - 1] + D.sec, out = { closed: [], pending: [], unfilled: 0, costSkip: 0 };
  for (const o of orders(set, G, idxOf(D, from))) { if (o.tPlace < from) continue;
    if (o.costSkip) { out.costSkip++; continue; }
    if (!o.mid) { if (o.expiry > last - D.sec) out.pending.push({ placed: iso(o.tPlace), side: o.side > 0 ? 'buy' : 'sell', limit: r2(o.L), state: 'limit alive' }); else out.unfilled++; continue; }
    if (o.mid.timeExit && o.cut) { out.pending.push({ placed: iso(o.tPlace), side: o.side > 0 ? 'buy' : 'sell', fill: r2(o.mid.fill), state: 'open' }); continue; }
    out.closed.push({ ts: o.mid.ts, day: iso(o.mid.ts).slice(0, 10), side: o.side > 0 ? 'buy' : 'sell', fill: r2(o.mid.fill), exit: o.mid.timeExit ? 'time' : (o.mid.R > 0 ? 'target' : 'stop'), net: r3(netOf(o)) }); }
  return out; }
export const monthsOf = (rows) => { const m = new Map(); for (const [day, net] of rows) { const k = day.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(net); } return [...m.keys()].sort().map((k) => m.get(k)); };
const q = (v, p) => { const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
export function bands(months, n, shift = 0) { if (!(n > 0)) return { p5: 0, p50: 0, p95: 0 }; const R = rng(SEED), tot = [];
  for (let d = 0; d < DRAWS; d++) { let left = n, s = 0; while (left > 0) { const m = months[Math.floor(R() * months.length)]; for (let i = 0; i < m.length && left > 0; i++, left--) s += m[i] - shift; } tot.push(s); }
  return { p5: r2(q(tot, 0.05)), p50: r2(q(tot, 0.5)), p95: r2(q(tot, 0.95)) }; }
export function monthT(tr) { if (!tr.length) return null; const m = new Map(); for (const x of tr) m.set(x.day.slice(0, 7), (m.get(x.day.slice(0, 7)) || 0) + x.net);
  const a = new Date(tr[0].ts * 1000), b = new Date(tr[tr.length - 1].ts * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(`${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`) || 0);
  if (v.length < 2) return null; const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1)); return sd > 0 ? r2(mu / (sd / Math.sqrt(v.length))) : null; }
export function reading(n, total, A, B) { if (n < MIN_N) return 'too few'; if (total < A.p5) return 'below the measured range'; if (total > B.p95) return 'ahead of a no-edge rule'; return 'undecided'; }
export function checkAt(c, total, A, B, t) { if (c === CHECKS[1]) return total < A.p5 ? 'fails' : (total > B.p95 && t >= 2 ? 'confirmed' : 'not shown either way'); return total < A.p5 ? 'fails' : 'holds so far'; }
export function build(L, base, dataEnd, prev) {
  const tr = L.closed, n = tr.length, total = tr.reduce((s, x) => s + x.net, 0), months = monthsOf(base.rows), mean = base.rows.reduce((s, r) => s + r[1], 0) / base.rows.length;
  const A = bands(months, n), B = bands(months, n, mean), t = monthT(tr), read = reading(n, total, A, B), crossed = { ...((prev && prev.crossed) || {}) };
  for (const c of CHECKS) if (n >= c && !crossed[c]) crossed[c] = { at: dataEnd, n, total: r2(total), reading: checkAt(c, total, A, B, t) };
  let dd = 0, eq = 0, hi = 0; for (const x of tr) { eq += x.net; hi = Math.max(hi, eq); dd = Math.min(dd, eq - hi); }
  const side = (s) => { const a = tr.filter((x) => x.side === s); return { n: a.length, netR: a.length ? r3(a.reduce((u, x) => u + x.net, 0) / a.length) : null }; };
  const last = crossed[CHECKS[1]] || crossed[CHECKS[0]], verdict = last && last.reading === 'fails' ? 'FAIL' : last && last.reading === 'confirmed' ? 'PASS' : 'INCONCLUSIVE so far';
  return { study: 'gold-bos-london-forward', rule: 'M30 BOS pullback, London hours (gold-recent-search)', from: iso(START), dataEnd, verdict, reading: read,
    n, win: n ? r3(tr.filter((x) => x.net > 0).length / n) : null, netR: n ? r3(total / n) : null, total: r2(total), monthT: t, maxDD: r2(dd),
    buys: side('buy'), sells: side('sell'), range: { A, noEdgeP95: B.p95, baselineN: base.rows.length, baselineMean: r3(mean) }, crossed,
    pending: L.pending, unfilled: L.unfilled, costSkip: L.costSkip, trades: tr.map(({ ts, ...x }) => x) }; }

if (process.argv[1]?.endsWith('gold-bos-london-forward/run.mjs')) { const [, , stage, dir, arg] = process.argv;
  if (stage === 'baseline') { const L = ledger(setOf(load(dir, Infinity, arg || null)), BASE_FROM), rows = L.closed.filter((x) => x.ts < BASE_TO).map((x) => [x.day, x.net]);
    fs.writeFileSync(path.join(HERE, 'baseline.json'), JSON.stringify({ built: '2026-12-05', from: iso(BASE_FROM), to: iso(BASE_TO), n: rows.length, mean: r3(rows.reduce((s, r) => s + r[1], 0) / rows.length), rows }) + '\n');
    console.log('baseline n', rows.length, 'mean', rows.reduce((s, r) => s + r[1], 0) / rows.length); }
  if (stage === 'run') { const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'xau-5m.json.gz'))));
    const m5 = []; for (const [t, o, h, l, c] of raw) { const b = { t, o, h, l, c }; if (clean(b) && (!m5.length || m5[m5.length - 1].t < t)) m5.push(b); }
    const set = setOf(m5), D = set[G.tf], base = JSON.parse(fs.readFileSync(path.join(HERE, 'baseline.json'), 'utf8'));
    const prev = arg && fs.existsSync(arg) ? JSON.parse(fs.readFileSync(arg, 'utf8')) : null, from = +(process.env.FWD_START ? Date.parse(process.env.FWD_START) / 1000 : START);
    const r = build(ledger(set, from), base, iso(D.t[D.n - 1] + D.sec), prev);
    if (arg) fs.writeFileSync(arg, JSON.stringify(r, null, 1) + '\n');
    console.log(r.verdict, r.reading, 'n', r.n, 'total', r.total, 'pending', r.pending.length, 'band A', JSON.stringify(r.range.A), 'B95', r.range.noEdgeP95); }
}
