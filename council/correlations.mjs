// Council · what each market moves with and against (11 Dec 2026, owner: "keep improving the Markets page", "use all data available").
//
// From the council's own daily candles (council-data research/daily/<key>.json, kept up to date weekly by daily-cache.yml) it
// correlates the daily moves of every market the Markets page lists with every other, over the last 60 days and the last 250, and
// writes macro/correlations.json: per market up to three that move WITH it and three that move AGAINST it over the last 60 days
// (|r| at least MIN_R), with the 250-day figure beside each. A currency is its value in dollars (its dollar pair, turned round where
// the dollar comes first), as the page builds it. A market is never compared with its own family (equity index with equity index,
// metals with metals, the two crude oils), which would only list its twin. Keyless, no fetch: it reads files the loop already holds.
// Information only: a reading of how prices have moved together, not a cause and not a rule. Usage: node council/correlations.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

// Markets key → [daily file key, sign]: a currency is its pair turned round when the dollar comes first
export const SERIES = {
  eur: ['eurusd', 1], gbp: ['gbpusd', 1], aud: ['audusd', 1], nzd: ['nzdusd', 1], jpy: ['usdjpy', -1], cad: ['usdcad', -1], chf: ['usdchf', -1],
  mxn: ['usdmxn', -1], zar: ['usdzar', -1], sek: ['usdsek', -1], nok: ['usdnok', -1], sgd: ['usdsgd', -1], hkd: ['usdhkd', -1], cnh: ['usdcnh', -1], try: ['usdtry', -1], pln: ['usdpln', -1],
  xau: ['xau', 1], xag: ['xag', 1], xpt: ['xpt', 1], xpd: ['xpd', 1], xcu: ['xcu', 1],
  nas100: ['nas100', 1], spx500: ['spx500', 1], us30: ['us30', 1], us2000: ['us2000', 1], de40: ['de40', 1], uk100: ['uk100', 1], eu50: ['eu50', 1], fr40: ['fr40', 1],
  jp225: ['jp225', 1], au200: ['au200', 1], hk33: ['hk33', 1], bco: ['bco', 1], wtico: ['wtico', 1], natgas: ['natgas', 1]
};
const EQ = ['nas100', 'spx500', 'us30', 'us2000', 'de40', 'uk100', 'eu50', 'fr40', 'jp225', 'au200', 'hk33'];
export const FAMILIES = [EQ, ['xau', 'xag', 'xpt', 'xpd'], ['bco', 'wtico']];
export const WIN = [60, 250], MIN_R = 0.3, TOP = 3, MAX_AGE_H = 20;
const family = (a, b) => FAMILIES.some((f) => f.includes(a) && f.includes(b));
const r2 = (x) => Math.round(x * 100) / 100;

// daily candle rows [t, o, h, l, c, v] → Map(day number → log return of the close on the one before), a sign turned round for an inverted pair
export function returns(rows, sign = 1, keep = 320) {
  const out = new Map(); let prev = null;
  for (const r of (rows || []).slice(-keep - 1)) {
    const c = +r[4], d = Math.floor(+r[0] / 86400);
    if (!(c > 0) || !isFinite(d)) continue;
    if (prev != null) out.set(d, sign * Math.log(c / prev));
    prev = c;
  }
  return out;
}

// Pearson correlation of two return maps over the last `w` days of the first; null with fewer than 2/3 of them in common
export function corr(a, b, w) {
  const days = [...a.keys()].sort((x, y) => x - y).slice(-w), xs = [], ys = [];
  for (const d of days) if (b.has(d)) { xs.push(a.get(d)); ys.push(b.get(d)); }
  if (xs.length < Math.ceil(w * 2 / 3)) return null;
  const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

export function build(maps, at = new Date().toISOString()) {
  const keys = Object.keys(maps), markets = {};
  for (const k of keys) {
    const rows = [];
    for (const j of keys) {
      if (j === k || family(k, j)) continue;
      const r60 = corr(maps[k], maps[j], WIN[0]); if (r60 == null) continue;
      const r250 = corr(maps[k], maps[j], WIN[1]);
      rows.push([j, r2(r60), r250 == null ? null : r2(r250)]);
    }
    const up = rows.filter((x) => x[1] >= MIN_R).sort((a, b) => b[1] - a[1]).slice(0, TOP), dn = rows.filter((x) => x[1] <= -MIN_R).sort((a, b) => a[1] - b[1]).slice(0, TOP);
    if (up.length || dn.length) markets[k] = { with: up, against: dn };
  }
  return { v: 1, at, windows: WIN, minR: MIN_R, src: 'the council\'s daily candles (OANDA), research/daily', note: 'Correlation of daily moves over the last 60 days, with the last 250 days beside it. Moves together, not one causing the other. Information only.', markets };
}

function main(dir) {
  const f = path.join(dir, 'macro', 'correlations.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_H * 36e5) { console.log('correlations: fresh, kept'); return; }
  const maps = {}, miss = [];
  for (const [k, [file, sign]] of Object.entries(SERIES)) {
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, 'research', 'daily', file + '.json'), 'utf8')); const m = returns(j.rows, sign); if (m.size >= WIN[0]) maps[k] = m; else miss.push(k); } catch (e) { miss.push(k); }
  }
  const n = Object.keys(maps).length;
  if (n < 15) throw new Error(`only ${n} daily files read; the last good file is kept`);
  const out = build(maps);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log(`correlations: ${n} markets, ${Object.keys(out.markets).length} with a link${miss.length ? '; no data for ' + miss.join(', ') : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) { try { main(process.argv[2] || 'data'); } catch (e) { console.error('correlations failed:', e && e.message); process.exitCode = 0; } }
