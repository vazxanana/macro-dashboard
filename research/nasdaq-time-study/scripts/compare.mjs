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


const O = JSON.parse(fs.readFileSync('bookO-trades.json', 'utf8')), N = JSON.parse(fs.readFileSync('bookN-trades.json', 'utf8')); const f = (v, d = 1) => (v == null || !isFinite(v) ? '—' : v.toFixed(d));
const yr = (x) => new Date(x.ts * 1000).getUTCFullYear(), mk = (x) => new Date(x.exitT * 1000).toISOString().slice(0, 7);
console.log('year   book O (R, n)      book N: l1 / l5 (R, n)   O+N at equal risk (R)'); let totO = 0, totN = 0;
for (let y = 2020; y <= 2026; y++) { const o = O.filter((x) => yr(x) === y), n = N.filter((x) => yr(x) === y); const so = o.reduce((s, x) => s + x.net, 0), sn = n.reduce((s, x) => s + x.net, 0); console.log(String(y), `${f(so, 0).padStart(6)} (${o.length})`.padEnd(18), `${f(sn, 0).padStart(6)} (${n.length})`.padEnd(24), f(so + sn, 0).padStart(6)); }
console.log('N by rule:', [...new Set(N.map((x) => x.rule))].map((r) => `${r}: ${f(N.filter((x) => x.rule === r).reduce((s, x) => s + x.net, 0), 0)}R n${N.filter((x) => x.rule === r).length}`).join(' | '));
// monthly correlation of the two books
const months = new Set([...O, ...N].map(mk)); const mo = new Map(), mn = new Map(); O.forEach((x) => mo.set(mk(x), (mo.get(mk(x)) || 0) + x.net)); N.forEach((x) => mn.set(mk(x), (mn.get(mk(x)) || 0) + x.net)); const ks = [...months].sort(); const a = ks.map((k) => mo.get(k) || 0), b = ks.map((k) => mn.get(k) || 0);
console.log('\nmonthly correlation O vs N (n ' + ks.length + '):', 'Pearson', f(pear(a, b), 3), '| Spearman', f(spear(a, b).r, 3), 't', f(spear(a, b).t, 2));
console.log('Pre-2025 months:', (() => { const i = ks.filter((k) => k < '2025'); const s = spear(i.map((k) => mo.get(k) || 0), i.map((k) => mn.get(k) || 0)); return 'Spearman ' + f(s.r, 3) + ' t ' + f(s.t, 2) + ' n ' + s.n; })());
// the 09:00 UTC hour for the N book
const hr = (x) => new Date(x.ts * 1000).getUTCHours(), dst = (x) => { const m = new Date(x.ts * 1000).getUTCMonth(); return m >= 3 && m <= 9; };
const row = (a) => (a.length ? `${f(mean(a.map((x) => x.net)), 2)} (n${a.length})` : '—');
console.log('\nBook N at 09 UTC: summer', row(N.filter((x) => hr(x) === 9 && dst(x))), '| winter', row(N.filter((x) => hr(x) === 9 && !dst(x))), '| all other hours', row(N.filter((x) => hr(x) !== 9)));
console.log('Book N net R/trade by UTC hour:', [...Array(24).keys()].filter((h) => N.some((x) => hr(x) === h)).map((h) => `${h}:${row(N.filter((x) => hr(x) === h))}`).join(' | '));
