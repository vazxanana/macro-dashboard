import fs from 'node:fs';
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d; for (let m = 1; m <= 200; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break; } return h; }
function ibeta(x, a, b) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
const pT = (t, df) => (df > 0 && isFinite(t) ? ibeta(df / (df + t * t), df / 2, .5) : 1);   // two-sided
const tOf = (a) => { const n = a.length; if (n < 3) return { n, m: n ? mean(a) : NaN, t: NaN, p: 1 }; const m = mean(a), s = sd(a), t = s > 0 ? m / (s / Math.sqrt(n)) : 0; return { n, m, t, p: pT(t, n - 1) }; };
const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const rk = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = rk; i = j + 1; } return r; };
const pear = (x, y) => { const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0; };
const spear = (x, y) => { const n = x.length; if (n < 8) return { n, r: NaN, t: NaN, p: 1 }; const r = pear(rank(x), rank(y)), t = r * Math.sqrt((n - 2) / (1 - r * r)); return { n, r, t, p: pT(t, n - 2) }; };
const holm = (ps) => { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let mx = 0; o.forEach(([p, i], k) => { mx = Math.max(mx, Math.min(1, p * (ps.length - k))); out[i] = mx; }); return out; };
const bh = (ps) => { const m = ps.length, o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(m); let mn = 1; for (let k = m - 1; k >= 0; k--) { mn = Math.min(mn, o[k][0] * m / (k + 1)); out[o[k][1]] = mn; } return out; };


const T = JSON.parse(fs.readFileSync('bookO-trades.json', 'utf8')); const f = (v, d = 3) => (v == null || !isFinite(v) ? '—' : v.toFixed(d));
for (const x of T) { const d = new Date(x.ts * 1000); x.u = d.getUTCHours(); x.w = d.getUTCDay(); x.y = d.getUTCFullYear(); x.dst = (() => { const m = d.getUTCMonth(); return m >= 3 && m <= 9 ? 1 : 0; })(); }
const D = (x) => x.y <= 2022, C = (x) => x.y >= 2023;
const feats = { hour: (x) => x.u, weekday: (x) => x.w, side: (x) => x.side }; const rules = [...new Set(T.map((x) => x.rule))];
const cells = []; for (const r of [...rules, 'ALL']) for (const [fn, fe] of Object.entries(feats)) { const vals = [...new Set(T.map(fe))]; for (const v of vals) { const sel = T.filter((x) => (r === 'ALL' || x.rule === r) && fe(x) === v); cells.push({ r, fn, v, d: sel.filter(D).map((x) => x.net), c: sel.filter(C).map((x) => x.net) }); } }
const tested = cells.filter((q) => q.d.length >= 20 && q.c.length >= 20); const found = tested.filter((q) => tOf(q.d).t <= -2);
console.log('cells with >= 20 trades in both halves:', tested.length, '| losing at t <= -2 on 2020-2022:', found.length);
const rows = found.map((q) => ({ ...q, td: tOf(q.d), tc: tOf(q.c) })).sort((a, b) => a.td.t - b.td.t);
for (const q of rows) console.log(`  ${q.r.padEnd(3)} ${q.fn} ${String(q.v).padStart(2)}: 2020-22 ${f(q.td.m, 2)} (n${q.d.length}, t${f(q.td.t, 1)}) -> 2023-26 ${f(q.tc.m, 2)} (n${q.c.length}, t${f(q.tc.t, 1)}) ${q.tc.m < 0 && q.tc.p < 0.1 ? '  <- repeats' : q.tc.m < 0 ? '  (same sign)' : '  (reverses)'}`);
const pooled = rows.map((q) => q.c.length ? mean(q.c) : null).filter((v) => v != null); console.log('\nAmong the', rows.length, 'cells found on 2020-2022: unseen 2023-2026 mean R/trade of each cell averaged', f(mean(pooled), 3), '| cells negative again', rows.filter((q) => mean(q.c) < 0).length, 'of', rows.length);
// placebo: pick the same number of random cells from the same pool and see how many are negative again
let seed = 3; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296); const NS = 5000; let ge = 0; const real = rows.filter((q) => mean(q.c) < 0).length;
for (let n = 0; n < NS; n++) { const pick = new Set(); while (pick.size < rows.length) pick.add(Math.floor(rnd() * tested.length)); let k = 0; for (const i of pick) if (mean(tested[i].c) < 0) k++; if (k >= real) ge++; }
console.log('random cells of the same count are negative on 2023-2026 at least that often in', f(ge / NS * 100, 1) + '% of draws (expected by chance about half)');
fs.writeFileSync('scan.json', JSON.stringify(rows.map((q) => ({ r: q.r, fn: q.fn, v: q.v, d: q.td, c: q.tc })), null, 1));
