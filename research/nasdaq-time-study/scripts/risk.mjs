import fs from 'node:fs'; import zlib from 'node:zlib';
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


const T = JSON.parse(fs.readFileSync('bookO-trades.json', 'utf8')); const f = (v, d = 2) => (v == null || !isFinite(v) ? '—' : v.toFixed(d));
const dkey = (t) => new Date(t * 1000).toISOString().slice(0, 10), mkey = (t) => new Date(t * 1000).toISOString().slice(0, 7);
// ---- 1. what risk a trade can this book carry? block bootstrap of daily R (by exit day), 21-day blocks, 252-day horizon
const byDay = new Map(); for (const x of T) byDay.set(dkey(x.exitT), (byDay.get(dkey(x.exitT)) || 0) + x.net);
const days = [...byDay.keys()].sort(); const pools = { 'all years 2020-2026': days, 'before 2025 (2020-2024)': days.filter((d) => d < '2025-01-01'), 'since 2025': days.filter((d) => d >= '2025-01-01') };
let seed = 99; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
console.log('Risk a trade vs the chance of a deep drawdown in one year (additive %, block bootstrap of the book\'s daily R)');
console.log('pool'.padEnd(26), 'risk/trade', 'median year', 'P(year ends < -20%)', 'P(max DD >= 20%)', 'P(max DD >= 40%)', 'P(max DD >= 60%)');
for (const [name, pool] of Object.entries(pools)) { const R = pool.map((d) => byDay.get(d)); const mR = mean(R);
  for (const risk of [0.5, 0.25, 0.1]) { const N = 4000, fin = [], dds = []; for (let n = 0; n < N; n++) { let c = 0, pk = 0, dd = 0, k = 0; while (k < 252) { const st = Math.floor(rnd() * (R.length - 21)); for (let j = 0; j < 21 && k < 252; j++, k++) { c += R[st + j] * risk; pk = Math.max(pk, c); dd = Math.max(dd, pk - c); } } fin.push(c); dds.push(dd); }
    fin.sort((a, b) => a - b); const P = (a, x) => a.filter((v) => v >= x).length / a.length; console.log(name.padEnd(26), (risk + '%').padEnd(10), f(fin[Math.floor(N / 2)], 0).padStart(8) + '%', f(fin.filter((v) => v < -20).length / N * 100, 0).padStart(14) + '%', f(P(dds, 20) * 100, 0).padStart(17) + '%', f(P(dds, 40) * 100, 0).padStart(15) + '%', f(P(dds, 60) * 100, 0).padStart(15) + '%'); } }
// ---- 2. does the market's behaviour in 2025-26 explain it? monthly microstructure of the Nasdaq vs the book's monthly R
let rows = []; for (let y = 2019; y <= 2026; y++) rows = rows.concat(JSON.parse(zlib.gunzipSync(fs.readFileSync(`cache/nas100/5m-${y}.json.gz`))));
const M = new Map(); for (let i = 1; i < rows.length; i++) { if (rows[i][0] - rows[i - 1][0] !== 300) continue; const k = mkey(rows[i][0]); let m = M.get(k); if (!m) { m = { r5: [], r30: [], rg: [] }; M.set(k, m); } m.r5.push(Math.log(rows[i][4] / rows[i - 1][4])); }
for (let y = 2019; y <= 2026; y++) {}
// 30-minute returns from the same candles: closes at :00 and :30
const c30 = new Map(); for (const r of rows) if (new Date(r[0] * 1000).getUTCMinutes() % 30 === 25) c30.set(r[0] + 300, r[4]);
const ks = [...c30.keys()].sort((a, b) => a - b); for (let i = 1; i < ks.length; i++) { if (ks[i] - ks[i - 1] !== 1800) continue; const m = M.get(mkey(ks[i])); if (m) m.r30.push(Math.log(c30.get(ks[i]) / c30.get(ks[i - 1]))); }
const bookM = new Map(); for (const x of T) bookM.set(mkey(x.exitT), (bookM.get(mkey(x.exitT)) || 0) + x.net);
const feat = []; for (const [k, m] of [...M.entries()].sort()) { if (k < '2020-01' || m.r5.length < 3000 || m.r30.length < 300) continue; const v5 = sd(m.r5) ** 2, v30 = sd(m.r30) ** 2, ac1 = pear(m.r30.slice(0, -1), m.r30.slice(1)); feat.push({ k, rv: Math.sqrt(m.r5.reduce((s, x) => s + x * x, 0)) * 1e2, vr: v30 / (6 * v5), ac1, book: bookM.get(k) || 0 }); }
console.log('\nMonths:', feat.length); const sp = (key) => spear(feat.map((x) => x[key]), feat.map((x) => x.book)); for (const [k, n] of [['rv', 'realised volatility of the month'], ['vr', 'variance ratio 30m vs 5m (above 1 = trending)'], ['ac1', 'first autocorrelation of 30-minute returns']]) { const s2 = sp(k); console.log(`  ${n}: rank corr with the book's monthly R ${f(s2.r, 3)} (t ${f(s2.t)}, n ${s2.n})`); }
const yrs = {}; feat.forEach((x) => (yrs[x.k.slice(0, 4)] ||= []).push(x)); console.log('\nyear   book R | monthly rv  vr  ac1(30m)'); for (const [y, a] of Object.entries(yrs)) console.log(y, f(a.reduce((s, x) => s + x.book, 0), 0).padStart(7), '|', f(mean(a.map((x) => x.rv)), 1).padStart(7), f(mean(a.map((x) => x.vr)), 3).padStart(6), f(mean(a.map((x) => x.ac1)), 3).padStart(7));
fs.writeFileSync('regime-months.json', JSON.stringify(feat));
