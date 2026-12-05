// gold-session-sweep-recent: gold's Asia range or previous day swept in the London or New York window, then an M5 CHoCH or FVG
// back inside; targets 1R, 2R, the other side. PREREGISTRATION.md (committed alone first) fixes every rule, period and test.
//   node study.mjs <cache dir> <extra file>   -> result.json
// <cache dir> holds xau/5m-<year>.json.gz ([t,o,h,l,c] rows); <extra file> is a gzipped [{t,o,h,l,c}] copy that wins a shared time.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { clean, pOne } from '../gold-robust-search/search.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

export const COST = 0.30, MIN_RISK = 1.20, BUF = 0.30, FIN_LONG = FIN.xau.long;
const H = 3600, DAY = 86400, M5 = 300;
const UT = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
export const SESSIONS = { lon: { w0: 7 * H, w1: 11 * H, exp: 12 * H, end: 16 * H }, ny: { w0: 12 * H, w1: 16 * H, exp: 17 * H, end: 20 * H } };
export const TARGETS = ['1R', '2R', 'other'], TRIGGERS = ['choch', 'fvg'];
export const CELLS = TRIGGERS.flatMap((g) => Object.keys(SESSIONS).flatMap((s) => TARGETS.map((x) => `${g}-${s}-${x}`)));

// levels of a UTC day from its own candles and the previous UTC weekday's (both arrays of {t,o,h,l,c}, day-relative from d0)
export function dayLevels(day, prev, d0) {
  const asia = day.filter((b) => b.t - d0 < 6 * H), L = {};
  if (asia.length >= 54) { const ah = Math.max(...asia.map((b) => b.h)), al = Math.min(...asia.map((b) => b.l)); if (ah > al) Object.assign(L, { AH: ah, AL: al }); }
  if (prev && prev.length >= 200) Object.assign(L, { PDH: Math.max(...prev.map((b) => b.h)), PDL: Math.min(...prev.map((b) => b.l)) });
  return L;
}
const neg = (b) => ({ t: b.t, o: -b.o, h: -b.l, l: -b.h, c: -b.c });

// sell-side search in one price space (the buy side runs it on negated candles). hi = [{lv, other, kind}] high levels with their
// pair; returns the CHoCH and FVG triggers of this side in this session (or null each)
export function sideSearch(C, d0, hi, ses) {
  const W0 = d0 + ses.w0, W1 = d0 + ses.w1, out = { choch: null, fvg: null };
  const fresh = hi.filter(({ lv, kind }) => !C.some((b) => b.t >= d0 + (kind === 'asia' ? 6 * H : 0) && b.t < W0 && b.h > lv));
  if (!fresh.length) return out;
  const k = C.findIndex((b) => b.t >= W0 && b.t < W1 && fresh.some((f) => b.h > f.lv));
  if (k < 0) return out;
  const taken = fresh.filter((f) => C[k].h > f.lv).sort((a, b) => a.lv - b.lv)[0], Lv = taken.lv;
  const swingLow = (i) => i >= 2 && i + 2 < C.length && C[i].l < C[i - 1].l && C[i].l < C[i - 2].l && C[i].l <= C[i + 1].l && C[i].l <= C[i + 2].l;
  let ext = C[k].h, ei = k;
  for (let j = k + 1; j < C.length && C[j].t < W1; j++) {
    if (C[j].h > ext) { ext = C[j].h; ei = j; }
    // FVG with c = j (a = j-2, b = j-1), consecutive candles
    if (!out.fvg && j >= 2 && C[j].t - C[j - 2].t === 2 * M5) { const a = C[j - 2], b = C[j - 1], c = C[j];
      if (a.l > c.h && b.c < b.o && j - 1 >= ei && c.c < Lv) out.fvg = { t: c.t, i: j, sweepT: C[k].t, limit: c.h, stop: ext + BUF, L: Lv, other: taken.other, kind: taken.kind }; }
    if (!out.choch && ei < j) { let R = null;
      for (let i = Math.min(ei, j - 3); i >= Math.max(2, k - 36); i--) if (swingLow(i)) { R = C[i].l; break; }
      if (R !== null && C[j].c < R && C[j].c < Lv && j + 1 < C.length && C[j + 1].t === C[j].t + M5)
        out.choch = { t: C[j].t, i: j, sweepT: C[k].t, entryI: j + 1, entry: C[j + 1].o, stop: ext + BUF, L: Lv, other: taken.other, kind: taken.kind }; }
    if (out.choch && out.fvg) break;
  }
  return out;
}

// a trade in real prices: side +1 buy / -1 sell, from candle e (fillCandle: the target is not checked in candle e) to the close
// of the candle ending at endT. Returns { exitI, exit, how }
export function sim(C, side, e, entry, stop, target, endT, fillCandle = false) {
  let last = e;
  for (let i = e; i < C.length && C[i].t < endT; i++) { const b = C[i]; last = i;
    if (side > 0 ? b.o <= stop : b.o >= stop) return { exitI: i, exit: b.o, how: 'stop' };
    if (side > 0 ? b.l <= stop : b.h >= stop) return { exitI: i, exit: stop, how: 'stop' };
    if (!(fillCandle && i === e) && (side > 0 ? b.h >= target : b.l <= target)) return { exitI: i, exit: target, how: 'target' };
  }
  return { exitI: last, exit: C[last].c, how: 'time' };
}

// net R of a filled trade in real prices at cost multiple k
function score(C, side, e, entry, risk, ex, k) {
  const gross = side * (ex.exit - entry) / risk, fin = side > 0 ? k * nights(C[e].t, C[ex.exitI].t + M5) * FIN_LONG * entry / risk : 0;
  return { gross, net: gross - k * COST / risk - fin, nights: side > 0 ? nights(C[e].t, C[ex.exitI].t + M5) : 0 };
}

// every cell's trade (and its side-flipped twin) of one session of one day; C = the day's candles (real prices)
export function sessionTrades(C, d0, Lv, sesName) {
  const ses = SESSIONS[sesName], out = [];
  const spaces = [{ sign: 1, side: -1, C, hi: [] }, { sign: -1, side: 1, C: C.map(neg), hi: [] }];
  if (Lv.AH != null) { spaces[0].hi.push({ lv: Lv.AH, other: Lv.AL, kind: 'asia' }); spaces[1].hi.push({ lv: -Lv.AL, other: -Lv.AH, kind: 'asia' }); }
  if (Lv.PDH != null) { spaces[0].hi.push({ lv: Lv.PDH, other: Lv.PDL, kind: 'pd' }); spaces[1].hi.push({ lv: -Lv.PDL, other: -Lv.PDH, kind: 'pd' }); }
  const found = spaces.map((s) => sideSearch(s.C, d0, s.hi, ses));
  for (const trig of TRIGGERS) {
    const cand = [0, 1].filter((s) => found[s][trig]).sort((a, b) => found[a][trig].t - found[b][trig].t || found[a][trig].sweepT - found[b][trig].sweepT);
    if (!cand.length) continue;
    if (cand.length === 2 && found[0][trig].t === found[1][trig].t && found[0][trig].sweepT === found[1][trig].sweepT) continue;   // a tie: skipped
    const s = cand[0], sp = spaces[s], f = found[s][trig], N = sp.C;
    for (const tg of TARGETS) {
      const cell = `${trig}-${sesName}-${tg}`;
      // in the side's own space everything is a sell
      const entry = trig === 'choch' ? f.entry : f.limit, risk = f.stop - entry;
      if (!(risk >= MIN_RISK)) continue;
      const target = tg === '1R' ? entry - risk : tg === '2R' ? entry - 2 * risk : f.other;
      if (tg === 'other' && entry - target < risk) continue;
      let e = trig === 'choch' ? f.entryI : -1;
      if (trig === 'fvg') { for (let i = f.i + 1; i < N.length && N[i].t < d0 + ses.exp; i++) { if (N[i].h >= f.limit) { e = i; break; } if (N[i].l <= target) break; } if (e < 0) continue; }
      const realEntry = sp.sign * entry, realStop = sp.sign * f.stop, realTarget = sp.sign * target, fillC = trig === 'fvg';
      const ex = sim(C, sp.side, e, realEntry, realStop, realTarget, d0 + ses.end, fillC);
      const dist = Math.abs(realEntry - realTarget), tSide = -sp.side;
      const tw = sim(C, tSide, e, realEntry, realEntry - tSide * risk, realEntry + tSide * dist, d0 + ses.end, fillC);
      const r1 = score(C, sp.side, e, realEntry, risk, ex, 1), r2 = score(C, sp.side, e, realEntry, risk, ex, 2), p1 = score(C, tSide, e, realEntry, risk, tw, 1);
      out.push({ cell, ts: C[e].t, side: sp.side, kind: f.kind, risk: +risk.toFixed(2), how: ex.how, gross: r1.gross, net: r1.net, net2: r2.net, nights: r1.nights, twin: p1.net });
    }
  }
  return out;
}

export function loadGold(dir, extra) { let m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, 'xau', `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) m5.push({ t, o, h, l, c }); }
  if (extra) m5 = JSON.parse(zlib.gunzipSync(fs.readFileSync(extra))).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c })).concat(m5);
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }

export function allTrades(m5) {
  const byDay = new Map(); for (const b of m5) { const d = Math.floor(b.t / DAY); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(b); }
  const T = [], info = { days: 0, noAsia: 0, noPD: 0 };
  for (const [d, C] of byDay) { const w = new Date(d * DAY * 1000).getUTCDay(); if (w === 0 || w === 6) continue;
    const prev = byDay.get(w === 1 ? d - 3 : d - 1), Lv = dayLevels(C, prev, d * DAY); info.days++;
    if (Lv.AH == null) info.noAsia++; if (Lv.PDH == null) info.noPD++;
    for (const s of Object.keys(SESSIONS)) T.push(...sessionTrades(C, d * DAY, Lv, s)); }
  return { T, info };
}

// mean, calendar-month t (every month of [from, to) counted, an empty one as 0)
export function stats(T, from, to, f = 'net') {
  const n = T.length, mean = n ? T.reduce((s, x) => s + x[f], 0) / n : 0, m = new Map();
  for (const x of T) { const d = new Date(x.ts * 1000), mk = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(mk, (m.get(mk) || 0) + x[f]); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  return { n, mean: +mean.toFixed(4), monthT: sd > 0 ? +(mu / (sd / Math.sqrt(v.length))).toFixed(2) : 0, months: v.length, sumR: +(mean * n).toFixed(1) };
}
const r4 = (x) => +x.toFixed(4);
function block(T, from, to) {
  const S = T.filter((x) => x.ts >= from && x.ts < to), s = stats(S, from, to), buys = S.filter((x) => x.side > 0), sells = S.filter((x) => x.side < 0);
  const byYear = {}; for (const x of S) { const y = new Date(x.ts * 1000).getUTCFullYear(); byYear[y] = r4((byYear[y] || 0) + x.net); }
  const exits = {}; for (const x of S) exits[x.how] = (exits[x.how] || 0) + 1;
  return { n: s.n, net: s.mean, monthT: s.monthT, months: s.months, sumR: s.sumR, net2x: stats(S, from, to, 'net2').mean, monthT2x: stats(S, from, to, 'net2').monthT,
    gross: stats(S, from, to, 'gross').mean, win: S.length ? r4(S.filter((x) => x.net > 0).length / S.length) : 0,
    buys: { n: buys.length, net: buys.length ? r4(buys.reduce((s, x) => s + x.net, 0) / buys.length) : 0 },
    sells: { n: sells.length, net: sells.length ? r4(sells.reduce((s, x) => s + x.net, 0) / sells.length) : 0 },
    asiaLevel: S.filter((x) => x.kind === 'asia').length, pdLevel: S.filter((x) => x.kind === 'pd').length, exits, byYear,
    twin: { net: stats(S, from, to, 'twin').mean, monthT: stats(S, from, to, 'twin').monthT },
    maxNights: S.reduce((m, x) => Math.max(m, x.nights), 0), medianRisk: S.length ? S.map((x) => x.risk).sort((a, b) => a - b)[S.length >> 1] : 0 };
}

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-session-sweep-recent/study.mjs')) {
  const [, , dir, extra] = process.argv, m5 = loadGold(dir, extra), lastT = m5[m5.length - 1].t;
  const P = { E: [UT(2020, 1, 1), UT(2024, 1, 1)], D: [UT(2024, 1, 1), UT(2025, 7, 1)], C: [UT(2025, 7, 1), lastT + M5] };
  const { T, info } = allTrades(m5.filter((b) => b.t >= UT(2019, 12, 1)));
  const cells = {}; for (const c of CELLS) { const X = T.filter((x) => x.cell === c); cells[c] = Object.fromEntries(Object.entries(P).map(([k, [a, b]]) => [k, block(X, a, b)])); }
  // choice on D
  const eligible = CELLS.filter((c) => cells[c].D.n >= 60 && cells[c].D.net > 0 && cells[c].D.monthT >= 1.5).sort((a, b) => cells[b].D.monthT - cells[a].D.monthT);
  const chosen = eligible.slice(0, 3), m = chosen.length;
  const judged = chosen.map((c) => ({ cell: c, p: pOne(cells[c].C.monthT) })).sort((a, b) => a.p - b.p);
  let run = 0; judged.forEach((j, i) => { run = Math.max(run, Math.min(1, (m - i) * j.p)); j.holm = +run.toFixed(4); });
  for (const j of judged) { const C = cells[j.cell].C, side = (s) => s.n < 10 || s.net >= -0.05;
    j.tests = { n: C.n >= 40, net: C.net > 0, net2x: C.net2x > 0, holm: j.holm < 0.05, buys: side(C.buys), sells: side(C.sells), twin: C.twin.net < C.net };
    j.pass = Object.values(j.tests).every(Boolean); j.p = +j.p.toFixed(4); }
  const trades = {}; for (const c of CELLS) trades[c] = T.filter((x) => x.cell === c && x.ts >= P.D[0]).map((x) => [x.ts, x.side, r4(x.net)]);
  const res = { study: 'gold-session-sweep-recent', built: '2026-12-05', candles: { n: m5.length, first: new Date(m5[0].t * 1000).toISOString(), last: new Date(lastT * 1000).toISOString() },
    periods: Object.fromEntries(Object.entries(P).map(([k, [a, b]]) => [k, [new Date(a * 1000).toISOString().slice(0, 10), new Date(b * 1000).toISOString().slice(0, 10)]])),
    days: info, cost: COST, eligible, chosen, judged, verdict: judged.some((j) => j.pass) ? 'PASS' : 'FAIL', cells, tradesDC: trades };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res) + '\n');
  console.log(JSON.stringify({ info, eligible, judged, verdict: res.verdict }, null, 1));
  for (const c of CELLS) { const x = cells[c]; console.log(c.padEnd(16), ['E', 'D', 'C'].map((k) => `${k} n${x[k].n} ${x[k].net} t${x[k].monthT} 2x${x[k].net2x} g${x[k].gross} B${x[k].buys.n}/${x[k].buys.net} S${x[k].sells.n}/${x[k].sells.net} tw${x[k].twin.net}`).join(' | ')); }
}
