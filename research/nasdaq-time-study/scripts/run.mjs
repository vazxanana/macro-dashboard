import fs from 'node:fs'; import zlib from 'node:zlib';
import { HISTORY, EVENTS } from '/workspace/macro-dashboard/council/events.mjs';
const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync('nas100-5m.json.gz')));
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
// ---------- time
const dtf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const days = new Map();
for (const [t, o, h, l, c, v] of rows) {
  const p = {}; for (const x of dtf.formatToParts(new Date(t * 1000))) p[x.type] = x.value;
  const date = `${p.year}-${p.month}-${p.day}`, m = +p.hour * 60 + +p.minute;
  let d = days.get(date); if (!d) { d = { date, dow: new Date(date + 'T12:00:00Z').getUTCDay(), bars: [] }; days.set(date, d); } d.bars.push({ m, t, o, h, l, c, v });
}
const prevCal = (date) => new Date(Date.parse(date + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
function win(date, a, b) { const d = days.get(date); if (!d) return null; const x = d.bars.filter((q) => q.m >= a && q.m < b); return x.length ? x : null; }
const lr = (o, c) => Math.log(c / o) * 1e4;
function blk(date, a, b) {   // same-day block; null unless >= 90 % of its candles
  const x = win(date, a, b); if (!x || x.length < 0.9 * (b - a) / 5) return null;
  return { r: lr(x[0].o, x[x.length - 1].c), o: x[0].o, c: x[x.length - 1].c, hi: Math.max(...x.map((q) => q.h)), lo: Math.min(...x.map((q) => q.l)), x };
}
function blk2(date, a1, b2) {   // overnight block: previous calendar day from minute a1 to the end of that day + this day until minute b2
  const p = prevCal(date), u = win(p, a1, 1440), w = win(date, 0, b2); if (!u || !w) return null;
  if (u.length < 0.9 * (1440 - a1) / 5 || w.length < 0.9 * b2 / 5) return null; return { r: lr(u[0].o, w[w.length - 1].c) };
}
const RTH = [], D = {};
for (const d of days.values()) { if (d.dow < 1 || d.dow > 5) continue; const x = win(d.date, 570, 960); if (x && x.length >= 76) RTH.push(d.date); }
RTH.sort(); const ix = new Map(RTH.map((d, i) => [d, i]));
const half = (date) => (date < SPLIT ? 'A' : 'B');
const info = { candles: rows.length, from: new Date(rows[0][0] * 1000).toISOString().slice(0, 10), to: new Date(rows.at(-1)[0] * 1000).toISOString().slice(0, 10), cashDays: RTH.length, discovery: RTH.filter((d) => d < SPLIT).length, confirmation: RTH.filter((d) => d >= SPLIT).length };
console.log(JSON.stringify(info));
// ---------- per-day features
const F = RTH.map((date, i) => {
  const rth = blk(date, 570, 960), f30 = blk(date, 570, 600), f60 = blk(date, 570, 630), l30 = blk(date, 930, 960), l60 = blk(date, 900, 960), rest = blk(date, 600, 960);
  const a = blk(date, 570, 690), b = blk(date, 690, 840), c = blk(date, 840, 930), lh = blk(date, 930, 960);
  const lon = blk(date, 180, 570), asia = blk2(date, 1080, 180);
  const prev = i > 0 && days.get(RTH[i - 1]) ? RTH[i - 1] : null, pr = prev ? blk(prev, 570, 960) : null;
  let on = null; if (pr && rth) { const o = pr.c, n = rth.o; on = lr(o, n); }
  const r10 = blk(date, 600, 960);
  return { date, i, dow: new Date(date + 'T12:00:00Z').getUTCDay(), rth, f30, f60, l30, l60, rest, a, b, c, lh, lon, asia, pr, on, r10, h: half(date) };
});
const get = (f, k) => (f && f[k] ? f[k].r : null);
// ---------- F1 / F2 slots
const slots = []; for (let s = 0; s < 48; s++) {
  const A = [], B = [], absA = [], vol = []; let nn = 0;
  for (const d of days.values()) { if (d.dow < 1 || d.dow > 5) continue; const x = d.bars.filter((q) => q.m >= s * 30 && q.m < s * 30 + 30); if (x.length < 5) continue; const r = lr(x[0].o, x[x.length - 1].c); (d.date < SPLIT ? A : B).push(r); absA.push(Math.abs(r)); vol.push(x.reduce((q, z) => q + z.v, 0)); nn++; }
  if (nn > 100) slots.push({ s, label: `${String(Math.floor(s / 2)).padStart(2, '0')}:${s % 2 ? '30' : '00'}`, n: nn, all: tOf(A.concat(B)), A: tOf(A), B: tOf(B), abs: mean(absA), vol: mean(vol) });
}
const allAbs = mean(slots.map((q) => q.abs)), allVol = mean(slots.map((q) => q.vol));
const hp = holm(slots.map((q) => q.all.p)), bq = bh(slots.map((q) => q.A.p)); slots.forEach((q, i) => { q.holm = hp[i]; q.bhA = bq[i]; q.conf = q.bhA < 0.10 && Math.sign(q.B.m) === Math.sign(q.A.m) && q.B.p < 0.05; q.absRel = q.abs / allAbs; q.volRel = q.vol / allVol; });
// ---------- F3 calendar
const cal = [];
const addCal = (name, sel, key) => { const A = [], B = []; for (const f of F) { if (!sel(f)) continue; const v = key === 'rth' ? get(f, 'rth') : f.on; if (v == null) continue; (f.h === 'A' ? A : B).push(v); } cal.push({ name, key, all: tOf(A.concat(B)), A: tOf(A), B: tOf(B) }); };
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
for (let w = 1; w <= 5; w++) { addCal(`${DN[w]} cash day`, (f) => f.dow === w, 'rth'); addCal(`${DN[w]} overnight into the open`, (f) => f.dow === w, 'on'); }
const monthIdx = new Map(); { const byM = {}; for (const d of RTH) (byM[d.slice(0, 7)] ||= []).push(d); for (const m of Object.values(byM)) m.forEach((d, i) => monthIdx.set(d, { first: i < 3, last: i >= m.length - 3 })); }
addCal('first 3 trading days, cash', (f) => monthIdx.get(f.date).first, 'rth'); addCal('first 3 trading days, overnight', (f) => monthIdx.get(f.date).first, 'on');
addCal('last 3 trading days, cash', (f) => monthIdx.get(f.date).last, 'rth'); addCal('last 3 trading days, overnight', (f) => monthIdx.get(f.date).last, 'on');
{ const hs = holm(cal.map((q) => q.all.p)), bs = bh(cal.map((q) => q.A.p)); cal.forEach((q, i) => { q.holm = hs[i]; q.bhA = bs[i]; q.conf = q.bhA < 0.10 && Math.sign(q.B.m) === Math.sign(q.A.m) && q.B.p < 0.05; }); }
// ---------- F4 sequences
const prevF = (f) => (f.i > 0 ? F[f.i - 1] : null);
const seqDefs = [
  ['S1 Asia vs London', (f) => [f.asia && f.asia.r, get(f, 'lon')]], ['S2 London vs first 30 min', (f) => [get(f, 'lon'), get(f, 'f30')]],
  ['S3 overnight vs cash day', (f) => [f.on, get(f, 'rth')]], ['S4 first 30 min vs 10:00-16:00', (f) => [get(f, 'f30'), get(f, 'rest')]],
  ['S5 first 30 min vs last 30 min', (f) => [get(f, 'f30'), get(f, 'l30')]], ['S6 first 60 min vs last 60 min', (f) => [get(f, 'f60'), get(f, 'l60')]],
  ['S7 09:30-11:30 vs 11:30-14:00', (f) => [get(f, 'a'), get(f, 'b')]], ['S8 14:00-15:30 vs last 30 min', (f) => [get(f, 'c'), get(f, 'lh')]],
  ['S9 yesterday vs overnight', (f) => [prevF(f) && get(prevF(f), 'rth'), f.on]], ['S10 yesterday vs today', (f) => [prevF(f) && get(prevF(f), 'rth'), get(f, 'rth')]],
  ['S11 yesterday vs first 30 min', (f) => [prevF(f) && get(prevF(f), 'rth'), get(f, 'f30')]], ['S12 London vs 10:00-16:00', (f) => [get(f, 'lon'), get(f, 'rest')]],
];
const seq = seqDefs.map(([name, fn]) => {
  const P = { A: [[], []], B: [[], []] }; for (const f of F) { const [x, y] = fn(f); if (x == null || y == null || !isFinite(x) || !isFinite(y)) continue; P[f.h][0].push(x); P[f.h][1].push(y); }
  const all = spear(P.A[0].concat(P.B[0]), P.A[1].concat(P.B[1])), A = spear(...P.A), B = spear(...P.B);
  // what the sign of x would have paid, direction fixed by the discovery half's sign of r, in the confirmation half (bp before cost)
  const dir = Math.sign(A.r) || 1, g = P.B[0].map((x, i) => dir * Math.sign(x) * P.B[1][i]);
  return { name, all, A, B, gross: { n: g.length, bp: g.length ? mean(g) : NaN, hit: g.length ? g.filter((z) => z > 0).length / g.length : NaN } };
});
{ const hs = holm(seq.map((q) => q.all.p)), bs = bh(seq.map((q) => q.A.p)); seq.forEach((q, i) => { q.holm = hs[i]; q.bhA = bs[i]; q.conf = q.bhA < 0.10 && Math.sign(q.B.r) === Math.sign(q.A.r) && q.B.p < 0.05; }); }
// ---------- F5 events
const evs = HISTORY.concat(EVENTS.filter((e) => e.t >= HISTORY.at(-1).t)).filter((e) => ['CPI', 'NFP', 'FOMC'].includes(e.type) && e.t >= rows[0][0] && e.t <= rows.at(-1)[0] - 86400);
const nyDate = (t) => { const p = {}; for (const x of dtf.formatToParts(new Date(t * 1000))) p[x.type] = x.value; return { date: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute }; };
const evRes = []; const evDays = new Set(); const evOf = {};
for (const type of ['CPI', 'NFP', 'FOMC']) {
  const P = [[], []], R = [], rng = []; const Q = { A: [[], []], B: [[], []] };
  for (const e of evs.filter((z) => z.type === type)) {
    const { date, m } = nyDate(e.t); if (!ix.has(date)) continue; evDays.add(date); (evOf[type] ||= new Set()).add(date);
    const f = F[ix.get(date)]; const [a, b, c2, d2] = type === 'FOMC' ? [840, 870, 870, 960] : [510, 570, 570, 960];
    const x = blk(date, a, b), y = blk(date, c2, d2); if (!x || !y) continue; Q[f.h][0].push(x.r); Q[f.h][1].push(y.r); P[0].push(x.r); P[1].push(y.r);
  }
  const all = spear(P[0], P[1]), A = spear(...Q.A), B = spear(...Q.B); evRes.push({ name: `${type} reaction vs rest of the cash day`, all, A, B });
}
{ const hs = holm(evRes.map((q) => q.all.p)); evRes.forEach((q, i) => { q.holm = hs[i]; }); }
const rangeOf = (f) => (f.rth ? Math.log(f.rth.hi / f.rth.lo) * 1e4 : null);
const rangeRows = []; for (const k of ['CPI', 'NFP', 'FOMC', 'other']) {
  const xs = F.filter((f) => rangeOf(f) != null && (k === 'other' ? !evDays.has(f.date) : evOf[k] && evOf[k].has(f.date))).map(rangeOf); rangeRows.push({ k, n: xs.length, range: xs.length ? mean(xs) : NaN });
}
// ---------- F6 vol behaviour
const absR = F.map((f) => (f.rth ? Math.abs(f.rth.r) : null)), ac = [];
for (let L = 1; L <= 5; L++) { const x = [], y = []; for (let i = L; i < F.length; i++) if (absR[i] != null && absR[i - L] != null) { x.push(absR[i - L]); y.push(absR[i]); } const r = pear(x, y), t = r * Math.sqrt((x.length - 2) / (1 - r * r)); ac.push({ L, n: x.length, r, t }); }
const wkRange = [1, 2, 3, 4, 5].map((w) => { const xs = F.filter((f) => f.dow === w && rangeOf(f) != null).map(rangeOf); return { d: DN[w], n: xs.length, range: mean(xs), sd: sd(xs) }; });
// ---------- F7 shape
const hiLo = { hi: new Array(13).fill(0), lo: new Array(13).fill(0), n: 0 };
for (const f of F) { if (!f.rth) continue; const x = f.rth.x; let hi = x[0], lo = x[0]; for (const q of x) { if (q.h > hi.h) hi = q; if (q.l < lo.l) lo = q; } hiLo.hi[Math.min(12, Math.floor((hi.m - 570) / 30))]++; hiLo.lo[Math.min(12, Math.floor((lo.m - 570) / 30))]++; hiLo.n++; }
// random walk with independent 5-minute returns drawn from each 5-minute slot's own history (same vol profile, no serial structure)
const slotR = Array.from({ length: 78 }, () => []); for (const f of F) { if (!f.rth || f.rth.x.length < 76) continue; for (const q of f.rth.x) { const k = (q.m - 570) / 5; if (slotR[k]) slotR[k].push(Math.log(q.c / q.o)); } }
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const sim = { hi: new Array(13).fill(0), lo: new Array(13).fill(0) }, NS = 20000;
for (let n = 0; n < NS; n++) { let p = 0, hi = 0, lo = 0, hk = 0, lk = 0; for (let k = 0; k < 78; k++) { const a = slotR[k]; p += a[Math.floor(rnd() * a.length)]; if (p > hi) { hi = p; hk = k; } if (p < lo) { lo = p; lk = k; } } sim.hi[Math.min(12, Math.floor(hk / 6))]++; sim.lo[Math.min(12, Math.floor(lk / 6))]++; }
const shape = hiLo.hi.map((_, i) => ({ slot: `${String(9 + Math.floor((i * 30 + 30) / 60)).padStart(2, '0')}:${(i * 30 + 30) % 60 ? '30' : '00'}`, hi: hiLo.hi[i] / hiLo.n, lo: hiLo.lo[i] / hiLo.n, simHi: sim.hi[i] / NS, simLo: sim.lo[i] / NS }));
// gap fill
const gaps = []; for (const f of F) { if (!f.rth || !f.pr || f.on == null) continue; const gap = f.on, atr = mean(F.slice(Math.max(0, f.i - 20), f.i).map(rangeOf).filter((z) => z != null)); const up = gap > 0, fill = up ? f.rth.lo <= f.pr.c : f.rth.hi >= f.pr.c; const back = up ? f.rth.c < f.rth.o : f.rth.c > f.rth.o; gaps.push({ g: Math.abs(gap), rel: Math.abs(gap) / atr, up, fill, back, fol: (up ? 1 : -1) * f.rth.r }); }
const terc = gaps.map((g) => g.rel).sort((a, b) => a - b), t1 = terc[Math.floor(terc.length / 3)], t2 = terc[Math.floor(2 * terc.length / 3)];
const gapRows = [['small gaps', (g) => g.rel <= t1], ['medium gaps', (g) => g.rel > t1 && g.rel <= t2], ['large gaps', (g) => g.rel > t2]].map(([k, fn]) => { const x = gaps.filter(fn); return { k, n: x.length, meanBp: mean(x.map((z) => z.g)), fill: x.filter((z) => z.fill).length / x.length, fadeShare: x.filter((z) => z.back).length / x.length, follow: tOf(x.map((z) => z.fol)) }; });
const ac5 = []; for (let L = 1; L <= 6; L++) { const x = [], y = []; for (const f of F) { if (!f.rth) continue; const r5 = f.rth.x.map((q) => Math.log(q.c / q.o)); for (let i = L; i < r5.length; i++) { x.push(r5[i - L]); y.push(r5[i]); } } ac5.push({ L, n: x.length, r: pear(x, y) }); }
fs.writeFileSync('result.json', JSON.stringify({ info, slots, cal, seq, evRes, rangeRows, ac, wkRange, shape, gapRows, ac5, thresholds: { t1, t2 } }, null, 1));
// ---------- print
const f2 = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d)), P = (p) => (p < 0.001 ? '<.001' : p.toFixed(3));
console.log('\nF1/F2 slots (bp per 30 min; abs = mean |r|; vol = tick volume vs average)');
for (const q of slots) console.log(`${q.label} n${q.n} mean ${f2(q.all.m)} t${f2(q.all.t)} | A ${f2(q.A.m)} (t${f2(q.A.t)}) B ${f2(q.B.m)} (t${f2(q.B.t)}) | holm ${P(q.holm)} bhA ${P(q.bhA)} ${q.conf ? 'CONFIRMED' : ''} | abs ${f2(q.abs)} (${f2(q.absRel)}x) vol ${f2(q.volRel)}x`);
console.log('\nF3 calendar'); for (const q of cal) console.log(`${q.name}: all n${q.all.n} ${f2(q.all.m)}bp t${f2(q.all.t)} | A ${f2(q.A.m)} t${f2(q.A.t)} B ${f2(q.B.m)} t${f2(q.B.t)} | holm ${P(q.holm)} bhA ${P(q.bhA)} ${q.conf ? 'CONFIRMED' : ''}`);
console.log('\nF4 sequences'); for (const q of seq) console.log(`${q.name}: all n${q.all.n} r${f2(q.all.r, 3)} t${f2(q.all.t)} p${P(q.all.p)} | A r${f2(q.A.r, 3)} (p${P(q.A.p)}) B r${f2(q.B.r, 3)} (p${P(q.B.p)}) | holm ${P(q.holm)} bhA ${P(q.bhA)} ${q.conf ? 'CONFIRMED' : ''} | B-half sign-follow ${f2(q.gross.bp)}bp hit ${f2(q.gross.hit * 100, 1)}%`);
console.log('\nF5 events'); for (const q of evRes) console.log(`${q.name}: all n${q.all.n} r${f2(q.all.r, 3)} p${P(q.all.p)} | A n${q.A.n} r${f2(q.A.r, 3)} B n${q.B.n} r${f2(q.B.r, 3)} holm ${P(q.holm)}`);
console.log('range bp by day type', JSON.stringify(rangeRows.map((x) => ({ ...x, range: +x.range.toFixed(1) }))));
console.log('\nF6 |ret| autocorr', ac.map((a) => `L${a.L} r${f2(a.r, 3)} t${f2(a.t)}`).join(' | ')); console.log('weekday range bp', wkRange.map((w) => `${w.d} ${f2(w.range, 1)} (n${w.n})`).join(' | '));
console.log('\nF7 high/low by half-hour (share of days) vs random walk'); for (const s of shape) console.log(`${s.slot} high ${f2(s.hi * 100, 1)}% (rw ${f2(s.simHi * 100, 1)}%) low ${f2(s.lo * 100, 1)}% (rw ${f2(s.simLo * 100, 1)}%)`);
console.log('\ngaps', JSON.stringify(gapRows.map((g) => ({ k: g.k, n: g.n, gapBp: +g.meanBp.toFixed(1), fill: +(g.fill * 100).toFixed(1), fadeShare: +(g.fadeShare * 100).toFixed(1), followBp: +g.follow.m.toFixed(2), followT: +g.follow.t.toFixed(2) }))));
console.log('5-min autocorr', ac5.map((a) => `L${a.L} ${f2(a.r, 4)}`).join(' | '));
// ---------- extra: the leads against the average cash day (not against zero)
{
  const all = F.filter((f) => f.rth).map((f) => f.rth.r), base = mean(all);
  const welch = (a, b) => { const ma = mean(a), mb = mean(b), se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length), t = (ma - mb) / se; return { n: a.length, m: ma - mb, t, p: pT(t, Math.min(a.length, b.length) - 1) }; };
  const out = { baseMeanBp: base, sdBp: sd(all) };
  const grp = { mon: (f) => f.dow === 1, thu: (f) => f.dow === 4, first3: (f) => monthIdx.get(f.date).first };
  for (const [k, fn] of Object.entries(grp)) { const a = F.filter((f) => f.rth && fn(f)), b = F.filter((f) => f.rth && !fn(f)); const x = welch(a.map((f) => f.rth.r), b.map((f) => f.rth.r)); const xa = welch(a.filter((f) => f.h === 'A').map((f) => f.rth.r), b.filter((f) => f.h === 'A').map((f) => f.rth.r)), xb = welch(a.filter((f) => f.h === 'B').map((f) => f.rth.r), b.filter((f) => f.h === 'B').map((f) => f.rth.r)); out[k] = { all: x, A: xa, B: xb, up: a.filter((f) => f.rth.r > 0).length / a.length }; }
  // placebo: how often does the best of 14 random day-groups of the same sizes beat |t| 2.5?  (random labels, 2000 draws)
  const rr = F.filter((f) => f.rth).map((f) => f.rth.r); let hit = 0; const sizes = [144, 157, 152, 149, 150, 111, 111]; seed = 777;
  for (let n = 0; n < 6000; n++) { let best = 0; for (const s of sizes) { const idx = new Set(); while (idx.size < s) idx.add(Math.floor(rnd() * rr.length)); const a = [], b = []; rr.forEach((v, i) => (idx.has(i) ? a : b).push(v)); const t = Math.abs(welch(a, b).t); if (t > best) best = t; } if (best >= 2.99) hit++; }
  out.placeboBestOfSeven = hit / 6000;
  console.log('\nvs the average cash day', JSON.stringify(out, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
  fs.writeFileSync('extra.json', JSON.stringify(out, null, 1));
}
