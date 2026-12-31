// The volatility breakout on a cTrader DEMO account (21 Nov 2026, owner: "3 and 4": put the two rules that passed their tests
// on a demo account). The rule is the studies' T1, unchanged (research/edge/gold-vol-breakout and usdjpy-vol-breakout-early:
// PASS; filled at the demo broker's own ticks in gold-vol-breakout-exec and usdjpy-vol-breakout-exec): at the day's 00:00 UTC
// open O, a buy stop at O + 0.5 x the previous trading day's range and a sell stop at O - 0.5 x that range; the first one
// reached fills and the other is cancelled; the stop is the open O; out at 21:00 UTC unless stopped; one trade a day a market.
// Markets: gold (XAUUSD) and USD/JPY.
//
// THE OWNER'S LINKED DEMO ACCOUNTS (22 Dec 2026, owner: "Add the breakouts"): `--linked` runs the same rule on each demo account the owner
// switched on on the Live page, with that account's own risk and its own files (live/breakout-<ref>/vb.json). The Obsidian strategies
// may trade the same account. Off: no new orders, resting ones are cancelled, an open trade keeps its stop and its 21:00 exit.
//
// Every order carries its stop (absolute rule 1): both resting orders are placed WITH stopLoss = O; after a fill the position
// is read back and, should the broker show no stop, the stop is set by amend or the position is closed at once.
// Paper and demo only (absolute rule 2): the demo host, an account that reports isLive false, the mirror's message allowlist
// (session()), through the gotobi job's connect().
// NO MARKS (4 Dec 2026, owner: "i dont want no labels on the trades placed on ctrader, no footprints nothing", every account, demo
// too): no order carries a label, a comment or a client order id. The day's two stop orders are known by the order ids the broker
// answered with (rec.orders); the one that filled becomes its position through the account's deal list (order id -> position id,
// dealLinks); the other is cancelled by its own id. The record is saved as 'placing' BEFORE the orders go: a pass that ends before
// an answer, or a record file that was lost, finds its orders again by their exact levels (an unmarked stop order of this symbol at
// the day's buy or sell level with its stop at the day's open; a filled one: the ONE unmarked position of this symbol with that stop
// opened today). Nothing else is ever taken as ours, and nothing is placed twice. The markets' old labels ("vb-xau", "lv-vb-xau",
// ...) are only READ, so orders and positions from before the change are still found. The mirror never touches an unmarked one.
//
// Run by the council loop each round and quick pass (council.yml, `timeout 45`, never fails the round): step() looks at the
// clock and at its own record (council-data vb/trades.json) and does at most what the minute needs: place the two orders in
// the first twenty minutes of the day, cancel the other order once one filled (or once the trade stopped), close and cancel at
// 21:00 UTC. With nothing to do it does not connect. A forward record, not an edge: judged against the studies' numbers.
import fs from 'node:fs';
import path from 'node:path';
import { PT, scrubber, orderStep, pendingStep, cancelStep, amendStep, oldMark, dealLinks, dealCloses, UNSURE } from './ctrader-mirror.mjs';
import { connect, accountFor, units, volumeOf } from './gotobi.mjs';
import { buildDays } from '../research/edge/gold-vol-breakout/run.mjs';
import { modeOf, dayGate, fetchOriginal, originalConnectFor } from './live.mjs';
import { isNetted } from './order-kind.mjs';
import { readConfig } from './owner-config.mjs';

export const K = 0.5, EXIT_S = 21 * 3600, PLACE_FROM = 15, PLACE_UNTIL = 1200, RISK = 0.0025, MAX_RISK = 0.01;
export const MARKETS = {
  xau: { sym: 'xau', symbol: 'XAUUSD', label: 'vb-xau', name: 'gold', usdPerUnit: (D) => D },                 // one ounce loses D dollars
  usdjpy: { sym: 'usdjpy', symbol: 'USDJPY', label: 'vb-usdjpy', name: 'USD/JPY', usdPerUnit: (D, px) => D / px } };   // one unit loses D yen
const DAY = 86400, ymdOf = (t) => new Date(t * 1000).toISOString().slice(0, 10), d0Of = (t) => Math.floor(t / DAY) * DAY;
const weekday = (t) => { const w = new Date(t * 1000).getUTCDay(); return w >= 1 && w <= 5; };

// the day's two levels from closed 5-minute candles plus the day's first candle (its open is fixed once it starts):
// the study's own days (buildDays: weekend candles folded into the next weekday) give the previous trading day's range
export function levels(rows, t) {
  const d0 = d0Of(t), days = buildDays(rows.filter((r) => r[0] < d0 + DAY)), d = days.find((x) => x.d0 === d0);
  if (!d || !d.bars.length) return { why: 'no candle of the day yet' };
  if (d.bars[0].t - d0 >= 3600) return { why: 'the day has no candle in its first hour' };
  if (!(d.prevRange > 0)) return { why: 'no range for the previous trading day' };
  const O = d.bars[0].o, D = K * d.prevRange, hi = Math.max(...d.bars.map((b) => b.h)), lo = Math.min(...d.bars.map((b) => b.l));
  return { O, D, prevRange: d.prevRange, buyAt: O + D, sellAt: O - D, hi, lo };   // hi / lo: the day so far (a level already traded is a missed day)
}
// what the minute needs for one market's record of the day: 'place' | 'watch' | 'exit' | null
export function due(rec, t) {
  const d0 = d0Of(t), s = t - d0;
  if (!rec) return weekday(t) && s >= PLACE_FROM && s <= PLACE_UNTIL ? 'place' : null;
  if (rec.status !== 'placed' && rec.status !== 'open') return null;
  return t >= rec.exitAt ? 'exit' : 'watch';
}
const sizeOf = (M, info, balance, risk, D, px) => volumeOf(info, units(balance, risk, M.usdPerUnit(D, px) * px, px));   // units(): balance x risk / (D / price); here D / price is the dollar loss a unit
// an order or position from before 4 Dec 2026 by its old label and comment (NO MARKS above: read only)
const oursPos = (M, day) => (p) => { const c = oldMark(p, M.label); return c != null && c.includes(day); };
const sideOf = (td) => (+td.tradeSide === 2 || td.tradeSide === 'SELL' ? 'sell' : 'buy');
// R against the planned risk D (the stop-entry level to the open), not fill to open: a fill that lands near the stop would blow it up
export const R1 = (rec, exit) => { const d = rec.D > 0 ? rec.D : rec.O != null && rec.fill != null ? Math.abs(rec.fill - rec.O) : 0; return rec.fill != null && exit != null && d > 0 ? +((rec.side === 'buy' ? 1 : -1) * (exit - rec.fill) / d).toFixed(3) : null; };

// a closed record booked at its stop price takes the broker's own close (deal list): the stop's slippage is then in R (6 Dec 2026)
export function vbBrokerExit(rec, c) {
  if (!c) return false;
  if (rec.exit != null && rec.exit !== c.exit) rec.exitWas = rec.exit;
  Object.assign(rec, { exit: c.exit, exitFrom: 'broker', closedAt: new Date(c.at).toISOString() }); rec.R = R1(rec, rec.exit); return true;
}
export async function step({ env = process.env, dir = 'data', WS = globalThis.WebSocket, clock = () => Date.now(), bars: barsFn, save = () => {}, log = console.log, pause = (ms) => new Promise((r) => setTimeout(r, ms)), mode = 'demo', linked = null } = {}) {
  const cfg = readConfig(dir);   // config.json with the owner's demo settings on top (council/owner-config.mjs)
  const X = linked ? { live: false, file: path.join(dir, 'live', linked.ref, 'vb.json'), connect: linked.connect || originalConnectFor(linked, cfg.vb && cfg.vb.on === false ? null : { accounts: [(cfg.vb && cfg.vb.account) || accountFor(dir, env, { gotobi: cfg.gotobi })], why: 'the breakout job already trades this account: not traded twice' }) } : modeOf(mode, cfg, env, { dir, name: 'vb', file: path.join(dir, 'vb', 'trades.json'), label: (x) => x, connect });   // the live account (27 Nov 2026): council/live.mjs
  if (X.live && X.off) return { skipped: 'off', why: X.off };
  const LM = (M) => (X.live ? { ...M, label: X.label(M.label) } : M);
  const scrub = scrubber(env), file = X.file, now = Math.floor(clock() / 1000), day = ymdOf(now), iso = () => new Date(Math.floor(clock() / 1000) * 1000).toISOString();
  let J; try { J = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (fs.existsSync(file)) { log('vb: vb/trades.json does not parse: left as it is'); return { skipped: 'file' }; } J = { trades: [] }; }
  J.trades = J.trades || [];
  if (!linked && !X.live && cfg.vb && cfg.vb.on === false) return { skipped: 'off' };
  // what is there to do this minute? (an open record of an earlier day is still due its exit)
  const work = [];
  for (const k of Object.keys(MARKETS)) { const open = J.trades.filter((x) => x.market === k && (x.status === 'placed' || x.status === 'open' || x.status === 'placing'));
    for (const r of open) work.push({ k, rec: r, what: r.status === 'placing' ? 'find' : linked && (!linked.on || linked.held) && r.status === 'placed' && now < r.exitAt ? 'off' : due(r, now) });
    if ((!linked || (linked.on && !linked.held)) && !J.trades.some((x) => x.market === k && x.day === day) && due(null, now) === 'place') work.push({ k, rec: null, what: 'place' }); }
  // a weekday whose first twenty minutes no pass looked at (the loop down or handing over) is written as missed, once, without
  // connecting (23 Nov 2026: such a day left no record, so the demo record could not be set beside the forward record day by day)
  const s0 = now - d0Of(now), late = (!linked || (linked.on && linked.at < d0Of(now))) && weekday(now) && s0 > PLACE_UNTIL && s0 < EXIT_S ? Object.keys(MARKETS).filter((k) => !J.trades.some((x) => x.market === k && x.day === day)) : [];
  if (!work.length && !late.length) return { skipped: 'nothing due' };
  if (!linked && !X.live && (String(env.CTRADER_MIRROR || '').trim().toLowerCase() !== 'on' || ['CTRADER_CLIENT_ID', 'CTRADER_CLIENT_SECRET', 'CTRADER_ACCESS_TOKEN', 'CTRADER_ENV'].some((x) => !env[x]) || String(env.CTRADER_ENV).trim().toLowerCase() !== 'demo')) { log('vb: cTrader demo not configured'); return { skipped: 'config' }; }
  const account = linked ? linked.ref : X.live ? X.account : (cfg.vb && cfg.vb.account && String(cfg.vb.account)) || accountFor(dir, env, { gotobi: cfg.gotobi }); if (!account) { log('vb: no demo account for it'); return { skipped: 'account' }; }
  const risk = linked ? (linked.risk >= 0.0005 && linked.risk <= 0.005 ? linked.risk : RISK) : X.live ? X.risk : Math.min(0.01, Math.max(0.0005, +(cfg.vb && cfg.vb.risk) || RISK));
  const write = (push = true) => { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.tmp'; if (J.trades.length > 2000) J.trades = J.trades.slice(-2000); fs.writeFileSync(tmp, JSON.stringify(J, null, 1)); fs.renameSync(tmp, file); if (push) save(); };
  const did = []; let s = null, ctid, dirty = false;
  for (const k of late) { J.trades.push({ id: `${k}-${day}`, market: k, day, status: 'missed', why: 'no order was placed in the first twenty minutes of the day, 00:00-00:20 UTC (no pass looked, or the demo could not be reached)', exitAt: d0Of(now) + EXIT_S, account: `…${String(account).slice(-3)}` }); dirty = true; did.push(`${k} missed`); }
  if (!work.length) { write(); return { did }; }
  try {
    ({ s, ctid } = await X.connect({ env, dir, account, WS, scrub }));
    const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES), positions = rc.position || [], orders = rc.order || [];
    // the record's own resting orders: by the ids the broker answered with, or (before 4 Dec 2026) by the old label of the day
    const idsOf = (rec) => new Set(Object.values(rec.orders || {}).filter((x) => x != null).map(String));
    const mineOf = (M, rec) => { const ids = idsOf(rec); return orders.filter((x) => !x._gone && (ids.has(String(x.orderId)) || oursPos(M, rec.day)(x))); };
    const cancel = async (M, rec) => { for (const o of mineOf(M, rec)) { try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(o.orderId) }, PT.EXECUTION_EVENT, cancelStep); } catch (e) { /* filled or gone meanwhile: the next look sees it */ } o._gone = true; } };
    const ownedP = () => new Set(J.trades.filter((x) => x.positionId != null).map((x) => String(x.positionId))), ownedO = () => { const a = new Set(); for (const x of J.trades) for (const v of Object.values(x.orders || {})) if (v != null) a.add(String(v)); return a; };
    // the day's orders found again by their exact levels (a pass whose answer or record file was lost): unmarked stop orders of
    // the symbol at the buy / sell level with the stop at the open, and the ONE unmarked position of the symbol with that stop opened today
    const byLevels = (rec, symbolId, at, except = null) => { const oo = ownedO(), op = ownedP(), ids = {};
      for (const o of orders) { const td = o.tradeData || {}; if (o._gone || td.label || Number(td.symbolId) !== Number(symbolId) || (oo.has(String(o.orderId)) && !(except && except.has(String(o.orderId)))) || +o.stopLoss !== at(rec.O)) continue;
        if (sideOf(td) === 'buy' && +o.stopPrice === at(rec.buyAt)) ids.buy = String(o.orderId); else if (sideOf(td) === 'sell' && +o.stopPrice === at(rec.sellAt)) ids.sell = String(o.orderId); }
      const ps = positions.filter((p) => { const td = p.tradeData || {}; return !td.label && !op.has(String(p.positionId)) && Number(td.symbolId) === Number(symbolId) && +p.stopLoss === at(rec.O) && +td.openTimestamp >= d0Of(now) * 1000; });
      return { ids, pid: ps.length === 1 ? String(ps[0].positionId) : null }; };
    // the position a filled order of the record opened (order id -> position id through the deal list; read once a pass)
    let links = null, linksOk = true; const filledOf = async (M, rec) => {
      if (rec.fillPid) return positions.find((p) => String(p.positionId) === String(rec.fillPid)) || null;
      const old = positions.find(oursPos(M, rec.day)); if (old) return old;
      const ids = idsOf(rec), resting = new Set(orders.map((o) => String(o.orderId))); if (![...ids].some((id) => !resting.has(id))) return null;
      if (!links) { try { links = await dealLinks(s, ctid, (Date.parse(rec.placedAt) || d0Of(now) * 1000) - 60e3, now * 1000 + 60e3); } catch (e) { links = new Map(); linksOk = false; } }
      for (const id of ids) { const pid = links.get(id); const p = pid && positions.find((x) => String(x.positionId) === pid); if (p) return p; }
      return null; };
    for (const w of work) { const M = LM(MARKETS[w.k]);
      try {
        if (w.what === 'place') {
          const rows = await barsFn(M.sym, now), L = levels(rows, now), last = rows.length ? rows[rows.length - 1][4] : null;
          const rec = { id: `${w.k}-${day}`, market: w.k, day, status: 'skip', exitAt: d0Of(now) + EXIT_S, account: `…${String(account).slice(-3)}` };
          if (L.why) { rec.why = L.why; J.trades.push(rec); dirty = true; did.push(`${w.k} skip`); continue; }
          Object.assign(rec, { O: L.O, prevRange: L.prevRange, D: L.D, buyAt: L.buyAt, sellAt: L.sellAt });
          const names = await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES), sym = (names.symbol || []).find((x) => String(x.symbolName).toUpperCase().replace(/[^A-Z]/g, '') === M.symbol);
          if (!sym) throw new Error(`${M.symbol} is not offered on this account`);
          const info = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {}, digits = Number.isFinite(+info.digits) ? +info.digits : 2, at = (v) => +(+v).toFixed(digits);
          { const old = orders.filter(oursPos(M, day)), F = byLevels(rec, sym.symbolId, at), ids = {}; for (const o of old) ids[sideOf(o.tradeData)] = String(o.orderId); Object.assign(ids, F.ids);
            if (Object.keys(ids).length || F.pid || positions.some(oursPos(M, day))) {   // placed by a pass whose record was lost: never placed twice
              Object.assign(rec, { status: 'placed', placedAt: iso(), stop: at(L.O), orders: ids, digits, symbolId: sym.symbolId, ...(F.pid ? { fillPid: F.pid } : {}), adopted: true }); J.trades.push(rec); dirty = true; did.push(`${w.k} adopted`); continue; } }
          if (!(L.hi < L.buyAt && L.lo > L.sellAt && last > L.sellAt && last < L.buyAt)) { rec.status = 'missed'; rec.why = 'a level had already traded when the orders were to be placed'; J.trades.push(rec); dirty = true; did.push(`${w.k} missed`); continue; }
          const tr = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {}, md = Number.isFinite(+tr.moneyDigits) ? +tr.moneyDigits : 2, balance = tr.balance != null ? Number(tr.balance) / 10 ** md : null;
          if (linked && linked.shared && isNetted(tr)) { rec.why = 'this account keeps one net position a market, so strategies cannot share it: use a hedged demo account, or one strategy'; J.trades.push(rec); dirty = true; did.push(`${w.k} skip`); continue; }
          // the size that risks `risk` of the balance; when that is under the broker's smallest volume, the smallest volume is
          // used as long as a stop-out then costs no more than MAX_RISK of the balance (gold on a small demo balance), else no trade
          if (X.live) { const gt = dayGate(dir, balance, now, X.dayStop); if (!gt.ok) { rec.why = gt.why; J.trades.push(rec); dirty = true; did.push(`${w.k} daily stop`); continue; } }
          const mRisk = X.live && M.sym === 'xau' ? X.goldRisk : risk, mCap = X.live && M.sym === 'xau' ? X.maxGold : MAX_RISK;   // live gold: its own share (owner, 27 Nov 2026)
          let volume = sizeOf(M, info, balance, mRisk, L.D, last), riskNow = mRisk;
          if (!volume) { const min = +info.minVolume || +info.stepVolume || 0, loss = (min / 100) * M.usdPerUnit(L.D, last); riskNow = balance > 0 ? loss / balance : Infinity;
            if (!(min > 0 && riskNow <= mCap)) throw new Error(`the smallest volume would risk more than ${mCap * 100} % of the balance`); volume = min; }
          const stop = at(L.O), base = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 3, volume, stopLoss: stop, timeInForce: 1, expirationTimestamp: rec.exitAt * 1000 };   // 3: STOP order, 1: GOOD_TILL_DATE; no label, comment or client order id (NO MARKS)
          if (!(stop < at(L.buyAt) && stop > at(L.sellAt))) throw new Error('the levels do not leave a stop on the losing side');
          const ids = {};
          // saved BEFORE the orders go: a pass that ends before an answer leaves this record, which finds its orders by their levels
          Object.assign(rec, { status: 'placing', placedAt: iso(), volume, ...(linked ? {} : { balance }), risk: +riskNow.toFixed(5), stop, orders: ids, digits, symbolId: sym.symbolId }); J.trades.push(rec); dirty = true; write(false);
          const unsure = (e) => !(e && e.code) && UNSURE.test(String(e && e.message));
          try { const b = await s.send(PT.NEW_ORDER_REQ, { ...base, tradeSide: 1, stopPrice: at(L.buyAt) }, PT.EXECUTION_EVENT, pendingStep); ids.buy = b.order && b.order.orderId != null ? String(b.order.orderId) : null; }
          catch (e) { if (unsure(e)) { rec.why = 'no answer to the buy order: looked for by its level next pass'; did.push(`${w.k} no answer`); continue; } throw e; }
          try { const q = await s.send(PT.NEW_ORDER_REQ, { ...base, tradeSide: 2, stopPrice: at(L.sellAt) }, PT.EXECUTION_EVENT, pendingStep); ids.sell = q.order && q.order.orderId != null ? String(q.order.orderId) : null; }
          catch (e) { if (unsure(e)) { rec.why = 'no answer to the sell order: looked for by its level next pass'; did.push(`${w.k} no answer`); continue; }
            if (ids.buy) try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(ids.buy) }, PT.EXECUTION_EVENT, cancelStep); } catch (e2) {} throw new Error('the sell order was refused (the buy order was cancelled): ' + e.message); }
          rec.status = 'placed';
          dirty = true; did.push(`${w.k} placed`); log(`vb: ${M.name} buy stop ${at(L.buyAt)} / sell stop ${at(L.sellAt)}, stop ${stop}, volume ${volume}`); continue;
        }
        if (w.what === 'find') {   // a 'placing' record: its orders (or the position one opened) by their exact levels
          const rec = w.rec, at = (v) => +(+v).toFixed(Number.isFinite(+rec.digits) ? +rec.digits : 2), F = byLevels(rec, rec.symbolId, at, idsOf(rec)), ids = { ...(rec.orders || {}), ...F.ids };
          if (F.pid || (ids.buy && ids.sell)) { Object.assign(rec, { status: 'placed', orders: ids, ...(F.pid ? { fillPid: F.pid } : {}) }); delete rec.why; dirty = true; did.push(`${w.k} found`); }
          else if (now - Date.parse(rec.placedAt) / 1000 > 120 || now >= rec.exitAt) { for (const id of Object.values(ids)) { const o = orders.find((x) => String(x.orderId) === String(id)); if (o) try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(id) }, PT.EXECUTION_EVENT, cancelStep); } catch (e) {} }
            Object.assign(rec, { status: 'error', why: (rec.why ? rec.why + '; ' : '') + 'not both orders were found at the broker: the day is left (what was found is cancelled)' }); dirty = true; did.push(`${w.k} error`); }
          continue;
        }
        const rec = w.rec, p = rec.status === 'open' ? (rec.positionId != null ? positions.find((x) => String(x.positionId) === String(rec.positionId)) : positions.find(oursPos(M, rec.day))) || null : await filledOf(M, rec);
        if (p && rec.status === 'placed') {   // one order filled: it is the day's trade
          Object.assign(rec, { status: 'open', side: sideOf(p.tradeData), fill: +p.price || null, positionId: String(p.positionId), filledSeen: iso() }); dirty = true;
          if (!(+p.stopLoss > 0)) {   // RULE 1
            try { await s.send(PT.AMEND_POSITION_SLTP_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), stopLoss: rec.stop }, PT.EXECUTION_EVENT, amendStep); rec.stopSetBy = 'amend'; }
            catch (e) { const ev = await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); Object.assign(rec, { status: 'closed', exitAt2: iso(), exit: +(ev.deal && ev.deal.executionPrice) || null, how: 'closed at once: the broker took no stop' }); rec.R = R1(rec, rec.exit); }
          } else rec.brokerStop = +p.stopLoss;
          await cancel(M, rec); did.push(`${w.k} filled ${rec.side}`);
        } else if (!p && rec.status === 'open') {   // the position is gone before 21:00: its stop
          Object.assign(rec, { status: 'closed', exit: rec.stop, how: 'stopped at the broker', closedSeen: iso() }); rec.R = R1(rec, rec.exit); dirty = true; await cancel(M, rec); did.push(`${w.k} stopped`);
        } else if (!p && rec.status === 'placed' && w.what === 'watch') {   // an order that filled AND stopped between two looks leaves one order behind
          const left = mineOf(M, rec).length;
          if (left < 2 && linksOk && now - Date.parse(rec.placedAt) / 1000 > 90) { Object.assign(rec, { status: 'closed', how: 'an order filled and stopped between two looks (the other was cancelled)', exit: rec.stop, R: -1, closedSeen: iso() }); dirty = true; await cancel(M, rec); did.push(`${w.k} filled and stopped`); }
        }
        // switched off with its orders still resting: cancelled now; what became of them is read on the next look, never assumed
        if (w.what === 'off' && rec.status === 'placed') {
          if (mineOf(M, rec).length) { await cancel(M, rec); rec.offAt = iso(); dirty = true; did.push(`${w.k} orders cancelled (${linked && linked.on ? 'daily loss limit' : 'switched off'})`); }
          else if (linksOk && [...idsOf(rec)].some((id) => links && links.has(id))) { Object.assign(rec, { status: 'closed', how: 'an order filled and stopped before the switch-off was carried out', exit: rec.stop, R: -1, closedSeen: iso() }); dirty = true; did.push(`${w.k} filled and stopped`); }
          else if (linksOk) { Object.assign(rec, { status: 'nofill', how: linked && linked.on ? 'cancelled at your daily loss limit before either level was reached' : 'switched off before either level was reached', closedSeen: iso() }); dirty = true; did.push(`${w.k} off`); }
          continue;
        }
        if (w.what === 'exit' && rec.status === 'placed' && !linksOk) { await cancel(M, rec); continue; }   // the deal list did not answer: a fill may be there, looked at again next pass
        if (w.what === 'exit' && (rec.status === 'placed' || rec.status === 'open')) {
          await cancel(M, rec);
          if (rec.status === 'open' && p) { const ev = await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep);
            Object.assign(rec, { status: 'closed', exit: +(ev.deal && ev.deal.executionPrice) || null, how: now - rec.exitAt > 300 ? 'time exit, late' : 'time exit 21:00', closedSeen: iso() }); rec.R = R1(rec, rec.exit); }
          else if (rec.status === 'placed') Object.assign(rec, { status: 'nofill', how: 'neither level was reached by 21:00', closedSeen: iso() });
          dirty = true; did.push(`${w.k} ${rec.status}`);
        }
      } catch (e) { const why = scrub(String((e && e.message) || e)).slice(0, 160); log(`vb: ${w.k}: ${why}`);
        if (w.what === 'place') { const had = J.trades.find((x) => x.id === `${w.k}-${day}`); if (had) Object.assign(had, { status: 'error', why }); else J.trades.push({ id: `${w.k}-${day}`, market: w.k, day, status: 'error', why }); dirty = true; } did.push(`${w.k} error`); }
    }
    // the broker's own exit of each record booked at its stop price, still in the deal list (last 29 days); read only
    const toFix = J.trades.filter((x) => x.status === 'closed' && x.positionId && x.exitFrom !== 'broker' && /stopped at the broker/.test(String(x.how)) && Date.parse(x.filledSeen || x.placedAt) > now * 1000 - 29 * 86400e3);
    if (s && ctid && toFix.length) {
      try { const cl = await dealCloses(s, ctid, Math.min(...toFix.map((x) => Date.parse(x.placedAt || x.filledSeen))), now * 1000 + 60e3); let n = 0;
        for (const x of toFix) if (vbBrokerExit(x, cl.get(String(x.positionId)))) n++;
        if (n) { dirty = true; did.push(`${n} exit(s) from the broker's deals`); } }
      catch (e) { log('vb: deal list not read for the exits: ' + scrub(String((e && e.message) || e)).slice(0, 100)); }
    }
  } catch (e) { const why = scrub(String((e && e.message) || e)).slice(0, 160); log('vb: ' + why); if (linked) { J.lastError = { at: iso(), why }; dirty = true; } return { error: true, did }; }
  finally { if (s) s.close(); if (dirty) write(); }
  await pause(0); return { did };
}

// OANDA mid 5-minute candles (the studies' feed), the last 8 days, the forming candle included (the day's open is its open)
export async function oandaRows(sym, now, base = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/') {
  const r = await fetch(`${base.replace(/\/?$/, '/')}bars?sym=${sym}&tf=5m&from=${now - 8 * DAY}&to=${now + 300}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`candles: HTTP ${r.status}`);
  const j = await r.json(); return (j.bars || []).map((b) => [b.time, +b.open, +b.high, +b.low, +b.close]).sort((a, b) => a[0] - b[0]);
}
if (process.argv[1] && process.argv[1].endsWith('vb-demo.mjs')) {
  const dir = process.argv[2] || 'data';
  if (process.argv.includes('--linked')) {   // each demo account the owner switched on, side by side; the files go with the loop's next save
    const list = await fetchOriginal(process.env, fetch, 'breakouts'); if (!list) { console.log('vb linked: ' + (fetchOriginal.why || 'no list')); process.exit(0); }
    let feed = {}; const bars = (sym, now) => (feed[sym] ||= oandaRows(sym, now));   // one read of the candles for all accounts
    await Promise.all(list.map((o) => step({ dir, bars, linked: o }).then((r) => { if (r.did && r.did.length) console.log(`vb linked (${o.ref.slice(-4)}): ` + r.did.join(', ')); }).catch(() => console.log(`vb linked (${o.ref.slice(-4)}): failed`))));
    process.exit(0);
  }
  const { execFileSync } = await import('node:child_process');
  const live = process.argv.includes('--live'), rel = live ? 'live' : 'vb/trades.json';
  const save = () => { try { execFileSync('node', ['council/datasync.mjs', dir, 'save', `Breakout ${live ? 'live' : 'demo'} ${new Date().toISOString().slice(0, 16)}Z`, rel], { stdio: 'inherit' }); } catch (e) { console.log('vb: save failed (kept locally)'); } };
  const out = await step({ dir, bars: oandaRows, save, mode: live ? 'live' : 'demo' }); if (out.did && out.did.length) console.log('vb:', out.did.join(', '));
}
