// public / admin mode (see CLAUDE.md): PUB hides every rule, system name and note; the head script sets the mode
const PUB = document.documentElement.dataset.mode !== 'admin';
const VIEWER = document.documentElement.dataset.role === 'viewer';   // Orlando (6 Nov): read-only, setups + calendar + active trades only
// @ms-engine:start (copied into X Charts at build: scripts/charts-pro-page.mjs; keep it pure, no DOM, no page globals)
// ═══ MOSHA STRUCTURE ENGINE (pure functions, no DOM) ═══
// Closed candles only (12 Nov 2026, owner: "price must close below, if it doesn't close it is not a BO"): how many of `bars`
// have closed by `now` (unix seconds). `shift` = what was added to the feed's times for display (the panes add TZ). The forming
// candle is left out of every structure reading, so a wick or a not-yet-closed body through a level never draws a BO, a ChoCh,
// a VR or a moved extreme; it counts once that candle has closed beyond the level.
function msClosedN(bars, sec, now, shift = 0) { let k = (bars || []).length; while (k > 0 && bars[k - 1].time - shift + sec > now) k--; return k; }
// internal structure (iBO), display only (12 Nov 2026, owner's marked chart): on the same swings the chart labels
// HH / HL / LH / LL (N candles a side, confirmed N candles later), every close beyond the last swing high or low that is not
// broken yet is an internal break: every one an iBO with its direction (structure = it went against the previous internal break).
// Closed candles only (closedN); a swing is used only once it is confirmed, and each swing is broken once.
const MS_IPIV = 6;
// Fresh entry zones (12 Nov 2026, owner: "after iBOs and BO mark zone for entry, barrier / EG unmitigated, fresh supply or demand
// OB"): for every break (major BO and iBO), the order block it came from = the last candle against the break at or before the
// leg's origin (the lowest low before a break up: the last red candle there; the highest high before a break down: the last green
// one; else the origin candle), drawn wick to wick and out to the origin's extreme (the EG / barrier zone). It is FRESH while no closed candle after the break has traded back into it; the first touch
// mitigates it and it is no longer drawn. A close through its far side breaks it. Display only, not a tested rule.
// breaks: [{ dir, fromIdx, breakIdx, kind }]; returns zones oldest first: { dir, lo, hi, i, breakIdx, kind, fresh, touchIdx, brokenIdx }
function msZones(bars, breaks, closedN) {
  const n = Math.min(closedN == null ? bars.length : closedN, bars.length), out = [], seen = new Set();
  for (const e of breaks || []) {
    if (!(e.breakIdx < n) || !(e.fromIdx >= 0) || e.fromIdx >= e.breakIdx) continue;
    const up = e.dir > 0; let oi = e.fromIdx;
    for (let j = e.fromIdx; j < e.breakIdx; j++) if (up ? bars[j].low < bars[oi].low : bars[j].high > bars[oi].high) oi = j;
    let zi = oi; for (let j = oi; j >= e.fromIdx; j--) { const b = bars[j]; if (up ? b.close < b.open : b.close > b.open) { zi = j; break; } }
    if (seen.has(zi)) continue; seen.add(zi);
    const z = { dir: e.dir, lo: Math.min(bars[zi].low, up ? bars[oi].low : Infinity), hi: Math.max(bars[zi].high, up ? -Infinity : bars[oi].high), i: zi, breakIdx: e.breakIdx, kind: e.kind || 'bo', fresh: true, touchIdx: null, brokenIdx: null };
    for (let k = e.breakIdx + 1; k < n; k++) { const b = bars[k];
      if (z.touchIdx == null && (up ? b.low <= z.hi : b.high >= z.lo)) { z.touchIdx = k; z.fresh = false; }
      if (up ? b.close < z.lo : b.close > z.hi) { z.brokenIdx = k; z.fresh = false; break; } }
    out.push(z);
  }
  return out;
}
function msInternal(bars, closedN, N = MS_IPIV) {
  const n = Math.min(closedN, bars.length), H = bars.map((b) => b.high), L = bars.map((b) => b.low), C = bars.map((b) => b.close), out = [];
  const piv = (j, hi) => { for (let k = 1; k <= N; k++) { if (j - k < 0 || j + k >= n) return false; if (hi ? (H[j - k] > H[j] || H[j + k] >= H[j]) : (L[j - k] < L[j] || L[j + k] <= L[j])) return false; } return true; };
  // 14 Nov 2026 (the owner's marked M15 chart, "many wrong markups"): (1) with the move, the level to break is the EXTREME of
  // the move (in a fall the lowest swing low since the last break, never a newer higher low); (2) a break sets the level on the
  // other side at once: the lowest low (highest high) between the broken swing and the break, the low the leg came from, even
  // when the candle before it had a lower wick; a later swing the other way still replaces it.
  const ext = (a, b, hi) => { let k = a; for (let j = a; j <= b; j++) if (hi ? H[j] > H[k] : L[j] < L[k]) k = j; return { i: k, p: hi ? H[k] : L[k] }; };
  let sh = null, sl = null, trend = 0;
  for (let i = 0; i < n; i++) {
    const j = i - N; if (j >= 0) {
      if (piv(j, true) && !(trend > 0 && sh && sh.p >= H[j])) sh = { i: j, p: H[j] };
      if (piv(j, false) && !(trend < 0 && sl && sl.p <= L[j])) sl = { i: j, p: L[j] }; }
    if (sh && C[i] > sh.p) { out.push({ dir: 1, level: sh.p, fromIdx: sh.i, breakIdx: i, structure: trend < 0 }); trend = 1; sl = ext(sh.i + 1, i, false); sh = null; }
    if (sl && C[i] < sl.p) { out.push({ dir: -1, level: sl.p, fromIdx: sl.i, breakIdx: i, structure: trend > 0 }); trend = -1; sh = ext(sl.i + 1, i, true); sl = null; }
  }
  return out;
}
// The internal leg and its 50% (13 Nov 2026, the owner's shared lesson, read again with the owner: "price doesn't need to reach
// the 50%"; "we don't need to wait for the external 50% retracement, we can use the internal structure"). Every internal
// break in direction d starts its own range, whatever the depth of the pullback before it: from the last such break
// (msInternal, else the last major one) the leg runs from the high the drop came from (the internal high, d < 0; mirrored for
// d > 0) to the lowest low since; its 50% is where the next pullback can be traded. `reached` = a candle has traded back to that
// 50% since the low. Closed candles only. Returns { dir, from, to, p50, fromIdx, toIdx, reached } or null. Display only.
function msInternalLeg(bars, closedN, d, breaks, N = 6) {
  const n = Math.min(closedN, bars.length), same = (breaks || []).filter((x) => x.dir === d && x.breakIdx < n), e = same[same.length - 1];
  if (!d || !e) return null;
  // 13 Nov 2026 (the owner's marked H1 chart): the internal high is the last swing high (N candles a side, the chart's own
  // swings) after the PREVIOUS break this way and before this one, else the highest point there; never further back. A major
  // break's origin can sit many swings back (it gave 4,148.7 on 13 Nov instead of the lower high 4,000.7).
  const prev = same.length > 1 ? same[same.length - 2].breakIdx + 1 : 0, start = Math.max(e.fromIdx, prev, 0);
  const hiOf = (b) => (d < 0 ? b.high : -b.low), loOf = (b) => (d < 0 ? b.low : -b.high);
  const piv = (j) => { for (let k = 1; k <= N; k++) { if (j - k < 0 || j + k >= n) return false; if (hiOf(bars[j - k]) > hiOf(bars[j]) || hiOf(bars[j + k]) >= hiOf(bars[j])) return false; } return true; };
  let ti = -1; for (let j = e.breakIdx - 1; j >= start && ti < 0; j--) if (piv(j)) ti = j;
  if (ti < 0) { ti = start; for (let j = start; j <= e.breakIdx; j++) if (hiOf(bars[j]) > hiOf(bars[ti])) ti = j; }
  let bi = e.breakIdx; for (let j = e.breakIdx; j < n; j++) if (loOf(bars[j]) < loOf(bars[bi])) bi = j;
  if (!bars[ti] || !bars[bi]) return null;   // 25 Nov 2026: a break whose origin lies past the loaded candles gave bars[ti] undefined and threw 'reading low' in P.draw on live candles
  const top = hiOf(bars[ti]), bot = loOf(bars[bi]), mid = bot + 0.5 * (top - bot);
  let reached = false; for (let j = bi + 1; j < n; j++) if (hiOf(bars[j]) >= mid) { reached = true; break; }
  const s = d < 0 ? 1 : -1, from = s * top, to = s * bot;
  return { dir: d, from, to, p50: (from + to) / 2, fromIdx: ti, toIdx: bi, reached, startIdx: start };
}
// Entry zones on the internal 50% (13 Nov 2026, owner: "Show me the entry zones on the internal 50%"): while price has not
// traded back to the internal leg's 50%, the zones where the pullback can be sold (bought, d > 0) are in the leg's premium
// (discount) half: the order block the leg came from (the last candle against the move at or before the internal high, wick
// to wick, out to that high) and any fresh zone of the same direction inside the leg (`zones` = msZones output), each cut at
// the 50%. Nearest to the 50% first, at most two. Closed candles only; display only, not a tested rule.
function msEntryZones(bars, closedN, iv, zones) {
  if (!iv || iv.reached) return [];
  const n = Math.min(closedN, bars.length), d = iv.dir, sell = d < 0, out = [], s0 = iv.startIdx == null ? iv.fromIdx : iv.startIdx;
  let zi = iv.fromIdx; for (let j = iv.fromIdx; j >= s0; j--) { const b = bars[j]; if (sell ? b.close > b.open : b.close < b.open) { zi = j; break; } }
  const cand = [{ i: zi, lo: Math.min(bars[zi].low, sell ? Infinity : iv.from), hi: Math.max(bars[zi].high, sell ? iv.from : -Infinity), kind: 'origin' }]
    .concat((zones || []).filter((z) => z.dir === d && z.fresh && z.breakIdx > s0 && z.i !== zi).map((z) => ({ i: z.i, lo: z.lo, hi: z.hi, kind: z.kind })));
  for (const z of cand) {
    const lo = sell ? Math.max(z.lo, iv.p50) : z.lo, hi = sell ? z.hi : Math.min(z.hi, iv.p50);
    if (!(hi > lo) || (sell ? lo > iv.from : hi < iv.from)) continue;
    let fresh = true; for (let k = iv.toIdx + 1; k < n; k++) if (sell ? bars[k].high >= lo : bars[k].low <= hi) { fresh = false; break; }
    if (fresh) out.push({ dir: d, lo, hi, i: z.i, kind: z.kind });
  }
  return out.sort((a, b) => (sell ? a.lo - b.lo : b.hi - a.hi)).slice(0, 2);
}
function msAnalyze(bars, N, NB) {   // NB: candles that confirm a new high / low of a running move (default N; the Mosha desk's one-candle readings pass 1)
  const H = bars.map(b=>b.high), L = bars.map(b=>b.low), C = bars.map(b=>b.close), n = bars.length;
  const maxIn = (a,b) => { let m=-Infinity, k=a; for (let j=a;j<=b;j++) if (H[j]>m){m=H[j];k=j;} return [m,k]; };
  const minIn = (a,b) => { let m=Infinity, k=a; for (let j=a;j<=b;j++) if (L[j]<m){m=L[j];k=j;} return [m,k]; };
  const pivH = (j,w) => { for (let k=1;k<=w;k++){ if (j-k<0||j+k>=n||H[j-k]>H[j]||H[j+k]>=H[j]) return false; } return true; };
  const pivL = (j,w) => { for (let k=1;k<=w;k++){ if (j-k<0||j+k>=n||L[j-k]<L[j]||L[j+k]<=L[j]) return false; } return true; };

  const events = [];
  let trend = 0, ext = null, prot = null, lastPH = null, lastPL = null;

  function makeEvent(dir, level, fromIdx, i, structure) {
    let start, top, topIdx, bot, botIdx;
    if (dir < 0) {
      const [pt, pti] = maxIn(fromIdx, i), h = pt - level;
      start = fromIdx;
      for (let j = i-1; j > pti; j--) if (L[j] <= level + 0.15*h && maxIn(j+1, i)[0] >= level + 0.5*h) { start = j; break; }
      [top, topIdx] = maxIn(start, i); bot = level; botIdx = fromIdx;
    } else {
      const [pb, pbi] = minIn(fromIdx, i), h = level - pb;
      start = fromIdx;
      for (let j = i-1; j > pbi; j--) if (H[j] >= level - 0.15*h && minIn(j+1, i)[0] <= level - 0.5*h) { start = j; break; }
      [bot, botIdx] = minIn(start, i); top = level; topIdx = fromIdx;
    }
    const e = { dir, level, fromIdx, breakIdx: i, structure, start, top, bot,
      protIdx: dir < 0 ? topIdx : botIdx, prot: dir < 0 ? top : bot, vr: null, cf: [], endIdx: null };
    events.push(e);
    return e;
  }

  // a low that failed to break the low becomes the new low (12 Nov 2026, owner): a wick through the protected swing with no close
  // beyond it is a sweep, not a BO; the protected level (and the Origin edge it is) moves to that wick, and only a close beyond
  // the new level is the BO. Page markup only: the council's own copy of this engine (council/trader.mjs) is unchanged.
  function sweepProt(dir, i) {
    prot = { p: dir > 0 ? L[i] : H[i], i, swept: true };
    const e = events[events.length - 1];
    if (e && e.dir === dir && e.endIdx === null) { if (dir > 0) e.bot = prot.p; else e.top = prot.p; e.protIdx = i; e.prot = prot.p; e.swept = (e.swept || 0) + 1; }
  }

  for (let i = 0; i < n; i++) {
    const cj = i - N;
    if (cj >= 0) { if (pivH(cj,N)) lastPH = { i: cj, p: H[cj] }; if (pivL(cj,N)) lastPL = { i: cj, p: L[cj] }; }

    if (trend === 0) {
      if (lastPH && C[i] > lastPH.p) {
        const e = makeEvent(1, lastPH.p, lastPH.i, i, false); trend = 1;
        prot = { p: e.bot, i: e.protIdx }; ext = { i, p: H[i], fixed: false };
      } else if (lastPL && C[i] < lastPL.p) {
        const e = makeEvent(-1, lastPL.p, lastPL.i, i, false); trend = -1;
        prot = { p: e.top, i: e.protIdx }; ext = { i, p: L[i], fixed: false };
      }
      continue;
    }

    if (trend < 0) {
      if (C[i] > prot.p) {
        const prev = events[events.length-1];
        const e = makeEvent(1, prot.p, prot.i, i, true); trend = 1;
        if (prev.endIdx === null) prev.endIdx = i;
        prot = { p: e.bot, i: e.protIdx }; ext = { i, p: H[i], fixed: false };
        continue;
      }
      if (H[i] > prot.p) sweepProt(-1, i);   // traded above the protected high without a close above: that high is the new one
      if (!ext.fixed) {
        if (L[i] < ext.p) ext = { i, p: L[i], fixed: false };
        else if (i - ext.i >= (NB || N)) { ext.fixed = true; events[events.length-1].vr = { i: ext.i, p: ext.p }; }
      }
      if (ext.fixed && C[i] < ext.p) {
        const e = makeEvent(-1, ext.p, ext.i, i, false);
        prot = { p: e.top, i: e.protIdx }; ext = { i, p: L[i], fixed: false };
      }
    } else {
      if (C[i] < prot.p) {
        const prev = events[events.length-1];
        const e = makeEvent(-1, prot.p, prot.i, i, true); trend = -1;
        if (prev.endIdx === null) prev.endIdx = i;
        prot = { p: e.top, i: e.protIdx }; ext = { i, p: L[i], fixed: false };
        continue;
      }
      if (L[i] < prot.p) sweepProt(1, i);   // traded below the protected low without a close below: that low is the new one
      if (!ext.fixed) {
        if (H[i] > ext.p) ext = { i, p: H[i], fixed: false };
        else if (i - ext.i >= (NB || N)) { ext.fixed = true; events[events.length-1].vr = { i: ext.i, p: ext.p }; }
      }
      if (ext.fixed && C[i] > ext.p) {
        const e = makeEvent(1, ext.p, ext.i, i, false);
        prot = { p: e.bot, i: e.protIdx }; ext = { i, p: H[i], fixed: false };
      }
    }
  }

  // Origin invalidation, VR box, CF boxes
  const w = Math.max(2, Math.round(N/2));
  events.forEach((e, k) => {
    const h = e.top - e.bot;
    for (let j = e.breakIdx+1; j < n && e.endIdx === null; j++) {
      if ((e.dir < 0 && C[j] > e.top) || (e.dir > 0 && C[j] < e.bot)) e.endIdx = j;
    }
    if (e.vr) {
      // VR runs from the extreme to the last internal swing before it; a body close back through that swing confirms the reversal
      const nextBrk = events[k+1] ? events[k+1].breakIdx : n - 1;
      let lvl = null;
      for (let j = e.vr.i - 1; j > e.breakIdx; j--) {
        if (e.dir < 0 ? pivH(j, 2) : pivL(j, 2)) { lvl = e.dir < 0 ? H[j] : L[j]; break; }
      }
      if (lvl !== null && (e.dir < 0 ? lvl >= e.level : lvl <= e.level)) lvl = null;
      if (lvl !== null) {
        for (let j = e.vr.i + 1; j <= nextBrk && j < n; j++) if (e.dir < 0 ? C[j] > lvl : C[j] < lvl) { e.vrConfirmIdx = j; break; }
        e.vrBox = e.dir < 0 ? { lo: e.vr.p, hi: lvl } : { lo: lvl, hi: e.vr.p };
      } else {
        const d = Math.max(0.3*h, Math.abs(e.level - e.vr.p) * 0.25);
        e.vrBox = e.dir < 0 ? { lo: e.vr.p, hi: e.vr.p + d } : { lo: e.vr.p - d, hi: e.vr.p };
      }
    }
    const stop = Math.min(n-1-w, events[k+1] ? events[k+1].breakIdx : n-1);
    for (let j = e.start+1; j <= stop; j++) {
      const isPiv = e.dir < 0 ? pivH(j,w) : pivL(j,w);
      if (!isPiv) continue;
      const px = e.dir < 0 ? H[j] : L[j];
      if (px < e.bot - 0.02*h || px > e.top + 0.02*h) continue;
      const post = j > e.breakIdx;
      if (post && e.vr && j < e.vr.i) continue;
      e.cf.push({ i: j, p: px, post,
        lo: e.dir < 0 ? Math.max(e.bot, px - 0.35*h) : px,
        hi: e.dir < 0 ? px : Math.min(e.top, px + 0.35*h) });
    }
    e.cf = e.cf.slice(-4);
  });

  const last = events[events.length-1];
  return { events, trend, ext, prot, last, n };
}

// Market cycle (11 Nov 2026, owner: "H4 move, H1 ChoCh tells the pullback or retracement started, M15 / M5 to entry, target H4 or
// H1; H4 tells the retracement of the daily, M15 the retracement of H1 and M5 of M15"). Display only: no rule, trade or alert reads it.
// legs: highest timeframe first, [{ id, label, dir (trend: 1 / -1 / 0), move: { level, top, bot, t } (its last break with the trend),
// ext (the move's extreme so far), events: [{ dir, level, t, fromT, structure }] (its breaks, oldest first) }].
// For each timeframe and the one under it: 'move' = the lower one still agrees (the move runs), 'pullback' = the lower one broke
// against it after its break (its ChoCh: the pullback / retracement started), 'resumed' = the lower one then broke back with it
// (the pullback is over). Targets: the pullback's = 50% of the move and the move's origin (the broken level); the move's = its extreme.
// The path the cycle points to next (13 Nov 2026, owner: "better arrows showing where it might retrace"): one or two legs from
// the last close, each { from, to, dir, kind: 'retrace' | 'with', word }. Pulling back: retrace to the 50% (or to the origin once
// past it), then back with the move to its extreme. Moving: a possible retrace to the 50% of the move, then on to the extreme.
// Continuation: a possible retest of the level it broke back through, then the extreme. Only a level still ahead of price is a
// leg; a reading of structure, not a tested rule.
function msPath(r, px, iv) {
  if (!r || !r.target || !r.dir || r.phase === 'none' || !isFinite(px)) return null;
  const T = r.target, d = r.dir, ahead = (k, a, b) => isFinite(b) && (k < 0 ? b < a : b > a), legs = [];
  let turn = null, word = '';
  if (r.phase === 'pullback') {
    if (ahead(-d, px, T.p50)) { turn = T.p50; word = 'Retrace to 50%'; } else if (ahead(-d, px, T.origin)) { turn = T.origin; word = 'Retrace to origin'; }
    if (turn == null) return null;
  } else if (iv && iv.dir === d && !iv.reached && ahead(-d, px, iv.p50)) { turn = iv.p50; word = 'Retrace to internal 50%'; }
  else if (iv && iv.dir === d && iv.reached) { /* the internal retrace is done: the next leg is with the move */ }
  else if (r.phase === 'move') { if (ahead(-d, px, T.p50)) { turn = T.p50; word = 'Possible retrace to 50%'; } }
  else if (r.resume && ahead(-d, px, r.resume.level)) { turn = r.resume.level; word = 'Possible retest'; }
  if (turn != null) legs.push({ from: px, to: turn, dir: -d, kind: 'retrace', word });
  const s = turn != null ? turn : px;
  if (ahead(d, s, T.ext)) legs.push({ from: s, to: T.ext, dir: d, kind: 'with', word: turn != null ? 'then' : r.phase === 'resumed' ? 'Continuation to' : 'Move to' });
  return legs.length ? legs : null;
}
// The stage of the cycle in words for a pane header: { step, text, tip } (step 1 move, 2 pullback, 3 continuation, 0 none).
function msStage(r, px, fmt) {
  const f = fmt || ((v) => String(v));
  if (!r || !r.dir || r.phase === 'none' || !r.target) return null;
  const ar = r.dir < 0 ? '▼' : '▲', back = r.dir < 0 ? '▲' : '▼', T = r.target;
  if (r.phase === 'move') return { step: 1, text: `1 Move ${ar} · no pullback yet`, tip: `${r.pl} broke ${r.dir < 0 ? 'down' : 'up'} at ${f(T.origin)}; ${r.cl} has not broken against it yet.` };
  if (r.phase === 'pullback') { const past = isFinite(px) && (r.dir < 0 ? px > T.p50 : px < T.p50);
    return { step: 2, text: `2 Pullback ${back} · ${past ? `past 50%, origin ${f(T.origin)}` : `50% at ${f(T.p50)}`}`, tip: `${r.cl} ChoCh ${f(r.choch.level)} started the ${r.pl} pullback; 50% ${f(T.p50)}, origin ${f(T.origin)}, then the ${r.pl} extreme ${f(T.ext)}.` }; }
  return { step: 3, text: `3 Continuation ${ar} · from ${f(r.resume.level)}`, tip: `${r.cl} broke back with ${r.pl} at ${f(r.resume.level)} after the pullback; ${r.pl} extreme ${f(T.ext)}.` };
}
function msCycle(legs) {
  const out = [];
  for (let k = 0; k + 1 < (legs || []).length; k++) {
    const P = legs[k], c = legs[k + 1], row = { parent: P.id, pl: P.label, child: c.id, cl: c.label, dir: P.dir || 0, phase: 'none' };
    out.push(row);
    if (!P.dir || !P.move || !isFinite(P.ext)) continue;
    const far = P.dir < 0 ? P.move.top : P.move.bot;
    row.target = { p50: (far + P.ext) / 2, origin: P.move.level, far, ext: P.ext };
    const after = (c.events || []).filter((e) => e && e.t >= P.move.t);
    const ci = after.findIndex((e) => e.dir === -P.dir);
    if (ci < 0) { row.phase = 'move'; continue; }
    row.choch = { level: after[ci].level, t: after[ci].t, fromT: after[ci].fromT };
    const back = after.slice(ci + 1).find((e) => e.dir === P.dir && e.structure);
    if (back) { row.phase = 'resumed'; row.resume = { level: back.level, t: back.t, fromT: back.fromT }; }
    else row.phase = 'pullback';
  }
  return out;
}
// The Mosha layer (12 Nov 2026, owner: "build the mosha layer"; 20 Nov 2026 put back on the method's own SOP after the owner
// sent the two course documents and said "both"). Display only, Meridian markup only: no rule, trade or alert reads it, and
// it is not a tested rule (the mechanical Mosha studies failed). The SOP, read from the timeframe above on this one:
// 1 BO = the breakout of the timeframe above: it sets the direction; its broken level is drawn as the BO level.
// 2 VR = this timeframe's first break AGAINST the BO after it (one timeframe lower, formed once): the box from the extreme the
//   BO made to the level that break took.
// 3 CF = the next break of this timeframe back WITH the BO; its origin is the CF zone. The expected move is with the BO, to
//   the VR's extreme. Entry ("i want eg as entry", 12 Nov): price pulls back into the CF zone, then an EG with the BO (a closed
//   candle beyond the last opposite candle, never a wick); stop past the pullback's extreme; target the VR's extreme.
// The method's cases: case 1 = the CF zone is clear of the VR (the clean setup); case 2 = it sits inside the VR ("likely will
// fail": wait for a new CF nearer the origin). CF failed = a candle CLOSES through the CF zone's far side: no trade, the move
// is back toward the BO level until a new CF forms (a later break with the BO replaces a failed CF). A close beyond the VR's
// extreme with no CF = the BO simply goes on; after a CF it means the move is done (repeat the SOP).
// 13-20 Nov 2026 this layer read the CF as the next break AGAINST the BO with a move back to the barrier: that was drawn from
// three pictures the documents file under "Bad CF" (CF inside the VR, CF does not touch the barrier, CF failed), the
// exceptions, not the rule.
// htf = { dir, level, t, ext, far? }; ltf = { events: [{ dir, level, t, fromT, top, bot }] oldest first, bars: [{ time, high, low }] }
// Both sides inside the H1 candle (14 Nov 2026, the owner on M21's lesson: "if we had cf to buy we could but only had vr, while
// m1 sell had vr and cf, that's why he should [sell], market will tell us what he wants us to do"). From `from` (the open of the
// last closed H1 candle) to the last closed candle, each side is read on its own: a SELL VR = the box from the highest high to the
// last swing low (N a side) before it (else the lowest low between `from` and the high); its CF = the first close below that box
// after the high; the CF zone = the last green candle at or before the highest point between the high and the CF, out to that
// point. A BUY mirrors it on the lowest low. A side with a CF is a trade; a side with a VR only is not. Both with a CF: the later
// CF. `touched` = a closed candle has come back into the CF zone (the pullback). Display only, not a tested rule.
function msSides(bars, closedN, from, N = 3) {
  const n = Math.min(closedN, bars.length), i0 = bars.findIndex((b) => b.time >= from);
  if (i0 < 0 || n - i0 < 5) return null;
  const side = (d) => { const hi = (b) => (d < 0 ? b.high : -b.low), lo = (b) => (d < 0 ? b.low : -b.high), sg = d < 0 ? 1 : -1;
    let x = i0; for (let j = i0; j < n; j++) if (hi(bars[j]) > hi(bars[x])) x = j;
    let s = -1; for (let j = x - 1; j >= i0 && s < 0; j--) { let ok = j - N >= 0 && j + N < x + 1; for (let k = 1; ok && k <= N; k++) if (lo(bars[j - k]) < lo(bars[j]) || lo(bars[j + k]) <= lo(bars[j])) ok = false; if (ok) s = j; }
    if (s < 0) { if (x === i0) return null; s = i0; for (let j = i0; j < x; j++) if (lo(bars[j]) < lo(bars[s])) s = j; }
    const vr = { lo: Math.min(sg * hi(bars[x]), sg * lo(bars[s])), hi: Math.max(sg * hi(bars[x]), sg * lo(bars[s])), i0: Math.min(s, x), i1: x, edge: sg * lo(bars[s]) };
    let c = -1; for (let j = x + 1; j < n; j++) if (d < 0 ? bars[j].close < vr.edge : bars[j].close > vr.edge) { c = j; break; }
    if (c < 0) return { dir: d, state: 'vr', vr };
    let h = x; for (let j = x + 1; j < c; j++) if (hi(bars[j]) > hi(bars[h])) h = j;
    let z = h; for (let j = h; j >= x; j--) { const b = bars[j]; if (d < 0 ? b.close > b.open : b.close < b.open) { z = j; break; } }
    const zone = { lo: Math.min(bars[z].low, d < 0 ? Infinity : bars[h].low), hi: Math.max(bars[z].high, d < 0 ? bars[h].high : -Infinity), i: z };
    let touched = false; for (let j = c + 1; j < n; j++) if (d < 0 ? bars[j].high >= zone.lo : bars[j].low <= zone.hi) { touched = true; break; }
    return { dir: d, state: 'cf', vr, cf: { i: c, zone, touched } };
  };
  const sell = side(-1), buy = side(1), cf = [sell, buy].filter((x) => x && x.state === 'cf').sort((a, b) => b.cf.i - a.cf.i);
  return { sell, buy, pick: cf.length ? cf[0].dir : 0, i0 };
}
// o.near (21 Nov 2026, owner's reading, used by the desk's replay): the VR box runs from the extreme to the NEAREST internal swing
// before it (3 candles a side, the swing low under a buy BO's extreme, the swing high over a sell BO's, inside the leg from the
// BO and confirmed by the time the VR formed), instead of to the level the VR's QM broke; only a swing between that level and
// the extreme is taken, else the box is as before. The VR still forms at that QM, the CF and its cases read the (smaller) box.
// The charts' storyline layer passes no o and keeps the protected-swing box.
function msMosha(htf, ltf, buf, o) {
  if (!htf || !htf.dir || !ltf || !ltf.bars || !ltf.bars.length) return null;
  o = o || {};
  const d = htf.dir, s = -d, L = htf.level, B = ltf.bars, ev = (ltf.events || []).filter((e) => e && e.t > htf.t), b0 = buf || 0;
  const out = { dir: d, side: d, htf, barrier: L, state: 'wait-vr' };
  // 21 Nov 2026 (owner: "not following the strategy rigorously"): the VR and the CF must each be a BO Structure (a QM: the
  // break that turns this chart's own structure), never a continuation break. An event with no flag (hand-made) is taken as given.
  const qm = (e) => e.structure !== false;
  const vi = ev.findIndex((e) => e.dir === s && qm(e));
  if (vi < 0) return out;
  const V = ev[vi], span = B.filter((b) => b.time >= htf.t && b.time <= V.t);
  if (!span.length) return out;
  const x = d < 0 ? Math.min(...span.map((b) => b.low)) : Math.max(...span.map((b) => b.high));
  const xt = span.find((b) => (d < 0 ? b.low : b.high) === x).time;
  let vl = V.level;
  if (o.near) { const xi = B.findIndex((b) => b.time === xt), i0 = B.findIndex((b) => b.time >= htf.t), N = 3;
    for (let j = xi - 1; i0 >= 0 && j >= Math.max(i0, N); j--) { if (j + N >= B.length || B[j + N].time > V.t) continue; let ok = true;
      for (let k = 1; k <= N && ok; k++) if (d > 0 ? B[j - k].low < B[j].low || B[j + k].low <= B[j].low : B[j - k].high > B[j].high || B[j + k].high >= B[j].high) ok = false;
      if (ok) { const p = d > 0 ? B[j].low : B[j].high; if (d > 0 ? p > V.level && p < x : p < V.level && p > x) vl = p; break; } } }
  out.vr = { level: vl, t: V.t, fromT: Math.min(V.fromT, xt), ext: x, extT: xt, lo: Math.min(x, vl), hi: Math.max(x, vl), near: vl !== V.level };
  out.state = 'wait-cf';
  if (isFinite(htf.far)) { out.p50 = (htf.far + x) / 2; const since = B.filter((b) => b.time > xt); out.deep = since.some((b) => (d > 0 ? b.low <= out.p50 : b.high >= out.p50)); }
  // price traded back to the VR's extreme after the VR formed, before any CF or entry: the move is done (a wick counts)
  const xHit = B.find((b) => b.time > V.t && (d > 0 ? b.high >= x : b.low <= x));
  const past = (e) => (d > 0 ? e.level >= x : e.level <= x), withBo = ev.slice(vi + 1).filter((e) => e.dir === d);
  const cands = []; for (const e of withBo) { if (past(e)) break; if (qm(e)) cands.push(e); }
  const gone = withBo.find(past);
  if (!cands.length) { if (gone) out.state = 'bo-on'; return out; }   // closed beyond the VR's extreme with no CF: the BO goes on
  const failOf = (C) => { const zl = Math.min(C.top, C.bot), zh = Math.max(C.top, C.bot); const f = B.find((b) => b.time > C.t && (d > 0 ? b.close < zl : b.close > zh)); return f || null; };
  let C = null, F = null, n0 = 0;
  for (const c of cands) { if (C && !(F && c.t > F.time)) continue; if (C) n0++; C = c; F = failOf(c); }
  if (xHit && xHit.time <= C.t) { out.state = 'vr-broken'; return out; }
  const zl = Math.min(C.top, C.bot), zh = Math.max(C.top, C.bot);
  out.cf = { level: C.level, t: C.t, fromT: C.fromT, lo: zl, hi: zh, again: n0 > 0 };
  out.case = zh >= out.vr.lo && zl <= out.vr.hi ? 2 : 1;
  out.expect = { side: d, from: C.level, fromT: C.t, to: x };
  const after = B.filter((b) => b.time > C.t);
  let k0 = -1, base = null, eg = null;
  for (let k = 0; k < after.length; k++) { const b = after[k];
    if (F && b.time === F.time) {   // CF failed before any entry: no trade; back toward the BO level until a new CF forms
      out.state = 'cf-failed'; out.failT = F.time; out.expect = { side: s, from: F.close, fromT: F.time, to: L, failed: true }; return out; }
    // price reached the VR's extreme (the target) before any entry: the move is done, repeat the SOP (21 Nov 2026)
    if (d > 0 ? b.high >= x : b.low <= x) { out.state = 'vr-broken'; return out; }
    if (k0 < 0) { if (d > 0 ? b.low <= zh : b.high >= zl) k0 = k; else continue; }
    const opp = d > 0 ? b.close < b.open : b.close > b.open;
    if (base && (d > 0 ? b.close > base.high : b.close < base.low)) { eg = { k, b, base }; break; }
    if (opp) base = b;
  }
  if (gone && gone.t > C.t && !eg) { out.state = 'vr-broken'; return out; }   // the move ran past the VR with no entry: it is done, repeat the SOP
  if (k0 < 0) { out.state = 'wait-pullback'; return out; }
  if (!eg) { out.state = 'wait-eg'; return out; }
  const leg = after.slice(k0, eg.k + 1), ext = d > 0 ? Math.min(...leg.map((q) => q.low)) : Math.max(...leg.map((q) => q.high));
  const entry = eg.b.close, stop = d > 0 ? ext - b0 : ext + b0, risk = Math.abs(stop - entry);
  out.eg = { t: eg.b.time, baseT: eg.base.time, lo: eg.base.low, hi: eg.base.high, entry };
  out.state = 'eg';
  if (!(risk > 0) || !isFinite(x) || (d > 0 ? stop >= entry || x <= entry : stop <= entry || x >= entry)) return out;   // no stop on the losing side, or no move left
  const tr = out.trade = { side: d, entry, stop, target: x, rr: Math.abs(x - entry) / risk, status: 'filled', fillT: eg.b.time };
  for (const b of after.slice(eg.k + 1)) {
    const hitS = d > 0 ? b.low <= stop : b.high >= stop, hitT = d > 0 ? b.high >= x : b.low <= x;
    if (hitS) { tr.status = 'stopped'; tr.endT = b.time; break; }   // stop first when one candle holds both
    if (hitT) { tr.status = 'target'; tr.endT = b.time; break; }
  }
  return out;
}
function msNextSetup(bars, A) {
  const e = A.last, n = bars.length, price = bars[n-1].close;
  if (!e) return null;
  const sell = e.dir < 0, h = e.top - e.bot;
  const inOrigin = price <= e.top && price >= e.bot;
  const brokenAway = sell ? price < e.bot : price > e.top;
  let phase, steps;
  const dp = (typeof window !== 'undefined' && window.MS_DEC) || 1;
  const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const zone = `${fmt(e.bot)} – ${fmt(e.top)}`;
  if (!A.ext.fixed && brokenAway) {
    phase = sell ? 'Extension after BO Sell' : 'Extension after BO Buy';
    steps = [
      `Wait for the H1 VR: price ${sell ? 'stops making lower lows and reverses' : 'stops making higher highs and reverses'} near ${fmt(A.ext.p)}.`,
      `Let it retrace back into the Origin ${zone}. Do not chase the move.`,
      `Inside the Origin, wait for an H1 CF (${sell ? 'lower high' : 'higher low'}), then ${sell ? 'sell' : 'buy'} the pullback on M15/M5.`,
    ];
  } else if (brokenAway) {
    phase = 'VR formed, retracing to Origin';
    steps = [
      `VR is in at ${fmt(A.ext.p)}. Price is moving back toward the Origin.`,
      `Mark the Origin ${zone} and wait for price to enter it.`,
      `${sell ? 'Sell' : 'Buy'} from the H1 CF inside the Origin, or wait for the CF to confirm and enter after it.`,
    ];
  } else if (inOrigin) {
    phase = 'Price inside Origin, CF watch';
    steps = [
      `Price is trading inside the Origin ${zone}.`,
      `Drop to H1: look for a CF (${sell ? 'lower high with an internal BO Sell' : 'higher low with an internal BO Buy'}).`,
      `Enter on the pullback after the CF. Stop just past the CF swing.`,
    ];
  } else {
    phase = 'Origin under pressure';
    steps = [`Price is beyond the Origin. A close past ${fmt(sell ? e.top : e.bot)} flips structure. Stand aside until the next BO.`];
  }
  const target = A.ext.p;
  const proj = [];
  if (brokenAway) {
    const vrP = A.ext.fixed ? A.ext.p : (sell ? Math.min(A.ext.p, price) - 0.25*h : Math.max(A.ext.p, price) + 0.25*h);
    const cfP = sell ? e.bot + 0.45*h : e.top - 0.45*h;
    const endP = sell ? vrP - 0.5*h : vrP + 0.5*h;
    proj.push({ l: n-1, p: price });
    if (!A.ext.fixed) proj.push({ l: n+4, p: vrP, t: '① VR' });
    proj.push({ l: n+(A.ext.fixed ? 7 : 13), p: cfP, t: `② H1 CF · ${sell ? 'SELL' : 'BUY'}` });
    proj.push({ l: n+(A.ext.fixed ? 17 : 23), p: endP, t: '③ Target' });
  }
  return { sell, phase, steps, zone, invalid: sell ? e.top : e.bot, target, proj, e, price };
}
// @ms-engine:end


// ═══ MOSHA LIVE MULTI-TIMEFRAME CHARTS — live candles for gold, crypto and forex ═══
(function () {
  const LW = window.LightweightCharts;
  const root = document.getElementById('ms-live');
  if (!LW || !root) return;

  const TFS = [
    { id: '1d',  label: 'D1',  role: 'Bias',                    sec: 86400, binance: '1d',  kraken: 1440, poll: 300e3 },
    { id: '4h',  label: 'H4',  role: 'Direction · BO',          sec: 14400, binance: '4h',  kraken: 240, poll: 120e3 },
    { id: '1h',  label: 'H1',  role: 'VR · CF',                 sec: 3600,  binance: '1h',  kraken: 60,  poll: 60e3 },
    { id: '15m', label: 'M15', role: 'Narrative',              sec: 900,   binance: '15m', kraken: 15,  poll: 30e3 },
    { id: '5m',  label: 'M5',  role: 'Entry timing',            sec: 300,   binance: '5m',  kraken: 5,   poll: 20e3 },
    { id: '1m',  label: 'M1',  role: 'Entry trigger',           sec: 60,    binance: '1m',  kraken: 1,   poll: 10e3 },
  ];
  const BARS = 1500, PIVOT = 6, CAP = 6000;   // 12 Nov 2026: 1,500 candles a timeframe at load (was 500); scrolling back loads older ones up to CAP
  const POLL_N = 300;   // a refresh asks for the latest 300 and joins them to what is loaded (mergeBars), so older history stays
  // what a refresh changed (27 Nov 2026, speed): 'same', the candles from the old last one on (at most 3 new), or null = rebuild
  window.msPollPlan = (old, nx) => { if (!old || !old.length || !nx || !nx.length || nx.length < old.length || nx.length - old.length > 3) return null;
    const eq = (a, b) => a === b || (a && b && a.time === b.time && a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && (a.volume || 0) === (b.volume || 0));
    let d = 0; while (d < old.length && eq(old[d], nx[d])) d++;
    if (d === old.length && nx.length === old.length) return 'same';
    if (d < old.length - 1 || nx[old.length - 1].time !== old[old.length - 1].time) return null;
    return nx.slice(Math.min(d, old.length - 1)); };
  const mergeBars = (old, fresh) => { if (!old || !old.length || !fresh || !fresh.length) return fresh; const t0 = fresh[0].time; return old.filter((b) => b.time < t0).concat(fresh).slice(-CAP); };
  // @ms-inst:start (copied into X Charts at build for its paper account: scripts/charts-pro-page.mjs; a plain table)
  const INSTRUMENTS = {
    xau:    { group: 'Metals', md: 'xau', label: 'XAU/USD', name: 'Gold',     binance: 'PAXGUSDT', kraken: 'PAXGUSD', dec: 1, spot: true, size: 'gold', color: '#c99400' },
    xag:    { group: 'Metals', md: 'xag', label: 'XAG/USD', name: 'Silver',   binance: null, kraken: null, dec: 3, size: 'units', unit: 'oz', color: '#9aa4b2' },
    nas100: { group: 'Indices', md: 'nas100', label: 'NAS100', name: 'Nasdaq 100', binance: null, kraken: null, dec: 1, size: 'units', unit: 'units', color: '#7c5cff' },
    spx500: { group: 'Indices', md: 'spx500', label: 'US500', name: 'S&P 500',  binance: null, kraken: null, dec: 1, size: 'units', unit: 'units', color: '#3d7bff' },
    btc:    { group: 'Crypto', label: 'BTC/USD', name: 'Bitcoin',  binance: 'BTCUSDT',  kraken: 'XBTUSD',  dec: 1, size: 'units', unit: 'BTC', color: '#f7931a' },
    eth:    { group: 'Crypto', label: 'ETH/USD', name: 'Ethereum', binance: 'ETHUSDT',  kraken: 'ETHUSD',  dec: 2, size: 'units', unit: 'ETH', color: '#7b8cde' },
    sol:    { group: 'Crypto', label: 'SOL/USD', name: 'Solana',   binance: 'SOLUSDT',  kraken: 'SOLUSD',  dec: 2, size: 'units', unit: 'SOL', color: '#14f195' },
    xrp:    { group: 'Crypto', label: 'XRP/USD', name: 'XRP',      binance: 'XRPUSDT',  kraken: 'XRPUSD',  dec: 4, size: 'units', unit: 'XRP', color: '#8a96a8' },
    eurusd: { group: 'Forex', md: 'eurusd',  label: 'EUR/USD', name: 'Euro',     binance: null, kraken: 'EURUSD', bitstamp: 'eurusd', dec: 5, size: 'fx',    color: '#2962ff' },
    gbpusd: { group: 'Forex', md: 'gbpusd',  label: 'GBP/USD', name: 'Pound',    binance: null, kraken: 'GBPUSD', bitstamp: 'gbpusd', dec: 5, size: 'fx',    color: '#2962ff' },
    audusd: { group: 'Forex', md: 'audusd',  label: 'AUD/USD', name: 'Aussie',   binance: null, kraken: 'AUDUSD', dec: 5, size: 'fx',    color: '#2962ff' },
    usdcad: { group: 'Forex', md: 'usdcad',  label: 'USD/CAD', name: 'Loonie',   binance: null, kraken: 'USDCAD', dec: 5, size: 'fxquote', color: '#2962ff' },
    usdjpy: { group: 'Forex', md: 'usdjpy',  label: 'USD/JPY', name: 'Yen',      binance: null, kraken: null, dec: 3, pip: 0.01, size: 'fxquote', color: '#2962ff' },
    usdchf: { group: 'Forex', md: 'usdchf',  label: 'USD/CHF', name: 'Swissy',   binance: null, kraken: 'USDCHF', dec: 5, size: 'fxquote', color: '#2962ff' },
    // the most traded pairs after the majors (19 Nov 2026, owner: "add more fx pairs the most used"); OANDA only. A cross is sized
    // through its quote currency's USD rate (quote: [pair, +1 multiply / -1 divide], from the shared quotes, msQuoteUsd)
    nzdusd: { group: 'Forex', md: 'nzdusd',  label: 'NZD/USD', name: 'Kiwi',     binance: null, kraken: null, dec: 5, size: 'fx',    color: '#2962ff' },
    eurgbp: { group: 'Forex', md: 'eurgbp',  label: 'EUR/GBP', name: 'Euro / Pound',  binance: null, kraken: null, dec: 5, size: 'cross', quote: ['gbpusd', 1],  color: '#2962ff' },
    eurjpy: { group: 'Forex', md: 'eurjpy',  label: 'EUR/JPY', name: 'Euro / Yen',    binance: null, kraken: null, dec: 3, pip: 0.01, size: 'cross', quote: ['usdjpy', -1], color: '#2962ff' },
    gbpjpy: { group: 'Forex', md: 'gbpjpy',  label: 'GBP/JPY', name: 'Pound / Yen',   binance: null, kraken: null, dec: 3, pip: 0.01, size: 'cross', quote: ['usdjpy', -1], color: '#2962ff' },
    audjpy: { group: 'Forex', md: 'audjpy',  label: 'AUD/JPY', name: 'Aussie / Yen',  binance: null, kraken: null, dec: 3, pip: 0.01, size: 'cross', quote: ['usdjpy', -1], color: '#2962ff' },
    eurchf: { group: 'Forex', md: 'eurchf',  label: 'EUR/CHF', name: 'Euro / Franc',  binance: null, kraken: null, dec: 5, size: 'cross', quote: ['usdchf', -1], color: '#2962ff' },
    euraud: { group: 'Forex', md: 'euraud',  label: 'EUR/AUD', name: 'Euro / Aussie', binance: null, kraken: null, dec: 5, size: 'cross', quote: ['audusd', 1],  color: '#2962ff' },
  };
  // @ms-inst:end
  let instKey = null;
  try { instKey = new URLSearchParams(location.search).get('s'); } catch (e) {}
  if (!INSTRUMENTS[instKey]) { try { instKey = localStorage.getItem('msInst'); } catch (e) {} }
  if (!INSTRUMENTS[instKey]) instKey = 'xau';
  try { localStorage.setItem('msInst', instKey); } catch (e) {}
  const INST = INSTRUMENTS[instKey];
  let CUR = INST;
  window.MS_DEC = INST.dec;
  const TZ = -new Date().getTimezoneOffset() * 60;
  const THEMES = {
    light: { bg: '#ffffff', bgTop: '#f7f9fc', text: '#4a5262', grid: '#f0f3fa', border: '#e0e3eb' },
    dark:  { bg: '#131821', bgTop: '#18202c', text: '#8f98aa', grid: '#19202c', border: '#273042' },
    midnight: { bg: '#0b1430', bgTop: '#101c3d', text: '#9aa8cb', grid: '#121e3d', border: '#22335c' },
    pro: { bg: '#11110f', bgTop: '#171715', text: '#a3a29c', grid: '#1a1a18', border: '#2b2b28' },
  };
  // graphite look (17 Nov 2026, docs/design/aureum-theme.md): when the page defines the --au- tokens the chart canvas takes its
  // background (--au-surface), text (--au-ink-3) and grid / borders (--au-line) from them; without them the table above stands.
  // Candle colours are not touched.
  // a see-through token (the soft look's rgba surfaces and lines) is flattened onto the page colour: a canvas needs a solid colour
  const auSolid = window.auSolid = (function () { var R = /^rgba\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)[,\s\/]+([\d.]+)\s*\)$/; return function (v) { var m = R.exec(v || ''); if (!m || +m[4] >= 1 || +m[4] < 0.4) return v;   /* tints, grids and bands stay see-through */ var b = getComputedStyle(document.documentElement).getPropertyValue('--au-bg').trim(), h = /^#([0-9a-f]{6})$/i.exec(b), q = h ? [0, 2, 4].map(function (i) { return parseInt(h[1].substr(i, 2), 16); }) : (document.documentElement.getAttribute('data-theme') === 'light' ? [238, 240, 244] : [18, 19, 21]), a = +m[4]; return '#' + [1, 2, 3].map(function (i) { return ('0' + Math.round(+m[i] * a + q[i - 1] * (1 - a)).toString(16)).slice(-2); }).join(''); }; })();
  const auChart = (k) => { try { const cs = getComputedStyle(document.documentElement), v = (n) => auSolid(cs.getPropertyValue(n).trim()), bg = v('--au-surface'), tx = v('--au-ink-3'), ln = v('--au-line');
    if (bg && tx && ln && THEMES[k]) Object.assign(THEMES[k], { bg, bgTop: bg, text: tx, grid: ln, border: ln }); } catch (e) {} };
  const UPC = '#089981', DNC = '#f23645';
  // a trading-terminal look (24 Nov 2026, owner: "make the interface look more like TradingView", "the candles should display the
  // amount I need"): one solid background, a faint grid, dashed crosshair with dark labels, the scales' borders, smooth scrolling,
  // and every chart opening at a readable candle width (about 8 px a candle, at least 50 and at most 220 candles in view, a few
  // candles of room on the right) instead of all its candles squeezed into the width. Display only.
  const TV_GRID = { light: '#f0f3fa', dark: 'rgba(255,255,255,0.045)', midnight: 'rgba(255,255,255,0.05)', pro: 'rgba(255,255,255,0.045)' };
  const tvLook = (t, k) => ({ layout: { background: { type: 'solid', color: t.bg }, textColor: t.text, fontSize: 12 },
    grid: { vertLines: { visible: false, color: TV_GRID[k] || TV_GRID.dark }, horzLines: { visible: false, color: TV_GRID[k] || TV_GRID.dark } },   // no grid lines (owner, 26 Nov 2026: "the white grids I want them out")
    crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: '#9598a1', width: 1, style: LW.LineStyle.LargeDashed, labelBackgroundColor: '#131722' }, horzLine: { color: '#9598a1', width: 1, style: LW.LineStyle.LargeDashed, labelBackgroundColor: '#131722' } },
    rightPriceScale: { borderVisible: true, borderColor: t.border }, leftPriceScale: { borderVisible: false, borderColor: t.border }, timeScale: { borderVisible: true, borderColor: t.border, rightOffset: 8, minBarSpacing: 0.5 },
    kineticScroll: { mouse: true, touch: true }, handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true } });
  const tvView = (chart, n) => { if (!chart || !(n > 0)) return; try { const w = chart.timeScale().width() || 600, k = Math.max(50, Math.min(220, Math.round(w / 8)));
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(-2, n - k), to: n + Math.max(6, Math.round(k * 0.1)) }); } catch (e) {} };
  window.msTvView = tvView;
  // chart colours chosen by the member (12 Nov 2026, owner: "let me choose colour background and candle"; Style → Colours):
  // localStorage ms-colors { bg, up, dn, ln }; a missing key keeps the theme's own colour
  let CUS = {}; try { CUS = JSON.parse(localStorage.getItem('ms-colors') || '{}') || {}; } catch (e) { CUS = {}; }
  const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
  const lumOf = (h) => { const n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  // paper look (24 Nov 2026, owner's screenshot: "want my charts with these colors"): a light chart with grey rising and black
  // falling candles, black borders and wicks, on every theme. It is the chart's own colours (ms-colors, flag mono), switched on
  // once per device (ms-paper-v1); "Theme colours" in Style goes back to the page theme's chart. Display only.
  const PAPER = { bg: '#f7f8fa', up: '#c9ccd2', dn: '#131722', mono: true };
  const MONO = { upColor: '#c9ccd2', downColor: '#131722', borderUpColor: '#131722', borderDownColor: '#131722', wickUpColor: '#131722', wickDownColor: '#131722' };
  try { if (!localStorage.getItem('ms-paper-v1')) { localStorage.setItem('ms-paper-v1', '1'); if (!localStorage.getItem('ms-colors')) { CUS = Object.assign({}, PAPER); localStorage.setItem('ms-colors', JSON.stringify(CUS)); } } } catch (e) {}
  // is the chart itself light? (its own background when the member chose one, else the page theme)
  const chartLight = window.msChartLight = () => hexOk(CUS.bg) ? lumOf(CUS.bg) > 0.35 : G.theme === 'light';
  // a chart with its own background: that colour, an ink that reads on it, and the light grid on a light one
  const cusLook = (chart) => { if (!chart || !hexOk(CUS.bg)) return; const lt = lumOf(CUS.bg) > 0.35; try { chart.applyOptions({ layout: { background: { type: 'solid', color: CUS.bg }, textColor: lt ? '#3b4252' : '#a7b0c2' },
    grid: { vertLines: { visible: false, color: lt ? '#e9ecf1' : TV_GRID.dark }, horzLines: { visible: false, color: lt ? '#e9ecf1' : TV_GRID.dark } }, rightPriceScale: { borderColor: lt ? '#d9dde4' : '#273042' }, leftPriceScale: { borderVisible: false }, timeScale: { borderColor: lt ? '#d9dde4' : '#273042' } }); } catch (e) {} };
  const candleCols = () => { const K = themeCols(); if (CUS.mono && CUS.up === PAPER.up && CUS.dn === PAPER.dn) return MONO; if (!hexOk(CUS.up) && !hexOk(CUS.dn)) return K;
    const u = hexOk(CUS.up) ? CUS.up : K.upColor, d = hexOk(CUS.dn) ? CUS.dn : K.downColor;
    return { upColor: u, downColor: d, borderUpColor: u, borderDownColor: d, wickUpColor: u, wickDownColor: d }; };
  const themeCols = () => G.theme === 'light'
    ? { upColor: '#c9ccd2', downColor: '#131722', borderUpColor: '#131722', borderDownColor: '#131722', wickUpColor: '#131722', wickDownColor: '#131722' }
    : { upColor: UPC, downColor: DNC, borderUpColor: UPC, borderDownColor: DNC, wickUpColor: UPC, wickDownColor: DNC };
  const Z = {
    sell: { fill: 'rgba(242,54,69,0.20)', stroke: 'rgba(178,40,51,0.85)', cf: 'rgba(242,54,69,0.30)', line: '#f23645' },
    buy:  { fill: 'rgba(8,153,129,0.16)', stroke: 'rgba(6,122,103,0.85)', cf: 'rgba(8,153,129,0.28)', line: '#089981' },
    vr:   { fill: 'rgba(255,152,0,0.18)', stroke: 'rgba(224,134,0,0.9)' },
    htf:  'rgba(41,98,255,0.85)', proj: '#2962ff',
  };
  const G = { theme: ['dark', 'light', 'midnight', 'pro'].indexOf(document.documentElement.dataset.theme) >= 0 ? document.documentElement.dataset.theme : 'dark', show: { bo: true, hist: true, ibos: true, origin: true, cf: true, vr: true, next: true, htf: true, cycle: true, mosha: true, zones: true, plan: true, detail: false, sess: true, news: true, replica: true }, risk: 100, alerts: false, plan: null, prev: null, sel: null, prevStates: {}, planKey: '',
    offset: 0, spot: null, source: '', live: false, csv: false }; try { G.ha = localStorage.getItem('ms-ha') === '1'; G.cs = ['line', 'both', 'range'].includes(localStorage.getItem('ms-cs')) ? localStorage.getItem('ms-cs') : 'candles'; G.log = localStorage.getItem('ms-log') === '1'; G.mode = ['ict', 'clean'].includes(localStorage.getItem('ms-mode')) ? localStorage.getItem('ms-mode') : 'meridian'; } catch (e) { G.mode = 'meridian'; }
    if (document.documentElement.dataset.mode !== 'admin') G.mode = 'clean';   // guests: candles only; Meridian and ICT are members' (8 Nov)
  const $ = (id) => document.getElementById(id);
  const $o = (id) => document.getElementById(id) || { set textContent(v) {}, set className(v) {}, set innerHTML(v) {}, style: {} };
  // perf (8 Nov): toLocaleString builds a formatter on every call; one Intl formatter per decimals count gives the same text far cheaper
  const NF = {};
  const fmt = (v) => (v == null || !isFinite(v)) ? '—' : (NF[CUR.dec] || (NF[CUR.dec] = new Intl.NumberFormat('en-US', { minimumFractionDigits: CUR.dec, maximumFractionDigits: CUR.dec }))).format(v);
  const fmtI = (v, I) => { const c = CUR; CUR = I; try { return fmt(v); } finally { CUR = c; } };
  const FTIME = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ftime = (t) => FTIME.format(new Date((t - TZ) * 1000));

  // ─── Drawing overlay (series primitive) ───
  class Overlay {
    constructor() { this.items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] }; this.views = [new View(this, 'bottom'), new View(this, 'top')]; }
    attached(p) { this.chart = p.chart; this.series = p.series; this.req = p.requestUpdate; }
    detached() {}
    updateAllViews() {}
    paneViews() { return this.views; }
    set(items) { this.items = items; if (this.req) this.req(); }
  }
  class View {
    constructor(o, z) { this.o = o; this.z = z; }
    zOrder() { return this.z; }
    renderer() {
      const o = this.o, z = this.z;
      return { draw(target) {
        const run = (ctx) => { try { paint(o, z, ctx); } catch (err) { /* not laid out yet */ } };
        if (target.useMediaCoordinateSpace) target.useMediaCoordinateSpace((s) => run(s.context));
        else target.useBitmapCoordinateSpace((s) => { s.context.save(); s.context.scale(s.horizontalPixelRatio, s.verticalPixelRatio); run(s.context); s.context.restore(); });
      } };
    }
  }
  // a colour mixed over a background at a share (hex or rgb[a] in, rgb out; null when a colour cannot be read): the label tags
  const rgbOf = (c) => { if (!c) return null; let m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : null; };
  const mixOn = window.msMixOn = (c, bg, a) => { const f = rgbOf(c), b = rgbOf(bg); if (!f || !b) return null; return `rgb(${f.map((v, i) => Math.round(b[i] + (v - b[i]) * a)).join(',')})`; };
  function paint(o, z, ctx) {
    if (!o.chart || !o.series) return;
    const ts = o.chart.timeScale(), s = o.series;
    const X = (l) => ts.logicalToCoordinate(l), Y = (p) => s.priceToCoordinate(p);
    const it = o.items, t = Object.assign({}, THEMES[G.theme], hexOk(CUS.bg) ? { bg: CUS.bg } : {});   // 27 Nov 2026: label backings take the chart's own background (the paper look on a dark page)
    ctx.font = '600 11px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';   // the page's own type (was Trebuchet)
    if (z === 'bottom') {
      const HH = ctx.canvas.height / (window.devicePixelRatio || 1);
      const CWd = ctx.canvas.width / (window.devicePixelRatio || 1), seenD = new Set();   // a day off either edge is not drawn: they all landed on one column and made a dark line
      (it.days || []).forEach((i) => { const x = X(i - 0.5); if (x === null || x < 1 || x > CWd - 1 || seenD.has(Math.round(x))) return; seenD.add(Math.round(x)); ctx.strokeStyle = chartLight() ? 'rgba(20,30,50,0.07)' : 'rgba(200,210,230,0.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, HH); ctx.stroke(); });
      const vrow = []; o._vr = [];
      (it.vlines || []).forEach((v) => {
        const x = X(v.l); if (x === null) return;
        ctx.strokeStyle = v.color; ctx.lineWidth = 1; ctx.setLineDash(v.news ? [2, 3] : [4, 4]);
        ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, HH); ctx.stroke(); ctx.setLineDash([]);
        if (v.text) { ctx.save(); ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, sans-serif';
          const w = ctx.measureText(v.text).width, x1 = x + 4; let row = v.news ? 1 : 0; while (vrow.some((q) => q.row === row && x1 < q.x2 + 6 && x1 + w > q.x1 - 6) && row < 5) row++; vrow.push({ row, x1, x2: x1 + w });
          const ty = 40 + row * 14; ctx.globalAlpha = 0.86; ctx.fillStyle = t.bg; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x1 - 3, ty - 10, w + 6, 14, 3); ctx.fill(); } else ctx.fillRect(x1 - 3, ty - 10, w + 6, 14);
          o._vr.push({ x1: x1 - 3, x2: x1 + w + 3, y1: ty - 11, y2: ty + 4 });
          ctx.globalAlpha = 1; ctx.fillStyle = v.color; ctx.textAlign = 'left'; ctx.fillText(v.text, x1, ty); ctx.restore(); }
      });
      // markings upgrade (7 Nov): zones fade toward the open end, crisp hairline edges, rounded small boxes, a clean risk/reward tool
      const rgba = (c, a) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return c; const q = m[1].split(',').map((v) => v.trim()); return `rgba(${q[0]},${q[1]},${q[2]},${a})`; };
      const alpha = (c) => { const m = /rgba\(([^)]+)\)/.exec(c || ''); return m ? +m[1].split(',')[3] : 1; };
      const hline = (xa, xb, y) => { ctx.beginPath(); ctx.moveTo(xa, Math.round(y) + 0.5); ctx.lineTo(xb, Math.round(y) + 0.5); ctx.stroke(); };
      const rrect = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect && r) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
      for (const b of it.boxes) {
        let x1 = X(b.l1), x2 = X(b.l2); const y1 = Y(b.hi), y2 = Y(b.lo);
        if ([x1, x2, y1, y2].some((v) => v === null)) continue;
        const w = x2 - x1, h = y2 - y1, k = b.kind;
        if (k === 'origin' || k === 'htf') {
          const base = b.fill || rgba(b.stroke, 0.09), a = alpha(base) * (k === 'htf' ? 1 : 0.5), g = ctx.createLinearGradient(x1, 0, x2, 0);
          g.addColorStop(0, rgba(base, a * 1.15)); g.addColorStop(b.open ? 0.6 : 1, rgba(base, a * 0.8)); g.addColorStop(1, rgba(base, b.open ? a * 0.12 : a * 0.8));
          ctx.fillStyle = g; ctx.fillRect(x1, y1, w, h);
          const sg = ctx.createLinearGradient(x1, 0, x2, 0), sc = k === 'htf' ? b.stroke : b.stroke;
          sg.addColorStop(0, sc); sg.addColorStop(b.open ? 0.7 : 1, sc); sg.addColorStop(1, b.open ? rgba(sc, 0.1) : sc);
          ctx.strokeStyle = sg; ctx.lineWidth = k === 'htf' ? 1.25 : 1; ctx.setLineDash(k === 'htf' ? [6, 4] : []);
          hline(x1, x2, y1); hline(x1, x2, y2);
          ctx.beginPath(); ctx.moveTo(Math.round(x1) + 0.5, y1); ctx.lineTo(Math.round(x1) + 0.5, y2); ctx.stroke();
          if (!b.open) { ctx.beginPath(); ctx.moveTo(Math.round(x2) + 0.5, y1); ctx.lineTo(Math.round(x2) + 0.5, y2); ctx.stroke(); }
          ctx.setLineDash([]);
        } else if (k === 'rw' || k === 'rk') {
          ctx.fillStyle = rgba(b.fill, k === 'rw' ? 0.17 : 0.15); rrect(x1, y1, w, h, 3); ctx.fill();
          ctx.strokeStyle = rgba(b.stroke, 0.55); ctx.lineWidth = 1;
          const ey = Y(b.entry), far = Math.abs(ey - y1) < 1 ? y2 : y1;   // the edge away from entry is the target / stop
          hline(x1, x2, far);
          if (ey !== null) { ctx.strokeStyle = 'rgba(140,150,170,0.9)'; ctx.lineWidth = 1.5; hline(x1, x2, ey); }
        } else {   // chart visual pass (28 Nov 2026): a lighter fill, a soft hairline, and a 2 px edge in the zone's colour at its start
          ctx.fillStyle = rgba(b.fill, alpha(b.fill) * 0.55); rrect(x1, y1, w, h, 3); ctx.fill();
          ctx.strokeStyle = rgba(b.stroke, Math.min(0.55, alpha(b.stroke))); ctx.lineWidth = 1; rrect(Math.round(x1) + 0.5, Math.round(y1) + 0.5, Math.round(w), Math.round(h), 3); ctx.stroke();
          if (h > 4 && w > 3) { ctx.fillStyle = rgba(b.stroke, Math.min(0.9, alpha(b.stroke))); rrect(Math.round(x1), y1 + 1, 2, h - 2, 1); ctx.fill(); }
        }
      }
      if (!o.allBottom) return;   // screenshots only capture the bottom layer: draw everything there while saving
    } else if (o.allBottom) return;
    const texts = [];
    (it.segs || []).forEach((sg) => {
      const x1 = X(sg.l1), x2 = X(sg.l2), y1 = Y(sg.p1), y2 = Y(sg.p2);
      if ([x1, x2, y1, y2].some((v) => v === null)) return;
      ctx.strokeStyle = sg.color; ctx.lineWidth = sg.w || 1.5; ctx.setLineDash(sg.dash ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      if (sg.arrow) { const a = Math.atan2(y2 - y1, x2 - x1), h = 10; ctx.fillStyle = sg.color; ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45)); ctx.lineTo(x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
        if (sg.text) texts.push({ pr: 0.5, x: x2 + 8, y: y2 + (y2 > y1 ? 14 : -6), align: 'left', text: sg.text, color: sg.color }); }
    });
    it.lines.forEach((ln, k) => {
      const x1 = X(ln.l1), x2 = X(ln.l2), y = Y(ln.p);
      if ([x1, x2, y].some((v) => v === null)) return;
      ctx.strokeStyle = ln.color; ctx.lineWidth = ln.w || 1.6; ctx.lineCap = 'round'; ctx.setLineDash(ln.dash ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, Math.round(y) + 0.5); ctx.lineTo(x2, Math.round(y) + 0.5); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
      if (ln.bo) {   // where the break happened: a ringed dot at the breaking candle, a small tick at the level's start
        ctx.fillStyle = t.bg; ctx.beginPath(); ctx.arc(x2, Math.round(y) + 0.5, 4.5, 0, 7); ctx.fill();
        ctx.fillStyle = ln.color; ctx.beginPath(); ctx.arc(x2, Math.round(y) + 0.5, 3, 0, 7); ctx.fill();
        ctx.strokeStyle = ln.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, Math.round(y) - 3.5); ctx.lineTo(x1, Math.round(y) + 4.5); ctx.stroke();
      }
      // label the middle of the part of the line on screen (a line that starts off the left edge put its word at the edge, cut)
      const cw = ctx.canvas.width / (window.devicePixelRatio || 1), vx1 = Math.max(x1, 24), vx2 = Math.min(x2, cw - 24);
      if (ln.text) texts.push({ pr: 3 - k / 1000, text: ln.text, x: vx2 > vx1 ? (vx1 + vx2) / 2 : (x1 + x2) / 2, y: ln.below ? y + 14 : y - 6, align: 'center', color: ln.color });
    });
    if (it.path.length > 1) {
      ctx.strokeStyle = Z.proj; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath();
      it.path.forEach((p, k) => { const x = X(p.l), y = Y(p.p); if (x === null || y === null) return; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
      const a = it.path[it.path.length - 2], b = it.path[it.path.length - 1];
      const ax = X(a.l), ay = Y(a.p), bx = X(b.l), by = Y(b.p);
      if ([ax, ay, bx, by].every((v) => v !== null)) {
        const ang = Math.atan2(by - ay, bx - ax);
        ctx.fillStyle = Z.proj; ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - 11 * Math.cos(ang - 0.4), by - 11 * Math.sin(ang - 0.4));
        ctx.lineTo(bx - 11 * Math.cos(ang + 0.4), by - 11 * Math.sin(ang + 0.4)); ctx.fill();
      }
    }
    // chart visual pass (28 Nov 2026): "now" = a ringed dot on the last candle's close, in the chart's own ink (display only)
    try { const D = s.data ? s.data() : null, L = D && D.length ? D[D.length - 1] : null, c = L && (L.close != null ? L.close : L.value);
      if (c != null && it.nowDot !== false) { const x = X(D.length - 1), y = Y(c);
        if (x !== null && y !== null) { const ink = chartLight() ? '#131722' : '#e6e9ef'; ctx.fillStyle = mixOn(ink, t.bg, 0.16) || t.bg; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 7); ctx.fill();
          ctx.fillStyle = t.bg; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill(); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill(); } } } catch (e) {}
    for (const lb of it.labels) {
      const x = X(lb.l), y = Y(lb.p);
      if (x === null || y === null) continue;
      texts.push(lb.pill ? { pr: 0, pill: true, text: lb.text, x, y: y + (lb.dy || 0), bg: lb.bg }
        : { pr: 1, text: lb.text, x: x + (lb.dx || 0), y: y + (lb.dy || 0), align: lb.align || 'left', color: lb.color || t.text });
    }
    // Draw the most important text first and skip anything that would sit on top of it
    const taken = (o._vr || []).slice(), W = ctx.canvas.width / (window.devicePixelRatio || 1);
    const hit = (r) => taken.some((q) => r.x1 < q.x2 && r.x2 > q.x1 && r.y1 < q.y2 && r.y2 > q.y1);
    const HH2 = ctx.canvas.height / (window.devicePixelRatio || 1);
    taken.push({ x1: W - 64, x2: W + 1, y1: HH2 - 50, y2: HH2 + 1 });   // the chart's own buttons sit in the lower right corner
    texts.sort((a, b) => a.pr - b.pr).forEach((tx) => {
      const w = ctx.measureText(tx.text).width + (tx.pill ? 12 : 0);
      let x1 = tx.pill || tx.align === 'center' ? tx.x - w / 2 : tx.align === 'right' ? tx.x - w : tx.x;
      if (x1 + w > W - 6) x1 = W - 6 - w;   // keep labels inside the plot instead of running under the price scale
      if (x1 < 4) x1 = 4;
      if (x1 + w < 0 || x1 > W) return;
      let y = tx.y, r = null;
      for (const dy of [0, -15, 15, -30, 30, 45, 60]) {   // nudge a clashing label up or down before giving up on it
        const yy = tx.y + dy, rr = { x1: x1 - 3, x2: x1 + w + 3, y1: yy - 11, y2: yy + (tx.pill ? 9 : 4) };
        if (rr.y1 < 30 || rr.y2 > HH2 - 2) continue;   // the top strip belongs to the OHLC readout
        if (!hit(rr)) { y = yy; r = rr; break; }
      }
      if (!r && tx.pill) r = { x1: x1 - 3, x2: x1 + w + 3, y1: tx.y - 11, y2: tx.y + 9 };   // pills always show; they only move when a free spot exists
      if (!r) return;
      taken.push(r);
      if (tx.pill) {
        ctx.fillStyle = tx.bg; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x1, y - 10, w, 18, 9); else ctx.rect(x1, y - 10, w, 18);
        ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.fillText(tx.text, x1 + 6, y + 3);
      } else {
        // chart visual pass (28 Nov 2026): a label is a small tag tinted with its own colour over the chart's background, so it
        // reads over candles and zones and says which mark it belongs to; the text colour is the mark's own
        const col = chartLight() && tx.color === '#9aa4b8' ? '#5d6577' : tx.color, tint = mixOn(col, t.bg, 0.13);
        ctx.save(); ctx.globalAlpha = 0.94; ctx.fillStyle = tint || t.bg; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x1 - 4, y - 12, w + 8, 17, 4); else ctx.rect(x1 - 4, y - 12, w + 8, 17);
        ctx.fill(); ctx.restore();
        ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(tx.text, x1, y);
      }
    });
  }

  // ─── Data feed ───
  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return r.json();
  }
  // Kraken allows about one public request per second: queue them and retry when it says slow down
  let krakenChain = Promise.resolve();
  function krakenGet(url, urgent) {
    if (urgent) return (async () => {   // the trade viewer: someone is waiting on it, so skip the background queue (still backs off when Kraken says slow down)
      for (let a = 0; a < 4; a++) { const j = await getJSON(url); if (j && j.error && j.error.length && /too many|rate limit/i.test(j.error[0])) { await new Promise((r) => setTimeout(r, 1200 * (a + 1))); continue; } return j; }
      throw new Error('Kraken: too many requests');
    })();
    const run = krakenChain.then(async () => {
      for (let a = 0; a < 4; a++) {
        const j = await getJSON(url);
        if (j && j.error && j.error.length && /too many|rate limit/i.test(j.error[0])) { await new Promise((r) => setTimeout(r, 1500 * (a + 1))); continue; }
        return j;
      }
      throw new Error('Kraken: too many requests');
    });
    krakenChain = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1100)));
    return run;
  }
  // OANDA (broker-grade spot gold and forex) through the site's own /md proxy, which holds the token. Only on the Vercel site;
  // a 503 means no token is set, so the page stops asking and uses the exchange feeds below for the rest of the visit.
  const MD = { base: /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? '/md/' : null, on: null };
  // TradingView symbols for each market (OANDA for spot/CFDs, Binance for crypto) and its interval codes
  const TV_SYM = { xau: 'OANDA:XAUUSD', xag: 'OANDA:XAGUSD', eurusd: 'OANDA:EURUSD', gbpusd: 'OANDA:GBPUSD', audusd: 'OANDA:AUDUSD', usdcad: 'OANDA:USDCAD', usdchf: 'OANDA:USDCHF', usdjpy: 'OANDA:USDJPY', nas100: 'OANDA:NAS100USD', spx500: 'OANDA:SPX500USD', btc: 'BINANCE:BTCUSDT', eth: 'BINANCE:ETHUSDT', sol: 'BINANCE:SOLUSDT', xrp: 'BINANCE:XRPUSDT' };
  const TV_INT = { '1d': 'D', '4h': '240', '1h': '60', '15m': '15', '5m': '5', '1m': '1' };
  const tvSym = (I) => TV_SYM[Object.keys(INSTRUMENTS).find((k) => INSTRUMENTS[k] === I)] || `OANDA:${String(I.label).replace(/\W/g, '')}`;
  const tvUrl = (I, tf) => `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSym(I))}${tf ? `&interval=${TV_INT[tf.id] || '60'}` : ''}`;
  window.msTvUrl = (key, tfId) => tvUrl(INSTRUMENTS[key] || INST, TFS.find((t) => t.id === tfId));
  const marketClosedNow = () => { if (CUR.group === 'Crypto') return false; const d = new Date(), wd = d.getUTCDay(), h = d.getUTCHours(); return wd === 6 || (wd === 0 && h < 22) || (wd === 5 && h >= 21); };
  async function mdBars(I, tf, q) {
    if (!I.md || !MD.base || MD.on === false) return null;
    try {
      const j = await getJSON(`${location.origin}${MD.base}bars?sym=${I.md}&tf=${tf.id}&${q}`);
      if (j && Array.isArray(j.bars) && j.bars.length) { MD.on = true; return j.bars; }
    } catch (e) { if (/ 503$/.test(e.message)) MD.on = false; }
    return null;
  }
  async function fetchBars(tf, I = INST, lim = BARS, urgent = false) {
    const errs = [];
    { const b = await mdBars(I, tf, `n=${lim}`); if (b) return { src: 'OANDA', bars: b }; }
    if (I.binance) try {
      let out = [], end = null;
      while (out.length < lim) {
        const n = Math.min(1000, lim - out.length);
        const raw = await getJSON(`https://api.binance.com/api/v3/klines?symbol=${I.binance}&interval=${tf.binance}&limit=${n}${end ? `&endTime=${end}` : ''}`);
        if (!Array.isArray(raw) || !raw.length) break;
        out = raw.map((k) => ({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4] })).concat(out);
        if (raw.length < n) break;
        end = raw[0][0] - 1;
      }
      if (out.length) return { src: 'Binance', bars: out };
    } catch (e) { errs.push(((m) => m.indexOf('Binance') === 0 ? m : 'Binance: ' + m)(String(e.message || 'blocked'))); }
    if (I.kraken) try {
      const j = await krakenGet(`https://api.kraken.com/0/public/OHLC?pair=${I.kraken}&interval=${tf.kraken}`, urgent);
      const key = j.result && Object.keys(j.result).find((k) => k !== 'last');
      const rows = key ? j.result[key] : null;
      if (j.error && j.error.length) throw new Error(`Kraken: ${j.error[0]}`);
      if (Array.isArray(rows) && rows.length) return { src: 'Kraken', bars: rows.slice(-lim).map((k) => ({ time: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4] })) };
    } catch (e) { errs.push(((m) => m.indexOf('Kraken') === 0 ? m : 'Kraken: ' + m)(String(e.message || 'blocked'))); }
    if (I.bitstamp) try {
      const j = await getJSON(`https://www.bitstamp.net/api/v2/ohlc/${I.bitstamp}/?step=${tf.sec}&limit=${Math.min(lim, 1000)}`);
      const rows = j && j.data && j.data.ohlc;
      if (Array.isArray(rows) && rows.length) return { src: 'Bitstamp', bars: rows.map((k) => ({ time: +k.timestamp, open: +k.open, high: +k.high, low: +k.low, close: +k.close })).sort((a, b) => a.time - b.time) };
    } catch (e) { errs.push(((m) => m.indexOf('Bitstamp') === 0 ? m : 'Bitstamp: ' + m)(String(e.message || 'blocked'))); }
    throw new Error((errs.length > 1 && errs.every((m) => /failed to fetch|load failed|networkerror/i.test(m)) ? errs.map((m) => m.split(':')[0]).join(', ') + ': no response' : errs.join(' · ')) || 'No data source answered');
  }
  async function refreshSpot() {
    if (G.source === 'OANDA') { if (G.offset) { G.offset = 0; Object.values(panes).forEach((p) => p.raw && p.rebuild(true)); } return; }   // OANDA is already XAU/USD spot
    try {
      const j = await getJSON('https://api.gold-api.com/price/XAU');
      if (j && isFinite(+j.price)) { G.spot = +j.price; recomputeOffset(); }
    } catch (e) { /* keep last offset */ }
  }
  function recomputeOffset() {
    const m1 = panes['1m'].raw, ref = m1 && m1.length ? m1[m1.length - 1].close : null;
    if (G.spot && ref) {
      const off = G.spot - ref;
      if (Math.abs(off) < 150 && Math.abs(off - G.offset) > 0.05) { G.offset = off; Object.values(panes).forEach((p) => p.raw && p.rebuild(true)); }
    }
  }

  // ─── Gold replica (the Council's live gold setup, rebuilt from the trader's marked trades) ───
  // Same rules as council/trader.mjs replicaSignals: a leg of at least 2 M15 ATRs in the last 3 h or 6 h, then an M5 close
  // back through the last 1-candle swing against it (the CHoCH). Pass = clear of live H1 Origins or a ★ engulfing at the
  // extreme (the platform's engulfing at PDH/PDL, the Asia high/low or a $50/$100 level), a stop of at least one M15 ATR, and (v5)
  // against the H4 trend.
  // Trade: market at the CHoCH, stop just past the extreme, target 2R, out after 48 h.
  function repEngulfs(bars, bull) {
    const out = [], body = bars.map((c) => Math.abs(c.close - c.open));
    for (let i = 1; i < bars.length; i++) {
      const p = bars[i - 1], c = bars[i], st = Math.max(0, i - 20), avg = body.slice(st, i).reduce((a, b) => a + b, 0) / (i - st);
      if (body[i] < avg || body[i] < body[i - 1]) continue;
      const eps = Math.max(0.05, body[i - 1] * 0.15), pT = Math.max(p.open, p.close), pB = Math.min(p.open, p.close);
      if (bull ? c.close > c.open && p.close < p.open && c.close >= pT && c.open <= pB + eps : c.close < c.open && p.close > p.open && c.close <= pB && c.open >= pT - eps) out.push({ i, p, c });
    }
    return out;
  }
  function repLevels(H1, M15, t) {
    const d0 = Math.floor(t / 86400) * 86400, L = [];
    const prev = H1.filter((b) => b.time >= d0 - 86400 && b.time < d0);
    if (prev.length) L.push(Math.max(...prev.map((b) => b.high)), Math.min(...prev.map((b) => b.low)));
    if (t >= d0 + 7 * 3600) { const asia = M15.filter((b) => b.time >= d0 && b.time < d0 + 7 * 3600); if (asia.length) L.push(Math.max(...asia.map((b) => b.high)), Math.min(...asia.map((b) => b.low))); }
    return L;
  }
  // B5/B15/H1: closed candles (UTC times, spot prices). Returns the signals firing on the newest closed M5 candle (or the one before).
  function repSignals(B5, B15, H1) {
    const out = [];
    if (B5.length < 90 || B15.length < 20) return out;
    const atr = (() => { const b = B15.slice(-15); let s = 0; for (let i = 1; i < b.length; i++) s += Math.max(b[i].high - b[i].low, Math.abs(b[i].high - b[i - 1].close), Math.abs(b[i].low - b[i - 1].close)); return s / (b.length - 1); })();
    for (const L of [36, 72]) {
      const base = B5.length - (L + 8), bars = B5.slice(base), n = bars.length;
      for (const sell of [false, true]) {
        const x = (b) => sell ? b.high : -b.low, y = (b) => sell ? -b.low : b.high;
        let iS = n - 1; for (let j = n - 1; j >= n - L; j--) if (y(bars[j]) > y(bars[iS])) iS = j;
        let iE = iS; for (let j = iS + 1; j < n; j++) if (x(bars[j]) > x(bars[iE])) iE = j;
        const ext = sell ? bars[iE].high : bars[iE].low, start = sell ? bars[iS].low : bars[iS].high;
        if (iS === iE || Math.abs(start - ext) < 2 * atr) continue;
        const piv = (j, hi) => j - 1 >= 0 && j + 1 < n && (hi ? bars[j - 1].high <= bars[j].high && bars[j + 1].high < bars[j].high : bars[j - 1].low >= bars[j].low && bars[j + 1].low > bars[j].low);
        let iP = -1; for (let j = iE - 1; j > iS; j--) if (piv(j, !sell)) { iP = j; break; }
        const lvl = iP >= 0 ? (sell ? bars[iP].low : bars[iP].high) : start;
        let iC = -1; for (let j = iE + 1; j < n; j++) if (sell ? bars[j].close < lvl : bars[j].close > lvl) { iC = j; break; }
        if (iC < 0 || iC < n - 2) continue;
        let peg = false, star = false, eg = null; const lv = repLevels(H1, B15, bars[n - 1].time + 300);
        for (const [B, look, sec] of [[B5, 24, 300], [B15, 8, 900]]) {
          const bb = B.slice(-(look + 25));
          for (const { i, p, c } of repEngulfs(bb, !sell)) {
            if (i < bb.length - look) continue;
            if (Math.abs((sell ? Math.max(p.high, c.high) : Math.min(p.low, c.low)) - ext) > 0.5 * atr) continue;
            const mid = (c.high + c.low) / 2, st = lv.concat([Math.round(mid / 100) * 100, Math.round(mid / 50) * 50]).some((l) => Math.abs(mid - l) <= mid * 0.0012);
            peg = true; if (st) star = true;
            if (!eg || (st && !eg.star)) eg = { t0: p.time, t1: c.time + sec, lo: Math.min(p.low, c.low), hi: Math.max(p.high, c.high), star: st };
          }
        }
        out.push({ sell, ext, lvl, start, atr, L, peg, star, eg, iS: base + iS, iE: base + iE, iP: iP >= 0 ? base + iP : base + iS, iC: base + iC, tc: bars[iC].time });
      }
    }
    return out;
  }
  // every replica signal of the last 24 h on the gold M5 candles, judged the way the Trader judges it, with its outcome
  const REP = { key: '', sigs: [] };
  function replicaScan() {
    const p5 = panes['5m'], p15 = panes['15m'], p1 = panes['1h'];
    if (instKey !== 'xau' || !p5 || !p15 || !p1 || !p5.raw || !p15.raw || !p1.raw) return [];
    const off = G.offset, sp = (a) => a.map((b) => ({ time: b.time, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off }));
    const R5 = sp(p5.raw.slice(0, -1)), R15 = sp(p15.raw), R1 = sp(p1.raw);
    const key = `${R5.length}|${R5.length && R5[R5.length - 1].time}|${off.toFixed(2)}|${R15.length}|${R1.length}`;
    if (key === REP.key) return REP.sigs;
    const sigs = [], seen = new Set(), from = Math.max(90, R5.length - 288);
    for (let j = from; j <= R5.length; j++) {
      const tEnd = R5[j - 1].time + 300, B5 = R5.slice(0, j), B15 = R15.filter((b) => b.time + 900 <= tEnd), H1 = R1.filter((b) => b.time + 3600 <= tEnd);
      for (const g of repSignals(B5, B15, H1)) {
        const id = `${g.sell ? 's' : 'b'}|${g.tc}`; if (seen.has(id)) continue; seen.add(id);
        const iF = j - 1, entry = R5[iF].close, buf = Math.max(0.1 * g.atr, 0.3), stop = g.sell ? g.ext + buf : g.ext - buf, r0 = Math.abs(entry - stop);
        if (!(r0 > 0) || (g.sell ? entry >= stop : entry <= stop)) continue;
        let h1clear = true; try { const A = msAnalyze(R1.filter((b) => b.time <= tEnd), 6); h1clear = !A.events.some((e) => e.endIdx == null && e.top > e.bot && entry <= e.top && entry >= e.bot); } catch (e) {}
        let h4t = 0; try { const p4 = panes['4h']; if (p4 && p4.raw) h4t = msAnalyze(sp(p4.raw.filter((b) => b.time + 14400 <= tEnd)), 6).trend; } catch (e) {}
        const riskAtr = r0 / g.atr, v4 = (h1clear || g.star) && riskAtr >= 1, h4against = h4t === (g.sell ? 1 : -1), pass = v4 && h4against, t1 = entry + (g.sell ? -2 : 2) * r0;
        let res = null, iX = null;
        for (let k = iF + 1; k < R5.length; k++) {
          const b = R5[k];
          if (g.sell ? b.high >= stop : b.low <= stop) { res = -1; iX = k; break; }
          if (g.sell ? b.low <= t1 : b.high >= t1) { res = 2; iX = k; break; }
          if (b.time >= R5[iF].time + 48 * 3600) { res = +((g.sell ? entry - b.close : b.close - entry) / r0).toFixed(2); iX = k; break; }
        }
        sigs.push({ ...g, iF, entry, stop, t1, r0, riskAtr, h1clear, v4, pass, res, iX, t: tEnd });
      }
    }
    REP.key = key; REP.sigs = sigs;
    return sigs;
  }
  // the M5 markup: leg, CHoCH, engulfing at the extreme, the trade boxes and the result
  function replicaItems(items, bars) {
    if (!G.show.replica || instKey !== 'xau') return;
    const sigs = replicaScan(), n = bars.length, ix = (t) => { const k = bars.findIndex((b) => b.time - TZ >= t); return k < 0 ? n : k; };
    let live = []; try { live = (COUNCIL.trades || []).filter((x) => x.k === 'replica' && x.market === 'xau'); } catch (e) {}
    sigs.filter((s, k) => s.pass || k === sigs.length - 1).slice(-4).forEach((s, k, arr) => {
      const lastOne = k === arr.length - 1, sell = s.sell, col = sell ? '#f23645' : '#089981', fade = s.pass ? 1 : 0.45;
      const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
      items.segs.push({ l1: s.iS, p1: s.start, l2: s.iE, p2: s.ext, color: rgba('#8a94a8', 0.9 * fade), dash: true });
      items.labels.push({ l: s.iS, p: s.start, dy: sell ? 14 : -6, align: 'center', text: `${s.L === 36 ? '3 h' : '6 h'} leg`, color: rgba('#8a94a8', fade) });
      items.lines.push({ l1: s.iP, l2: s.iC, p: s.lvl, color: rgba('#7b61ff', fade), w: 1.5, text: PUB ? 'Signal' : 'CHoCH M5', below: !sell });
      if (s.eg) {
        const l1 = ix(s.eg.t0) - 0.5, l2 = ix(s.eg.t1) - 0.5;
        items.boxes.push({ l1, l2, lo: s.eg.lo, hi: s.eg.hi, fill: rgba('#f0a500', 0.18 * fade), stroke: rgba('#e08600', fade) });
        items.labels.push({ l: (l1 + l2) / 2, p: sell ? s.eg.hi : s.eg.lo, dy: sell ? -6 : 15, align: 'center', text: s.eg.star ? 'EG ★' : 'EG', color: rgba('#e08600', fade) });
      }
      const real = live.find((x) => x.side === (sell ? 'sell' : 'buy') && Math.abs(x.opened - s.t) <= 900);
      const entry = real ? real.entry : s.entry, stop = real ? real.stop : s.stop, t1 = real ? real.t1 : s.t1;
      const l1 = s.iF + 1, l2 = s.iX != null ? s.iX + 1 : Math.min(n + 12, l1 + 40);
      items.boxes.push({ l1, l2, lo: Math.min(entry, t1), hi: Math.max(entry, t1), fill: `rgba(8,153,129,${0.16 * fade})`, stroke: `rgba(6,122,103,${0.7 * fade})` });
      items.boxes.push({ l1, l2, lo: Math.min(entry, stop), hi: Math.max(entry, stop), fill: `rgba(242,54,69,${0.16 * fade})`, stroke: `rgba(178,40,51,${0.7 * fade})` });
      const tag = s.pass ? (real ? 'live' : 'passes') : s.v4 ? 'filtered: not against H4' : (s.riskAtr < 1 ? 'filtered: stop < 1 ATR' : 'filtered: inside H1 Origin');
      if (lastOne || s.pass) items.labels.push({ l: l1 + 1, dx: 2, p: t1, dy: sell ? 15 : -6, text: `Replica ${sell ? 'SELL' : 'BUY'} ${fmt(entry)} · ${tag}`, color: s.pass ? col : '#8a94a8' });
      if (s.res != null) items.labels.push({ l: s.iX, p: s.res > 0 ? t1 : s.res === -1 ? stop : entry, dy: (s.res > 0) === sell ? 15 : -6, align: 'center', text: s.res === 2 ? '✓ +2R' : s.res === -1 ? '✗ −1R' : `${s.res > 0 ? '+' : ''}${s.res}R (48 h)`, color: s.res > 0 ? '#089981' : '#f23645' });
      if (lastOne) P5pv.push(entry, stop, t1);
    });
  }
  let P5pv = [];

  // ICT session liquidity (Asia / London ranges, New York midnight open) and the 50% of yesterday, for a pane or the Split screen chart
  const etFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' });
  const et = (ts) => { const q = Object.fromEntries(etFmt.formatToParts(new Date(ts * 1000)).map((x) => [x.type, x.value])); return { h: +q.hour, d: `${q.year}-${q.month}-${q.day}` }; };
  // phones (owner: labels crowd at 390px): shorter titles on the price-axis labels of narrow charts
  const plT = (t, w) => (w && w < 480 ? { Invalidation: 'Inv.', 'NY midnight open': 'NY open', 'EQ (50% yesterday)': 'EQ 50%' }[t] || t : t);
  function ictSess(B, R, tf, items, PL, d, off) { const n = B.length;
    // session liquidity on intraday charts: today's (New York date) Asia 20:00-00:00 and London 02:00-05:00 ranges, the midnight open
    if (tf.sec <= 3600) {
      const today = et(R[n - 1].time).d; let asia = null, lon = null, mid = null, ai = -1, li = -1;
      for (let i = n - 1; i >= 0 && i > n - 1500; i--) { const q = et(R[i].time); const b = B[i];
        const isAsiaToday = (q.h >= 20 && et(R[i].time + 86400).d === today) || (q.h < 0); const isLon = q.d === today && q.h >= 2 && q.h < 5;
        if (q.d === today && q.h === 0 && mid == null) mid = { p: b.open, i }; if (q.d === today && q.h === 0) mid = { p: b.open, i };
        if (isAsiaToday) { asia = asia ? { hi: Math.max(asia.hi, b.high), lo: Math.min(asia.lo, b.low), i } : { hi: b.high, lo: b.low, i }; ai = i; }
        if (isLon) { lon = lon ? { hi: Math.max(lon.hi, b.high), lo: Math.min(lon.lo, b.low), i } : { hi: b.high, lo: b.low, i }; li = i; }
        if (q.d < today && q.h < 19) break; }
      if (asia) { items.lines.push({ l1: asia.i, l2: n + 3, p: asia.hi, color: 'rgba(156,39,176,0.8)', w: 1, dash: true, text: 'Asia high' }, { l1: asia.i, l2: n + 3, p: asia.lo, color: 'rgba(156,39,176,0.8)', w: 1, dash: true, text: 'Asia low', below: true }); }
      if (lon) { items.lines.push({ l1: lon.i, l2: n + 3, p: lon.hi, color: 'rgba(0,150,136,0.85)', w: 1, dash: true, text: 'London high' }, { l1: lon.i, l2: n + 3, p: lon.lo, color: 'rgba(0,150,136,0.85)', w: 1, dash: true, text: 'London low', below: true }); }
      if (mid) PL(mid.p, 'NY midnight open', 'rgba(255,152,0,0.85)', true);
    }
    // premium / discount: 50% of yesterday's range (from the daily chart)
    if (d && d.length > 2) { const day = Math.floor(Date.now() / 1000 / 86400) * 86400, pd = d.filter((b) => b.time < day).pop();
      if (pd) PL((pd.high + pd.low) / 2 + off, 'EQ (50% yesterday)', 'rgba(138,148,168,0.9)', true); }
  }
  // Meridian markup (structure breaks, origins, CF, 50% / VR, higher-timeframe origins, plan, next leg): shared by the panes and the
  // Split screen's free chart; own = the page's market (its plan and higher-timeframe origins apply), f = price formatter
  function merItems(bars, A, S, tf, items, f, own) { const n = bars.length; const fmt = f;
    const D = G.show.detail, low = tf.sec <= 900;
    // clean look (13 Nov 2026, owner: "too much labels"): one "BO" word on the last break and one "CF" on the last CF, nothing more
    const CL = document.documentElement.dataset.clean === '1';
    if (low) items.vlines = markerLines(bars, tf, D);
    if (tf.sec <= 3600) { items.days = []; for (let i = 1; i < n; i++) { const a = new Date((bars[i - 1].time - TZ) * 1000), b2 = new Date((bars[i].time - TZ) * 1000); if (a.getDate() !== b2.getDate()) items.days.push(i); } }
    const recent = A.events.slice(D ? -2 : -1), seen = new Set();
    const evs = A.events.slice(D ? (low ? -8 : -14) : (low ? -3 : -5));
    // earlier breaks (12 Nov 2026, owner: "it needs to show more previous data", the way Photon marks every break): every older
    // break in the loaded candles as a thin dashed line, BOS (with the trend) or ChoCh (the trend flipped); the recent ones above
    if (G.show.bo && G.show.hist !== false) A.events.slice(0, A.events.length - evs.length).forEach((e) => {
      const sell = e.dir < 0; items.lines.push({ l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: (sell ? Z.sell : Z.buy).line, w: 1, dash: true, text: e.structure ? 'ChoCh' : 'BOS', below: sell });
    });
    // internal breaks (12 Nov 2026, owner: "I'd like the iBOS as well", "I mean iBO", and a marked chart): every close beyond a
    // labelled swing (msInternal, the chart's own HH / HL / LH / LL swings) over the whole loaded history, every one an iBO with its
    // direction: in Mosha's terms a break of an internal swing is an i.BO, never a ChoCh (the external structure keeps the bias).
    // Thin dotted lines; a level the major structure already draws is skipped
    if (G.show.ibos !== false) {
      const major = new Set(A.events.map((e) => e.level));
      msInternal(bars, A.n || n, PIVOT).filter((e) => !major.has(e.level)).forEach((e) => {
        const sell = e.dir < 0; items.lines.push({ ibos: true, l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: sell ? 'rgba(242,54,69,.7)' : 'rgba(8,153,129,.7)', w: 1, dash: true, text: `iBO ${sell ? '▼' : '▲'}`, below: sell });
      });
      // clean look (13 Nov 2026, owner: "its missing ibos"): every iBO line stays, only the last one keeps its word
      if (CL) { const ib = items.lines.filter((l) => l.ibos); ib.slice(0, -1).forEach((l) => { l.text = ''; }); if (ib.length) ib[ib.length - 1].text = 'iBO'; }
    }
    // fresh entry zones (msZones): the unmitigated order block of each BO / iBO, the three nearest to price a side, out to the right edge
    if (own && G.show.zones !== false) {
      const nc = A.n || n, brk = A.events.map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'bo' }))
        .concat(msInternal(bars, nc, PIVOT).map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'ibo' })));
      const fresh = msZones(bars, brk, nc).filter((z) => z.fresh);
      const px = bars[n - 1].close;   // the three nearest to price a side (the next ones price can come back to)
      [1, -1].forEach((d) => fresh.filter((z) => z.dir === d).sort((a, b) => Math.abs((a.lo + a.hi) / 2 - px) - Math.abs((b.lo + b.hi) / 2 - px)).slice(0, 3).forEach((z) => { const dem = d > 0;
        items.boxes.push({ kind: 'oz', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: dem ? 'rgba(8,153,129,.13)' : 'rgba(242,54,69,.13)', stroke: dem ? 'rgba(8,153,129,.75)' : 'rgba(242,54,69,.75)', dash: true });
        items.labels.push({ l: n + 20, dx: -4, align: 'right', p: dem ? z.lo : z.hi, dy: dem ? 14 : -5, text: `${dem ? 'Demand' : 'Supply'} OB`, color: dem ? Z.buy.line : Z.sell.line });
      }));
    }
    evs.forEach((e, k) => {
      const c = e.dir < 0 ? Z.sell : Z.buy, sell = e.dir < 0;
      if (G.show.bo) items.lines.push({ bo: true, l1: e.fromIdx, l2: e.breakIdx, p: e.level, color: c.line, text: CL ? (k === evs.length - 1 ? 'BO' : '') : k >= evs.length - (D ? 5 : 2) ? (e.structure ? 'BO Structure' : (sell ? 'BO Sell' : 'BO Buy')) : '', below: sell });
      if (!recent.includes(e)) return;
      const end = e.endIdx !== null ? e.endIdx : n + 26;
      if (G.show.origin) {
        items.boxes.push({ kind: 'origin', open: e.endIdx === null, l1: e.start, l2: end, lo: e.bot, hi: e.top, fill: c.fill, stroke: c.stroke });
        items.labels.push({ l: e.endIdx === null ? n + 1 : e.start + 1, dx: 4, p: sell ? e.bot : e.top, dy: sell ? -6 : 14, text: `Origin ${fmt(e.bot)}–${fmt(e.top)}`, color: c.line });
      }
      if (G.show.cf) e.cf.forEach((f) => {
        if (seen.has(f.i) || (!D && !f.post)) return; seen.add(f.i);
        items.boxes.push({ kind: 'cf', l1: f.i - 1, l2: f.i + 3, lo: f.lo, hi: f.hi, fill: c.cf, stroke: c.stroke });
        if (!CL || (e === recent[recent.length - 1] && f === e.cf[e.cf.length - 1])) items.labels.push({ l: f.i + 1, p: sell ? f.hi : f.lo, dy: sell ? -6 : 15, text: CL ? 'CF' : f.post ? 'CF ✓' : 'CF', align: 'center', color: c.line });
      });
      const vrPt = e.vr ? e.vr : (e === A.last && A.ext ? { i: A.ext.i, p: A.ext.p } : null);
      if (G.show.vr && vrPt && (sell ? vrPt.p < e.bot : vrPt.p > e.top)) {
        const mid = ((sell ? e.top : e.bot) + vrPt.p) / 2;
        if (G.show.origin !== false) items.lines.push({ l1: vrPt.i, l2: end, p: mid, color: '#9aa4b8', w: 1, dash: true, text: `50% ${fmt(mid)} · ${sell ? 'main ↑ internal ↓' : 'internal ↑ main ↓'}`, below: !sell });
      }
      if (G.show.vr && e.vrBox) {
        items.boxes.push({ kind: 'vr', l1: e.vr.i - 2, l2: Math.min(end, e.vr.i + 14), lo: e.vrBox.lo, hi: e.vrBox.hi, fill: Z.vr.fill, stroke: Z.vr.stroke });
        items.labels.push({ l: e.vr.i, p: sell ? e.vrBox.lo : e.vrBox.hi, dy: sell ? 15 : -6, text: 'VR', align: 'center', color: Z.vr.stroke });
      }
    });
    // Higher-timeframe origins as dashed reference boxes (the barrier this TF trades from)
    if (own && G.show.htf) {
      const idx = ACTIVE.findIndex((x) => x.id === tf.id);
      ACTIVE.slice(0, idx).filter((h) => h.id !== '5m').slice(D ? -2 : -1).forEach((h) => {
        const hp = panes[h.id];
        const he = hp && hp.A && hp.A.last;
        if (!he || he.endIdx !== null) return;
        const t0 = hp.bars[he.start].time;
        let l1 = bars.findIndex((b) => b.time >= t0); if (l1 < 0) return;
        items.boxes.push({ kind: 'htf', open: true, l1, l2: n + 26, lo: he.bot, hi: he.top, stroke: Z.htf, dash: true });
        items.labels.push({ l: n + 26, dx: -4, align: 'right', p: he.top, dy: 14, text: `${h.label} Origin`, color: Z.htf });
      });
    }
    // market cycle (msCycle): the ChoCh that starts a pullback of the timeframe above, and the targets of the legs above this one
    if (own && G.show.cycle !== false) { const CY = G.cycle = cycleNow(), at = (t) => { const i = bars.findIndex((b) => b.time >= t); return i < 0 ? n - 1 : i; };
      CY.filter((r) => r.child === tf.id && r.choch).forEach((r) => {
        const up = r.dir < 0, i0 = at(r.choch.fromT), i1 = at(r.choch.t);
        items.lines.push({ l1: i0, l2: Math.min(n + 6, i1 + 14), p: r.choch.level, color: CYC, w: 2, text: `ChoCh ${up ? '▲' : '▼'} · ${r.pl} ${r.phase === 'resumed' ? 'pulled back here' : 'pullback starts'}`, below: !up });
        if (r.resume) { const tx = `ChoCh ${up ? '▼' : '▲'} · ${r.pl} continuation starts`, same = items.lines.find((x) => x.bo && x.p === r.resume.level);
          if (same) same.text = same.text ? `${same.text} · ${tx}` : tx;   // the same break as this chart's BO: one line, one label
          else items.lines.push({ l1: at(r.resume.fromT), l2: Math.min(n + 6, at(r.resume.t) + 14), p: r.resume.level, color: CYC, w: 2, text: tx, below: up }); }
      });
      const above = { '4h': ['1d'], '1h': ['4h'], '15m': ['4h', '1h'], '5m': ['4h', '1h'] }[tf.id] || [];
      above.forEach((id) => { const r = CY.find((x) => x.parent === id); if (!r || !r.target || r.phase === 'none') return; const T = r.target, lo = r.dir < 0;
        if (r.phase === 'pullback') {
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.p50, color: CYC, dash: true, w: 1, text: `${r.pl} pullback target · 50% ${fmt(T.p50)}`, below: lo });
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.origin, color: CYC, dash: true, w: 1, text: `${r.pl} origin ${fmt(T.origin)}`, below: lo });
        } else { const t0 = r.resume ? r.resume.t : r.choch ? r.choch.t : 0, hit = bars.some((b) => b.time >= t0 && (lo ? b.low <= T.ext : b.high >= T.ext));
          items.lines.push({ l1: n - 30, l2: n + 26, p: T.ext, color: CYC, dash: true, w: 1, text: `${r.pl} target · ${lo ? 'low' : 'high'} ${fmt(T.ext)}${hit ? ' · reached, no close beyond' : ''}`, below: !lo }); }
      });
    }
    // the expected move (13 Nov 2026, owner: "it should show an arrow of the move he is expecting and which market cycle we are in
    // right now in each timeframe"): from the last close to where this timeframe's cycle points next (msCycle, the row whose
    // parent is this chart): moving / continuation -> its extreme; pulling back -> its 50%, then its origin once past the 50%.
    // A reading of structure, not a tested rule; nothing reads it.
    // 13 Nov, later: two legs (msPath): the dashed amber retrace first, then the solid purple leg back with the move.
    // and the internal leg (msInternalLeg): its 50% is the nearer retrace while the move runs; a chart with no cycle row (M5, M1)
    // gets the internal path alone: retrace to the internal 50%, then the break of the internal low / high.
    if (own) { const row = (G.cycle = cycleNow()).find((r) => r.parent === tf.id), nc = A.n || n, px = bars[n - 1].close;
      const iv = msInternalLeg(bars, nc, row && row.dir ? row.dir : A.trend, msInternal(bars, nc, PIVOT).concat(A.events).sort((a, b) => a.breakIdx - b.breakIdx), PIVOT);
      let path = msPath(row, px, iv);
      if (!path && !row && iv) { const a = (k, x, y) => (k < 0 ? y < x : y > x);
        path = iv.reached ? (a(iv.dir, px, iv.to) ? [{ from: px, to: iv.to, dir: iv.dir, kind: 'with', word: 'Break of the internal low' }] : null)
          : a(-iv.dir, px, iv.p50) ? [{ from: px, to: iv.p50, dir: -iv.dir, kind: 'retrace', word: 'Retrace to internal 50%' }].concat(a(iv.dir, iv.p50, iv.to) ? [{ from: iv.p50, to: iv.to, dir: iv.dir, kind: 'with', word: 'then' }] : []) : null;
        if (path && iv.dir > 0) path.forEach((g) => { g.word = g.word.replace('internal low', 'internal high'); }); }
      if (iv) { const ic = iv.reached ? 'rgba(224,138,30,.25)' : 'rgba(224,138,30,.55)', sell = iv.dir < 0;   // the internal range: high / 50% / low, and the entry zones on its 50% (also in the clean look)
        items.lines.push({ l1: iv.fromIdx, l2: n + 9, p: iv.p50, color: ic, w: 1, dash: true, text: (path || []).some((g) => g.to === iv.p50) || iv.reached ? '' : '50%', below: !sell });   // the arrow already names it
        if (!CL) [[iv.from, sell ? 'Internal high' : 'Internal low', iv.fromIdx], [iv.to, sell ? 'Internal low' : 'Internal high', iv.toIdx]].forEach(([p, w, i]) => items.lines.push({ l1: i, l2: n + 9, p, color: ic, w: 1, dash: true, text: `${w} ${fmt(p)}`, below: (w === 'Internal low') }));
        const zs = G.show.zones !== false ? msZones(bars, A.events.map((e) => ({ dir: e.dir, fromIdx: e.fromIdx, breakIdx: e.breakIdx, kind: 'bo' })).concat(msInternal(bars, nc, PIVOT).map((e) => ({ ...e, kind: 'ibo' }))), nc) : [];
        msEntryZones(bars, nc, iv, zs).forEach((z, k) => { const c = sell ? Z.sell : Z.buy;
          items.boxes.push({ kind: 'ez', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: sell ? 'rgba(242,54,69,.2)' : 'rgba(8,153,129,.2)', stroke: c.line });
          if (!k) items.labels.push({ l: n + 20, dx: -4, align: 'right', p: sell ? z.hi : z.lo, dy: sell ? -5 : 14, text: `${sell ? 'Sell' : 'Buy'} zone`, color: c.line }); }); }
      (path || []).forEach((g, k) => { const a = k ? n + 9 : n - 1, b = k || path.length === 1 ? (k ? n + 20 : n + 16) : n + 9;
        items.segs.push({ l1: a, p1: g.from, l2: b, p2: g.to, color: g.kind === 'retrace' ? RTR : CYC, w: 2, arrow: true, dash: g.kind === 'retrace', text: `${g.kind === 'retrace' ? 'Pullback' : 'Target'} ${fmt(g.to)}` }); }); }
    // the Mosha layer (msMosha): the storyline of the timeframe above read on this one, with its VR, CF zone, stop and target
    // M1 reads both sides inside the last closed H1 candle (msSides): the side with a VR and a CF is the trade, a VR alone is not
    if (own && tf.id === '1m' && G.show.vr !== false) { const nc = A.n || n, h0 = Math.floor(bars[nc - 1].time / 3600) * 3600 - 3600, X = msSides(bars, nc, h0);
      if (X) { const j1 = bars.findIndex((b) => b.time >= h0 + 3600), e = j1 < 0 ? nc - 1 : j1 - 1; let hl = -Infinity, ll = Infinity; for (let j = X.i0; j <= e; j++) { hl = Math.max(hl, bars[j].high); ll = Math.min(ll, bars[j].low); }
        items.boxes.push({ kind: 'h1c', l1: X.i0, l2: e, lo: ll, hi: hl, fill: 'rgba(140,140,140,.10)', stroke: 'rgba(140,140,140,.45)' });
        [X.sell, X.buy].forEach((sd) => { if (!sd) return; const sell = sd.dir < 0, col = sell ? 'rgba(242,54,69,' : 'rgba(8,153,129,';
          items.boxes.push({ kind: 'svr', l1: sd.vr.i0, l2: sd.vr.i1 + 2, lo: sd.vr.lo, hi: sd.vr.hi, fill: col + '.07)', stroke: col + '.55)' });
          items.labels.push({ l: sd.vr.i1, p: sell ? sd.vr.hi : sd.vr.lo, dy: sell ? -6 : 15, align: 'center', text: `VR ${sell ? '▼' : '▲'}`, color: col + '.9)' });
          if (sd.cf) { const z = sd.cf.zone; items.boxes.push({ kind: 'oz', open: true, l1: z.i, l2: n + 20, lo: z.lo, hi: z.hi, fill: col + '.18)', stroke: col + '.9)' });
            items.labels.push({ l: n + 20, dx: -4, align: 'right', p: sell ? z.hi : z.lo, dy: sell ? -5 : 14, text: `CF ${sell ? '▼' : '▲'} · ${sd.cf.touched ? 'pulled back' : 'wait for the pullback'}`, color: col + '.95)' }); } });
        const w = (sd, nm) => !sd ? '' : sd.state === 'cf' ? `${nm}: VR + CF` : `${nm}: VR only`, top = Math.max(...bars.slice(X.i0, nc).map((b) => b.high));
        const parts = X.pick > 0 ? [w(X.buy, 'Buy'), w(X.sell, 'Sell')] : [w(X.sell, 'Sell'), w(X.buy, 'Buy')];
        items.labels.push({ l: n + 20, dx: -4, align: 'right', p: top, dy: -10, text: parts.filter(Boolean).join(' · '), color: X.pick < 0 ? Z.sell.line : X.pick > 0 ? Z.buy.line : 'rgba(140,140,140,.9)' }); } }
    if (own && G.show.mosha !== false) { const M = moshaNow(tf.id, bars); if (M) { const at = (t) => { const i = bars.findIndex((b) => b.time >= t); return i < 0 ? n - 1 : i; }, up = M.dir > 0, pl = M.htf.label, arr = up ? '▲' : '▼';
      // the BO of the timeframe above: its broken level (one of the method's barriers)
      if (isFinite(M.barrier)) items.lines.push({ l1: at(M.htf.t) - 4, l2: n + 20, p: M.barrier, color: 'rgba(255,152,0,.7)', w: 1, dash: true, text: `${pl} BO ${up ? 'buy' : 'sell'} ${fmt(M.barrier)}`, below: up });
      if (M.vr) { items.boxes.push({ kind: 'mvr', l1: at(M.vr.fromT), l2: Math.min(n + 4, at(M.vr.t) + 6), lo: M.vr.lo, hi: M.vr.hi, fill: 'rgba(255,152,0,.08)', stroke: 'rgba(255,152,0,.8)' });
        items.labels.push({ l: at(M.vr.t), p: up ? M.vr.hi : M.vr.lo, dy: up ? -6 : 15, text: `VR · after ${pl} BO ${arr}`, align: 'center', color: '#ff9800' }); }
      const say = { 'wait-cf': `Mosha: VR in, wait for the CF ${arr}${M.deep === false ? ' (pullback under 50% so far)' : ''}`, 'bo-on': `Mosha: closed beyond the VR with no CF, the ${pl} BO goes on`, 'vr-broken': 'Mosha: the move ran past the VR, repeat the SOP', 'wait-pullback': `Mosha: CF ${arr} in, wait for the pullback into it`, 'wait-eg': `Mosha: in the CF zone, wait for an EG ${arr}`, 'cf-failed': 'Mosha: CF failed, wait for a new CF nearer the origin' }[M.state];
      if (M.cf) { const T = M.trade, live = T && T.status === 'filled', i0 = at(M.cf.fromT);
        items.boxes.push({ kind: 'mcf', l1: i0, l2: live || M.state !== 'eg' ? n + 20 : Math.min(n + 4, at(T && T.endT ? T.endT : M.cf.t) + 2), lo: M.cf.lo, hi: M.cf.hi, fill: up ? 'rgba(8,153,129,.16)' : 'rgba(242,54,69,.16)', stroke: '#ff9800' });
        items.labels.push({ l: at(M.cf.t), p: up ? M.cf.lo : M.cf.hi, dy: up ? 15 : -6, text: M.state === 'cf-failed' ? 'CF failed' : `${M.cf.again ? 'New CF' : 'CF'} ${arr}${M.case === 2 ? ' · inside the VR, likely to fail' : ''}`, align: 'center', color: '#ff9800' });
        if (M.eg) items.labels.push({ l: at(M.eg.t), p: up ? M.eg.lo : M.eg.hi, dy: up ? 17 : -8, text: `EG ${arr} entry ${fmt(M.eg.entry)}`, pill: true, bg: up ? '#089981' : '#f23645' });
        if (T) { items.lines.push({ l1: at(M.eg.t), l2: n + 20, p: T.entry, color: '#ff9800', w: 1, text: '', below: false });
          items.lines.push({ l1: at(M.eg.t), l2: n + 20, p: T.stop, color: 'rgba(242,54,69,.85)', w: 1, dash: true, text: `Mosha stop ${fmt(T.stop)}`, below: up }); } }
      // the expected move: with the BO to the VR's extreme; after a failed CF, back toward the BO level
      if (M.expect && !(M.trade && M.trade.status !== 'filled')) { const E = M.expect, ex = E.side < 0;
        items.lines.push({ l1: Math.max(at(E.fromT), n - 30), l2: n + 20, p: E.to, color: E.failed ? 'rgba(140,140,140,.8)' : 'rgba(255,152,0,.9)', w: 1, dash: true, text: `Expected ${ex ? '▼' : '▲'} ${E.failed ? 'back to the BO level' : 'to the VR'} ${fmt(E.to)}${M.trade ? ` · ${M.trade.rr.toFixed(1)}R` : ''}`, below: !ex }); }
      if (say && !M.trade) items.labels.push({ l: n + 2, dx: 4, p: M.cf ? (up ? M.cf.lo : M.cf.hi) : M.vr ? (up ? M.vr.hi : M.vr.lo) : bars[n - 1].close, dy: up ? 15 : -6, text: say, color: '#ff9800' }); } }
    const pos = own && G.show.plan && G.plan;
    if (pos) {
      const pl = G.plan, l1 = n + 3, l2 = n + 20;
      items.boxes.push({ kind: 'rw', entry: pl.entry, l1, l2, lo: Math.min(pl.entry, pl.t1), hi: Math.max(pl.entry, pl.t1), fill: 'rgba(8,153,129,0.20)', stroke: 'rgba(8,153,129,0.7)' });
      items.boxes.push({ kind: 'rk', entry: pl.entry, l1, l2, lo: Math.min(pl.entry, pl.stop), hi: Math.max(pl.entry, pl.stop), fill: 'rgba(242,54,69,0.20)', stroke: 'rgba(242,54,69,0.7)' });
      items.labels.push({ l: l1 + 8, p: pl.t1, text: `${pl.name} ${pl.sell ? 'SELL' : 'BUY'} · ${pl.rr.toFixed(1)}R`, pill: true, bg: pl.sell ? '#f23645' : '#089981', dy: pl.sell ? 16 : -16 });
    }
    if (!pos && own && G.show.next && S && S.proj.length && (tf.id === '4h' || tf.id === '1h')) {
      items.path = S.proj;
      S.proj.forEach((p) => { if (p.t) items.labels.push({ l: p.l, p: p.p, text: p.t, pill: true, bg: Z.proj, dy: p.t.startsWith('②') ? (S.sell ? -18 : 18) : (S.sell ? 18 : -18) }); });
    }
  }

  // chart layers (Settings → Chart layers): tick volume, session shading, EMAs 21 / 50 / 200 and the daily VWAP, shared by the
  // panes and the Split screen's free chart; src() = { tf, raw (feed candles: UTC times, feed prices), bars (drawn candles:
  // TZ-shifted times, offset prices), off (that price offset), crypto (no session shading) }
  function chartLayers(chart, src) {
    const L = {};
    // tick-volume histogram along the bottom (OANDA counts price changes per candle; exchange feeds without volume show nothing)
    const vol = L.vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 }, visible: false });
    const vcol = L.vcol = (b) => chartLight() ? (b.close >= b.open ? 'rgba(19,23,34,.12)' : 'rgba(19,23,34,.28)') : b.close >= b.open ? 'rgba(8,153,129,.26)' : 'rgba(242,54,69,.26)';
    L.setVol = function () { const raw = src().raw, on = raw && raw.some((b) => b.volume > 0) && G.showVol !== false; vol.setData(on ? raw.map((b) => ({ time: b.time + TZ, value: b.volume || 0, color: vcol(b) })) : []); };
    // session shading (7 Nov loop): faint Asia / London / New York background bands on M15, M5 and M1 (UTC 00-07 / 07-13 / 13-21)
    const sessOn = (s) => ['15m', '5m', '1m'].includes(s.tf.id) && G.showShade !== false && !s.crypto;
    const sessCol = (t) => { const h = new Date((t - TZ) * 1000).getUTCHours(); return h < 7 ? 'rgba(38,166,154,.10)' : h < 13 ? 'rgba(41,98,255,.10)' : h < 21 ? 'rgba(156,39,176,.09)' : null; };
    L.setShade = function () { const s = src(); if (!sessOn(s) || !s.bars || !s.bars.length) { if (L.shade) L.shade.setData([]); return; }
      if (!L.shade) { L.shade = chart.addHistogramSeries({ priceScaleId: 'sess', priceLineVisible: false, lastValueVisible: false, base: 0 }); chart.priceScale('sess').applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false }); }
      L.shade.setData(s.bars.map((b) => { const c = sessCol(b.time); return c ? { time: b.time, value: 1, color: c } : { time: b.time }; })); };
    L.tickShade = function (b) { if (!L.shade || !sessOn(src())) return; const c = sessCol(b.time); try { L.shade.update(c ? { time: b.time, value: 1, color: c } : { time: b.time }); } catch (e) {} };
    // EMAs 21 / 50 / 200 (7 Nov loop): thin lines, off by default (Settings → Chart layers → EMAs)
    const EMA = [[21, 'rgba(41,98,255,.75)'], [50, 'rgba(224,165,38,.75)'], [200, 'rgba(156,39,176,.7)']].map(([n, c]) => ({ n, s: chart.addLineSeries({ color: c, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }), last: null }));
    L.setEma = function () {
      const B = src().bars, on = G.showEma === true && B && B.length;
      EMA.forEach((e) => { if (!on) { e.s.setData([]); e.last = null; return; } const k = 2 / (e.n + 1); let v = null; const out = [];
        B.forEach((b, i) => { v = v == null ? b.close : b.close * k + v * (1 - k); if (i >= Math.min(e.n, B.length - 1) - 1) out.push({ time: b.time, value: v }); });
        e.s.setData(out); e.prev = out.length > 1 ? out[out.length - 2].value : null; e.lastT = out.length ? out[out.length - 1].time : null; });
    };
    L.tickEma = function (b) { if (G.showEma !== true) return; EMA.forEach((e) => { if (e.prev == null) return; const k = 2 / (e.n + 1);
      if (b.time !== e.lastT) { const d = e.s.data(); e.prev = d.length ? d[d.length - 1].value : e.prev; e.lastT = b.time; }
      try { e.s.update({ time: b.time, value: b.close * k + e.prev * (1 - k) }); } catch (err) {} }); };
    // daily VWAP (7 Nov loop): resets at 00:00 UTC on intraday charts; volume-weighted (tick volume), equal-weight when a feed has none
    L.setVwap = function () { const s = src(), raw = s.raw; if (G.showVwap !== true || s.tf.sec >= 86400 || !raw || !raw.length) { if (L.vwapS) L.vwapS.setData([]); return; }
      if (!L.vwapS) L.vwapS = chart.addLineSeries({ color: 'rgba(0,188,212,.9)', lineWidth: 1.5, lineStyle: LW.LineStyle.Solid, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, title: 'VWAP' });
      const off = s.off, hasV = raw.some((b) => b.volume > 0), out = []; let day = null, pv = 0, vv = 0;
      raw.forEach((b) => { const d = Math.floor(b.time / 86400); let gap = false; if (d !== day) { gap = day !== null; day = d; pv = 0; vv = 0; } const w = hasV ? (b.volume || 0) : 1; pv += (b.high + b.low + b.close) / 3 * w; vv += w;
        if (gap && out.length) out[out.length - 1].color = 'rgba(0,0,0,0)';   // a transparent segment hides the jump at each daily reset
        if (vv > 0) out.push({ time: b.time + TZ, value: pv / vv + off }); });
      try { L.vwapS.setData(out); } catch (e) {} };
    L.setAll = function () { L.setVol(); L.setEma(); L.setShade(); L.setVwap(); };
    return L;
  }

  // ─── One chart pane per timeframe ───
  const panes = {};
  const VCH = document.getElementById('v-charts');   // perf (8 Nov): the chart panes sit in the Charts view; while it is hidden their per-second timers skip the layout read (offsetParent is null there anyway)
  const LG_FD = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), LG_FT = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function makePane(tf) {
    const el = document.getElementById(`ms-c-${tf.id}`);
    if (!el) return null;
    const chart = LW.createChart(el, {
      autoSize: true,
      layout: { background: { type: 'solid', color: THEMES.light.bg }, textColor: THEMES.light.text, fontSize: 11, fontFamily: 'Inter, -apple-system, "Segoe UI", Roboto, sans-serif' },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { mode: LW.CrosshairMode.Normal },
      rightPriceScale: { borderColor: THEMES.light.border, scaleMargins: { top: 0.13, bottom: 0.08 } },
      timeScale: { borderColor: THEMES.light.border, timeVisible: true, secondsVisible: false, rightOffset: 30, barSpacing: 6 },
      localization: { priceFormatter: (p) => fmt(p) },
    });
    const series = chart.addCandlestickSeries({ upColor: UPC, downColor: DNC, borderUpColor: UPC, borderDownColor: DNC, wickUpColor: UPC, wickDownColor: DNC, priceLineStyle: LW.LineStyle.Dotted, priceFormat: { type: 'price', precision: INST.dec, minMove: Math.pow(10, -INST.dec) } });
    // chart type (12 Nov 2026, owner: "change to line chart, and use both together"): a line of closing prices, alone or over the
    // candles. The candle series stays (the markup is drawn on it); in Line mode its candles are made invisible.
    const lineS = chart.addLineSeries({ color: '#2962ff', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: true, visible: false });
    const closeLine = (B) => B.map((b) => ({ time: b.time, value: b.close }));
    const overlay = new Overlay(); series.attachPrimitive(overlay);
    const ON = new Set([overlay]);   // primitives attached right now: attach and detach happen once, whatever the click count
    const attach = (pr) => { if (!pr || ON.has(pr)) return; try { series.attachPrimitive(pr); ON.add(pr); } catch (e) {} };
    const detach = (pr) => { if (!pr || !ON.has(pr)) return; try { series.detachPrimitive(pr); } catch (e) {} ON.delete(pr); };
    const P = { tf, el, chart, series, overlay, raw: null, bars: null, A: null, S: null, fitted: false, priceLines: [], pv: [] };
    P.lineS = lineS;
    P.setStyle = function () { const m = G.cs, T = 'rgba(0,0,0,0)';
      // 'range' (owner, 3 Dec 2026): the line of closes over each candle's high-low range as a faint bar, no bodies
      const lt = typeof chartLight === 'function' && chartLight(), ink = lt ? '#202328' : '#e6e6e6', rg = lt ? 'rgba(32,35,40,.28)' : 'rgba(150,158,170,.38)';
      try { lineS.applyOptions({ visible: m !== 'candles', color: hexOk(CUS.ln) ? CUS.ln : m === 'range' ? ink : m === 'both' ? ink : '#2962ff', lineWidth: 2 }); } catch (e) {}
      // 'both' (owner, 3 Dec 2026: "candles and line without being hard to see"): candles faded to 35 %, the line of closes in the chart's ink on top
      const fade = (c) => { const h = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!h) return c; const n = parseInt(h[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.35)'; };
      const both = () => { const K = Object.assign({}, candleCols()); for (const k of ['upColor', 'downColor', 'borderUpColor', 'borderDownColor', 'wickUpColor', 'wickDownColor']) K[k] = fade(K[k]); return K; };
      try { series.applyOptions(m === 'line' ? { upColor: T, downColor: T, borderUpColor: T, borderDownColor: T, wickUpColor: T, wickDownColor: T }
        : m === 'range' ? { upColor: T, downColor: T, borderUpColor: T, borderDownColor: T, wickUpColor: rg, wickDownColor: rg } : m === 'both' ? both() : candleCols()); } catch (e) {} };
    P.setLine = (B) => { try { lineS.setData(closeLine(B)); } catch (e) {} };
    // older candles when the chart is scrolled back to its first candles (12 Nov 2026, owner: "it needs to show more previous data"):
    // OANDA windows of up to 2,000 candles before the first one loaded, up to CAP; the view stays on the same candles
    P.loadOlder = async function () {
      if (P._old || P._noOlder || !P.raw || P.raw.length < 40 || P.raw.length >= CAP || P.rp || G.csv || G.source !== 'OANDA') return;
      P._old = true;
      try {
        const first = P.raw[0].time, b = await mdBars(INST, tf, `from=${first - 2000 * tf.sec}&to=${first - 1}`);
        const add = (b || []).filter((x) => x.time < first).slice(-(CAP - P.raw.length));
        if (!add.length) { P._noOlder = true; return; }
        const ts = chart.timeScale(), r = ts.getVisibleLogicalRange();
        P.raw = add.concat(P.raw); P.rebuild(true);
        if (r) ts.setVisibleLogicalRange({ from: r.from + add.length, to: r.to + add.length });
      } catch (e) { /* the next scroll tries again */ } finally { P._old = false; }
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange((r) => { if (r && r.from < 25 && P.fitted && P.vis !== false) P.loadOlder(); });
    // charts upgrade (7 Nov): faint symbol watermark, quiet dashed crosshair, OHLC readout that follows the cursor
    chart.applyOptions({ watermark: { visible: true, text: `${INST.label} · ${tf.label}`, color: 'rgba(128, 138, 160, 0.05)', fontSize: 26, fontStyle: '600', horzAlign: 'center', vertAlign: 'center' },
      crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: 'rgba(140, 150, 170, 0.55)', width: 1, style: LW.LineStyle.Dashed, labelBackgroundColor: '#2b3242' }, horzLine: { color: 'rgba(140, 150, 170, 0.55)', width: 1, style: LW.LineStyle.Dashed, labelBackgroundColor: '#2b3242' } } });
    const lg = document.createElement('div'); lg.className = 'ch-lg'; lg.setAttribute('aria-hidden', 'true'); el.appendChild(lg);
    let lgHover = false, lgLast = '', lgRaf = 0, lgIdx = null;
    // perf (9 Nov): the legend follows the crosshair on every mouse move; toLocaleString built a date formatter per call
    // (a third of the legend's time while panning), so the formatters are shared and the redraw waits for the next frame
    const lgWhen = (t, day) => (day ? LG_FD : LG_FT).format(new Date(t * 1000));
    const lgSoon = (i) => { lgIdx = i; if (lgRaf) return; lgRaf = requestAnimationFrame(() => { lgRaf = 0; P.legend(lgIdx); }); };
    P.legend = function (i) {
      const B = P.bars; if (!B || !B.length) { lg.innerHTML = ''; return; }
      if (typeof i !== 'number' || i < 0 || i >= B.length) i = B.length - 1;
      const b = B[i], pv = i > 0 ? B[i - 1].close : b.open, ch = b.close - pv, pc = pv ? ch / pv * 100 : 0, cl = ch >= 0 ? 'up' : 'dn';
      const when = lgWhen(b.time - TZ, tf.sec >= 86400);
      const h = `<span class="k">O</span><b class="${cl}">${fmt(b.open)}</b><span class="k">H</span><b class="${cl}">${fmt(b.high)}</b><span class="k">L</span><b class="${cl}">${fmt(b.low)}</b><span class="k">C</span><b class="${cl}">${fmt(b.close)}</b><b class="${cl} chg">${ch >= 0 ? '+' : '−'}${fmt(Math.abs(ch))} (${ch >= 0 ? '+' : '−'}${Math.abs(pc).toFixed(2)}%)</b><span class="t">${when}</span>`;
      // cursor readout (7 Nov loop): the price under the crosshair and its distance from the last price
      let hx = h; const L0 = B[B.length - 1];
      if (lgHover && P._cp != null && isFinite(P._cp) && L0) { const d = P._cp - L0.close, pc2 = d / L0.close * 100; hx += `<span class="cur"><span class="k">⌖</span><b>${fmt(P._cp)}</b><b class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))} (${d >= 0 ? '+' : '−'}${Math.abs(pc2).toFixed(2)}%)</b><span class="k">from last</span></span>`; }
      { const IL = P._ind && P._ind.leg; if (IL && IL.length && !P.rp) hx += window.msIndLegend(IL, i, B.length, fmt); }
      if (hx !== lgLast) { lg.innerHTML = hx; lgLast = hx; }
    };
    { const pane = el.closest('.ms-pane'), ph = pane && pane.querySelector('.ms-ph');
      if (ph && !ph.querySelector('.ch-tools')) {
        const tl = document.createElement('span'); tl.className = 'ch-tools';
        // phones (7 Nov loop): the toolbar scrolls sideways inside the header; a fade shows there is more until the end is reached
        { const ovf = () => { const o = tl.scrollWidth > tl.clientWidth + 1; tl.classList.toggle('ovf', o); tl.classList.toggle('end', o && tl.scrollLeft + tl.clientWidth >= tl.scrollWidth - 2); };
          tl.addEventListener('scroll', ovf, { passive: true }); if (window.ResizeObserver) new ResizeObserver(ovf).observe(tl); setTimeout(ovf, 0); }
        tl.innerHTML = `<button type="button" class="ch-b ch-hl" title="Draw a horizontal line: click the chart to place it, click a line again to remove it (saved for this market)" aria-label="Draw horizontal lines" aria-pressed="false"></button><button type="button" class="ch-b ch-tl" title="Trend line: click two points (extends to the latest candle); click the button twice quickly to remove this chart's trend lines" aria-label="Draw a trend line" aria-pressed="false"></button><button type="button" class="ch-b ch-pos" title="Position tool: click the entry, then the stop; the target is drawn at 2R with the size for your risk (click again to remove)" aria-label="Plan a position (entry, stop, 2R target)" aria-pressed="false"></button><button type="button" class="ch-b ch-fib" title="Fibonacci retracement: click the swing start, then the swing end (click again to remove it; saved for this chart)" aria-label="Draw a Fibonacci retracement" aria-pressed="false"></button><button type="button" class="ch-b ch-ruler" title="Measure: drag on the chart (or hold Shift and drag)" aria-label="Measure price and time on the chart" aria-pressed="false"></button><button type="button" class="ch-b ch-rp" title="Replay: hide the future and step through the candles (← → keys)" aria-label="Bar replay" aria-pressed="false"></button><button type="button" class="ch-b ch-snap" title="Save this chart as an image" aria-label="Save the chart as a PNG image"></button><button type="button" class="ch-b ch-fit" title="Fit the chart (double-click the chart)" aria-label="Fit the ${tf.label} chart"></button><button type="button" class="ch-b ch-fs" title="Full screen" aria-label="Show the ${tf.label} chart full screen"></button>`;
        ph.appendChild(tl);
        tl.querySelector('.ch-fit').addEventListener('click', () => P.fit());
        tl.querySelector('.ch-snap').addEventListener('click', () => P.snapshot());
        tl.querySelector('.ch-rp').addEventListener('click', (e) => { P.replay(!P.rp); e.currentTarget.classList.toggle('on', !!P.rp); e.currentTarget.setAttribute('aria-pressed', String(!!P.rp)); });
        tl.querySelector('.ch-tl').addEventListener('click', () => P.tlTool && P.tlTool());
        tl.querySelector('.ch-tl').addEventListener('dblclick', () => P.tlClear && P.tlClear());
        tl.querySelector('.ch-pos').addEventListener('click', () => P.posTool && P.posTool());
        tl.querySelector('.ch-fib').addEventListener('click', () => P.fibTool && P.fibTool());
        tl.querySelector('.ch-hl').addEventListener('click', (e) => { const on = !P.hlOn; P.hlOn = on; e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); el.classList.toggle('measuring', on || !!P.measureOn); });
        tl.querySelector('.ch-ruler').addEventListener('click', (e) => { const on = !P.measureOn; P.measureOn = on; e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); el.classList.toggle('measuring', on); if (!on) P.clearMeasure(); });
        tl.querySelector('.ch-fs').addEventListener('click', () => window.msChartsFs && window.msChartsFs());   // the whole Charts view: the layout, split and tools as they are (18 Nov 2026)
      }
      el.addEventListener('dblclick', () => P.fit()); }
    // candle-close countdown (7 Nov loop): a small pill under the last-price label on the price scale, mm:ss (or h:mm) to this bar's close
    { const cd = document.createElement('div'); cd.className = 'ch-cd'; cd.setAttribute('aria-hidden', 'true'); el.appendChild(cd);
      const tickCd = () => {
        if (!P.vis || !P.bars || !P.bars.length || (VCH && VCH.hidden) || !el.offsetParent || document.hidden) return;
        const L = P.bars[P.bars.length - 1], y = series.priceToCoordinate(L.close), w = chart.priceScale('right').width();
        const left = Math.ceil(((L.time - TZ) + tf.sec) - Date.now() / 1000);
        if (y == null || !w || left <= 0 || left > tf.sec || marketClosedNow()) { cd.style.display = 'none'; return; }
        const h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s2 = left % 60, p2 = (v) => String(v).padStart(2, '0');
        cd.textContent = h ? `${h}:${p2(m)}:${p2(s2)}` : `${p2(m)}:${p2(s2)}`;
        cd.style.display = ''; cd.style.width = `${w}px`; cd.style.transform = `translateY(${Math.round(y + 11)}px)`;
        const up = L.close >= L.open; cd.classList.toggle('up', up);
        // the pill takes the candle's own colour, as the price label above it does (it was the theme's softer red / green beside the candle's)
        try { const K = candleCols(), c = up ? (K.borderUpColor || K.upColor) : (K.borderDownColor || K.downColor); if (hexOk(c)) { cd.style.background = c; cd.style.color = lumOf(c) > 0.4 ? '#101214' : '#fff'; cd.style.opacity = '1'; } } catch (e) {}
      };
      setInterval(tickCd, 1000); chart.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(tickCd)); }
    chart.subscribeCrosshairMove((pr) => { if (!P.bars) return; if (pr && pr.logical != null && pr.point && pr.point.x >= 0) { lgHover = true; P._cp = series.coordinateToPrice(pr.point.y); lgSoon(Math.round(pr.logical)); } else { lgHover = false; lgSoon(undefined); } });
    setInterval(() => { if (P.vis && !lgHover && !P.rp && !(VCH && VCH.hidden) && el.offsetParent && !document.hidden) { try { const d = series.data(); if (d && d.length && P.bars && P.bars.length) { const L = d[d.length - 1], b = P.bars[P.bars.length - 1]; if (L.time === b.time) Object.assign(b, { open: L.open, high: L.high, low: L.low, close: L.close }); } } catch (e) {} P.legend(); } }, 1000);
    series.applyOptions({ autoscaleInfoProvider: (orig) => {
      const r = orig();
      if (r && r.priceRange && P.pv.length) { r.priceRange.minValue = Math.min(r.priceRange.minValue, ...P.pv); r.priceRange.maxValue = Math.max(r.priceRange.maxValue, ...P.pv); }
      return r;
    } });

    // volume, session shading, EMAs and VWAP (chartLayers, shared with the Split screen's free chart)
    const LY = chartLayers(chart, () => ({ tf, raw: P.raw, bars: P.bars, off: G.offset, crypto: CUR.group === 'Crypto' })), vol = LY.vol, vcol = LY.vcol;
    P.vol = vol; P.setVol = LY.setVol; P.setShade = LY.setShade; P.tickShade = LY.tickShade; P.setEma = LY.setEma; P.tickEma = LY.tickEma; P.setVwap = LY.setVwap;
    // compare overlay (7 Nov loop): another market rebased onto this chart (same % path from the first visible-history candle)
    const cmp = chart.addLineSeries({ color: 'rgba(224,165,38,.85)', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, title: '' });
    P.setCmp = function (rows, label) {
      if (!rows || !rows.length || !P.bars || !P.bars.length) { cmp.setData([]); cmp.applyOptions({ title: '' }); return; }
      const byT = new Map(rows.map((r) => [r.time + TZ, r.close])), first = P.bars.find((b) => byT.has(b.time)); if (!first) { cmp.setData([]); return; }
      const k = first.close / byT.get(first.time);
      cmp.setData(P.bars.filter((b) => byT.has(b.time) && b.time >= first.time).map((b) => ({ time: b.time, value: byT.get(b.time) * k })));
      cmp.applyOptions({ title: label });
    };
    // indicators (7 Nov, owner: "each user allowed to put up to 10 TradingView indicators"): our own versions of the common
    // TradingView studies, computed on the candles; overlays share the price scale, oscillators get stacked bands under the price
    P._ind = [];
    P.setInd = function () { P._ind.forEach((s2) => { try { chart.removeSeries(s2); } catch (e) {} }); P._ind = []; if (P.rp) { indDraw(chart, null, P._ind); return; } indDraw(chart, P.bars, P._ind); };
    // chart snapshot (7 Nov loop): the chart as a PNG with a title strip (market, timeframe, price, time) for sharing or a journal
    P.snapshot = async function () {
      try {
        const c = chart.takeScreenshot(), pad = 44, out = document.createElement('canvas'), dpr = c.width / el.clientWidth || 1;
        out.width = c.width; out.height = c.height + pad * dpr; const x = out.getContext('2d');
        const th = THEMES[G.theme] || THEMES.dark; x.fillStyle = th.bgTop || th.bg; x.fillRect(0, 0, out.width, out.height);
        x.drawImage(c, 0, pad * dpr); x.scale(dpr, dpr);
        const L = P.bars && P.bars[P.bars.length - 1], ink = chartLight() ? '#131722' : '#eceef2', dim = chartLight() ? '#6b7280' : '#8a94a8';
        x.font = '600 15px Inter, system-ui, sans-serif'; x.fillStyle = ink; x.fillText(`${CUR.label} · ${tf.label}`, 14, 27);
        const w1 = x.measureText(`${CUR.label} · ${tf.label}`).width;
        if (L) { x.font = '600 15px ui-monospace, monospace'; x.fillStyle = L.close >= L.open ? '#2bd4a4' : '#ff5c7a'; x.fillText(fmt(L.close), 26 + w1, 27); }
        x.font = '12px Inter, system-ui, sans-serif'; x.fillStyle = dim; x.textAlign = 'right';
        x.fillText(`Aureum Desk · ${new Date().toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`, el.clientWidth - 14, 27);
        const blob = await new Promise((r) => out.toBlob(r, 'image/png')), name = `${CUR.label.replace(/\W+/g, '')}-${tf.label}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.png`;
        const file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare && matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `${CUR.label} ${tf.label}` }).catch(() => {}); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        if (typeof toast === 'function') toast('Chart saved as an image');
      } catch (e) { console.warn('snapshot', e); }
    };
    // measure tool (7 Nov loop): Shift+drag, or the ruler button then drag, shows the price move, %, candles and time between two points
    { const box = document.createElement('div'); box.className = 'ch-ms'; box.hidden = true; const lab = document.createElement('div'); lab.className = 'ch-ms-l'; box.appendChild(lab); el.appendChild(box);
      let a = null;
      const pt = (ev) => { const r = el.getBoundingClientRect(), t = ev.touches ? ev.touches[0] : ev, x = t.clientX - r.left, y = t.clientY - r.top; return { x, y, p: series.coordinateToPrice(y), l: chart.timeScale().coordinateToLogical(x) }; };
      const draw = (b) => {
        if (!a || !b || a.p == null || b.p == null) return;
        const up = b.p >= a.p, d = b.p - a.p, pc = d / a.p * 100, n = Math.round(b.l - a.l), secs = Math.abs(n) * tf.sec;
        const dur = secs >= 86400 ? `${(secs / 86400).toFixed(secs % 86400 ? 1 : 0)}d` : secs >= 3600 ? `${(secs / 3600).toFixed(secs % 3600 ? 1 : 0)}h` : `${Math.round(secs / 60)}m`;
        box.hidden = false; box.classList.toggle('dn', !up);
        Object.assign(box.style, { left: `${Math.min(a.x, b.x)}px`, top: `${Math.min(a.y, b.y)}px`, width: `${Math.max(1, Math.abs(b.x - a.x))}px`, height: `${Math.max(1, Math.abs(b.y - a.y))}px` });
        lab.textContent = `${up ? '+' : '−'}${fmt(Math.abs(d))} (${up ? '+' : '−'}${Math.abs(pc).toFixed(2)}%) · ${Math.abs(n)} bars, ${dur}`;
        lab.classList.toggle('below', up ? false : true);
      };
      P.clearMeasure = () => { a = null; box.hidden = true; chart.applyOptions({ handleScroll: true, handleScale: true }); };
      const start = (ev) => { if (!(P.measureOn || ev.shiftKey)) return; if (ev.target.closest && ev.target.closest('.ch-tools')) return; ev.preventDefault(); a = pt(ev); chart.applyOptions({ handleScroll: false, handleScale: false }); draw(a); };
      const move = (ev) => { if (!a) return; ev.preventDefault(); draw(pt(ev)); };
      const end = () => { if (!a) return; a = null; chart.applyOptions({ handleScroll: true, handleScale: true }); setTimeout(() => { if (!a) box.classList.add('done'); }, 0); };
      el.addEventListener('mousedown', (ev) => { box.classList.remove('done'); if (!ev.shiftKey && !P.measureOn) { box.hidden = true; return; } start(ev); }, true);
      el.addEventListener('touchstart', (ev) => { if (P.measureOn) { box.classList.remove('done'); start(ev); } }, { passive: false, capture: true });
      addEventListener('mousemove', move); el.addEventListener('touchmove', move, { passive: false });
      addEventListener('mouseup', end); el.addEventListener('touchend', end);
      addEventListener('keydown', (ev) => { if (ev.key === 'Escape') P.clearMeasure(); }); }
    // horizontal line tool (7 Nov loop): click to place, click a line (within 6 px) to remove; shared by all timeframes, saved per market
    el.addEventListener('click', (ev) => { if (!P.hlOn || ev.altKey) return; if (ev.target.closest && ev.target.closest('.ch-tools')) return;
      const r = el.getBoundingClientRect(), y = ev.clientY - r.top, pr = series.coordinateToPrice(y); if (pr == null || !isFinite(pr)) return;
      const L = window.msHLines.get(), hit = L.findIndex((v) => { const c = series.priceToCoordinate(v); return c != null && Math.abs(c - y) <= 6; });
      if (hit >= 0) L.splice(hit, 1); else L.push(+pr.toFixed(Math.max(0, INST.dec)));
      window.msHLines.set(L); });
    // Fibonacci retracement (7 Nov loop): two clicks (swing start, swing end) draw 0 / 23.6 / 38.2 / 50 / 61.8 / 78.6 / 100 lines;
    // saved per market and timeframe; the toolbar button clears an existing one
    { const FK = `ms-fib-${instKey}-${tf.id}`, LV = [[0, '0'], [0.236, '23.6'], [0.382, '38.2'], [0.5, '50'], [0.618, '61.8'], [0.786, '78.6'], [1, '100']];
      P._fib = []; let A = null;
      const btn = () => el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-fib');
      const mark = (on) => { const b = btn(); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } el.classList.toggle('measuring', on || !!P.measureOn || !!P.hlOn); };
      P.drawFib = function () { P._fib.forEach((l) => { try { series.removePriceLine(l); } catch (e) {} }); P._fib = []; let f = null; try { f = JSON.parse(localStorage.getItem(FK) || 'null'); } catch (e) {} if (!f) return;
        const [a, b] = f, gold = G.theme === 'dark' ? 'rgba(224,165,38,' : 'rgba(176,122,10,';
        LV.forEach(([l, t]) => P._fib.push(series.createPriceLine({ price: b + (a - b) * l, color: gold + (l === 0.5 || l === 0.618 ? '.95)' : '.55)'), lineWidth: l === 0.618 ? 2 : 1, lineStyle: l === 0 || l === 1 ? LW.LineStyle.Solid : LW.LineStyle.Dashed, axisLabelVisible: l === 0.5 || l === 0.618, title: `Fib ${t}` }))); };
      P.fibTool = function () { let has = false; try { has = !!localStorage.getItem(FK); } catch (e) {}
        if (P.fibOn) { P.fibOn = false; A = null; mark(false); return; }
        if (has) { try { localStorage.removeItem(FK); } catch (e) {} P.drawFib(); return; }
        P.fibOn = true; A = null; if (P.hlOn) { const h = el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-hl'); if (h) h.click(); } mark(true); };
      el.addEventListener('click', (ev) => { if (!P.fibOn || ev.altKey) return; if (ev.target.closest && ev.target.closest('.ch-tools')) return;
        const r = el.getBoundingClientRect(), pr = series.coordinateToPrice(ev.clientY - r.top); if (pr == null || !isFinite(pr)) return;
        if (A == null) { A = pr; return; } if (Math.abs(pr - A) < 1e-9) return;
        try { localStorage.setItem(FK, JSON.stringify([+A.toFixed(INST.dec + 1), +pr.toFixed(INST.dec + 1)])); } catch (e) {}
        A = null; P.fibOn = false; mark(false); P.drawFib(); });
      addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && P.fibOn) { P.fibOn = false; A = null; mark(false); } });
      setTimeout(() => P.drawFib(), 0); }
    // trend lines (7 Nov loop): two clicks on candles, drawn as a line extended to the latest candle; up to 12 per chart, saved per market and timeframe
    { const TK = `ms-tl-${instKey}-${tf.id}`; P._tl = []; let T1 = null;
      const get = () => { try { return JSON.parse(localStorage.getItem(TK) || '[]'); } catch (e) { return []; } };
      const btn = () => el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-tl');
      const mark = (on) => { const b = btn(); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } el.classList.toggle('measuring', on || !!P.measureOn || !!P.hlOn || !!P.fibOn || !!P.posOn); };
      P.drawTl = function () { P._tl.forEach((s2) => { try { chart.removeSeries(s2); } catch (e) {} }); P._tl = []; if (!P.bars || !P.bars.length || P.rp) return;
        const idx = new Map(P.bars.map((b, i) => [b.time, i])), last = P.bars[P.bars.length - 1], col = chartLight() ? 'rgba(41,98,255,.85)' : 'rgba(94,140,255,.9)';
        get().forEach(([a, pa, b, pb]) => { const ta = a + TZ, tb = b + TZ, ia = idx.get(ta), ib = idx.get(tb); if (ia == null || ib == null || ia === ib) return;
          const [i1, p1, i2, p2] = ia < ib ? [ia, pa, ib, pb] : [ib, pb, ia, pa], t1 = P.bars[i1].time, t2 = P.bars[i2].time, data = [{ time: t1, value: p1 }, { time: t2, value: p2 }];
          if (last.time > t2) data.push({ time: last.time, value: p1 + (p2 - p1) * (P.bars.length - 1 - i1) / (i2 - i1) });
          const ls = chart.addLineSeries({ color: col, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: () => null });
          try { ls.setData(data); } catch (e) {} P._tl.push(ls); }); };
      P.tlTool = function () { if (P.tlOn) { P.tlOn = false; T1 = null; mark(false); return; } P.tlOn = true; T1 = null; mark(true); };
      P.tlClear = function () { try { localStorage.removeItem(TK); } catch (e) {} P.tlOn = false; T1 = null; mark(false); P.drawTl(); };
      el.addEventListener('click', (ev) => { if (!P.tlOn || ev.altKey) return; if (ev.target.closest && ev.target.closest('.ch-tools, .pos-chip')) return;
        const rc = el.getBoundingClientRect(), x = ev.clientX - rc.left, pr = series.coordinateToPrice(ev.clientY - rc.top), lg = chart.timeScale().coordinateToLogical(x);
        if (pr == null || !isFinite(pr) || lg == null || !P.bars) return; const i = Math.max(0, Math.min(P.bars.length - 1, Math.round(lg))), t = P.bars[i].time - TZ;
        if (!T1) { T1 = [t, +pr.toFixed(INST.dec + 1)]; return; } if (T1[0] === t) return;
        const L = get(); L.push([T1[0], T1[1], t, +pr.toFixed(INST.dec + 1)]); try { localStorage.setItem(TK, JSON.stringify(L.slice(-12))); } catch (e) {}
        T1 = null; P.tlOn = false; mark(false); P.drawTl(); });
      addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && P.tlOn) { P.tlOn = false; T1 = null; mark(false); } }); }
    // position tool (7 Nov loop): click entry, then stop; draws entry / stop / 1R / 2R lines with the size for the risk setting
    { const QK = `ms-pos-${instKey}-${tf.id}`; P._pos = []; let E = null;
      const btn = () => el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-pos');
      const mark = (on) => { const b = btn(); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } el.classList.toggle('measuring', on || !!P.measureOn || !!P.hlOn || !!P.fibOn); };
      P.drawPos = function () { P._pos.forEach((l) => { try { series.removePriceLine(l); } catch (e) {} }); P._pos = []; let q = null; try { q = JSON.parse(localStorage.getItem(QK) || 'null'); } catch (e) {} if (!q) { if (P.posChip) P.posChip(null); return; }
        const [en, st] = q, r = Math.abs(en - st), buy = en > st, d = buy ? 1 : -1; let sz = ''; try { sz = sizeText(r, en); } catch (e) {}
        const pct = (v) => `${(Math.abs(v - en) / en * 100).toFixed(2)}%`;
        P._pos.push(series.createPriceLine({ price: en, color: '#2962ff', lineWidth: 2, lineStyle: LW.LineStyle.Solid, axisLabelVisible: true, title: `${buy ? '▲ Long' : '▼ Short'} · ${sz}` }));
        P._pos.push(series.createPriceLine({ price: st, color: '#f23645', lineWidth: 2, lineStyle: LW.LineStyle.Solid, axisLabelVisible: true, title: `Stop −1R · ${fmt(r)} (${pct(st)})` }));
        P._pos.push(series.createPriceLine({ price: en + d * r, color: 'rgba(8,153,129,.6)', lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: false, title: '1R' }));
        P._pos.push(series.createPriceLine({ price: en + d * 2 * r, color: '#089981', lineWidth: 2, lineStyle: LW.LineStyle.Solid, axisLabelVisible: true, title: `Target +2R · ${pct(en + d * 2 * r)}` }));
        P.posChip([en, st, en + d * 2 * r, buy, sz]); };
      // action chip for the planned position (7 Nov loop): copy it as an MT5 / cTrader order, or clear it
      P.posChip = function (q) { let c = el.querySelector('.pos-chip'); if (!q) { if (c) c.remove(); return; }
        if (!c) { c = document.createElement('div'); c.className = 'pos-chip'; el.appendChild(c); }
        const [en, st, tp, buy, sz] = q, f = (v) => (+v).toFixed(INST.dec), sym = String(INST.label || instKey).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        const last = P.bars && P.bars.length ? P.bars[P.bars.length - 1].close : null, typ = last == null ? '' : (buy ? en < last : en > last) ? ' LIMIT' : ' STOP';
        const mt5 = `${sym} ${buy ? 'BUY' : 'SELL'}${typ} ${f(en)} SL ${f(st)} TP ${f(tp)}`;
        const ct = `${buy ? 'Buy' : 'Sell'}${typ ? typ.toLowerCase() + ' order' : ''} ${sym} @ ${f(en)} | Stop loss ${f(st)} | Take profit ${f(tp)}`;
        c.innerHTML = `<b class="${buy ? 'up' : 'dn'}">${buy ? '▲ Long' : '▼ Short'}${typ}</b><span>${f(en)} · SL ${f(st)} · TP ${f(tp)}${sz ? ` · ${esc(sz)}` : ''}</span><button type="button" data-pc="mt5">Copy MT5</button><button type="button" data-pc="ct">cTrader</button><button type="button" data-pc="x" aria-label="Remove the position plan">×</button>`;
        c.onclick = async (ev) => { ev.stopPropagation(); const b = ev.target.closest('[data-pc]'); if (!b) return; const k = b.dataset.pc;
          if (k === 'x') { if (P.posTool) P.posTool(); return; }
          const v = k === 'mt5' ? mt5 : ct; try { await navigator.clipboard.writeText(v); } catch (e) { msCopy(v); } const o = b.textContent; b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = o; }, 1400); window.msTrack && msTrack('Position ticket', { fmt: k }); }; };
      P.posTool = function () { let has = false; try { has = !!localStorage.getItem(QK); } catch (e) {}
        if (P.posOn) { P.posOn = false; E = null; mark(false); return; }
        if (has) { try { localStorage.removeItem(QK); } catch (e) {} P.drawPos(); return; }
        if (P.fibOn && P.fibTool) P.fibTool(); if (P.hlOn) { const h = el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-hl'); if (h) h.click(); }
        P.posOn = true; E = null; mark(true); };
      el.addEventListener('click', (ev) => { if (!P.posOn || ev.altKey) return; if (ev.target.closest && ev.target.closest('.ch-tools')) return;
        const rc = el.getBoundingClientRect(), pr = series.coordinateToPrice(ev.clientY - rc.top); if (pr == null || !isFinite(pr)) return;
        if (E == null) { E = pr; return; } if (Math.abs(pr - E) < 1e-9) return;
        try { localStorage.setItem(QK, JSON.stringify([+E.toFixed(INST.dec + 1), +pr.toFixed(INST.dec + 1)])); } catch (e) {}
        E = null; P.posOn = false; mark(false); P.drawPos(); });
      addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && P.posOn) { P.posOn = false; E = null; mark(false); } });
      setTimeout(() => P.drawPos(), 0); }
    // bar replay (7 Nov loop): hide everything after a chosen candle and step forward one bar at a time (practice reading the chart)
    { const bar = document.createElement('div'); bar.className = 'rp-bar'; bar.hidden = true;
      bar.innerHTML = '<button type="button" data-rp="-1" aria-label="One candle back">◀</button><button type="button" data-rp="play" aria-label="Play">▶</button><button type="button" data-rp="1" aria-label="One candle forward">▶|</button><span class="rp-t"></span><button type="button" data-rp="x" aria-label="Exit replay">Exit</button>';
      el.appendChild(bar); let timer = null;
      const show = () => { const B = P.bars.slice(0, P.rp.i); series.setData(P.view(B)); P.setLine(B); if (lgHover === false) { const lb = B[B.length - 1]; if (lb) lg.innerHTML = `<span class="k">Replay</span><span class="k">O</span><b>${fmt(lb.open)}</b><span class="k">H</span><b>${fmt(lb.high)}</b><span class="k">L</span><b>${fmt(lb.low)}</b><span class="k">C</span><b>${fmt(lb.close)}</b>`; } try { vol.setData([]); } catch (e) {} const b = B[B.length - 1];
        bar.querySelector('.rp-t').textContent = b ? `${new Date((b.time - TZ) * 1000).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${P.rp.i}/${P.bars.length}` : ''; };
      const step = (d) => { if (!P.rp) return; P.rp.i = Math.max(20, Math.min(P.bars.length, P.rp.i + d)); show(); if (P.rp.i >= P.bars.length) stop(); };
      const stop = () => { clearInterval(timer); timer = null; bar.querySelector('[data-rp="play"]').textContent = '▶'; };
      // the structure drawings are worked out from all candles, so they are hidden while replaying (they would show the future)
      P.replay = (on) => { if (on && P.bars && P.bars.length > 40) { P.rp = { i: Math.max(20, P.bars.length - 120) }; bar.hidden = false; detach(overlay); try { series.setMarkers([]); } catch (e) {} (P.priceLines || []).concat(P._ct || []).forEach((l) => { try { l.applyOptions({ lineVisible: false, axisLabelVisible: false, title: '' }); } catch (e) {} }); try { if (LY.vwapS) LY.vwapS.setData([]); } catch (e) {} if (P.drawTl) P.drawTl(); el.classList.add('replaying'); show(); chart.timeScale().scrollToRealTime(); }
        else { stop(); P.rp = null; bar.hidden = true; el.classList.remove('replaying'); if (G.mode === 'meridian') attach(overlay); P._mkSig = null; P._ctSig = null; P.rebuild(true); } };
      bar.addEventListener('click', (ev) => { const b = ev.target.closest('[data-rp]'); if (!b) return; const a = b.dataset.rp;
        if (a === 'x') { P.replay(false); const t = el.closest('.ms-pane') && el.closest('.ms-pane').querySelector('.ch-rp'); if (t) { t.classList.remove('on'); t.setAttribute('aria-pressed', 'false'); } }
        else if (a === 'play') { if (timer) stop(); else { b.textContent = '❚❚'; timer = setInterval(() => step(1), 600); } } else step(+a); });
      addEventListener('keydown', (ev) => { if (!P.rp || !el.offsetParent || /INPUT|TEXTAREA|SELECT/.test((ev.target || {}).tagName || '')) return; if (ev.key === 'ArrowRight') { ev.preventDefault(); step(1); } else if (ev.key === 'ArrowLeft') { ev.preventDefault(); step(-1); } }); }
    // Heikin Ashi display (7 Nov loop): only the drawn candles change; P.bars (analysis, levels, legend) stay the real OHLC
    P.view = function (B) { if (!G.ha) { P._ha = null; return B; } const H = []; B.forEach((b, i) => { const c = (b.open + b.high + b.low + b.close) / 4, o = i ? (H[i - 1].open + H[i - 1].close) / 2 : (b.open + b.close) / 2; H.push({ time: b.time, open: o, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c), close: c }); }); P._ha = H; return H; };
    P.viewBar = function (b) { if (!G.ha || !P._ha || !P._ha.length) return b; const H = P._ha; if (H[H.length - 1].time === b.time) H.pop(); const p = H[H.length - 1], c = (b.open + b.high + b.low + b.close) / 4, o = p ? (p.open + p.close) / 2 : (b.open + b.close) / 2, h = { time: b.time, open: o, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c), close: c }; H.push(h); if (H.length > P.bars.length + 5) H.shift(); return h; };
    // log price scale (7 Nov loop): equal % moves look equal, useful on D1 / H4 over long ranges
    P.setLog = function () { try { chart.priceScale('right').applyOptions({ mode: G.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal }); } catch (e) {} };
    P.rebuild = function (keepView) {
      const off = G.offset;
      P.bars = P.raw.map((b) => ({ time: b.time + TZ, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off, volume: b.volume || 0 }));
      if (P.rp) return;   // replaying: keep the hidden future hidden (analysis resumes on exit)
      series.setData(P.view(P.bars)); P.setLine(P.bars); P.setStyle();
      P.setLog();
      P.setVol(); P.setEma(); P.setShade(); P.setVwap(); if (P.drawTl) P.drawTl(); if (P.setInd) P.setInd();
      P.analyze();
      if (!keepView || !P.fitted) P.fit();
      P.legend();
    };
    P.fit = function () {
      if (!P.bars || el.clientWidth === 0) return;
      tvView(chart, P.bars.length);   // a readable candle width (24 Nov 2026), not every candle squeezed in
      P.fitted = true;
    };
    // ICT markup (7 Nov, owner: "don't mix the council with the ICT" — a header switch picks Meridian or ICT): fair value gaps
    // (last 4 unfilled each way), session liquidity (Asia / London high-low, New York midnight open) and the 50% of yesterday's range
    P.ictOv = new Overlay(); P._ictPL = [];
    P.ictDraw = function () {
      const B = P.bars, R = P.raw; if (!B || B.length < 30 || !R) return; const n = B.length, off = G.offset || 0;
      const items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] };
      fvgItems(B, items);
      (P._ictPL || []).forEach((l) => { try { series.removePriceLine(l); } catch (e) {} }); P._ictPL = [];
      const PL = (price, title, color, dash) => P._ictPL.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle: dash ? LW.LineStyle.Dashed : LW.LineStyle.Solid, axisLabelVisible: true, title: plT(title, el.clientWidth) }));
      ictSess(B, R, tf, items, PL, panes['1d'] && panes['1d'].raw, off);
      P.ictOv.set(items);
    };
    P.setMode = function (m) {
      if (P._mode === m && m !== 'meridian') return;   // same mode again: nothing to redo
      P._mode = m;
      if (m === 'clean') {   // candles only: both markups off, their price lines and markers gone; indicators, drawings and plans stay
        detach(overlay); detach(P.ictOv);
        (P.priceLines || []).forEach((pl) => { try { series.removePriceLine(pl); } catch (e) {} }); P.priceLines = [];
        (P._ictPL || []).forEach((l) => { try { series.removePriceLine(l); } catch (e) {} }); P._ictPL = [];
        try { series.setMarkers([]); } catch (e) {} P._mkSig = null; P._ctSig = null; try { P.planLinesDraw(); } catch (e) {} return; }
      if (m === 'ict') { detach(overlay); attach(P.ictOv);
        (P.priceLines || []).forEach((pl) => { try { series.removePriceLine(pl); } catch (e) {} }); P.priceLines = []; try { P.planLinesDraw(); } catch (e) {} try { series.setMarkers([]); } catch (e) {} P._mkSig = null; P.ictDraw(); }
      else { detach(P.ictOv); (P._ictPL || []).forEach((l) => { try { series.removePriceLine(l); } catch (e) {} }); P._ictPL = [];
        if (!P.rp) attach(overlay); P._mkSig = null; P._ctSig = null; if (P.A) P.draw(); }
    };
    P.analyze = function () {
      const bars = P.bars, k = msClosedN(bars, tf.sec, Date.now() / 1000, TZ);
      if (k < 40) return;
      P.A = msAnalyze(k < bars.length ? bars.slice(0, k) : bars, PIVOT);   // closed candles only: a BO needs a close beyond the level
      P.S = P.A.last ? msNextSetup(bars, P.A) : null;
      if (G.mode === 'ict') P.ictDraw(); else if (G.mode !== 'clean') P.draw();
      P.readout();
      topDown();
    };
    P.draw = function () {
      if (G.mode === 'clean') { P.priceLines.forEach((pl) => { try { series.removePriceLine(pl); } catch (e) {} }); P.priceLines = []; P.planLinesDraw(); return; }
      const bars = P.bars, n = bars.length, A = P.A, S = P.S;
      const items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] };
      merItems(bars, A, S, tf, items, fmt, true);
      P5pv = [];
      if (tf.id === '5m') try { replicaItems(items, bars); } catch (e) { /* the other panes not loaded yet */ }
      P.pv = items.path.map((q) => q.p).concat(tf.id === '5m' ? P5pv : []);
      overlay.set(items);
      P.priceLines.forEach((pl) => series.removePriceLine(pl)); P.priceLines = [];
      if (S && G.show.next !== false) P.priceLines.push(series.createPriceLine({ price: S.invalid, color: '#787b86', lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: plT('Invalidation', el.clientWidth), lineVisible: G.show.detail }));
      P.planLinesDraw();
    };
    P.planLines = [];
    P.planLinesDraw = function () {
      P.planLines.forEach((pl) => series.removePriceLine(pl)); P.planLines = [];
      if (PUB) {   // guests (8 Nov, owner): the desk's gold trade on every timeframe, drawn like the main system: entry line, stop zone red, target zone green
        const g = G.gplan, ok = g && instKey === 'xau' && P.bars && P.bars.length;
        if (!P.gOv) { P.gOv = new Overlay(); attach(P.gOv); }
        if (!ok) { P.gOv.set({ boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] }); return; }
        // as the earlier guest H4 chart drew it: dashed level lines across the pane plus the two zones
        const add = (price, color, title) => { if (price == null || !isFinite(price)) return; P.planLines.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title, lineVisible: true })); };
        add(g.entry, '#7aa2ff', 'Entry'); add(g.stop, '#f2576f', 'Stop'); add(g.t1, '#2fbf8f', 'Target');
        const n = P.bars.length; let i0 = P.bars.findIndex((b) => b.time + tf.sec > (g.t0 || 0)); if (i0 < 0) i0 = Math.max(0, n - 12);   // from the bar the trade was placed in, out to the right like the main system
        const i1 = n + 14, boxes = [{ l1: i0, l2: i1, hi: Math.max(g.entry, g.stop), lo: Math.min(g.entry, g.stop), fill: 'rgba(242,87,111,.16)', stroke: 'rgba(242,87,111,.55)' }];
        if (g.t1 != null) boxes.push({ l1: i0, l2: i1, hi: Math.max(g.entry, g.t1), lo: Math.min(g.entry, g.t1), fill: 'rgba(47,191,143,.15)', stroke: 'rgba(47,191,143,.55)' });
        boxes.push({ l1: i0, l2: i1, hi: g.entry, lo: g.entry, fill: null, stroke: '#7aa2ff', dash: true });
        P.gOv.set({ boxes, lines: [], labels: [], path: [], vlines: [], segs: [] }); return; }
      const pl = G.plan;
      if (!G.show.plan || !pl || tf.id === '4h' || G.mode === 'ict') return;   // ICT mode: no council plan lines
      const add = (price, color, title, style) => P.planLines.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title, lineVisible: G.show.detail }));
      add(pl.entry, '#2962ff', 'Entry', LW.LineStyle.Solid);
      add(pl.stop, '#f23645', 'Stop', LW.LineStyle.Solid);
      add(pl.t1, '#089981', 'T1', LW.LineStyle.Dashed);
      if (tf.id !== '1m') add(pl.t2, '#089981', 'T2', LW.LineStyle.Dotted);
    };
    P.readout = function () {
      const A = P.A, e = A.last, box = $(`ms-r-${tf.id}`), chip = $(`ms-t-${tf.id}`);
      if (!e) { chip.textContent = 'No BO yet'; chip.className = 'ms-chip'; box.textContent = 'Not enough swings to mark structure on this timeframe yet.'; return; }
      const sell = A.trend < 0;
      chip.textContent = sell ? 'Bearish' : 'Bullish';
      chip.className = 'ms-chip ' + (sell ? 'ms-chip-sell' : 'ms-chip-buy');
      const lastBO = `${e.structure ? 'BO Structure' : e.dir < 0 ? 'BO Sell' : 'BO Buy'} ${fmt(e.level)} · ${ftime(P.bars[e.breakIdx].time)}`;
      const vrP = e.vr ? e.vr.p : (A.ext ? A.ext.p : null), mid = vrP === null ? null : ((e.dir < 0 ? e.top : e.bot) + vrP) / 2;
      box.innerHTML = `<span>Last <b>${lastBO}</b></span><span>Origin <b>${fmt(e.bot)} – ${fmt(e.top)}</b></span>` +
        (mid !== null ? `<span>50% <b>${fmt(mid)}</b></span><span>${e.vr ? 'VR' : 'Extreme'} <b>${fmt(vrP)}</b></span>` : '') + `<span>${P.S ? P.S.phase : ''}</span>`;
    };
    P.push = function (k) {   // live candle from the websocket / poll (raw PAXG prices)
      if (!P.raw) return;
      const last = P.raw[P.raw.length - 1];
      if (k.time === last.time) Object.assign(last, k);
      else if (k.time > last.time) { P.raw.push(k); if (P.raw.length > CAP) P.raw.shift(); }
      else return;
      const off = G.offset, b = { time: k.time + TZ, open: k.open + off, high: k.high + off, low: k.low + off, close: k.close + off, volume: k.volume || 0 };
      if (P.bars[P.bars.length - 1].time === b.time) { b.volume = Math.max(b.volume, P.bars[P.bars.length - 1].volume || 0); P.bars[P.bars.length - 1] = b; } else P.bars.push(b);
      if (P.bars.length > P.raw.length) P.bars.shift();
      // perf (9 Nov): a pane that is off screen (another view, another timeframe picked, or scrolled away) only keeps its data;
      // the canvases are brought up to date in one go when it shows again (P.resync), instead of being repainted on every tick
      if (!P.vis && !P.rp) { P._stale = true; const now = Date.now(); if (k.closed || !P._t || now - P._t > 2000) { P._t = now; P.analyze(); } return; }
      P.tickEma(b); P.tickShade(b);
      if (G.showVol !== false) { const rk = P.raw[P.raw.length - 1]; if (rk.volume > 0 || P.raw.some((x) => x.volume > 0)) try { vol.update({ time: b.time, value: rk.volume || 0, color: vcol(rk) }); } catch (e) {} }
      if (!P.rp) { series.update(P.viewBar(b)); try { lineS.update({ time: b.time, value: b.close }); } catch (e) {} }
      if (!lgHover && !P.rp) P.legend();
      const now = Date.now();
      if (k.closed || !P._t || now - P._t > 2000) { P._t = now; P.analyze(); if (G.showVwap === true && !P.rp) P.setVwap(); if (P._ind.length && !P.rp) P.setInd(); }
    };
    new ResizeObserver(() => { if (!P.fitted && el.clientWidth > 0 && P.bars) requestAnimationFrame(P.fit); }).observe(el);
    P.vis = true;
    P.resync = function () {
      if (!P._stale || !P.bars || !P.bars.length || P.rp) return; P._stale = false;
      try { series.setData(P.view(P.bars)); P.setLine(P.bars); P.setVol(); P.setEma(); P.setShade(); if (G.showVwap === true) P.setVwap(); if (P._ind && P._ind.length) P.setInd(); } catch (e) {}
      P.legend();
    };
    if (window.IntersectionObserver) new IntersectionObserver((es) => { const v = es[es.length - 1].isIntersecting; if (v === P.vis) return; P.vis = v; if (v && P._stale) requestAnimationFrame(P.resync); }, { rootMargin: '120px 0px' }).observe(el);
    return P;
  }

  TFS.forEach((tf) => { const p = makePane(tf); if (p) panes[tf.id] = p; });
  // ChronosTrade's drawing tools on every chart (18 Nov 2026; assets/ms-draw.js, loaded with defer, picks these up): the same
  // shapes on every chart of a market, drawn and edited on any of them. Display only.
  window.msCharts = window.msCharts || { list: [], add(cx) { this.list.push(cx); document.dispatchEvent(new CustomEvent('ms:chart', { detail: cx })); } };
  Object.values(panes).forEach((P) => window.msCharts.add({ id: P.tf.id, el: P.el, chart: P.chart, series: P.series, bars: () => P.bars || [], sec: () => P.tf.sec, market: () => instKey, TZ, dec: () => INST.dec ?? 2, fmt: (v) => fmt(v), visible: () => P.vis !== false && !(VCH && VCH.hidden) }));   // IntersectionObserver, no layout read each frame (27 Nov 2026)
  // the paper trading account (assets/ms-paper.js, 18 Nov 2026): the page's one-minute candles, the 15-minute candles for its ATR
  // stop, and one-minute candles of another market for the catch-up of its open positions. Read only.
  window.msPaperHost = { key: instKey, insts: INSTRUMENTS, TZ, m1: () => (panes['1m'] && panes['1m'].bars) || [], atr: () => (panes['15m'] && panes['15m'].bars) || [],
    // (k, from): one read up to now, as before. (k, from, to) (20 Nov 2026): one window of the catch-up; the candle service's own
    // answer is marked `whole` (an empty window is then a closed market, not a failed read), a failed read answers null
    since: async (k, from, to) => { const I = INSTRUMENTS[k], tf = TFS.find((t) => t.id === '1m');
      if (to && I && I.md && MD.base && MD.on !== false) { try { const j = await getJSON(`${location.origin}${MD.base}bars?sym=${I.md}&tf=${tf.id}&from=${Math.floor(from)}&to=${Math.ceil(to)}`); if (j && Array.isArray(j.bars)) { j.bars.whole = true; return j.bars; } return null; } catch (e) { if (!/ 503$/.test(e.message)) return null; } }
      return rangeBars(tf, I, from, to || Date.now() / 1000); } };
  document.dispatchEvent(new Event('ms:paperhost'));
  // key levels (7 Nov loop): previous day / week high and low and today's open, as quiet dotted lines on the intraday charts
  // the levels from a market's daily candles (raw prices): [title, price, pivot?]
  function klList(d) { const L = [];
    if (PUB) return L;   // guests: no key levels (8 Nov)
    if (G.showKL !== false && d && d.length > 8) {
      const now = Date.now() / 1000, day = Math.floor(now / 86400) * 86400, prev = d.filter((b) => b.time < day), cur = d.find((b) => b.time === day);
      const pd = prev[prev.length - 1], wk = (t) => Math.floor((t / 86400 + 3) / 7);   // weeks start Monday (UTC)
      const thisW = wk(day), pw = prev.filter((b) => wk(b.time) === thisW - 1);
      if (pd) L.push(['PDH', pd.high], ['PDL', pd.low]);
      if (pw.length) L.push(['PWH', Math.max(...pw.map((b) => b.high))], ['PWL', Math.min(...pw.map((b) => b.low))]);
      if (cur) L.push(['DO', cur.open]);
    }
    // daily floor pivots (7 Nov loop): from yesterday's high / low / close
    if (G.showPiv === true && d && d.length > 2) { const day = Math.floor(Date.now() / 1000 / 86400) * 86400, pd = d.filter((b) => b.time < day).pop();
      if (pd) { const P0 = (pd.high + pd.low + pd.close) / 3, rg = pd.high - pd.low; L.push(['P', P0, 1], ['R1', 2 * P0 - pd.low, 1], ['S1', 2 * P0 - pd.high, 1], ['R2', P0 + rg, 1], ['S2', P0 - rg, 1]); } }
    return L;
  }
  // klList's levels as quiet price lines on a series (returned, for removal); off = the chart's price offset
  const klLines = (series, L, off) => L.map(([t, v, pv]) => pv ? series.createPriceLine({ price: +v + off, color: t === 'P' ? 'rgba(156,39,176,.8)' : 'rgba(156,39,176,.45)', lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: t === 'P', title: t }) : series.createPriceLine({ price: +v + off, color: t === 'DO' ? 'rgba(154,164,178,.55)' : /H$/.test(t) ? 'rgba(8,153,129,.55)' : 'rgba(242,54,69,.55)', lineWidth: 1, lineStyle: LW.LineStyle.SparseDotted, axisLabelVisible: true, title: t }));
  // Display refreshes only. Alerts and data collection have independent lifecycles.
  function visibleTimer(render,delay,period) {
    let timer,started=false;
    const stop=()=>{clearTimeout(timer);timer=null;};
    function start(){
      stop();
      if(document.hidden)return;
      function run(){
        if(document.hidden)return;
        started=true;timer=setTimeout(run,period);render();
      }
      timer=setTimeout(run,started?0:delay);
    }
    document.addEventListener('visibilitychange',start);
    window.addEventListener('pagehide',stop);
    window.addEventListener('pageshow',e=>{if(e.persisted)start();});
    start();
  }
  function keyLevels() {
    const L = klList(panes['1d'] && panes['1d'].raw), off = G.offset || 0;
    ['4h', '1h', '15m', '5m', '1m'].forEach((id) => { const P = panes[id]; if (!P || !P.series) return;
      (P._kl || []).forEach((l) => { try { P.series.removePriceLine(l); } catch (e) {} });
      P._kl = klLines(P.series, L, off); });
    if (window.msSplitKL) window.msSplitKL();   // and the Split screen's free chart
  }
  visibleTimer(keyLevels, 2500, 60e3);
  // your own horizontal lines (drawn with the line tool), per market in localStorage
  window.msHLines = {
    key: () => 'ms-hl-' + instKey,
    get() { try { return JSON.parse(localStorage.getItem(this.key()) || '[]').filter((v) => isFinite(v)); } catch (e) { return []; } },
    set(L) { try { localStorage.setItem(this.key(), JSON.stringify(L.slice(-30))); } catch (e) {} drawHLines(); },
  };
  function drawHLines() { const L = window.msHLines.get();
    Object.values(panes).forEach((P) => { if (!P.series) return; (P._hl || []).forEach((l) => { try { P.series.removePriceLine(l); } catch (e) {} });
      P._hl = L.map((v) => P.series.createPriceLine({ price: v, color: chartLight() ? 'rgba(42,46,57,.7)' : 'rgba(209,212,220,.75)', lineWidth: 1, lineStyle: LW.LineStyle.Solid, axisLabelVisible: true, title: '' })); }); }
  setTimeout(drawHLines, 2000);
  // range meter (7 Nov loop): today's range against the 14-day average daily range, and where price sits inside today's range
  function rangeMeter() {
    const el = document.getElementById('ms-adr'), d = panes['1d'] && panes['1d'].raw; if (!el) return;
    if (!d || d.length < 16) { el.hidden = true; return; }
    const day = Math.floor(Date.now() / 86400e3) * 86400, cur = d[d.length - 1].time === day ? d[d.length - 1] : null, prev = d.filter((b) => b.time < day).slice(-14);
    if (!cur || prev.length < 10) { el.hidden = true; return; }
    const adr = prev.reduce((a, b) => a + (b.high - b.low), 0) / prev.length, rng = cur.high - cur.low, pct = rng / adr * 100, pos = rng ? (cur.close - cur.low) / rng * 100 : 50;
    el.hidden = false; el.classList.toggle('hot', pct >= 100);
    el.innerHTML = `<span class="adr-k">Range today</span><b>${fmt(rng)}</b><span class="adr-k">of ADR ${fmt(adr)}</span><span class="adr-bar" title="${pct.toFixed(0)}% of the 14-day average daily range used"><i style="width:${Math.min(100, pct).toFixed(1)}%"></i></span><b class="adr-p">${pct.toFixed(0)}%</b><span class="adr-sep"></span><span class="adr-k">In today's range</span><span class="adr-pos" title="0% = today's low, 100% = today's high"><i style="left:${pos.toFixed(1)}%"></i></span><b>${pos.toFixed(0)}%</b>`;
  }
  visibleTimer(rangeMeter, 3000, 15e3);
  // watchlist strip (7 Nov loop): OANDA markets with today's change; tap to switch the charts to that market
  // the strip's row is held while the quotes load (9 Nov: the toolbar and charts jumped down ~50 px when it appeared, CLS 0.14 for guests)
  { const w = document.getElementById('ms-wl'); if (w && MD.base) w.classList.add('wl-wait'); }
  async function watchlist() {
    const el = document.getElementById('ms-wl'); if (!el) return; if (!MD.base || MD.on === false) { el.classList.remove('wl-wait'); return; }
    const Q = await mdQuotes();   // same quotes and change basis as Home "Markets now" (defined below; runs after the script has loaded)
    const ok = Object.keys(INSTRUMENTS).filter((k) => Q[k]).map((k) => Q[k]); el.classList.remove('wl-wait'); if (!ok.length) return;
    el.hidden = false;
    el.innerHTML = ok.map((r) => { const I = INSTRUMENTS[r.k], d = I.dec ?? 2; return `<a href="?s=${r.k}#charts" class="wl-i${r.k === instKey ? ' cur' : ''}"${r.k === instKey ? ' aria-current="true"' : ''} title="${I.label}: change vs the previous day's close (OANDA, UTC days)${r.closed ? ` · closed, last price ${mdWd(r.day)}` : ''}"><b>${I.label}</b><span>${(+r.c).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}</span><em class="${r.ch >= 0 ? 'up' : 'dn'}">${r.ch >= 0 ? '+' : '−'}${Math.abs(r.ch).toFixed(2)}%</em></a>`; }).join('');
  }
  // Shared OANDA quotes (home-accuracy, 7 Nov): one fetch per market feeds the Home "Markets now" cards and the scanner's % column,
  // so both show the same price and the same change basis. Change = last price vs the previous trading day's close, on OANDA's
  // 00:00 UTC daily candles; a short Sunday-evening candle is skipped so Monday (and Sunday night) compare with Friday's close.
  // closed = the newest daily candle is complete (weekend / holiday); stale = no H1 candle in the last 3 hours while not closed.
  const MDQ = { at: 0, p: null, q: {} };
  // one unit of a cross's quote currency in US dollars, from the shared quotes (null until they are in)
  window.msQuotes = () => mdQuotes();   // the watchlist beside the chart reads the same shared quotes
  // crypto has no OANDA quote: Kraken's public ticker (the page's own crypto source), change against today's 00:00 UTC open (27 Nov 2026);
  // read by the watchlist beside the chart only, at most every 25 s; a failed read keeps the last good quotes
  { const KR = { btc: 'XBTUSD', eth: 'ETHUSD', sol: 'SOLUSD', xrp: 'XRPUSD' }, KRK = { XXBTZUSD: 'btc', XBTUSD: 'btc', XETHZUSD: 'eth', ETHUSD: 'eth', SOLUSD: 'sol', XXRPZUSD: 'xrp', XRPUSD: 'xrp' };
    let CQ = {}, cAt = 0;
    window.msCryptoQuotes = async () => { if (Date.now() - cAt < 25e3) return CQ; cAt = Date.now();
      try { const j = await fetch('https://api.kraken.com/0/public/Ticker?pair=' + Object.values(KR).join(','), { cache: 'no-store' }).then((r) => r.json()), n = {};
        for (const [key, v] of Object.entries((j && j.result) || {})) { const k = KRK[key], c = v && v.c ? +v.c[0] : NaN, o = v ? +v.o : NaN; if (k && c > 0 && o > 0) n[k] = { k, c, ch: (c - o) / o * 100, src: 'kraken' }; }
        if (Object.keys(n).length) CQ = n; } catch (e) { /* keep the last good quotes */ } return CQ; }; }
  window.msQuoteUsd = (I) => { if (!I || !I.quote) return null; const q = MDQ.q[I.quote[0]]; if (!q || !(q.c > 0)) return null; return I.quote[1] > 0 ? q.c : 1 / q.c; };
  function mdQuotes() {
    if (!MD.base || MD.on === false || window.msBootGate) return Promise.resolve({});   // no quotes under the first-load sign-in card
    if (MDQ.p && Date.now() - MDQ.at < 50e3) return MDQ.p;
    MDQ.at = Date.now();
    MDQ.p = (async () => {
      const keys = Object.keys(INSTRUMENTS).filter((k) => INSTRUMENTS[k].md);
      await Promise.all(keys.map(async (k) => { try {
        const [h, d] = await Promise.all([fetch(`${location.origin}${MD.base}bars?sym=${INSTRUMENTS[k].md}&tf=1h&n=24`).then((r) => r.json()), fetch(`${location.origin}${MD.base}bars?sym=${INSTRUMENTS[k].md}&tf=1d&n=4`).then((r) => r.json())]);
        const hb = (h.bars || []).filter((b) => isFinite(+b.close)), db = (d.bars || []).filter((b) => isFinite(+b.close)); if (hb.length < 2 || db.length < 2) return;
        const last = db[db.length - 1], prev = db.slice(0, -1).filter((b) => new Date(b.time * 1000).getUTCDay() !== 0).pop() || db[db.length - 2];
        const c = +hb[hb.length - 1].close, o = +prev.close, lastH = hb[hb.length - 1].time, closed = !last.live, now = Date.now() / 1000;
        MDQ.q[k] = { k, c, ch: (c - o) / o * 100, pts: hb.map((b) => +b.close), day: last.time, lastH, closed, stale: !closed && now - (lastH + 3600) > 3 * 3600, at: Date.now() };
      } catch (e) { /* keep the last good quote */ } }));
      return MDQ.q;
    })();
    return MDQ.p;
  }
  const mdWd = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  const mdHm = (t) => new Date(t * 1000).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  // the council's D1 for a market when its snapshot is recent (D1 moves slowly; 6 h covers skipped runs), with the feed it came from
  function councilD1(k) {
    let s = null; try { s = COUNCIL.snap; } catch (e) { return null; }   // COUNCIL is declared further down the script
    if (!s || !s.markets || !s.markets[k] || !(Date.now() - Date.parse(s.at) < 6 * 3600e3)) return null;
    const v = (s.markets[k].trend || {})['1d']; if (v !== 1 && v !== -1) return null;
    const ds = (s.d1src || {})[k];
    return { v, src: ds ? ds.src : 'Kraken', at: s.at };
  }
  // Home "Markets now" (7 Nov loop): each OANDA market with price, change on the day and a 24 h sparkline from H1 candles.
  // States (design pass, 7 Nov): skeleton cards on load (same size as the real ones, so nothing shifts), "markets closed"
  // over the weekend, "delayed" when a refresh fails after a good one, and a quiet retry note when nothing loads.
  const HMK = { last: null, px: {}, fails: 0, drawn: false };
  const hmkClosed = (d = new Date()) => { const wd = d.getUTCDay(), h = d.getUTCHours(); return wd === 6 || (wd === 0 && h < 22) || (wd === 5 && h >= 21); };
  const hmkTime = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function homeMarketsState() {
    const box = document.getElementById('h-mk'), k = document.getElementById('h-mk-k'), st = document.getElementById('h-mk-st'); if (!box || !k || !st) return;
    const closed = HMK.last ? HMK.allClosed : hmkClosed(), stale = HMK.last && Date.now() - HMK.last > 3 * 60e3;
    box.dataset.state = !HMK.last ? (HMK.fails ? 'error' : 'loading') : stale ? 'stale' : closed ? 'closed' : 'live';
    k.textContent = closed ? `${HMK.day ? mdWd(HMK.day) + ' session' : 'last session'} vs day before · tap to chart` : '% vs prior day\'s close (UTC) · line 24 h';
    st.innerHTML = !HMK.last ? '' : stale ? `<i></i>Delayed · as of ${hmkTime(new Date(HMK.last))}` : closed ? '<i></i>Markets closed' : `<i></i>Live · ${hmkTime(new Date(HMK.last))}`;
  }
  (() => { const el = document.getElementById('h-mk-row'), box = document.getElementById('h-mk'); if (!el || !box || !MD.base || MD.on === false) return;
    const n = Object.keys(INSTRUMENTS).filter((k) => INSTRUMENTS[k].md).length;
    el.innerHTML = Array.from({ length: n }, () => '<span class="h-mk-i h-mk-sk" aria-hidden="true"><span class="h-mk-t"><b></b><em></em></span><span class="h-mk-p"><b></b></span><span class="h-mk-m"></span><span class="h-mk-g"></span></span>').join('');
    box.hidden = false; homeMarketsState();
    const hd = document.getElementById('h-date'); if (hd && !hd.textContent) hd.textContent = new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); })();
  async function homeMarkets() {
    const el = document.getElementById('h-mk-row'), box = document.getElementById('h-mk'); if (!el || !box || !MD.base || MD.on === false) { if (box) box.hidden = true; return; }
    const Q = await mdQuotes();
    const ok = Object.keys(INSTRUMENTS).filter((k) => Q[k]).map((k) => Q[k]);
    if (!ok.length) { HMK.fails++; if (!HMK.last) { el.innerHTML = '<p class="h-mk-err">Live prices could not load. Retrying every minute.</p>'; box.removeAttribute('aria-busy'); } homeMarketsState(); return; }
    HMK.fails = 0; HMK.last = Math.max(...ok.map((r) => r.at || 0)); HMK.allClosed = ok.every((r) => r.closed); HMK.day = ok[0].day; HMK.anyStale = ok.some((r) => r.stale);
    const spark = (pts, up) => { const lo = Math.min(...pts), hi = Math.max(...pts), W = 96, H = 28, sx = W / (pts.length - 1), y = (v) => hi === lo ? H / 2 : 2 + (H - 4) * (1 - (v - lo) / (hi - lo));
      const d = pts.map((v, i) => `${i ? 'L' : 'M'}${(i * sx).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
      return `<svg class="h-mk-sp ${up ? 'up' : 'dn'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d} L${W} ${H} L0 ${H}Z"/><path class="l" d="${d}"/></svg><i class="h-mk-dot ${up ? 'up' : 'dn'}" style="top:${(y(pts[pts.length - 1]) / H * 100).toFixed(1)}%" aria-hidden="true"></i>`; };
    el.innerHTML = ok.map((r, ix) => { const I = INSTRUMENTS[r.k], dd = I.dec ?? 2, up = r.ch >= 0, d1 = councilD1(r.k), prev = HMK.px[r.k], px = (+r.c).toLocaleString('en-US', { minimumFractionDigits: dd, maximumFractionDigits: dd }), pc = `${up ? '+' : '−'}${Math.abs(r.ch).toFixed(2)}%`;
      const tk = prev != null && r.c !== prev ? (r.c > prev ? 'tk-u' : 'tk-d') : '';
      // per-card status only where it differs from the section pill (one market closed or delayed while others trade)
      const st = r.closed && !HMK.allClosed ? `<span class="h-mk-cs">Closed · ${mdWd(r.day)}</span>` : r.stale ? `<span class="h-mk-cs warn">Delayed · ${esc(mdHm(r.lastH + 3600))}</span>` : '';
      const d1t = d1 ? `<span class="h-mk-d1 ${d1.v > 0 ? 'up' : 'dn'}">D1 ${d1.v > 0 ? '▲' : '▼'}</span>` : '';
      const tip = `${I.label} ${px} · ${pc} vs the previous day's close (OANDA, 00:00 UTC days)${r.closed ? ` · market closed, last price from ${mdWd(r.day)}` : r.stale ? ` · no new candle since ${mdHm(r.lastH + 3600)}` : ''}${d1 ? ` · council D1 ${d1.v > 0 ? 'up' : 'down'} (${d1.src} daily candles, what the Trader trades on)` : ''} · open chart`;
      return `<a class="h-mk-i${r.closed ? ' closed' : ''}${r.k === instKey ? ' cur' : ''}" style="--i:${ix}" href="?s=${r.k}#charts" title="${esc(tip)}" aria-label="${esc(tip)}"><span class="h-mk-t"><b>${I.label}</b><em class="${up ? 'up' : 'dn'}">${pc}</em></span><span class="h-mk-p"><b class="${tk}">${px}</b></span><span class="h-mk-m">${d1t}${st}</span><span class="h-mk-g">${spark(r.pts, up)}</span></a>`; }).join('');
    ok.forEach((r) => { HMK.px[r.k] = r.c; });
    if (!HMK.drawn) { HMK.drawn = true; el.classList.add('draw'); setTimeout(() => el.classList.remove('draw'), 1800); }
    box.hidden = false; box.removeAttribute('aria-busy'); homeMarketsState(); hmkEdge();
    try { if (SCAN.el) renderScan(); } catch (e) {}
  }
  setTimeout(homeMarkets, 2000); setInterval(() => { if (!document.hidden && (location.hash === '' || location.hash === '#home')) homeMarkets(); }, 60e3);
  visibleTimer(homeMarketsState, 30e3, 30e3);
  // phone scroller: fade the edge that has more cards behind it
  const hmkEdge = () => { const el = document.getElementById('h-mk-row'); if (!el) return; const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2; const v = [l && 'l', r && 'r'].filter(Boolean).join(' '); if (v) el.dataset.more = v; else delete el.dataset.more; };
  document.getElementById('h-mk-row')?.addEventListener('scroll', hmkEdge, { passive: true }); window.addEventListener('resize', hmkEdge);
  setTimeout(watchlist, 2500); setInterval(() => { if (!document.hidden && location.hash === '#charts') watchlist(); }, 60e3);
  // timeframe alignment strip (7 Nov loop): the last structure break direction on each timeframe at a glance; tap one to open that chart
  // market cycle: the legs of D1, H4, H1, M15 and M5 handed to msCycle, and its reading in words under the alignment strip
  const CYC = '#a64dc9', RTR = '#e08a1e';
  // the Mosha storyline for a pane: the timeframe above's last BO with its trend, this pane's breaks after it (msMosha)
  function moshaNow(id, bars) {
    const up = { '4h': '1d', '1h': '4h', '15m': '1h', '5m': '15m' }[id], hp = up && panes[up], P = panes[id];
    if (!hp || !hp.A || !hp.bars || !hp.bars.length || !P || !P.A) return null;
    const A = hp.A, H = hp.bars, mv = A.last && A.last.dir === A.trend ? A.last : A.events.slice().reverse().find((e) => e.dir === A.trend);
    if (!mv || !A.trend) return null; const tf0 = TFS.find((t) => t.id === id), Bc = tf0 ? bars.slice(0, msClosedN(bars, tf0.sec, Date.now() / 1000, TZ)) : bars;   // an EG needs a closed candle
    const M = msMosha({ dir: A.trend, level: mv.level, t: H[mv.breakIdx].time, ext: A.ext ? A.ext.p : NaN, far: A.trend > 0 ? mv.bot : mv.top },
      { events: P.A.events.map((e) => ({ dir: e.dir, level: e.level, t: Bc[e.breakIdx] ? Bc[e.breakIdx].time : Infinity, fromT: Bc[e.fromIdx] ? Bc[e.fromIdx].time : 0, top: e.top, bot: e.bot })), bars: Bc },
      CUR && CUR.md === 'xau' ? 0.3 : 0);
    if (M) M.htf.label = (TFS.find((t) => t.id === up) || {}).label || up;
    return M;
  }
  function cycleNow() {
    const legs = ['1d', '4h', '1h', '15m', '5m'].filter((id) => panes[id] && panes[id].A && panes[id].bars && panes[id].bars.length).map((id) => {
      const P = panes[id], A = P.A, B = P.bars, tf = TFS.find((t) => t.id === id);
      const mv = A.last && A.last.dir === A.trend ? A.last : A.events.slice().reverse().find((e) => e.dir === A.trend);
      return { id, label: tf.label, dir: A.trend || 0, ext: A.ext ? A.ext.p : NaN, move: mv ? { level: mv.level, top: mv.top, bot: mv.bot, t: B[mv.breakIdx].time } : null,
        events: A.events.map((e) => ({ dir: e.dir, level: e.level, structure: e.structure, t: B[e.breakIdx].time, fromT: B[e.fromIdx].time })) };
    });
    return msCycle(legs);
  }
  // which part of the cycle each timeframe is in, in its chart header (13 Nov 2026, owner): Moving / Pulling back / Continuation,
  // the direction, and which lower timeframe says so; a timeframe with no lower reading shows its own trend
  function cycleTags(CY) {
    document.querySelectorAll('#v-charts .ms-pane[data-tf]').forEach((pn) => { const id = pn.dataset.tf, ph = pn.querySelector('.ms-ph'); if (!ph || id === 'split') return;
      let tg = ph.querySelector('.ms-cy'); if (!tg) { tg = document.createElement('span'); tg.className = 'ms-cy'; const chip = ph.querySelector('.ms-chip'); ph.insertBefore(tg, chip ? chip.nextSibling : null); }
      const P = panes[id], px = P && P.bars && P.bars.length ? P.bars[P.bars.length - 1].close : NaN;
      let r = CY.find((x) => x.parent === id), st = msStage(r, px, fmt), w, cls, tip;
      if (st) { w = st.text.split(' · ')[0].replace(/^\d /, ''); cls = ['', 'move', 'pullback', 'resumed'][st.step]; tip = `${st.text}. ${st.tip}`; }   // 14 Nov 2026, owner: fewer labels; the detail is in the tooltip
      else { const up = CY.find((x) => x.child === id && x.phase !== 'none'), su = up && msStage(up, px, fmt);
        if (su) { w = `In ${up.pl} ${su.text.replace(/^\d /, '').split(' · ')[0].toLowerCase()}`; cls = ['', 'move', 'pullback', 'resumed'][su.step]; tip = `${id.toUpperCase()} sits inside this ${up.pl} stage. ${su.tip}`; }
        else { const d = r && r.dir ? r.dir : P && P.A ? P.A.trend : 0; w = d ? `Trend ${d < 0 ? '▼' : '▲'}` : ''; cls = 'trend'; tip = 'This timeframe\'s own trend.'; } }
      tg.textContent = w; tg.hidden = !w; tg.className = 'ms-cy ' + cls;
      tg.title = w ? `${tip} A reading of structure, not a tested rule.` : ''; });
  }
  function cycleStrip() {
    const el = document.getElementById('ms-cycle');
    const CY = G.cycle = cycleNow(); try { cycleTags(CY); } catch (e) {}
    if (!el) return;
    const r4 = CY.find((r) => r.parent === '4h' && r.child === '1h');
    if (!CY.some((r) => r.phase !== 'none')) { el.hidden = true; return; }
    const ar = (d) => (d < 0 ? '▼' : '▲'), way = (d) => (d < 0 ? 'down' : 'up');
    const chip = (r) => r.phase === 'none' ? '' : `<span class="cy-c ${r.phase}" title="${r.cl} read against ${r.pl}">${r.pl} ${ar(r.dir)} <b>${r.phase === 'move' ? 'moving' : r.phase === 'pullback' ? 'pulling back' : 'continuation'}</b> <small>(${r.cl})</small></span>`;
    let say = '';
    if (r4 && r4.target) { const T = r4.target, hl = r4.dir < 0 ? 'low' : 'high';
      say = r4.phase === 'move' ? `H4 is moving ${way(r4.dir)} and H1 agrees: no pullback yet. An H1 ChoCh ${ar(-r4.dir)} would start it.`
        : r4.phase === 'pullback' ? `H1 ChoCh ${ar(-r4.dir)} at ${fmt(r4.choch.level)} (${ftime(r4.choch.t)}): the H4 move ${way(r4.dir)} is pulling back. Pullback target: H4 50% ${fmt(T.p50)}, then the H4 origin ${fmt(T.origin)}. The first M15 / M5 ChoCh back ${way(r4.dir)} starts the continuation: target the H4 ${hl} ${fmt(T.ext)}.`
          : `H1 ChoCh ${ar(r4.dir)} at ${fmt(r4.resume.level)} (${ftime(r4.resume.t)}), the first after the pullback: the H4 continuation has started. Target the H4 ${hl} ${fmt(T.ext)}.`; }
    el.hidden = false;
    el.innerHTML = `<div class="cy-row"><span class="cy-h">Market cycle</span>${CY.map(chip).join('')}</div>${say ? `<p class="cy-say">${say} <small>A reading of structure, not a tested rule.</small></p>` : ''}`;
  }
  visibleTimer(cycleStrip, 3600, 10e3);
  // The structure assistant's facts (22 Nov 2026, #ms-sa-js): what the panes already read on CLOSED candles (msAnalyze, msInternal,
  // msInternalLeg, msCycle / msStage / msPath), with times in UTC (the panes' times carry TZ). Reads only; fetches and stores nothing.
  window.msStructFacts = function () {
    const nowS = Date.now() / 1000, dec = CUR && CUR.dec != null ? CUR.dec : 2, rd = (v) => (isFinite(v) ? +(+v).toFixed(dec) : null), tfs = [], ivOf = {};
    let price = null, priceT = null;
    for (const id of ['1d', '4h', '1h', '15m', '5m']) {
      const P = panes[id], tf = TFS.find((t) => t.id === id), A = P && P.A; if (!A || !P.bars || !tf) continue;
      const n = Math.min(A.n || 0, P.bars.length), B = P.bars.slice(0, n); if (n < 40) continue;
      const ut = (i) => (B[i] ? B[i].time - TZ : null), brk = (e) => ({ dir: e.dir, level: rd(e.level), t: ut(e.breakIdx), structure: !!e.structure });
      const ib = msInternal(B, n, PIVOT), iv = msInternalLeg(B, n, A.trend, ib.concat(A.events).sort((a, b) => a.breakIdx - b.breakIdx), PIVOT); ivOf[id] = iv;
      tfs.push({ tf: id, trend: A.trend || 0, closedThrough: ut(n - 1) == null ? null : ut(n - 1) + tf.sec, last: A.last ? brk(A.last) : null,
        protected: A.prot ? { level: rd(A.prot.p), t: ut(A.prot.i), swept: !!A.prot.swept } : null,
        extreme: A.ext ? { level: rd(A.ext.p), t: ut(A.ext.i), fixed: !!A.ext.fixed } : null,
        breaks: A.events.slice(-6).map(brk), internal: ib.slice(-4).map(brk),
        internalLeg: iv ? { dir: iv.dir, from: rd(iv.from), to: rd(iv.to), p50: rd(iv.p50), reached: !!iv.reached } : null });
      price = rd(B[n - 1].close); priceT = ut(n - 1) + tf.sec;
    }
    const cycle = cycleNow().map((r) => { const P = panes[r.parent], k = P && P.A ? Math.min(P.A.n || 0, P.bars.length) : 0, px = k ? P.bars[k - 1].close : NaN, st = msStage(r, px, fmt), path = msPath(r, px, ivOf[r.parent]);
      return { parent: r.parent, child: r.child, dir: r.dir, phase: r.phase, p50: r.target ? rd(r.target.p50) : null, origin: r.target ? rd(r.target.origin) : null, ext: r.target ? rd(r.target.ext) : null,
        choch: r.choch ? { level: rd(r.choch.level), t: r.choch.t - TZ } : null, resume: r.resume ? { level: rd(r.resume.level), t: r.resume.t - TZ } : null,
        stage: st ? st.text : '', path: (path || []).map((g) => ({ to: rd(g.to), kind: g.kind })) }; });
    const up = tfs.filter((x) => x.last && x.last.dir > 0).length, down = tfs.filter((x) => x.last && x.last.dir < 0).length;
    return { market: instKey, label: CUR ? CUR.label : instKey, facts: { at: Math.floor(nowS), dec, price, priceT, tfs, cycle, alignment: { up, down, n: tfs.length } } };
  };
  function mtfStrip() {
    const el = document.getElementById('ms-mtf'); if (!el) return;
    const rows = TFS.map((tf) => { const P = panes[tf.id], e = P && P.A && P.A.last; return { tf, dir: e ? (e.dir < 0 ? -1 : 1) : 0 }; }).filter((r) => panes[r.tf.id]);
    if (!rows.some((r) => r.dir)) { el.hidden = true; return; }
    const up = rows.filter((r) => r.dir > 0).length, dn = rows.filter((r) => r.dir < 0).length, n = rows.length;
    el.hidden = false;
    el.innerHTML = rows.map((r) => `<button type="button" class="mtf-c ${r.dir > 0 ? 'up' : r.dir < 0 ? 'dn' : ''}" data-tfgo="${r.tf.id}" title="${r.tf.label}: last break ${r.dir > 0 ? 'up (BO Buy)' : r.dir < 0 ? 'down (BO Sell)' : 'none yet'}"><b>${r.tf.label}</b>${r.dir > 0 ? '▲' : r.dir < 0 ? '▼' : '–'}</button>`).join('')
      + `<span class="mtf-sum ${up > dn ? 'up' : dn > up ? 'dn' : ''}">${up >= dn ? `${up}/${n} up` : `${dn}/${n} down`}</span>`;
  }
  visibleTimer(mtfStrip, 3500, 10e3);
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-tfgo]'); if (!b) return; const v = document.querySelector(`[data-view="${b.dataset.tfgo}"]`); if (v) v.click(); });
  // the charts that carry this market's council trades: the panes of these timeframes, plus the Split screen's free chart when it
  // shows this market on one of them
  const ctTargets = (ids) => ids.map((id) => [id, panes[id]]).concat(window.msSplitCT ? window.msSplitCT(ids) : []);
  // chart layer toggles (volume, sessions, EMAs, VWAP): every pane and the Split screen's free chart
  const lyAll = (f) => { Object.values(panes).forEach((P) => P[f] && P[f]()); if (window.msSplitLayers) window.msSplitLayers(); };
  // council trades on the live charts (7 Nov loop): this market's open / pending council trades as entry, stop and target lines
  function councilLines() {
    let T = []; try { T = (COUNCIL.trades || []).filter((x) => x.market === instKey && !x.shadow && (x.status === 'open' || x.status === 'pending') && isFinite(x.entry) && isFinite(x.stop)); } catch (e) {}
    if (G.showCT === false || G.mode !== 'meridian') T = [];
    const sig = JSON.stringify(T.map((x) => [x.id, x.entry, x.stop, x.t1, x.status]));
    ctTargets(['4h', '1h', '15m', '5m', '1m']).forEach(([id, P]) => { if (!P || !P.series || P.rp || P._ctSig === sig) return; P._ctSig = sig;
      (P._ct || []).forEach((l) => { try { P.series.removePriceLine(l); } catch (e) {} }); P._ct = [];
      T.forEach((x) => { const nm = `${x.side === 'buy' ? '▲' : '▼'} ${x.name || x.k}${x.status === 'pending' ? ' (limit)' : ''}`;
        P._ct.push(P.series.createPriceLine({ price: x.entry, color: '#2962ff', lineWidth: 2, lineStyle: x.status === 'pending' ? LW.LineStyle.Dashed : LW.LineStyle.Solid, axisLabelVisible: true, title: nm }));
        P._ct.push(P.series.createPriceLine({ price: x.stop, color: '#f23645', lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: 'SL' }));
        if (isFinite(x.t1)) P._ct.push(P.series.createPriceLine({ price: x.t1, color: '#089981', lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: 'TP' })); }); });
  }
  // council trade history as chart markers (7 Nov loop): entries (arrows) and exits (dots with the R result) on H4 / H1 / M15
  function councilMarkers() {
    let T = []; try { T = (COUNCIL.trades || []).filter((x) => x.market === instKey && !x.shadow && x.entry && (x.filled || x.opened) && x.status !== 'pending' && x.status !== 'missed' && x.status !== 'expired' && x.status !== 'skipped').sort((a, b) => (b.filled || b.opened) - (a.filled || a.opened)).slice(0, 60); } catch (e) {}
    if (G.showCT === false || G.mode !== 'meridian') T = [];
    ctTargets(['4h', '1h', '15m']).forEach(([id, P]) => { if (!P || !P.series || P.rp || !P.bars || !P.bars.length) return;
      const tf = TFS.find((t) => t.id === id), have = new Set(P.bars.map((b) => b.time)), bt = (t) => Math.floor(t / tf.sec) * tf.sec + TZ, mk = [];
      T.forEach((x) => { const buy = x.side !== 'sell', te = bt(x.filled || x.opened);
        if (have.has(te)) mk.push({ time: te, position: buy ? 'belowBar' : 'aboveBar', shape: buy ? 'arrowUp' : 'arrowDown', color: '#2962ff', text: id === '15m' ? (x.name || x.k) : '' });
        if (x.closed && x.R != null && isFinite(x.R)) { const tc = bt(x.closed); if (have.has(tc)) mk.push({ time: tc, position: buy ? 'aboveBar' : 'belowBar', shape: 'circle', color: x.R > 0.05 ? '#089981' : x.R < -0.05 ? '#f23645' : '#8a94a8', text: `${x.R > 0 ? '+' : ''}${(+x.R).toFixed(1)}R` }); } });
      const sig = JSON.stringify(mk.map((m) => [m.time, m.text, m.color])); if (P._mkSig === sig) return; P._mkSig = sig;
      try { P.series.setMarkers(mk.sort((a, b) => a.time - b.time)); } catch (e) {} });
  }
  visibleTimer(councilLines, 4000, 15e3);
  visibleTimer(councilMarkers, 4500, 30e3);
  { const k = document.getElementById('ms-show-ct'); try { G.showCT = localStorage.getItem('ms-ct') !== '0'; } catch (e) {} if (k) { k.checked = G.showCT !== false; k.addEventListener('change', () => { G.showCT = k.checked; try { localStorage.setItem('ms-ct', k.checked ? '1' : '0'); } catch (e) {} Object.values(panes).forEach((P) => { P._ctSig = null; P._mkSig = null; }); councilLines(); councilMarkers(); }); } }
  { const k = document.getElementById('ms-show-kl'); try { G.showKL = localStorage.getItem('ms-kl') !== '0'; } catch (e) {} if (k) { k.checked = G.showKL !== false; k.addEventListener('change', () => { G.showKL = k.checked; try { localStorage.setItem('ms-kl', k.checked ? '1' : '0'); } catch (e) {} keyLevels(); }); } }
  // compare overlay control: pick a market, its candles (OANDA / exchange) are rebased onto every chart and refreshed each minute
  { const sel = document.getElementById('ms-cmp');
    if (sel) {
      Object.keys(INSTRUMENTS).filter((k) => k !== instKey).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = `${INSTRUMENTS[k].label} · ${INSTRUMENTS[k].name}`; sel.appendChild(o); });
      try { const v = localStorage.getItem('ms-cmp-' + instKey); if (v && INSTRUMENTS[v]) sel.value = v; } catch (e) {}
      const run = async () => { const k = sel.value, I = INSTRUMENTS[k];
        await Promise.all(Object.entries(panes).map(async ([id, P]) => { if (!P.setCmp) return; if (!I) { P.setCmp(null); return; }
          try { const tf = TFS.find((t) => t.id === id), r = await fetchBars(tf, I, 500); P.setCmp(r.bars, I.label); } catch (e) { P.setCmp(null); } })); };
      sel.addEventListener('change', () => { try { localStorage.setItem('ms-cmp-' + instKey, sel.value); } catch (e) {} run(); window.msTrack && msTrack('Compare', { with: sel.value || 'none' }); });
      setTimeout(() => { if (sel.value) run(); }, 3000); setInterval(() => { if (sel.value && !document.hidden) run(); }, 60e3);
    } }
  { const k = document.getElementById('ms-show-shade'); try { G.showShade = localStorage.getItem('ms-shade') !== '0'; } catch (e) {} if (k) { k.checked = G.showShade !== false; k.addEventListener('change', () => { G.showShade = k.checked; try { localStorage.setItem('ms-shade', k.checked ? '1' : '0'); } catch (e) {} lyAll('setShade'); }); } }
  { const k = document.getElementById('ms-show-piv'); try { G.showPiv = localStorage.getItem('ms-piv') === '1'; } catch (e) {} if (k) { k.checked = G.showPiv === true; k.addEventListener('change', () => { G.showPiv = k.checked; try { localStorage.setItem('ms-piv', k.checked ? '1' : '0'); } catch (e) {} keyLevels(); }); } }
  { const k = document.getElementById('ms-show-vwap'); try { G.showVwap = localStorage.getItem('ms-vwap') === '1'; } catch (e) {} if (k) { k.checked = G.showVwap === true; k.addEventListener('change', () => { G.showVwap = k.checked; try { localStorage.setItem('ms-vwap', k.checked ? '1' : '0'); } catch (e) {} lyAll('setVwap'); }); } }
  { const k = document.getElementById('ms-show-ema'); try { G.showEma = localStorage.getItem('ms-ema') === '1'; } catch (e) {} if (k) { k.checked = G.showEma === true; k.addEventListener('change', () => { G.showEma = k.checked; try { localStorage.setItem('ms-ema', k.checked ? '1' : '0'); } catch (e) {} lyAll('setEma'); }); } }
  // chart layout presets (7 Nov loop): one tap flips the layer toggles; "Mine" is saved on this device
  { const box = document.getElementById('ms-lay'); if (box) { const all = () => [...document.querySelectorAll('.ms-tog input[type=checkbox][id^="ms-show-"]')];
    const OFF_CLEAN = ['ms-show-ema', 'ms-show-vwap', 'ms-show-piv', 'ms-show-shade', 'ms-show-vol', 'ms-show-ha', 'ms-show-ct', 'ms-show-detail', 'ms-show-replica', 'ms-show-news', 'ms-show-sess', 'ms-show-next', 'ms-show-plan'];
    const NOT_FULL = ['ms-show-ha', 'ms-show-log', 'ms-show-detail'];
    const apply = (m) => all().forEach((c) => { if (!(c.id in m) || c.checked === m[c.id]) return; c.checked = m[c.id]; c.dispatchEvent(new Event('change', { bubbles: true })); });
    const flash = (b, t) => { const o = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = o; }, 1400); };
    box.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-lay]'); if (!b) return; const k = b.dataset.lay;
      if (k === 'wipe') { if (!(await msConfirm('Remove all your drawings (lines, trend lines, Fibonacci, position plans) on this market?', { title: 'Clear drawings', ok: 'Remove all', danger: true }))) return;
        try { Object.keys(localStorage).filter((x) => x === 'ms-hl-' + instKey || ['ms-tl-', 'ms-fib-', 'ms-pos-'].some((p2) => x.startsWith(p2 + instKey + '-'))).forEach((x) => localStorage.removeItem(x)); } catch (e) {}
        try { window.msHLines.set([]); } catch (e) {} Object.values(panes).forEach((P) => { P.drawTl && P.drawTl(); P.drawFib && P.drawFib(); P.drawPos && P.drawPos(); }); flash(b, 'Cleared ✓'); return; }
      if (k === 'save') { const m = {}; all().forEach((c) => { m[c.id] = c.checked; }); try { localStorage.setItem('ms-lay-mine', JSON.stringify(m)); } catch (e) {} flash(b, 'Saved ✓'); return; }
      let m = {}; if (k === 'clean') all().forEach((c) => { if (c.id !== 'ms-show-log') m[c.id] = !OFF_CLEAN.includes(c.id); });
      else if (k === 'full') all().forEach((c) => { if (c.id !== 'ms-show-log') m[c.id] = !NOT_FULL.includes(c.id); });
      else { try { m = JSON.parse(localStorage.getItem('ms-lay-mine') || 'null'); } catch (e) { m = null; } if (!m) { flash(b, 'Save one first'); return; } }
      apply(m); box.querySelectorAll('[data-lay]').forEach((x) => x.classList.toggle('on', x === b)); if (window.msTrack) try { window.msTrack('layout', { k }); } catch (e) {} }); } }
  { const v = document.getElementById('ms-show-log'); if (v) { v.checked = !!G.log; v.addEventListener('change', () => { G.log = v.checked; try { localStorage.setItem('ms-log', v.checked ? '1' : '0'); } catch (e) {} Object.values(panes).forEach((P) => P.setLog && P.setLog()); }); } }
  // chart type (Settings → Chart, and the Style button on the charts toolbar: one setter, both kept in step)
  const CS_NAME = { candles: 'Candles', line: 'Line', both: 'Candles + line', range: 'Line + ranges' };
  function setCs(m) { G.cs = ['line', 'both', 'range'].includes(m) ? m : 'candles'; try { localStorage.setItem('ms-cs', G.cs); } catch (e) {}
    const v = document.getElementById('ms-cs'); if (v) v.value = G.cs;
    document.querySelectorAll('#ms-sty-pop [data-cs]').forEach((b) => { const on = b.dataset.cs === G.cs; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const n = document.getElementById('ms-sty-now'), cl = document.getElementById('ms-sty-clean'); if (n) n.textContent = CS_NAME[G.cs] + (cl && cl.getAttribute('aria-pressed') === 'true' ? ' · clean' : '');
    Object.values(panes).forEach((P) => P.setStyle && P.setStyle()); }
  { const v = document.getElementById('ms-cs'); if (v) v.addEventListener('change', () => setCs(v.value)); setCs(G.cs); }
  // the Style popover (12 Nov 2026, owner: "make the chart cleaner, let me choose colour background and candle, I can't find the
  // line chart option"): chart type, colours (saved per device, ms-colors), and one "Clean look" switch over the busiest layers
  { const btn = $('ms-sty-btn'), pop = $('ms-sty-pop');
    // a wider screen: the panel opens under its button and is moved left when it would leave the screen (20 Nov 2026)
    const place = () => { pop.style.left = ''; if (innerWidth <= 640) return; const r = pop.getBoundingClientRect(), over = r.right - (innerWidth - 8);
      if (over > 0) pop.style.left = Math.round(-Math.min(over, r.left - 8)) + 'px'; };
    const open = (on) => { pop.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) place(); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); open(pop.hidden); });
    document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest('#ms-sty')) open(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { open(false); btn.focus(); } });
    pop.querySelectorAll('[data-cs]').forEach((b) => b.addEventListener('click', () => setCs(b.dataset.cs)));
    const T0 = () => (THEMES[G.theme] || THEMES.dark);
    const fill = () => { $('ms-sty-bg').value = hexOk(CUS.bg) ? CUS.bg : T0().bg; $('ms-sty-up').value = hexOk(CUS.up) ? CUS.up : (G.theme === 'light' ? '#c9ccd2' : UPC);
      $('ms-sty-dn').value = hexOk(CUS.dn) ? CUS.dn : (G.theme === 'light' ? '#131722' : DNC); $('ms-sty-ln').value = hexOk(CUS.ln) ? CUS.ln : '#2962ff'; };
    const save = () => { try { localStorage.setItem('ms-colors', JSON.stringify(CUS)); } catch (e) {} applyTheme(); };
    [['ms-sty-bg', 'bg'], ['ms-sty-up', 'up'], ['ms-sty-dn', 'dn'], ['ms-sty-ln', 'ln']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { CUS[k] = e.target.value; save(); }));
    $('ms-sty-reset').addEventListener('click', () => { CUS = {}; try { localStorage.removeItem('ms-colors'); } catch (e) {} fill(); applyTheme(); });
    $('ms-sty-paper').addEventListener('click', () => { CUS = Object.assign({}, CUS, PAPER); try { localStorage.setItem('ms-colors', JSON.stringify(CUS)); } catch (e) {} fill(); applyTheme(); });
    $('ms-sty-tv').addEventListener('click', () => { CUS = Object.assign({}, CUS, { up: UPC, dn: DNC, mono: false }); try { localStorage.setItem('ms-colors', JSON.stringify(CUS)); } catch (e) {} fill(); applyTheme(); });
    btn.addEventListener('click', fill); fill();
    // Clean look: switch the busiest layers off through their own checkboxes (so Settings shows the truth), remember what was on
    // 13 Nov 2026, owner: "make the charts more cleaner", then "too much labels just keep bo vr and cf": the clean look keeps the
    // BO lines, VR and CF and hides everything else, and it is ON the first time a device opens the charts
    // (ms-clean-v2 marks that this was done once; "Clean look" again brings back exactly what was on before)
    const BUSY = ['ms-show-hist', 'ms-show-vol', 'ms-show-shade', 'ms-show-kl', 'ms-show-news', 'ms-show-zones', 'ms-show-mosha', 'ms-show-cycle', 'ms-show-htf', 'ms-show-sess', 'ms-show-ct', 'ms-show-replica', 'ms-show-detail', 'ms-show-origin', 'ms-show-next', 'ms-show-plan'];
    const cb = $('ms-sty-clean'); let was = null; try { was = JSON.parse(localStorage.getItem('ms-clean') || 'null'); } catch (e) {}
    const mark = () => { cb.setAttribute('aria-pressed', String(!!was)); document.documentElement.dataset.clean = was ? '1' : ''; const n = $('ms-sty-now'); if (n) n.textContent = CS_NAME[G.cs] + (was ? ' · clean' : ''); };
    const setBox = (id, on) => { const x = $(id); if (x && x.checked !== on) { x.checked = on; x.dispatchEvent(new Event('change', { bubbles: true })); } };
    cb.addEventListener('click', () => {
      document.documentElement.dataset.clean = was ? '' : '1';   // read by merItems while the boxes below redraw the panes
      if (!was) { was = {}; BUSY.forEach((id) => { const x = $(id); if (x) { was[id] = x.checked; setBox(id, false); } }); }
      else { Object.entries(was).forEach(([id, on]) => setBox(id, on)); was = null; }
      Object.values(panes).forEach((p) => p.A && p.draw());
      try { was ? localStorage.setItem('ms-clean', JSON.stringify(was)) : localStorage.removeItem('ms-clean'); } catch (e) {} mark(); });
    { let v2 = null; try { v2 = localStorage.getItem('ms-clean-v2'); localStorage.setItem('ms-clean-v2', '1'); } catch (e) { v2 = '1'; }
      // after this script's set-up: the layer checkboxes get their change handlers (and their state from msPrefs) further down
      if (!v2) setTimeout(() => { if (was) { Object.entries(was).forEach(([id, on]) => setBox(id, on)); was = null; } cb.click(); }, 0);
      // iBO came back into the clean look (13 Nov 2026, owner: "its missing ibos"): a device already clean switches it on once
      else { let v3 = null; try { v3 = localStorage.getItem('ms-clean-v3'); localStorage.setItem('ms-clean-v3', '1'); } catch (e) { v3 = '1'; }
        if (!v3 && was && 'ms-show-ibos' in was) { delete was['ms-show-ibos']; try { localStorage.setItem('ms-clean', JSON.stringify(was)); } catch (e) {} setTimeout(() => setBox('ms-show-ibos', true), 0); } } }
    mark(); }
  { const v = document.getElementById('ms-show-ha'); try { G.ha = localStorage.getItem('ms-ha') === '1'; } catch (e) {} if (v) { v.checked = !!G.ha; v.addEventListener('change', () => { G.ha = v.checked; try { localStorage.setItem('ms-ha', v.checked ? '1' : '0'); } catch (e) {} Object.values(panes).forEach((P) => { if (P.raw && P.raw.length && P.rebuild) P.rebuild(true); }); }); } }
  { const v = document.getElementById('ms-show-vol'); try { G.showVol = localStorage.getItem('ms-vol') !== '0'; } catch (e) {} if (v) { v.checked = G.showVol !== false; v.addEventListener('change', () => { G.showVol = v.checked; try { localStorage.setItem('ms-vol', v.checked ? '1' : '0'); } catch (e) {} lyAll('setVol'); }); } }
  // Broker bridge panel (7 Nov loop): what the MT5 / cTrader CouncilBridge EA sees (mt5/signals.csv), when a bridge last read it, setup + EA downloads
  { const btn = document.getElementById('ms-br-open'); let dlg;
    const URL_ = 'https://aureumdesk.co.uk/cdata/mt5/signals.csv';
    const ago = (s) => { const d = Date.now() / 1000 - s; return d < 90 ? 'just now' : d < 5400 ? `${Math.round(d / 60)} min ago` : d < 172800 ? `${Math.round(d / 3600)} h ago` : `${Math.round(d / 86400)} d ago`; };
    const load = async () => {
      const st = dlg.querySelector('#br-st'), li = dlg.querySelector('#br-list');
      st.innerHTML = '<span class="br-k">Checking…</span>'; li.innerHTML = '';
      let csv = '', last = null;
      try { csv = await (await fetch(`${window.MS_CDATA}mt5/signals.csv?t=${Date.now()}`, { cache: 'no-store' })).text(); } catch (e) {}
      try { last = (await (await fetch('/api/bridge', { cache: 'no-store' })).json()).lastRead; } catch (e) {}
      const lines = csv.split('\n').filter(Boolean), gen = +((lines[0] || '').match(/generated (\d+)/) || [])[1] || 0, cols = (lines[1] || '').split(',');
      const recs = lines.slice(2).map((l) => { const v = l.split(','), o = {}; cols.forEach((c, i) => { o[c] = v[i]; }); return o; });
      const live = recs.filter((r) => r.status === 'open' || r.status === 'pending'), fresh = gen && Date.now() / 1000 - gen < 20 * 60;
      const lr = last && Date.parse(last.at) / 1000, lrOk = lr && Date.now() / 1000 - lr < 15 * 60;
      st.innerHTML = `<div class="br-c ${fresh ? 'ok' : 'warn'}"><span class="br-k">Council feed</span><b>${gen ? `updated ${ago(gen)}` : 'not found'}</b><small>${fresh ? 'the council is writing signals' : 'no new signals file for a while: the council bot may be paused'}</small></div>
        <div class="br-c ${lrOk ? 'ok' : lr ? 'warn' : ''}"><span class="br-k">Your bridge</span><b>${lr ? `${last.client === 'mt5' ? 'MT5' : 'cTrader'} read ${ago(lr)}` : 'no reads seen yet'}</b><small>${lrOk ? 'connected and mirroring' : lr ? 'not polling right now (terminal or EA off?)' : 'start the EA below; it shows up here within a couple of minutes'}</small></div>
        <div class="br-c"><span class="br-k">Live records</span><b>${live.length}</b><small>${recs.length} in the file (closed ones tell the EA to exit)</small></div>`;
      li.innerHTML = live.length ? live.map((r) => `<li><span class="pa-arr ${r.side === 'buy' ? 'above' : 'below'}">${r.side === 'buy' ? '↑' : '↓'}</span><span class="pa-w"><b>${(INSTRUMENTS[r.market] || {}).label || r.market.toUpperCase()} ${r.side.toUpperCase()} ${r.entryMode === 'limit' ? 'LIMIT' : 'MARKET'} ${r.entry}</b><small>${r.status} · stop ${r.stop}${r.t1 ? ` · target ${r.t1}` : ''} · ${r.k}${r.addOf ? ' · add' : ''}</small></span></li>`).join('') : '<li class="pa-empty">No open or pending council trades for the bridge right now.</li>';
    };
    const getFile = async (f) => {
      let pw = ''; try { pw = window.__tvwPw || ''; } catch (e) {}
      const ask = async () => { const r = await fetch('/api/bridge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ ownerPw: pw, file: f }) }); return r; };
      let r = await ask();   // the owner's session is enough (9 Nov); the password only when the server asks for it
      if (r.status === 403) { pw = (await msAsk('Owner password', '', { title: 'Download the bridge code', type: 'password', ok: 'Continue' })) || ''; if (!pw) return; r = await ask(); }
      if (!r.ok) { alert(r.status === 403 ? 'Owner password not accepted.' : `Download failed (${r.status}).`); return; }
      window.__tvwPw = pw;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await r.text()], { type: 'text/plain' })); a.download = f === 'mt5' ? 'CouncilBridge.mq5' : 'CouncilBridge.cs'; document.body.appendChild(a); a.click(); a.remove();
    };
    const open = () => {
      if (!dlg) {
        dlg = document.createElement('dialog'); dlg.className = 'pa-dlg tva-dlg'; dlg.setAttribute('aria-labelledby', 'br-h');
        dlg.innerHTML = `<div class="pa-top"><h2 id="br-h">Broker bridge</h2><button type="button" class="pa-x" aria-label="Close">×</button></div>
          <p class="pa-sub">The CouncilBridge Expert Advisor mirrors the council's trades on your MT5 or cTrader account (demo first). It reads the council's signals file every 30 seconds.</p>
          <div class="br-st" id="br-st"></div>
          <ul class="pa-list" id="br-list"></ul>
          <h3 class="br-h3">Set up</h3>
          <ol class="tva-steps"><li>Download the EA: <button type="button" class="pa-del br-dl" data-f="mt5">MT5 (.mq5)</button> <button type="button" class="pa-del br-dl" data-f="ctrader">cTrader (.cs)</button></li>
          <li>MT5: Tools → Options → Expert Advisors → tick <b>Allow WebRequest</b> and add <code>https://aureumdesk.co.uk</code>. cTrader: the cBot needs <b>Full access</b>.</li>
          <li>Attach it to any chart; the signals address is already filled in: <code class="br-url">${URL_}</code> <button type="button" class="pa-del" id="br-cp">Copy</button></li>
          <li>Check the risk inputs (0.25% per trade by default, daily loss and max drawdown guards) before going live.</li></ol>
          <div class="tva-acts"><button type="button" class="pa-del" id="br-re">Refresh status</button></div>`;
        document.body.appendChild(dlg);
        dlg.querySelector('.pa-x').onclick = () => dlg.close(); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
        dlg.querySelector('#br-re').onclick = load;
        dlg.querySelector('#br-cp').onclick = async (e) => { try { await navigator.clipboard.writeText(URL_); e.target.textContent = 'Copied ✓'; } catch (err) { msCopy(URL_); } };
        dlg.querySelectorAll('.br-dl').forEach((b) => b.onclick = () => getFile(b.dataset.f));
      }
      dlg.showModal(); load();
    };
    window.msOpenBridge = open;
    if (btn) btn.addEventListener('click', () => { const m = btn.closest('details'); if (m) m.open = false; open(); }); }
  const ACTIVE = TFS.filter((tf) => panes[tf.id]);
  // Crosshair sync: hovering a moment on one timeframe marks the same moment on the others (bar containing that time)
  (() => { const list = Object.values(panes); if (list.length < 2 || typeof list[0].chart.setCrosshairPosition !== 'function') return; let busy = false;
    const barAt = (P, t) => { const b = P.bars; if (!b || !b.length || t < b[0].time) return null; let lo = 0, hi = b.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b[m].time <= t) lo = m; else hi = m - 1; } return b[lo]; };
    list.forEach((src) => src.chart.subscribeCrosshairMove((par) => { if (busy) return; busy = true;
      try { list.forEach((P) => { if (P === src) return;
        if (!par || par.time == null || !par.point) { P.chart.clearCrosshairPosition(); return; }
        const b = barAt(P, par.time), vr = P.chart.timeScale().getVisibleRange(); if (b && vr && b.time >= vr.from && b.time <= vr.to) P.chart.setCrosshairPosition(b.close, b.time, P.series); else P.chart.clearCrosshairPosition(); }); } catch (e) {} finally { busy = false; } })); })();

  // ─── Top-down checklist (Mosha SOP across timeframes) ───
  function topDown() {
    const h4 = panes['4h'], h1 = panes['1h'], m15 = panes['15m'], m1 = panes['1m'];
    if (!h4.A || !h4.A.last || !h1.A || !m1.bars) return;
    const e = h4.A.last, dir = e.dir, sell = dir < 0, price = m1.bars[m1.bars.length - 1].close;
    const word = sell ? 'Sell' : 'Buy';
    const inOrigin = price >= e.bot && price <= e.top;
    const beyond = sell ? price > e.top : price < e.bot;
    const breakT = h4.bars[e.breakIdx].time;
    const d1 = panes['1d'], d1t = d1 && d1.A ? d1.A.trend : 0;
    const d1Note = !d1t ? '' : d1t === dir ? ` D1 agrees (${d1t < 0 ? 'down' : 'up'}trend).` : ` D1 is against it (${d1t < 0 ? 'down' : 'up'}trend), so take smaller size or wait.`;
    const h1Events = h1.A.events.filter((x) => x.breakIdx < h1.bars.length && h1.bars[x.breakIdx].time >= breakT);
    const vrDone = !!e.vr || h1Events.some((x) => x.dir === -dir) || h1.A.trend === -dir;
    const vr4 = e.vr ? e.vr.p : h4.A.ext.p, far4 = sell ? e.top : e.bot, fib4 = (far4 + vr4) / 2;
    let touch4 = null;
    for (const b of h1.bars) if (b.time > breakT && (sell ? b.high >= e.bot : b.low <= e.top)) { touch4 = b.time; break; }
    const ext4 = h1.bars.filter((b) => b.time > breakT).reduce((m, b) => sell ? Math.max(m, b.high) : Math.min(m, b.low), sell ? -Infinity : Infinity);
    const main4 = isFinite(ext4) && far4 !== vr4 && (ext4 - vr4) / (far4 - vr4) >= 0.5;
    const touched = touch4 !== null;
    const lastH1 = h1.A.last;
    const cfDone = touched && lastH1 && lastH1.dir === dir && h1.bars[lastH1.breakIdx].time >= touch4 && vrDone;
    const recentWith = (p, bars) => p.A && p.A.last && p.A.last.dir === dir && (p.bars.length - 1 - p.A.last.breakIdx) <= bars;
    const entry = (inOrigin || cfDone) && (recentWith(m15, 12) || recentWith(m1, 30));
    const steps = [
      { done: true,  t: `H4 BO ${word} at ${fmt(e.level)} (${ftime(breakT)}). Direction: ${word.toUpperCase()}.${d1Note}` },
      { done: vrDone, t: vrDone ? `H1 VR formed: the ${sell ? 'drop' : 'rally'} has reversed on H1.` : `H1 VR: wait for the ${sell ? 'selling' : 'buying'} to stop and reverse on H1.` },
      { done: touched, t: touched ? `Price came back into the H4 Origin ${fmt(e.bot)} – ${fmt(e.top)}, ${main4 ? 'past the 50% line: main structure' : 'still under the 50% line: internal structure'} (50% at ${fmt(fib4)}).` : `Wait for price to retrace into the H4 Origin ${fmt(e.bot)} – ${fmt(e.top)}. Under the 50% line (${fmt(fib4)}) is internal structure, past it is main structure.` },
      { done: cfDone, t: cfDone ? `H1 CF confirmed: H1 printed a BO ${word} from inside the Origin.` : `H1 CF: inside the Origin, wait for an H1 ${sell ? 'lower high and BO Sell' : 'higher low and BO Buy'}.` },
      { done: entry, t: entry ? `Entry window: M15 / M1 broke ${sell ? 'down' : 'up'} in line with H4. Enter on the pullback, stop just past the CF swing.` : `Entry: after the H1 CF, ${sell ? 'sell' : 'buy'} the pullback to the CF level on M15 / M1.` },
    ];
    let now = steps.findIndex((s) => !s.done);
    G.td = { word, done: steps.map((x) => x.done), now, beyond, entry };
    $('ms-td-steps').innerHTML = steps.map((s, k) => `<li class="${s.done ? 'done' : k === now ? 'now' : ''}"><span class="ms-dot" aria-hidden="true">${s.done ? '✓' : k + 1}</span><span>${s.t}</span></li>`).join('');
    const status = beyond ? `Price is beyond the H4 Origin. A close past ${fmt(sell ? e.top : e.bot)} flips H4 structure, so stand aside.`
      : entry ? `${word} setup is live.` : steps[now] ? `Next: ${steps[now].t}` : '';
    $('ms-td-now').textContent = status;
    $('ms-td-bias').textContent = `${word.toUpperCase()} SETUP`;
    $('ms-td-bias').className = 'ms-chip ' + (sell ? 'ms-chip-sell' : 'ms-chip-buy');
    $('ms-td-price').textContent = fmt(price);
    if (document.getElementById('ms-hdr-price')) {
      const hb = h1.bars, ref = hb.length > 24 ? hb[hb.length - 25].close : hb[0].close, ch = price - ref;
      const hpEl = document.getElementById('ms-hdr-price'), prevP = +hpEl.dataset.p;
      if (prevP && prevP !== price) { hpEl.classList.remove('tick-up', 'tick-down'); void hpEl.offsetWidth; hpEl.classList.add(price > prevP ? 'tick-up' : 'tick-down'); }
      hpEl.dataset.p = price;
      $o('ms-hdr-price').textContent = fmt(price);
      $o('ms-hdr-chg').textContent = `${ch >= 0 ? '+' : ''}${fmt(ch)} (${(ch / ref * 100).toFixed(2)}%) 24h`;
      $o('ms-hdr-chg').className = 'hdr-chg ' + (ch >= 0 ? 'up' : 'down');
      document.title = `${fmt(price)} · ${INST.label} Structure`;
    }
    $('ms-td-inval').textContent = fmt(sell ? e.top : e.bot);
    $('ms-td-align').innerHTML = ACTIVE.map((tf) => {
      const p = panes[tf.id], tr = p.A ? p.A.trend : 0;
      const cls = tr === dir ? 'ok' : tr === -dir ? 'against' : '';
      return `<span class="ms-al ${cls}">${tf.label} ${tr < 0 ? '▼' : tr > 0 ? '▲' : '–'}</span>`;
    }).join('');

    renderLevels([['Origin top', e.top, sell ? 'var(--sell)' : 'var(--buy)'], ['50% line', fib4, 'var(--ink-faint)'], ['Origin bottom', e.bot, sell ? 'var(--sell)' : 'var(--buy)'], ['VR extreme', vr4, '#f2b33d']], price);
    renderTrades(price);
    renderHome();
    councilHere(price);

    // Alerts when a step completes or H4 prints a new BO
    const key = `${e.dir}:${breakT}`, done = steps.map((x) => x.done);
    if (G.prev) {
      if (G.prev.key !== key) notify(`New H4 BO ${word}`, `H4 broke ${fmt(e.level)}. Origin ${fmt(e.bot)} – ${fmt(e.top)}.`);
      else done.forEach((d, k) => { if (d && !G.prev.done[k]) notify(k === 4 ? `${word} entry window` : `Step ${k + 1} done`, steps[k].t); });
      if (!G.prev.beyond && beyond) notify('Setup invalidated', status);
    }
    G.prev = { key, done, beyond };
  }

  // ─── Possible trades: the Mosha setup on three timeframe pairs ───
  // Council rules (stop buffer, paused setups, minimum R) — the Coach tunes these; the page loads them from the council data
  const CFG = { buf: 0.15, minRR: 1.2, minRisk: 0.6, paused: {} };
  const PAIRS = [
    { k: 'position', name: 'Position', h: '1d',  l: '1h',  e: 'H1 / M5', up: null },
    { k: 'swing',    name: 'Swing',    h: '4h',  l: '1h',  e: 'M15 / M1', up: '1d' },
    { k: 'intraday', name: 'Intraday', h: '1h',  l: '5m',  e: 'M5 / M1', up: '4h' },
    { k: 'scalp',    name: 'Scalp',    h: '15m', l: '1m',  e: 'M1',  up: '1h' },
  ];
  const LBL = { '1d': 'D1', '4h': 'H4', '1h': 'H1', '15m': 'M15', '5m': 'M5', '1m': 'M1' };
  // Average true range of the last n candles: sizes the stop buffer to how much the timeframe actually moves
  function atr(bars, n = 14) {
    const m = bars.length; let s = 0, k = 0;
    for (let i = Math.max(1, m - n); i < m; i++) { const b = bars[i], pc = bars[i - 1].close; s += Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); k++; }
    return k ? s / k : 0;
  }
  // Smallest buffer worth placing: about one typical spread for the market
  const spreadOf = (price) => CUR.group === 'Forex' ? (CUR.pip || 0.0001) : CUR.spot ? 0.3 : price * 0.0002;
  function buildSetup(pr, price, src = panes) {
    const hp = src[pr.h], lp = src[pr.l];
    if (!hp || !lp || !hp.A || !hp.A.last || !lp.A || !lp.bars) return null;
    const e = hp.A.last, dir = e.dir, sell = dir < 0, sgn = sell ? -1 : 1, h = e.top - e.bot;
    const H = LBL[pr.h], Lo = LBL[pr.l], word = sell ? 'sell' : 'buy';
    const breakT = hp.bars[e.breakIdx].time;
    const beyond = sell ? price > e.top : price < e.bot;
    const inOrigin = price >= e.bot && price <= e.top;
    const after = lp.A.events.filter((x) => lp.bars[x.breakIdx].time >= breakT);
    const vr = !!e.vr || after.some((x) => x.dir === -dir);
    // 50% line: halfway between the Origin edge where the move started and the VR extreme. Under it is internal structure, past it is main structure
    const vrP = e.vr ? e.vr.p : hp.A.ext.p, far = sell ? e.top : e.bot, fib = (far + vrP) / 2;
    let touchT = null;
    for (const b of lp.bars) if (b.time > breakT && (sell ? b.high >= e.bot : b.low <= e.top)) { touchT = b.time; break; }
    const touched = touchT !== null;
    const ll = lp.A.last;
    // CF: once price is back inside the Origin, the lower timeframe breaks in the trade's direction
    const cf = touched && vr && ll && ll.dir === dir && lp.bars[ll.breakIdx].time >= touchT;
    const model = null;
    const ext = lp.bars.filter((b) => b.time > breakT).reduce((m, b) => sell ? Math.max(m, b.high) : Math.min(m, b.low), sell ? -Infinity : Infinity);
    const retr = vr && isFinite(ext) && far !== vrP ? Math.max(0, Math.min(1.5, (ext - vrP) / (far - vrP))) : null;
    // Stop: just past the swing the confirming BO started from (the CF zone), padded by a slice of that timeframe's ATR and at least one spread.
    // Before the CF there is no CF swing yet, so the planned stop sits past the HTF Origin edge instead.
    const spr = spreadOf(price);
    let entry, stop, anchor, buf, stopWhy;
    if (cf) {
      anchor = sell ? ll.top : ll.bot; buf = Math.max(CFG.buf * atr(lp.bars), spr);
      entry = ll.level; stop = anchor + (sell ? buf : -buf);
      stopWhy = `${Lo} CF ${sell ? 'high' : 'low'} ${fmt(anchor)}`;
      // never closer than minRisk × ATR: a stop inside one normal candle is just noise
      const floor = Math.max(CFG.minRisk * atr(lp.bars), 5 * spr);   // and never inside 5 spreads, for quiet markets
      if (Math.abs(entry - stop) < floor) { stop = entry + (sell ? floor : -floor); buf = Math.abs(stop - anchor); stopWhy += ` (widened to the minimum stop)`; }
    } else {
      anchor = sell ? e.top : e.bot; buf = Math.max(0.1 * atr(hp.bars), spr);
      entry = sell ? e.bot + 0.5 * h : e.top - 0.5 * h; stop = anchor + (sell ? buf : -buf);
      stopWhy = `${H} Origin ${sell ? 'top' : 'bottom'} ${fmt(anchor)} (moves to the ${Lo} CF swing once it forms)`;
    }
    const r = Math.abs(stop - entry);
    let t1 = hp.A.ext.p;
    if ((t1 - entry) * sgn < r) t1 = entry + sgn * 2 * r;
    const t2 = t1 + sgn * h, rr = Math.abs(t1 - entry) / r;
    const dist = Math.abs(price - entry);
    let state, cls, next;
    if (beyond) { state = 'INVALID'; cls = 'bad'; next = `Price is beyond the ${H} Origin. Wait for the next ${H} BO.`; }
    else if (cf) { state = 'READY'; cls = 'ready'; next = `${Lo} CF confirmed inside the ${H} Origin${retr !== null ? `, ${retr >= 0.5 ? 'in main structure (past the 50% line)' : 'in internal structure (under the 50% line)'}` : ''}. ${sell ? 'Sell' : 'Buy'} the pullback to ${fmt(entry)}, stop past ${fmt(stop)}.`; }
    else if (touched) { state = 'IN ORIGIN'; cls = 'near'; next = `Price is in the ${H} Origin. Wait for ${Lo} to break ${sell ? 'down' : 'up'} (the CF), then ${word} the pullback.`; }
    else if (vr) { state = 'WAIT RETRACE'; cls = ''; next = `${H} VR is in. Wait for price to come back ${sell ? 'up' : 'down'} into the Origin ${fmt(e.bot)} – ${fmt(e.top)} (${fmt(dist)} away). Under the 50% line (${fmt(fib)}) is internal structure, past it is main structure.`; }
    else { state = 'WAIT VR'; cls = ''; next = `${H} just broke ${sell ? 'down' : 'up'}. Let the move finish and reverse on ${Lo} before planning the ${word}.`; }
    const upP = pr.up && src[pr.up];
    const align = !upP || !upP.A ? null : upP.A.trend === dir;
    return { k: pr.k, name: pr.name, pair: `${H} → ${Lo}`, sell, entry, stop, t1, t2, rr, r, state, cls, next, align, upL: pr.up ? LBL[pr.up] : '', size: sizeText(r, price), invalid: beyond, model, retr, fib, stopWhy, buf,
      sig: `${pr.k}|${hp.bars[e.start].time}|${cf ? lp.bars[ll.breakIdx].time : ''}` };
  }
  // ─── Retracement trades: while the HTF pulls back toward its Origin, trade the lower timeframe against the main direction ───
  // e.g. H4 is a sell and has made its VR: an H1 BO Buy is a buy up to the 50% line / Origin, where the sells resume.
  const RETR = [
    { k: 'rswing', name: 'Retrace', h: '4h',  l: '1h' },
    { k: 'rintra', name: 'Retrace', h: '1h',  l: '5m' },
    { k: 'rscalp', name: 'Retrace', h: '15m', l: '1m' },
  ];
  function buildRetrace(pr, price, src = panes) {
    const hp = src[pr.h], lp = src[pr.l];
    if (!hp || !lp || !hp.A || !hp.A.last || !hp.A.ext || !lp.A || !lp.bars || lp.bars.length < 20) return null;
    const e = hp.A.last, dir = e.dir, sell = dir < 0, rdir = -dir, buy = rdir > 0, sgn = buy ? 1 : -1;
    const H = LBL[pr.h], Lo = LBL[pr.l], word = buy ? 'buy' : 'sell', main = sell ? 'sells' : 'buys', way = buy ? 'up' : 'down';
    const breakT = hp.bars[e.breakIdx].time;
    const vrP = e.vr ? e.vr.p : hp.A.ext.p, vrI = e.vr ? e.vr.i : hp.A.ext.i;
    const vrT = hp.bars[Math.min(vrI, hp.bars.length - 1)].time;
    const far = sell ? e.top : e.bot, fib = (far + vrP) / 2, near = e.level;
    const after = lp.A.events.filter((x) => lp.bars[x.breakIdx].time >= breakT);
    const vr = !!e.vr || after.some((x) => x.dir === rdir);
    const beyond = sell ? price > e.top : price < e.bot;
    const reached = sell ? price >= e.bot : price <= e.top;
    const ll = lp.A.last;
    const conf = vr && ll && ll.dir === rdir && lp.bars[ll.breakIdx].time >= vrT;
    const spr = spreadOf(price);
    let entry, stop, anchor, buf, stopWhy;
    if (conf) {
      anchor = buy ? ll.bot : ll.top; buf = Math.max(CFG.buf * atr(lp.bars), spr);
      entry = ll.level; stop = anchor - sgn * buf;
      stopWhy = `${Lo} ${buy ? 'low' : 'high'} ${fmt(anchor)}`;
      const floor = Math.max(CFG.minRisk * atr(lp.bars), 5 * spr);   // and never inside 5 spreads, for quiet markets
      if (Math.abs(entry - stop) < floor) { stop = entry - sgn * floor; buf = Math.abs(stop - anchor); stopWhy += ` (widened to the minimum stop)`; }
    } else {
      anchor = vrP; buf = Math.max(0.1 * atr(hp.bars), spr);
      entry = vrP + sgn * 0.2 * Math.abs(near - vrP); stop = anchor - sgn * buf;
      stopWhy = `${H} VR ${fmt(vrP)} (moves to the ${Lo} swing once ${Lo} breaks ${way})`;
    }
    const r = Math.abs(entry - stop);
    if (!(r > 0)) return null;
    // Targets: the 50% line and the Origin edge, nearest first; never past the Origin, that's where the main trend resumes
    const tg = [fib, near].sort((a, b) => (a - b) * sgn);
    let t1 = tg[0], t2 = tg[1];
    if ((t1 - entry) * sgn <= 0) t1 = t2;
    if ((t2 - t1) * sgn <= 0) t2 = t1;
    const rr = Math.max(0, (t1 - entry) * sgn) / r;
    let state, cls, next, invalid = false;
    if (beyond) { state = 'INVALID'; cls = 'bad'; invalid = true; next = `Price broke beyond the ${H} Origin, so the ${H} structure has flipped. No retracement trade.`; }
    else if (reached) { state = 'PLAYED OUT'; cls = ''; invalid = true; next = `The retracement already reached the ${H} Origin ${fmt(e.bot)} – ${fmt(e.top)}. Look for ${main} there instead (the main setup cards).`; }
    else if (!vr) { state = 'WAIT VR'; cls = ''; invalid = true; next = `${H} is still extending ${sell ? 'down' : 'up'}. A retracement ${word} only comes after the ${H} VR.`; }
    else if (conf && (price - t1) * sgn >= 0) { state = 'PLAYED OUT'; cls = ''; invalid = true; next = `This ${Lo} ${word} already reached ${fmt(t1)}. Wait for the next ${Lo} break, or the ${main} at the Origin.`; }
    else if (conf) { state = 'READY'; cls = 'ready'; next = `${H} made its VR and ${Lo} broke ${way}. ${buy ? 'Buy' : 'Sell'} the pullback to ${fmt(entry)}, stop past ${fmt(stop)}. Take profit at ${fmt(t1)}${t2 !== t1 ? ` then ${fmt(t2)}` : ''}, and be out before the Origin: that's where the ${H} ${main} resume.`; }
    else { state = 'WAIT BO'; cls = 'near'; next = `${H} VR is in at ${fmt(vrP)}. Wait for ${Lo} to print a BO ${buy ? 'Buy' : 'Sell'}, then ${word} the retracement ${way} to the 50% line ${fmt(fib)} and the Origin ${fmt(near)}.`; }
    return { k: pr.k, name: pr.name, pair: `${H} → ${Lo}`, sell: !buy, entry, stop, t1, t2, rr, r, state, cls, next, align: null, upL: H,
      size: sizeText(r, price), invalid, model: null, retr: null, fib, stopWhy, buf, retrace: true,
      sig: `${pr.k}|${vrT}|${conf ? lp.bars[ll.breakIdx].time : ''}` };
  }
  function sizeText(r, price) {
    const usd = (v) => '$' + Math.ceil(v).toLocaleString('en-US');
    const INST = CUR;
    if (INST.size === 'gold') {
      const mgc = Math.floor(G.risk / (r * 10)), gc = Math.floor(G.risk / (r * 100));
      return mgc ? `${mgc} MGC${gc ? ` · ${gc} GC` : ''}` : `${usd(r * 10)}/MGC`;
    }
    if (INST.size === 'cross') { const u2 = window.msQuoteUsd(INST); if (!u2) return 'size after the quotes load'; const lots = G.risk / (r * 100000 * u2); return lots >= 0.01 ? `${lots.toFixed(2)} lots` : 'Under 0.01 lot'; }
    if (INST.size === 'fx' || INST.size === 'fxquote') {
      const lots = (INST.size === 'fxquote' ? G.risk * price : G.risk) / (r * 100000);
      return lots >= 0.01 ? `${lots.toFixed(2)} lots` : 'Under 0.01 lot';
    }
    const u = G.risk / r;
    return `${u >= 100 ? u.toFixed(0) : u >= 1 ? u.toFixed(2) : u.toFixed(4)} ${INST.unit}`;
  }
  function renderTrades(price) {
    const list = PAIRS.map((pr) => buildSetup(pr, price)).concat(RETR.map((pr) => buildRetrace(pr, price))).filter(Boolean);
    if (!list.length) return;
    G.list = list;
    const order = ORDER || { READY: 0, 'IN ORIGIN': 1, 'AT EXTREME': 2, 'UNDER 50%': 3, 'WAIT RETRACE': 4, 'WAIT BO': 4.5, 'WAIT VR': 5, 'NO SETUP': 6, 'PLAYED OUT': 7, INVALID: 8 };
    if (!G.sel || !list.some((t) => t.k === G.sel && !t.invalid)) {
      const best = list.slice().sort((a, b) => order[a.state] - order[b.state])[0];
      G.sel = best.k;
    }
    const FIL = { all: () => true, ready: (t) => t.state === 'READY', main: (t) => !t.retrace, retrace: (t) => t.retrace };
    const fb = document.getElementById('ms-tr-filter');
    if (fb) fb.querySelectorAll('button').forEach((b) => {
      const n = list.filter(FIL[b.dataset.f]).length, on = (G.filter || 'all') === b.dataset.f;
      b.textContent = `${b.dataset.label} ${n}`; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    const shown = list.filter(FIL[G.filter || 'all']);
    $('ms-trades').innerHTML = (shown.length ? '' : '<div class="ms-note">No trades match this filter right now.</div>') + shown.map((t) => {
      const rw = Math.abs(t.t1 - t.entry), riskPct = Math.max(8, Math.min(92, t.r / (t.r + rw) * 100));
      const size = t.size;
      const paused = CFG.paused && CFG.paused[t.k] ? `<span class="ms-tag counter">PAUSED BY COACH</span>` : '';
      const tag = paused + (t.retrace ? `<span class="ms-tag counter">RETRACEMENT · AGAINST ${t.upL}</span>` : t.align === null ? '' : `<span class="ms-tag ${t.align ? 'with' : 'counter'}">${t.align ? `WITH ${t.upL}` : `AGAINST ${t.upL}`}</span>`);
      return `<button type="button" class="ms-trade${t.k === G.sel ? ' sel' : ''}${t.invalid ? ' invalid' : ''}" data-k="${t.k}" aria-pressed="${t.k === G.sel}">` +
        `<div class="ms-tr-h"><span class="ms-chip ${t.sell ? 'ms-chip-sell' : 'ms-chip-buy'}">${t.sell ? 'SELL' : 'BUY'}</span><b>${t.name}</b><small>${t.pair}</small>${tag}<span class="ms-st ${t.cls}">${t.state}</span></div>` +
        `<div class="ms-rr" aria-hidden="true"><i style="width:${riskPct.toFixed(0)}%"></i><b></b><em></em></div>` +
        `<div class="ms-tr-g"><span>Entry<b>${fmt(t.entry)}</b>${(() => { const rk = Math.abs(t.entry - t.stop); if (t.invalid || !rk || !isFinite(price)) return ''; const a = (t.sell ? t.entry - price : price - t.entry) / rk; return Math.abs(a) < 0.05 ? '<em class="tr-d at">at entry</em>' : `<em class="tr-d">${Math.abs(a).toFixed(1)}R away</em>`; })()}</span><span>Stop<b class="neg">${fmt(t.stop)}</b></span><span>Target 1<b class="pos">${fmt(t.t1)}</b></span>` +
        `<span>Target 2<b class="pos">${fmt(t.t2)}</b></span><span>Reward : risk<b>${t.rr.toFixed(1)} R</b></span><span>Size<b>${size}</b></span></div>` +
        `<div class="ms-tr-q">${t.stopWhy && !t.invalid ? `<span class="ms-q">Stop past ${t.stopWhy} + ${fmt(t.buf)}</span>` : ''}` +
        `${t.retr !== null ? `<span class="ms-q ${t.retr >= 0.5 ? 'good' : 'weak'}">Pullback ${t.retr >= 1 ? '100%+' : Math.round(t.retr * 100) + '%'} · ${t.retr >= 0.5 ? 'main structure' : 'internal structure'}</span>` : ''}</div>` +
        `<div class="ms-tr-n">${t.next}</div></button>`;
    }).join('');
    $('ms-trades').querySelectorAll('.ms-trade').forEach((b) => b.addEventListener('click', () => { G.sel = b.dataset.k; G.planKey = ''; renderTrades(price); }));
    const sel = list.find((t) => t.k === G.sel);
    G.plan = sel && !sel.invalid ? { entry: sel.entry, stop: sel.stop, t1: sel.t1, t2: sel.t2, rr: sel.rr, sell: sel.sell, name: sel.name } : null;
    const key = G.plan ? [G.sel, G.plan.entry, G.plan.stop, G.plan.t1].map((v) => typeof v === 'number' ? v.toFixed(1) : v).join('|') : 'none';
    if (key !== G.planKey) { G.planKey = key; Object.values(panes).forEach((p) => p.A && p.draw()); if (window.msSplitMarkup) window.msSplitMarkup(); }
    list.forEach((t) => {
      const was = G.prevStates[t.k];
      if (was && was !== t.state && t.state === 'READY') notify(`${t.name} ${t.sell ? 'sell' : 'buy'} ready (${t.pair})`, `${t.pair}: entry ${fmt(t.entry)}, stop ${fmt(t.stop)}, target ${fmt(t.t1)} (${t.rr.toFixed(1)}R).`);
      G.prevStates[t.k] = t.state;
    });
  }

  let actx = null;
  function notify(title, body) {
    const box = $('ms-toasts'), t = document.createElement('div');
    t.className = 'ms-toast'; t.innerHTML = `<b></b><span></span>`;
    t.querySelector('b').textContent = title; t.querySelector('span').textContent = body;
    box.appendChild(t); setTimeout(() => t.remove(), 12000);
    while (box.children.length > 3) box.firstChild.remove();
    if (!G.alerts) return;
    tgSend(`${INST.label} · ${title}\n${body}`);
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification(`${INST.label} · ${title}`, { body, tag: title }); } catch (e) {}
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; g.gain.setValueAtTime(0.12, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.5);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.5);
    } catch (e) {}
  }

  function tickCountdowns() {
    const now = Date.now() / 1000;
    ACTIVE.forEach((tf) => {
      const P = panes[tf.id], el = $(`ms-cd-${tf.id}`);
      if (!el || !P || !el.getClientRects().length) return;
      if (!P.raw || !P.raw.length || G.csv) { el.textContent = ''; return; }
      const rem = Math.round(P.raw[P.raw.length - 1].time + tf.sec - now);
      if (rem < 0 || rem > tf.sec) { el.textContent = ''; return; }
      const hh = Math.floor(rem / 3600), mm = Math.floor(rem % 3600 / 60), ss = rem % 60;
      el.textContent = (hh ? `${hh}:${String(mm).padStart(2, '0')}` : `${mm}`) + `:${String(ss).padStart(2, '0')}`;
    });
  }
  visibleTimer(tickCountdowns, 1000, 1000);

  // ─── Live updates: Binance websocket, REST polling as fallback ───
  let ws = null;
  function startStream() {
    if (G.csv) return;
    try {
      ws = new WebSocket('wss://stream.binance.com:9443/stream?streams=' + ACTIVE.map((t) => `${INST.binance.toLowerCase()}@kline_${t.binance}`).concat(`${INST.binance.toLowerCase()}@aggTrade`).join('/'));
      const kill = setTimeout(() => { if (!G.live) { try { ws.close(); } catch (e) {} startPolling(); startRestTicks(); } }, 8000);
      ws.onmessage = (m) => {
        const d = JSON.parse(m.data).data; if (!d) return;
        if (!G.live) { G.live = true; clearTimeout(kill); setStatus(); }
        // trades (19 Nov 2026): Binance sends a kline every 2 s, its trades as they happen; each trade moves every timeframe
        if (d.e === 'aggTrade') { const p = +d.p; if (isFinite(p) && p > 0) liveTick(p, (d.T || Date.now()) / 1000); return; }
        const k = d.k; if (!k) return;
        const tf = TFS.find((t) => t.binance === k.i);
        if (tf && panes[tf.id]) { const c = { time: k.t / 1000, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v || 0, closed: k.x };
          if (!k.x && LT.px != null && LT.t * 1000 >= (d.E || 0) && Math.floor(LT.t / tf.sec) * tf.sec === c.time) { c.close = LT.px; c.high = Math.max(c.high, LT.px); c.low = Math.min(c.low, LT.px); }   // never back to an older price
          panes[tf.id].push(c); }
      };
      ws.onclose = () => { if (G.live) { G.live = false; setStatus(); setTimeout(startStream, 3000); } };
      ws.onerror = () => {};
    } catch (e) { startPolling(); startRestTicks(); }
  }
  // ─── Live tick engine (19 Nov 2026, owner: "the candles need to be more live, moving with no delay") ───
  // Every quote (OANDA stream, Binance trades, exchange price reads) goes through liveTick: the ticks of one frame are applied
  // together on the next animation frame (the high and low of every tick kept), the header price follows each frame, and the
  // forming candle's body eases to the new price over a few frames ("Smooth price motion" in Style, on by default; the candle's
  // data, the markup and every reading use the real quotes only, never an eased value). A candle refresh that comes back from
  // the edge cache older than the last tick keeps the tick (liveKeep), so the candle never jumps back.
  const LT = { q: [], px: null, t: 0, at: 0, raf: 0, disp: null, tgt: null, bt: 0, hdr: 0, n: 0, rate: 0, rt: 0 };
  try { G.smooth = localStorage.getItem('ms-smooth') === '1'; G.bidAsk = localStorage.getItem('ms-bidask') === '1'; } catch (e) { G.smooth = true; G.bidAsk = false; }
  function liveTick(px, t, quote) {
    if (!isFinite(px) || px <= 0 || G.csv) return;
    if (!G.live) { G.live = true; setStatus(); }
    LT.q.push({ px, t: isFinite(t) ? t : Date.now() / 1000 }); LT.at = Date.now(); LT.n++; if (quote) LT.quote = quote;
    if (LT.q.length > 500) LT.q.splice(0, LT.q.length - 500);
    if (!LT.raf) LT.raf = document.hidden ? setTimeout(liveFrame, 200) : requestAnimationFrame(liveFrame);   // a hidden tab gets no frames
  }
  window.msLiveTick = liveTick;
  function liveKeep(P, arr) {   // a refreshed candle older than the last tick keeps the tick's price
    const A = arr || P.raw; if (LT.px == null || !A || !A.length) return; const last = A[A.length - 1], bt = Math.floor(LT.t / P.tf.sec) * P.tf.sec;
    if (last.time !== bt) return; last.close = LT.px; last.high = Math.max(last.high, LT.px); last.low = Math.min(last.low, LT.px);
  }
  function liveFrame(now) {
    LT.raf = 0; const Q = LT.q.splice(0);
    if (Q.length) {
      ACTIVE.forEach((tf) => {
        const P = panes[tf.id]; if (!P || !P.raw || !P.raw.length) return;
        let cur = null;
        for (const k of Q) {
          const bt = Math.floor(k.t / tf.sec) * tf.sec, last = P.raw[P.raw.length - 1];
          if (cur && cur.time !== bt) { P.push(cur); cur = null; }
          const base = cur || (bt === last.time ? last : null);
          if (base) cur = { time: bt, open: base.open, high: Math.max(base.high, k.px), low: Math.min(base.low, k.px), close: k.px, volume: base.volume };
          else if (bt > last.time) cur = { time: bt, open: k.px, high: k.px, low: k.px, close: k.px };
        }
        if (cur) P.push(cur);
      });
      if (window.msTickSubs) window.msTickSubs.forEach((f) => { try { f(Q); } catch (e) {} });   // the free charts of this market take the same ticks
      const k = Q[Q.length - 1], prev = LT.px; LT.px = k.px; LT.t = k.t;
      const bt = Math.floor(k.t / 60) * 60;
      if (!G.smooth || G.ha || (G.cs === 'line' || G.cs === 'range') || LT.disp == null || bt !== LT.bt) LT.disp = k.px; LT.tgt = k.px; LT.bt = bt;
      LT.rate = LT.rate * 0.8 + 0.2 * Q.length;
      const hp = $('ms-hdr-price'); if (hp) { const p0 = +hp.dataset.p; if (p0 && p0 !== k.px) { hp.classList.remove('tick-up', 'tick-down'); void hp.offsetWidth; hp.classList.add(k.px > p0 ? 'tick-up' : 'tick-down'); } hp.dataset.p = k.px; hp.textContent = fmt(k.px); }
      const d = LT.quote, sp = $('ms-hdr-spr'); if (d && sp && isFinite(d.b) && isFinite(d.a)) { sp.hidden = false; sp.textContent = `Bid ${fmt(d.b)} · Ask ${fmt(d.a)}`; sp.title = `OANDA spread ${fmt(d.a - d.b)}${d.ok === false ? ' (market not tradeable now)' : ''}`; }
      if (Date.now() - LT.hdr > 1000) { LT.hdr = Date.now(); $('ms-updated').textContent = new Date().toLocaleTimeString(); }
      bidAskDraw();
    }
    // ease the forming candle's body to the newest price (display only)
    if (LT.disp != null && LT.tgt != null && LT.disp !== LT.tgt) {
      const step = (LT.tgt - LT.disp) * 0.35, tiny = Math.pow(10, -INST.dec) / 2;
      LT.disp = Math.abs(LT.tgt - LT.disp) <= tiny || Math.abs(step) <= tiny ? LT.tgt : LT.disp + step;
      liveEase(); if (LT.disp !== LT.tgt && !LT.raf && !document.hidden) LT.raf = requestAnimationFrame(liveFrame);
    }
  }
  function liveEase() {
    if (!G.smooth || G.ha || G.cs === 'line' || G.cs === 'range') return;
    ACTIVE.forEach((tf) => {
      const P = panes[tf.id]; if (!P || !P.bars || !P.bars.length || !P.vis || P.rp || !P.series) return;
      const b = P.bars[P.bars.length - 1], c = LT.disp + (G.offset || 0);
      if (Math.floor((LT.t) / tf.sec) * tf.sec + TZ !== b.time) return;
      try { P.series.update({ time: b.time, open: b.open, high: Math.max(b.high, c), low: Math.min(b.low, c), close: c }); } catch (e) {}
    });
  }
  // bid and ask lines (19 Nov 2026; Style → "Bid and ask lines", OANDA quotes only): two quiet lines on every chart
  function bidAskDraw() {
    const d = LT.quote, on = G.bidAsk && d && isFinite(d.b) && isFinite(d.a) && !G.csv;
    ACTIVE.forEach((tf) => {
      const P = panes[tf.id]; if (!P || !P.series) return;
      if (!on) { if (P.baL) { P.baL.forEach((l) => { try { P.series.removePriceLine(l); } catch (e) {} }); P.baL = null; } return; }
      if (!P.vis && P.baL) return;
      const off = G.offset || 0;
      if (!P.baL) P.baL = [P.series.createPriceLine({ price: d.b + off, color: 'rgba(242,54,69,.75)', lineWidth: 1, lineStyle: LW.LineStyle.Dotted, axisLabelVisible: true, title: 'Bid' }), P.series.createPriceLine({ price: d.a + off, color: 'rgba(41,98,255,.8)', lineWidth: 1, lineStyle: LW.LineStyle.Dotted, axisLabelVisible: true, title: 'Ask' })];
      else { try { P.baL[0].applyOptions({ price: d.b + off }); P.baL[1].applyOptions({ price: d.a + off }); } catch (e) {} }
    });
  }
  // how fresh the last tick is, beside "Live" (every half second)
  setInterval(() => {
    const el = $('ms-live-lag'); if (!el) return;
    if (!G.live || !LT.at) { el.textContent = ''; return; }
    const age = (Date.now() - LT.at) / 1000, r = Math.round(LT.rate * 60 * 10) / 10;
    el.textContent = age < 1.5 ? 'now' : age < 60 ? `${Math.round(age)} s ago` : `${Math.round(age / 60)} min ago`;
    el.title = `Last price ${age.toFixed(1)} s ago${r ? `; about ${r} updates a second recently` : ''}`;
  }, 500);
  window.msLive = () => ({ px: LT.px, t: LT.t, at: LT.at, n: LT.n, disp: LT.disp, smooth: !!G.smooth, bidAsk: !!G.bidAsk });
  // live price options in Style (19 Nov 2026): smooth motion of the forming candle, bid and ask lines
  { const sm = document.getElementById('ms-sty-smooth'), ba = document.getElementById('ms-sty-bidask');
    if (sm) { sm.checked = !!G.smooth; sm.addEventListener('change', () => { G.smooth = sm.checked; try { localStorage.setItem('ms-smooth', sm.checked ? '1' : '0'); } catch (e) {} if (!G.smooth) { LT.disp = LT.tgt; liveEase(); } }); }
    if (ba) { ba.checked = !!G.bidAsk; ba.addEventListener('change', () => { G.bidAsk = ba.checked; try { localStorage.setItem('ms-bidask', ba.checked ? '1' : '0'); } catch (e) {} bidAskDraw(); }); } }
  // OANDA ticks (Server-Sent Events from the /md/stream Vercel function): every price change moves the forming candle on all timeframes
  // No delay (26 Nov 2026, owner: "I want the candles faster, no delays"): the stream is opened while the candles are still
  // being read (boot hands it in as `pre`), its heartbeat is heard (event `hb`), so a connection that went silent is replaced
  // after STREAM_QUIET 12 s (45 before); the next stream is opened STREAM_LIFE into this one and takes over at its first price,
  // so the server's 4.5-minute limit never leaves a gap; and coming back to the tab or the app after 8 s away reconnects at once.
  const STREAM_QUIET = 12e3, STREAM_LIFE = 240e3, STREAM_AWAY = 8e3;
  const streamUrl = () => `${MD.base}stream?sym=${INST.md}`;
  function startTicks(pre) {
    if (G.csv || G.es || !MD.base || !INST.md || typeof EventSource === 'undefined') { if (pre && pre !== G.es) try { pre.close(); } catch (e) {} return; }
    if (marketClosed() && !pre) { setTimeout(startTicks, 5 * 60e3); return; }   // no ticks over the weekend: look again later
    const es = pre || new EventSource(streamUrl()); G.es = es; let heard = Date.now(), next = null; const born = Date.now();
    const drop = () => { clearInterval(quiet); if (next) { try { next.close(); } catch (e) {} next = null; } try { es.close(); } catch (e) {} if (G.es === es) G.es = null; };
    es.onmessage = (m) => {
      heard = Date.now();
      let d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (!d || d.error || !isFinite(d.b) || !isFinite(d.a)) return;
      G.quote = d; liveTick((d.b + d.a) / 2, d.t || Date.now() / 1000, d);
    };
    es.addEventListener('hb', () => { heard = Date.now(); });
    // a second stream that takes over at its first price; this one keeps the candles moving until then
    const renew = () => { if (next || G.es !== es) return; const n = new EventSource(streamUrl()); next = n;
      n.onmessage = (m) => { if (next !== n || G.es !== es) { try { n.close(); } catch (e) {} return; } next = null; clearInterval(quiet); try { es.close(); } catch (e) {} G.es = null; startTicks(n); if (n.onmessage) n.onmessage(m); };
      n.onerror = () => { if (n.readyState === 2 && next === n) next = null; }; };
    G.esRenew = renew;
    // a stream that goes silent with its connection open (20 Nov 2026): the browser reports no error for it, so the candles
    // froze until a reload. With the market open and the tab in view, STREAM_QUIET seconds without a price = ask again.
    const quiet = setInterval(() => { if (G.es !== es) { clearInterval(quiet); return; } if (document.hidden) { heard = Date.now(); return; }
      if (Date.now() - born > STREAM_LIFE && !marketClosed()) renew();   // the next stream, before this one ends
      if (marketClosed() || Date.now() - heard < STREAM_QUIET) return;
      clearInterval(quiet); try { es.close(); } catch (e) {} G.es = null; if (G.live) { G.live = false; setStatus(); } startTicks(); }, 1000);
    es.onerror = () => { if (es.readyState === 2) { drop(); const sp = $('ms-hdr-spr'); if (sp) sp.hidden = true; if (G.live) { G.live = false; setStatus(); } setTimeout(startTicks, 1500); } };
    G.esDrop = drop;
  }
  // back from another tab or app: a phone usually cut the stream meanwhile, and the browser does not say so
  { let awayAt = 0;
    const back = () => { if (document.hidden) { awayAt = Date.now(); return; } const gone = awayAt ? Date.now() - awayAt : 0; awayAt = 0;
      if (gone < STREAM_AWAY || !G.es || !G.booted || G.source !== 'OANDA' || marketClosed()) return;
      if (G.esRenew) G.esRenew(); };
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', (e) => { if (e.persisted) { awayAt = Date.now() - STREAM_AWAY; back(); } });
    window.addEventListener('online', () => { if (G.es && G.booted && G.source === 'OANDA') { if (G.esDrop) G.esDrop(); G.es = null; startTicks(); } }); }
  // Exchange price ticks (8 Nov, owner: "the charts should be moving like real data; bitcoin is static"): when the Binance stream
  // is not connected (blocked network, region, or a Kraken / Bitstamp source), the last price is read every 2.5 s from Binance,
  // else Kraken, and moves the forming candle on every pane the way the OANDA ticks do. Stops by itself once a stream is live.
  let restTicking = false;
  function startRestTicks() {
    if (restTicking || G.csv || G.source === 'OANDA' || !(INST.binance || INST.kraken)) return; restTicking = true;
    let bnOff = false, fails = 0;
    const read = async () => {
      if (!bnOff && INST.binance) { try { const j = await getJSON(`https://api.binance.com/api/v3/ticker/price?symbol=${INST.binance}`); const p = +j.price; if (isFinite(p) && p > 0) return { px: p, src: 'Binance' }; } catch (e) { bnOff = true; } }
      if (INST.kraken) { const j = await getJSON(`https://api.kraken.com/0/public/Ticker?pair=${INST.kraken}`); const r = j && j.result && Object.values(j.result)[0], p = r && r.c ? +r.c[0] : NaN; if (isFinite(p) && p > 0) return { px: p, src: 'Kraken' }; }
      throw new Error('no price');
    };
    const loop = async () => {
      if (G.csv) { restTicking = false; return; }
      if (G.live && G.tickSrc !== 'rest') { restTicking = false; G.tickSrc = null; return; }   // a stream took over
      try {
        const { px, src } = await read(); fails = 0;
        if (!G.live || G.tickSrc !== 'rest') { G.live = true; G.tickSrc = 'rest'; G.tickName = src; setStatus(); }
        liveTick(px, Date.now() / 1000);
      } catch (e) { if (++fails >= 4 && G.tickSrc === 'rest') { G.live = false; G.tickSrc = null; setStatus(); } }
      setTimeout(loop, fails ? 8000 : 1000);
    };
    loop();
  }
  let polling = false;
  function startPolling() {
    if (polling || G.csv) return; polling = true; setStatus();
    ACTIVE.forEach((tf) => {
      const tick = async () => {
        if (G.late && G.late.has(tf.id)) { setTimeout(tick, iv()); return; }   // its first candles are still on the way (lateLoad)
        try { const I = INST, r = await fetchBars(tf, I, POLL_N); const P = panes[tf.id]; if (I !== INST) throw 0;
          // speed (27 Nov 2026): a refresh that only moved the last candle (or added one or two) goes through the tick path
          // (P.push: series.update, analysis at most every 2 s or on a closed candle); nothing changed = nothing redrawn; a
          // changed older candle, another feed or a shifted history is the full rebuild, as before
          const same = r.src === G.source, nx = same ? mergeBars(P.raw, r.bars) : r.bars; liveKeep(P, nx);
          const plan = same ? window.msPollPlan(P.raw, nx) : null;
          if (plan === 'same') { /* nothing new */ }
          else if (plan && P.bars && P.bars.length) plan.forEach((k, i) => P.push(Object.assign({}, k, { closed: i < plan.length - 1 })));
          else { P.raw = nx; P.rebuild(true); }
          $('ms-updated').textContent = new Date().toLocaleTimeString(); }
        catch (e) { /* keep last candles */ }
        if (!G.csv) setTimeout(tick, iv());
      };
      // OANDA answers from the edge cache, so without the tick stream the fast timeframes refresh every few seconds;
      // while ticks stream in, the poll only re-syncs whole candles at the normal pace
      const iv = () => !G.live && !marketClosedNow() ? Math.min(tf.poll, { '1m': 3e3, '5m': 5e3, '15m': 10e3 }[tf.id] || tf.poll) : tf.poll;
      setTimeout(tick, iv());
    });
  }
  function setStatus() {
    const dot = $('ms-live-dot'), txt = $('ms-live-txt');
    if (G.csv) { dot.className = 'ms-live-dot'; txt.textContent = 'From your CSV'; return; }
    if (G.live) { dot.className = 'ms-live-dot on'; txt.textContent = G.source === 'OANDA' ? 'Live · OANDA ticks' : G.tickSrc === 'rest' ? `Live · ${G.tickName || G.source} price ticks` : `Live · ${G.source} stream`; }
    else if (polling) { dot.className = 'ms-live-dot poll'; txt.textContent = `Live · ${G.source} (refreshing)`; }
    else { dot.className = 'ms-live-dot'; txt.textContent = 'Connecting…'; }
    const srcSym = { Binance: INST.binance, Kraken: INST.kraken, Bitstamp: INST.bitstamp, OANDA: INST.label + ' mid' }[G.source] || '';
    const now = new Date(), wd = now.getUTCDay(), hr = now.getUTCHours();
    const fxClosed = INST.group === 'Forex' && marketClosed();
    $('ms-feed-note').textContent = INST.spot && G.source === 'OANDA'
      ? `${marketClosed() ? 'Spot gold is closed for the weekend (Friday 21:00 to Sunday 23:00 UTC), so candles stay flat until it reopens. ' : ''}Gold candles are OANDA XAU/USD spot (mid of bid and ask), the market the Traders' levels are set on. Times in your local zone. COMEX futures (MGC/GC) trade a few dollars above spot.`
      : INST.spot
      ? `${marketClosed() ? 'Weekend window for spot gold (the Traders stop on Friday at 21:00 UTC and wait until Sunday 23:00 UTC); PAXG keeps trading, so setups now are noise and the Traders skip them. ' : ''}Gold candles from ${G.source} PAXG/USD (1 token = 1 oz of LBMA gold), shifted ${G.offset >= 0 ? '+' : ''}${fmt(G.offset)} onto XAU/USD spot from gold-api.com. Times in your local zone. COMEX futures (MGC/GC) trade a few dollars above spot.`
      : INST.group === 'Forex'
        ? `${fxClosed ? 'Forex is closed for the weekend, so candles stay flat until it reopens Sunday evening (UTC). ' : ''}${INST.label} candles from ${G.source} (${srcSym}). ${G.source === 'OANDA' ? 'Broker interbank prices (mid of bid and ask).' : 'Exchange forex can differ slightly from your broker\'s quotes.'} Times in your local zone.`
        : `${INST.label} candles from ${G.source} (${srcSym}). Times in your local zone.`;
  }

  async function boot() {
    // 11 Nov: under the first-load sign-in card nothing below is seen, and leaving the card always reloads the page (sign-in,
    // Continue as guest), so no candles, streams or scans start until the card is gone
    if (window.msBootGate) await window.msBootGate;
    if (window.msQuiet) await window.msQuiet;   // Obsidian's trades first
    // market switch (26 Nov 2026): candles the page before read for this market in the last 20 s are used once, so the charts
    // are drawn at the first paint; a timeframe without them is fetched as always, and the usual polling and ticks follow
    let stash = null;
    try { if (window.MS_SWAP_IN) { const s = JSON.parse(sessionStorage.getItem('ms-swap') || 'null'); if (s && s.k === instKey && Date.now() - s.at < 20000 && s.tfs) stash = s.tfs; }
      sessionStorage.removeItem('ms-swap'); sessionStorage.removeItem('ms-swap-at'); } catch (e) { stash = null; }
    // the price stream is opened now, beside the candle reads, so the first live price is there when the charts are (26 Nov 2026)
    let early = null, earlyQ = null;
    try { if (!G.csv && MD.on !== false && MD.base && INST.md && typeof EventSource !== 'undefined' && !marketClosed()) { early = new EventSource(`${MD.base}stream?sym=${INST.md}`); early.onmessage = (m) => { earlyQ = m; }; } } catch (e) { early = null; }
    // first screen first (6 Dec 2026): Home's readings (topDown), the header market and the spot offset read D1, H4, H1, M15 and
    // M1; the M5 candles (the market cycle's last leg, the replica marks, the hidden M5 pane) are fetched once the browser is
    // idle (lateLoad below). A browser check showed Home, the header and the scanner read the same text either way.
    const stashed = (tf) => stash && Array.isArray(stash[tf.id]) && stash[tf.id].length > 50;
    const LATE = ACTIVE.filter((tf) => tf.id === '5m' && !stashed(tf) && ACTIVE.length > 1), FIRST = ACTIVE.filter((tf) => !LATE.includes(tf));
    G.late = LATE.length ? new Set(LATE.map((tf) => tf.id)) : null;
    const res = await Promise.allSettled(FIRST.map((tf) => (stashed(tf) ? Promise.resolve({ src: 'OANDA', bars: stash[tf.id] }) : fetchBars(tf))));
    const ok = res.filter((r) => r.status === 'fulfilled');
    if (!ok.length) {
      if (early) { try { early.close(); } catch (e) {} }
      const why = res.map((r) => r.reason && r.reason.message).filter(Boolean)[0] || '';
      root.classList.add('ms-offline');
      $('ms-offline-why').textContent = why;
      $('ms-live-txt').textContent = 'Offline';
      $('ms-td-now').textContent = 'No live candles: the price feeds could not be reached from this page.';
      $('ms-td-steps').innerHTML = '';
      // the Home headline only changes once a setup is read, so without candles it said "Loading live candles…" forever (9 Nov audit)
      const hh = document.getElementById('h-head'); if (hh) hh.textContent = 'Live prices are not reachable right now';
      const hs = document.getElementById('h-step'); if (hs) { hs._msHtml = undefined; hs.textContent = 'No live candles'; }
      return;
    }
    G.source = ok[0].value.src;
    res.forEach((r, k) => { if (r.status === 'fulfilled') { panes[FIRST[k].id].raw = r.value.bars; } });
    if (INST.spot && G.source !== 'OANDA') await refreshSpot();
    const m1 = panes['1m'].raw;
    if (G.spot && m1) { const off = G.spot - m1[m1.length - 1].close; if (Math.abs(off) < 150) G.offset = off; }
    ACTIVE.forEach((tf) => { const P = panes[tf.id]; if (P.raw) P.rebuild(false); });
    topDown(); setStatus();
    $('ms-updated').textContent = new Date().toLocaleTimeString();
    if (INST.spot) setInterval(refreshSpot, 60e3);
    G.booted = true;
    if (G.source === 'Binance' && INST.binance) startStream(); else { startPolling(); if (G.source === 'OANDA') { startTicks(early); if (early && earlyQ && early.onmessage) early.onmessage(earlyQ); early = null; } else startRestTicks(); }
    if (early) { try { early.close(); } catch (e) {} }
    setTimeout(scanAll, 2500); setInterval(scanAll, 5 * 60e3);
    if (LATE.length) lateLoad(LATE);
  }
  // the timeframes boot() left for later: fetched when the browser is idle (at most 2 s on), drawn like a first load; their
  // polling waits for them (G.late) and the price ticks skip a pane with no candles yet
  function lateLoad(list) {
    const I = INST, go = () => Promise.allSettled(list.map((tf) => fetchBars(tf).then((r) => {
      const P = panes[tf.id]; if (I !== INST || !P || P.raw) return;
      P.raw = r.bars; liveKeep(P); P.rebuild(false);
    }))).then(() => { G.late = null; if (I === INST) { topDown(); setStatus(); } });
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 200);
  }

  // ─── Controls ───
  function savePrefs() {
    try { localStorage.setItem('msPrefs', JSON.stringify({ theme: document.documentElement.dataset.themeAuto ? undefined : G.theme, show: G.show, risk: G.risk, alerts: G.alerts })); } catch (e) {}
  }
  function applyTheme() {
    document.documentElement.dataset.theme = G.theme; auChart(G.theme);
    const t = THEMES[G.theme];
    Object.values(panes).forEach((p) => {
      p.chart.applyOptions(tvLook(t, G.theme));
      p.overlay.set(p.overlay.items);
    });
    if (hexOk(CUS.bg)) { const txt = lumOf(CUS.bg) > 0.35 ? '#3b4252' : '#a7b0c2';
      Object.values(panes).forEach((p) => { cusLook(p.chart); });
      document.documentElement.style.setProperty('--ms-bg', CUS.bg); } else document.documentElement.style.removeProperty('--ms-bg');
    root.dataset.chart = (hexOk(CUS.bg) ? lumOf(CUS.bg) > 0.35 : G.theme === 'light') ? 'light' : 'dark'; document.documentElement.dataset.theme = G.theme;
    // owner (7 Nov): on the white (Light) theme the candles are monochrome, like a printed chart: grey up candles and black
    // down candles with black borders and wicks; the dark themes keep the green / red candles
    { const K = candleCols(); Object.values(panes).forEach((p) => { try { p.series.applyOptions(K); if (p.setStyle) p.setStyle(); if (p.setVol) p.setVol(); } catch (e) {} });
      try { [GV.series, TV.series].forEach((s2) => { if (s2) s2.applyOptions(K); }); } catch (e) { /* trade viewers not set up yet */ } }
    if (typeof drawHLines === 'function') setTimeout(drawHLines, 0);
    if (window.msSplitTheme) window.msSplitTheme();
    $('ms-theme').textContent = `Theme: ${{ dark: 'Dark', light: 'Light', midnight: 'Midnight', pro: 'Pro' }[G.theme] || 'Dark'}`; $('ms-theme').title = 'Switch theme: Dark, Light, Midnight, Pro';
  }
  function applyAlertsBtn() {
    const b = $('ms-alerts'); b.textContent = G.alerts ? 'Alerts on' : 'Alerts off'; b.title = G.alerts ? 'Price alerts on' : 'Price alerts off'; b.setAttribute('aria-pressed', String(G.alerts));
    b.classList.toggle('is-on', !!G.alerts);
  }
  try {
    const pr = JSON.parse(localStorage.getItem('msPrefs') || '{}');
    if (pr.show) Object.assign(G.show, pr.show);
    if (pr.risk > 0) G.risk = +pr.risk;
    if (pr.theme === 'dark' || pr.theme === 'light' || pr.theme === 'midnight' || pr.theme === 'pro') G.theme = pr.theme;
    G.alerts = !!pr.alerts;
  } catch (e) {}
  root.querySelectorAll('[data-show]').forEach((cb) => { cb.checked = G.show[cb.dataset.show] !== false; });
  $('ms-risk').value = G.risk;
  applyTheme();
  applyAlertsBtn();

  root.querySelectorAll('[data-show]').forEach((cb) => cb.addEventListener('change', () => {
    G.show[cb.dataset.show] = cb.checked; savePrefs(); Object.values(panes).forEach((p) => p.A && p.draw()); if (window.msSplitMarkup) window.msSplitMarkup();
  }));
  $('ms-theme').addEventListener('click', () => { const order = ['dark', 'light', 'midnight', 'pro']; G.theme = order[(order.indexOf(G.theme) + 1) % order.length]; applyTheme(); savePrefs(); });
  // shell (7 Nov): the header's light / dark switch and the account menu set a theme directly; save = false keeps following the device
  window.msSetTheme = (t, save) => { if (!THEMES[t]) return; G.theme = t; applyTheme(); if (save !== false) { delete document.documentElement.dataset.themeAuto; savePrefs(); } };
  $('ms-risk').addEventListener('input', () => { const v = +$('ms-risk').value; if (v > 0) { G.risk = v; savePrefs(); topDown(); } });
  $('ms-alerts').addEventListener('click', async () => {
    G.alerts = !G.alerts; applyAlertsBtn(); savePrefs();
    if (G.alerts) {
      try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
      const denied = !('Notification' in window) || Notification.permission === 'denied';
      notify('Alerts on', denied ? 'Desktop notifications are blocked in this browser, so alerts show here with a sound.' : 'You will get a notification and a sound when a step completes.');
    }
  });
  $('ms-fit').addEventListener('click', () => Object.values(panes).forEach((p) => p.fit()));
  const picker = document.getElementById('ms-inst');
  if (picker) {
    const groups = {};
    Object.entries(INSTRUMENTS).forEach(([k, v]) => { (groups[v.group] = groups[v.group] || []).push(`<option value="${k}"${k === instKey ? ' selected' : ''}>${v.label} · ${v.name}</option>`); });
    picker.innerHTML = Object.entries(groups).map(([g, o]) => `<optgroup label="${g}">${o.join('')}</optgroup>`).join('');
    picker.addEventListener('change', () => { const u = new URL(location.href); u.searchParams.set('s', picker.value); location.href = u.toString(); });
  }
  $o('ms-inst-name').textContent = PUB ? INST.name : `${INST.name} · Mosha structure`;
  root.querySelectorAll('.ms-coin').forEach((c) => { c.style.background = `radial-gradient(circle at 35% 35%, #ffffffaa, ${INST.color})`; });
  const grid4 = root.querySelector('.ms-grid4');
  let MM_PREV = 'all';
  // Plain dates in the Council panes (6 Dec 2026): '2026-12-05' or an ISO stamp → '5 Dec 2026'; anything else is shown as it came.
  const plainDay = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v == null ? '' : v)); return m ? `${+m[3]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1]} ${m[1]}` : String(v == null ? '' : v); };
  // What is stopped (6 Dec 2026), read from config.json, display only: the shadow systems (config.systemsOff, the owner's stop of
  // 3 Dec 2026, part 6) and, since config.councilObsidian.from (4 Dec 2026, item 66), every council system's new trades.
  const stopInfo = () => { const c = COUNCIL.config || {}, co = c.councilObsidian || {}; return { off: Array.isArray(c.systemsOff) ? c.systemsOff : [], cob: co.on === true, cobDay: co.on === true ? plainDay(co.from) : '', shOff: !!(c.shadowCut && +c.shadowCut.all > 0) }; };
  function setView(v) {
    if (PUB) v = 'all';   // guests: always the two screens (Daily and H1), whatever was saved or however narrow the window (8 Nov)
    grid4.dataset.view = v; if (window.msSplitView) setTimeout(() => window.msSplitView(v === 'split' || v === 'one', v === 'one'), 0); if (window.msLayView) window.msLayView(v === 'lay'); if (window.msMultiView) setTimeout(() => window.msMultiView(v === 'multi'), 0); if (v !== 'multi') MM_PREV = v;
    root.querySelectorAll('[data-view]:not(.ms-grid4)').forEach((b) => { const on = b.dataset.view === v;   // the grid carries data-view too: never a pressed button (4 Dec 2026)
     b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    try { localStorage.setItem('msView', v); } catch (e) {}
    setTimeout(() => Object.values(panes).forEach((p) => p.fit()), 60);
  }


  // indicator legend (27 Nov 2026, owner: "Keep improving the charts"): one row a study under O H L C, its name and its
  // values at the legend's candle (the newest when the crosshair is away); a value the study has not got yet reads "—".
  // Pure: the rows are built from what indDraw already computed, so nothing is recomputed while the crosshair moves.
  // a guide line (RSI's 70 / 30, a zero line) has one value everywhere: it is drawn, but its number says nothing, so the legend skips it
  const flatLine = (v) => { let f = null; for (const x of v) { if (x == null || !isFinite(x)) continue; if (f == null) f = x; else if (x !== f) return false; } return true; };
  window.msIndLegend = function (rows, i, n, fmt) {
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // a study on the price scale reads like a price (the market's decimals); an oscillator with two decimals, or three figures under 1
    const num = (v, px) => { if (v == null || !isFinite(v)) return '—'; if (px && fmt) return fmt(v); const a = Math.abs(v); return a >= 1 || a === 0 ? v.toFixed(2) : v.toPrecision(3); };
    return rows.slice(0, 8).map((r) => '<span class="ind-r"><span class="k">' + esc(r.name) + '</span>'
      + r.vals.map((x) => { const v = x.v && x.v.length === n ? x.v[i] : null; const c = x.color && /^(#[0-9a-f]{3,8}|rgba?\([0-9., ]+\))$/i.test(x.color) ? ' style="color:' + x.color + '"' : '';
        return '<b' + c + '>' + num(v, !r.osc) + '</b>'; }).join('') + '</span>').join('');
  };
  // the free charts' legend (28 Nov 2026, owner: "Keep improving the charts"): the single chart on any timeframe, Split's right
  // chart and Markets side by side had no O H L C line (the free chart's old .ms-legend is hidden by a later rule). Same look and
  // order as the panes' legend: O H L C, the change against the previous close, the candle's time, and on the free chart the
  // indicator rows. The newest candle when the crosshair is away; redrawn at most once a frame, and every second while not hovered
  // so a live candle's figures follow. Display only.
  const FREE_LG = [];
  window.msFreeLegend = function (o) {
    const lg = document.createElement('div'); lg.className = 'ch-lg ch-lg-free'; lg.setAttribute('aria-hidden', 'true'); o.el.appendChild(lg);
    let idx, raf = 0, last = '', hover = false;
    const draw = () => { const B = o.bars() || []; if (!B.length) { if (last) { lg.innerHTML = ''; last = ''; } return; }
      let i = typeof idx === 'number' && idx >= 0 && idx < B.length ? idx : B.length - 1; const b = B[i], fmt = o.fmt;
      const pv = i > 0 ? B[i - 1].close : b.open, ch = b.close - pv, pc = pv ? ch / pv * 100 : 0, cl = ch >= 0 ? 'up' : 'dn', sg = ch >= 0 ? '+' : '−';
      const when = (o.sec() >= 86400 ? LG_FD : LG_FT).format(new Date((b.time - (o.TZ || 0)) * 1000));
      let h = `<span class="k">O</span><b class="${cl}">${fmt(b.open)}</b><span class="k">H</span><b class="${cl}">${fmt(b.high)}</b><span class="k">L</span><b class="${cl}">${fmt(b.low)}</b><span class="k">C</span><b class="${cl}">${fmt(b.close)}</b><b class="${cl} chg">${sg}${fmt(Math.abs(ch))} (${sg}${Math.abs(pc).toFixed(2)}%)</b><span class="t">${when}</span>`;
      const IL = o.ind && o.ind(); if (IL && IL.length) h += window.msIndLegend(IL, i, B.length, fmt);
      if (h !== last) { lg.innerHTML = h; last = h; } };
    const soon = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
    o.chart.subscribeCrosshairMove((pr) => { if (pr && pr.logical != null && pr.point && pr.point.x >= 0) { hover = true; idx = Math.round(pr.logical); } else { hover = false; idx = undefined; } soon(); });
    const L = { el: o.el, refresh: () => { if (!hover) idx = undefined; soon(); }, tick: () => { if (!hover && o.el.offsetParent) soon(); }, html: () => last };
    FREE_LG.push(L); return L;
  };
  setInterval(() => { if (!document.hidden) FREE_LG.forEach((L) => L.tick()); }, 1000);
  // indicators on any chart (panes and the Split screen's free chart): overlays on the price scale, oscillators in stacked bands
  function indDraw(chart, B, out) {
    const L = (window.msInd && window.msInd.list()) || [], osc = L.filter((x) => IND_DEF[x.type] && IND_DEF[x.type].osc), m = osc.length, band = m ? Math.min(0.16, 0.45 / m) : 0;
    try { chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.13, bottom: m ? 0.05 + band * m : 0.08 } }); } catch (e) {}
    out.leg = []; if (!B || B.length < 30) return; const T = B.map((b) => b.time);
    L.forEach((x) => { const D = IND_DEF[x.type]; if (!D) return; let res; try { res = D.calc(B, x); } catch (e) { return; }
      // legend rows (27 Nov 2026): the study's name and its values at the candle under the crosshair, as TradingView shows them
      out.leg.push({ name: (res.find((o) => o.title) || {}).title || D.name, osc: !!D.osc, vals: res.filter((o) => !o.dots && Array.isArray(o.v) && !flatLine(o.v)).slice(0, 4).map((o) => ({ v: o.v, color: o.hist ? null : (o.color || x.color) })) });
      const k = D.osc ? osc.indexOf(x) : -1, sid = D.osc ? `osc${k}` : 'right';
      res.forEach((o) => { const opt = { priceScaleId: sid, color: o.color || x.color, lineWidth: o.w || 1.5, lineStyle: o.dash ? LW.LineStyle.Dashed : LW.LineStyle.Solid, priceLineVisible: false, lastValueVisible: !!o.last, crosshairMarkerVisible: false, title: o.title || '' };
        const s2 = o.hist ? chart.addHistogramSeries({ priceScaleId: sid, priceLineVisible: false, lastValueVisible: false }) : o.dots ? chart.addLineSeries({ ...opt, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.5 }) : chart.addLineSeries(opt);
        const data = []; o.v.forEach((v, i) => { if (v == null || !isFinite(v)) return; data.push(o.hist ? { time: T[i], value: v, color: v >= 0 ? 'rgba(8,153,129,.55)' : 'rgba(242,54,69,.55)' } : o.cols ? { time: T[i], value: v, color: o.cols[i] } : { time: T[i], value: v }); });
        try { s2.setData(data); } catch (e) {} out.push(s2); });
      if (D.osc) { const top = 1 - 0.02 - band * (m - k); try { chart.priceScale(sid).applyOptions({ scaleMargins: { top: top + band * 0.08, bottom: Math.max(0, 1 - top - band + band * 0.08) }, visible: false }); } catch (e) {} } });
  }
  // unfilled fair value gaps (last 4 each way) as overlay boxes, shared by the panes and the free chart
  function fvgItems(B, items) { const n = B.length; let atr = 0; for (let i = Math.max(1, n - 50); i < n; i++) atr += B[i].high - B[i].low; atr /= Math.max(1, Math.min(49, n - 1));
    const up = [], dn = []; for (let i = Math.max(2, n - 400); i < n; i++) { if (B[i - 2].high < B[i].low && B[i].low - B[i - 2].high > atr * 0.15) up.push({ i, lo: B[i - 2].high, hi: B[i].low }); if (B[i - 2].low > B[i].high && B[i - 2].low - B[i].high > atr * 0.15) dn.push({ i, lo: B[i].high, hi: B[i - 2].low }); }
    const live = (g, bull) => { for (let j = g.i + 1; j < n; j++) { if (bull ? B[j].low <= g.lo : B[j].high >= g.hi) return false; } return true; };
    const U = up.filter((g) => live(g, true)).slice(-4), D = dn.filter((g) => live(g, false)).slice(-4);
    U.forEach((g) => items.boxes.push({ l1: g.i - 1, l2: n + 3, hi: g.hi, lo: g.lo, kind: 'fvg', fill: 'rgba(41,98,255,0.16)', stroke: 'rgba(41,98,255,0.55)' }));
    D.forEach((g) => items.boxes.push({ l1: g.i - 1, l2: n + 3, hi: g.hi, lo: g.lo, kind: 'fvg', fill: 'rgba(242,54,69,0.15)', stroke: 'rgba(242,54,69,0.55)' }));
    U.slice(-2).forEach((g) => items.lines.push({ l1: g.i - 1, l2: Math.min(n + 3, g.i + 8), p: g.hi, color: 'rgba(41,98,255,0.9)', w: 0.01, text: 'FVG +' }));
    D.slice(-2).forEach((g) => items.lines.push({ l1: g.i - 1, l2: Math.min(n + 3, g.i + 8), p: g.lo, color: 'rgba(242,54,69,0.9)', w: 0.01, text: 'FVG −', below: true })); }
  // @ms-ind:start (copied into X Charts at build: scripts/charts-pro-page.mjs; pure: candles in, lines out; TZ is 0 there)
  // ─── indicator library (TradingView-style studies, computed here) ───
  const iSMA = (a, n) => { const o = Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
  const iEMA = (a, n) => { const o = Array(a.length).fill(null), k = 2 / (n + 1); let v = null; for (let i = 0; i < a.length; i++) { v = v == null ? a[i] : a[i] * k + v * (1 - k); if (i >= n - 1) o[i] = v; } return o; };
  const iWMA = (a, n) => { const o = Array(a.length).fill(null), d = n * (n + 1) / 2; for (let i = n - 1; i < a.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += a[i - j] * (n - j); o[i] = s / d; } return o; };
  const iRMA = (a, n) => { const o = Array(a.length).fill(null); let v = null; for (let i = 0; i < a.length; i++) { if (i < n - 1) continue; if (v == null) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += a[j]; v = s / n; } else v = (v * (n - 1) + a[i]) / n; o[i] = v; } return o; };
  const iSTD = (a, n) => { const m = iSMA(a, n); return a.map((_, i) => { if (m[i] == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (a[j] - m[i]) ** 2; return Math.sqrt(s / n); }); };
  const iTR = (B) => B.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)) : b.high - b.low);
  const iHH = (B, n) => B.map((_, i) => i < n - 1 ? null : Math.max(...B.slice(i - n + 1, i + 1).map((b) => b.high)));
  const iLL = (B, n) => B.map((_, i) => i < n - 1 ? null : Math.min(...B.slice(i - n + 1, i + 1).map((b) => b.low)));
  const C_ = (B) => B.map((b) => b.close);
  // estimated delta of one candle: its volume (1 when the feed has none) times where it closed in its range, from -1 (at the low) to +1 (at the high)
  const iDelta = (B) => B.map((b) => { const r = b.high - b.low, w = b.volume > 0 ? b.volume : 1; return r > 0 ? w * (2 * (b.close - b.low) / r - 1) : 0; });
  const IND_DEF = {
    sma: { name: 'Moving Average (SMA)', p: { len: 50 }, calc: (B, x) => [{ v: iSMA(C_(B), x.len), title: `SMA ${x.len}`, last: true }] },
    ema: { name: 'Moving Average Exponential (EMA)', p: { len: 21 }, calc: (B, x) => [{ v: iEMA(C_(B), x.len), title: `EMA ${x.len}`, last: true }] },
    wma: { name: 'Moving Average Weighted (WMA)', p: { len: 20 }, calc: (B, x) => [{ v: iWMA(C_(B), x.len), title: `WMA ${x.len}` }] },
    bb: { name: 'Bollinger Bands', p: { len: 20, mult: 2 }, calc: (B, x) => { const c = C_(B), m = iSMA(c, x.len), sd = iSTD(c, x.len); return [{ v: m, w: 1 }, { v: m.map((v, i) => v == null ? null : v + x.mult * sd[i]), w: 1 }, { v: m.map((v, i) => v == null ? null : v - x.mult * sd[i]), w: 1 }]; } },
    donchian: { name: 'Donchian Channels', p: { len: 20 }, calc: (B, x) => { const h = iHH(B, x.len), l = iLL(B, x.len); return [{ v: h, w: 1 }, { v: l, w: 1 }, { v: h.map((v, i) => v == null ? null : (v + l[i]) / 2), w: 1, dash: true }]; } },
    keltner: { name: 'Keltner Channels', p: { len: 20, mult: 2 }, calc: (B, x) => { const m = iEMA(C_(B), x.len), a = iRMA(iTR(B), 10); return [{ v: m, w: 1 }, { v: m.map((v, i) => v == null || a[i] == null ? null : v + x.mult * a[i]), w: 1 }, { v: m.map((v, i) => v == null || a[i] == null ? null : v - x.mult * a[i]), w: 1 }]; } },
    st: { name: 'Supertrend', p: { len: 10, mult: 3 }, calc: (B, x) => { const a = iRMA(iTR(B), x.len), v = Array(B.length).fill(null), col = Array(B.length).fill(null); let up = null, dn = null, dir = 1;
      for (let i = 0; i < B.length; i++) { if (a[i] == null) continue; const hl = (B[i].high + B[i].low) / 2, u = hl - x.mult * a[i], d = hl + x.mult * a[i], pc = i ? B[i - 1].close : B[i].close;
        up = up != null && pc > up ? Math.max(u, up) : u; dn = dn != null && pc < dn ? Math.min(d, dn) : d;
        if (dir === 1 && B[i].close < up) dir = -1; else if (dir === -1 && B[i].close > dn) dir = 1;
        v[i] = dir === 1 ? up : dn; col[i] = dir === 1 ? '#089981' : '#f23645'; }
      return [{ v, cols: col, w: 2, title: 'Supertrend' }]; } },
    psar: { name: 'Parabolic SAR', p: { step: 0.02, max: 0.2 }, calc: (B, x) => { const v = Array(B.length).fill(null); if (B.length < 3) return [{ v, dots: true }]; let up = B[1].close >= B[0].close, sar = up ? B[0].low : B[0].high, ep = up ? B[1].high : B[1].low, af = x.step;
      for (let i = 2; i < B.length; i++) { sar = sar + af * (ep - sar);
        if (up) { sar = Math.min(sar, B[i - 1].low, B[i - 2].low); if (B[i].low < sar) { up = false; sar = ep; ep = B[i].low; af = x.step; } else if (B[i].high > ep) { ep = B[i].high; af = Math.min(x.max, af + x.step); } }
        else { sar = Math.max(sar, B[i - 1].high, B[i - 2].high); if (B[i].high > sar) { up = true; sar = ep; ep = B[i].high; af = x.step; } else if (B[i].low < ep) { ep = B[i].low; af = Math.min(x.max, af + x.step); } }
        v[i] = sar; } return [{ v, dots: true, title: 'SAR' }]; } },
    rsi: { name: 'Relative Strength Index (RSI)', osc: true, p: { len: 14 }, calc: (B, x) => { const c = C_(B), g = c.map((v, i) => i ? Math.max(0, v - c[i - 1]) : 0), l = c.map((v, i) => i ? Math.max(0, c[i - 1] - v) : 0), ag = iRMA(g, x.len), al = iRMA(l, x.len);
      const r = ag.map((v, i) => v == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + v / al[i])); return [{ v: r, title: `RSI ${x.len}`, last: true }, { v: r.map((v) => v == null ? null : 70), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: r.map((v) => v == null ? null : 30), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    macd: { name: 'MACD', osc: true, p: { fast: 12, slow: 26, sig: 9 }, calc: (B, x) => { const c = C_(B), f = iEMA(c, x.fast), s = iEMA(c, x.slow), m = f.map((v, i) => v == null || s[i] == null ? null : v - s[i]);
      const st = m.findIndex((v) => v != null), sg = Array(m.length).fill(null); if (st >= 0) iEMA(m.slice(st), x.sig).forEach((v, i) => { sg[st + i] = v; });
      return [{ v: m.map((v, i) => v == null || sg[i] == null ? null : v - sg[i]), hist: true }, { v: m, title: 'MACD', last: true }, { v: sg, color: '#ff9800', w: 1 }]; } },
    stoch: { name: 'Stochastic', osc: true, p: { len: 14, smooth: 3 }, calc: (B, x) => { const h = iHH(B, x.len), l = iLL(B, x.len), k0 = B.map((b, i) => h[i] == null || h[i] === l[i] ? null : (b.close - l[i]) / (h[i] - l[i]) * 100);
      const st = k0.findIndex((v) => v != null), K = Array(k0.length).fill(null), Dd = Array(k0.length).fill(null); if (st >= 0) { const ks = iSMA(k0.slice(st).map((v) => v ?? 50), x.smooth); ks.forEach((v, i) => { K[st + i] = v; }); const ds = iSMA(ks.map((v) => v ?? 50), 3); ds.forEach((v, i) => { if (ks[i] != null) Dd[st + i] = v; }); }
      return [{ v: K, title: 'Stoch %K', last: true }, { v: Dd, color: '#ff9800', w: 1 }, { v: K.map((v) => v == null ? null : 80), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: K.map((v) => v == null ? null : 20), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    atr: { name: 'Average True Range (ATR)', osc: true, p: { len: 14 }, calc: (B, x) => [{ v: iRMA(iTR(B), x.len), title: `ATR ${x.len}`, last: true }] },
    cci: { name: 'Commodity Channel Index (CCI)', osc: true, p: { len: 20 }, calc: (B, x) => { const tp = B.map((b) => (b.high + b.low + b.close) / 3), m = iSMA(tp, x.len);
      const v = tp.map((t, i) => { if (m[i] == null) return null; let d = 0; for (let j = i - x.len + 1; j <= i; j++) d += Math.abs(tp[j] - m[i]); d /= x.len; return d ? (t - m[i]) / (0.015 * d) : 0; });
      return [{ v, title: `CCI ${x.len}`, last: true }, { v: v.map((q) => q == null ? null : 100), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: v.map((q) => q == null ? null : -100), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    // order flow (18 Nov 2026, owner: "add orderflow indicators"). OANDA and the exchanges give candles with a volume (OANDA: the
    // tick count), not the trades at the bid and the ask, so buying and selling are ESTIMATED from each candle: its volume split by
    // where it closed in its range (close at the high = all buying). Said in the menu and in each title.
    delta: { name: 'Volume Delta (estimated)', osc: true, flow: true, p: {}, calc: (B) => [{ v: iDelta(B), hist: true }, { v: iDelta(B).map(() => 0), color: 'rgba(138,148,168,.5)', w: 1, title: 'Delta (est.)' }] },
    cvd: { name: 'Cumulative Volume Delta (estimated, daily)', osc: true, flow: true, p: {}, calc: (B) => { const d = iDelta(B); let c = 0, day = null; const v = B.map((b, i) => { const k = Math.floor((b.time - TZ) / 86400); if (k !== day) { day = k; c = 0; } c += d[i]; return c; });
      return [{ v, title: 'CVD (est.)', last: true, w: 2 }]; } },
    vwap: { name: 'VWAP (daily, with bands)', flow: true, p: { mult: 2 }, calc: (B, x) => { const v = [], u = [], l = []; let pv = 0, vv = 0, p2 = 0, day = null;
      B.forEach((b) => { const k = Math.floor((b.time - TZ) / 86400); if (k !== day) { day = k; pv = vv = p2 = 0; } const w = b.volume > 0 ? b.volume : 1, tp = (b.high + b.low + b.close) / 3; pv += tp * w; vv += w; p2 += tp * tp * w;
        const m = pv / vv, sd = Math.sqrt(Math.max(0, p2 / vv - m * m)); v.push(m); u.push(m + x.mult * sd); l.push(m - x.mult * sd); });
      return [{ v, title: 'VWAP', last: true, w: 2 }, { v: u, w: 1, dash: true }, { v: l, w: 1, dash: true }]; } },
    vprof: { name: 'Volume Profile (visible range)', flow: true, p: { rows: 60, va: 70 }, calc: () => [] },   // drawn by assets/ms-vprof.js: a histogram of the candles in view, POC, value area
    rvol: { name: 'Relative Volume', osc: true, flow: true, p: { len: 20 }, calc: (B, x) => { const vol = B.map((b) => b.volume || 0); if (!vol.some((v) => v > 0)) return []; const m = iSMA(vol, x.len);
      return [{ v: vol.map((v, i) => (m[i] ? v / m[i] - 1 : null)), hist: true }, { v: vol.map((v, i) => (m[i] ? 1 : null)), color: 'rgba(138,148,168,.5)', w: 1, dash: true, title: 'RVOL − 1 (2x = +1)' }]; } },    // ─── more studies (19 Nov 2026, owner: "add the all famous tools and rare indicators used on trading view"): computed from closed
    //     and forming candles like the ones above; display only, no rule or trade reads them ───
    hma: { name: 'Hull Moving Average (HMA)', p: { len: 21 }, calc: (B, x) => { const c = C_(B), h = Math.max(1, Math.floor(x.len / 2)), a = iWMA(c, h), b = iWMA(c, x.len), d = a.map((v, i) => v == null || b[i] == null ? null : 2 * v - b[i]);
      const s = Math.max(1, Math.floor(Math.sqrt(x.len))), o = Array(B.length).fill(null), f = d.findIndex((v) => v != null); if (f >= 0) iWMA(d.slice(f), s).forEach((v, i) => { o[f + i] = v; }); return [{ v: o, title: `HMA ${x.len}`, last: true, w: 2 }]; } },
    kama: { name: 'Kaufman Adaptive MA (KAMA)', p: { len: 10, fast: 2, slow: 30 }, calc: (B, x) => { const c = C_(B), o = Array(c.length).fill(null), fs = 2 / (x.fast + 1), ss = 2 / (x.slow + 1); let v = null;
      for (let i = x.len; i < c.length; i++) { let vol = 0; for (let j = i - x.len + 1; j <= i; j++) vol += Math.abs(c[j] - c[j - 1]); const er = vol ? Math.abs(c[i] - c[i - x.len]) / vol : 0, sc = (er * (fs - ss) + ss) ** 2; v = v == null ? c[i] : v + sc * (c[i] - v); o[i] = v; }
      return [{ v: o, title: `KAMA ${x.len}`, last: true, w: 2 }]; } },
    ichi: { name: 'Ichimoku Cloud', p: { conv: 9, base: 26, span: 52 }, calc: (B, x) => { const mid = (n) => B.map((_, i) => i < n - 1 ? null : (Math.max(...B.slice(i - n + 1, i + 1).map((b) => b.high)) + Math.min(...B.slice(i - n + 1, i + 1).map((b) => b.low))) / 2);
      const t = mid(x.conv), k = mid(x.base), s52 = mid(x.span), sh = x.base - 1, A = B.map((_, i) => i >= sh && t[i - sh] != null && k[i - sh] != null ? (t[i - sh] + k[i - sh]) / 2 : null), Bs = B.map((_, i) => i >= sh ? s52[i - sh] : null);
      const lag = B.map((_, i) => i + sh < B.length ? B[i + sh].close : null);
      return [{ v: t, color: '#2962ff', w: 1, title: 'Tenkan' }, { v: k, color: '#b71c1c', w: 1, title: 'Kijun' }, { v: A, color: 'rgba(8,153,129,.8)', w: 1, title: 'Span A' }, { v: Bs, color: 'rgba(242,54,69,.8)', w: 1, title: 'Span B' }, { v: lag, color: 'rgba(76,175,80,.6)', w: 1, dash: true }]; } },
    chand: { name: 'Chandelier Exit', p: { len: 22, mult: 3 }, calc: (B, x) => { const a = iRMA(iTR(B), x.len), h = iHH(B, x.len), l = iLL(B, x.len);
      return [{ v: h.map((v, i) => v == null || a[i] == null ? null : v - x.mult * a[i]), color: 'rgba(8,153,129,.9)', w: 1, dash: true, title: 'Long stop' }, { v: l.map((v, i) => v == null || a[i] == null ? null : v + x.mult * a[i]), color: 'rgba(242,54,69,.9)', w: 1, dash: true, title: 'Short stop' }]; } },
    pivots: { name: 'Pivot Points (classic, daily)', p: {}, calc: (B) => { const day = (b) => Math.floor((b.time - TZ) / 86400), D = new Map(); B.forEach((b) => { const k = day(b), o = D.get(k); if (!o) D.set(k, { h: b.high, l: b.low, c: b.close }); else { o.h = Math.max(o.h, b.high); o.l = Math.min(o.l, b.low); o.c = b.close; } });
      const P = [], R1 = [], S1 = [], R2 = [], S2 = []; B.forEach((b) => { const q = D.get(day(b) - 1) || D.get([...D.keys()].filter((k) => k < day(b)).pop()); if (!q) { [P, R1, S1, R2, S2].forEach((a) => a.push(null)); return; } const p = (q.h + q.l + q.c) / 3;
        P.push(p); R1.push(2 * p - q.l); S1.push(2 * p - q.h); R2.push(p + (q.h - q.l)); S2.push(p - (q.h - q.l)); });
      return [{ v: P, title: 'P', w: 1 }, { v: R1, color: 'rgba(242,54,69,.8)', w: 1, title: 'R1' }, { v: S1, color: 'rgba(8,153,129,.8)', w: 1, title: 'S1' }, { v: R2, color: 'rgba(242,54,69,.5)', w: 1, dash: true, title: 'R2' }, { v: S2, color: 'rgba(8,153,129,.5)', w: 1, dash: true, title: 'S2' }]; } },
    adx: { name: 'ADX / DMI', osc: true, p: { len: 14 }, calc: (B, x) => { const up = B.map((b, i) => { if (!i) return 0; const u = b.high - B[i - 1].high, d = B[i - 1].low - b.low; return u > d && u > 0 ? u : 0; }), dn = B.map((b, i) => { if (!i) return 0; const u = b.high - B[i - 1].high, d = B[i - 1].low - b.low; return d > u && d > 0 ? d : 0; });
      const tr = iRMA(iTR(B), x.len), pu = iRMA(up, x.len), pd = iRMA(dn, x.len), P = pu.map((v, i) => v == null || !tr[i] ? null : 100 * v / tr[i]), M = pd.map((v, i) => v == null || !tr[i] ? null : 100 * v / tr[i]);
      const dx = P.map((v, i) => v == null || M[i] == null || v + M[i] === 0 ? null : 100 * Math.abs(v - M[i]) / (v + M[i])), f = dx.findIndex((v) => v != null), adx = Array(B.length).fill(null); if (f >= 0) iRMA(dx.slice(f), x.len).forEach((v, i) => { adx[f + i] = v; });
      return [{ v: adx, title: `ADX ${x.len}`, last: true, w: 2 }, { v: P, color: 'rgba(8,153,129,.9)', w: 1, title: '+DI' }, { v: M, color: 'rgba(242,54,69,.9)', w: 1, title: '−DI' }, { v: adx.map((v) => v == null ? null : 25), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    willr: { name: 'Williams %R', osc: true, p: { len: 14 }, calc: (B, x) => { const h = iHH(B, x.len), l = iLL(B, x.len), r = B.map((b, i) => h[i] == null || h[i] === l[i] ? null : -100 * (h[i] - b.close) / (h[i] - l[i]));
      return [{ v: r, title: `%R ${x.len}`, last: true }, { v: r.map((v) => v == null ? null : -20), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: r.map((v) => v == null ? null : -80), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    stochrsi: { name: 'Stochastic RSI', osc: true, p: { len: 14, k: 3, d: 3 }, calc: (B, x) => { const c = C_(B), g = c.map((v, i) => i ? Math.max(0, v - c[i - 1]) : 0), l = c.map((v, i) => i ? Math.max(0, c[i - 1] - v) : 0), ag = iRMA(g, x.len), al = iRMA(l, x.len);
      const r = ag.map((v, i) => v == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + v / al[i])), s = r.map((v, i) => { if (v == null || i < x.len - 1) return null; const w = r.slice(i - x.len + 1, i + 1); if (w.some((z) => z == null)) return null; const hi = Math.max(...w), lo = Math.min(...w); return hi === lo ? 50 : (v - lo) / (hi - lo) * 100; });
      const f = s.findIndex((v) => v != null), K = Array(B.length).fill(null), Dd = Array(B.length).fill(null); if (f >= 0) { const k = iSMA(s.slice(f), x.k); k.forEach((v, i) => { K[f + i] = v; }); const g2 = K.findIndex((v) => v != null); if (g2 >= 0) iSMA(K.slice(g2), x.d).forEach((v, i) => { Dd[g2 + i] = v; }); }
      return [{ v: K, title: 'StochRSI %K', last: true }, { v: Dd, color: '#ff9800', w: 1 }, { v: K.map((v) => v == null ? null : 80), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: K.map((v) => v == null ? null : 20), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    ao: { name: 'Awesome Oscillator', osc: true, p: { fast: 5, slow: 34 }, calc: (B, x) => { const m = B.map((b) => (b.high + b.low) / 2), f = iSMA(m, x.fast), s = iSMA(m, x.slow); return [{ v: f.map((v, i) => v == null || s[i] == null ? null : v - s[i]), hist: true, title: 'AO' }]; } },
    aroon: { name: 'Aroon', osc: true, p: { len: 25 }, calc: (B, x) => { const n = x.len, U = Array(B.length).fill(null), Dn = Array(B.length).fill(null);
      for (let i = n; i < B.length; i++) { let hi = i, lo = i; for (let j = i - n; j <= i; j++) { if (B[j].high >= B[hi].high) hi = j; if (B[j].low <= B[lo].low) lo = j; } U[i] = 100 * (n - (i - hi)) / n; Dn[i] = 100 * (n - (i - lo)) / n; }
      return [{ v: U, color: 'rgba(8,153,129,.9)', title: 'Aroon up', last: true }, { v: Dn, color: 'rgba(242,54,69,.9)', title: 'Aroon down' }]; } },
    fisher: { name: 'Fisher Transform', osc: true, p: { len: 9 }, calc: (B, x) => { const m = B.map((b) => (b.high + b.low) / 2), o = Array(B.length).fill(null); let v = 0, f = 0;
      for (let i = x.len - 1; i < B.length; i++) { const w = m.slice(i - x.len + 1, i + 1), hi = Math.max(...w), lo = Math.min(...w); v = 0.66 * ((hi === lo ? 0 : (m[i] - lo) / (hi - lo)) - 0.5) + 0.67 * v; v = Math.max(-0.999, Math.min(0.999, v)); f = 0.5 * Math.log((1 + v) / (1 - v)) + 0.5 * f; o[i] = f; }
      return [{ v: o, title: `Fisher ${x.len}`, last: true }, { v: o.map((z, i) => i ? o[i - 1] : null), color: '#ff9800', w: 1 }]; } },
    chop: { name: 'Choppiness Index', osc: true, p: { len: 14 }, calc: (B, x) => { const tr = iTR(B), h = iHH(B, x.len), l = iLL(B, x.len), o = B.map((_, i) => { if (i < x.len - 1 || h[i] === l[i]) return null; let s = 0; for (let j = i - x.len + 1; j <= i; j++) s += tr[j]; return 100 * Math.log10(s / (h[i] - l[i])) / Math.log10(x.len); });
      return [{ v: o, title: `CHOP ${x.len}`, last: true }, { v: o.map((v) => v == null ? null : 61.8), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: o.map((v) => v == null ? null : 38.2), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    sqz: { name: 'Squeeze Momentum (TTM style)', osc: true, p: { len: 20, bb: 2, kc: 1.5 }, calc: (B, x) => { const c = C_(B), m = iSMA(c, x.len), sd = iSTD(c, x.len), a = iSMA(iTR(B), x.len), h = iHH(B, x.len), l = iLL(B, x.len);
      const on = c.map((_, i) => m[i] != null && a[i] != null && x.bb * sd[i] < x.kc * a[i]), d = c.map((v, i) => h[i] == null || m[i] == null ? null : v - ((h[i] + l[i]) / 2 + m[i]) / 2), mom = Array(c.length).fill(null);
      for (let i = x.len * 2; i < c.length; i++) { let sx = 0, sy = 0, sxy = 0, sxx = 0; const n = x.len; for (let j = 0; j < n; j++) { const y = d[i - n + 1 + j]; if (y == null) { sx = null; break; } sx += j; sy += y; sxy += j * y; sxx += j * j; } if (sx == null) continue; const k = (n * sxy - sx * sy) / (n * sxx - sx * sx); mom[i] = (sy - k * sx) / n + k * (n - 1); }
      return [{ v: mom, hist: true, title: 'Squeeze momentum' }, { v: mom.map((v) => v == null ? null : 0), dots: true, cols: on.map((z) => z ? '#f23645' : '#089981'), title: 'red dot = squeeze on' }]; } },
    zscore: { name: 'Z-score of price', osc: true, p: { len: 20 }, calc: (B, x) => { const c = C_(B), m = iSMA(c, x.len), sd = iSTD(c, x.len), z = c.map((v, i) => m[i] == null || !sd[i] ? null : (v - m[i]) / sd[i]);
      return [{ v: z, title: `Z ${x.len}`, last: true }, ...[2, -2].map((k) => ({ v: z.map((v) => v == null ? null : k), color: 'rgba(138,148,168,.5)', w: 1, dash: true }))]; } },
    rexp: { name: 'Range expansion (range ÷ ATR)', osc: true, p: { len: 14 }, calc: (B, x) => { const a = iRMA(iTR(B), x.len); return [{ v: B.map((b, i) => a[i] ? (b.high - b.low) / a[i] - 1 : null), hist: true, title: 'range ÷ ATR − 1 (2x = +1)' }]; } },
    obv: { name: 'On-Balance Volume (OBV)', osc: true, flow: true, p: {}, calc: (B) => { let s = 0; const v = B.map((b, i) => { const w = b.volume > 0 ? b.volume : 1; if (i) s += b.close > B[i - 1].close ? w : b.close < B[i - 1].close ? -w : 0; return s; }); return [{ v, title: 'OBV', last: true }]; } },
    mfi: { name: 'Money Flow Index (MFI)', osc: true, flow: true, p: { len: 14 }, calc: (B, x) => { const tp = B.map((b) => (b.high + b.low + b.close) / 3), mf = tp.map((v, i) => v * (B[i].volume > 0 ? B[i].volume : 1)), o = Array(B.length).fill(null);
      for (let i = x.len; i < B.length; i++) { let p = 0, n = 0; for (let j = i - x.len + 1; j <= i; j++) { if (tp[j] > tp[j - 1]) p += mf[j]; else if (tp[j] < tp[j - 1]) n += mf[j]; } o[i] = n === 0 ? 100 : 100 - 100 / (1 + p / n); }
      return [{ v: o, title: `MFI ${x.len}`, last: true }, { v: o.map((v) => v == null ? null : 80), color: 'rgba(138,148,168,.5)', w: 1, dash: true }, { v: o.map((v) => v == null ? null : 20), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    cmf: { name: 'Chaikin Money Flow (CMF)', osc: true, flow: true, p: { len: 20 }, calc: (B, x) => { const mv = B.map((b) => { const r = b.high - b.low, w = b.volume > 0 ? b.volume : 1; return r > 0 ? ((b.close - b.low) - (b.high - b.close)) / r * w : 0; }), vol = B.map((b) => b.volume > 0 ? b.volume : 1), a = iSMA(mv, x.len), b2 = iSMA(vol, x.len);
      return [{ v: a.map((v, i) => v == null || !b2[i] ? null : v / b2[i]), hist: true, title: `CMF ${x.len}` }]; } },
    // 22 Dec 2026: four from an open-source platform's list and a video of trading equations, written here
    er: { name: 'Efficiency Ratio', osc: true, p: { len: 20 }, calc: (B, x) => { const c = C_(B), o = Array(c.length).fill(null); for (let i = x.len; i < c.length; i++) { let s = 0; for (let j = i - x.len + 1; j <= i; j++) s += Math.abs(c[j] - c[j - 1]); o[i] = s > 0 ? Math.abs(c[i] - c[i - x.len]) / s : 0; }
      return [{ v: o, title: `ER ${x.len}`, last: true }, { v: o.map((v) => v == null ? null : 0.3), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    vhf: { name: 'Vertical Horizontal Filter', osc: true, p: { len: 28 }, calc: (B, x) => { const c = C_(B), o = Array(c.length).fill(null); for (let i = x.len; i < c.length; i++) { let s = 0, hi = -Infinity, lo = Infinity; for (let j = i - x.len + 1; j <= i; j++) { s += Math.abs(c[j] - c[j - 1]); hi = Math.max(hi, c[j]); lo = Math.min(lo, c[j]); } o[i] = s > 0 ? (hi - lo) / s : 0; }
      return [{ v: o, title: `VHF ${x.len}`, last: true }, { v: o.map((v) => v == null ? null : 0.35), color: 'rgba(138,148,168,.5)', w: 1, dash: true }]; } },
    kalman: { name: 'Kalman Filter', p: { gain: 0.05 }, calc: (B, x) => { const q = Math.min(10, Math.max(0.0001, +x.gain || 0.05)); let m = null, P = 1; const v = B.map((b) => { if (m == null) return (m = b.close); P += q; const K = P / (P + 1); m += K * (b.close - m); P *= 1 - K; return m; }); return [{ v, title: 'Kalman', last: true }]; } },
    garch: { name: 'Expected Move (GARCH)', p: { mult: 1 }, calc: (B, x) => { const c = C_(B), n = 60, U = Array(c.length).fill(null), L = U.slice(); let v = null, w = 0; for (let i = 1; i < c.length; i++) { const r = Math.log(c[i] / c[i - 1]), r2 = Number.isFinite(r) ? r * r : 0; if (i <= n) { w += r2 / n; if (i === n) v = w; } else { w = w * 0.99 + r2 * 0.01; v = 0.05 * w + 0.05 * r2 + 0.9 * v; } if (i >= n) { const s = Math.sqrt(v) * x.mult; U[i] = c[i] * Math.exp(s); L[i] = c[i] * Math.exp(-s); } }
      return [{ v: U, title: 'Next candle, up', last: true }, { v: L, title: 'Next candle, down', last: true }]; } },
    custom: { name: 'My indicator', p: {}, calc: (B, x) => SC.calc(B, x) },   // a member's own script, drawn on the price
    customosc: { name: 'My indicator', p: {}, osc: true, calc: (B, x) => SC.calc(B, x) },   // the same in a separate band
  };
  // @ms-ind:end
  // the library's groups (19 Nov 2026): the dialog lists them by group and filters them by a search
  const IND_GROUP = { er: 'Rare and statistical', vhf: 'Rare and statistical', kalman: 'Trend', garch: 'Volatility', custom: 'My indicators', customosc: 'My indicators', sma: 'Trend', ema: 'Trend', wma: 'Trend', hma: 'Trend', kama: 'Trend', st: 'Trend', psar: 'Trend', ichi: 'Trend', bb: 'Volatility', donchian: 'Volatility', keltner: 'Volatility', atr: 'Volatility', chand: 'Volatility', rexp: 'Volatility', rsi: 'Momentum', macd: 'Momentum', stoch: 'Momentum', cci: 'Momentum', willr: 'Momentum', stochrsi: 'Momentum', ao: 'Momentum', aroon: 'Momentum', adx: 'Momentum', fisher: 'Momentum', delta: 'Volume and order flow', cvd: 'Volume and order flow', vwap: 'Volume and order flow', vprof: 'Volume and order flow', rvol: 'Volume and order flow', obv: 'Volume and order flow', mfi: 'Volume and order flow', cmf: 'Volume and order flow', pivots: 'Levels', sqz: 'Rare and statistical', chop: 'Rare and statistical', zscore: 'Rare and statistical' };
  const IND_GROUPS = ['Trend', 'Momentum', 'Volatility', 'Volume and order flow', 'Levels', 'Rare and statistical'];
  const IND_COLORS = ['#2962ff', '#ff9800', '#9c27b0', '#00bcd4', '#e91e63', '#4caf50', '#795548', '#607d8b', '#f44336', '#3f51b5'];
  // Members' own indicators (24 Nov 2026, owner: "users … do their own indicators in pine language and metatrader language").
  // The code is run by assets/ms-script.js (its own small interpreters, never eval); a script only draws lines on the charts.
  // Kept per account on this device (localStorage ms-scripts-<account>, 20 at most); an indicator-list entry points at one by `sid`.
  const SC = { key: () => 'ms-scripts-' + (window.MS_WHO || 'guest'), max: 20, cache: new Map(), mem: null,
    list() { if (SC.mem) return SC.mem; try { const L = JSON.parse(localStorage.getItem(SC.key()) || '[]'); SC.mem = Array.isArray(L) ? L.filter((q) => q && typeof q.id === 'string' && typeof q.code === 'string' && (q.lang === 'pine' || q.code.length <= 20000)).slice(0, SC.max) : []; } catch (e) { SC.mem = []; } return SC.mem; },
    save(L) { const next=L.slice(0,SC.max); try { localStorage.setItem(SC.key(), JSON.stringify(next)); } catch (e) { return false; } SC.mem=next; SC.cache.clear(); return true; },
    get(id) { return SC.list().find((q) => q.id === id) || null; },
    calc(B, x) { const sc = SC.get(x.sid); if (sc && !window.MS_SCRIPT && window.msDeskLoad) window.msDeskLoad('ms-script-src').catch(() => {}); if (!sc || !window.MS_SCRIPT || !B.length) return []; const last = B[B.length - 1], k = [x.sid, sc.at, B.length, B[0].time, last.time, last.close].join('|'); let r = SC.cache.get(k);
      if (!r) { try { r = window.MS_SCRIPT.run(sc.lang, sc.code, B); } catch (e) { r = { plots: [], hlines: [] }; } if (SC.cache.size > 40) SC.cache.clear(); SC.cache.set(k, r); }
      if (r.plots.some((p) => p.v.length !== B.length)) return [];
      const out = r.plots.map((p, i) => ({ v: p.v, title: p.dots ? '' : p.title, color: p.color || (i ? IND_COLORS[(i + 3) % IND_COLORS.length] : undefined), w: p.w, hist: p.hist, dots: p.dots, cols: p.cols || undefined, last: !p.dots && !p.hist && i === 0 }));
      (r.hlines || []).forEach((h) => out.push({ v: B.map(() => h.price), title: h.title || '', color: h.color || 'rgba(127,127,127,.7)', w: 1, dash: true }));
      return out; } };
  window.msScripts = { list: () => SC.list().map((q) => ({ id: q.id, name: q.name, lang: q.lang, osc: !!q.osc })) };
  window.msInd = { key: () => 'ms-ind-' + (window.MS_WHO || 'guest'), max: 10,
    list() { try { const L = JSON.parse(localStorage.getItem(this.key()) || '[]'); return Array.isArray(L) ? L.filter((x) => IND_DEF[x.type] && (!/^custom/.test(x.type) || SC.get(x.sid))).slice(0, 10) : []; } catch (e) { return []; } },
    save(L) { try { localStorage.setItem(this.key(), JSON.stringify(L.slice(0, 10))); } catch (e) {} Object.values(panes).forEach((P) => P.setInd && P.setInd()); if (window.msSplitMarkup) window.msSplitMarkup(); if (window.msVprofRepaint) window.msVprofRepaint(); indRender(); } };
  function indRender() {
    const L = window.msInd.list(), cnt = document.getElementById('ms-ind-n'); if (cnt) cnt.textContent = `${L.length}/10`; scRender();
    const lib = document.getElementById('ms-ind-lib'), cur = document.getElementById('ms-ind-cur'); if (!lib || !cur) return;
    const q = (document.getElementById('ms-ind-q') || {}).value || '', ql = q.trim().toLowerCase(), item = ([k, d]) => `<button type="button" data-ind-add="${k}"${L.length >= 10 ? ' disabled' : ''}><b>${esc(d.name)}</b><small>${d.flow ? 'order flow · ' : ''}${d.osc ? 'separate band' : 'on price'}</small></button>`;
    const E = Object.entries(IND_DEF).filter(([k]) => k !== 'custom' && k !== 'customosc').filter(([k, d]) => !ql || d.name.toLowerCase().includes(ql) || k.includes(ql) || (IND_GROUP[k] || '').toLowerCase().includes(ql));
    lib.innerHTML = IND_GROUPS.map((g) => { const its = E.filter(([k]) => (IND_GROUP[k] || 'Rare and statistical') === g); return its.length ? `<h4 class="ind-g">${g} <small>${its.length}</small></h4>${its.map(item).join('')}` : ''; }).join('') || '<p class="ms-note">No indicator matches.</p>';
    cur.innerHTML = L.length ? L.map((x, i) => { const d0 = IND_DEF[x.type], d = x.sid ? { ...d0, name: (SC.get(x.sid) || {}).name || 'My indicator' } : d0; return `<li><input type="color" value="${esc(x.color)}" data-ind-col="${i}" aria-label="Colour of ${esc(d.name)}"><span class="ind-nm">${esc(d.name)}</span>${Object.keys(d.p).map((pk) => `<label>${pk}<input type="number" step="${pk === 'step' || pk === 'max' ? '0.01' : ['mult', 'bb', 'kc'].includes(pk) ? '0.1' : '1'}" min="${pk === 'step' || pk === 'max' ? '0.01' : ['mult', 'bb', 'kc'].includes(pk) ? '0.1' : '1'}" value="${x[pk]}" data-ind-p="${i}" data-k="${pk}"></label>`).join('')}<button type="button" data-ind-rm="${i}" aria-label="Remove ${esc(d.name)}">×</button></li>`; }).join('') : '<li class="empty">No indicators yet. Pick up to 10 from the list.</li>';
  }
  function scRender() { const my = document.getElementById('ms-ind-my'); if (!my) return; const S = SC.list(), L = window.msInd.list();
    my.innerHTML = `<div class="ind-my-h"><h4 class="ind-g">My indicators <small>${S.length}</small></h4><button type="button" data-sc-new>Write an indicator</button></div>` + (S.length ? '<ul>' + S.map((q) => { const on = L.some((x) => x.sid === q.id); return `<li><span class="ind-nm">${esc(q.name)}</span><small>${q.lang === 'mql' ? 'MetaTrader' : 'Pine Script'} · ${q.osc ? 'separate band' : 'on price'}</small><button type="button" data-sc-add="${esc(q.id)}"${on || L.length >= 10 ? ' disabled' : ''}>${on ? 'On the charts' : 'Add'}</button><button type="button" data-sc-edit="${esc(q.id)}">Edit</button><button type="button" data-sc-del="${esc(q.id)}" aria-label="Delete ${esc(q.name)}">Delete</button></li>`; }).join('') + '</ul>' : '<p class="ms-note">Write your own in Pine Script or MetaTrader (MQL) code, or paste one you already have.</p>'); }
  { let ED = { id: null, lang: 'pine' };
    const $ = (id) => document.getElementById(id), msg = (t, bad) => { const m = $('ms-sc-msg'); if (m) { m.textContent = t || ''; m.classList.toggle('bad', !!bad); } };
    const barsNow = () => { const P = Object.values(panes).filter((q) => q.bars && q.bars.length > 60); const p = P.find((q) => q.vis) || P[0]; return p ? p.bars : []; };
    const setLang = (l) => { ED.lang = l === 'mql' ? 'mql' : 'pine'; document.querySelectorAll('[data-sc-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scLang === ED.lang))); };
    const open = (q) => { const d = $('ms-sc'); if (!d) return; if (!window.MS_SCRIPT && window.msDeskLoad) window.msDeskLoad('ms-script-src').catch(() => {}); ED = { id: q ? q.id : null, lang: q ? q.lang : 'pine' }; $('ms-sc-name').value = q ? q.name : ''; $('ms-sc-code').value = q ? q.code : ''; setLang(ED.lang); msg(''); if (d.showModal && !d.open) d.showModal(); setTimeout(() => $('ms-sc-code').focus(), 30); };
    const check = () => { if (!window.MS_SCRIPT) { msg('The indicator engine is still loading. Try again in a moment.', true); return null; } const B = barsNow(); if (B.length < 60) { msg('Open a chart with candles first, then check again.', true); return null; }
      try { const r = window.MS_SCRIPT.run(ED.lang, $('ms-sc-code').value, B), nl = r.plots.length, nh = r.hlines.length; msg(`It runs: ${nl} line${nl === 1 ? '' : 's'}${nh ? ` and ${nh} level${nh === 1 ? '' : 's'}` : ''}, drawn ${r.overlay ? 'on the price chart' : 'in a separate band under the price'}.${r.notes && r.notes.length ? ' ' + r.notes.join(' ') : ''}`); return r; }
      catch (e) { msg(String(e && e.message || e), true); if (e && e.line) { const ta = $('ms-sc-code'), ls = ta.value.split('\n'); let a0 = 0; for (let i = 0; i < e.line - 1 && i < ls.length; i++) a0 += ls[i].length + 1; try { ta.focus(); ta.setSelectionRange(a0, a0 + (ls[e.line - 1] || '').length); } catch (e2) {} } return null; } };
    document.addEventListener('click', async (ev) => { const t = ev.target.closest && ev.target.closest('[data-sc-new],[data-sc-add],[data-sc-edit],[data-sc-del],[data-sc-lang],#ms-sc-x,#ms-sc-ex,#ms-sc-run,#ms-sc-save'); if (!t) return;
      if (t.dataset.scNew != null) { if (SC.list().length >= SC.max) { window.msAlert && msAlert(`You can keep ${SC.max} indicators. Delete one first.`); return; } open(null); return; }
      if (t.dataset.scEdit) { const q = SC.get(t.dataset.scEdit); if (q) open(q); return; }
      if (t.dataset.scAdd) { const q = SC.get(t.dataset.scAdd), L = window.msInd.list(); if (!q || L.length >= 10 || L.some((x) => x.sid === q.id)) return; L.push({ type: q.osc ? 'customosc' : 'custom', sid: q.id, color: IND_COLORS[L.length % IND_COLORS.length] }); window.msInd.save(L); return; }
      if (t.dataset.scDel) { const q = SC.get(t.dataset.scDel); if (!q) return; const ok = window.msConfirm ? await msConfirm(`Delete "${q.name}"? Its code is removed from this device.`, { title: 'Delete this indicator', ok: 'Delete', danger: true }) : true; if (!ok) return; window.msInd.save(window.msInd.list().filter((x) => x.sid !== q.id)); SC.save(SC.list().filter((x) => x.id !== q.id)); indRender(); return; }
      if (t.dataset.scLang) { setLang(t.dataset.scLang); msg(''); return; }
      if (t.id === 'ms-sc-x') { $('ms-sc').close(); return; }
      if (t.id === 'ms-sc-ex') { const ta = $('ms-sc-code'); if (ta.value.trim() && window.msConfirm && !(await msConfirm('Replace what is written with the example?', { title: 'Load an example', ok: 'Replace' }))) return; ta.value = (window.MS_SCRIPT && MS_SCRIPT.EXAMPLES[ED.lang]) || ''; msg(''); return; }
      if (t.id === 'ms-sc-run') { check(); return; }
      if (t.id === 'ms-sc-save') { const r = check(); if (!r) return; const code = $('ms-sc-code').value, name = ($('ms-sc-name').value.trim() || r.name || 'My indicator').slice(0, 40), S = SC.list().slice(), id = ED.id || 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), rec = { id, name, lang: ED.lang, code, osc: !r.overlay, at: Date.now() }, k = S.findIndex((x) => x.id === id);
        if (k >= 0) S[k] = rec; else S.push(rec); if(!SC.save(S)){msg('The browser could not save this script. Your source is still in the editor.',true);return;} let L = window.msInd.list().map((x) => x.sid === id ? { ...x, type: rec.osc ? 'customosc' : 'custom' } : x); if (!L.some((x) => x.sid === id) && L.length < 10) L.push({ type: rec.osc ? 'customosc' : 'custom', sid: id, color: IND_COLORS[L.length % IND_COLORS.length] }); window.msInd.save(L); $('ms-sc').close(); } });
    document.addEventListener('input', (ev) => { if (ev.target && ev.target.id === 'ms-sc-code' && window.MS_SCRIPT && !ev.target.dataset.touched) { ev.target.dataset.touched = '1'; const g = MS_SCRIPT.guess(ev.target.value); if (ev.target.value.length > 40 && g !== ED.lang && !ED.id) setLang(g); } });
    document.addEventListener('keydown', (ev) => { const ta = ev.target; if (!ta || ta.id !== 'ms-sc-code' || ev.key !== 'Tab' || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return; ev.preventDefault(); const a0 = ta.selectionStart, b0 = ta.selectionEnd; ta.value = ta.value.slice(0, a0) + '    ' + ta.value.slice(b0); ta.selectionStart = ta.selectionEnd = a0 + 4; }); }
  document.addEventListener('click', (ev) => { const t = ev.target.closest && ev.target.closest('[data-ind-add],[data-ind-rm],#ms-ind-open,#ms-ind-x'); if (!t) return;
    if (t.id === 'ms-ind-open') { const d = document.getElementById('ms-ind'); indRender(); if (d && d.showModal) d.showModal(); return; }
    if (t.id === 'ms-ind-x') { document.getElementById('ms-ind').close(); return; }
    const L = window.msInd.list();
    if (t.dataset.indAdd) { if (L.length >= 10) return; const d = IND_DEF[t.dataset.indAdd]; L.push({ type: t.dataset.indAdd, color: IND_COLORS[L.length % IND_COLORS.length], ...d.p }); window.msInd.save(L); window.msTrack && msTrack('Indicator add', { type: t.dataset.indAdd }); }
    else if (t.dataset.indRm) { L.splice(+t.dataset.indRm, 1); window.msInd.save(L); } });
  document.addEventListener('change', (ev) => { const t = ev.target; if (!t || !t.dataset) return; const L = window.msInd.list();
    if (t.dataset.indCol != null) { L[+t.dataset.indCol].color = t.value; window.msInd.save(L); }
    else if (t.dataset.indP != null) { const v = +t.value; if (isFinite(v) && v > 0) { L[+t.dataset.indP][t.dataset.k] = ['step', 'max', 'mult', 'bb', 'kc'].includes(t.dataset.k) ? v : Math.min(500, Math.round(v)); window.msInd.save(L); } } });
  document.addEventListener('input', (ev) => { if (ev.target && ev.target.id === 'ms-ind-q') indRender(); });
  setTimeout(indRender, 0);
  // Meridian / ICT markup switch (7 Nov, owner): one or the other on every chart, never mixed
  async function ictStrip() { const el = document.getElementById('ms-ict-strip'); if (!el) return; if (G.mode !== 'ict') { el.hidden = true; return; }
    let T = []; try { T = await window.msData.json('ict/trades.json'); } catch (e) {}
    const live = (Array.isArray(T) ? T : []).filter((x) => x && (x.status === 'open' || x.status === 'pending') && !(x.grade && x.grade.letter === 'F')).slice(-4);
    el.hidden = false;
    el.innerHTML = `<b>ICT desk</b>` + (live.length ? live.map((x) => `<a href="#ict" class="ict-sg ${x.side === 'sell' ? 'dn' : 'up'}">${x.side === 'sell' ? '▼' : '▲'} ${String(x.short || x.market || '').toUpperCase()} ${x.side} · ${x.model || 'signal'}${x.grade ? ` · ${x.grade.letter}` : ''} · ${x.status}</a>`).join('') : '<span>No open signals right now.</span>') + `<span class="ict-k">Boxes: fair value gaps · purple: Asia range · teal: London range · orange: NY midnight open · grey: 50% of yesterday</span>`; }
  // 8 Nov (owner: "the more u click ict or meridian he just loads more"): one markup at a time, and Clean = candles only
  function setMode(m) { if (PUB) m = 'clean'; G.mode = m === 'ict' || m === 'clean' ? m : 'meridian'; if (G.mode !== 'clean') G.lastMk = G.mode; try { if (!PUB) localStorage.setItem('ms-mode', G.mode); } catch (e) {}
    document.documentElement.dataset.mk = G.mode;
    document.querySelectorAll('.mk-mode [data-mk]').forEach((b) => { if (b.tagName !== 'BUTTON') return; const on = b.dataset.mk === G.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    Object.values(panes).forEach((P) => { if (P.setMode && P.bars) P.setMode(G.mode); });
    try { councilLines(); councilMarkers(); } catch (e) {} ictStrip(); if (window.msSplitMarkup) window.msSplitMarkup(); window.msTrack && msTrack('Chart markup', { mode: G.mode }); }
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('.mk-mode button[data-mk]'); if (!b) return;
    if (PUB && b.dataset.mk !== 'clean') { if (window.msGate) msGate(true); window.msTrack && msTrack('Locked markup', { mode: b.dataset.mk }); return; }   // members only: the sign-in opens
    if (b.dataset.mk === 'clean' && G.mode === 'clean' && !b.closest('.mk-in-sty')) { setMode(G.lastMk || 'meridian'); return; }   // the toolbar's Clean is a toggle (19 Nov 2026)
    setMode(b.dataset.mk); });
  document.documentElement.dataset.mk = G.mode;
  setTimeout(() => { if (G.mode !== 'meridian') setMode(G.mode); else document.querySelectorAll('.mk-mode button[data-mk]').forEach((b) => { const on = b.dataset.mk === G.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }, 3200);
  setInterval(() => { if (G.mode === 'ict' && !document.hidden) ictStrip(); }, 120e3);
  // split layout (7 Nov, owner: "let people put 2 chart screens side by side" with TradingView-style sync settings)
  // left = one of the analysed timeframe charts; right = a free chart (any market, any timeframe), synced by the toggles
  // ---- Layout: 1 to 4 charts, each its own timeframe, moving together (18 Nov 2026, owner: "chart should have the same
  // chronotrades charts features all of them"). ChronosTrade's split: the panes of the chosen timeframes side by side; with Sync
  // on, scrolling or zooming the chart a person touches sets every other chart to the same TIME window (BT.syncRange through each
  // chart's own candles; a chart never echoes the one it was set from). Drawings show on every chart (assets/ms-draw.js).
  // Saved on this device (localStorage ms-lay4). Display only.
  const LAY_IDS = TFS.map((t) => t.id).filter((id) => panes[id]);
  function msLayNorm(v, ids) { const n = Math.min(4, Math.max(1, ((v && v.n) | 0) || 2)), out = [], want = Array.isArray(v && v.tfs) ? v.tfs : [];
    for (const t of want.concat(['4h', '1h', '15m', '5m'], ids)) if (ids.includes(t) && !out.includes(t)) out.push(t);
    return { n, tfs: out.slice(0, 4), sync: !(v && v.sync === false) }; }
  window.msLayNorm = msLayNorm;
  const LAY = { on: false, lead: null, leadAt: 0, exp: new Map(), busy: false, unsub: [] };
  Object.assign(LAY, msLayNorm((() => { try { return JSON.parse(localStorage.getItem('ms-lay4') || 'null'); } catch (e) { return null; } })(), LAY_IDS));
  const laySave = () => { try { localStorage.setItem('ms-lay4', JSON.stringify({ n: LAY.n, tfs: LAY.tfs, sync: LAY.sync })); } catch (e) {} };
  const layPanes = () => LAY.tfs.slice(0, LAY.n).map((id) => panes[id]).filter(Boolean);
  function layApply() { grid4.dataset.layN = String(LAY.n); Object.values(panes).forEach((P) => { const i = LAY.tfs.slice(0, LAY.n).indexOf(P.tf.id), pn = P.el.closest('.ms-pane');
      if (!pn) return; if (LAY.on && i >= 0) { pn.dataset.layI = String(i); pn.style.order = String(i); } else { delete pn.dataset.layI; pn.style.order = ''; } });
    layUI(); layWire(); setTimeout(() => { layPanes().forEach((P) => P.fit && P.fit()); if (LAY.sync) laySync(layPanes()[0]); }, 80);
    [1500, 4000].forEach((ms) => setTimeout(() => { if (LAY.on && LAY.sync && !(LAY.lead && performance.now() - LAY.leadAt < 1500)) laySync(layPanes()[0]); }, ms)); }   // the candles of a chart may arrive after the switch
  function layUI() { const box = document.getElementById('ms-lay-tfs'); if (!box) return;
    document.querySelectorAll('[data-layn]').forEach((b) => { b.classList.toggle('on', +b.dataset.layn === LAY.n); b.setAttribute('aria-pressed', String(+b.dataset.layn === LAY.n)); });
    box.innerHTML = LAY.tfs.slice(0, LAY.n).map((id, i) => `<label>Chart ${i + 1} <select data-lays="${i}">${LAY_IDS.map((t) => `<option value="${t}"${t === id ? ' selected' : ''}>${(TFS.find((x) => x.id === t) || {}).label || t}</option>`).join('')}</select></label>`).join('');
    const sy = document.getElementById('ms-lay-sync'); if (sy) sy.checked = LAY.sync; }
  const lvOf = (P) => ({ bars: P.bars || [], n: (P.bars || []).length, sec: P.tf.sec });
  function laySync(src) { if (!LAY.on || !LAY.sync || !src || !window.BT || LAY.busy) return; const r = src.chart.timeScale().getVisibleLogicalRange(); if (!r) return; LAY.busy = true;
    try { for (const P of layPanes()) { if (P === src || P.rp || !P.bars || !P.bars.length) continue; const r2 = layFit(P, window.BT.syncRange(lvOf(src), lvOf(P), r)); if (!r2) continue;
        LAY.exp.set(P, { from: r2.from, to: r2.to, at: performance.now() }); try { P.chart.timeScale().setVisibleLogicalRange(r2); } catch (e) {} } } finally { LAY.busy = false; } }
  // A chart draws at most its width ÷ its smallest candle spacing. The leader's window can hold far more of a lower timeframe's
  // candles than that (H4's five weeks = 10,000 M5 candles on a 620 px chart that draws 1,240): the chart library then keeps the
  // window's right edge, which lies in the future of the lower chart, and the chart was EMPTY (the default four-chart layout's
  // M5 chart, 20 Nov 2026). Such a window is cut to what the chart can draw, ending where its candles end.
  window.msLayFit = (r, n, cap) => { if (!r || !(cap > 0) || !(r.to - r.from > cap)) return r; const to = Math.min(r.to, n - 1 + Math.max(2, cap * 0.08)); return { from: to - cap, to }; };
  function layFit(P, r) { if (!r) return r; let cap = 0; try { const ts = P.chart.timeScale(), o = P.chart.options().timeScale || {}; cap = Math.floor(ts.width() / (o.minBarSpacing || 0.5)); } catch (e) {} return window.msLayFit(r, P.bars.length, cap); }
  function layWire() { LAY.unsub.forEach((f) => { try { f(); } catch (e) {} }); LAY.unsub = []; if (!LAY.on) return;
    for (const P of layPanes()) { const lead = () => { LAY.lead = P; LAY.leadAt = performance.now(); };
      const onR = (r) => { if (!LAY.sync || LAY.busy || !r) return; const ex = LAY.exp.get(P); if (window.BT && window.BT.syncEcho(ex, r, performance.now())) return;
        const lp = LAY.lead && performance.now() - LAY.leadAt < 1500 ? LAY.lead : layPanes()[0]; if (lp !== P) return; laySync(P); };
      const ts = P.chart.timeScale(); ts.subscribeVisibleLogicalRangeChange(onR); P.el.addEventListener('pointerdown', lead, true); P.el.addEventListener('wheel', lead, { capture: true, passive: true }); P.el.addEventListener('touchstart', lead, { capture: true, passive: true });
      LAY.unsub.push(() => ts.unsubscribeVisibleLogicalRangeChange(onR), () => P.el.removeEventListener('pointerdown', lead, true), () => P.el.removeEventListener('wheel', lead, true), () => P.el.removeEventListener('touchstart', lead, true)); } }
  // one chart's timeframe in the layout, from its own header (19 Nov 2026): the same swap the layout menu makes
  window.msLaySet = (i, t) => { if (!LAY_IDS.includes(t) || i < 0 || i >= LAY.n) return false; const j = LAY.tfs.indexOf(t); if (j >= 0) LAY.tfs[j] = LAY.tfs[i]; LAY.tfs[i] = t; laySave(); layApply(); return true; };
  window.msLayState = () => ({ on: LAY.on, n: LAY.n, tfs: LAY.tfs.slice(0, LAY.n) });
  window.msLayView = (on) => { LAY.on = on; const b = document.getElementById('ms-lay-btn'), pop = document.getElementById('ms-lay-pop'); if (!on && pop) { pop.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); } layApply(); };
  { const b = document.getElementById('ms-lay-btn'), pop = document.getElementById('ms-lay-pop');
    if (b && pop) { b.addEventListener('click', () => { const open = pop.hidden; pop.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (open) layUI(); });
      document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && e.target !== b) { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); } });
      pop.addEventListener('click', (e) => { const n = e.target.closest('[data-layn]'); if (n) { LAY.n = +n.dataset.layn; Object.assign(LAY, msLayNorm(LAY, LAY_IDS)); laySave(); layApply(); } });
      pop.addEventListener('change', (e) => { const s2 = e.target.closest('[data-lays]'); if (s2) { const i = +s2.dataset.lays, t = s2.value, j = LAY.tfs.indexOf(t); if (j >= 0) LAY.tfs[j] = LAY.tfs[i]; LAY.tfs[i] = t; laySave(); layApply(); }
        if (e.target.id === 'ms-lay-sync') { LAY.sync = e.target.checked; laySave(); if (LAY.sync) laySync(layPanes()[0]); } }); } }
  window.msLay = () => ({ on: LAY.on, n: LAY.n, tfs: LAY.tfs.slice(0, LAY.n), sync: LAY.sync, ranges: layPanes().map((P) => { const r = P.chart.timeScale().getVisibleLogicalRange(); return r && window.BT ? { tf: P.tf.id, from: window.BT.tfTimeAt(P.bars, P.bars.length, P.tf.sec, r.from), to: window.BT.tfTimeAt(P.bars, P.bars.length, P.tf.sec, r.to) } : null; }) });

  const SP = { on: false, ltf: '1h', rtf: '15m', sym: instKey, sync: { sym: true, tf: false, cross: true, time: true, range: true }, chart: null, series: null, bars: [], key: '', busy: false, unsub: [] };
  try { Object.assign(SP, JSON.parse(localStorage.getItem('ms-split') || '{}'), { on: false, chart: null, series: null, bars: [], key: '', busy: false, unsub: [] }); SP.sync = Object.assign({ sym: true, tf: false, cross: true, time: true, range: true }, SP.sync || {}); } catch (e) {}
  const spSave = () => { try { localStorage.setItem('ms-split', JSON.stringify({ ltf: SP.ltf, rtf: SP.rtf, sym: SP.sym, sync: SP.sync })); } catch (e) {} };
  // one chart on any timeframe (19 Nov 2026): the view 'one' shows the free chart alone, full width, on SP.one
  try { const o = localStorage.getItem('ms-one-tf'); if (o) SP.one = o; } catch (e) {} if (!SP.one) SP.one = '1w';
  const spSym = () => (SP.solo || SP.sync.sym ? instKey : SP.sym), spTf = () => (SP.solo ? SP.one : SP.sync.tf ? SP.ltf : SP.rtf);
  // same market and a different timeframe: the right side is a full analysed chart (Meridian / ICT markups, indicators, tools)
  const spPane = () => (!SP.solo && spSym() === instKey && spTf() !== SP.ltf && panes[spTf()] ? panes[spTf()] : null);
  // seconds charts (18 Nov 2026, as ChronosTrade): 15 s and 30 s candles on Split's right chart, from the OANDA candle proxy only
  // (an exchange market has none; the chart then says so). The six analysed panes keep their timeframes.
  const XTF = (id, label, role, sec, binance = null, kraken = null) => ({ id, label, role, sec, binance, kraken, poll: Math.min(15e3, Math.max(3e3, sec * 1e3)) });
  // how often a free chart (one chart, Split's right side, markets side by side) reads its newest candles (19 Nov 2026, owner: "the
  // charts in low tf are too slow"): a low timeframe every 1.5-3 s; the page's own market also moves with every live tick (msTickSubs)
  const freePoll = (T) => (!T ? 15e3 : T.sec <= 60 ? 1000 : T.sec <= 900 ? 2000 : T.sec <= 3600 ? 5000 : 15e3);
  // over the weekend a market that is shut has no new candle: its free charts are read once a minute, not every second or two
  // (four one-minute charts made about 250 requests a minute for candles that cannot change, 20 Nov 2026). Crypto never shuts.
  const SHUT_POLL = 60e3;
  const shutNow = (I, d = new Date()) => { if (!I || I.group === 'Crypto') return false; const wd = d.getUTCDay(), h = d.getUTCHours(); return wd === 6 || (wd === 0 && h < 22) || (wd === 5 && h >= 21); };
  window.msShutNow = shutNow;
  window.msTickSubs = window.msTickSubs || [];
  // fold live ticks into a free chart's last candle (bars carry TZ and the offset; buckets in UTC up to a day)
  const tickInto = (bars, series, sec, off, Q, raw) => { if (!bars.length || !(sec > 0) || sec > 86400) return false; let ch = false;
    for (const k of Q) { const px = k.px + off, bt = Math.floor(k.t / sec) * sec + TZ, L = bars[bars.length - 1]; let x;
      if (bt === L.time) { x = { time: bt, open: L.open, high: Math.max(L.high, px), low: Math.min(L.low, px), close: px }; if (L.volume != null) x.volume = L.volume; }   // the candle keeps its volume (the volume profile reads it)
      else if (bt > L.time) x = { time: bt, open: px, high: px, low: px, close: px }; else continue;
      if (bt === L.time) bars[bars.length - 1] = x; else bars.push(x); ch = true; try { series.update(x); } catch (e) {}
      if (raw) { const w = { time: bt - TZ, open: x.open - off, high: x.high - off, low: x.low - off, close: x.close - off, volume: 0 }, R = raw[raw.length - 1]; if (R && R.time === w.time) { w.volume = R.volume; raw[raw.length - 1] = w; } else if (!R || w.time > R.time) raw.push(w); } }
    return ch; };
  const SEC_TFS = [XTF('1s', 'S1', 'Seconds', 1), XTF('5s', 'S5', 'Seconds', 5), XTF('10s', 'S10', 'Seconds', 10), XTF('15s', 'S15', 'Seconds', 15), XTF('30s', 'S30', 'Seconds', 30)];
  // 19 Nov 2026 (owner: "any timeframe starting from seconds … grouped in seconds, minutes, hours, days, week, month, year"):
  // the timeframes no analysed pane has; they open on the free chart (one chart, or Split's right side). A year is built from months.
  const EXTRA_TFS = [XTF('2m', 'M2', 'Minutes', 120), XTF('10m', 'M10', 'Minutes', 600), XTF('30m', 'M30', 'Minutes', 1800, '30m', 30), XTF('2h', 'H2', 'Hours', 7200, '2h'),
    XTF('3h', 'H3', 'Hours', 10800), XTF('6h', 'H6', 'Hours', 21600, '6h'), XTF('8h', 'H8', 'Hours', 28800, '8h'), XTF('12h', 'H12', 'Hours', 43200, '12h'),
    XTF('1w', 'W1', 'Week', 604800, '1w', 10080), XTF('1M', 'MN', 'Month', 2678400, '1M'), XTF('1Y', 'Y1', 'Year', 31536000)];
  const SPTFS = SEC_TFS.concat(TFS, EXTRA_TFS);
  // the menu's groups, in order (each id once); a timeframe with an analysed pane opens that pane
  const TF_GROUPS = [['Seconds', ['1s', '5s', '10s', '15s', '30s']], ['Minutes', ['1m', '2m', '5m', '10m', '15m', '30m']], ['Hours', ['1h', '2h', '3h', '4h', '6h', '8h', '12h']], ['Days', ['1d']], ['Week', ['1w']], ['Month', ['1M']], ['Year', ['1Y']]];
  window.msTfGroups = () => TF_GROUPS.map(([g, ids]) => [g, ids.map((id) => { const t = SPTFS.find((x) => x.id === id); return { id, label: t ? t.label : id, analysed: !!panes[id] }; })]);
  window.msSwapInfo = () => ({ base: MD.base, on: MD.on, tfs: ACTIVE.map((t) => t.id), n: BARS, md: (k) => (INSTRUMENTS[k] ? INSTRUMENTS[k].md : null), cur: instKey, pub: PUB });   // for the market switch
  window.msMarkets = () => Object.entries(INSTRUMENTS).map(([k, I]) => ({ k, label: I.label, name: I.name, group: I.group, dec: I.dec, on: k === instKey }));   // the wheel bar's list
  // a year's candles from monthly ones (UTC calendar years)
  const yearOf = (bars) => { const out = []; bars.forEach((b) => { const y = new Date(b.time * 1e3).getUTCFullYear(), t = Date.UTC(y, 0, 1) / 1e3, l = out[out.length - 1];
    if (l && l.time === t) { l.high = Math.max(l.high, +b.high); l.low = Math.min(l.low, +b.low); l.close = +b.close; l.volume = (l.volume || 0) + (+b.volume || 0); }
    else out.push({ time: t, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: +b.volume || 0 }); }); return out; };
  window.msYearOf = yearOf;
  // one second: OANDA stores nothing finer than 5 s, so a 1 s chart starts from 5 s candles and builds 1 s candles from live ticks
  async function spFetch(tf, I, n) { if (tf && tf.id === '1s') { const r = await fetchBars(SPTFS.find((t) => t.id === '5s'), I, n); return r && r.bars ? { src: 'live 1 s, 5 s history', bars: r.bars } : r; }
    if (tf && tf.id === '1Y') { const r = await fetchBars(SPTFS.find((t) => t.id === '1M'), I, Math.min(600, n * 12 + 12)); return r && r.bars ? { src: r.src, bars: yearOf(r.bars).slice(-n) } : r; } return fetchBars(tf || TFS[2], I, n); }
  function spInit() {
    const lt = document.getElementById('ms-sp-ltf'), rt = document.getElementById('ms-sp-rtf'), sy = document.getElementById('ms-sp-sym'); if (!lt || lt.options.length) return;
    const opts = TFS.map((t) => `<option value="${t.id}">${t.label}</option>`).join(''); lt.innerHTML = opts; rt.innerHTML = TF_GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.map((id) => { const t = SPTFS.find((x) => x.id === id); return t ? `<option value="${t.id}">${t.label}</option>` : ''; }).join('')}</optgroup>`).join('');
    const groups = {}; Object.entries(INSTRUMENTS).forEach(([k, v]) => { (groups[v.group] = groups[v.group] || []).push(`<option value="${k}">${v.label}</option>`); });
    sy.innerHTML = Object.entries(groups).map(([g, o]) => `<optgroup label="${g}">${o.join('')}</optgroup>`).join('');
    lt.addEventListener('change', () => { SP.ltf = lt.value; spSave(); spApply(); });
    rt.addEventListener('change', () => { SP.rtf = rt.value; spSave(); spApply(); });
    sy.addEventListener('change', () => { SP.sym = sy.value; spSave(); spApply(); });
    document.querySelectorAll('[data-sync]').forEach((c) => { c.checked = !!SP.sync[c.dataset.sync]; c.addEventListener('change', () => { SP.sync[c.dataset.sync] = c.checked; spSave(); spApply(); }); });
    document.addEventListener('click', (ev) => { const d = document.querySelector('.sp-sync[open]'); if (d && !d.contains(ev.target)) d.open = false; });
  }
  function spControls() { const lt = document.getElementById('ms-sp-ltf'), rt = document.getElementById('ms-sp-rtf'), sy = document.getElementById('ms-sp-sym');
    lt.value = SP.ltf; rt.value = spTf(); rt.disabled = SP.sync.tf; sy.value = spSym(); sy.disabled = SP.sync.sym; }
  function spTheme() { if (!SP.chart) return; const t = THEMES[G.theme] || THEMES.dark;
    SP.chart.applyOptions(tvLook(t, G.theme)); cusLook(SP.chart); if (hexOk(CUS.bg)) SP.chart.applyOptions({ layout: { background: { type: 'solid', color: CUS.bg }, textColor: lumOf(CUS.bg) > 0.35 ? '#3b4252' : '#a7b0c2' } });
    if (SP.series) SP.series.applyOptions(candleCols()); if (SP.ov) SP.ov.set(SP.ov.items); if (SP.ly) SP.ly.setVol(); }   // repaint the markups (and volume) in the new theme's colours
  window.msSplitTheme = spTheme; window.msSplitMarkup = () => { try { if (SP.on && !spPane()) spMarkup(); } catch (e) {} };
  window.msSplitLayers = () => { try { if (SP.on && !spPane() && SP.ly) SP.ly.setAll(); } catch (e) {} };
  // council trade lines / markers (councilLines, councilMarkers) reach the free chart while it shows the page's market
  window.msSplitCT = (ids) => (SP.on && SP.series && !spPane() && spSym() === instKey && ids.includes(spTf()) ? [[spTf(), SP]] : []);
  function spChart() { if (SP.chart) return; const el = document.getElementById('ms-sp-c'); if (!el) return;
    SP.chart = LW.createChart(el, { autoSize: true, layout: { fontSize: 11, fontFamily: 'Inter, -apple-system, "Segoe UI", Roboto, sans-serif' }, grid: { vertLines: { visible: false }, horzLines: { visible: false } }, crosshair: { mode: LW.CrosshairMode.Normal }, timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 6 },
      localization: { priceFormatter: (p) => fmtI(p, INSTRUMENTS[spSym()] || INST) } });   // thousands separators, like the left chart
    SP.series = SP.chart.addCandlestickSeries({ ...candleCols(), priceLineStyle: LW.LineStyle.Dotted });
    if (window.msCharts) window.msCharts.add({ id: 'split', el, chart: SP.chart, series: SP.series, bars: () => SP.bars || [], sec: () => (SPTFS.find((t) => t.id === spTf()) || TFS[2]).sec, market: () => spSym(), TZ, dec: () => (INSTRUMENTS[spSym()] || INST).dec ?? 2, fmt: (v) => fmtI(v, INSTRUMENTS[spSym()] || INST), visible: () => SP.on && !spPane() && !!el.offsetParent });   // the drawing tools (assets/ms-draw.js)
    // volume, session shading, EMAs and VWAP from Settings → Chart layers, as on the panes
    SP.ly = chartLayers(SP.chart, () => { const k = spSym(); return { tf: SPTFS.find((t) => t.id === spTf()) || TFS[2], raw: SP.raw, bars: SP.bars, off: k === instKey ? G.offset || 0 : 0, crypto: (INSTRUMENTS[k] || INST).group === 'Crypto' }; });
    spTheme();
    SP.lg = window.msFreeLegend({ el, chart: SP.chart, bars: () => SP.bars || [], fmt: (v) => fmtI(v, INSTRUMENTS[spSym()] || INST), sec: () => (SPTFS.find((t) => t.id === spTf()) || TFS[2]).sec, TZ, ind: () => SP.ind && SP.ind.leg });
  }
  // markups on the free chart (another market, or the left chart's own timeframe): the same Meridian / ICT drawing as the panes
  // (merItems / fvgItems + ictSess) with the price lines they use; the page's plan and higher-timeframe origins only for its own market
  SP.ind = []; SP.ov = null; SP.pl = []; SP.d = null; SP.dk = ''; SP.kl = []; SP.raw = []; SP._ct = []; SP.ctKey = '';
  // council trades: drop the lines / markers of the previous market or timeframe, then let councilLines / councilMarkers redraw
  function spCT() { const ck = SP.key; if (SP.ctKey !== ck) { SP.ctKey = ck; SP._ct.forEach((l) => { try { SP.series.removePriceLine(l); } catch (e) {} }); SP._ct = []; SP._ctSig = null; SP._mkSig = null; try { SP.series.setMarkers([]); } catch (e) {} }
    try { councilLines(); councilMarkers(); } catch (e) {} }
  // key levels on the free chart, from its own market's daily candles; like the panes: intraday only, in both markup modes
  function spKL() { if (!SP.series) return; SP.kl.forEach((l) => { try { SP.series.removePriceLine(l); } catch (e) {} }); SP.kl = [];
    const k = spSym(), own = k === instKey; if (!SP.on || spPane() || spTf() === '1d' || !SP.bars.length) return;
    SP.kl = klLines(SP.series, klList(own ? panes['1d'] && panes['1d'].raw : SP.dk === k ? SP.d : null), own ? G.offset || 0 : 0); }
  window.msSplitKL = () => { try { spKL(); } catch (e) {} };
  function spMarkup() { if (!SP.chart || !SP.series) return; SP.ind.forEach((s2) => { try { SP.chart.removeSeries(s2); } catch (e) {} }); SP.ind = [];
    SP.pl.forEach((l) => { try { SP.series.removePriceLine(l); } catch (e) {} }); SP.pl = [];
    if (!SP.ov) { SP.ov = new Overlay(); try { SP.series.attachPrimitive(SP.ov); } catch (e) {} }
    const B = SP.bars, k = spSym(), own = k === instKey, I = INSTRUMENTS[k] || INST, tf = SPTFS.find((t) => t.id === spTf()) || TFS[2], items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] };
    const PL = (price, title, color, dash, vis = true) => SP.pl.push(SP.series.createPriceLine({ price, color, lineWidth: 1, lineStyle: dash === 2 ? LW.LineStyle.Dotted : dash ? LW.LineStyle.Dashed : LW.LineStyle.Solid, axisLabelVisible: true, title: plT(title, SP.chart.chartElement().clientWidth), lineVisible: vis }));
    if (B && B.length > 40) try {
      if (G.mode === 'ict') { fvgItems(B, items); ictSess(B, B.map((b) => ({ time: b.time - TZ })), tf, items, PL, own ? panes['1d'] && panes['1d'].raw : SP.d, own ? G.offset || 0 : 0); }
      else { const kc = msClosedN(B, tf.sec, Date.now() / 1000, TZ), A = msAnalyze(kc < B.length ? B.slice(0, kc) : B, PIVOT), S = A.last ? msNextSetup(B, A) : null; merItems(B, A, S, tf, items, (v) => fmtI(v, I), own);
        if (S && G.show.next !== false) PL(S.invalid, 'Invalidation', '#787b86', true, G.show.detail);
        const pl = G.plan; if (own && G.show.plan && pl && tf.id !== '4h') { PL(pl.entry, 'Entry', '#2962ff', false, G.show.detail); PL(pl.stop, 'Stop', '#f23645', false, G.show.detail); PL(pl.t1, 'T1', '#089981', true, G.show.detail); if (tf.id !== '1m') PL(pl.t2, 'T2', '#089981', 2, G.show.detail); }
        // the gold M5 replica boxes, as on the M5 pane (they come from the page's own M5 / M15 / H1 panes)
        if (own && tf.id === '5m') { const keep = P5pv; try { replicaItems(items, B); } catch (e) {} P5pv = keep; } }
    } catch (e) { /* not enough swings yet */ }
    SP.ov.set(items); indDraw(SP.chart, B, SP.ind); spKL(); if (SP.ly) SP.ly.setAll(); spCT(); if (SP.lg) SP.lg.refresh(); }
  async function spLoad() {
    if (!SP.on) return; spControls(); grid4.dataset.splitR = spPane() ? spTf() : ''; if (spPane()) { setTimeout(() => { const R = spPane(); if (R) R.fit(); if (SP.sync.range || SP.sync.time) spFromLeft(); }, 60); return; } spChart(); const k = spSym(), tf = spTf(), I = INSTRUMENTS[k], key = `${k}|${tf}`; if (!I || !SP.series) return;
    const T = SPTFS.find((t) => t.id === tf); document.getElementById('ms-sp-t').textContent = `${I.label} · ${T ? T.label : tf}`;
    { const b = document.querySelector('.ms-splitc .ph-tf'); if (b) { b.textContent = T ? T.label : tf; b.setAttribute('aria-label', `Timeframe ${b.textContent}: choose another`); } }
    { const b = document.querySelector('.ms-splitc .ph-mk'); if (b) { b.textContent = I.label; b.setAttribute('aria-label', `Market ${I.label}: choose another`); } }
    try { SP.chart.timeScale().applyOptions({ secondsVisible: !!T && T.sec < 60 }); } catch (e) {}
    if (SP.key !== key) { SP.key = key; SP.series.setData([]); SP.bars = []; SP.raw = []; spMarkup(); }   // no old market's markups on an empty chart
    // another market: its own daily bars (three weeks), for the key levels and the ICT 50%-of-yesterday line
    if (k !== instKey && SP.dk !== k) { SP.dk = k; SP.d = null; fetchBars(TFS.find((t) => t.id === '1d') || TFS[0], I, 20).then((r) => { if (SP.dk === k && r && r.bars) { SP.d = r.bars; if (SP.bars.length) { if (G.mode === 'ict') spMarkup(); else spKL(); } } }).catch(() => {}); }
    try { const r = await spFetch(SPTFS.find((t) => t.id === tf), I, 500); if (SP.key !== key || !r || !r.bars || !r.bars.length) return;
      const off = k === instKey ? G.offset || 0 : 0;   // same market: the left chart's price offset, so the plan lines sit on the candles
      SP.raw = r.bars.map((b) => ({ time: b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: +b.volume || 0 }));   // feed candles, for volume and VWAP
      SP.bars = SP.raw.map((b) => ({ time: b.time + TZ, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off, volume: b.volume }));   // the volume too: the volume profile and the anchored VWAP read these candles (20 Nov 2026)
      SP.series.applyOptions({ priceFormat: { type: 'price', precision: I.dec ?? 2, minMove: Math.pow(10, -(I.dec ?? 2)) } });
      SP.series.setData(SP.bars); document.getElementById('ms-sp-src').textContent = r.src || ''; spMarkup();
      if (!SP.solo && (SP.sync.range || SP.sync.time)) spFromLeft(); else tvView(SP.chart, SP.bars.length);   // readable candles on every timeframe, seconds too (24 Nov 2026)
    } catch (e) { document.getElementById('ms-sp-src').textContent = 'no data'; }
  }
  const leftP = () => panes[SP.ltf];
  const rightC = () => { const R = spPane(); return R ? { chart: R.chart, series: R.series, bars: R.bars, pane: true } : SP.chart ? { chart: SP.chart, series: SP.series, bars: SP.bars } : null; };
  function spFromLeft() { const L = leftP(), RC = rightC(); if (SP.solo || !L || !RC || SP.busy) return; const vr = L.chart.timeScale().getVisibleRange(); if (!vr) return; SP.busy = true;
    try { if (SP.sync.range) RC.chart.timeScale().setVisibleRange(vr);
      else if (SP.sync.time) { const ts = RC.chart.timeScale(), cur = ts.getVisibleRange(); if (cur) { const w = cur.to - cur.from; ts.setVisibleRange({ from: vr.to - w, to: vr.to }); } } } catch (e) {} finally { setTimeout(() => { SP.busy = false; }, 0); } }
  function spToLeft() { const L = leftP(), RC = rightC(); if (SP.solo || !L || !RC || SP.busy) return; const vr = RC.chart.timeScale().getVisibleRange(); if (!vr) return; SP.busy = true;
    try { if (SP.sync.range) L.chart.timeScale().setVisibleRange(vr);
      else if (SP.sync.time) { const ts = L.chart.timeScale(), cur = ts.getVisibleRange(); if (cur) ts.setVisibleRange({ from: vr.to - (cur.to - cur.from), to: vr.to }); } } catch (e) {} finally { setTimeout(() => { SP.busy = false; }, 0); } }
  const barAtT = (B, t) => { let lo = 0, hi = B.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (B[m].time <= t) { r = B[m]; lo = m + 1; } else hi = m - 1; } return r; };
  function spWire() { SP.unsub.forEach((f) => { try { f(); } catch (e) {} }); SP.unsub = []; const L = leftP(), RC = rightC(); if (SP.solo || !L || !RC) return;
    const onL = () => { if (SP.on && (SP.sync.range || SP.sync.time)) spFromLeft(); }, onR = () => { if (SP.on && (SP.sync.range || SP.sync.time)) spToLeft(); };
    L.chart.timeScale().subscribeVisibleTimeRangeChange(onL); RC.chart.timeScale().subscribeVisibleTimeRangeChange(onR);
    if (RC.pane) { SP.unsub.push(() => L.chart.timeScale().unsubscribeVisibleTimeRangeChange(onL), () => RC.chart.timeScale().unsubscribeVisibleTimeRangeChange(onR)); return; }   // two analysed panes already share the crosshair
    const cxL = (pr) => { if (!SP.on || !SP.sync.cross || SP.cx) return; SP.cx = 1; try { const b = pr && pr.time != null ? barAtT(SP.bars, pr.time) : null; if (b) SP.chart.setCrosshairPosition(b.close, b.time, SP.series); else SP.chart.clearCrosshairPosition(); } catch (e) {} SP.cx = 0; };
    const cxR = (pr) => { if (!SP.on || !SP.sync.cross || SP.cx) return; SP.cx = 1; try { const b = pr && pr.time != null && L.bars ? barAtT(L.bars, pr.time) : null; if (b) L.chart.setCrosshairPosition(b.close, b.time, L.series); else L.chart.clearCrosshairPosition(); } catch (e) {} SP.cx = 0; };
    L.chart.subscribeCrosshairMove(cxL); SP.chart.subscribeCrosshairMove(cxR);
    SP.unsub.push(() => L.chart.timeScale().unsubscribeVisibleTimeRangeChange(onL), () => SP.chart.timeScale().unsubscribeVisibleTimeRangeChange(onR), () => L.chart.unsubscribeCrosshairMove(cxL), () => SP.chart.unsubscribeCrosshairMove(cxR)); }
  // which chart is Split's right one (the free chart, or an analysed pane of the same market): its header chooses the right side
  const spMarkRight = () => { root.querySelectorAll('.ms-grid4 > .ms-pane.sp-right').forEach((x) => x.classList.remove('sp-right')); if (!SP.on || SP.solo) return;
    const R = spPane() ? root.querySelector(`.ms-grid4 > .ms-pane[data-tf="${spTf()}"]:not(.ms-splitc)`) : root.querySelector('.ms-grid4 > .ms-splitc'); if (R) R.classList.add('sp-right');
    const I = INSTRUMENTS[spSym()]; if (R && I) { const m = R.querySelector('.ph-mk'); if (m) { m.textContent = I.label; m.setAttribute('aria-label', `Market ${I.label}: choose another`); } } };
  function spApply() { grid4.dataset.splitL = SP.ltf; grid4.dataset.splitR = SP.on && spPane() ? spTf() : ''; spMarkRight(); if (!SP.on) return; if (!spPane()) spChart(); spControls(); spWire(); spLoad(); }
  // Sync sits in the charts toolbar beside Split (19 Nov 2026, owner: "everything in the same bar row"); the Split bar's own row
  // (left timeframe, right market, right timeframe) is gone: each chart's header chooses those
  { const sx = document.querySelector('#ms-sp-bar .sp-sync'), seg = document.querySelector('#v-charts .sec-h > .seg[aria-label="Chart view"]'); if (sx && seg) { sx.hidden = true; seg.after(sx); } }
  window.msSplitView = (on, solo) => { SP.on = on; SP.solo = !!(on && solo); const bar = document.getElementById('ms-sp-bar'); if (bar) bar.hidden = !on || SP.solo;
    { const sx = document.querySelector('#v-charts .sec-h > .sp-sync'); if (sx) sx.hidden = !on || SP.solo; } if (on) { spInit(); spApply(); } };
  // pick the one-chart timeframe: an analysed timeframe opens its own pane (markups, setups), any other the free chart alone
  // ─── Markets side by side (19 Nov 2026, owner: "they should be able to see different pairs at the same time, different charts"):
  // the view 'multi' = 2 to 4 charts, each its own market and timeframe (any of SPTFS), candles and volume, live, each with the
  // drawing tools (window.msCharts). The Meridian / ICT markup is on the analysed panes of the page's own market only.
  const MM = { n: 3, cells: [{ k: 'xau', tf: '1h' }, { k: 'eurusd', tf: '1h' }, { k: 'gbpusd', tf: '1h' }, { k: 'nas100', tf: '1h' }], on: false, built: false, ch: [] };
  try { const j = JSON.parse(localStorage.getItem('ms-multi') || 'null'); if (j && Array.isArray(j.cells)) { MM.n = [2, 3, 4].includes(+j.n) ? +j.n : 3; j.cells.slice(0, 4).forEach((c, i) => { if (c && INSTRUMENTS[c.k] && SPTFS.some((t) => t.id === c.tf)) MM.cells[i] = { k: c.k, tf: c.tf }; }); } } catch (e) {}
  const mmSave = () => { try { localStorage.setItem('ms-multi', JSON.stringify({ n: MM.n, cells: MM.cells })); } catch (e) {} };
  const mmOpts = (sel) => { const g = {}; Object.entries(INSTRUMENTS).forEach(([k, v]) => { (g[v.group] = g[v.group] || []).push(`<option value="${k}"${k === sel ? ' selected' : ''}>${v.label}</option>`); }); return Object.entries(g).map(([n, o]) => `<optgroup label="${n}">${o.join('')}</optgroup>`).join(''); };
  const mmTfOpts = (sel) => TF_GROUPS.map(([g, ids]) => `<optgroup label="${g}">${ids.map((id) => { const t = SPTFS.find((x) => x.id === id); return t ? `<option value="${id}"${id === sel ? ' selected' : ''}>${t.label}</option>` : ''; }).join('')}</optgroup>`).join('');
  function mmBuild() { if (MM.built) return; const host = document.createElement('div'); host.className = 'mm'; host.id = 'ms-mm'; host.hidden = true;
    host.innerHTML = `<div class="mm-bar"><span class="mm-l">Charts</span><div class="mm-n" role="group" aria-label="How many charts">${[2, 3, 4].map((n) => `<button type="button" data-mmn="${n}">${n}</button>`).join('')}</div><span class="mm-note">Candles live on every chart; the Meridian / ICT markup is on the page's own market (one chart views).</span><button type="button" class="mm-back" data-mmback>One market</button></div><div class="mm-g"></div>`;
    grid4.after(host); MM.host = host; MM.grid = host.querySelector('.mm-g');
    host.querySelector('[data-mmback]').addEventListener('click', () => setView(MM_PREV && MM_PREV !== 'multi' ? MM_PREV : 'all'));
    host.querySelector('.mm-n').addEventListener('click', (e) => { const b = e.target.closest('[data-mmn]'); if (!b) return; MM.n = +b.dataset.mmn; mmSave(); mmLay(); });
    for (let i = 0; i < 4; i++) { const cell = document.createElement('div'); cell.className = 'mm-c'; cell.dataset.i = i;
      cell.innerHTML = `<div class="mm-h"><select class="mm-k" aria-label="Market of chart ${i + 1}"></select><select class="mm-tf" aria-label="Timeframe of chart ${i + 1}"></select><b class="mm-px"></b><span class="mm-ch"></span><span class="mm-src"></span></div><div class="mm-chart"></div>`;
      MM.grid.appendChild(cell); const el = cell.querySelector('.mm-chart');
      const chart = LW.createChart(el, { autoSize: true, layout: { fontSize: 11, fontFamily: 'Inter, -apple-system, "Segoe UI", Roboto, sans-serif' }, grid: { vertLines: { visible: false }, horzLines: { visible: false } }, crosshair: { mode: LW.CrosshairMode.Normal }, timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 6 }, rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.18 } }, localization: { priceFormatter: (v) => fmtI(v, INSTRUMENTS[MM.cells[i].k] || INST) } });
      const series = chart.addCandlestickSeries({ ...candleCols(), priceLineStyle: LW.LineStyle.Dotted });
      const vol = chart.addHistogramSeries({ priceScaleId: 'mmv', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }); chart.priceScale('mmv').applyOptions({ scaleMargins: { top: 0.86, bottom: 0 }, visible: false });
      const C = { i, cell, el, chart, series, vol, bars: [], key: '', at: 0 }; MM.ch.push(C);
      C.lg = window.msFreeLegend({ el, chart, bars: () => C.bars, fmt: (v) => fmtI(v, INSTRUMENTS[MM.cells[i].k] || INST), sec: () => (SPTFS.find((t) => t.id === MM.cells[i].tf) || TFS[2]).sec, TZ });
      cell.querySelector('.mm-k').addEventListener('change', (e) => { MM.cells[i].k = e.target.value; mmSave(); mmLoad(C); });
      cell.querySelector('.mm-tf').addEventListener('change', (e) => { MM.cells[i].tf = e.target.value; mmSave(); mmLoad(C); });
      if (window.msCharts) window.msCharts.add({ id: 'mm' + i, el, chart, series, bars: () => C.bars, sec: () => (SPTFS.find((t) => t.id === MM.cells[i].tf) || TFS[2]).sec, market: () => MM.cells[i].k, TZ, dec: () => (INSTRUMENTS[MM.cells[i].k] || INST).dec ?? 2, fmt: (v) => fmtI(v, INSTRUMENTS[MM.cells[i].k] || INST), visible: () => MM.on && i < MM.n && !!el.offsetParent }); }
    MM.built = true; mmTheme(); }
  function mmTheme() { if (!MM.built) return; const t = THEMES[G.theme] || THEMES.dark; MM.ch.forEach((C) => { C.chart.applyOptions(tvLook(t, G.theme)); cusLook(C.chart); C.series.applyOptions(candleCols()); }); }
  { const f0 = window.msSplitTheme; window.msSplitTheme = () => { try { if (f0) f0(); } finally { mmTheme(); } }; }
  function mmLay() { if (!MM.built) return; MM.host.dataset.n = MM.n; MM.host.querySelectorAll('[data-mmn]').forEach((b) => { const on = +b.dataset.mmn === MM.n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    MM.ch.forEach((C) => { C.cell.hidden = C.i >= MM.n; if (C.i < MM.n) { const c = MM.cells[C.i]; C.cell.querySelector('.mm-k').innerHTML = mmOpts(c.k); C.cell.querySelector('.mm-tf').innerHTML = mmTfOpts(c.tf); if (C.key !== c.k + '|' + c.tf) mmLoad(C); } }); }
  async function mmLoad(C) { const c = MM.cells[C.i], I = INSTRUMENTS[c.k], T = SPTFS.find((t) => t.id === c.tf), key = c.k + '|' + c.tf; if (!I || !T) return; C.key = key; C.bars = []; C.series.setData([]); C.vol.setData([]); C.cell.querySelector('.mm-src').textContent = 'loading…';
    C.series.applyOptions({ priceFormat: { type: 'price', precision: I.dec ?? 2, minMove: Math.pow(10, -(I.dec ?? 2)) } }); C.chart.timeScale().applyOptions({ secondsVisible: T.sec < 60 });
    try { const r = await spFetch(T, I, 500); if (C.key !== key) return; if (!r || !r.bars || !r.bars.length) { C.cell.querySelector('.mm-src').textContent = 'no data for this timeframe'; return; }
      mmSet(C, r.bars, true); C.cell.querySelector('.mm-src').textContent = r.src || ''; requestAnimationFrame(() => tvView(C.chart, C.bars.length)); } catch (e) { if (C.key === key) C.cell.querySelector('.mm-src').textContent = 'no data'; } }
  function mmSet(C, raw, all) { const bars = raw.map((b) => ({ time: b.time + TZ, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: +b.volume || 0 })); const vols = raw.map((b, i) => ({ time: b.time + TZ, value: +b.volume || 0, color: window.msChartLight && window.msChartLight() ? (+b.close >= +b.open ? 'rgba(19,23,34,.12)' : 'rgba(19,23,34,.28)') : +b.close >= +b.open ? 'rgba(8,153,129,.35)' : 'rgba(242,54,69,.35)' }));   // 27 Nov 2026: the panes' volume colours (grey on a paper chart)
    if (all) { C.bars = bars; C.series.setData(bars); C.vol.setData(vols); if (C.lg) C.lg.refresh(); }
    else bars.forEach((x, j) => { const L = C.bars[C.bars.length - 1]; if (L && x.time < L.time) return; if (L && x.time === L.time) C.bars[C.bars.length - 1] = x; else C.bars.push(x); try { C.series.update(x); C.vol.update(vols[j]); } catch (e) {} });
    const L = C.bars[C.bars.length - 1], I = INSTRUMENTS[MM.cells[C.i].k], q = MDQ.q[MM.cells[C.i].k]; if (L) { C.cell.querySelector('.mm-px').textContent = fmtI(L.close, I); const ch = q && isFinite(q.ch) ? q.ch : null, e2 = C.cell.querySelector('.mm-ch'); e2.textContent = ch == null ? '' : `${ch >= 0 ? '+' : '−'}${Math.abs(ch).toFixed(2)}%`; e2.className = 'mm-ch ' + (ch > 0 ? 'up' : ch < 0 ? 'dn' : ''); } }
  window.msMultiView = (on) => { MM.on = on; if (on) { mmBuild(); MM.host.hidden = false; mmLay(); } else if (MM.built) MM.host.hidden = true; };
  window.msMulti = () => ({ on: MM.on, n: MM.n, cells: MM.cells.slice(0, MM.n).map((c, i) => ({ ...c, bars: MM.ch[i] ? MM.ch[i].bars.length : 0 })) });
  setInterval(async () => { if (!MM.on || document.hidden) return; const now = Date.now();
    for (const C of MM.ch.slice(0, MM.n)) { const c = MM.cells[C.i], T = SPTFS.find((t) => t.id === c.tf), I = INSTRUMENTS[c.k]; if (I && shutNow(I) && now - C.at < SHUT_POLL) continue; if (!T || !I || !C.bars.length || now - C.at < (tickLive(c.k) ? (T.id === '1s' ? Infinity : 15e3) : freePoll(T)) - 300) continue; C.at = now; const key = C.key;
      spFetch(T, I, 3).then((r) => { if (C.key === key && r && r.bars) mmSet(C, r.bars, false); }).catch(() => {}); } }, 1e3);
  window.msOneTf = (t) => { if (!SPTFS.some((x) => x.id === t)) return false; if (panes[t]) { setView(t); return true; } SP.one = t; try { localStorage.setItem('ms-one-tf', t); } catch (e) {}
    if (grid4.dataset.view === 'one') window.msSplitView(true, true); else setView('one'); return true; };
  window.msOneState = () => ({ view: grid4.dataset.view, tf: SP.one, solo: !!SP.solo, bars: SP.solo ? SP.bars.length : 0, label: (document.getElementById('ms-sp-t') || {}).textContent || '' });
  let SP_POLL = 0;
  setInterval(async () => { if (!SP.on || document.hidden || !SP.series || !SP.bars.length) return; const k = spSym(), tf = spTf(), I = INSTRUMENTS[k], key = SP.key, T = SPTFS.find((t) => t.id === tf);
    const now = Date.now(); if (shutNow(I) && now - SP_POLL < SHUT_POLL) return; if (now - SP_POLL < (tickLive(k) ? (T && T.id === '1s' ? Infinity : 15e3) : freePoll(T)) - 300) return; SP_POLL = now;   // live ticks carry the forming candle; the read only completes candles
    try { const r = await spFetch(T, I, 3); if (SP.key !== key || !r || !r.bars) return; const off = k === instKey ? G.offset || 0 : 0; let ch = 0;
      r.bars.forEach((b) => { const x = { time: b.time + TZ, open: +b.open + off, high: +b.high + off, low: +b.low + off, close: +b.close + off, volume: +b.volume || 0 }; const last = SP.bars[SP.bars.length - 1];
      if (x.time === last.time) SP.bars[SP.bars.length - 1] = x; else if (x.time > last.time) SP.bars.push(x); else return; ch = 1; try { SP.series.update(x); } catch (e) {}
      const w = { time: b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: +b.volume || 0 }; if (SP.raw.length && SP.raw[SP.raw.length - 1].time === w.time) SP.raw[SP.raw.length - 1] = w; else SP.raw.push(w); });
      if (ch) spMarkup(); } catch (e) {} }, 1e3);
  // live ticks for the free charts (19 Nov 2026, owner: "more faster please and add 1 second timeframe"): the page's own market takes
  // the page stream's ticks (msTickSubs); every other market a free chart shows gets its own OANDA stream (/md/stream, at most four,
  // closed when no free chart shows it). freeTicks folds a batch into every free chart of that market; FTL = when a market last ticked.
  const FT = new Map(), FTL = {}; let SPM = 0;
  const tickLive = (k) => Date.now() - (FTL[k] || 0) < 5000;
  function freeTicks(k, Q) { FTL[k] = Date.now();
    if (SP.on && SP.series && !spPane() && spSym() === k && SP.bars.length) { const T = SPTFS.find((t) => t.id === spTf()); if (T && tickInto(SP.bars, SP.series, T.sec, k === instKey ? G.offset || 0 : 0, Q, SP.raw) && Date.now() - SPM > 2000) { SPM = Date.now(); spMarkup(); } }
    if (MM.on) for (const C of MM.ch.slice(0, MM.n)) { const c = MM.cells[C.i]; if (c.k !== k || !C.bars.length) continue; const T = SPTFS.find((t) => t.id === c.tf);
      if (T && tickInto(C.bars, C.series, T.sec, 0, Q, null)) { const L = C.bars[C.bars.length - 1]; C.cell.querySelector('.mm-px').textContent = fmtI(L.close, INSTRUMENTS[c.k]); } } }
  window.msTickSubs.push((Q) => freeTicks(instKey, Q));
  function ftSync() { const want = new Set(); if (typeof EventSource !== 'undefined' && MD.base && !document.hidden) {
      if (SP.on && !spPane() && spSym() !== instKey) want.add(spSym()); if (MM.on) MM.cells.slice(0, MM.n).forEach((c) => { if (c.k !== instKey) want.add(c.k); }); }
    for (const [k, f] of FT) if (!want.has(k)) { try { f.es.close(); } catch (e) {} clearTimeout(f.re); FT.delete(k); }
    for (const k of [...want].slice(0, 4)) { if (FT.has(k)) continue; const I = INSTRUMENTS[k]; if (!I || !I.md) continue; const f = { q: [], raf: 0 }; FT.set(k, f);
      const open = () => { if (FT.get(k) !== f) return; const es = new EventSource(`${MD.base}stream?sym=${I.md}`); f.es = es; f.heard = Date.now(); es.addEventListener('hb', () => { f.heard = Date.now(); });
        es.onmessage = (m) => { f.heard = Date.now(); let d; try { d = JSON.parse(m.data); } catch (e) { return; } if (!d || d.error || !isFinite(d.b) || !isFinite(d.a)) return;
          f.q.push({ px: (d.b + d.a) / 2, t: d.t || Date.now() / 1000 }); if (!f.raf) f.raf = requestAnimationFrame(() => { f.raf = 0; const Q = f.q.splice(0); if (Q.length) freeTicks(k, Q); }); };
        es.onerror = () => { if (es.readyState === 2 && FT.get(k) === f) f.re = setTimeout(open, 1500); }; };
      f.open = open; open(); }
    // a free chart's stream that went silent with its connection open is asked again (as the page's own stream); not over the weekend
    { const d = new Date(), wd = d.getUTCDay(), h = d.getUTCHours(), shut = wd === 6 || (wd === 0 && h < 23) || (wd === 5 && h >= 21);
      if (!shut && !document.hidden) for (const [k, f] of FT) if (f.es && f.open && Date.now() - (f.heard || 0) > STREAM_QUIET) { try { f.es.close(); } catch (e) {} clearTimeout(f.re); f.open(); } } }
  setInterval(ftSync, 2000); document.addEventListener('visibilitychange', ftSync);
  window.msFreeTicks = () => ({ streams: [...FT.keys()], live: Object.keys(FTL).filter(tickLive) });
  if (root.querySelector('[data-view]')) {
    root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
    let v0 = null; try { v0 = localStorage.getItem('msView'); } catch (e) {}
    setView(PUB ? 'all' : v0 || (innerWidth < 1000 ? '1h' : 'all'));
  }
  root.querySelectorAll('[data-expand]').forEach((b) => b.addEventListener('click', () => {
    const card = b.closest('.ms-pane'), on = !card.classList.contains('full');
    root.querySelectorAll('.ms-pane').forEach((c) => c.classList.remove('full'));
    root.querySelectorAll('[data-expand]').forEach((x) => { x.textContent = 'Expand'; x.setAttribute('aria-pressed', 'false'); });
    if (on) { card.classList.add('full'); b.textContent = 'Collapse'; b.setAttribute('aria-pressed', 'true'); card.scrollIntoView({ block: 'nearest' }); }
    setTimeout(() => panes[b.dataset.expand].fit(), 60);
  }));
  $('ms-csv').addEventListener('change', (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const rows = rd.result.trim().split(/\r?\n/), head = rows.shift().split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));
        const ix = (k) => head.findIndex((h) => h === k || h.startsWith(k));
        const [it, io, ih, il, ic] = ['time', 'open', 'high', 'low', 'close'].map(ix);
        if ([it, io, ih, il, ic].some((v) => v < 0)) throw new Error('The CSV needs time, open, high, low and close columns.');
        const bars = rows.map((r) => { const c = r.split(','); let t = c[it].replace(/"/g, '').trim(); t = /^\d+$/.test(t) ? +t : Date.parse(t) / 1000; return { time: t, open: +c[io], high: +c[ih], low: +c[il], close: +c[ic] }; })
          .filter((b) => isFinite(b.time) && isFinite(b.close)).sort((a, b) => a.time - b.time);
        if (bars.length < 60) throw new Error('Need at least 60 bars to mark structure.');
        const step = bars[bars.length - 1].time - bars[bars.length - 2].time;
        const tf = ACTIVE.find((t) => t.sec === step);
        if (!tf) throw new Error('Export the chart on H4, H1, M15 or M1 so the timeframe can be matched.');
        G.csv = true; G.offset = 0; root.classList.remove('ms-offline');
        const P = panes[tf.id]; P.raw = bars.slice(-BARS); P.rebuild(false);
        $('ms-csv-err').textContent = `Loaded ${bars.length} ${tf.label} bars from ${f.name}.`; setStatus();
      } catch (err) { $('ms-csv-err').textContent = err.message; }
    };
    rd.readAsText(f);
  });

  const ORDER = { READY: 0, 'IN ORIGIN': 1, 'AT EXTREME': 2, 'UNDER 50%': 3, 'WAIT RETRACE': 4, 'WAIT BO': 4.5, 'WAIT VR': 5, 'NO SETUP': 6, 'PLAYED OUT': 7, INVALID: 8 };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dur = (sec) => { sec = Math.max(0, Math.round(sec)); const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };

  // ─── Time zones: session opens follow local daylight-saving time in each city ───
  const dtf = {};
  function tzOffsetMin(tz, ms) {
    const f = dtf[tz] || (dtf[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
    const q = {}; f.formatToParts(new Date(ms)).forEach((x) => { q[x.type] = x.value; });
    return (Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour % 24, +q.minute) - Math.floor(ms / 60000) * 60000) / 60000;
  }
  function zoned(tz, y, m, d, h, mi) {
    const g = Date.UTC(y, m, d, h, mi), o1 = tzOffsetMin(tz, g), o2 = tzOffsetMin(tz, g - o1 * 60000);
    return (g - o2 * 60000) / 1000;
  }
  const SESS = [
    { k: 'tky', name: 'Tokyo',    tz: 'Asia/Tokyo',       o: 9, c: 18, color: 'rgba(138,150,168,.7)', mark: false },
    { k: 'ldn', name: 'London',   tz: 'Europe/London',    o: 8, c: 17, color: 'rgba(41,98,255,.75)',  mark: true },
    { k: 'ny',  name: 'New York', tz: 'America/New_York', o: 8, c: 17, color: 'rgba(171,71,188,.8)',  mark: true },
  ];
  const openCache = {};
  function sessionOpens(se, from, to) {
    const out = [];
    for (let day = Math.floor(from / 86400) - 1; day <= Math.floor(to / 86400) + 1; day++) {
      const ck = se.k + day;
      if (!(ck in openCache)) {
        const dt = new Date(day * 86400000), wd = dt.getUTCDay();
        openCache[ck] = wd === 0 || wd === 6 ? null : zoned(se.tz, dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), se.o, 0);
      }
      const t = openCache[ck];
      if (t !== null && t >= from && t <= to) out.push(t);
    }
    return out;
  }
  // Vertical markers on M15 / M5 / M1: London and New York opens, high-impact news
  function markerLines(bars, tf, D) {
    const out = [], n = bars.length;
    if (!n) return out;
    const t0 = bars[0].time - TZ, tN = bars[n - 1].time - TZ;
    const idxOf = (t) => {
      const tt = t + TZ;
      if (tt > bars[n - 1].time) return n - 1 + (tt - bars[n - 1].time) / tf.sec;
      let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time < tt) lo = m + 1; else hi = m; }
      return lo;
    };
    if (G.show.sess) SESS.filter((x) => x.mark).forEach((se) => {
      const opens = sessionOpens(se, t0, tN + tf.sec);
      (D ? opens : opens.slice(-2)).forEach((t, k, arr) => out.push({ l: idxOf(t), color: se.color, text: k === arr.length - 1 || D ? `${se.name} open` : '' }));
    });
    if (G.show.news) NEWS.forEach((ev) => {
      if (!ev.rel || ev.t < t0 || ev.t > tN + 28 * tf.sec) return;
      out.push({ l: idxOf(ev.t), color: '#f0a500', text: `${ev.cur} ${ev.short}`, news: true });
    });
    return out;
  }
  const sessEl = document.getElementById('ms-sess');
  function renderSession() {
    if (!sessEl) return;
    const now = Date.now() / 1000, open = []; let next = null;
    SESS.forEach((se) => sessionOpens(se, now - 86400, now + 4 * 86400).forEach((t) => {
      if (t <= now && now < t + (se.c - se.o) * 3600) open.push(se);
      if (t > now && (!next || t < next.t)) next = { se, t };
    }));
    const wd = new Date().getUTCDay();
    const lbl = open.length ? `<b>${open.map((x) => x.name).join(' + ')}</b> open` : wd === 6 || wd === 0 ? 'Weekend' : 'Between sessions';
    sessEl.innerHTML = `${lbl}${next ? ` · ${next.se.name} in ${dur(next.t - now)}` : ''}`;
  }

  // ─── High-impact news: ForexFactory weekly calendar, with built-in NFP and FOMC dates as a fallback ───
  let NEWS = [], newsSrc = '';
  // UTC releases from council/events.mjs. Never guess a payroll date from the weekday.
  const scheduledReleases = {"NFP":[1767965400,1770816600,1772803800,1775219400,1778243400,1780662600,1782995400,1786105800,1788525000,1790944200,1793971800,1796391000,1799415000,1801834200,1804253400,1806669000,1809693000,1812112200,1814531400,1817555400,1819974600,1822998600,1825417800,1827840600],"CPI":[1768311000,1770989400,1773232200,1775824200,1778589000,1781094600,1784032200,1786537800,1789129800,1791981000,1794317400,1796909400,1799847000,1802352600,1804685400,1807619400,1810125000,1812630600,1815568200,1817987400,1820925000,1823517000,1825853400,1828445400],"PCE":[1769094000,1771594200,1773405000,1775737800,1777552200,1779971400,1782390600,1785414600,1787747400,1790771400,1793277000,1795613400,1798032600,1801143000,1803562200,1806496200,1809001800,1811421000,1813926600,1816864200,1819197000,1822307400,1824726600,1827063000,1829482200],"FOMC":[1769626800,1773856800,1777485600,1781719200,1785348000,1789581600,1793210400,1796842800,1801076400,1805306400,1808935200,1812564000,1816797600,1821031200,1826478000]};
  const instCur = () => INST.group === 'Forex' ? INST.label.split('/') : ['USD'];
  function shortName(title) {
    if (/non-farm/i.test(title)) return 'NFP';
    if (/FOMC|federal funds|fed chair|powell/i.test(title)) return 'FOMC';
    if (/core cpi|^cpi|consumer price/i.test(title)) return 'CPI';
    if (/PCE/i.test(title)) return 'PCE';
    if (/GDP/i.test(title)) return 'GDP';
    if (/rate statement|cash rate|official bank rate|main refinancing|monetary policy|rate decision|overnight rate|policy rate/i.test(title)) return 'Rates';
    if (/unemployment|employment change|jobless/i.test(title)) return 'Jobs';
    if (/retail sales/i.test(title)) return 'Retail';
    if (/PMI/i.test(title)) return 'PMI';
    return title.split(' ').slice(0, 2).join(' ');
  }
  function builtinNews() {
    const names = { NFP: 'Non-Farm Payrolls', CPI: 'US CPI', PCE: 'US PCE', FOMC: 'FOMC rate decision' };
    return Object.entries(scheduledReleases).flatMap(([short, times]) =>
      times.map(t => ({ t, title: names[short], cur: 'USD', short })));
  }
  async function loadNews() {
    let list = builtinNews(), source = 'built-in dates only (weekly calendar unavailable)';
    try {
      const j = await getJSON('/api/weekly-calendar');
      if (['current', 'cached'].includes(j?.status) && Array.isArray(j.events)) {
        const ff = j.events.map((x) => ({ t: Date.parse(x.date) / 1000, title: x.title, cur: x.country, short: shortName(x.title) })).filter((x) => isFinite(x.t));
        list = ff.concat(list.filter((b) => !ff.some((f) => f.cur === b.cur && f.short === b.short && Math.abs(f.t - b.t) < 3 * 3600)));
        source = 'Forex Factory weekly calendar' + (j.status === 'cached' ? ' (cached as of ' + new Date(j.at).toUTCString() + ')' : '') + ' and built-in dates';
      }
    } catch (e) { /* calendar feed blocked: built-in dates only */ }
    const cur = instCur();
    NEWS = list.map((x) => Object.assign(x, { rel: cur.includes(x.cur) })).sort((a, b) => a.t - b.t);
    try { window.MS_NEWS = NEWS; document.dispatchEvent(new CustomEvent('ms:news')); } catch (e) {}
    newsSrc = source;
    renderNews();
    Object.values(panes).forEach((p) => p.A && p.draw()); if (window.msSplitMarkup) window.msSplitMarkup();
  }
  const newsWarned = new Set();
  function renderNews() {
    const ul = document.getElementById('ms-news'), warn = document.getElementById('ms-news-warn');
    if (!ul) return;
    const now = Date.now() / 1000, rel = NEWS.filter((x) => x.rel);
    const up = rel.filter((x) => x.t > now - 3600).slice(0, 4);
    ul.innerHTML = up.length ? up.map((x) => {
      const d = x.t - now, soon = d < 2 * 3600 && d > -3600;
      const when = new Date(x.t * 1000).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
      return `<li class="${soon ? 'soon' : ''}"><span>${esc(when)} · ${esc(x.cur)} ${esc(x.title)}</span><b>${d > 0 ? 'in ' + dur(d) : 'just out'}</b></li>`;
    }).join('') + `<li><span class="ms-note">Source: ${esc(newsSrc)}</span></li>` : `<li>No upcoming high-impact ${instCur().join('/')} events listed.</li><li><span class="ms-note">Source: ${esc(newsSrc)}</span></li>`;
    if (!warn) return;
    const hot = rel.find((x) => x.t - now < 30 * 60 && now - x.t < 15 * 60);
    warn.hidden = !hot;
    if (hot) {
      const d = hot.t - now;
      warn.innerHTML = `<b>News ${d > 0 ? `in ${dur(d)}` : 'just released'}: ${esc(hot.cur)} ${esc(hot.title)}.</b> Spreads widen and breaks often fake out around high-impact news. Wait until 15 minutes after the release before taking a setup.`;
      const id = hot.short + hot.t;
      if (d > 0 && !newsWarned.has(id)) { newsWarned.add(id); notify(`${hot.cur} ${hot.short} in ${dur(d)}`, `${hot.title}. Avoid new entries until 15 minutes after the release.`); }
    }
  }
  renderSession(); setInterval(() => { renderSession(); renderNews(); }, 30e3);
  loadNews(); setInterval(loadNews, 30 * 60e3);

  // ─── Telegram alerts (bot token and chat ID stay in this browser) ───
  const TG = { token: '', chat: '' };
  try { Object.assign(TG, JSON.parse(localStorage.getItem('msTg') || '{}')); } catch (e) {}
  const tgSent = {};
  async function tgSend(text, force) {
    if (!TG.token || !TG.chat) return 'missing';
    const k = text.split('\n')[0];
    if (!force && tgSent[k] && Date.now() - tgSent[k] < 60e3) return 'skipped';
    tgSent[k] = Date.now();
    const url = `https://api.telegram.org/bot${encodeURIComponent(TG.token).replace(/%3A/g, ':')}/sendMessage`;
    const body = new URLSearchParams({ chat_id: TG.chat, text: `${text}\n${location.href.split('#')[0]}`, disable_web_page_preview: 'true' });
    try {
      const r = await fetch(url, { method: 'POST', body });
      const j = await r.json();
      if (!j.ok) throw Object.assign(new Error(j.description || `Telegram answered ${r.status}`), { tg: true });
      return 'ok';
    } catch (e) {
      if (e.tg) throw e;
      await fetch(url, { method: 'POST', body, mode: 'no-cors' });   // browser blocked reading the reply; the message still goes out
      return 'sent';
    }
  }
  const tgTok = document.getElementById('ms-tg-token'), tgChat = document.getElementById('ms-tg-chat'), tgMsg = document.getElementById('ms-tg-msg');
  if (tgTok && tgChat) {
    tgTok.value = TG.token; tgChat.value = TG.chat;
    const save = () => { TG.token = tgTok.value.trim(); TG.chat = tgChat.value.trim(); try { localStorage.setItem('msTg', JSON.stringify(TG)); } catch (e) {} };
    tgTok.addEventListener('change', save); tgChat.addEventListener('change', save);
    document.getElementById('ms-tg-test').addEventListener('click', async () => {
      save();
      if (!TG.token || !TG.chat) { tgMsg.textContent = 'Add the bot token and chat ID first.'; return; }
      tgMsg.textContent = 'Sending…';
      try {
        const r = await tgSend(`${INST.label} · Test alert\nMosha alerts are connected.`, true);
        tgMsg.textContent = r === 'ok' ? 'Sent. Check Telegram.' : 'Sent. Check Telegram (the browser hid the reply).';
      } catch (e) { tgMsg.textContent = `Telegram said: ${e.message}`; }
    });
  }

  // ─── Multi-market scanner ───
  const SCAN = { el: document.getElementById('ms-scan'), res: {}, prev: {}, busy: false, at: 0, spot: null };
  function srcFromPanes() {
    const src = {};
    ACTIVE.forEach((tf) => { const P = panes[tf.id]; if (P.A && P.bars) src[tf.id] = { bars: P.bars, A: P.A }; });
    return src;
  }
  function evaluate(I, src, feed) {
    const m = src['1m'] || src['5m'] || src['15m'] || src['1h'];
    if (!m) return null;
    const price = m.bars[m.bars.length - 1].close;
    const c = CUR; CUR = I;
    try {
      const list = PAIRS.map((pr) => buildSetup(pr, price, src)).concat(RETR.map((pr) => buildRetrace(pr, price, src))).filter(Boolean);
      list.sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.rr - a.rr);
      const trend = {}; ['1d', '4h', '1h'].forEach((k) => { trend[k] = src[k] && src[k].A ? src[k].A.trend : 0; });
      const h1 = src['1h'] && src['1h'].bars, ref = h1 && h1.length > 24 ? h1[h1.length - 25].close : null;
      return { price, list, trend, chg: ref ? (price - ref) / ref * 100 : null, feed: feed || '' };
    } finally { CUR = c; }
  }
  async function scanInst(key) {
    const I = INSTRUMENTS[key];
    if (key === instKey) return evaluate(I, srcFromPanes(), G.source);
    const res = await Promise.allSettled(TFS.map((tf) => fetchBars(tf, I, 300)));
    let off = 0;
    if (I.spot) {
      const m1 = res[TFS.findIndex((t) => t.id === '1m')];
      if (SCAN.spot === null) { try { const j = await getJSON('https://api.gold-api.com/price/XAU'); SCAN.spot = +j.price || 0; } catch (e) { SCAN.spot = 0; } }
      if (SCAN.spot && m1.status === 'fulfilled' && m1.value.src !== 'OANDA') { const o = SCAN.spot - m1.value.bars[m1.value.bars.length - 1].close; if (Math.abs(o) < 150) off = o; }
    }
    const src = {};
    res.forEach((r, k) => {
      if (r.status !== 'fulfilled' || r.value.bars.length < 40) return;
      const bars = r.value.bars.map((b) => ({ time: b.time, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off }));
      const kc = msClosedN(bars, TFS[k].sec, Date.now() / 1000);
      src[TFS[k].id] = { bars, A: msAnalyze(kc < bars.length ? bars.slice(0, kc) : bars, PIVOT) };
    });
    if (!Object.keys(src).length) throw new Error((res.find((r) => r.status === 'rejected') || {}).reason?.message || 'No data');
    const d1 = res[TFS.findIndex((t) => t.id === '1d')];
    return evaluate(I, src, d1 && d1.status === 'fulfilled' ? d1.value.src : '');
  }
  function renderScan() {
    if (!SCAN.el) { renderHome(); renderMk(); return; }   // the Scanner view is gone (3 Dec 2026): Home still reads SCAN.res
    const keys = Object.keys(INSTRUMENTS);
    const rows = keys.map((k) => ({ k, I: INSTRUMENTS[k], r: SCAN.res[k] }));
    const rank = (x) => !x.r ? 99 : x.r.err ? 98 : ORDER[x.r.list[0] ? x.r.list[0].state : 'NO SETUP'];
    rows.sort((a, b) => rank(a) - rank(b) || keys.indexOf(a.k) - keys.indexOf(b.k));
    const arrow = (v, l) => `<span class="ms-al ${v > 0 ? 'ok' : v < 0 ? 'against' : ''}">${l} ${v < 0 ? '▼' : v > 0 ? '▲' : '–'}</span>`;
    SCAN.el.innerHTML = rows.map(({ k, I, r }) => {
      const href = `?s=${k}`, cur = k === instKey ? ' cur' : '';
      const mk = `<span class="mk"><b>${I.label}</b><small>${I.name}${k === instKey ? ' · on screen' : ''}</small></span>`;
      if (!r) return `<a class="ms-srow${cur}" href="${href}">${mk}<span class="srow-skel" role="status" aria-label="Waiting to scan"><i></i><i></i><i></i></span></a>`;
      if (r.err) return `<a class="ms-srow${cur}" href="${href}">${mk}<span class="err">Couldn't load: ${esc(r.err)}</span></a>`;
      const best = r.list[0], ready = r.list.filter((t) => t.state === 'READY');
      // price and day change: the same OANDA quote as Home "Markets now" when there is one, else this row's own (24 h rolling)
      const q = typeof MDQ !== 'undefined' && MDQ.q[k], px = q ? q.c : r.price, ch = q ? q.ch : r.chg;
      const chg = ch == null ? '' : ` <small class="pr-c ${ch >= 0 ? 'up' : 'dn'}" style="font-weight:600" title="${q ? `Change vs the previous day's close (OANDA, 00:00 UTC days)${q.closed ? `; market closed, last price ${mdWd(q.day)}` : ''}` : 'Change over the last 24 hours'}">${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%${q ? '' : ' 24h'}</small>${q && q.closed ? ' <small class="pr-x">closed</small>' : q && q.stale ? ' <small class="pr-x warn">delayed</small>' : ''}`;
      // D1: the council's D1 (OANDA daily for gold and forex) is what the Trader trades on, so it leads; this row's own D1 shows only when it disagrees
      const cd = councilD1(k), own = r.trend['1d'], d1v = cd ? cd.v : own, ownSrc = r.from === 'council' ? '' : (r.feed || 'chart');
      const d1 = `<span class="ms-al ${d1v > 0 ? 'ok' : d1v < 0 ? 'against' : ''}" title="${cd ? `D1 ${d1v > 0 ? 'up' : 'down'} · council D1 from ${cd.src} daily candles (what the Trader trades on)` : `D1 from ${ownSrc || 'the council scan'}`}">D1 ${d1v < 0 ? '▼' : d1v > 0 ? '▲' : '–'}</span>${cd && ownSrc && own && own !== cd.v ? `<span class="ms-al ms-al-x" title="${k === instKey ? 'This chart' : 'This scan'}'s own D1 (${esc(ownSrc)} candles) reads ${own > 0 ? 'up' : 'down'}; the council's D1 (${esc(cd.src)}) reads ${cd.v > 0 ? 'up' : 'down'}">${k === instKey ? 'chart' : esc(ownSrc)} ${own > 0 ? '▲' : '▼'}</span>` : ''}`;
      const su = best ? `<span class="su"><span class="ms-chip ${best.sell ? 'ms-chip-sell' : 'ms-chip-buy'}">${best.sell ? 'SELL' : 'BUY'}</span><b>${best.name}</b><small>${best.pair}</small><span class="ms-st ${best.cls}">${best.state}</span>${ready.length > 1 ? `<small>+${ready.length - 1} more ready</small>` : ''}</span>` : '<span class="su">No setup</span>';
      const lv = best && !best.invalid ? `<span class="lv"><span class="lv-p">Entry ${fmtI(best.entry, I)}</span> <span class="lv-p">Stop ${fmtI(best.stop, I)}</span> <b class="lv-r">${best.rr.toFixed(1)}R</b>${(() => { const risk = Math.abs(best.entry - best.stop); if (!risk || px == null) return ''; const away = (best.sell ? best.entry - px : px - best.entry) / risk; const at = Math.abs(away) < 0.05; return `<span class="lv-d${at ? ' at' : ''}" title="Distance from price to entry, in multiples of the stop distance">${at ? 'at entry' : `${Math.abs(away).toFixed(1)}R to entry`}</span>`; })()}</span>` : '<span class="lv"></span>';
      return `<a class="ms-srow${cur}${ready.length ? ' ready' : ''}" href="${href}">${mk}<span class="pr">${fmtI(px, I)}${chg}</span><span class="tr">${d1}${arrow(r.trend['4h'], 'H4')}${arrow(r.trend['1h'], 'H1')}</span>${su}${lv}</a>`;
    }).join('');
    const nReady = rows.filter((x) => x.r && !x.r.err && x.r.list.some((t) => t.state === 'READY')).length;
    const badge = document.getElementById('ms-scan-badge');
    if (badge) { badge.hidden = !nReady; badge.textContent = `${nReady} market${nReady === 1 ? '' : 's'} ready`; }
    const meta = document.getElementById('ms-scan-meta');
    renderHome(); renderMk();
    if (meta) meta.textContent = SCAN.busy ? `Scanning ${Object.keys(SCAN.res).length} / ${keys.length}…` : SCAN.at ? `${nReady} ready · ${SCAN.snapAt ? 'council scan' : 'scanned'} ${new Date(SCAN.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
  }
  // The council Trader scans every market every ~15 minutes: reuse its snapshot instead of downloading 54 candle sets again
  const CLS = { READY: 'ready', 'IN ORIGIN': 'near', 'WAIT BO': 'near', 'AT EXTREME': 'near', 'UNDER 50%': 'near', INVALID: 'bad' };
  const BAD = ['INVALID', 'PLAYED OUT', 'WAIT VR', 'NO SETUP'];
  function fromSnapshot(k, m) {
    const list = (m.setups || []).map((t) => ({ k: t.k, name: t.name, pair: t.pair, sell: t.side === 'sell', state: t.state, cls: CLS[t.state] || '', entry: t.entry, stop: t.stop, t1: t.t1, rr: +t.rr || 0, retrace: t.retrace, invalid: BAD.includes(t.state), model: null }))
      .sort((a, b) => (ORDER[a.state] ?? 9) - (ORDER[b.state] ?? 9) || b.rr - a.rr);
    return { price: m.price, list, trend: m.trend || {}, chg: null, from: 'council' };
  }
  // the background scan reads 6 timeframes of every market the council's snapshot does not cover (about 80 requests): not while the
  // Charts are on screen, where it competed with the chart's own candles (27 Nov 2026); it runs as soon as another view opens
  const onCharts = () => document.documentElement.dataset.view === 'charts';
  new MutationObserver(() => { if (SCAN.later && !onCharts()) { SCAN.later = false; scanAll(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });
  async function scanAll(ev) {
    if (SCAN.busy || G.csv) return;
    const force = !!(ev && ev.type === 'click');
    if (!force && typeof councilReady !== 'undefined') {
      await councilReady;
      const snap = COUNCIL.snap, age = snap ? Date.now() - Date.parse(snap.at) : Infinity;
      if (snap && age < 25 * 60e3 && Object.keys(snap.markets || {}).length) {
        Object.keys(INSTRUMENTS).forEach((k) => { if (k !== instKey && snap.markets[k]) SCAN.res[k] = fromSnapshot(k, snap.markets[k]); });
        SCAN.res[instKey] = evaluate(INST, srcFromPanes(), G.source) || SCAN.res[instKey];
        SCAN.at = Date.parse(snap.at); SCAN.snapAt = snap.at; renderScan();
        // markets the council does not trade (silver, indices, USD/JPY) are not in its snapshot: scan them here instead of leaving them "waiting" for good
        const miss = Object.keys(INSTRUMENTS).filter((k) => k !== instKey && !snap.markets[k] && (!SCAN.res[k] || Date.now() - (SCAN.res[k].at || 0) > 4 * 60e3));
        if (!SCAN.el) return;   // no Scanner view (3 Dec 2026): the council's snapshot only, no candle reads of other markets
        if (onCharts()) { SCAN.later = miss.length > 0; return; }   // speed (27 Nov 2026): the other markets are scanned when the Charts are left
        await Promise.all(miss.map(async (k) => { try { SCAN.res[k] = Object.assign(await scanInst(k) || { err: 'No data' }, { at: Date.now() }); } catch (e) { SCAN.res[k] = { err: e.message || 'No data', at: Date.now() }; } renderScan(); }));
        return;
      }
    }
    SCAN.snapAt = null;
    if (!SCAN.el) return;
    if (!force && onCharts()) { SCAN.later = true; return; }
    SCAN.busy = true; SCAN.res = {}; renderScan();
    const btn = document.getElementById('ms-scan-btn'); if (btn) btn.disabled = true;
    await Promise.all(Object.keys(INSTRUMENTS).map(async (k) => {
      try { SCAN.res[k] = await scanInst(k) || { err: 'No data' }; } catch (e) { SCAN.res[k] = { err: e.message || 'No data' }; }
      const r = SCAN.res[k], I = INSTRUMENTS[k];
      if (r.list && k !== instKey) r.list.forEach((t) => {
        const id = `${k}:${t.k}`, was = SCAN.prev[id];
        if (was && was !== 'READY' && t.state === 'READY') notify(`${I.label}: ${t.name} ${t.sell ? 'sell' : 'buy'} ready`, `${t.pair} · entry ${fmtI(t.entry, I)}, stop ${fmtI(t.stop, I)}, ${t.rr.toFixed(1)}R. Open ${I.label} to see the charts.`);
        SCAN.prev[id] = t.state;
      });
      renderScan();
    }));
    SCAN.busy = false; SCAN.at = Date.now(); renderScan();
    if (btn) btn.disabled = false;
  }
  if (SCAN.el) { renderScan(); document.getElementById('ms-scan-btn').addEventListener('click', scanAll); }

  const pct = (v) => v === null ? '—' : `${Math.round(v * 100)}%`;   // shared by the guest and Home cards (the backtest button it once served left with the Setup view)

  // ─── The browser journal, its "Log selected trade" button and the browser Trader were removed on 17 Nov 2026 (owner: "All");
  //     the council's closed trades are the Council → Trades "Closed" tab. A member's old localStorage msJournal is left alone, unused. ───
  // System trades journal (5 Nov): every closed paper trade the council placed, adds folded into their first trade
  function systemClosed() {
    // closed = win / loss / break-even only: missed and expired orders also carry R 0 and a close time but were never a trade
    const C = COUNCIL, done = (x) => ['win', 'loss', 'be'].includes(x.status) && x.R != null && x.closed, tr = (C.trades || []).filter((x) => SYS_K.includes(x.k) && !x.shadow && done(x));
    const rows = tr.filter((x) => !x.addOf).map((x) => ({ ...x }));
    for (const a of tr.filter((x) => x.addOf)) { const q = rows.find((x) => x.id === a.addOf); if (q) { q.R = +(q.R + a.R).toFixed(2); q.closed = Math.max(q.closed, a.closed); q.exit = (q.exit ? q.exit + ' + ' : '') + 'add ' + (a.R >= 0 ? '+' : '−') + Math.abs(a.R).toFixed(2) + 'R';
        // 6 Dec 2026: the row's word follows the folded total, so a break-even first trade with a losing add reads "Loss −1.13R", not "Break-even −1.13R"
        q.status = q.R > 0.05 ? 'win' : q.R < -0.05 ? 'loss' : 'be'; } else rows.push({ ...a }); }
    for (const r of (C.research || []).filter((x) => x.k === 'nq-open' && x.session === 'nyflip' && done(x))) rows.push({ ...r, paper: true });
    return rows.sort((a, b) => b.closed - a.closed);
  }
  // Spot gold and forex close Fri 21:00 – Sun 22:00 UTC (crypto never does)
  const marketClosed = () => { if (INST.group === 'Crypto') return false; const d = new Date(), wd = d.getUTCDay(), h = d.getUTCHours(); return wd === 6 || (wd === 0 && h < 23) || (wd === 5 && h >= 21); };   // incl. the first hour after the Sunday reopen

  // ─── Key levels with one-tap price alerts (saved per market in this browser) ───
  const LKEY = 'msLvl_' + instKey;
  let LVL = [];
  try { LVL = JSON.parse(localStorage.getItem(LKEY) || '[]'); if (!Array.isArray(LVL)) LVL = []; } catch (e) { LVL = []; }
  const lvlSave = () => { try { localStorage.setItem(LKEY, JSON.stringify(LVL)); } catch (e) {} };
  const BELL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10 21a2 2 0 004 0"></path></svg>';
  let lastPx = null;
  function renderLevels(levels, price) {
    // fire alerts on a cross since the last tick
    if (lastPx !== null && lastPx !== price) {
      const hit = LVL.filter((a) => (lastPx - a.p) * (price - a.p) <= 0);
      if (hit.length) {
        hit.forEach((a) => notify(`${INST.label} reached ${a.n}`, `Price ${fmt(price)} touched your alert at ${fmt(a.p)}.`));
        LVL = LVL.filter((a) => !hit.includes(a)); lvlSave();
      }
    }
    lastPx = price;
    const ul = document.getElementById('ms-levels'); if (!ul) return;
    const rows = levels.filter((l) => isFinite(l[1])).map(([n, p, c]) => ({ n, p, c })).concat([{ n: 'Price now', p: price, cur: true }]).sort((a, b) => b.p - a.p);
    ul.innerHTML = rows.map((r) => {
      if (r.cur) return `<li class="cur"><i></i><span>Price now</span><b>${fmt(r.p)}</b><span class="ms-bell-gap"></span></li>`;
      const on = LVL.some((a) => a.n === r.n && Math.abs(a.p - r.p) < 1e-9);
      return `<li><i style="background:${r.c}"></i><span>${r.n}</span><b>${fmt(r.p)}</b><button type="button" class="ms-bell${on ? ' on' : ''}" data-n="${esc(r.n)}" data-p="${r.p}" aria-pressed="${on}" aria-label="${on ? 'Cancel' : 'Set'} alert at ${r.n} ${fmt(r.p)}">${BELL}</button></li>`;
    }).join('');
    const ac = document.getElementById('ms-lvl-count');
    if (ac) ac.textContent = LVL.length ? `${LVL.length} alert${LVL.length === 1 ? '' : 's'} set` : 'Tap a bell to get alerted';
  }
  const lvlEl = document.getElementById('ms-levels');
  if (lvlEl) lvlEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('.ms-bell'); if (!b) return;
    const n = b.dataset.n, p = +b.dataset.p, i = LVL.findIndex((a) => a.n === n && Math.abs(a.p - p) < 1e-9);
    if (i >= 0) LVL.splice(i, 1); else { LVL.push({ n, p }); notify('Level alert set', `You'll be alerted when ${INST.label} reaches ${n} ${fmt(p)}.`); }
    lvlSave(); topDown();
  });

  // ─── Session timeline for today, in your local time ───
  function sessTimeline() {
    const now = Date.now() / 1000, col = { tky: '#5a6478', ldn: '#3d7bff', ny: '#b07bff' };
    let t0, t1, segsBy, k;
    for (k = 0; k < 4; k++) {   // weekends have no sessions: show the next trading day instead
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() + k);
      t0 = d0.getTime() / 1000; t1 = t0 + 86400;
      segsBy = SESS.map((se) => { const len = (se.c - se.o) * 3600; return sessionOpens(se, t0 - 86400, t1).map((t) => [Math.max(t, t0), Math.min(t + len, t1)]).filter(([a, b]) => b > a); });
      if (segsBy.some((x) => x.length)) break;
    }
    const rows = SESS.map((se, i) => `<div class="sbar-r"><span>${se.name}</span><div class="sbar-t">${segsBy[i].map(([a, b]) => `<i style="left:${((a - t0) / 864).toFixed(2)}%;width:${((b - a) / 864).toFixed(2)}%;background:${col[se.k]}"></i>`).join('')}</div></div>`).join('');
    const cap = k ? `Next trading day · ${new Date(t0 * 1000).toLocaleDateString('en-GB', { weekday: 'long' })}` : 'Today, your time';
    const mark = k ? '' : `<b style="left:${((now - t0) / 864).toFixed(2)}%" title="Now"></b>`;
    return `<div class="sbar"><div class="sbar-cap">${cap}</div>${rows}<div class="sbar-ax"><span></span><div class="sbar-t">${[0, 6, 12, 18].map((h) => `<em style="left:${h / 24 * 100}%">${String(h).padStart(2, '0')}:00</em>`).join('')}${mark}</div></div></div>`;
  }

  // ─── Market switcher: search every market, see which ones are Ready ───
  const mkList = document.getElementById('ms-mk-list'), mkQ = document.getElementById('ms-mk-q'), mkBox = document.getElementById('ms-mk');
  function renderMk() {
    const mkList = document.getElementById('ms-mk-list'), mkQ = document.getElementById('ms-mk-q');   // looked up here: renderScan can run before the consts below exist
    if (!mkList) return;
    const q = (mkQ && mkQ.value || '').trim().toLowerCase();
    const groups = {};
    Object.entries(INSTRUMENTS).forEach(([k, I]) => {
      if (q && !(I.label + ' ' + I.name + ' ' + I.group).toLowerCase().includes(q)) return;
      (groups[I.group] = groups[I.group] || []).push([k, I]);
    });
    const html = Object.entries(groups).map(([g, arr]) => `<li class="mk-g">${g}</li>` + arr.map(([k, I]) => {
      const r = SCAN.res[k], best = r && r.list && r.list[0];
      const st = best ? `<span class="ms-st ${best.cls}">${best.state}</span>` : '<span class="mk-wait">—</span>';
      const px = r && r.price ? fmtI(r.price, I) : '';
      return `<li><a href="?s=${k}"${k === instKey ? ' aria-current="true" class="cur"' : ''}><span class="mk-n"><b>${I.label}</b><small>${I.name}</small></span><span class="mk-p">${px}</span>${st}</a></li>`;
    }).join('')).join('');
    mkList.innerHTML = html || '<li class="mk-g">No market matches</li>';
  }
  if (mkList) {
    const btn = document.getElementById('ms-mk-btn'); if (btn) { const pinned = PUB && document.documentElement.dataset.view !== 'charts'; btn.textContent = pinned ? 'XAU/USD' : INST.label; btn.title = pinned ? 'Gold' : `Market: ${INST.label} · ${INST.name} (click to change)`; }
    mkQ.addEventListener('input', renderMk);
    mkQ.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { const a = mkList.querySelector('a'); if (a) location.href = a.href; } if (ev.key === 'Escape') { mkBox.open = false; const b = document.getElementById('ms-mk-btn'); if (b) b.focus(); } });   /* 6 Dec 2026: focus went to the page top */
    mkBox.addEventListener('toggle', () => { if (mkBox.open) { renderMk(); setTimeout(() => mkQ.focus(), 0); } });
    document.addEventListener('click', (ev) => { if (mkBox.open && !mkBox.contains(ev.target)) mkBox.open = false; });
    renderMk();
  }

  // ─── Each chart chooses its own timeframe (19 Nov 2026, owner: "better to be able to choose each timeframe on the individual
  // chart"): the timeframe in a chart's header is a button with a menu (D1 … M1, then All charts / Split / Layout). In the 1-4
  // chart layout it changes that chart only (msLaySet); otherwise it opens that timeframe. On a phone the header also carries
  // the market (it opens the header's own market list), so the page's title, market chips and timeframe row can go.
  { const MENU = document.createElement('div'); MENU.className = 'ph-menu'; MENU.id = 'ms-ph-menu'; MENU.setAttribute('role', 'menu'); MENU.hidden = true; document.body.appendChild(MENU);
    const GROUPS = () => (window.msTfGroups ? window.msTfGroups() : [['Timeframe', TFS.filter((t) => panes[t.id]).map((t) => ({ id: t.id, label: t.label, analysed: true }))]]);
    let forPane = null, forBtn = null;
    const close = () => { MENU.hidden = true; if (forBtn) forBtn.setAttribute('aria-expanded', 'false'); forPane = forBtn = null; };
    const viewNow = () => (grid4.dataset.view || 'all');
    const curTf = (pn) => (pn.classList.contains('ms-splitc') || (pn.classList.contains('sp-right') && viewNow() === 'split') ? (window.msOneState ? (viewNow() === 'one' ? window.msOneState().tf : ((document.getElementById('ms-sp-rtf') || {}).value || '')) : '') : pn.dataset.tf);
    const menuHost = () => { const h = window.msFsHost ? window.msFsHost() : document.fullscreenElement || document.body; if (MENU.parentNode !== h) h.appendChild(MENU); };   // full screen hides what is outside its element
    const openMenu = (pn, btn) => { if (forBtn === btn && !MENU.hidden) { close(); return; } menuHost(); forPane = pn; forBtn = btn; const tf = curTf(pn), v = viewNow(), L = window.msLayState ? window.msLayState() : null;
      const leftSplit = v === 'split' && !pn.classList.contains('sp-right');   // Split's left chart is an analysed pane: only those timeframes
      const chip = (t) => `<button type="button" role="menuitemradio" class="ph-c${t.analysed ? ' an' : ''}" aria-checked="${t.id === tf}" data-ph-tf="${t.id}"${leftSplit && !t.analysed ? ' disabled' : ''} title="${leftSplit && !t.analysed ? 'The left chart of Split takes an underlined timeframe; pick this one on the right chart' : t.analysed ? 'With the Meridian / ICT markup' : 'Candles only, one chart'}">${t.label}</button>`;
      const G = GROUPS(), big = G.filter(([, l]) => l.length > 1), one = G.filter(([, l]) => l.length === 1);
      MENU.innerHTML = big.map(([g, l]) => `<div class="ph-m-h">${g}</div><div class="ph-m-row">${l.map(chip).join('')}</div>`).join('')
        + (one.length ? `<div class="ph-m-g4">${one.map(([g, l]) => `<div><div class="ph-m-h">${g}</div>${l.map(chip).join('')}</div>`).join('')}</div>` : '')
        + '<p class="ph-m-n">Underlined: with the Meridian / ICT markup.</p>'
        + '<div class="ph-m-h">Charts</div>' + [['all', 'All timeframes'], ['split', 'Split, two charts'], ['lay', 'Layout, 1 to 4 charts'], ['multi', 'Markets side by side']].map(([id, l]) => `<button type="button" role="menuitemradio" aria-checked="${v === id}" data-ph-v="${id}">${l}</button>`).join('')
        + (v === 'lay' && L ? '<p class="ph-m-n">In the layout an underlined timeframe changes this chart only; another opens on one chart.</p>' : '');
      const r = btn.getBoundingClientRect(); MENU.hidden = false; const w = MENU.offsetWidth, h = MENU.offsetHeight; MENU.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
      MENU.style.top = Math.max(8, r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
      btn.setAttribute('aria-expanded', 'true'); const f = MENU.querySelector('[aria-checked="true"]') || MENU.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
    MENU.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !forPane) return; const tf = forPane.dataset.tf, v = viewNow();
      if (b.dataset.phTf) { const t = b.dataset.phTf, an = !!panes[t];
        if (forPane.classList.contains('sp-right') && v === 'split') { const rt = document.getElementById('ms-sp-rtf'), sy = document.querySelector('[data-sync="tf"]'); if (sy && sy.checked) sy.click(); if (rt) { rt.value = t; rt.dispatchEvent(new Event('change')); } }
        else if (v === 'split' && an) { const lt = document.getElementById('ms-sp-ltf'); if (lt) { lt.value = t; lt.dispatchEvent(new Event('change')); } }
        else if (v === 'lay' && an && window.msLayState) { const L = window.msLayState(), i = L.tfs.indexOf(tf); if (i >= 0) window.msLaySet(i, t); }
        else if (window.msOneTf) window.msOneTf(t); }
      else if (b.dataset.phV) { const g = document.querySelector(`#v-charts .seg [data-view="${b.dataset.phV}"]`); if (g) g.click(); }
      else if (b.dataset.phMk) { const sy = document.querySelector('[data-sync="sym"]'), sel = document.getElementById('ms-sp-sym'); if (sy && sy.checked) sy.click(); if (sel) { sel.value = b.dataset.phMk; sel.dispatchEvent(new Event('change')); } }
      close(); });
    // Split's right chart chooses its own market from its header (19 Nov 2026, owner: the Split bar's pickers go)
    const openMk = (pn, btn) => { if (forBtn === btn && !MENU.hidden) { close(); return; } menuHost(); forPane = pn; forBtn = btn; const cur = (document.getElementById('ms-sp-sym') || {}).value, g = {};
      Object.entries(INSTRUMENTS).forEach(([k, I]) => { (g[I.group] = g[I.group] || []).push(`<button type="button" role="menuitemradio" class="ph-c ph-mkc" aria-checked="${k === cur}" data-ph-mk="${k}">${I.label}</button>`); });
      MENU.innerHTML = Object.entries(g).map(([n, l]) => `<div class="ph-m-h">${n}</div><div class="ph-m-row ph-m-mk">${l.join('')}</div>`).join('');
      const r = btn.getBoundingClientRect(); MENU.hidden = false; const w = MENU.offsetWidth, h = MENU.offsetHeight; MENU.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
      MENU.style.top = Math.max(8, r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
      btn.setAttribute('aria-expanded', 'true'); const f = MENU.querySelector('[aria-checked="true"]') || MENU.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
    MENU.addEventListener('keydown', (e) => { const bs = [...MENU.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { const b = forBtn; close(); if (b) b.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]; if (n) n.focus(); } });
    document.addEventListener('pointerdown', (e) => { if (!MENU.hidden && !MENU.contains(e.target) && !(forBtn && forBtn.contains(e.target))) close(); }, true);
    addEventListener('scroll', () => { if (!MENU.hidden) close(); }, { passive: true });
    const mkName = () => { const m = document.getElementById('ms-mk-btn'); return m ? m.textContent.trim() : ''; };
    // the market list lives in the page header, outside the Charts view: in the browser's full screen it could not be seen. A new
    // market loads the page again anyway, so full screen is left first and the same button pressed again (20 Nov 2026)
    const leaveFs = (again) => { const vc = document.getElementById('v-charts'); if (vc && vc.classList.contains('ch-fake-fs') && window.msChartsFs) { window.msChartsFs(); setTimeout(again, 120); return true; }   // the page's own full screen (a phone)
      if (!document.fullscreenElement) return false; let done = false; const go = () => { if (done) return; done = true; setTimeout(again, 120); };
      try { const r = document.exitFullscreen(); if (r && r.then) r.then(go, go); else go(); } catch (e) { go(); } return true; };
    const openMarket = () => { if (leaveFs(openMarket)) return; const d = document.getElementById('ms-mk'); if (!d) return; document.documentElement.classList.add('mk-sheet'); d.open = true; setTimeout(() => { const q = document.getElementById('ms-mk-q'); if (q) q.focus(); }, 30); };
    { const d = document.getElementById('ms-mk'); if (d) d.addEventListener('toggle', () => { if (!d.open) { document.documentElement.classList.remove('mk-sheet'); const pop = d.querySelector('.mk-pop'); if (pop) pop.removeAttribute('style'); } }); }
    // the market on the Charts toolbar, next to Split (19 Nov 2026, owner: move the header's market picker there; the price chips go):
    // it opens the header's own market list under itself
    { const seg = document.querySelector('#v-charts .sec-h > .seg[aria-label="Chart view"]');
      if (seg && !document.getElementById('ms-ch-mk')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'ms-ch-mk'; b.className = 'ch-mk'; b.setAttribute('aria-haspopup', 'listbox');
        const sync = () => { const n = mkName() || 'Market'; if (b.textContent !== n) { b.textContent = n; b.setAttribute('aria-label', `Market ${n}: choose another`); } };
        b.addEventListener('click', (e) => { e.stopPropagation(); if (leaveFs(() => b.click())) return; const d = document.getElementById('ms-mk'); if (!d) return; if (d.open) { d.open = false; return; } openMarket();
          if (innerWidth > 640) { const pop = d.querySelector('.mk-pop'), r = b.getBoundingClientRect(); if (pop) pop.setAttribute('style', `position: fixed; left: ${Math.max(8, r.left)}px; top: ${r.bottom + 6}px; right: auto; z-index: 70;`); } });
        seg.before(b); sync(); const m = document.getElementById('ms-mk-btn'); if (m && window.MutationObserver) new MutationObserver(sync).observe(m, { childList: true, characterData: true, subtree: true }); } }
    root.querySelectorAll('.ms-grid4 > .ms-pane[data-tf]').forEach((pn) => { const ph = pn.querySelector('.ms-ph'), lab = ph && ph.querySelector(':scope > b'); if (!ph || !lab || ph.querySelector('.ph-tf')) return;
      const t = document.createElement('button'); t.type = 'button'; t.className = 'ph-tf'; t.setAttribute('aria-haspopup', 'menu'); t.setAttribute('aria-expanded', 'false'); t.textContent = lab.textContent; t.setAttribute('aria-label', `Timeframe ${lab.textContent}: choose another`);
      t.addEventListener('click', (e) => { e.stopPropagation(); openMenu(pn, t); });
      const m = document.createElement('button'); m.type = 'button'; m.className = 'ph-mk'; m.textContent = mkName() || 'Market'; m.setAttribute('aria-label', `Market ${mkName()}: choose another`);
      m.addEventListener('click', (e) => { e.stopPropagation(); if (pn.classList.contains('sp-right') && viewNow() === 'split') openMk(pn, m); else openMarket(); });
      lab.classList.add('ph-orig'); lab.before(m, t); });
    window.msPaneMenu = () => ({ open: !MENU.hidden, items: [...MENU.querySelectorAll('button')].map((b) => b.textContent) });
  }
  // ─── Keyboard: 1–6 pick a chart, 0 shows all, F fits, G goes home ───
  document.addEventListener('keydown', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test((ev.target || {}).tagName || '')) return;
    const tfKeys = { 1: '1d', 2: '4h', 3: '1h', 4: '15m', 5: '5m', 6: '1m', 0: 'all' };
    if (location.hash === '#charts' && tfKeys[ev.key] && document.querySelector(`[data-view="${tfKeys[ev.key]}"]`)) { document.querySelector(`[data-view="${tfKeys[ev.key]}"]`).click(); }
    else if ((ev.key === 'f' || ev.key === 'F') && !ev.shiftKey && location.hash === '#charts') Object.values(panes).forEach((p) => p.fit());
    else if (location.hash === '#charts' && !ev.shiftKey && !document.querySelector('dialog[open]')) {
      // drawing-tool keys (7 Nov loop): act on the chart under the mouse, or the only chart on screen
      const TOOL = { h: '.ch-hl', t: '.ch-tl', b: '.ch-fib', p: '.ch-pos', m: '.ch-ruler', r: '.ch-rp' }[ev.key.toLowerCase()]; if (!TOOL) return;
      const vis = [...document.querySelectorAll('.ms-pane')].filter((x) => x.offsetParent && x.getBoundingClientRect().bottom > 0 && x.getBoundingClientRect().top < innerHeight);
      const pane = (KB_PANE && vis.includes(KB_PANE)) ? KB_PANE : vis.length === 1 ? vis[0] : null; const b = pane && pane.querySelector(TOOL);
      if (b) { ev.preventDefault(); b.click(); }
    }
  });
  let KB_PANE = null; document.addEventListener('mouseover', (ev) => { const pn = ev.target.closest && ev.target.closest('.ms-pane'); if (pn) KB_PANE = pn; });
  // ─── Full screen of the Charts view (20 Nov 2026): the browser's own where an element can go full screen, else the page's own
  // (iPhone Safari): #v-charts covers the screen with an exit button; Escape, the button or the toolbar's full-screen button leave it
  { const VC = () => document.getElementById('v-charts');
    const inFs = () => { const vc = VC(); return !!(vc && (vc.classList.contains('ch-fake-fs') || document.fullscreenElement === vc)); };
    function bar() { const vc = VC(); if (!vc) return; const on = inFs();
      let x = vc.querySelector(':scope > .ch-fs-x'), t = vc.querySelector(':scope > .ch-fs-tb');
      if (on && !x) { x = document.createElement('button'); x.type = 'button'; x.className = 'ch-fs-x'; x.setAttribute('aria-label', 'Exit full screen (Esc)'); x.title = 'Exit full screen (Esc)'; x.textContent = 'Exit';
        x.addEventListener('click', () => { if (vc.classList.contains('ch-fake-fs')) fake(false); else if (document.fullscreenElement) document.exitFullscreen(); }); vc.appendChild(x); }
      if (on && !t) { t = document.createElement('button'); t.type = 'button'; t.className = 'ch-fs-tb'; t.setAttribute('aria-pressed', 'false'); t.textContent = 'Hide toolbar';
        t.addEventListener('click', () => { const off = vc.classList.toggle('ch-fs-tb-off'); t.textContent = off ? 'Show toolbar' : 'Hide toolbar'; t.setAttribute('aria-pressed', String(off)); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); }); vc.appendChild(t); }
      if (!on) { vc.classList.remove('ch-fs-tb-off'); if (t) t.textContent = 'Hide toolbar'; } }
    document.addEventListener('fullscreenchange', bar);
    const fake = (on) => { const vc = VC(); if (!vc) return; vc.classList.toggle('ch-fake-fs', on); document.documentElement.classList.toggle('ch-fake-fs-on', on);
      bar(); document.dispatchEvent(new Event('ms:fs'));   // the floating parts follow (assets/ms-draw.js)
      setTimeout(() => window.dispatchEvent(new Event('resize')), 30); };
    window.msChartsFs = () => {
      const vc = VC(); if (!vc) return;
      if (vc.classList.contains('ch-fake-fs')) return fake(false);
      if (document.fullscreenElement) return void document.exitFullscreen();
      const req = vc.requestFullscreen || vc.webkitRequestFullscreen;
      if (!req) return fake(true);
      try { const r = req.call(vc); if (r && r.catch) r.catch(() => fake(true)); } catch (e) { fake(true); } };
    window.msChartsFsState = () => ({ fake: !!(VC() && VC().classList.contains('ch-fake-fs')), native: !!document.fullscreenElement });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && VC() && VC().classList.contains('ch-fake-fs')) fake(false); });
    window.addEventListener('hashchange', () => { if (VC() && VC().classList.contains('ch-fake-fs')) fake(false); }); }
  // ─── One chart toolbar (19 Nov 2026): the tools act on the chart last touched, in every layout (All, Split, Layout, one chart) ───
  { const bar = document.getElementById('ms-ch-one'), VCH0 = document.getElementById('v-charts');
    // the ChronosTrade strip next to it already draws horizontal and trend lines, so those two are not repeated here (H / T keys still work)
    const TOOLS = ['.ch-pos', '.ch-ruler', '.ch-rp', '.ch-snap', '.ch-fit', '.ch-fs'];   // TradingView link removed 20 Nov 2026 (owner)
    let ACT = null, MO = null, built = false;
    const shown = () => [...document.querySelectorAll('#v-charts .ms-pane')].filter((x) => x.offsetParent && x.querySelector('.ch-tools'));
    const active = () => { const v = shown(); return ACT && v.includes(ACT) ? ACT : (KB_PANE && v.includes(KB_PANE) ? KB_PANE : v[0] || null); };
    const sync = () => {
      const pn = active(); if (!built) build(pn); if (!built) return;
      const v = shown(); if (VCH0) VCH0.classList.toggle('ch-multi', v.length > 1);
      document.querySelectorAll('#v-charts .ms-pane.ch-act').forEach((x) => { if (x !== pn) x.classList.remove('ch-act'); });
      if (pn) pn.classList.add('ch-act');
      const tf = bar.querySelector('.ch-one-tf'), lab = pn && pn.querySelector('.ms-ph b');
      if (tf) tf.textContent = lab ? lab.textContent.trim() : '';
      bar.querySelectorAll('[data-t]').forEach((b) => { const src = pn && pn.querySelector('.ch-tools ' + b.dataset.t);
        const on = !!(src && src.classList.contains('on')); b.classList.toggle('on', on); if (b.tagName === 'BUTTON' && b.dataset.t !== '.ch-snap' && b.dataset.t !== '.ch-fit' && b.dataset.t !== '.ch-fs') b.setAttribute('aria-pressed', String(on)); });
      if (MO) MO.disconnect(); if (pn && window.MutationObserver) { MO = new MutationObserver(sync); MO.observe(pn.querySelector('.ch-tools'), { subtree: true, attributes: true, attributeFilter: ['class', 'href'] }); }
    };
    function build(pn) {
      if (!bar || !pn) return; const src = pn.querySelector('.ch-tools'); if (!src) return;
      bar.innerHTML = '<span class="ch-one-tf" aria-live="polite"></span>';
      TOOLS.forEach((sel) => { const o = src.querySelector(sel); if (!o) return;
        const b = o.cloneNode(false); b.dataset.t = sel; b.removeAttribute('id');
        b.setAttribute('title', (o.getAttribute('title') || '').replace('this chart', 'the chart you last touched'));
        b.setAttribute('aria-label', (o.getAttribute('aria-label') || '').replace(/ the \S+ chart/, ' the chart'));
        b.addEventListener('click', (e) => { const p = active(), t = p && p.querySelector('.ch-tools ' + sel); if (!t) return;
          e.preventDefault(); t.click(); sync(); });
        if (sel === '.ch-tl') b.addEventListener('dblclick', () => { const t = active() && active().querySelector('.ch-tools .ch-tl'); if (t) t.dispatchEvent(new MouseEvent('dblclick')); });
        bar.appendChild(b); });
      built = true;
    }
    const pick = (ev) => { const pn = ev.target.closest && ev.target.closest('#v-charts .ms-pane'); if (pn && pn !== ACT) { ACT = pn; sync(); } };
    document.addEventListener('pointerdown', pick, true); document.addEventListener('focusin', pick);
    window.addEventListener('hashchange', () => setTimeout(sync, 60)); window.addEventListener('resize', () => setTimeout(sync, 60));
    // a layout or view change shows other panes: a cheap look once a second (a handful of panes), redrawn only when the set changed
    let seen = ''; setInterval(() => { if (document.hidden || !VCH0 || !VCH0.offsetParent) return; const v = shown(), k = v.map((x) => x.id || x.querySelector('.ms-ph b') && x.querySelector('.ms-ph b').textContent).join('|') + (built ? '' : '?');
      if (k !== seen) { seen = k; sync(); } }, 1000);
    // phone (19 Nov 2026): the drawing strip and this bar wait behind one "Draw" button so the toolbar is two short rows
    if (bar && VCH0) { const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'ch-tools-tog'; tg.id = 'ms-ch-tools-tog'; tg.setAttribute('aria-expanded', 'false');
      tg.setAttribute('aria-controls', 'ms-dr-bar ms-ch-one'); tg.setAttribute('aria-label', 'Drawing and chart tools'); tg.title = 'Drawing and chart tools'; tg.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>Draw';
      tg.addEventListener('click', () => { const on = !VCH0.hasAttribute('data-tools'); VCH0.toggleAttribute('data-tools', on); tg.setAttribute('aria-expanded', String(on)); });
      bar.insertAdjacentElement('afterend', tg); }
    window.msChartOne = () => ({ built, tools: [...bar.querySelectorAll('[data-t]')].map((b) => b.dataset.t), active: (active() && active().querySelector('.ms-ph b') || {}).textContent || null, multi: shown().length });
  }
  // ─── Keyboard order of the charts toolbar (19 Nov 2026, the type-scale pass): the toolbar is laid out with CSS `order`, so Tab
  //     went Help, Style, Indicators, Clean before the market button the eye reads first. Its element children are put in the DOM
  //     in the order they are drawn (stable for equal orders; comments stay where they are). Nothing moves on screen.
  { const SH = document.querySelector('#v-charts .sec-h');
    if (SH) { let busy = false;
      const sortBar = () => { if (busy) return; const els = [...SH.children], ord = els.map((e, i) => [parseFloat(getComputedStyle(e).order) || 0, i, e]);
        const want = ord.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); if (want.every((e, i) => e === els[i])) return;
        busy = true; want.forEach((e) => SH.appendChild(e)); busy = false; };
      const soon = () => requestAnimationFrame(sortBar);
      new MutationObserver((m) => { if (!busy && m.some((r) => r.type === 'childList')) soon(); }).observe(SH, { childList: true });
      let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(sortBar, 150); });
      soon(); setTimeout(sortBar, 1500); window.msBarOrder = () => [...SH.children].map((e) => e.id || String(e.className).split(' ')[0] || e.tagName); } }
  // ─── Drawing rail on the left and a floating favourites bar (19 Nov 2026, owner: "the drawing bar in the left and we also should be
  //     able to choose favorite and have it floated like tradingview"). Wider than 640 px the drawing tools and the chart tools leave the
  //     toolbar for a column at the charts' left edge; a phone keeps them behind "Draw". A star on a tool (hover, or right-click / long
  //     press) adds it to the favourites bar, which floats over the page and is dragged by its grip. Display only: the bar's buttons
  //     press the rail's own buttons, so no tool works differently. localStorage ms-dr-fav { tools, on, x, y } (this device).
  { const VC = document.getElementById('v-charts'), G4 = VC && VC.querySelector('.ms-grid4'), DB = document.getElementById('ms-dr-bar'), CO = document.getElementById('ms-ch-one');
    const FK = 'ms-dr-fav', rd = () => { try { const o = JSON.parse(localStorage.getItem(FK) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
    let F = rd(); if (!Array.isArray(F.tools)) F.tools = []; F.tools = F.tools.filter((k) => typeof k === 'string').slice(0, 20); if (F.on == null) F.on = true;
    const wr = () => { try { localStorage.setItem(FK, JSON.stringify(F)); } catch (e) {} };
    if (VC && G4 && DB && CO) {
      const ph = { db: document.createComment('dr-bar'), co: document.createComment('ch-one') }; DB.before(ph.db); CO.before(ph.co);
      const row = document.createElement('div'); row.className = 'ch-row'; const rail = document.createElement('div'); rail.className = 'ch-rail'; rail.id = 'ms-rail';
      rail.setAttribute('role', 'toolbar'); rail.setAttribute('aria-orientation', 'vertical'); rail.setAttribute('aria-label', 'Drawing and chart tools');
      const col = document.createElement('div'); col.className = 'ch-col'; G4.before(row); row.append(rail, col); col.appendChild(G4);
      const favBtn = document.createElement('button'); favBtn.type = 'button'; favBtn.className = 'rl-fav'; favBtn.id = 'ms-rail-fav';
      favBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
      // the tool a button stands for: a drawing tool, the magnet, or a chart tool of the one-chart bar
      const keyOf = (b) => b.hasAttribute('data-mag') ? 'mag' : b.hasAttribute('data-dt') ? 'dt:' + b.dataset.dt : b.dataset.t ? 'ct:' + b.dataset.t : null;
      const btnOf = (k) => k === 'mag' ? DB.querySelector('[data-mag]') : k.startsWith('dt:') ? DB.querySelector(`[data-dt="${k.slice(3)}"]`) : CO.querySelector(`[data-t="${k.slice(3)}"]`);
      const nameOf = (b) => (b.getAttribute('aria-label') || b.title || '').replace(/ \(.*/, '');
      const wide = window.matchMedia('(min-width: 641px)');
      function place() { if (wide.matches) { if (DB.parentNode !== rail) { rail.prepend(DB); CO.after(favBtn); } VC.classList.add('has-rail'); }
        else { if (DB.parentNode === rail) { ph.db.after(DB); favBtn.remove(); } VC.classList.remove('has-rail'); } stars(); fav(); }
      // a star on every tool of the rail (a span inside the button; the capture listener below keeps its click from pressing the tool)
      function stars() { [...rail.querySelectorAll('.dr-bar button'), ...CO.querySelectorAll('[data-t]')].forEach((b) => { const k = keyOf(b); if (!k) return;
          let s = b.querySelector(':scope > .rl-star'); if (!s) { s = document.createElement('span'); s.className = 'rl-star'; s.setAttribute('aria-hidden', 'true'); b.appendChild(s); }
          const on = F.tools.includes(k); if (s.classList.contains('on') !== on) s.classList.toggle('on', on); if (b.classList.contains('is-fav') !== on) b.classList.toggle('is-fav', on); });
        const n = F.tools.length;
        favBtn.title = n ? (F.on ? 'Hide the favourites bar' : 'Show the favourites bar') + ` (${n} tool${n > 1 ? 's' : ''})` : 'Favourites: hover a tool and tap its star (or right-click it) to add it';
        favBtn.setAttribute('aria-label', n ? (F.on ? 'Hide the favourites bar' : 'Show the favourites bar') : 'Favourites bar: no favourites yet');
        const pr = String(!!(n && F.on)); if (favBtn.getAttribute('aria-pressed') !== pr) favBtn.setAttribute('aria-pressed', pr); }
      function toggleFav(k) { if (!k) return; const i = F.tools.indexOf(k); if (i >= 0) F.tools.splice(i, 1); else { F.tools.push(k); F.on = true; } wr(); stars(); fav(); }
      [rail, CO].forEach((el) => { el.addEventListener('click', (e) => { const s = e.target.closest && e.target.closest('.rl-star'); if (!s) return; e.preventDefault(); e.stopPropagation(); toggleFav(keyOf(s.closest('button, a'))); }, true);
        el.addEventListener('contextmenu', (e) => { if (!wide.matches) return; const b = e.target.closest && e.target.closest('.dr-bar button, .ch-one [data-t]'); if (!b) return; e.preventDefault(); toggleFav(keyOf(b)); }); });
      favBtn.addEventListener('click', () => { if (!F.tools.length) { const n = document.getElementById('ms-dr-note'); if (n) { n.textContent = 'Hover a tool on the left and tap its star (or right-click it) to add it to your favourites.'; setTimeout(() => { if (n.textContent.startsWith('Hover a tool')) n.textContent = ''; }, 5000); } return; }
        F.on = !F.on; wr(); stars(); fav(); });
      // the floating favourites bar
      const FB = document.createElement('div'); FB.className = 'ms-fav'; FB.id = 'ms-dr-fav'; FB.setAttribute('role', 'toolbar'); FB.setAttribute('aria-label', 'Favourite drawing tools'); FB.hidden = true;
      VC.appendChild(FB);
      const clamp = () => { const r = FB.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
        let x = Number.isFinite(F.x) ? F.x : Math.max(12, W / 2 - r.width / 2), y = Number.isFinite(F.y) ? F.y : 90;
        x = Math.min(Math.max(4, x), Math.max(4, W - r.width - 4)); y = Math.min(Math.max(4, y), Math.max(4, H - r.height - 4)); FB.style.left = x + 'px'; FB.style.top = y + 'px'; };
      function fav() { const show = wide.matches && F.on && F.tools.length > 0 && !VC.hidden; FB.hidden = !show; if (!show) return;
        const ks = F.tools.filter((k) => btnOf(k)), sig = ks.join('|');
        if (FB.dataset.sig !== sig) { FB.dataset.sig = sig;
          FB.innerHTML = '<span class="fv-grip" title="Drag to move" aria-hidden="true"></span>' + ks.map((k) => { const b = btnOf(k), sv = b.querySelector('svg');
            const cls = k.startsWith('ct:') ? ` class="ch-b ${k.slice(4)}"` : '';   // a chart tool's icon is drawn by its own class (.ch-b::before)
            return `<button type="button"${cls} data-fk="${k.replace(/"/g, '&quot;')}" title="${nameOf(b).replace(/"/g, '&quot;')}" aria-label="${nameOf(b).replace(/"/g, '&quot;')}">${sv ? sv.outerHTML : ''}${k === 'mag' ? '<small></small>' : ''}</button>`; }).join(''); }
        mirror(); clamp(); }
      function mirror() { if (FB.hidden) return; FB.querySelectorAll('[data-fk]').forEach((f) => { const b = btnOf(f.dataset.fk); if (!b) return;
        const on = String(b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on')); if (f.getAttribute('aria-pressed') !== on) f.setAttribute('aria-pressed', on);
        if (f.dataset.fk === 'mag') { const s = b.querySelector('small'), t = f.querySelector('small'); if (s && t && t.textContent !== s.textContent) t.textContent = s.textContent; if (f.title !== b.title) f.title = b.title; } }); }
      FB.addEventListener('click', (e) => { const f = e.target.closest('[data-fk]'); if (!f) return; const b = btnOf(f.dataset.fk); if (b) { b.click(); requestAnimationFrame(mirror); } });
      FB.addEventListener('contextmenu', (e) => { const f = e.target.closest('[data-fk]'); if (!f) return; e.preventDefault(); toggleFav(f.dataset.fk); });
      { let d = null; const g = (e) => e.target.closest && e.target.closest('.fv-grip');
        FB.addEventListener('pointerdown', (e) => { if (!g(e)) return; e.preventDefault(); const r = FB.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top }; FB.setPointerCapture(e.pointerId); FB.classList.add('drag'); });
        FB.addEventListener('pointermove', (e) => { if (!d) return; F.x = e.clientX - d.dx; F.y = e.clientY - d.dy; clamp(); });
        const end = () => { if (!d) return; d = null; FB.classList.remove('drag'); const r = FB.getBoundingClientRect(); F.x = r.left; F.y = r.top; wr(); };
        FB.addEventListener('pointerup', end); FB.addEventListener('pointercancel', end); }
      let raf = 0; const soon = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; stars(); fav(); }); };
      if (window.MutationObserver) { new MutationObserver((ms) => { if (ms.every((m) => m.target.classList && (m.target.classList.contains('rl-star') || m.target === favBtn) || [...(m.addedNodes || [])].every((x) => x.classList && x.classList.contains('rl-star')) && m.type === 'childList' && m.addedNodes.length)) return; soon(); })
          .observe(rail, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
        new MutationObserver(fav).observe(VC, { attributes: true, attributeFilter: ['hidden'] }); }
      // a fullscreen Charts view keeps the bar inside it (it is a child of #v-charts); a resize keeps it on the screen
      window.addEventListener('resize', () => { if (!FB.hidden) clamp(); });
      if (wide.addEventListener) wide.addEventListener('change', place); else if (wide.addListener) wide.addListener(place);
      place();
      window.msRail = () => ({ inRail: DB.parentNode === rail, favs: F.tools.slice(), on: !!F.on, bar: !FB.hidden, at: FB.hidden ? null : { x: parseFloat(FB.style.left), y: parseFloat(FB.style.top) },
        tools: [...rail.querySelectorAll('.dr-bar button'), ...CO.querySelectorAll('[data-t]')].map(keyOf).filter(Boolean), top: CO.parentNode && CO.parentNode.classList.contains('sec-h') });
      window.msRailFav = toggleFav;
    }
  }

  // ─── Council: Analyst, Trader and Coach (always-on data from the council-data branch) ───
  const CDATA = window.MS_CDATA;
  var councilReady;
  const COUNCIL = { at: 0 };
  // the signed-in page asked for the trades and never got them: say so, never "nothing is open" or "nothing closed" (23 Dec 2026)
  window.msLost = () => !PUB && ((!!COUNCIL.at && !COUNCIL.trades && !window.MS_OBS_CLOSED) || !!window.MS_OBS_LOST);
  // a hyphen written as a minus sign in the council's own text ("-0.46R", "t -3.4") is shown with the minus glyph the page's own
  // figures use; dates (2026-11-07), ranges (2004-26), arrows (->) and list bullets are left alone. Display only.
  const mnTxt = (s) => String(s).replace(/(^|[\s(=:,;])-(?=\.?\d)/g, '$1−');
  function md(src) {   // small, safe markdown: headings, bullets, bold, paragraphs, simple tables (Analyst's live-rule check)
    const out = []; let list = false, tbl = null;
    const inl = (x) => mnTxt(esc(x)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s.,;:)!?]|$)/g, '$1<i>$2</i>').replace(/`(.+?)`/g, '<code>$1</code>');   // _italic_ (word-bounded, so snake_case stays)
    // columns whose body cells are all plain numbers (+1.2R, 41%, 3,979.4, —) are right-aligned in tabular figures (layout only)
    const numC = (i) => tbl.length > 1 && tbl.slice(1).every((r) => /^(?:[+\-−]?\$?[\d,.]+(?:%|R| ?pts?)?|—|-|)$/.test(String(r[i] || '').replace(/\*\*|`/g, '').trim())) && tbl.slice(1).some((r) => /\d/.test(r[i] || ''));
    const endTbl = () => { if (!tbl) return; const N = tbl[0].map((_, i) => numC(i)); out.push(`<div class="c-md-tw" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${tbl[0].map((c, i) => `<th${N[i] ? ' class="n"' : ''}>${inl(c)}</th>`).join('')}</tr></thead><tbody>${tbl.slice(1).map((r) => `<tr>${r.map((c, i) => `<td${N[i] ? ' class="n"' : ''}>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); tbl = null; };
    String(src || '').split(/\r?\n/).forEach((line) => {
      if (/^\s*<!--.*-->\s*$/.test(line)) return;   // markers (e.g. the Trader's live-rule block)
      if (/^\s*\|.*\|\s*$/.test(line)) { if (list) { out.push('</ul>'); list = false; } const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) (tbl = tbl || []).push(cells); return; }
      endTbl();
      const t = inl(line);
      if (/^\s*[-*] /.test(line)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${t.replace(/^\s*[-*] /, '')}</li>`); return; }
      if (list) { out.push('</ul>'); list = false; }
      if (/^### /.test(line)) out.push(`<h5>${t.slice(4)}</h5>`);
      else if (/^## /.test(line)) out.push(`<h4>${t.slice(3)}</h4>`);
      else if (/^# /.test(line)) out.push(`<h3>${t.slice(2)}</h3>`);
      else if (line.trim()) out.push(`<p>${t}</p>`);
    });
    endTbl(); if (list) out.push('</ul>');
    return out.join('');
  }
  // The Analyst's brief and the Coach's AI review ran to about 14,000 px on Council → Research (20 Nov 2026): each "## " section of
  // the rendered markdown folds to its heading (details.c-mdf); the title and the lines before the first section stay open.
  // Open state is kept in memory for the visit only (MDF, by box id and heading).
  const MDF = new Set();
  // "Ready right now" lists every Ready market (20 on 20 Nov 2026): the first six show, the rest behind one button (memory only)
  let RDY_ALL = false;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#ms-c-ready .c-rbtn'); if (!b) return; RDY_ALL = !RDY_ALL;
    const u = b.closest('ul'); u.toggleAttribute('data-all', RDY_ALL); b.setAttribute('aria-expanded', String(RDY_ALL)); b.textContent = RDY_ALL ? 'Show fewer' : `Show all ${u.querySelectorAll('li:not(.c-rmore)').length}`; });
  function mdFold(html, box) {
    const parts = String(html).split('<h4>'); if (parts.length < 2) return html;
    return parts[0] + parts.slice(1).map((p) => { const i = p.indexOf('</h4>'), h = p.slice(0, i), body = p.slice(i + 5);
      const k = box + '|' + h.replace(/<[^>]+>/g, '');
      return `<details class="c-mdf" data-mdf="${esc(k)}"${MDF.has(k) ? ' open' : ''}><summary><h4>${h}</h4></summary><div class="c-mdf-b">${body}</div></details>`; }).join('');
  }
  document.addEventListener('toggle', (e) => { const d = e.target; if (!d.matches || !d.matches('details.c-mdf')) return; d.open ? MDF.add(d.dataset.mdf) : MDF.delete(d.dataset.mdf); }, true);
  const ago = (t) => { const d = Date.now() / 1000 - t; return d < 90 ? 'just now' : d < 3600 ? `${Math.round(d / 60)} min ago` : d < 86400 ? `${Math.round(d / 3600)} h ago` : `${Math.round(d / 86400)} d ago`; };
  async function loadCouncil() {
    if (!document.getElementById('v-council') || window.msBootGate) return;   // under the first-load sign-in card the app sleeps
    const GUEST_FILES = ['trades.json', 'snapshot.json', 'research/replay-2w.json', 'research.json'];   // same list as GUEST_OK in api/data.js
    // one request per file per load (11 Nov): window.msData shares it with the sign-in card and the other panes, and the head has
    // already asked for the four files the home strip needs
    const get = (f, json) => PUB && window.MS_API && !GUEST_FILES.includes(f) ? Promise.resolve(null) : json ? window.msData.json(f) : window.msData.text(f);
    const anP = get('reviews/analyst.json', 1);   // Analyst post-mortems of live losses (shown on the loss review; owner reviews win)
    // m30m1 (M30 → M1) fires on the same M1 entry as the gold scalp: the same trade recorded twice; count it once (6 Nov)
    const once = (trades) => { if (!Array.isArray(trades)) return trades; const seen = new Set(trades.filter((x) => x.k !== 'm30m1').map((x) => `${x.market}|${x.side}|${x.opened}|${x.entry}`)); return trades.filter((x) => x.k !== 'm30m1' || !seen.has(`${x.market}|${x.side}|${x.opened}|${x.entry}`)); };
    const all = [get('trades.json', 1), get('config.json', 1), get('coach.json', 1), get('snapshot.json', 1), Promise.resolve(null), Promise.resolve(null), Promise.resolve(COUNCIL.backtest || null), get('research/replay-2w.json', 1), get('research.json', 1), Promise.resolve(COUNCIL.shadowRp || null), get('reviews/losses.json', 1), get('ctrader/mirror.json', 1), get('health.json', 1), get('ctrader/symbols.json', 1)];
    // first load (11 Nov): the home strip and the open positions read four of the fourteen files (trades, snapshot, the system
    // replay, the research trackers); they are drawn as soon as those are in, the rest of the council follows when every file is.
    // Later refreshes swap the whole set at once, as before.
    if (!COUNCIL.at && !COUNCIL.early) { const [t0, s0, rp0, rs0] = await Promise.all([all[0], all[3], all[7], all[8]]);
      if (!COUNCIL.at) { COUNCIL.early = Date.now(); Object.assign(COUNCIL, { trades: Array.isArray(t0) ? once(t0) : null, snap: s0 && s0.at ? s0 : null, replay: rp0, research: Array.isArray(rs0) ? rs0 : null }); try { renderActive(); } catch (e) {} } }
    // the analyst's and the reviewer's notes (analysis/latest.md, reviews/latest.md) are no longer read by any pane: not fetched (5 Dec 2026)
    // the 30-day replay and the shadow replay (300 KB) feed one table and one calendar button: asked for when those are opened (23 Dec 2026, lateFile)
    let [trades, config, coach, snap, analysis, review, backtest, replay, research, shadowRp, lossRev, mirror, health, specs] = await Promise.all(all);
    // 23 Dec 2026: a refresh that fails keeps what the page already read (one failed download every trade away and Home said "No trade of ours
    // is open"); a file of the wrong shape counts as a failed one. window.msLost says when the trades were never read at all.
    { const list = (v, k) => (Array.isArray(v) ? v : COUNCIL[k] || null), obj = (v, k) => (v && typeof v === 'object' && !Array.isArray(v) ? v : COUNCIL[k] || null);
      trades = Array.isArray(trades) ? once(trades) : COUNCIL.trades || null; research = list(research, 'research'); config = obj(config && config.buf != null ? config : null, 'config'); coach = obj(coach, 'coach'); snap = obj(snap && snap.at ? snap : null, 'snap');
      replay = obj(replay, 'replay'); mirror = obj(mirror, 'mirror'); health = obj(health, 'health'); specs = obj(specs, 'specs'); }
    if (!trades && !COUNCIL.retry) COUNCIL.retry = setTimeout(() => { COUNCIL.retry = 0; loadCouncil(); }, 45e3);   // nothing read yet: again soon, not in five minutes
    if (lossRev && lossRev.reviews) rvMerge(lossRev);
    COUNCIL.anRev = ((await anP) || {}).reviews || {};
    Object.assign(COUNCIL, { trades, config, coach, snap, analysis, review, backtest, replay, research, shadowRp, mirror, health, specs, shRpRows: null, at: Date.now() });
    councilAlerts(trades);
    if (config) {
      CFG.buf = Math.min(0.25, Math.max(0.10, +config.buf || 0.15)); CFG.minRR = +config.minRR || 1.2; CFG.minRisk = Math.min(1.2, Math.max(0.4, +config.minRisk || 0.6)); CFG.paused = config.paused || {};
      const m1 = panes['1m']; if (m1 && m1.bars) topDown();
    }
    renderCouncil();
    try { if (window.MS_BOOK_NOW) window.MS_BOOK_NOW(COUNCIL.coach, COUNCIL.config); } catch (e) {}   // a 6-hourly reading older than the owner's live / shadow decision follows it at once (display only)
    try { window.MS_COUNCIL = COUNCIL; document.dispatchEvent(new CustomEvent('ms:council')); } catch (e) {}   // edge scoreboard (#ms-sb) reads the same copy
  }
  // the lists that said "could not be loaded" are drawn again when the data is back, and the other way round
  { let was = false; const again = () => { const l = window.msLost(); if (l === was) return; was = l; try { renderActive(); renderCalendar(); } catch (e) {} };
    document.addEventListener('ms:council', again); document.addEventListener('ms:obs', again); }
  // the Data chip's per-market list (renderCouncil re-draws the status line on every load, so the open state lives in COUNCIL.dhOpen)
  { const st = document.getElementById('ms-c-status'); if (st) st.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-dh]'); if (!b) return;
    COUNCIL.dhOpen = !COUNCIL.dhOpen; b.setAttribute('aria-expanded', String(COUNCIL.dhOpen)); const l = b.nextElementSibling; if (l && l.classList.contains('c-dh-list')) l.hidden = !COUNCIL.dhOpen; }); }
  // Tell the user when the always-on Trader opens or closes a trade (scored trades only, once each)
  function councilAlerts(trades) {
    if (!Array.isArray(trades)) return;
    let seen = null; try { seen = JSON.parse(localStorage.getItem('msCouncilSeen') || 'null'); } catch (e) {}
    const first = !seen; seen = seen || {};
    const fmtT = (x, v) => fmtI(v, { dec: x.dec != null ? x.dec : 2 });
    trades.filter((x) => !x.shadow && (!PUB || SYS_K.includes(x.k))).forEach((x) => {   // guests: the main system only, and no system name (gName)
      const st = x.status === 'pending' ? 'open' : x.status, prev = seen[x.id], gName = PUB ? 'Paper trade' : `${x.name} ${x.pair}`, gT = PUB && x.tp1 != null;   // gT: guests read the target their trade card shows
      if (prev === st) return;
      seen[x.id] = st;
      if (first) return;                                  // first visit: just remember what's there
      if (st === 'open' && !prev) notify(`Council opened ${x.label} ${x.side}`, `${gName}: entry ${fmtT(x, x.entry)}, stop ${fmtT(x, x.stop)}, ${x.t1 == null ? 'no fixed target (trend exit)' : gT ? `target ${fmtT(x, x.tp1)}` : `target ${fmtT(x, x.t1)}${x.rr != null ? ` (${x.rr}R)` : ''}`}.`);
      else if (['win', 'loss', 'be'].includes(st)) notify(`Council ${st === 'win' ? 'won' : st === 'loss' ? 'lost' : 'closed at break-even'} on ${x.label}`, `${gName} ${x.side}: ${st === 'win' ? '+' + x.R : st === 'loss' ? '−1' : '0'}R.`);
    });
    try { localStorage.setItem('msCouncilSeen', JSON.stringify(seen)); } catch (e) {}
  }
  // P&L calendar: the trades closed each local day, their total R and count; tap a day for its trades
  const CAL = { y: null, m: null, sel: null, mk: 'all', src: (() => { try { const v = localStorage.getItem('msCalSrc'); return v === 'all' || v === 'obs' ? v : 'sys'; } catch (e) { return 'sys'; } })(), picked: false };
  // NQ setups that are part of our system: the New York open run only (4 Nov: it held on 3 years of NQ futures; the open sweeps did not). The others were
  // retired on the same 1-minute test and their records are not counted here.
  const NQ_SYS = ['nyflip'], nqSys = (x) => x.market !== 'nq' || NQ_SYS.includes(x.session);
  const SYS_K = ['replica', 'mosha-bo', 'mcycle', 'trend', 'gtrend', 'gtrend5', 'gtl', 'geg', 'gmp'];
  // guests: our main system only (6 Nov, owner): live system trades + the system's replay + NQ forward paper, no shadow trades
  // One way to write an R figure in the Home and Council templates (11 Nov): a sign, the minus glyph, two decimals ("−1.00R",
  // never "-1R" beside "−1.05R"); rTxt(v, 1) for the few one-decimal totals. A value that is not a number reads "—".
  const rTxt = (v, d = 2) => { v = +v; if (!isFinite(v)) return '—'; const z = Math.abs(v) < 0.5 * Math.pow(10, -d); return `${z ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}R`; };
  // a planned reward:risk is not a result: "target 2.00R", never "2R" or "+2.00R" (trade chart dialog, 12 Nov)
  const rrTxt = (v) => (v == null || v === '' || !isFinite(+v) ? '—' : `target ${(+v).toFixed(2)}R`);
  // 1R of a trade = the risk it OPENED with (12 Nov 2026, moved-stop audit; a copy of council/fills.mjs openRisk, compared by
  // tests/moved-stop-audit.test.mjs): once a trail or break-even has moved the stop, |entry - stop| is not 1R any more (a stop at
  // the entry divided by zero: "+InfinityR now"). null = unknown: the figure is left out.
  const risk0 = (x) => { if (!x) return null; const pos = (d) => (Number.isFinite(d) && d > 0 ? d : null); if (+x.r0 > 0) return +x.r0; if (!(x.trailMoved || x.beMoved)) return pos(Math.abs(x.entry - x.stop)); if (x.stop0 != null && Number.isFinite(+x.stop0)) return pos(Math.abs(x.entry - x.stop0)); if (x.k === 'nq-open' && x.tp1 != null && Number.isFinite(+x.tp1)) return pos(Math.abs(x.tp1 - x.entry) / 2); return null; };
  // forward (paper, as it happened) against replay (backtest over past candles) in a list of closed system trades: the Trades
  // pane and the Home tile say both apart, so a backtest total is never read as traded profit
  const fwdSplit = (closed) => { const mk = (a) => ({ n: a.length, w: a.filter((x) => x.status === 'win').length, R: a.reduce((q, x) => q + (+x.R || 0), 0), from: a.length ? Math.min(...a.map((x) => x.opened || Infinity)) : null });
    return { fwd: mk(closed.filter((x) => !x.replay)), rp: mk(closed.filter((x) => x.replay)) }; };
  // "as of" stamps of the Council cards: day, time and the time zone in words, and "stale" said in words once the reading is
  // older than twice its writer's cadence (the cards used to show a bare "11 Nov, 12:01" whatever its age)
  const stampTxt = (iso, everyH, now = Date.now()) => { const d = new Date(iso); if (isNaN(d)) return '';
    const txt = d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }), ageH = (now - d) / 36e5;
    return everyH && ageH > 2 * everyH ? `Stale: ${txt}, ${ageH >= 48 ? Math.round(ageH / 24) + ' days' : Math.round(ageH) + ' h'} old (written every ${everyH} h)` : txt; };
  // a calendar day / week cell holds six characters at 12 px on a 390 px phone (12 Nov 2026): "−9.87R" fits, "−12.34R" was cut
  // off. From 10R one decimal ("−12.3R"), from 100R none ("−137R"); the cell's aria-label and the day's detail keep two decimals.
  const calR = (v) => { v = +v; if (!isFinite(v)) return '—'; const a = Math.abs(v); return rTxt(v, a >= 99.95 ? 0 : a >= 9.995 ? 1 : 2); };
  window.MS_HC = { rTxt, rrTxt, fwdSplit, stampTxt, calR, mnTxt: (s) => mnTxt(s) };
  const sysClosed = () => { const ok = (x) => !x.shadow && ['win', 'loss', 'be'].includes(x.status) && x.closed && x.R != null;
    const live = (COUNCIL.trades || []).filter((x) => SYS_K.includes(x.k) && ok(x)), rp = ((COUNCIL.replay && COUNCIL.replay.trades) || []).filter((x) => nqSys(x) && ok(x));
    const nqF = (COUNCIL.research || []).filter((x) => x.k === 'nq-open' && nqSys(x) && ok(x)); const seen = new Set();
    return live.concat(rp, nqF).filter((x) => !seen.has(x.id) && seen.add(x.id)); };
  // Guests keep only the main system in memory (11 Nov 2026): the guest files hold every book, with system names, notes and block
  // reasons, and the page used to draw all of it into its hidden views (shadow trades with "Blocked by: …", the scanner's setups and
  // their rule text). For the public role whatever the loader stores in COUNCIL passes through these filters first: main-system rows
  // only (the rows sysClosed / activeTrades / renderGuest read), each cut to the fields the guest page draws; the snapshot keeps
  // prices only. The guest numbers do not change (tests/qa-sweep.test.mjs runs these filters).
  const GUEST_F = ['id', 'market', 'label', 'dec', 'k', 'session', 'side', 'entry', 'stop', 't1', 'tp1', 'rr', 'r0', 'size', 'opened', 'filled', 'closed', 'checked', 'status', 'R', 'replay', 'paper', 'addOf', 'card'];
  const guestRow = (x) => { const o = {}; for (const f of GUEST_F) if (x[f] !== undefined) o[f] = x[f]; return o; };
  const GUEST_DATA = {
    trades: (v) => Array.isArray(v) ? v.filter((x) => x && !x.shadow && SYS_K.includes(x.k)).map(guestRow) : v,
    research: (v) => Array.isArray(v) ? v.filter((x) => x && !x.shadow && x.k === 'nq-open' && nqSys(x)).map(guestRow) : v,
    replay: (v) => v && Array.isArray(v.trades) ? { from: v.from, to: v.to, trades: v.trades.filter((x) => x && !x.shadow && nqSys(x)).map(guestRow) } : v,
    snap: (v) => v && v.markets ? { at: v.at, nqLast: v.nqLast, markets: Object.fromEntries(Object.entries(v.markets).map(([k, m]) => [k, { label: m.label, name: m.name, price: m.price, dec: m.dec, open: m.open, setups: [] }])) } : v,
  };
  if (PUB) for (const [key, cut] of Object.entries(GUEST_DATA)) { let val; Object.defineProperty(COUNCIL, key, { enumerable: true, configurable: true, get: () => val, set: (v) => { val = cut(v); } }); }
  // On the site the server already cuts the guest files (api/_guestcut.js, 11 Nov 2026: same rows, same fields) and names no
  // system: a main-system row arrives with k 'main', an opaque id, and `card` on a gold trade the trade card may show. The
  // filters above still run (the GitHub Pages copy reads the whole public files).
  if (PUB) SYS_K.push('main');
  const GCAL = { y: null, m: null };
  function renderGuestCal() {
    const el = document.getElementById('g-cal'); if (!el || !PUB) return;
    const L = sysClosed(), byDay = new Map(), key = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
    for (const x of L) { const k = key(x.closed); byDay.set(k, (byDay.get(k) || 0) + x.R); }
    const now = new Date(); if (GCAL.y === null) { GCAL.y = now.getFullYear(); GCAL.m = now.getMonth(); }
    const first = new Date(GCAL.y, GCAL.m, 1), days = new Date(GCAL.y, GCAL.m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
    const fR = (v) => { const a = Math.abs(v).toFixed(2); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    let html = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-h">${d}</div>`).join('') + '<div class="cal-d out"></div>'.repeat(lead), mR = 0, up = 0, dn = 0;
    const gMax = Math.max(1, ...Array.from({ length: days }, (_, i) => Math.abs(byDay.get(`${GCAL.y}-${GCAL.m}-${i + 1}`) || 0)));
    for (let d = 1; d <= days; d++) {
      const k = `${GCAL.y}-${GCAL.m}-${d}`, has = byDay.has(k), R = byDay.get(k) || 0, isT = now.getFullYear() === GCAL.y && now.getMonth() === GCAL.m && now.getDate() === d; const isF = new Date(GCAL.y, GCAL.m, d) > now;
      if (has) { mR += R; if (R > 0) up++; else if (R < 0) dn++; }
      html += `<div style="--heat:${has ? Math.min(1, Math.abs(R) / gMax).toFixed(2) : 0}" class="cal-d ${has ? (R > 0 ? 'win' : R < 0 ? 'loss' : '') : ''}${isT ? ' today' : ''}${isF ? ' fut' : ''}" aria-label="${d}: ${has ? fR(R) : 'no trades'}"><span class="cn">${d}</span>${has ? `<span class="cr">${calR(R)}</span>` : ''}</div>`;
    }
    el.innerHTML = html;
    document.getElementById('g-cal-m').innerHTML = `${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}${up + dn ? ` <small class="cal-mt ${mR > 0 ? 'pos' : mR < 0 ? 'neg' : ''}">${fR(mR)}</small>` : ''}`;
    const n = up + dn, sum = document.getElementById('g-cal-sum');
    // which days are a backtest is said with its date (11 Nov 2026; it read "days before the live start come from its replay")
    const fw0 = Math.min(...L.filter((x) => !x.replay).map((x) => x.closed)), fwD = isFinite(fw0) ? new Date(fw0 * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const src = `Main system only, paper trades. ${fwD ? `Days before ${fwD} come from a replay of its rules on past candles (a backtest), not from trades that were taken.` : 'Every day here comes from a replay of its rules on past candles (a backtest).'}`;
    if (sum) sum.innerHTML = !COUNCIL.trades ? (COUNCIL.at ? 'The results could not be loaded right now.' : 'Loading results…') : n ? `Month: <b class="${mR >= 0 ? 'pos' : 'neg'}">${fR(mR)}</b> · ${up} green day${up === 1 ? '' : 's'}, ${dn} red. ${src}` : `No closed trades of the main system this month. ${src}`;
    renderGuestCurve();
  }
  // Guest results as a picture (9 Nov 2026): cumulative R of the main system (sysClosed) over the last 90 days, a step line drawn
  // at the card's pixel width (text stays 12 px), zero line, high / low / now on the right; redrawn on resize, skipped when unchanged
  const GCV = { sig: '', on: false };
  // the window's rows counted apart: replayed on past candles (rows carrying replay: true) against taken forward on paper
  const guestSplit = (L) => { const part = (rows) => ({ n: rows.length, R: rows.reduce((q, x) => q + x.R, 0), from: rows.length ? Math.min(...rows.map((x) => x.closed)) : null }); return { rp: part(L.filter((x) => x.replay)), fw: part(L.filter((x) => !x.replay)) }; };
  function renderGuestCurve() {
    const el = document.getElementById('g-curve'), plot = document.getElementById('g-cv-plot'); if (!el || !plot || !PUB) return;
    // redrawn when the plot gets or changes its size, not only on a window resize (11 Nov 2026): results that arrived before the guest
    // section had a width left "Loading results…" on screen until the next data load, five minutes later
    if (!GCV.on) { GCV.on = true; let raf = 0; const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderGuestCurve); }; addEventListener('resize', again, { passive: true }); if (window.ResizeObserver) new ResizeObserver(again).observe(plot); }
    const now = Date.now() / 1000, t0 = now - 90 * 86400, fR = (v, d = 1) => { const a = Math.abs(v).toFixed(d); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    const L = COUNCIL.trades ? sysClosed().filter((x) => x.closed >= t0 && x.closed <= now + 60).sort((a, b) => a.closed - b.closed) : null;
    const W = Math.round(plot.clientWidth), H = Math.round(plot.clientHeight); if (!W || !H) return;
    const sig = `${W}x${H}|${L ? L.length : COUNCIL.at ? 'x' : '-'}|${L && L.length ? L[L.length - 1].id + L.reduce((q, x) => q + x.R, 0).toFixed(3) : ''}|${Math.floor(now / 3600)}`;
    if (sig === GCV.sig) return; GCV.sig = sig;
    const net = document.getElementById('g-cv-net'), st = document.getElementById('g-cv-st'), kEl = document.getElementById('g-cv-k'), note = document.getElementById('g-cv-note');
    if (!L) { if (COUNCIL.at) { st.textContent = 'The results could not be loaded right now. The page tries again every few minutes.'; plot.setAttribute('aria-label', 'Results could not be loaded'); } return; }
    const NOTE = 'Cumulative result in R: each closed trade adds what it made or lost in units of its risk. Paper only, no real money.';
    if (!L.length) { net.textContent = '0.0R'; net.className = ''; st.textContent = 'No closed trades in the last 90 days.'; plot.setAttribute('aria-label', 'No closed trades in the last 90 days'); plot.innerHTML = ''; if (kEl) kEl.textContent = 'Last 90 days'; if (note) note.textContent = NOTE; return; }
    // 11 Nov 2026: the window mixes a replay of the rules on past candles (a backtest) with the trades taken forward on paper, and it
    // was all called "paper trades". The two are now counted apart, drawn apart (replay dashed) and named.
    const split = guestSplit(L);
    let c = 0, peak = 0, dip = 0; const pts = [[t0, 0]];
    for (const x of L) { c += x.R; pts.push([x.closed, c]); peak = Math.max(peak, c); dip = Math.min(dip, c - peak); }
    pts.push([now, c]);
    const wins = L.filter((x) => x.R > 0).length, lo = Math.min(0, ...pts.map((q) => q[1])), hi = Math.max(0, ...pts.map((q) => q[1]));
    net.textContent = fR(c); net.className = c > 0 ? 'pos' : c < 0 ? 'neg' : '';
    st.innerHTML = `<span><b>${L.length}</b> trades${split.rp.n ? ` (<b>${split.fw.n}</b> forward, <b>${split.rp.n}</b> replay)` : ''}</span><span><b>${Math.round((100 * wins) / L.length)}%</b> won</span><span>deepest dip <b>${fR(dip)}</b></span>`;
    const padR = 58, padT = 10, padB = 24, iw = W - padR, ih = H - padT - padB, span = (hi - lo) || 1;
    const X = (t) => ((t - t0) / (now - t0)) * iw, Y = (v) => padT + (1 - (v - lo) / span) * ih;
    let d = `M0,${Y(0).toFixed(1)}`, dRp = '', dFw = ''; for (let i = 1; i < pts.length; i++) { const seg = `H${X(pts[i][0]).toFixed(1)}V${Y(pts[i][1]).toFixed(1)}`, from = `M${X(pts[i - 1][0]).toFixed(1)},${Y(pts[i - 1][1]).toFixed(1)}`;
      d += seg; if ((L[i - 1] || L[L.length - 1]).replay) dRp += from + seg; else dFw += from + seg; }   // step i belongs to trade i-1; the run to "now" takes the last trade's kind
    const area = `${d}H${iw.toFixed(1)}V${Y(0).toFixed(1)}Z`, tone = c >= 0 ? 'up' : 'dn';
    const dS = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    if (kEl) kEl.textContent = split.rp.n && split.fw.n ? 'Last 90 days · backtest replay + forward paper trades' : split.rp.n ? 'Last 90 days · backtest replay' : 'Last 90 days · forward paper trades';
    if (note) note.textContent = `${NOTE}${split.rp.n ? ` Dashed line: ${split.rp.n} trade${split.rp.n === 1 ? '' : 's'} from a replay of the rules on past candles (a backtest, not trades that were taken), ${fR(split.rp.R)}.` : ''}${split.fw.n ? ` Solid line: ${split.fw.n} trade${split.fw.n === 1 ? '' : 's'} taken forward on paper since ${dS(split.fw.from)}, ${fR(split.fw.R)}.` : ' No trade has been taken forward in this window yet.'} Past results do not predict future ones.`;
    // where the forward record starts
    const fx = split.rp.n && split.fw.n ? X(split.fw.from) : null, mark = fx == null ? '' : `<line class="g-cv-fw" x1="${fx.toFixed(1)}" x2="${fx.toFixed(1)}" y1="${padT}" y2="${padT + ih}"/>`;   // the two line styles are named in the note under the plot (labels inside the plot sat on the line)
    // month starts along the bottom
    let ticks = ''; for (let m = new Date(t0 * 1000); ; ) { m = new Date(m.getFullYear(), m.getMonth() + 1, 1); const t = m / 1000; if (t > now) break; const x = X(t); if (x < 24 || x > iw - 24) continue;
      ticks += `<line class="g-cv-grid" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${padT}" y2="${padT + ih}"/><text class="g-cv-ax" x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle">${m.toLocaleDateString(undefined, { month: 'short' })}</text>`; }
    const lab = (v, cls) => `<text class="g-cv-ax ${cls || ''}" x="${W - 4}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fR(v)}</text>`;
    const yLabels = [[hi, ''], [lo, '']].filter(([v]) => Math.abs(Y(v) - Y(c)) > 16 && Math.abs(Y(v) - Y(0)) > 16 && v !== 0);
    plot.setAttribute('aria-label', `Cumulative result over the last 90 days: ${fR(c)} from ${L.length} closed trades, ${Math.round((100 * wins) / L.length)}% won, deepest dip ${fR(dip)}. ${split.rp.n} from a backtest replay (${fR(split.rp.R)}), ${split.fw.n} taken forward on paper (${fR(split.fw.R)}).`);
    plot.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false">${ticks}
      <line class="g-cv-zero" x1="0" x2="${iw}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/><path class="g-cv-area ${tone}" d="${area}"/>${mark}${dRp ? `<path class="g-cv-line g-cv-rp ${tone}" d="${dRp}"/>` : ''}${dFw ? `<path class="g-cv-line ${tone}" d="${dFw}"/>` : ''}
      <circle class="g-cv-dot ${tone}" cx="${iw.toFixed(1)}" cy="${Y(c).toFixed(1)}" r="3.5"/>${Math.abs(Y(c) - Y(0)) > 16 ? lab(0) : ''}${yLabels.map(([v]) => lab(v)).join('')}<text class="g-cv-ax g-cv-now ${tone}" x="${W - 4}" y="${(Y(c) + 4).toFixed(1)}" text-anchor="end">${fR(c)}</text></svg>`;
  }
  ['g-cal-prev', 'g-cal-next'].forEach((id, i) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => { GCAL.m += i ? 1 : -1; if (GCAL.m < 0) { GCAL.m = 11; GCAL.y--; } if (GCAL.m > 11) { GCAL.m = 0; GCAL.y++; } renderGuestCal(); }); });   // live paper systems: the gold replica, Mosha BO (gold), crypto trend (BTC, ETH, SOL, XRP)
  function renderCalendar() {
    const el = document.getElementById('ms-cal'); if (!el) return;
    if (!PUB && window.MS_OBS_WAIT) { document.getElementById('ms-cal-sum').textContent = 'Reading the closed trades…'; return; }   // msRenderToday draws it once they are read
    if (window.msLost && window.msLost()) { document.getElementById('ms-cal-sum').textContent = 'The closed trades could not be loaded. The page keeps trying.'; return; }
    // 7 Nov (owner: "our main edge looks horrible"): the calendar defaults to the main systems; "+ Shadow" adds the shadow
    // book and its back-filled replay (research/shadow-replay.json, about -1,200R Jun-Oct), which the live rules block
    // 23 Dec 2026: the council trades Obsidian since 4 Dec, so an account that may see it opens on its closed forward trades (the calendar was empty)
    const canObs = !PUB && Array.isArray(window.MS_OBS_CAL) && window.MS_OBS_CAL.length > 0, obs = canObs && (CAL.src === 'obs' || !CAL.picked);
    { const sg = document.querySelector('.cal-src'); if (sg) { sg.classList.toggle('has-obs', canObs); sg.querySelectorAll('[data-src]').forEach((x) => { const on = x.dataset.src === (obs ? 'obs' : CAL.src === 'obs' ? 'sys' : CAL.src); if (x.dataset.src === 'obs') x.hidden = !canObs; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); } }
    const withSh = !obs && CAL.src === 'all';
    const withRp = !obs;   // replays always on the calendar (owner, 6 Nov: fill the months before live)
    // backtest replay of the shadow setups (research/shadow-replay.json, compact rows), labelled shadow + replay
    if (withSh) lateFile('shadowRp', 'research/shadow-replay.json', renderCalendar);
    if (withSh && !COUNCIL.shRpRows) { const S = COUNCIL.shadowRp; COUNCIL.shRpRows = S && S.rows ? S.rows.map(([market, k, side, opened, closed, R, rr], i) => { const ki = (S.kinfo || {})[k] || [k, '', ''], mi = (S.mk || {})[market] || [market.toUpperCase(), 2]; return { id: `bt-${market}-${k}-${opened}-${i}`, market, label: mi[0], dec: mi[1], k, name: ki[0], pair: ki[1], h: ki[2], side, opened, filled: opened, closed, R, rr, status: R > 0 ? 'win' : R < 0 ? 'loss' : 'be', shadow: true, replay: true, bt: true }; }) : []; }
    // 6 Dec 2026: the backtest replay of a system that is switched off (config.systemsOff: NQ open run, Gold trend fast, Gold
    // momentum pullback ... since 3 Dec) is no longer added to the month; its forward paper trades stay, they happened
    const sysOff = (COUNCIL.config && Array.isArray(COUNCIL.config.systemsOff)) ? COUNCIL.config.systemsOff : [], nqOff = sysOff.includes('nq-open');
    const rp = withRp ? ((COUNCIL.replay && COUNCIL.replay.trades) || []).filter(nqSys).filter((x) => !sysOff.includes(x.k)) : [];
    const mkSel = CAL.mk || 'all';
    // forward NQ trades the Trader records on paper each New York session (research.json, k 'nq-open')
    const nqF = withRp ? (COUNCIL.research || []).filter((x) => x.k === 'nq-open' && nqSys(x) && ['win', 'loss', 'be'].includes(x.status) && x.closed && x.R != null).map((x) => ({ ...x, pair: 'M1', paper: true, forward: true })) : [];
    const done = (obs ? window.MS_OBS_CAL : (COUNCIL.trades || []).filter((x) => ['win', 'loss', 'be'].includes(x.status) && x.closed && x.R != null && (withSh || !x.shadow) && (x.shadow || SYS_K.includes(x.k))).concat(rp, nqF, withSh ? COUNCIL.shRpRows || [] : []))
      .filter((x) => mkSel === 'all' || (mkSel === 'pairs' ? x.market !== 'xau' && x.market !== 'nq' : x.market === mkSel));
    const key = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
    const byDay = new Map(); for (const x of done) { const k = key(x.closed); (byDay.get(k) || byDay.set(k, []).get(k)).push(x); }
    const now = new Date(); if (CAL.y === null) { CAL.y = now.getFullYear(); CAL.m = now.getMonth(); }
    const first = new Date(CAL.y, CAL.m, 1), days = new Date(CAL.y, CAL.m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
    const fR = (v) => { const a = Math.abs(v).toFixed(2); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    let html = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-h">${d}</div>`).join('') + '<div class="cal-h cal-wkh">Week</div>' + '<div class="cal-d out"></div>'.repeat(lead);
    let mR = 0, mN = 0, up = 0, dn = 0, best = null, worst = null, wkR = 0, wkN = 0, wkI = 0;
    window.CAL_MAX = Math.max(1, ...Array.from({ length: days }, (_, i) => Math.abs((byDay.get(`${CAL.y}-${CAL.m}-${i + 1}`) || []).reduce((a, x) => a + x.R, 0))));
    for (let d = 1; d <= days; d++) {
      const k = `${CAL.y}-${CAL.m}-${d}`, arr = byDay.get(k) || [], R0 = arr.reduce((a, x) => a + x.R, 0), heat = arr.length ? Math.min(1, Math.abs(R0) / (window.CAL_MAX || 1)) : 0, R = arr.reduce((a, x) => a + x.R, 0);
      if (arr.length) { mR += R; mN += arr.length; if (R > 0) up++; else if (R < 0) dn++; if (!best || R > best.R) best = { d, R }; if (!worst || R < worst.R) worst = { d, R }; }
      const cls = arr.length ? (R > 0 ? 'win' : R < 0 ? 'loss' : '') : '', isT = now.getFullYear() === CAL.y && now.getMonth() === CAL.m && now.getDate() === d; const isF = new Date(CAL.y, CAL.m, d) > now;
      const col = (lead + d - 1) % 7; wkR += R; wkN += arr.length;
      html += `<button type="button" style="--heat:${heat.toFixed(2)}" class="cal-d ${cls}${isT ? ' today' : ''}${isF ? ' fut' : ''}${col >= 5 ? ' we' : ''}${CAL.sel === k ? ' sel' : ''}" data-day="${k}" aria-label="${d}: ${arr.length ? `${fR(R)}, ${arr.length} trades` : 'no trades'}"><span class="cn">${d}</span>${arr.length ? `<span class="cr">${calR(R)}</span>${(() => { const q = arr.filter((x) => x.market === 'nq'); if (!q.length || mkSel === 'nq') return ''; const v = q.reduce((a, x) => a + x.R, 0); return `<span class="cq">NQ <b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${calR(v)}</b></span>`; })()}${(() => { const q = arr.filter((x) => x.shadow); if (!q.length || q.length === arr.length) return q.length ? '<span class="cq">all shadow</span>' : ''; const v = q.reduce((a, x) => a + x.R, 0); return `<span class="cq">shadow <b class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${calR(v)}</b></span>`; })()}<span class="ct"><span class="nw">${arr.length} trade${arr.length > 1 ? 's' : ''}</span> <span class="nw ct-w">${arr.filter((x) => x.status === 'win').length} won</span></span>` : ''}</button>`;
      if (col === 6 || d === days) { if (col < 6) html += '<div class="cal-d out"></div>'.repeat(6 - col); wkI++;
        html += `<div class="cal-wk ${wkN ? (wkR > 0 ? 'win' : wkR < 0 ? 'loss' : '') : 'none'}" aria-label="Week ${wkI}: ${wkN ? `${fR(wkR)}, ${wkN} trades` : 'no trades'}"><span class="cn">W${wkI}</span>${wkN ? `<span class="cr">${calR(wkR)}</span><span class="ct">${wkN} trade${wkN > 1 ? 's' : ''}</span>` : '<span class="ct">—</span>'}</div>`; wkR = 0; wkN = 0; }
    }
    el.innerHTML = html;
    document.getElementById('ms-cal-m').innerHTML = `${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}${mN ? ` <small class="cal-mt ${mR > 0 ? 'pos' : mR < 0 ? 'neg' : ''}" title="Month total over ${mN} trades">${fR(mR)}</small>` : ''}`;
    const inM = (x) => { const d = new Date(x.closed * 1000); return d.getFullYear() === CAL.y && d.getMonth() === CAL.m; }, rpM = rp.concat(nqF).filter((x) => mkSel === 'all' || x.market === mkSel).filter(inM);
    const rpTxt = [['xau', 'gold replica (research, replay)'], ['nq', nqOff ? 'NQ New York open run (its paper record, stopped 3 Dec 2026)' : 'NQ New York open run (paper, replay + forward)']].map(([mk, nm]) => { const a = rpM.filter((x) => x.market === mk); return a.length ? `${nm} ${fR(a.reduce((q, x) => q + x.R, 0))} over ${a.length}` : ''; }).filter(Boolean).join(', ');
    document.getElementById('ms-cal-sum').innerHTML = mN ? `Month: <b class="${mR >= 0 ? 'pos' : 'neg'}">${fR(mR)}</b> over ${mN} trades · ${up} green day${up === 1 ? '' : 's'}, ${dn} red · best day ${best.d} ${first.toLocaleDateString('en-GB', { month: 'short' })} (${fR(best.R)}), worst day ${worst.d} ${first.toLocaleDateString('en-GB', { month: 'short' })} (${fR(worst.R)}). ${obs ? 'Obsidian\'s forward paper trades, before costs' : withSh ? 'Live and shadow trades' : 'Main systems only (switch to + Shadow for the shadow book)'}${(() => { const a = (withSh ? (COUNCIL.shRpRows || []) : []).filter((x) => mkSel === 'all' || (mkSel === 'pairs' ? x.market !== 'xau' && x.market !== 'nq' : x.market === mkSel)).filter(inM); return a.length ? `, the shadow setups' backtest replay (${a.length} trades, ${fR(a.reduce((q, x) => q + x.R, 0))}; live shadow trades start 1 Nov)` : ''; })()}${rpM.length ? `, plus ${rpM.some((x) => !x.forward) ? `the replay of our systems (${plainDay(COUNCIL.replay && COUNCIL.replay.from)} – ${plainDay(COUNCIL.replay && COUNCIL.replay.to)}, backtest)` : 'paper records'}: ${rpTxt}` : ''}. 1R = the risk of one trade.` : `No closed ${withSh ? '' : 'live '}trades this month.`;
    const sel = CAL.sel && byDay.get(CAL.sel);
    const dw = document.getElementById('ms-cal-dayw');
    if (dw) dw.hidden = !sel;
    if (sel) {
      const [yy, mm, dd] = CAL.sel.split('-').map(Number), tot = sel.reduce((a, x) => a + x.R, 0), w = sel.filter((x) => x.R > 0).length;
      document.getElementById('ms-cal-dayh').innerHTML = `<b>${new Date(yy, mm, dd).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · <span class="${tot > 0 ? 'pos' : tot < 0 ? 'neg' : ''}">${fR(tot)}</span> · ${sel.length} trade${sel.length > 1 ? 's' : ''}, ${w} won</b><button type="button" id="ms-cal-dayx" aria-label="Close the day">Close</button>`;
    }
    document.getElementById('ms-cal-day').innerHTML = sel ? sel.slice().sort((a, b) => a.opened - b.opened).map((x) => `<li${x.bt || x.obs ? '' : ` data-tid="${esc(x.id)}" tabindex="0" title="Show this trade on a chart"`}${x.shadow ? ' class="sh"' : ''}>${x.shadow ? '<span class="tag">shadow</span>' : ''}<span>${ftime(x.opened + TZ)}</span><b>${esc(x.label)}</b><span class="chip ${x.side}">${x.side.toUpperCase()}</span><span>${(PUB ? '' : esc(x.name))}</span><b class="${x.R > 0 ? 'pos' : x.R < 0 ? 'neg' : ''}">${x.status === 'be' ? 'break-even' : fR(x.R)}</b><small>${x.bt ? (x.rr != null ? `Target ${x.rr}R · backtest` : 'Trend · backtest') : `Entry ${fmtI(x.entry, { dec: x.dec ?? 2 })} · stop ${fmtI(x.stop, { dec: x.dec ?? 2 })} · target ${x.t1 == null ? 'none (trend exit)' : fmtI(x.t1, { dec: x.dec ?? 2 })}`} · closed ${ftime(x.closed + TZ)}${x.exit ? ` (${esc(x.exit)})` : ''}${x.shadow ? ' · shadow' : ''}${x.replay ? ` · replay${x.paper ? ', paper setup' : ''}` : x.forward ? ' · paper, live forward' : ''}</small></li>`).join('') : '';
  }
  ['ms-cal-prev', 'ms-cal-next'].forEach((id, i) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => { CAL.m += i ? 1 : -1; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } CAL.sel = null; renderCalendar(); }); });
  ['ms-cal-sh', 'ms-cal-rp'].forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener('change', renderCalendar); });
  { const g = document.getElementById('ms-cal'); if (g) g.addEventListener('click', (ev) => { const d = ev.target.closest('[data-day]'); if (!d) return; CAL.sel = CAL.sel === d.dataset.day ? null : d.dataset.day; renderCalendar();
      const dw = document.getElementById('ms-cal-dayw'); if (CAL.sel && dw && !dw.hidden) dw.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }
  { const sg = document.querySelector('.cal-seg'); if (sg) sg.addEventListener('click', (ev) => { const b = ev.target.closest('[data-mk]'); if (!b) return; CAL.mk = b.dataset.mk; CAL.sel = null;
      sg.querySelectorAll('[data-mk]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); renderCalendar(); }); }
  { const sg = document.querySelector('.cal-src'); if (sg) { const set = (v) => sg.querySelectorAll('[data-src]').forEach((x) => { const on = x.dataset.src === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); set(CAL.src);
      sg.addEventListener('click', (ev) => { const b = ev.target.closest('[data-src]'); if (!b) return; CAL.src = b.dataset.src; CAL.picked = true; CAL.sel = null; try { localStorage.setItem('msCalSrc', CAL.src); } catch (e) {} set(CAL.src); renderCalendar(); }); } }
  { const dw = document.getElementById('ms-cal-dayw'); if (dw) dw.addEventListener('click', (ev) => { if (ev.target.id === 'ms-cal-dayx') { CAL.sel = null; renderCalendar(); } }); }
  // Active trades: every open trade the system has placed (live gold trades, NQ paper trades), with floating R
  function activeTrades() {
    const live = (COUNCIL.trades || []).filter((x) => !x.shadow && (x.status === 'open' || x.status === 'pending'));
    // NQ open run = our system (paper); the other NQ sessions (80% rule, SD trackers, London sweep) are research trackers, listed but not counted
    const nq = (COUNCIL.research || []).filter((x) => x.k === 'nq-open' && x.status === 'open').map((x) => ({ ...x, paper: true, tracker: !nqSys(x) }));
    return live.concat(nq).sort((a, b) => b.opened - a.opened);
  }
  function nowPrice(x) {
    if (x.market === instKey) { const m1 = panes['1m']; if (m1 && m1.bars && m1.bars.length) return m1.bars[m1.bars.length - 1].close; }
    const nl = COUNCIL.snap && COUNCIL.snap.nqLast; if (x.market === 'nq') return nl && nl.at >= (x.opened || 0) ? nl.price : null;   // the Trader's last NQ=F candle (~10 min late)
    const m = COUNCIL.snap && COUNCIL.snap.markets && COUNCIL.snap.markets[x.market]; return m && m.price ? m.price : null;
  }
  function renderActive() {
    const el = document.getElementById('ms-active'); if (!el) return;
    const A0 = activeTrades(), fR = (v) => { const a = Math.abs(v).toFixed(2); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    const shOn = true;   // shadow trades always listed and counted in the float, labelled shadow (owner, 6 Nov)
    const SI = stopInfo();   // 6 Dec 2026: a trade of a stopped system says so, the blocking rules' codes stay in its tooltip
    const SHO = shOn ? (COUNCIL.trades || []).filter((x) => x.shadow && (x.status === 'open' || x.status === 'pending')).sort((a, b) => b.opened - a.opened) : [];
    const A = A0.concat(SHO), cnt = (x) => !x.shadow && !x.tracker, A1 = A0.filter(cnt);
    let tot = 0, risk = 0, pct = 0, shTot = 0, shN = 0;
    // grouped by market + side (6 Nov, owner): one row per group with the total floating result and lots, the trades in a dropdown
    const ACC = 50000, CONTRACT = (x) => x.market === 'xau' ? 100 : x.market === 'nq' ? 1 : ['btc', 'eth', 'sol', 'xrp'].includes(x.market) ? 1 : 100000;
    const pctOf = (x) => (x.k === 'trend' || x.k === 'gtrend') ? 0.5 : 0.25;
    const items = A.length ? A.map((x) => {
      const s = x.side === 'sell' ? -1 : 1, r0 = risk0(x), size = x.size || 1, px = nowPrice(x), d = { dec: x.dec != null ? x.dec : 2 };
      const fl = px != null && x.status === 'open' && r0 ? (px - x.entry) * s / r0 * size : null; if (fl != null && (cnt(x) || x.shadow)) { tot += fl; pct += fl * ((x.k === 'trend' || x.k === 'gtrend') ? 0.5 : 0.25); } if (fl != null && x.shadow) { shTot += fl; shN++; }
      const stopR = r0 ? (x.stop - x.entry) * s / r0 : -1; if (cnt(x)) risk += Math.max(0, -stopR) * size;
      const age = Math.max(0, Date.now() / 1000 - (x.filled || x.opened)), ageT = age < 3600 ? `${Math.round(age / 60)} min` : age < 172800 ? `${(age / 3600).toFixed(1)} h` : `${Math.round(age / 86400)} days`;   // 6 Dec 2026: "35 days", not "828.4 h"
      const mark = x.tp1 != null ? x.tp1 : x.t1, trail = (x.k === 'trend' || /^gtrend/.test(x.k)) ? (x.addOf ? 'second unit: own 5 ATR stop, leaves with the first trade on its channel-midpoint close' : x.exitRule === 'mid' ? `out on a daily close under ${fmtI(x.midStop, { dec: x.dec ?? 2 })} (channel midpoint)` : x.trailMoved ? `stop trails ${x.kATR || (/^gtrend/.test(x.k) ? 2 : 4)} ATR, locks ${fR(stopR)}` : `stop trails ${x.kATR || (/^gtrend/.test(x.k) ? 2 : 4)} ATR from each daily close`) : x.trail ? (x.addOf ? (x.trailMoved ? `trails with the first trade, stop locks ${fR(stopR)}` : 'trails with the first trade after its +4R') : x.trailMoved ? `trailing, stop locks ${fR(stopR)}` : `trailing from +${x.trail[0]}R`) : '';
      const lots = r0 ? ACC * pctOf(x) / 100 * size / (r0 * CONTRACT(x)) : 0, usd = fl == null ? null : fl * ACC * pctOf(x) / 100;
      return { x, fl, lots, usd, html: `<li data-tid="${esc(x.id)}" tabindex="0" title="Show this trade on a chart" class="${x.shadow ? 'sh' : ''}"><span class="chip ${x.side}">${x.side.toUpperCase()}</span>`
        + `<span class="a-t"><b>${esc(x.label)}</b> ${PUB ? '' : esc(x.name)}${x.shadow ? (SI.shOff || SI.cob ? `<span class="tag" title="A shadow trade from before the stop, managed to its exit with its stop${x.blockedBy && x.blockedBy.length ? '. Blocked by: ' + esc(x.blockedBy.join(', ')) : ''}">shadow · stopped ${SI.shOff ? '3 Dec 2026' : esc(SI.cobDay)}, runs to its exit</span>` : `<span class="tag" title="Blocked by: ${esc((x.blockedBy || []).join(', '))}">shadow${x.blockedBy && x.blockedBy.length ? ' · ' + esc(x.blockedBy.join(', ')) : ''}</span>`) : ''}${x.tracker ? '<span class="tag" title="A research tracker (not our system): recorded to judge the idea, not counted">tracker</span>' : x.paper ? '<span class="tag">paper</span>' : ''}${x.addOf ? `<span class="tag" title="${x.k === 'trend' ? 'Second unit added when a daily close was +1R above the first entry; its own 5 ATR stop' : /^gtrend/.test(x.k) ? 'Second unit added when a daily close was +1R above the first entry; same ratcheting stop' : 'Second unit added at the add level, stop at the first entry'}">add</span>` : ''}${!x.paper && !x.shadow && SI.cob ? `<span class="tag" title="The council trades the Obsidian desk since ${esc(SI.cobDay)}; this trade was opened before and runs to its exit with its stop">stopped ${esc(SI.cobDay)}, runs to its exit</span>` : !x.paper && !SYS_K.includes(x.k) && !(x.shadow && (SI.shOff || SI.cob)) ? '<span class="tag" title="Opened by the earlier council strategies, still managed to its exit">older strategy</span>' : ''}${size !== 1 ? `<span class="tag">${size}× size</span>` : ''}${x.status === 'pending' ? '<span class="tag">waiting fill</span>' : ''}</span>`
        + `<span class="a-r ${fl == null ? '' : fl >= 0 ? 'pos' : 'neg'}">${fl == null ? '—' : fR(fl)}</span>`
        + `<span class="a-d">Entry ${fmtI(x.entry, d)} · stop ${fmtI(x.stop, d)} · ${(x.k === 'trend' || /^gtrend/.test(x.k)) ? 'no fixed target' : `${x.tp1 != null ? `${Math.round(Math.abs(x.tp1 - x.entry) / (r0 || 1))}R mark` : x.trail ? `trail from +${x.trail[0]}R at` : 'target'} ${fmtI(x.tp1 != null ? x.tp1 : x.trail ? x.entry + s * x.trail[0] * r0 : mark, d)}`}${px != null ? ` · now ${fmtI(px, d)}${x.market === 'nq' ? ' (10 min delayed)' : ''}` : ''} · open ${ageT}${x.mfe ? ` · best +${(+x.mfe).toFixed(2)}R` : ''}${trail && !PUB ? ` · ${trail}` : ''}</span>${(() => { const tgt = x.tp1 != null ? x.tp1 : mark; if (px == null || x.status !== 'open' || tgt == null || x.k === 'trend' || x.k === 'gtrend' || tgt === x.stop) return '';
          const f = (v) => Math.max(0, Math.min(1, (v - x.stop) / (tgt - x.stop))), pPx = f(px), pEn = f(x.entry);
          return `<span class="a-m" role="img" aria-label="Price is ${Math.round(pPx * 100)}% of the way from stop to target"><i class="a-m-e" style="left:${(pEn * 100).toFixed(1)}%"></i><i class="a-m-p ${pPx >= pEn ? 'up' : 'dn'}" style="left:${(pPx * 100).toFixed(1)}%"></i></span>`; })()}</li>` };
    }) : [];
    const fmtL = (v) => v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3), fUsd = (v) => `${v >= 0 ? '+' : '−'}$${Math.abs(v).toFixed(0)}`;
    const OPEN = (window.ACT_OPEN = window.ACT_OPEN || new Set()), byG = (L) => { const M = new Map(); for (const it of L) { const g = `${it.x.market}|${it.x.side}`; if (!M.has(g)) M.set(g, []); M.get(g).push(it); } return M; }, groups = byG(items);
    const rows = (M) => [...M.entries()].map(([g, L]) => {
      if (L.length === 1) return L[0].html;
      const x0 = L[0].x, flN = L.filter((i) => i.fl != null), fl = flN.reduce((a, i) => a + i.fl, 0), usd = flN.reduce((a, i) => a + i.usd, 0), lots = L.reduce((a, i) => a + i.lots, 0);
      const nSh = L.filter((i) => i.x.shadow).length, nWait = L.filter((i) => i.x.status === 'pending').length;
      return `<li class="grp"><details data-g="${esc(g)}"${OPEN.has(g) ? ' open' : ''}><summary><span class="chip ${x0.side}">${x0.side.toUpperCase()}</span>`
        + `<span class="a-t"><b>${esc(x0.label)}</b> ${L.length} trades${nSh ? ` <span class="tag">${nSh} shadow</span>` : ''}${nWait ? ` <span class="tag">${nWait} waiting fill</span>` : ''}</span>`
        + `<span class="a-r ${flN.length ? (fl >= 0 ? 'pos' : 'neg') : ''}">${flN.length ? fR(fl) : '—'}</span>`
        + `<span class="a-d">${['btc', 'eth', 'sol', 'xrp'].includes(x0.market) ? `${lots >= 100 ? Math.round(lots).toLocaleString() : fmtL(lots)} ${x0.market.toUpperCase()}` : `${fmtL(lots)} lots`} total <small>(on $50k at the sizing guide)</small>${flN.length ? ` · floating <b class="${usd >= 0 ? 'pos' : 'neg'}">${fUsd(usd)}</b>` : ''}<span class="a-tap"> · tap to see the ${L.length} trades</span></span></summary>`
        + `<ul class="c-act sub">${L.map((i) => i.html).join('')}</ul></details></li>`;
    }).join('');
    // 23 Dec 2026: the shadow records of the stopped systems are one folded line; each still runs to its exit with its stop
    const old = SI.shOff || SI.cob ? items.filter((i) => i.x.shadow) : [], now = old.length ? items.filter((i) => !i.x.shadow) : items;
    const fold = old.length ? `<li class="grp old"><details data-g="old"${OPEN.has('old') ? ' open' : ''}><summary><span class="chip old">OLD</span><span class="a-t"><b>${old.length} paper trade${old.length === 1 ? '' : 's'}</b> of stopped systems</span><span class="a-r ${shN ? (shTot >= 0 ? 'pos' : 'neg') : ''}">${shN ? fR(shTot) : '—'}</span><span class="a-d">Opened before ${SI.shOff ? '3 Dec 2026' : esc(SI.cobDay)}; each runs to its exit with its stop<span class="a-tap"> · tap to see them</span></span></summary><ul class="c-act sub">${rows(byG(old))}</ul></details></li>` : '';
    const none = SI.cob ? `<li class="empty">No trade of the council's own systems is open: it trades the Obsidian desk since ${esc(SI.cobDay)}.<span class="obs-only"> <a href="#obsidian" style="white-space:nowrap">Open Obsidian</a></span></li>` : null;
    const lost = window.msLost() ? '<li class="empty">The open trades could not be loaded, so this list may be missing some. The page keeps trying; every trade keeps its stop meanwhile.</li>' : '';
    el.innerHTML = lost ? lost + (items.length ? rows(byG(now)) + fold : '') : items.length ? (now.length ? rows(byG(now)) : none || '') + fold : none && !PUB ? none : (PUB ? '<li class="empty">No open trades right now.</li>' : '<li class="empty">No open trades right now. The live paper book is Gold trend (a daily close above the 20-day high) and Gold daily engulf (a buy zone that fills); the other systems are followed as shadows, in the Shadow list.</li>');
    el.querySelectorAll('details[data-g]').forEach((dEl) => dEl.addEventListener('toggle', () => { if (dEl.open) OPEN.add(dEl.dataset.g); else OPEN.delete(dEl.dataset.g); }));
    const sum = document.getElementById('ms-active-sum');
    const trk = A0.length - A1.length;
    if (sum) sum.innerHTML = A0.length ? `${A1.length} open${trk ? ` + ${trk} tracker` : ''}${SHO.length ? ` + ${SHO.length} shadow` : ''} · at risk ${risk.toFixed(1)}R · floating <b class="${tot >= 0 ? 'pos' : 'neg'}">${fR(tot)}</b>${SHO.length ? ` <small>(shadow ${fR(shTot)})</small>` : ''}` : SHO.length ? `${SHO.length} shadow open · floating <b class="${tot >= 0 ? 'pos' : 'neg'}">${fR(tot)}</b>` : '';
    const ho = document.getElementById('ms-hdr-open');
    if (ho) { const fp = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
      // shadow trades (when "Shadow too" is on) count in the float like any other trade, labelled as shadow (6 Nov, owner)
      const shLab = shOn && SHO.length ? `<span class="ho-sh" title="Includes ${SHO.length} open shadow trade${SHO.length > 1 ? 's' : ''} (setups a rule blocked, followed on paper), floating ${fR(shTot)}"> +${SHO.length} shadow</span>` : '';
      ho.innerHTML = (A1.length || shLab) ? `<b>${A1.length}</b><span class="ho-l"> open</span>${shLab} · <span class="${tot >= 0 ? 'pos' : 'neg'}"><span class="ho-l">${fR(tot)} · </span>${fp(pct)}</span>` : '<b>0</b><span class="ho-l"> open</span>'; }
    const h = document.getElementById('h-active'); if (h) h.innerHTML = (A1.length || SHO.length) ? `${A1.length} open${SHO.length ? ` + ${SHO.length} shadow` : ''} · floating <b class="${tot >= 0 ? 'pos' : 'neg'}">${fR(tot)}</b>` : 'none open';
    window.FLOAT = { tot, pct, open: A1.length, sh: SHO.length, risk, liveTot: items.filter((i) => !i.x.shadow && cnt(i.x) && i.fl != null).reduce((a, i) => a + i.fl, 0) };
    try { window.MS_LIVE = { items: items.map((i) => ({ x: i.x, fl: i.fl, usd: i.usd, px: nowPrice(i.x) })), trades: COUNCIL.trades, snap: COUNCIL.snap, inst: instKey, at: Date.now() }; document.dispatchEvent(new CustomEvent('ms:live')); } catch (e) {}
    if (PUB) { renderGuest(); renderToday(); }
    // Home: the biggest open positions (by size of the floating result), one row per market + side
    const hl = document.getElementById('h-act-list');
    if (hl) {
      const G2 = [...groups.entries()].map(([g, L]) => { const flN = L.filter((i) => i.fl != null); return { x: L[0].x, n: L.length, sh: L.filter((i) => i.x.shadow).length, fl: flN.length ? flN.reduce((a, i) => a + i.fl, 0) : null, id: L[0].x.id }; })
        .sort((a, b) => Math.abs(b.fl || 0) - Math.abs(a.fl || 0));
      hl.innerHTML = G2.length ? G2.slice(0, 7).map((g) => `<li data-tid="${esc(g.id)}" tabindex="0" title="${g.n > 1 ? 'Open the first of these trades on a chart' : 'Show this trade on a chart'}"><span class="chip ${g.x.side}">${g.x.side.toUpperCase()}</span><b>${esc(g.x.label)}</b><span class="h-act-n">${[g.n > 1 ? `${g.n} trades` : PUB ? '' : esc(g.x.name || ''), g.sh ? (g.sh === g.n ? 'shadow' : g.sh + ' shadow') : ''].filter(Boolean).join(' · ')}</span><span class="h-act-r ${g.fl == null ? '' : g.fl >= 0 ? 'pos' : 'neg'}">${g.fl == null ? 'waiting' : fR(g.fl)}</span></li>`).join('')
        + (G2.length > 7 ? `<li class="h-act-more"><a href="#council/overview">${G2.length - 7} more</a></li>` : '')
        : '<li class="empty">No open positions right now.</li>';
    }
    renderToday();
  }
  setInterval(() => { try { renderActive(); } catch (e) {} }, 15e3);
  // header elevation once the page scrolls (6 Nov design pass)
  { let raf = 0; addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; document.documentElement.classList.toggle('is-scrolled', scrollY > 4); }); }, { passive: true }); }
  // Guest chart (6 Nov, owner): H4 gold candles with one system trade drawn as an entry line, a stop zone and a target zone
  const GV = { chart: null, series: null, ov: null, bars: null, at: 0, off: 0, busy: false };
  // guests see one page (8 Nov, owner): the charts first, the gold trade, results, calendar and invitation under them
  // 5 Dec 2026: the Desk's Charts view is gone (X Charts is the charts): the guest page stands on its own again (#v-guest),
  // nothing is moved under the charts
  if (PUB) {
    // "↓ Gold trade and results" (11 Nov 2026): as a plain #g-setup link it changed the address, which the page takes for a new view and
    // answers by scrolling back to the top, so the link did nothing. It now scrolls there itself and leaves the address alone.
    document.addEventListener('click', (ev) => { const a = ev.target.closest && ev.target.closest('a.g-back'); if (!a) return; const to = document.getElementById('g-merged'); if (!to) return; ev.preventDefault();
      to.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const h = to.querySelector('.h-head'); if (h) { h.tabIndex = -1; try { h.focus({ preventScroll: true }); } catch (e) {} } }); }
  function guestCard(x, last) {
      const card = document.getElementById('g-setup');
      // a visitor must not take an old closed trade for a running one (23 Dec 2026): after a week with nothing newer the page says so. The council's settings are not served to a guest, so it reads the trade itself
      const gs = document.getElementById('g-stop'), gd = x && !['open', 'pending'].includes(x.status) ? Math.floor((Date.now() / 1000 - (x.filled || x.opened || 0)) / 86400) : 0; if (gs) gs.textContent = gd >= 7 && gd < 5000 ? `The latest one opened ${gd} days ago; none has opened since. ` : '';
      if (!card) return;
      // empty states (11 Nov 2026): the card used to vanish, leaving "The desk's gold trade" over nothing
      card.hidden = false;
      if (!x) { card.innerHTML = `<p class="g-s-note" role="status">${!COUNCIL.at ? "Loading the desk's gold trade…" : !COUNCIL.trades ? "The desk's trades could not be loaded right now. The page tries again every few minutes." : 'No gold trade is open or waiting right now. The next one appears here when the desk places it.'}</p>`; return; }
      const tgt = x.tp1 != null ? x.tp1 : x.t1, f = (v) => (+v).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), R = risk0(x), rr = tgt != null && R ? Math.abs(tgt - x.entry) / R : null;
      const fl = last != null && x.status === 'open' && R ? ((x.side === 'buy' ? 1 : -1) * (last - x.entry)) / R : null;
      const st = x.status === 'pending' ? 'Waiting for the entry' : x.status === 'open' ? 'Open now' : x.status === 'win' ? 'Closed · won' : x.status === 'loss' ? 'Closed · lost' : x.status === 'be' ? 'Closed · break-even' : 'Closed';
      const when = new Date(((x.filled || x.opened) || 0) * 1000), ago = when.getTime() ? when.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      card.hidden = false;
      card.innerHTML = `<div class="g-s-h"><span class="chip ${x.side}">${x.side === 'sell' ? 'SELL' : 'BUY'}</span><b>Gold · the desk's trade</b><span class="g-s-st ${x.status}">${st}</span>${fl != null ? `<span class="g-s-fl ${fl > 0 ? 'pos' : fl < 0 ? 'neg' : ''}">${fl > 0 ? '+' : fl < 0 ? '−' : ''}${Math.abs(fl).toFixed(2)}R floating</span>` : ''}</div>
        <div class="g-s-grid"><div><span>Entry</span><b>${f(x.entry)}</b></div><div><span>Stop</span><b class="neg">${f(x.stop)}</b></div><div><span>Target</span><b class="pos">${tgt != null ? f(tgt) : 'trails'}</b></div><div><span>Reward : risk</span><b>${rr != null ? rr.toFixed(1) + ' : 1' : '—'}</b></div></div>
        <p class="g-s-note">${ago ? `placed ${esc(ago)} · ` : ''}paper trade, one unit of risk (R) is the distance from the entry to its first stop.</p>`;
  }
  function renderGuest() {
    if (!PUB) return;
    const I = INSTRUMENTS.xau, tf = TFS.find((t) => t.id === '4h'), SYSG = ['replica', 'mosha-bo', 'mcycle', 'gtrend', 'gtrend5', 'gtl', 'geg'];
    const pool = (COUNCIL.trades || []).concat(typeof sysTrades === 'function' ? sysTrades() : []).filter((x) => x.market === 'xau' && !x.shadow && !x.replay && (SYSG.includes(x.k) || x.card) && x.entry && x.stop && !x.addOf);
    const live = pool.filter((x) => x.status === 'open' || x.status === 'pending').sort((a, b) => b.opened - a.opened);
    const x = live[0] || pool.filter((t) => t.closed).sort((a, b) => b.closed - a.closed)[0] || null;
    // the levels on the chart panes (guests see the desk's gold trade on every timeframe) and the card in words
    { const tgt = x ? (x.tp1 != null ? x.tp1 : x.t1) : null, live1 = x && (x.status === 'open' || x.status === 'pending');
      const next = live1 ? { entry: +x.entry, stop: +x.stop, t1: tgt != null ? +tgt : null, side: x.side, id: x.id, t0: +(x.filled || x.opened) || 0 } : null;
      if (JSON.stringify(next) !== JSON.stringify(G.gplan || null)) { G.gplan = next; try { Object.values(panes).forEach((P) => P.planLinesDraw && P.planLinesDraw()); } catch (e) {} } }
    guestCard(x, GV.bars && GV.bars.length ? GV.bars[GV.bars.length - 1].close + GV.off : (window.MDQ && MDQ.q && MDQ.q.xau && MDQ.q.xau.price) || null);
  }
  setInterval(() => { try { renderGuest(); } catch (e) {} }, 60e3);
  window.msRenderToday = () => { if (COUNCIL.trades || window.msLost()) { renderToday(); renderCalendar(); } };
  // Home "Today" strip (6 Nov renovation): floating now, and closed R today / this week / this month, live + shadow
  function renderToday() {
    const el = document.getElementById(PUB ? 'g-today' : 'h-today'); if (!el) return;
    if (!PUB && window.MS_OBS_WAIT) return;   // 23 Dec 2026: Home said "Nothing closed today" for 15 s, then the real result
    if (window.msLost && window.msLost()) { el.innerHTML = ''; document.dispatchEvent(new CustomEvent('ms:today')); return; }
    const fR = PUB ? (v) => { const a = Math.abs(v).toFixed(1); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; } : (v) => rTxt(v), cls = (v) => (v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : '');
    const now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()) / 1000, w0 = d0 - ((now.getDay() + 6) % 7) * 86400, m0 = new Date(now.getFullYear(), now.getMonth(), 1) / 1000;
    // 7 Nov (owner: "our main edge looks horrible"): the headline is the main systems only (sysClosed: live system trades +
    // their replays), as for guests; shadow and retired-engine trades move to the second line so they no longer drown it
    const closed = (!PUB && window.MS_OBS_CLOSED) || sysClosed(), other = PUB ? [] : (COUNCIL.trades || []).filter((x) => ['win', 'loss', 'be'].includes(x.status) && x.closed && x.R != null && !(SYS_K.includes(x.k) && !x.shadow));
    const sum = (t) => { const a = closed.filter((x) => x.closed >= t), o = other.filter((x) => x.closed >= t); return { n: a.length, R: a.reduce((q, x) => q + x.R, 0), oR: o.reduce((q, x) => q + x.R, 0), on: o.length }; };
    const F = window.FLOAT || null, D = sum(d0), W = sum(w0), M = sum(m0);
    if (!PUB && COUNCIL.trades) { try { window.MS_TODAY = { D, W, M }; document.dispatchEvent(new CustomEvent('ms:today')); } catch (e) {} }   // simple phone view (#ms-ps-js)
    const cell = (k, v, sub, c, x) => `<div class="h-kpi"><span class="h-kpi-k">${k}</span><b class="${c}">${v}</b><span class="h-kpi-s">${sub}</span>${x || ''}</div>`;
    // last 7 weekdays as small squares (green win day, red loss day, grey none), today last
    const strip = (() => { const out = []; for (let k = 0, back = 0; out.length < 7 && back < 14; back++) { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back), wd = day.getDay(); if (wd === 0 || wd === 6) continue;
        const a = day / 1000, b = a + 86400, r = closed.filter((x) => x.closed >= a && x.closed < b), R = r.reduce((q, x) => q + x.R, 0);
        out.unshift(`<i class="${r.length ? (R > 0 ? 'w' : R < 0 ? 'l' : 'f') : ''}" title="${day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}: ${r.length ? `${fR(R)}, ${r.length} closed` : 'no closed trades'}"></i>`); }
      return `<span class="h-strip" role="img" aria-label="Last 7 weekdays: ${out.length} days shown, green won, red lost">${out.join('')}</span>`; })();
    // month sparkline: cumulative R by day, zero line, ends on today
    const spark = (() => { const n = now.getDate(), ds = Array(n).fill(0); closed.filter((x) => x.closed >= m0).forEach((x) => { const d = new Date(x.closed * 1000).getDate(); if (d <= n) ds[d - 1] += x.R; });
      let c = 0; const pts = [0].concat(ds.map((v) => (c += v))); if (pts.length < 3) return '';
      const mn = Math.min(0, ...pts), mx = Math.max(0, ...pts), W = 84, H = 24, y = (v) => (H - 2 - ((v - mn) / ((mx - mn) || 1)) * (H - 4) + 1).toFixed(1);
      const d = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * W).toFixed(1)},${y(v)}`).join('');
      return `<svg class="h-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Month so far, cumulative R by day: ${fR(c)}"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="z"/><path d="${d}" class="${c >= 0 ? 'up' : 'dn'}"/></svg>`; })();
    // guests: an order still waiting for its entry is not "open" (the strip said "1 open" beside a card saying "Waiting for the entry")
    const gOpen = () => { const A = activeTrades().filter((x) => !x.tracker), o = A.filter((x) => x.status === 'open').length, w = A.length - o; return `${o} open${w ? ` · ${w} waiting for ${w === 1 ? 'its' : 'their'} entry` : ''}`; };
    // members also see the week pane, whose figures are after costs: these are before costs and say so (12 Nov)
    const sub = (S) => PUB ? `${S.n} closed` : `${S.n} system trade${S.n === 1 ? '' : 's'}, before costs${S.on ? ` · shadow ${fR(S.oR)} over ${S.on}` : ''}`;
    const prev = (window.TODAY_PREV = window.TODAY_PREV || {});
    el.innerHTML = COUNCIL.trades ? [
      PUB ? cell('Floating now', F ? fR(F.liveTot || 0) : '—', F ? gOpen() : 'loading', F ? cls(F.liveTot || 0) : '')
        : cell('Floating now', F ? fR(F.liveTot || 0) : '—', F ? `${F.open} open${F.sh ? ` · shadow ${fR((F.tot || 0) - (F.liveTot || 0))} over ${F.sh}` : ''}` : 'loading', F ? cls(F.liveTot || 0) : ''),
      cell('Today', fR(D.R), sub(D), cls(D.R), PUB ? '' : strip), cell('This week', fR(W.R), sub(W), cls(W.R)), cell('This month', fR(M.R), sub(M), cls(M.R), PUB ? '' : spark),
    ].join('') : PUB && COUNCIL.at ? '<p class="g-none" role="status">The results could not be loaded right now. The page tries again every few minutes.</p>' : '';
    // flash a figure that changed since the last render (green up, red down)
    el.querySelectorAll('.h-kpi').forEach((c) => { const k = c.querySelector('.h-kpi-k').textContent, b = c.querySelector('b'), v = parseFloat((b.textContent || '').replace('−', '-'));
      if (isFinite(v) && isFinite(prev[k]) && v !== prev[k]) { b.classList.add(v > prev[k] ? 'flash-up' : 'flash-dn'); setTimeout(() => b.classList.remove('flash-up', 'flash-dn'), 1200); }
      if (isFinite(v)) prev[k] = v; });
    if (PUB) renderGuestCal();
  }
  // Live vs expected (4 Nov): live replica R by trade number against the year replay's expectation (mean ± 1.645 SD·√n, 90%)
  // and the pause-check levels (5 Nov: −10R at 30 signals, −12R at 50)
  function renderTrack() {
    const el = document.getElementById('ms-rep-track'), txt = document.getElementById('ms-rep-track-txt'); if (!el) return;
    const C = COUNCIL, raw = (C.trades || []).filter((x) => x.k === 'replica' && x.market === 'xau' && !x.shadow && x.R != null && x.closed);
    // a gold add (second unit at +2R) is folded into its first trade so one signal = one point, like the replay
    const live = raw.filter((x) => !x.addOf).map((x) => ({ ...x }));
    for (const a of raw.filter((x) => x.addOf)) { const q = live.find((x) => x.id === a.addOf); if (q) { q.R = +(q.R + a.R).toFixed(2); q.closed = Math.max(q.closed, a.closed); } else live.push({ ...a }); }
    live.sort((a, b) => a.closed - b.closed);
    const rp = ((C.replay && C.replay.trades) || []).filter((x) => x.k === 'replica' && x.market === 'xau' && x.R != null).map((x) => x.R);
    const mu = rp.length > 50 ? rp.reduce((a, v) => a + v, 0) / rp.length : 0.197, sd = rp.length > 50 ? Math.sqrt(rp.reduce((a, v) => a + (v - mu) ** 2, 0) / rp.length) : 1.54;
    const n = live.length, N = Math.max(60, Math.ceil((n + 10) / 10) * 10), cum = [0]; live.forEach((x) => cum.push(cum.at(-1) + x.R));
    // pause check (5 Nov): a pause is proposed at or below −10R after 30 signals, −12R after 50 (flat after); the drift (CUSUM) check runs in the twice-daily review
    const KS = [[30, -10], [50, -12], [100, -12]], ks = (k) => k < 30 ? null : k >= 100 ? -12 : (() => { const j = k < 50 ? 0 : 1, [a, ya] = KS[j], [b, yb] = KS[j + 1]; return ya + (yb - ya) * (k - a) / (b - a); })();
    const lo = (k) => mu * k - 1.645 * sd * Math.sqrt(k), hi = (k) => mu * k + 1.645 * sd * Math.sqrt(k);
    const ys = cum.concat([lo(N), hi(N), -12, 2]), yMin = Math.floor(Math.min(...ys) - 1), yMax = Math.ceil(Math.max(...ys) + 1);
    const W = Math.max(280, el.clientWidth || 600), H = 190, pl = 34, pr = 10, pt = 8, pb = 22;
    const X = (k) => pl + (W - pl - pr) * k / N, Y = (v) => pt + (H - pt - pb) * (yMax - v) / (yMax - yMin);
    const K = []; for (let k = 0; k <= N; k++) K.push(k);
    const band = `M${K.map((k) => `${X(k).toFixed(1)},${Y(hi(k)).toFixed(1)}`).join('L')}L${K.slice().reverse().map((k) => `${X(k).toFixed(1)},${Y(lo(k)).toFixed(1)}`).join('L')}Z`;
    const mid = `M${X(0)},${Y(0)}L${X(N)},${Y(mu * N)}`, kl = `M${K.filter((k) => k >= 30).map((k) => `${X(k).toFixed(1)},${Y(ks(k)).toFixed(1)}`).join('L')}`;
    const path = cum.length > 1 ? `M${cum.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('L')}` : '';
    const step = (yMax - yMin) > 24 ? 10 : 5, ticks = []; for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) ticks.push(v);
    const fR = (v) => { const a = Math.abs(v).toFixed(1); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative live R by trade number">`
      + ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line-soft)" stroke-width="1"/><text x="${pl - 6}" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`).join('')
      + `<line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)" stroke-width="1"/>`
      + [0, N / 2, N].map((k) => `<text x="${X(k)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === N ? 'end' : 'middle'}">${k}${k === N ? ' trades' : ''}</text>`).join('')
      + `<path d="${band}" fill="var(--ink-faint)" fill-opacity=".14"/><path d="${mid}" stroke="var(--ink-faint)" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/>`
      + (N >= 30 ? `<path d="${kl}" stroke="var(--sell)" stroke-width="2" stroke-dasharray="6 4" fill="none"/><text x="${X(N) - 2}" y="${Y(ks(N)) - 6}" text-anchor="end" style="fill:var(--sell)">pause check</text>` : '')
      + (path ? `<path d="${path}" stroke="var(--accent)" stroke-width="2" fill="none" stroke-linejoin="round"/>` : '')
      + cum.slice(1).map((v, i) => `<circle cx="${X(i + 1)}" cy="${Y(v)}" r="${(W - pl - pr) / N >= 10 ? 4 : 2.5}" fill="var(--accent)" stroke="var(--panel)" stroke-width="2" data-i="${i}"/>`).join('')
      + `<rect x="${pl}" y="${pt}" width="${W - pl - pr}" height="${H - pt - pb}" fill="transparent" class="hit"/></svg>`
      + `<div class="tip"></div><div class="lg"><span><i style="border-color:var(--accent)"></i>Live (closed trades)</span><span><i style="border-color:var(--ink-faint);border-top-style:dashed"></i>Replay expectation, shaded 90% range</span><span><i style="border-color:var(--sell);border-top-style:dashed"></i>Kill switch (from trade 30)</span></div>`;
    const tip = el.querySelector('.tip'), hit = el.querySelector('.hit');
    const show = (ev) => { const r = el.querySelector('svg').getBoundingClientRect(), k = Math.max(0, Math.min(N, Math.round((ev.clientX - r.left - pl) / (r.width - pl - pr) * N)));
      tip.innerHTML = `Trade ${k}: ${k <= n ? `live <b>${fR(cum[k])}</b>${k ? ` (${esc(live[k - 1].side)} ${fR(live[k - 1].R)})` : ''}<br>` : ''}expected ${fR(mu * k)} (${fR(lo(k))} to ${fR(hi(k))})${ks(k) != null ? `<br>pause check ${fR(ks(k))}` : ''}`;
      tip.style.display = 'block'; const x = X(k) * r.width / W; tip.style.left = `${Math.min(Math.max(0, x - tip.offsetWidth / 2), r.width - tip.offsetWidth)}px`; tip.style.top = '-6px'; };
    hit.addEventListener('pointermove', show); hit.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
    if (txt) { const st = n === 0 ? 'No closed live trade yet.' : cum[n] < lo(n) ? `Below the expected range after ${n} trades.` : cum[n] > hi(n) ? `Above the expected range after ${n} trades.` : `Inside the expected range after ${n} trades.`;
      txt.textContent = `${st} Live ${fR(cum[n] || 0)}; the replay expects ${fR(mu * n)} (90% range ${fR(lo(n))} to ${fR(hi(n))}). Expectation from ${rp.length || 500} replay trades: ${mu >= 0 ? '+' : ''}${mu.toFixed(2)}R a trade, SD ${sd.toFixed(2)}R. Pause is proposed at or below −10R after 30 signals or −12R after 50, or on a drawdown beyond −27R (bootstrap 95th percentile −24R); a drift check (CUSUM) runs in the twice-daily review. A gold add is counted with its first trade.`; }
  }
  window.addEventListener('resize', () => { try { renderTrack(); } catch (e) {} });
  function renderReplica() {
    const C = COUNCIL, set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const L = (C.trades || []).filter((x) => x.k === 'replica' && x.market === 'xau').sort((a, b) => b.opened - a.opened);
    const done = L.filter((x) => ['win', 'loss', 'be'].includes(x.status)), R = done.reduce((a, x) => a + x.R, 0), w = done.filter((x) => x.R > 0).length;
    const fR = (v) => { const a = Math.abs(v).toFixed(2); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    { const sn = COUNCIL.snap || {}, v = sn.goldVol;
      // 6 Dec 2026: stopped systems are not described as running (config.systemsOff since 3 Dec; the council is Obsidian since 4 Dec)
      const OFF = (COUNCIL.config && Array.isArray(COUNCIL.config.systemsOff)) ? COUNCIL.config.systemsOff : [], COB = !!(COUNCIL.config && COUNCIL.config.councilObsidian && COUNCIL.config.councilObsidian.on);
      // the gate the Trader runs (research/edge/param-drift): the fixed leg (goldVolMin) when set, else the top-fifth percentile it
      // publishes as goldVolP; with both set the lower one opens the gate. Before 8 Nov this line showed the retired 1.5% leg.
      const legs = [sn.goldVolMin, sn.goldVolP].filter((x) => x != null), mn = legs.length ? Math.min(...legs) : null;
      set('ms-rep-vol', v == null ? 'Gold volatility: waiting for the Trader.' : `Gold volatility now: <b>${v.toFixed(2)}%</b> average daily range${mn == null ? '' : ` (gate ${mn.toFixed(2)}%${sn.goldVolMin ? '' : ', the top fifth of gold’s own last year'}) · <b class="${v >= mn ? 'pos' : 'neg'}">${v >= mn ? (COB ? 'gate open' : 'trading live') : (COB ? 'calm' : 'calm: research only')}</b>${COB ? ' (the council trades the Obsidian desk since 4 Dec 2026: no new replica trade is recorded)' : ''}`}`);
      const w = sn.goldW1;
      set('ms-rep-w1', !w ? 'Weekly structure: waiting for the Trader.' : `Weekly structure now: <b class="${w > 0 ? 'pos' : 'neg'}">${w > 0 ? 'bullish' : 'bearish'}</b>${OFF.includes('mosha-bo') ? '' : ` · the Mosha BO system takes only <b>${w > 0 ? 'buys' : 'sells'}</b>`}${sn.goldW1Src && sn.goldW1Src !== 'cnbc-spot' ? ` (read from ${sn.goldW1Src === 'paxg' ? 'PAXG' : 'OANDA daily'} candles: the CNBC spot feed failed this run)` : ''}`); }
      // Mosha BO chain (8 Nov, snapshot.moshaBo.state): where the H4 -> H1 -> M15 walk stands between trades, same words as council/mosha.mjs
      { const OFF = (COUNCIL.config && Array.isArray(COUNCIL.config.systemsOff)) ? COUNCIL.config.systemsOff : []; const sn = COUNCIL.snap || {}, m = sn.moshaBo && sn.moshaBo.state, side = (d) => (d < 0 ? 'sell' : 'buy'), when = (t) => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ') + ' UTC';
        const wk = !m || m.w1 == null || m.stage === 'h4' ? '' : m.w1 === m.dir ? ' Weekly structure agrees.' : ' Weekly structure is against it: the trade would be recorded as a shadow.';
        const pos = m && (m.open || m.pending) ? ` ${m.open ? `${m.open} open` : ''}${m.open && m.pending ? ', ' : ''}${m.pending ? `${m.pending} pending` : ''} live.` : '';
        if (OFF.includes('mosha-bo')) set('ms-rep-mosha', `Mosha BO: stopped on 3 Dec 2026, no new trade is recorded.${pos ? `${pos.replace(/ live\.$/, '')} from before the stop, run to ${(m.open || 0) + (m.pending || 0) === 1 ? 'its' : 'their'} exit${(m.open || 0) + (m.pending || 0) === 1 ? '' : 's'} with ${(m.open || 0) + (m.pending || 0) === 1 ? 'its' : 'their'} stop.` : ''}`);
        else set('ms-rep-mosha', !m ? 'Mosha BO chain: waiting for the Trader.' : m.stage === 'h4' ? 'Mosha BO chain: waiting for an H4 BO.' + pos
          : m.stage === 'h1' ? `Mosha BO chain: H4 BO <b>${side(m.dir)}</b> at ${m.h4.level} (${when(m.h4.t)}); waiting for the H1 BO the other way (the retracement).${wk}${pos}`
          : m.stage === 'm15' ? `Mosha BO chain: H4 BO <b>${side(m.dir)}</b> (${when(m.h4.t)}), H1 retracement BO (${when(m.h1.t)}); waiting for the M15 BO back <b>${side(m.dir)}</b>.${wk}${pos}`
          : `Mosha BO chain complete: M15 BO <b>${side(m.dir)}</b> at ${m.m15.level} (${when(m.m15.t)}) after the H4 BO (${when(m.h4.t)}) and H1 retracement (${when(m.h1.t)}); the trade is in the record, or blocked (weekly, cap, price or momentum) as a shadow.${wk}${pos}`); }
      // Mosha cycle (11 Nov 2026, snapshot.moshaCycle: council/mosha-cycle.mjs cycleText)
      { const OFF = (COUNCIL.config && Array.isArray(COUNCIL.config.systemsOff)) ? COUNCIL.config.systemsOff : []; const mc = (COUNCIL.snap || {}).moshaCycle; set('ms-rep-mcycle', OFF.includes('mcycle') ? `Mosha cycle: stopped on 3 Dec 2026, no new trade is recorded.${mc && mc.open ? ` ${mc.open} open or pending from before the stop, run to the exit with the stop.` : ''}` : !mc ? 'Mosha cycle: waiting for the Trader.' : esc(mc.text || '') + (mc.open ? ` ${mc.open} open or pending.` : '')); }
    set('ms-rep-kpi', `<div><span>Live trades</span><b>${L.length}${L.length - done.length ? ` <small>(${L.length - done.length} open)</small>` : ''}</b></div><div><span>Win rate</span><b>${done.length ? Math.round(w / done.length * 100) + '%' : '—'}</b></div><div><span>Total</span><b class="${R > 0 ? 'pos' : R < 0 ? 'neg' : ''}">${done.length ? fR(R) : '—'}</b></div><div><span>Per trade</span><b>${done.length ? fR(R / done.length) : '—'}</b></div>`);
    renderTrack();
    const rp = C.snap && C.snap.research && C.snap.research.replica;
    const yr = ((C.replay && C.replay.trades) || []).filter((x) => x.market === 'xau' && x.k === 'replica' && x.R != null && x.closed && !String(x.id).startsWith('paper-')).sort((a, b) => a.closed - b.closed);
    let yTxt = '';
    if (yr.length) { let e = 0, pk = 0, dd = 0; const mo = {}; for (const x of yr) { e += x.R; pk = Math.max(pk, e); dd = Math.min(dd, e - pk); const k = new Date(x.closed * 1000).toISOString().slice(0, 7); mo[k] = (mo[k] || 0) + x.R; }
      const mv = Object.values(mo); yTxt = ` Replay of the current rules on spot gold since ${new Date(yr[0].opened * 1000).toISOString().slice(0, 7)} (volatility gate, daily trend or H1 engulfing barrier, trail from +2R, risk rules): ${fR(e)} over ${yr.length} trades, ${mv.filter((v) => v > 0).length} of ${mv.length} months positive, worst drawdown ${fR(dd)}.`; }
    set('ms-rep-paper', rp ? `Every signal on paper since 3 Nov: ${rp.all.signals} (${rp.all.closed} closed, ${rp.all.closed ? fR(rp.all.R) : '—'}) · passing the filter ${rp.pass.signals} (${rp.pass.closed ? fR(rp.pass.R) : '—'}).${yTxt} Judged after about 30 live trades.` : yTxt);
    const ST2 = { open: 'Open', win: 'Win', loss: 'Loss', be: 'Break-even' };
    set('ms-rep-list', L.slice(0, 10).map((x) => `<li data-tid="${esc(x.id)}" tabindex="0" title="Show this trade on a chart"><span>${ftime(x.opened + TZ)}</span><b class="${x.side === 'sell' ? 'neg' : 'pos'}">${x.side.toUpperCase()}</b><span>${fmtI(x.entry, { dec: 2 })} · stop ${fmtI(x.stop, { dec: 2 })} · 2R ${fmtI(x.t1, { dec: 2 })}${x.feat && x.feat.star ? ' · ★' : ''}</span><b class="${x.R > 0 ? 'pos' : x.R < 0 ? 'neg' : ''}">${x.R != null ? fR(x.R) + (x.exit ? ` (${esc(x.exit)})` : '') : ST2[x.status] || x.status}</b></li>`).join('') || '<li class="empty">No live replica trade yet. The first passing signal goes live.</li>');
  }
  // Pairs card (5 Nov): each pair's volatility against its own gate (snapshot.pairs), its forward paper result and its replay
  function renderPairs() {
    const el = document.getElementById('ms-pairs'); if (!el) return;
    const P = (COUNCIL.snap && COUNCIL.snap.trend) || {}, fR = (v) => { const a = Math.abs(v).toFixed(1); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    const rp = ((COUNCIL.replay && COUNCIL.replay.trades) || []).filter((x) => x.k === 'trend' && x.R != null);
    const keys = Object.keys(P).length ? Object.keys(P) : ['btc', 'eth', 'sol', 'xrp'];
    let inT = 0, fN = 0, fT = 0;
    el.innerHTML = keys.map((k) => {
      const p = P[k] || {}, r = rp.filter((x) => x.market === k), rR = r.reduce((a, x) => a + x.R, 0), lab = p.label || (r[0] && r[0].label) || k.toUpperCase(), d = { dec: k === 'xrp' ? 4 : 2 };
      if (p.open) inT++; fN += p.n || 0; fT += p.R || 0;
      const st = p.stopped ? '<b class="neg">stopped (−8R)</b>' : p.open ? `<b class="pos">in trade</b>${p.stop ? ` · stop ${fmtI(p.stop, d)}` : ''}` : p.close == null ? '—' : 'waiting';
      return `<tr><td><b>${esc(lab)}</b></td><td class="n">${p.close == null ? '—' : fmtI(p.close, d)}</td><td class="n">${p.hi55 == null ? '—' : fmtI(p.hi55, d)}</td><td class="n">${p.toBreakout == null || p.open ? '—' : (p.toBreakout > 0 ? '+' : '') + p.toBreakout.toFixed(1) + '%'}</td><td>${st}</td>`
        + `<td class="n">${p.n ? `${p.n} · <span class="${p.R > 0 ? 'pos' : p.R < 0 ? 'neg' : ''}">${fR(p.R)}</span>` : '—'}</td><td class="n">${r.length ? `${r.length} · <span class="${rR > 0 ? 'pos' : rR < 0 ? 'neg' : ''}">${fR(rR)}</span>` : '—'}</td></tr>`;
    }).join('');
    const sm = document.getElementById('ms-pairs-sum'); if (sm) sm.innerHTML = `${inT} of ${keys.length} coins in a trade${fN ? ` · forward ${fN} trades, <b class="${fT >= 0 ? 'pos' : 'neg'}">${fR(fT)}</b>` : ''}`;
  }
  // Our system = the live gold replica trades (k 'replica') plus the backtest replay of the months before it went live
  const sysOn = () => { const el = document.getElementById('ms-c-sys'); return !el || el.checked; };
  // Our system (5 Nov, owner: "include gold and the other pairs in council") = the NQ New York open run (replay since Dec 2022 +
  // forward paper records) + the live paper trades of the gold and pair systems (replica, Mosha BO) + the replay of the replica
  // rules on gold and the pairs since 2023.
  const sysTrades = () => ((COUNCIL.replay && COUNCIL.replay.trades) || []).filter((x) => x.market === 'nq' ? nqSys(x) : SYS_K.includes(x.k))
    .concat((COUNCIL.research || []).filter((x) => x.k === 'nq-open' && nqSys(x)).map((x) => ({ ...x, pair: 'M1', paper: true, forward: true })),
      (COUNCIL.trades || []).filter((x) => !x.shadow && SYS_K.includes(x.k)));
  function renderNQ() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const fR = (v) => { const a = Math.abs(v).toFixed(2); return `${+a ? (v > 0 ? '+' : '−') : ''}${a}R`; };
    const fw = (COUNCIL.research || []).filter((x) => x.k === 'nq-open' && x.session === 'nyflip').sort((a, b) => b.opened - a.opened);
    const fd = fw.filter((x) => ['win', 'loss', 'be'].includes(x.status)), fRs = fd.reduce((a, x) => a + x.R, 0);
    const rp = ((COUNCIL.replay && COUNCIL.replay.trades) || []).filter((x) => x.market === 'nq' && x.session === 'nyflip' && x.R != null).sort((a, b) => a.closed - b.closed);
    let e = 0, pk = 0, dd = 0; const mo = {}; for (const x of rp) { e += x.R; pk = Math.max(pk, e); dd = Math.min(dd, e - pk); const k = new Date(x.closed * 1000).toISOString().slice(0, 7); mo[k] = (mo[k] || 0) + x.R; }
    const mv = Object.values(mo), w = rp.filter((x) => x.R > 0).length;
    set('ms-nq-kpi', `<div><span>Forward trades</span><b>${fw.length}${fw.length - fd.length ? ` <small>(${fw.length - fd.length} open)</small>` : ''}</b></div><div><span>Forward total</span><b class="${fRs > 0 ? 'pos' : fRs < 0 ? 'neg' : ''}">${fd.length ? fR(fRs) : '—'}</b></div><div><span>Replay since Dec 2022</span><b class="${e >= 0 ? 'pos' : 'neg'}">${rp.length ? fR(e) : '—'}</b></div><div><span>Replay win rate</span><b>${rp.length ? Math.round(w / rp.length * 100) + '%' : '—'}</b></div>`);
    // regime tags (research/edge/regime-switch, paper): the latest trade's NAS100 6-month trend strength and the stream's 365-day net R,
    // and the forward record of the 'nyflip-trend' shadow stream (the trade copied only when |TS| >= 0.295; never our system)
    const rg = COUNCIL.snap && COUNCIL.snap.nqRegime, ts = (COUNCIL.research || []).filter((x) => x.k === 'nq-open' && x.session === 'nyflip-trend'), tsd = ts.filter((x) => ['win', 'loss', 'be'].includes(x.status));
    const rgTxt = rg ? ` Regime tags (paper, not a rule): on ${esc(plainDay(rg.day))} NAS100's 6-month trend strength |TS| was ${rg.trend != null ? rg.trend : 'unknown'}${rg.trendAsOf ? ` (to ${esc(plainDay(rg.trendAsOf))})` : ''}, ${rg.on ? 'at or above' : 'below'} the study's frozen cut ${rg.cut}; this stream's trailing-year net ${fR(rg.meta)} over ${rg.metaN}. Trend-on shadow stream: ${ts.length} trade${ts.length === 1 ? '' : 's'}${tsd.length ? `, ${fR(tsd.reduce((a, x) => a + x.R, 0))} closed` : ''}.` : '';
    set('ms-nq-txt', (rp.length ? `Replay: ${rp.length} trades, ${fR(e)} (${fR(e / rp.length)} a trade), ${mv.filter((v) => v > 0).length} of ${mv.length} months positive, worst drawdown ${fR(dd)}. Data: the trader's NQ futures file Dec 2022 – Dec 2025, Dukascopy cash index Dec 2025 – Sep 2026, Yahoo/CNBC futures since. Promote to live only after ~30 forward trades that match the replay.` : '') + rgTxt);
    const rows = fw.slice(0, 10);
    set('ms-nq-list', rows.length ? rows.map((x) => `<li data-tid="${esc(x.id)}" tabindex="0" title="Show this trade on a chart"><span>${ftime(x.opened + TZ)}</span><b class="${x.side === 'sell' ? 'neg' : 'pos'}">${x.side.toUpperCase()}</b><span>${fmtI(x.entry, { dec: 2 })} · stop ${fmtI(x.stop, { dec: 2 })} · 2R ${fmtI(x.t1, { dec: 2 })}${x.regime ? ` · <small title="Regime tags at entry (paper): NAS100 6-month trend strength and this stream's trailing-year net R">|TS| ${x.regime.trend != null ? x.regime.trend : '—'} ${x.regime.on ? 'on' : 'off'} · META ${fR(x.regime.meta)}</small>` : ''}</span><b class="${x.R > 0 ? 'pos' : x.R < 0 ? 'neg' : ''}">${x.R != null ? fR(x.R) : 'Open'}</b></li>`).join('') : '<li class="empty">No forward trade on record: the shadow record stopped on 3 Dec 2026 and opens nothing new.</li>');
  }
  // Edge finder (7 Nov loop, owner: "focus on the council, improve the trading system for more results"): expectancy by condition,
  // forward (live / shadow, trades.json) next to the 30-day replay (backtest.json), so a filter is only trusted when both agree
  const EDGE = { by: 'd1', k: '' };
  function renderEdge() {
    const tb = document.getElementById('ms-edge-b'); if (!tb) return; const C = COUNCIL;
    const rrB = (r) => r == null ? '—' : r < 1 ? '< 1' : r < 1.5 ? '1–1.5' : r < 2 ? '1.5–2' : r < 3 ? '2–3' : r < 5 ? '3–5' : '5+';
    // one system recorded the daily trend as 1 / -1, the others as with / against the trade: one wording (23 Dec 2026)
    const dir1 = (v, t) => EDGE.by === 'd1' && typeof v === 'number' ? (v === 0 ? 'flat' : v * (t.side === 'sell' ? -1 : 1) > 0 ? 'with' : 'against') : v;
    const val = (t, f) => EDGE.by === 'rr' ? rrB(t.rr) : EDGE.by === 'market' ? t.market : EDGE.by === 'setup' ? String(t.k || t.setup || '').replace('@mkt', '') : dir1((f || {})[EDGE.by], t);
    const fw = (Array.isArray(C.trades) ? C.trades : []).filter((t) => (t.status === 'win' || t.status === 'loss' || t.status === 'be') && isFinite(t.R) && (!EDGE.k || t.k === EDGE.k));
    const bt = C.backtest && C.backtest.tradeCols ? C.backtest.trades.map((r) => Object.fromEntries(C.backtest.tradeCols.map((c, i) => [c, r[i]]))).filter((t) => t.fill && t.status !== 'open' && t.R_none != null && (!EDGE.k || String(t.setup).replace('@mkt', '') === EDGE.k)) : [];   // open rows (no result yet) left out
    const sel = document.getElementById('ms-edge-k'); if (sel && sel.options.length < 2) { const ks = [...new Set(fw.map((t) => t.k))].sort(); sel.innerHTML = '<option value="">all</option>' + ks.map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join(''); }
    const mid = bt.length ? bt.map((t) => t.opened).sort((a, b) => a - b)[bt.length >> 1] : 0, G2 = new Map(), add = (key, slot, R) => { if (key == null) return; if (!G2.has(key)) G2.set(key, { live: [], sh: [], bt: [], h1: [], h2: [] }); G2.get(key)[slot].push(R); };
    fw.forEach((t) => add(val(t, t.feat), t.shadow ? 'sh' : 'live', +t.R));
    bt.forEach((t) => { const k = val(t, t); add(k, 'bt', +t.R_none); add(k, t.opened < mid ? 'h1' : 'h2', +t.R_none); });
    const st = (a) => a.length ? { n: a.length, e: a.reduce((x, y) => x + y, 0) / a.length } : null;
    const cell = (s) => s ? `<span class="${s.e > 0.05 ? 'pos' : s.e < -0.05 ? 'neg' : ''}">${s.e >= 0 ? '+' : '−'}${Math.abs(s.e).toFixed(2)}R</span> <small>(${s.n})</small>` : '<small>—</small>';
    const rows = [...G2.entries()].map(([k, g]) => { const L = st(g.live), S = st(g.sh), B = st(g.bt), H1 = st(g.h1), H2 = st(g.h2), F = st(g.live.concat(g.sh));
      const edge = B && B.n >= 100 && B.e >= 0.2 && H1 && H2 && H1.e > 0 && H2.e > 0 && F && F.n >= 20 && F.e > 0, avoid = B && B.n >= 100 && B.e <= -0.1 && (!F || F.e <= 0);
      return { k, L, S, B, H1, H2, v: edge ? 'edge' : avoid ? 'avoid' : '', sort: B ? B.e : F ? F.e : -9 }; }).sort((a, b) => b.sort - a.sort);
    tb.innerHTML = rows.length ? rows.map((r) => `<tr class="${r.v}"><th scope="row">${esc(String(r.k))}</th><td>${r.v === 'edge' ? '<span class="ms-chip ms-chip-buy">Edge</span>' : r.v === 'avoid' ? '<span class="ms-chip ms-chip-sell">Avoid</span>' : '<small>unclear</small>'}</td><td>${cell(r.L)}</td><td>${cell(r.S)}</td><td>${cell(r.B)}</td><td>${r.H1 && r.H2 ? `${cell(r.H1)} / ${cell(r.H2)}` : '<small>—</small>'}</td></tr>`).join('') : '<tr><td colspan="6"><small>No closed trades yet.</small></td></tr>';
    // Swing ADX band (paper tag, research/edge/regime): Swing signals tagged with the D1 ADX(14) of the last closed daily candle;
    // in-band = 19.4-29.2. Shadow trades only, nothing trades live on it; forward next to the 30-day replay, both under the Swing D1 rule.
    const ax = document.getElementById('ms-edge-adx'); if (ax) {
      const fSw = ((C.config && C.config.filters) || {}).swing || {}, d1ok = (v) => !fSw.d1 || v === fSw.d1;
      const fwS = (Array.isArray(C.trades) ? C.trades : []).filter((t) => t.k === 'swing' && t.shadow && t.feat && typeof t.feat.adxBand === 'boolean' && d1ok(t.feat.d1) && (t.status === 'win' || t.status === 'loss' || t.status === 'be') && isFinite(t.R));
      const cols = C.backtest && C.backtest.tradeCols, iB = cols ? cols.indexOf('adxBand') : -1;
      const rpS = iB < 0 ? [] : C.backtest.trades.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))).filter((t) => t.setup === 'swing' && t.fill && t.status !== 'open' && t.R_none != null && isFinite(t.R_none) && typeof t.adxBand === 'boolean' && d1ok(t.d1)).map((t) => ({ adxBand: t.adxBand, R: t.R_none - (+t.cost || 0) }));
      const sc = (a) => { if (!a.length) return '<small>no trades</small>'; const e = a.reduce((x, y) => x + y, 0) / a.length; return `<span class="${e > 0.05 ? 'pos' : e < -0.05 ? 'neg' : ''}">${e >= 0 ? '+' : '−'}${Math.abs(e).toFixed(2)}R</span>/t <small>(n${a.length})</small>`; };
      const pair = (a, R) => `in ${sc(a.filter((t) => t.adxBand === true).map(R))} · out ${sc(a.filter((t) => t.adxBand === false).map(R))}`;
      ax.hidden = false;
      ax.innerHTML = `<b>Swing ADX band (paper)</b> <span class="ms-chip">not live</span> D1 ADX(14) 19.4–29.2${fSw.d1 ? `, ${esc(fSw.d1)} D1` : ''} · forward shadow ${pair(fwS, (t) => +t.R)} · 30-day replay ${iB < 0 ? '<small>no ADX column yet (next replay run)</small>' : `${pair(rpS, (t) => t.R)} <small>after spread</small>`}. <small>A tag only: research lead (OOS +0.29R/t, n67, t 1.46, inconclusive); a live rule only after 50+ forward trades at +0.1R/t.</small>`;
    }
    const at = document.getElementById('ms-edge-at'); if (at) at.textContent = C.backtest && C.backtest.at ? `replay ${new Date(C.backtest.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${fw.length} forward trades` : `${fw.length} forward trades`;
  }
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-eby]'); if (!b) return; EDGE.by = b.dataset.eby; document.querySelectorAll('[data-eby]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); renderEdge(); });
  document.addEventListener('change', (ev) => { if (ev.target && ev.target.id === 'ms-edge-k') { EDGE.k = ev.target.value; renderEdge(); } });
  // live setups card (7 Nov): which engine setups trade live outside the market focus, their live record and the stop guard
  function renderSleeve() { const el = document.getElementById('ms-sleeve'), C = COUNCIL, cfg = C.config; if (!el || !cfg) return;
    const ks = cfg.focusSetups || [], stopped = cfg.sleeveStopped || {}; const all = ks.concat(Object.keys(stopped).filter((k) => !ks.includes(k)));
    // Coach promotion / demotion proposals (7 Nov): shadow setups that earned a live slot, live setups that lost their edge.
    // Shown even when nothing trades live; never applied: a setup moves in or out of live only with the owner's OK.
    const PD = (C.coach && Array.isArray(C.coach.proposals) ? C.coach.proposals : []).filter((p) => p.kind === 'promote' || p.kind === 'promoteIf' || p.kind === 'demote' || p.kind === 'dataSource' || p.kind === 'ictFilter')
      // a data-source proposal whose markets the Trader already reads from OANDA (snapshot.feed, since 7 Nov) asks for nothing: hide it
      .filter((p) => !(p.kind === 'dataSource' && Array.isArray(p.markets) && p.markets.length && C.snap && C.snap.feed && p.markets.every((m) => C.snap.feed[m] === 'OANDA')));
    const pfx = (v) => `<span class="${v >= 0 ? 'pos' : 'neg'}"><b>${v >= 0 ? '+' : '−'}${Math.abs(+v || 0).toFixed(2)}R</b></span>`;
    const pd = !(C.coach && Array.isArray(C.coach.proposals)) ? '' : `<div class="sl-row"><div class="sl-h"><b>Coach suggests (needs your OK)</b><small>promote / demote · from the 30-day replay</small></div>${PD.length ? PD.map((p) => p.kind === 'ictFilter' ? `<small class="sl-n" title="${esc(p.why || '')}"><span class="ms-chip ms-chip-sell">ICT filter</span> <b>${esc(p.label)}</b> — the ${+p.n} A-setups it drops made ${pfx(p.exp)} each (t ${+p.t}) · halves ${pfx(p.h1.exp)} / ${pfx(p.h2.exp)}</small>` : p.kind === 'dataSource' ? `<small class="sl-n" title="${esc(p.why || '')}"><span class="ms-chip ms-chip-sell">Data</span> <b>${esc(p.label)}</b> — closed live trades ${pfx(p.liveR / p.n)} a trade on Kraken candles, ${pfx(p.spotR / p.n)} on OANDA spot (${+p.n} trades)</small>` : `<small class="sl-n" title="${esc(p.why || '')}"><span class="ms-chip ${p.kind === 'demote' ? 'ms-chip-sell' : 'ms-chip-buy'}">${p.kind === 'demote' ? 'Demote' : 'Promote'}</span> <b>${esc(p.label || (p.kind === 'demote' ? 'move ' + p.setup + ' back to shadow' : 'make ' + p.setup + ' live'))}</b> — ${pfx(p.exp)} a trade over ${+p.n} replay trades${p.h1 && p.h2 ? ` · halves ${pfx(p.h1.exp)} / ${pfx(p.h2.exp)}` : ''}${p.all ? ` · all of ${esc(p.setup)} ${pfx(p.all.exp)} over ${+p.all.n}` : ''}</small>`).join('') : '<small class="sl-n">No shadow setup has earned a live slot and no live setup has lost its edge (promote: 100+ replay trades, +0.10R a trade, both halves positive).</small>'}</div>`;
    // cTrader DEMO mirror (council/ctrader-mirror.mjs): status and the last orders, owner/admin view only
    const MS = C.mirror && C.mirror.state, adminView = document.documentElement.dataset.mode === 'admin';
    // ICT paper filters the Coach is watching (coach.json ictWatch, 7 Nov): why each one is not proposed yet
    const IW = adminView && C.coach && Array.isArray(C.coach.ictWatch) ? C.coach.ictWatch : [];
    const iw = IW.length ? `<div class="sl-row"><div class="sl-h"><b>ICT filters on watch</b><small>paper variants · proposed only when the trades they drop clearly lose</small></div>${IW.map((p) => `<small class="sl-n" title="${esc(p.why || '')}"><span class="ms-chip">Watch</span> <b>${esc(p.label)}</b> — drops ${+p.n} A-setups at ${pfx(p.exp)} each (t ${String(+p.t).replace('-', '−')}); keeps ${+p.keptN} at ${pfx(p.keptExp)}</small>`).join('')}</div>` : '';
    const tHM = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }); };
    // the broker's own symbol specs (council/ctrader-symbols.mjs -> ctrader/symbols.json) and the lot the mirror would send for a
    // sample ICT trade: 0.20% (1R) of a $50k balance with a typical stop, sized by the mirror's riskVolume itself (admin view only)
    // the mirror's last lines, the same message once with its count (five "error: CANT_ROUTE_REQUEST" lines read as five faults);
    // an error is shown as one (5 Dec 2026)
    // 23 Dec 2026: the broker connection's own messages in words; anything else is shown as it was written
    const mirrorWords = (t) => (t = String(t || ''), /^not configured/.test(t) ? 'Not connected: the cTrader app and its approval are not set up in the repository\'s Secrets, so nothing is copied' : /could not reach the cTrader/.test(t) ? 'Could not reach the cTrader demo server' : /CANT_ROUTE_REQUEST/.test(t) ? 'cTrader could not pass the request on (CANT_ROUTE_REQUEST)' : t);
    const mirrorLog = (log) => { const G = []; for (const l of (log || []).slice(-30).reverse()) { const g = G[G.length - 1]; if (g && g.msg === l.msg) { g.n += l.n || 1; g.first = l.at; } else G.push({ msg: l.msg, at: l.lastAt || l.at, first: l.at, n: l.n || 1 }); }
      return G.slice(0, 3).map((g) => `<small class="sl-n${/^error/i.test(g.msg || '') ? ' sl-err' : ''}">${esc(tHM(g.at))} · ${esc(mirrorWords(g.msg))}${g.n > 1 ? ` <b>×${g.n}</b> since ${esc(tHM(g.first))}` : ''}</small>`).join(''); };
    const mirrorSpecs = (SP) => { if (!SP || !SP.symbols || !Object.keys(SP.symbols).length) return '';
      const S = SP.sample || {}, ccy = esc((SP.account && SP.account.currency) || ''), nf = (v, d = 2) => (v == null || !isFinite(+v) ? '—' : (+v).toLocaleString('en-US', { maximumFractionDigits: d }));
      const miss = Object.entries(SP.markets || {}).filter(([, v]) => !v).map(([k]) => k.toUpperCase());
      const rows = Object.entries(SP.symbols).map(([n, e]) => { const sm = e.sample || {}, ob = e.observed;
        const mode = e.tradingMode && e.tradingMode !== 'ENABLED' ? ` <span class="ms-chip ms-chip-sell">${esc(String(e.tradingMode).replace(/_/g, ' ').toLowerCase())}</span>` : '';
        const lot = sm.skip ? `<span class="neg" title="${esc(sm.skip)}">skipped</span>` : sm.lots != null ? `<b>${nf(sm.lots, 2)}</b> · ${ccy} ${nf(sm.risked, 0)}` : '—';
        return `<tr title="${esc([e.description, e.scheduleText ? `hours ${e.scheduleText} (${e.scheduleTimeZone || 'UTC'})` : '', ob ? `demo deals: ${nf(ob.perPointPerLot, 4)} a point a lot (${ob.n})` : ''].filter(Boolean).join(' · '))}">`
          + `<td><b>${esc(n)}</b>${mode}<small> ${esc((e.markets || []).join(' / '))}</small></td><td>${esc(e.base || '?')}/${esc(e.quote || '?')}</td><td class="n">${nf(e.unitsPerLot, 4)}</td>`
          + `<td class="n">${nf(e.minLots, 4)} / ${nf(e.stepLots, 4)} / ${nf(e.maxLots, 0)}</td><td class="n">${nf(e.digits, 0)} / ${nf(e.pipPosition, 0)}</td><td class="n">${e.valuePerPoint == null ? '—' : `${ccy} ${nf(e.valuePerPoint, 4)}`}${ob && ob.matches === false ? ' <span class="neg" title="the demo\'s own deals disagree">≠ deals</span>' : ''}</td>`
          + `<td class="n">${e.spread == null ? '—' : nf(e.spread, 6)}</td><td class="n" title="the broker's margin for one lot, read back as leverage (live quote) or as the price it implies (market shut): a wrong lot size would be 10x off">${e.impliedLeverage != null ? '1:' + nf(e.impliedLeverage, 0) : e.impliedPrice != null ? '@ ' + nf(e.impliedPrice, 2) : '—'}</td><td class="n">${nf(sm.stop, 4)}</td><td class="n">${lot}</td></tr>`; }).join('');
      return `<details class="c-how"><summary>Broker specs · ${esc(SP.broker || 'cTrader')} · ${ccy} account · ${esc(tHM(SP.at))} · sample lot for ${nf(S.riskPct, 2)}% (1R) of ${ccy} ${nf(S.balance, 0)} = ${ccy} ${nf(S.riskCash, 0)}</summary>`
        + `<div class="ms-bt-wrap t-scroll" tabindex="0" role="region" aria-label="Broker specs table, scrolls sideways"><table class="ms-bt-t"><thead><tr><th>Symbol</th><th>Base/quote</th><th class="n">Units a lot</th><th class="n">Min / step / max lot</th><th class="n">Digits / pip</th><th class="n">Per point a lot</th><th class="n">Spread</th><th class="n">Margin implies</th><th class="n">Sample stop</th><th class="n">Lot · risk</th></tr></thead><tbody>${rows}</tbody></table></div>`
        + `<small class="sl-n">A lot moves units × price change in the quote currency, converted to the account currency at the broker's own quotes. The lot is floored to the broker's step; one trade may use at most ${nf(S.maxMarginPct ?? 20, 0)}% of the balance as margin (${nf(S.maxLots, 0)} lots when the broker's margin is unknown); a trade below the minimum is skipped, never rounded up.${miss.length ? ` Not offered by the broker: ${esc(miss.join(', '))}.` : ''}</small></details>`; };
    const mr = MS && adminView ? `<div class="sl-row"><div class="sl-h"><span class="ms-chip ${/^ok/.test(MS.status || '') ? 'ms-chip-buy' : 'ms-chip-sell'}">Demo</span><b class="sl-nocap">cTrader mirror</b><small>${esc(mirrorWords(MS.status || '—'))}${MS.lastRun ? ` · checked ${esc(tHM(MS.lastRun))}` : ''}${/\bopen\b/.test(MS.status || '') ? '' : ` · ${Object.values(MS.map || {}).filter((m) => m.status === 'open').length} open`}</small></div>${mirrorLog(C.mirror.log) || '<small class="sl-n">No orders yet: it copies new live council trades and ICT A-setups (risk-based lots, demo only).</small>'}${mirrorSpecs(C.specs)}</div>` : '';
    if (!all.length) { if (!PD.length && !mr && !iw) { el.hidden = true; return; } el.hidden = false; el.innerHTML = `<div class="ms-k"><span>Live setups · paper</span><span class="ms-note">${cfg.shadowCut && +cfg.shadowCut.all > 0 ? 'no engine setup trades live: they record no new trade since 3 Dec 2026' : 'no engine setup trades live yet'}</span></div>${pd}${iw}${mr}`; return; }
    const rows = all.map((k) => { const h = (cfg.history || []).find((x) => x.by === 'user' && /trades live on paper on every market/.test(x.change || '') && new RegExp('^' + k, 'i').test(x.change || '')), since = h ? Date.parse(h.at) / 1000 : 0;
      const L = (Array.isArray(C.trades) ? C.trades : []).filter((x) => x.k === k && !x.shadow && x.opened >= since), done = L.filter((x) => (x.status === 'win' || x.status === 'loss' || x.status === 'be') && isFinite(x.R)), open = L.filter((x) => x.status === 'open' || x.status === 'pending');
      const e = done.length ? done.reduce((a, x) => a + x.R, 0) / done.length : null, sum = done.reduce((a, x) => a + x.R, 0), f = cfg.filters && cfg.filters[k] || {};
      const rule = [f.d1 ? `${f.d1} D1` : '', (f.noSession || []).length ? `not ${f.noSession.join(' / ')}` : '', (f.noMarket || []).length ? `skips ${f.noMarket.join(', ')}` : ''].filter(Boolean).join(' · ');
      const st = stopped[k] ? `<span class="ms-chip ms-chip-sell">Stopped ${new Date(stopped[k]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>` : '<span class="ms-chip ms-chip-buy">Live</span>';
      const guard = done.length < 20 ? `${done.length}/20 trades before the guard can act` : e <= -0.3 ? 'guard threshold reached' : `${(e + 0.3).toFixed(2)}R a trade above the stop line`;
      return `<div class="sl-row"><div class="sl-h">${st}<b>${esc(k)}</b><small>${esc(rule)}${since ? ` · since ${new Date(since * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}</small></div>
        <div class="sl-k"><span><b>${done.length}</b> closed</span><span><b>${open.length}</b> open</span><span class="${e == null ? '' : e > 0 ? 'pos' : 'neg'}"><b>${e == null ? '—' : (e >= 0 ? '+' : '−') + Math.abs(e).toFixed(2) + 'R'}</b> a trade</span><span class="${sum > 0 ? 'pos' : sum < 0 ? 'neg' : ''}"><b>${(sum >= 0 ? '+' : '−') + Math.abs(sum).toFixed(1)}R</b> total</span></div>
        ${(() => { const B = C.backtest, cols = B && B.tradeCols; if (!cols || !Array.isArray(B.trades)) return '';
          // Replay rows that pass the same live rule (setup, D1 filter, skipped sessions/markets): what the 30-day replay expects per trade.
          const ix = (c) => cols.indexOf(c), iS = ix('setup'), iD = ix('d1'), iSe = ix('session'), iM = ix('market'), iR = ix('R_none'), iF = ix('fill'), iC = ix('cost'), iSt = ix('status'); if (iS < 0 || iR < 0) return '';
          // filled trades only (a resting order that never filled is not a trade), judged after spread, as the Coach counts them
          const rp = B.trades.filter((r) => r[iS] === k && (iF < 0 || r[iF] !== 0) && (!f.d1 || r[iD] === f.d1) && !(f.noSession || []).includes(r[iSe]) && !(f.noMarket || []).includes(r[iM]) && r[iR] != null && isFinite(r[iR]) && (iSt < 0 || r[iSt] !== 'open'));   // open rows: no result yet
          const Rn = (r) => r[iR] - (iC >= 0 ? +r[iC] || 0 : 0);
          if (rp.length < 10) return ''; const re = rp.reduce((a, r) => a + Rn(r), 0) / rp.length, fx = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'R';
          const gap = e == null ? null : e - re, note = e == null || done.length < 5 ? 'too few live trades to compare yet' : Math.abs(gap) < 0.25 ? 'live is tracking the replay' : gap < 0 ? 'live is running below the replay: watch fills, costs and the D1 label' : 'live is running above the replay';
          return `<small class="sl-n" title="Replay ${esc(B.from ? B.from.slice(0, 10) : '')} – ${esc(B.to ? B.to.slice(0, 10) : '')}: filled trades after spread, no break-even, filtered by this setup's live rule">Replay expects <b class="${re >= 0 ? 'pos' : 'neg'}">${fx(re)}</b> a trade over ${rp.length} trades${gap == null ? '' : ` · live ${fx(e)} (gap ${fx(gap)})`} · ${note}</small>`; })()}
        ${(() => { const P = (C.coach && Array.isArray(C.coach.proposals) ? C.coach.proposals : []).filter((p) => p.setup === k); if (!P.length) return '';
          // Coach proposals (7 Nov): suggestions from the replay for this live setup; never applied without the owner's OK
          const fx = (v) => `<span class="${v >= 0 ? 'pos' : 'neg'}"><b>${v >= 0 ? '+' : '−'}${Math.abs(+v || 0).toFixed(2)}R</b></span>`;
          const sk = P.filter((p) => p.kind === 'skipMarket' || p.kind === 'skipSession').map((p) => `<small class="sl-n" title="From the 30-day replay: filled trades under this setup's live rule, after spread costs. Not applied: the live rule changes only if you approve.">Coach suggests (needs your OK): <b>${esc(p.label || ('skip ' + p.value))}</b> — ${fx(p.exp)} a trade over ${+p.n} replay trades; the other ${p.kind === 'skipMarket' ? 'markets' : 'sessions'} ${fx(p.restExp)} over ${+p.restN}.</small>`);
          const s = P.find((p) => p.kind === 'stability'); if (s && s.h1 && s.h2) sk.push(`<small class="sl-n">Replay halves ${fx(s.h1.exp)} / ${fx(s.h2.exp)}${s.flag ? ' · one half lost money: the edge is not steady' : ' · positive in both halves'}</small>`);
          return sk.join(''); })()}
        <div class="sl-g"><i style="width:${Math.min(100, done.length / 20 * 100).toFixed(0)}%"></i></div><small class="sl-n">Guard: back to shadow at −0.30R a trade over 20+ live trades · ${guard}</small></div>`; }).join('');
    el.hidden = false; el.innerHTML = `<div class="ms-k"><span>Live setups · paper</span><span class="ms-note">engine setups trading live on every market</span></div>${rows}${pd}${iw}${mr}`; }
  // perf (8 Nov): a council pane is drawn only while it can be seen (Council view open, that pane selected); a hidden pane is marked
  // and drawn when it opens (setPane / showView). Same markup, nothing built for panes nobody is looking at. What other views read
  // (renderActive: Home open positions, floating R, header pill; the Review tab badge; the status line) still runs every time.
  const CDIRTY = {};
  const paneOn = (k) => { const v = document.getElementById('v-council'), p = document.getElementById('ms-cp-' + k); return !!(v && !v.hidden && p && !p.hidden); };
  // a council file only one part reads: fetched at its first use, at most once in 10 minutes, then that part is drawn again
  const LATE = {};
  function lateFile(key, file, draw) { if (PUB && window.MS_API) return; const L = LATE[key] = LATE[key] || { at: 0 }; if (L.busy || Date.now() - L.at < 600e3) return;
    L.busy = true; window.msData.json(file).catch(() => null).then((j) => { L.busy = false; L.at = Date.now(); if (!j) return; COUNCIL[key] = j; if (key === 'shadowRp') COUNCIL.shRpRows = null; draw(); }); }
  const paneDo = (k, f) => { if (paneOn(k)) { CDIRTY[k] = false; f(); } else CDIRTY[k] = true; };
  function renderCouncil() {
    paneDo('systems', () => { lateFile('backtest', 'backtest.json', () => { try { renderEdge(); } catch (e) { console.warn('edge', e); } }); try { renderEdge(); } catch (e) { console.warn('edge', e); } try { renderSleeve(); } catch (e) { console.warn('sleeve', e); } });
    const root = document.getElementById('v-council'); if (!root) return;
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const tab = (window.CTAB = window.CTAB || 'live'), withSh = tab === 'shadow' || tab === 'all';
    const sysBox = document.getElementById('ms-c-sys'); if (sysBox) sysBox.checked = tab !== 'all';
    const C = COUNCIL, SYS = sysOn(), TA = (SYS ? sysTrades().sort((a, b) => a.opened - b.opened) : (C.trades || [])).slice().reverse(), T = TA.filter((x) => !x.shadow);
    paneDo('overview', () => { renderCalendar(); stoppedHeads(); });
    paneDo('trades', () => stoppedHeads());
    paneDo('systems', () => { renderNQ(); renderReplica(); renderPairs(); stoppedHeads(); });
    // the folded headers of the replica and pairs cards say they are stopped while the council is Obsidian (6 Dec 2026)
    function stoppedHeads() { const SI = stopInfo(); if (!SI.cob) return;
      // 23 Dec 2026: the three stopped systems took a third of the Systems tab: they stand folded under one line, their records inside
      const nqC = document.querySelector('#ms-cp-systems > .c-nq'); if (nqC) { const box = document.createElement('details'); box.className = 'c-stopped adm';
        box.innerHTML = '<summary>Stopped systems<small>NQ New York open run, Gold replica, Pairs: their records, kept</small></summary>'; nqC.before(box);
        ['.c-nq', '.c-rep', '.c-pairs'].forEach((q) => { const c = document.querySelector('#ms-cp-systems > ' + q); if (c) box.append(c); });
        box.addEventListener('toggle', () => { if (box.open) { renderNQ(); renderReplica(); renderPairs(); stoppedHeads(); } }); }
      const sub = (sel, txt) => { const sp = document.querySelector(sel + ' > .ms-k > span'), sm = sp && sp.querySelector('small.k-sub'); if (sm && sm.textContent !== txt) sm.textContent = txt; };
      sub('.c-rep', `stopped ${SI.cobDay}: the council trades the Obsidian desk, no new replica trade is recorded`);
      sub('.c-pairs', `stopped ${SI.cobDay}: no new crypto trend trade is recorded (a paper shadow from 7 Nov) · forex research only`);
      // 6 Dec 2026: the Trader and Active trades cards no longer say the system places trades now
      sub('.c-trader', `paper trades up to ${SI.cobDay}; the open ones run to their exit`);
      sub('#ms-active-card', `opened before ${SI.cobDay}, each runs to its exit with its stop`); }
    renderActive();   // also feeds Home (open positions, floating R) and the header pill
    const mine = document.getElementById('ms-c-mine'), only = mine && mine.checked;
    const mk = (arr) => only ? arr.filter((x) => x.market === instKey) : arr;
    const SH = (C.trades || []).filter((x) => x.shadow).slice().sort((a, b) => b.opened - a.opened);
    const list = tab === 'shadow' ? mk(SH) : tab === 'journal' ? mk(systemClosed()) : tab === 'all' ? mk((C.trades || []).slice().sort((a, b) => b.opened - a.opened)) : mk(T.concat((C.trades || []).filter((x) => !x.shadow && !SYS_K.includes(x.k) && (x.status === 'open' || x.status === 'pending'))));   // live: our system, plus any open trade still managed from the older strategies
    paneDo('trades', () => {
    document.querySelectorAll('#ms-c-tabs [data-ct]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ct === tab)));
    set('ms-c-tabnote', { live: 'Our system: the paper trades it placed (open and waiting ones first, then closed) and, marked “Replay”, its backtest over past candles. Tap a row to see it on a chart.', shadow: `Setups a rule blocked, followed on paper so the rule can be judged (${SH.filter((x) => x.status === 'open' || x.status === 'pending').length} open now). Their result is not counted in the system total.`,
      journal: 'Closed system trades, one row per signal (adds folded into their first trade).', all: 'Every record the Trader has: our system, shadow trades and the older council strategies.' }[tab] || '');
    });
    const closed = list.filter((x) => x.status === 'win' || x.status === 'loss' || x.status === 'be');
    const w = closed.filter((x) => x.status === 'win').length, R = closed.reduce((a, x) => a + x.R, 0);
    const open = list.filter((x) => x.status === 'open' || x.status === 'pending');
    if (C.snap) {
      // Where each market's D1 trend came from (OANDA spot; Kraken fallback) and where the two disagree.
      const d1Note = (sn) => { const d = sn && sn.d1src; if (!d) return ''; const ks = Object.keys(d), oa = ks.filter((k) => d[k].src === 'OANDA'), arw = (v) => v > 0 ? '▲' : v < 0 ? '▼' : '–';
        const lab = (k) => (INSTRUMENTS[k] && INSTRUMENTS[k].label) || k.toUpperCase();
        const flips = oa.filter((k) => d[k].kraken != null && d[k].kraken !== d[k].trend).map((k) => `${lab(k)} ${arw(d[k].trend)} (Kraken ${arw(d[k].kraken)})`);
        const fb = ks.filter((k) => d[k].src !== 'OANDA').map((k) => `${lab(k)}${d[k].why ? ': ' + d[k].why : ''}`);
        const tip = ['D1 trend from OANDA spot daily bars.', flips.length ? 'Disagrees with Kraken: ' + flips.join(', ') : '', fb.length ? 'Fell back to Kraken: ' + fb.join('; ') : ''].filter(Boolean).join(' ');
        return ` · <span title="${esc(tip)}">D1 trend: OANDA ${oa.length}/${ks.length}${fb.length ? ` <b style="color:var(--warn,#b45309)">${fb.length} on Kraken fallback</b>` : ''}${flips.length ? ` · ${flips.length} differ${flips.length > 1 ? '' : 's'} from Kraken` : ''}</span>`; };
      // Data chip (admin, 7 Nov, reliability): the candle-feed monitor council/datacheck.mjs writes health.json every ~11 min (OANDA proxy,
      // Kraken, the ICT desk's CNBC futures). Tap it for the per-market list (COUNCIL.dhOpen); the D1-source note in the line below stays as it was.
      const dataChip = (h) => { if (!h || !h.feeds || PUB) return '';
        const age = (Date.now() - Date.parse(h.at)) / 60000, late = !(age < 45), F = Object.values(h.feeds), ms = F.flatMap((f) => Object.values(f.markets || {}).map((m) => ({ ...m, feed: f.label })));
        const bad = ms.filter((m) => m.status === 'bad'), warn = ms.filter((m) => m.status === 'warn'), shut = ms.filter((m) => m.status === 'closed').length;
        const cls = late ? 'c-warn' : bad.length ? 'c-bad' : warn.length ? 'c-warn' : 'c-ok';
        const txt = late ? 'Data check late' : bad.length ? `Data: ${bad.length} bad` : warn.length ? `Data: ${warn.length} warning${warn.length > 1 ? 's' : ''}` : 'Data OK';
        const row = (m) => `<span class="c-dh-r"><b>${esc(m.feed)} ${esc(m.label)}</b> ${esc((m.issues || []).map((x) => x.detail).join('; '))}</span>`;
        const list = `<span class="adm c-dh-list" ${COUNCIL.dhOpen ? '' : 'hidden'}>${bad.concat(warn).map(row).join('') || `<span class="c-dh-r">${ms.length} markets clean${shut ? ` (${shut} closed now)` : ''}: ${esc(F.map((f) => f.label).join(', '))}.</span>`}<span class="c-dh-r c-dh-at">Checked ${ago(Date.parse(h.at) / 1000)}${h.lastAlert ? ` · last phone alert: ${esc(h.lastAlert.title)}, ${ago(Date.parse(h.lastAlert.at) / 1000)}` : ''}</span></span>`;
        return `<button type="button" class="adm ${cls} c-dh" data-dh aria-expanded="${!!COUNCIL.dhOpen}" title="Candle feeds (OANDA, Kraken, ICT desk CNBC): ${esc(h.summary || '')}">${esc(txt)}</button>${list}`; };
      const age = (Date.now() - Date.parse(C.snap.at)) / 60000, mk = Object.values(C.snap.markets || {}), closed = mk.filter((m) => m.open === false).length, errs = Object.keys(C.snap.errors || {});
      const health = age < 30 ? '<span class="c-ok">● Trader running</span>' : age < 90 ? '<span class="c-warn">● Trader late</span>' : '<span class="c-bad">● Trader stopped</span>';
      // feed switches of the last 7 days (snapshot.feedChanges, council/feed.mjs): which market moved between OANDA and Kraken and what
      // happened to its resting orders (re-quoted / cancelled) and open positions (re-based by the measured basis)
      const feedNote = (sn) => { const L = (sn && sn.feedChanges) || []; if (!L.length || PUB) return ''; const c = L[L.length - 1];
        return ` · <span class="c-warn">feed switched</span> ${esc(c.label || c.market)} ${esc(c.from)} → ${esc(c.to)} ${ago(Date.parse(c.at) / 1000)}${c.rederived || c.cancelled || c.rebased || c.kept ? ` (${c.rederived || 0} re-quoted, ${c.cancelled || 0} cancelled, ${c.rebased || 0} re-based${c.basis != null ? ` by ${c.basis > 0 ? '+' : c.basis < 0 ? '−' : ''}${Math.abs(c.basis)}` : ''}, ${c.kept || 0} kept)` : ''}${L.length > 1 ? ` · ${L.length - 1} more in 7 days` : ''}`; };
      set('ms-c-status', `${health}${dataChip(C.health)}<span class="c-meta">last scan ${ago(Date.parse(C.snap.at) / 1000)} · ${mk.length} markets watched${closed ? ` (${closed} closed for the weekend)` : ''}${errs.length ? ` · ${errs.length} feed error${errs.length > 1 ? 's' : ''}: ${esc(errs.join(', '))}` : ''}${d1Note(C.snap)}${feedNote(C.snap)}</span>`);
    } else set('ms-c-status', C.at ? '<span class="c-bad">● No connection to the council\'s data</span> <span class="c-meta">The page keeps trying.</span>' : 'Reading the council\'s data…');
    paneDo('trades', () => {   // KPIs, equity curve and the trade table: the Trades pane
    { const z = document.getElementById('ms-c-tz'), off = -new Date().getTimezoneOffset() / 60; if (z) z.textContent = `(your time, UTC${off >= 0 ? '+' : '−'}${Math.abs(off)})`; }   // the table's times are the browser's
    // a list that holds replay rows (the system tabs do) shows the forward paper record in the tiles and the backtest replay in its
    // own labelled line: "Closed 715 · Total +497.9R" under "Live" was 99% backtest (11 Nov)
    const SP = fwdSplit(closed), kp = (lab, o) => `<div><span>${lab}</span><b>${o.n}</b></div><div><span>Win rate</span><b>${o.n ? Math.round(o.w / o.n * 100) + '%' : '—'}</b>${o.n ? `<small>${o.w} of ${o.n}</small>` : ''}</div><div><span>Total, before costs</span><b class="${o.R > 0.005 ? 'pos' : o.R < -0.005 ? 'neg' : ''}">${o.n ? rTxt(o.R) : '—'}</b></div>`;
    set('ms-c-kpi', `<div><span>Open</span><b>${open.length}</b></div>${SP.rp.n ? kp('Closed, forward', SP.fwd) : kp('Closed', SP.fwd)}${SP.rp.n ? `<p class="c-kpi-rp"><b>Backtest replay, not traded:</b> ${SP.rp.n} trades since ${new Date(SP.rp.from * 1000).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })}, ${Math.round(SP.rp.w / SP.rp.n * 100)}% won, <b class="${SP.rp.R > 0 ? 'pos' : SP.rp.R < 0 ? 'neg' : ''}">${rTxt(SP.rp.R)}</b>. The rules run over past candles; rows marked “Replay” in the table. The curve below runs through replay and forward trades together.</p>` : ''}`);
    // equity in R by close time
    const ch = closed.slice().sort((a, b) => a.closed - b.closed); let eq = 0; const pts = [0].concat(ch.map((x) => (eq += x.R)));
    if (pts.length > 2) {
      const lo = Math.min(...pts), hi = Math.max(...pts), W = 600, H = 64;
      const y = (v) => (H - 4 - (v - lo) / Math.max(1e-9, hi - lo) * (H - 8)).toFixed(1);
      set('ms-c-eq', `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Trader equity in R over ${ch.length} closed trades"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>${((g, c, d) => `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d}L${W},${H}L0,${H}Z" fill="url(#${g})" stroke="none"/>`)('eqg' + Math.random().toString(36).slice(2, 8), eq >= 0 ? 'var(--buy)' : 'var(--sell)', pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * W).toFixed(1)},${y(v)}`).join(''))}<path d="${pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * W).toFixed(1)},${y(v)}`).join('')}" fill="none" stroke="${eq >= 0 ? 'var(--buy)' : 'var(--sell)'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`);
      // underwater band: distance below the running high after each trade, worst drawdown labelled
      { let peak = 0, worst = 0, wi = 0; const dd = pts.map((v, i) => { peak = Math.max(peak, v); const d = v - peak; if (d < worst) { worst = d; wi = i; } return d; });
        if (worst < 0) { const DH = 28, yd = (v) => (v / worst * (DH - 3)).toFixed(1), xd = (i) => (i / (pts.length - 1) * W).toFixed(1);
          const area = `M0,0${dd.map((v, i) => `L${xd(i)},${yd(v)}`).join('')}L${W},0Z`;
          const host = document.getElementById('ms-c-eq'); if (host) host.insertAdjacentHTML('beforeend', `<div class="c-dd"><svg viewBox="0 0 ${W} ${DH}" preserveAspectRatio="none" role="img" aria-label="Drawdown: worst ${rTxt(worst)} below the previous high"><path d="${area}" fill="var(--sell-soft, rgba(242,87,111,.14))" stroke="none"/><path d="M0,0${dd.map((v, i) => `L${xd(i)},${yd(v)}`).join('')}" fill="none" stroke="var(--sell)" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg><span class="c-dd-l">Drawdown · worst <b>${rTxt(worst)}</b></span></div>`); } }
      // R-multiple histogram (0.5R bins) once there are enough closed trades
      if (closed.length >= 8) { const rs = closed.map((x) => x.R).filter((v) => isFinite(v)), b = (v) => Math.max(-3, Math.min(5, Math.round(v * 2) / 2)), bins = new Map();
        rs.forEach((v) => { const k = b(v); bins.set(k, (bins.get(k) || 0) + 1); });
        const keys = []; for (let k = -3; k <= 5; k += 0.5) keys.push(k); const mx = Math.max(...keys.map((k) => bins.get(k) || 0)), avg = rs.reduce((q, v) => q + v, 0) / rs.length;
        const bars = keys.map((k) => { const n = bins.get(k) || 0, h = n ? Math.max(3, n / mx * 100) : 0; return `<span class="rh-b ${k > 0 ? 'w' : k < 0 ? 'l' : 'f'}" title="${k ? rTxt(k, 1) : '0R'}${k === -3 ? ' or worse' : k === 5 ? ' or better' : ''}: ${n.toLocaleString('en-GB')} trade${n === 1 ? '' : 's'}"><i style="height:${h}%"></i></span>`; }).join('');
        const host = document.getElementById('ms-c-eq'); if (host) host.insertAdjacentHTML('beforeend', `<div class="c-rh" role="img" aria-label="Results by R: ${rs.length} closed trades, average ${rTxt(avg)}"><div class="rh-bars">${bars}</div><div class="rh-ax"><span>−3R</span><span>0</span><span>+5R</span></div><span class="c-dd-l rh-l">Results by R · ${rs.length.toLocaleString('en-GB')} trades · avg <b class="${avg >= 0 ? 'pos' : 'neg'}">${rTxt(avg)}</b></span></div>`); }
    } else set('ms-c-eq', '');
    const tableList = tab === 'live' ? list.slice().sort((a, b) => ((b.status === 'open' || b.status === 'pending') - (a.status === 'open' || a.status === 'pending')) || b.opened - a.opened) : list;
    const LIM = window.CLIM = window.CLIM || 60;
    const ST = { win: ['pos', 'Win'], loss: ['neg', 'Loss'], be: ['', 'Break-even'], open: ['st-open', 'Open'], pending: ['st-pend', 'Waiting fill'], missed: ['st-dim', 'Missed'], expired: ['st-dim', 'Expired'], skipped: ['st-dim', 'Skipped'], cancelled: ['st-dim', 'Cancelled'] };
    const dI = (x) => ({ dec: x.dec != null ? x.dec : 2 });
    // TRADES_WORDS (6 Dec 2026): each row names itself for a screen reader (Enter or Space opens its chart), counts carry
    // separators, and an empty tab says why in words: the council's own systems open nothing new while the council is Obsidian
    const rowName = (x) => `${x.label} ${x.side === 'sell' ? 'sell' : 'buy'}, ${ftime(x.opened + TZ)}, ${x.shadow ? 'shadow, ' : ''}${(ST[x.status] || ['', x.status])[1]}${x.R != null && (x.status === 'win' || x.status === 'loss' || x.status === 'be') ? ' ' + rTxt(x.R) : ''}. Enter opens it on a chart`;
    const cobC = (COUNCIL.config || {}).councilObsidian, cobT = cobC && cobC.on ? ` The council's own systems open no new trade since ${plainDay(cobC.from || '2026-12-04')}: the council trades the Obsidian desk.` : '';
    const nS = (n) => Number(n).toLocaleString('en-GB');
    // the Stop column is the stop the trade was opened with (its risk, r0, from the entry); a stop moved since is named under it (23 Dec 2026)
    const firstStop = (x) => (x.stop0 != null && Number.isFinite(+x.stop0) ? +x.stop0 : (x.beMoved || x.trailMoved) && +x.r0 > 0 ? x.entry + (x.side === 'sell' ? 1 : -1) * +x.r0 : x.stop);
    const stopCell = (x) => { const a = fmtI(firstStop(x), dI(x)), b = fmtI(x.stop, dI(x)); return a === b ? a : `${a}<small class="c-stmv">moved to ${b}</small>`; };
    set('ms-c-trades', tableList.length ? tableList.slice(0, LIM).map((x) => `<tr class="${x.shadow ? 'sh' : ''}" data-tid="${esc(x.id)}" tabindex="0" title="Show this trade on a chart" aria-label="${esc(rowName(x))}"><td>${ftime(x.opened + TZ)}</td><td><b>${esc(x.label)}</b></td><td>${PUB ? '—' : `${esc(x.name)} <small>${esc(x.pair)}</small>`}</td><td><span class="ms-chip ${x.side === 'sell' ? 'ms-chip-sell' : 'ms-chip-buy'}">${x.side.toUpperCase()}</span></td><td class="n">${fmtI(x.entry, dI(x))}</td><td class="n">${stopCell(x)}</td><td class="n">${fmtI(x.t1, dI(x))}</td><td class="${(ST[x.status] || ['', ''])[0]}" title="${PUB ? '' : esc(x.note || '')}">${x.shadow ? 'Shadow · ' : ''}${x.replay ? 'Replay · ' : ''}${x.paper && !x.replay ? 'Paper · ' : ''}${(ST[x.status] || ['', x.status])[1]}${x.R != null && (x.status === 'win' || x.status === 'loss' || x.status === 'be') ? ` ${rTxt(x.R)}` : ''}${liveR(x)}${pmChip(x)}${x.shadow && x.blockedBy && x.blockedBy.length ? ` <small>${esc(x.blockedBy.join(', '))}</small>` : ''}${tab === 'journal' && x.exit ? ` <small>${esc(x.exit)}</small>` : ''}</td></tr>`).join('')
        + (tableList.length > LIM ? `<tr class="more"><td colspan="8"><button type="button" class="ms-tbtn c-more" id="ms-c-more">Show more (${nS(tableList.length - LIM)} left of ${nS(tableList.length)})</button></td></tr>` : '')
      : `<tr><td colspan="8" class="empty">${tab === 'shadow' ? `No shadow trade${only ? ' on this market' : ''} to show. Shadow trades stopped being recorded on 3 Dec 2026.` : tab === 'journal' ? `No closed trade of the council's own systems${only ? ' on this market' : ''} to show.${cobT}` : cobT ? `No trade of the council's own systems is open${only ? ' on this market' : ''}.${cobT}` : `No council trades yet${only ? ' on this market' : ''}. The Trader takes every Ready setup it sees.`}</td></tr>`);
    if (!PUB) { try { window.MS_TRADES = { tab, open: open.length, fwd: SP.fwd, rp: SP.rp, rows: tableList.length }; document.dispatchEvent(new CustomEvent('ms:trades')); } catch (e) {} }   // the simple phone view's one sentence (#ms-ps-js)
    });
    // the Coach's live rules and rule changes (Systems pane since 3 Dec 2026: the Research tab is gone)
    paneDo('systems', () => {
    const cf = C.config || { buf: CFG.buf, minRR: CFG.minRR, paused: {}, history: [] };
    const paused = Object.entries(cf.paused || {});
    // COACH_WORDS (6 Dec 2026): the Coach's rules in plain words, one date style; setup and session keys get their names (display only)
    // 6 Dec 2026 (round 11): the plain name, then the council engine's own code beside it, e.g. "Retrace scalp, M15 → M1 (rscalp)".
    // Council-engine setups only (council/engine.mjs PAIRS / RETR, council/trader.mjs PAIRS_T), never an Obsidian rule
    const SETN = { position: 'Position, D1 → H1', swing: 'Swing, H4 → H1', intraday: 'Intraday, H1 → M5', scalp: 'Scalp, M15 → M1', rswing: 'Retrace swing, H4 → H1', rintra: 'Retrace intraday, H1 → M5', rscalp: 'Retrace scalp, M15 → M1', m30m1: 'M30 setup, M30 → M1' };
    const SESN = { asia: 'the Asia session (before 07:00 UTC)', london: 'the London session (07:00-12:00 UTC)', overlap: 'the London and New York overlap (12:00-16:00 UTC)', newyork: 'the New York session (16:00-21:00 UTC)', late: 'the late hours (after 21:00 UTC)' };
    const setN = (k) => SETN[k] ? `${SETN[k]} (${k})` : k, sesN = (k) => SESN[k] || k;
    const tag = (own) => `<small class="q-k">${own ? 'Your rule' : 'Learned'}</small> `;
    const cobOn = !!(cf.councilObsidian && cf.councilObsidian.on);
    set('ms-c-rules', (cobOn ? `<p class="ms-note c-rules-was">These rules ran the council's own systems, which open no new trade since ${esc(plainDay(cf.councilObsidian.from || '2026-12-04'))} (the council trades the Obsidian desk). Kept as they stood.</p>` : '') +
      `<span class="ms-q">Stop beyond the level: ${cf.buf} × the average range (ATR)</span><span class="ms-q">Smallest stop: ${cf.minRisk || 0.6} × ATR</span><span class="ms-q">${cf.be ? `Stop to break-even at +${cf.be}R` : 'No move to break-even'}</span><span class="ms-q">Least reward for the risk: ${cf.minRR} to 1</span><span class="ms-q">At most ${cf.maxUsd || 3} trades on the same side of the dollar</span>${cf.newsGuard ? '<span class="ms-q">No short-term trade near high-impact news</span>' : ''}` + (paused.length ? paused.map(([k, u]) => `<span class="ms-q weak">${esc(setN(k))} paused until ${esc(plainDay(u))}</span>`).join('') : '<span class="ms-q good">No setup paused</span>') +
      Object.entries(cf.pausedMarkets || {}).map(([m, u]) => `<span class="ms-q weak">${esc((INSTRUMENTS[m] || {}).label || m)} paused until ${esc(plainDay(u))}</span>`).join('') +
      Object.entries(cf.target || {}).filter(([, v]) => v === 't2').map(([k]) => `<span class="ms-q">${tag((cf.targetBy || {})[k] === 'user')}${esc(setN(k))}: ${/^r/.test(k) ? 'holds to the Origin' : 'holds to the second target'}</span>`).join('') +
      Object.entries(cf.filters || {}).map(([k, f]) => [f.d1 ? `only ${f.d1 === 'against' ? 'against' : f.d1 === 'with' ? 'with' : f.d1} the daily trend` : '', f.cf ? `only after ${f.cf === 'choch' ? 'a change of character (CHoCH)' : 'a continuation break (BO)'}` : '', f.choch ? `${f.choch === 'yes' ? 'needs' : 'skips on'} a fresh M15 or M5 change of character` : '', f.m15c ? `${f.m15c === 'yes' ? 'needs' : 'skips on'} your M15 change of character` : '', f.struct ? `only in ${f.struct} structure` : '', (f.noSession || []).length ? `skips ${f.noSession.map(sesN).join(' and ')}` : ''].filter(Boolean).map((t) => `<span class="ms-q">${tag(f.src === 'user')}${esc(setN(k))}: ${esc(t)}</span>`).join('')).join(''));
    const sh = (C.trades || []).filter((x) => x.shadow && (x.status === 'win' || x.status === 'loss')), shR = sh.reduce((a, x) => a + x.R, 0);
    // 6 Dec 2026: since 3 Dec no new shadow is recorded (config.shadowCut.all) and since 4 Dec the council is Obsidian (item 66):
    // the shadow line is then the record up to the stop, without the old "the Coach will loosen the rule" (display only)
    const shStop = cf.shadowCut && +cf.shadowCut.all > 0 ? +cf.shadowCut.all : 0, shOff = !!shStop || !!(cf.councilObsidian && cf.councilObsidian.on);
    const shWhen = shStop ? '3 Dec 2026' : '';   // the owner's stop (part 6), as the Systems pane's "Now:" line says; shadowCut.all is when the Trader applied it
    set('ms-c-shadow-sum', shOff
      ? (sh.length ? `Shadow trades (setups a rule blocked) closed before the shadow systems stopped${shWhen ? ` on ${shWhen}` : ''}: ${sh.length}, ${shR >= 0 ? '+' : ''}${shR.toFixed(1)}R. No new shadow trade is recorded${cf.councilObsidian && cf.councilObsidian.on ? ' and the council trades the Obsidian desk' : ''}: this is the record up to the stop, kept for reference.` : `No shadow trade closed before the shadow systems stopped${shWhen ? ` on ${shWhen}` : ''}.`)
      : sh.length ? `Shadow trades (blocked by rules) closed: ${sh.length}, ${shR >= 0 ? '+' : ''}${shR.toFixed(1)}R. ${shR > 0 ? 'Blocked trades are winning: the Coach will loosen the rule that blocks them.' : 'The rules are keeping you out of losing trades.'}` : 'Blocked setups are followed as shadow trades so the Coach can check every rule it adds.');
    set('ms-c-notes', C.coach ? (C.coach.notes || []).map((n) => `<li>${esc(n)}</li>`).join('') : '<li>The statistical Coach runs once a day with the Trader.</li>');
    set('ms-c-hist', (cf.history || []).slice(-8).reverse().map((h) => `<li class="${/^user|owner/i.test(String(h.by)) ? 'by-you' : 'by-coach'}"><span>${esc(plainDay(h.at))} · ${/^user|owner/i.test(String(h.by)) ? 'you' : /^coach/i.test(String(h.by)) ? 'the Coach' : esc(h.by)}</span><b>${mnTxt(esc(String(h.change == null ? '' : h.change).replace(/^([a-z0-9]+):/, (m, k) => SETN[k] ? setN(k) + ':' : m)))}</b><em>${mnTxt(esc(h.why))}</em></li>`).join('') || '<li class="empty">No rule changes yet.</li>');
    });
    renderHome();
    const m1p = panes['1m']; councilHere(m1p && m1p.bars ? m1p.bars[m1p.bars.length - 1].close : null);
  }
  const PM_NAME = { news: 'news spike', gap: 'gap through the stop', noise: 'stop too tight', hunt: 'stop hunted', gaveback: 'gave back profit', late: 'late entry', against: 'against D1', 'retrace-fail': 'retracement never came', reversal: 'real reversal', normal: 'normal loss', becost: 'break-even cost a win', besaved: 'break-even saved it', leftmoney: 'left money', clean: 'clean win' };
  // live result of an open council trade at the last Trader scan price
  const liveR = (x) => { if (x.status !== 'open') return ''; const m = COUNCIL.snap && COUNCIL.snap.markets && COUNCIL.snap.markets[x.market]; if (!m || !m.price) return '';
    const r0 = risk0(x), r = r0 ? (m.price - x.entry) * (x.side === 'sell' ? -1 : 1) / r0 : NaN; return isFinite(r) ? ` <b class="${r >= 0 ? 'pos' : 'neg'}">${rTxt(r)}</b>` : ''; };
  const pmChip = (x) => !PUB && x.pm && x.pm.cause ? ` <span class="c-pm-v ${x.pm.verdict}" title="${esc(x.pm.detail + ' Lesson: ' + x.pm.lesson)}">${esc(PM_NAME[x.pm.cause] || x.pm.cause)}</span>` : '';
  // ─── Tap a council trade: see it on a chart (entry, stop, target, where it filled and where it exited) ───
  const TV = { chart: null, series: null, lines: [], pv: [], req: 0, mode: 'after', ov: null, ctx: null };
  function tvPickTf(x) {
    const now = Date.now() / 1000, start = x.filled || x.opened, end = x.closed || now, dur = Math.max(60, end - start);
    for (const id of ['1m', '5m', '15m', '1h', '4h', '1d']) {
      const tf = TFS.find((t) => t.id === id), pad = Math.max(dur * 0.5, 40 * tf.sec);
      if (now - (start - pad) <= 700 * tf.sec && dur <= 250 * tf.sec) return { tf, pad, start, end };
    }
    const tf = TFS[0]; return { tf, pad: 40 * tf.sec, start, end };
  }
  // a window around any past trade: the smallest timeframe that fits it in about 1000 candles
  function tvPickWin(x) {
    const start = x.filled || x.opened, end = x.closed || Date.now() / 1000, dur = Math.max(60, end - start);
    for (const id of ['1m', '5m', '15m', '1h']) { const tf = TFS.find((t) => t.id === id), pad = Math.max(dur * 0.5, 40 * tf.sec); if ((end - start + 2 * pad) / tf.sec <= 1000) return { tf, pad, start, end }; }
    const tf = TFS.find((t) => t.id === '1h'); return { tf, pad: 40 * tf.sec, start, end };
  }
  async function rangeBars(tf, I, from, to) {
    { const b = await mdBars(I, tf, `from=${Math.floor(from)}&to=${Math.ceil(to)}`); if (b) { b.src = 'OANDA'; return b; } }
    const map = (k) => ({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4] });
    if (I.binance) try {
      let out = [], st = Math.floor(from) * 1000; const end = Math.ceil(to) * 1000;
      for (let k = 0; k < 5 && st < end; k++) {
        const raw = await getJSON(`https://api.binance.com/api/v3/klines?symbol=${I.binance}&interval=${tf.binance}&startTime=${st}&endTime=${end}&limit=1000`);
        if (!Array.isArray(raw) || !raw.length) break;
        out = out.concat(raw.map(map)); if (raw.length < 1000) break; st = raw[raw.length - 1][0] + 1;
      }
      if (out.length) return out;
    } catch (e) { /* next source */ }
    if (I.bitstamp) try {
      const lim = Math.min(1000, Math.ceil((to - from) / tf.sec) + 2);
      const j = await getJSON(`https://www.bitstamp.net/api/v2/ohlc/${I.bitstamp}/?step=${tf.sec}&limit=${lim}&start=${Math.floor(Math.max(from, to - 1000 * tf.sec))}`);
      const rows = j && j.data && j.data.ohlc;
      if (Array.isArray(rows) && rows.length) return rows.map((k) => ({ time: +k.timestamp, open: +k.open, high: +k.high, low: +k.low, close: +k.close })).sort((a, b) => a.time - b.time);
    } catch (e) { /* next source */ }
    const r = await fetchBars(tf, I, 720, true); r.bars.src = r.src; return r.bars;
  }
  async function paxgWindow(W) {   // Binance PAXGUSDT (the replay's own source) for [start - pad, end + pad]
    const a = Math.floor(W.start - W.pad) * 1000, iv = W.tf.binance;
    let out = [], st = a; const end = Math.ceil(W.end + W.pad) * 1000;
    for (let k = 0; k < 5 && st < end; k++) { const raw = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=${iv}&startTime=${st}&endTime=${end}&limit=1000`); if (!Array.isArray(raw) || !raw.length) break; out = out.concat(raw); if (raw.length < 1000) break; st = raw[raw.length - 1][0] + 1; }
    return out.map((k) => ({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4] }));
  }
  async function nqBars(W) {   // Yahoo NQ=F around the trade; if the browser can't reach Yahoo, the candles saved on council-data
    const yi = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '60m' }[W.tf.id] || '5m', p1 = Math.floor(W.start - W.pad), p2 = Math.ceil(W.end + W.pad);
    const parse = (j) => { const r = j && j.chart && j.chart.result && j.chart.result[0]; if (!r) return []; const q = r.indicators.quote[0], o = [];
      (r.timestamp || []).forEach((t, i) => { const v = [q.open[i], q.high[i], q.low[i], q.close[i]]; if (v.every((z) => z != null)) o.push({ time: t, open: v[0], high: Math.max(...v), low: Math.min(...v), close: v[3] }); }); return o; };
    try { const b = parse(await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/NQ%3DF?interval=${yi}&period1=${p1}&period2=${p2}&includePrePost=true`)); if (b.length) return b; } catch (e) {}
    const files = yi === '1m' ? ['1m-0', '1m-1', '1m-2', '1m-3'] : yi === '60m' ? ['1h'] : ['5m'];
    let all = [];
    for (const f of files) { try { all = all.concat(parse(await getJSON(`${CDATA}research/candles/nq/${f}.json`))); } catch (e) {} }
    if (yi === '15m') { const m = new Map(); for (const b of all) { const t = Math.floor(b.time / 900) * 900, c = m.get(t); if (!c) m.set(t, { ...b, time: t }); else { c.high = Math.max(c.high, b.high); c.low = Math.min(c.low, b.low); c.close = b.close; } } all = [...m.values()]; }
    const seen = new Set(); return all.filter((b) => b.time >= p1 && b.time <= p2 && !seen.has(b.time) && seen.add(b.time)).sort((a, b) => a.time - b.time);
  }
  // trade ticket (7 Nov loop): an open or pending council trade, ready to place by hand in MT5, cTrader or TradingView
  function tradeTicket(x, pub) {
    const el = document.getElementById('ms-tv-tk'); if (!el) return;
    const live = x && (x.status === 'open' || x.status === 'pending') && isFinite(x.entry) && isFinite(x.stop);
    if (!live || pub) { el.hidden = true; el.innerHTML = ''; return; }
    const I = INSTRUMENTS[x.market] || {}, d = (x.dec ?? I.dec ?? 2) + (I.spot ? 1 : 0), f = (v) => (+v).toFixed(d), sym = String(x.label || I.label || x.market).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const buy = x.side !== 'sell', tp = isFinite(x.t1) ? x.t1 : null, now = x.market === instKey && panes['1m'] && panes['1m'].raw && panes['1m'].raw.length ? panes['1m'].raw[panes['1m'].raw.length - 1].close + (G.offset || 0) : null;
    const kind = x.status === 'open' ? 'MARKET (already filled at ' + f(x.entry) + ')' : now == null ? (buy ? 'BUY LIMIT/STOP' : 'SELL LIMIT/STOP') : `${buy ? 'BUY' : 'SELL'} ${(buy ? x.entry < now : x.entry > now) ? 'LIMIT' : 'STOP'}`;
    const type = x.status === 'open' ? (buy ? 'BUY' : 'SELL') : kind, risk = Math.abs(x.entry - x.stop);
    const size = x.market === instKey && typeof sizeText === 'function' ? sizeText(risk, x.entry) : '';
    const mt5 = `${sym} ${type} ${f(x.entry)} SL ${f(x.stop)}${tp != null ? ` TP ${f(tp)}` : ''}`;
    const ct = `${buy ? 'Buy' : 'Sell'} ${x.status === 'open' ? 'market' : type.split(' ').slice(1).join(' ').toLowerCase() + ' order'} ${sym} @ ${f(x.entry)} | Stop loss ${f(x.stop)}${tp != null ? ` | Take profit ${f(tp)}` : ''}`;
    const txt = [`Council ${x.name || x.k} · ${I.label || x.label} · ${buy ? 'BUY' : 'SELL'}${x.shadow ? ' (shadow)' : ''}`, `Entry ${f(x.entry)}${x.status === 'pending' ? ' (pending)' : ''}`, `Stop ${f(x.stop)} (risk ${f(risk)})`, tp != null ? `Target ${f(tp)}${x.rr ? ` (${rrTxt(x.rr)})` : ''}` : 'Target: trailing', size ? `Size at your risk setting: ${size}` : '', 'Paper / research signal, not advice.'].filter(Boolean).join('\n');
    el.hidden = false;
    el.innerHTML = `<b class="tk-h">Ticket</b><code class="tk-l" title="MT5 order">${esc(mt5)}</code>${size ? `<span class="tk-sz">Size ${esc(size)}</span>` : ''}<span class="tk-b"><button type="button" data-tk="mt5">Copy MT5</button><button type="button" data-tk="ct">Copy cTrader</button><button type="button" data-tk="txt">Copy text</button><a href="${window.msTvUrl ? window.msTvUrl(x.market, '15m') : '#'}" target="_blank" rel="noopener">TradingView</a></span>`;
    const val = { mt5, ct, txt };
    el.querySelectorAll('[data-tk]').forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(val[b.dataset.tk]); } catch (e) { msCopy(val[b.dataset.tk]); } const o = b.textContent; b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = o; }, 1400); window.msTrack && msTrack('Trade ticket', { fmt: b.dataset.tk }); });
  }
  async function openTrade(id, keep, tf) {
    if (!keep) window.msTrack && msTrack('Trade review');
    const x = (COUNCIL.trades || []).concat(sysTrades()).find((t) => t.id === id), dlg = document.getElementById('ms-tv');
    if (!x || !dlg) return;
    // timeframe and history (6 Nov, owner: more candles back and other timeframes when reviewing a loss); tf: from a #trade/<id>/<tf> link
    if (!keep || TV.curId !== id) { TV.tfSel = tf && TFS.some((t) => t.id === tf) ? tf : null; TV.extra = 0; }
    TV.curId = id;
    document.querySelectorAll('#ms-tv-tf [data-tvtf]').forEach((b) => { const on = b.dataset.tvtf === (TV.tfSel || 'auto'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    // NQ (paper setups) is not one of the page's markets: chart it from Yahoo NQ=F, or the candles saved on council-data
    const I = INSTRUMENTS[x.market] || (x.market === 'nq' ? { label: 'NQ', name: 'Nasdaq 100 futures', dec: 2, nq: true } : null); if (!I) return;
    // replay trades: candles around the trade's own dates, raw PAXG (their levels are PAXG, no spot shift); replays run on spot gold
    // (src 'spot' / HistData, 7 Nov) read OANDA spot through rangeBars instead, which also works where Binance is blocked
    const rpGold = !!x.replay && x.market === 'xau' && !/spot|histdata/i.test(x.src || '');
    const s = x.side === 'sell' ? -1 : 1, d = { dec: x.dec != null ? x.dec : I.dec }, f = (v) => fmtI(v, d);
    // the first stop: a trade whose stop moved (break-even or trail) keeps its first risk in r0 (trade viewer, 7 Nov: trailed trades drew the moved stop as the stop)
    const r0 = x.r0 || (x.beMoved || x.trailMoved ? 0 : Math.abs(x.entry - x.stop)), stop0 = x.stop0 != null && isFinite(x.stop0) ? +x.stop0 : (x.beMoved || x.trailMoved) && r0 ? x.entry - s * r0 : x.stop;
    // every R through rTxt (12 Nov: the title read "Loss -1R" / "Win +2R" beside "−1.05R" elsewhere)
    const res = x.status === 'win' ? `Win ${rTxt(x.R)}` : x.status === 'loss' ? `Loss ${rTxt(x.R != null ? x.R : -1)}${x.R != null && x.R !== -1 && x.exit ? ` (${x.exit})` : ''}` : x.status === 'be' ? `Break-even ${rTxt(0)}` : (ST_NAME[x.status] || x.status);
    document.getElementById('ms-tv-t').textContent = PUB ? `${x.label} ${x.side === 'sell' ? 'sell' : 'buy'}` : `${x.label} · ${x.name} ${x.pair} · ${x.side === 'sell' ? 'Sell' : 'Buy'} · ${res}${x.shadow ? ' (shadow)' : ''}`;
    document.getElementById('ms-tv-s').innerHTML = PUB ? '' : x.pm && x.pm.title ? `<b class="c-pm-v ${x.pm.verdict}" style="margin:0 6px 0 0">${x.pm.verdict === 'system' ? 'System' : 'Market'}</b><b>${esc(x.pm.title)}</b> · ${mnTxt(esc(x.pm.detail))} <br>Lesson: ${mnTxt(esc(x.pm.lesson))}${x.shadow && x.note ? `<br>${mnTxt(esc(x.note))}` : ''}` : mnTxt(esc(x.note || ''));
    // the conditions at the signal, the ones the Coach learns from (D1, structure, the CHoCH rule, session) and the entry style
    const ft = x.feat || {}, cond = [ft.d1 && `${ft.d1 === 'with' ? 'With' : 'Against'} D1`, ft.struct && ft.struct !== 'n/a' && `${ft.struct === 'main' ? 'Main' : 'Internal'} structure`,
      ft.cf && (ft.cf === 'choch' ? 'CF is a CHoCH' : 'CF is a continuation BO'), ft.choch && (ft.choch === 'yes' ? 'Fresh M15/M5 CHoCH' : 'No fresh M15/M5 CHoCH'), ft.m15c && (ft.m15c === 'yes' ? 'Your M15 CHoCH within the hour' : 'No M15 CHoCH (yours) within the hour'),
      ft.session && (SESSION_NAME[ft.session] || ft.session), x.entryMode === 'market' && 'Market entry'].filter(Boolean);
    document.getElementById('ms-tv-k').innerHTML = `${cond.length && !PUB ? `<span class="tv-cond">At the signal <b>${cond.map(esc).join(' · ')}</b></span>` : ''}<span><i style="background:#2962ff"></i>Entry <b>${f(x.entry)}</b></span><span><i style="background:${DNC}"></i>Stop <b>${f(stop0)}</b></span>${x.beMoved ? `<span><i style="background:#8a94a8"></i>Stop moved to entry</span>` : ''}${x.t1 == null || !isFinite(x.t1) ? `<span><i style="background:${UPC}"></i>Target <b>none</b> (trend trade: rides until its exit rule)</span>` : `<span><i style="background:${UPC}"></i>Target <b>${f(x.t1)}</b>${x.tp1 != null ? ` (${/^r/.test(x.k) ? 'the Origin' : 'target 2'}; target 1 ${f(x.tp1)})` : ''}</span>`}${x.rr != null && isFinite(x.rr) ? `<span title="Planned reward for 1R of risk, not a result">Planned <b>${rrTxt(x.rr)}</b></span>` : ''}${x.mfe != null ? `<span>Best <b>${rTxt(x.mfe)}</b></span>` : ''}<span>${ftime(x.opened + TZ)}${x.closed ? ' → ' + ftime(x.closed + TZ) : ''}</span><a href="?s=${esc(x.market)}#charts">Open ${esc(I.label)} charts</a>`;
    tradeTicket(x, PUB);
    { const nb = document.getElementById('ms-tv-nb'), T = window.MS_TRV; if (nb) { nb.innerHTML = PUB || !T ? '' : T.nbHtml(x, !!(x.pm && x.pm.title) && !x.shadow); nb.hidden = !nb.innerHTML; } }   // note + blockers (#ms-trv-js)
    const msg = document.getElementById('ms-tv-m'); msg.hidden = false; msg.textContent = 'Loading candles…';
    if (!dlg.open) dlg.showModal();
    if (window.MS_TRV) window.MS_TRV.opened('ms', id, TV.tfSel);   // the #trade/<id> link and the back button (#ms-trv-js)
    if (keep) TV.ctx = null; else rvOpen(x);   // a timeframe switch keeps the review being written
    const host = document.getElementById('ms-tv-c'), th = THEMES[G.theme];
    if (!TV.chart) {
      TV.chart = LW.createChart(host, { autoSize: true, layout: { background: { type: 'gradient', topColor: th.bgTop || th.bg, bottomColor: th.bg }, textColor: th.text, fontSize: 11 }, grid: { vertLines: { visible: false }, horzLines: { visible: false } }, crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: 'rgba(140, 150, 170, 0.55)', style: LW.LineStyle.Dashed, labelBackgroundColor: '#2b3242' }, horzLine: { color: 'rgba(140, 150, 170, 0.55)', style: LW.LineStyle.Dashed, labelBackgroundColor: '#2b3242' } }, rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.14, bottom: 0.08 } }, timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false } });
      { const lg = document.createElement('div'); lg.className = 'ch-lg'; lg.setAttribute('aria-hidden', 'true'); host.style.position = 'relative'; host.appendChild(lg); TV.lg = lg;
        TV.legend = (i) => { const C = TV.ctx; if (!C || !C.data || !C.data.length) { lg.innerHTML = ''; return; } const D = C.data; if (typeof i !== 'number' || i < 0 || i >= D.length || D[i].open == null) { i = D.length - 1; if (TV.mode === 'before' && C.iE >= 0) i = C.iE; }
          const b = D[i]; if (!b || b.open == null) { lg.innerHTML = ''; return; } const pv = i > 0 && D[i - 1].close != null ? D[i - 1].close : b.open, ch = b.close - pv, cl = ch >= 0 ? 'up' : 'dn', f = C.f, dd = new Date((b.time - TZ) * 1000);
          lg.innerHTML = `<span class="k">O</span><b class="${cl}">${f(b.open)}</b><span class="k">H</span><b class="${cl}">${f(b.high)}</b><span class="k">L</span><b class="${cl}">${f(b.low)}</b><span class="k">C</span><b class="${cl}">${f(b.close)}</b><b class="${cl} chg">${ch >= 0 ? '+' : '−'}${f(Math.abs(ch))}</b><span class="t">${dd.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>`; };
        TV.chart.subscribeCrosshairMove((pr) => TV.legend(pr && pr.point && pr.logical != null ? Math.round(pr.logical) : null)); }
      TV.series = TV.chart.addCandlestickSeries({ ...candleCols(), priceLineVisible: false, lastValueVisible: false });
      TV.ov = new Overlay(); TV.series.attachPrimitive(TV.ov);
      TV.series.applyOptions({ autoscaleInfoProvider: (orig) => { const r = orig(); if (r && r.priceRange && TV.pv.length) { r.priceRange.minValue = Math.min(r.priceRange.minValue, ...TV.pv); r.priceRange.maxValue = Math.max(r.priceRange.maxValue, ...TV.pv); } return r; } });
    } else TV.chart.applyOptions({ layout: { background: { type: 'gradient', topColor: th.bgTop || th.bg, bottomColor: th.bg }, textColor: th.text }, grid: { vertLines: { visible: false }, horzLines: { visible: false } } });
    // the stop's path (trailing / break-even trades): a dotted step line, from the record or rebuilt from the candles (#ms-trv-js)
    if (!TV.trail) TV.trail = TV.chart.addLineSeries({ color: DNC, lineWidth: 2, lineStyle: LW.LineStyle.Dotted, lineType: LW.LineType ? LW.LineType.WithSteps : 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    TV.lines.forEach((l) => TV.series.removePriceLine(l)); TV.lines = []; TV.series.setData([]); TV.series.setMarkers([]); TV.trail.setData([]);
    const req = ++TV.req, W0 = (I.nq || x.replay) ? tvPickWin(x) : tvPickTf(x), tfC = TV.tfSel ? TFS.find((t) => t.id === TV.tfSel) : null;
    const W = tfC ? { tf: tfC, start: W0.start, end: W0.end, pad: Math.max(W0.pad, 60 * tfC.sec) } : { ...W0 };
    W.pad += (TV.extra || 0) * W.tf.sec;
    W.pad = Math.min(W.pad, 3800 * W.tf.sec);   // at most ~4 pages of candles before the trade
    const tfn = document.getElementById('ms-tv-tfn'); if (tfn) tfn.textContent = `${W.tf.label}${TV.extra ? ` · +${TV.extra} candles back` : ''}`;
    let bars;
    try { bars = I.nq ? await nqBars(W) : rpGold ? await paxgWindow(W) : await rangeBars(W.tf, I, W.start - W.pad, Math.min(Date.now() / 1000, W.end + Math.max(W.pad * 0.4, 30 * W.tf.sec))); } catch (e) { if (req === TV.req) msg.textContent = `Couldn't load ${I.label} candles: ${e.message || e}`; return; }
    if (req !== TV.req) return;
    if (!bars || !bars.length) { msg.textContent = `No ${I.label} candles are available for this trade's dates.`; return; }
    // gold: the candles are PAXG, the trade's levels are XAU/USD spot (the Trader shifts PAXG by the spot basis), so shift
    // the candles the same way or the entry, stop and target sit a few dollars off the price they were set on
    let off = 0;
    if (I.spot && bars.length && !rpGold && bars.src !== 'OANDA') {
      try { const j = await getJSON('https://api.gold-api.com/price/XAU'), o = +j.price - bars[bars.length - 1].close; if (isFinite(o) && Math.abs(o) < 150) off = o; }
      catch (e) { if (INST === I) off = G.offset || 0; }
      if (req !== TV.req) return;
    }
    const from = W.start - W.pad, to = Math.min(Date.now() / 1000, W.end + W.pad);
    const data = bars.filter((b) => b.time >= from - 5 * W.tf.sec && b.time <= to + 5 * W.tf.sec).map((b) => ({ time: b.time + TZ, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off }));
    if (!data.length) { msg.textContent = `The ${W.tf.label} candles for this trade are no longer available from the data feed.`; return; }
    msg.hidden = true;
    TV.series.applyOptions({ priceFormat: { type: 'price', precision: d.dec, minMove: Math.pow(10, -d.dec) } });
    { const r0v = Math.abs(x.entry - stop0) || 1, near = (v) => v != null && isFinite(v) && Math.abs(v - x.entry) <= 4.5 * r0v; TV.pv = [x.entry, stop0, x.tp1, x.t1].filter(near); if (!near(x.t1) && !near(x.tp1)) TV.pv.push(x.entry + (x.side === 'sell' ? -2 : 2) * r0v); }
    TV.series.setData(data);
    const line = (price, color, title, style) => TV.lines.push(TV.series.createPriceLine({ price, color, lineWidth: 2, lineStyle: style || LW.LineStyle.Solid, axisLabelVisible: true, title }));
    line(x.entry, '#2962ff', 'Entry'); line(stop0, DNC, 'Stop'); if (x.t1 != null && isFinite(x.t1)) line(x.t1, UPC, x.tp1 != null ? (/^r/.test(x.k) ? 'Target (Origin)' : 'Target 2') : 'Target');
    if (x.tp1 != null) line(x.tp1, UPC, 'Target 1', LW.LineStyle.Dashed);
    if (x.beMoved) line(x.entry, '#8a94a8', 'Stop at entry', LW.LineStyle.Dashed);
    else if (x.trailMoved && (x.status === 'open' || x.status === 'pending') && isFinite(x.stop) && x.stop !== stop0) line(x.stop, '#8a94a8', 'Stop now', LW.LineStyle.Dashed);
    const snap =(t) => { let best = data[0].time; for (const b of data) { if (b.time <= t + TZ) best = b.time; else break; } return best; };
    const mk = [];
    if (x.filled && x.filled !== x.opened && snap(x.filled) !== snap(x.opened)) mk.push({ time: snap(x.opened), position: s > 0 ? 'belowBar' : 'aboveBar', color: '#8a94a8', shape: 'circle', text: Math.abs(snap(x.filled) - snap(x.opened)) > 4 * W.tf.sec ? 'Signal' : '' });
    mk.push({ time: snap(x.filled || x.opened), position: s > 0 ? 'belowBar' : 'aboveBar', color: '#2962ff', shape: s > 0 ? 'arrowUp' : 'arrowDown', text: x.filled ? `${x.side === 'sell' ? 'Sell' : 'Buy'} ${f(x.entry)}` : 'Order placed' });
    if (x.closed && ['win', 'loss', 'be'].includes(x.status)) {
      const px = x.exit || (x.status === 'win' && x.t1 == null) ? x.entry + s * x.R * (x.r0 || Math.abs(x.entry - stop0)) : x.status === 'win' ? x.t1 : x.status === 'be' ? x.entry : stop0;
      mk.push({ time: snap(x.closed), position: (x.status === 'win') === (s > 0) ? 'aboveBar' : 'belowBar', color: x.status === 'win' ? UPC : x.status === 'loss' ? DNC : '#8a94a8', shape: 'square', text: `${x.exit ? 'Out' : x.status === 'win' ? 'Target' : x.status === 'loss' ? 'Stopped' : 'Break-even'} ${f(px)}` });
    }
    TV.series.setMarkers(mk.sort((a, b) => a.time - b.time));
    TV.chart.timeScale().setVisibleRange({ from: from + TZ, to: to + TZ });
    // keep what the before/after views need: the candles, the entry and exit bars, the markers
    const idxOf = (t) => { const tt = snap(t); return data.findIndex((b) => b.time === tt); };
    TV.ctx = { x, data, mk: mk.slice(), iE: idxOf(x.filled || x.opened), iX: x.closed ? idxOf(x.closed) : -1, s, stop0, f, from, to, title: document.getElementById('ms-tv-t').textContent };
    if (window.MS_TRV) { const C = TV.ctx, sp = window.MS_TRV.stopPath(x, data, C.iE, C.iX, { s, stop0, tz: TZ, be: x.beMoved && !x.noBe ? x.beAt || (COUNCIL.config && COUNCIL.config.be) || null : null });
      C.trail = sp; window.MS_TRV.keyTrail(document.getElementById('ms-tv-k'), sp, f, DNC); }
    tvApply(TV.mode);
  }
  // Before = the chart as it was when the trade was taken, with the prediction arrow (entry → target); After = what happened
  function tvApply(mode) {
    const C = TV.ctx; if (!C || !TV.series) return;
    TV.mode = mode;
    document.querySelectorAll('.tv-ba [data-ba]').forEach((b) => b.classList.toggle('on', b.dataset.ba === mode));
    const { x, data, iE, iX, s, f } = C, before = mode === 'before', n = data.length;
    TV.series.setData(before ? data.map((b, i) => (i <= iE ? b : { time: b.time })) : data);
    TV.series.setMarkers(before ? C.mk.filter((m) => m.time <= data[Math.max(0, iE)].time && !/Target|Stopped|Break-even|Out after/.test(m.text)) : C.mk);
    if (TV.trail) TV.trail.setData(!before && C.trail ? C.trail.pts : []);
    const tgtIdx = iX > iE ? iX : Math.min(n + 10, iE + 30), sell = s < 0, items = { boxes: [], lines: [], labels: [], path: [], vlines: [], segs: [] };
    // trailing-stop trades (replica since 4 Nov): the arrow aims at the 2R mark, the target line is only the 10R cap
    const noTgt = x.t1 == null || !isFinite(x.t1), trailing = !!x.trail || x.rr >= 10 || noTgt, aim = trailing ? (x.tp1 != null ? x.tp1 : x.entry + s * 2 * Math.abs(x.entry - C.stop0)) : x.t1;
    if (iE >= 0) {
      // position tool: reward box (entry to target, or to the 2R mark when the target is a far cap / none) and risk box (entry to stop), from entry to exit
      const r0v = Math.abs(x.entry - C.stop0) || 1, rwP = !noTgt && Math.abs(x.t1 - x.entry) <= 4.5 * r0v ? x.t1 : aim, endI = before ? tgtIdx : (iX > iE ? iX : n - 1 + 2);
      items.boxes.push({ kind: 'rw', entry: x.entry, l1: iE, l2: endI, lo: Math.min(x.entry, rwP), hi: Math.max(x.entry, rwP), fill: 'rgba(8,153,129,0.20)', stroke: 'rgba(8,153,129,0.7)' });
      items.boxes.push({ kind: 'rk', entry: x.entry, l1: iE, l2: endI, lo: Math.min(x.entry, C.stop0), hi: Math.max(x.entry, C.stop0), fill: 'rgba(242,54,69,0.20)', stroke: 'rgba(242,54,69,0.7)' });
      items.labels.push({ l: iE, dx: 6, p: rwP, dy: sell ? 14 : -5, text: `${rrTxt((rwP - x.entry) * s / r0v)} · ${f(rwP)}`, color: '#089981' }, { l: iE, dx: 6, p: C.stop0, dy: sell ? -5 : 14, text: `${rTxt(-1)} · ${f(C.stop0)}`, color: '#f23645' });
      if (!before && x.status === 'open') { const L = (window.MS_LIVE && window.MS_LIVE.items || []).find((i) => i.x.id === x.id); if (L && L.fl != null) items.labels.push({ l: n - 1, p: data[n - 1].close, pill: true, bg: L.fl >= 0 ? '#089981' : '#f23645', dy: (L.fl >= 0) === (s > 0) ? -22 : 22, text: `Now ${rTxt(L.fl)}` }); }
    }
    if (iE >= 0 && before) {
      items.path = [{ l: iE, p: x.entry }, { l: tgtIdx, p: aim }];   // dashed arrow: the predicted move
      items.labels.push({ l: Math.round((iE + tgtIdx) / 2), p: (x.entry + aim) / 2, pill: true, bg: '#2962ff', dy: sell ? 18 : -18, text: noTgt ? `Prediction: ${sell ? 'SELL' : 'BUY'}, ${rrTxt(2)} at ${f(aim)}, then ride the trend (no fixed target)` : trailing ? `Prediction: ${sell ? 'SELL' : 'BUY'}, ${rrTxt(2)} at ${f(aim)}, then trail` : `Prediction: ${sell ? 'SELL' : 'BUY'} to ${f(x.t1)} (${rrTxt(x.rr)})` });
    }
    if (iE >= 0) {
      items.vlines.push({ l: iE, color: '#2962ff', text: before ? 'Signal (now)' : 'Signal' });
      if (!before && iX > 0 && ['win', 'loss', 'be'].includes(x.status)) {
        const px = x.status === 'win' && !x.exit && !noTgt ? x.t1 : x.status === 'loss' && !x.exit ? C.stop0 : x.entry + s * (x.R || 0) * Math.abs(x.entry - C.stop0);
        items.labels.push({ l: iX, p: px, pill: true, bg: x.R > 0 ? '#089981' : x.R < 0 ? '#f23645' : '#8a94a8', dy: (px > x.entry) ? -30 : 30, text: `Result: ${x.R > 0 ? 'win' : x.R < 0 ? 'loss' : 'break-even'} ${rTxt(x.R)}${x.exit ? ` · out after ${x.exit}` : ''}` });
      }
    }
    if (TV.ov) TV.ov.set(items);
    if (TV.legend) TV.legend();
    // Before: show the run-up to the signal and room for the predicted move; After: the whole trade
    if (before && iE >= 0) TV.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, iE - 70), to: tgtIdx + 12 });
    else TV.chart.timeScale().setVisibleRange({ from: C.from + TZ, to: C.to + TZ });
  }
  async function tvSaveBoth() {
    const C = TV.ctx; if (!C || !TV.chart) return;
    const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), keep = TV.mode, name = `${C.x.label}-${C.x.name}-${new Date((C.x.opened) * 1000).toISOString().slice(0, 16).replace(':', '')}`.replace(/[^\w-]+/g, '_');
    if (TV.ov) TV.ov.allBottom = true;
    for (const m of ['before', 'after']) {
      tvApply(m); await wait();
      const cv = TV.chart.takeScreenshot(), out = document.createElement('canvas'), ctx = out.getContext('2d');
      out.width = cv.width; out.height = cv.height + 34; ctx.fillStyle = THEMES[G.theme].bg; ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(cv, 0, 34); ctx.fillStyle = THEMES[G.theme].text; ctx.font = '600 15px -apple-system, Roboto, sans-serif';
      ctx.fillText(`${m === 'before' ? 'BEFORE — the prediction' : 'AFTER — what happened'} · ${C.title}`, 10, 22);
      const a = document.createElement('a'); a.download = `${name}-${m}.png`; a.href = out.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
      await new Promise((r) => setTimeout(r, 300));
    }
    if (TV.ov) TV.ov.allBottom = false;
    tvApply(keep);
  }
  const ST_NAME = { open: 'Open', pending: 'Waiting fill', missed: 'Missed', expired: 'Expired', skipped: 'Skipped', cancelled: 'Cancelled' };
  const SESSION_NAME = { asia: 'Asia session', london: 'London session', overlap: 'London/New York overlap', newyork: 'New York session', late: 'Late session' };
  ['ms-c-trades', 'ms-c-pm', 'ms-cal-day', 'ms-rep-list', 'ms-active', 'ms-nq-list', 'h-act-list'].forEach((cid) => {
    const el = document.getElementById(cid); if (!el) return;
    el.addEventListener('click', (ev) => { const r = ev.target.closest('[data-tid]'); if (r) openTrade(r.dataset.tid); });
    el.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const r = ev.target.closest('[data-tid]'); if (r) { ev.preventDefault(); openTrade(r.dataset.tid); } });
  });
  { const dlg = document.getElementById('ms-tv'), bx = document.getElementById('ms-tv-x');
    if (bx) bx.addEventListener('click', () => dlg.close());
    const tfb = document.getElementById('ms-tv-tf');
    if (tfb) tfb.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b || !TV.curId) return;
      if (b.dataset.tvtf) { TV.tfSel = b.dataset.tvtf === 'auto' ? null : b.dataset.tvtf; TV.extra = 0; }
      else if (b.dataset.tvmore) TV.extra = (TV.extra || 0) + 300;
      openTrade(TV.curId, true);
    });
    { const sp = document.getElementById('ms-tv-s'); if (sp) sp.addEventListener('click', () => sp.classList.toggle('open')); }
    const ba = document.querySelector('.tv-ba'); if (ba) ba.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ba]'); if (!b) return; if (b.dataset.ba === 'save') tvSaveBoth(); else tvApply(b.dataset.ba); });
    if (dlg) dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); }); }
  // for the trade replay router (#ms-trv-js): #trade/<id> links, the scoreboard readout and the ICT desk's chart reuse these
  window.msFindTrade = (id) => (COUNCIL.trades || []).concat(sysTrades()).find((t) => t.id === id) || null;
  window.msCouncilLoaded = () => !!COUNCIL.trades;
  window.msOpenTrade = (id, tf) => openTrade(id, false, tf);
  window.msTvCur = () => TV.curId;
  window.msRangeBars = (mkt, tfId, from, to) => { const I = INSTRUMENTS[mkt], tf = TFS.find((t) => t.id === tfId); return I && tf ? rangeBars(tf, I, from, to) : Promise.reject(new Error('no ' + mkt + ' ' + tfId)); };
  // ─── Loss review (owner, 6 Nov): every losing trade stacked by the strategy that took it; draw on its chart and write why
  // the setup failed. Reviews live in this browser (localStorage msLossRev) and, with a GitHub token, in council-data
  // reviews/losses.json, which the trader reads: the reasons that match its own review causes (stop hunt, stop too tight,
  // late entry, news) count in its lesson rules, and the rest are summarised per strategy as rule ideas to test.
  const RV_TAGS = [['htf', 'Against the higher-timeframe trend'], ['level', 'Into a key level or zone'], ['hunt', 'Stop swept, then it went to target'], ['noise', 'Stop too tight'], ['late', 'Late entry, chased'], ['chop', 'Range or chop, no trend'], ['news', 'News or volatility'], ['setup', 'Not a valid setup'], ['market', 'Good setup, the market just turned']];
  const RV_COLORS = ['#f23645', '#089981', '#f5a623', '#2962ff', '#ffffff'];
  const RV = { map: {}, x: null, tool: null, color: RV_COLORS[0], strokes: [], cur: null, raf: 0, tags: new Set() };
  const RVW = { src: 'all', days: 30, todo: false };
  try { RV.map = JSON.parse(localStorage.getItem('msLossRev') || '{}') || {}; } catch (e) { RV.map = {}; }
  const rvSaveLocal = () => { try { localStorage.setItem('msLossRev', JSON.stringify(RV.map)); } catch (e) {} };
  function rvMerge(remote) {
    for (const [id, r] of Object.entries((remote && remote.reviews) || {})) {
      const l = RV.map[id];
      if (!l || (r.at || 0) > (l.at || 0)) RV.map[id] = r; else if (r.council && JSON.stringify(r.council) !== JSON.stringify(l.council)) l.council = r.council;
    }
    rvSaveLocal();
  }
  const GHR = { repo: 'vazxanana/macro-dashboard', path: 'reviews/losses.json', branch: 'council-data' };
  const ghTok = () => { try { return localStorage.getItem('msGhTok') || ''; } catch (e) { return ''; } };
  async function rvPush() {
    const tok = ghTok(); if (!tok) return 'local';
    const api = `https://api.github.com/repos/${GHR.repo}/contents/${GHR.path}`, h = { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json' };
    for (let a = 0; a < 3; a++) {
      let sha = null;
      const g = await fetch(`${api}?ref=${GHR.branch}&t=${Date.now()}`, { headers: h, cache: 'no-store' });
      if (g.ok) { const j = await g.json(); sha = j.sha; try { rvMerge(JSON.parse(decodeURIComponent(escape(atob(String(j.content).replace(/\s/g, '')))))); } catch (e) {} }
      else if (g.status !== 404) throw new Error(`GitHub ${g.status}${g.status === 401 ? ' (token not accepted)' : ''}`);
      const content = btoa(unescape(encodeURIComponent(JSON.stringify({ updated: new Date().toISOString(), reviews: RV.map }))));
      const p = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({ message: `Loss review ${new Date().toISOString().slice(0, 16)}Z`, content, branch: GHR.branch, ...(sha ? { sha } : {}) }) });
      if (p.ok) return 'synced';
      if (p.status !== 409 && p.status !== 422) throw new Error(`GitHub ${p.status}`);
    }
    throw new Error('GitHub kept reporting a newer file; try again');
  }
  function lossTrades() {
    const now = Date.now() / 1000, seen = new Set();
    return (COUNCIL.trades || []).concat(sysTrades().filter((x) => !x.replay)).filter((x) => {
      if (x.status !== 'loss' || !x.closed || now - x.closed > RVW.days * 86400 || seen.has(x.id)) return false;
      seen.add(x.id);
      if (RVW.src === 'live' && x.shadow) return false; if (RVW.src === 'shadow' && !x.shadow) return false;
      if (RVW.todo && RV.map[x.id] && !RV.map[x.id].draft) return false;
      return true;
    }).sort((a, b) => b.closed - a.closed);
  }
  const rvTagName = (t) => (RV_TAGS.find((z) => z[0] === t) || [t, t])[1];
  function renderLoss() {
    const box = document.getElementById('ms-loss-list'); if (!box || PUB) return;
    const L = lossTrades(), G = new Map();
    for (const x of L) { const key = `${x.k}|${x.name}|${x.pair}`; (G.get(key) || G.set(key, []).get(key)).push(x); }
    const groups = [...G.entries()].map(([key, a]) => ({ key, a, R: a.reduce((s, x) => s + (x.R || 0), 0) })).sort((p, q) => p.R - q.R);
    window.LOSS_OPEN = window.LOSS_OPEN || new Set();
    const ow = (COUNCIL.snap && COUNCIL.snap.ownerReviews) || {};
    box.innerHTML = groups.length ? groups.map(({ key, a, R }) => {
      const x0 = a[0], rv = a.filter((x) => RV.map[x.id] && !RV.map[x.id].draft), tc = {};
      rv.forEach((x) => (RV.map[x.id].tags || []).forEach((t) => { tc[t] = (tc[t] || 0) + 1; }));
      const top = Object.entries(tc).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([t, n]) => `${esc(rvTagName(t))} ×${n}`).join(' · ');
      const sh = a.filter((x) => x.shadow).length, cand = ((ow.candidates || []).filter((c) => c.k === x0.k));
      return `<details class="loss-g" data-g="${esc(key)}"${window.LOSS_OPEN.has(key) ? ' open' : ''}><summary><b>${esc(x0.name)}</b> <small>${esc(x0.pair || '')} · ${esc(x0.k)}</small><span class="loss-n">${a.length} loss${a.length > 1 ? 'es' : ''}${sh ? ` (${sh} shadow)` : ''} · <b class="neg">${rTxt(R)}</b> · reviewed ${rv.length}/${a.length}<i class="rv-bar" style="--p:${(a.length ? rv.length / a.length * 100 : 0).toFixed(0)}%" aria-hidden="true"></i></span>${top ? `<span class="loss-top">Your reasons: ${top}</span>` : ''}${cand.length ? `<span class="loss-top">Council: ${cand.map((c) => `${esc(rvTagName(c.tag))} in ${c.n} of ${c.of} reviewed, queued to test`).join('; ')}</span>` : ''}</summary>
        <ul class="loss-rows">${a.slice(0, 60).map((x) => { const r = RV.map[x.id], done = r && !r.draft, an = (COUNCIL.anRev || {})[x.id];
          return `<li data-lid="${esc(x.id)}" tabindex="0" title="Open the chart and review this loss"><span>${ftime(x.closed + TZ)}</span><b>${esc(x.label)}</b><span class="chip ${x.side}">${x.side.toUpperCase()}</span><b class="neg">${rTxt(x.R != null ? x.R : -1)}</b><span class="loss-why">${x.shadow ? `shadow · ${esc((x.blockedBy || []).join(', '))}` : 'live'}${an ? ` · analyst: ${esc(an.title)}${(an.tags || []).length ? ` (${esc(an.tags.map(rvTagName).join(', '))})` : ''}` : x.pm && x.pm.title ? ` · council: ${esc(x.pm.title)}` : ''}</span><span class="loss-st ${done ? 'ok' : ''}">${done ? `✓ ${esc((r.tags || []).map(rvTagName).join(', ') || 'reviewed')}${r.by && r.by !== 'owner' ? ` · ${esc(r.by)}` : ''}` : r && r.draft ? 'draft' : 'review'}</span></li>`; }).join('')}${a.length > 60 ? `<li class="loss-more">${a.length - 60} older losses not shown; narrow the filter.</li>` : ''}</ul></details>`;
    }).join('') : '<p class="ms-note">No losing trade in this view.</p>';
    renderLossBadge();
    const n = Object.values(RV.map).filter((r) => !r.draft).length, s = document.getElementById('ms-loss-sync');
    if (s) s.textContent = `${n} review${n === 1 ? '' : 's'} saved${ghTok() ? ' · syncing to the council (GitHub connected)' : ' in this browser only · connect GitHub so the council can read them'}. Times are your time (UTC${-new Date().getTimezoneOffset() >= 0 ? '+' : '−'}${Math.abs(new Date().getTimezoneOffset() / 60)}); R is before costs.`;
    const gb = document.getElementById('ms-loss-gh'); if (gb) gb.textContent = ghTok() ? 'GitHub connected' : 'Connect GitHub';
  }
  // the Review tab badge: losses of the last 24 h not reviewed yet (kept up to date even while the Review pane waits to be opened)
  function renderLossBadge() {
    if (PUB || !document.getElementById('ms-loss-list')) return;
    const nb = document.getElementById('ms-cn-n-review'), now = Date.now() / 1000, seen = new Set();
    const todo = (COUNCIL.trades || []).concat(sysTrades().filter((x) => !x.replay)).filter((x) => x.status === 'loss' && x.closed && now - x.closed < 86400 && !seen.has(x.id) && seen.add(x.id) && !(RV.map[x.id] && !RV.map[x.id].draft)).length;
    if (nb) { nb.textContent = todo ? String(todo > 99 ? '99+' : todo) : ''; nb.title = todo ? `${todo} losses from the last 24 hours not reviewed yet` : ''; nb.setAttribute('aria-label', nb.title); }
  }
  // drawing layer over the trade chart: points kept as [time (UTC s), price] so they stay on the candles when zoomed
  function rvStep() { const d = TV.ctx && TV.ctx.data; return d && d.length > 1 ? d[1].time - d[0].time : 60; }
  function rvToTP(px, py) {
    const C = TV.ctx; if (!C || !TV.chart) return null;
    const lg = TV.chart.timeScale().coordinateToLogical(px), p = TV.series.coordinateToPrice(py); if (lg == null || p == null) return null;
    const d = C.data, i = Math.max(0, Math.min(d.length - 1, Math.floor(lg)));
    return [d[i].time + (lg - i) * rvStep() - TZ, +p];
  }
  function rvFromTP(tp) {
    const C = TV.ctx; if (!C || !TV.chart) return null;
    const d = C.data, tt = tp[0] + TZ; let lo = 0, hi = d.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d[m].time <= tt) lo = m; else hi = m - 1; }
    const x = TV.chart.timeScale().logicalToCoordinate(lo + (tt - d[lo].time) / rvStep()), y = TV.series.priceToCoordinate(tp[1]);
    return x == null || y == null ? null : [x, y];
  }
  function rvDraw() {
    const cv = document.getElementById('ms-rv-cv'), dlg = document.getElementById('ms-tv');
    if (!cv || !dlg || !dlg.open) { RV.raf = 0; return; }
    const host = cv.parentElement, dpr = window.devicePixelRatio || 1, w = host.clientWidth, h = host.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    for (const s of RV.strokes.concat(RV.cur ? [RV.cur] : [])) {
      const pts = s.pts.map(rvFromTP).filter(Boolean); if (!pts.length) continue;
      g.strokeStyle = g.fillStyle = s.c; g.lineWidth = s.w || 2; g.lineJoin = g.lineCap = 'round';
      if (s.tool === 'text') { g.font = '600 13px -apple-system, Roboto, sans-serif'; g.fillText(s.text || '', pts[0][0] + 4, pts[0][1] - 4); g.beginPath(); g.arc(pts[0][0], pts[0][1], 3, 0, 7); g.fill(); continue; }
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    }
    RV.raf = requestAnimationFrame(rvDraw);
  }
  function rvKeepDraft() {
    const x = RV.x; if (!x) return;
    const r = RV.map[x.id];
    if (r && !r.draft) { r.strokes = RV.strokes; } else if (RV.strokes.length) RV.map[x.id] = { ...(r || {}), id: x.id, draft: true, strokes: RV.strokes, at: Math.floor(Date.now() / 1000) };
    rvSaveLocal();
  }
  function rvCanvas() {
    let cv = document.getElementById('ms-rv-cv'); if (cv) return cv;
    cv = document.createElement('canvas'); cv.id = 'ms-rv-cv'; cv.className = 'rv-cv'; document.getElementById('ms-tv-c').appendChild(cv);
    const pos = (ev) => { const b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
    cv.addEventListener('pointerdown', async (ev) => {
      if (!RV.tool) return; ev.preventDefault(); const tp = rvToTP(...pos(ev)); if (!tp) { document.getElementById('ms-rv-msg').textContent = 'Wait for the candles to load, then draw.'; return; }
      if (RV.tool === 'text') { const t = await msAsk('Text on the chart', '', { title: 'Add text', ok: 'Add', max: 200 }); if (t) { RV.strokes.push({ tool: 'text', c: RV.color, pts: [tp], text: t.slice(0, 200) }); rvKeepDraft(); } return; }
      cv.setPointerCapture(ev.pointerId); RV.cur = { tool: RV.tool, c: RV.color, w: 2, pts: RV.tool === 'line' ? [tp, tp] : [tp] };
    });
    cv.addEventListener('pointermove', (ev) => { if (!RV.cur) return; const tp = rvToTP(...pos(ev)); if (!tp) return; if (RV.cur.tool === 'line') RV.cur.pts[1] = tp; else RV.cur.pts.push(tp); });
    const end = () => { if (!RV.cur) return; if (RV.cur.tool === 'pen' && RV.cur.pts.length > 400) RV.cur.pts = RV.cur.pts.filter((p, i, a) => i % Math.ceil(a.length / 400) === 0 || i === a.length - 1); RV.strokes.push(RV.cur); RV.cur = null; rvKeepDraft(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    return cv;
  }
  function rvSetTool(t) {
    RV.tool = RV.tool === t ? null : t;
    document.querySelectorAll('#ms-tv-rv [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === RV.tool));
    rvCanvas().classList.toggle('on', !!RV.tool);
  }
  function rvOpen(x) {
    const p = document.getElementById('ms-tv-rv'); if (!p) return;
    const show = !PUB && !VIEWER && x && x.status === 'loss'; p.hidden = !show;
    TV.ctx = null;   // the previous trade's candles must not catch drawings while this one loads
    RV.x = show ? x : null; RV.tool = null; RV.cur = null; rvCanvas().classList.remove('on');
    document.querySelectorAll('#ms-tv-rv [data-tool]').forEach((b) => b.classList.remove('on'));
    const r = (show && RV.map[x.id]) || {}; RV.strokes = (r.strokes || []).slice(); RV.tags = new Set(r.tags || []);
    if (!RV.raf) RV.raf = requestAnimationFrame(rvDraw);
    if (!show) { RV.strokes = []; return; }
    const ft = x.feat || {};
    document.getElementById('ms-rv-strat').innerHTML = `<b>Strategy that took it:</b> ${esc(x.name)} <small>${esc(x.pair || '')} · ${esc(x.k)} · ${esc(x.h || '')}</small> · ${x.side === 'sell' ? 'Sell' : 'Buy'} ${esc(x.label)} at ${fmtI(x.entry, { dec: x.dec != null ? x.dec : 2 })}, stop ${fmtI(x.stop, { dec: x.dec != null ? x.dec : 2 })}, ${x.t1 == null ? 'no fixed target (trend exit)' : `target ${fmtI(x.t1, { dec: x.dec != null ? x.dec : 2 })}${x.rr != null ? ` (${rrTxt(x.rr)})` : ''}`} · ${x.shadow ? `shadow (${esc((x.blockedBy || []).join(', '))})` : 'live'}${ft.d1 ? ` · ${ft.d1} D1` : ''}${ft.session ? ` · ${esc(ft.session)}` : ''}<br>${x.note ? `<small>Trader: ${esc(String(x.note).slice(0, 300))}</small><br>` : ''}${x.pm && x.pm.title ? `<small>Council's own review: <b>${esc(x.pm.title)}</b>${x.pm.lesson ? ` · ${esc(x.pm.lesson)}` : ''}</small>` : ''}${(COUNCIL.anRev || {})[x.id] ? `<br><small>Analyst post-mortem: <b>${esc(COUNCIL.anRev[x.id].title)}</b> · ${mnTxt(esc(COUNCIL.anRev[x.id].text))}</small>` : ''}`;
    document.getElementById('ms-rv-tags').innerHTML = RV_TAGS.map(([t, n]) => `<button type="button" data-tag="${t}" aria-pressed="${RV.tags.has(t)}" class="${RV.tags.has(t) ? 'on' : ''}">${esc(n)}</button>`).join('');
    document.getElementById('ms-rv-text').value = r.text || ''; document.getElementById('ms-rv-lesson').value = r.lesson || '';
    document.getElementById('ms-rv-msg').textContent = r.at && !r.draft ? `Saved ${new Date(r.at * 1000).toLocaleString()}${r.by && r.by !== 'owner' ? ` by ${r.by}` : ''}` : '';
    document.getElementById('ms-rv-council').innerHTML = r.council ? `<b>Council's answer:</b> ${esc(r.council.note || '')} <small>${esc(r.council.verdict || '')}${r.council.at ? ` · ${esc(String(r.council.at).slice(0, 10))}` : ''}</small>` : '';
  }
  async function rvSave() {
    const x = RV.x; if (!x) return;
    const msg = document.getElementById('ms-rv-msg'), old = RV.map[x.id] || {};
    RV.map[x.id] = { id: x.id, k: x.k, name: x.name, pair: x.pair, h: x.h, market: x.market, side: x.side, R: x.R, entry: x.entry, stop: x.stop, t1: x.t1, opened: x.opened, closed: x.closed, shadow: !!x.shadow, blockedBy: x.blockedBy || [], feat: x.feat || {},
      by: window.MS_WHO || 'owner', tags: [...RV.tags], text: document.getElementById('ms-rv-text').value.trim().slice(0, 4000), lesson: document.getElementById('ms-rv-lesson').value.trim().slice(0, 1000), strokes: RV.strokes, at: Math.floor(Date.now() / 1000), ...(old.council ? { council: old.council } : {}) };
    rvSaveLocal(); msg.textContent = 'Saving…'; renderLoss();
    try { const r = await rvPush(); msg.textContent = r === 'synced' ? 'Saved and sent to the council.' : 'Saved in this browser. To send it to the council, connect GitHub on the ICT desk (Saving card).'; }
    catch (e) { msg.textContent = `Saved in this browser; sending failed: ${e.message || e}`; }
    renderLoss();
  }
  {
    const p = document.getElementById('ms-tv-rv');
    if (p) p.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.tool) rvSetTool(b.dataset.tool);
      else if (b.dataset.col) { RV.color = b.dataset.col; p.querySelectorAll('[data-col]').forEach((z) => z.classList.toggle('on', z === b)); }
      else if (b.dataset.act === 'undo') { RV.strokes.pop(); rvKeepDraft(); }
      else if (b.dataset.act === 'clear') { if (RV.strokes.length && await msConfirm('Remove every drawing on this chart?', { title: 'Clear the chart', ok: 'Remove all', danger: true })) { RV.strokes = []; rvKeepDraft(); } }
      else if (b.dataset.tag) { const t = b.dataset.tag; RV.tags.has(t) ? RV.tags.delete(t) : RV.tags.add(t); b.classList.toggle('on', RV.tags.has(t)); b.setAttribute('aria-pressed', String(RV.tags.has(t))); }
      else if (b.id === 'ms-rv-save') rvSave();
    });
    const lst = document.getElementById('ms-loss-list');
    if (lst) {
      const go = (ev) => { const r = ev.target.closest('[data-lid]'); if (r) openTrade(r.dataset.lid); };
      lst.addEventListener('click', go);
      lst.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(ev); } });
      lst.addEventListener('toggle', (ev) => { const d = ev.target; if (!d.dataset || !d.dataset.g) return; window.LOSS_OPEN = window.LOSS_OPEN || new Set(); d.open ? window.LOSS_OPEN.add(d.dataset.g) : window.LOSS_OPEN.delete(d.dataset.g); }, true);
    }
    const f = document.getElementById('ms-loss-f');
    if (f) f.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.src) RVW.src = b.dataset.src; if (b.dataset.days) RVW.days = +b.dataset.days; if (b.dataset.todo) RVW.todo = b.dataset.todo === '1';
      f.querySelectorAll('button').forEach((z) => { const on = (z.dataset.src && z.dataset.src === RVW.src) || (z.dataset.days && +z.dataset.days === RVW.days) || (z.dataset.todo && (z.dataset.todo === '1') === RVW.todo); z.classList.toggle('on', !!on); z.setAttribute('aria-pressed', String(!!on)); });
      renderLoss();
    });
    const gh = document.getElementById('ms-loss-gh');
    if (gh) gh.addEventListener('click', async () => {
      const cur = ghTok(), t = await msAsk(cur ? 'GitHub connected. Paste a new token, or leave empty to disconnect.' : 'Paste a GitHub fine-grained token with Contents: read and write on vazxanana/macro-dashboard only. It stays in this browser and is used only to save your loss reviews to the council-data branch.', '');
      if (t === null) return;
      try { if (t.trim()) localStorage.setItem('msGhTok', t.trim()); else localStorage.removeItem('msGhTok'); } catch (e) {}
      renderLoss(); if (t.trim()) rvPush().then(() => renderLoss()).catch((e) => alert(`GitHub: ${e.message || e}`));
    });
    const cp = document.getElementById('ms-loss-copy');
    if (cp) cp.addEventListener('click', async () => { const s = JSON.stringify({ updated: new Date().toISOString(), reviews: RV.map }); try { await navigator.clipboard.writeText(s); cp.textContent = 'Copied'; } catch (e) { msCopy(s, { title: 'Copy the reviews' }); } setTimeout(() => { cp.textContent = 'Copy reviews'; }, 1500); });
    const dlg = document.getElementById('ms-tv'); if (dlg) dlg.addEventListener('close', () => { rvKeepDraft(); RV.tool = null; const cv = document.getElementById('ms-rv-cv'); if (cv) cv.classList.remove('on'); renderLoss(); });
  }

  // ─── Users page (6 Nov, owner): add users, change password or access, remove / restore; saved to council-data users.json ───
  const UPATH = 'users.json';
  const ROLE_NAME = { viewer: 'Viewer · Home and open trades', reviewer: 'Reviewer · read-only + loss reviews' };
  const US = { remote: null, sha: null, busy: false };
  async function saveUsers(mutate, note) {
    const msg = document.getElementById('ms-u-msg'); if (US.busy) return; US.busy = true;
    try {
      // the owner's session saves (9 Nov); records go up without hashes and keep theirs on the server; `pw` sets a new password
      if (!window.MS_USERS_API) throw new Error('Account changes are made on aureumdesk.co.uk.');
      if (msg) msg.textContent = 'Saving…';
      // each failure names its reason (11 Nov): an ended session and a server error both used to read "check your connection"
      const OFF = () => new Error(navigator.onLine === false ? 'Not saved: you are offline. Connect and try again.' : 'Not saved: the server could not be reached. Check your connection and try again.'), ENDED = 'Not saved: your owner session has ended. Sign in again and retry.';
      const g = await fetch(window.MS_USERS_API, { cache: 'no-store', credentials: 'same-origin' }).catch(() => null); if (!g) throw OFF();
      if (g.status === 401 || g.status === 403) throw new Error(ENDED);
      const cur = g.ok ? await g.json().catch(() => null) : null; if (!cur || !cur.builtins) throw new Error(g.ok ? ENDED : `Not saved: the server could not read the current accounts (error ${g.status}). Nothing was changed; try again in a minute.`);
      window.MS_USERS = cur.builtins;
      const data = { users: { ...(cur.users || {}) } };
      const err = mutate(data); if (err) throw new Error(err);
      const r = await fetch(window.MS_USERS_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ users: data.users, note }) }).catch(() => null); if (!r) throw OFF();
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || r.status === 403) throw new Error(ENDED);
      if (r.status === 503) throw new Error('Not saved: account storage is not available on the server right now. Try again in a minute.');
      if (!r.ok) throw new Error(`Not saved: ${j.error || 'server error ' + r.status + '. Nothing was changed; try again in a minute'}`);
      if (j.builtins) window.MS_USERS = j.builtins;
      US.remote = j; if (msg) msg.textContent = `Saved: ${note}.`; renderUsers(true); return true;
    } catch (e) { const t = e.message || String(e); if (msg) msg.textContent = t; renderUsers(true);   // the table goes back to what is saved (a role select kept showing the role that was refused)
      if (window.msAlert) await window.msAlert(t.replace(/^Not saved: /, '').replace(/^./, (c) => c.toUpperCase()), { title: 'Not saved' }); else alert(t); uRefocus(); return false; }
    finally { US.busy = false; }
  }
  window.renderUsers = (...a) => renderUsers(...a);
  // ─── Sign-ups waiting for the owner (17 Nov 2026, api/signup.js): verified requests, approve with a role or refuse ───
  async function renderSignups() {
    const ul = document.getElementById('ms-u-wait'), n = document.getElementById('ms-u-wait-n'), msg = document.getElementById('ms-u-wait-msg'); if (!ul || document.documentElement.dataset.role !== 'owner') return;
    if (!window.MS_API) { ul.innerHTML = '<li class="empty">Sign-ups are handled on aureumdesk.co.uk.</li>'; return; }
    const r = await fetch(window.MS_API + 'signup?list=1', { cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    if (!j || !Array.isArray(j.items)) { ul.innerHTML = `<li class="empty">${!r ? (navigator.onLine === false ? 'You are offline: the requests could not be read.' : 'The server could not be reached: the requests could not be read.') : r.status === 401 || r.status === 403 ? 'Your owner session has ended. Sign in again to see the requests.' : `The requests could not be read (error ${r.status}). Try again in a minute.`}</li>`; if (n) n.textContent = ''; return; }
    if (n) n.textContent = j.items.length ? `${j.items.length} waiting` : '';
    const when = (iso) => { const d = new Date(iso); return isFinite(d) ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
    ul.innerHTML = j.items.length ? j.items.map((x) => `<li class="u-wait-i" data-id="${esc(x.id)}"><span class="u-who"><span class="u-av" aria-hidden="true">${esc(String(x.name || '?').trim().charAt(0).toUpperCase())}</span><span><b>${esc(x.name)}</b><small>${x.username ? `username ${esc(x.username)} · ` : ''}${esc(x.email)} · confirmed ${esc(when(x.verifiedAt))}</small></span></span>`
      + `<span class="u-wait-a"><select data-act="role" aria-label="Access for ${esc(x.name)}"><option value="viewer">Viewer</option><option value="reviewer">Reviewer</option></select><button type="button" class="u-btn" data-act="approve">Approve</button><button type="button" class="u-del" data-act="refuse">Refuse</button></span></li>`).join('')
      : '<li class="empty">No one is waiting.</li>';
    if (msg && !msg.dataset.keep) msg.textContent = ''; if (msg) delete msg.dataset.keep;
  }
  window.renderSignups = renderSignups;
  // Users page in three tabs (19 Nov 2026, owner: "make the users more organised, don't want to scroll all the way down"):
  // Accounts | Waiting | Add a user, one at a time; a search over the accounts; removed accounts folded behind a switch.
  // Display only: every save, approve and refuse path is the same as before.
  { const V = document.getElementById('v-users'), Q = document.getElementById('ms-u-q'), OFF = document.getElementById('ms-u-showoff'), TB = document.getElementById('ms-u-body');
    if (V && TB) {
      let picked = false;
      const show = (k, user) => { V.dataset.up = k; if (user) picked = true; V.querySelectorAll('.u-tabs [data-up]').forEach((b) => { const on = b.dataset.up === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); };
      const OPEN = new Set();
      // one line a account: the name cell gets the access in words and a Manage button; the rest opens under it
      const head = (r) => { const td = r.cells[0]; if (!td) return; const k = r.dataset.u, off = r.classList.contains('u-off');
        const sel = r.querySelector('select[data-act="role"]'), role = sel ? (sel.options[sel.selectedIndex] || {}).text || '' : '', chips = r.querySelectorAll('.u-chip:not(.u-chip-off)').length;
        const sum = off ? 'Removed' : r.querySelector('.u-full') ? 'Full access' : `${role.split(' · ')[0]}${chips ? ` · ${chips} area${chips === 1 ? '' : 's'}` : ''}`;
        let h = td.querySelector('.u-head'); if (!h) { h = document.createElement('div'); h.className = 'u-head'; while (td.firstChild) h.appendChild(td.firstChild); td.appendChild(h);
          const sm = document.createElement('span'); sm.className = 'u-sum'; h.appendChild(sm);
          const b = document.createElement('button'); b.type = 'button'; b.className = 'u-exp'; h.appendChild(b);
          b.addEventListener('click', () => { const on = !r.classList.contains('u-open'); if (on) OPEN.add(k); else OPEN.delete(k); r.classList.toggle('u-open', on); b.setAttribute('aria-expanded', String(on)); b.textContent = on ? 'Close' : 'Manage'; }); }
        h.querySelector('.u-sum').textContent = sum;
        const on = OPEN.has(k), b = h.querySelector('.u-exp'); r.classList.toggle('u-open', on); b.setAttribute('aria-expanded', String(on)); b.setAttribute('aria-label', `${on ? 'Close' : 'Manage'} ${(h.querySelector('b') || {}).textContent || k}`); b.textContent = on ? 'Close' : 'Manage'; };
      // USERS_SORT (6 Dec 2026): by name, last seen first, or by access; rows move only when the order changes (the observer below
      // calls filter again after a move, which then finds the order right and stops)
      const SO = document.getElementById('ms-u-sort');
      const order = () => { const m = SO ? SO.value : 'name', rows = [...TB.rows].filter((r) => r.dataset.u), nm = (r) => ((r.querySelector('.u-nm b') || r.querySelector('b') || r).textContent || '').trim().toLowerCase();
        const seen = (r) => { const t = Date.parse(((US && US.seen) || {})[r.dataset.u]); return isFinite(t) ? t : 0; }, acc = (r) => { const s = r.querySelector('select[data-act="role"]'); return r.classList.contains('u-off') ? 'zz' : s ? s.value : ''; };
        const want = rows.slice().sort((a, b) => (m === 'seen' ? seen(b) - seen(a) : m === 'access' ? acc(a).localeCompare(acc(b)) : 0) || nm(a).localeCompare(nm(b)));
        if (want.some((r, i) => r !== rows[i])) want.forEach((r) => TB.appendChild(r)); };
      const filter = () => { order(); const q = (Q && Q.value || '').trim().toLowerCase(), so = !!(OFF && OFF.checked); let n = 0, off = 0, shown = 0;
        [...TB.rows].forEach((r) => { if (!r.dataset.u) return; head(r); const isOff = r.classList.contains('u-off'), name = (r.querySelector('b') || r).textContent.toLowerCase() + ' ' + r.dataset.u;
          if (isOff) off++; else n++; const vis = (so || !isOff) && (!q || name.includes(q)); r.hidden = !vis; if (vis) shown++; });
        const an = document.getElementById('ms-ut-acc-n'); if (an) an.textContent = n ? String(n) : '';
        const on = document.getElementById('ms-u-off-n'); if (on) on.textContent = off ? `(${off})` : ''; if (OFF) OFF.closest('label').hidden = !off;
        let e = TB.querySelector('tr.u-none'); if (!shown && (n || off)) { if (!e) { e = document.createElement('tr'); e.className = 'u-none'; e.innerHTML = '<td colspan="4" class="empty">No account matches.</td>'; TB.appendChild(e); } } else if (e) e.remove(); };
      const waiting = () => { const t = (document.getElementById('ms-u-wait-n') || {}).textContent || '', m = /(\d+)/.exec(t), n = m ? +m[1] : 0, w = document.getElementById('ms-ut-wait-n'); if (w) w.textContent = n ? String(n) : ''; const b = document.getElementById('ms-ut-wait'); if (b) b.classList.toggle('u-has', n > 0); if (n && !picked) show('wait'); };
      V.querySelector('.u-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-up]'); if (b) { show(b.dataset.up, true); if (b.dataset.up === 'add') { const i = document.getElementById('ms-u-name'); if (i) i.focus({ preventScroll: true }); } } });
      V.querySelector('.u-tabs').addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const bs = [...V.querySelectorAll('.u-tabs [data-up]')], i = bs.findIndex((b) => b.dataset.up === V.dataset.up), nx = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; show(nx.dataset.up, true); nx.focus(); e.preventDefault(); });
      if (Q) Q.addEventListener('input', filter); if (OFF) OFF.addEventListener('change', filter); if (SO) SO.addEventListener('change', filter);
      if (Q) Q.addEventListener('keydown', (e) => { if (e.key === 'Escape' && Q.value) { Q.value = ''; filter(); e.preventDefault(); } });   // Esc clears the search in every browser
      new MutationObserver(filter).observe(TB, { childList: true });
      const wn = document.getElementById('ms-u-wait-n'); if (wn) new MutationObserver(waiting).observe(wn, { childList: true, characterData: true, subtree: true });
      const form = document.getElementById('ms-u-form'); if (form) form.addEventListener('submit', () => setTimeout(() => { const m = document.getElementById('ms-u-msg'); if (m && /added|saved/i.test(m.textContent)) show('acc'); }, 1500));
      show('acc');
    } }
  { const ul = document.getElementById('ms-u-wait');
    if (ul) ul.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button[data-act]'); if (!b || b.disabled) return; const li = b.closest('li'), id = li.dataset.id, name = li.querySelector('b').textContent, msg = document.getElementById('ms-u-wait-msg');
      const approve = b.dataset.act === 'approve', role = li.querySelector('select').value;
      if (!approve && !(await msConfirm(`Refuse ${name}'s request? It is removed; they can sign up again later.`, { title: 'Refuse the request', ok: 'Refuse', danger: true }))) return;
      li.querySelectorAll('button, select').forEach((x) => { x.disabled = true; }); if (msg) msg.textContent = approve ? `Approving ${name}…` : `Refusing ${name}…`;
      const r = await fetch(window.MS_API + 'signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(approve ? { approve: id, role } : { refuse: id }) }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      let t;
      if (!r) t = navigator.onLine === false ? 'Not saved: you are offline. Connect and try again.' : 'Not saved: the server could not be reached. Check your connection and try again.';
      else if (r.status === 401 || r.status === 403) t = 'Not saved: your owner session has ended. Sign in again and retry.';
      else if (!r.ok) t = `Not saved: ${j.error || `server error ${r.status}. Nothing was changed; try again in a minute.`}`;
      else t = approve ? `${name} has a seat as ${role === 'reviewer' ? 'a reviewer' : 'a viewer'}${j.emailed ? ' and was told by email' : ' (the email to tell them could not be sent: tell them yourself)'}.` : `${name}'s request was removed.`;
      if (msg) { msg.textContent = t; msg.dataset.keep = '1'; }
      await renderSignups(); if (approve && r && r.ok) renderUsers();
      if (!r || !r.ok) { if (window.msAlert) await window.msAlert(t.replace(/^Not saved: /, '').replace(/^./, (c) => c.toUpperCase()), { title: 'Not saved' }); }
    }); }
  const uKey = (n) => n.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
  // per-member permissions (owner, 8 Nov): what each member can see and do, saved on the user record as `perms`
  const PERM_LABEL = { obsidian: 'Obsidian: the Original and V3 (off = Home without its results)', obsidianX: 'Obsidian X, trades only (needs Obsidian too)', desk: 'Desk: Home and Council', charts: 'Charts (every market)', desks: 'Desks: Mosha, Engulfing, MSNR', council: 'Council: every tab (off = overview only)', macro: 'Macro desk', ct: 'Demo accounts\' results (labels only)', mcp: 'ChatGPT connector on the profile', ai: 'AI companion: 20 free questions a day' };
  // ICT apply (owner, 10 Nov): the member may apply changes to the ICT edge from the connector without the owner's review.
  // A stored perms.ictApply (true or false) decides; without one the built-in record's default counts (on for Fred, by the
  // owner's decision of 10 Nov; off for everyone else), exactly as api/mcp.js applyFlag.
  const applyOn = (u, k) => (u && u.perms && typeof u.perms.ictApply === 'boolean' ? u.perms.ictApply : !!((k && window.MS_USERS && window.MS_USERS[k] && window.MS_USERS[k].ictApply === true) || (u && u.ictApply === true)));
  // The Mosha desk level of a member on this page: a stored perms.mosha, else the record's own flag, else the built-in default
  // by key (Luxus teaches), else read with the other desks. `own` = only what was set for this member (null = the default).
  const moshaOwn = (u) => (u && u.perms && (u.perms.mosha === false || u.perms.mosha === 'read' || u.perms.mosha === 'teach') ? u.perms.mosha : null);
  const moshaOf = (u, k) => { const own = moshaOwn(u), b = k && window.MS_USERS && window.MS_USERS[k]; return window.msPerms({ ...u, u: k, mosha: (u && u.mosha) || (b && b.mosha) || null, perms: { ...((u && u.perms) || {}), ...(own != null ? { mosha: own } : {}) } }, false).mosha; };
  const permChips = (u, k) => { const E = window.msPerms(u, false); const on = Object.keys(PERM_LABEL).filter((k) => E[k]).map((k) => k === 'obsidianX' ? 'Obsidian X' : PERM_LABEL[k].split(' ')[0].replace(/[:']/g, ''));
    if (E.ict) on.push(E.ict === 'read' ? 'ICT read' : 'ICT desk'); if (E.ict === 'write' && applyOn(u, k)) on.push('ICT apply'); { const m = moshaOf(u, k); if (m && !E.desks) on.push(m === 'teach' ? 'Mosha teacher' : 'Mosha desk'); else if (m === 'teach') on.push('Mosha teacher'); } return on.length ? on.map((t) => `<span class="u-chip">${esc(t)}</span>`).join('') : '<span class="u-chip u-chip-off">Home and open trades only</span>'; };
  function permDialog(k, cur) {
    let d = document.getElementById('ms-perm-dlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'ms-perm-dlg'; d.className = 'own-dlg perm-dlg'; document.body.appendChild(d); }
    const E = window.msPerms(cur, false);
    d.innerHTML = `<form method="dialog"><h3>What ${esc(cur.name || k)} can see and do</h3><p class="ms-note">Starts from the ${esc(cur.role)} defaults. Changes apply on their next page load.</p>
      <div class="perm-grid">${Object.keys(PERM_LABEL).map((p) => `<label class="perm-l"><input type="checkbox" name="${p}"${E[p] ? ' checked' : ''}> ${esc(PERM_LABEL[p])}</label>`).join('')}</div>
      <fieldset class="perm-ict"><legend>ICT desk</legend><label><input type="radio" name="ict" value=""${!E.ict ? ' checked' : ''}> No access</label><label><input type="radio" name="ict" value="read"${E.ict === 'read' ? ' checked' : ''}> Read only</label><label><input type="radio" name="ict" value="write"${E.ict === 'write' ? ' checked' : ''}> Review and trade (marks, grades, notes)</label>
        <div class="perm-apply" id="ms-perm-apply"${E.ict === 'write' ? '' : ' hidden'}><label><input type="checkbox" name="ictApply"${applyOn(cur, k) ? ' checked' : ''}> ICT: may apply changes to the ICT edge without my review</label>
          <p class="ms-note">On for Fred since 10 Nov 2026 (your decision); off for everyone else. It takes two things: this box ticked, and the member's name in council/ict-apply.json (it lists Fred; change it through a normal reviewed pull request). With both, ${esc(cur.name || k)} can change the ICT edge's own files (tracker, replay, rule book, ICT tests and research) from the ChatGPT connector without your review. Each change must still pass the automatic checks: ICT files only, the tests, and every trade keeps its stop. Each one is a merged pull request you can revert. Unticking this stops it at once. Removing the name from council/ict-apply.json is the hard off-switch.</p></div></fieldset>
      <fieldset class="perm-ict"><legend>Mosha desk</legend>${(() => { const own = moshaOwn(cur), def = moshaOf({ ...cur, perms: { ...(cur.perms || {}), mosha: undefined } }, k); const r = (v, l) => `<label><input type="radio" name="mosha" value="${v}"${(own == null ? '' : own === false ? 'off' : own) === v ? ' checked' : ''}> ${l}</label>`;
        return r('', `Default for ${esc(cur.name || k)}: ${def === 'teach' ? 'may send lessons' : def === 'read' ? 'read only' : 'no access'}`) + r('off', 'No access') + r('read', 'Read only') + (k === 'luxus' ? r('teach', 'Teaches the desk (sends lessons, checks its answers, decides the book)') : ''); })()}</fieldset>
      <fieldset class="perm-ict"><legend>Live trading (real money)</legend>${(() => { const lt = cur.perms && cur.perms.liveTrade, dg = /^\d{3,6}$/.test(String(lt || '')) ? String(lt) : (lt !== 'no' && k === 'carlos' ? '0557' : ''), mode = dg ? 'digits' : lt === 'yes' ? 'yes' : 'no';
        const r = (v, l) => `<label><input type="radio" name="liveMode" value="${v}"${mode === v ? ' checked' : ''}> ${l}</label>`;
        return r('no', 'Not allowed') + r('yes', 'Allowed: they choose the account on cTrader') + `<label><input type="radio" name="liveMode" value="digits"${mode === 'digits' ? ' checked' : ''}> Allowed: only the account ending in <input name="liveTrade" inputmode="numeric" maxlength="6" pattern="\\d{3,6}" placeholder="digits" value="${esc(dg)}" style="width:7em"></label>`; })()}
        <p class="ms-note perm-live-1">Only the members you allow here see the Live trading card on their Profile.</p>
        <details class="perm-more"><summary>How it works</summary><p class="ms-note">Since 6 Dec 2026 you decide who may connect a live account: the Live trading card on the Profile shows only to the members you allow here, and the bots then trade the Obsidian desk on it with your live settings and its own stop lines. "They choose" lets them tick their account on cTrader's page; digits fix which account it must be. "Not allowed" hides the card, and a connection already made stops being used. A member's view-only link (their journal and account chips) is not affected.</p></details></fieldset>
      <div class="own-acts"><button type="button" value="reset" id="ms-perm-reset">Back to role defaults</button><button type="button" value="cancel" id="ms-perm-cancel">Cancel</button><button type="submit" value="ok" class="pri">Save</button></div></form>`;
    const f = d.querySelector('form');
    f.elements.liveTrade.oninput = () => { if (f.elements.liveTrade.value.trim()) f.elements.liveMode.value = 'digits'; };   // digits typed beside another choice were dropped
    f.onchange = () => { d.querySelector('#ms-perm-apply').hidden = f.elements.ict.value !== 'write'; };   // the apply box only makes sense with ICT write
    f.onsubmit = (ev) => { ev.preventDefault(); const perms = {}; Object.keys(PERM_LABEL).forEach((p) => { perms[p] = f.elements[p].checked; }); const ict = f.elements.ict.value; perms.ict = ict || false; perms.ictApply = ict === 'write' && f.elements.ictApply.checked; { const m = f.elements.mosha.value; if (m) perms.mosha = m === 'off' ? false : m; }
      { const mode = f.elements.liveMode.value, lt = String(f.elements.liveTrade.value || '').trim(), was = cur.perms && cur.perms.liveTrade;
        if (mode === 'digits') { if (!/^\d{3,6}$/.test(lt)) { const i = f.elements.liveTrade; i.setCustomValidity('Type the last 3 to 6 digits of the account'); i.reportValidity(); i.addEventListener('input', () => i.setCustomValidity(''), { once: true }); return; } perms.liveTrade = lt; }
        else if (mode === 'yes') perms.liveTrade = 'yes';
        else if (k === 'carlos' || was === 'no') perms.liveTrade = 'no'; }   // not allowed: nothing stored (the default), 'no' only where a built-in grant or an earlier refusal must be overruled
      d.close(); saveUsers((dd) => { const base = dd.users[k] || window.MS_USERS[k] || cur; dd.users[k] = { ...base, name: cur.name, role: cur.role, perms, ict: perms.ict, ct: perms.ct, mcp: perms.mcp }; delete dd.users[k].disabled; }, `permissions for ${cur.name}`); };
    d.querySelector('#ms-perm-reset').onclick = async () => {   // asks first (11 Nov): one tap beside Cancel cleared every box, and for a built-in member it puts the built-in settings back (Fred: ICT apply on again)
      const B = window.MS_USERS[k], back = B ? [B.ict && `the ICT desk (${B.ict === 'read' ? 'read only' : 'review and trade'})`, B.ct && 'the demo accounts\' results', B.mcp && 'the ChatGPT connector', B.ictApply && 'applying ICT changes without your review', B.mosha === 'teach' && 'teaching the Mosha desk'].filter(Boolean) : [];
      if (!(await msConfirm(`Clear every box set for ${cur.name || k} and go back to what a ${cur.role} gets?${back.length ? ` ${cur.name || k}'s built-in settings come back with it: ${back.join(', ')}.` : ''}`, { title: 'Back to role defaults', ok: 'Clear and go back', danger: true }))) return;
      d.close(); saveUsers((dd) => { const base = dd.users[k] || window.MS_USERS[k] || cur; dd.users[k] = { ...base, name: cur.name, role: cur.role }; delete dd.users[k].perms; delete dd.users[k].ict; delete dd.users[k].ct; delete dd.users[k].mcp; if (window.MS_USERS[k]) { const b = window.MS_USERS[k]; if (b.ict) dd.users[k].ict = b.ict; if (b.ct) dd.users[k].ct = b.ct; if (b.mcp) dd.users[k].mcp = b.mcp; } }, `${cur.name} back to ${cur.role} defaults`); };
    d.querySelector('#ms-perm-cancel').onclick = () => d.close();
    d.showModal();
  }
  function uRefocus() { const body = document.getElementById('ms-u-body'), fk = US.fk; if (!fk || !body || (document.activeElement && document.activeElement !== document.body)) return; US.fk = null;
    const row = [...body.rows].find((r) => r.dataset.u === fk[0]), t = (row && (row.querySelector(`[data-act="${fk[1]}"]`) || row.querySelector('button, select'))) || body.querySelector('button, select') || document.getElementById('ms-u-name'); if (t) t.focus({ preventScroll: true }); }
  async function renderUsers(skipFetch) {
    const body = document.getElementById('ms-u-body'); if (!body || document.documentElement.dataset.role !== 'owner') return;
    if (!skipFetch) { renderSignups(); const got = await window.msFetchUsers(); US.stale = !got && !!window.MS_USERS_API; if (got) { US.remote = got; if ('seen' in got) US.seen = got.seen; } }   // a read that failed keeps the last list (23 Dec 2026): the members added here vanished from it and the built-in ones showed their old permissions
    const sync = document.getElementById('ms-u-sync'); if (sync) sync.textContent = window.MS_USERS_API ? (US.stale && US.remote ? 'The accounts could not be read just now: this is the last list' : 'Saved on the server · your owner session saves changes') : 'Account changes are made on aureumdesk.co.uk';
    const rem = (US.remote && US.remote.users) || {}, keys = window.MS_USERS_API && !US.remote ? [] : [...new Set(Object.keys(window.MS_USERS).concat(Object.keys(rem)))];
    // keyboard focus survives the redraw (11 Nov): it fell back to the top of the page after every save
    const ae = document.activeElement; if (ae && body.contains(ae) && ae.closest('tr')) US.fk = [ae.closest('tr').dataset.u, ae.dataset.act || '']; setTimeout(uRefocus, 0);
    body.innerHTML = keys.map((k) => {
      const u = rem[k] || window.MS_USERS[k], off = !!(rem[k] && rem[k].disabled), src = window.MS_USERS[k] ? (rem[k] ? 'built-in, changed here' : 'built-in') : 'added here';
      return `<tr class="${off ? 'u-off' : ''}" data-u="${esc(k)}"><td><span class="u-who"><span class="u-av" aria-hidden="true">${esc(String(u.name || k).trim().charAt(0).toUpperCase())}</span><span class="u-nm"><b>${esc(u.name || k)}</b><small class="u-seen">${esc(window.msSeenText(US.seen, k))}</small></span></span>${off ? ' <small>removed</small>' : ''}</td><td>${off ? '—' : u.full ? '<span class="u-chips"><span class="chip u-full">Full access, as the owner</span></span>' : `<select data-act="role" aria-label="Access for ${esc(u.name || k)}">${Object.entries(ROLE_NAME).map(([r, l]) => `<option value="${r}"${u.role === r ? ' selected' : ''}>${l}</option>`).join('')}</select><div class="u-perm-row"><span class="u-chips">${permChips(u, k)}</span><button type="button" data-act="perms" class="u-perm-btn">Permissions…</button></div>`}</td><td><small>${esc(src)}</small></td>`
        + `<td class="n u-acts">${off ? '<button type="button" data-act="restore">Restore</button>' : '<button type="button" data-act="pw">New password</button><button type="button" data-act="del" class="u-del">Remove</button>'}</td></tr>`;
    }).join('') || (!US.remote && window.MS_USERS_API ? '<tr><td colspan="4" class="empty">The accounts could not be loaded. <button type="button" class="ct-btn ghost" data-act="u-retry">Try again</button></td></tr>' : '<tr><td colspan="4" class="empty">No users yet.</td></tr>');
    const ur = body.querySelector('[data-act="u-retry"]'); if (ur) ur.onclick = () => renderUsers();
  }
  {
    const tb = document.getElementById('ms-u-body');
    if (tb) {
      tb.addEventListener('click', async (ev) => {
        const b = ev.target.closest('button[data-act]'); if (!b) return; const k = b.closest('tr').dataset.u, cur = window.msMergeUsers(US.remote)[k] || (US.remote && US.remote.users[k]) || window.MS_USERS[k];
        if (b.dataset.act === 'perms') { permDialog(k, cur); return; }
        if (b.dataset.act === 'pw') {
          const pw = await msAsk(`New password for ${cur.name}`, '', { title: 'New password', ok: 'Save' }); if (!pw) return;
          if (pw.trim().length < 10) { const m = document.getElementById('ms-u-msg'); if (m) m.textContent = `Not saved: use a password of at least 10 characters for ${cur.name}.`; alert('Use a password of at least 10 characters.'); return; }   // the server keeps it salted and refuses an easy one
          saveUsers((d) => { d.users[k] = { ...(d.users[k] || window.MS_USERS[k] || {}), name: cur.name, role: cur.role, pw: pw.trim() }; delete d.users[k].disabled; }, `new password for ${cur.name}`);
        } else if (b.dataset.act === 'del') {
          if (!(await msConfirm(`Remove ${cur.name}? They will be signed out on their next visit.`, { title: 'Remove member', ok: 'Remove', danger: true }))) return;
          saveUsers((d) => { if (window.MS_USERS[k]) d.users[k] = { ...(d.users[k] || window.MS_USERS[k]), disabled: true }; else delete d.users[k]; }, `removed ${cur.name}`);
        } else if (b.dataset.act === 'restore') {
          saveUsers((d) => { if (d.users[k]) delete d.users[k].disabled; }, `restored ${k}`);
        }
      });
      tb.addEventListener('change', (ev) => {
        const sel = ev.target.closest('select[data-act="role"]'); if (!sel) return; const k = sel.closest('tr').dataset.u, cur = window.msMergeUsers(US.remote)[k];
        saveUsers((d) => { d.users[k] = { ...(d.users[k] || window.MS_USERS[k] || cur), role: sel.value }; }, `${cur.name} is now ${sel.value}`);
      });
    }
    const f = document.getElementById('ms-u-form');
    if (f) f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const msg = document.getElementById('ms-u-msg');
      const name = document.getElementById('ms-u-name').value.trim(), pw = document.getElementById('ms-u-pw').value.trim(), role = document.getElementById('ms-u-role').value, k = uKey(name);
      if (!name || !k) { msg.textContent = 'Type a name.'; return; } if (pw.length < 10) { msg.textContent = 'Use a password of at least 10 characters.'; return; }
      const all = window.msMergeUsers(US.remote); if (all[k]) { msg.textContent = `${name} already exists.`; return; }
      if (await saveUsers((d) => { d.users[k] = { name, role, pw }; }, `added ${name} (${role})`)) { f.reset(); }   // the server hashes the password and refuses one already in use
    });
  }

  // ─── Design pass 100 (6 Nov): small behaviours ───
  { const NAMES = { home: 'Home', charts: 'Charts', council: 'Council', users: 'Users', guest: 'Gold H4', ict: 'ICT desk' };
    const setTitle = () => { const v = document.querySelector('.view:not([hidden])'); const k = v ? v.id.replace('v-', '') : 'home'; document.title = `${NAMES[k] || 'Home'} · Aureum Desk`; };
    addEventListener('hashchange', () => setTimeout(setTitle, 0)); setTimeout(setTitle, 0);
    // card titles "Name · detail": the detail in a quieter tone
    document.querySelectorAll('.card > .ms-k').forEach((k) => { const t = k.firstElementChild && k.firstElementChild.tagName === 'SPAN' ? k.firstElementChild : null;
      const node = t ? t.firstChild : k.firstChild; if (!node || node.nodeType !== 3) return; const i = node.textContent.indexOf(' · '); if (i < 0) return;
      const rest = node.textContent.slice(i + 3); node.textContent = node.textContent.slice(0, i); const sm = document.createElement('small'); sm.className = 'k-sub'; sm.textContent = rest; node.after(sm); });
    // scroll boxes reachable by keyboard
    document.querySelectorAll('.t-scroll, #ms-cal-day, #ms-nq-list, #ms-rep-list, #ms-c-pm').forEach((el) => { el.tabIndex = 0; if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Scrollable list'); });
    // back to top
    const tt = document.getElementById('ms-to-top');
    if (tt) { addEventListener('scroll', () => { tt.hidden = scrollY < 900; }, { passive: true }); tt.addEventListener('click', () => { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const m = document.getElementById('ms-main-start'); if (m) m.focus({ preventScroll: true }); }); }
    // what each Today figure means
    const tip = { 'Floating now': 'Result of the open trades right now, in R (1R = the risk of one trade)', Today: 'Closed today, in R, before costs', 'This week': 'Closed since Monday, in R, before costs (the This week pane counts after costs)', 'This month': 'Closed since the 1st, in R, before costs' };
    // perf (8 Nov): one pass per frame however many DOM changes arrive (the observer used to run on every mutation batch)
    // perf (9 Nov): live ticks rewrite the chart legends, countdowns and the header price several times a second; those changes can
    // never add a KPI, a scroll box or a "Loading…" label, so the page-wide observers below skip batches made only of them
    window.msLiveOnly = (recs) => { for (const r of recs) { const t = r.target && (r.target.nodeType === 1 ? r.target : r.target.parentElement); if (!t || !t.closest('.ms-chart, .ms-legend, .ms-ph, .ms-ro, .ms-cd, .ch-lg, .ch-cd, .px, .ms-status, .h-ring, #h-clock, #ms-hdr-open, .ms-toasts, .wl')) return false; } return true; };
    let kq = false; const kpiTips = () => document.querySelectorAll('.h-kpi').forEach((c) => { const k = c.querySelector('.h-kpi-k'); if (k && tip[k.textContent] && !c.title) c.title = tip[k.textContent]; });
    new MutationObserver((recs) => { if (kq || window.msLiveOnly(recs)) return; kq = true; requestAnimationFrame(() => { kq = false; kpiTips(); }); }).observe(document.body, { childList: true, subtree: true }); kpiTips();
  }

  // ─── Design round 2 (6 Nov): scroll boxes fade only while more rows are below; the status dot gets a name ───
  { const upd = (el) => { const more = el.scrollHeight - el.clientHeight - el.scrollTop > 4; el.classList.toggle('has-more', more); };
    const boxes = () => document.querySelectorAll('.t-scroll, #ms-cal-day, #ms-nq-list, #ms-rep-list, .loss-rows, #ms-c-pm, .c-pane-overview > .c-active .c-act');
    // every box is measured first, then every class is set: one layout per pass, not one per box; hidden boxes are skipped (5 Dec 2026)
    const wire = () => { const L = [...boxes()].filter((el) => { if (!el.dataset.fadeWired) { el.dataset.fadeWired = '1'; el.addEventListener('scroll', () => upd(el), { passive: true }); } return el.offsetParent; });
      const M = L.map((el) => el.scrollHeight - el.clientHeight - el.scrollTop > 4); L.forEach((el, i) => el.classList.toggle('has-more', M[i])); };
    // perf (8 Nov): every mutation batch used to queue its own frame callback, each reading scrollHeight (a layout) on every box; now one pass per frame
    // 25 Dec 2026: measured shortly after the frame is drawn, when the layout is ready; measured inside the frame it forced a whole layout for every change while the page loads
    let wq = false; const chOn = () => document.documentElement.dataset.view === 'charts';   // none of these boxes is on the Charts (27 Nov 2026, speed)
    new MutationObserver(() => { if (!chOn()) wire(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });
    new MutationObserver((recs) => { if (wq || chOn() || window.msLiveOnly(recs)) return; wq = true; requestAnimationFrame(() => setTimeout(() => { wq = false; wire(); }, 120)); }).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', wire); wire();
    const dot = document.getElementById('ms-live-dot'), txt = document.getElementById('ms-live-txt');
    if (dot && txt) { const name = () => { const t = txt.textContent.trim() || (dot.classList.contains('on') ? 'Live' : dot.classList.contains('poll') ? 'Updating every few seconds' : 'Connecting'); dot.title = t; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', `Price feed: ${t}`); };
      new MutationObserver(name).observe(txt, { childList: true, characterData: true, subtree: true }); new MutationObserver(name).observe(dot, { attributes: true, attributeFilter: ['class'] }); name(); }
  }
  // Council trades on the market you're viewing, with live result in R
  function councilHere(price) {
    const el = document.getElementById('ms-c-here'); if (!el) return;
    const list = (COUNCIL.trades || []).filter((x) => x.market === instKey && !x.shadow && (x.status === 'open' || x.status === 'pending'));
    const card = document.getElementById('ms-c-here-card'); if (card) card.hidden = !list.length;
    if (!list.length) { el.innerHTML = ''; return; }
    el.innerHTML = list.map((x) => {
      const s = x.side === 'sell' ? -1 : 1, r = risk0(x), live = x.status === 'open' && price && r ? (price - x.entry) * s / r : null;
      return `<div class="c-here"><span class="ms-chip ${s < 0 ? 'ms-chip-sell' : 'ms-chip-buy'}">${s < 0 ? 'SELL' : 'BUY'}</span><b>${esc(x.name)}</b><small>${esc(x.pair)}</small>` +
        `<span class="c-here-l">Entry <b>${fmt(x.entry)}</b> · Stop <b class="neg">${fmt(x.stop)}</b> · Target <b class="pos">${fmt(x.t1)}</b></span>` +
        `<span class="c-here-r ${live == null ? '' : live >= 0 ? 'pos' : 'neg'}">${live == null ? 'Waiting for fill' : `${live >= 0 ? '+' : ''}${live.toFixed(2)}R now`}</span></div>`;
    }).join('');
  }
  const mineEl = document.getElementById('ms-c-mine'); if (mineEl) mineEl.addEventListener('change', renderCouncil);
  const tabsEl = document.getElementById('ms-c-tabs'); if (tabsEl) tabsEl.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ct]'); if (!b) return; window.CTAB = b.dataset.ct; window.CLIM = 60; try { localStorage.setItem('msCtab', window.CTAB); } catch (e) {} renderCouncil(); });
  try { const t0 = localStorage.getItem('msCtab'); if (['live', 'shadow', 'journal', 'all'].includes(t0)) window.CTAB = t0; } catch (e) {}
  document.addEventListener('click', (ev) => { if (ev.target.closest('#ms-c-more')) { window.CLIM = (window.CLIM || 60) + 60; renderCouncil(); } });
  
  const sysEl = document.getElementById('ms-c-sys'); if (sysEl) sysEl.addEventListener('change', () => { renderCouncil(); renderHome(); });
  if (document.getElementById('v-council')) { councilReady = window.msBootGate ? window.msBootGate.then(loadCouncil) : window.msQuiet ? window.msQuiet.then(loadCouncil) : loadCouncil(); setInterval(loadCouncil, 5 * 60e3); }

  // ─── Sections: a home page of cards, each section on its own page ───
  const VIEWS = ['home', 'charts', 'council', 'guest', 'users', 'ict', 'profile', 'eg', 'msnr', 'bot', 'mosha', 'obsidian', 'journal'];
  // Council sections (6 Nov renovation): Overview · Trades · Systems · Review · Research · Macro (7 Nov) · This week (8 Nov); deep links #council/<section>
  const CPANES = ['overview', 'trades', 'systems', 'week'], CPUB = ['overview', 'trades'];
  const CPANE = { cur: 'overview' };
  try { const p0 = localStorage.getItem('msCpane'); if (CPANES.includes(p0)) CPANE.cur = p0; } catch (e) {}
  function setPane(p, push = true) {
    // a viewer, and a member whose council permission is off, has the overview only (the other panes are hidden by CSS for them)
    if (!CPANES.includes(p) || (PUB && !CPUB.includes(p)) || VIEWER || (!PUB && window.MS_PERMS && window.MS_PERMS.council === false)) p = 'overview';
    const changed = CPANE.cur !== p; CPANE.cur = p;
    try { localStorage.setItem('msCpane', p); } catch (e) {}
    CPANES.forEach((k) => { const el = document.getElementById('ms-cp-' + k), b = document.getElementById('ms-cn-' + k); if (el) el.hidden = k !== p; if (b) { b.setAttribute('aria-selected', String(k === p)); b.tabIndex = k === p ? 0 : -1; } });
    if (push && location.hash !== '#council/' + p) history.replaceState(null, '', '#council/' + p);
    { const b = document.getElementById('ms-cn-' + p); if (b && b.scrollIntoView && b.offsetParent) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if ((changed || CDIRTY[p]) && COUNCIL.trades && typeof renderCouncil === 'function') requestAnimationFrame(() => renderCouncil());   // a pane skipped while hidden is drawn now
  }
  { const nav = document.getElementById('ms-c-nav');
    if (nav) {
      nav.addEventListener('click', (ev) => { const b = ev.target.closest('[data-pane]'); if (!b) return; setPane(b.dataset.pane); const top = document.getElementById('v-council'); if (top && nav.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' }); });
      nav.addEventListener('keydown', (ev) => {   // arrow keys move between sections (tab pattern)
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
        const bs = [...nav.querySelectorAll('[data-pane]')].filter((b) => b.offsetParent !== null), i = bs.indexOf(document.activeElement);
        const j = ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
        ev.preventDefault(); bs[j].focus(); setPane(bs[j].dataset.pane);
      });
    } }
  { const tabs = document.getElementById('ms-c-tabs');   // Trades tabs (Live / Shadow / Closed / Everything): arrow keys, Home and End, as on the section bar
    if (tabs) tabs.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      const bs = [...tabs.querySelectorAll('[data-ct]')].filter((b) => b.offsetParent !== null), i = bs.indexOf(document.activeElement); if (i < 0) return;
      const j = ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
      ev.preventDefault(); bs[j].focus(); bs[j].click();
    }); }
  // which permission key a view needs (owner 8 Nov: per-member permissions); the owner is never denied
  // Home is open to every signed-in member (6 Dec 2026, owner: "when a normal user login he goes to the charts and he's not able
  // to go to the home/desk"): a member without the desk permission (every account approved from a sign-up) sees Home's own parts
  // (the week brief, their accounts, the journal), not the council's (html[data-deny~="desk"] below hides those)
  const VIEW_PERM = { charts: 'charts', eg: 'desks', msnr: 'desks', bot: 'desks', mosha: 'mosha', ict: 'ict', council: 'desk', obsidian: 'obsidian' };
  function msDenied(view) { const k = VIEW_PERM[view]; if (!k || document.documentElement.dataset.role === 'owner') return false; const E = window.MS_PERMS || {}; return !E[k]; }
  // hx: the address when the navigation happened. A view transition draws a frame later, and by then the trade router may have
  // put a #trade/<id> entry on top (a pasted trade link): drawn from the address of that moment, the desk behind the sheet went home.
  function showView(hx) {
    // the charts and X Charts are one (5 Dec 2026, owner: "the charts and chart pro should be one"): #charts opens /pro on the
    // same market. The panes below stay in the page, never shown: Home, the header and the scanner read them.
    if ((typeof hx === 'string' ? hx : location.hash).split('/')[0] === '#charts') { const s0 = new URLSearchParams(location.search).get('s'), mk0 = /^[a-z0-9]{2,8}$/.test(s0 || '') ? s0 : (typeof instKey === 'string' ? instKey : ''); location.replace('/pro' + (mk0 ? '?s=' + mk0 : '')); return; }
    // Obsidian X replaced the council (25 Dec 2026, decision 75): an old council link opens Obsidian, or Home without it. The owner keeps the
    // week with its decisions and, from the strategy log, the old systems and trades
    { const [a, b] = (typeof hx === 'string' ? hx : location.hash).slice(1).split('/');
      if (a === 'council' && !PUB && !(document.documentElement.dataset.role === 'owner' && (['week', 'systems'].includes(b) || (b && document.documentElement.dataset.view === 'council')))) {
        const to = msDenied('obsidian') ? '#home' : '#obsidian'; if (/^#council/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search + to); } catch (e) {}
        showView(to); return; } }
    const HX = typeof hx === 'string' ? hx : location.hash, [h0, sub] = HX.slice(1).split('/'), h = PUB ? 'guest' : h0 === 'guest' ? 'home' : msDenied(h0) ? 'home' : h0 === 'users' && document.documentElement.dataset.role !== 'owner' ? 'home' : h0 === 'ict' && !document.documentElement.dataset.ict ? 'home' : !h0 && window.MS_ACCT && window.MS_ACCT.home === 'mosha' && !msDenied('mosha') ? 'mosha' : !h0 && document.documentElement.dataset.ict && document.documentElement.dataset.role === 'reviewer' ? 'ict' : h0, v0 = VIEWS.includes(h) ? h : 'home', v = PUB ? 'guest' : !msDenied(v0) ? v0 : !msDenied('home') ? 'home' : !msDenied('charts') ? 'charts' : 'profile';
    if (v === 'charts') { location.replace('/pro'); return; }   // a seat with the charts and no Home (5 Dec 2026: the charts are X Charts)
    // a view this account may not open (a viewer or a guest on #mosha, #ict, …) is shown as another one: the address says which
    // (QA sweep 11 Nov; replaceState, so no second hashchange and Back does not return to the refused link)
    if (h0 !== v && VIEWS.includes(h0) && location.hash === HX) try { history.replaceState(null, '', location.pathname + location.search + '#' + v); } catch (e) {}
    if (v === 'ict' && window.renderIct) setTimeout(window.renderIct, 0);
    if (v === 'profile' && window.msProfile) setTimeout(window.msProfile, 0);
    if (v === 'journal' && document.documentElement.dataset.role === 'owner') { location.replace('/live#live-journal'); return; }
    if (v === 'journal' && window.msTradeJournal) setTimeout(window.msTradeJournal, 0);   // the trade journal (assets/ms-tj.js)
    // the desks' scripts load at the first desk visit (window.msDeskLoad), then the desk draws itself
    if (v === 'obsidian') window.msObsAsk(location.hash);
    if (v === 'mosha' || v === 'eg' || v === 'msnr' || v === 'obsidian') window.msDeskLoad().then(() => { if (v === 'mosha') { if (window.renderMosha) window.renderMosha(); } else if (window.renderEdgeDesk) window.renderEdgeDesk(v); }, () => {});
    if (v === 'bot') window.msDeskLoad('ms-bot-scripts').then(() => { if (window.renderDeskBot) window.renderDeskBot(); }, () => {});   // the paper bot (assets/desk-bot-ui.js)
    if (v === 'users' && window.renderUsers) window.renderUsers();   // guests only get the H4 chart (owner, 6 Nov)
    // a pane this account may not open (#council/trades for a viewer) shows the overview: the address says so too (12 Nov 2026;
    // it kept the refused pane's name), as for a refused view above
    if (v === 'council') { setPane(sub || CPANE.cur, false); if (sub && sub !== CPANE.cur && location.hash === HX) try { history.replaceState(null, '', location.pathname + location.search + (CPANE.cur === 'overview' ? '#council' : '#council/' + CPANE.cur)); } catch (e) {} }
    VIEWS.forEach((k) => { const el = document.getElementById('v-' + k); if (el) el.hidden = k !== v; });
    document.documentElement.dataset.view = v;
    if (PUB) { const btn = document.getElementById('ms-mk-btn'); if (btn && typeof INST !== 'undefined' && INST) { btn.textContent = v === 'charts' ? INST.label : 'XAU/USD'; btn.title = v === 'charts' ? `Market: ${INST.label} · ${INST.name} (click to change)` : 'Gold'; } }
    document.querySelectorAll('[data-go]').forEach((a) => { if (a.dataset.go === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    // ICT, Gold and Crypto share one entry (8 Nov, owner: "all in the same page, just a switch"): it lights for any of them and
    // opens the desk used last; the switch at the top of each desk marks the current one
    { const DESKS = ['ict', 'mosha', 'eg', 'msnr', 'bot'], on = DESKS.includes(v); if (on) try { localStorage.setItem('ms-desk', v); } catch (e) {}
      let last = 'ict'; try { last = localStorage.getItem('ms-desk') || 'ict'; } catch (e) {}
      const allowed = (k) => (k === 'ict' ? !!document.documentElement.dataset.ict : !PUB && !msDenied(k)), pick = DESKS.includes(last) && allowed(last) ? last : DESKS.find(allowed) || 'ict';
      document.querySelectorAll('[data-desks]').forEach((a) => { a.setAttribute('href', '#' + pick); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      document.querySelectorAll('[data-dsw]').forEach((a) => { if (a.dataset.dsw === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
    if (v === 'charts') setTimeout(() => Object.values(panes).forEach((p) => p.fit()), 60);
    window.scrollTo(0, 0);
    renderHome();
  }

  function renderHome() {
    if (!document.getElementById('v-home')) return;
    // perf (8 Nov): renderHome runs after every chart analysis; markup that did not change is not written again (same DOM, no churn)
    const set = (id, html) => { const el = document.getElementById(id); if (el && el._msHtml !== html) { el._msHtml = html; el.innerHTML = html; } };
    // the date first: it waited for the gold reading, so without candles it stood still on the day the page was opened (23 Dec 2026)
    set('h-date', new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }));
    try {
      const bias = document.getElementById('ms-td-bias'), hb = document.getElementById('h-bias');
      if (bias && hb) { if (hb.textContent !== bias.textContent) hb.textContent = bias.textContent; if (hb.className !== bias.className) hb.className = bias.className; }   // only on change (9 Nov: it was rewritten on every analysis)
      set('h-step', esc((document.getElementById('ms-td-now') || {}).textContent || ''));
      if (G.td) {
        const td = G.td, w = td.word.toLowerCase();
        const phase = td.beyond ? 'price broke past the H4 Origin, so stand aside' : td.entry ? 'the entry window is open'
          // 6 Dec 2026 (round 12): Home's headline in plain words first, the step's short name after it
          : ['', 'waiting for the hourly turn (H1 VR)', 'waiting for the pullback into the H4 zone', 'waiting for the hourly confirmation (H1 CF)', 'waiting for the entry'][td.now] || 'watching';
        // weekend (design pass, 7 Nov): forex, metals and indices are shut, so an "open" entry window waits for the reopen
        const shut = INST.group !== 'Crypto' && ((d) => { const wd = d.getUTCDay(), h = d.getUTCHours(); return wd === 6 || (wd === 0 && h < 22) || (wd === 5 && h >= 21); })(new Date());
        set('h-head', `${esc(INST.name)} is in a ${w} setup, ${shut && td.entry && !td.beyond ? 'the entry window reopens with the market' : phase}`);
        set('h-prog', td.done.map((d, k) => `<i class="${d ? 'd' : k === td.now ? 'n' : ''}"></i>`).join(''));
        set('h-prog-t', td.now < 0 ? 'All 5 steps done' : `Step ${td.now + 1} of 5`);
      }
      set('h-align', (document.getElementById('ms-td-align') || {}).innerHTML || '');
      const list = (G.list || []).slice().sort((a, b) => ORDER[a.state] - ORDER[b.state]);
      const ready = list.filter((t) => t.state === 'READY'), best = list.find((t) => !t.invalid);
      set('h-ready', list.length ? `${ready.length} ready <small>of ${list.length}</small>` : '—');
      set('h-best', best ? `<span class="ms-chip ${best.sell ? 'ms-chip-sell' : 'ms-chip-buy'}">${best.sell ? 'SELL' : 'BUY'}</span> ${best.name} ${best.pair} · <b>${best.state}</b><br>Entry ${fmt(best.entry)} · Stop ${fmt(best.stop)} · target ${best.rr.toFixed(1)}R` : 'No valid setup right now.');
      const res = Object.entries(SCAN.res).filter(([, r]) => r && r.list);
      const rd = res.filter(([, r]) => r.list.some((t) => t.state === 'READY'));
      set('h-scan', SCAN.busy && !SCAN.at ? 'Scanning…' : res.length ? `${rd.length} market${rd.length === 1 ? '' : 's'} ready` : 'Scanning soon');
      const top = res.map(([k, r]) => ({ I: INSTRUMENTS[k], t: r.list[0] })).filter((x) => x.t).sort((a, b) => ORDER[a.t.state] - ORDER[b.t.state]).slice(0, 3);
      set('h-scan-list', top.map((x) => `${x.I.label} · ${x.t.sell ? 'Sell' : 'Buy'} ${x.t.name} · <b>${x.t.state}</b>`).join('<br>') || 'Checks all 10 markets every 5 minutes.');
      set('h-sess', sessEl ? sessEl.innerHTML : '');
      set('h-sbar', sessTimeline());
      const now = Date.now() / 1000, nx = NEWS.filter((x) => x.rel && x.t > now - 900).slice(0, 2);
      set('h-news', nx.length ? nx.map((x) => `${esc(x.cur)} ${esc(x.title)} · <b>${x.t > now ? 'in ' + dur(x.t - now) : 'just out'}</b>`).join('<br>') : 'No high-impact news this week.');
      if (window.MS_OBS_CLOSED) { const O = window.MS_OBS_CLOSED, r = O.reduce((a, x) => a + x.R, 0); set('h-council', O.length ? `${rTxt(r)} <small>${O.length} closed paper trade${O.length === 1 ? '' : 's'}, before costs</small>` : 'No closed trade yet'); }
      else if (COUNCIL.trades) { const cl = sysTrades().filter((x) => !x.shadow && (x.status === 'win' || x.status === 'loss' || x.status === 'be')), cr = cl.reduce((a, x) => a + x.R, 0); const sp = fwdSplit(cl); set('h-council', cl.length ? `${sp.fwd.n ? rTxt(sp.fwd.R) : '—'} <small>${sp.fwd.n} forward paper trade${sp.fwd.n === 1 ? '' : 's'}${sp.rp.n ? ` · backtest replay ${rTxt(sp.rp.R, 1)} over ${sp.rp.n}` : ''}</small>` : `${COUNCIL.trades.filter((x) => !x.shadow && (x.status === 'open' || x.status === 'pending')).length} open trades`); }
      if (G.bt) set('h-bt', `${G.bt.wr == null ? '—' : Math.round(G.bt.wr * 100) + '%'} win · ${G.bt.R >= 0 ? '+' : ''}${(+G.bt.R).toFixed(1)}R${G.bt.at ? ` <small>${new Date(G.bt.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>` : ''}`);
      const warn = document.getElementById('ms-news-warn'), hw = document.getElementById('h-warn');
      if (warn && hw) { if (hw.hidden !== warn.hidden) hw.hidden = warn.hidden; set('h-warn', warn.innerHTML); }
    } catch (e) { /* a section isn't ready yet */ }
  }
  const fbar = document.getElementById('ms-tr-filter');
  if (fbar) fbar.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-f]'); if (!b) return;
    G.filter = b.dataset.f; try { localStorage.setItem('msFilter', G.filter); } catch (e) {}
    const m1 = panes['1m']; if (m1 && m1.bars) renderTrades(m1.bars[m1.bars.length - 1].close);
  });
  try { G.filter = localStorage.getItem('msFilter') || 'all'; } catch (e) { G.filter = 'all'; }
  if (document.getElementById('v-home')) {
    const hdr = document.querySelector('.top');
    if (hdr && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', hdr.offsetHeight + 'px')).observe(hdr);
    // overdrive 4: page switches slide in the direction of travel (View Transitions); same-page changes and reduced motion switch instantly
    addEventListener('hashchange', () => {
      // a #trade/<id> link is not a view: the trade router (#ms-trv-js) shows the page behind it and opens the sheet. Drawing a view
      // for it here sent the page home, and through a view transition it did so AFTER the router had opened the sheet: an ICT
      // signal's dialog then sat "open" inside the hidden desk (Forward after closing a signal, or a pasted link; QA sweep 11 Nov).
      if (/^#trade\//.test(location.hash)) return;
      const R = document.documentElement, cur = VIEWS.find((k) => { const el = document.getElementById('v-' + k); return el && !el.hidden; }), nx = location.hash.slice(1).split('/')[0] || 'home';
      const still = R.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!document.startViewTransition || still || !cur || cur === nx || document.hidden || document.querySelector('dialog[open]')) { showView(); return; }
      const ORD = ['home', 'charts', 'council', 'ict', 'users', 'guest'];
      R.dataset.vt = ORD.indexOf(nx) >= ORD.indexOf(cur) ? 'fwd' : 'back';
      try { const at = location.hash, t = document.startViewTransition(() => showView(at)); t.ready.catch(() => {}); if (t.updateCallbackDone) t.updateCallbackDone.catch(() => {}); t.finished.finally(() => { delete R.dataset.vt; }).catch(() => {}); } catch (e) { showView(); }   // a second navigation skips the first transition: its promises reject, which is not an error
    }); showView();
    setInterval(renderHome, 30e3);
  }

  boot();
})();
