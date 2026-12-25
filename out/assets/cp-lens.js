/* X Charts, three tools of "Explore" (23 Dec 2026, owner: "Do 2 3 5"):
     Trap spotter   where many stops probably rest (equal highs and lows, the day before's extremes, round numbers), and how often price ran
                    through such a level and came straight back, beside the same count for any new 20-candle extreme
     Chart twin     a shape drawn by hand, the earlier moves that look like it and what came next
     Two futures    a stop and a target set by hand, which of the two came first after moments like this one, and the range of paths drawn on the chart
   Loaded when first asked for (assets/cp-ideas.js). Display only: no order is made and nothing here is sent anywhere. The shape search is the one
   of "Has this happened before?" (assets/cp-plus.js similar), so both read history the same way. Counts only: nothing here is called an edge.
   The arithmetic is pure and tested by tests/cp-lens.test.mjs.
   window.CPLens = { mount(host), paint(chart), openTwin(anchor), openFutures(anchor), traps(on) } */
(function (root) {
  'use strict';
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const range = (B, i) => (i ? Math.max(B[i].high, B[i - 1].close) - Math.min(B[i].low, B[i - 1].close) : B[i].high - B[i].low);
  function atrs(B, n = 14) { const out = []; let s = 0; for (let i = 0; i < B.length; i++) { s += range(B, i); if (i >= n) s -= range(B, i - n); out.push(s / Math.min(n, i + 1)); } return out; }

  // ---- traps ----
  const BACK = 3, FRESH = 20, SW = 3, NEAR = 0.15, KEEP = 300;   // came back within 3 candles; new for 20 candles; a swing has 3 lower / higher candles a side; equal = 0.15 usual candles
  // the round-number step of a price: 1, 5 or 10 times a power of ten, the nearest to 1 % of it (gold 50, EUR/USD 0.01, Nasdaq 500)
  function stepOf(p) { const x = p * 0.01, k = Math.floor(Math.log10(x)); return [1, 5, 10].map((m) => m * 10 ** k).reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a)); }
  // what price did after running through level p at candle i on side d (+1 above a high): back = a close on the near side again within BACK candles;
  // null = not decided yet on these candles
  function ran(B, i, p, d) { for (let j = i; j < B.length && j < i + BACK; j++) if ((B[j].close - p) * d < 0) return j - i; return i + BACK <= B.length ? -1 : null; }
  // every level is known before the candle that runs through it. Returns the events (oldest first) and the levels still resting at the last candle.
  // o.sec = the candle's length: the day before's extremes are read below the daily chart only, UTC days,
  // the weekend's few candles being no day of their own (as the chart's own Prev day high and low, assets/cp-core.js dayRange)
  function traps(B, o = {}) {
    const A = atrs(B), ev = [], any = [], hi = [], lo = [], EQ = []; let day = null, D = null, Y = null; const n = B.length; const all = !!o.all;   // crypto trades all week
    const run = (k, p, d, i, from) => { const r = ran(B, i, p, d); ev.push({ k, p, d, i, from, back: r }); };
    for (let i = 1; i < n; i++) {
      const b = B[i], q = B[i - 1];
      // a swing is known SW candles later, so candle i may use swings up to i - SW - 1
      const s = i - SW - 1; if (s >= SW) for (const [d, L] of [[1, hi], [-1, lo]]) { const v = d > 0 ? 'high' : 'low'; let ok = true; for (let j = s - SW; j <= s + SW && ok; j++) if (j !== s && (B[j][v] - B[s][v]) * d >= 0) ok = j < s ? (B[j][v] - B[s][v]) * d === 0 && j < s - 1 : false;
        if (!ok) continue; const p = B[s][v]; for (const x of L) if (x.live && Math.abs(x.p - p) <= NEAR * A[s] && s - x.i >= 5) { const e = { k: 'eq', d, p: d > 0 ? Math.max(p, x.p) : Math.min(p, x.p), from: x.i, to: s, live: true }; for (const y of EQ) if (y.live && y.d === d && Math.abs(y.p - e.p) <= NEAR * A[s]) y.live = false; EQ.push(e); break; } L.push({ p, i: s, live: true }); if (L.length > 60) L.shift(); }
      if (o.sec && o.sec < 86400) { const t = Math.floor(b.time / 86400), wd = (t + 4) % 7; if ((all || wd !== 0 && wd !== 6) && t !== day) { Y = D; if (Y) Y = { ...Y, u: q.close <= Y.hi, l: q.close >= Y.lo };   // a level price is already beyond holds no stops
         D = { hi: b.high, lo: b.low, i }; day = t; } }
      for (const e of EQ) if (e.live && (e.d > 0 ? b.high > e.p : b.low < e.p)) { e.live = false; run('eq', e.p, e.d, i, e.from); }
      if (Y) { if (Y.u && b.high > Y.hi) { Y.u = false; run('day', Y.hi, 1, i, Y.i); } if (Y.l && b.low < Y.lo) { Y.l = false; run('day', Y.lo, -1, i, Y.i); } }
      if (D && D.i !== i && Math.floor(b.time / 86400) === day) { D.hi = Math.max(D.hi, b.high); D.lo = Math.min(D.lo, b.low); }
      for (const L of [hi, lo]) for (const x of L) if (x.live && (L === hi ? b.high > x.p : b.low < x.p)) x.live = false;
      if (i >= FRESH) { let h = -Infinity, l = Infinity; for (let j = i - FRESH; j < i; j++) { if (B[j].high > h) h = B[j].high; if (B[j].low < l) l = B[j].low; } const st = stepOf(q.close);
        if (b.high > h) { any.push(ran(B, i, h, 1)); const p = Math.ceil(h / st - 1e-9) * st; if (p >= h && p < b.high) run('round', p, 1, i, i - FRESH); }
        if (b.low < l) { any.push(ran(B, i, l, -1)); const p = Math.floor(l / st + 1e-9) * st; if (p <= l && p > b.low) run('round', p, -1, i, i - FRESH); } }
    }
    const rest = []; if (n > FRESH) { const last = B[n - 1], st = stepOf(last.close), W = B.slice(-FRESH), h = Math.max(...W.map((x) => x.high)), l = Math.min(...W.map((x) => x.low));
      for (const e of EQ) if (e.live && n - e.to <= KEEP) rest.push({ k: 'eq', d: e.d, p: e.p, from: e.from }); if (Y) { if (Y.u) rest.push({ k: 'day', d: 1, p: Y.hi, from: Y.i }); if (Y.l) rest.push({ k: 'day', d: -1, p: Y.lo, from: Y.i }); }
      const up = Math.floor(h / st + 1e-9) * st + st, dn = Math.ceil(l / st - 1e-9) * st - st; rest.push({ k: 'round', d: 1, p: up, from: n - FRESH }, { k: 'round', d: -1, p: dn, from: n - FRESH }); }
    const count = (L) => { const K = L.filter((r) => r != null), w = K.filter((r) => r >= 0).length; return { n: K.length, back: w, share: K.length ? w / K.length : null }; };
    const kinds = {}; for (const k of ['eq', 'day', 'round']) kinds[k] = count(ev.filter((e) => e.k === k).map((e) => e.back)); return { ev, rest, kinds, any: count(any) };
  }
  // the honest sentence about one kind: its share against any new 20-candle extreme. 30 is the least that says anything
  function trapWord(x, any) {
    if (!x || x.n < 30 || !any || any.n < 30) return ['few', x && x.n ? `Only ${x.n} so far` : 'None on these candles', 'Fewer than 30 is too few to say anything about this kind of level.'];
    const p = any.share, se = Math.sqrt(p * (1 - p) * (1 / x.n + 1 / any.n)), z = se ? (x.share - p) / se : 0;
    if (Math.abs(z) < 2) return ['flat', 'No more of a trap than any new extreme', 'Price came back about as often as after any new high or low of 20 candles. The level itself adds nothing here.'];
    return z > 0 ? ['good', 'More of a trap than usual', 'Price came back more often than after any new high or low. That passes the usual test of luck once on these candles. It is a count, not a trade.'] : ['bad', 'Less of a trap than usual', 'Price more often kept going here than after any new high or low.'];
  }

  // ---- twin: a hand-drawn line as candles ----
  // points [x, y] with y downwards, as drawn; -> L values evenly spaced in x, or null when it is not a line that says anything
  function shapeOf(pts, L) {
    const P = []; for (const p of pts) if (!P.length || p[0] > P[P.length - 1][0]) P.push(p); if (P.length < 2) return null; const a = P[0][0], w = P[P.length - 1][0] - a, ys = P.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys); if (!(w > 0) || !(hi > lo)) return null;
    const out = []; for (let j = 0, k = 0; j < L; j++) { const x = a + w * j / (L - 1); while (k < P.length - 2 && P[k + 1][0] < x) k++; const [x0, y0] = P[k], [x1, y1] = P[k + 1], f = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))); out.push((hi - (y0 + f * (y1 - y0))) / (hi - lo)); } return out;
  }
  // the drawn shape is put after the last candle as made-up closes and searched like any other move; no made-up candle is ever a result
  function twin(similar, B, shape, h, o) {
    const t = B.length ? B[B.length - 1].time : 0; return similar([...B, ...shape.map((v, j) => { const c = Math.exp(4 + v * 0.05); return { time: t + j + 1, open: c, high: c, low: c, close: c }; })], B.length, B.length + shape.length - 1, h, o);
  }
  // no close twin: the nearest moves anyway, marked as loose. They are shown as pictures to look at, never counted
  function nearest(similar, B, shape, h, floor = 0.88) {
    const r = twin(similar, B, shape, h, { floor }); if (r.error || r.n) return r; const q = twin(similar, B, shape, h, { floor: 0.3, max: 6 }); return q.error || !q.n ? r : { ...q, loose: true };
  }
  const SHAPES = [['dt', 'Double top', [0, .9, .45, 1, .35]], ['db', 'Double bottom', [1, .1, .55, 0, .65]], ['v', 'V turn', [1, .5, 0, .5, 1]], ['pop', 'Flat, then up', [.1, .2, .05, .18, .1, 1]], ['drop', 'Climb, then drop', [0, .35, .7, 1, .1]]];

  // ---- two futures ----
  // which came first within h candles of the close of e: stop S or target T, both in price. The stop is read first when one candle holds both
  function first(B, e, S, T, h) { const d = T > S ? 1 : -1; for (let j = e + 1; j <= e + h; j++) { const b = B[j]; if (d > 0 ? b.low <= S : b.high >= S) return -1; if (d > 0 ? b.high >= T : b.low <= T) return 1; } return 0; }
  const qt = (a, q) => { const s = [...a].sort((x, y) => x - y), k = (s.length - 1) * q, i = Math.floor(k); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (k - i); };
  // s, t = stop and target as signed distances from the entry in usual candles (a buy has s < 0 < t). R = what similar() found on the same candles
  function futures(B, R, s, t, h) {
    if (!(s * t < 0)) return { error: 'The stop and the target must stand on opposite sides of the price.' }; const A = atrs(B), rr = Math.abs(t / s), one = (e) => first(B, e, B[e].close + s * A[e], B[e].close + t * A[e], h);
    const tally = (L) => { const w = L.filter((v) => v > 0).length, l = L.filter((v) => v < 0).length, n = L.length; return { n, target: n ? w / n : null, stop: n ? l / n : null, neither: n ? (n - w - l) / n : null }; };
    const all = []; for (let e = 14; e + h < B.length; e++) if (A[e] > 0) all.push(one(e)); const near = tally(R.hits.map((q) => one(q.end))), any = tally(all);
    const band = R.path.length >= 5 ? Array.from({ length: h + 1 }, (_, j) => { const v = R.path.map((p) => p[j]); return [.1, .25, .5, .75, .9].map((q) => qt(v, q)); }) : null;
    const z = near.n && any.target > 0 && any.target < 1 ? (near.target - any.target) / Math.sqrt(any.target * (1 - any.target) / near.n) : null; return { rr, need: 1 / (1 + rr), near, any, band, z, h };
  }
  function futureWord(f) {
    if (f.near.n < 20) return ['warn', f.near.n ? `Only ${f.near.n} moments like this one` : 'No moment like this one', 'Fewer than 20 is too few to say anything. Look at "Any moment" instead.'];
    if (f.z == null || Math.abs(f.z) < 2) return ['neutral', 'No different from any other moment', 'After moments like this one the target came first about as often as after any candle here. The shape adds nothing.'];
    return f.z > 0 ? ['good', 'The target came first more often than usual', 'It passes the usual test of luck once. Try enough stops and targets and one will pass by chance.'] : ['bad', 'The target came first less often than usual', 'Moments like this one did worse with this stop and target than any candle here.'];
  }
  const pure = { atrs, stepOf, ran, traps, trapWord, shapeOf, twin, nearest, SHAPES, first, futures, futureWord };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  // ==================== on the page ====================
  let H = null, TRAP = false; const READ = new Map();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), pc = (v) => (v == null ? '–' : Math.round(v * 100) + '%'), num = (n) => n.toLocaleString('en-GB');
  const sg = (v, d = 1) => { const x = Math.abs(v).toFixed(d); return (+x ? (v > 0 ? '+' : '−') : '') + x; }, cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const cell = (c) => H.S.cells[c.i], dec = (c) => H.C.BY[cell(c).k].dec, px = (c, v) => H.C.fmtPx(v, dec(c)), closedOf = (c) => { const B = H.shown(c), sec = H.tfOf(c).sec; return c.replay ? B : B.filter((b) => b.time + sec <= Date.now() / 1000); };
  const when = (c, t) => { const d = new Date((t + H.tzOf(c)) * 1000), s = d.toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }); return H.tfOf(c).sec < 86400 ? s + ' ' + d.toISOString().slice(11, 16) : s; };
  const btn = (g, v, on, l) => `<button type="button" data-${g}="${v}" aria-pressed="${on}">${l}</button>`;
  const idOf = (c) => cell(c).k + '|' + cell(c).tf + (c.replay ? 'r' : '') + (c.past ? 'p' : ''), same = (c, id, P, k) => H.act() === c && idOf(c) === id && !P.hidden && P.classList.contains(k);

  // ---- traps on the chart ----
  const NAME = { eq: (d) => (d > 0 ? 'Equal highs' : 'Equal lows'), day: (d) => (d > 0 ? 'High of the day before' : 'Low of the day before'), round: () => 'Round number' }, SHORT = { eq: (d) => (d > 0 ? 'Equal highs' : 'Equal lows'), day: (d) => (d > 0 ? 'Day high' : 'Day low'), round: () => 'Round' };
  function read(c) { const B = closedOf(c), k = idOf(c) + B.length + '|' + (B.length ? B[B.length - 1].time : 0), was = READ.get(c.i); if (was && was.k === k) return was; if (B.length < 60) return null; const x = { k, B, ...traps(B, { sec: H.tfOf(c).sec, all: !!H.C && H.C.CRYPTO.has(cell(c).k) }) }; READ.set(c.i, x); return x; }
  function layer(c) {
    if (c.lens) return c.lens; const d = document.createElement('div'); d.className = 'cp-x cp-ln'; d.innerHTML = '<svg aria-hidden="true"></svg><div role="group" aria-label="Where stops may rest"></div><button type="button" class="fx" hidden></button>'; c.host.after(d);
    d.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.className === 'fx') { c.fut = null; H.repaint(); H.act() === c && c.host.focus && c.host.focus(); } else trapCard(c, b.dataset.k, +b.dataset.d, b); }; c.lens = d; return d;
  }
  function paint(c) {
    if (!H) return; const on = c.i < H.S.n && !H.view, f = c.fut && c.fut.id === idOf(c) ? c.fut : (c.fut = null); if (!c.lens && !(on && (TRAP || f))) return;
    const d = layer(c), ts = c.chart.timeScale(), W = Math.max(0, c.host.clientWidth - c.chart.priceScale('right').width()), PH = H.paneH(c), r = ts.getVisibleLogicalRange(), [svg, box, chip] = d.children; d.style.width = W + 'px'; svg.setAttribute('width', W); svg.setAttribute('height', Math.max(0, PH));
    const Y = (p) => c.series.priceToCoordinate(p), X = (i) => ts.logicalToCoordinate(i), T = on && TRAP && r ? read(c) : null, L = []; let s = '';
    if (T) {   // in a narrow chart no label goes under the readout at the top, where it could not be pressed (25 Dec 2026)
      for (const e of T.ev) { if (e.back == null || e.i < r.from || e.i > r.to) continue; const x = X(e.i), y = Y(e.p); if (x == null || y == null || y < 0 || y > PH) continue; const g = e.back >= 0; s += `<circle class="${g ? 'bk' : 'go'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`; }
      const Q = T.rest.map((q) => ({ ...q, y: Y(q.p) })).filter((q) => q.y != null && q.y > (W < 700 ? Math.max(10, (c.mBot || 0) + 12) : 10) && q.y < PH - 10).sort((a, b) => Math.abs(T.B[T.B.length - 1].close - a.p) - Math.abs(T.B[T.B.length - 1].close - b.p));
      for (const q of Q) { if (L.length >= 8) break; if (L.some((v) => Math.abs(v.y - q.y) < 22)) continue; L.push(q); const x = Math.max(0, X(Math.max(q.from, Math.ceil(r.from))) || 0); s += `<line class="rs" x1="${x.toFixed(1)}" x2="${Math.max(x, W - (W < 420 ? 136 : 100) - 8).toFixed(1)}" y1="${q.y.toFixed(1)}" y2="${q.y.toFixed(1)}"/>`; }
    }
    if (on && f && r) {
      const pt = (j, v) => { const x = X(f.at + j), y = Y(f.p0 + v * f.atr); return x == null || y == null ? null : x.toFixed(1) + ',' + y.toFixed(1); }, lane = (a, b) => [...f.band.map((q, j) => pt(j, q[a])), ...f.band.map((q, j) => pt(j, q[b])).reverse()].filter(Boolean).join(' '), x0 = X(f.at), x1 = X(f.at + f.h);
      if (x0 != null && x1 != null) { if (f.band) s += `<polygon class="b1" points="${lane(0, 4)}"/><polygon class="b2" points="${lane(1, 3)}"/><polyline class="md" points="${f.band.map((q, j) => pt(j, q[2])).filter(Boolean).join(' ')}"/>`;
        for (const [k, p] of [['sl', f.stop], ['tg', f.target]]) { const y = Y(p); if (y != null) s += `<line class="${k}" x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="${k}"${W < 420 ? ' text-anchor="end"' : ''} x="${(W < 420 ? x0 - 6 : x0 + 6).toFixed(1)}" y="${((k === 'sl') === (f.target > f.stop) ? y + 15 : y - 6).toFixed(1)}">${k === 'sl' ? 'Stop' : 'Target'} ${pc(k === 'sl' ? f.near.stop : f.near.target)}</text>`; } } }
    if (svg.dataset.k !== s) { svg.dataset.k = s; svg.innerHTML = s; }
    while (box.children.length > L.length) box.lastChild.remove(); while (box.children.length < L.length) { const b = document.createElement('button'); b.type = 'button'; box.append(b); }
    L.forEach((q, i) => { const b = box.children[i], t = SHORT[q.k](q.d); b.dataset.k = q.k; b.dataset.d = q.d; if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-label', `${NAME[q.k](q.d)} at ${px(c, q.p)}: how often is it a trap?`); b.style.transform = `translate(${Math.max(4, W - b.offsetWidth - (W < 420 ? 136 : 100))}px,${(q.y - 10).toFixed(1)}px)`; });
    const t = on && f ? 'Close two futures' : ''; chip.hidden = !t; if (chip.textContent !== t) chip.textContent = t; if (t) chip.style.top = Math.max(48, PH - 74) + 'px';
  }
  function trapCard(c, k, d, b) {
    const X = READ.get(c.i); if (!X) return; const x = X.kinds[k], [tone, head, why] = trapWord(x, X.any), P = H.openPop(`<h3>${NAME[k](d)}</h3><div class="cx-v ${{ few: 'warn', flat: 'neutral' }[tone] || tone}"><b>${head}</b><span>${why}</span></div>
      <table><thead><tr><th>Price ran through it</th><th>Times</th><th>Came back</th></tr></thead><tbody>${[['eq', 'Equal highs or lows'], ['day', 'High or low of the day before'], ['round', 'A round number']].filter(([q]) => q !== 'day' || H.tfOf(c).sec < 86400).map(([q, l]) => `<tr${q === k ? ' class="me"' : ''}><th scope="row">${l}</th><td>${num(X.kinds[q].n)}</td><td>${pc(X.kinds[q].share)}</td></tr>`).join('')}<tr><th scope="row">Any new 20-candle high or low</th><td>${num(X.any.n)}</td><td>${pc(X.any.share)}</td></tr></tbody></table>
      <p class="cx-w">Many traders put their stops just beyond places like this. Nobody can see the stops themselves, so this is where they probably are.</p><p class="cx-f">Came back = closed on the first side again within ${BACK} candles. On the chart: a full dot came back, an open dot kept going. ${esc(H.C.labelOf(cell(c).k))}, ${esc(H.tfOf(c).l)}, ${num(X.B.length)} candles; days change at midnight UTC. History, not advice.</p>${c.noOld || c.replay || c.past || X.B.length >= 5000 ? '' : '<button type="button" class="go" data-more>Use more history</button>'}`, b, 'cx-pop cx-ln');
    P.setAttribute('aria-label', 'Trap spotter'); H.placePop(); const id = idOf(c); P.onclick = async (e) => { const q = e.target.closest('[data-more]'); if (!q) return; q.disabled = true; q.textContent = 'Reading older candles…'; await H.loadHistory(c, 5000); if (!same(c, id, P, 'cx-ln')) return; read(c); trapCard(c, k, d, b.isConnected ? b : null); };
  }
  function traps1(on) { TRAP = !!on; if (H) H.repaint(); }

  // ---- the twin ----
  function openTwin(anchor) {
    const c = H.act(), id = idOf(c); let len = 40, h = 20, pts = null, sel = '', res = null, B0 = null, busy = false, seq = 0;
    const P = H.openPop(`<h3>Chart twin</h3><p class="cx-w">Draw a move from left to right. ${esc(H.C.labelOf(cell(c).k))}, ${esc(H.tfOf(c).l)}, is searched for real moves that look like it.</p><svg class="pad" viewBox="0 0 300 130" role="img" aria-label="Draw a shape here, or choose one below"><text x="150" y="69" text-anchor="middle">Draw here</text><polyline points=""/></svg><div data-b></div>`, anchor, 'cx-pop cx-sm cx-tw'); P.setAttribute('aria-label', 'Chart twin');
    const pad = P.querySelector('.pad'), body = P.querySelector('[data-b]'), show = () => { pad.lastChild.setAttribute('points', (pts || []).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')); pad.firstChild.style.display = pts ? 'none' : ''; };
    const draw = () => H.keepFocus(() => { const r = res, V = !r || r.error ? null : r.loose ? ['warn', 'No close twin', 'These are the nearest moves, but not very alike. Look at them as examples; they are not counted.'] : root.CPP.verdict(r); body.innerHTML = `<div class="cx-s" role="group" aria-label="Or a known shape">${SHAPES.map(([k, l]) => btn('s', k, sel === k, l)).join('')}</div><h4>How long is the move</h4><div class="cx-s" role="group" aria-label="How long is the move">${[20, 40, 80].map((n) => btn('l', n, len === n, n + ' candles')).join('')}</div><h4>Look ahead</h4><div class="cx-s" role="group" aria-label="Look ahead">${[10, 20, 50].map((n) => btn('h', n, h === n, n + ' candles')).join('')}</div><button type="button" class="go" data-go${busy || !pts ? ' disabled' : ''}>${busy ? 'Looking through the history…' : pts ? 'Find its twins' : 'Draw a move first'}</button>
      ${r && r.error ? `<p role="status">${esc(r.error)}</p>` : ''}${V ? `<div class="cx-v ${V[0]}" role="status"><b>${esc(V[1])}</b><span>${esc(V[2])}</span></div>${r.n ? `${r.loose ? '' : `<div class="cx-k"><div><span>Found</span><b>${r.n}</b></div><div><span>Then rose</span><b>${pc(r.up)}</b></div><div><span>Any move</span><b>${pc(r.base.up)}</b></div><div><span>Average</span><b class="${cls(r.mean)}">${sg(r.mean)}</b></div></div>`}<h4>${r.loose ? 'The nearest moves' : 'The closest twins'}</h4><div class="cx-l">${r.hits.slice(0, 6).map((q, i) => `<button type="button" data-i="${i}"><b>${when(c, B0[q.i].time)}</b><span>${Math.round(q.r * 100)}% alike, then <i class="${cls(q.out)}">${sg(q.out)}</i></span></button>`).join('')}</div>` : ''}<p class="cx-f">${num(r.searched)} moves searched, ${when(c, B0[0].time)} onwards. Results are in usual candles after ${r.h} candles, before costs. History, not advice.</p>` : ''}`; });
    async function go() { const my = ++seq, sh = shapeOf(pts, len); if (!sh) { res = { error: 'That line is too short or too flat. Draw a longer one.' }; draw(); return; } busy = true; res = null; draw(); if (!c.replay && !c.past) await H.loadHistory(c, 6000); await new Promise((ok) => setTimeout(ok, 20)); if (my !== seq || !same(c, id, P, 'cx-tw')) return; B0 = closedOf(c); res = nearest(root.CPP.similar, B0, sh, h); busy = false; draw(); H.placePop(); }
    const clear = () => { seq++; busy = false; res = null; }, at = (e) => { const b = pad.getBoundingClientRect(); return [Math.max(2, Math.min(298, 300 * (e.clientX - b.left) / b.width)), Math.max(4, Math.min(126, 130 * (e.clientY - b.top) / b.height))]; }; let on = null;
    pad.onpointerdown = (e) => { if (on != null) return; e.preventDefault(); on = e.pointerId; pad.setPointerCapture(on); clear(); sel = ''; pts = [at(e)]; show(); }; pad.onpointermove = (e) => { if (e.pointerId !== on) return; for (const q of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) { const p = at(q); if (p[0] > pts[pts.length - 1][0] + 0.5) pts.push(p); } show(); };
    pad.onpointerup = pad.onpointercancel = (e) => { if (e.pointerId !== on) return; on = null; if (pts.length < 4 || pts[pts.length - 1][0] - pts[0][0] < 40) { pts = null; show(); draw(); H.note('Draw a longer line, from left to right.'); return; } go(); };
    draw(); H.placePop();
    P.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.s) { clear(); sel = D.s; const v = SHAPES.find((x) => x[0] === D.s)[2]; pts = v.map((y, i) => [10 + 280 * i / (v.length - 1), 118 - 106 * y]); show(); go(); } else if (D.l) { clear(); len = +D.l; draw(); } else if (D.h) { clear(); h = +D.h; draw(); } else if (D.go != null) go();
      else if (D.i) { const q = res.hits[+D.i], t = B0[q.i].time; H.closePop(); const B = H.shown(c), i = B.findIndex((x) => x.time === t); if (i < 0) return; c.chart.timeScale().setVisibleLogicalRange({ from: i - res.L, to: i + 2 * res.L + res.h }); H.note((res.loose ? 'This move starts ' : 'The twin starts ') + when(c, t) + '.'); } };
  }

  // ---- two futures ----
  function openFutures(anchor) {
    const c = H.act(), id = idOf(c), B1 = closedOf(c); if (B1.length < 120) { H.closePop(); H.note('Two futures needs at least 120 candles. Try a lower timeframe.'); return; }
    let side = 1, h = 20, res = null, busy = false, seq = 0, err = ''; const a1 = atrs(B1), p0 = B1[B1.length - 1].close, at = a1[a1.length - 1]; let stop = '', target = ''; const fill = () => { stop = (p0 - side * 1.5 * at).toFixed(dec(c)); target = (p0 + side * 3 * at).toFixed(dec(c)); }; fill();
    const P = H.openPop('', anchor, 'cx-pop cx-sm cx-fu'); P.setAttribute('aria-label', 'Two futures');
    const draw = () => H.keepFocus(() => { const r = res, V = r ? futureWord(r) : null, bar = (l, x) => `<div class="fb"><span>${l}<small>${num(x.n)} times</small></span><div role="img" aria-label="${l}: target first ${pc(x.target)}, stop first ${pc(x.stop)}, neither ${pc(x.neither)}"><i class="t" style="flex:${x.target}">${x.target >= .12 ? pc(x.target) : ''}</i><i class="n" style="flex:${x.neither}">${x.neither >= .12 ? pc(x.neither) : ''}</i><i class="s" style="flex:${x.stop}">${x.stop >= .12 ? pc(x.stop) : ''}</i></div></div>`;
      P.innerHTML = `<h3>Two futures</h3><p class="cx-w">Before you enter: which came first, your stop or your target, after moments like this one? From ${px(c, p0)} on ${esc(H.C.labelOf(cell(c).k))}, ${esc(H.tfOf(c).l)}.</p><div class="cx-s" role="group" aria-label="Side">${btn('d', 1, side === 1, 'Buy')}${btn('d', -1, side === -1, 'Sell')}</div>
      <div class="fi"><label>Stop<input type="text" inputmode="decimal" data-f="stop" value="${esc(stop)}" autocomplete="off" maxlength="14"></label><label>Target<input type="text" inputmode="decimal" data-f="target" value="${esc(target)}" autocomplete="off" maxlength="14"></label></div><h4>Look ahead</h4><div class="cx-s" role="group" aria-label="Look ahead">${[10, 20, 50].map((n) => btn('h', n, h === n, n + ' candles')).join('')}</div>
      <button type="button" class="go" data-go${busy ? ' disabled' : ''}>${busy ? 'Looking through the history…' : 'Show both futures'}</button>${err ? `<p role="alert">${esc(err)}</p>` : ''}${V ? `<div class="cx-v ${V[0]}" role="status"><b>${V[1]}</b><span>${V[2]}</span></div>${r.near.n ? bar('Like now', r.near) : ''}${bar('Any moment', r.any)}<p class="fk"><i class="t"></i>Target first<i class="n"></i>Neither<i class="s"></i>Stop first</p><p>Your target is ${r.rr.toFixed(1)} times your risk, so it must come first ${pc(r.need)} of the time to break even, before the spread.</p>${r.band ? '<button type="button" class="go" data-see>See it on the chart</button>' : ''}<p class="cx-f">Like now = the last 40 candles had the same shape. Stop and target are scaled to how much price moved at the time. A candle that holds both counts as the stop. History, not advice.</p>` : ''}`; });
    async function go() {
      const s = root.msNum(stop, p0), t = root.msNum(target, p0), d = side; err = ''; res = null; c.fut = null; H.repaint();
      if (!Number.isFinite(s) || !Number.isFinite(t)) err = 'Type a price for the stop and for the target.'; else if ((p0 - s) * d <= 0) err = `The stop of a ${d > 0 ? 'buy' : 'sell'} stands ${d > 0 ? 'below' : 'above'} ${px(c, p0)}.`; else if ((t - p0) * d <= 0) err = `The target of a ${d > 0 ? 'buy' : 'sell'} stands ${d > 0 ? 'above' : 'below'} ${px(c, p0)}.`; if (err) { draw(); return; }
      const my = ++seq; busy = true; draw(); const t0 = B1[B1.length - 1].time; if (!c.replay && !c.past) await H.loadHistory(c, 6000); await new Promise((ok) => setTimeout(ok, 20)); if (my !== seq || !same(c, id, P, 'cx-fu')) return; busy = false; const all = closedOf(c), z = all.findIndex((b) => b.time === t0), B = all.slice(0, z + 1);
      if (B.length < 40 + h + 100) { err = 'There are too few earlier candles here. Look less far ahead, or choose a lower timeframe.'; draw(); return; } const R = root.CPP.similar(B, B.length - 40, B.length - 1, h, { max: 100, floor: 0.85 }); if (R.error) { err = R.error; draw(); return; }
      res = futures(B, R, (s - p0) / at, (t - p0) / at, h); if (res.band) c.fut = { id, at: 0, t0, h, p0, atr: at, stop: s, target: t, band: res.band, near: res.near }; place(); draw(); H.placePop(); }
    const place = () => { const f = c.fut; if (!f) return; f.at = H.shown(c).findIndex((b) => b.time === f.t0); c.chart.timeScale().setVisibleLogicalRange({ from: f.at - Math.max(60, f.h * 2), to: f.at + f.h + 4 }); H.repaint(); };
    draw(); H.placePop(); P.oninput = (e) => { const k = e.target.dataset.f; if (!k) return; if (k === 'stop') stop = e.target.value; else target = e.target.value; }; P.onkeydown = (e) => { if (e.key === 'Enter' && e.target.dataset.f) { e.preventDefault(); go(); } };
    P.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.see != null) { H.closePop(); place(); return; } if (D.go != null) { go(); return; } if (!D.d && !D.h) return; seq++; busy = false; res = null; err = ''; c.fut = null; if (D.d) { side = +D.d; fill(); } else h = +D.h; H.repaint(); draw(); };
  }
  // the first candle of the drawing moves when older ones are read in front of it
  const paint1 = (c) => { if (c.fut && H) { const B = H.shown(c), f = c.fut; if (!B[f.at] || B[f.at].time !== f.t0) { const i = B.findIndex((b) => b.time === f.t0); if (i < 0) c.fut = null; else f.at = i; } } paint(c); };
  root.CPLens = { mount(h) { H = h; }, paint: paint1, openTwin, openFutures, traps: traps1, _pure: pure };
})(typeof window !== 'undefined' ? window : globalThis);
