// The Obsidian desk on the LIVE account (29 Nov 2026, owner: "Do everything on the live account, if reach 50% de stop" ->
// "Only obsidian", "Stop for good at -50%").   node council/live-obsidian.mjs <council-data dir>   (council.yml, every pass)
// Absolute rule 2's one exception (docs/owner-decisions.md item 64): the account ending 7653 through council/live.mjs
// liveConnect only (config.json live.on, CTRADER_LIVE=on, exactly one live account with that ending), and only while
// config.json live.only is 'obsidian'. What it does, each pass:
//   1. reads council-data obsidian/desk.json (the Obsidian tracker's records: council/edge-desks-2.mjs, read every 20 s by the
//      loop's fast desk line);
//   2. a record still open, filled at most FRESH 15 min ago, first written at most 15 min ago and no more than MAX_FLOAT 0.5R
//      from its entry at the desk's last reading, is sent ONCE as a market order on its side, with a relative stop equal to the
//      record's own risk (entry to stop) and a relative target equal to its entry-to-target distance (none when the rule has no
//      target): measured from the broker's fill, so the risk is the desk's even where the broker's price sits a basis away;
//   3. size: config live.risk of the balance a trade (gold: live.goldRisk); when that is under the broker's smallest volume the
//      smallest is sent ("every trade", the owner's choice), unless the trade would put the open risk past the room left before
//      the permanent stop (then 'skip');
//   4. every order is read back: no stop at the broker -> amend to the record's stop, refused -> closed at once (rule 1);
//   5. a position whose desk record has ended (stop, target, time exit) is closed at once; one the broker closed is booked so;
//   6. the PERMANENT stop: once the balance is live.stopAt (0.5) under live.start (or the first balance seen), live/halt.json is
//      written and no new order is sent until config.json live.resume names a time after the halt; open positions keep their
//      stops and still close with their records. Before its first trade a balance under the line is read as "waiting for the
//      deposit", never as a halt.
// Records: council-data live/obsidian.json. Label 'lv-obs'. The Obsidian rules are candidates priced at the broker's ticks on
// years the search read, never tested edges.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PT, scrubber, orderStep, amendStep, pendingStep, cancelStep, relative, lostMatch, oldMark, dealLinks, UNSURE } from './ctrader-mirror.mjs';
import { kindOf, openersOf, isNetted } from './order-kind.mjs';
import { liveConfig, liveEnvOk, liveConnect, dayGate, memberConfig, memberConnectFor, fetchMembers, fetchOriginal, originalConnectFor } from './live.mjs';
import { createRequire } from 'node:module';
import { eventsBetween } from './events.mjs';
import { skipFor } from './evolve-rules.mjs';
const MS = createRequire(import.meta.url)('../api/_member-settings.js');   // a member's own settings (3 Dec 2026): one copy of the rules
// a member's own settings file (council-data owner/member-settings/<member>.json); missing or broken = none
export function memberSettings(dir, who) { try { const s = JSON.parse(fs.readFileSync(path.join(dir, MS.pathOf(who)), 'utf8')); return s && typeof s === 'object' && !Array.isArray(s) ? s : null; } catch (e) { return null; } }
// the top US releases near `now`: the council's own schedule (CPI, jobs report, Fed statement, PCE) and the week's calendar file
export function newsEvents(dir, now) {
  const out = eventsBetween(now - MS.NEWS.after, now + MS.NEWS.before, { tier: [1] }).map((e) => ({ t: e.t, title: e.title }));
  try { out.push(...MS.calEvents(JSON.parse(fs.readFileSync(path.join(dir, 'macro', 'cache.json'), 'utf8')).cal)); } catch (e) {}
  return out;
}
import { volumeOf, connect as gotobiConnect } from './gotobi.mjs';
import { readConfig } from './owner-config.mjs';
import { siteGet } from './site-get.mjs';
import { writeAtomic } from './jsonio.mjs';
import { sendAlerts } from './alerts.mjs';

export const OBS = { fresh: 900, maxFloat: 0.5, stopAt: 0.5, label: 'lv-obs', deskAge: 180 };   // deskAge: no new order from a desk file older than this (s)
// USD/JPY left Obsidian (owner, 3 Dec 2026: "remove usdjpy from obsidian"): no USD/JPY record is sent to any account. A USD/JPY
// position already open keeps its own stop and target at the broker (its desk record is gone, so no time exit is applied).
export const SYMBOL = { xau: 'XAUUSD', nas100: 'NAS100', usdcad: 'USDCAD' };
// Other names a broker gives the same market (3 Dec 2026, owner: "NDXUSD is nasdaq", the member vaz's account). The first name
// the account offers is used, SYMBOL's own first.
export const ALIASES = { nas100: ['NDXUSD'] };
export function symbolOf(names, mk) {
  const norm = (x) => String(x.symbolName).toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (const n of [SYMBOL[mk], ...(ALIASES[mk] || [])]) { const s = (names || []).find((x) => norm(x) === n); if (s) return s; }
  return undefined;
}
const marketOf = (r) => (r.market || 'xau');   // a desk record without a market is gold (the desks' convention)
// dollars one unit loses over `dist` on a USD account (a USD/xxx pair: dist in the quote currency / price)
export const usdPer = (market, dist, px) => (market === 'usdjpy' || market === 'usdcad' ? dist / px : dist);
// the records to send now: open, fresh, near their entry, with a stop on the losing side
// paper only on the live account until the owner says otherwise (owner, 1 Dec 2026: L8 / L6 "paper records first").
// L8 and L9 went live the same day (owner: "do it" to switching the two with the best 2026 drawdown-to-profit to live at the
// Nasdaq risk already set); L6, L10 and L11 stay paper. Their records are read from closed 5-minute candles, so a live order goes
// out about five minutes after the paper fill, and only while the price is within OBS.maxFloat of the entry.
export const PAPER_ONLY = ['obsidian-l6', 'obsidian-l10', 'obsidian-l11', 'obsidian-l12', 'obsidian-l13'];
// no Nasdaq entry filled at 20:00-23:59 UTC is sent (owner, 1 Dec 2026: "do what you think is best" on the one hour block that made
// nothing on the desk's 2026 Nasdaq trades after costs, -0.02R a trade, n 126; it holds the daily break and its wide spreads)
export const NAS_LATE = [20, 24];
export const lateNas = (r) => marketOf(r) === 'nas100' && (() => { const h = new Date(r.t * 1000).getUTCHours(); return h >= NAS_LATE[0] && h < NAS_LATE[1]; })();
// no f1 entry filled in the 06:00 UTC hour is sent (owner, 2 Dec 2026: "do what u think is the best" on the Nasdaq's poor trades):
// the last hour of f1's 03-07 UTC window made 0.00R a trade after costs on the desk's 2026 records (n 45, 33 losers; +0.14R in
// January-June, -0.18R in July-November) against +0.21R to +0.46R in its other three hours. In sample; the desk still records it.
export const F1_SKIP_HOURS = [6];
export const f1Late = (r) => r.kind === 'obsidian-f1' && F1_SKIP_HOURS.includes(new Date(r.t * 1000).getUTCHours());
// every connected member account risks 0.5 % of its balance a trade on every market, gold included (owner, 2 Dec 2026: "all
// conected accounts(users) use obsidian 0.5% per trade"), whatever the owner's own account is set to. Where 0.5 % is under the
// broker's smallest volume the smallest is used (the job's rule), and a gold trade over goldMax of the balance is still skipped.
export const MEMBER_RISK = 0.005;
export const memberRisk = (r = null) => { const k = r > 0 && r <= MEMBER_RISK ? r : MEMBER_RISK; return { risk: k, goldRisk: k, goldMin: false, riskBy: undefined }; };   // r = config.json liveMembers.<member>.risk, the owner's lower risk for one member
export function candidates(records, now, done = new Set(), from = 0, skip = []) {
  return (records || []).filter((r) => r && r.status === 'open' && !PAPER_ONLY.includes(r.kind) && (r.v3 || (!lateNas(r) && !f1Late(r))) && r.t >= from && !skip.includes(marketOf(r)) && !done.has(r.id) && SYMBOL[marketOf(r)] && +r.entry > 0 && +r.stop > 0
    && (r.side > 0 ? r.stop < r.entry : r.stop > r.entry) && now - r.t >= 0 && now - r.t <= OBS.fresh && now - (r.first || 0) <= OBS.fresh
    && !(Math.abs(+r.float || 0) > OBS.maxFloat) && !(r.target != null && (r.side > 0 ? r.target <= r.entry : r.target >= r.entry)));
}
// ─── the upgrades of 3 Dec 2026 (owner: "All" to the list of Obsidian upgrades) ───
// ONE POSITION A MARKET AND SIDE: overlapping rules (f1 with L8 / L9, g1 with g3) open two positions on one move and double the
//   risk; a record whose market already holds an open live position on its side is recorded as 'skip' and never sent later.
// TIME EXIT KEPT: a desk record carries `until` (its time limit, council/edge-desks-2.mjs rec()); the live record stores it, so a
//   position whose desk record is gone (a rule or market removed) is closed UNTIL_GRACE after its limit instead of running on.
// SENT BEFORE: before any order the broker's own order list of the last half hour is read once; an unmarked market order of the
//   same symbol, side and volume that no record of ours owns may be this record sent by a pass whose file was lost: the record is
//   skipped (skipping is safe; a hand order of the same size in that half hour costs one trade). A failed read changes nothing.
// NO MARKS (4 Dec 2026, owner: "i dont want no labels on the trades placed on ctrader, no footprints nothing", every account):
//   no order carries a label, a comment or a client order id. A trade is known by the position id the broker answered with. The
//   record is saved as 'sending' (with the symbol, side, volume and send time) BEFORE the order goes, so an answer that is lost
//   is matched next pass to the ONE unknown, unmarked position of that symbol, side and volume opened within seconds of the send
//   (lostMatch, council/ctrader-mirror.mjs); none or two: nothing is adopted (the position keeps its broker stop). Positions
//   opened before the change still carry 'lv-obs <id>' and are still adopted by it.
// MEMBER DAY CAP: a connected member account takes no new trade for the rest of the UTC day once the bot's own trades closed
//   that day have lost DAY_CAP_R (3R). Counted in R of the bot's trades only: a member's own hand trades, deposits and
//   withdrawals never trip it (they tripped the balance stop it replaces). The owner's account keeps its balance daily stop.
// LOSING RUN: after RUN_N (3) losing bot trades in a row on one market in a UTC day, no new trade on that market that day
//   (every account). A result not read yet counts by the desk's own result when known, else as a loss.
// ALERTS: the owner's account sends one phone message when a live trade opens and one when it closes with its result in R
//   (council/alerts.mjs; needs NTFY_TOPIC or the Telegram pair in the environment; COUNCIL_ALERTS=off sends nothing).
export const UNTIL_GRACE = 420, DAY_CAP_R = 3, RUN_N = 3, SITE = 'https://aureumdesk.co.uk/live';
const closedOn = (t, now) => !!(t.positionId && (t.status === 'closed' || t.status === 'closed-broker') && !t.byHand && String(t.closedAt || '').slice(0, 10) === new Date(now * 1000).toISOString().slice(0, 10));
export const resultR = (t) => (t.R != null ? +t.R : t.net != null && +t.riskUsd > 0 ? t.net / t.riskUsd : t.deskR != null && t.status === 'closed' ? +t.deskR : -1);
export function dayOwnR(trades, now) { let R = 0, n = 0; for (const t of trades || []) if (closedOn(t, now)) { R += resultR(t); n++; } return { R: +R.toFixed(2), n }; }
export function losingRun(trades, now, market) {
  const day = (trades || []).filter((t) => closedOn(t, now) && t.market === market).sort((a, b) => (a.closedAt < b.closedAt ? -1 : 1)); let n = 0;
  for (let i = day.length - 1; i >= 0 && resultR(day[i]) < 0; i--) n++;
  return n;
}
export const sameSide = (trades, market, side) => (trades || []).some((t) => t.status === 'open' && t.market === market && t.side === side);
const NAME = { nas100: 'Nasdaq 100', xau: 'Gold', usdcad: 'USD/CAD' };
const ruleOf = (t) => String(t.kind || '').replace('obsidian-', '') || '?';
export const openEvent = (t) => ({ title: `Live trade opened: ${NAME[t.market] || t.market} ${t.side > 0 ? 'buy' : 'sell'} (${ruleOf(t)})`, msg: `Filled at ${t.fill}, stop ${t.stop}` + (t.target != null ? `, target ${t.target}` : ', no target') + '.', tags: 'chart_with_upwards_trend', click: SITE });
export const closeEvent = (t) => { const R = t.R != null ? +t.R : null;
  return { title: `Live trade closed: ${NAME[t.market] || t.market} ${t.side > 0 ? 'buy' : 'sell'} (${ruleOf(t)})` + (R != null ? ` ${R >= 0 ? '+' : '-'}${Math.abs(R).toFixed(2)}R` : ''), msg: (R != null ? `Result ${R >= 0 ? '+' : '-'}${Math.abs(R).toFixed(2)}R after costs` : 'Result not read from the broker yet') + (t.status === 'closed-broker' ? ' (closed at the broker: stop or target).' : ` (${t.why || 'closed with its desk record'}).`) + (t.byHand ? ' Volume was added by hand.' : ''), tags: R != null && R < 0 ? 'small_red_triangle_down' : 'white_check_mark', click: SITE }; };
const defaultNotify = async (ev, env) => { if (env.COUNCIL_ALERTS === 'off' || !ev.length) return; const topic = env.NTFY_TOPIC || null, tgTok = env.TELEGRAM_BOT_TOKEN || null, tgChat = env.TELEGRAM_CHAT_ID || null; if (!topic && !(tgTok && tgChat)) return; await sendAlerts(ev, { topic, tgTok, tgChat }); };

// The bot's OWN results (2 Dec 2026, owner: "the big losses was mine", "do all"). The owner trades the same account by hand:
// those trades moved the balance under the stop line and stopped the bot for good while its own 27 trades were about flat.
//   bookNets: the broker's closing deals of the bot's own positions (by position id) give each record its net result in the
//     account's currency (gross profit + swap + commission, as council/live-account.mjs) and R = net / the risk it opened with;
//     a position the broker closed for MORE volume than the bot sent was added to by hand (byHand; its R is not the rule's).
//   ownBook: the sum of those nets since a time; a closed record whose deal could not be read counts as a full loss.
export const NET = { days: 7, tries: 6, age: 86400 };
const isClosed = (t) => t.status === 'closed' || t.status === 'closed-broker';
export const needsNet = (t, now) => !!(t.positionId && isClosed(t) && t.net == null && (t.netTries || 0) < NET.tries && now - Date.parse(t.closedAt || 0) / 1000 < NET.age);
export async function bookNets(s, ctid, trades, now, md = 2) {
  const need = trades.filter((t) => needsNet(t, now)); if (!need.length) return 0;
  for (const t of need) t.netTries = (t.netTries || 0) + 1;
  const to = now * 1000 + 60e3, from = Math.max(to - NET.days * 86400e3,   // never more than a week in one request, the end's extra minute included (23 Dec 2026)
    Math.min(...need.map((t) => Date.parse(t.openedAt || t.seenAt || 0) || now * 1000)) - 60e3);
  const deals = (await s.send(PT.DEAL_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: from, toTimestamp: to, maxRows: 1000 }, PT.DEAL_LIST_RES)).deal || [];
  let n = 0;
  for (const t of need) {
    const mine = deals.filter((d) => d && d.closePositionDetail && String(d.positionId) === String(t.positionId)); if (!mine.length) continue;
    let net = 0, vol = 0;
    for (const d of mine) { const c = d.closePositionDetail, cd = Number.isFinite(+c.moneyDigits) ? +c.moneyDigits : md, m = (v) => (v == null ? 0 : Number(v) / 10 ** cd); net += m(c.grossProfit) + m(c.swap) + m(c.commission); vol += +c.closedVolume || +d.filledVolume || 0; }
    t.net = +net.toFixed(2); if (+t.riskUsd > 0) t.R = +(net / t.riskUsd).toFixed(2);
    if (+t.volume > 0 && vol > t.volume * 1.001) t.byHand = `closed for ${vol} at the broker, the bot sent ${t.volume}: volume was added by hand`;
    n++;
  }
  return n;
}
export function ownBook(trades, since = 0) {
  let net = 0, n = 0, assumed = 0;
  for (const t of trades || []) { if (!t.positionId || !isClosed(t)) continue; if (since && !(Date.parse(t.closedAt || 0) / 1000 >= since)) continue;
    n++; if (t.net != null) net += +t.net; else { net -= +t.riskUsd || 0; assumed++; } }
  return { net: +net.toFixed(2), n, assumed };
}
// the permanent stop: start = live.start, else the first balance seen (live/start.json); halt kept in live/halt.json
export function totalGate(dir, balance, L, now, traded, sub = 'live', own = null) {
  if (!(balance > 0)) return { ok: false, why: balance === 0 ? 'the account has no balance: nothing can be traded until it is funded' : 'the balance could not be read' };
  const sf = path.join(dir, sub, 'start.json'), hf = path.join(dir, sub, 'halt.json'), stopAt = L.stopAt || OBS.stopAt;
  let start = L.start || null;
  if (!start) { try { start = JSON.parse(fs.readFileSync(sf, 'utf8')).start; } catch (e) {} if (!(start > 0)) { start = balance; fs.mkdirSync(path.dirname(sf), { recursive: true }); fs.writeFileSync(sf, JSON.stringify({ start, at: new Date(now * 1000).toISOString() })); } }
  const line = L.stopLine > 0 ? L.stopLine : start * (1 - stopAt);   // stopLine (owner, 29 Nov 2026: "It stops at 600$"): an absolute line
  let H = null; try { H = JSON.parse(fs.readFileSync(hf, 'utf8')); } catch (e) {}
  if (H && H.at && !(L.resume && Date.parse(L.resume) > Date.parse(H.at))) return { ok: false, halted: true, why: H.budget != null ? `stopped for good on ${H.at}: the bot's own trades had lost ${(-H.own).toFixed(2)} of a budget of ${H.budget} (set config.json live.resume to start again)` : `stopped for good on ${H.at}: the balance ${H.balance} was at or under the stop line ${H.line || ''} (start ${H.start}; set config.json live.resume to start again)`, start, line };
  // count 'own' (owner rule live-count-own, 2 Dec 2026): the permanent stop is a LOSS BUDGET for the bot's own trades, not a
  // balance. Budget = start - stopLine when the line is under the start, else start x stopAt; the bot stops for good once its
  // own closed trades since the last resume have lost that much. What the owner wins or loses by hand never stops it for good
  // (the daily stop still reads the balance, and no trade may risk more than the balance holds).
  if (L.count === 'own' && own) {
    const budget = L.stopLine > 0 && L.stopLine < start ? start - L.stopLine : start * stopAt;
    if (-own.net >= budget) {
      H = { at: new Date(now * 1000).toISOString(), balance, start, stopAt, line: null, own: own.net, budget: +budget.toFixed(2) }; fs.mkdirSync(path.dirname(hf), { recursive: true }); fs.writeFileSync(hf, JSON.stringify(H));
      return { ok: false, halted: true, why: `permanent stop reached: the bot's own trades have lost ${(-own.net).toFixed(2)}, its budget is ${budget.toFixed(2)} (start ${start})`, start, line: null };
    }
    return { ok: true, start, line: null, own: own.net, budget: +budget.toFixed(2), room: Math.min(budget + own.net, balance) };
  }
  if (balance <= line) {
    if (!traded) return { ok: false, why: `waiting for the deposit: the balance ${balance} is under the stop line ${line.toFixed(2)} and nothing has been traded yet`, start, line };
    H = { at: new Date(now * 1000).toISOString(), balance, start, stopAt, line }; fs.mkdirSync(path.dirname(hf), { recursive: true }); fs.writeFileSync(hf, JSON.stringify(H));
    return { ok: false, halted: true, why: `permanent stop reached: the balance ${balance} is at or under the stop line ${line.toFixed(2)} (start ${start})`, start, line };
  }
  return { ok: true, start, line, room: balance - line };
}

// who (30 Nov 2026, docs/owner-decisions.md item 65): a live member's own account (council/live.mjs MEMBERS, memberConfig), with
// the owner's settings ("Same as me", "Same risk as me") but its own records, day, start and halt files under live/<who>/, its
// own permanent stop (half of its first balance seen: the owner's absolute stop line and start are the owner's account's) and
// only the member's own sealed approval to trade with (memberConnectFor)
// The test order of a member's connection check (2 Dec 2026, owner, twice: "place an order on carlos ctrader account to check if
// is linked", "place a limit order just to test"). Reading an account does not prove an order is accepted, so once per approval
// the check places ONE buy limit that cannot fill and takes it away at once: the smallest volume, at HALF the market's last desk
// price, with a stop under it (rule 1) and an expiry two minutes on (so it goes by itself if the cancel is lost). If the broker
// ever reports a position opened from it (the deal list links the order id to it), that position is closed at once. Returns what happened; never throws.
export const TEST = { at: 0.5, stop: 0.49, life: 120, fresh: 7 * 86400 };   // no label (NO MARKS above): found by its order / position id
export async function testOrder(s, ctid, records, now) {
  const out = { at: new Date(now * 1000).toISOString(), ok: false };
  try {
    const ref = (records || []).filter((r) => r && SYMBOL[marketOf(r)] && +r.entry > 0 && now - r.t >= 0 && now - r.t <= TEST.fresh).sort((a, b) => b.t - a.t)[0];
    if (!ref) return { ...out, why: 'no recent desk price to place it far from' };
    const mk = marketOf(ref); out.market = mk;
    const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [];
    const sym = symbolOf(names, mk); if (!sym) return { ...out, why: SYMBOL[mk] + ' is not offered on this account' };
    const I = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {};
    const digits = Number.isFinite(+I.digits) ? +I.digits : 2, volume = +I.minVolume || +I.stepVolume || 0, px = (k) => +(ref.entry * k).toFixed(digits);
    if (!(volume > 0) || !(px(TEST.stop) > 0) || !(px(TEST.stop) < px(TEST.at))) return { ...out, why: 'no volume or price for a test order' };
    const order = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 2, tradeSide: 1, volume, limitPrice: px(TEST.at), stopLoss: px(TEST.stop), timeInForce: 1, expirationTimestamp: (now + TEST.life) * 1000 };
    let ev; try { ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, pendingStep); } catch (e) { return { ...out, why: 'the broker refused the order: ' + String((e && (e.code || e.message)) || e).slice(0, 80) }; }
    out.ok = true; const id = ev && ev.order && ev.order.orderId;
    try { if (id == null) throw new Error('no order id'); await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(id) }, PT.EXECUTION_EVENT, cancelStep); out.cancelled = true; }
    catch (e) { out.cancelled = false; out.why = 'accepted, but the cancel was not confirmed (it expires by itself within two minutes)'; }
    try { if (id == null || out.cancelled) throw 0; const L = await dealLinks(s, ctid, now * 1000 - 60e3, now * 1000 + 600e3), fp = L.get(String(id));
      for (const p of ((await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES)).position || []).filter((x) => fp && String(x.positionId) === fp)) {
      await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); out.closed = (out.closed || 0) + 1; } } catch (e) {}
    return out;
  } catch (e) { return { ...out, why: String((e && e.message) || e).slice(0, 100) }; }
}
// A one-time test TRADE on a member's account (2 Dec 2026, owner: "open a trade smallest size with stop"): asked for by writing
// live/<who>/test-trade.json { want: <iso time> } on council-data; run once per want. A market BUY of the broker's smallest
// volume of EUR/USD with a stop 30 pips under the price on the order (rule 1), read back (no stop: amended, refused: closed), then closed at
// once. No label: the position is the one the broker's answer names (or the one lostMatch finds). Costs about the spread. Returns what happened.
export const TEST_MARKET = { name: 'EURUSD', stop: 0.003 };
export async function testTrade(s, ctid, records, now) {
  const out = { at: new Date(now * 1000).toISOString(), ok: false };
  try {
    // EUR/USD, not the Nasdaq (owner, 9 Dec 2026: "instead of nasdaq use eurusd because of fees"): the cheapest market to cross, and
    // no desk price is needed, the stop is a fixed 30 pips (about 0.3 %) on the order itself
    out.market = TEST_MARKET.name;
    const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [];
    const sym = (names || []).find((x) => String(x.symbolName).toUpperCase().replace(/[^A-Z0-9]/g, '') === TEST_MARKET.name); if (!sym) return { ...out, why: TEST_MARKET.name + ' is not offered on this account' };
    const I = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {};
    const digits = Number.isFinite(+I.digits) ? +I.digits : 2, volume = +I.minVolume || +I.stepVolume || 0;
    if (!(volume > 0)) return { ...out, why: 'no volume for a test trade' };
    const order = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 1, tradeSide: 1, volume, relativeStopLoss: relative(TEST_MARKET.stop, digits) };   // no label (NO MARKS)
    const sentAt = new Date(now * 1000).toISOString();
    let ev; try { ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, orderStep); } catch (e) { return { ...out, why: 'the broker refused the order: ' + String((e && (e.code || e.message)) || e).slice(0, 80) }; }
    out.ok = true; out.opened = +(ev && ev.deal && ev.deal.executionPrice) || null; const pid = ev && ev.position && ev.position.positionId;
    const all = (await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES)).position || [];
    const one = pid != null ? all.find((x) => String(x.positionId) === String(pid)) : lostMatch(all, new Set(), { symbolId: sym.symbolId, side: 1, volume, sentAt });
    const pos = one ? [one] : [];
    for (const p of pos) {
      out.stop = +p.stopLoss || null;
      if (!(+p.stopLoss > 0) && out.opened) { try { await s.send(PT.AMEND_POSITION_SLTP_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), stopLoss: +(out.opened * 0.996).toFixed(digits) }, PT.EXECUTION_EVENT, amendStep); out.stopSetBy = 'amend'; } catch (e) {} }
      try { const c = await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); out.closed = +(c && c.deal && c.deal.executionPrice) || true; }
      catch (e) { out.why = 'opened, but the close was not confirmed: the stop stays on it'; }
    }
    if (!pos.length && pid == null) out.why = 'accepted, but no position was found to close';
    return out;
  } catch (e) { return { ...out, why: String((e && e.message) || e).slice(0, 100) }; }
}
export const CHECK_RETRY_S = 1800;
// The council is Obsidian (4 Dec 2026, owner: "the council will now be the obsidian", chose "Obsidian replaces the council's trading"
// and 0.5 % a trade). config.json councilObsidian = { on, from, risk }: the council's demo account (CTRADER_ACCOUNT_ID, the council
// book's account) takes every Obsidian record filled after `from`, with the same candidates, rule switches, stops and targets as the
// live bot, at `risk` (at most 0.5 %). Demo only: gotobi.mjs connect refuses an account that is not a demo account. No daily stop and
// no alerts (as a member's account); its own permanent stop is half its first balance, the bot's own trades. Files under live/_council.
export const COUNCIL = { sub: path.join('live', '_council'), maxRisk: 0.005 };
export function councilConfig(cfg, env = {}) {
  const C = (cfg && cfg.councilObsidian) || {};
  if (C.on !== true) return { off: 'config.json councilObsidian is off' };
  const account = String(env.CTRADER_ACCOUNT_ID || '').trim(); if (!account) return { off: 'no CTRADER_ACCOUNT_ID (the council demo account)' };
  const from = typeof C.from === 'string' ? Date.parse(C.from) / 1000 : NaN; if (!(from > 0)) return { off: 'config.json councilObsidian.from is not a time' };
  const B = liveConfig(cfg), k = +C.risk > 0 ? Math.min(COUNCIL.maxRisk, Math.max(0.0005, +C.risk)) : COUNCIL.maxRisk;
  // goldRisk / riskBy (owner, 5 Dec 2026, "less risk on jumpier systems" on a demo account): a share per market, each held to
  // 0.05 % - 0.5 % like `risk`; a market not named keeps `risk`
  const cap = (v) => Math.min(COUNCIL.maxRisk, Math.max(0.0005, +v)), R = memberRisk(k);
  if (+C.goldRisk > 0) R.goldRisk = cap(C.goldRisk);
  if (C.riskBy && typeof C.riskBy === 'object') { const by = {}; for (const [m, v] of Object.entries(C.riskBy)) if (m !== 'xau' && +v > 0) by[m] = cap(v); if (Object.keys(by).length) R.riskBy = by; }
  return { only: 'obsidian', book: C.book === 'original' ? 'original' : 'x', account, tail: account, from, skip: [], rulesOff: (!B.off && B.rulesOff) || [], paused: false, dayStop: 0.2, ...R };
}
// Obsidian X replaces the council (25 Dec 2026, owner: "council will be replaced by Obsidian X", chose "Page and demo account"; decision 75).
// The council's demo account opens X's trades only: the Original's three gold rules (from the desk file) and V3's trades (from the site,
// v3Rows below), each at X's own size and never above the share the owner set for its market (councilConfig). X's four timed rules have
// no stop price, so they are never sent (rule 1). Trades the account already held run to their own exit. `book: 'original'` goes back.
export const X = { gold: ['obsidian-g1', 'obsidian-g2', 'obsidian-g3'], goldRisk: 0.005, v3Risk: 0.0025, v3Age: 480 };   // v3Age: V3 is read at each 5-minute opening
export function xBook(records, v3, now, deskStale = false) {
  const V = v3 && Array.isArray(v3.rows) && now - v3.through <= X.v3Age ? v3.rows.map((r) => ({ ...r, v3: true, first: r.first || r.t, xRisk: X.v3Risk })) : [];
  const same = (a, b) => a.market === marketOf(b) && a.t === b.t && a.side === b.side && Math.abs(a.entry - b.entry) < 0.001 && Math.abs(a.stop - b.stop) < 0.001;
  const gold = deskStale ? [] : (records || []).filter((r) => r && X.gold.includes(r.kind) && marketOf(r) === 'xau' && !V.some((x) => same(x, r))).map((r) => ({ ...r, xRisk: X.goldRisk }));
  return [...V, ...gold];   // a trade both follow counts once, at V3's size, as on X's page
}
// V3's recent trades and the accounts V3 already trades, from the site (api/ctrader-link.js ?x-book). Unreadable = null: no new V3 trade this pass.
export const xKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|x-book`).digest('hex');
export async function v3Rows(env, get = fetch) {
  if (!env.CTRADER_CLIENT_SECRET) return null;
  try { const r = await siteGet(env, '/api/ctrader-link?x-book=1', xKey(env), get); if (!r.ok) return null; const j = await r.json(); return Number.isFinite(j.through) && Array.isArray(j.rows) && Array.isArray(j.v3On) ? j : null; } catch (e) { return null; }
}
// Obsidian Original on a demo account the owner switched on (22 Dec 2026, the Live page): the same candidates, rule switches, stops,
// targets and share (0.5 %) as the council's demo account, from the moment it was switched on. Off: no new trade, the open ones are
// still looked after. Files under live/original-<ref>/.
export function originalConfig(cfg, o) {
  const B = liveConfig(cfg);
  return { only: 'obsidian', account: o.ref, tail: o.ref, from: o.at, skip: [], rulesOff: (!B.off && B.rulesOff) || [], paused: false, dayStop: 0.2, ...memberRisk(o.risk) };
}
const busy = (dir, ref, now) => { try { const T = JSON.parse(fs.readFileSync(path.join(dir, 'live', ref, 'obsidian.json'), 'utf8')).trades || [];
  return T.some((t) => t.status === 'open' || t.status === 'sending' || (t.status === 'error' && t.unsure) || needsNet(t, now)); } catch (e) { return fs.existsSync(path.join(dir, 'live', ref, 'obsidian.json')); } };
export async function step({ env = process.env, dir = 'data', WS = globalThis.WebSocket, now = Math.floor(Date.now() / 1000), connect = null, log = console.log, pause = (ms) => new Promise((r) => setTimeout(r, ms)), who = null, tail = null, approvedAt = null, demo = false, sub: subName = null, testWant = null, notify = defaultNotify, council = false, original = null, v3 = null } = {}) {
  const cfg = readConfig(dir); let L = original ? originalConfig(cfg, original) : council ? councilConfig(cfg, env) : liveConfig(cfg);
  if (L.off) return { skipped: 'off', why: L.off };
  if (council) { who = '_council'; connect = connect || gotobiConnect; }
  if (original) { if (!original.on && !busy(dir, original.ref, now)) return { skipped: 'off', why: 'off' }; who = '_original'; connect = connect || originalConnectFor(original); }
  const own = council || original, sub = original ? path.join('live', original.ref) : council ? COUNCIL.sub : who ? path.join('live', /^[a-z0-9-]{1,40}$/.test(String(subName || '')) ? subName : who) : 'live';   // a member's further accounts keep their own files
  if (who && !own) { const M = memberConfig(cfg, who, tail); if (M.off) return { skipped: 'off', why: M.off }; L = { ...L, account: M.account, tail: M.tail, start: undefined, stopLine: undefined, resume: M.resume || undefined, ...memberRisk(M.risk) }; }
  if (who && !own) L = MS.apply(L, memberSettings(dir, who));   // the member's own risk (never over the ceiling), rules switched off and news choice
  const news = who && L.news ? MS.newsAt(newsEvents(dir, now), now, L.news) : null;
  connect = connect || (who ? memberConnectFor(who, tail || undefined, approvedAt, { demo }) : liveConnect);
  if (L.only !== 'obsidian') return { skipped: 'off', why: 'config.json live.only is not obsidian' };
  if (!own && !liveEnvOk(env)) return { skipped: 'off', why: 'CTRADER_LIVE is not on' };   // the council's demo account needs no live switch
  if (L.from && now < L.from) return { skipped: 'waiting', why: `starts at ${new Date(L.from * 1000).toISOString()} (config.json live.from)` };
  const file = path.join(dir, sub, 'obsidian.json'); let J = { trades: [] };
  try { J = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (fs.existsSync(file)) return { error: true, why: 'live/obsidian.json does not parse: nothing done' }; }
  if (!Array.isArray(J.trades)) J.trades = [];
  let desk = null; try { desk = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian', 'desk.json'), 'utf8')); } catch (e) {}
  const x = !!(council && L.book === 'x'), recs = (desk && desk.records) || [], byId = new Map([...recs, ...((x && v3 && v3.rows) || [])].map((r) => [r.id, r]));
  const done = new Set(J.trades.map((t) => t.id)), deskAt = desk && Date.parse(desk.at) / 1000, stale = !(deskAt > 0) || now - deskAt > OBS.deskAge;
  const all = original && !original.on ? [] : candidates(x ? xBook(recs, v3, now, stale) : recs, now, done, L.from || 0, L.skip || []), open = J.trades.filter((t) => t.status === 'open');
  // paused or a rule off: recorded as seen once (never sent later), no connection needed. A stale desk file (the tracker did not
  // run): nothing new is sent until it is fresh again (the record is tried on a later pass while it is still fresh)
  // the version in force (council/evolve.mjs, 22 Dec 2026, owner: "yes auto up to demo"): the COUNCIL's demo account alone leaves out what it
  // leaves out. It can only skip a trade; a file that is missing or does not read skips nothing. With X on the account (25 Dec 2026) no version applies.
  let version = null; if (council && !x && (cfg.evolve || {}).on !== false) { try { version = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian', 'evolve', 'state.json'), 'utf8')).champion || null; } catch (e) {}
    if (version && cfg.evolve && cfg.evolve.back === version.v) version = null; }   // the owner took it back: the desk as it was, from this pass on
  const HELD = 'past your daily loss limit: no new trade on this account until tomorrow (UTC)';   // the owner's limit, kept by the site (api/_bot-guard.js); open trades are looked after as ever
  const off = (r) => (original && original.held ? HELD : L.paused ? 'paused (the Live account page)' : (L.rulesOff || []).includes(String(r.kind).replace('obsidian-', '')) ? 'this rule is off (the Live account page)'
    : (L.memberOff || []).includes(String(r.kind).replace('obsidian-', '')) ? 'this rule is off (your own account settings)'
    : version ? skipFor(version, r, recs)
    : news ? `news: no new trade around ${news.title} (your own account settings)` : null);
  const fresh = [], seen = [];
  for (const r of all) { const w = off(r); if (w) seen.push({ id: r.id, kind: r.kind, market: marketOf(r), side: r.side, seenAt: new Date(now * 1000).toISOString(), status: 'skip', why: w }); else if (r.v3 || !stale) fresh.push(r); }
  if (seen.length) { J.trades.push(...seen); fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); }
  // a record whose order went out but whose answer was lost ('sending' / 'error') is looked for at the broker on the next passes
  const unsure = J.trades.some((t) => (t.status === 'sending' || t.status === 'error') && !t.positionId && now - Date.parse(t.seenAt || 0) / 1000 < 86400);
  // A member's connection check (2 Dec 2026, owner: "check if carlos is connected now", "yes build it"): once per approval the
  // loop logs in to the member's account and reads it, with no signal waiting, so "connected" or the exact refusal is on the
  // record before the first trade. It places, changes and closes nothing and sets no start or day balance; a failed check is
  // tried again after CHECK_RETRY_S.
  const needCheck = !!(who && approvedAt && (!J.check || J.check.approvalAt !== approvedAt || (!J.check.ok && now - Date.parse(J.check.at || 0) / 1000 > CHECK_RETRY_S)
    || (J.check.ok && !J.check.order)));   // a check made before the test order existed gets its test order once
  let want = null; if (who) { try { want = String(JSON.parse(fs.readFileSync(path.join(dir, sub, 'test-trade.json'), 'utf8')).want || '') || null; } catch (e) {} }
  // or asked for by the member on their Profile (the site's ?trade-members carries the time asked): the later of the two counts
  if (who && testWant && Number.isFinite(Date.parse(testWant)) && !(Date.parse(want || 0) >= Date.parse(testWant))) want = String(testWant);
  const needTrade = !!(want && (!J.testTrade || J.testTrade.want !== want) && J.check && J.check.ok);
  const owed = J.trades.some((t) => needsNet(t, now));   // a closed trade whose result is not booked yet
  const onlyCheck = (needCheck || needTrade) && !fresh.length && !open.length && !unsure && !owed;
  if (!fresh.length && !open.length && !unsure && !needCheck && !needTrade && !owed) return { did: [], nothing: true };
  const scrub = scrubber(env), did = [], events = []; let dirty = false, s, ctid;
  const iso = () => new Date(now * 1000).toISOString();
  try {
    ({ s, ctid } = await connect({ env, dir, account: L.account, WS, scrub }));
    if (needCheck) {
      const t0 = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {};
      if (t0.balance == null) throw new Error('the account answered without a balance');
      J.check = { at: iso(), ok: true, approvalAt: approvedAt, account: L.account }; dirty = true; did.push('connection check: connected to ' + L.account);
      J.check.order = await testOrder(s, ctid, recs, now); did.push('test order: ' + (J.check.order.ok ? 'accepted' + (J.check.order.cancelled ? ' and cancelled' : '') : J.check.order.why));
    }
    if (needTrade) { J.testTrade = { want, ...(await testTrade(s, ctid, recs, now)) }; dirty = true; did.push('test trade: ' + (J.testTrade.ok ? 'opened at ' + J.testTrade.opened + (J.testTrade.closed ? ', closed' : '') : J.testTrade.why)); }
    if (onlyCheck) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); return { did, checked: true }; }
    const reconcile = async () => ((await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES)).position || []);
    const closeNow = async (p) => { const ev = await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); return +(ev.deal && ev.deal.executionPrice) || null; };
    const guard = async (t, p) => {   // rule 1: a position never sits without a stop
      if (+p.stopLoss > 0) return true;
      try { if (!(+t.stop > 0)) throw new Error('no stop on record'); await s.send(PT.AMEND_POSITION_SLTP_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), stopLoss: t.stop, ...(t.target != null ? { takeProfit: t.target } : {}) }, PT.EXECUTION_EVENT, amendStep); t.stopSetBy = 'amend'; return true; }
      catch (e) { try { t.exit = await closeNow(p); } catch (e2) {} Object.assign(t, { status: 'closed', closedAt: iso(), why: 'the broker refused the stop: closed at once (rule 1)' }); return false; }
    };
    let positions = await reconcile();
    // the day's start is the first balance of the UTC day read on ANY connected pass (an open position can lose before the day's
    // first signal; recording it only at that signal would let the day lose more than the daily stop)
    const tr = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {}, md = Number.isFinite(+tr.moneyDigits) ? +tr.moneyDigits : 2, balance = tr.balance != null ? Number(tr.balance) / 10 ** md : null;
    if (balance > 0) dayGate(dir, balance, now, L.dayStop, sub);
    // adopt our own positions that have no open record: an old one by its 'lv-obs <record id>' comment (orders before 4 Dec 2026),
    // and a record saved as 'sending' (or an order error with no broker answer) whose answer was lost, by lostMatch (NO MARKS above)
    const idOf = (p) => { const c = oldMark(p, OBS.label); return c == null ? null : c.replace(/^lv-obs /, ''); };
    const owned = () => new Set(J.trades.filter((t) => t.positionId).map((t) => String(t.positionId)));
    const found = positions.filter((p) => idOf(p)).map((p) => [p, idOf(p)]);
    for (const t of J.trades) { if (!(t.status === 'sending' || (t.status === 'error' && t.unsure)) || t.positionId || !t.sentAt || now * 1000 - Date.parse(t.sentAt) > 86400e3) continue;
      const own = owned(); for (const [p] of found) own.add(String(p.positionId));
      // on a linked demo account V3 or the breakouts may have opened the same trade: a position another kind of order opened is not ours
      if (original) { let kinds; try { kinds = openersOf((await s.send(PT.ORDER_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: Date.parse(t.sentAt) - 60e3, toTimestamp: Date.parse(t.sentAt) + 300e3 }, PT.ORDER_LIST_RES)).order); } catch (e) { continue; }
        for (const [pid, k] of kinds) if (k !== 'market') own.add(pid); }
      const p = lostMatch(positions, own, { symbolId: t.symbolId, side: t.side > 0 ? 1 : 2, volume: t.volume, sentAt: t.sentAt });
      if (p) found.push([p, t.id]); else if (t.status === 'sending' && now * 1000 - Date.parse(t.sentAt) > 600e3) Object.assign(t, { status: 'error', why: 'no answer and no position found at the broker' }); }
    for (const [p, id] of found) {
      if (J.trades.some((t) => t.status === 'open' && String(t.positionId) === String(p.positionId))) continue;
      const r = byId.get(id), px = +p.price || null;
      let t = J.trades.find((x) => x.id === id && x.status !== 'open' && !x.positionId); if (t) { delete t.unsure; delete t.why; }
      if (!t) { t = { id, kind: r ? r.kind : null, market: r ? marketOf(r) : null, side: p.tradeData.tradeSide === 1 ? 1 : -1, seenAt: iso() }; J.trades.push(t); }
      Object.assign(t, { status: 'open', adopted: iso(), positionId: String(p.positionId), fill: px, volume: +p.tradeData.volume, stop: +p.stopLoss || (t.stop ?? null), target: +p.takeProfit || (t.target ?? null) });
      if (!(+t.stop > 0) && r && px) t.stop = +(px - t.side * Math.abs(r.entry - r.stop)).toFixed(+t.digits || 2);
      if (r && r.until && !t.until) t.until = r.until;
      if (r && !(+t.riskUsd > 0)) t.riskUsd = +((t.volume / 100) * usdPer(marketOf(r), Math.abs(r.entry - r.stop), r.entry)).toFixed(2);
      dirty = true; did.push(`${id} adopted from the broker`); open.push(t);
    }
    // manage what is open
    for (const t of open) {
      const p = positions.find((x) => String(x.positionId) === String(t.positionId)), r = byId.get(t.id);
      if (!p) { Object.assign(t, { status: 'closed-broker', closedAt: iso(), deskStatus: r ? r.status : null }); dirty = true; did.push(`${t.id} closed at the broker`); continue; }
      if (!(await guard(t, p))) { dirty = true; did.push(`${t.id} closed: no stop`); continue; }
      if (r && r.until && t.until !== r.until) { t.until = r.until; dirty = true; }
      if (r && r.status !== 'open') { try { t.exit = await closeNow(p); } catch (e) { t.closeError = String(e.message || e).slice(0, 100); continue; } Object.assign(t, { status: 'closed', closedAt: iso(), deskStatus: r.status, deskR: r.R }); dirty = true; did.push(`${t.id} closed with its record (${r.status})`); }
      // the member chose "close open trades before news": the bot's open trades are closed from 5 minutes before the release
      else if (news && news.close) { try { t.exit = await closeNow(p); } catch (e) { t.closeError = String(e.message || e).slice(0, 100); continue; } Object.assign(t, { status: 'closed', closedAt: iso(), why: `closed before news: ${news.title} (your own account settings)` }); dirty = true; did.push(`${t.id} closed before news`); }
      // its desk record is gone (a rule or market left the desk): the time limit it carried still closes it
      else if (!r && +t.until > 0 && now >= +t.until + UNTIL_GRACE) { try { t.exit = await closeNow(p); } catch (e) { t.closeError = String(e.message || e).slice(0, 100); continue; } Object.assign(t, { status: 'closed', closedAt: iso(), why: 'time limit reached (its desk record is gone)' }); dirty = true; did.push(`${t.id} closed at its time limit`); }
    }
    // the desk's own result beside the live one (paper against live): filled in once the desk record has ended
    for (const t of J.trades) { if (!t.positionId || t.deskR != null || t.status === 'open') continue; const r = byId.get(t.id); if (r && r.status !== 'open' && r.R != null) { t.deskR = r.R; t.deskStatus = r.status; dirty = true; } }
    // the result of each of the bot's own closed trades, from the broker's deals (a failed read never stops the pass)
    try { if (J.trades.some((t) => needsNet(t, now))) { await bookNets(s, ctid, J.trades, now, md); dirty = true; } } catch (e) { dirty = true; }
    // one message a closed trade, once its result is read (or will not be read any more); the owner's account only
    if (!who) for (const t of J.trades) { if (!t.positionId || t.closeAlerted || !(t.status === 'closed' || t.status === 'closed-broker') || needsNet(t, now)) continue;
      t.closeAlerted = true; dirty = true; if (now - Date.parse(t.closedAt || 0) / 1000 < 86400) events.push(closeEvent(t)); }
    if (fresh.length) {
      let gate = totalGate(dir, balance, L, now, J.trades.some((t) => t.positionId), sub, ownBook(J.trades, L.resume ? Date.parse(L.resume) / 1000 : 0));
      // the daily stop (owner, 29 Nov 2026: "Max DD is 20% day"): no new order once the balance is live.dayStop under the UTC day's
      // first balance, and no trade whose risk with the open ones would reach that line
      // A connected member account has NO daily stop (owner, 3 Dec 2026: "obsidian must be always on to any account that is
      // connected ctrader", chose "Daily stop"): only the owner's own account keeps it. Every trade keeps its own stop, and the
      // member's permanent stop, the owner's Pause and the owner's rules still apply.
      if (gate.ok && !who) { const d = dayGate(dir, balance, now, L.dayStop, sub); gate = d.ok ? { ...gate, room: Math.min(gate.room, balance - d.start * (1 - L.dayStop)), dayStart: d.start } : { ok: false, why: d.why }; }
      if (original && original.shared && isNetted(tr)) gate = { ok: false, why: 'this account keeps one net position a market, so strategies cannot share it: use a hedged demo account, or one strategy' };
      J.gate = { at: iso(), balance, ...gate };
      let openRisk = J.trades.filter((t) => t.status === 'open').reduce((a, t) => a + (+t.riskUsd || 0), 0);
      const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [], info = {};
      // sent before? the broker's own orders of the last half hour, read once (a failed read changes nothing)
      const sentIds = new Set();
      let recent = [];
      try { recent = ((await s.send(PT.ORDER_LIST_REQ, { ctidTraderAccountId: ctid, fromTimestamp: (now - OBS.fresh - 900) * 1000, toTimestamp: now * 1000 + 60e3 }, PT.ORDER_LIST_RES)).order || []);
        for (const o of recent) { const c = idOf(o); if (c) sentIds.add(c); } } catch (e) {}
      const ownPos = owned(), sentBefore = (symbolId, side, volume) => recent.some((o) => { const td = o.tradeData || {}; return !td.label && +o.orderType !== 2 && !(original && ['range', 'stop', 'limit'].includes(kindOf(o))) && Number(td.symbolId) === Number(symbolId) && +td.volume === +volume
        && (td.tradeSide === side || td.tradeSide === (side === 1 ? 'BUY' : 'SELL')) && !(o.positionId != null && ownPos.has(String(o.positionId))); });
      // a member account: no new trade today once the bot's own closed trades of the UTC day have lost DAY_CAP_R
      const dayR = who ? dayOwnR(J.trades, now) : null;
      if (gate.ok && dayR && dayR.R <= -DAY_CAP_R) { gate = { ok: false, why: `the bot's own trades have lost ${(-dayR.R).toFixed(2)}R on this account today (${dayR.n} closed): no new trade until tomorrow (UTC)` }; J.gate = { at: iso(), balance, ...gate }; }
      for (const r of fresh) {
        const mk = marketOf(r), rec = { id: r.id, kind: r.kind, market: mk, side: r.side, deskEntry: r.entry, deskStop: r.stop, deskTarget: r.target, seenAt: iso() };
        J.trades.push(rec); dirty = true;
        if (!gate.ok) { Object.assign(rec, { status: 'skip', why: gate.why }); did.push(`${r.id} skipped (${gate.halted ? 'stop line' : 'gate'})`); continue; }
        if (r.v3 && v3.v3On.map(String).includes(String(ctid))) { Object.assign(rec, { status: 'skip', why: 'V3 trades this account itself (the Live page): not sent twice' }); did.push(`${r.id} skipped (V3 is on here)`); continue; }
        if (council && v3 && (v3.held || []).map(String).includes(String(ctid))) { Object.assign(rec, { status: 'skip', why: HELD }); did.push(`${r.id} skipped (daily limit)`); continue; }
        if (sameSide(J.trades, mk, r.side)) { Object.assign(rec, { status: 'skip', why: `a live ${r.side > 0 ? 'buy' : 'sell'} is already open on this market: one position a market and side` }); did.push(`${r.id} skipped (one a side)`); continue; }
        const run = losingRun(J.trades, now, mk);
        if (run >= RUN_N) { Object.assign(rec, { status: 'skip', why: `${run} losing trades in a row on this market today: no new trade on it until tomorrow (UTC)` }); did.push(`${r.id} skipped (losing run)`); continue; }
        if (sentIds.has(r.id)) { Object.assign(rec, { status: 'skip', why: 'already sent: the order is on the broker\'s own order list' }); did.push(`${r.id} skipped (sent before)`); continue; }
        const sym = symbolOf(names, mk);
        if (!sym) { Object.assign(rec, { status: 'skip', why: SYMBOL[mk] + ' is not offered on this account' }); continue; }
        const I = info[mk] || (info[mk] = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {});
        const digits = Number.isFinite(+I.digits) ? +I.digits : 2, dist = Math.abs(r.entry - r.stop), per = usdPer(mk, dist, r.entry), share = (L.riskBy && L.riskBy[mk]) || (mk === 'xau' ? L.goldRisk : L.risk), risk = r.xRisk ? Math.min(share, r.xRisk) : share;
        const min = +I.minVolume || +I.stepVolume || 0; let volume = mk === 'xau' && L.goldMin ? min : volumeOf(I, balance * risk / per);   // goldMin: always the smallest gold volume
        if (!volume) volume = min > 0 ? min : null;   // every trade (owner): the smallest volume when the share is under it
        const riskUsd = volume ? (volume / 100) * per : Infinity;
        if (mk === 'xau' && L.goldMax && volume && riskUsd > balance * L.goldMax) { Object.assign(rec, { status: 'skip', why: `gold: the trade would risk ${riskUsd.toFixed(2)}, over ${(L.goldMax * 100).toFixed(1)} % of the balance` }); did.push(`${r.id} skipped (gold over its cap)`); continue; }
        if (!volume || openRisk + riskUsd > gate.room) { Object.assign(rec, { status: 'skip', why: `the trade would risk ${riskUsd.toFixed(2)} with ${openRisk.toFixed(2)} already open, past the ${gate.room.toFixed(2)} left before the permanent or daily stop` }); did.push(`${r.id} skipped (room)`); continue; }
        const order = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 1, tradeSide: r.side > 0 ? 1 : 2, volume, relativeStopLoss: relative(dist, digits) };   // no label, comment or client order id (NO MARKS above)
        if (r.target != null) order.relativeTakeProfit = relative(Math.abs(r.target - r.entry), digits);
        if (!(order.relativeStopLoss > 0)) { Object.assign(rec, { status: 'skip', why: 'no stop distance: no order' }); continue; }
        if (positions.some((p) => idOf(p) === r.id)) { Object.assign(rec, { status: 'skip', why: 'already at the broker (adopted)' }); continue; }
        if (sentBefore(sym.symbolId, order.tradeSide, volume)) { Object.assign(rec, { status: 'skip', why: 'an order of this market, side and size is on the broker\'s own list of the last half hour and no record owns it: maybe sent before, not sent again' }); did.push(`${r.id} skipped (maybe sent before)`); continue; }
        // saved BEFORE the order goes: a pass that ends before its answer leaves this record, which finds the position next pass
        Object.assign(rec, { status: 'sending', digits, symbolId: sym.symbolId, volume, sentAt: iso() }); fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); let ev;
        try { ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, orderStep); }
        catch (e) { Object.assign(rec, { status: 'error', why: scrub(String((e && e.message) || e)).slice(0, 160), ...(!(e && e.code) && UNSURE.test(String(e && e.message)) ? { unsure: true } : {}) }); did.push(`${r.id} order error`); continue; }
        const fill = +(ev.deal && ev.deal.executionPrice) || +(ev.position && ev.position.price) || null, at = (v) => +(+v).toFixed(digits);
        Object.assign(rec, { status: 'open', openedAt: iso(), ...(r.until ? { until: r.until } : {}), volume, balance, riskUsd: +riskUsd.toFixed(2), riskShare: +(riskUsd / balance).toFixed(4), fill, digits,
          positionId: ev.position && ev.position.positionId != null ? String(ev.position.positionId) : null,
          stop: fill != null ? at(fill - r.side * dist) : null, target: fill != null && r.target != null ? at(fill + r.side * Math.abs(r.target - r.entry)) : null });
        // how far the fill sat from the desk's entry, in R (positive = a worse price for the trade), and how late the order was
        if (fill != null && dist > 0) { rec.gapR = +(((fill - r.entry) * r.side) / dist).toFixed(2); rec.lateS = now - r.t; }
        openRisk += riskUsd; if (!who) events.push(openEvent(rec)); did.push(`${r.id} ${r.side > 0 ? 'bought' : 'sold'}`); log(`live obsidian: ${r.kind} ${r.side > 0 ? 'buy' : 'sell'} ${SYMBOL[mk]} at ${fill}, stop ${rec.stop}, target ${rec.target}`);   // no volume or money in the public log
      }
      if (J.trades.some((t) => t.status === 'open' && !t.checked)) {
        await pause(1500); positions = await reconcile();
        for (const t of J.trades.filter((x) => x.status === 'open' && !x.checked)) { const p = positions.find((x) => String(x.positionId) === String(t.positionId)); t.checked = true; if (p) await guard(t, p); }
      }
    }
  } catch (e) { log('live obsidian: ' + scrub(String((e && e.message) || e)).slice(0, 200)); J.lastError = { at: iso(), why: scrub(String((e && e.message) || e)).slice(0, 200) }; dirty = true;
    if (needCheck && !(J.check && J.check.ok && J.check.approvalAt === approvedAt)) J.check = { at: iso(), ok: false, approvalAt: approvedAt, account: L.account, why: J.lastError.why }; }
  finally { if (s) try { s.close(); } catch (e) {} }
  if (dirty) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); }
  if (events.length) { try { await notify(events, env); } catch (e) { log('live obsidian: alert not sent'); } }
  return { did };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] || 'data', arg = process.argv[3] || null, sc = scrubber(process.env);
  const one = (who, tail, approvedAt = null, demo = false, sub = null, testWant = null) => { const tag = 'live obsidian' + (who ? ` (${sub || who}${demo ? ', demo' : ''})` : '');
    return step({ dir, who, tail, approvedAt, demo, sub, testWant }).then((r) => { if (r.did && r.did.length) console.log(tag + ': ' + r.did.join(', ')); else if (r.why) console.log(tag + ': ' + r.why); }).catch((e) => { console.log(tag + ': ' + sc(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; }); };
  (async () => {
    if (arg === 'council') return step({ dir, council: true, v3: councilConfig(readConfig(dir), process.env).book === 'x' ? await v3Rows(process.env) : null }).then((r) => { const tag = 'council obsidian (demo)'; if (r.did && r.did.length) console.log(tag + ': ' + r.did.join(', ')); else if (r.why) console.log(tag + ': ' + r.why); }).catch((e) => { console.log('council obsidian (demo): ' + sc(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; });
    if (arg === 'original') {   // the owner's demo accounts switched on on the Live page, at the same time: each has its own files and connection
      const list = await fetchOriginal(process.env); if (!list) { console.log('original obsidian (demo): ' + (fetchOriginal.why || 'no list')); return; }
      await Promise.all(list.map((o) => step({ dir, original: o }).then((r) => { if (r.did && r.did.length) console.log(`original obsidian (demo ${o.ref.slice(-4)}): ` + r.did.join(', ')); else if (r.why && r.skipped !== 'off') console.log(`original obsidian (demo ${o.ref.slice(-4)}): ` + r.why); })
        .catch((e) => { console.log('original obsidian (demo): ' + sc(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; })));
      return; }
    if (arg !== 'members') return one(arg, null);
    // every member the owner allowed on the Users page and who approved trading (api/ctrader-link.js ?trade-members), one after another
    const list = await fetchMembers(process.env);
    if (!list) { console.log('live obsidian (members): ' + (fetchMembers.why || 'no list')); return; }
    if (!list.length) { console.log('live obsidian (members): none allowed and approved'); return; }
    // two members naming the same account digits (2 Dec 2026: the owner made a second site account for one person, with the
    // same live login) would each send every order to that one account: only the first in the site's list trades it
    const seen = new Map();
    for (const m of list) { const key = (m.demo ? 'D' : 'L') + m.tail; if (seen.has(key)) { console.log(`live obsidian (${m.u}): the account ending ${m.tail} is already traded for ${seen.get(key)}: not traded twice`); continue; } seen.set(key, m.u); await one(m.u, m.tail, m.at || null, m.demo === true, m.sub || null, m.test || null); }
  })();
}
