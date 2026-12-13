import fs from 'node:fs'; import zlib from 'node:zlib';
import { PERIODS, measure, pairT } from './studycopy.mjs';
import { releases } from '/workspace/macro-dashboard/research/edge/vb-news-days/run.mjs';
const SPLITX = null;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d; for (let m = 1; m <= 200; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break; } return h; }
function ibeta(x, a, b) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
const pT = (t, df) => (df > 0 && isFinite(t) ? ibeta(df / (df + t * t), df / 2, .5) : 1);   // two-sided
const tOfH = (a) => { const n = a.length; if (n < 3) return { n, m: n ? mean(a) : NaN, t: NaN, p: 1 }; const m = mean(a), s = sd(a), t = s > 0 ? m / (s / Math.sqrt(n)) : 0; return { n, m, t, p: pT(t, n - 1) }; };
const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const rk = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = rk; i = j + 1; } return r; };
const pear = (x, y) => { const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0; };
const spear = (x, y) => { const n = x.length; if (n < 8) return { n, r: NaN, t: NaN, p: 1 }; const r = pear(rank(x), rank(y)), t = r * Math.sqrt((n - 2) / (1 - r * r)); return { n, r, t, p: pT(t, n - 2) }; };
const holm = (ps) => { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let mx = 0; o.forEach(([p, i], k) => { mx = Math.max(mx, Math.min(1, p * (ps.length - k))); out[i] = mx; }); return out; };
const bh = (ps) => { const m = ps.length, o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(m); let mn = 1; for (let k = m - 1; k >= 0; k--) { mn = Math.min(mn, o[k][0] * m / (k + 1)); out[o[k][1]] = mn; } return out; };


const trades = JSON.parse(fs.readFileSync('bookO-trades.json', 'utf8')); const last = Date.parse('2026-12-11T22:00:00Z') / 1000;
const relDays = new Set(releases(JSON.parse(fs.readFileSync('/workspace/macro-dashboard/council/consensus-history.json', 'utf8'))).map((r) => r.day)); const dk = (ts) => new Date(ts * 1000).toISOString().slice(0, 10);
const dtf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ny = (t) => { const p = {}; for (const x of dtf.formatToParts(new Date(t * 1000))) p[x.type] = x.value; return { date: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute }; };
const lr = (o, c) => Math.log(c / o) * 1e4;
function cashDays(rows, fine) { const days = new Map(); for (const [t, o, h, l, c] of rows) { const q = ny(t); let d = days.get(q.date); if (!d) { d = { date: q.date, dow: new Date(q.date + 'T12:00:00Z').getUTCDay(), bars: [] }; days.set(q.date, d); } d.bars.push({ m: q.m, o, h, l, c }); }
  const out = []; for (const d of days.values()) { if (d.dow < 1 || d.dow > 5) continue; const x = d.bars.filter((q) => q.m >= 570 && q.m < 960); if (!x.length || (fine ? x.length < 76 : x.length < 13)) continue; out.push({ date: d.date, dow: d.dow, r: lr(x[0].o, x[x.length - 1].c), hi: Math.max(...x.map((q) => q.h)), lo: Math.min(...x.map((q) => q.l)) }); } return out.sort((a, b) => (a.date < b.date ? -1 : 1)); }
const oldRows = JSON.parse(zlib.gunzipSync(fs.readFileSync('nas100-30m-old.json.gz'))).filter((r) => r[0] < Date.parse('2019-01-01T00:00:00Z') / 1000);
let fine = []; for (let y = 2019; y <= 2026; y++) fine = fine.concat(JSON.parse(zlib.gunzipSync(fs.readFileSync(`cache/nas100/5m-${y}.json.gz`)))); const CD = cashDays(oldRows, false).concat(cashDays(fine, true));
const lnR = CD.map((f) => Math.log(Math.log(f.hi / f.lo) * 1e4)), idxOf = new Map(CD.map((f, i) => [f.date, i]));
console.log('cash days', CD.length, CD[0].date, CD.at(-1).date);
function ols(X, y) { const k = X[0].length, A = Array.from({ length: k }, () => new Array(k + 1).fill(0)); for (let i = 0; i < X.length; i++) for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += X[i][a] * X[i][b]; A[a][k] += X[i][a] * y[i]; }
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j]; } } return A.map((row, i) => row[k] / row[i]); }
const feat = (i) => { const x = [1, lnR[i - 1], mean(lnR.slice(i - 5, i)), mean(lnR.slice(i - 22, i))]; for (let w = 2; w <= 5; w++) x.push(CD[i].dow === w ? 1 : 0); return x; };
const fitIdx = [...CD.keys()].filter((i) => i >= 22 && CD[i].date < '2020-01-01'); const b = ols(fitIdx.map(feat), fitIdx.map((i) => lnR[i])); console.log('HAR fitted on', fitIdx.length, 'days before 2020:', b.map((x) => +x.toFixed(3)).join(' '));
const pred = CD.map((_, i) => (i >= 22 ? feat(i).reduce((s, v, j) => s + v * b[j], 0) : null));
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const pct = CD.map((_, k) => (k >= 272 ? pred.slice(k - 250, k).filter((p) => p < pred[k]).length / 250 : null)), ratio = CD.map((_, k) => (k >= 272 ? Math.exp(pred[k]) / med(pred.slice(k - 250, k).map(Math.exp)) : null));
const priorRank = CD.map((_, k) => (k >= 273 ? CD.slice(k - 251, k - 1).filter((f) => Math.abs(f.r) < Math.abs(CD[k - 1].r)).length / 250 : null));
// the cash day a trade belongs to: its own date before the 16:00 close, the next weekday after it
const dayOf = (ts) => { const q = ny(ts); let d = q.date; if (q.m >= 960) d = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10); for (let n = 0; n < 6; n++) { const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w >= 1 && w <= 5 && idxOf.has(d)) return { k: idxOf.get(d), m: q.m, date: d }; d = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10); } return null; };
for (const x of trades) { const q = dayOf(x.ts); x.k = q ? q.k : null; x.m = q ? q.m : null; x.dow = q ? CD[q.k].dow : null; x.pct = q && pct[q.k] != null ? pct[q.k] : null; x.ratio = q && ratio[q.k] != null ? ratio[q.k] : null; x.pr = q ? priorRank[q.k] : null; x.prevDir = q && q.k >= 1 ? Math.sign(CD[q.k - 1].r) : 0; x.rel = relDays.has(dk(x.ts)); }
const PN = Object.keys(PERIODS), known = trades.filter((x) => x.pct != null);
console.log('trades with a forecast', known.length, 'of', trades.length);
const LEV = [
  ['L1 skip wild days (forecast in top third)', (x) => !(x.pct >= 2 / 3)], ['L2 skip calm days (forecast in bottom third)', (x) => !(x.pct <= 1 / 3)],
  ['L4 only entries 09:30-12:00', (x) => x.m >= 570 && x.m < 720], ['L5 skip entries outside the cash session', (x) => x.m >= 570 && x.m < 960], ['L6 skip Thursday', (x) => x.dow !== 4],
  ['L7 skip after a top-fifth |move| day', (x) => !(x.pr >= 0.8)], ['L8 skip CPI / payrolls / FOMC days', (x) => !x.rel], ['L9 only trades against the prior day\'s direction', (x) => x.prevDir !== 0 && x.side * x.prevDir < 0] ];
const base = known; const welch = (a, b2) => { if (a.length < 10 || b2.length < 10) return { t: NaN, p: 1, d: NaN }; const ma = mean(a), mb = mean(b2), se = Math.sqrt(sd(a) ** 2 / a.length + sd(b2) ** 2 / b2.length), t = (ma - mb) / se; return { t, p: pT(t, Math.min(a.length, b2.length) - 1), d: ma - mb }; };
const rows = []; const f = (m) => `n${m.n} tot ${m.total} (${m.net}/tr) mT ${m.monthT} DD ${m.maxDD}`;
const periods = ['before', 'D', 'C']; console.log('\nBASE (trades with a forecast): ' + periods.map((p) => `${p}: ${f(measure(base, PERIODS[p], last))}`).join(' | '));
for (const [name, keep] of LEV) { const kept = base.filter(keep), skipped = base.filter((x) => !keep(x)); const m = Object.fromEntries(periods.map((p) => [p, measure(kept, PERIODS[p], last)])), m2 = Object.fromEntries(periods.map((p) => [p, measure(kept, PERIODS[p], last, 'net2')])), bm = Object.fromEntries(periods.map((p) => [p, measure(base, PERIODS[p], last)]));
  const inP = (x, p) => x.ts >= PERIODS[p][0] && x.ts < PERIODS[p][1]; const wel = (p) => welch(kept.filter((x) => inP(x, p)).map((x) => x.net), skipped.filter((x) => inP(x, p)).map((x) => x.net)); const wb = wel('before'), wc = wel('C'), pooled = welch(kept.filter((x) => inP(x, 'before') || inP(x, 'C')).map((x) => x.net), skipped.filter((x) => inP(x, 'before') || inP(x, 'C')).map((x) => x.net));
  rows.push({ name, m, m2, bm, wb, wc, pooled, keptShare: kept.length / base.length, skipNet: { before: mean(skipped.filter((x) => inP(x, 'before')).map((x) => x.net)), C: mean(skipped.filter((x) => inP(x, 'C')).map((x) => x.net)) } }); }
const hp = holm(rows.map((r) => r.pooled.p)); rows.forEach((r, i) => (r.holm = hp[i]));
for (const r of rows) { const better = (p) => r.m[p].net > r.bm[p].net && r.m[p].maxDD <= r.bm[p].maxDD * 1.0001; console.log(`\n${r.name} (keeps ${(r.keptShare * 100).toFixed(0)}% of trades)`); for (const p of periods) console.log(`  ${p}: ${f(r.m[p])}   [base net ${r.bm[p].net}, DD ${r.bm[p].maxDD}]  2x cost total ${r.m2[p].total}`);
  console.log(`  kept minus skipped net R/trade: before ${r3(r.wb.d)} (t${r3(r.wb.t)}), C ${r3(r.wc.d)} (t${r3(r.wc.t)}) | pooled t ${r3(r.pooled.t)} p ${r3(r.pooled.p)} Holm ${r3(r.holm)} | skipped trades averaged ${r3(r.skipNet.before)}R before, ${r3(r.skipNet.C)}R in C | ${better('before') && better('C') && r.holm < 0.10 ? 'PASS' : 'no pass'}`); }
function r3(x) { return x == null || !isFinite(x) ? x : +x.toFixed(3); }
// ---- L3 sizing by the forecast at equal average risk
const w0 = (x) => Math.min(1.5, Math.max(0.5, 1 / x.ratio)); const sized = base.map((x) => ({ ...x })); for (const p of periods) { const v = sized.filter((x) => x.ts >= PERIODS[p][0] && x.ts < PERIODS[p][1]); const mw = mean(v.map(w0)); v.forEach((x) => (x.w = w0(x) / mw)); }
console.log('\nL3 size by forecast, equal average risk:'); for (const p of periods) { const a = measure(sized, PERIODS[p], last), bse = measure(base, PERIODS[p], last), a2 = measure(sized, PERIODS[p], last, 'net2'); console.log(`  ${p}: sized total ${a.total} DD ${a.maxDD} calmar ${a.calmar} | base total ${bse.total} DD ${bse.maxDD} calmar ${bse.calmar} | paired monthly t ${r3(pairT(a, bse))} | 2x cost sized total ${a2.total}`); }
fs.writeFileSync('obs-result.json', JSON.stringify({ rows: rows.map((r) => ({ name: r.name, m: Object.fromEntries(periods.map((p) => { const { months, ...x } = r.m[p]; return [p, x]; })), pooled: r.pooled, holm: r.holm })) }, null, 1));
