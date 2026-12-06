// auto7-results-holdout: the auto-researcher's frozen auto-7 results (leads.json) on 2021-2024 with the engine's simulate7.
// node --use-env-proxy holdout.mjs [cacheDir]   (the method of auto6-leads-holdout: its candle reader and set, obsidian-holdout's
// COSTS, monthT and holm, imported; runRule7 is obsidian-holdout's runRule with simulate7 in place of simulate4)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate7 } from '../auto-researcher/engine.mjs';
import { setFor, heldUp } from '../auto6-leads-holdout/holdout.mjs';
import { holm, monthT, COSTS, FROM, TO } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
export const WARM = Date.UTC(2020, 0, 1) / 1000;
export const LEADS = JSON.parse(fs.readFileSync(new URL('./leads.json', import.meta.url), 'utf8')).leads;
export const familyOf = (L) => [L.g.mk, L.g.tf, L.g.side].join(' ');
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, r4 = (x) => x == null ? null : +x.toFixed(4);
const pOf = (t) => { const a = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * a), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a); return t >= 0 ? (1 - e) / 2 : (1 + e) / 2; };
export function runRule7(set, L) {
  const D = set[L.g.tf], C = COSTS[L.g.mk]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
  const one = (k) => { D.cost = C.fixed ? C.fixed * k : 0; D.costRel = C.rel ? C.rel * k : 0; const tr = [];
    simulate7(set, L.g, lo, D.n, false, (x) => { if (D.t[x.fi] >= TO) return; const ts = D.t[x.fi], at = D.t[x.j] + D.sec, n = nights(ts, at);
      const night = x.side > 0 ? (C.finRelLong ? C.finRelLong * D.o[x.fi] : C.finLong) : C.finShort, cst = C.rel ? C.rel * k * D.c[x.i] : C.fixed * k;
      tr.push({ ts, side: x.side, net: x.R - k * n * night / x.dist, gross: x.R + cst / x.dist }); }); return tr; };
  const tr = one(1), tr2 = one(2), t = monthT(tr, 'net'), years = {};
  for (const y of [2021, 2022, 2023, 2024]) { const v = tr.filter((x) => new Date(x.ts * 1000).getUTCFullYear() === y); years[y] = { n: v.length, net: r4(mean(v.map((x) => x.net))) }; }
  return { n: tr.length, net: r4(mean(tr.map((x) => x.net))), gross: r4(mean(tr.map((x) => x.gross))), win: r4(tr.length ? tr.filter((x) => x.net > 0).length / tr.length : null),
    monthT: r4(t), p: t == null ? null : r4(pOf(t)), net2x: r4(mean(tr2.map((x) => x.net))), buys: tr.filter((x) => x.side > 0).length, years };
}
async function bars(dir, mk, tf, sec) {
  const f = path.join(dir, `${mk}-${tf}-2020-2024.json.gz`); if (fs.existsSync(f)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', map = new Map(), span = 4900 * sec, starts = [];
  for (let a = WARM; a < TO; a += span) starts.push(a);
  const one = async (a) => { for (let k = 0; k < 5; k++) { try { const r = await fetch(`${BASE}bars?sym=${mk}&tf=${tf}&from=${a}&to=${Math.min(a + span, TO)}`);
    if (r.ok) { for (const x of (await r.json()).bars || []) if (x.time + sec <= TO) map.set(x.time, { t: x.time, o: x.open, h: x.high, l: x.low, c: x.close }); return; } } catch {} await new Promise((s) => setTimeout(s, 1500 * (k + 1))); }
    throw new Error(`candles ${mk} ${tf} ${a}`); };
  for (let i = 0; i < starts.length; i += 3) await Promise.all(starts.slice(i, i + 3).map(one));
  const rows = [...map.values()].sort((p, q) => p.t - q.t); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(rows))); return rows;
}
if (process.argv[1]?.endsWith('auto7-results-holdout/holdout.mjs')) { const dir = process.argv[2] || '/tmp/a7-holdout', out = [], candles = {};
  for (const mk of [...new Set(LEADS.map((l) => l.g.mk))]) { const m5 = await bars(dir, mk, '5m', 300);
    candles[mk] = { m5: m5.length, first: m5[0]?.t, last: m5.at(-1)?.t }; const set = setFor(mk, m5, null);
    for (const L of LEADS.filter((l) => l.g.mk === mk)) { const base = { id: L.id, group: L.group, family: familyOf(L), side: L.g.side, found: { n: L.found.all.n, mean: L.found.all.mean, t: L.found.all.t } };
      let r; try { r = set[L.g.tf] && set[L.g.up] ? runRule7(set, L) : { notTested: 'no candles', p: null }; } catch (e) { r = { notTested: 'error: ' + e.message, p: null }; }
      if (!r.notTested && !(r.n > 0)) r = { notTested: 'no trades', p: null, n: 0 };
      out.push({ ...r, ...base, market: mk, tf: L.g.tf }); console.error(L.id, L.group, r.n, r.net, r.monthT); } }
  holm(out); for (const r of out) r.tier = r.notTested ? 'not tested' : r.pass ? 'survives' : heldUp(r) ? 'held up' : 'did not repeat';
  const tested = out.filter((r) => !r.notTested), fam = (tier) => [...new Set(out.filter((r) => r.tier === tier).map((r) => r.family))];
  const res = { built: '2026-12-06', window: '2021-01-01 to 2024-12-31', candles, tested: tested.length, survives: out.filter((r) => r.tier === 'survives').length,
    heldUp: out.filter((r) => r.tier === 'held up').length, didNotRepeat: out.filter((r) => r.tier === 'did not repeat').length, families: { survives: fam('survives'), heldUp: fam('held up') },
    verdict: out.some((r) => r.pass) ? `${out.filter((r) => r.pass).length} of ${tested.length} survive` : `FAIL, 0 of ${tested.length} survive`, rules: out };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(res, null, 1) + '\n'); console.log(res.verdict, 'held up', res.heldUp); }
