// The H1 dominant-zone limit on the Council cTrader DEMO account (23 Nov 2026, owner: "Do h1 dom (all markets) to one of the
// demo acc use the one with no trades active"). A forward DEMO record of the one family the three combination grids
// (research/edge/combo-grid, -2, -3) found when judged BEFORE costs; after costs every grid failed, and the holdout test of the
// rule (research/edge/dom-zone-holdout) is still to run. Never call it an edge: it is a before-cost tilt being watched.
//
// The rule (the grids' own zone, imported, not copied: combo-grid-3 buildZones('dom')):
// - a DOM zone = two consecutive CLOSED H1 candles of one colour, the second closing beyond the first's extreme (up: close and
//   high above the first's high; down mirrors); zone = the FIRST candle's body; up -> a buy zone, down -> a sell zone. It stands
//   until a closed H1 candle closes through its far side or 120 H1 candles pass. A forming candle never makes or ends a zone.
// - the order: a LIMIT at the near edge (buy: body top; sell: body bottom); stop = far side -/+ (half the round-trip cost +
//   0.25 x ATR(14) of H1 at the order); target = entry +/- 2 x risk. Costs = combo-grid-2 COSTS.
// - armed only for a standing zone on the right side of the price (buy zone below it, sell zone above), its near edge within
//   1 x ATR(14) of the latest price, never traded before: one order per zone, ever (id <market>-<side>-<first candle time>).
//   GOOD_TILL_DATE 24 h; an expired order is recorded 'expired' and never re-armed; a resting order is cancelled at once when
//   its zone no longer stands (a closed H1 candle through its far side, or its 120 candles are over).
// - caps: at most 3 orders + positions a market, 20 on the account (this job's own; owner, 23 Nov 2026: "allow 20 positions
//   open, risk 0.5%"); risk 0.5 % of the balance a trade (config.json dom.risk, 0.0005-0.005); under the broker's smallest volume the smallest is used only while a stop-out costs
//   at most 1 % of the balance. config.json dom = { on: false } stops it.
//
// Every order carries stopLoss AND takeProfit as absolute prices (absolute rule 1); after a fill the position is read back and,
// should the broker show no stop, it is set by amend or the position is closed at once; any position still labelled 'dom' (an
// order from before 4 Dec 2026) found without a stop and without a record is closed. Paper and demo only (absolute rule 2): the
// demo host, an account that reports isLive false, the mirror's message allowlist (session()), through the gotobi job's connect().
// No marks (4 Dec 2026, owner: "no labels on the trades placed on ctrader, no footprints nothing", every account): no order carries
// a label, a comment or a client order id. A record knows its order by the order id the broker answered with, and its position by
// the account's deal list (order id -> position id, dealLinks in council/ctrader-mirror.mjs). The record is saved as 'sending'
// (symbol, side, volume, limit price, send time) BEFORE the order goes; an answer that is lost is matched next pass to the ONE
// unmarked resting order of that symbol, side, volume and price, or the ONE unmarked position of that symbol, side and volume
// opened within seconds of the send (lostMatch), that no record of this job or of its other variant holds; none or two: nothing
// is taken (the order keeps its broker stop, target and 24 h expiry). Orders and positions from before the change still carry
// 'dom' / 'dom4' and "dom <id>" and are still found by them. The mirror manages only the positions its own records hold.
//
// Account: the Council demo account (the mirror's 'council' book = CTRADER_ACCOUNT_ID); config.json dom.account overrides.
// Run by the council loop each round and quick pass (council.yml, `timeout 45`, never fails the round). It reads H1 candles of
// every market each pass; with no order to place and nothing resting or open it does not connect. Record: council-data
// dom/trades.json. Since 6 Dec 2026 the closing deal is read from the account's deal list (1b in step); before that an exit was inferred from the H1
// candles after the fill (stop first when one candle holds both) and marked `inferred`.
import fs from 'node:fs';
import path from 'node:path';
import { PT, scrubber, orderStep, pendingStep, cancelStep, amendStep, normName, lostMatch, oldMark, dealLinks, UNSURE } from './ctrader-mirror.mjs';
import { connect, accountFor } from './gotobi.mjs';
import { buildZones } from '../research/edge/combo-grid-3/run.mjs';
import { COSTS } from '../research/edge/combo-grid-2/run.mjs';
import { readConfig } from './owner-config.mjs';

export const LABEL = 'dom';   // read only since 4 Dec 2026: orders before then carried it (and 'dom4'); none is sent with it
// A second, separate record (26 Nov 2026, owner: "yes do gold dom 4r on demo"): `node council/dom-demo.mjs data --variant gold4r`.
// The same zone, order, stop and guards on GOLD ONLY with a 4R target (the cell of research/edge/dom-gold-hourcost that made
// +0.072R a trade at measured costs in 2024-now and -0.015R in 2021-23: it FAILED its test, so this is a forward demo record to
// see which half repeats, never an edge). Its own label ('dom4': the base job never touches its orders, nor it the base job's),
// its own file dom4/trades.json and config key (config.dom4 = { on, account, risk }). Account: config.dom4.account, else the
// gotobi job's (the Shadows + LIT demo account), never the base job's small account. Risk 0.25 % of the balance a trade.
export const VARIANTS = { gold4r: { key: 'dom4', label: 'dom4', rr: 4, markets: ['xau'], risk: 0.0025, name: 'Gold DOM 4R demo' } };
const BASE = { key: 'dom', label: LABEL, rr: null, markets: null, risk: null, name: 'H1 DOM demo' };
let V = BASE;
export const RISK = 0.005, RISK_MIN = 0.0005, RISK_MAX = 0.01, MAX_RISK = 0.01, MAX_MARKET = 3, MAX_TOTAL = 20, LIFE_S = 24 * 3600, RR = 2, ATR_K = 0.25, NEAR_ATR = 1;
export const STALE_S = 2 * 3600;          // a market whose newest candle is older than this is shut: nothing is armed there
const H = 3600, DAY = 86400;
// market -> broker names to try (normalised) and the currency its price is quoted in (for the size)
// 4 Dec 2026 (owner: "Do what you think it's the best"): gold only. After costs on the 2026 record every other market was below
// zero (−518R over 7,583 trades); gold +0.06R a trade. Orders and positions already open on the others are managed to their end.
export const DESK_MARKETS = ['xau'];
export const MARKETS = {
  xau: { names: ['XAUUSD'], quote: 'USD' }, xag: { names: ['XAGUSD'], quote: 'USD' },
  eurusd: { names: ['EURUSD'], quote: 'USD' }, gbpusd: { names: ['GBPUSD'], quote: 'USD' }, audusd: { names: ['AUDUSD'], quote: 'USD' }, nzdusd: { names: ['NZDUSD'], quote: 'USD' },
  usdjpy: { names: ['USDJPY'], quote: 'JPY' }, usdcad: { names: ['USDCAD'], quote: 'CAD' }, usdchf: { names: ['USDCHF'], quote: 'CHF' },
  eurjpy: { names: ['EURJPY'], quote: 'JPY' }, gbpjpy: { names: ['GBPJPY'], quote: 'JPY' }, audjpy: { names: ['AUDJPY'], quote: 'JPY' }, cadjpy: { names: ['CADJPY'], quote: 'JPY' },
  eurgbp: { names: ['EURGBP'], quote: 'GBP' }, euraud: { names: ['EURAUD'], quote: 'AUD' },
  nas100: { names: ['NAS100', 'US100', 'USTEC'], quote: 'USD' },                    // the mirror's names (ctrader/symbols.json: NAS100)
  spx500: { names: ['US500', 'SPX500', 'US500.cash'], quote: 'USD' },               // ctrader/symbols.json: US500
  de40: { names: ['GER40', 'DE40', 'GER30', 'DE30', 'DAX40', 'GER40.cash'], quote: 'EUR' } };   // not in any file yet: the first name the broker lists wins
// the USD value of one unit of a quote currency, from the latest prices of the job's own markets (null = unknown: no trade)
export function usdPer(quote, px) {
  if (quote === 'USD') return 1;
  const p = (k) => (px && px[k] > 0 ? px[k] : null);
  if (quote === 'JPY') return p('usdjpy') ? 1 / p('usdjpy') : null;
  if (quote === 'CAD') return p('usdcad') ? 1 / p('usdcad') : null;
  if (quote === 'CHF') return p('usdchf') ? 1 / p('usdchf') : null;
  if (quote === 'GBP') return p('gbpusd');
  if (quote === 'AUD') return p('audusd');
  if (quote === 'EUR') return p('eurusd');
  return null;
}

export const idOf = (market, side, t) => `${market}-${side}-${t}`;
export const commentOf = (id) => `${V.label} ${id}`;
// ATR(14): the mean true range of the last 14 closed candles (needs 15)
export function atr14(L) { if (L.length < 15) return null; let s = 0; for (let i = L.length - 14; i < L.length; i++) s += Math.max(L[i].h - L[i].l, Math.abs(L[i].h - L[i - 1].c), Math.abs(L[i].l - L[i - 1].c)); return s / 14; }
// rows [[t, o, h, l, c]] (the forming candle may be the last) -> closed candles, the zones (all, with `stands`), ATR, last price
export function read(rows, now) {
  const L = (rows || []).filter((r) => r[0] + H <= now).map((r) => ({ t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], e: r[0] + H }));
  const last = rows && rows.length ? rows[rows.length - 1] : null, price = last ? +last[4] : null, lastT = last ? last[0] : null;
  const zones = L.length >= 2 ? buildZones('dom', L).map((z) => { const side = z.d > 0 ? 'buy' : 'sell', t1 = L[z.i - 1].t;
    return { side, bot: z.bot, top: z.top, t: t1, formed: z.at, end: z.end, stands: !Number.isFinite(z.end) || z.end > now }; }) : [];
  return { L, zones, atr: atr14(L), price, lastT };
}
// the order for one zone (prices unrounded); null when the levels leave no room
export function plan(z, atr, cost, rr = V.rr || RR) {
  const s = z.side === 'buy' ? 1 : -1, entry = s > 0 ? z.top : z.bot, pad = cost / 2 + ATR_K * atr, stop = s > 0 ? z.bot - pad : z.top + pad, risk = Math.abs(entry - stop);
  if (!(risk > 0)) return null;
  return { entry, stop, target: entry + s * rr * risk, risk };
}
// zones to arm on one market now: standing, right side of the price, near edge within 1 ATR, not traded before
export function armable(market, R, have) {
  if (!(R.atr > 0) || !(R.price > 0)) return [];
  return R.zones.filter((z) => z.stands && !have.has(idOf(market, z.side, z.t)) && (z.side === 'buy' ? R.price > z.top && R.price - z.top <= NEAR_ATR * R.atr : R.price < z.bot && z.bot - R.price <= NEAR_ATR * R.atr));
}
// the exit after a fill read from H1 candles (stop first when one candle holds both); null = neither reached on the candles
export function inferExit(rec, L, from) {
  const s = rec.side === 'buy' ? 1 : -1;
  for (const b of L) { if (b.e <= from) continue;
    const hitS = s > 0 ? b.l <= rec.stop : b.h >= rec.stop, hitT = s > 0 ? b.h >= rec.target : b.l <= rec.target;
    if (hitS) return { exit: rec.stop, how: 'stop (inferred from the H1 candles)', at: b.t };
    if (hitT) return { exit: rec.target, how: 'target (inferred from the H1 candles)', at: b.t }; }
  return null;
}
// R against the risk the order was sized on (limit entry to stop), not fill to stop: a limit gapped through on a release fills next
// to its stop, and fill to stop then turned a 2.5R loss into -76.75R (USD/JPY, 4 Dec 2026 13:30 UTC). Reporting only.
export const Rof = (rec, exit) => { const d = Math.abs((rec.entry ?? rec.fill) - rec.stop); return rec.fill != null && exit != null && d > 0 ? +((rec.side === 'buy' ? 1 : -1) * (exit - rec.fill) / d).toFixed(3) : null; };
// a closed record from before the fix is measured again once (its old figure kept as rWas)
// the broker's own close of each position id, from the account's deal list: Map positionId -> { exit, at (ms) }, the last closing deal
export function closesOf(deals) {
  const m = new Map();
  for (const d of deals || []) { if (!d || !d.closePositionDetail || d.positionId == null || !(+d.executionPrice > 0)) continue;
    const k = String(d.positionId), at = +d.executionTimestamp || +d.createTimestamp || 0, cur = m.get(k); if (!cur || at >= cur.at) m.set(k, { exit: +d.executionPrice, at }); }
  return m;
}
// a closed record takes the broker's exit: replaces one inferred from another feed's H1 candles, fills one that was unknown
export function brokerExit(rec, c) {
  if (!c) return false;
  if (rec.exit != null && rec.exit !== c.exit) rec.exitWas = rec.exit;
  Object.assign(rec, { exit: c.exit, exitFrom: 'broker', closedAt: new Date(c.at).toISOString() });
  if (!/closed at once/.test(String(rec.how))) rec.how = (rec.target != null && Math.abs(c.exit - rec.target) < Math.abs(c.exit - rec.stop) ? 'target' : 'stop') + ' at the broker (its own deal)';
  if (rec.inferred) rec.inferred = false;
  rec.R = Rof(rec, rec.exit); rec.rBase = 'planned'; return true;
}
export const rebaseR = (trades) => { let n = 0; for (const x of trades || []) { if (x.status !== 'closed' || x.rBase === 'planned' || x.exit == null || x.R == null) continue; const r = Rof(x, x.exit); if (r != null && r !== x.R) { x.rWas = x.R; x.R = r; n++; } x.rBase = 'planned'; } return n; };
const LIVE = (x) => x.status === 'placed' || x.status === 'open' || x.status === 'sending';   // sending: saved before the order went
const NOTNOW = /MARKET_CLOSED|SYMBOL_HAS_HOLIDAY|NO_QUOTES|TRADING_DISABLED|not tradable now/;

export async function step({ env = process.env, dir = 'data', WS = globalThis.WebSocket, clock = () => Date.now(), bars: barsFn, save = () => {}, log: log0 = console.log, variant = null } = {}) {
  V = variant ? VARIANTS[variant] : BASE; if (!V) throw new Error('dom: unknown variant ' + variant);
  const log = V === BASE ? log0 : (m) => log0(String(m).replace(/^dom:/, V.key + ':'));
  const scrub = scrubber(env), file = path.join(dir, V.key, 'trades.json'), now = Math.floor(clock() / 1000), iso = () => new Date(Math.floor(clock() / 1000) * 1000).toISOString();
  let J; try { J = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (fs.existsSync(file)) { log(`dom: ${V.key}/trades.json does not parse: left as it is`); return { skipped: 'file' }; } J = { trades: [] }; }
  J.trades = J.trades || []; J.notOffered = J.notOffered || {};
  const rebased = rebaseR(J.trades); if (rebased) log(`dom: ${rebased} closed record(s) measured again against the planned risk`);
  const cfg = readConfig(dir);   // config.json with the owner's demo settings on top (council/owner-config.mjs)
  const C = cfg[V.key] || {}; if (C.on === false) return { skipped: 'off' };
  if (String(env.CTRADER_MIRROR || '').trim().toLowerCase() !== 'on' || ['CTRADER_CLIENT_ID', 'CTRADER_CLIENT_SECRET', 'CTRADER_ACCESS_TOKEN', 'CTRADER_ENV'].some((x) => !env[x]) || String(env.CTRADER_ENV).trim().toLowerCase() !== 'demo') { log('dom: cTrader demo not configured'); return { skipped: 'config' }; }
  const account = (C.account && String(C.account).trim()) || (V === BASE ? String(env.CTRADER_ACCOUNT_ID || '').trim() : String(accountFor(dir, env, cfg) || '').trim()); if (!account) { log('dom: no demo account for it'); return { skipped: 'account' }; }
  const risk = Math.min(RISK_MAX, Math.max(RISK_MIN, +C.risk || V.risk || RISK));
  // 25 Nov 2026 (owner: "All the orders must be the ones included in the edge"): the job arms the DOM desk's eight markets (a test
  // compares DESK_MARKETS with council/edge-desks-2.mjs); config.dom.markets may narrow them further, never widen
  const markets = Object.keys(MARKETS).filter((k) => DESK_MARKETS.includes(k) && (!V.markets || V.markets.includes(k)) && (!Array.isArray(C.markets) || C.markets.includes(k)));
  // candles of every market (a failed market is left out of this pass)
  const R = {}, px = {};
  await Promise.all(markets.map(async (k) => { try { const rows = await barsFn(k, now); R[k] = read(rows, now); if (R[k].price > 0) px[k] = R[k].price; } catch (e) { log(`dom: ${k}: ${scrub(String(e.message || e)).slice(0, 100)}`); } }));
  // 24 Nov 2026 (owner: the DOM job moved to a new $100 demo account): a record belongs to the account it was placed on (`acct`;
  // a record from before has none = the default account). Records of another account are left as they are: their orders and
  // positions carry their own stop, target and 24 h expiry at the broker, and this pass never reads or counts them.
  const tag = (a) => '…' + String(a || '').replace('*', '').trim().slice(-4), cur = tag(account), dflt = tag(env.CTRADER_ACCOUNT_ID), here = (x) => (x.acct || dflt) === cur;   // a tag, never the account number
  const have = new Set(J.trades.map((x) => x.id)), live = J.trades.filter((x) => LIVE(x) && here(x)), perMarket = (k) => J.trades.filter((x) => LIVE(x) && here(x) && x.market === k).length;
  const arms = [];
  for (const k of markets) { const r = R[k]; if (!r || !(r.lastT != null && now - r.lastT <= STALE_S)) continue;
    if (J.notOffered[k] && now - J.notOffered[k] < DAY) continue;
    for (const z of armable(k, r, have)) arms.push({ k, z }); }
  if (!arms.length && !live.length) { if (rebased) write(); return { skipped: 'nothing due' }; }
  const write = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.tmp'; if (J.trades.length > 5000) J.trades = J.trades.slice(-5000); J.at = iso(); fs.writeFileSync(tmp, JSON.stringify(J, null, 1)); fs.renameSync(tmp, file); save(); };
  const did = []; let s = null, ctid, dirty = rebased > 0;
  try {
    ({ s, ctid } = await connect({ env, dir, account, WS, scrub }));
    if (J.conn && J.conn.error) { J.conn = { ok: true, acct: cur, since: iso() }; dirty = true; }   // back after a refusal: said once
    const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES), positions = rc.position || [], orders = rc.order || [];
    // old orders and positions (before 4 Dec 2026) by their label and comment; new ones by the broker ids the records hold
    const mine = (x) => oldMark(x, V.label) != null, byComment = (list, id) => list.find((x) => oldMark(x, V.label) === commentOf(id));
    // filled limits: order id -> position id from the account's deals since the oldest resting record (read once, only when needed)
    const gone = live.filter((x) => x.status === 'placed' && x.orderId && !orders.some((o) => String(o.orderId) === String(x.orderId)));
    let links = new Map();
    if (gone.length) { try { links = await dealLinks(s, ctid, Math.min(...gone.map((x) => Date.parse(x.placedAt) || now * 1000)), now * 1000 + 60e3); } catch (e) { log('dom: deal list not read: ' + scrub(String(e.message || e)).slice(0, 100)); } }
    const posOf = (rec) => (rec.positionId && positions.find((x) => String(x.positionId) === String(rec.positionId)))
      || (rec.orderId && links.has(String(rec.orderId)) && positions.find((x) => String(x.positionId) === links.get(String(rec.orderId)))) || byComment(positions, rec.id) || null;
    const ordOf = (rec) => (rec.orderId && orders.find((x) => String(x.orderId) === String(rec.orderId))) || byComment(orders, rec.id) || null;
    // what this job and its other variant (dom / dom4 may share an account) already hold: never a candidate for a lost answer
    const held = () => { const ids = new Set(); const add = (list) => { for (const x of list || []) { if (x.positionId) ids.add('p' + x.positionId); if (x.orderId) ids.add('o' + x.orderId); } };
      add(J.trades); for (const W of [BASE, ...Object.values(VARIANTS)]) if (W.key !== V.key) { try { add(JSON.parse(fs.readFileSync(path.join(dir, W.key, 'trades.json'), 'utf8')).trades); } catch (e) {} }
      for (const x of links.values()) ids.add('p' + x); return ids; };
    const sameSide = (td, side) => td.tradeSide === side || td.tradeSide === (side === 1 ? 'BUY' : 'SELL');
    // a record saved as 'sending' whose answer was lost: its resting order, else its position (filled at once), else after ten minutes an error
    for (const rec of live.filter((x) => x.status === 'sending')) {
      const h = held(), side = rec.side === 'sell' ? 2 : 1;
      const os = orders.filter((o) => { const td = o.tradeData || {}; return !h.has('o' + o.orderId) && !td.label && Number(td.symbolId) === Number(rec.symbolId) && sameSide(td, side) && +td.volume === +rec.volume && Math.abs(+o.limitPrice - +rec.entry) < 1e-9; });
      const own = new Set([...h].filter((x) => x[0] === 'p').map((x) => x.slice(1))), p = os.length ? null : lostMatch(positions, own, { symbolId: rec.symbolId, side, volume: rec.volume, sentAt: rec.sentAt });
      if (os.length === 1) { Object.assign(rec, { status: 'placed', orderId: String(os[0].orderId), found: true }); delete rec.why; dirty = true; did.push(`${rec.id} found (answer was lost)`); }
      else if (p) { Object.assign(rec, { status: 'placed', positionId: String(p.positionId), found: true }); delete rec.why; dirty = true; did.push(`${rec.id} found filled (answer was lost)`); }
      else if (now * 1000 - Date.parse(rec.sentAt) > 600e3) { Object.assign(rec, { status: 'error', why: (rec.why ? rec.why + '; ' : '') + (os.length > 1 ? 'two or more orders could be it: none taken' : 'no answer and nothing found at the broker'), closedSeen: iso() }); dirty = true; did.push(`${rec.id} error`); }
    }
    const sideOf = (td) => (+td.tradeSide === 2 || td.tradeSide === 'SELL' ? 'sell' : 'buy');
    const closePos = async (p) => s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep);
    // RULE 1 on a filled position: a stop at the broker, else set by amend, else closed at once
    const guard = async (rec, p) => {
      if (+p.stopLoss > 0) { rec.brokerStop = +p.stopLoss; return true; }
      try { await s.send(PT.AMEND_POSITION_SLTP_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), stopLoss: rec.stop, takeProfit: rec.target }, PT.EXECUTION_EVENT, amendStep); rec.stopSetBy = 'amend'; rec.brokerStop = rec.stop; return true; }
      catch (e) { const ev = await closePos(p); Object.assign(rec, { status: 'closed', exit: +(ev.deal && ev.deal.executionPrice) || null, how: 'closed at once: the broker took no stop', closedSeen: iso() }); rec.R = Rof(rec, rec.exit); return false; }
    };
    // 1. what is resting or open
    for (const rec of live) {
      if (rec.status === 'sending') continue;   // still looked for above
      try {
        const p = posOf(rec), o = ordOf(rec), r = R[rec.market];
        if (p) {
          if (rec.status === 'placed') { Object.assign(rec, { status: 'open', fill: +p.price || null, positionId: String(p.positionId), filledAt: p.tradeData.openTimestamp ? new Date(+p.tradeData.openTimestamp).toISOString() : iso() }); dirty = true; did.push(`${rec.id} filled`); }
          const had = rec.brokerStop; await guard(rec, p); if (rec.brokerStop !== had || rec.status === 'closed') dirty = true;
          if (o) { try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(o.orderId) }, PT.EXECUTION_EVENT, cancelStep); } catch (e) {} }
          continue;
        }
        if (rec.status === 'open') {   // the position is gone: its stop or its target at the broker (the deal is not read)
          const fT = rec.filledAt ? Date.parse(rec.filledAt) / 1000 : Date.parse(rec.placedAt) / 1000, x = r ? inferExit(rec, r.L, fT - H) : null;
          Object.assign(rec, { status: 'closed', closedSeen: iso(), inferred: true, exit: x ? x.exit : null, how: x ? x.how : 'closed at the broker; exit unknown (neither level on the H1 candles yet)' }); rec.R = x ? Rof(rec, x.exit) : null;
          dirty = true; did.push(`${rec.id} closed`); continue;
        }
        // placed, no position
        const zone = r ? r.zones.find((z) => z.t === rec.zone.t && z.side === rec.side) : null, gone = r && (!zone || !zone.stands);
        if (o) {
          if (gone || now >= rec.expiresAt) {
            try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(o.orderId) }, PT.EXECUTION_EVENT, cancelStep);
              Object.assign(rec, { status: now >= rec.expiresAt ? 'expired' : 'cancelled', how: now >= rec.expiresAt ? 'not filled in 24 h' : 'the zone no longer stands (a closed H1 candle through its far side, or its 120 candles are over)', closedSeen: iso() }); dirty = true; did.push(`${rec.id} ${rec.status}`); }
            catch (e) { /* filled meanwhile: the next look sees the position */ }
          }
          continue;
        }
        if (now >= rec.expiresAt - 60) { Object.assign(rec, { status: 'expired', how: 'not filled in 24 h (removed by the broker)', closedSeen: iso() }); dirty = true; did.push(`${rec.id} expired`); continue; }
        // the order left before its expiry with no position: filled and closed between two looks, or removed by hand
        const pT = Date.parse(rec.placedAt) / 1000, filled = r && r.L.some((b) => b.e > pT && (rec.side === 'buy' ? b.l <= rec.entry : b.h >= rec.entry));
        if (filled) { const x = inferExit({ ...rec, fill: rec.entry }, r.L, pT); rec.fill = rec.entry;
          Object.assign(rec, { status: 'closed', closedSeen: iso(), inferred: true, exit: x ? x.exit : null, how: 'filled and closed between two looks: ' + (x ? x.how : 'exit unknown') }); rec.R = x ? Rof(rec, x.exit) : null; }
        else Object.assign(rec, { status: 'cancelled', how: 'the order left the account before its expiry, unfilled (removed outside this job)', closedSeen: iso() });
        dirty = true; did.push(`${rec.id} ${rec.status}`);
      } catch (e) { log(`dom: ${rec.id}: ${scrub(String(e.message || e)).slice(0, 160)}`); }
    }
    // 1b. the broker's exit of each closed record still in the deal list (last 30 days), read in 7-day pieces (6 Dec 2026: 98 of 187
    //     closed records had no exit, and the rest an exit inferred from another feed's candles, which sees a target more often than a
    //     tight stop). Read only: no order is sent here.
    const toFix = J.trades.filter((x) => here(x) && x.status === 'closed' && x.positionId && x.exitFrom !== 'broker' && Date.parse(x.filledAt || x.placedAt) > now * 1000 - 29 * 86400e3);
    if (toFix.length) {
      try { const deals = [], to = now * 1000 + 60e3;
        for (let a = Math.min(...toFix.map((x) => Date.parse(x.filledAt || x.placedAt))) - 60e3; a < to; a += 7 * 86400e3) deals.push(...((await s.send(PT.DEAL_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: Math.floor(a), toTimestamp: Math.floor(Math.min(a + 7 * 86400e3, to)), maxRows: 1000 }, PT.DEAL_LIST_RES)).deal || []));
        const cl = closesOf(deals); let n = 0; for (const x of toFix) if (brokerExit(x, cl.get(String(x.positionId)))) n++;
        if (n) { dirty = true; did.push(`${n} exit(s) from the broker's deals`); } }
      catch (e) { log('dom: deal list not read for the exits: ' + scrub(String(e.message || e)).slice(0, 100)); }
    }
    // 2. any position still labelled 'dom' (before 4 Dec 2026) with no stop and no record: closed (rule 1). An unmarked position
    //    with no record cannot be told from a hand trade and is not touched; every position a record holds was guarded in 1.
    for (const p of positions.filter(mine)) { const c = String((p.tradeData || {}).comment || ''); if (+p.stopLoss > 0 || J.trades.some((x) => here(x) && commentOf(x.id) === c && x.status === 'open')) continue;
      try { await closePos(p); log(`dom: closed a 'dom' position without a stop and without a record (${c})`); did.push('orphan closed'); } catch (e) { log('dom: an orphan without a stop could not be closed: ' + scrub(String(e.message || e)).slice(0, 120)); } }
    // 3. new orders
    if (arms.length) {
      const names = await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES), idOfName = new Map((names.symbol || []).filter((x) => x.enabled !== false).map((x) => [normName(x.symbolName), x.symbolId]));
      const tr = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {}, md = Number.isFinite(+tr.moneyDigits) ? +tr.moneyDigits : 2, balance = tr.balance != null ? Number(tr.balance) / 10 ** md : null;
      const infoOf = {};
      for (const { k, z } of arms) {
        const id = idOf(k, z.side, z.t), M = MARKETS[k], r = R[k];
        if (J.trades.filter((x) => LIVE(x) && here(x)).length >= MAX_TOTAL) { log(`dom: ${MAX_TOTAL} orders and positions already: nothing more this pass`); break; }
        if (perMarket(k) >= MAX_MARKET) continue;
        if (J.trades.some((x) => x.id === id)) continue;
        const symName = M.names.find((n) => idOfName.has(normName(n)));
        if (!symName) { J.notOffered[k] = now; dirty = true; log(`dom: ${k} is not offered on this account (${M.names.join(', ')}): skipped for a day`); did.push(`${k} not offered`); continue; }
        const symbolId = idOfName.get(normName(symName));
        // adopted: the broker already holds this zone's order or position (a pass whose record was lost): never placed twice
        const po = byComment(orders, id), pp = byComment(positions, id);
        const P = plan(z, r.atr, COSTS[k] || 0), base = { id, market: k, side: z.side, zone: { t: z.t, bot: z.bot, top: z.top, formed: z.formed }, atr: +r.atr.toPrecision(6), symbol: symName, placedAt: iso(), expiresAt: now + LIFE_S, account: `…${String(account).slice(-3)}`, acct: cur };
        if (po || pp) { Object.assign(base, P || {}, { status: pp ? 'open' : 'placed', adopted: true }, po ? { orderId: String(po.orderId) } : {}); if (pp) { Object.assign(base, { fill: +pp.price || null, positionId: String(pp.positionId) }); await guard(base, pp); } J.trades.push(base); dirty = true; did.push(`${id} adopted`); continue; }
        try {
          if (!P) throw Object.assign(new Error('the levels leave no room'), { skip: true });
          const info = infoOf[symbolId] ||= ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {};
          const digits = Number.isFinite(+info.digits) ? +info.digits : 5, at = (v) => +(+v).toFixed(digits), sgn = z.side === 'buy' ? 1 : -1;
          const entry = at(P.entry), stop = at(P.stop), target = at(P.target);
          if (!(sgn * (entry - stop) > 0) || !(sgn * (target - entry) > 0)) throw Object.assign(new Error('after rounding the stop or the target is not on its side'), { skip: true });
          const q = usdPer(M.quote, px); if (!(q > 0)) throw Object.assign(new Error(`no ${M.quote} rate for the size`), { skip: true });
          // volume: cTrader units x 100, a multiple of the step; one unit loses |entry - stop| in the quote currency at the stop
          const lossUnit = Math.abs(entry - stop) * q, stepV = +info.stepVolume || 1, min = +info.minVolume || stepV, max = +info.maxVolume || Infinity;
          if (!(balance > 0)) throw new Error('no balance read');
          let volume = Math.floor((balance * risk / lossUnit) * 100 / stepV) * stepV, riskNow = risk;
          if (volume > max) volume = Math.floor(max / stepV) * stepV;
          if (!(volume >= min)) { riskNow = (min / 100) * lossUnit / balance; if (!(riskNow <= MAX_RISK)) throw Object.assign(new Error('the smallest volume would risk more than 1 % of the balance'), { skip: true }); volume = min; }
          const order = { ctidTraderAccountId: ctid, symbolId, orderType: 2, tradeSide: sgn > 0 ? 1 : 2, volume, limitPrice: entry, stopLoss: stop, takeProfit: target,
            timeInForce: 1, expirationTimestamp: (now + LIFE_S) * 1000 };   // 2: LIMIT, 1: GOOD_TILL_DATE; no label, comment or client order id (4 Dec 2026)
          // a record that was lost (its file gone): the ONE unmarked resting order of exactly this market, side, price, stop and target
          // that no record of this job or of its other variant holds is this zone's order; adopted, never placed twice
          { const h = held(), same = orders.filter((x) => { const td = x.tradeData || {}; return !h.has('o' + x.orderId) && !td.label && Number(td.symbolId) === Number(symbolId) && sameSide(td, order.tradeSide)
              && Math.abs(+x.limitPrice - entry) < 1e-9 && Math.abs(+x.stopLoss - stop) < 1e-9 && Math.abs(+x.takeProfit - target) < 1e-9; });
            if (same.length === 1) { Object.assign(base, { entry, stop, target, digits, symbolId, status: 'placed', adopted: true, orderId: String(same[0].orderId), volume: +(same[0].tradeData || {}).volume || null }); J.trades.push(base); dirty = true; did.push(`${id} adopted`); continue; } }
          // saved BEFORE the order goes: a pass that ends before the answer leaves this record, which finds the order next pass
          Object.assign(base, { entry, stop, target, risk: +riskNow.toFixed(5), volume, balance, digits, symbolId, status: 'sending', sentAt: iso() }); J.trades.push(base); write();
          let ev; try { ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, pendingStep); }
          catch (e) { if (!e.code && UNSURE.test(String(e.message))) { base.why = 'no answer to the order: ' + scrub(String(e.message)).slice(0, 100); dirty = true; did.push(`${id} sent, no answer (looked for next pass)`); continue; }
            J.trades.splice(J.trades.indexOf(base), 1); throw e; }
          Object.assign(base, { status: 'placed', orderId: ev.order && ev.order.orderId != null ? String(ev.order.orderId) : null }); delete base.sentAt;
          dirty = true; did.push(`${id} placed`); log(`dom: ${k} ${z.side} limit ${entry}, stop ${stop}, target ${target}, volume ${volume}`);
        } catch (e) { const why = scrub(String((e && e.message) || e)).slice(0, 160);
          if (NOTNOW.test(why)) { log(`dom: ${id}: ${why} (tried again next pass)`); continue; }
          J.trades.push({ ...base, status: e.skip ? 'skip' : 'error', why }); dirty = true; did.push(`${id} ${e.skip ? 'skip' : 'error'}`); log(`dom: ${id}: ${why}`); }
      }
    }
  } catch (e) { const msg = scrub(String((e && e.message) || e)).slice(0, 160); log('dom: ' + msg);
    // 24 Nov 2026: a refused connection (an account the token does not hold, say) is written down once, so the file says why
    // nothing happens (it was only in the run's log)
    if (!s && (!J.conn || J.conn.error !== msg || J.conn.acct !== cur)) { J.conn = { error: msg, acct: cur, since: iso() }; dirty = true; }
    return { error: true, did }; }
  finally { if (s) s.close(); if (dirty) write(); }
  return { did };
}

// OANDA mid H1 candles through the site's candle proxy (the forming one included), the last 16 days
export async function oandaRows(sym, now, base = process.env.MD_BASE || 'https://aureumdesk.co.uk/md/') {
  const r = await fetch(`${base.replace(/\/?$/, '/')}bars?sym=${sym}&tf=1h&from=${now - 16 * DAY}&to=${now + H}`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(`candles: HTTP ${r.status}`);
  const j = await r.json(); return (j.bars || []).map((b) => [b.time, +b.open, +b.high, +b.low, +b.close]).sort((a, b) => a[0] - b[0]);
}
if (process.argv[1] && process.argv[1].endsWith('dom-demo.mjs')) {
  const dir = process.argv[2] || 'data'; const { execFileSync } = await import('node:child_process');
  const vi = process.argv.indexOf('--variant'), variant = vi > 0 ? process.argv[vi + 1] : null, W = variant ? VARIANTS[variant] : BASE;
  if (!W) { console.log('dom: unknown variant ' + variant); process.exit(1); }
  const save = () => { try { execFileSync('node', ['council/datasync.mjs', dir, 'save', `${W.name} ${new Date().toISOString().slice(0, 16)}Z`, `${W.key}/trades.json`], { stdio: 'inherit' }); } catch (e) { console.log(W.key + ': save failed (kept locally)'); } };
  const out = await step({ dir, bars: oandaRows, save, variant }); if (out.did && out.did.length) console.log(W.key + ':', out.did.join(', '));
}
