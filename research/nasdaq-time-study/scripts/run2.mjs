import fs from 'node:fs'; import zlib from 'node:zlib';
import { HISTORY, EVENTS } from '/workspace/macro-dashboard/council/events.mjs';
const SPLIT = '2025-07-01', COST = 4;
// ---------- maths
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

let seed = 4242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const dtf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function build(file) {
  const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(file))), days = new Map();
  for (const [t, o, h, l, c, v] of rows) { const p = {}; for (const x of dtf.formatToParts(new Date(t * 1000))) p[x.type] = x.value; const date = `${p.year}-${p.month}-${p.day}`, m = +p.hour * 60 + +p.minute;
    let d = days.get(date); if (!d) { d = { date, dow: new Date(date + 'T12:00:00Z').getUTCDay(), bars: [] }; days.set(date, d); } d.bars.push({ m, t, o, h, l, c, v }); }
  return days;
}
const old = build('nas100-30m-old.json.gz'), neu = build('nas100-5m.json.gz');
const lr = (o, c) => Math.log(c / o) * 1e4;
// a cash day: every half hour 09:30..15:30 present (old) / >= 76 of 78 five-minute candles (new). returns { r, hi, lo, slots: 13 half-hour returns }
function cash(d, fine) {
  if (d.dow < 1 || d.dow > 5) return null; const x = d.bars.filter((q) => q.m >= 570 && q.m < 960); if (!x.length) return null;
  if (fine ? x.length < 76 : x.length < 13) return null;
  const slots = []; for (let s = 0; s < 13; s++) { const y = x.filter((q) => q.m >= 570 + s * 30 && q.m < 600 + s * 30); if (!y.length || (fine && y.length < 5)) return null; slots.push(lr(y[0].o, y[y.length - 1].c)); }
  return { r: lr(x[0].o, x[x.length - 1].c), hi: Math.max(...x.map((q) => q.h)), lo: Math.min(...x.map((q) => q.l)), o: x[0].o, c: x[x.length - 1].c, slots, x };
}
const mk = (days, fine) => { const L = []; for (const d of days.values()) { const c = cash(d, fine); if (c) L.push({ date: d.date, dow: d.dow, ...c, h: d.date < SPLIT ? 'A' : 'B' }); } L.sort((p, q) => (p.date < q.date ? -1 : 1)); return L; };
const O = mk(old, false).filter((f) => f.date < '2023-12-01'), N = mk(neu, true), ALL = O.concat(N);   // the old fetch ran one day into December: that day belongs to the 3-year window
console.log(JSON.stringify({ oldDays: O.length, oldFrom: O[0].date, oldTo: O.at(-1).date, newDays: N.length }));
// trading-day index inside a calendar month, over the days that exist
const mi = new Map(); { const byM = {}; for (const f of ALL) (byM[f.date.slice(0, 7)] ||= []).push(f.date); for (const arr of Object.values(byM)) arr.forEach((d, i) => mi.set(d, { first: i, first3: i < 3, last: i === arr.length - 1, n: arr.length })); }
const welch = (a, b) => { if (a.length < 5 || b.length < 5) return { n: a.length, m: NaN, t: NaN, p: 1 }; const ma = mean(a), mb = mean(b), se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length), t = (ma - mb) / se; return { n: a.length, m: ma - mb, mean: ma, t, p: pT(t, Math.min(a.length, b.length) - 1) }; };
const f2 = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d)), P = (p) => (p < 0.001 ? '<.001' : p.toFixed(3));
const out = {};
// ---------- R
const RULES = [['R1 Thursday below the others', (f) => f.dow === 4, -1], ['R2 Monday above the others', (f) => f.dow === 1, 1], ['R3 first 3 trading days above the others', (f) => mi.get(f.date).first3, 1]];
const thirds = [['2007-10..2012-12', '2007-10-01', '2013-01-01'], ['2013-01..2018-06', '2013-01-01', '2018-07-01'], ['2018-07..2023-11', '2018-07-01', '2023-12-01']];
const rs = RULES.map(([name, fn, dir]) => {
  const run = (L) => welch(L.filter(fn).map((f) => f.r), L.filter((f) => !fn(f)).map((f) => f.r));
  const all = run(O), th = thirds.map(([k, a, b]) => ({ k, ...run(O.filter((f) => f.date >= a && f.date < b)) })), pooled = run(ALL), recent = run(N);
  return { name, dir, all, th, pooled, recent, base: mean(O.map((f) => f.r)) };
});
{ const hp = holm(rs.map((q) => q.all.p)); rs.forEach((q, i) => { q.holm = hp[i]; q.same = q.th.every((x) => Math.sign(x.m) === q.dir); q.replicated = q.holm < 0.05 && q.same && Math.sign(q.all.m) === q.dir; }); }
console.log('\nR: replication on 2007-10..2023-11 (cash-day bp, difference against the other days); base mean', f2(rs[0].base), 'bp');
for (const q of rs) console.log(`${q.name}: n${q.all.n} ${f2(q.all.m)}bp t${f2(q.all.t)} p${P(q.all.p)} holm ${P(q.holm)} | thirds ${q.th.map((x) => `${f2(x.m, 1)} (t${f2(x.t, 1)})`).join(', ')} | pooled with 2023-26 ${f2(q.pooled.m, 1)} t${f2(q.pooled.t, 1)} | 2023-26 alone ${f2(q.recent.m, 1)} t${f2(q.recent.t, 1)} | ${q.replicated ? 'REPLICATED' : 'not replicated'}`);
out.R = rs;
// ---------- D Thursday by slot
const dec = (L, label) => { const rows = []; for (let s = 0; s < 13; s++) { const a = L.filter((f) => f.dow === 4).map((f) => f.slots[s]), b = L.filter((f) => f.dow !== 4).map((f) => f.slots[s]); rows.push({ slot: `${String(9 + Math.floor((570 + s * 30) / 60) - 9).padStart(2, '0')}:${(570 + s * 30) % 60 ? '30' : '00'}`, ...welch(a, b) }); } const hp = holm(rows.map((r) => r.p)); rows.forEach((r, i) => (r.holm = hp[i])); console.log(`\nD Thursday vs other weekdays by half-hour, ${label} (bp)`); for (const r of rows) console.log(`${r.slot} ${f2(r.m)} t${f2(r.t)} holm ${P(r.holm)}`); return rows; };
out.D = { old: dec(O, '2007-2023'), neu: dec(N, '2023-2026') };
// ---------- B behaviours (3-year window)
const sdr = sd(N.map((f) => f.r)), avgR = mean(N.map((f) => f.r));
const weekendGap = (i) => { const f = N[i], p = N[i - 1]; if (!p || f.dow !== 1) return null; return lr(p.c, f.o); };
const ev = HISTORY.concat(EVENTS.filter((e) => e.t >= HISTORY.at(-1).t)).filter((e) => ['CPI', 'NFP', 'FOMC'].includes(e.type));
const nyd = (t) => { const p = {}; for (const x of dtf.formatToParts(new Date(t * 1000))) p[x.type] = x.value; return `${p.year}-${p.month}-${p.day}`; };
const evD = { CPI: new Set(), NFP: new Set(), FOMC: new Set() }; for (const e of ev) evD[e.type].add(nyd(e.t));
const sel = {
  'B1 after two down days': (f, i) => i >= 2 && N[i - 1].r < 0 && N[i - 2].r < 0, 'B2 after two up days': (f, i) => i >= 2 && N[i - 1].r > 0 && N[i - 2].r > 0,
  'B3 after a large down day': (f, i) => i >= 1 && N[i - 1].r <= avgR - 1.5 * sdr, 'B4 after a large up day': (f, i) => i >= 1 && N[i - 1].r >= avgR + 1.5 * sdr,
  'B6 Monday after a down weekend gap': (f, i) => { const g = weekendGap(i); return g != null && g < 0; }, 'B7 Monday after an up weekend gap': (f, i) => { const g = weekendGap(i); return g != null && g > 0; },
  'B8 CPI day': (f) => evD.CPI.has(f.date), 'B9 NFP day': (f) => evD.NFP.has(f.date), 'B10 FOMC day': (f) => evD.FOMC.has(f.date),
  'B11 day after FOMC': (f, i) => i >= 1 && evD.FOMC.has(N[i - 1].date), 'B12 last trading day of the month': (f) => mi.get(f.date).last, 'B13 first trading day of the month': (f) => mi.get(f.date).first === 0,
};
const bres = Object.entries(sel).map(([name, fn]) => { const idxs = N.map((f, i) => [f, i]); const pick = idxs.filter(([f, i]) => fn(f, i)), rest = idxs.filter(([f, i]) => !fn(f, i));
  const g = (h) => welch(pick.filter(([f]) => !h || f.h === h).map(([f]) => f.r), rest.filter(([f]) => !h || f.h === h).map(([f]) => f.r)); return { name, all: g(), A: g('A'), B: g('B'), up: pick.filter(([f]) => f.r > 0).length / pick.length }; });
{ const gx = []; const A = [], B = []; N.forEach((f, i) => { const g = weekendGap(i); if (g != null) (f.h === 'A' ? A : B).push([g, f.r]); }); const sp = (a) => spear(a.map((z) => z[0]), a.map((z) => z[1])); const all = sp(A.concat(B)), a = sp(A), b = sp(B); bres.push({ name: 'B5 weekend gap vs Monday cash return (Spearman)', all: { n: all.n, m: all.r, t: all.t, p: all.p }, A: { n: a.n, m: a.r, t: a.t, p: a.p }, B: { n: b.n, m: b.r, t: b.t, p: b.p }, up: NaN }); }
{ const hp = holm(bres.map((q) => q.all.p)), bq = bh(bres.map((q) => q.A.p)); bres.forEach((q, i) => { q.holm = hp[i]; q.bhA = bq[i]; q.conf = q.bhA < 0.10 && Math.sign(q.B.m) === Math.sign(q.A.m) && q.B.p < 0.05; }); }
console.log('\nB behaviour after other days (3 years; difference in cash-day bp against all other days; B5 is a rank correlation)');
for (const q of bres) console.log(`${q.name}: n${q.all.n} ${f2(q.all.m, 2)} t${f2(q.all.t)} p${P(q.all.p)} up ${f2(q.up * 100, 0)}% | A ${f2(q.A.m, 1)} (p${P(q.A.p)}) B ${f2(q.B.m, 1)} (p${P(q.B.p)}) | holm ${P(q.holm)} bhA ${P(q.bhA)} ${q.conf ? 'CONFIRMED' : ''}`);
out.B = bres;
// ---------- V range forecast
function ols(X, y) { const k = X[0].length, A = Array.from({ length: k }, () => new Array(k + 1).fill(0)); for (let i = 0; i < X.length; i++) { for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += X[i][a] * X[i][b]; A[a][k] += X[i][a] * y[i]; } }
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j]; } } return A.map((row, i) => row[k] / row[i]); }
const lnR = ALL.map((f) => Math.log(Math.log(f.hi / f.lo) * 1e4)), idx0 = O.length;   // ln of the cash-day range in bp
const feat = (i, kind) => { const x = [1, lnR[i - 1]]; if (kind !== 'yday') { x.push(mean(lnR.slice(i - 5, i)), mean(lnR.slice(i - 22, i))); for (let w = 2; w <= 5; w++) x.push(ALL[i].dow === w ? 1 : 0); } return x; };
const trainIdx = [...Array(idx0).keys()].filter((i) => i >= 22), testIdx = [...Array(ALL.length - idx0).keys()].map((i) => i + idx0);
const meanTrain = mean(trainIdx.map((i) => lnR[i])); const V = {};
for (const kind of ['yday', 'har']) { const b = ols(trainIdx.map((i) => feat(i, kind)), trainIdx.map((i) => lnR[i])); const pr = testIdx.map((i) => feat(i, kind).reduce((s, v, j) => s + v * b[j], 0)), ac = testIdx.map((i) => lnR[i]);
  const sse = ac.reduce((s, v, i) => s + (v - pr[i]) ** 2, 0), ssc = ac.reduce((s, v) => s + (v - meanTrain) ** 2, 0); V[kind] = { coef: b.map((x) => +x.toFixed(3)), oosR2: 1 - sse / ssc, corr: pear(pr, ac), mapePct: mean(ac.map((v, i) => Math.abs(Math.exp(pr[i] - v) - 1))) * 100 }; }
const sseY = (() => { const ac = testIdx.map((i) => lnR[i]); return ac.reduce((s, v, k) => s + (v - lnR[testIdx[k] - 1]) ** 2, 0) / ac.reduce((s, v) => s + (v - meanTrain) ** 2, 0); })();
console.log('\nV range forecast, fitted 2007-2023, scored on 2023-12..2026-12 (ln range)'); console.log('yesterday only', JSON.stringify(V.yday)); console.log('HAR (1, 5, 22 days + weekday)', JSON.stringify(V.har), '| yesterday-as-forecast OOS R2', f2(1 - sseY, 3));
// within the 3 years: add event dummies and the pre-open information
const Nn = N.length, offs = idx0; const nDays = new Map(); for (const d of neu.values()) nDays.set(d.date, d);
const pre = (i) => { const date = ALL[i].date, d = nDays.get(date); const prev = new Date(Date.parse(date + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10), pd = nDays.get(prev);
  const w = (a, b, day) => { if (!day) return null; const x = day.bars.filter((q) => q.m >= a && q.m < b); return x.length >= 0.9 * (b - a) / 5 ? x : null; };
  const lon = w(180, 570, d), u = w(1080, 1440, pd), z = w(0, 180, d); const lonR = lon ? Math.abs(lr(lon[0].o, lon.at(-1).c)) : null, asia = u && z ? Math.abs(lr(u[0].o, z.at(-1).c)) : null;
  const prevCash = ALL[i - 1], on = Math.abs(lr(prevCash.c, ALL[i].o)); return { lonR, asia, on }; };
const evFlag = (i) => (evD.CPI.has(ALL[i].date) || evD.NFP.has(ALL[i].date) || evD.FOMC.has(ALL[i].date) ? 1 : 0);
const ext = (i, kind) => { const x = feat(i, 'har'); if (kind === 'ev') x.push(evFlag(i)); if (kind === 'pre') { const p = pre(i); if (p.lonR == null || p.asia == null) return null; x.push(evFlag(i), Math.log(1 + p.on), Math.log(1 + p.lonR), Math.log(1 + p.asia)); } return x; };
const inA = [...Array(Nn).keys()].map((i) => i + offs).filter((i) => ALL[i].h === 'A' && i >= 22), inB = [...Array(Nn).keys()].map((i) => i + offs).filter((i) => ALL[i].h === 'B');
const meanA = mean(inA.map((i) => lnR[i])), W = {};
for (const kind of ['har', 'ev', 'pre']) { const okA = inA.filter((i) => ext(i, kind)), okB = inB.filter((i) => ext(i, kind)); const b = ols(okA.map((i) => ext(i, kind)), okA.map((i) => lnR[i])); const pr = okB.map((i) => ext(i, kind).reduce((s, v, j) => s + v * b[j], 0)), ac = okB.map((i) => lnR[i]);
  const sse = ac.reduce((s, v, i) => s + (v - pr[i]) ** 2, 0), ssc = ac.reduce((s, v) => s + (v - meanA) ** 2, 0); W[kind] = { n: okB.length, coef: b.map((x) => +x.toFixed(3)), oosR2: 1 - sse / ssc, corr: pear(pr, ac) }; }
console.log('\nV inside the 3 years (fit 2023-12..2025-06, score 2025-07..2026-12)'); for (const k of ['har', 'ev', 'pre']) console.log(k, JSON.stringify({ ...W[k], oosR2: +W[k].oosR2.toFixed(3), corr: +W[k].corr.toFixed(3) }));
out.V = { V, W };

// ---------- extra 1: the B rules that need no event calendar, replicated on 2007-2023 (post-hoc: added after seeing part 1; Holm over these 9)
{
  const Lo = O, sdo = sd(Lo.map((f) => f.r)), avo = mean(Lo.map((f) => f.r));
  const gapO = (i) => { const f = Lo[i], p = Lo[i - 1]; if (!p || f.dow !== 1) return null; return lr(p.c, f.o); };
  const S2 = { 'B1 after two down days': (f, i) => i >= 2 && Lo[i - 1].r < 0 && Lo[i - 2].r < 0, 'B2 after two up days': (f, i) => i >= 2 && Lo[i - 1].r > 0 && Lo[i - 2].r > 0, 'B3 after a large down day': (f, i) => i >= 1 && Lo[i - 1].r <= avo - 1.5 * sdo, 'B4 after a large up day': (f, i) => i >= 1 && Lo[i - 1].r >= avo + 1.5 * sdo,
    'B6 Monday after a down weekend gap': (f, i) => { const g = gapO(i); return g != null && g < 0; }, 'B7 Monday after an up weekend gap': (f, i) => { const g = gapO(i); return g != null && g > 0; }, 'B12 last trading day of the month': (f) => mi.get(f.date).last, 'B13 first trading day of the month': (f) => mi.get(f.date).first === 0 };
  const rr = Object.entries(S2).map(([name, fn]) => { const id = Lo.map((f, i) => [f, i]), a = id.filter(([f, i]) => fn(f, i)).map(([f]) => f.r), b = id.filter(([f, i]) => !fn(f, i)).map(([f]) => f.r); return { name, ...welch(a, b), up: a.filter((z) => z > 0).length / a.length }; });
  const gp = []; Lo.forEach((f, i) => { const g = gapO(i); if (g != null) gp.push([g, f.r]); }); const sp = spear(gp.map((z) => z[0]), gp.map((z) => z[1])); rr.push({ name: 'B5 weekend gap vs Monday cash return (Spearman)', n: sp.n, m: sp.r, t: sp.t, p: sp.p, up: NaN });
  const hp = holm(rr.map((q) => q.p)); rr.forEach((q, i) => (q.holm = hp[i]));
  console.log('\nExtra 1: day-after behaviours on 2007-2023 (post-hoc; difference in bp, B5 a rank correlation)'); for (const q of rr) console.log(`${q.name}: n${q.n} ${f2(q.m, 2)} t${f2(q.t)} p${P(q.p)} holm ${P(q.holm)} up ${f2(q.up * 100, 0)}%`);
  out.extra1 = rr;
}
// ---------- extra 2: how often does a 3-year window show a calendar pattern this strong? (rolling windows over 2007-2023, step 1 month)
{
  const groups = [['Mon', (f) => f.dow === 1], ['Tue', (f) => f.dow === 2], ['Wed', (f) => f.dow === 3], ['Thu', (f) => f.dow === 4], ['Fri', (f) => f.dow === 5], ['first3', (f) => mi.get(f.date).first3], ['last3', (f) => mi.get(f.date).last3 || false]];
  // last 3 days of a month
  const last3 = new Map(); { const byM = {}; for (const f of O) (byM[f.date.slice(0, 7)] ||= []).push(f.date); for (const arr of Object.values(byM)) arr.forEach((d, i) => last3.set(d, i >= arr.length - 3)); }
  groups[6][1] = (f) => last3.get(f.date);
  const wins = []; let best3 = 0, n = 0, over25 = 0, over3 = 0; const rows = [];
  for (let y = 2007; y <= 2020; y++) for (let m = 1; m <= 12; m++) { const a = `${y}-${String(m).padStart(2, '0')}-01`, e = `${y + 3}-${String(m).padStart(2, '0')}-01`; if (a < '2007-10-01' || e > '2023-12-01') continue; const L = O.filter((f) => f.date >= a && f.date < e); if (L.length < 600) continue;
    let b = 0, bn = ''; for (const [k, fn] of groups) { const t = welch(L.filter(fn).map((f) => f.r), L.filter((f) => !fn(f)).map((f) => f.r)).t; if (Math.abs(t) > Math.abs(b)) { b = t; bn = k; } } n++; if (Math.abs(b) >= 2.5) over25++; if (Math.abs(b) >= 3) over3++; rows.push([a, bn, b]); }
  console.log(`\nExtra 2: rolling 3-year windows 2007-2023 (${n} windows, step 1 month): best of 7 calendar groups |t| >= 2.5 in ${f2(over25 / n * 100, 0)} % of windows, >= 3.0 in ${f2(over3 / n * 100, 0)} %`);
  const byName = {}; rows.filter((r) => Math.abs(r[2]) >= 3).forEach((r) => (byName[r[1]] = (byName[r[1]] || 0) + 1)); console.log('groups that reached |t| >= 3:', JSON.stringify(byName)); out.extra2 = { n, over25: over25 / n, over3: over3 / n, byName };
}
// ---------- extra 3: is the rhythm of the day stable? mean |return| by half-hour slot, 2007-2023 against 2023-2026; weekday and event ranges
{
  const prof = (L) => { const m = []; for (let s = 0; s < 13; s++) m.push(mean(L.map((f) => Math.abs(f.slots[s])))); const a = mean(m); return m.map((x) => x / a); };
  const po = prof(O), pn = prof(N); console.log('\nExtra 3: |return| by cash half-hour (x the day\'s average slot)'); console.log('slot      2007-23  2023-26'); po.forEach((x, s) => console.log(`${String(9 + Math.floor((570 + s * 30) / 60) - 9).padStart(2, '0')}:${(570 + s * 30) % 60 ? '30' : '00'}   ${f2(x)}     ${f2(pn[s])}`)); console.log('profile correlation', f2(pear(po, pn), 3));
  const rg = (L) => [1, 2, 3, 4, 5].map((w) => { const x = L.filter((f) => f.dow === w).map((f) => Math.log(f.hi / f.lo) * 1e4); return { d: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][w], n: x.length, r: mean(x) }; });
  console.log('weekday mean range bp 2007-23:', rg(O).map((x) => `${x.d} ${f2(x.r, 0)}`).join(' | ')); console.log('weekday mean range bp 2023-26:', rg(N).map((x) => `${x.d} ${f2(x.r, 0)}`).join(' | '));
  const thu = (L) => welch(L.filter((f) => f.dow === 4).map((f) => Math.log(f.hi / f.lo) * 1e4), L.filter((f) => f.dow !== 4).map((f) => Math.log(f.hi / f.lo) * 1e4)); const a = thu(O), b = thu(N); console.log(`Thursday range minus the rest: 2007-23 ${f2(a.m, 1)}bp t${f2(a.t)} | 2023-26 ${f2(b.m, 1)}bp t${f2(b.t)}`);
  out.extra3 = { po, pn, corr: pear(po, pn) };
}

// ---------- extra 4: stress test of the day-after reversal (post-hoc lead from extra 1)
{
  const mon = (L, fn, base) => { const byM = new Map(); L.forEach((f, i) => { const k = f.date.slice(0, 7); if (!byM.has(k)) byM.set(k, 0); if (fn(f, i)) byM.set(k, byM.get(k) + (f.r - base)); }); const v = [...byM.values()]; return tOf(v); };
  const run = (L, label) => {
    const sdl = sd(L.map((f) => f.r)), av = mean(L.map((f) => f.r));
    const defs = { 'after two down days': (f, i) => i >= 2 && L[i - 1].r < 0 && L[i - 2].r < 0, 'after a large down day (<= -1.5 sd)': (f, i) => i >= 1 && L[i - 1].r <= av - 1.5 * sdl, 'after a very large down day (<= -2 sd)': (f, i) => i >= 1 && L[i - 1].r <= av - 2 * sdl, 'after a down day of -1 to -1.5 sd': (f, i) => i >= 1 && L[i - 1].r <= av - sdl && L[i - 1].r > av - 1.5 * sdl };
    console.log(`\nExtra 4 (${label}): next-day cash return after a down day; sd of a day ${f2(sdl, 0)} bp`);
    for (const [k, fn] of Object.entries(defs)) { const sel = L.filter((f, i) => fn(f, i)), rest = L.filter((f, i) => !fn(f, i)); const w = welch(sel.map((f) => f.r), rest.map((f) => f.r)), mt = mon(L, fn, av);
      const dd = sel.map((f) => lr(f.o, f.lo)).sort((a, b) => a - b); console.log(`  ${k}: n${w.n} diff ${f2(w.m, 1)}bp t${f2(w.t)} | month-clustered t ${f2(mt.t)} | up ${f2(sel.filter((f) => f.r > 0).length / sel.length * 100, 0)}% | sd ${f2(sd(sel.map((f) => f.r)), 0)} | worst open->low: median ${f2(dd[Math.floor(dd.length / 2)], 0)}bp, 10th pct ${f2(dd[Math.floor(dd.length * 0.1)], 0)}bp`); }
  };
  run(O, '2007-2023'); run(N, '2023-2026');
  // thirds and years for the large-down-day rule on the old window
  const sdl = sd(O.map((f) => f.r)), av = mean(O.map((f) => f.r)); const fnB = (L) => (f, i) => i >= 1 && L[i - 1].r <= av - 1.5 * sdl;
  console.log('\n  large-down-day rule by period (2007-2023 thresholds):'); for (const [k, a, b] of thirds) { const L = O.filter((f) => f.date >= a && f.date < b), fn = (f, i) => i >= 1 && L[i - 1].r <= av - 1.5 * sdl; const sel = L.filter(fn), rest = L.filter((f, i) => !fn(f, i)); const w = welch(sel.map((f) => f.r), rest.map((f) => f.r)); console.log(`   ${k}: n${w.n} diff ${f2(w.m, 1)}bp t${f2(w.t)}`); }
  const yr = {}; O.forEach((f, i) => { if (i >= 1 && O[i - 1].r <= av - 1.5 * sdl) (yr[f.date.slice(0, 4)] ||= []).push(f.r); }); console.log('   by year (n, mean bp):', Object.entries(yr).map(([y, a]) => `${y}: ${a.length}, ${f2(mean(a), 0)}`).join(' | '));
  // dose-response: quintiles of the previous day's cash return -> mean next-day cash return
  const q = (L, label) => { const r = L.map((f) => f.r), srt = [...r].sort((a, b) => a - b), cut = [1, 2, 3, 4].map((k) => srt[Math.floor(k * srt.length / 5)]); const bk = [[], [], [], [], []]; L.forEach((f, i) => { if (i < 1) return; const p = L[i - 1].r; let b = 0; while (b < 4 && p > cut[b]) b++; bk[b].push(f.r); }); console.log(`  ${label} quintile of yesterday's return (low -> high): ` + bk.map((a) => `${f2(mean(a), 1)}bp (t${f2(tOf(a).t, 1)})`).join(' | ')); const x = [], y = []; L.forEach((f, i) => { if (i >= 1) { x.push(L[i - 1].r); y.push(f.r); } }); const sp = spear(x, y); console.log(`   Spearman yesterday vs today: r ${f2(sp.r, 3)} t${f2(sp.t)} n${sp.n}`); return bk.map((a) => mean(a)); };
  console.log('\n  dose-response'); q(O, '2007-2023'); q(N, '2023-2026');
}

// ---------- extra 5: the reversal as a rule with a stop and costs (written in PREREGISTRATION2.md before this ran)
{
  const trade = (L, i, k, stopMult, cost) => { const f = L[i], rg = mean(L.slice(i - 20, i).map((z) => Math.log(z.hi / z.lo) * 1e4)); const stopBp = stopMult ? stopMult * rg : null; const dd = lr(f.o, f.lo);   // worst open -> low in bp (negative)
    let g, hit = false; if (stopBp != null && -dd >= stopBp) { g = -stopBp; hit = true; } else g = f.r; return { g, net: g - cost, R: stopBp ? (g - cost) / stopBp : null, hit, date: f.date, stopBp }; };
  const sig = (L, i, th) => { if (i < 252) return false; const w = L.slice(i - 251, i - 1).map((z) => z.r), m = mean(w), s = sd(w); return L[i - 1].r <= m - th * s; };
  const evalW = (L, i0, i1, th, stopMult, cost) => { const T = []; for (let i = Math.max(i0, 252); i < i1; i++) if (sig(L, i, th)) T.push(trade(L, i, th, stopMult, cost)); return T; };
  const sum = (T, L, label) => { if (!T.length) return `${label}: no trades`; const v = T.map((t) => t.net), byM = new Map(); T.forEach((t) => byM.set(t.date.slice(0, 7), (byM.get(t.date.slice(0, 7)) || 0) + t.net)); const months = new Set(L.map((f) => f.date.slice(0, 7))); const mv = [...months].map((m) => byM.get(m) || 0); const mt = tOf(mv), tt = tOf(v);
    const eq = []; let c = 0, pk = 0, dd = 0; T.forEach((t) => { c += t.net; pk = Math.max(pk, c); dd = Math.min(dd, c - pk); }); return `${label}: n${T.length} net ${f2(mean(v), 1)}bp/trade (t${f2(tt.t)}, month-clustered t ${f2(mt.t)}) | win ${f2(v.filter((x) => x > 0).length / v.length * 100, 0)}% | stopped ${f2(T.filter((t) => t.hit).length / T.length * 100, 0)}% | ${T[0].R != null ? 'mean ' + f2(mean(T.map((t) => t.R)), 3) + 'R | ' : ''}total ${f2(c, 0)}bp, worst drawdown ${f2(dd, 0)}bp`; };
  const ALLL = ALL, i0 = O.length;   // one continuous series so the 250-day lookback crosses the boundary
  console.log('\nExtra 5: rule results (bp per trade after cost; R = stop distance)');
  for (const [name, th, sm, cost] of [['PRIMARY  -1.5 sd, stop 1.5x range, 4 bp', 1.5, 1.5, 4], ['same at 8 bp', 1.5, 1.5, 8], ['stop 1.0x', 1.5, 1.0, 4], ['stop 2.0x', 1.5, 2.0, 4], ['no stop (not allowed live; reference)', 1.5, 0, 4], ['threshold -1.0 sd', 1.0, 1.5, 4], ['threshold -2.0 sd', 2.0, 1.5, 4]]) {
    console.log(name); console.log('  ' + sum(evalW(ALLL, 252, i0, th, sm, cost), O, '2007-2023   ')); console.log('  ' + sum(evalW(ALLL, i0, ALLL.length, th, sm, cost), N, '2023-2026   ')); }
  // placebo for the primary rule: same number of trades on random days, same stop rule
  const real = evalW(ALLL, 252, i0, 1.5, 1.5, 4), realM = mean(real.map((t) => t.net)); let beat = 0; seed = 4242; const n = real.length;
  for (let k = 0; k < 2000; k++) { const T = []; const used = new Set(); while (T.length < n) { const i = 252 + Math.floor(rnd() * (i0 - 252)); if (used.has(i)) continue; used.add(i); T.push(trade(ALLL, i, 1.5, 1.5, 4)); } if (mean(T.map((t) => t.net)) < realM) beat++; }
  console.log(`placebo (2,000 random day sets, same stop, 2007-2023): the real rule beat ${f2(beat / 20, 1)} % of them`);
  // by year, primary rule, 2007-2023
  const yy = {}; real.forEach((t) => (yy[t.date.slice(0, 4)] ||= []).push(t.net)); console.log('primary by year (n, mean net bp):', Object.entries(yy).map(([y, a]) => `${y}: ${a.length}, ${f2(mean(a), 0)}`).join(' | '));
  out.extra5 = { n: real.length, netMean: realM, beatPlacebo: beat / 2000 };
}

// ---------- extra 6 (post-hoc, labelled): the same rule with a FIXED drop in bp instead of a threshold in standard deviations
{
  const L = ALL, i0 = O.length, trade = (i, stopMult, cost) => { const f = L[i], rg = mean(L.slice(i - 20, i).map((z) => Math.log(z.hi / z.lo) * 1e4)); const sb = stopMult * rg, dd = lr(f.o, f.lo); const hit = -dd >= sb; const g = hit ? -sb : f.r; return { g, net: g - cost, hit, date: f.date }; };
  console.log('\nExtra 6 (post-hoc): buy the open after a prior cash day of at most X bp, stop 1.5x range, 4 bp cost');
  for (const X of [-100, -150, -200, -300]) {
    const run = (a, b) => { const T = []; for (let i = Math.max(a, 22); i < b; i++) if (L[i - 1].r <= X) T.push(trade(i, 1.5, 4)); return T; };
    const f = (T, mon) => { if (!T.length) return 'none'; const byM = new Map(); T.forEach((t) => byM.set(t.date.slice(0, 7), (byM.get(t.date.slice(0, 7)) || 0) + t.net)); const mv = [...new Set(mon.map((q) => q.date.slice(0, 7)))].map((m) => byM.get(m) || 0); return `n${T.length} net ${f2(mean(T.map((t) => t.net)), 1)}bp (t${f2(tOf(T.map((t) => t.net)).t)}, month-clustered ${f2(tOf(mv).t)}) win ${f2(T.filter((t) => t.net > 0).length / T.length * 100, 0)}% stopped ${f2(T.filter((t) => t.hit).length / T.length * 100, 0)}%`; };
    console.log(`  prior day <= ${X} bp: 2007-2023 ${f(run(22, i0), O)} | 2023-2026 ${f(run(i0, L.length), N)}`);
  }
  // which years carry the 2007-2023 prior-day <= -150 bp trades
  const yy = {}; for (let i = 22; i < i0; i++) if (L[i - 1].r <= -150) (yy[L[i].date.slice(0, 4)] ||= []).push(trade(i, 1.5, 4).net); console.log('  by year (n, mean net bp), prior day <= -150:', Object.entries(yy).map(([y, a]) => `${y}: ${a.length}, ${f2(mean(a), 0)}`).join(' | '));
  const T = []; for (let i = 22; i < i0; i++) if (L[i - 1].r <= -150) T.push(trade(i, 1.5, 4)); const ex = T.filter((t) => !['2008', '2009', '2020'].includes(t.date.slice(0, 4))); console.log(`  without 2008, 2009 and 2020: n${ex.length} net ${f2(mean(ex.map((t) => t.net)), 1)}bp t${f2(tOf(ex.map((t) => t.net)).t)}`);
}

// ---------- extra 7: using the volatility structure
{
  const b = ols(trainIdx.map((i) => feat(i, 'har')), trainIdx.map((i) => lnR[i]));
  const rows = testIdx.map((i) => ({ f: ALL[i], pred: Math.exp(feat(i, 'har').reduce((s, v, j) => s + v * b[j], 0)) }));
  const adv = rows.map((q) => -lr(q.f.o, q.f.lo)), fav = rows.map((q) => lr(q.f.o, q.f.hi)), pr = rows.map((q) => q.pred);
  const srt = [...pr].sort((a, b2) => a - b2), t1 = srt[Math.floor(srt.length / 3)], t2 = srt[Math.floor(2 * srt.length / 3)], ter = (p) => (p <= t1 ? 0 : p <= t2 ? 1 : 2);
  // fixed stop in bp and a stop at k x the forecast range, each set to be hit on 25 % of all days (adverse move from the open)
  const q25 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.75)]; const sFix = q25(adv), k = q25(adv.map((a, i) => a / pr[i]));
  const hitF = [0, 0, 0], hitK = [0, 0, 0], nT = [0, 0, 0], sumPred = [0, 0, 0];
  rows.forEach((q, i) => { const g = ter(q.pred); nT[g]++; sumPred[g] += q.pred; if (adv[i] >= sFix) hitF[g]++; if (adv[i] >= k * q.pred) hitK[g]++; });
  console.log(`\nExtra 7a: stop-out rate by forecast-range tercile, 2023-2026 (${rows.length} days). Fixed stop ${f2(sFix, 0)} bp vs stop = ${f2(k, 2)} x forecast range, both hit on 25 % of all days`);
  ['calm', 'middle', 'wild'].forEach((n, g) => console.log(`  ${n} days (forecast about ${f2(sumPred[g] / nT[g], 0)} bp): fixed stop hit ${f2(hitF[g] / nT[g] * 100, 0)}% | forecast stop (${f2(k * sumPred[g] / nT[g], 0)} bp) hit ${f2(hitK[g] / nT[g] * 100, 0)}%`));
  console.log('  adverse move from the open, in forecast-range units: median', f2([...adv.map((a, i) => a / pr[i])].sort((x, y) => x - y)[Math.floor(adv.length / 2)], 2), ' 75th', f2(k, 2), ' 90th', f2([...adv.map((a, i) => a / pr[i])].sort((x, y) => x - y)[Math.floor(adv.length * 0.9)], 2));
  // share of the cash day's range made by a given time
  const share = (until) => mean(N.filter((f) => f.x.length >= 76).map((f) => { const y = f.x.filter((q) => q.m < until); return y.length ? (Math.max(...y.map((q) => q.h)) - Math.min(...y.map((q) => q.l))) / (f.hi - f.lo) : null; }).filter((v) => v != null));
  console.log('Extra 7b: share of the cash day\'s eventual range already made by 10:00', f2(share(600) * 100, 0) + '%, 10:30', f2(share(630) * 100, 0) + '%, 11:30', f2(share(690) * 100, 0) + '%, 13:00', f2(share(780) * 100, 0) + '%, 15:00', f2(share(900) * 100, 0) + '%');
  // cost against the typical move of each time of day (3 years): a 4 bp round trip against the mean |return| of a 30-minute slot
  const R = JSON.parse(fs.readFileSync('result.json', 'utf8')).slots; const pick = (a, b2) => mean(R.filter((q) => q.s >= a && q.s < b2).map((q) => q.abs));
  console.log('Extra 7c: mean |move| of a 30-minute slot (bp) and what 4 bp costs against it:'); for (const [n, a, b2] of [['overnight 18:00-03:00', 36, 48], ['overnight 00:00-03:00', 0, 6], ['London 03:00-08:00', 6, 16], ['data hour 08:00-09:30', 16, 19], ['open 09:30-10:30', 19, 21], ['mid-morning 10:30-12:00', 21, 24], ['midday 12:00-15:00', 24, 30], ['close 15:30-16:00', 31, 32], ['after the close 16:00-17:00', 32, 34]]) { const v = n.startsWith('overnight 18') ? mean(R.filter((q) => q.s >= 36).map((q) => q.abs)) : pick(a, b2); console.log(`  ${n}: ${f2(v, 1)} bp -> a 4 bp cost is ${f2(4 / v * 100, 0)}% of the move`); }
}

// ---------- extra 8: simple exposure rules on the Nasdaq 100, daily, 2007-2026 (PREREGISTRATION4.md part 6)
{
  const L = ALL.filter((f) => f.date >= '2007-10-01'); const n = L.length;
  // D1: overnight against cash session by year
  const byY = {}; for (let i = 1; i < n; i++) { const y = L[i].date.slice(0, 4); const o = Math.log(L[i].o / L[i - 1].c) * 1e4, c = Math.log(L[i].c / L[i].o) * 1e4; (byY[y] ||= { on: 0, cash: 0, n: 0 }); byY[y].on += o; byY[y].cash += c; byY[y].n++; }
  console.log('\nExtra 8 D1: log return in percent by year, overnight (16:00 -> 09:30) | cash session (09:30 -> 16:00)'); let ton = 0, tca = 0;
  for (const [y, v] of Object.entries(byY)) { ton += v.on; tca += v.cash; console.log(`  ${y}: ${f2(v.on / 100, 1).padStart(6)} | ${f2(v.cash / 100, 1).padStart(6)}`); } console.log(`  total: ${f2(ton / 100, 0)}% overnight | ${f2(tca / 100, 0)}% cash session`);
  // rules
  const cc = []; for (let i = 1; i < n; i++) cc.push(Math.log(L[i].c / L[i - 1].c)); const px = L.map((f) => f.c);
  const sma = (i, k) => { if (i < k) return null; let s2 = 0; for (let j = i - k + 1; j <= i; j++) s2 += px[j]; return s2 / k; };
  const rv = []; for (let i = 0; i < cc.length; i++) rv.push(i >= 20 ? sd(cc.slice(i - 20, i)) : null); const med = []; { const seen = []; for (let i = 0; i < cc.length; i++) { if (rv[i] != null) seen.push(rv[i]); med.push(seen.length >= 60 ? [...seen].sort((a, b) => a - b)[Math.floor(seen.length / 2)] : null); } }
  const W = { BH: () => 1, TREND: (i) => { const m = sma(i, 200); return m != null && px[i] > m ? 1 : 0; }, VOL: (i) => (rv[i] && med[i] ? Math.min(1.5, med[i] / rv[i]) : null), 'T+V': (i) => { const m = sma(i, 200), v = rv[i] && med[i] ? Math.min(1.5, med[i] / rv[i]) : null; return m != null && v != null ? (px[i] > m ? v : 0) : null; } };
  // the weight for day i+1's return is decided with data up to the close of day i  (cc[k] is the return of day k+1, so the weight for it uses index k of px)
  const periods = [['2007-12', '2007-10-01', '2013-01-01'], ['2013-18', '2013-01-01', '2019-01-01'], ['2019-23', '2019-01-01', '2024-01-01'], ['2024-26', '2024-01-01', '2027-01-01']];
  const run = (name, fin, cost) => { const ret = []; let prev = 0; for (let k = 0; k < cc.length; k++) { const w = W[name](k); if (w == null || med[k] == null) { ret.push(null); continue; } const r = w * cc[k] - w * fin - Math.abs(w - prev) * cost; ret.push(r); prev = w; } return ret; };
  const stat = (ret, a, b) => { const v = []; for (let k = 0; k < ret.length; k++) if (ret[k] != null && L[k + 1].date >= a && L[k + 1].date < b) v.push(ret[k]); if (v.length < 100) return null; let c = 0, pk = 0, dd = 0; for (const x of v) { c += x; pk = Math.max(pk, c); dd = Math.max(dd, 1 - Math.exp(c - pk)); } const yrs = v.length / 252, ann = Math.exp(mean(v) * 252) - 1; return { ann, vol: sd(v) * Math.sqrt(252), sharpe: mean(v) / sd(v) * Math.sqrt(252), dd }; };
  for (const [label, fin] of [['after costs: 2 bp financing a night held, 1 bp a change', 2e-4], ['before financing (1 bp a change only)', 0]]) { console.log(`\nExtra 8 rules, ${label}: annual return / volatility / Sharpe / worst drawdown`); for (const name of Object.keys(W)) { const ret = run(name, fin, 1e-4); console.log(`  ${name.padEnd(5)}`, [...periods, ['all', '2007-10-01', '2027-01-01']].map(([p, a, b]) => { const s2 = stat(ret, a, b); return s2 ? `${p}: ${f2(s2.ann * 100, 0)}%/${f2(s2.vol * 100, 0)}%/${f2(s2.sharpe, 2)}/${f2(s2.dd * 100, 0)}%` : `${p}: —`; }).join(' | ')); } }
  const tr = run('TREND', 2e-4, 1e-4); let sw = 0, prevW = 0; for (let k = 0; k < cc.length; k++) { const w = W.TREND(k); if (w == null) continue; if (w !== prevW) sw++; prevW = w; } console.log(`\n  TREND changes position ${sw} times in ${(cc.length / 252).toFixed(1)} years`);
}
fs.writeFileSync('result2.json', JSON.stringify(out, null, 1));
