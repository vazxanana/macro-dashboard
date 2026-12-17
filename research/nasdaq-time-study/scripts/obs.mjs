import fs from 'node:fs'; import zlib from 'node:zlib';
import { RULESET, PERIODS, sequence, measure, liveFilter, tOf, pairT, candH1, cand4, cand7, COST_REL } from './studycopy.mjs';
import { build, prep, toArrays } from '/workspace/macro-dashboard/research/edge/auto-researcher/engine.mjs';
import { load } from '/workspace/macro-dashboard/research/edge/nas100-recent-search/search.mjs';
import { releases } from '/workspace/macro-dashboard/research/edge/vb-news-days/run.mjs';
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
const m5 = load('cache'), last = m5.at(-1).t + 300, set = {};
for (const [tf, sec] of [['5m', 300], ['15m', 900], ['30m', 1800], ['1h', 3600]]) { const D = prep(toArrays(tf === '5m' ? m5 : build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = COST_REL; set[tf] = D; }
const find = (D, x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
const rel = releases(JSON.parse(fs.readFileSync('/workspace/macro-dashboard/council/consensus-history.json', 'utf8'))), relDays = new Set(rel.map((r) => r.day));
const dk = (ts) => new Date(ts * 1000).toISOString().slice(0, 10);
// ---- the book: the engine's own entries, sequenced one position a rule, live hour filters
const trades = RULESET.O.flatMap((L) => { const D = set[L.tf], lo = find(D, U(2020)), hi = D.n; const C = L.kind === 'h1' ? candH1(D, L.g, lo, hi) : L.kind === 's4' ? cand4(set, L.g, lo, hi) : cand7(set, L.g, lo, hi); return sequence(D, L, C); }).filter(liveFilter).sort((a, b) => a.ts - b.ts);
const PN = Object.keys(PERIODS), r3 = (x) => (x == null || !isFinite(x) ? x : +x.toFixed(3));
console.log('book O trades', trades.length, 'last candle', new Date(last * 1000).toISOString().slice(0, 10)); for (const p of PN) { const m = measure(trades, PERIODS[p], last); console.log(' base', p, JSON.stringify({ n: m.n, total: m.total, net: m.net, monthT: m.monthT, maxDD: m.maxDD })); }
try { const ref = JSON.parse(fs.readFileSync('/workspace/macro-dashboard/research/edge/nas100-systems-drawdown/result.json', 'utf8')).books.O.base; console.log(' repo study base:', PN.map((p) => `${p} n${ref[p].n} total ${ref[p].total} DD ${ref[p].maxDD}`).join(' | ')); } catch (e) { console.log('no repo reference', e.message); }
fs.writeFileSync('bookO-trades.json', JSON.stringify(trades));
