// nas100-leads-holdout: L8 and L6 (frozen, imported) on 2021-2024 with the engine's simulate4.   node --use-env-proxy run.mjs [cacheDir]
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { RULES } from '../nas100-leads-exec/orders.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
export const IDS = ['L8', 'L6'], COST_REL = 2.7e-5, SWAP_LONG = 0.62;
export const FROM = Date.UTC(2021, 0, 1) / 1000, TO = Date.UTC(2025, 0, 1) / 1000, WARM = Date.UTC(2020, 5, 1) / 1000;
export const rules = () => IDS.map((id) => RULES.find((r) => r.id === id));
async function m5(dir) {
  const f = path.join(dir, 'nas100-5m-2020-2024.json.gz'); if (fs.existsSync(f)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', map = new Map(), span = 4900 * 300;
  for (let a = WARM; a < TO; a += span) { for (let k = 0; k < 4; k++) { try { const r = await fetch(`${BASE}bars?sym=nas100&tf=5m&from=${a}&to=${Math.min(a + span, TO)}`);
    if (r.ok) { for (const x of (await r.json()).bars || []) if (x.time + 300 <= TO) map.set(x.time, { t: x.time, o: x.open, h: x.high, l: x.low, c: x.close }); break; } } catch {} await new Promise((s) => setTimeout(s, 1500 * (k + 1))); } }
  const rows = [...map.values()].sort((p, q) => p.t - q.t); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(rows))); return rows;
}
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, r4 = (x) => x == null ? null : +x.toFixed(4);
export function monthT(tr, key) { const m = new Map(); for (const x of tr) { const k = new Date(x.ts * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x[key]); }
  const v = [...m.values()], n = v.length, mu = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (n - 1)); return n > 2 && sd > 0 ? mu / (sd / Math.sqrt(n)) : null; }
// one-sided p of a t with many months: normal approximation
const pOf = (t) => { const z = t, a = Math.abs(z) / Math.SQRT2, k = 1 / (1 + 0.3275911 * a), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a); return z >= 0 ? (1 - e) / 2 : (1 + e) / 2; };
export function study(rows) {
  const set = {}, D5 = prep(toArrays(rows), 'nas100'); D5.sec = 300; D5.tf = '5m'; set['5m'] = D5;
  const D30 = prep(toArrays(build(rows, 300, 1800)), 'nas100'); D30.sec = 1800; D30.tf = '30m'; set['30m'] = D30;
  let lo = 0; while (lo < D5.n && D5.t[lo] < FROM) lo++;
  const out = [];
  for (const L of rules()) { const one = (k) => { D5.cost = 0; D5.costRel = COST_REL * k; const tr = [];
      simulate4(set, L.g, lo, D5.n, false, (x) => { if (D5.t[x.fi] >= TO) return; const ts = D5.t[x.fi], at = D5.t[x.j] + 300, fin = x.side > 0 ? k * nights(ts, at) * SWAP_LONG / x.dist : 0;
        tr.push({ ts, side: x.side, R: x.R, net: x.R - fin, gross: x.R + COST_REL * k * D5.c[x.i] / x.dist }); }); return tr; };
    const tr = one(1), tr2 = one(2), t = monthT(tr, 'net'), years = {};
    for (const y of [2021, 2022, 2023, 2024]) { const v = tr.filter((x) => new Date(x.ts * 1000).getUTCFullYear() === y); years[y] = { n: v.length, net: r4(mean(v.map((x) => x.net))) }; }
    out.push({ id: L.id, name: L.name, n: tr.length, net: r4(mean(tr.map((x) => x.net))), gross: r4(mean(tr.map((x) => x.gross))), win: r4(tr.filter((x) => x.net > 0).length / tr.length),
      monthT: r4(t), p: r4(pOf(t)), net2x: r4(mean(tr2.map((x) => x.net))), buys: tr.filter((x) => x.side > 0).length, years }); }
  const ord = [...out].sort((a, b) => a.p - b.p); ord.forEach((r, k) => { r.holm = r4(Math.min(1, Math.max(...ord.slice(0, k + 1).map((q, j) => q.p * (ord.length - j))))); });
  for (const r of out) r.pass = r.net > 0 && r.monthT >= 2 && r.holm < 0.05;
  return { candles: { n: rows.length, first: rows[0]?.t, last: rows.at(-1)?.t }, rules: out, verdict: out.every((r) => r.pass) ? 'PASS' : out.some((r) => r.pass) ? 'PARTIAL' : 'FAIL' };
}
if (process.argv[1]?.endsWith('run.mjs')) { const rows = await m5(process.argv[2] || '/tmp/nq-holdout'); const r = study(rows); r.built = '2026-12-01';
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n'); console.log(JSON.stringify(r, null, 1)); }
