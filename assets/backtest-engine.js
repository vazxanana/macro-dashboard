// Backtest lab engine (owner, 8 Nov 2026: "build a manual backtesting like TradeZella … and he can simulate prop-firm
// challenges: FTMO, FundingPips, Topstep, Lucid"). Pure functions over bars, orders and positions; no DOM, no network.
// Used by backtest.html in the browser and by tests/backtest.test.mjs in Node (module.exports). Paper only.
(function (root) {
  'use strict';
  const r2 = (v, d = 2) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);

  // ---- prop-firm presets: editable in the page; rules change, the page says so. Amounts are fractions of the start balance.
  //   dd: 'static' (max loss from the start balance) | 'eod' (trailing on end-of-day balance highs, locks at the start balance)
  //   | 'intraday' (trailing on equity highs). dayStartUtc: hour (UTC) the firm's trading day starts (FX firms midnight CE(S)T ≈ 23
  //   UTC in winter; futures firms 17:00 CT = 22/23 UTC). consistency: best day's profit may be at most this share of the total.
  const FIRMS = [
    { id: 'ftmo2', name: 'FTMO · 2-step', size: 100000, phases: [{ name: 'Challenge', target: 0.10 }, { name: 'Verification', target: 0.05 }], dailyLoss: 0.05, maxLoss: 0.10, dd: 'static', minDays: 4, maxDays: 0, consistency: 0, dayStartUtc: 23, note: 'Daily loss 5% and max loss 10% of the start balance; at least 4 trading days per phase; no time limit. Check ftmo.com for the current rules.' },
    { id: 'fp2', name: 'FundingPips · 2-step', size: 100000, phases: [{ name: 'Student', target: 0.08 }, { name: 'Practitioner', target: 0.05 }], dailyLoss: 0.05, maxLoss: 0.10, dd: 'static', minDays: 3, maxDays: 0, consistency: 0, dayStartUtc: 0, note: 'Targets 8% then 5%; daily loss 5%, max loss 10% static; 3 minimum trading days. Check fundingpips.com.' },
    { id: 'ts50', name: 'Topstep · 50K Combine', size: 50000, phases: [{ name: 'Combine', target: 0.06 }], dailyLoss: 0, maxLoss: 0.04, dd: 'eod', minDays: 2, maxDays: 0, consistency: 0.5, dayStartUtc: 22, note: 'Profit target $3,000; maximum loss limit $2,000 trailing on end-of-day balance, stops trailing at the start balance; 2 minimum days; no day may be more than 50% of the profit. Check topstep.com.' },
    { id: 'ts100', name: 'Topstep · 100K Combine', size: 100000, phases: [{ name: 'Combine', target: 0.06 }], dailyLoss: 0, maxLoss: 0.03, dd: 'eod', minDays: 2, maxDays: 0, consistency: 0.5, dayStartUtc: 22, note: 'Target $6,000; MLL $3,000 trailing EOD; 50% consistency. Check topstep.com.' },
    { id: 'lucid50', name: 'Lucid · 50K', size: 50000, phases: [{ name: 'Evaluation', target: 0.06 }], dailyLoss: 0, maxLoss: 0.04, dd: 'eod', minDays: 1, maxDays: 0, consistency: 0.4, dayStartUtc: 22, note: 'Target $3,000; $2,000 trailing drawdown on end-of-day balance; consistency rule on the best day. Check lucidtrading.com.' },
    { id: 'custom', name: 'Custom rules', size: 100000, phases: [{ name: 'Phase 1', target: 0.10 }], dailyLoss: 0.05, maxLoss: 0.10, dd: 'static', minDays: 0, maxDays: 0, consistency: 0, dayStartUtc: 0, note: 'Your own rules.' },
  ];

  // ---- account and positions --------------------------------------------------------------------------------------
  // acct: { balance, start, commission (per trade, $), spread (price units, paid on entry), slFirst (worst case when SL and TP both inside one bar) }
  function newAccount(start, o = {}) { return { start, balance: start, commission: o.commission || 0, spread: o.spread || 0, slFirst: o.slFirst !== false, nextId: 1, positions: [], orders: [], closed: [] }; }
  // units from a risk amount and the stop distance (quote currency = account currency assumed; the page says so for JPY / non-USD quotes)
  // `spread`: the fill is that much worse than the entry asked for, so the loss at the stop is the distance and the spread (23 Dec 2026)
  const units = (risk, entry, stop, spread = 0) => { const d = Math.abs(entry - stop); return d > 0 ? risk / (d + (spread > 0 ? spread : 0)) : 0; };
  const pnl = (p, px) => (px - p.entry) * p.units * (p.side === 'buy' ? 1 : -1);
  // Optional replay friction. The last finished range sets the quote for the next fill.
  function executionCost(a){
    const f=a.execution;
    return f ? a.spread + f.base*(f.variable?Math.max(1,Math.min(3,f.ratio||1)):1)+f.slip : a.spread;
  }
  function place(a, o, t) {
    // o: { side, type: 'market'|'limit'|'stop', price?, stop, target, units, note }, t = current bar time; market fills at o.price (the close)
    if (!o.stop || !(o.units > 0)) throw new Error('a stop and a size are required: never a trade without a stop');
    const dir = o.side === 'buy' ? 1 : -1;
    if ((o.stop - (o.price)) * dir >= 0) throw new Error('the stop must be on the losing side of the entry');
    if (o.target != null && (o.target - o.price) * dir <= 0) throw new Error('the target must be on the winning side of the entry');
    const rec = { id: a.nextId++, side: o.side, type: o.type || 'market', price: o.price, stop: o.stop, target: o.target ?? null, units: o.units, placedAt: t, note: o.note || '', tags: o.tags || [] };
    const cost=executionCost(a);
    if(a.execution){
      rec.budget=o.units*(Math.abs(o.price-o.stop)+cost);
      rec.wait=a.execution.delay;
      if(rec.type==='market'&&!rec.wait&&rec.target!=null&&(rec.target-o.price)*dir<=cost)
        throw Error('Execution cost reaches the target. Increase the distance.');
    }
    if (rec.type === 'market'&&!rec.wait) return fill(a, rec, o.price + dir * cost, t);
    a.orders.push(rec); return rec;
  }
  function fill(a, rec, px, t) {
    const p = { ...rec, entry: px, openedAt: t, mfe: 0, mae: 0, r0: Math.abs(px - rec.stop), units0: rec.units };
    a.positions.push(p); a.orders = a.orders.filter((o) => o.id !== rec.id); return p;
  }
  function cancel(a, id) { a.orders = a.orders.filter((o) => o.id !== id); }
  // share of the original size a record carries: commission and R are split by it, so partial closes add up to one trade
  const share = (p, u) => (p.units0 > 0 ? u / p.units0 : 1);
  const moveR = (p, px) => (p.r0 ? (px - p.entry) * (p.side === 'buy' ? 1 : -1) / p.r0 : null);
  function close(a, p, px, t, reason) {
    const w = share(p, p.units), gross = pnl(p, px), net = gross - a.commission * w, mr = moveR(p, px);
    a.balance = r2(a.balance + net);
    const c = { ...p, exit: px, closedAt: t, reason, gross: r2(gross), net: r2(net), R: mr == null ? null : r2(mr * w, 2), Rmove: mr == null ? null : r2(mr, 2), holdBars: p.holdBars || 0 };
    a.closed.push(c); a.positions = a.positions.filter((x) => x.id !== p.id); return c;
  }
  // close part of a position: the closed part becomes its own journal record (same entry and id). Its R is the price move
  // in R (Rmove) times its share of the original size, so the records of one trade sum to the trade's R; same for commission.
  function closePartial(a, p, px, t, fraction, reason = 'partial') {
    const f = Math.min(0.999, Math.max(0.001, fraction || 0.5)), part = { ...p, units: p.units * f, id: p.id, partial: true }, w = share(p, part.units), mr = moveR(p, px);
    const gross = pnl(part, px), net = gross - a.commission * w; a.balance = r2(a.balance + net);
    const c = { ...part, exit: px, closedAt: t, reason, gross: r2(gross), net: r2(net), R: mr == null ? null : r2(mr * w, 2), Rmove: mr == null ? null : r2(mr, 2), holdBars: p.holdBars || 0, note: `${p.note || ''} (${Math.round(f * 100)}% closed)`.trim() };
    a.closed.push(c); p.units = p.units * (1 - f); p.scaled = (p.scaled || 0) + f; return c;
  }
  // trailing stop: p.trail = price distance; after each bar the stop follows the best price at that distance, never backwards
  function trail(p, b) { if (!(p.trail > 0)) return; const dir = p.side === 'buy' ? 1 : -1, cand = dir === 1 ? b.high - p.trail : b.low + p.trail; if ((cand - p.stop) * dir > 0) p.stop = cand; }
  // one new bar: fill resting orders that the bar's range touches, then stops / targets on open positions (worst case when both)
  function onBar(a, b) {
    // a limit order reached inside the bar: the bar's best price may be older than the fill, so on that bar only its close counts for the
    // target, the best move and the trailing stop (23 Dec 2026: a buy at 4,000 booked a target the bar had passed on its way down)
    const out = [], mid = new Set(), cost=executionCost(a);
    if(a.execution){
      const f=a.execution, range=b.high-b.low;
      a.execution={...f,ratio:f.average>0?range/f.average:1,average:f.average>0?(13*f.average+range)/14:range};
    }
    for (const o of a.orders.slice()) {
      if(o.wait>0 && --o.wait>0)continue;
      const dir = o.side === 'buy' ? 1 : -1, touched = b.low <= o.price && o.price <= b.high;
      const gap = o.type === 'limit' ? (dir === 1 ? b.open <= o.price : b.open >= o.price) : (dir === 1 ? b.open >= o.price : b.open <= o.price);   // opened through it
      if (o.type==='market'||touched||gap) {
        const px=(gap||o.type==='market'?b.open:o.price)+dir*cost;
        if(o.budget>0){
          if((px-o.stop)*dir<=0||o.target!=null&&(o.target-px)*dir<=0){
            cancel(a,o.id);out.push({kind:'cancel',id:o.id});continue;
          }
          o.units=Math.min(o.units,o.budget/Math.abs(px-o.stop));
        }
        if(o.type==='limit'&&!gap)mid.add(o.id);
        out.push({kind:'fill',pos:fill(a,o,px,b.time)});
      }
    }
    for (const p of a.positions.slice()) {
      p.holdBars = (p.holdBars || 0) + 1; const dir = p.side === 'buy' ? 1 : -1, inBar = mid.has(p.id), best = inBar ? b.close : dir === 1 ? b.high : b.low;
      p.mfe = Math.max(p.mfe, (best - p.entry) * dir / p.r0); p.mae = Math.max(p.mae, (p.entry - (dir === 1 ? b.low : b.high)) * dir / p.r0);
      const hitS = dir === 1 ? b.low <= p.stop : b.high >= p.stop, hitT = p.target != null && (best - p.target) * dir >= 0;
      // both inside one bar: if the bar OPENED beyond one of them the order is known; otherwise the worst case (stop) unless slFirst is off
      const gapS = (p.stop - b.open) * dir >= 0, gapT = hitT && !inBar && (b.open - p.target) * dir >= 0;
      if (hitS && hitT && gapT && !gapS) out.push({ kind: 'close', trade: close(a, p, p.target, b.time, 'target') });
      else if (hitS && hitT && !gapS) { const sl = a.slFirst; out.push({ kind: 'close', trade: close(a, p, sl ? p.stop : p.target, b.time, sl ? 'stop (both in one bar)' : 'target (both in one bar)') }); }
      else if (hitS) { const px = dir === 1 ? Math.min(p.stop, b.open) : Math.max(p.stop, b.open); out.push({ kind: 'close', trade: close(a, p, px, b.time, px === p.stop ? 'stop' : 'stop (gap)') }); }
      else if (hitT) out.push({ kind: 'close', trade: close(a, p, p.target, b.time, 'target') });
      else trail(p, inBar ? { high: best, low: best } : b);
    }
    return out;
  }
  // how long a trade was held, in seconds, from its stamps (works for every record ever saved: no new stored field). A stamp
  // is the start of the candle a thing happened in, so the figure is exact to one candle of the timeframe on screen then.
  const holdSec = (t) => (t && t.closedAt > 0 && t.openedAt > 0 ? Math.max(0, t.closedAt - t.openedAt) : 0);
  // a duration in words: "under 1 m", "45 m", "2 h 15 m", "3 d 4 h" (two units at most)
  function durText(sec) { if (sec == null || !Number.isFinite(sec)) return '—'; const m = Math.round(Math.max(0, sec) / 60); if (m < 1) return 'under 1 m'; if (m < 60) return m + ' m';
    if (m < 1440) { const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' m' : ''); } const hh = Math.round(m / 60), d = Math.floor(hh / 24), r = hh % 24; return d + ' d' + (r ? ' ' + r + ' h' : ''); }
  const equity = (a, px) => r2(a.balance + a.positions.reduce((s, p) => s + pnl(p, px), 0));

  // ---- statistics (the journal) -------------------------------------------------------------------------------------
  // one row per trade: partial-close records are merged into their trade (net, gross and R summed, last exit kept)
  function trades(closed) {
    const g = new Map(); let k = 0;
    for (const t of closed || []) { const key = t.id != null ? 'id' + t.id : 'x' + k++; const m = g.get(key);
      if (!m) { g.set(key, { ...t }); continue; }
      g.delete(key); g.set(key, { ...t, net: r2(m.net + t.net), gross: r2((m.gross || 0) + (t.gross || 0)), R: m.R == null || t.R == null ? (t.R ?? m.R) : r2(m.R + t.R), units: t.units0 || (m.units + t.units), partial: !!(m.partial && t.partial), mfe: Math.max(m.mfe || 0, t.mfe || 0), mae: Math.max(m.mae || 0, t.mae || 0), mistakes: t.mistakes && t.mistakes.length ? t.mistakes : m.mistakes, tags: t.tags && t.tags.length ? t.tags : m.tags }); }
    return [...g.values()];
  }
  function stats(closed, start) {
    closed = trades(closed);
    const n = closed.length, wins = closed.filter((t) => t.net > 0), losses = closed.filter((t) => t.net < 0);
    const gw = wins.reduce((s, t) => s + t.net, 0), gl = -losses.reduce((s, t) => s + t.net, 0), net = r2(gw - gl);
    let peak = start, dd = 0, eq = start; const curve = [{ t: closed[0] ? closed[0].openedAt : null, eq: start }];
    for (const t of closed) { eq = r2(eq + t.net); peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq); curve.push({ t: t.closedAt, eq }); }
    let bestStreak = 0, worstStreak = 0, cur = 0; for (const t of closed) { if (t.net > 0) { cur = cur > 0 ? cur + 1 : 1; bestStreak = Math.max(bestStreak, cur); } else if (t.net < 0) { cur = cur < 0 ? cur - 1 : -1; worstStreak = Math.min(worstStreak, cur); } }
    const Rs = closed.map((t) => t.R).filter((x) => x != null), netR = r2(Rs.reduce((s, x) => s + x, 0));
    const by = (f) => { const o = {}; for (const t of closed) { const k = f(t); if (k == null) continue; o[k] = o[k] || { n: 0, net: 0, wins: 0, R: 0 }; o[k].n++; o[k].net = r2(o[k].net + t.net); o[k].R = r2(o[k].R + (t.R || 0)); if (t.net > 0) o[k].wins++; } return o; };
    const hourOf = (t) => new Date(t.openedAt * 1000).getUTCHours(), dayOf = (t) => new Date(t.openedAt * 1000).getUTCDay();
    const sessOf = (t) => { const h = hourOf(t); return h >= 7 && h < 12 ? 'London' : h >= 12 && h < 21 ? 'New York' : 'Asia'; };
    // holdAvg counts bars (kept for sessions and exports that read it); holdAvgSec is the same as time, from each trade's own
    // open and close stamps, so it means the same thing whatever timeframe each bar was replayed on
    const holdAvg = n ? r2(closed.reduce((s, t) => s + (t.holdBars || 0), 0) / n, 1) : null, holdAvgSec = n ? Math.round(closed.reduce((s, t) => s + holdSec(t), 0) / n) : null, rDist = {}; for (const x of Rs) { const k = x <= -1 ? '≤-1R' : x < 0 ? '-1..0' : x < 1 ? '0..1R' : x < 2 ? '1..2R' : x < 3 ? '2..3R' : '≥3R'; rDist[k] = (rDist[k] || 0) + 1; }
    return { n, holdAvg, holdAvgSec, rDist, wins: wins.length, losses: losses.length, winRate: n ? r2(wins.length / n, 3) : null, net, netR, avgR: Rs.length ? r2(netR / Rs.length, 2) : null,
      profitFactor: gl > 0 ? r2(gw / gl) : gw > 0 ? Infinity : null, expectancy: n ? r2(net / n) : null, avgWin: wins.length ? r2(gw / wins.length) : null, avgLoss: losses.length ? r2(gl / losses.length) : null,
      best: n ? Math.max(...closed.map((t) => t.net)) : null, worst: n ? Math.min(...closed.map((t) => t.net)) : null, maxDD: r2(dd), maxDDPct: start ? r2(dd / start * 100, 2) : null, bestStreak, worstStreak: -worstStreak,
      avgMfe: n ? r2(closed.reduce((s, t) => s + (t.mfe || 0), 0) / n, 2) : null, avgMae: n ? r2(closed.reduce((s, t) => s + (t.mae || 0), 0) / n, 2) : null, curve,
      byWeekday: by(dayOf), byHour: by(hourOf), bySide: by((t) => t.side), byTag: by((t) => (t.tags && t.tags[0]) || null), byExit: by((t) => t.reason), bySession: by(sessOf), byMistake: (() => { const o = {}; for (const t of closed) for (const m of (t.mistakes && t.mistakes.length ? t.mistakes : ['none'])) { o[m] = o[m] || { n: 0, net: 0, wins: 0, R: 0 }; o[m].n++; o[m].net = r2(o[m].net + t.net); o[m].R = r2(o[m].R + (t.R || 0)); if (t.net > 0) o[m].wins++; } return o; })(), returnPct: start ? r2(net / start * 100, 2) : null };
  }
  // calendar: net per UTC day of close
  function byDay(closed, dayStartUtc = 0) { const o = {}; for (const t of closed) { const k = dayKey(t.closedAt, dayStartUtc); o[k] = r2((o[k] || 0) + t.net); } return o; }
  const dayKey = (t, dayStartUtc = 0) => new Date((t - dayStartUtc * 3600) * 1000).toISOString().slice(0, 10);

  // ---- prop-firm challenge -------------------------------------------------------------------------------------------
  // ch: { firm (rules copy), phase (index), start (balance), status 'live'|'passed'|'failed'|'funded', reason, days: {key: {start, high, low, net}}, eodHigh, lock }
  function newChallenge(firm) { return { firm: JSON.parse(JSON.stringify(firm)), phase: 0, start: firm.size, status: 'live', reason: null, days: {}, eodHigh: firm.size, history: [] }; }
  // evaluate after every bar with the account's balance / equity at that bar. Fills ch.days, trips the rules, passes the phase.
  function evaluate(ch, a, px, t, bar) {
    if (ch.status !== 'live') return ch;
    const F = ch.firm, eq = equity(a, px), key = dayKey(t, F.dayStartUtc);
    // worst equity inside the bar (positions open before it, at the bar's adverse extreme): the rules are breached intrabar
    const eqW = bar ? r2(a.balance + a.positions.reduce((s, p) => s + pnl(p, p.openedAt < bar.time ? (p.side === 'buy' ? bar.low : bar.high) : px), 0)) : eq;
    // a new day's reference is the previous day's closing equity (a drop on the day's first bar counts against the new day)
    let d = ch.days[key]; if (!d) { const pk = Object.keys(ch.days), prev = pk.length ? ch.days[pk[pk.length - 1]] : null, s0 = prev ? prev.endEq : eq; d = ch.days[key] = { start: prev ? prev.endBalance : a.balance, startEq: s0, high: eq, low: eq, trades: 0, net: 0 }; }
    const mine = a.closed.slice(ch.phaseStartIdx || 0).filter((x) => dayKey(x.closedAt, F.dayStartUtc) === key);
    // a new day: the end-of-day balance of the previous one moves the trailing threshold (eod), capped at the start balance
    const keys = Object.keys(ch.days); if (keys.length > 1 && keys[keys.length - 1] === key) { const prev = ch.days[keys[keys.length - 2]]; if (prev && !prev.closedOut) { prev.closedOut = true; ch.eodHigh = Math.max(ch.eodHigh, prev.endBalance ?? prev.start); } }
    d.high = Math.max(d.high, eq); d.low = Math.min(d.low, eqW); d.endBalance = a.balance; d.endEq = eq; d.trades = trades(mine).length; d.net = r2(mine.reduce((s, x) => s + x.net, 0));
    if (F.dd === 'intraday') ch.eodHigh = Math.max(ch.eodHigh, eq);
    const fail = (why) => { ch.status = 'failed'; ch.reason = why; ch.failedAt = t; ch.history.push({ t, event: 'failed', why }); return ch; };
    // daily loss: today's loss (closed + floating) against the day's starting equity, as a share of the start balance
    if (F.dailyLoss > 0 && d.startEq - eqW >= F.dailyLoss * ch.start - 1e-9) return fail(`daily loss limit: down ${r2(d.startEq - eqW)} today (limit ${r2(F.dailyLoss * ch.start)})`);
    const floor = F.dd === 'static' ? ch.start * (1 - F.maxLoss) : Math.min(ch.start, ch.eodHigh - F.maxLoss * ch.start) ;
    if (eqW <= floor + 1e-9) return fail(`${F.dd === 'static' ? 'maximum loss' : 'trailing drawdown'}: equity ${eqW} at or under ${r2(floor)}`);
    if (F.maxDays > 0 && Object.keys(ch.days).length > F.maxDays) return fail(`time limit: more than ${F.maxDays} days`);
    // target: closed balance (floating does not count), on a day's close of a trade; then the minimum days and consistency
    const target = ch.start * (1 + F.phases[ch.phase].target), tradingDays = Object.values(ch.days).filter((x) => x.trades > 0).length;
    ch.progress = { target: r2(target), balance: a.balance, equity: eq, pct: r2((a.balance - ch.start) / (target - ch.start) * 100, 1), floor: r2(floor), dayLoss: r2(d.startEq - eq), dayLimit: F.dailyLoss > 0 ? r2(F.dailyLoss * ch.start) : null, tradingDays, minDays: F.minDays, consistency: consistencyOf(ch, a) };
    if (a.balance >= target - 1e-9) {
      if (tradingDays < F.minDays) { ch.progress.waiting = `target reached: ${F.minDays - tradingDays} more trading day${F.minDays - tradingDays === 1 ? '' : 's'} needed`; return ch; }
      if (F.consistency > 0 && ch.progress.consistency > F.consistency + 1e-9) { ch.progress.waiting = `target reached, but the best day is ${Math.round(ch.progress.consistency * 100)}% of the profit (max ${Math.round(F.consistency * 100)}%): keep trading smaller`; return ch; }
      ch.history.push({ t, event: 'passed', phase: F.phases[ch.phase].name, balance: a.balance });
      if (ch.phase + 1 < F.phases.length) { ch.phase++; ch.days = {}; ch.eodHigh = ch.start; a.balance = ch.start; a.positions = []; a.orders = []; ch.status = 'live'; ch.phaseStartIdx = a.closed.length; }
      else { ch.status = 'funded'; ch.fundedAt = t; }
    }
    return ch;
  }
  function consistencyOf(ch, a) { const days = Object.values(ch.days).map((d) => d.net).filter((x) => x > 0), tot = Object.values(ch.days).reduce((s, d) => s + d.net, 0); return tot > 0 && days.length ? r2(Math.max(...days) / tot, 3) : 0; }

  // ---- Monte Carlo: how often would these results pass a firm's rules? ----------------------------------------------------
  // Resamples the trader's own R multiples (with replacement) into many sequences and plays each against the rules:
  // risk = fraction of the START balance risked per trade (fixed, as most firms are sized), target / maxLoss / dailyLoss as
  // fractions of the start, dd 'static' or trailing on closed-balance highs (capped at the start, like an EOD trail),
  // perDay = trades per trading day (for the daily loss rule and the minimum days), minDays, maxTrades = give-up length.
  // Returns pass / fail / unfinished shares, why it failed, median trades and days to pass, drawdown percentiles.
  function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function monteCarlo(Rs, o = {}) {
    const R = (Rs || []).filter((x) => Number.isFinite(x)); if (R.length < 5) return null;
    const n = o.n || 2000, risk = o.risk ?? 0.01, target = o.target ?? 0.10, maxLoss = o.maxLoss ?? 0.10, dailyLoss = o.dailyLoss || 0, perDay = Math.max(1, Math.round(o.perDay || 2)),
      minDays = o.minDays || 0, maxTrades = o.maxTrades || 400, trailDD = o.dd === 'eod' || o.dd === 'intraday', rand = rng(o.seed || 7);
    let pass = 0, fail = 0, open = 0, why = { daily: 0, max: 0 }; const tradesToPass = [], daysToPass = [], dds = [];
    // o.fan = K: also keep each run's balance after trades 1..K (held flat once it passed or failed) for a fan chart. Recording
    // only: the draws, the rules and every other number are the same with or without it.
    const K = Math.max(0, Math.min(maxTrades, Math.round(o.fan || 0))), FP = K ? new Float64Array(K * n) : null, FD = K ? new Uint32Array(K) : null;
    for (let k = 0; k < n; k++) {
      let bal = 1, peak = 1, worst = 0, day = 0, dayStart = 1, done = false, at = 0;
      for (let i = 0; i < maxTrades; i++) {
        if (i % perDay === 0) { day++; dayStart = bal; }
        bal += risk * R[Math.floor(rand() * R.length)];
        worst = Math.max(worst, peak - bal);
        if (FP && i < K) FP[i * n + k] = bal; at = i + 1;
        if (dailyLoss > 0 && dayStart - bal >= dailyLoss - 1e-12) { fail++; why.daily++; done = true; break; }
        const floor = trailDD ? Math.min(1, peak - maxLoss) : 1 - maxLoss;
        if (bal <= floor + 1e-12) { fail++; why.max++; done = true; break; }
        peak = Math.max(peak, bal);
        if (bal >= 1 + target - 1e-12 && day >= minDays) { pass++; tradesToPass.push(i + 1); daysToPass.push(day); done = true; break; }
      }
      if (!done) open++;
      dds.push(worst);
      if (FP) { for (let i = at; i < K; i++) FP[i * n + k] = bal; if (done) for (let i = at - 1; i < K; i++) FD[i]++; } // at = trades played
    }
    const q = (a, p) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
    const avgR = R.reduce((x, y) => x + y, 0) / R.length;
    return { n, trades: R.length, avgR: r2(avgR, 3), pass: r2(pass / n, 3), fail: r2(fail / n, 3), unfinished: r2(open / n, 3), failDaily: r2(why.daily / n, 3), failMax: r2(why.max / n, 3),
      medianTrades: q(tradesToPass, 0.5), medianDays: q(daysToPass, 0.5), dd50: r2((q(dds, 0.5) || 0) * 100, 2), dd95: r2((q(dds, 0.95) || 0) * 100, 2), ...(FP ? { fan: fanOf(FP, FD, K, n) } : {}) };
  }
  // fan percentiles per step, in % of the start balance; done[i] = share of runs already passed or failed after trade i + 1
  function fanOf(FP, FD, K, n) { const P = [5, 25, 50, 75, 95], f = { steps: K, p: {}, done: [] }; P.forEach((p) => { f.p[p] = []; });
    for (let i = 0; i < K; i++) { const col = FP.subarray(i * n, i * n + n).slice().sort(); P.forEach((p) => { f.p[p].push(r2((col[Math.min(n - 1, Math.floor(p / 100 * n))] - 1) * 100, 2)); }); f.done.push(r2(FD[i] / n, 3)); }
    return f; }
  // the best risk per trade for a firm: the highest pass rate over a grid of risks (0.25% .. 3%)
  // (curve: the pass / fail share at every risk tried, for a chart; it does not change which risk is best)
  function bestRisk(Rs, o = {}) { let best = null; const curve = []; for (const r of [0.0025, 0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02, 0.025, 0.03]) { const m = monteCarlo(Rs, { ...o, fan: 0, risk: r, n: o.n || 1000 }); if (m) curve.push({ risk: r, pass: m.pass, fail: m.fail, unfinished: m.unfinished }); if (m && (!best || m.pass > best.pass)) best = { risk: r, ...m }; } if (best) best.curve = curve; return best; }

  // ---- changing the replay's timeframe in the middle of a session (11 Nov 2026) -----------------------------------------
  // The replay has ONE moment T (unix seconds): every price before T has been replayed and has gone through the engine,
  // nothing at or after T has. A timeframe is only a way of drawing that: its candles that ended by T are closed; the one
  // that contains T (started before it, ends after it) is still FORMING and is built from finer candles that ended by T;
  // the finer candles from T to its end (`rest`) are what the engine still has to process, once, when the user steps.
  // So a switch never touches the account, and no price is processed twice or skipped. Candles are UTC-aligned (the candle
  // proxy asks OANDA for UTC alignment), so a candle of `sec` seconds covers [time, time + sec).
  const TF_SECS = [15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 86400];
  const countLE = (bars, t) => { let lo = 0, hi = bars.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time <= t) lo = m + 1; else hi = m; } return lo; };   // bars that start at or before t
  // the replay moment: the end of the last fully replayed bar, or the moment a forming candle was built up to
  // `at` = a moment held across a switch (tfHold): it wins over the bar-derived one until the next step
  function tfMoment(bars, idx, sec, part, at) { if (part) return part.T; if (at > 0) return at; const b = bars[idx - 1]; return b ? b.time + sec : (bars[0] ? bars[0].time : 0); }
  // A switch seats T with no forming candle when nothing traded between T and the edge of a candle: the finer candles of the
  // candle that contains T all ended by T (a Friday 21:00 UTC close inside the 20:00 4h candle, or the day candle), or none
  // ended by it. The bars then put the moment at that candle's edge (Sat 00:00), which is not where the replay is: no price
  // lies between the two, but the rule is that a switch never moves the moment. tfHold keeps T (null when the bars already
  // give T). Only a switch or a resume sets it; the next step clears it, and the moment follows the bars again from there.
  function tfHold(bars, idx, sec, part, T) { if (part || !(T > 0)) return null; const d = tfMoment(bars, idx, sec, null); if (d === T) return null;
    if (d < T && bars[idx] && bars[idx].time < T) throw new Error('a candle lies between the bars and the held moment');   // never hold past a price
    return T; }
  // where the moment T sits on a series: how many bars ended by T, and the index of the bar that contains T (-1 when none)
  function tfPlan(bars, sec, T) { const closed = countLE(bars, T - sec), nb = bars[closed]; return { closed, straddle: nb && nb.time < T ? closed : -1 }; }
  // the coarsest timeframe that tiles both halves of the candle [start, start + sec) cut at T (0 = none: T is on its edge)
  function tfFineSec(sec, start, T, secs = TF_SECS) { let g = 0; for (const s of secs) if (s < sec && sec % s === 0 && (T - start) % s === 0 && start % s === 0 && s > g) g = s; return g; }
  // the fetch window of a timeframe for a session that started at startAt and ends at `to` (300 candles of context, as the
  // session form loads them); `ok` is false when it would be more than `max` candles ("load fewer days")
  function tfWindow(startAt, to, sec, max) { const from = startAt - 300 * sec, n = Math.ceil((to - from) / sec); return { from, to, n, ok: n <= max }; }
  // the forming candle: `fine` = candles of g seconds covering the candle bars[i]; formed from those that ended by T only
  function tfPart(full, i, sec, T, fine, g) { const s = full.time, e = s + sec, formed = [], rest = [];
    for (const b of fine || []) { if (b.time < s || b.time >= e) continue; if (b.time + g <= T) formed.push(b); else if (b.time >= T) rest.push(b); else throw new Error('a finer candle crosses the replay moment'); }
    if (!formed.length) return { idx: i, part: null };        // nothing traded in it before T: the whole candle is still ahead
    if (!rest.length) return { idx: i + 1, part: null };      // nothing traded in it from T on: it is complete
    let h = -Infinity, l = Infinity, v = 0; for (const b of formed) { if (b.high > h) h = b.high; if (b.low < l) l = b.low; v += b.volume || 0; }
    const bar = { time: s, open: formed[0].open, high: h, low: l, close: formed[formed.length - 1].close, volume: v, forming: true };
    return { idx: i + 1, part: { i, T, sec, g, formed: bar, full: { ...full }, rest: rest.map((b) => ({ ...b })) } }; }
  // seat the moment T on a series: { idx, part }. `fine` (candles of g seconds) is needed only when a bar contains T.
  function tfEnter(bars, sec, T, fine, g) { const p = tfPlan(bars, sec, T); if (p.straddle < 0) return { idx: p.closed, part: null };
    if (!fine || !(g > 0)) throw new Error('the forming candle needs finer candles'); return tfPart(bars[p.straddle], p.straddle, sec, T, fine, g); }
  // the forming candle sits in the series in place of the full one while it forms; the full one comes back when it completes
  function tfSeat(bars, part) { if (part) bars[part.i] = part.formed; return bars; }
  function tfUnseat(bars, part) { if (part && bars[part.i] && bars[part.i].time === part.full.time) bars[part.i] = part.full; return bars; }
  // what the engine processes on one step: the rest of the forming candle (its finer candles, in order), else the next bar
  function tfNext(bars, idx, part) { return part ? part.rest : (idx < bars.length ? [bars[idx]] : []); }
  // one step of the replay over those bars: orders and positions, then the challenge, then a breach closes everything at that
  // bar's close (the same order the page has always used per bar). Events of a breach close carry `breach: true`.
  function advance(a, ch, bars) { const out = [];
    for (const b of bars) { const ev = onBar(a, b); if (ch) evaluate(ch, a, b.close, b.time, b);
      if (ch && ch.status === 'failed' && (a.positions.length || a.orders.length)) { for (const q of a.positions.slice()) ev.push({ kind: 'close', trade: close(a, q, b.close, b.time, 'challenge breach'), breach: true }); a.orders = []; }
      for (const e of ev) { e.bar = b; out.push(e); } }
    return out; }
  // the stamp of something done now (an order placed, a manual close): the start of the last candle replayed. While a candle
  // forms that is the last FINER candle that went into it, not the forming candle's own start (a day candle starts at 00:00:
  // a trade taken at 14:35 inside it must not be journalled at midnight).
  function tfStamp(bars, idx, part) { if (part) return part.T - part.g; const b = bars[idx - 1]; return b ? b.time : 0; }
  // part of the rest of a forming candle has been replayed (its first k finer candles went through the engine): the candle
  // as it stands now, the moment moved to the end of the k-th. null when the whole rest is done (the candle is complete).
  function tfProgress(part, k) { if (!part) return null; k = Math.max(0, Math.min(part.rest.length, Math.floor(k) || 0)); if (k >= part.rest.length) return null; if (!k) return part;
    const f = { ...part.formed }; for (let i = 0; i < k; i++) { const b = part.rest[i]; if (b.high > f.high) f.high = b.high; if (b.low < f.low) f.low = b.low; f.close = b.close; f.volume = (f.volume || 0) + (b.volume || 0); }
    return { ...part, T: part.rest[k - 1].time + part.g, formed: f, rest: part.rest.slice(k) }; }
  // the name a session is shown under: a name the page made by itself ("XAU 15m from 2026-10-27") follows the timeframe the
  // session is on now; a name the user typed is never touched. The stored name is not changed.
  function sessionName(name, sym, tf) { const m = /^(\S+) (\d+[mhdw]) from (\d{4}-\d{2}-\d{2})$/.exec(name || ''); return m && tf && sym && m[1] === String(sym).toUpperCase() && m[2] !== tf ? `${m[1]} ${tf} from ${m[3]}` : (name || ''); }
  // dates on screen in words (6 Dec 2026, ChronosTrade's one way to write a date, as on the Macro desk): "6 Nov 2026" and
  // "6 Nov 2026, 18:00" (UTC), never the raw "2026-11-06T18:00". The stored names and times are unchanged; only what is shown.
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function plainDay(t) { if (!(t > 0)) return '\u2014'; const d = new Date(t * 1000); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
  function plainWhen(t) { if (!(t > 0)) return '\u2014'; const d = new Date(t * 1000); return `${plainDay(t)}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; }
  // the toolbar clock's short form: "6 Nov 07:30" (no year: the session bar above names the days; the full time is its tooltip)
  function plainClock(t) { if (!(t > 0)) return '\u2014'; const d = new Date(t * 1000); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; }
  // the name a session is shown under, in words: sessionName's name with its "from 2026-10-27" written "from 27 Oct 2026"
  function sessionLabel(name, sym, tf) { return sessionName(name, sym, tf).replace(/ from (\d{4})-(\d{2})-(\d{2})$/, (x, y, m, d) => (+m >= 1 && +m <= 12 && +d >= 1 && +d <= 31 ? ` from ${+d} ${MON[m - 1]} ${y}` : x)); }
  // a saved session: sessions saved before the timeframe switch carry `idx` only; newer ones carry the moment `mom`
  function tfResume(saved, bars, sec) { if (saved && saved.mom > 0) { const p = tfPlan(bars, sec, saved.mom); return { idx: p.closed, straddle: p.straddle, T: saved.mom }; } const idx = Math.min((saved && saved.idx) || 0, bars.length); return { idx, straddle: -1, T: tfMoment(bars, idx, sec, null) }; }

  // ---- trade coach (17 Nov 2026, owner: "while I backtest he understands what I'm doing") --------------------------------
  // Reads a trade the way a mentor would and says it back in plain words. Display and record only: nothing here places,
  // changes or refuses an order, and nothing moves a stop. Every reading uses candles that CLOSED at or before the moment
  // asked about (time + sec <= T), so a price after the entry can never change the context recorded for it.
  const COACH = { revengeMin: 30, minN: 20, oversize: 1.1, swingK: 3, breakLook: 5 };
  const GRADES = ['A', 'B', 'C'];
  const sessOfHour = (h) => (h >= 7 && h < 12 ? 'London' : h >= 12 && h < 21 ? 'New York' : 'Asia');   // = stats().bySession
  // how many bars ended by T (bars sorted by time; a candle still forming at T is left out)
  function closedBy(bars, sec, T) { let lo = 0, hi = bars.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time + sec <= T) lo = m + 1; else hi = m; } return lo; }
  // complete higher-timeframe candles built from closed lower ones (UTC-aligned buckets that ended by T)
  function bucketBars(bars, bsec, T) { const out = []; let c = null;
    for (const b of bars) { const k = Math.floor(b.time / bsec) * bsec; if (k + bsec > T) break; if (!c || c.time !== k) { c = { time: k, open: b.open, high: b.high, low: b.low, close: b.close }; out.push(c); } else { c.high = Math.max(c.high, b.high); c.low = Math.min(c.low, b.low); c.close = b.close; } }
    return out; }
  // trend: EMA 20 against EMA 50 and the slope of EMA 20 over 5 bars; 'up' / 'down' only when both agree, else 'flat'; null under 55 bars
  function trendOf(bars) { if (!bars || bars.length < 55) return null; const k20 = 2 / 21, k50 = 2 / 51; let e20 = null, e50 = null; const h = [];
    for (const b of bars) { e20 = e20 == null ? b.close : b.close * k20 + e20 * (1 - k20); e50 = e50 == null ? b.close : b.close * k50 + e50 * (1 - k50); h.push(e20); }
    const sl = e20 - h[h.length - 6]; return e20 > e50 && sl > 0 ? 'up' : e20 < e50 && sl < 0 ? 'down' : 'flat'; }
  // ATR as the page draws it: the mean true range of the last n bars
  function atrOf(bars, n = 14) { const b = bars.slice(-n - 1); if (b.length < 2) return null; let s = 0; for (let i = 1; i < b.length; i++) s += Math.max(b[i].high - b[i].low, Math.abs(b[i].high - b[i - 1].close), Math.abs(b[i].low - b[i - 1].close)); return s / (b.length - 1); }
  // a close through the latest swing confirmed before it (K bars each side) inside the last `look` closed bars: 'up' or 'down'
  function swingBreak(bars, K = COACH.swingK, look = COACH.breakLook) { const n = bars.length; let out = null;
    for (let i = Math.max(K * 2 + 1, n - look); i < n; i++) { let sh = null, sl = null;
      for (let j = i - K - 1; j >= K && (sh == null || sl == null); j--) { let isH = true, isL = true; for (let d = 1; d <= K; d++) { if (!(bars[j].high > bars[j - d].high && bars[j].high >= bars[j + d].high)) isH = false; if (!(bars[j].low < bars[j - d].low && bars[j].low <= bars[j + d].low)) isL = false; } if (isH && sh == null) sh = bars[j].high; if (isL && sl == null) sl = bars[j].low; }
      if (sh != null && bars[i].close > sh && bars[i - 1].close <= sh) out = { dir: 'up', ago: n - 1 - i, level: sh };
      if (sl != null && bars[i].close < sl && bars[i - 1].close >= sl) out = { dir: 'down', ago: n - 1 - i, level: sl }; }
    return out; }
  const r2s = (v) => (v == null || !Number.isFinite(v) ? null : r2(v, 2));
  // the context of an entry. bars / sec: the replay's candles and their timeframe; T: the moment (only bars ended by T are read);
  // o: { side, entry, stop, target, at (the entry's stamp: session and day), riskSet, riskPct }; prior: the closed trades before it
  function coachCtx(bars, sec, T, o, prior) { const all = bars || [], n = closedBy(all, sec, T), seen = all.slice(Math.max(0, n - 6000), n), at = o.at || T, dir = o.side === 'buy' ? 1 : -1;
    const ctx = { v: 1, tf: sec, at: T, side: o.side, session: sessOfHour(new Date(at * 1000).getUTCHours()), bars: seen.length };
    const a = atrOf(seen); ctx.atr = a == null ? null : +a.toPrecision(6); const dist = Math.abs(o.entry - o.stop);
    ctx.stopAtr = a ? r2s(dist / a) : null; ctx.rr = o.target != null && dist > 0 ? r2s(Math.abs(o.target - o.entry) / dist) : null;
    const main = trendOf(seen.slice(-400)); let htf = null, htfName = null;
    for (const [bs, nm] of [[14400, 'H4'], [3600, 'H1']]) { if (bs <= sec || bs % sec) continue; const t = trendOf(bucketBars(seen, bs, T).slice(-400)); if (t) { htf = t; htfName = nm; break; } }
    if (!htf && main) { htf = main; htfName = sec >= 86400 ? 'D1' : sec >= 3600 ? 'H' + sec / 3600 : sec / 60 + 'm'; ctx.htfIsMain = true; }
    ctx.trend = { main, htf, htfName }; ctx.htfRel = htf == null ? null : htf === 'flat' ? 'flat' : (htf === 'up') === (dir === 1) ? 'with' : 'against';
    // the previous UTC day that has candles (weekends skipped), from closed candles before the entry's day
    const day = Math.floor(at / 86400); let hi = null, lo = null, pk = null;
    for (let i = seen.length - 1; i >= 0; i--) { const dk = Math.floor(seen[i].time / 86400); if (dk >= day) continue; if (pk == null) pk = dk; if (dk !== pk) break; hi = hi == null ? seen[i].high : Math.max(hi, seen[i].high); lo = lo == null ? seen[i].low : Math.min(lo, seen[i].low); }
    if (hi != null && hi > lo) ctx.pd = { hi, lo, pos: r2s((o.entry - lo) / (hi - lo)), toHiAtr: a ? r2s((hi - o.entry) / a) : null, toLoAtr: a ? r2s((o.entry - lo) / a) : null };
    const br = swingBreak(seen); if (br) ctx.brk = { dir: br.dir, ago: br.ago, rel: (br.dir === 'up') === (dir === 1) ? 'with' : 'against' };
    const done = trades(prior || []).filter((t) => t.closedAt > 0 && t.closedAt <= at).sort((x, y) => x.closedAt - y.closedAt), last = done[done.length - 1];
    if (last) { const res = (t) => (t.net > 0 ? 'win' : t.net < 0 ? 'loss' : 'flat'); let run = 0; for (let i = done.length - 1; i >= 0 && res(done[i]) === res(last); i--) run++; ctx.prev = { res: res(last), run, min: Math.round((at - last.closedAt) / 60) }; }
    ctx.revenge = !!(ctx.prev && ctx.prev.res === 'loss' && ctx.prev.min <= COACH.revengeMin);
    if (o.riskSet != null) ctx.riskSet = o.riskSet; if (o.riskPct != null) ctx.riskPct = r2s(o.riskPct);
    if (o.target != null && Number.isFinite(+o.target)) ctx.tgt0 = +o.target; if (o.grade && GRADES.includes(o.grade)) ctx.grade = o.grade;   // the target it opened with; the trader's own grade (17 Nov 2026)
    const dw = coachDraw(o.draw, T, { ...o, at }, a); if (dw) { ctx.draw = dw; if (o.dec != null) ctx.dec = o.dec; }
    return ctx; }
  // the owner's drawings (Draw menu: 'h' price line { price }, 't' trend line and 'r' box { t1, p1, t2, p2 }) read against an entry.
  // Only drawings that existed at the moment T count: a drawing stamped `at` after T is left out; one without a stamp was drawn
  // earlier (sessions before 17 Nov 2026). A trend line is read in time terms: its value at the entry's time on the straight line
  // through its two [time, price] points (extended both ways), no pixels. Levels = price lines, box edges, trend-line values.
  const AT_LEVEL = 0.5;   // within half an ATR of a drawn level = "at your level"
  function lineAt(d, t) { return d.t2 === d.t1 ? d.p2 : d.p1 + (d.p2 - d.p1) * (t - d.t1) / (d.t2 - d.t1); }
  function coachDraw(draw, T, o, atr) { const list = (draw || []).filter((d) => d && ['h', 'hr', 't', 'r'].includes(d.type) && !(d.at > T)); if (!list.length || !(atr > 0)) return list.length ? { n: list.length } : null;
    const dir = o.side === 'buy' ? 1 : -1, e = o.entry, at = o.at || T, lv = [], items = [];
    for (const d of list) {
      if (d.type === 'h' || d.type === 'hr') { const pr = d.type === 'h' ? d.price : d.p1; lv.push({ kind: 'line', price: pr }); items.push({ kind: 'line', price: pr, dAtr: r2s(Math.abs(e - pr) / atr) }); }
      else if (d.type === 'r') { const hi = Math.max(d.p1, d.p2), lo = Math.min(d.p1, d.p2), inside = e >= lo && e <= hi; lv.push({ kind: 'box edge', price: hi }, { kind: 'box edge', price: lo }); items.push({ kind: 'box', hi, lo, inside, dAtr: inside ? 0 : r2s(Math.min(Math.abs(e - hi), Math.abs(e - lo)) / atr) }); }
      else { const v = lineAt(d, at), side = e > v ? 'above' : e < v ? 'below' : 'on'; lv.push({ kind: 'trend line', price: v }); items.push({ kind: 'trend line', value: r2s(v), side, respects: side === 'on' || (side === 'above') === (dir === 1), dAtr: r2s(Math.abs(e - v) / atr) }); } }
    const near = lv.slice().sort((x, y) => Math.abs(e - x.price) - Math.abs(e - y.price))[0], nearAtr = r2s(Math.abs(e - near.price) / atr), atLevel = nearAtr <= AT_LEVEL;
    const out = { n: list.length, items, near: { kind: near.kind, price: near.price, dAtr: nearAtr, pos: e > near.price ? 'above' : e < near.price ? 'below' : 'at' }, atLevel, inBox: items.some((x) => x.kind === 'box' && x.inside) };
    // the level that protects the trade: the nearest one at the entry or on its losing side; is the stop beyond it?
    const prot = lv.filter((x) => (e - x.price) * dir >= -AT_LEVEL * atr).sort((x, y) => (e - x.price) * dir - (e - y.price) * dir)[0];
    if (prot && o.stop != null) { const b = (prot.price - o.stop) * dir; out.prot = { kind: prot.kind, price: prot.price }; out.stopBehind = b > 0; out.stopBeyondAtr = r2s(b / atr); }
    // the next level ahead in the trade's direction (past the one it entered at); is the target before or at it?
    const next = lv.filter((x) => (x.price - e) * dir > AT_LEVEL * atr).sort((x, y) => (x.price - e) * dir - (y.price - e) * dir)[0];
    if (next) { out.next = { kind: next.kind, price: next.price }; if (o.target != null) out.targetBefore = (o.target - next.price) * dir <= 0; }
    return out; }
  const n1 = (v) => (Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toString();
  // one plain sentence: "Selling in London, against the H1 uptrend, 1.3 ATR stop, 2R target, 0.4 ATR under yesterday's high."
  function coachSentence(c) { if (!c || !c.side) return 'No context recorded for this trade.';
    const p = [`${c.side === 'buy' ? 'Buying' : 'Selling'} in ${c.session}`], tw = { up: 'uptrend', down: 'downtrend' };
    if (c.trend && c.trend.htf) p.push(c.trend.htf === 'flat' ? `with no clear ${c.trend.htfName} trend` : `${c.htfRel} the ${c.trend.htfName} ${tw[c.trend.htf]}`);
    if (c.stopAtr != null) p.push(`${n1(c.stopAtr)} ATR stop`); p.push(c.rr != null ? `${n1(c.rr)}R target` : 'no target');
    if (c.pd && c.pd.toHiAtr != null) { const d = c.pd; p.push(d.toHiAtr < 0 ? `${n1(-d.toHiAtr)} ATR above yesterday's high` : d.toLoAtr < 0 ? `${n1(-d.toLoAtr)} ATR below yesterday's low` : d.toHiAtr <= d.toLoAtr ? `${n1(d.toHiAtr)} ATR under yesterday's high` : `${n1(d.toLoAtr)} ATR over yesterday's low`); }
    if (c.brk) p.push(`${c.brk.ago ? c.brk.ago + ' bar' + (c.brk.ago === 1 ? '' : 's') + ' after' : 'right on'} a break ${c.brk.dir} through the last swing ${c.brk.dir === 'up' ? 'high' : 'low'}`);
    if (c.revenge) p.push(`${c.prev.min} min after a loss`);
    let s = p.join(', '); const dr = drawSay(c); if (dr) s += '; ' + dr;
    if (c.lens && c.lens.edge) s += '; ' + lensSay(c.lens);   // the edge the trader reads the chart with (17 Nov 2026; the lens was removed on 3 Dec 2026, older trades keep theirs)
    return s + '.'; }
  // the lens part (17 Nov 2026, "Coach reads the chart as an edge"): ctx.lens = { edge, name, state, agree, signal } (recorded by the lens removed on 3 Dec 2026)
  function lensSay(l) { const nm = l.name || l.edge;
    return `by ${nm} rules: ${l.agree === 'with' ? (l.signal ? 'with the rule\'s signal' : 'on the rule\'s side') : l.agree === 'against' ? (l.signal ? 'against the rule\'s signal' : 'against the rule\'s side') : 'the rule has no signal'} (${l.state})`; }
  // the drawings part: "selling at your drawn level 4,120.00 (0.1 ATR away), stop 0.4 ATR above it, target before your next line at 4,072.00"
  const fmtP = (v, dec) => (+v).toLocaleString('en-US', { minimumFractionDigits: dec == null ? 2 : dec, maximumFractionDigits: dec == null ? 2 : dec });
  const KW = { line: 'line', 'box edge': 'box edge', 'trend line': 'trend line' };
  function drawSay(c) { const d = c && c.draw; if (!d || !d.near) return ''; const P = (v) => fmtP(v, c.dec), sell = c.side === 'sell', q = [];
    const tl = (d.items || []).find((x) => x.kind === 'trend line');
    if (d.inBox) q.push(`${sell ? 'selling' : 'buying'} inside your drawn box`);
    else if (d.atLevel) q.push(`${sell ? 'selling' : 'buying'} at your drawn ${d.near.kind === 'line' ? 'level' : d.near.kind} ${P(d.near.price)} (${n1(d.near.dAtr)} ATR away)`);
    else q.push(`${n1(d.near.dAtr)} ATR ${d.near.pos === 'below' ? 'below' : d.near.pos === 'above' ? 'above' : 'from'} your nearest drawn ${d.near.kind === 'line' ? 'level' : d.near.kind} ${P(d.near.price)}`);
    if (d.prot && d.stopBehind != null) q.push(d.stopBehind ? `stop ${n1(d.stopBeyondAtr)} ATR ${sell ? 'above' : 'below'} ${d.prot.price === d.near.price ? 'it' : 'your ' + KW[d.prot.kind] + ' ' + P(d.prot.price)}` : `stop in front of your ${KW[d.prot.kind]} ${P(d.prot.price)}`);
    if (d.next && d.targetBefore != null) q.push(d.next.price === d.near.price ? `target ${d.targetBefore ? 'before' : 'past'} it` : `target ${d.targetBefore ? 'before' : 'past'} your next ${KW[d.next.kind]} at ${P(d.next.price)}`);
    if (tl && !(d.atLevel && d.near.kind === 'trend line')) q.push(`${tl.side} your trend line (${P(tl.value)} at entry${tl.respects ? '' : ', against it'})`);
    return q.join(', '); }
  // after a stop is changed by hand: remember whether it ever sat further from the entry than it opened (risk grew), at
  // break-even, or past the entry. Only records; the stop itself is never touched here.
  function coachStop(p) { if (!p || !(p.r0 > 0)) return p; const dir = p.side === 'buy' ? 1 : -1, d = (p.entry - p.stop) * dir;
    if (d > p.r0 * 1.001) p.stopAway = Math.max(p.stopAway || 0, r2((d - p.r0) / p.r0, 2)); if (Math.abs(d) <= p.r0 * 0.05) p.beMoved = true; else if (d < 0) p.stopLocked = true; return p; }
  // what the coach can see on a closed trade: suggestions for the review dialog, never a verdict. all = the session's closed records
  function coachFlags(t, all) { const out = []; if (!t) return out;
    if (t.stopAway > 0) out.push({ k: 'away', text: `Stop moved away from the entry (risk grew by ${Math.round(t.stopAway * 100)}%)`, mistake: 'Moved my stop' });
    if (t.beMoved) out.push({ k: 'be', text: 'Stop moved to break-even' });
    const rm = t.Rmove != null ? t.Rmove : t.R; if (/^manual/.test(t.reason || '') && t.target != null && rm > 0 && rm < 1) out.push({ k: 'early', text: `Closed by hand at ${n1(rm)}R in profit, before 1R and the target`, mistake: 'Exited early' });
    const prev = trades(all || []).filter((x) => x.id !== t.id && x.closedAt > 0 && x.closedAt <= t.openedAt).sort((x, y) => x.closedAt - y.closedAt).pop();
    if (prev && prev.net < 0 && t.openedAt - prev.closedAt <= COACH.revengeMin * 60) out.push({ k: 'revenge', text: `Opened ${Math.round((t.openedAt - prev.closedAt) / 60)} min after a loss: possible revenge trade`, mistake: 'Revenge trade' });
    const set = t.riskSet != null ? t.riskSet : t.ctx && t.ctx.riskSet, act = t.riskPct != null ? t.riskPct : t.ctx && t.ctx.riskPct;
    if (set > 0 && act > set * COACH.oversize) out.push({ k: 'size', text: `Risked ${n1(act)}% with ${n1(set)}% set`, mistake: 'Oversized' });
    const dw = t.ctx && t.ctx.draw; if (dw && dw.near && !dw.inBox && dw.near.dAtr > 1) out.push({ k: 'levels', text: `Entered away from your drawn levels (${n1(dw.near.dAtr)} ATR from the nearest)`, mistake: 'Against my plan' });
    return out; }
  // the owner's own record split by each context feature. Under minN trades a group is "too few to judge"; at minN or more it is
  // "your record, not a tested edge". t = mean R against zero (sd / sqrt n). Trades without context are counted apart (noCtx).
  const COACH_F = [
    ['htf', 'Higher-timeframe trend', (c) => (c.htfRel === 'with' ? 'With the trend' : c.htfRel === 'against' ? 'Against the trend' : c.htfRel === 'flat' ? 'No clear trend' : null)],
    ['session', 'Session', (c) => c.session || null],
    ['range', "Entry in yesterday's range", (c) => { const p = c.pd && c.pd.pos; return p == null ? null : p > 1 ? "Above yesterday's high" : p < 0 ? "Below yesterday's low" : p >= 2 / 3 ? 'Upper third' : p >= 1 / 3 ? 'Middle third' : 'Lower third'; }],
    ['stop', 'Stop size', (c) => (c.stopAtr == null ? null : c.stopAtr < 0.75 ? 'Under 0.75 ATR' : c.stopAtr <= 1.5 ? '0.75 to 1.5 ATR' : 'Over 1.5 ATR')],
    ['prev', 'After the last result', (c) => (c.prev && c.prev.res === 'loss' ? 'Right after a loss' : 'Not after a loss')],
    ['lvl', 'Your levels', (c) => (!c.draw || !c.draw.near ? null : c.draw.atLevel || c.draw.inBox ? 'At a drawn level' : 'Away from your levels')],
    ['lvlstop', 'Stop and your levels', (c) => (!c.draw || c.draw.stopBehind == null ? null : c.draw.stopBehind ? 'Stop behind a drawn level' : 'Stop not behind one')],
    ['grade', 'Your grade', (c) => (c.grade ? 'Grade ' + c.grade : null)],
    ['brk', 'Swing break', (c) => (c.brk ? (c.brk.rel === 'with' ? 'With a fresh break' : 'Against a fresh break') : 'No fresh break')],
    ['lens', 'The edge you read with', (c) => (c.lens && c.lens.edge ? `${c.lens.name || c.lens.edge}: ${c.lens.agree === 'with' ? 'with its side' : c.lens.agree === 'against' ? 'against it' : 'no signal'}` : null)],
  ];
  function grpStats(Rs, wins) { const n = Rs.length, m = n ? Rs.reduce((s, x) => s + x, 0) / n : null, sd = n > 1 ? Math.sqrt(Rs.reduce((s, x) => s + (x - m) * (x - m), 0) / (n - 1)) : null;
    return { n, wins, winRate: n ? r2(wins / n, 3) : null, meanR: m == null ? null : r2(m, 2), m, sd, t: sd > 0 ? r2(m / (sd / Math.sqrt(n)), 2) : null }; }
  function coachSplits(list, o = {}) { const minN = o.minN || COACH.minN, T = trades(list || []).filter((t) => t.R != null), withC = T.filter((t) => t.ctx && t.ctx.side), out = { n: T.length, noCtx: T.length - withC.length, minN, features: [], lead: null, diffs: [] };
    const sR = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + 'R';
    for (const [k, name, f] of COACH_F) { const g = new Map(); for (const t of withC) { const lab = f(t.ctx); if (lab == null) continue; if (!g.has(lab)) g.set(lab, []); g.get(lab).push(t); }
      const groups = [...g.entries()].map(([label, a]) => { const s = grpStats(a.map((t) => t.R), a.filter((t) => t.net > 0).length); return { label, ...s, judge: s.n < minN ? 'too few to judge' : 'your record, not a tested edge', list: a }; });
      out.features.push({ k, name, groups: groups.map((x) => ({ label: x.label, n: x.n, wins: x.wins, winRate: x.winRate, meanR: x.meanR, t: x.t, judge: x.judge })) });
      for (const gr of groups) { const rest = groups.filter((x) => x !== gr).flatMap((x) => x.list); if (gr.n < minN || rest.length < minN) continue; const rs = grpStats(rest.map((t) => t.R), rest.filter((t) => t.net > 0).length), diff = gr.m - rs.m;
        const se = Math.sqrt((gr.sd || 0) ** 2 / gr.n + (rs.sd || 0) ** 2 / rs.n), wt = se > 0 ? r2(diff / se, 2) : null;
        out.diffs.push({ k, name, label: gr.label, n: gr.n, meanR: gr.meanR, restN: rs.n, restMeanR: rs.meanR, diff: r2(diff, 2), t: wt });
        if (!out.lead || Math.abs(diff) > Math.abs(out.lead.diff)) out.lead = { k, name, label: gr.label, n: gr.n, meanR: gr.meanR, restN: rs.n, restMeanR: rs.meanR, diff: r2(diff, 2), t: wt }; } }
    if (out.lead) { const L = out.lead; L.text = `Your largest difference: ${L.label.toLowerCase()} (${L.name.charAt(0).toLowerCase() + L.name.slice(1)}) made ${sR(L.meanR)} a trade (n ${L.n}) against ${sR(L.restMeanR)} for the rest (n ${L.restN})${L.t != null ? `, Welch t ${L.t.toFixed(2)}` : ''}. Your record, not a tested edge.`; }
    return out; }


  // ---- coach for results (17 Nov 2026, owner: "do more critical and useful for productivity and results improvements for the
  // coach"). Pure helpers, display and record only: none of them places, changes or refuses an order or moves a stop.
  // gatherSessions  one record across sessions: every saved session's closed trades (partial closes merged inside their own
  //                 session, never across), each labelled with its market and timeframe; ids become "<session>#<id>" so two
  //                 sessions' trade #1 stay two trades. Read only: the sessions passed in are not changed. o.current = the live
  //                 session (its account replaces the saved copy of the same id).
  function gatherSessions(sessions, o = {}) { const out = [], seen = new Set(), cur = o.current;
    const add = (s) => { const id = s && (s.id || 'now'); if (!s || !s.acct || !Array.isArray(s.acct.closed) || seen.has(id)) return; seen.add(id);
      const label = `${String(s.sym || '').toUpperCase()} ${s.tf || ''}`.trim();
      for (const t of trades(s.acct.closed)) out.push({ ...t, id: `${id}#${t.id}`, tid: t.id, sid: id, sess: { id, sym: s.sym || '', tf: s.tf || '', label } }); };
    if (cur) add(cur);
    for (const s of Object.values(sessions || {})) add(s);
    return { trades: out.sort((a, b) => (a.closedAt || 0) - (b.closedAt || 0)), sessions: seen.size }; }
  // what holding a trade closed by hand would have done: from the candles AFTER its exit only (time > closedAt, each ended by
  // `until`, the replay moment), to the stop and target it OPENED with (stop first when one candle holds both, a gap fills at
  // the open). An exit already at or past the opening stop counts as that stop. Never a candle at or before the exit: the trade's
  // own history is not rewritten. null = nothing to measure (no opening risk, or no candle after the exit yet).
  function exitCf(t, bars, sec, until) { if (!t || !(t.r0 > 0) || !(t.closedAt > 0) || t.exit == null) return null; const dir = t.side === 'buy' ? 1 : -1, s0 = t.entry - dir * t.r0;
    const tg = t.ctx && t.ctx.tgt0 != null ? t.ctx.tgt0 : t.target, R = (px) => r2((px - t.entry) * dir / t.r0, 2);
    if ((t.exit - s0) * dir <= 0) return { R: -1, how: 'stop', n: 0 };
    if (tg != null && (t.exit - tg) * dir >= 0) return { R: R(tg), how: 'target', n: 0 };
    let n = 0, last = null;
    for (const b of bars || []) { if (!(b.time > t.closedAt) || b.time + sec > until) continue; n++; last = b;
      const hitS = dir === 1 ? b.low <= s0 : b.high >= s0, hitT = tg != null && (dir === 1 ? b.high >= tg : b.low <= tg);
      if (hitS) return { R: R(dir === 1 ? Math.min(s0, b.open) : Math.max(s0, b.open)), how: 'stop', n, at: b.time };
      if (hitT) return { R: R(dir === 1 ? Math.max(tg, b.open) : Math.min(tg, b.open)), how: 'target', n, at: b.time }; }
    return last ? { R: R(last.close), how: 'open', n } : null; }
  const isManual = (t) => /^manual/.test((t && t.reason) || '');
  const isEarly = (t) => { const rm = t.Rmove != null ? t.Rmove : t.R; return isManual(t) && t.target != null && rm > 0 && rm < 1; };
  // revenge within one session: opened within COACH.revengeMin of a losing close of the same session
  function revengeOf(T) { const by = new Map(), out = new Set(); for (const t of T) { const k = t.sid || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
    for (const a of by.values()) for (const t of a) { let prev = null; for (const x of a) { if (x === t || !(x.closedAt <= t.openedAt)) continue; if (!prev || x.closedAt > prev.closedAt) prev = x; }
      if ((t.ctx && t.ctx.revenge) || (prev && prev.net < 0 && t.openedAt - prev.closedAt <= COACH.revengeMin * 60)) out.add(t); }
    return out; }
  const sRt = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + 'R';
  // where the R goes: one row per habit, sorted by the R it cost. lost = R given up: the R lost on the habit's trades (their sum
  // when negative); for exits by hand the R that holding to the opening target or stop would have added (candles after the exit
  // only); for "stopped out after +1R" the R a break-even stop at +1R would have kept (from the recorded best price, approximate).
  // barsFor(t) -> { bars, sec, until } for a trade whose candles the page holds, else null. Under minN trades "too few to judge".
  const LEAK_K = [
    ['away', 'Moved the stop away', (t) => t.stopAway > 0],
    ['early', 'Exited early (by hand, under 1R)', isEarly],
    ['manual', 'Closed by hand', isManual],
    ['giveback', 'Stopped out after reaching +1R', (t) => (t.mfe || 0) >= 1 && t.R < 0],
    ['revenge', 'Revenge trades (within 30 min of a loss)', null],
    ['size', 'Oversized (over 1.1x your set risk)', (t) => { const set = t.riskSet != null ? t.riskSet : t.ctx && t.ctx.riskSet, act = t.riskPct != null ? t.riskPct : t.ctx && t.ctx.riskPct; return set > 0 && act > set * COACH.oversize; }],
    ['against', 'Against the higher-timeframe trend', (t) => !!(t.ctx && t.ctx.htfRel === 'against')],
    ['levels', 'Away from your drawn levels', (t) => { const d = t.ctx && t.ctx.draw; return !!(d && d.near && !d.atLevel && !d.inBox); }],
    ['session', 'Outside your best session', null],
  ];
  function coachLeaks(list, barsFor, o = {}) { const minN = o.minN || COACH.minN, T = trades(list || []).filter((t) => t.R != null), rv = revengeOf(T);
    const bs = {}; for (const t of T) if (t.ctx && t.ctx.session) (bs[t.ctx.session] = bs[t.ctx.session] || []).push(t.R);
    const ses = Object.entries(bs).map(([k, a]) => ({ k, n: a.length, m: a.reduce((s, x) => s + x, 0) / a.length })).sort((a, b) => b.m - a.m), sq = ses.filter((x) => x.n >= 4), best = ses.length > 1 && sq.length ? sq[0].k : null;   // the best session needs 4 trades or more
    const cfOf = new Map(); const cf = (t) => { if (!cfOf.has(t)) { const b = barsFor ? barsFor(t) : null; cfOf.set(t, b && b.bars ? exitCf(t, b.bars, b.sec, b.until) : null); } return cfOf.get(t); };
    const rows = [];
    for (const [k, name, f0] of LEAK_K) { const f = k === 'revenge' ? (t) => rv.has(t) : k === 'session' ? (t) => !!(best && t.ctx && t.ctx.session && t.ctx.session !== best) : f0; const a = T.filter(f); if (!a.length) continue;
      const sumR = r2(a.reduce((s, t) => s + t.R, 0), 2), row = { k, name: k === 'session' ? `Outside your best session (${best})` : name, n: a.length, wins: a.filter((t) => t.net > 0).length, sumR, meanR: r2(sumR / a.length, 2), judge: a.length < minN ? 'too few to judge' : 'your record, not a tested edge', lost: Math.max(0, -sumR) };
      if (k === 'early' || k === 'manual') { const m = a.map((t) => [t, cf(t)]).filter((x) => x[1]); const held = r2(m.reduce((s, x) => s + x[1].R, 0), 2), act = r2(m.reduce((s, x) => s + x[0].R, 0), 2);
        row.held = { n: m.length, R: held, actual: act, gain: r2(held - act, 2), open: m.filter((x) => x[1].how === 'open').length, unmeasured: a.length - m.length }; row.lost = m.length ? Math.max(0, row.held.gain) : 0; }
      if (k === 'giveback') { row.be = { gain: r2(-sumR, 2), approx: true }; row.lost = Math.max(0, -sumR); }
      row.lost = r2(row.lost, 2); rows.push(row); }
    rows.sort((a, b) => b.lost - a.lost || a.meanR - b.meanR);
    // break-even at +1R across every trade (recorded best price only) and how much of the best move the winners kept
    const reach = T.filter((t) => (t.mfe || 0) >= 1), gave = reach.filter((t) => t.R < 0), win = T.filter((t) => t.R > 0 && t.mfe > 0);
    const be = { reached: reach.length, lostAfter: gave.length, gain: r2(-gave.reduce((s, t) => s + t.R, 0), 2) };
    const capture = win.length ? { n: win.length, R: r2(win.reduce((s, t) => s + t.R, 0), 2), mfe: r2(win.reduce((s, t) => s + t.mfe, 0), 2), ratio: r2(win.reduce((s, t) => s + t.R, 0) / win.reduce((s, t) => s + t.mfe, 0), 2) } : null;
    const top = rows.find((r) => r.lost > 0); let headline = T.length ? 'No leak measured yet: no habit has cost R so far.' : '';
    // under 3 trades in that habit it is not called a leak yet (6 Dec 2026: one stopped-out trade was "Your biggest leak")
    if (top) { headline = `${top.n < 3 ? 'Too early to name a leak; so far the costliest habit is' : 'Your biggest leak:'} ${top.name.charAt(0).toLowerCase() + top.name.slice(1)}, ${sRt(-top.lost)} over ${top.n} trade${top.n === 1 ? '' : 's'}`;
      if (top.held && top.held.n) headline += `; holding to the opening target or stop would have made ${sRt(top.held.R)} instead of ${sRt(top.held.actual)}${top.held.open ? ` (${top.held.open} still open at the replay moment, marked to the last close)` : ''}`;
      else if (top.be) headline += '; a break-even stop at +1R would have kept that (from the recorded best price)';
      else headline += ` (${sRt(top.meanR)} a trade)`;
      headline += `. ${top.n < minN ? 'Too few trades to judge.' : 'Your record, not a tested edge.'}`; }
    return { n: T.length, minN, best, rows, be, capture, headline, top: top ? top.k : null }; }
  // patterns: a split (coachSplits) with minN or more trades on BOTH sides and a Welch |t| of 2 or more. bad = did worse than
  // the rest. The text carries the numbers; it is the trader's own record, never a tested edge.
  function coachPatterns(list, o = {}) { const sp = coachSplits(list, o), tMin = o.tMin || 2;
    return (sp.diffs || []).filter((d) => d.t != null && Math.abs(d.t) >= tMin && d.n >= sp.minN && d.restN >= sp.minN).map((d) => ({ ...d, bad: d.diff < 0,
      text: `${d.label} (${d.name.charAt(0).toLowerCase() + d.name.slice(1)}): ${sRt(d.meanR)} a trade, n ${d.n}, against ${sRt(d.restMeanR)} for the rest (n ${d.restN}), t ${(d.t < 0 ? '−' : '') + Math.abs(d.t).toFixed(2)}. Your record, not a tested edge.` })).sort((a, b) => Math.abs(b.t) - Math.abs(a.t)); }
  // the negative patterns a new entry's context matches (a warning only: it never refuses or changes an order)
  function patternMatch(pats, ctx) { if (!ctx || !ctx.side) return []; return (pats || []).filter((p) => { if (!p.bad) return false; const f = COACH_F.find((x) => x[0] === p.k); return !!(f && f[2](ctx) === p.label); }); }
  // the session plan (owner-set, per device): max trades a day, max daily loss in R, stop after n losses in a row today, a focus
  // rule, and whether to ask before trading past it / ask a grade on each entry. planNorm keeps only known fields with sane values.
  function planNorm(p) { p = p && typeof p === 'object' ? p : {}; const int = (v, max) => { const x = Math.round(+v); return Number.isFinite(x) && x > 0 ? Math.min(max, x) : 0; };
    const lr = +p.maxLossR; return { maxTrades: int(p.maxTrades, 100), maxLossR: Number.isFinite(lr) && lr > 0 ? Math.min(100, Math.round(lr * 100) / 100) : 0, maxLosses: int(p.maxLosses, 50),
      focus: String(p.focus == null ? '' : p.focus).replace(/\s+/g, ' ').trim().slice(0, 200), nextFocus: String(p.nextFocus == null ? '' : p.nextFocus).replace(/\s+/g, ' ').trim().slice(0, 200), ask: p.ask === true, askGrade: p.askGrade === true }; }
  // where today (the replay's UTC day of `now`) stands against the plan; broken = limits reached: the next trade goes past the plan
  function planCheck(plan, closed, open, now) { const P = planNorm(plan), day = dayKey(now), T = trades(closed || []).filter((t) => t.closedAt > 0).sort((a, b) => a.closedAt - b.closedAt);
    const tod = T.filter((t) => dayKey(t.closedAt) === day), opened = T.filter((t) => dayKey(t.openedAt) === day).length + (open || []).filter((p) => p.openedAt > 0 && dayKey(p.openedAt) === day).length;
    const R = r2(tod.reduce((s, t) => s + (t.R || 0), 0), 2); let streak = 0; for (let i = tod.length - 1; i >= 0 && tod[i].net < 0; i--) streak++;
    const broken = [];
    if (P.maxTrades && opened >= P.maxTrades) broken.push({ k: 'trades', text: `${opened} of ${P.maxTrades} trades taken today: the next one is past your plan` });
    if (P.maxLossR && R <= -P.maxLossR) broken.push({ k: 'loss', text: `Down ${sRt(R)} today: your daily limit is −${P.maxLossR}R` });
    if (P.maxLosses && streak >= P.maxLosses) broken.push({ k: 'streak', text: `${streak} losses in a row today: you planned to stop after ${P.maxLosses}` });
    return { day, trades: opened, R, streak, broken, set: !!(P.maxTrades || P.maxLossR || P.maxLosses) }; }
  // plan adherence over a record: per UTC day (of one session), the trades opened when a limit had already been reached that day
  function planAdherence(plan, list) { const P = planNorm(plan); if (!(P.maxTrades || P.maxLossR || P.maxLosses)) return null; const T = trades(list || []).filter((t) => t.closedAt > 0), days = new Map();
    for (const t of T) { const k = (t.sid || '') + '|' + dayKey(t.openedAt); if (!days.has(k)) days.set(k, []); days.get(k).push(t); }
    let past = 0, kept = 0; const items = [];
    for (const [k, a] of days) { let bad = 0;
      for (const t of a) { const before = a.filter((x) => x !== t && x.closedAt <= t.openedAt).sort((x, y) => x.closedAt - y.closedAt), opened = a.filter((x) => x !== t && x.openedAt < t.openedAt).length;
        const R = before.reduce((s, x) => s + (x.R || 0), 0); let st = 0; for (let i = before.length - 1; i >= 0 && before[i].net < 0; i--) st++;
        if ((P.maxTrades && opened >= P.maxTrades) || (P.maxLossR && R <= -P.maxLossR) || (P.maxLosses && st >= P.maxLosses)) bad++; }
      past += bad; if (!bad) kept++; else items.push({ day: k.split('|')[1], past: bad }); }
    return { days: days.size, kept, past, items }; }
  // a focus rule for the next session from the top leak (deterministic; the AI debrief may give its own)
  const FOCUS = { away: 'Keep the stop where you set it at entry: move it only toward the trade, never away.', early: 'Hold each trade to its target or its stop unless your written exit rule says otherwise.',
    manual: 'Close by hand only when your written exit rule says so.', giveback: 'Decide before the entry what you do once a trade reaches +1R, and write it in the plan.', revenge: 'Wait 30 minutes after a loss before the next entry.',
    size: 'Risk exactly your set % on every trade.', against: 'Take entries only with the higher-timeframe trend.', levels: 'Enter only at a level you drew before the entry.', session: (b) => `Trade only in your best session (${b}).` };
  // the free part of the end-of-session debrief: totals, plan adherence, the top leaks, best and worst trade, results by grade
  function coachDebrief(list, o = {}) { const T = trades(list || []).filter((t) => t.R != null).sort((a, b) => a.closedAt - b.closedAt), L = coachLeaks(T, o.barsFor, o);
    const byR = T.slice().sort((a, b) => b.R - a.R), g = {};
    for (const t of T) { const gr = (t.ctx && t.ctx.grade) || t.grade; if (!GRADES.includes(gr)) continue; g[gr] = g[gr] || { grade: gr, n: 0, R: 0, wins: 0 }; g[gr].n++; g[gr].R = r2(g[gr].R + t.R, 2); if (t.net > 0) g[gr].wins++; }
    const grades = GRADES.filter((k) => g[k]).map((k) => ({ ...g[k], meanR: r2(g[k].R / g[k].n, 2), judge: g[k].n < (o.minN || COACH.minN) ? 'too few to judge' : 'your record, not a tested edge' }));
    const pick = (t) => (t ? { id: t.tid || t.id, side: t.side, R: t.R, net: t.net, openedAt: t.openedAt, label: t.sess ? t.sess.label : '', ctx: t.ctx || null } : null);
    const top = L.rows.find((r) => r.lost > 0), f = top ? FOCUS[top.k] : null;
    return { n: T.length, R: r2(T.reduce((s, t) => s + t.R, 0), 2), wins: T.filter((t) => t.net > 0).length, adherence: planAdherence(o.plan, T), leaks: L.rows.filter((r) => r.lost > 0).slice(0, 3), headline: L.headline, be: L.be, capture: L.capture,
      best: byR[0] && byR[0].R > 0 ? pick(byR[0]) : null, worst: byR.length && byR[byR.length - 1].R < 0 ? pick(byR[byR.length - 1]) : null, grades, focus: typeof f === 'function' ? f(L.best) : f || '', minN: L.minN }; }

  // ---- drawing tools (17 Nov 2026, owner: "the backtest drawings need to be like TradingView: the boxes, lines, trend line,
  // magnet, resize box and lines"). Display only: a drawing never places, changes or refuses an order and never moves a stop.
  // A shape is { type, …points, at, editedAt?, col?, w?, ls?, ext?, lock?, lbl? }; points are [time, price] like before:
  //   h  horizontal line { price }          hr horizontal ray { t1, p1 } (from t1 to the right)
  //   v  vertical line { t1 }               t  trend line { t1, p1, t2, p2 } (ext: extended to the right)
  //   r  box { t1, p1, t2, p2 }             at = the replay moment it was drawn (the trade coach reads only at <= the entry);
  // an edit keeps at and stamps editedAt. Older sessions and the Mosha hand-over store h / t / r without the style fields.
  //   f  Fibonacci retracement { t1, p1, t2, p2 } (levels FIB_LEVELS: 1 at the first point, 0 at the second; ext: levels to the right)
  //   a  arrow { t1, p1, t2, p2 } (head at the second point)      x  text { t1, p1, text } (19 Nov 2026, the Desk's charts)
  //   c  parallel channel { t1, p1, t2, p2, off } (the second line is the first moved by off in price)
  //   m  price and date range { t1, p1, t2, p2 } (a box that always shows the move, %, bars and time)
  //   w  anchored VWAP { t1, p1 } (the page draws the curve from the candle at t1; p1 only places the handle)
  //   p  measured move { t1, p1, t2, p2 } (A to B, then the same move again from B: the 1:1 and 1.618 targets)
  //   lp / sp  long / short position (15 Dec 2026) { t1, p1 = entry, t2 = right edge, p2 = target, sl = stop }: the page shades the
  //            reward and the risk and writes the reward-to-risk; a plan on the chart, never an order
  //   pf Andrews pitchfork { t1, p1, t2, p2, t3, p3 } (15 Dec 2026: the median line from point 1 through the middle of points 2 and 3, and the two lines through 2 and 3 parallel to it)
  //   pl price label { t1, p1 } (a flag at a candle that names the price)
  //   o  ellipse { t1, p1, t2, p2 } (15 Dec 2026: the box's corners, drawn as an ellipse inside them)
  //   b  ATR band { price, hw } (the typical move around a price: hw = the chart's ATR(14) when it was drawn)
  const DRAW_TYPES = ['h', 'hr', 'v', 't', 'r', 'f', 'a', 'x', 'c', 'm', 'w', 'p', 'b', 'lp', 'sp', 'o', 'pf', 'pl', 'cl', 'tri', 'ray', 'extended', 'pr', 'dr', 'fe', 'fibchannel', 'gannfan', 'gannbox', 'pitchfan', 'angle', 'ft', 'fbt', 'reg', 'info', 'flat', 'disjoint', 'circle', 'rotbox', 'pfi', 'pfs', 'pfm', 'arc', 'curve', 'doublecurve', 'path', 'polyline', 'arrowmarker', 'arrowup', 'arrowdown', 'brush', 'highlighter', 'avp', 'frvp', 'xabcd', 'abcd', 'ell5', 'ellabc', 'elltri', 'cyc', 'call', 'img'], FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1], FIB_EXT = [-1, -0.618, -0.272],   /* 15 Dec 2026: levels past the second point (targets) */ DRAW_COLS = ['draw', 'up', 'dn', 'gold', 'ink'];
  const FIB_PROJECTION_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236];
  const fin = (v) => typeof v === 'number' && Number.isFinite(v);
  // Custom Fibonacci rows are bounded and sanitised before use or persistence.
  const fibLabel = (v) => textOf(v).slice(0,60);
  function fibRows(d) {
    const defaults = (['fe','fbt'].includes(d.type) ? FIB_PROJECTION_LEVELS : d.fx ? FIB_EXT.concat(FIB_LEVELS) : FIB_LEVELS).map(r => ({r,on:true}));
    if (!Array.isArray(d.fib)) return defaults;
    const rows = [], seen = new Set();
    for (const v of d.fib.slice(0,64)) {
      if (!v || !fin(v.r) || Math.abs(v.r)>1000 || seen.has(v.r)) continue;
      seen.add(v.r); const row={r:v.r,on:v.on!==false};
      if (typeof v.color==='string' && /^#[0-9a-f]{6}$/i.test(v.color)) row.color=v.color.toLowerCase();
      const label=fibLabel(v.label); if(label)row.label=label;
      if(Number.isInteger(v.opacity)&&v.opacity>=0&&v.opacity<=100)row.opacity=v.opacity;
      if(Number.isInteger(v.width)&&v.width>=1&&v.width<=5)row.width=v.width;
      if(['solid','dash','dot'].includes(v.style))row.style=v.style;
      rows.push(row);
    }
    return rows.sort((a,b)=>a.r-b.r);
  }
  function fibLineStyle(raw) {
    const style={};
    if(typeof raw?.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color))style.color=raw.color.toLowerCase();
    if(Number.isInteger(raw?.opacity)&&raw.opacity>=0&&raw.opacity<=100)style.opacity=raw.opacity;
    if(Number.isInteger(raw?.width)&&raw.width>=1&&raw.width<=5)style.width=raw.width;
    if(['solid','dash','dot'].includes(raw?.style))style.style=raw.style;
    return style;
  }
  function fibPrice(d,r){
    if(d.type==='fe'){
      const q=d.fibReverse?-r:r;
      if(![d.p1,d.p2,d.p3,q].every(fin))return null;
      if(q===0)return !d.fibLog||[d.p1,d.p2,d.p3].every(p=>p>0)?d.p3:null;
      if(d.fibLog&&[d.p1,d.p2,d.p3].some(p=>p<=0))return null;
      // Project the A→B move from C. A log projection uses the same
      // move in log-price space, then converts its levels back to prices.
      const v=d.fibLog?Math.exp(Math.log(d.p3)+q*(Math.log(d.p2)-Math.log(d.p1))):d.p3+q*(d.p2-d.p1);
      return fin(v)&&(!d.fibLog||v>0)?v:null;
    }
    const q=d.fibReverse?1-r:r;return d.fibLog&&d.p1>0&&d.p2>0?Math.exp(Math.log(d.p2)+(Math.log(d.p1)-Math.log(d.p2))*q):d.p2+(d.p1-d.p2)*q;
  }
  const INFO_METRICS = ['infoHidePrice','infoHidePercent','infoHideBars','infoHideTime','infoHideAngle'];
  function infoLine(d,bars,n,sec,ta,tb,angle,dec=2) {
    const sign = (n) => n>0?'+':n<0?'−':'', signed = (n,p) => sign(n)+Math.abs(n).toFixed(p);
    const span=Math.round(Math.abs(d.t2-d.t1)), delta=d.p2-d.p1, price=[];
    if(!d.infoHidePrice&&fin(delta))price.push('Δ '+signed(delta,dec));
    if(!d.infoHidePercent&&d.p1!==0&&fin(delta/d.p1*100))price.push(signed(delta/d.p1*100,2)+'%');
    const time=[];
    if(!d.infoHideBars){
      const exact=n>0&&sec>0&&Math.min(ta,tb)>=bars[0].time&&Math.max(ta,tb)<=bars[n-1].time;
      const count=exact?barsBetween(bars,n,sec,ta,tb):null;
      time.push(count===null?'Bars unavailable':count+(count===1?' bar':' bars'));
    }
    if(!d.infoHideTime&&fin(span)){
      let left=span;const parts=[];
      for(const [unit,label] of [[86400,'d'],[3600,'h'],[60,'m'],[1,'s']]){
        const value=Math.floor(left/unit);left%=unit;if(value)parts.push(value+label);
      }
      time.push(parts.join(' ')||'0s');
    }
    return [price.join(' · '),time.join(' · '),!d.infoHideAngle&&fin(angle)?angle.toFixed(1)+'° on screen':''].filter(Boolean);
  }
  const POS_VISIBILITY_MAX=Object.freeze({seconds:59,minutes:59,hours:24,days:366,weeks:52,months:12});
  const POS_VISIBILITY=Object.keys(POS_VISIBILITY_MAX);
  const POS_VISIBILITY_SPECIAL=['ticks','ranges'];
  const POSSTYLE_DEFAULTS={stopColor:'#c84b61',targetColor:'#1ea687',textColor:'#ffffff',stopOpacity:18,targetOpacity:18,fontSize:11,priceLabels:'off',stats:'always'};
  const POS_STAT_FIELDS=['targetPrice','targetPercent','targetTick','targetAmount','stopPrice','stopPercent','stopTick','stopAmount','openPL','closedPL','quantity','rewardRisk'];
  function positionStyle(raw){
    const out={};if(!raw || typeof raw!=='object')return out;
    for(const key of ['stopColor','targetColor','textColor','lineColor'])if(typeof raw[key]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[key]))out[key]=raw[key].toLowerCase();
    for(const key of ['stopOpacity','targetOpacity'])if(Number.isInteger(raw[key])&&raw[key]>=0&&raw[key]<=100)out[key]=raw[key];
    if(Number.isInteger(raw.fontSize)&&raw.fontSize>=8&&raw.fontSize<=24)out.fontSize=raw.fontSize;
    for(const key of ['priceLabels','stats'])if(['always','active','off'].includes(raw[key]))out[key]=raw[key];
    for(const key of ['compact','hideRisk','hideReward','hideSize','hideRatio','hideOutcome'])if(raw[key]===true)out[key]=true;
    if(raw.info&&typeof raw.info==='object'&&!Array.isArray(raw.info)){
      const info=Object.fromEntries(POS_STAT_FIELDS.filter(k=>typeof raw.info[k]==='boolean').map(k=>[k,raw.info[k]]));
      if(Object.keys(info).length)out.info=info;
    }
    if(Array.isArray(raw.visibility))out.visibility=POS_VISIBILITY.filter(className=>raw.visibility.includes(className));
    const bounds={};
    for(const key of POS_VISIBILITY){
      const pair=raw.visibilityBounds?.[key], cap=POS_VISIBILITY_MAX[key];
      if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)||pair[0]<1||pair[1]>cap||pair[0]>pair[1])continue;
      if(pair[0]!==1||pair[1]!==cap)bounds[key]=pair.slice();
    }
    if(Object.keys(bounds).length)out.visibilityBounds=bounds;
    if(Array.isArray(raw.visibilitySpecial))out.visibilitySpecial=POS_VISIBILITY_SPECIAL.filter(key=>raw.visibilitySpecial.includes(key));
    return out;
  }
  function positionVisible(style,sec,interval){
    const key=typeof interval==='string'?/^([1-9]\d{0,2})([smhdwMY])$/.exec(interval):null;
    let group,count;
    if(key){
      group={s:'seconds',m:'minutes',h:'hours',d:'days',w:'weeks',M:'months',Y:'months'}[key[2]];
      count=+key[1]*(key[2]==='Y'?12:1);
    }else if(fin(sec)&&sec>0){
      const t=sec>=2419200?['months',2629800]:sec>=604800?['weeks',604800]:sec>=86400?['days',86400]:sec>=3600?['hours',3600]:sec>=60?['minutes',60]:['seconds',1];
      group=t[0];count=Math.max(1,Math.round(sec/t[1]));
    }else return true;
    if(Array.isArray(style?.visibility)&&!style.visibility.includes(group))return false;
    const bounds=style?.visibilityBounds?.[group];
    // Unset bounds preserve existing group-only behavior.
    return !bounds||(count>=bounds[0]&&count<=bounds[1]);
  }
  const POS_NUM = {acc:[1,1e9],rp:[0.000001,100],posCash:[0.000001,1e9],posLot:[0.000001,1e9],
    posLeverage:[0.01,10000],posPointValue:[0.000001,1e9],posPrecision:[0,8],posTick:[0.000000001,1e9],posFx:[0.000000001,1e9]};
  const positionCurrency = (s) => typeof s === 'string' && /^[A-Z]{3}$/.test(s) ? s : '';
  function positionInputs(d) {
    const result = {};
    for (const [k,[lo,hi]] of Object.entries(POS_NUM)) {
      const x=d[k];
      if(fin(x) && x>=lo && x<=hi && (k!=='posPrecision'||Number.isInteger(x)))result[k]=x;
    }
    if (d.posMode==='cash') result.posMode='cash';
    if (positionCurrency(d.posCurrency)) result.posCurrency=d.posCurrency;
    return result;
  }
  // Drawing only. All distances are unsigned after enforcing the direction. Keep the exact
  // quantity for P&L, and round it separately for display; no broker order or fill is implied.
  function positionMetrics(d, spec={}) {
    if (!d || !['lp','sp'].includes(d.type) || ![d.p1,d.p2,d.sl].every(x=>fin(x)&&x>0)) return null;
    const dir=d.type==='lp'?1:-1, stop=dir*(d.p1-d.sl), target=dir*(d.p2-d.p1);
    if (!(stop>0&&target>0))return null;
    const p=positionInputs(d), account=p.acc??10000, riskBudget=p.posMode==='cash'?(p.posCash??100):account*(p.rp??1)/100;
    const lot=p.posLot??1, point=p.posPointValue??(fin(spec.pointValue)&&spec.pointValue>0?spec.pointValue:1);
    const tick=p.posTick??(fin(spec.tick)&&spec.tick>0?spec.tick:null), quote=positionCurrency(spec.quoteCurrency), currency=p.posCurrency||quote;
    const rate=!p.posCurrency||p.posCurrency===quote?1:(p.posFx??(fin(spec.fxRate)&&spec.fxRate>0?spec.fxRate:typeof spec.rateTo==='function'?spec.rateTo(p.posCurrency)||null:null));   // rateTo (23 Dec 2026): the page's own latest rate; a typed one wins
    const base={stop,target,rr:target/stop,stopTicks:tick?Math.round(stop/tick):null,targetTicks:tick?Math.round(target/tick):null,
      stopPct:100*stop/d.p1,targetPct:100*target/d.p1,riskBudget,currency,account,precision:p.posPrecision??2,
      qty:null,loss:null,profit:null,stopBalance:null,targetBalance:null};
    if (!rate) return base;
    const perLot=point*lot*rate;
    // leverage limits the size only when it was typed (23 Dec 2026): an assumed 1:1 cut a 1 % risk to 0.17 % on EUR/USD and nothing said so
    const wanted=riskBudget/(stop*perLot), most=p.posLeverage?account*p.posLeverage/(d.p1*perLot):Infinity, qty=Math.min(wanted,most);
    const loss=stop*perLot*qty, profit=target*perLot*qty;
    if (![qty,loss,profit,account-loss,account+profit].every(fin))return base;
    return {...base,qty,loss,profit,capped:most<wanted*(1-1e-9),stopBalance:account-loss,targetBalance:account+profit};
  }
  function positionTickPrice(d,key,count,tick) {
    if (!d || !['lp','sp'].includes(d.type)||!['p2','sl'].includes(key)||!Number.isSafeInteger(count)||count<1||!fin(tick)||tick<=0||!fin(d.p1))return null;
    const raw=d.p1+count*tick*(d.type==='lp'?1:-1)*(key==='p2'?1:-1);
    const value=+raw.toPrecision(14);
    return fin(value)&&value>0&&value!==d.p1?value:null;
  }
  // Latest loaded candle at or before the right edge, never a future
  // candle relative to a historical edge. This price reference is not a fill.
  function positionRightEdgeReference(d,bars,tz=0){
    if(!d||!['lp','sp'].includes(d.type)||![d.p1,d.t1,d.t2,tz].every(fin)||!(d.p1>0)||!Array.isArray(bars)||!bars.length)return null;
    const end=Math.max(d.t1,d.t2)+tz;
    let lo=0,hi=bars.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(bars[mid].time<=end)lo=mid+1;else hi=mid;}
    const candle=bars[lo-1];
    if(!candle||!fin(candle.time)||!fin(candle.close)||!(candle.close>0))return null;
    return {offset:(d.type==='lp'?1:-1)*(candle.close-d.p1),time:candle.time-tz};
  }
  // Only use candles in the drawn window; an OHLC bar cannot establish the order of
  // entry/exit touches inside that bar. Report ambiguity rather than inventing a fill.
  function positionOutcome(d,bars,tz=0){
    const m=positionMetrics(d); if(!m||!Array.isArray(bars)||!bars.length||!fin(d.t1)||!fin(d.t2)||!fin(tz))return null;
    const dir=d.type==='lp'?1:-1, start=Math.min(d.t1,d.t2)+tz, end=Math.max(d.t1,d.t2)+tz;
    const lower=(time,after)=>{let l=0,h=bars.length;while(l<h){const k=(l+h)>>1;const t=bars[k].time;if(t<time||(after&&t===time))l=k+1;else h=k;}return l;};
    const first=lower(start,false), last=lower(end,true)-1;
    let entered=false;
    for(let i=first;i<=last;i++){
      const b=bars[i]; if(![b.open,b.high,b.low].every(fin))continue;
      const started=entered;
      if(!entered)entered=b.low<=d.p1&&b.high>=d.p1;
      if(!entered)continue;
      const tp=dir>0?b.high>=d.p2:b.low<=d.p2, sl=dir>0?b.low<=d.sl:b.high>=d.sl;
      if(!tp&&!sl)continue;
      const result=(state,offset)=>({state,offset,time:b.time-tz});
      if(started&&dir*(b.open-d.p2)>=0)return result('target',m.target);
      if(started&&dir*(b.open-d.sl)<=0)return result('stop',-m.stop);
      if((tp&&sl)||(!started&&b.open!==d.p1))return result('ambiguous',null);
      if(tp)return result('target',m.target);
      if(sl)return result('stop',-m.stop);
    }
    const b=bars[last];
    return entered&&b&&fin(b.close)?{state:'open',offset:dir*(b.close-d.p1),time:b.time-tz}:null;
  }
  // Stored as exact chart keys, not seconds or groups (1m is not 1M).
  const DRAW_INTERVAL_KEY=/^[1-9][0-9]{0,2}[smhdwMY]$/;
  function drawingIntervals(items){
    if(!Array.isArray(items))return [];
    return [...new Set(items.slice(0,64).filter(key=>typeof key==='string'&&DRAW_INTERVAL_KEY.test(key)))];
  }
  function drawingVisible(d,id){
    if(d?.hid===true)return false;   // hidden by its eye in the list (24 Dec 2026)
    if(!d||typeof id!=='string'||!Array.isArray(d.hideOnIntervals))return true;
    return !d.hideOnIntervals.includes(id);
  }
  // Weights are candle volume as reported by the feed, never synthetic unit weights.
  function anchoredVWAP(bars,anchor){
    const points=[];
    if(!Array.isArray(bars)||!bars.length||!fin(anchor))return {points,skipped:0,reason:'no-history'};
    if(anchor<bars[0].time)return {points,skipped:0,reason:'before-history'};
    let low=0,high=bars.length;
    while(low<high){const mid=(low+high)>>>1;if(bars[mid].time<anchor)low=mid+1;else high=mid;}
    if(low===bars.length)return {points,skipped:0,reason:'after-history'};
    let skipped=0,scale=0,sum=0,average=0;
    for(let i=low;i<bars.length;i++){
      const b=bars[i], weight=b.volume;
      if(!fin(weight)||weight<=0||!fin(b.high)||!fin(b.low)||!fin(b.close)){skipped++;continue;}
      // Normalize cumulative weights to their largest observed input, so a
      // finite OHLC or volume does not overflow a price × volume product.
      if(weight>scale){sum*=scale/weight;scale=weight;}
      const w=weight/scale, next=sum+w, typical=b.high/3+b.low/3+b.close/3;
      average=sum>0?average*(sum/next)+typical*(w/next):typical;
      sum=next;points.push([i,average]);
    }
    return {points,skipped,reason:points.length?null:'no-volume'};
  }
  const FORK_TYPES=['pf','pfi','pfs','pfm'],CHANNEL_TYPES=['flat','disjoint'];
  const CATALOG_TYPES=[...CHANNEL_TYPES,'circle','rotbox','arc','curve','doublecurve','path','polyline','arrowmarker','arrowup','arrowdown','brush','highlighter','gannfan','gannbox','pitchfan','xabcd','abcd','ell5','ellabc','elltri',...FORK_TYPES.slice(1)];
  const THREE_ANCHOR_TYPES=['pf','tri','fe','fibchannel','fbt','pitchfan','pfi','pfs','pfm','flat','disjoint','rotbox','arc','curve','doublecurve'];
  const CATALOG_DEFAULTS={opacity:100,width:1,line:'solid',markerStart:false,markerEnd:false,extend:'none',
    fill:true,fillOpacity:14,showPrices:false,priceFont:11,priceBold:false,priceItalic:false,
    text:'',textFont:12,textAlign:'center',textBold:false,textItalic:false,forkExtend:true,oneColor:false};
  const STROKE=['solid','dash','dot'],HEX_DRAW=/^#[0-9a-f]{6}$/i;
  function gannBoxStyle(src){
    const d=src&&typeof src==='object'?src:{},out={};
    const num=(v,f)=>Number.isInteger(v)&&v>=0&&v<=100?v:f;
    for(const axis of ['price','time']){
      out[axis]=Array.from({length:7},(_,i)=>{
        const row=d[axis]?.[i]||{};
        return {ratio:fin(row.ratio)&&row.ratio>0&&row.ratio<1?row.ratio:(i+1)/8,
          on:typeof row.on==='boolean'?row.on:true,
          color:typeof row.color==='string'&&HEX_DRAW.test(row.color)?row.color.toLowerCase():axis==='price'?'#4fb5d3':'#b3a0eb',
          opacity:num(row.opacity,75)};
      });
    }
    for(const k of ['left','right','top','bottom','angles','reverse'])out[k]=typeof d[k]==='boolean'?d[k]:['right','bottom'].includes(k);
    out.priceFill=num(d.priceFill,8);out.timeFill=num(d.timeFill,7);return out;
  }
  function catalogStyle(src){
    if(!src||typeof src!=='object'||Array.isArray(src))return {};
    const out={};
    for(const k of ['patternHideRatios','gannHideLabels','markerStart','markerEnd','fill','showPrices','priceBold','priceItalic','textBold','textItalic','forkExtend','oneColor'])if(typeof src[k]==='boolean')out[k]=src[k];
    for(const k of ['lineColor','fillColor','priceColor','priceBg','textColor'])if(typeof src[k]==='string'&&HEX_DRAW.test(src[k]))out[k]=src[k].toLowerCase();
    for(const [k,min,max] of [['opacity',0,100],['width',1,5],['fillOpacity',0,100],['priceFont',8,24],['textFont',8,24]])if(Number.isInteger(src[k])&&src[k]>=min&&src[k]<=max)out[k]=src[k];
    if(STROKE.includes(src.line))out.line=src.line;
    if(['none','left','right','both'].includes(src.extend))out.extend=src.extend;
    if(['left','center','right'].includes(src.textAlign))out.textAlign=src.textAlign;
    if(typeof src.text==='string')out.text=textOf(src.text);
    if(Array.isArray(src.levels)){
      out.levels=Array.from({length:9},(_,i)=>{
        const r=src.levels[i]||{},row={ratio:fin(r.ratio)&&r.ratio>=0.001&&r.ratio<=20?r.ratio:FORK_RATIOS[i],on:typeof r.on==='boolean'?r.on:i<2};
        if(typeof r.color==='string'&&HEX_DRAW.test(r.color))row.color=r.color.toLowerCase();
        if(Number.isInteger(r.width)&&r.width>=1&&r.width<=5)row.width=r.width;
        if(STROKE.includes(r.line))row.line=r.line;
        return row;
      });
    }
    if(src.gannBox&&typeof src.gannBox==='object')out.gannBox=gannBoxStyle(src.gannBox);
    return out;
  }
  const FORK_RATIOS=[.5,1,1.5,2,2.5,3,3.5,4,4.5];
  const GANN_RATIOS=[1/8,1/4,1/3,1/2,1,2,3,4,8];
  const GANN_LABELS=['1/8','1/4','1/3','1/2','1/1','2/1','3/1','4/1','8/1'];
  const PITCHFAN_RATIOS=[-1.618,-1,-.618,-.382,0,.382,.618,1,1.618];
  function catalogLevels(d){
    const saved=catalogStyle(d.shapeStyle).levels;
    if(d.type==='pitchfan')return PITCHFAN_RATIOS.map((ratio,i)=>({on:true,...saved?.[i],ratio}));
    return d.type==='gannfan'?GANN_RATIOS.map((ratio,i)=>({on:true,...saved?.[i],ratio})):saved||FORK_RATIOS.map((ratio,i)=>({ratio,on:i<2}));
  }
  function catalogGeometry(g,d,W,H){
    const type=d.type,p=[g.x1,g.y1],q=[g.x2,g.y2],r=[g.x3,g.y3];
    const v=[q[0]-p[0],q[1]-p[1]],L=Math.hypot(...v),st={...CATALOG_DEFAULTS,...catalogStyle(d.shapeStyle)};
    const mid=(a,b)=>a.map((n,i)=>(n+b[i])/2);
    const add=(a,b,k=1)=>a.map((n,i)=>n+b[i]*k);
    const segment=(a,b)=>[a,b];
    if(type==='arc'||type==='curve'||type==='doublecurve'){
      if(L<1)return g;
      const pts=[];
      if(type==='arc'){
        const u=r.map((n,i)=>n-p[i]),det=2*(v[0]*u[1]-v[1]*u[0]),b=u[0]**2+u[1]**2;
        if(Math.abs(det)<.01)return g;
        const center=add(p,[(L*L*u[1]-b*v[1])/det,(v[0]*b-u[0]*L*L)/det]);
        const angle=a=>Math.atan2(a[1]-center[1],a[0]-center[0]),a=angle(p),turn=2*Math.PI;
        const mod=n=>(n%turn+turn)%turn,end=mod(angle(q)-a),via=mod(angle(r)-a);
        const sweep=via<=end?end:end-turn,rad=Math.hypot(p[0]-center[0],p[1]-center[1]);
        if(rad>1e6)return g;
        for(let i=0;i<=64;i++){const t=a+sweep*i/64;pts.push(add(center,[Math.cos(t),Math.sin(t)],rad));}
      } else if(type==='doublecurve'){
        // Two quadratic arcs share a midpoint and matching tangents.
        const s=[g.x4,g.y4],j=mid(r,s);
        for(let i=0;i<=64;i++){const [a,b,c,t]=i<=32?[p,r,j,i/32]:[j,s,q,(i-32)/32],u=1-t;pts.push(a.map((n,k)=>u*u*n+2*u*t*b[k]+t*t*c[k]));}
      } else {
        for(let i=0;i<=64;i++){const t=i/64,u=1-t;pts.push(p.map((n,k)=>u*u*n+2*u*t*r[k]+t*t*q[k]));}
      }
      pts[0]=p;pts[pts.length-1]=q;
      g.curvedPath=pts;g.polygon=st.fill?pts:null;g.markers=[[p,q]];
      g.edges=pts.slice(1).map((b,i)=>[pts[i],b]);
      if(type==='curve'||type==='doublecurve'){
        const ray=(from,control)=>{
          const dir=from.map((n,i)=>n-control[i]),length=Math.hypot(...dir);
          return length?[from,add(from,dir,(Math.hypot(W,H)+Math.hypot(...from))*2/length)]:null;
        };
        const before=p[0]<=q[0]?p:q,after=before===p?q:p;
        g.extensions=[['left',before],['right',after]].filter(([side])=>st.extend===side||st.extend==='both').map(([,point])=>ray(point,type==='doublecurve'&&point===q?[g.x4,g.y4]:r)).filter(Boolean);
        g.edges.push(...g.extensions);
      }
      return g;
    }
    if(type==='circle'){g.circle={x:p[0],y:p[1],radius:L};return g;}
    if(type==='rotbox'){
      if(!L)return g;
      const n=[-v[1]/L,v[0]/L],h=(r[0]-q[0])*n[0]+(r[1]-q[1])*n[1];
      const a=add(p,n,h),b=add(q,n,h);
      g.pts[2]=['c',...b];
      g.polygon=[p,q,b,a];g.edges=[segment(p,q),segment(q,b),segment(b,a),segment(a,p)];
      return g;
    }
    if(CHANNEL_TYPES.includes(type)){
      if(!v[0])return g;
      const slope=v[1]/v[0],oldRight=Math.max(p[0],q[0]),oldLeft=Math.min(p[0],q[0]);
      const upper=x=>p[1]+(x-p[0])*slope;
      const lower=x=>type==='flat'?r[1]:r[1]+(x-r[0])*slope;
      const left=st.extend==='left'||st.extend==='both',right=st.extend==='right'||st.extend==='both';
      const dl=type==='flat'?oldLeft:Math.min(r[0],r[0]+v[0]),dr=type==='flat'?oldRight:Math.max(r[0],r[0]+v[0]);
      const boundary=(l,h,f)=>{const a=left?Math.min(l,0):l,b=right?Math.max(h,W):h;return [[a,f(a)],[b,f(b)]];};
      g.edges=[boundary(oldLeft,oldRight,upper),boundary(dl,dr,lower)];
      g.polygon=[...g.edges[0],g.edges[1][1],g.edges[1][0]];
      g.markers=[[[oldLeft,upper(oldLeft)],[oldRight,upper(oldRight)]],[[dl,lower(dl)],[dr,lower(dr)]]];
      g.labels=[[q,d.p2],[r,d.p3]];
      if(type==='flat')g.pts[2]=['c',p[0]+v[0]/2,r[1]];
      return g;
    }
    const bc=mid(q,r),ab=mid(p,q);
    const origin=type==='pfs'?[p[0],ab[1]]:type==='pfm'||type==='pfi'?ab:p;
    const target=type==='pfi'?r:bc;
    const dir=target.map((n,i)=>n-origin[i]);
    if(!Math.hypot(...dir))return g;
    // Each level is parallel to the median. Offset the ray along the
    // normal-component of B–C, and place level 1 on B and C by construction.
    const delta=q.map((n,i)=>n-bc[i]);
    const levels=catalogLevels(d).filter(x=>x.on);
    const finish=a=>{
      if(!st.forkExtend)return add(a,dir);
      const ks=[dir[0]>0?(W-a[0])/dir[0]:dir[0]<0?-a[0]/dir[0]:Infinity,
        dir[1]>0?(H-a[1])/dir[1]:dir[1]<0?-a[1]/dir[1]:Infinity].filter(x=>x>=1);
      return add(a,dir,ks.length?Math.min(...ks):1);
    };
    g.median=[origin,finish(origin)];g.forkJoin=[q,r];
    g.levelRays=levels.flatMap(level=>[-1,1].map(side=>{const a=add(bc,delta,level.ratio*side);return {level,edge:[a,finish(a)]};}));
    const edge0=levels.length?Math.max(...levels.map(x=>x.ratio)):0;
    if(edge0){const a=add(bc,delta,edge0),b=add(bc,delta,-edge0);g.polygon=[a,finish(a),finish(b),b];}
    return g;
  }
  const strokeTool=type=>type==='brush'||type==='highlighter';
  // the Elliott wave counts (24 Dec 2026) are the same kind of drawing: named pivots joined by a line, with no ratios
  const PIVOTS=Object.freeze({xabcd:'XABCD',abcd:'ABCD',ell5:'012345',ellabc:'0ABC',elltri:'0ABCDE'});
  const patternPivots=type=>Object.hasOwn(PIVOTS,type)?PIVOTS[type]:'';
  // a picture on the chart: a small one, kept in the drawing itself, so it stays on the member's own devices and account
  const PIC_MAX=60000, picOf=v=>typeof v==='string'&&v.length<=PIC_MAX&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:'';
  const vertexTool=type=>type==='path'||type==='polyline'||strokeTool(type)||!!patternPivots(type);
  const VERTEX_LIMIT=64, STROKE_LIMIT=192;
  function strokeAppearance(d){
    const marker=d.type==='highlighter', s=d.shapeStyle||{};
    return {width:(s.width||d.w||(marker?4:2))*(marker?4:1),opacity:(s.opacity??(marker?26:100))/100,color:s.lineColor||(marker&&!d.cc&&!d.col?'#e8ba3d':null)};
  }
  // Anchored drawing deliberately uses only reported chart candles, not the legacy
  // visible-range study's synthetic unit weights. Split volume by candle direction.
  const anchoredDefaults = Object.freeze({rows:24, area:70, width:30, mode:'split', side:'right',
    histogram:true, values:false, poc:true, vah:false, val:false, labels:false,
    up:'#2962ff', down:'#f9a825', areaUp:'#2962ff', areaDown:'#f9a825', line:'#ff5252'});
  function anchoredStyle(raw) {
    const out={...anchoredDefaults};
    for(const [k,max] of [['rows',200],['area',100],['width',100]]) {
      if(Number.isInteger(raw?.[k])&&raw[k]>=1&&raw[k]<=max)out[k]=raw[k];
    }
    if(['total','split','delta'].includes(raw?.mode))out.mode=raw.mode;
    if(raw?.side==='left')out.side='left';
    for(const k of ['histogram','values','poc','vah','val','labels'])if(typeof raw?.[k]==='boolean')out[k]=raw[k];
    for(const k of ['up','down','areaUp','areaDown','line'])if(/^#[0-9a-f]{6}$/i.test(raw?.[k]||''))out[k]=raw[k].toLowerCase();
    return out;
  }
  // Inclusive endpoints must exist in the visible/replay prefix. Never
  // substitute a nearby candle after a timeframe change or read future bars.
  const FIXED_PROFILE_MAX=5000;
  function fixedRangeProfile(bars,count,a,b,settings){
    if(!Array.isArray(bars)||!Number.isInteger(count)||count<1||count>bars.length||![a,b].every(fin))return {reason:'no loaded candles'};
    const find=t=>{let l=0,r=count;while(l<r){const m=(l+r)>>>1;if(bars[m].time<t)l=m+1;else r=m;}return l<count&&bars[l].time===t?l:-1;};
    const i=find(Math.min(a,b)),j=find(Math.max(a,b));
    if(i<0||j<0)return {reason:'both endpoints must be loaded on this timeframe'};
    if(j-i+1>FIXED_PROFILE_MAX)return {reason:'range exceeds 5,000 candles'};
    return {...anchoredProfile(bars.slice(i,j+1),bars[i].time,settings),candleCount:j-i+1};
  }
  function anchoredProfile(bars,anchor,raw) {
    const {rows,area}=anchoredStyle(raw);
    if(!Array.isArray(bars)||!bars.length)return {reason:'no loaded candles'};
    if(!Number.isFinite(anchor)||anchor<bars[0].time)return {reason:'anchor precedes loaded candles'};
    if(anchor>bars.at(-1).time)return {reason:'anchor is after the last loaded candle'};
    let left=0,right=bars.length;
    while(left<right){const m=(left+right)>>>1;if(bars[m].time<anchor)left=m+1;else right=m;}
    const start=left;
    let lo=Infinity,hi=-Infinity,skipped=0;
    const valid=b=>[b.low,b.high,b.open,b.close,b.volume].every(Number.isFinite)&&b.high>=b.low&&b.volume>0;
    for(let i=start;i<bars.length;i++){const b=bars[i];if(!valid(b)){skipped++;continue;}lo=Math.min(lo,b.low);hi=Math.max(hi,b.high);}
    if(!Number.isFinite(lo))return {reason:'no positive reported volume',skipped};
    const count=hi===lo?1:rows, step=count===1?hi-lo:(hi-lo)/count;
    const up=new Float64Array(count+1),down=new Float64Array(count+1);
    const bin=p=>step===0?0:Math.max(0,Math.min(count-1,Math.floor((p-lo)/step)));
    for(let i=start;i<bars.length;i++){
      const b=bars[i];if(!valid(b))continue;
      const diff=b.close>b.open?up:down, a=bin(b.low), z=b.high===b.low?a:Math.max(a,Math.min(count-1,Math.ceil((b.high-lo)/step)-1));
      const weight=b.volume/(z-a+1);diff[a]+=weight;diff[z+1]-=weight;
    }
    let ub=0,db=0,total=0,poc=0;
    const buckets=Array.from({length:count},(_,i)=>{
      ub+=up[i];db+=down[i];const sum=Math.max(0,ub)+Math.max(0,db);
      total+=sum;
      return {low:lo+i*step,high:i===count-1?hi:lo+(i+1)*step,up:Math.max(0,ub),down:Math.max(0,db),sum};
    });
    if(!Number.isFinite(total)||total<=0)return {reason:'volume exceeds supported calculation range'};
    for(let i=1;i<count;i++)if(buckets[i].sum>buckets[poc].sum)poc=i;
    let vaLo=poc,vaHi=poc,filled=buckets[poc].sum;
    while(filled<total*area/100&&(vaLo>0||vaHi<count-1)){
      const below=buckets[vaLo-1]?.sum??-1,above=buckets[vaHi+1]?.sum??-1;
      filled+=above>=below?buckets[++vaHi].sum:buckets[--vaLo].sum;
    }
    return {buckets,vaLo,vaHi,poc,skipped,total,pocPrice:(buckets[poc].low+buckets[poc].high)/2,
      vah:buckets[vaHi].high,val:buckets[vaLo].low};
  }
  function drawNorm(list) { const out = []; for (const d of Array.isArray(list) ? list : []) { if (!d || !DRAW_TYPES.includes(d.type)) continue;
      const need = d.type==='frvp'?['t1','t2']:vertexTool(d.type)?[]:d.type==='doublecurve'?['t1','p1','t2','p2','t3','p3','t4','p4']:THREE_ANCHOR_TYPES.includes(d.type) ? ['t1', 'p1', 't2', 'p2', 't3', 'p3'] : d.type === 'lp' || d.type === 'sp' ? ['t1', 'p1', 't2', 'p2', 'sl'] : d.type === 'h' ? ['price'] : d.type === 'b' ? ['price', 'hw'] : ['v','avp'].includes(d.type) ? ['t1'] : ['hr', 'x', 'w', 'pl', 'cl', 'arrowup', 'arrowdown'].includes(d.type) ? ['t1', 'p1'] : ['t1', 'p1', 't2', 'p2']; if (!need.every((k) => fin(d[k]))) continue;
      if (d.type === 'b' && !(d.hw > 0)) continue;
      const txt = d.type === 'x' || d.type === 'call' ? textOf(d.text) : ''; if ((d.type === 'x' || d.type === 'call') && !txt) continue; if (d.type === 'img' && !picOf(d.src)) continue;
      const o = { type: d.type };
      if(vertexTool(d.type)){
        if(!Array.isArray(d.vertices)||d.vertices.length<2||d.vertices.length>(strokeTool(d.type)?STROKE_LIMIT:VERTEX_LIMIT)||d.vertices.some(v=>!Array.isArray(v)||v.length!==2||!v.every(fin)))continue;
        const pivots=patternPivots(d.type);
        if(pivots&&d.vertices.length!==pivots.length)continue;
        if(strokeTool(d.type)&&!d.vertices.some(([t,p])=>t!==d.vertices[0][0]||p!==d.vertices[0][1]))continue;
        o.vertices=d.vertices.map(v=>v.slice());
        if(d.type==='polyline'&&d.closed===true&&o.vertices.length>=3)o.closed=true;
      }
      for (const k of need) o[k] = d[k]; if (txt) o.text = txt; if (d.type === 'c') o.off = fin(d.off) ? d.off : 0; if (fin(d.at)) o.at = d.at; if (fin(d.editedAt)) o.editedAt = d.editedAt;
      if (DRAW_COLS.includes(d.col) && d.col !== 'draw') o.col = d.col; if (typeof d.cc === 'string' && /^#[0-9a-f]{6}$/i.test(d.cc)) o.cc = d.cc.toLowerCase(); if (typeof d.fc === 'string' && /^#[0-9a-f]{6}$/i.test(d.fc)) o.fc = d.fc.toLowerCase(); if ([2, 3].includes(d.w)) o.w = d.w; if (d.ls === 'dash') o.ls = 'dash'; if (d.type === 'lp' || d.type === 'sp') { Object.assign(o, positionInputs(d)); const style=positionStyle(d.posStyle); if(Object.keys(style).length)o.posStyle=style; }
      if(['avp','frvp'].includes(d.type)&&d.avpSettings&&typeof d.avpSettings==='object'){
        o.avpSettings=anchoredStyle(d.avpSettings);
      }
      if(CATALOG_TYPES.includes(d.type)){const style=catalogStyle(d.shapeStyle);if(Object.keys(style).length)o.shapeStyle=style;}
      if(['r','hr'].includes(d.type)&&['ob','fvg','liq','session','prev','breaker','opening','sd'].includes(d.zone?.kind)&&[1,-1].includes(d.zone.side)&&fin(d.zone.formed)){
        o.zone={kind:d.zone.kind,side:d.zone.side,formed:d.zone.formed,tf:String(d.zone.tf||'').slice(0,24)};
      }
      if(o.zone&&typeof d.zone.key==='string'&&typeof d.zone.title==='string'){
        o.zone.key=d.zone.key.slice(0,24);o.zone.title=d.zone.title.slice(0,40);
      }
      if(d.smart&&typeof d.smart==='object'&&['h','hr','r','lp','sp','t','f','c','w','avp','frvp','fe','reg'].includes(d.type)){
        const v=d.smart,tf=typeof v.tf==='string'?v.tf.slice(0,24):'';
        o.smart={since:fin(v.since)?v.since:0,tf,alert:['sweep','retest','volume','london','ny','twin'].includes(v.alert)?v.alert:''};
        if(v.local)o.smart.local=tf;
        if(fin(v.level)&&['f','c','avp','frvp','reg','fe'].includes(d.type))o.smart.level=v.level;
        for(const k of ['near','fade','group'])if(v[k]===true)o.smart[k]=true;
      }
      if (d.ext === true && ['t', 'f', 'fe', 'fibchannel', 'c'].includes(d.type)) o.ext = true; if (d.lock === true) o.lock = true; if (d.hid === true) o.hid = true; if (d.type === 'img') o.src = d.src; if (d.lbl === true && (d.type === 't' || d.type === 'r')) o.lbl = true;
      if(d.type!=='lp'&&d.type!=='sp'&&Array.isArray(d.hideOnIntervals)){
        const hidden=drawingIntervals(d.hideOnIntervals);if(hidden.length)o.hideOnIntervals=hidden;
      }
      if(d.type==='info') for(const key of INFO_METRICS)if(d[key]===true)o[key]=true;
      if(d.type==='reg'){
        if(REG_SOURCES.includes(d.regSource))o.regSource=d.regSource;
        for(const key of ['regUp','regDn'])if(fin(d[key])&&d[key]>=0&&d[key]<=20)o[key]=d[key];
        for(const key of ['regHideUp','regHideDn','regLeft','regRight'])if(d[key]===true)o[key]=true;
      }
      if (['f','fe','fibchannel','fbt'].includes(d.type)) { if (d.type === 'f' && d.fx === true) o.fx = true; if(Array.isArray(d.fib))o.fib=fibRows(d); for(const k of ['fibTrend','fibLevels']){const line=fibLineStyle(d[k]);if(Object.keys(line).length)o[k]=line;} if(typeof d.fibMono==='string'&&/^#[0-9a-f]{6}$/i.test(d.fibMono))o.fibMono=d.fibMono.toLowerCase(); for(const k of ['fibReverse','fibLog','fibLeft','fibNoPrice','fibNoRatio','fibPercent','fibRight','fibNoFill','fibNoTrend'])if(d[k]===true)o[k]=true; if(fin(d.fibOpacity))o.fibOpacity=Math.max(0,Math.min(1,d.fibOpacity)); if(['left','center','right'].includes(d.fibAlign))o.fibAlign=d.fibAlign; if(['f','fbt'].includes(d.type)&&['top','middle','bottom'].includes(d.fibLabelV))o.fibLabelV=d.fibLabelV; if(d.type==='f'){if(['left','center','right'].includes(d.fibTextH))o.fibTextH=d.fibTextH;if(['top','middle','bottom'].includes(d.fibTextV))o.fibTextV=d.fibTextV;if(d.fibNoText===true)o.fibNoText=true;} if(fin(d.fibFont))o.fibFont=Math.max(8,Math.min(24,Math.round(d.fibFont))); } if (d.alert === true && ['h', 'hr', 't'].includes(d.type)) o.alert = true; if (fin(d.fired)) o.fired = d.fired; out.push(o); }
    return out; }
  // a text shape's words: plain, one line, at most 120 characters
  function textOf(v) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) : ''; }
  const TEXT_PX = [13, 16, 20];   // a text shape's font size by its width setting (1-3)
  // magnet: the price snaps to the hovered candle's open / high / low / close nearest in pixels; weak (1) only within tol px,
  // strong (2) always; off (0) leaves it. Y maps a price to its pixel row. A point with no candle under it is left alone.
  function drawSnap(bar, price, Y, mode, tol = 12) { if (!mode || !bar || !fin(price)) return price; const yp = Y(price); if (yp == null) return price; let best = null, bd = Infinity;
    for (const v of [bar.open, bar.high, bar.low, bar.close]) { const yy = Y(v); if (yy == null) continue; const dd = Math.abs(yy - yp); if (dd < bd) { bd = dd; best = v; } }
    return best != null && (mode >= 2 || bd <= tol) ? best : price; }
  const FIB_TIME_STEPS = Object.freeze([0,1,2,3,5,8,13,21,34,55,89,144,233,377,610,987,1597]);
  const REG_SOURCES = Object.freeze(['open','high','low','close','hl2','hlc3','ohlc4']);
  function fibTimeIndices(a,b){
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a===b)return [];
    return FIB_TIME_STEPS.map(r=>[r,a+r*(b-a)]).filter(([,i])=>Number.isSafeInteger(i));
  }
  // Least squares on candle index, with a centred x for numerical stability.
  // Width is population standard deviation of residuals, never raw-price
  // volatility. It excludes all candles outside the explicit A/B interval.
  function regressionTrend(bars,a,b,source='close'){
    if(!Array.isArray(bars)||!REG_SOURCES.includes(source)||!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return null;
    const first=Math.min(a,b),last=Math.max(a,b),n=last-first+1;
    if(first<0||last>=bars.length||n<3||n>5000)return null;
    const sample=[];
    for(let i=first;i<=last;i++){
      const q=bars[i];if(!q)return null;
      const value=source==='hl2'?(q.high+q.low)/2:source==='hlc3'?(q.high+q.low+q.close)/3:source==='ohlc4'?(q.open+q.high+q.low+q.close)/4:q[source];
      if(!fin(value))return null;sample.push(value);
    }
    const mid=(n-1)/2; let mean=0, sxy=0, sxx=0;
    for(let i=0;i<n;i++)mean+=(sample[i]-mean)/(i+1);
    for(let i=0;i<n;i++){const x=i-mid;sxy+=x*(sample[i]-mean);sxx+=x*x;}
    const slope=sxy/sxx,at=i=>mean+slope*(i-first-mid);
    let sum=0;
    for(let i=0;i<n;i++){const residual=sample[i]-at(first+i);sum+=residual*residual;}
    const deviation=Math.sqrt(sum/n);
    return [mean,slope,deviation].every(fin)?{first,last,n,slope,deviation,at}:null;
  }
  // pixel geometry of a shape: X maps a time to x, Y a price to y, W / H the price pane. null when a point is off the scales.
  function drawGeom(d, X, Y, W, H, scale) { const g = { type: d.type, pts: [] };
    if(d.type==='fbt'){
      if(!scale)return null;
      const anchors=[1,2,3].map(n=>Math.round(scale.toIndex(d['t'+n])??NaN));
      const [a,b,c]=anchors, xs=anchors.map(i=>scale.toX(i)), ys=[d.p1,d.p2,d.p3].map(Y);
      if(!anchors.concat(xs,ys).every(fin))return null;
      Object.assign(g,{x1:xs[0],x2:xs[1],x3:xs[2],y1:ys[0],y2:ys[1],y3:ys[2],H,
        pts:['a','b','c'].map((key,i)=>[key,xs[i],ys[i]]),fibTimeInvalid:a===b,fibTimeLevels:[],fibTimeTrend:!d.fibNoTrend});
      if(a!==b){
        const span=(b-a)*(d.fibReverse?-1:1);
        // Keep fractional logical coordinates; gaps in wall time are not additional candles.
        g.fibTimeLevels=fibRows(d).filter(row=>row.on).map(row=>{
          const index=c+row.r*span;
          return {row,index,x:scale.toX(index)};
        }).filter(level=>fin(level.x)).sort((l,r)=>l.x-r.x);
      }
      return g;
    }
    if(d.type==='ft'||d.type==='cyc'||d.type==='reg'){
      if(!scale)return null;
      const a=Math.round(scale.toIndex(d.t1)??NaN),b=Math.round(scale.toIndex(d.t2)??NaN),x1=scale.toX(a),x2=scale.toX(b);
      if(![a,b,x1,x2].every(fin))return null;
      if(d.type==='ft'||d.type==='cyc'){
        g.x1=x1;g.x2=x2;g.y1=g.y2=H/2;g.H=H;
        g.pts=[['a',x1,g.y1],['b',x2,g.y2]];
        if(d.type==='cyc'){   // the same number of candles again and again, only where the chart shows them
          const step=b-a,ends=[scale.visibleFirst,scale.visibleLast].map(v=>fin(v)?(v-a)/step:0),from=Math.max(0,Math.floor(Math.min(...ends))),to=Math.ceil(Math.max(...ends));
          g.timeLevels=step?Array.from({length:Math.max(0,Math.min(400,to-from+1))},(_,k)=>[from+k,scale.toX(a+(from+k)*step)]).filter(([,x])=>fin(x)&&x>=0&&x<=W):[];return g;
        }
        g.timeLevels=fibTimeIndices(a,b).map(([r,i])=>[r,scale.toX(i)]).filter(([,x])=>fin(x)&&x>=0&&x<=W);
        return g;
      }
      const fit=regressionTrend(scale.bars,a,b,d.regSource||'close');
      if(!fit){
        // Before the second anchor or outside loaded coverage, render only the two
        // time markers rather than pretending the fit exists.
        g.x1=x1;g.x2=x2;g.y1=g.y2=H/2;g.pts=[['a',x1,g.y1],['b',x2,g.y2]];g.regUnavailable=true;return g;
      }
      g.x1=x1;g.x2=x2;g.y1=Y(fit.at(a));g.y2=Y(fit.at(b));g.regN=fit.n;
      if(!fin(g.y1)||!fin(g.y2))return null;
      g.pts=[['a',x1,g.y1],['b',x2,g.y2]];
      const from=d.regLeft?Math.min(fit.first,scale.visibleFirst??fit.first):fit.first, to=d.regRight?Math.max(fit.last,scale.visibleLast??fit.last):fit.last;
      const steps=Math.min(40,Math.ceil(to-from));
      g.regPath=Array.from({length:steps+1},(_,j)=>{
        const i=from+j*(to-from)/steps,mid=fit.at(i),x=scale.toX(i);
        return [x,Y(mid),d.regHideUp?null:Y(mid+fit.deviation*(d.regUp??2)),d.regHideDn?null:Y(mid-fit.deviation*(d.regDn??2))];
      });
      return g;
    }
    if (d.type === 'h') { const y = Y(d.price); if (y == null) return null; Object.assign(g, { x1: 0, y1: y, x2: W, y2: y }); g.pts = [['a', W / 2, y]]; return g; }
    if (d.type === 'b') { const y = Y(d.price), yt = Y(d.price + d.hw), yb = Y(d.price - d.hw); if (y == null || yt == null || yb == null) return null; Object.assign(g, { x1: 0, y1: y, x2: W, y2: y, yt, yb }); g.pts = [['a', W / 2, y]]; return g; }
    if(d.type==='frvp'){
      const x1=X(d.t1),x2=X(d.t2);
      if(![x1,x2].every(fin))return null;
      Object.assign(g,{x1,x2,y1:0,y2:H});g.pts=[['a',x1,H*.45],['b',x2,H*.55]];return g;
    }
    if (d.type === 'v'||d.type==='avp') { const x = X(d.t1); if (x == null) return null; Object.assign(g, { x1: x, y1: 0, x2: x, y2: H }); g.pts = [['a', x, H / 2]]; return g; }
    if(vertexTool(d.type)){
      const pts=(d.vertices||[]).map(([t,p])=>[X(t),Y(p)]);
      if(pts.length<2||!pts.every(q=>q.every(fin)))return null;
      g.pts=strokeTool(d.type)?[['vertex0',...pts[0]],['vertex'+(pts.length-1),...pts.at(-1)]]:pts.map((q,i)=>['vertex'+i,...q]);
      if(strokeTool(d.type)){g.strokeWidth=strokeAppearance(d).width;[g.x1,g.y1]=pts[0];}
      g.curvedPath=d.closed?[...pts,pts[0]]:pts;
      g.edges=g.curvedPath.slice(1).map((b,i)=>[g.curvedPath[i],b]);
      const pivots=patternPivots(d.type);
      if(pivots){
        g.patternPivots=pivots;g.patternPoints=pts;[g.x1,g.y1]=pts[0];
        const dist=(a,b)=>Math.abs(d.vertices[a][1]-d.vertices[b][1]),ratios=[];
        const add=(key,n,den,i,j)=>{const v=n/den;if(den>0&&fin(v))ratios.push({key,value:v,point:[(pts[i][0]+pts[j][0])/2,(pts[i][1]+pts[j][1])/2]});};
        if(pivots==='XABCD'&&pts.length===5){
          add('AB/XA',dist(1,2),dist(0,1),0,2);add('BC/AB',dist(2,3),dist(1,2),1,3);add('CD/BC',dist(3,4),dist(2,3),2,4);
          g.patternFill=[[pts[0],pts[1],pts[2]],[pts[2],pts[3],pts[4]]];
        }else if(pivots==='ABCD'&&pts.length===4){
          add('BC/AB',dist(1,2),dist(0,1),0,2);add('CD/BC',dist(2,3),dist(1,2),1,3);add('CD/AB',dist(2,3),dist(0,1),2,3);
          g.patternFill=[pts];
        }g.patternRatios=ratios;
      }
      if(d.type==='polyline'&&d.closed&&d.shapeStyle?.fill!==false)g.polygon=pts;
      return g;
    }
    const x1 = X(d.t1), y1 = Y(d.p1); if (x1 == null || y1 == null) return null;
    if (d.type === 'hr') { Object.assign(g, { x1, y1, x2: Math.max(x1, W), y2: y1 }); g.pts = [['a', x1, y1]]; return g; }
    if (d.type === 'w' || d.type === 'pl' || d.type === 'cl') { Object.assign(g, { x1, y1, x2: x1, y2: y1 }); g.pts = [['a', x1, y1]]; return g; }
    if(['arrowmarker','arrowup','arrowdown'].includes(d.type)){
      const start=[x1,y1], marker=d.type==='arrowmarker', tip=marker?[X(d.t2),Y(d.p2)]:start;
      if(!tip.every(fin))return null;
      const dx=marker?tip[0]-x1:0,dy=marker?tip[1]-y1:d.type==='arrowup'?-24:24;
      const n=Math.hypot(dx,dy);
      g.pts=[['a',...start]]; if(marker)g.pts.push(['b',...tip]);
      if(n<1)return g;
      const u=dx/n,v=dy/n,head=Math.min(12,n*.65),wing=head*.6;
      const map=(back,side)=>[tip[0]-back*u-side*v,tip[1]-back*v+side*u];
      const polygon=[tip,map(head,-wing),map(head,-wing*.43),map(n,-wing*.43),map(n,wing*.43),map(head,wing*.43),map(head,wing)];
      g.arrow=marker?[[start,tip],[tip,map(head,-wing)],[tip,map(head,wing)]]:null;
      g.polygon=marker?null:polygon;
      g.edges=g.arrow||polygon.map((q,i)=>[q,polygon[(i+1)%polygon.length]]);
      g.arrowLabel=[tip[0],tip[1],dy>0?-1:1];
      return g;
    }
    if(d.type==='pitchfan'){
      const a=scale?.toIndex(d.t1),b=scale?.toIndex(d.t2),c=scale?.toIndex(d.t3),q=[X(d.t2),Y(d.p2)],r=[X(d.t3),Y(d.p3)];
      if(![a,b,c,...q,...r,scale?.visibleFirst,scale?.visibleLast].every(fin)||a===b||a===c||(b-a)*(c-a)<=0||[d.p1,d.p2,d.p3].some(p=>!(p>0)))return null;
      const middle=[(b+c)/2,(d.p2+d.p3)/2], dir=Math.sign(b-a);
      const near=Math.max(0,dir>0?scale.visibleFirst-a:a-scale.visibleLast), far=dir>0?scale.visibleLast-a:a-scale.visibleFirst;
      const median=(middle[1]-d.p1)/Math.abs(middle[0]-a), extremeB=(d.p2-d.p1)/Math.abs(b-a), extremeC=(d.p3-d.p1)/Math.abs(c-a);
      if(Math.abs(extremeB-extremeC)<=Number.EPSILON*Math.max(1,Math.abs(extremeB),Math.abs(extremeC)))return null;
      Object.assign(g,{x1,y1,x2:q[0],y2:q[1],x3:r[0],y3:r[1],pts:[['a',x1,y1],['b',...q],['c',...r]],fanRays:[],edges:[]});
      if(far<=near)return g;
      // A is the origin; the median passes through midpoint(B,C) in candle-index/price space.
      // An absolute ratio of 1 reaches B or C; higher ratios extrapolate from the median.
      g.fanRays=catalogLevels(d).flatMap((row,i)=>{
        if(!row.on&&i!==4)return [];
        const extreme=row.ratio<0?extremeB:extremeC, rate=median+(extreme-median)*Math.abs(row.ratio);
        const end=rate<0?Math.min(far,(d.p1-Math.min(d.p1*1e-6,1e-6))/-rate):far;
        if(end<=near)return [];
        const points=Array.from({length:33},(_,j)=>{
          const n=near+(end-near)*j/32;
          return [scale.toX(a+dir*n),Y(d.p1+n*rate)];
        }).filter(v=>v.every(fin));
        return points.length>1?[{row,label:row.ratio===0?'Median':String(row.ratio),points,rate}]:[];
      }).sort((l,r)=>l.rate-r.rate);
      g.edges=g.fanRays.flatMap(({points})=>points.slice(1).map((p,i)=>[points[i],p]));
      return g;
    }
    if(d.type==='gannbox'){
      const x2=X(d.t2),y2=Y(d.p2);
      if(![x1,y1,x2,y2].every(fin)||Math.abs(x2-x1)<.01||Math.abs(y2-y1)<.01)return null;
      const style=gannBoxStyle(d.shapeStyle?.gannBox),left=Math.min(x1,x2),right=Math.max(x1,x2),top=Math.min(y1,y2),bottom=Math.max(y1,y2);
      g.pts=[['a',x1,y1],['b',x2,y2]];
      g.polygon=[[left,top],[right,top],[right,bottom],[left,bottom]];
      g.edges=g.polygon.map((q,i)=>[q,g.polygon[(i+1)%4]]);
      const r=q=>style.reverse?1-q:q;
      const price=style.price.filter(v=>v.on).flatMap(row=>{const value=d.p1+(d.p2-d.p1)*r(row.ratio),y=Y(value);return fin(y)?[{row,y,value}]:[];});
      // X already maps timestamps through logical candle indices. Interpolate
      // in that affine chart space, not elapsed wall time over market gaps.
      const time=style.time.filter(v=>v.on).map(row=>({row,x:x1+(x2-x1)*r(row.ratio)}));
      g.gannBox={left,right,top,bottom,price,time,style};return g;
    }
    if(d.type==='gannfan'){
      const ai=scale?.toIndex(d.t1),bi=scale?.toIndex(d.t2),bx=X(d.t2),by=Y(d.p2);
      if(![ai,bi,bx,by].every(fin)||!(d.p1>0)||!(d.p2>0)||ai===bi||d.p1===d.p2)return null;
      const dir=Math.sign(bi-ai),step=(d.p2-d.p1)/Math.abs(bi-ai),a=[x1,y1];
      const span=dir>0?scale.visibleLast-ai:ai-scale.visibleFirst;
      if(!fin(span))return null;
      Object.assign(g,{x1,y1,x2:bx,y2:by,pts:[['a',...a],['b',bx,by]],gannStep:step});
      if(span<=0){g.gannRays=[];g.edges=[];return g;}
      const near=Math.max(0,dir>0?scale.visibleFirst-ai:ai-scale.visibleLast);
      g.gannRays=catalogLevels(d).flatMap((row,i)=>{
        if(!row.on)return [];
        const rate=step*row.ratio,far=rate<0?Math.min(span,(d.p1-Math.min(d.p1*1e-6,1e-6))/-rate):span;
        if(far<=near)return [];
        const points=Array.from({length:33},(_,j)=>{
          const n=near+(far-near)*j/32;return [scale.toX(ai+dir*n),Y(d.p1+n*rate)];
        }).filter(q=>q.every(fin));
        return points.length>1?[{label:GANN_LABELS[i],row,points}]:[];
      });
      g.edges=g.gannRays.flatMap(({points})=>points.slice(1).map((p,i)=>[points[i],p]));
      return g;
    }
    if(CATALOG_TYPES.includes(d.type)){
      const x2=X(d.t2),y2=Y(d.p2),x3=d.type==='circle'?0:X(d.t3),y3=d.type==='circle'?0:Y(d.p3);
      if(![x1,y1,x2,y2,x3,y3].every(fin))return null;
      Object.assign(g,{x1,y1,x2,y2,x3,y3});g.pts=[['a',x1,y1],['b',x2,y2]];
      if(d.type!=='circle')g.pts.push(['c',x3,y3]);
      if(d.type==='doublecurve'){const x4=X(d.t4),y4=Y(d.p4);if(![x4,y4].every(fin))return null;Object.assign(g,{x4,y4});g.pts.push(['d',x4,y4]);}
      return catalogGeometry(g,d,W,H);
    }
    if (d.type === 'pf' || d.type === 'tri') { const x2 = X(d.t2), y2 = Y(d.p2), x3 = X(d.t3), y3 = Y(d.p3); if (x2 == null || y2 == null || x3 == null || y3 == null) return null; Object.assign(g, { x1, y1, x2, y2, x3, y3 }); g.pts = [['a', x1, y1], ['b', x2, y2], ['c', x3, y3]]; return g; }
    if (d.type === 'x') { const fs = TEXT_PX[(d.w || 1) - 1] || 13; Object.assign(g, { x1, y1, x2: x1 + Math.max(12, String(d.text || '').length * fs * 0.58) + 8, y2: y1 - fs - 6, fs }); g.pts = [['a', x1, y1]]; return g; }
    if (d.type === 'lp' || d.type === 'sp') { const x2 = X(d.t2), yt = Y(d.p2), ys = Y(d.sl); if (x2 == null || yt == null || ys == null) return null; Object.assign(g, { x1, y1, x2, y2: yt, yt, ys });
      g.pts = [['a', x1, y1], ['tp', (x1 + x2) / 2, yt], ['sl', (x1 + x2) / 2, ys], ['e', x2, y1]]; return g; }
    const x2 = X(d.t2), y2 = Y(d.p2); if (x2 == null || y2 == null) return null; Object.assign(g, { x1, y1, x2, y2 });
    if (d.type === 'call') { const fs = TEXT_PX[(d.w || 1) - 1] || 13, w = Math.max(28, String(d.text || 'Text').length * fs * 0.6 + 18), h = fs + 14; Object.assign(g, { fs, bx: x2 - w / 2, by: y2 - h / 2, bw: w, bh: h }); g.pts = [['a', x1, y1], ['b', x2, y2]]; return g; }
    if (d.type === 'img') { g.pts = [['c11', x1, y1], ['c22', x2, y2], ['c12', x1, y2], ['c21', x2, y1]]; return g; }
    if (d.type === 'a' || d.type === 'p') { g.pts = [['a', x1, y1], ['b', x2, y2]]; return g; }
    if (d.type === 'c') { const y1o = Y(d.p1 + d.off), y2o = Y(d.p2 + d.off); if (y1o == null || y2o == null) return null; Object.assign(g, { y1o, y2o }); g.pts = [['a', x1, y1], ['b', x2, y2], ['o', (x1 + x2) / 2, (y1o + y2o) / 2]];
      if (d.ext && x2 !== x1) { const xe = x2 > x1 ? W : 0, k = (y2 - y1) / (x2 - x1); g.xe = xe; g.ye = y2 + k * (xe - x2); g.yeo = y2o + k * (xe - x2); } return g; }
    if(d.type==='fibchannel'){
      const x3=X(d.t3),y3=Y(d.p3);
      if(![x2,y2,x3,y3].every(fin))return null;
      g.pts=[['a',x1,y1],['b',x2,y2],['c',x3,y3]];
      if(Math.abs(x2-x1)<.01)return g;
      const slope=(y2-y1)/(x2-x1),base=x=>y1+(x-x1)*slope,offset=y3-base(x3);
      if(Math.abs(offset)<.01)return g;
      const left=d.fibLeft?0:Math.min(x1,x2,x3),right=d.ext?W:Math.max(x1,x2,x3);
      const levels=fibRows(d).filter(row=>row.on).map(row=>{
        const r=d.fibReverse?1-row.r:row.r;return {row,a:[left,base(left)+r*offset],b:[right,base(right)+r*offset]};
      });
      g.fibChannel=levels;return g;
    }
    if (d.type === 'f' || d.type === 'fe') {
      g.pts=[['a',x1,y1],['b',x2,y2]];
      let left=Math.min(x1,x2), right=Math.max(x1,x2);
      if(d.type==='fe'){
        const x3=X(d.t3),y3=Y(d.p3);
        if(!fin(x3)||!fin(y3))return null;
        Object.assign(g,{x3,y3,noTrend:!!d.fibNoTrend});
        g.pts.push(['c',x3,y3]);left=x3;right=x3+Math.max(28,Math.abs(x2-x1));
      }
      g.fx1=d.fibLeft?Math.min(0,left):left;
      g.fx2=d.ext?Math.max(W,right):right;
      g.lv=fibRows(d).filter(v=>v.on).flatMap(v=>{
        const price=fibPrice(d,v.r);if(!fin(price))return [];
        const y=Y(price);if(!fin(y))return [];
        return [v.label||v.width||v.style||v.opacity!=null?[v.r,y,v.color,v]:v.color?[v.r,y,v.color]:[v.r,y]];
      });
      return g;
    }
    if(d.type==='angle'||d.type==='info'){
      g.pts=[['a',x1,y1],['b',x2,y2]];
      g.angle=x1===x2&&y1===y2?null:Math.atan2(y1-y2,x2-x1)*180/Math.PI;
      return g;
    }
    if (d.type === 'ray' || d.type === 'extended') {
      g.pts = [['a', x1, y1], ['b', x2, y2]];
      const dx = x2 - x1, dy = y2 - y1;
      if (dx) {
        g.xe = dx > 0 ? Math.max(W,x2) : Math.min(0,x2);
        g.ye = y1 + dy / dx * (g.xe - x1);
        if (d.type === 'extended') { g.xs = dx > 0 ? Math.min(0,x1) : Math.max(W,x1); g.ys = y1 + dy / dx * (g.xs - x1); }
      } else if (dy) {
        g.xe = x1; g.ye = dy > 0 ? Math.max(H,y2) : Math.min(0,y2);
        if (d.type === 'extended') { g.xs = x1; g.ys = dy > 0 ? Math.min(0,y1) : Math.max(H,y1); }
      }
      return g;
    }
    if (d.type === 'dr') { g.y1 = y1 - 12; g.y2 = y1 + 12; g.pts = [['a', x1, y1], ['b', x2, y1]]; return g; }
    if (d.type === 'pr') { g.pts = [['a', x1, y1], ['b', x2, y2]]; return g; }
    if (d.type === 't') { g.pts = [['a', x1, y1], ['b', x2, y2]]; if (d.ext && x2 !== x1) { const k = (y2 - y1) / (x2 - x1), xe = x2 > x1 ? W : 0; g.xe = xe; g.ye = y2 + k * (xe - x2); } return g; }
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; g.pts = [['c11', x1, y1], ['c22', x2, y2], ['c12', x1, y2], ['c21', x2, y1], ['ep1', mx, y1], ['ep2', mx, y2], ['et1', x1, my], ['et2', x2, my]]; return g; }
  const segD = (xp, yp, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((xp - ax) * dx + (yp - ay) * dy) / L2)) : 0; return Math.hypot(xp - (ax + u * dx), yp - (ay + u * dy)); };
  // what the pointer is on: a handle ('a', 'b', a box corner 'c11' / 'c22' / 'c12' / 'c21' or edge 'ep1' / 'ep2' / 'et1' /
  // 'et2') within hTol px, else the body (the line, the box's inside or outline) within tol px, else null
  function drawHit(g, xp, yp, tol = 6, hTol = 7) { if (!g) return null; let best = null, bd = Infinity;
    for (const [k, x, y] of g.pts) { const dd = Math.hypot(xp - x, yp - y); if (dd <= hTol && dd < bd) { bd = dd; best = k; } } if (best) return best;
    if(g.type==='fbt')return (yp>=0&&yp<=g.H&&g.fibTimeLevels.some(({x})=>Math.abs(xp-x)<=tol))||
      (g.fibTimeTrend&&segD(xp,yp,g.x1,g.y1,g.x2,g.y2)<=tol)?'body':null;
    if(g.type==='call'){if(xp>=g.bx-tol&&xp<=g.bx+g.bw+tol&&yp>=g.by-tol&&yp<=g.by+g.bh+tol)return 'body';return segD(xp,yp,g.x1,g.y1,g.x2,g.y2)<=tol?'body':null;}
    if(g.type==='ft'||g.type==='cyc')return yp>=0&&yp<=g.H&&g.timeLevels.some(([,x])=>Math.abs(xp-x)<=tol)?'body':null;
    if(g.type==='reg'){
      if(!g.regPath)return null;
      for(let i=1;i<g.regPath.length;i++){const a=g.regPath[i-1],b=g.regPath[i];for(let n=1;n<=3;n++)if([a[0],b[0],a[n],b[n]].every(fin)&&segD(xp,yp,a[0],a[n],b[0],b[n])<=tol)return 'body';}
      return null;
    }
    if (g.type === 'h') return Math.abs(yp - g.y1) <= tol ? 'body' : null;
    if(g.type==='frvp')return yp>=0&&yp<=g.y2&&Math.min(Math.abs(xp-g.x1),Math.abs(xp-g.x2))<=tol?'body':null;
    if (g.type === 'v'||g.type==='avp') return Math.abs(xp - g.x1) <= tol && yp >= 0 && yp <= g.y2 ? 'body' : null;
    if (g.type === 'w') return null;   // the anchor's handle only (above): the curve is the page's
    if (g.type === 'b') return Math.abs(yp - g.y1) <= tol || (yp >= Math.min(g.yt, g.yb) && yp <= Math.max(g.yt, g.yb) && (Math.abs(yp - g.yt) <= tol || Math.abs(yp - g.yb) <= tol)) ? 'body' : null;
    if (g.type === 'c') { const ex = g.xe != null ? g.xe : g.x2, ey = g.ye != null ? g.ye : g.y2, eyo = g.yeo != null ? g.yeo : g.y2o;
      if (segD(xp, yp, g.x1, g.y1, ex, ey) <= tol || segD(xp, yp, g.x1, g.y1o, ex, eyo) <= tol) return 'body';
      const lo = Math.min(g.x1, ex), hi = Math.max(g.x1, ex); if (xp < lo || xp > hi || hi === lo) return null; const u = (xp - g.x1) / (ex - g.x1), ya = g.y1 + u * (ey - g.y1), yb = g.y1o + u * (eyo - g.y1o);
      return yp >= Math.min(ya, yb) && yp <= Math.max(ya, yb) ? 'body' : null; }
    if (g.type === 'cl') return Math.abs(yp - g.y1) <= tol || Math.abs(xp - g.x1) <= tol ? 'body' : null;
    if (g.type === 'tri') { const inside = (() => { const d1 = (xp - g.x2) * (g.y1 - g.y2) - (g.x1 - g.x2) * (yp - g.y2), d2 = (xp - g.x3) * (g.y2 - g.y3) - (g.x2 - g.x3) * (yp - g.y3), d3 = (xp - g.x1) * (g.y3 - g.y1) - (g.x3 - g.x1) * (yp - g.y1); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); })(); return inside || segD(xp, yp, g.x1, g.y1, g.x2, g.y2) <= tol || segD(xp, yp, g.x2, g.y2, g.x3, g.y3) <= tol || segD(xp, yp, g.x3, g.y3, g.x1, g.y1) <= tol ? 'body' : null; }
    if (g.type === 'pl') return xp >= g.x1 - 4 && xp <= g.x1 + 92 && yp >= g.y1 - 30 && yp <= g.y1 + 4 ? 'body' : null;
    if(CATALOG_TYPES.includes(g.type)){
      if(g.circle)return g.circle.radius>0&&Math.hypot(xp-g.circle.x,yp-g.circle.y)<=g.circle.radius+tol?'body':null;
      const edges=[...(g.edges||[]),...(g.median?[g.median,g.forkJoin]:[]),...(g.levelRays||[]).map(x=>x.edge)];
      if(edges.some(([a,b])=>segD(xp,yp,...a,...b)<=tol+(g.strokeWidth||0)/2))return 'body';
      const path=g.polygon||[];let inside=false;
      for(let i=0,j=path.length-1;i<path.length;j=i++){const [x,y]=path[i],[xx,yy]=path[j];if((y>yp)!==(yy>yp)&&xp<(xx-x)*(yp-y)/(yy-y)+x)inside=!inside;}
      return inside?'body':null;
    }
    if (g.type === 'pf') { const dx = (g.x2 + g.x3) / 2 - g.x1, dy = (g.y2 + g.y3) / 2 - g.y1, k = 80; for (const [px, py] of [[g.x1, g.y1], [g.x2, g.y2], [g.x3, g.y3]]) if (segD(xp, yp, px, py, px + dx * k, py + dy * k) <= tol) return 'body'; return segD(xp, yp, g.x2, g.y2, g.x3, g.y3) <= tol ? 'body' : null; }
    if (g.type === 'lp' || g.type === 'sp') return xp >= Math.min(g.x1, g.x2) - tol && xp <= Math.max(g.x1, g.x2) + tol && yp >= Math.min(g.y1, g.yt, g.ys) - tol && yp <= Math.max(g.y1, g.yt, g.ys) + tol ? 'body' : null;
    if (g.type === 'x') return xp >= g.x1 - tol && xp <= g.x2 + tol && yp >= g.y2 - tol && yp <= g.y1 + tol ? 'body' : null;
    if(g.type==='fibchannel')return g.fibChannel?.some(({a,b})=>segD(xp,yp,...a,...b)<=tol)?'body':null;
    if (g.type === 'f' || g.type === 'fe') {
      if (xp >= g.fx1 - tol && xp <= g.fx2 + tol && g.lv.some(([,y])=>Math.abs(yp-y)<=tol)) return 'body';
      if (g.noTrend) return null;
      return segD(xp,yp,g.x1,g.y1,g.x2,g.y2)<=tol || (g.type==='fe'&&segD(xp,yp,g.x2,g.y2,g.x3,g.y3)<=tol) ? 'body' : null;
    }
    if (['r','m','o','pr','dr','img'].includes(g.type)) return xp >= Math.min(g.x1, g.x2) - tol && xp <= Math.max(g.x1, g.x2) + tol && yp >= Math.min(g.y1, g.y2) - tol && yp <= Math.max(g.y1, g.y2) + tol ? 'body' : null;
    const ex = g.xe != null ? g.xe : g.x2, ey = g.ye != null ? g.ye : g.y2; return segD(xp, yp, g.xs ?? g.x1, g.ys ?? g.y1, ex, ey) <= tol ? 'body' : null; }
  // drag a handle to (t, p): a trend line's or ray's end, a box corner (both coordinates) or edge (one), a vertical line's time
  function drawResize(d, part, t, p) { const o = { ...d };
    if(vertexTool(d.type)){const index=/^vertex(\d+)$/.exec(part)?.[1];if(index!=null)o.vertices=d.vertices.map((q,i)=>i===+index?[fin(t)?t:q[0],fin(p)?p:q[1]]:q);return o;}
    if (d.type === 'h' || d.type === 'b') { if (fin(p)) o.price = p; return o; }
    if(d.type==='frvp'){if(fin(t)&&['a','b'].includes(part))o[part==='a'?'t1':'t2']=t;return o;}
    if (d.type === 'c' && part === 'o') { if (fin(t) && fin(p)) o.off = p - lineAt(d, t); return o; } if (d.type === 'v'||d.type==='avp') { if (fin(t)) o.t1 = t; return o; }
    if (d.type === 'lp' || d.type === 'sp') { if (part === 'a') { if (fin(t)) o.t1 = t; if (fin(p)) o.p1 = p; } else if (part === 'tp') { if (fin(p)) o.p2 = p; } else if (part === 'sl') { if (fin(p)) o.sl = p; } else if (part === 'e') { if (fin(t) && t > d.t1) o.t2 = t; } return o; }
    if (d.type==='doublecurve'&&part==='d'){if(fin(t))o.t4=t;if(fin(p))o.p4=p;return o;}
    if (THREE_ANCHOR_TYPES.includes(d.type)||d.type==='circle') { if (part === 'a') { if (fin(t)) o.t1 = t; if (fin(p)) o.p1 = p; } else if (part === 'b') { if (fin(t)) o.t2 = t; if (fin(p)) o.p2 = p; } else if (part === 'c'&&d.type!=='circle') { if (fin(t)&&d.type!=='flat') o.t3 = t; if (fin(p)) o.p3 = p; } return o; }
    if (d.type === 'pl' || d.type === 'cl') { if (fin(t)) o.t1 = t; if (fin(p)) o.p1 = p; return o; }
    const set = (tk, pk) => { if (tk && fin(t)) o[tk] = t; if (pk && fin(p)) o[pk] = p; };
    if (d.type==='ft'||d.type==='cyc'||d.type==='reg') { if (part==='a')set('t1',null);else if(part==='b')set('t2',null);return o; }
    if (d.type === 'dr') { if (part === 'a') set('t1','p1'); else if (part === 'b') set('t2',null); return o; }
    if (['ray','extended','pr','angle','info','gannbox','call'].includes(d.type)) { if (part === 'a') set('t1','p1'); else if (part === 'b') set('t2','p2'); return o; }
    if (['hr', 't', 'f', 'a', 'x', 'w', 'p', 'c'].includes(d.type)) { if (part === 'a') set('t1', 'p1'); else if (part === 'b' && ['t', 'f', 'a', 'p', 'c'].includes(d.type)) set('t2', 'p2'); return o; }
    ({ c11: () => set('t1', 'p1'), c22: () => set('t2', 'p2'), c12: () => set('t1', 'p2'), c21: () => set('t2', 'p1'), ep1: () => set(null, 'p1'), ep2: () => set(null, 'p2'), et1: () => set('t1', null), et2: () => set('t2', null) }[part] || (() => {}))(); return o; }
  // move the whole shape: every time through fT, every price through fP (the page maps them through pixels, so a move keeps
  // its shape on screen across weekend gaps)
  function drawMove(d, fT, fP) { const o = { ...d }; if(vertexTool(d.type))o.vertices=d.vertices.map(([t,p])=>[fT(t),fP(p)]); for (const k of ['t1', 't2', 't3', 't4']) if (fin(d[k])) o[k] = fT(d[k]); for (const k of ['p1', 'p2', 'p3', 'p4', 'price', 'sl']) if (fin(d[k])) o[k] = fP(d[k]); return o; }
  // the measured move's targets: the A-to-B move again from B (1:1) and 1.618 times it, at the time B + (B - A)
  function measuredMove(d) { const dp = d.p2 - d.p1, dt = d.t2 - d.t1; return { t: d.t2 + dt, one: d.p2 + dp, ext: d.p2 + dp * 1.618 }; }
  // bars from ta to tb: whole candles of the list (n replayed), extended at one per step past the last
  function barsBetween(bars, n, sec, ta, tb) { if (!n) return 0; const a = Math.min(ta, tb), b = Math.max(ta, tb), lb = (t) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time < t) lo = m + 1; else hi = m; } return lo; };
    const last = bars[n - 1].time, ix = (t) => t > last ? (n - 1) + Math.round((t - last) / sec) : lb(t); return ix(b) - ix(a); }
  // the optional label: the move from the first point to the second in price, %, bars (and the angle on screen for a line)
  function drawInfo(d, nBars, ang, dec = 2) { if (!['t', 'r', 'm','pr','dr'].includes(d.type)) return '';
    const count = `${nBars} bar${nBars === 1 ? '' : 's'}`;
    if (d.type === 'dr') {
      let seconds = Math.round(Math.abs(d.t2-d.t1));
      const parts = [[86400,'d'],[3600,'h'],[60,'m'],[1,'s']].flatMap(([unit,label])=>{const value=Math.floor(seconds/unit);seconds%=unit;return value?[`${value}${label}`]:[];});
      return `${count} · ${parts.slice(0,3).join(' ')||'0s'}`;
    }
    const dp = d.p2 - d.p1, pc = d.p1 ? dp / d.p1 * 100 : 0, sg = dp > 0 ? '+' : dp < 0 ? '−' : '';
    const change = `${sg}${Math.abs(dp).toFixed(dec)} (${sg}${Math.abs(pc).toFixed(2)}%)`;
    if (d.type === 'pr') return change;
    const s = `${change} · ${count}`; return d.type === 't' && fin(ang) ? `${s} · ${Math.round(ang)}°` : s; }

  // ---- split charts move together and share drawings (17 Nov 2026, owner: "on charts all should be synced moving same time
  // and when I draw in one should show on the others"). Each chart's view is a logical range (fractional bar index); charts
  // on other timeframes are matched by TIME, never by index. One convention for every chart (the page's timeToX): a candle's
  // start time sits at its index, a time inside a candle in proportion, a time in a gap (a weekend) at the next candle, and
  // before the first / past the last candle one index per timeframe step. bars = what the chart shows (n of them).
  function tfLogical(bars, n, sec, t) { if (!n || !fin(t) || !(sec > 0)) return null; const f = bars[0].time, last = bars[n - 1].time;
    if (t <= f) return (t - f) / sec; if (t >= last) return (n - 1) + (t - last) / sec;
    let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time < t) lo = m + 1; else hi = m; }
    if (bars[lo].time === t) return lo; const pv = bars[lo - 1]; return t < pv.time + sec ? lo - 1 + (t - pv.time) / sec : lo; }
  function tfTimeAt(bars, n, sec, lg) { if (!n || !fin(lg) || !(sec > 0)) return null; if (lg <= 0) return bars[0].time + lg * sec;
    if (lg >= n - 1) return bars[n - 1].time + (lg - (n - 1)) * sec; const i = Math.floor(lg); return bars[i].time + (lg - i) * sec; }
  // a view range { from, to } of one chart → the same time window as a range of another; src / dst = { bars, n, sec }
  function syncRange(src, dst, r) { if (!r) return null; const a = tfTimeAt(src.bars, src.n, src.sec, r.from), b = tfTimeAt(src.bars, src.n, src.sec, r.to);
    if (a == null || b == null) return null; const from = tfLogical(dst.bars, dst.n, dst.sec, a), to = tfLogical(dst.bars, dst.n, dst.sec, b);
    return from == null || to == null || !(to > from) ? null : { from, to }; }
  // the guard against charts echoing each other: a range change that equals the one just set on that chart (within tol bars,
  // within ms) is the echo of the sync, not the person moving it
  function syncEcho(exp, r, now, ms = 400, tol = 0.02) { return !!(exp && r && now - exp.at <= ms && Math.abs(r.from - exp.from) <= tol && Math.abs(r.to - exp.to) <= tol); }
  // the magnet on a chart of its own timeframe: the candle that holds t, only when it CLOSED by the replay moment T
  function closedBarAt(bars, n, sec, t, T) { if (!n || !fin(t)) return null; let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (bars[m].time <= t) lo = m + 1; else hi = m; }
    const b = bars[lo - 1]; return b && t < b.time + sec && b.time + sec <= T ? b : null; }

  // ---- the live coach's market events (17 Nov 2026, owner: "the live AI while backtesting needs to be more live") ----------------
  // Pure: what happened on the candles that CLOSED since the last look (never one that ends after the moment T), for the panel's
  // free notes and, the most important one, for the AI. st = the caller's memory between calls ({} the first time; it holds the
  // last moment looked at and what was already said). o = { positions, draw, draft: { key, since } | null }. Events:
  //   level   a close through, or a touch of, a drawn line / ray / box edge / trend line (lineAt at the candle's time)    imp 3 / 2
  //   stop / target   a close within 0.25R of an open position's stop (imp 3) or target (imp 2); said again after 0.5R away
  //   swing   a close through the last swing high / low (the coach's swing rule, 3 candles a side)                       imp 2
  //   session Asia, London or New York opens (the stats' UTC hours)                                                      imp 1
  //   big     a candle whose range is over 2x the ATR(14) of the candles before it                                       imp 2
  //   r       an open position's floating R crosses +1R (imp 3) or -0.5R (imp 2), once each per position
  //   draft   an order set up and not placed for 5 candles                                                               imp 1
  // At most the last LIVE_EV.look candles are read (a jump does not flood the panel); each event has t = its candle's close.
  const LIVE_EV = { near: 0.25, away: 0.5, big: 2, draftBars: 5, look: 3, swingK: 3 };
  function liveEvents(bars, sec, T, st, o = {}) {
    const out = [], n = closedBy(bars, sec, T); if (!st || n < 2) { if (st) st.T = T; return out; }
    const first = st.T == null ? n - 1 : Math.max(1, n - LIVE_EV.look), done = (b) => st.T != null && b.time + sec <= st.T;
    st.said = st.said || {}; st.posR = st.posR || {}; st.near = st.near || {};
    const say = (key, ev) => { if (st.said[key]) return; st.said[key] = 1; out.push(ev); };
    const draw = (o.draw || []).filter((d) => d && ['h', 'hr', 't', 'r'].includes(d.type));
    const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(2) : String(+v.toFixed(5)));
    for (let i = first; i < n; i++) { const b = bars[i], pv = bars[i - 1], t = b.time + sec; if (done(b)) continue;
      // drawn levels: the value of each at this candle's time
      draw.forEach((d, k) => { const lv = []; if (d.type === 'h') lv.push(['line', d.price]); else if (d.type === 'hr') { if (b.time >= d.t1) lv.push(['ray', d.p1]); }
        else if (d.type === 'r') { lv.push(['box top', Math.max(d.p1, d.p2)], ['box bottom', Math.min(d.p1, d.p2)]); } else if (d.t2 !== d.t1 || d.p2 === d.p1) lv.push(['trend line', lineAt(d, b.time)]);
        for (const [kind, v] of lv) { if (!(v > 0)) continue; const up = pv.close < v && b.close > v, dn = pv.close > v && b.close < v;
          if (up || dn) say(`lv${k}|${kind}|${b.time}`, { k: 'level', imp: 3, t, text: `Closed ${up ? 'above' : 'below'} your drawn ${kind} at ${fmt(v)}.` });
          else if (b.low <= v && b.high >= v) say(`lt${k}|${kind}|${b.time}`, { k: 'level', imp: 2, t, text: `Touched your drawn ${kind} at ${fmt(v)} and closed ${b.close >= v ? 'above' : 'below'} it.` }); } });
      // a fresh close through the last swing
      const sw = swingBreak(bars.slice(Math.max(0, i - 60), i + 1), LIVE_EV.swingK, 1);
      if (sw && sw.ago === 0) say(`sw|${b.time}`, { k: 'swing', imp: 2, t, text: `Closed ${sw.dir === 'up' ? 'above the last swing high' : 'below the last swing low'} at ${fmt(sw.level)}.` });
      // a session opens
      const h0 = new Date(pv.time * 1000).getUTCHours(), h1 = new Date(b.time * 1000).getUTCHours();
      if (sessOfHour(h0) !== sessOfHour(h1) && b.time - pv.time < 6 * 3600) say(`ss|${b.time}`, { k: 'session', imp: 1, t: b.time, text: `${sessOfHour(h1)} opens.` });
      // a big candle
      const a = atrOf(bars.slice(Math.max(0, i - 15), i)); if (a > 0 && b.high - b.low > LIVE_EV.big * a) say(`bg|${b.time}`, { k: 'big', imp: 2, t, text: `A big candle: its range is ${((b.high - b.low) / a).toFixed(1)}x the ATR, closing ${b.close >= b.open ? 'up' : 'down'}.` });
      // open positions: near the stop / target, floating R crossing +1R / -0.5R
      for (const p of o.positions || []) { if (!(p.r0 > 0) || !(p.openedAt <= b.time)) continue; const dir = p.side === 'buy' ? 1 : -1, R = (b.close - p.entry) * dir / p.r0, id = p.id;
        const ds = Math.abs(b.close - p.stop) / p.r0, dt = p.target != null ? Math.abs(p.target - b.close) / p.r0 : Infinity, nr = st.near[id] = st.near[id] || {};
        if (ds <= LIVE_EV.near && !nr.s) { nr.s = 1; out.push({ k: 'stop', imp: 3, t, text: `Price is within ${LIVE_EV.near}R of your ${p.side} stop at ${fmt(p.stop)}.` }); } else if (ds > LIVE_EV.away) nr.s = 0;
        if (dt <= LIVE_EV.near && !nr.t) { nr.t = 1; out.push({ k: 'target', imp: 2, t, text: `Price is within ${LIVE_EV.near}R of your ${p.side} target at ${fmt(p.target)}.` }); } else if (dt > LIVE_EV.away) nr.t = 0;
        const pr = st.posR[id] = st.posR[id] || {};
        if (R >= 1 && !pr.up) { pr.up = 1; out.push({ k: 'r', imp: 3, t, text: `Your ${p.side} is ${R.toFixed(2)}R in profit.` }); }
        if (R <= -0.5 && !pr.dn) { pr.dn = 1; out.push({ k: 'r', imp: 2, t, text: `Your ${p.side} is ${R.toFixed(2)}R against you.` }); } } }
    // an order set up and not placed for a while
    const dr = o.draft; if (dr && dr.key && dr.since > 0) { const waited = Math.floor((T - dr.since) / sec); if (waited >= LIVE_EV.draftBars) say(`dr|${dr.key}`, { k: 'draft', imp: 1, t: T, text: `An order has been set up for ${waited} candles and not placed.` }); }
    st.T = T; return out;
  }
  const BT = { FIRMS, trades, executionCost, newAccount, units, place, cancel, close, closePartial, trail, onBar, equity, pnl, stats, holdSec, durText, byDay, dayKey, newChallenge, evaluate, monteCarlo, bestRisk, r2,
    TF_SECS, tfMoment, tfHold, tfPlan, tfFineSec, tfWindow, tfPart, tfEnter, tfSeat, tfUnseat, tfNext, advance, tfResume, tfStamp, tfProgress, sessionName, sessionLabel, plainDay, plainWhen, plainClock,
    COACH, lensSay, closedBy, bucketBars, trendOf, atrOf, swingBreak, coachCtx, coachDraw, lineAt, coachSentence, coachStop, coachFlags, coachSplits,
    GRADES, gatherSessions, exitCf, coachLeaks, coachPatterns, patternMatch, planNorm, planCheck, planAdherence, coachDebrief,
    DRAW_TYPES, DRAW_COLS, PIC_MAX, picOf, patternPivots, vertexTool, VERTEX_LIMIT, strokeTool, STROKE_LIMIT, strokeAppearance, gannBoxStyle, CATALOG_TYPES, THREE_ANCHOR_TYPES, FORK_TYPES, CHANNEL_TYPES, CATALOG_DEFAULTS, catalogStyle, catalogLevels, anchoredVWAP, anchoredStyle, anchoredProfile, fixedRangeProfile, drawingIntervals, drawingVisible, POS_VISIBILITY, POS_VISIBILITY_MAX, POS_VISIBILITY_SPECIAL, POSSTYLE_DEFAULTS, POS_STAT_FIELDS, positionStyle, positionVisible, positionInputs, positionMetrics, positionTickPrice, positionOutcome, positionRightEdgeReference, INFO_METRICS, infoLine, FIB_LEVELS, REG_SOURCES, fibTimeIndices, regressionTrend, fibRows, fibLineStyle, fibPrice, fibLabel, TEXT_PX, measuredMove, drawNorm, drawSnap, drawGeom, drawHit, drawResize, drawMove, barsBetween, drawInfo, tfLogical, tfTimeAt, syncRange, syncEcho, closedBarAt, LIVE_EV, liveEvents };
  if (typeof module !== 'undefined' && module.exports) module.exports = BT; else root.BT = BT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
