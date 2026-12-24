/* Charts Pro's strategy tester: risk numbers, a stress test and a repaint check (22 Dec 2026, owner: "Use what you can from there to improve our charts
   pro", a link to an open-source trading platform; the ideas are its fill models and its risk statistics, the code is written here). Pure functions and
   the words that show them; it reads the tester's own result (assets/cp-strategy.js) and never changes it. */
(function (root, make) { if (typeof module !== 'undefined' && module.exports) module.exports = make(require('./cp-strategy.js')); else root.CPRobust = make(root.CPSTRAT); })(typeof window !== 'undefined' ? window : this, function (ST0) {
  'use strict';
  const fin = Number.isFinite, sum = (L) => L.reduce((a, b) => a + b, 0), mean = (L) => (L.length ? sum(L) / L.length : null);
  const rnd = (z) => () => { z = (z + 0x6D2B79F5) >>> 0; let t = Math.imul(z ^ (z >>> 15), z | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rs = (T) => (T || []).map((t) => t.R).filter(fin);
  // in R, from the closed trades in their order. Tail numbers need 20 trades, the shape 30: fewer and they are one bad trade in disguise.
  function risk(R) {
    const n = R.length; if (n < 5) return null; const m = mean(R), S = R.slice().sort((a, b) => a - b), sd = Math.sqrt(sum(R.map((x) => (x - m) ** 2)) / (n - 1)), dn = Math.sqrt(sum(R.map((x) => Math.min(0, x) ** 2)) / n);
    let e = 0, pk = 0, dd = 0, q = 0, run = 0, under = 0; for (const x of R) { e += x; if (e >= pk) { pk = e; run = 0; } else under = Math.max(under, ++run); const f = pk - e; dd = Math.max(dd, f); q += f * f; }
    const k = Math.max(1, Math.ceil(n * 0.05)), w = R.filter((x) => x > 0), l = R.filter((x) => x <= 0), b = w.length && l.length && sum(l) < 0 ? mean(w) / -mean(l) : null, p = w.length / n, at = (z) => S[Math.min(n - 1, Math.max(0, Math.floor(z * n)))];
    return { n, mean: m, sharpe: sd > 0 ? m / sd : null, sortino: dn > 0 ? m / dn : null, calmar: dd > 0 ? e / dd : null, ulcer: Math.sqrt(q / n), under, var5: n >= 20 ? at(0.05) : null, tail5: n >= 20 ? mean(S.slice(0, k)) : null, tailRatio: n >= 20 && at(0.05) < 0 ? at(0.95) / -at(0.05) : null, skew: n >= 30 && sd > 0 ? sum(R.map((x) => ((x - m) / sd) ** 3)) / n : null, kelly: b ? p - (1 - p) / b : null };
  }
  const brief = (R) => ({ n: R.length, mean: mean(R), total: sum(R) });
  // the same rule under worse conditions than the test assumed. `sigs`: the signals of an indicator's test; a script's own trades can only be re-costed.
  function stress(B, last, ST) {
    ST = ST || ST0; const base = rs(last.trades), rows = [], add = (label, R, why) => rows.push({ label, why, ...brief(R) }); if (base.length < 10) return { error: 'At least 10 closed trades are needed for a stress test. Test over more candles, or on a faster timeframe.' };
    const cost = last.trades.filter((t) => fin(t.R)).map((t) => (fin(t.costR) ? t.costR : fin(t.gross) ? t.gross - t.R : 0)); add('As tested', base, '');
    if (cost.some((c) => c > 0)) { add('Costs twice as high', base.map((r, i) => r - cost[i]), 'spreads widen at news and at the rollover'); add('Costs three times as high', base.map((r, i) => r - 2 * cost[i]), 'a poor broker, or a fast market'); }
    else add('A cost of 0.1 R a trade', base.map((r) => r - 0.1), 'this test charged no cost');
    const s = last.spec, own = !last.scriptFirst && !last.script && s && (s.rule !== 'signals' || last.sigs) && !s.targetMode && !last.quoteMode;
    if (own) {
      const sg = s.rule === 'signals' ? last.sigs : ST.RULES[s.rule].sig(B, s.p), one = (x, g) => { const r = ST.run(B, x, g); return r.error ? null : rs(r.trades); };
      const late = one({ ...s, rule: 'signals' }, [0].concat(sg.slice(0, -1))); if (late) add('Every entry one candle late', late, 'you were slow, or the alert was');
      const d = 0.05, thru = ST.run(B, { ...s, targetR: Math.min(20, s.targetR + d) }, s.rule === 'signals' ? sg : undefined); if (!thru.error) add('A target only touched does not fill', thru.trades.filter((t) => fin(t.R)).map((t) => (t.why === 'target' && t.exit === t.target ? t.R - d * (t.partial ? 1 - s.partialPct / 100 : 1) : t.R)), 'price must go a little past your limit order');
    }
    const k = Math.max(1, Math.round(base.length * 0.05)), S = base.slice().sort((a, b) => b - a); add(k === 1 ? 'Without its best trade' : 'Without its best ' + k + ' trades', S.slice(k), 'does it live from a few lucky ones?');
    const r = rnd(20261222), tot = []; for (let q = 0; q < 500; q++) { let t = 0; for (const x of base) if (r() >= 0.2) t += x; tot.push(t); } tot.sort((a, b) => a - b); rows.push({ label: 'One trade in five missed', why: 'the bad case: one time in twenty it is this or worse', n: Math.round(base.length * 0.8), total: tot[25], mean: tot[25] / Math.round(base.length * 0.8) });
    const test = rows.slice(1); return { rows, good: test.filter((x) => x.mean > 0).length, of: test.length, base: rows[0].mean };
  }
  // Does a signal exist at the moment it is dated? The rule is run again on candles cut off right at the signal; one that is not there yet was drawn later,
  // with candles nobody had. again(B2) -> signals of -1 / 0 / 1 for B2.
  function repaint(B, sigs, again, max) {
    const at = []; for (let i = B.length - 2; i >= 60 && at.length < (max || 10); i--) if (sigs[i]) at.push(i); if (!at.length) return { checked: 0 };
    const bad = []; for (const i of at) { const g = again(B.slice(0, i + 1)); if (!g || g[i] !== sigs[i]) bad.push(i); } return { checked: at.length, bad: bad.length, at: bad };
  }
  // the same for a script that places its own trades: those closed on the first part must be the same when the rest is not there
  function repaintTrades(B, trades, again) {
    const cut = Math.floor(B.length * 0.7), id = (t) => [t.i, t.dir, t.j].join(), old = trades.filter((t) => t.j < cut - 1), now = new Set(again(B.slice(0, cut)).map(id)); if (!old.length) return { checked: 0 };
    const bad = old.filter((t) => !now.has(id(t))); return { checked: old.length, bad: bad.length, at: bad.map((t) => t.i), trades: true };
  }
  const sg = (v, d = 2) => (fin(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) : '–'), fx = (v, d = 2) => (fin(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(d) : '–');
  function riskRows(T) { const x = risk(rs(T)); if (!x) return ''; const row = (n, a, b) => `<tr><th scope="row">${n}</th><td>${a}</td><td>${b}</td></tr>`;
    return row('Worst 1 trade in 20', x.tail5 == null ? '–' : sg(x.tail5) + ' R', x.tail5 == null ? 'needs 20 trades' : 'the average of the worst 5%') + row('Sortino per trade', fx(x.sortino), 'like Sharpe, counting only the losses') + row('Profit against worst fall', fx(x.calmar), 'above 2 is comfortable') + row('Ulcer index', fx(x.ulcer) + ' R', 'how deep and how long the falls were') + row('Longest time under a peak', x.under + ' trades', '') + (x.kelly != null ? row('Kelly fraction', x.kelly > 0 ? fx(x.kelly * 100, 1) + '%' : 'do not bet', x.kelly > 0 ? 'a ceiling if the past repeats, never a target' : 'the average trade loses') : ''); }
  function view(x) {
    if (!x) return ''; if (x.error) return `<p class="warn">${x.error}</p>`; const p = x.repaint, r = x.rows.map((q) => `<tr><th scope="row">${q.label}${q.why ? `<small>${q.why}</small>` : ''}</th><td>${q.n}</td><td class="${q.mean > 0 ? 'up' : 'dn'}">${sg(q.mean)}</td><td class="${q.total > 0 ? 'up' : 'dn'}">${sg(q.total, 1)}</td></tr>`).join('');
    const say = x.base <= 0 ? 'It loses money before any stress, so there is nothing to protect.' : x.good === x.of ? 'It stays above zero in every case. That makes it sturdy on these candles, not proven on new ones.' : x.good >= x.of / 2 ? 'It breaks in some cases: read which, and ask how likely they are for you.' : 'It breaks in most cases. The profit is thinner than real trading.';
    const rp = !p ? '' : p.error ? `<p class="meta">Repaint check: ${p.error}</p>` : !p.checked ? '<p class="meta">Repaint check: no signal to check.</p>' : p.bad ? `<p class="warn">Repaint check: ${p.bad} of ${p.checked} ${p.trades ? 'trades' : 'signals'} did not exist yet at the time they are dated. The rule uses later candles, so this test is not real.</p>` : `<p class="meta">Repaint check passed: ${p.trades ? 'the ' + p.checked + ' trades of the earlier part are the same without the later candles' : 'the last ' + p.checked + ' signals were already there on their own candle'}.</p>`;
    return `<details class="sec" open data-stress-view><summary>Stress test<small>${x.good} of ${x.of} cases still make money</small></summary><table class="st nb"><thead><tr><th>If this happens</th><th>Trades</th><th>Avg R</th><th>Total R</th></tr></thead><tbody>${r}</tbody></table><p class="${x.base > 0 && x.good === x.of ? 'meta' : 'warn'}">${say}</p>${rp}</details>`;
  }
  return { risk, stress, repaint, repaintTrades, riskRows, view };
});
