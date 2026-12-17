import fs from 'node:fs';
const O = JSON.parse(fs.readFileSync('bookO-trades.json', 'utf8')), N = JSON.parse(fs.readFileSync('bookN-trades.json', 'utf8')); const f = (v, d = 1) => (v == null || !isFinite(v) ? '—' : v.toFixed(d));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const POL = { 'fixed 0.5%': () => 0.5, 'fixed 0.25%': () => 0.25, 'S1 0.5 -> 0.25 at 10% DD -> 0.1 at 20%': (d) => (d >= 20 ? 0.1 : d >= 10 ? 0.25 : 0.5), 'S2 0.5 -> 0.25 at 15% -> 0.1 at 30%': (d) => (d >= 30 ? 0.1 : d >= 15 ? 0.25 : 0.5), 'S3 0.5 -> 0.25 at 5% -> 0.1 at 10%': (d) => (d >= 10 ? 0.1 : d >= 5 ? 0.25 : 0.5) };
const Y25 = Date.UTC(2025, 0, 1) / 1000;
function run(trades, pol, scale = 1) {   // trades: {ts, exitT, net}; each book's risk is pol(dd) * scale
  const T = [...trades].sort((a, b) => a.ts - b.ts), open = []; let eq = 0, pk = 0; const out = [];
  for (const x of T) { for (let i = open.length - 1; i >= 0; i--) if (open[i].exitT <= x.ts) { eq += open[i].pnl; pk = Math.max(pk, eq); open.splice(i, 1); }
    const r = pol(pk - eq) * scale, pnl = x.net * r; open.push({ exitT: x.exitT, pnl }); out.push({ ts: x.ts, exitT: x.exitT, pnl }); }
  const per = (a, b) => { const v = out.filter((q) => q.ts >= a && q.ts < b).sort((p, q) => p.exitT - q.exitT); let c = 0, p = 0, dd = 0; for (const q of v) { c += q.pnl; p = Math.max(p, c); dd = Math.max(dd, p - c); } return { ret: c, dd }; };
  return { before: per(0, Y25), since: per(Y25, 1e12), all: per(0, 1e12) };
}
const show = (title, trades, scale) => { console.log(`\n${title}`); console.log('policy'.padEnd(42), 'before 2025: return / max DD', ' since 2025: return / max DD', ' 2020-26: return / max DD'); for (const [n, p] of Object.entries(POL)) { const r = run(trades, p, scale); console.log(n.padEnd(42), `${f(r.before.ret, 0).padStart(7)}% /${f(r.before.dd, 0).padStart(4)}%`.padEnd(30), `${f(r.since.ret, 0).padStart(7)}% /${f(r.since.dd, 0).padStart(4)}%`.padEnd(28), `${f(r.all.ret, 0).padStart(7)}% /${f(r.all.dd, 0).padStart(4)}%`); } };
show('Book O (Obsidian Nasdaq) on its actual 2020-2026 sequence, additive % of starting equity', O, 1);
show('Book O + book N together, each at the policy risk (so twice the exposure)', O.concat(N), 1);
show('Book O + book N together, each at HALF the policy risk (same average exposure as O alone)', O.concat(N), 0.5);
// bootstrap on the daily results of the pair at half risk each, and of O alone, with the step-down applied to the simulated equity
const dk = (t) => new Date(t * 1000).toISOString().slice(0, 10);
function daily(trades) { const m = new Map(); for (const x of trades) m.set(dk(x.exitT), (m.get(dk(x.exitT)) || 0) + x.net); return m; }
let seed = 5; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
function boot(mapR, keys, pol, scale) { const R = keys.map((d) => mapR.get(d) || 0), N0 = 3000, fin = [], dds = []; for (let n = 0; n < N0; n++) { let c = 0, pk = 0, dd = 0, k = 0; while (k < 252) { const st = Math.floor(rnd() * (R.length - 21)); for (let j = 0; j < 21 && k < 252; j++, k++) { c += R[st + j] * pol(pk - c) * scale; pk = Math.max(pk, c); dd = Math.max(dd, pk - c); } } fin.push(c); dds.push(dd); } fin.sort((a, b) => a - b); const P = (x) => dds.filter((v) => v >= x).length / N0 * 100; return `median ${f(fin[N0 >> 1], 0)}% | year < -20%: ${f(fin.filter((v) => v < -20).length / N0 * 100, 0)}% | DD>=20%: ${f(P(20), 0)}% | DD>=40%: ${f(P(40), 0)}%`; }
const dO = daily(O), dP = daily(O.concat(N)); const allDays = [...new Set([...dO.keys(), ...dP.keys()])].sort();
for (const [pool, keys] of [['before 2025', allDays.filter((d) => d < '2025-01-01')], ['all 2020-26', allDays]]) { console.log(`\nBootstrap, pool ${pool}, 252 days:`); for (const [name, map, sc] of [['O alone', dO, 1], ['O + N, half risk each', dP, 0.5]]) for (const pn of ['fixed 0.5%', 'S1 0.5 -> 0.25 at 10% DD -> 0.1 at 20%', 'S3 0.5 -> 0.25 at 5% -> 0.1 at 10%']) console.log(' ', name.padEnd(22), pn.slice(0, 28).padEnd(29), boot(map, keys, POL[pn], sc)); }
