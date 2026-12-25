// Order flow study: pure pieces, fixed in PREREGISTRATION.md. A 5-minute row is
// [t, bidO, bidH, bidL, bidC, askO, askH, askL, askC, buy, sell] (Bitcoin: ask = bid).
export const M5 = 300, M15 = 900, LOOK = 1920, Z = 2, DIV = 16, HOLD = 48;
const mid = (r, k) => (r[1 + k] + r[5 + k]) / 2;

/** 15-minute candles (mid) with net flow; `last` = index of the candle's last 5-minute row. A candle needs all its rows.
 *  step 3600 = hour candles, whose flow map holds one entry an hour, at its start (Amendment 1). */
export function m15(rows, flow, step = M15) {
  const out = []; let c = null;
  rows.forEach((r, i) => {
    const t = r[0] - (r[0] % step), f = flow ? flow.get(r[0]) : [r[9], r[10]];
    if (!c || c.t !== t) { c = { t, o: mid(r, 0), h: -Infinity, l: Infinity, c: 0, net: 0, n: 0, vol: 0 }; out.push(c); }
    c.h = Math.max(c.h, mid(r, 1)); c.l = Math.min(c.l, mid(r, 2)); c.c = mid(r, 3); c.n++; c.last = i;
    if (f) { c.net += f[0] - f[1]; c.vol += f[0] + f[1]; }
  });
  return out.filter((x) => x.n === step / M5);
}
/** Adds atr (this candle included) and z (against the LOOK candles before it, never itself). Candles with no flow have z null. */
export function mark(cs, LOOK = 1920) {
  let s = 0, q = 0, tr = 0; const trs = [];
  cs.forEach((c, i) => {
    const p = cs[i - 1], x = p ? Math.max(c.h, p.c) - Math.min(c.l, p.c) : c.h - c.l;
    trs.push(x); tr += x; if (i >= 14) tr -= trs[i - 14]; c.atr = i >= 13 ? tr / 14 : null;
    if (i >= LOOK) { const m = s / LOOK, v = q / LOOK - m * m; c.z = v > 0 && c.vol > 0 ? (c.net - m) / Math.sqrt(v) : null; } else c.z = null;
    s += c.net; q += c.net * c.net; if (i >= LOOK) { const o = cs[i - LOOK].net; s -= o; q -= o * o; }
  });
  return cs;
}
/** Hour flow from one market's Dukascopy hour files: [[bytes, month start], ...] per side, already unpacked. */
export function hourFlow(bid, ask) {
  const read = (list) => { const m = new Map(); for (const [b, base] of list) for (let o = 0; o + 24 <= b.length; o += 24) { const v = b.readFloatBE(o + 20); if (v > 0) m.set(base + b.readInt32BE(o), v); } return m; };
  const A = read(ask), out = new Map(); for (const [t, v] of read(bid)) if (A.has(t)) out.set(t, [v, A.get(t)]); return out;
}
/** Side of signal S1 / S2 / S3 at candle i: 1, -1 or 0. */
export function signal(cs, i, kind) {
  const c = cs[i]; if (c.z == null || !(c.atr > 0)) return 0;
  const body = Math.sign(c.c - c.o), f = Math.sign(c.z);
  if (kind === 'S1') return Math.abs(c.z) >= Z && body === f ? f : 0;
  if (kind === 'S2') return Math.abs(c.z) >= Z && body === -f ? body : 0;
  if (i < DIV) return 0;
  const w = cs.slice(i - DIV + 1, i + 1), net = w.reduce((a, x) => a + x.net, 0);
  const top = w.every((x) => x === c || x.h < c.h), low = w.every((x) => x === c || x.l > c.l);
  return top === low ? 0 : top && net < 0 ? -1 : low && net > 0 ? 1 : 0;
}
/** One trade from row i (its open). slip = money a side, pct = share of price a side. Returns R after costs, net2 at double costs. */
export function trade(rows, i, side, dist, { slip = 0, pct = 0 } = {}) {
  const e = rows[i]; if (!e || !(dist > 0)) return null;
  const inn = (r) => (side > 0 ? r[5] : r[1]), out = (r, k) => (side > 0 ? r[1 + k] : r[5 + k]);
  const entry = inn(e), stop = entry - side * dist, target = entry + side * 2 * dist;
  let px = null, j = i, how = 'time';
  for (; j < rows.length && rows[j][0] < e[0] + HOLD * M5; j++) {
    const r = rows[j], o = out(r, 0);
    if (j > i && side * (o - stop) <= 0) { px = o; how = 'stop'; break; }
    if (side > 0 ? out(r, 2) <= stop : out(r, 1) >= stop) { px = stop; how = 'stop'; break; }
    if (j > i && side * (o - target) >= 0) { px = o; how = 'target'; break; }
    if (side > 0 ? out(r, 1) >= target : out(r, 2) <= target) { px = target; how = 'target'; break; }
  }
  if (px == null) { j--; px = out(rows[j], 3); }
  const fee = 2 * slip + pct * (entry + px), x = rows[j], spread = ((e[5] - e[1]) + (x[8] - x[4])) / 2;
  const gain = side * (px - entry);
  return { t: e[0], endT: rows[j][0] + M5, side, how, gross: (gain + spread) / dist, net: (gain - fee) / dist, net2: (gain - spread - 2 * fee) / dist };
}
export const day = (t) => new Date(t * 1000).toISOString().slice(0, 10);
export const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
export const vari = (a) => { const m = mean(a); return a.length > 1 ? a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1) : 0; };
export function monthT(tr, key = 'net') {
  const by = new Map(); for (const x of tr) { const k = day(x.t).slice(0, 7); by.set(k, (by.get(k) || 0) + x[key]); }
  const v = [...by.values()], s = Math.sqrt(vari(v)); return s > 0 ? mean(v) / (s / Math.sqrt(v.length)) : 0;
}
export function welch(a, b) { const s = Math.sqrt(vari(a) / a.length + vari(b) / b.length); return a.length > 1 && b.length > 1 && s > 0 ? (mean(a) - mean(b)) / s : 0; }
/** Net flow over the 12 five-minute steps before time T; null when fewer than 6 of them have flow. */
export function flowBefore(flow, T) {
  let s = 0, n = 0; for (let k = 1; k <= 12; k++) { const f = flow.get(T - k * M5); if (f && f[0] + f[1] > 0) { s += f[0] - f[1]; n++; } }
  return n >= 6 ? s : null;
}
