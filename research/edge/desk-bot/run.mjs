// The desk bot's one run (PREREGISTRATION.md): node research/edge/desk-bot/run.mjs <dir with <market>.json 4-hour candles from 2019>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../../../assets/desk-bot.js'), dir = process.argv[2], FROM = Date.UTC(2020, 0, 1) / 1000, OOS = Date.UTC(2024, 0, 1) / 1000, now = Math.floor(Date.now() / 1000);
const bars = {}; for (const m of Object.keys(B.MARKETS)) bars[m] = JSON.parse(fs.readFileSync(path.join(dir, m + '.json'), 'utf8')).filter((b) => b.time + 14400 <= now);
const r = (v, d = 3) => (v == null ? null : +v.toFixed(d)), cut = (s) => ({ n: s.n, won: r(s.won), mean: r(s.mean), total: r(s.total, 1), pf: r(s.pf, 2), t: r(s.t, 2), months: s.months });
const parts = (L) => ({ all: cut(B.numbers(L)), is: cut(B.numbers(L.filter((x) => x.t < OOS))), oos: cut(B.numbers(L.filter((x) => x.t >= OOS))) });
const one = (raw) => { const b = B.backtest(bars, raw, FROM), L = b.state.closed; return { ...parts(L), ret: r(b.stats.ret), fall: r(b.stats.fall), costR: r(L.reduce((a, x) => a + x.cost, 0) / L.length), full: b.state.full || 0, held: b.state.held || 0, L }; };
const main = one({}), out = { v: 1, at: new Date().toISOString(), from: '2020-01-01', oosFrom: '2024-01-01', to: new Date(bars.xau.at(-1).time * 1000).toISOString().slice(0, 10), settings: B.clean({}), ...main, L: undefined,
  byStrategy: Object.fromEntries(Object.entries(B.by(main.L, 's')).map(([k, L]) => [k, parts(L)])), byMarket: Object.fromEntries(Object.entries(B.by(main.L, 'm')).map(([k, L]) => [k, parts(L)])), byExit: Object.fromEntries(Object.entries(B.by(main.L, 'why')).map(([k, L]) => [k, cut(B.numbers(L))])),
  years: Object.fromEntries(Object.entries(main.L.reduce((o, x) => { const y = new Date(x.x * 1000).getUTCFullYear(); (o[y] = o[y] || []).push(x); return o; }, {})).map(([y, L]) => [y, cut(B.numbers(L))])) };
const alone = {}; for (const s of Object.keys(B.STRATS)) { const { L, ...x } = one({ strategies: [s] }); alone[s] = x; } const { L: _, ...np } = one({ protect: false }); out.alone = alone; out.noProtections = np;
let e = 10000; const curve = []; for (const x of main.L) { e = x.eq; const d = new Date(x.x * 1000).toISOString().slice(0, 10); if (curve.length && curve.at(-1)[0].slice(0, 7) === d.slice(0, 7)) curve[curve.length - 1] = [d, Math.round(e)]; else curve.push([d, Math.round(e)]); } out.curve = curve;
out.pass = out.oos.mean > 0 && out.oos.t >= 2 && out.is.mean > 0; fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ all: out.all, is: out.is, oos: out.oos, ret: out.ret, fall: out.fall, costR: out.costR, full: out.full, held: out.held, pass: out.pass }, null, 1)); for (const k of ['byStrategy', 'byMarket']) for (const [n, x] of Object.entries(out[k])) console.log(k, n, JSON.stringify(x.is), JSON.stringify(x.oos)); console.log('no protections', JSON.stringify(np.is), JSON.stringify(np.oos), np.ret, np.fall); for (const [y, x] of Object.entries(out.years)) console.log(y, x.n, x.mean, x.total); console.log(JSON.stringify(out.byExit));
for (const [k, x] of Object.entries(alone)) console.log('alone', k, JSON.stringify(x.is), JSON.stringify(x.oos));
