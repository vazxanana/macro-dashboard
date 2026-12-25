// Alerts of a script on Charts Pro (24 Dec 2026, owner: "Keep improving Pine"). A script says what it can tell with alertcondition(), alert() and, for a
// strategy, its orders; the member switches on the ones they want for one market and timeframe. This file only decides what is new: the page
// (assets/charts-pro.js) runs the script, keeps the choices and says the message. Nothing is ordered here.
// A condition and an order are read on a finished candle; alert() follows the script's own frequency. An event older than the last two candles is history.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.CPSA = make(); }(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX = 40, ANY = 'alert()', ORD = 'orders', num = (v) => typeof v === 'number' && Number.isFinite(v);
  // what a script can tell: [{ w: the choice, label }]
  function choices(a) {
    if (!a) return []; const out = [], seen = new Set();
    for (const d of a.defs || []) { const w = 'c:' + (d.title || d.message || 'Condition').slice(0, 80); if (!seen.has(w)) { seen.add(w); out.push({ w, label: w.slice(2) }); } }
    if (a.any) out.push({ w: ANY, label: 'Its own alert() messages' }); if (a.orders) out.push({ w: ORD, label: 'Its orders (entries and exits)' });
    return out;
  }
  // {{close}}, {{ticker}}, {{plot_0}}, {{plot("RSI")}} … in an alertcondition message, filled with the candle it is about
  function fill(text, b, i, a, ctx) {
    const iso = (t) => new Date(t * 1000).toISOString().replace('.000', ''), v = (p) => (p && num(p.v[i]) ? String(+p.v[i].toFixed(8)) : 'NaN');
    return String(text).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (all, k) => {
      let m; if (/^(open|high|low|close|volume)$/.test(k)) return b && num(b[k]) ? String(b[k]) : 'NaN';
      if ((m = /^plot_(\d+)$/.exec(k))) return v((a.plots || [])[+m[1]]); if ((m = /^plot\(\s*(["'])(.*)\1\s*\)$/.exec(k))) return v((a.plots || []).find((p) => p.title === m[2]));
      if (k === 'ticker') return ctx.ticker || ''; if (k === 'exchange') return ctx.exchange || ''; if (k === 'interval') return ctx.interval || ''; if (k === 'time') return b ? iso(b.time) : ''; if (k === 'timenow') return iso(Math.floor(ctx.now)); return all; });
  }
  // every event of the last two candles that the choice `w` covers: [{ key, text, t }]. `sec`: a candle's length, `ctx.now` in seconds
  function events(w, a, B, sec, ctx) {
    const n = B.length, out = [], place = {}; if (!a || n < 2) return out; const from = B[n - 2].time, done = (b) => b.time + sec <= ctx.now, at = (t) => (B[n - 1].time === t ? n - 1 : B[n - 2].time === t ? n - 2 : -1);
    if (w === ORD) {
      const say = (key, i, px, text) => { if (i < 0 || !num(px)) return; const b = B[i]; if (!done(b) && px === b.close) return; out.push({ key, t: b.time, text }); }, S = a.orders || {}, side = (d) => (d > 0 ? 'Buy' : 'Sell'), p = (x) => String(+x.toFixed(8));
      for (const x of [...(S.trades || []), ...((S.terminal && S.terminal.openTrades) || [])]) { say(`o|${x.t0}|${x.ticket ?? x.id}|in`, at(x.t0), x.entry, `${side(x.dir)} at ${p(x.entry)}${x.id ? ` (${String(x.id).slice(0, 40)})` : ''}`);
        if (num(x.t1) && x.why !== 'end') say(`o|${x.t1}|${x.ticket ?? x.id}|out`, at(x.t1), x.exit, `Closed the ${x.dir > 0 ? 'buy' : 'sell'} at ${p(x.exit)}`); }
      return out;
    }
    for (const e of a.events || []) { const t = Math.round(e.time / 1000); if (t < from) continue; const i = at(t); if (i < 0) continue; const cond = e.frequency === 'condition';
      if (w === ANY ? cond : !cond || 'c:' + (e.title || e.message || 'Condition').slice(0, 80) !== w) continue;
      if ((cond || e.frequency === 'alert.freq_once_per_bar_close') && !done(B[i])) continue;
      // the same alert() call may speak several times in one candle (freq_all): each has its own place
      const site = `${t}|${e.site ?? ''}|${e.title}`, c = place[site] = (place[site] || 0) + 1;
      out.push({ key: `${site}|${c}`, t, text: (cond ? fill(e.message || e.title, B[i], i, a, ctx) : e.message).slice(0, 400) }); }
    return out;
  }
  // the ones not said yet. `seen` is a list of keys (kept by the page, newest last); a choice just switched on starts from now
  function fresh(list, seen) { const had = new Set(seen || []), add = list.filter((e) => !had.has(e.key)); return { add, seen: [...(seen || []), ...add.map((e) => e.key)].slice(-60) }; }
  const idOf = (x) => [x.s, x.k, x.tf, x.w].join('|');
  function clean(raw) { const out = [], had = new Set(); for (const x of Array.isArray(raw) ? raw : []) { if (!x || out.length >= MAX || [x.s, x.k, x.tf, x.w].some((v) => typeof v !== 'string' || !v || v.length > 90)) continue; const q = { s: x.s, k: x.k, tf: x.tf, w: x.w }, id = idOf(q); if (!had.has(id)) { had.add(id); out.push(q); } } return out; }
  // what a run of a script can tell (r = the engine's answer); null when it has nothing to say. The chart and the site's timer (api/_script-alerts.js) both read it here
  function of(r, code) { const any = /\balert\s*\(/.test(String(code).replace(/\/\/.*$/gm, '')) || (r.historicalAlerts || []).some((e) => e.frequency !== 'condition'); return any || r.alertDefs || r.strategy ? { defs: r.alertDefs || [], any, events: r.historicalAlerts || [], orders: r.strategy || null, plots: r.plots } : null; }
  // a short mark of what the site was given, so a changed script or setting is sent again
  const mark = (v) => { let a = 5381, b = 52711; for (const c of JSON.stringify(v)) { const x = c.charCodeAt(0); a = (a * 33 ^ x) >>> 0; b = (b * 31 + x) >>> 0; } return a.toString(36) + b.toString(36); };
  return { mark, of, choices, events, fresh, fill, clean, idOf, ANY, ORD, MAX };
}));
