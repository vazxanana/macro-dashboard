// The accounts of PREREGISTRATION.md. Pure functions; run.mjs reads the files. Times in seconds; candles [t, o, h, l, c] of 5 minutes.
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit' });
const off = new Map();
export function ny(t) {   // New York minute of the day, weekday 0-6 and trading day (rolls at 17:00)
  const h = Math.floor(t / 3600) * 3600; if (!off.has(h)) { const p = Object.fromEntries(fmt.formatToParts(h * 1000).map((x) => [x.type, x.value])); off.set(h, +p.hour * 60 - (h % 86400) / 60); }
  let o = off.get(h); if (o > 0) o -= 1440; const l = t + o * 60; return { m: Math.floor((l % 86400) / 60), wd: new Date(l * 1000).getUTCDay(), day: Math.floor((l + 7 * 3600) / 86400), cet: Math.floor((l + 6 * 3600) / 86400) };
}
export const FUT = { xau: { tick: 0.1, pv: 10 }, nas100: { tick: 0.25, pv: 2 } }, COMM = 1.5, MAXC = 10;
export const taken = (r, mk) => { const h = new Date(r.t * 1000).getUTCHours(); return !['l6', 'l10', 'l11', 'l12', 'l13'].includes(r.k) && !(mk === 'nas100' && h >= 20) && !(r.k === 'f1' && h === 6); };
// one timeline: every 5-minute step with a candle in either market, its New York clock, and the trades that open in it
export function timeline(candles, trades) {
  const at = new Map(); for (const mk of ['xau', 'nas100']) for (const b of candles[mk]) { if (!at.has(b[0])) at.set(b[0], { t: b[0], xau: null, nas100: null, open: [] }); at.get(b[0])[mk] = b; }
  for (const r of trades) { const q = at.get(Math.floor(r.t / 300) * 300); if (q) q.open.push(r); }
  const T = [...at.values()].sort((a, b) => a.t - b.t); for (const s of T) { Object.assign(s, ny(s.t)); s.open.sort((a, b) => a.t - b.t); s.flat = (s.m >= 960 && s.m < 1085) || s.wd === 6 || (s.wd === 5 && s.m >= 960) || (s.wd === 0 && s.m < 1085); s.noent = s.flat || (s.m >= 930 && s.m < 1085); }
  return T;
}
// futures account from step i0. o: { risk, target, dd, days, free } ; free = no limits (for the day list). Returns how it ended.
export function futures(T, i0, o) {
  const size = 50000, risk = o.risk, dl = 3 * risk; let bal = size, hi = size, limit = size - (o.dd || 2000), floor = limit + 300, pos = {}, day = T[i0].day, d0 = bal, blocked = false, dmin = 0, n = 0; const days = [], done = (how, i) => ({ how, i, days: (T[i].t - T[i0].t) / 86400, bal, n, list: days });
  const close = (mk, px, slip) => { const p = pos[mk], F = FUT[mk]; bal += p.q * (p.r.s * (px - p.r.e) * F.pv - F.tick * F.pv * (1 + (slip ? 1 : 0)) - COMM); delete pos[mk]; };
  for (let i = i0; i < T.length; i++) {
    const s = T[i];
    if (s.day !== day) { for (const mk of Object.keys(pos)) { const b = T[i - 1][mk] || pos[mk].last; close(mk, b[4], true); } days.push([day, bal - d0, Math.min(dmin, bal - d0)]); day = s.day; hi = Math.max(hi, bal); limit = Math.min(size, hi - (o.dd || 2000)); floor = limit + 300; d0 = bal; dmin = 0; blocked = false; if (!o.free && bal <= floor) return done('stopped', i); }
    if (o.days && s.t - T[i0].t > o.days * 86400) return done('unfinished', i);
    let closedAt = {};
    for (const mk of Object.keys(pos)) { const b = s[mk], p = pos[mk]; if (!b) continue; p.last = b;
      if (s.flat) { close(mk, b[1], true); closedAt[mk] = s.t - 1; } else if (p.r.end != null && Math.floor(p.r.end / 300) * 300 <= s.t) { close(mk, p.r.px, p.r.st !== 'target'); closedAt[mk] = p.r.end; } }
    for (const r of s.open) { const mk = r.mk, F = FUT[mk]; if (s.noent || blocked || pos[mk] || (closedAt[mk] != null && closedAt[mk] >= r.t)) continue;
      const one = (Math.abs(r.e - r.x) / F.tick + 3) * F.tick * F.pv, room = o.free ? risk : Math.min(risk, bal - floor, bal - (d0 - dl)), q = Math.min(MAXC, Math.floor(room / one + 1e-9)); if (!(q > 0)) continue;
      n++; pos[mk] = { r, q, last: s[mk], fresh: i }; if (r.end != null && Math.floor(r.end / 300) * 300 === s.t) { close(mk, r.px, r.st !== 'target'); closedAt[mk] = r.end; } }
    let worst = bal, best = bal; for (const mk of Object.keys(pos)) { const p = pos[mk], b = s[mk] || p.last, F = FUT[mk], mid = p.fresh === i && p.r.t !== s.t, lo = mid ? b[4] : p.r.s > 0 ? Math.max(b[3], p.r.x) : Math.min(b[2], p.r.x); worst += p.q * (p.r.s * (lo - p.r.e) * F.pv - F.tick * F.pv); best += p.q * (p.r.s * (b[4] - p.r.e) * F.pv - F.tick * F.pv); }
    dmin = Math.min(dmin, worst - d0);
    if (!o.free && worst <= floor) { bal = floor; pos = {}; return done('stopped', i); }
    if (!blocked && worst <= d0 - dl && Object.keys(pos).length) { bal = Math.min(bal, d0 - dl); pos = {}; blocked = true; }
    if (!o.free && bal >= size + (o.target || 3000) && !Object.keys(pos).length) return done('pass', i);
    if (!o.free && best >= size + (o.target || 3000) + 30 && Object.keys(pos).length) { bal = best; pos = {}; if (bal >= size + (o.target || 3000)) return done('pass', i); }
  }
  return done('open', T.length - 1);
}
// CFD account (FTMO): risk a share of the start, trades held as the desk holds them; the day rolls at midnight in Prague (18:00 New York)
export function cfd(T, i0, o) {
  const size = 100000, risk = size * o.risk; let bal = size, pos = {}, day = null, d0 = size, n = 0; const td = new Set(), done = (how, i) => ({ how, i, days: (T[i].t - T[i0].t) / 86400, bal, n });
  const pnl = (p, px) => p.u * p.r.s * (px - p.r.e), cost = (p) => p.u * p.c, close = (mk, px) => { const p = pos[mk]; bal += pnl(p, px) - cost(p); delete pos[mk]; };
  for (let i = i0; i < T.length; i++) { const s = T[i];
    if (o.days && s.t - T[i0].t > o.days * 86400) return done('unfinished', i);
    if (s.cet !== day) { day = s.cet; let eq = bal; for (const mk of Object.keys(pos)) eq += pnl(pos[mk], (s[mk] || pos[mk].last)[1]) - cost(pos[mk]); d0 = Math.max(bal, eq); if (i !== i0) for (const mk of Object.keys(pos)) if (pos[mk].r.s > 0) pos[mk].c += mk === 'xau' ? o.gfin * pos[mk].r.e : 0.62; }
    const closedAt = {}; for (const mk of Object.keys(pos)) { const p = pos[mk]; if (s[mk]) p.last = s[mk]; if (p.r.end != null && Math.floor(p.r.end / 300) * 300 <= s.t) { close(mk, p.r.px); closedAt[mk] = p.r.end; } }
    for (const r of s.open) { const mk = r.mk; if (pos[mk] || (closedAt[mk] != null && closedAt[mk] >= r.t)) continue; const c = mk === 'xau' ? 0.30 : 2.7e-5 * r.e, u = risk / (Math.abs(r.e - r.x) + c); n++; td.add(s.day); pos[mk] = { r, u, c, last: s[mk], fresh: i }; if (r.end != null && Math.floor(r.end / 300) * 300 === s.t) { close(mk, r.px); closedAt[mk] = r.end; } }
    let worst = bal; for (const mk of Object.keys(pos)) { const p = pos[mk], b = s[mk] || p.last, mid = p.fresh === i && p.r.t !== s.t; worst += pnl(p, mid ? b[4] : p.r.s > 0 ? Math.max(b[3], p.r.x) : Math.min(b[2], p.r.x)) - cost(p); }
    if (worst <= size * 0.9) { bal = size * 0.9; return done('total limit', i); } if (worst <= d0 - size * 0.05) { bal = d0 - size * 0.05; return done('daily limit', i); }
    if (bal >= size * (1 + o.target) && !Object.keys(pos).length && td.size >= 4) return done('pass', i);
  } return done('open', T.length - 1);
}
// luck: the days' results with their average removed, in a random order, under the futures account's limits
export function luck(list, times, rnd) { const mu = list.reduce((s, x) => s + x[1], 0) / list.length, Z = list.map((x) => [x[1] - mu, Math.min(x[2], x[1] - mu)]), out = [];
  for (let k = 0; k < times; k++) { const a = Z.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } out.push(dayRate(a)); }
  return out.sort((x, y) => x - y); }
export function dayRate(a) { let pass = 0, n = 0; for (let i = 0; i + 125 <= a.length; i += 5) { n++; let bal = 50000, hi = bal; for (let j = i; j < Math.min(a.length, i + 125); j++) { const lim = Math.min(50000, hi - 2000) + 300; if (bal + a[j][1] <= lim) break; bal += a[j][0]; if (bal >= 53000) { pass++; break; } hi = Math.max(hi, bal); } } return n ? pass / n : null; }
