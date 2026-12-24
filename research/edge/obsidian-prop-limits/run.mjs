// node run.mjs <candle dir> <trades dir>   -> result.json (rates only: no trade, level or rule)
import fs from 'node:fs';
import { timeline, futures, cfd, luck, dayRate, taken, FUT, COMM } from './sim.mjs';
import { FIN } from '../../../council/fills.mjs';
const [cd, td] = process.argv.slice(2), day = (y, m, d) => Date.UTC(y, m - 1, d) / 1000, LIVE = day(2026, 11, 30);
const P = { unseen: [day(2020, 1, 1), day(2025, 1, 1)], seen: [day(2025, 1, 1), LIVE] }, C = {}, trades = [];
for (const mk of ['xau', 'nas100']) { C[mk] = JSON.parse(fs.readFileSync(`${cd}/${mk}-5m.json`)).filter((b) => b[0] >= day(2020, 1, 1));
  for (let y = 2020; y <= 2026; y++) for (const r of JSON.parse(fs.readFileSync(`${td}/${mk}-${y}.json`))) if (taken(r, mk)) trades.push({ ...r, mk }); }
const all = timeline(C, trades), r3 = (x) => x == null ? null : +x.toFixed(3), med = (a) => a.length ? +a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)].toFixed(0) : null;
let seed = 20261224; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mondays = (T) => { const o = []; let last = null; T.forEach((s, i) => { const w = Math.floor((s.t / 86400 + 3) / 7); if (w !== last && s.wd === 1) { last = w; o.push(i); } }); return o; };
function book(T, sim, o) { const S = mondays(T).filter((i) => T.at(-1).t - T[i].t >= 180 * 86400), R = S.map((i) => sim(T, i, { ...o, days: 180 })), c = {}; for (const r of R) c[r.how] = (c[r.how] || 0) + 1;
  const pass = R.filter((r) => r.how === 'pass'); let second = null; { const q = pass.filter((r) => r.i + 300 < T.length && T.at(-1).t - T[r.i].t >= 180 * 86400).map((r) => { let j = r.i; while (j < T.length - 1 && T[j].day === T[r.i].day) j++; return sim(T, j, { ...o, target: o.second ?? o.target, days: 180 }).how; }); if (q.length) second = { of: q.length, pass: q.filter((x) => x === 'pass').length }; }
  const b2b = {}; let i = S[0]; while (i != null && i < T.length - 1) { const r = sim(T, i, { ...o, days: 180 }); b2b[r.how] = (b2b[r.how] || 0) + 1; i = r.i + 1; }
  return { starts: S.length, ended: c, passRate: r3(pass.length / S.length), medianDaysToPass: med(pass.map((r) => r.days)), medianDaysToFail: med(R.filter((r) => !/pass|unfin|open/.test(r.how)).map((r) => r.days)), tradesAnAccount: med(R.map((r) => r.n)), second, backToBack: b2b }; }
const out = { built: '2026-12-24', trades: {}, futures: {}, ftmo: {}, live: {} };
for (const [k, [a, b]] of Object.entries(P)) { const T = all.filter((s) => s.t >= a && s.t < b);
  const net = trades.filter((r) => r.t >= a && r.t < b && r.R != null).map((r) => { const F = FUT[r.mk], c = (2 * F.tick * F.pv + COMM) / F.pv; return { t: r.t, mk: r.mk, g: r.R, n: r.R - c / Math.abs(r.e - r.x) }; });
  const mo = new Map(); for (const x of net) { const q = new Date(x.t * 1000).toISOString().slice(0, 7); mo.set(q, (mo.get(q) || 0) + x.n); } const v = [...mo.values()], m = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)), avg = (z, f) => r3(z.reduce((s, x) => s + x[f], 0) / z.length);
  out.trades[k] = { n: net.length, gross: avg(net, 'g'), net: avg(net, 'n'), monthT: r3(m / (sd / Math.sqrt(v.length))), gold: avg(net.filter((x) => x.mk === 'xau'), 'n'), nasdaq: avg(net.filter((x) => x.mk === 'nas100'), 'n') };
  out.futures[k] = {}; for (const risk of [250, 100, 500]) { const f = futures(T, 0, { risk, free: true }), L = f.list, B = book(T, futures, { risk, target: 3000 }); const ln = luck(L, 1000, rnd);
    out.futures[k][risk] = { ...B, days: L.length, netADay: r3(L.reduce((s, x) => s + x[1], 0) / L.length), taken: f.n, dayModel: r3(dayRate(L.map((x) => [x[1], x[2]]))), luckMedian: r3(ln[500]), luck95: r3(ln[950]) }; }
  out.ftmo[k] = {}; for (const risk of [0.005, 0.0025, 0.01]) out.ftmo[k][risk] = book(T, cfd, { risk, target: 0.10, second: 0.05, gfin: FIN.xau.long }); console.error(k); }
{ const T = all.filter((s) => s.t >= LIVE); for (const risk of [100, 250, 500]) { const r = futures(T, 0, { risk }), f = futures(T, 0, { risk, free: true }); out.live[risk] = { how: r.how, days: r3(r.days), balance: Math.round(r.bal), trades: r.n, withoutLimits: Math.round(f.bal - 50000) }; } const r = cfd(T, 0, { risk: 0.005, target: 0.1, gfin: FIN.xau.long }); out.live.ftmo = { how: r.how, days: r3(r.days), balance: Math.round(r.bal), trades: r.n }; }
const u = out.trades.unseen, F = out.futures.unseen[250]; out.verdict = u.net > 0 && u.monthT >= 2 && F.dayModel > F.luck95 ? 'PASS' : 'FAIL';
fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(out, null, 1) + '\n'); console.log(JSON.stringify(out, null, 1));
