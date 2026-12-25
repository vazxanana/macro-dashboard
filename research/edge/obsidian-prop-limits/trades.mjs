// node trades.mjs <candle dir> <out dir> <market> <year ...>   the desk's own reader on one market and year; files stay private (scratch)
import fs from 'node:fs';
import { obsidianTrades } from '../../../council/edge-desks-2.mjs';
const [dir, out, market, ...years] = process.argv.slice(2);
const load = (tf) => { const f = `${dir}/${market}-${tf}.json`; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const m5 = load('5m'), m1 = market === 'nas100' ? load('1m') : null;
for (const y of years.map(Number)) {
  const a = Date.UTC(y - 1, 8, 1) / 1000, from = Date.UTC(y, 0, 1) / 1000, to = Date.UTC(y + 1, 0, 10) / 1000;
  const cut = (rows, sec) => rows.filter((b) => b[0] >= a && b[0] < to).map(([time, open, high, low, close]) => ({ time, open, high, low, close, complete: true }));
  const B = { '5m': cut(m5, 300) }; if (m1) B['1m'] = cut(m1, 60);
  const rows = obsidianTrades(B, { from, market }).filter((r) => r.t < Date.UTC(y + 1, 0, 1) / 1000)
    .map((r) => ({ id: r.id, k: r.kind.slice(9), s: r.side, t: r.t, e: r.entry, x: r.stop, g: r.target, R: r.R, end: r.endT, px: r.exit, st: r.status }));
  fs.writeFileSync(`${out}/${market}-${y}.json`, JSON.stringify(rows)); console.log(market, y, rows.length);
}
