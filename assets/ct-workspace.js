/* Pure diagnostics. The replay cursor is exclusive, including for drawing history. */
(function (root) {
  function tests(bars, end, from, low, high, since, until) {
    const hits = [];
    for (let i = Math.max(0, from - 1); i < Math.min(end, bars.length); i++) {
      const bar = bars[i];
      if (bar.time < since || bar.time > until) continue;
      if (bar.high < low || bar.low > high || i < from) continue;
      const prev = bars[i - 1];
      if (prev && prev.time >= since && prev.high >= low && prev.low <= high) continue;
      hits.push([i, prev && prev.close > high ? high : low]);
    }
    return hits;
  }
  function review(trades, cost) {
    const closed = trades.filter(t => !t.partial && Number.isFinite(t.net) && Number.isFinite(t.closedAt))
      .sort((a,b) => a.closedAt - b.closedAt);
    const n = closed.length, values = closed.map(t => t.net - cost);
    const sum = a => a.reduce((s,x) => s+x,0);
    const total = sum(values), mid = Math.floor(n/2);
    const best = values.filter(v => v > 0).sort((a,b) => b-a).slice(0,3);
    const losses = closed.filter((t,i) => values[i] < 0 && t.mfe >= 1).length;
    return { n, total, first:sum(values.slice(0,mid)), last:sum(values.slice(mid)),
      trimmed:total-sum(best), removed:best.length, losses };
  }
  const api = {tests,review};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CTWorkspace = api;
})(globalThis);
