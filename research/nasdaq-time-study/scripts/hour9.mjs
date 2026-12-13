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
const yr = (x) => new Date(x.ts * 1000).getUTCFullYear(), hr = (x) => new Date(x.ts * 1000).getUTCHours(), mn = (x) => new Date(x.ts * 1000).getUTCMinutes();
const nyh = (x) => +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(new Date(x.ts * 1000));
const H9 = T.filter((x) => hr(x) === 9); console.log('hour 09 UTC trades:', H9.length, 'net', f(mean(H9.map((x) => x.net))), 't', f(tOf(H9.map((x) => x.net)).t, 2));
console.log(' by year:', [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => { const a = H9.filter((x) => yr(x) === y); return `${y}: ${f(mean(a.map((x) => x.net)), 2)} (${a.length})`; }).join(' | '));
console.log(' by rule:', [...new Set(H9.map((x) => x.rule))].map((r) => { const a = H9.filter((x) => x.rule === r); return `${r}: ${f(mean(a.map((x) => x.net)), 2)} (${a.length})`; }).join(' | '));
console.log(' by side:', [1, -1].map((s) => { const a = H9.filter((x) => x.side === s); return `${s > 0 ? 'buy' : 'sell'}: ${f(mean(a.map((x) => x.net)), 2)} (${a.length})`; }).join(' | '));
console.log(' by minute of the hour:', [0, 15, 30, 45].map((m) => { const a = H9.filter((x) => mn(x) >= m && mn(x) < m + 15); return `:${String(m).padStart(2, '0')}: ${f(mean(a.map((x) => x.net)), 2)} (${a.length})`; }).join(' | '));
console.log(' by New York hour (DST moves it between 4 and 5):', [4, 5].map((h) => { const a = H9.filter((x) => nyh(x) === h); return `${h}: ${f(mean(a.map((x) => x.net)), 2)} (${a.length})`; }).join(' | '));
console.log(' neighbours 08h and 10h:', [8, 10].map((h) => { const a = T.filter((x) => hr(x) === h); return `${h}h: ${f(mean(a.map((x) => x.net)), 3)} (${a.length}) t ${f(tOf(a.map((x) => x.net)).t, 2)}`; }).join(' | '));
// walk-forward: choose the hours to skip from the years BEFORE the one traded (n >= 40 and t <= -2), apply to that year
const hours = [...Array(24).keys()]; let tot = 0, base = 0, skippedN = 0; const per = [];
for (let y = 2022; y <= 2026; y++) { const past = T.filter((x) => yr(x) < y), now = T.filter((x) => yr(x) === y); const bad = hours.filter((h) => { const a = past.filter((x) => hr(x) === h).map((x) => x.net); return a.length >= 40 && tOf(a).t <= -2; });
  const kept = now.filter((x) => !bad.includes(hr(x))), gain = kept.reduce((s, x) => s + x.net, 0) - now.reduce((s, x) => s + x.net, 0); tot += gain; per.push(`${y}: skip [${bad.join(',')}] gain ${f(gain, 1)}R (skipped ${now.length - kept.length} trades)`); skippedN += now.length - kept.length; }
console.log('\nWalk-forward (hours with n >= 40 and t <= -2 in earlier years are skipped the next year):'); per.forEach((l) => console.log(' ', l)); console.log('  total gain', f(tot, 1), 'R over 2022-2026');
// placebo: the same number of skipped trades chosen as random hours of the same count each year
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296); let beat = 0; const NS = 4000;
const realPlan = []; for (let y = 2022; y <= 2026; y++) { const past = T.filter((x) => yr(x) < y); realPlan.push({ y, k: hours.filter((h) => { const a = past.filter((x) => hr(x) === h).map((x) => x.net); return a.length >= 40 && tOf(a).t <= -2; }).length }); }
for (let n = 0; n < NS; n++) { let g = 0; for (const { y, k } of realPlan) { const now = T.filter((x) => yr(x) === y); const pick = new Set(); while (pick.size < k) pick.add(Math.floor(rnd() * 24)); g += now.filter((x) => pick.has(hr(x))).reduce((s, x) => s - x.net, 0); } if (g >= tot) beat++; }
console.log('  random hour choices (same count each year) do as well as the real rule in', f(beat / NS * 100, 1) + '% of 4,000 draws');
// the same check with the hour-9 rule, found on 2020-2022 only, then judged on 2023-2026
const a1 = T.filter((x) => yr(x) <= 2022 && hr(x) === 9).map((x) => x.net), a2 = T.filter((x) => yr(x) >= 2023 && hr(x) === 9).map((x) => x.net); console.log('\nHour 09 found on 2020-2022:', 'n', a1.length, 'net', f(mean(a1)), 't', f(tOf(a1).t, 2), '| unseen 2023-2026: n', a2.length, 'net', f(mean(a2)), 't', f(tOf(a2).t, 2));
