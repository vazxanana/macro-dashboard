// Order flow study: the 14 tests of PREREGISTRATION.md.  node research/edge/order-flow/run.mjs <dir>  (rows written by fetch.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from './lib.mjs';
import { buildDays, daySkip, vbTrade, normP, holm, rng } from '../gold-vol-breakout/run.mjs';
const dir = process.argv[2], read = (n) => JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8'));
const r3 = (v) => Math.round(v * 1000) / 1000, SPLIT = Date.UTC(2024, 0, 1) / 1000, WIN = { IS: (t) => t < SPLIT, OOS: (t) => t >= SPLIT };
const gold = read('gold'), nas = read('nas'), btc = read('btc'), fl = (rows) => new Map(rows.map((r) => [r[0], [r[9], r[10]]]));
const paxg = fl(read('paxg')), perp = fl(read('xauperp'));
const G = { slip: 0.1 }, N = { slip: 0.5 }, B = { pct: 0.0006 }, hours = (t) => { const h = t % 86400; return h >= 3600 && h <= 16.75 * 3600; };
const SRC = { GQ: [gold, null, G, hours], NQ: [nas, null, N, hours], GP: [gold, paxg, G, hours], BT: [btc, null, B, () => true] };
const sum = (tr) => ({ n: tr.length, net: r3(L.mean(tr.map((x) => x.net))), gross: r3(L.mean(tr.map((x) => x.gross))), net2: r3(L.mean(tr.map((x) => x.net2))), t: r3(L.monthT(tr)), grossT: r3(L.monthT(tr, 'gross')), win: r3(tr.filter((x) => x.net > 0).length / (tr.length || 1)) });
function book(rows, cs, pick, cost, ok) {
  const out = []; let free = 0;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i], e = c.last + 1, at = rows[e]?.[0]; if (at !== c.t + L.M15 || at < free || !ok(at) || c.z == null || !(c.atr > 0)) continue;   // entry candle must follow at once
    const s = pick(i); if (!s) continue; const x = L.trade(rows, e, s, 2 * c.atr, cost); if (x) { out.push(x); free = x.endT; }
  }
  return out;
}
const tests = {};
const runSrc = (key, [rows, flow, cost, ok], placebo = true) => {
  const cs = L.mark(L.m15(rows, flow));
  for (const k of ['S1', 'S2', 'S3']) {
    const tr = book(rows, cs, (i) => L.signal(cs, i, k), cost, ok), T = { IS: sum(tr.filter((x) => WIN.IS(x.t))), OOS: sum(tr.filter((x) => WIN.OOS(x.t))), byYear: {} };
    for (const x of tr) { const y = L.day(x.t).slice(0, 4); (T.byYear[y] ||= []).push(x.net); } for (const y in T.byYear) T.byYear[y] = { n: T.byYear[y].length, net: r3(L.mean(T.byYear[y])) };
    if (placebo) {
      const pool = cs.map((c, i) => i).filter((i) => { const c = cs[i], at = rows[c.last + 1]?.[0]; return at === c.t + L.M15 && WIN.OOS(at) && ok(at) && c.z != null && c.atr > 0; });
      const runs = []; for (let s = 1; s <= 40; s++) { const R = rng(s), v = []; while (v.length < T.OOS.n) { const c = cs[pool[Math.floor(R() * pool.length)]], x = L.trade(rows, c.last + 1, R() < 0.5 ? 1 : -1, 2 * c.atr, cost); v.push(x.net); } runs.push(L.mean(v)); }
      T.beaten = runs.filter((v) => T.OOS.net > v).length; T.random = r3(L.mean(runs));
    }
    tests[`${key}-${k}`] = T;
  }
};
for (const k in SRC) runSrc(k, SRC[k]);
// F: the gold breakout, split by the flow of the hour before its fill
const lastDay = Math.floor(gold.at(-1)[0] / 86400) * 86400;
const days = buildDays(gold.filter((r) => r[0] < lastDay).map((r) => [r[0], ...[1, 2, 3, 4].map((k) => (r[k] + r[k + 4]) / 2), r[9] + r[10]])), vb = [];
for (const d of days) { if (daySkip(d)) continue; const x = vbTrade(d.bars, { k: 0.5, prevRange: d.prevRange }); if (!x.skip) vb.push({ t: x.fillT, side: x.side, net: x.net, gross: x.R, net2: x.net2 }); }
const F = { all: { IS: sum(vb.filter((x) => WIN.IS(x.t))), OOS: sum(vb.filter((x) => WIN.OOS(x.t))) } };
for (const [k, flow] of [['GQ', fl(gold)], ['GP', paxg]]) {
  const T = {}; for (const w in WIN) { const a = [], b = []; for (const x of vb) { if (!WIN[w](x.t)) continue; const f = L.flowBefore(flow, x.t); if (f == null || !f) continue; (Math.sign(f) === x.side ? a : b).push(x); } T[w] = { with: sum(a), against: sum(b), diff: r3(L.mean(a.map((x) => x.net)) - L.mean(b.map((x) => x.net))), t: r3(L.welch(a.map((x) => x.net), b.map((x) => x.net))) }; }
  tests[`${k}-F`] = T;
}
const ks = Object.keys(tests), adj = holm(ks.map((k) => normP(tests[k].OOS.t)));
ks.forEach((k, i) => { const T = tests[k], o = T.OOS, s = T.IS; T.holm = r3(adj[i]);
  T.pass = k.endsWith('-F') ? o.diff > 0 && s.diff > 0 && o.t >= 2 && adj[i] < 0.05 && o.with.net > 0 : o.net > 0 && o.t >= 2 && adj[i] < 0.05 && o.net2 > 0 && T.beaten > 38 && s.net > 0 && o.n >= 100 && s.n >= 100; });
const main = { ...tests }; for (const k in tests) delete tests[k]; runSrc('XP', [gold, perp, G, hours], false);
const span = (r) => `${L.day(r[0][0])} .. ${L.day(r.at(-1)[0])}`, passed = ks.filter((k) => main[k].pass);
const R = { study: 'order-flow', verdict: `${passed.length ? 'PASS' : 'FAIL'}, ${passed.length} of 14`, passed, data: { gold: span(gold), nas: span(nas), btc: span(btc) }, tests: main, breakout: F.all, goldPerpReportedOnly: { ...tests } };
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'result.json'), JSON.stringify(R, null, 1) + '\n');
console.log(R.verdict, R.data); for (const k in main) { const { byYear, ...x } = main[k]; console.log(k, JSON.stringify(x)); } console.log('breakout', JSON.stringify(F.all)); for (const k in tests) console.log(k, JSON.stringify(tests[k]));
