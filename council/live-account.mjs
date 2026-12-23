// The live account's snapshot for the site (27 Nov 2026, owner: "okey" to a live account card). READ ONLY: it connects the way the
// live jobs do (council/live.mjs liveConnect: CTRADER_LIVE=on, config.json live on, the one live account named there) and sends
// only TRADER_REQ, RECONCILE_REQ, SYMBOLS_LIST_REQ and DEAL_LIST_REQ (29 Nov 2026: the closed deals of the last 30 days, for the
// Live account page's statistics): no order, amend or close message is in this file (a test reads it).
// Writes council-data live/account.json: balance, the day's start and loss against the daily stop (live/day.json), open positions
// and resting orders. The login is masked; no token or account id is written.
//   node council/live-account.mjs <dataDir>
import fs from 'node:fs';
import path from 'node:path';
import { PT, scrubber } from './ctrader-mirror.mjs';
import { liveConfig, liveEnvOk, liveConnect } from './live.mjs';
import { readConfig } from './owner-config.mjs';

const SIDE = { 1: 'buy', 2: 'sell' };
// pure: the broker's answers -> the file's shape
export function shape({ trader, positions, orders, names, day, at, cfg, deals = [] }) {
  const md = Number.isFinite(+trader.moneyDigits) ? +trader.moneyDigits : 2, money = (v) => (v == null ? null : +(Number(v) / 10 ** md).toFixed(2));
  const nameOf = (id) => (names.find((n) => String(n.symbolId) === String(id)) || {}).symbolName || String(id);
  const balance = money(trader.balance), L = liveConfig(cfg);
  const pos = (positions || []).map((p) => {
    const td = p.tradeData || {};
    return { symbol: nameOf(td.symbolId), side: SIDE[td.tradeSide] || String(td.tradeSide), volume: +td.volume || null, entry: +p.price || null,
      stop: +p.stopLoss > 0 ? +p.stopLoss : null, target: +p.takeProfit > 0 ? +p.takeProfit : null, label: td.label || null,
      openedAt: td.openTimestamp ? new Date(+td.openTimestamp).toISOString() : null, swap: money(p.swap) };
  });
  const ord = (orders || []).map((o) => { const td = o.tradeData || {};
    return { symbol: nameOf(td.symbolId), side: SIDE[td.tradeSide] || String(td.tradeSide), volume: +td.volume || null, price: +o.limitPrice || +o.stopPrice || null,
      stop: +o.stopLoss > 0 ? +o.stopLoss : null, target: +o.takeProfit > 0 ? +o.takeProfit : null, label: td.label || null }; });
  // closed positions from the closing deals: net = gross profit + swap + commission (the account's currency)
  const closed = (deals || []).filter((x) => x && x.closePositionDetail).map((x) => { const c = x.closePositionDetail, cd = Number.isFinite(+c.moneyDigits) ? +c.moneyDigits : md, m = (v) => (v == null ? 0 : Number(v) / 10 ** cd);
    return { positionId: String(x.positionId), symbol: nameOf(x.symbolId), side: x.tradeSide === 1 ? 'sell' : 'buy', entry: c.entryPrice != null ? +c.entryPrice : null, exit: x.executionPrice != null ? +x.executionPrice : null,
      closedAt: new Date(+(x.executionTimestamp || x.createTimestamp)).toISOString(), net: +(m(c.grossProfit) + m(c.swap) + m(c.commission)).toFixed(2) }; })
    .sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1)).slice(0, 300);
  const today = at.slice(0, 10), d = day && day.day === today && day.start > 0 ? day : null;
  return { at, account: L.tail ? '…' + L.tail.slice(-3) : null, balance, dayStop: L.dayStop || null, risk: L.risk || null, goldRisk: L.goldRisk || null,
    day: d ? { day: d.day, start: d.start, loss: balance > 0 ? +((d.start - balance) / d.start).toFixed(4) : null } : { day: today, start: null, loss: null },
    positions: pos, orders: ord, noStop: pos.filter((p) => p.stop == null).length, closed };
}

// The broker is asked for 30 days only. A closing deal of one of the BOT's own positions (`mine`: the position ids of live/obsidian.json) stays in the
// file after that, from the snapshot before: without it the bot's record on the Live page would lose its first trades after a month, and show them
// as "Not closed yet" (23 Dec 2026). Trades made by hand are not kept longer. Another account's snapshot is never mixed in.
export function keepClosed(out, prev, mine) {
  if (!prev || !Array.isArray(prev.closed) || !prev.account || prev.account !== out.account) return out;
  const key = (c) => [c.positionId, c.closedAt, c.net].join('|'), have = new Set(out.closed.map(key)), ids = new Set((mine || []).map(String));
  const gap = (c) => out.closedFrom && c.closedAt < out.closedFrom && Date.parse(c.closedAt) >= Date.parse(out.at) - 30 * 86400e3;   // the broker did not answer for that week (23 Dec 2026)
  const old = prev.closed.filter((c) => c && (ids.has(String(c.positionId)) || gap(c)) && !have.has(key(c)));
  return old.length ? { ...out, closed: [...out.closed, ...old].sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1)) } : out;
}

export async function snapshot({ env = process.env, dir = 'data', WS = globalThis.WebSocket, now = Date.now() } = {}) {
  const cfg = readConfig(dir), L = liveConfig(cfg);
  if (L.off) return { off: L.off };
  if (!liveEnvOk(env)) return { off: 'CTRADER_LIVE is not on' };
  const scrub = scrubber(env); let s;
  try {
    let ctid; ({ s, ctid } = await liveConnect({ env, dir, account: L.account, WS, scrub }));
    const trader = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {};
    const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES);
    const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [];
    const deals = [], to0 = now, from = now - 30 * 86400e3;
    let read = to0;   // closed trades are known from here on; a week that could not be read is filled from the snapshot before (keepClosed)
    try { for (let to = to0; to > from && deals.length < 1000; to -= 7 * 86400e3, read = to) deals.push(...((await s.send(PT.DEAL_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: Math.max(from, to - 7 * 86400e3), toTimestamp: to, maxRows: 500 }, PT.DEAL_LIST_RES)).deal || [])); } catch (e) {}
    let day = null; try { day = JSON.parse(fs.readFileSync(path.join(dir, 'live', 'day.json'), 'utf8')); } catch (e) {}
    const out = shape({ trader, positions: rc.position, orders: rc.order, names, day, at: new Date(now).toISOString(), cfg, deals });
    return read > from ? { ...out, closedFrom: new Date(read).toISOString() } : out;
  } finally { if (s) s.close(); }
}

if (process.argv[1] && process.argv[1].endsWith('live-account.mjs')) {
  const dir = process.argv[2] || 'data';
  try {
    let out = await snapshot({ dir });
    if (out.off) { console.log('live account:', out.off); process.exit(0); }
    const f = path.join(dir, 'live', 'account.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
    const read = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }, bot = read(path.join(dir, 'live', 'obsidian.json')), n30 = out.closed.length;
    out = keepClosed(out, read(f), ((bot && bot.trades) || []).map((t) => t.positionId).filter(Boolean));
    const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out, null, 1)); fs.renameSync(tmp, f);
    console.log(`live account: read, ${out.positions.length} open, ${out.orders.length} resting, ${n30} closed in 30 days`);   // no amount: the Actions log is public
  } catch (e) { console.log('live account: could not be read:', String(e && e.message || e).slice(0, 160)); }
}
