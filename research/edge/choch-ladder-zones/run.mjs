// research/edge/choch-ladder-zones/run.mjs - the CHoCH ladder at H1 / H4 EG zones only (PREREGISTRATION.md).
import fs from 'node:fs';
import { bars, rung, monthT } from '../choch-ladder/run.mjs';
import { holm, pFromT } from '../_lib/edgekit.mjs';
const OOS = Date.UTC(2024, 0, 1) / 1000, COST = 0.30;

// EG zones, causal: { side: 'sell'|'buy', lo, hi, known (close time of the completing candle), dead (close time of the far-side close, or Infinity) }
export function egZones(B) {
  const Z = [];
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; const bull = b.c > b.o, bear = b.c < b.o; if (!bull && !bear) continue;
    for (let j = i + 1; j < Math.min(i + 4, B.length); j++) {
      const c = B[j];
      if (bull && c.c < b.l) { Z.push({ side: 'sell', lo: b.l, hi: b.h, known: c.e }); break; }
      if (bear && c.c > b.h) { Z.push({ side: 'buy', lo: b.l, hi: b.h, known: c.e }); break; }
      if ((bull && c.c > c.o) || (bear && c.c < c.o)) break;
    }
  }
  let k = 0;
  for (const z of Z) {
    z.dead = Infinity;
    while (k < B.length && B[k].e <= z.known) k++;
    for (let j = k; j < B.length; j++) if (z.side === 'sell' ? B[j].c > z.hi : B[j].c < z.lo) { z.dead = B[j].e; break; }
  }
  return Z;
}

export function atZone(Z, d, headBar, chochT) {
  const side = d === -1 ? 'sell' : 'buy';
  return Z.some((z) => z.side === side && z.known <= headBar.e && z.dead > chochT &&
    (d === -1 ? headBar.h >= z.lo && headBar.l <= z.hi : headBar.l <= z.hi && headBar.h >= z.lo));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const D = bars(); const Z = [...egZones(D.h1), ...egZones(D.h4)];
  const tests = [['Z1 M5->M15', D.m5, D.m15], ['Z2 M15->H1', D.m15, D.h1], ['Z3 H1->H4', D.h1, D.h4]];
  const out = {}; const ps = [];
  for (const [name, X, U] of tests) {
    const keep = (e, d, XX) => atZone(Z, d, XX[e.head], XX[e.j].e);
    const all = rung(X, U, D.m5, COST, keep), all2 = rung(X, U, D.m5, COST * 2, keep);
    const is = all.filter((x) => x.t < OOS), oos = all.filter((x) => x.t >= OOS), oos2 = all2.filter((x) => x.t >= OOS);
    const mean = (t, f = (x) => x.net) => (t.length ? t.reduce((a, x) => a + f(x), 0) / t.length : null);
    const mt = monthT(oos); const p = mt.t > 0 ? pFromT(mt.t, mt.n - 1) : 1; ps.push(p);
    const by = (w) => oos.filter((x) => x.why === w).length;
    out[name] = { is: { n: is.length, mean: mean(is), gross: mean(is, (x) => x.R) },
      oos: { n: oos.length, mean: mean(oos), gross: mean(oos, (x) => x.R), win: oos.length ? oos.filter((x) => x.net > 0).length / oos.length : null,
        monthT: mt.t, months: mt.n, x2: mean(oos2), exits: { target: by('target'), stop: by('stop'), choch: by('choch') } }, p };
  }
  const H = holm(ps); Object.keys(out).forEach((k, i) => { const o = out[k]; o.holm = H[i];
    o.pass = o.oos.n >= 100 && o.oos.mean > 0 && o.oos.monthT >= 2 && o.holm < 0.05 && o.is.mean > 0 && o.oos.x2 > 0; });
  const res = { built: new Date().toISOString().slice(0, 10), verdict: Object.values(out).some((o) => o.pass) ? 'PASS' : 'FAIL', tests: out };
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
}
