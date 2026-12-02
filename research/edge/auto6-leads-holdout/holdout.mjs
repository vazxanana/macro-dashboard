// auto6-leads-holdout: the auto-researcher's 82 frozen leads (leads.json) on 2021-2024 with the engine's simulate4.
// node --use-env-proxy holdout.mjs [cacheDir]  (not named run.mjs: the imported obsidian runner starts itself for any run.mjs)   (the method of obsidian-holdout: its runRule, COSTS shape, monthT and holm, imported)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build, prep, toArrays, setOf as engineSet } from '../auto-researcher/engine.mjs';
import { runRule, holm, COSTS, FROM, TO } from '../obsidian-holdout/run.mjs';
export const WARM = Date.UTC(2020, 0, 1) / 1000;
COSTS.usdchf = { fixed: 0.00007, finLong: 0.00005, finShort: 0.00005 };   // assumed (the toolkit's cost, 0.5 pip a night)
export const LEADS = JSON.parse(fs.readFileSync(new URL('./leads.json', import.meta.url), 'utf8')).leads;
export const familyOf = (L) => [L.g.mk, L.g.tf, L.g.trig.map((t) => t.kind).sort().join('+')].join(' ');
// held up (second tier): positive after costs, month t >= 1, 3 of 4 years positive, positive at twice the costs, 100+ trades
export const heldUp = (r) => !r.notTested && r.n >= 100 && r.net > 0 && r.monthT >= 1 && r.net2x > 0 && Object.values(r.years).filter((y) => y.n && y.net > 0).length >= 3;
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
// the engine's own set: M15 from M5, setOf (15m, 30m, 1h, 4h, 1d), W1 from M15, then M5 and M1 as read
export function setFor(mk, m5, m1) {
  const m15 = build(m5, 300, 900), set = engineSet(m15, mk), add = (tf, rows, sec) => { const D = prep(toArrays(rows), mk); D.sec = sec; D.tf = tf; set[tf] = D; };
  add('1w', build(m15, 900, 604800), 604800); add('5m', m5, 300); if (m1) add('1m', m1, 60); return set;
}
if (process.argv[1]?.endsWith('auto6-leads-holdout/holdout.mjs')) { const dir = process.argv[2] || '/tmp/a6-holdout', out = [], candles = {};
  for (const mk of [...new Set(LEADS.map((l) => l.g.mk))]) { const m5 = await bars(dir, mk, '5m', 300), m1 = LEADS.some((l) => l.g.mk === mk && l.g.tf === '1m') ? await bars(dir, mk, '1m', 60) : null;
    candles[mk] = { m5: m5.length, m1: m1?.length ?? null, first: m5[0]?.t, last: m5.at(-1)?.t }; const set = setFor(mk, m5, m1 && m1.length > 100000 ? m1 : null);
    for (const L of LEADS.filter((l) => l.g.mk === mk)) { const base = { id: L.id, group: L.group, family: familyOf(L), side: L.g.side, found: { n: L.found.all.n, mean: L.found.all.mean, t: L.found.all.t } };
      let r; try { r = set[L.g.tf] ? runRule(set, L) : { notTested: 'no candles', p: null }; } catch (e) { r = { notTested: 'error: ' + e.message, p: null }; }
      if (!r.notTested && !(r.n > 0)) r = { notTested: 'no trades', p: null, n: 0 };
      out.push({ ...r, ...base, market: mk, tf: L.g.tf }); console.error(L.id, L.group, r.n, r.net, r.monthT); } }
  holm(out); for (const r of out) r.tier = r.notTested ? 'not tested' : r.pass ? 'survives' : heldUp(r) ? 'held up' : 'did not repeat';
  const tested = out.filter((r) => !r.notTested), fam = (tier) => [...new Set(out.filter((r) => r.tier === tier).map((r) => r.family))];
  const res = { built: '2026-12-02', window: '2021-01-01 to 2024-12-31', candles, tested: tested.length, survives: out.filter((r) => r.tier === 'survives').length, heldUp: out.filter((r) => r.tier === 'held up').length,
    didNotRepeat: out.filter((r) => r.tier === 'did not repeat').length, families: { survives: fam('survives'), heldUp: fam('held up') }, verdict: out.some((r) => r.pass) ? `${out.filter((r) => r.pass).length} of ${tested.length} survive` : `FAIL, 0 of ${tested.length} survive`, rules: out };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(res, null, 1) + '\n'); console.log(res.verdict, 'held up', res.heldUp); }
