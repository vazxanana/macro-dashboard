// Edge research · nas100-ef30-exec: the auto-6 lead nas100|30m|ef12 (L11) at the demo broker's own bid / ask ticks
// (PREREGISTRATION.md). Paper research only. The method and functions of nas100-leads-exec, imported unchanged; tags ne30-*.
//   node run.mjs orders              -> orders.json, marks-entry-<k>.json (pass 1 inputs)
//   node run.mjs queries <probe dir> -> fills-<k>.json (pass 2 inputs, only after the entry quotes are in)
//   node run.mjs dead <probe dir>    -> marks-dead-<k>.json (pass 3: orders with neither stop nor target on the ticks)
//   node run.mjs report <probe dir> [commit] [obsidian desk.json] -> result.json + RESULT.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
import { build, RULES, FROM, TO } from './orders.mjs';
import { SYM, MAX_FILLS, MAX_MARKS, entryOf, queriesOf, tickOrder, stats, verdictOf, holm, pOf, readProbe, monthT, overBreak } from '../nas100-leads-exec/run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ORD = path.join(HERE, 'orders.json'), WARM = '2024-12-01';
export const ENTRY = 'ne30-entry', FILLS = 'ne30-fills', DEAD = 'ne30-dead', Y = Date.UTC(2026, 0, 1) / 1000;
const r4 = (v) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);
const sig = (v) => (v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3));
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
// the fills probe is read under this study's tag: tickOrder / readProbe take the maps, so only the file prefix differs
const probe = (dir, tag) => readProbe(dir, tag);
// 2026 alone (the owner's yardstick), reported beside the verdict: n, net R a trade, total, worst drawdown in R, month t
export function year26(rows) {
  const v = rows.filter((x) => x.ts >= Y && x.b.R != null).sort((a, b) => a.ts - b.ts); let run = 0, top = 0, dd = 0;
  for (const x of v) { run += x.b.net; top = Math.max(top, run); dd = Math.max(dd, top - run); }
  const mt = monthT(v.map((x) => ({ ts: x.ts, v: x.b.net })));
  return { n: v.length, net: r4(v.length ? run / v.length : NaN), total: r4(run), worstDD: r4(dd), monthT: r4(mt.t), months: mt.months,
    mid: r4(v.length ? v.reduce((a, x) => a + x.midR, 0) / v.length : NaN) };
}
// each 2026 calendar month's net R, and how many lost (the owner's bar: no losing month, the lowest drawdown)
export function months26(rows) { const m = {}; for (const x of rows) if (x.ts >= Y && x.b.R != null) { const k = new Date(x.ts * 1000).toISOString().slice(0, 7); m[k] = (m[k] || 0) + x.b.net; }
  const by = Object.fromEntries(Object.entries(m).sort().map(([k, v]) => [k, r4(v)])); return { by, losing: Object.values(by).filter((v) => v < 0).length, worst: Object.values(by).length ? Math.min(...Object.values(by)) : null }; }
// how many resolved 2026 trades were open at the same time as a Nasdaq trade of the Obsidian desk (its stored records)
export const LIVE_NAS = ['obsidian-f1', 'obsidian-q3'];   // the Nasdaq rules of the live set of 1 Dec 2026
export function overlap26(rows, recs, now) { const v = rows.filter((x) => x.ts >= Y && x.b.R != null), hit = (kinds) => v.filter((x) => recs.some((r) => (!kinds || kinds.includes(r.kind)) && r.t < x.b.at && (r.endT || now) > x.ts)).length;
  return { n: v.length, anyDeskRule: hit(null), liveRules: hit(LIVE_NAS), kinds: LIVE_NAS }; }
function resultMd(o) {
  const L = ['# The Nasdaq M30 failed-zone lead (L11) at the broker\'s own bid / ask ticks (result)', '', `**Verdict: ${o.verdict}**`, '',
    `Run ${o.built} as pre-registered (\`PREREGISTRATION.md\`, committed and pushed alone first). Paper research only: nothing live`,
    'changed, no rule is proposed. The rule was picked on these same years.', '',
    '## What was run', '',
    `Every order of each rule, ${o.window[0]} to ${o.window[1]}, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the`,
    'closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited).', '',
    '| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  for (const r of o.rules) { const p = r.stats; L.push(`| ${r.id} ${r.name} | ${p.orders} | ${p.entryUnresolved} | ${p.exitUnresolved} | ${p.net.n} | ${p.win == null ? 'n/a' : (p.win * 100).toFixed(1) + ' %'} | ${sig(p.mid.mean)} | ${sig(p.tick.mean)} | ${p.financingR} | ${sig(p.net.mean)} (${p.net.monthT ?? 'n/a'}) | ${r.holm == null ? 'n/a' : r.holm.toFixed(4)} | ${r.verdict} |`); }
  L.push('', '## 2026 alone (reported, no verdict)', '', '| Rule | n | Net R a trade | Total | Worst drawdown | Month t | Mid R a trade |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const r of o.rules) { const y = r.y2026; L.push(`| ${r.id} | ${y.n} | ${sig(y.net)} | ${sig(y.total)}R | ${y.worstDD}R | ${y.monthT ?? 'n/a'} | ${sig(y.mid)} |`); }
  for (const r of o.rules) if (r.months) { L.push('', `### ${r.id}: 2026 month by month, net R (reported, no verdict)`, '', '| ' + Object.keys(r.months.by).map((k) => k.slice(5)).join(' | ') + ' |', '|' + Object.keys(r.months.by).map(() => '---:').join('|') + '|', '| ' + Object.values(r.months.by).map((v) => sig(v)).join(' | ') + ' |', '', `Losing months: ${r.months.losing} of ${Object.keys(r.months.by).length}; weakest month ${sig(r.months.worst)}R.`);
    if (r.overlap) L.push('', `Of its ${r.overlap.n} resolved 2026 trades, ${r.overlap.anyDeskRule} were open at the same time as a Nasdaq trade of any Obsidian rule on the desk's records, and ${r.overlap.liveRules} at the same time as one of the live Nasdaq rules (${r.overlap.kinds.map((k) => k.replace('obsidian-', '')).join(', ')}).`); }
  L.push('', '## Detail by rule', '');
  for (const r of o.rules) { const p = r.stats; L.push(`### ${r.id} ${r.name}`, '', `Tick minus mid ${sig(p.tickMinusMid.mean)}R a trade (month t ${p.tickMinusMid.monthT ?? 'n/a'}); entry spread in R: median ${p.entrySpreadR.median}, 90th percentile ${p.entrySpreadR.p90}; ${p.nights} nights held on average. Unresolved: ${JSON.stringify(p.unresolvedWhy)}.`, '', '| | n | Tick R | Net R | Mid R |', '|---|---:|---:|---:|---:|');
    for (const grp of [p.exits, p.byBreak, p.byYear, p.bySide]) for (const [k, v] of Object.entries(grp)) L.push(`| ${k} | ${v.n} | ${sig(v.tick)} | ${sig(v.net)} | ${sig(v.mid)} |`); L.push(''); }
  L.push('## What it means', '', ...o.meaning, '');
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [mode, dir, commit, deskFile] = process.argv.slice(2);
  if (mode === 'orders') {
    const b = await build(), all = b.all; fs.writeFileSync(ORD, JSON.stringify(all));
    const ts = [...new Set(all.map((o) => o.ts))].sort((a, b) => a - b), files = chunks(ts, MAX_MARKS);
    files.forEach((c, k) => fs.writeFileSync(path.join(HERE, `marks-entry-${k + 1}.json`), JSON.stringify({ [SYM]: c })));
    console.log(JSON.stringify({ orders: all.length, gate: b.gate, entryFiles: files.length }));
  } else if (mode === 'queries') {
    const O = JSON.parse(fs.readFileSync(ORD, 'utf8')), { M } = probe(dir, ENTRY), M5 = K.load('nas100', '5m', { from: WARM });
    const files = [[]]; let none = 0, nq = 0, p = 0;
    for (const o of [...O].sort((a, b) => a.ts - b.ts)) { const e = entryOf(o, M); if (!e) { none++; o.ns = 0; o.nt = 0; continue; }
      while (p < M5.length && M5[p].t + 300 <= o.ts) p++;
      const r = queriesOf(o, e.A, M5, p, e.b0); o.ns = r.ns; o.nt = r.nt; nq += r.q.length;
      if (files[files.length - 1].length + r.q.length > MAX_FILLS) files.push([]); files[files.length - 1].push(...r.q); }
    fs.writeFileSync(ORD, JSON.stringify(O));
    const dead = [...new Set(O.filter((o) => entryOf(o, M)).map((o) => o.deadEnd))].sort((a, b) => a - b);
    const batches = files.map((q, k) => { fs.writeFileSync(path.join(HERE, `fills-${k + 1}.json`), JSON.stringify({ ...(k === 0 ? { [SYM]: dead } : {}), fills: { [SYM]: q } })); return { file: `fills-${k + 1}.json`, tag: `${FILLS}-${k + 1}`, n: q.length, marks: k === 0 ? dead.length : 0 }; });
    console.log(JSON.stringify({ noEntryQuote: none, queries: nq, batches }));
  } else if (mode === 'dead') {
    const O = JSON.parse(fs.readFileSync(ORD, 'utf8')), e = probe(dir, ENTRY), f = probe(dir, FILLS);
    const ts = [...new Set(O.filter((o) => tickOrder(o, f.F, e.M, f.M).needDead).map((o) => o.deadEnd))].sort((a, b) => a - b), files = chunks(ts, MAX_MARKS);
    files.forEach((c, k) => fs.writeFileSync(path.join(HERE, `marks-dead-${k + 1}.json`), JSON.stringify({ [SYM]: c })));
    console.log(JSON.stringify({ deadMarks: ts.length, files: files.length }));
  } else if (mode === 'report') {
    const O = JSON.parse(fs.readFileSync(ORD, 'utf8')), e = probe(dir, ENTRY), d = probe(dir, DEAD), f = probe(dir, FILLS);
    for (const [k, v] of f.M) if (!d.M.has(k)) d.M.set(k, v);
    const rules = RULES.map((L) => { const rows = O.filter((o) => o.lead === L.id).map((o) => ({ ts: o.ts, side: o.side, b: tickOrder(o, f.F, e.M, d.M), midR: o.midR })); const desk = deskFile && fs.existsSync(deskFile) ? JSON.parse(fs.readFileSync(deskFile, 'utf8')) : null, recs = desk ? desk.records.filter((r) => r.market === 'nas100' && r.kind !== 'obsidian-' + L.id.toLowerCase()) : null;
      return { id: L.id, name: L.name, stats: stats(rows), y2026: year26(rows), months: months26(rows), ...(recs ? { overlap: overlap26(rows, recs, TO) } : {}) }; });
    const hp = holm(rules.map((r) => pOf(r.stats.net.monthT))); rules.forEach((r, i) => { r.holm = r4(hp[i]); r.verdict = verdictOf(r.stats, hp[i]); });
    const pass = rules.filter((r) => r.verdict === 'PASS'), prim = rules[RULES.findIndex((L) => L.primary)];
    const out = { study: 'nas100-ef30-exec', built: new Date().toISOString().slice(0, 10), commit: commit || null, window: [new Date(FROM * 1000).toISOString().slice(0, 10), new Date(TO * 1000).toISOString().slice(0, 10)], probes: [...e.files, ...d.files, ...f.files], rules };
    out.verdict = `${prim.verdict} on the primary rule (${prim.id}); ${pass.length} of ${rules.length} pass${pass.length ? ' (' + pass.map((r) => r.id).join(', ') + ')' : ''}. At the broker's own NAS100 bid and ask, after financing: ${rules.map((r) => `${r.id} ${sig(r.stats.net.mean)}R (n ${r.stats.net.n}, month t ${r.stats.net.monthT}; mid ${sig(r.stats.mid.mean)}R)`).join('; ')}.`;
    out.meaning = fs.existsSync(path.join(HERE, 'MEANING.md')) ? fs.readFileSync(path.join(HERE, 'MEANING.md'), 'utf8').trim().split('\n') : ['(to be written)'];
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(out, null, 1)); fs.writeFileSync(path.join(HERE, 'RESULT.md'), resultMd(out)); console.log(out.verdict);
  } else console.log('usage: run.mjs orders | queries <probe dir> | dead <probe dir> | report <probe dir> [commit]');
}
export { overBreak };
