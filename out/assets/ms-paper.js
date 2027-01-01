/* Paper trading account on the Desk's charts (18 Nov 2026, owner: "they should be able to have a paper trade account there to
   practise that shows its stats"). Practice only: nothing here reaches the council, the demo mirror, a broker or the server; the
   account lives in this browser (localStorage ms-paper-<account>). Every order carries a stop on its losing side (the engine
   refuses one without). Positions are checked on each CLOSED one-minute candle of their market with ChronosTrade's own engine
   (assets/backtest-engine.js: fills, stop first when one candle holds both, gaps at the open); a market the page is not showing
   is caught up from its one-minute candles when the page loads and every minute while it has open positions or orders. */
(function (root) {
  'use strict';
  const BT = () => root.BT;
  const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
  const RISKS = [0.25, 0.5, 1, 2];
  const START = 10000;

  // a fresh account: $10,000, 1 % risk a trade, target 2R, stop 1 ATR of the 15-minute chart
  function fresh(start = START) { return { v: 1, start, risk: 1, tgtR: 2, stopAtr: 1, made: Math.floor(Date.now() / 1000), acct: BT().newAccount(start), last: {} }; }
  function norm(s) {
    if (!s || s.v !== 1 || !s.acct || !Array.isArray(s.acct.positions)) return null;
    const a = s.acct; a.orders = Array.isArray(a.orders) ? a.orders : []; a.closed = Array.isArray(a.closed) ? a.closed : [];
    // a record without a stop on its losing side is dropped (never a trade without a stop)
    const ok = (p) => p && p.mk && Number.isFinite(p.stop) && p.stop > 0 && (p.side === 'buy' ? p.stop < (p.entry ?? p.price) || p.beMoved : p.stop > (p.entry ?? p.price) || p.beMoved);
    a.positions = a.positions.filter((p) => ok(p) && p.r0 > 0); a.orders = a.orders.filter(ok);
    s.risk = RISKS.includes(+s.risk) ? +s.risk : 1; s.tgtR = [0, 1, 1.5, 2, 3].includes(+s.tgtR) ? +s.tgtR : 2; s.stopAtr = [0.5, 1, 1.5, 2].includes(+s.stopAtr) ? +s.stopAtr : 1; s.last = s.last || {};
    return s;
  }

  // size in the market's own words from engine units (the engine's units make P&L in dollars: risk / stop distance)
  function sizeText(I, units, entry) {
    if (!I) return '';
    if (I.size === 'fx') return r2(units / 1e5, 2) + ' lot';
    if (I.size === 'fxquote') return r2(units * entry / 1e5, 2) + ' lot';
    if (I.size === 'cross') { const u2 = window.msQuoteUsd && window.msQuoteUsd(I); return u2 ? r2(units / (1e5 * u2), 2) + ' lot' : 'size once the rate loads'; }   // engine units are dollars a price unit
    if (I.size === 'futures') return r2(units / I.pv, 2) + ' ' + I.unit;   // contracts: one moves pv dollars a point
    if (I.size === 'gold') return r2(units, 2) + ' oz';
    if (I.quote) { const u2 = window.msQuoteUsd && window.msQuoteUsd(I); if (!u2) return 'size once the rate loads'; units /= u2; }   // priced in another currency
    return r2(units, units < 10 ? 4 : 2) + ' ' + (I.unit || 'units');
  }

  // one market's closed one-minute candles (UTC, ascending) through the engine: every position and order of that market is
  // checked only on candles that started after it was placed (`chk`), each candle once. Returns the engine's events.
  function process(acct, mk, bars, now) {
    const out = []; if (!bars || !bars.length) return out;
    for (const b of bars) {
      if (!(b.time + 60 <= now)) break;   // only closed candles
      const pos = acct.positions.filter((p) => p.mk === mk && b.time > p.chk), ord = acct.orders.filter((o) => o.mk === mk && b.time > o.chk);
      if (!pos.length && !ord.length) continue;
      const sub = { ...acct, positions: pos.slice(), orders: ord.slice(), closed: [] };
      const ev = BT().onBar(sub, b);
      for (const e of ev) { if (e.pos) { e.pos.mk = mk; e.pos.chk = b.time; } if (e.trade) e.trade.mk = mk; out.push(e); }
      const keepP = new Set(sub.positions), keepO = new Set(sub.orders);
      acct.balance = sub.balance; acct.nextId = sub.nextId;
      acct.positions = acct.positions.filter((p) => !(p.mk === mk && b.time > p.chk) || keepP.has(p)).concat(sub.positions.filter((p) => !pos.includes(p)));
      acct.orders = acct.orders.filter((o) => !(o.mk === mk && b.time > o.chk) || keepO.has(o));
      acct.closed.push(...sub.closed);
      for (const p of acct.positions) if (p.mk === mk && pos.includes(p)) p.chk = b.time;
      for (const o of acct.orders) if (o.mk === mk && ord.includes(o)) o.chk = b.time;
    }
    return out;
  }

  // order from the panel: side, price now, stop, target, risk %, optional resting price. Throws in words when something is off.
  function order(s, mk, o, now) {
    const px = +o.price, stop = o.stop === '' || o.stop == null ? NaN : +o.stop, tgt = o.target === '' || o.target == null ? null : +o.target, at = o.at === '' || o.at == null ? null : +o.at;
    if (!(px > 0)) throw new Error('No live price yet for this market.');
    if (!Number.isFinite(stop) || !(stop > 0)) throw new Error('Every trade needs a stop: a price above zero.');   // a stop at or under zero is no stop
    if (at != null && !(at > 0)) throw new Error('Write the entry as a price above zero.');
    const entry = at != null ? at : px, dir = o.side === 'buy' ? 1 : -1;
    if ((stop - entry) * dir >= 0) throw new Error(`The stop must be ${dir === 1 ? 'below' : 'above'} the entry.`);
    if (tgt != null && (tgt - entry) * dir <= 0) throw new Error(`The target must be ${dir === 1 ? 'above' : 'below'} the entry.`);
    const risk = s.acct.balance * s.risk / 100, units = BT().units(risk, entry, stop);
    if (!(units > 0)) throw new Error('The stop is too close to the entry.');
    const type = at == null ? 'market' : (at - px) * dir < 0 ? 'limit' : 'stop';
    const rec = BT().place(s.acct, { side: o.side, type, price: entry, stop, target: tgt, units, note: o.note || '' }, now);
    rec.mk = mk; rec.chk = Math.floor(now / 60) * 60; return rec;
  }

  // a hand edit of an open position's stop: a real price (above zero) on the stop's side of the price now; without a price for the
  // market nothing can be checked, so nothing is changed. Returns the words of the refusal, or null when the stop may be set.
  function stopEdit(p, v, cur) {
    if (v == null || !Number.isFinite(v) || !(v > 0)) return 'Every trade needs a stop: a price above zero.';
    const dir = p.side === 'buy' ? 1 : -1;
    if (!(cur > 0)) return 'No price for that market yet: the stop stays where it is.';
    if ((v - cur) * dir >= 0) return `The stop must be ${dir === 1 ? 'below' : 'above'} the price now.`;
    return null;
  }
  // is a position behind: are there minutes since its last check that nobody has looked at? The price the page holds for it is then an old
  // one, and its stop may have been hit in between, so it is not closed or changed by hand before the catch-up (23 Dec 2026: a trade
  // closed by hand while another market's candles could not be read was booked at the last price stored, days old). The market on the
  // chart: until its candles are in and reach back to the check; another market: more than 15 minutes since the check.
  function behind(p, own, paneOk, t) { return own ? !paneOk : t - p.chk > 900; }
  // which windows of one-minute candles a catch-up reads (20 Nov 2026): from `from` to `to` in steps of `step` seconds, at most
  // `max` of them a pass (the candle proxy answers at most 5,000 candles a request and keeps the END of a longer window, so one
  // long request skipped the start: a stop hit there was booked days later at another price)
  function windows(from, to, step = 4000 * 60, max = 12) { const out = []; for (let a = from; a < to && out.length < max; a += step) out.push([a, Math.min(to, a + step)]); return out; }

  // where the last unbroken run of one-minute candles starts (23 Dec 2026): a hole of more than five minutes (a hidden tab, a feed that
  // stopped, a closed market) is read by the catch-up before the candles after it count. Times ascending; null = no candles.
  function runFrom(bars, hole = 300) { let i = bars.length - 1; if (i < 0) return null; while (i > 0 && bars[i].time - bars[i - 1].time <= hole) i--; return bars[i].time; }
  // is a price too old to trade at: its one-minute candle started more than 15 minutes ago (a closed market, a feed that stopped)
  function oldPrice(at, t) { return at != null && t - at > 900; }

  const stats = (s) => BT().stats(s.acct.closed, s.start);
  const floating = (s, pxOf) => r2(s.acct.positions.reduce((t, p) => { const px = pxOf(p.mk); return t + (px > 0 ? BT().pnl(p, px) : 0); }, 0));

  const PP = { RISKS, START, fresh, norm, sizeText, process, order, stats, floating, stopEdit, windows, behind, runFrom, oldPrice };
  if (typeof module !== 'undefined' && module.exports) { module.exports = PP; return; }
  root.MS_PAPER = PP;

  // ---- the page ------------------------------------------------------------------------------------------------------
  const H = () => root.msPaperHost;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v, sign) => (v == null || !Number.isFinite(v) ? '—' : (sign && v > 0 ? '+' : v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const rTxt = (v) => (v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + 'R');
  let S = null, KEY = null, D = null, LINES = [], LAST = {}, busy = false, tmr = null;

  const accountHint = () => { try { const a = JSON.parse(localStorage.getItem('ms-acct') || 'null'); return a && a.u ? String(a.u) : null; } catch (e) { return null; } };
  // A signed-in chart opened directly may not have the Desk's storage hint.
  // The page account owns this ledger. A conflicting hint, or a later logout,
  // must never let a stale companion button act across sessions.
  let seenUser = null, sessionChanged = false;
  function who() {
    const hint = accountHint(), owner = H()?.account;
    if (seenUser && hint !== seenUser || owner && hint && hint !== owner) sessionChanged = true;
    if (hint) seenUser = hint;
    return owner || hint;
  }
  function load() { KEY = 'ms-paper-' + (who() || 'me'); try { S = norm(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = null; } if (!S) S = fresh(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { setTimeout(() => msg('This browser could not save the paper account (its storage is full or off): the last change is lost when the page closes.', true), 0); } }
  const dec = (mk) => { const I = H().insts[mk]; return I ? I.dec ?? 2 : 2; };
  const fp = (v, mk) => (v == null || !Number.isFinite(+v) ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: dec(mk), maximumFractionDigits: dec(mk) }));
  const label = (mk) => (H().insts[mk] || {}).label || mk;
  const now = () => Math.floor(Date.now() / 1000);
  // the page's own one-minute candles in UTC (the charts add the time zone; the prices are what the charts show)
  const m1 = () => H().m1().map((b) => ({ time: b.time - H().TZ, open: b.open, high: b.high, low: b.low, close: b.close }));
  const livePx = () => { const b = H().m1(); return b.length ? b[b.length - 1].close : null; };
  // when that price was made (null = not known), and the refusal when it is too old to trade at
  const pxAt = (mk) => { if (mk === H().key) { const b = H().m1(); return b.length ? b[b.length - 1].time - H().TZ : null; } return (S.lastAt || {})[mk] ?? null; };
  const shut = (mk) => { const at = pxAt(mk); if (!oldPrice(at, now())) return false;
    msg(`${label(mk)} has had no new price since ${new Date(at * 1000).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}: the market is closed or its prices stopped. Nothing is traded at an old price.`, true); return true; };
  const pxOf = (mk) => (mk === H().key ? livePx() : LAST[mk] ?? S.last[mk] ?? null);

  // the oldest candle still to check for a market's open positions and resting orders (null = nothing open there)
  const dueFrom = (mk) => { const a = S.acct.positions.concat(S.acct.orders).filter((p) => p.mk === mk).map((p) => p.chk); return a.length ? Math.min(...a) + 60 : null; };
  // the page's one-minute pane reaches back about a day. A position left open for longer (the page was closed) has candles the
  // pane does not hold: checking it on the pane alone booked a stop hit days ago at the first candle the pane has, as a gap, at
  // another price (-2.6R for a -1R stop). Such a position waits for the catch-up, which reads the candles in between (20 Nov 2026).
  const paneGap = () => { const b = H().m1(), from = dueFrom(H().key); return from != null && b.length > 0 && runFrom(b) - H().TZ > from; };
  function tick() {
    if (!S || !H()) return;
    const gap = paneGap(), ev = gap ? [] : process(S.acct, H().key, m1(), now()); const px = livePx(); if (px > 0) { S.last[H().key] = px; (S.lastAt = S.lastAt || {})[H().key] = pxAt(H().key); }
    if (D && D.mk !== H().key) { msg(`The ${label(D.mk)} order was not placed: the chart shows ${label(H().key)} now.`); D = null; }   // its stop and target are another market's prices
    if (gap && !busy && Date.now() - tried > 15e3) catchUp();
    if (ev.length) { save(); say(ev); }
    try { marks(); } catch (e) {}
    // the draft follows the price only while the panel can show it: with a field or a select of the panel in hand the screen is
    // not redrawn, and the order is placed with the numbers on the screen
    if (D) { D.price = px; const ae = document.activeElement, held = $('ms-pp') && $('ms-pp').contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName); if (D.follow && !held) { setDraftDefaults(false); } }
    if (chartsKey() !== CK) lines();
    draw();
  }
  // Catch-up: another market's open positions, and this market's when the pane does not reach back to them. The candles are
  // read window by window from the oldest one still to check (`windows`), each window through the engine in order; a window the
  // candle service answered whole (`bars.whole`: an empty one too, a weekend) moves the check on to its end, a failed read
  // stops the pass and the next one starts there again. Never a guess: no candle, no fill and no exit.
  let tried = 0;
  async function catchUp() {
    if (!S || !H() || busy) return; const own = H().key, mks = [...new Set(S.acct.positions.concat(S.acct.orders).map((p) => p.mk))].filter((mk) => H().insts[mk] && (mk !== own || paneGap()));
    if (!mks.length) return; busy = true; tried = Date.now();
    try { for (const mk of mks) { const from = dueFrom(mk); if (from == null) continue;
      // this market: up to where the pane starts (the pane takes over there); another market: up to now
      const pane0 = mk === own && H().m1().length ? runFrom(H().m1()) - H().TZ : null, to = pane0 != null ? pane0 : now();
      for (const [a, z] of windows(from, to)) {
        let bars = null; try { bars = await H().since(mk, a, z); } catch (e) { bars = null; }
        if (!Array.isArray(bars)) break; const whole = !!bars.whole;
        bars = bars.filter((b) => b.time >= a && (!whole || b.time < z)).sort((x, y) => x.time - y.time);
        if (bars.length) { LAST[mk] = bars[bars.length - 1].close; S.last[mk] = LAST[mk]; (S.lastAt = S.lastAt || {})[mk] = bars[bars.length - 1].time; const ev = process(S.acct, mk, bars, now()); if (ev.length) say(ev); }
        if (!whole) {   // a source that cannot say it answered the whole window: one read a pass, as before; the pane takes over after it
          if (pane0 != null) for (const p of S.acct.positions.concat(S.acct.orders)) if (p.mk === mk && p.chk < pane0 - 60) p.chk = pane0 - 60;
          save(); break; }
        const upto = Math.floor(Math.min(z, now() - 180) / 60) * 60 - 60;   // every candle that started before the window's end is done (the newest minutes are left to the next look)
        for (const p of S.acct.positions.concat(S.acct.orders)) if (p.mk === mk && p.chk < upto) p.chk = upto;
        save(); if (dueFrom(mk) == null) break; } }
    } finally { busy = false; draw(); }
  }
  function say(ev) {
    const t = ev.filter((e) => e.kind === 'close').map((e) => `${label(e.trade.mk)} ${e.trade.side} closed at ${fp(e.trade.exit, e.trade.mk)} (${e.trade.reason}): ${rTxt(e.trade.R)}, ${money(e.trade.net, true)}`)
      .concat(ev.filter((e) => e.kind === 'fill').map((e) => `${label(e.pos.mk)} ${e.pos.side} order filled at ${fp(e.pos.entry, e.pos.mk)}`));
    if (t.length) msg(t.join(' · '));
  }

  // ---- the draft: Buy / Sell set up an order with its stop and target drawn on every chart of this market ----------------
  function atr() { const b = H().atr(); const a = b && b.length > 15 ? BT().atrOf(b, 14) : null; return a > 0 ? a : null; }
  function setDraftDefaults(all) {
    const px = livePx(); if (!(px > 0)) return; const a = atr() || px * 0.002, dir = D.side === 'buy' ? 1 : -1, e = D.at != null ? D.at : px;
    D.price = px;
    if (all || D.follow) { D.stop = +(e - dir * a * S.stopAtr).toFixed(dec(H().key)); D.target = S.tgtR ? +(e + dir * Math.abs(e - D.stop) * S.tgtR).toFixed(dec(H().key)) : null; }
  }
  function draft(side) { if (!(livePx() > 0)) { msg('No live price yet: wait for the chart to load.'); return; } D = { side, mk: H().key, at: null, follow: true, touched: false }; setDraftDefaults(true); open(true); draw(true); }
  function place() {
    if (!D) return; if (D.mk !== H().key) { tick(); return; }
    if (D.at == null && shut(D.mk)) return;   // an order at a price may rest in a closed market
    try { const r = order(S, H().key, { side: D.side, price: livePx(), stop: D.stop, target: D.target, at: D.at }, now()); save(); D = null;
      msg(r.entry != null ? `${label(H().key)} ${r.side} opened at ${fp(r.entry, H().key)}, stop ${fp(r.stop, H().key)}${r.target != null ? `, target ${fp(r.target, H().key)}` : ''}.` : `${r.type === 'limit' ? 'Limit' : 'Stop'} ${r.side} order resting at ${fp(r.price, H().key)}.`);
    } catch (e) { msg(e.message, true); }
    draw();
  }
  // the panel's one line of news ("opened at …", "closed at …: +1.20R", a refusal). It is kept here and drawn with the panel: the
  // panel is rebuilt after every order and close, which wiped the line the moment it was written (20 Nov 2026)
  let LIVE = { t: '', bad: false };
  function msg(t, bad) { LIVE = { t: String(t ?? ''), bad: !!bad }; const el = $('ms-pp-live'); if (el) { el.textContent = LIVE.t; el.classList.toggle('bad', LIVE.bad); } }

  // ---- lines on the charts of this market ------------------------------------------------------------------------------
  // which charts show this market now: a chart made later (one chart on any timeframe, Split's right chart, Markets side by
  // side) or one whose market changed gets or loses the lines on the next look (20 Nov 2026)
  let CK = '';
  const chartsKey = () => (root.msCharts ? root.msCharts.list.map((c) => c.id + ':' + c.market()).join('|') : '');
  function lines() {
    for (const l of LINES) { try { l.s.removePriceLine(l.l); } catch (e) {} } LINES = []; CK = chartsKey();
    const L = root.msCharts ? root.msCharts.list.filter((c) => c.market() === H().key) : [], cs = getComputedStyle(document.documentElement);
    const col = (n, d) => cs.getPropertyValue(n).trim() || d, up = col('--buy', '#2fbf8f'), dn = col('--sell', '#f2576f'), ink = col('--au-ink-2', '#9aa0a6');
    const add = (price, color, title, style) => { if (!Number.isFinite(price)) return; for (const c of L) { try { LINES.push({ s: c.series, l: c.series.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title }) }); } catch (e) {} } };
    for (const p of S.acct.positions.filter((x) => x.mk === H().key)) { add(p.entry, ink, `${p.side === 'buy' ? 'Buy' : 'Sell'} #${p.id}`, 0); add(p.stop, dn, `SL #${p.id}`, 2); if (p.target != null) add(p.target, up, `TP #${p.id}`, 2); }
    for (const o of S.acct.orders.filter((x) => x.mk === H().key)) { add(o.price, ink, `${o.type} ${o.side} #${o.id}`, 1); add(o.stop, dn, `SL #${o.id}`, 3); if (o.target != null) add(o.target, up, `TP #${o.id}`, 3); }
    if (D) { if (D.at != null) add(D.at, ink, `${D.side === 'buy' ? 'Buy' : 'Sell'} at`, 1); add(D.stop, dn, 'Stop (draft)', 1); if (D.target != null) add(D.target, up, 'Target (draft)', 1); }
  }

  // ---- the panel -------------------------------------------------------------------------------------------------------
  // Three rules of the redraw (20 Nov 2026). (1) A press in progress is never redrawn under: the panel is rebuilt as HTML, so a
  // rebuild between the press and its release replaced the button and the click was lost (type a stop, click Place: nothing).
  // (2) A change the member just made is always shown (`force`), also while a field or a select has the focus: the order is
  // placed from the draft, so the screen must never show another stop than the draft holds. (3) The focus stays where it was.
  let sig = '', pressing = 0, pend = false;   // pressing = when the press began (a press never ended, 4 s on, no longer counts)
  function draw(force) {
    const el = $('ms-pp'); if (!el || !S) return;
    if (pressing && Date.now() - pressing < 4000) { pend = true; return; }
    const st = stats(S), fl = floating(S, pxOf), eq = r2(S.acct.balance + fl), mk = H().key, px = livePx();
    const k = JSON.stringify([(D ? [mk] : []).concat(S.acct.positions.map((p) => p.mk), S.acct.orders.map((o) => o.mk)).map((m) => { const I = H().insts[m]; return I && (I.size === 'cross' || I.quote && I.size === 'units') ? !!(root.msQuoteUsd && root.msQuoteUsd(I)) : 0; }), S.acct.balance, S.acct.positions.map((p) => [p.id, p.stop, p.target, p.units]), S.acct.orders.map((o) => o.id), S.acct.closed.length, D && [D.side, D.stop, D.target, D.at], S.risk, S.tgtR, S.stopAtr, el.dataset.open]);
    const eqEl = $('ms-pp-eq'); if (eqEl) eqEl.textContent = money(eq);
    const ae = document.activeElement, typing = el.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName);
    if (k === sig || (typing && !force)) { live(fl, eq); return; } sig = k;
    const keep = typing ? (ae.id ? '#' + ae.id : ae.dataset.ed ? `.pp-ed[data-ed="${ae.dataset.ed}"][data-id="${ae.dataset.id}"]` : null) : null;
    const pct = (eq - S.start) / S.start * 100, risk$ = S.acct.balance * S.risk / 100;
    const dRow = D ? (() => { const e = D.at != null ? D.at : px, dist = Math.abs(e - D.stop), rr = D.target != null && dist > 0 ? Math.abs(D.target - e) / dist : null, u = dist > 0 ? risk$ / dist : 0;
      return `<div class="pp-draft ${D.side}" role="group" aria-label="Order being set up">
        <b class="pp-dside">${D.side === 'buy' ? 'Buy' : 'Sell'} ${esc(label(mk))}</b>
        <label>Entry <input id="pp-at" inputmode="decimal" placeholder="Market ${esc(fp(px, mk))}" value="${D.at != null ? D.at : ''}" aria-label="Entry price, empty for market"></label>
        <label>Stop <input id="pp-sl" inputmode="decimal" value="${D.stop}" aria-label="Stop price"></label>
        <label>Target <input id="pp-tp" inputmode="decimal" value="${D.target ?? ''}" placeholder="none" aria-label="Target price, empty for none"></label>
        <span class="pp-dsum">Risk ${money(risk$)} (${S.risk}%) · ${esc(sizeText(H().insts[mk], u, e))}${rr != null ? ` · R:R ${rr.toFixed(2)}` : ''}</span>
        <span class="pp-dsum pp-real">${root.TradeLab ? esc((root.TradeLab.costLine(root.TradeLab.cost({ mk, side: D.side, entry: e, stop: D.stop, risk: risk$ })) || '').replace(/^Costs/, 'At a broker this costs')) : ''}</span><span class="pp-dsum pp-ag" id="pp-ag" aria-live="polite">${esc(AG.k === agKey(mk, e) ? AG.t : '')}</span>
        <button type="button" class="pp-go ${D.side}" id="pp-place">Place ${D.side}</button><button type="button" class="pp-q" id="pp-cancel">Cancel</button></div>`; })() : '';
    const rows = S.acct.positions.map((p) => { const cur = pxOf(p.mk), pl = cur > 0 ? BT().pnl(p, cur) : null, R = cur > 0 ? (cur - p.entry) * (p.side === 'buy' ? 1 : -1) / p.r0 : null;
      return `<tr><td><b>${esc(label(p.mk))}</b> <span class="pp-s ${p.side}">${p.side}</span></td><td class="n">${fp(p.entry, p.mk)}</td>
        <td class="n"><input class="pp-ed" data-ed="stop" data-id="${p.id}" value="${p.stop}" aria-label="Stop of trade ${p.id}"></td><td class="n"><input class="pp-ed" data-ed="target" data-id="${p.id}" value="${p.target ?? ''}" placeholder="none" aria-label="Target of trade ${p.id}"></td>
        <td class="n">${esc(sizeText(H().insts[p.mk], p.units, p.entry))}</td><td class="n pp-fl ${pl > 0 ? 'up' : pl < 0 ? 'dn' : ''}" data-fl="${p.id}">${money(pl, true)} <small>${rTxt(R)}</small></td>
        <td class="pp-act"><button type="button" data-a="be" data-id="${p.id}" title="Move the stop to the entry (only when the trade is in profit)">BE</button><button type="button" data-a="half" data-id="${p.id}" title="Close half at the price now">½</button><button type="button" data-a="close" data-id="${p.id}">Close</button></td></tr>`; }).join('')
      + S.acct.orders.map((o) => `<tr class="pp-ord"><td><b>${esc(label(o.mk))}</b> <span class="pp-s ${o.side}">${o.type} ${o.side}</span></td><td class="n">${fp(o.price, o.mk)}</td><td class="n">${fp(o.stop, o.mk)}</td><td class="n">${fp(o.target, o.mk)}</td><td class="n">${esc(sizeText(H().insts[o.mk], o.units, o.price))}</td><td class="n">waiting</td><td class="pp-act"><button type="button" data-a="cancel" data-id="${o.id}">Cancel</button></td></tr>`).join('');
    const T = BT().trades(S.acct.closed).slice().reverse();
    const hist = T.slice(0, 50).map((t) => `<tr><td>${esc(new Date(t.closedAt * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td><b>${esc(label(t.mk))}</b> <span class="pp-s ${t.side}">${t.side}</span></td><td class="n">${fp(t.entry, t.mk)} → ${fp(t.exit, t.mk)}</td><td>${esc(t.reason)}</td><td class="n ${t.R > 0 ? 'up' : t.R < 0 ? 'dn' : ''}">${rTxt(t.R)}</td><td class="n ${t.net > 0 ? 'up' : t.net < 0 ? 'dn' : ''}">${money(t.net, true)}</td></tr>`).join('');
    const tile = (l, v, cl = '', tip = '') => `<div class="pp-t"${tip ? ` title="${esc(tip)}"` : ''}><small>${l}</small><b class="${cl}">${v}</b></div>`;
    const few = st.n < 20 ? `<p class="pp-few">${st.n} closed trade${st.n === 1 ? '' : 's'}: under 20 is too few to judge a method.</p>` : '';
    el.innerHTML = `<div class="pp-h"><div class="pp-ttl"><b>Paper account</b><small>Practice only · in this browser · fills at the chart's price, no costs</small></div>
      <div class="pp-big"><span><small>Equity</small><b id="pp-eqv">${money(eq)}</b></span><span><small>Floating</small><b id="pp-flv" class="${fl > 0 ? 'up' : fl < 0 ? 'dn' : ''}">${money(fl, true)}</b></span><span><small>Return</small><b class="${pct > 0 ? 'up' : pct < 0 ? 'dn' : ''}">${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%</b></span></div>
      <div class="pp-trade"><button type="button" class="pp-go sell" id="pp-sell" title="Sell ${esc(label(mk))} (stop and target set for you)">Sell</button><span class="pp-px" id="pp-px">${esc(fp(px, mk))}</span><button type="button" class="pp-go buy" id="pp-buy" title="Buy ${esc(label(mk))} (stop and target set for you)">Buy</button></div>
      <div class="pp-set"><label>Risk <select id="pp-risk">${RISKS.map((r) => `<option value="${r}"${r === S.risk ? ' selected' : ''}>${r}%</option>`).join('')}</select></label>
      <label>Stop <select id="pp-satr">${[0.5, 1, 1.5, 2].map((r) => `<option value="${r}"${r === S.stopAtr ? ' selected' : ''}>${r} ATR</option>`).join('')}</select></label>
      <label>Target <select id="pp-tgt">${[0, 1, 1.5, 2, 3].map((r) => `<option value="${r}"${r === S.tgtR ? ' selected' : ''}>${r ? r + 'R' : 'none'}</option>`).join('')}</select></label></div>
      <button type="button" class="pp-tog" id="pp-tog" aria-expanded="${el.dataset.open === '1'}" aria-controls="pp-body">${el.dataset.open === '1' ? 'Hide' : 'Stats and history'}</button></div>
      ${dRow}<p class="pp-live${LIVE.bad ? ' bad' : ''}" id="ms-pp-live" role="status" aria-live="polite">${esc(LIVE.t)}</p>
      ${rows ? `<div class="pp-tw"><table class="pp-tbl"><thead><tr><th>Open</th><th class="n">Entry</th><th class="n">Stop</th><th class="n">Target</th><th class="n">Size</th><th class="n">P&amp;L</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <div class="pp-body" id="pp-body"${el.dataset.open === '1' ? '' : ' hidden'}>
        <div class="pp-tiles">${tile('Balance', money(S.acct.balance))}${tile('Net P&amp;L', money(st.net, true), st.net > 0 ? 'up' : st.net < 0 ? 'dn' : '')}${tile('Trades', st.n)}${tile('Win rate', st.winRate == null ? '—' : Math.round(st.winRate * 100) + '%')}
        ${tile('Profit factor', st.profitFactor == null ? '—' : st.profitFactor === Infinity ? '∞' : st.profitFactor.toFixed(2), '', 'Money won ÷ money lost')}${tile('Avg R', rTxt(st.avgR), st.avgR > 0 ? 'up' : st.avgR < 0 ? 'dn' : '', 'Average result in units of the risk taken')}
        ${tile('Expectancy', money(st.expectancy, true), '', 'Average net a trade')}${tile('Max drawdown', st.n ? money(-st.maxDD) + ` <small>${st.maxDDPct}%</small>` : '—')}${tile('Best / worst', st.n ? `${money(st.best, true)} / ${money(st.worst, true)}` : '—')}${tile('Streaks', st.n ? `${st.bestStreak} won · ${st.worstStreak} lost` : '—')}${tile('Avg hold', st.n ? BT().durText(st.holdAvgSec) : '—')}</div>
        ${few}${curve(st)}
        ${hist ? `<div class="pp-tw"><table class="pp-tbl"><thead><tr><th>Closed</th><th>Market</th><th class="n">Entry → exit</th><th>Exit</th><th class="n">R</th><th class="n">Net</th></tr></thead><tbody>${hist}</tbody></table></div>${T.length > 50 ? `<p class="pp-few">The latest 50 of ${T.length} trades.</p>` : ''}` : '<p class="pp-few">No closed trades yet. Press Buy or Sell: the stop and target are set for you, and you can change them before you place the order.</p>'}
        <div class="pp-foot"><button type="button" class="pp-q" id="pp-csv"${T.length ? '' : ' disabled'}>Download CSV</button><button type="button" class="pp-q" id="pp-reset">Reset account</button><small>Started ${esc(new Date(S.made * 1000).toLocaleDateString())} with ${money(S.start)}. Positions are checked on each closed 1-minute candle.</small></div>
      </div>`;
    if (keep) { const f = el.querySelector(keep); if (f) { try { f.focus({ preventScroll: true }); if (f.tagName === 'INPUT') f.select(); } catch (e) {} } }
    lines(); live(fl, eq); home(); argue();
  }
  // the companion argues against the trade being set up, from the desk's own figures (assets/pet-desk.js); silent when it cannot read them
  let AG = { k: '', t: '' };
  function agKey(mk, e) { return D ? [mk, D.side, D.stop, D.target, D.at != null ? D.at : Math.round(e / (Math.abs(e - D.stop) || 1))].join('|') : ''; }
  async function argue() {
    if (D) root.dispatchEvent(new Event('ms:seat'));   // the companion's note moves off the ticket
    const P = root.AureumPetDesk; if (!D || !P || !P.against) return; const mk = H().key, e = D.at != null ? D.at : livePx(), k = agKey(mk, e); if (AG.k === k) return; AG = { k, t: '' };
    let L = null; try { L = await P.against({ market: mk, side: D.side, entry: e, stop: D.stop, target: D.target }); } catch (er) { return; }
    if (AG.k !== k || !L) return; AG.t = L.length ? 'Against it: ' + L.slice(0, 2).join(' ') : ''; const el = $('pp-ag'); if (el) el.textContent = AG.t;
  }
  function live(fl, eq) {
    try { home(); } catch (e) {}
    const px = livePx(), mk = H().key; if ($('pp-px')) $('pp-px').textContent = fp(px, mk);
    if ($('pp-eqv')) $('pp-eqv').textContent = money(eq); const f = $('pp-flv'); if (f) { f.textContent = money(fl, true); f.className = fl > 0 ? 'up' : fl < 0 ? 'dn' : ''; }
    for (const p of S.acct.positions) { const c = document.querySelector(`[data-fl="${p.id}"]`), cur = pxOf(p.mk); if (!c || !(cur > 0)) continue; const pl = BT().pnl(p, cur), R = (cur - p.entry) * (p.side === 'buy' ? 1 : -1) / p.r0; c.innerHTML = `${money(pl, true)} <small>${rTxt(R)}</small>`; c.className = 'n pp-fl ' + (pl > 0 ? 'up' : pl < 0 ? 'dn' : ''); }
  }
  function curve(st) {
    if (st.n < 2) return ''; const pts = st.curve.map((c) => c.eq), lo = Math.min(...pts), hi = Math.max(...pts), W = 600, Hh = 90, sp = hi - lo || 1;
    const xy = pts.map((v, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${(Hh - 6 - (v - lo) / sp * (Hh - 12)).toFixed(1)}`).join(' '), y0 = (Hh - 6 - (S.start - lo) / sp * (Hh - 12)).toFixed(1);
    return `<figure class="pp-curve"><svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Closed balance after each trade, from ${money(S.start)} to ${money(pts[pts.length - 1])}"><line x1="0" x2="${W}" y1="${y0}" y2="${y0}" class="pp-c0"/><polyline points="${xy}" class="pp-cl"/></svg><figcaption>Balance after each closed trade · dashed = start</figcaption></figure>`;
  }
  // closed paper trades of this market on the charts: a dashed line from the entry to the exit, green or red, with its R
  // the account is optional (19 Nov 2026): off until the member switches it on in the Profile (msPaperOn, head of the page)
  function on() { return !root.msPaperOn || root.msPaperOn(); }
  function marks() {
    const L = root.msCharts ? root.msCharts.list.filter((c) => c.market() === H().key) : [], T = BT().trades(S.acct.closed).filter((t) => t.mk === H().key).slice(-60);
    for (const cx of L) {
      let c = cx.ppc; if (!T.length || !cx.visible() || !root.msChartX || !on()) { if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); continue; }
      if (!c || !c.isConnected) { c = cx.ppc = document.createElement('canvas'); c.className = 'ms-pp-cv'; c.setAttribute('aria-hidden', 'true'); cx.el.appendChild(c); }
      const dpr = devicePixelRatio || 1, w = cx.el.clientWidth, h = cx.el.clientHeight; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; }
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); let W = w; try { W = cx.chart.timeScale().width(); } catch (e) {}
      x.save(); x.beginPath(); x.rect(0, 0, W, h); x.clip(); x.font = '600 12px system-ui, sans-serif'; x.textBaseline = 'middle';
      for (const t of T) {
        const x1 = root.msChartX(cx, t.openedAt + cx.TZ), x2 = root.msChartX(cx, t.closedAt + cx.TZ), y1 = cx.series.priceToCoordinate(t.entry), y2 = cx.series.priceToCoordinate(t.exit);
        if (x1 == null || x2 == null || y1 == null || y2 == null) continue; const win = (t.net || 0) > 0, col = win ? '#0f7a5c' : (t.net || 0) < 0 ? '#c8243f' : '#6b7280';
        x.strokeStyle = col; x.lineWidth = 1.5; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(x1, y1); x.lineTo(Math.max(x2, x1 + 2), y2); x.stroke(); x.setLineDash([]);
        x.fillStyle = col; x.beginPath(); x.arc(x1, y1, 3, 0, 7); x.fill(); x.beginPath(); x.arc(Math.max(x2, x1 + 2), y2, 3, 0, 7); x.fill();
        const lbl = rTxt(t.R), tw = x.measureText(lbl).width + 8, lx = Math.max(x2, x1 + 2) + 6; x.fillRect(lx, y2 - 9, tw, 18); x.fillStyle = '#fff'; x.fillText(lbl, lx + 4, y2);
      }
      x.restore();
    }
  }
  // Home's line (19 Nov 2026): the paper account in one sentence once it has a trade; nothing fetched, the same account as the bar
  function home() {
    const el = $('hs-pp'); if (!el || !S) return; const T = BT().trades(S.acct.closed), n = S.acct.positions.length + S.acct.orders.length; if (!T.length && !n) { el.hidden = true; return; }
    const fl = floating(S, pxOf), eq = r2(S.acct.balance + fl), pct = (eq - S.start) / S.start * 100, wins = T.filter((t) => t.net > 0).length;
    const html = `Your paper account: <b>${money(eq)}</b> <b class="${pct > 0 ? 'fw-st-ok' : pct < 0 ? 'fw-st-bad' : ''}">${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%</b> · ${S.acct.positions.length} open${S.acct.orders.length ? `, ${S.acct.orders.length} waiting` : ''} · ${T.length} closed${T.length ? `, ${Math.round(wins / T.length * 100)}% won` : ''} · <a href="#charts">Open the charts</a>`;
    if (el.innerHTML !== html) el.innerHTML = html; el.hidden = false;
  }
  // refuses a change by hand while the trade is behind, says since when, and asks for the minutes in between
  function late(p) {
    const own = p.mk === H().key; if (!behind(p, own, H().m1().length > 0 && !paneGap(), now())) return false;
    msg(`${label(p.mk)} #${p.id} was last checked at ${new Date(p.chk * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, and its stop or target may have been hit since. The prices in between are read first: try again in a moment.`, true);
    catchUp(); return true;
  }
  function open(on) { const el = $('ms-pp'); if (!el) return; el.hidden = false; const b = $('ms-pp-btn'); if (b) b.setAttribute('aria-expanded', 'true'); if (on) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

  function onClick(e) {
    const t = e.target.closest('button'); if (!t || !S) return;
    if (t.id === 'pp-buy') return draft('buy'); if (t.id === 'pp-sell') return draft('sell');
    if (t.id === 'pp-place') return place(); if (t.id === 'pp-cancel') { D = null; draw(); return; }
    if (t.id === 'pp-tog') { const el = $('ms-pp'); el.dataset.open = el.dataset.open === '1' ? '' : '1'; try { localStorage.setItem('ms-pp-open', el.dataset.open); } catch (x) {} draw(); return; }
    if (t.id === 'pp-csv') return csv();
    if (t.id === 'pp-reset') { (root.msConfirm ? root.msConfirm('Start the paper account again at $10,000? Every trade and statistic of it is deleted.', { title: 'Reset the paper account', ok: 'Reset', danger: true }) : Promise.resolve(confirm('Reset?'))).then((ok) => { if (!ok) return; S = fresh(); D = null; save(); sig = ''; draw(); msg('The paper account starts again at $10,000.'); }); return; }
    const id = +t.dataset.id, a = t.dataset.a; if (!a) return;
    manage(id, a);
  }
  function manage(id, a) {
    if (a === 'cancel') { const o = S.acct.orders.find((x) => x.id === id); if (!o || late(o)) return; BT().cancel(S.acct, id); save(); draw(); return; }
    const p = S.acct.positions.find((x) => x.id === id); if (!p || late(p)) return; const cur = pxOf(p.mk); if (!(cur > 0)) { msg('No price for that market yet.', true); return; }
    if ((a === 'close' || a === 'half') && shut(p.mk)) return;
    if (a === 'close') { const c = BT().close(S.acct, p, cur, now(), 'closed by hand'); c.mk = p.mk; save(); say([{ kind: 'close', trade: c }]); draw(); marks(); return; }
    if (a === 'half') { const c = BT().closePartial(S.acct, p, cur, now(), 0.5, 'half closed by hand'); c.mk = p.mk; save(); say([{ kind: 'close', trade: c }]); draw(); marks(); return; }
    if (a === 'be') { const dir = p.side === 'buy' ? 1 : -1; if ((cur - p.entry) * dir <= 0) { msg('Break-even only on a trade in profit: the price is not past the entry.', true); return; } if ((p.stop - p.entry) * dir >= 0) { msg('The stop is already at or past the entry.'); return; } p.stop = p.entry; p.beMoved = true; save(); draw(); msg(`Stop of #${p.id} moved to the entry.`); }
  }
  function onChange(e) {
    const t = e.target; if (!S) return;
    if (t.id === 'pp-risk') { S.risk = +t.value; save(); draw(true); return; } if (t.id === 'pp-tgt') { S.tgtR = +t.value; if (D) { D.follow = true; D.touched = false; setDraftDefaults(true); } save(); draw(true); return; }
    if (t.id === 'pp-satr') { S.stopAtr = +t.value; if (D) { D.follow = true; D.touched = false; setDraftDefaults(true); } save(); draw(true); return; }
    if (D && ['pp-at', 'pp-sl', 'pp-tp'].includes(t.id)) { const v = t.value.trim() === '' ? null : window.msNum(t.value, D.stop); if (v != null && !Number.isFinite(v)) { msg('Write a price as a number.', true); return; }
      if (t.id === 'pp-sl') { if (v == null || !(v > 0)) { msg('Every trade needs a stop: a price above zero.', true); t.value = D.stop; return; } D.stop = v; D.follow = false; D.touched = true; } else if (t.id === 'pp-tp') { D.target = v; D.follow = false; D.touched = true; } else { D.at = v; if (!D.touched) setDraftDefaults(true); }
      draw(true); return; }
    if (t.classList.contains('pp-ed')) { const p = S.acct.positions.find((x) => x.id === +t.dataset.id); if (!p) return; if (late(p)) { t.value = p[t.dataset.ed === 'stop' ? 'stop' : 'target'] ?? ''; return; } const v = t.value.trim() === '' ? null : window.msNum(t.value, p.entry), dir = p.side === 'buy' ? 1 : -1, cur = pxOf(p.mk);
      if (t.dataset.ed === 'stop') { const why = stopEdit(p, v, cur); if (why) { msg(why, true); t.value = p.stop; return; } p.stop = v; if ((v - p.entry) * dir >= 0) p.beMoved = true; }
      else { if (v != null && !(cur > 0)) { msg('No price for that market yet: the target stays where it is.', true); t.value = p.target ?? ''; return; }
        if (v != null && (!Number.isFinite(v) || (cur > 0 && (v - cur) * dir <= 0))) { msg(`The target must be ${dir === 1 ? 'above' : 'below'} the price now.`, true); t.value = p.target ?? ''; return; } p.target = v; }
      save(); draw(true); }
  }
  function onKey(e) { if (e.key === 'Enter' && D && e.target.closest && e.target.closest('.pp-draft')) { e.target.blur(); setTimeout(place, 0); } else if (e.key === 'Escape' && D) { D = null; draw(); } }
  function csv() {
    const T = BT().trades(S.acct.closed), q = (v) => `"${String(typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(8) : v ?? '').replace(/"/g, '""')}"`;   // 3549.72, not 3549.7200000000003
    const rows = [['opened', 'closed', 'market', 'side', 'entry', 'stop', 'target', 'exit', 'reason', 'R', 'net']].concat(T.map((t) => [new Date(t.openedAt * 1000).toISOString(), new Date(t.closedAt * 1000).toISOString(), label(t.mk), t.side, t.entry, t.r0 != null ? (t.side === 'buy' ? t.entry - t.r0 : t.entry + t.r0) : '', t.target ?? '', t.exit, t.reason, t.R, t.net]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'paper-trades.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // X Charts local practice only. Keep account details and the capability to change
  // the ledger inside this module. A delayed button must still refer to the same book.
  let paperView, paperVersion = 0, ticket;
  function paperCommand(cmd) {
    const no = text => ({ ok: false, text }), changed = () => no('The paper account or chart changed. Check the paper account again.');
    const { action, id, value } = cmd || {};
    const fields = { open: [], hide: [], status: [], settings: [], configure: ['field', 'value'], history: [], csv: [], draft: ['side', 'at', 'stop', 'target'], place: [], discard: [],
      close: ['id'], half: ['id'], cancel: ['id'], be: ['id'], stop: ['id', 'value'], target: ['id', 'value'] };
    if (typeof action !== 'string' || !Object.hasOwn(fields, action) ||
        Object.keys(cmd).some(k => !['action', 'revision', ...fields[action]].includes(k))) return no('Choose one paper trading action.');
    const user = who(), chart = root.cpState?.(), cell = chart?.cells?.[chart.act], mk = H()?.key;
    if (!S || !user || sessionChanged || KEY !== 'ms-paper-' + user || document.documentElement.dataset.role === 'public' ||
        !H()?.canManage?.(user) || !cell || cell.k !== mk || cell.replay || chart.pop || !root.msPaperOn) return no('Open your signed-in chart outside replay to use paper trading.');
    const A = S.acct, has = k => Object.hasOwn(cmd, k), positive = v => Number.isFinite(v) && v > 0;
    const signature = () => JSON.stringify([KEY, chart.act, mk, cell.tf, on(), S.risk, S.stopAtr, S.tgtR, A.balance, A.nextId, A.closed.length,
      ...[A.orders, A.positions].map(rows => rows.map(p => [p.id, p.mk, p.side, p.entry, p.price, p.stop, p.target, p.units])),
      D && [D.mk, D.side, D.at, D.stop, D.target]]);
    const stamp = () => {
      const key = signature();
      if (!paperView || paperView.key !== key || paperView.state !== S || paperView.draft !== D) {
        paperView = { key, state: S, draft: D }; paperVersion++;
      }
      return String(paperVersion);
    };
    if (has('revision') && cmd.revision !== stamp()) return changed();
    const result = text => ({ ok: true, text, revision: stamp(), draft: D && { ...D },
      positions: A.positions.map(({ id, mk, side, entry, stop, target }) => ({ id, mk, side, entry, stop, target })),
      orders: A.orders.map(({ id, mk, side, price, type }) => ({ id, mk, side, price, type })) });
    if (action === 'open' || action === 'hide') {
      const want = action === 'open';
      if (on() !== want) root.msPaperOn(want);
      if (on() !== want) return no('Paper trading did not switch.');
      if (want) open(false);
      return result(want ? 'Paper trading is open.' : 'Paper trading is hidden.');
    }
    if (!on()) return { ok: false, off: true, text: 'Open paper trading first.' };
    if (action === 'status') return result('Paper account · balance ' + money(A.balance) + ' · ' + A.positions.length + ' open · ' + A.orders.length + ' pending' + (D ? ' · one draft' : '') + '.');
    if (action === 'settings' || action === 'configure') {
      const options = { risk: RISKS.slice(), stopAtr: [0.5, 1, 1.5, 2], tgtR: [0, 1, 1.5, 2, 3] };
      if (action === 'configure') {
        if (D) return no('Place or discard the paper draft before changing the defaults.');
        const field = cmd.field;
        if (typeof field !== 'string' || !Object.hasOwn(options, field) || !options[field].includes(value))
          return no('Choose a value from the paper trading settings.');
        if (S[field] !== value) {
          S[field] = value;
          save(); draw(true);
        }
      }
      return { ...result('Paper defaults · Risk ' + S.risk + '% · Stop ' + S.stopAtr + ' ATR · Target ' +
        (S.tgtR ? S.tgtR + 'R' : 'none') + '. Existing positions and orders stay unchanged.'),
        settings: { risk: S.risk, stopAtr: S.stopAtr, tgtR: S.tgtR }, options };
    }
    if (action === 'history' || action === 'csv') {
      const trades = BT().trades(A.closed);
      if (action === 'history') return result('Paper history · ' + trades.length + ' closed' + trades.slice(-5).reverse().map(t =>
        '\n' + label(t.mk) + ' ' + t.side + ' · ' + money(t.net, true) + ' · ' + rTxt(t.R)).join(''));
      if (!trades.length) return no('There are no closed paper trades to download.');
      csv(); return result('Requested the paper trades CSV download.');
    }
    if (action === 'discard') {
      if (!D) return no('There is no paper draft to discard.');
      D = null; ticket = null; draw(true); return result('Discarded the paper draft.');
    }
    const recent = k => Number.isFinite(pxAt(k)) && pxAt(k) <= now() + 60 && !oldPrice(pxAt(k), now()) && positive(pxOf(k));
    const wait = () => no('Wait for current one-minute prices before changing the paper account.');
    if (action === 'draft' || action === 'place') {
      if (action === 'place' && D && D.at == null && shut(mk)) return no(LIVE.t);
      const px = livePx();
      if (!positive(px) || !recent(mk)) return wait();
      const kind = d => d.at == null ? 'market' : (d.at - px) * (d.side === 'buy' ? 1 : -1) < 0 ? 'limit' : 'stop';
      if (action === 'draft') {
        if (D) return no('A paper draft already exists. Place or discard it first.');
        if (!['buy', 'sell'].includes(cmd.side) || ['at', 'stop', 'target'].some(k => has(k) && !(k === 'target' && cmd.target === null) && !positive(cmd[k])))
          return no('Use a paper buy or sell and positive prices.');
        D = { side: cmd.side, mk, at: cmd.at ?? null, follow: false, touched: true };
        try {
          setDraftDefaults(true);
          const dir = D.side === 'buy' ? 1 : -1, entry = D.at ?? px;
          if (has('stop')) {
            D.stop = cmd.stop;
            D.target = S.tgtR ? +(entry + dir * Math.abs(entry - D.stop) * S.tgtR).toFixed(dec(mk)) : null;
          }
          if (has('target')) D.target = cmd.target;
          if (!positive(D.stop) || (D.target !== null && !positive(D.target))) throw Error('Use positive paper stop and target prices.');
          // Validate with the same engine against an isolated, empty ledger.
          order({ ...S, acct: { ...A, orders: [], positions: [], closed: [] } }, mk, D, now());
        } catch (e) { D = null; return no(e.message); }
        ticket = { draft: D, state: S, key: signature(), type: kind(D) };
        open(false); draw(true);
        return result('Paper ' + D.side + ' draft for ' + label(mk) + ' · ' + kind(D) + ' ' + fp(D.at ?? px, mk) +
          ' · stop ' + fp(D.stop, mk) + ' · target ' + (D.target == null ? 'none' : fp(D.target, mk)) + ' · risk ' + S.risk + '%. Nothing placed.');
      }
      if (!D) return no('Prepare a paper draft first.');
      if (D.mk !== mk || ticket?.draft !== D || ticket.state !== S || ticket.key !== signature() || ticket.type !== kind(D))
        return no('This paper draft changed. Review it in the paper panel or discard it and prepare a new one.');
      let trade;
      try { trade = order(S, mk, { ...D, price: px }, now()); } catch (e) { return no(e.message); }
      D = null; ticket = null; save(); draw(true);
      return result((trade.entry != null ? 'Opened paper ' + trade.side : 'Placed paper ' + trade.type + ' ' + trade.side) +
        ' #' + trade.id + ' for ' + label(mk) + ' at ' + fp(trade.entry ?? trade.price, mk) + '.');
    }
    if (!Number.isSafeInteger(id) || id < 1) return no('Use a paper order or position number.');
    const rows = action === 'cancel' ? A.orders : A.positions, p = rows.find(x => x.id === id);
    if (!p) return no('I could not find that paper ' + (action === 'cancel' ? 'order.' : 'position.'));
    if (late(p) || (action !== 'cancel' && !recent(p.mk))) return wait();
    if (action === 'stop' || action === 'target') {
      if (!positive(value) && !(action === 'target' && value === null)) return no('Use a positive price.');
      const dir = p.side === 'buy' ? 1 : -1, cur = pxOf(p.mk);
      if (action === 'stop') {
        const why = stopEdit(p, value, cur); if (why) return no(why);
        if ((value - p.entry) * dir >= 0) p.beMoved = true;
      } else if (value != null && (value - cur) * dir <= 0) return no('The target must be on the profitable side of the current price.');
      p[action] = value; save(); draw(true);
      return result('Updated paper ' + action + ' for #' + id + ' to ' + (value == null ? 'none' : fp(value, p.mk)) + '.');
    }
    const units = p.units, stop = p.stop, previous = LIVE;
    manage(id, action);
    const ok = action === 'cancel' ? !A.orders.includes(p) : action === 'close' ? !A.positions.includes(p) :
      action === 'half' ? p.units < units : p.stop !== stop && p.stop === p.entry;
    if (!ok) return no(previous !== LIVE ? LIVE.t : 'The paper trade did not change.');
    return result(({ cancel: 'Cancelled paper order', close: 'Closed paper position', half: 'Closed half of paper position', be: 'Moved paper stop to entry for' })[action] + ' #' + id + '.');
  }
  function start() {
    if (!H() || !$('ms-pp') || document.documentElement.dataset.role === 'public') return; load();
    const el = $('ms-pp'); try { el.dataset.open = localStorage.getItem('ms-pp-open') || ''; } catch (e) {} el.hidden = false;
    el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('keydown', onKey);
    // a draft field in hand keeps its numbers: the stop and target stop following the price while the member reads or types them
    el.addEventListener('focusin', (e) => { if (D && e.target.closest && e.target.closest('.pp-draft') && e.target.tagName === 'INPUT') D.follow = false; });
    // no redraw between a press and its release (the click would be lost); what waited is drawn right after the click
    el.addEventListener('pointerdown', () => { pressing = Date.now(); }, true);
    const release = () => { if (!pressing) return; setTimeout(() => { pressing = 0; if (pend) { pend = false; sig = ''; draw(true); } }, 0); };
    root.addEventListener('pointerup', release, true); root.addEventListener('pointercancel', release, true); root.addEventListener('blur', release);
    const b = $('ms-pp-btn'); if (b) { b.hidden = false; b.addEventListener('click', () => { open(true); }); }
    let raf = 0; const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { try { marks(); } catch (e) {} }); };
    const hook = (c) => { try { c.chart.timeScale().subscribeVisibleLogicalRangeChange(again); } catch (e) {} }; (root.msCharts ? root.msCharts.list : []).forEach(hook); document.addEventListener('ms:chart', (e) => hook(e.detail)); root.addEventListener('resize', again);
    draw(); catchUp(); tmr = setInterval(tick, 2000); setInterval(catchUp, 60e3);
    root.addEventListener('storage', (e) => { if (e.key === 'ms-acct' || e.key === null) who(); if (e.key === KEY) { load(); sig = ''; draw(); } });
    // a paper order from the chart's right-click menu (19 Nov 2026): the draft opens with its entry at the price clicked; the
    // engine decides limit or stop from the side of the price, and the stop and target are set as for any draft (a stop always)
    root.msPaperDraftAt = (side, price) => { if (document.documentElement.dataset.role === 'public' || !on() || !H() || !(price > 0) || !['buy', 'sell'].includes(side)) return false;
      draft(side); if (!D) return false; D.at = +(+price).toFixed(dec(H().key)); D.follow = true; setDraftDefaults(true); draw(true); return true; };
    root.msPaperCommand = cmd => {
      try { return paperCommand(cmd); }
      catch { return { ok: false, text: 'Check the paper account before trying again. I could not verify the result.' }; }
    };
    root.msPaperMarket = () => (H() && on() && document.documentElement.dataset.role !== 'public' ? H().key : null);
    document.addEventListener('ms:paper', () => { try { marks(); home(); } catch (e) {} });
    root.msPaper = () => ({ balance: S.acct.balance, positions: S.acct.positions.map((p) => ({ id: p.id, mk: p.mk, side: p.side, entry: p.entry, stop: p.stop, target: p.target })), orders: S.acct.orders.length, closed: S.acct.closed.length, lines: LINES.length, draft: D && { ...D }, marks: (root.msCharts ? root.msCharts.list : []).filter((c) => c.ppc && c.visible()).length });
  }
  if (H()) start(); else document.addEventListener('ms:paperhost', start, { once: true });
})(typeof window !== 'undefined' ? window : globalThis);
