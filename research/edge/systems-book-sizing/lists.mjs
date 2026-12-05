// systems-book-sizing: the six systems' trade lists, built by their own studies' code (imported, not re-implemented).
// Gold: gold-systems-drawdown's exported builders. Nasdaq: nas100-systems-drawdown's source, loaded unchanged with one export line
// appended (its candidate loops are not exported), relative imports pointed at the same files.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { pathToFileURL } from 'node:url';
import { load as goldLoad } from '../gold-robust-search/search.mjs';
import { obsTrades, bosTrades, vbList, domList, netOf } from '../gold-systems-drawdown/study.mjs';
import { load as nasLoad } from '../nas100-recent-search/search.mjs';
import { build, prep, toArrays } from '../auto-researcher/engine.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname), EDGE = path.join(HERE, '..'), ROOT = path.join(HERE, '..', '..', '..');
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const MARKET = { OBS: 'xau', DOM: 'xau', VB: 'xau', BOS: 'xau', NQ2: 'nas', ONQ: 'nas' };

export function goldLists(dir, extra) {
  const m5 = goldLoad(dir, Infinity, extra).filter((b) => b.t >= U(2019, 3)), raw = { OBS: obsTrades(m5), BOS: bosTrades(m5), VB: vbList(m5), DOM: domList(m5) }, out = {};
  for (const [s, L] of Object.entries(raw)) out[s] = L.map((t) => { const w = t.run({}); return { sys: s, mk: 'xau', rule: t.rule, ts: t.ts, exitT: w.exitT, side: t.side, net: netOf(t, w, 1), net2: netOf(t, w, 2) }; }).sort((a, b) => a.ts - b.ts);
  return { lists: out, last: m5.at(-1).t + 300 };
}

async function nasModule() {
  const src = fs.readFileSync(path.join(EDGE, 'nas100-systems-drawdown', 'study.mjs'), 'utf8')
    .replaceAll("'../../../", `'${pathToFileURL(ROOT).href}/`).replaceAll("from '../", `from '${pathToFileURL(EDGE).href}/`) + '\nexport { candH1, cand4, cand7 };\n';
  const f = path.join(os.tmpdir(), `nas-study-${process.pid}.mjs`); fs.writeFileSync(f, src);
  try { return await import(pathToFileURL(f).href); } finally { fs.unlinkSync(f); }
}
export async function nasLists(dir) {
  const N = await nasModule(), m5 = nasLoad(dir), last = m5.at(-1).t + 300, set = {};
  for (const [tf, sec] of [['5m', 300], ['15m', 900], ['30m', 1800], ['1h', 3600]]) { const D = prep(toArrays(tf === '5m' ? m5 : build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = N.COST_REL; set[tf] = D; }
  const find = (D, x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  const out = {};
  for (const [sys, book] of [['NQ2', 'N'], ['ONQ', 'O']]) { const tr = [];
    for (const L of N.RULESET[book]) { const D = set[L.tf], lo = find(D, U(2020));
      const c = L.kind === 'h1' ? N.candH1(D, L.g, lo, D.n) : L.kind === 's4' ? N.cand4(set, L.g, lo, D.n) : N.cand7(set, L.g, lo, D.n);
      tr.push(...N.sequence(D, L, c)); }
    out[sys] = (book === 'O' ? tr.filter(N.liveFilter) : tr).map((x) => ({ sys, mk: 'nas', rule: x.rule, ts: x.ts, exitT: x.exitT, side: x.side, net: x.net, net2: x.net2 })).sort((a, b) => a.ts - b.ts || a.exitT - b.exitT); }
  return { lists: out, last };
}

// the gate: each list against its source study's published baseline (n exact, total within 0.05R)
export function gate(lists) {
  const g = JSON.parse(fs.readFileSync(path.join(EDGE, 'gold-systems-drawdown', 'result.json'), 'utf8')), q = JSON.parse(fs.readFileSync(path.join(EDGE, 'nas100-systems-drawdown', 'result.json'), 'utf8'));
  const P = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] }, out = {};
  const ref = { OBS: g.baseline.OBS, DOM: g.baseline.DOM, VB: g.baseline.VB, BOS: g.baseline.BOS, NQ2: q.books.N.base, ONQ: q.books.O.base };
  for (const [s, L] of Object.entries(lists)) { out[s] = {};
    for (const p of ['D', 'C']) { const T = L.filter((t) => t.ts >= P[p][0] && t.ts < P[p][1]), tot = T.reduce((a, t) => a + t.net, 0);
      out[s][p] = { n: T.length, total: +tot.toFixed(3), refN: ref[s][p].n, refTotal: ref[s][p].total, ok: T.length === ref[s][p].n && Math.abs(tot - ref[s][p].total) <= 0.05 }; } }
  return out;
}
