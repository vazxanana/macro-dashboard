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


const N = JSON.parse(fs.readFileSync('bookN-trades.json', 'utf8')); const f = (v, d = 2) => (v == null || !isFinite(v) ? '—' : v.toFixed(d));
const hr = (x) => new Date(x.ts * 1000).getUTCHours(), yr = (x) => new Date(x.ts * 1000).getUTCFullYear(); const hold = (x) => (x.exitT - x.ts) / 3600;
// does the trade cross the 21:00 UTC break? (entry hour + hold crosses 21:00)
const crosses = (x) => { const e = x.ts, d = new Date(e * 1000); const brk = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 21) / 1000; const b = e < brk ? brk : brk + 86400; return x.exitT > b; };
const per = [['2020-22', (x) => yr(x) <= 2022], ['2023-24', (x) => yr(x) >= 2023 && yr(x) <= 2024], ['2025-26', (x) => yr(x) >= 2025]];
const row = (a) => (a.length ? `${f(mean(a.map((x) => x.net)))} (n${a.length}, t${f(tOf(a.map((x) => x.net)).t, 1)})` : '—');
console.log('Book N net R/trade: trades that hold across the 21:00 UTC break vs those that do not');
for (const [n, p] of per) console.log(`  ${n}: crosses ${row(N.filter((x) => p(x) && crosses(x)))} | does not cross ${row(N.filter((x) => p(x) && !crosses(x)))}`);
console.log('\nBook N by entry hour bucket (UTC):'); for (const [n, a, b] of [['00-03', 0, 4], ['04-10', 4, 11], ['11-13', 11, 14], ['14-19', 14, 20], ['20-23', 20, 24]]) console.log(`  ${n}: ` + per.map(([pn, p]) => `${pn} ${row(N.filter((x) => p(x) && hr(x) >= a && hr(x) < b))}`).join(' | '));
// the walk-forward rule: skip entries in the hour buckets that lost in earlier years
const early = N.filter((x) => hr(x) >= 4 && hr(x) < 11); console.log('\nSkip book N entries 04:00-10:59 UTC:', 'removes', early.length, 'of', N.length, 'trades; total net R', f(N.reduce((s, x) => s + x.net, 0), 1), '->', f(N.filter((x) => !(hr(x) >= 4 && hr(x) < 11)).reduce((s, x) => s + x.net, 0), 1));
for (const [n, p] of per) { const a = N.filter(p), k = a.filter((x) => !(hr(x) >= 4 && hr(x) < 11)); console.log(`  ${n}: ${f(a.reduce((s, x) => s + x.net, 0), 1)} -> ${f(k.reduce((s, x) => s + x.net, 0), 1)}`); }
