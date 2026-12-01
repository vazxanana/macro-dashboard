// obsidian-holdout: every rule of the Obsidian desk (frozen, imported) on 2021-2024 with the engine's simulate4.
// node --use-env-proxy run.mjs [cacheDir]   (the method of nas100-leads-holdout)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { RULES as EG15 } from '../nas100-eg15-exec/orders.mjs';
import { RULES as A6 } from '../nas100-auto6-exec/orders.mjs';
import { RULES as M1 } from '../nas100-1m-exec/orders.mjs';
import { RULES as GA6 } from '../gold-auto6-exec/orders.mjs';
import { RULE as G3 } from '../gold-eg-limit-exec/orders.mjs';
import { RULES as UJ } from '../usdjpy-auto6-exec/orders.mjs';
import { RULES as UC } from '../usdcad-auto6-exec/orders.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { FIN } from '../../../council/fills.mjs';
export const IDS = ['f1', 'f2', 'q1', 'q2', 'q3', 'n2', 'g1', 'g2', 'g3', 'j1', 'j2', 'c1', 'c2'];
export const FROM = Date.UTC(2021, 0, 1) / 1000, TO = Date.UTC(2025, 0, 1) / 1000, WARM = Date.UTC(2020, 5, 1) / 1000;
// round-trip cost (fixed price units, or rel = share of price) and financing a night (price units, or a share of price for gold)
export const COSTS = { nas100: { rel: 2.7e-5, finLong: 0.62, finShort: 0 }, xau: { fixed: 0.30, finRelLong: FIN.xau.long, finShort: 0 },
  usdjpy: { fixed: 0.008, finLong: 0.005, finShort: 0.005 }, usdcad: { fixed: 0.00007, finLong: 0.00005, finShort: 0.00005 } };
export const rules = () => IDS.map((id) => [...EG15, ...A6, ...M1, ...GA6, G3, ...UJ, ...UC].find((r) => r.id === id));
async function bars(dir, mk, tf, sec) {
  const f = path.join(dir, `${mk}-${tf}-2020-2024.json.gz`); if (fs.existsSync(f)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
  const BASE = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/', map = new Map(), span = 4900 * sec;
  for (let a = WARM; a < TO; a += span) { for (let k = 0; k < 4; k++) { try { const r = await fetch(`${BASE}bars?sym=${mk}&tf=${tf}&from=${a}&to=${Math.min(a + span, TO)}`);
    if (r.ok) { for (const x of (await r.json()).bars || []) if (x.time + sec <= TO) map.set(x.time, { t: x.time, o: x.open, h: x.high, l: x.low, c: x.close }); break; } } catch {} await new Promise((s) => setTimeout(s, 1500 * (k + 1))); } }
  const rows = [...map.values()].sort((p, q) => p.t - q.t); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(rows))); return rows;
}
const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null, r4 = (x) => x == null ? null : +x.toFixed(4);
export function monthT(tr, key) { const m = new Map(); for (const x of tr) { const k = new Date(x.ts * 1000).toISOString().slice(0, 7); m.set(k, (m.get(k) || 0) + x[key]); }
  const v = [...m.values()], n = v.length, mu = mean(v), sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (n - 1)); return n > 2 && sd > 0 ? mu / (sd / Math.sqrt(n)) : null; }
const pOf = (t) => { const z = t, a = Math.abs(z) / Math.SQRT2, k = 1 / (1 + 0.3275911 * a), e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a); return z >= 0 ? (1 - e) / 2 : (1 + e) / 2; };
export function setOf(mk, m5, m1) {
  const set = {}, add = (tf, rows, sec) => { const D = prep(toArrays(rows), mk); D.sec = sec; D.tf = tf; set[tf] = D; };
  add('5m', m5, 300); for (const [tf, sec] of [['15m', 900], ['30m', 1800], ['1h', 3600]]) add(tf, build(m5, 300, sec), sec);
  if (m1) add('1m', m1, 60); return set;
}
export function runRule(set, L) {
  const D = set[L.g.tf], C = COSTS[L.g.mk]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
  const one = (k) => { D.cost = C.fixed ? C.fixed * k : 0; D.costRel = C.rel ? C.rel * k : 0; const tr = [];
    simulate4(set, L.g, lo, D.n, false, (x) => { if (D.t[x.fi] >= TO) return; const ts = D.t[x.fi], at = D.t[x.j] + D.sec, n = nights(ts, at);
      const night = x.side > 0 ? (C.finRelLong ? C.finRelLong * D.o[x.fi] : C.finLong) : C.finShort, cst = C.rel ? C.rel * k * D.c[x.i] : C.fixed * k;
      tr.push({ ts, side: x.side, net: x.R - k * n * night / x.dist, gross: x.R + cst / x.dist }); }); return tr; };
  const tr = one(1), tr2 = one(2), t = monthT(tr, 'net'), years = {};
  for (const y of [2021, 2022, 2023, 2024]) { const v = tr.filter((x) => new Date(x.ts * 1000).getUTCFullYear() === y); years[y] = { n: v.length, net: r4(mean(v.map((x) => x.net))) }; }
  return { id: L.id, market: L.g.mk, tf: L.g.tf, name: L.name, n: tr.length, net: r4(mean(tr.map((x) => x.net))), gross: r4(mean(tr.map((x) => x.gross))),
    win: r4(tr.filter((x) => x.net > 0).length / tr.length), monthT: r4(t), p: r4(pOf(t)), net2x: r4(mean(tr2.map((x) => x.net))), buys: tr.filter((x) => x.side > 0).length, years };
}
export function holm(out) { const ord = out.filter((r) => r.p != null).sort((a, b) => a.p - b.p);
  ord.forEach((r, k) => { r.holm = r4(Math.min(1, Math.max(...ord.slice(0, k + 1).map((q, j) => q.p * (ord.length - j))))); });
  for (const r of out) r.pass = r.p != null && r.net > 0 && r.monthT >= 2 && r.holm < 0.05; return out; }
if (process.argv[1]?.endsWith('run.mjs')) { const dir = process.argv[2] || '/tmp/obs-holdout', out = [], candles = {};
  for (const mk of ['nas100', 'xau', 'usdjpy', 'usdcad']) { const m5 = await bars(dir, mk, '5m', 300), m1 = mk === 'nas100' ? await bars(dir, mk, '1m', 60) : null;
    candles[mk] = { m5: m5.length, m1: m1?.length ?? null, first: m5[0]?.t, last: m5.at(-1)?.t }; const set = setOf(mk, m5, m1 && m1.length > 100000 ? m1 : null);
    for (const L of rules().filter((r) => r.g.mk === mk)) out.push(set[L.g.tf] ? runRule(set, L) : { id: L.id, market: mk, tf: L.g.tf, name: L.name, notTested: 'no candles', p: null });
    console.error(mk, 'done'); }
  holm(out); const tested = out.filter((r) => !r.notTested), passN = tested.filter((r) => r.pass).length;
  const r = { built: '2026-12-01', candles, rules: out, passed: passN, tested: tested.length, verdict: passN === tested.length ? 'PASS' : passN ? 'PARTIAL' : 'FAIL' };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n'); console.log(JSON.stringify(r.rules.map((x) => [x.id, x.n, x.net, x.monthT, x.holm, x.pass]))); }
