// obsidian-gold-early: three leads from 2021-2024 (L1 the M5 has turned, L2 a chased entry, L3 the room-chase check on sells) on
// Obsidian's gold rules, 2010-2019. PREREGISTRATION.md (committed alone first) says what passes.
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/obsidian-gold-early/study.mjs <research candle cache dir, with xau/5m-<year>.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4 } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS, holm } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { checker as chochCheck } from '../obsidian-choch-location/study.mjs';
import { checker as roomCheck, twoProp } from '../obsidian-room-chase/study.mjs';

export const FROM = Date.UTC(2010, 0, 1) / 1000, TO = Date.UTC(2020, 0, 1) / 1000, MID = Date.UTC(2015, 0, 1) / 1000;
export const pOne = (t) => { const x = t / Math.SQRT2, a = Math.abs(x), k = 1 / (1 + 0.3275911 * a);   // P(Z > t)
  const e = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a);
  return x >= 0 ? (1 - e) / 2 : (1 + e) / 2; };

function obsidian(m5, k) {   // g1, g2, g3 on the holdout harness, fills FROM to TO
  const set = setOf('xau', m5, null), C = COSTS.xau, out = [];
  for (const L of rules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) { const D = set[L.g.tf]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
    D.cost = C.fixed * k; D.costRel = 0;
    simulate4(set, L.g, lo, D.n, false, (x) => { const ts = D.t[x.fi]; if (ts >= TO) return; const at = D.t[x.j] + D.sec, nn = nights(ts, at);
      const night = x.side > 0 ? C.finRelLong * D.o[x.fi] : C.finShort;
      out.push({ id: L.id, ts, side: x.side, fill: x.fill, dist: x.dist, net: x.R - k * nn * night / x.dist }); }); }
  return out;
}

// leads: name -> { pick: trades the lead applies to, skip: trade => true when SKIPPED }
export const LEADS = {
  L1: { pick: () => true, skip: (t) => !t.choch },
  L2: { pick: () => true, skip: (t) => t.C },
  L3: { pick: (t) => t.side < 0, skip: (t) => t.skip },
};

export function judge(B, B2) {
  const nets = (L) => L.map((t) => t.net), half = (L) => [L.filter((t) => t.ts < MID), L.filter((t) => t.ts >= MID)];
  const out = Object.entries(LEADS).map(([id, { pick, skip }]) => { const P = B.filter(pick), K = P.filter((t) => !skip(t)), X = P.filter(skip);
    const w = welch(nets(K), nets(X)), halves = half(P).map((H) => ({ kept: summary(H.filter((t) => !skip(t))), skipped: summary(H.filter(skip)) }));
    const P2 = B2.filter(pick);
    return { id, kept: summary(K), skipped: summary(X), welchT: +w.toFixed(3), p: K.length >= 30 && X.length >= 30 ? pOne(w) : null,
      winZ: +twoProp(nets(K), nets(X)).toFixed(3), halves, B: halves.every((h) => h.kept.net > h.skipped.net), C: summary(X).net < 0,
      perRule: ['g1', 'g2', 'g3'].map((r) => ({ id: r, kept: summary(K.filter((t) => t.id === r)), skipped: summary(X.filter((t) => t.id === r)) })),
      twiceCosts: { kept: summary(P2.filter((t) => !skip(t))), skipped: summary(P2.filter(skip)) } }; });
  holm(out);
  for (const r of out) { r.A = r.p != null && r.holm < 0.05; r.verdict = r.A && r.B && r.C ? 'PASS' : 'FAIL'; delete r.pass; r.p = r.p == null ? null : +r.p.toFixed(5); }
  return out;
}

if (process.argv[1]?.endsWith('obsidian-gold-early/study.mjs')) {
  const dir = process.argv[2], m5 = [];
  for (let y = 2009; y <= 2020; y++) for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'xau', `5m-${y}.json.gz`))))) m5.push({ t, o, h, l, c });
  m5.sort((a, b) => a.t - b.t); const ch = chochCheck(m5), rc = roomCheck(m5);
  const tag = (L) => L.map((t) => ({ ...t, choch: ch(t.ts, t.side).choch, ...rc(t.ts, t.side, t.fill, t.dist) }));
  const B = tag(obsidian(m5, 1)), B2 = tag(obsidian(m5, 2)), leads = judge(B, B2);
  const years = []; for (let y = 2010; y <= 2019; y++) { const a = Date.UTC(y, 0, 1) / 1000, b = Date.UTC(y + 1, 0, 1) / 1000; years.push({ y, ...summary(B.filter((t) => t.ts >= a && t.ts < b)) }); }
  const r = { built: '2026-12-05', candles: m5.length, tested: '2010-2019', rulesAlone: { all: summary(B), perRule: ['g1', 'g2', 'g3'].map((id) => ({ id, ...summary(B.filter((t) => t.id === id)) })), twiceCosts: summary(B2), years },
    leads, passed: leads.filter((l) => l.verdict === 'PASS').map((l) => l.id) };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ rulesAlone: r.rulesAlone.all, leads: leads.map((l) => ({ id: l.id, kept: l.kept, skipped: l.skipped, t: l.welchT, holm: l.holm, z: l.winZ, B: l.B, C: l.C, v: l.verdict })) }, null, 1));
}
