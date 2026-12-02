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
import { fileURLToPath } from 'node:url';
import { PT, scrubber, orderStep, amendStep, relative } from './ctrader-mirror.mjs';
import { liveConfig, liveEnvOk, liveConnect, dayGate, memberConfig, memberConnectFor, fetchMembers } from './live.mjs';
import { volumeOf } from './gotobi.mjs';
import { readConfig } from './owner-config.mjs';
import { writeAtomic } from './jsonio.mjs';

export const OBS = { fresh: 900, maxFloat: 0.5, stopAt: 0.5, label: 'lv-obs', deskAge: 180 };   // deskAge: no new order from a desk file older than this (s)
export const SYMBOL = { xau: 'XAUUSD', nas100: 'NAS100', usdjpy: 'USDJPY', usdcad: 'USDCAD' };
const marketOf = (r) => (r.market || 'xau');   // a desk record without a market is gold (the desks' convention)
// dollars one unit loses over `dist` on a USD account (a USD/xxx pair: dist in the quote currency / price)
export const usdPer = (market, dist, px) => (market === 'usdjpy' || market === 'usdcad' ? dist / px : dist);
// the records to send now: open, fresh, near their entry, with a stop on the losing side
// paper only on the live account until the owner says otherwise (owner, 1 Dec 2026: L8 / L6 "paper records first").
// L8 and L9 went live the same day (owner: "do it" to switching the two with the best 2026 drawdown-to-profit to live at the
// Nasdaq risk already set); L6, L10 and L11 stay paper. Their records are read from closed 5-minute candles, so a live order goes
// out about five minutes after the paper fill, and only while the price is within OBS.maxFloat of the entry.
export const PAPER_ONLY = ['obsidian-l6', 'obsidian-l10', 'obsidian-l11'];
// no Nasdaq entry filled at 20:00-23:59 UTC is sent (owner, 1 Dec 2026: "do what you think is best" on the one hour block that made
// nothing on the desk's 2026 Nasdaq trades after costs, -0.02R a trade, n 126; it holds the daily break and its wide spreads)
export const NAS_LATE = [20, 24];
export const lateNas = (r) => marketOf(r) === 'nas100' && (() => { const h = new Date(r.t * 1000).getUTCHours(); return h >= NAS_LATE[0] && h < NAS_LATE[1]; })();
export function candidates(records, now, done = new Set(), from = 0, skip = []) {
  return (records || []).filter((r) => r && r.status === 'open' && !PAPER_ONLY.includes(r.kind) && !lateNas(r) && r.t >= from && !skip.includes(marketOf(r)) && !done.has(r.id) && SYMBOL[marketOf(r)] && +r.entry > 0 && +r.stop > 0
    && (r.side > 0 ? r.stop < r.entry : r.stop > r.entry) && now - r.t >= 0 && now - r.t <= OBS.fresh && now - (r.first || 0) <= OBS.fresh
    && !(Math.abs(+r.float || 0) > OBS.maxFloat) && !(r.target != null && (r.side > 0 ? r.target <= r.entry : r.target >= r.entry)));
}
// the permanent stop: start = live.start, else the first balance seen (live/start.json); halt kept in live/halt.json
export function totalGate(dir, balance, L, now, traded, sub = 'live') {
  if (!(balance > 0)) return { ok: false, why: 'the balance could not be read' };
  const sf = path.join(dir, sub, 'start.json'), hf = path.join(dir, sub, 'halt.json'), stopAt = L.stopAt || OBS.stopAt;
  let start = L.start || null;
  if (!start) { try { start = JSON.parse(fs.readFileSync(sf, 'utf8')).start; } catch (e) {} if (!(start > 0)) { start = balance; fs.mkdirSync(path.dirname(sf), { recursive: true }); fs.writeFileSync(sf, JSON.stringify({ start, at: new Date(now * 1000).toISOString() })); } }
  const line = L.stopLine > 0 ? L.stopLine : start * (1 - stopAt);   // stopLine (owner, 29 Nov 2026: "It stops at 600$"): an absolute line
  let H = null; try { H = JSON.parse(fs.readFileSync(hf, 'utf8')); } catch (e) {}
  if (H && H.at && !(L.resume && Date.parse(L.resume) > Date.parse(H.at))) return { ok: false, halted: true, why: `stopped for good on ${H.at}: the balance ${H.balance} was at or under the stop line ${H.line || ''} (start ${H.start}; set config.json live.resume to start again)`, start, line };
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
export const CHECK_RETRY_S = 1800;
export async function step({ env = process.env, dir = 'data', WS = globalThis.WebSocket, now = Math.floor(Date.now() / 1000), connect = null, log = console.log, pause = (ms) => new Promise((r) => setTimeout(r, ms)), who = null, tail = null, approvedAt = null } = {}) {
  const cfg = readConfig(dir); let L = liveConfig(cfg);
  if (L.off) return { skipped: 'off', why: L.off };
  const sub = who ? path.join('live', who) : 'live';
  if (who) { const M = memberConfig(cfg, who, tail); if (M.off) return { skipped: 'off', why: M.off }; L = { ...L, account: M.account, tail: M.tail, start: undefined, stopLine: undefined, resume: M.resume || undefined }; }
  connect = connect || (who ? memberConnectFor(who, tail || undefined, approvedAt) : liveConnect);
  if (L.only !== 'obsidian') return { skipped: 'off', why: 'config.json live.only is not obsidian' };
  if (!liveEnvOk(env)) return { skipped: 'off', why: 'CTRADER_LIVE is not on' };
  if (L.from && now < L.from) return { skipped: 'waiting', why: `starts at ${new Date(L.from * 1000).toISOString()} (config.json live.from)` };
  const file = path.join(dir, sub, 'obsidian.json'); let J = { trades: [] };
  try { J = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (fs.existsSync(file)) return { error: true, why: 'live/obsidian.json does not parse: nothing done' }; }
  if (!Array.isArray(J.trades)) J.trades = [];
  let desk = null; try { desk = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian', 'desk.json'), 'utf8')); } catch (e) {}
  const recs = (desk && desk.records) || [], byId = new Map(recs.map((r) => [r.id, r]));
  const done = new Set(J.trades.map((t) => t.id)), deskAt = desk && Date.parse(desk.at) / 1000, stale = !(deskAt > 0) || now - deskAt > OBS.deskAge;
  const all = candidates(recs, now, done, L.from || 0, L.skip || []), open = J.trades.filter((t) => t.status === 'open');
  // paused or a rule off: recorded as seen once (never sent later), no connection needed. A stale desk file (the tracker did not
  // run): nothing new is sent until it is fresh again (the record is tried on a later pass while it is still fresh)
  const off = (r) => (L.paused ? 'paused (the Live account page)' : (L.rulesOff || []).includes(String(r.kind).replace('obsidian-', '')) ? 'this rule is off (the Live account page)' : null);
  const fresh = [], seen = [];
  for (const r of all) { const w = off(r); if (w) seen.push({ id: r.id, kind: r.kind, market: marketOf(r), side: r.side, seenAt: new Date(now * 1000).toISOString(), status: 'skip', why: w }); else if (!stale) fresh.push(r); }
  if (seen.length) { J.trades.push(...seen); fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); }
  // a record whose order went out but whose answer was lost ('sending' / 'error') is looked for at the broker on the next passes
  const unsure = J.trades.some((t) => (t.status === 'sending' || t.status === 'error') && !t.positionId && now - Date.parse(t.seenAt || 0) / 1000 < 86400);
  // A member's connection check (2 Dec 2026, owner: "check if carlos is connected now", "yes build it"): once per approval the
  // loop logs in to the member's account and reads it, with no signal waiting, so "connected" or the exact refusal is on the
  // record before the first trade. It places, changes and closes nothing and sets no start or day balance; a failed check is
  // tried again after CHECK_RETRY_S.
  const needCheck = !!(who && approvedAt && (!J.check || J.check.approvalAt !== approvedAt || (!J.check.ok && now - Date.parse(J.check.at || 0) / 1000 > CHECK_RETRY_S)));
  const onlyCheck = needCheck && !fresh.length && !open.length && !unsure;
  if (!fresh.length && !open.length && !unsure && !needCheck) return { did: [], nothing: true };
  const scrub = scrubber(env), did = []; let dirty = false, s, ctid;
  const iso = () => new Date(now * 1000).toISOString();
  try {
    ({ s, ctid } = await connect({ env, dir, account: L.account, WS, scrub }));
    if (needCheck) {
      const t0 = (await s.send(PT.TRADER_REQ, { ctidTraderAccountId: ctid }, PT.TRADER_RES)).trader || {};
      if (t0.balance == null) throw new Error('the account answered without a balance');
      J.check = { at: iso(), ok: true, approvalAt: approvedAt, account: L.account }; dirty = true; did.push('connection check: connected to ' + L.account);
      if (onlyCheck) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(J, null, 1)); return { did, checked: true }; }
    }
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
    // adopt our own positions that have no open record (a pass that ended between the order and its record, or two passes at
    // once): every live order carries 'lv-obs <record id>' as its comment, so the broker's own list says which record it is
    const mine = (p) => p && p.tradeData && p.tradeData.label === OBS.label, idOf = (p) => String((p.tradeData && p.tradeData.comment) || '').replace(/^lv-obs /, '');
    for (const p of positions.filter(mine)) {
      if (J.trades.some((t) => t.status === 'open' && String(t.positionId) === String(p.positionId))) continue;
      const id = idOf(p), r = byId.get(id), px = +p.price || null;
      let t = J.trades.find((x) => x.id === id && x.status !== 'open' && !x.positionId);
      if (!t) { t = { id, kind: r ? r.kind : null, market: r ? marketOf(r) : null, side: p.tradeData.tradeSide === 1 ? 1 : -1, seenAt: iso() }; J.trades.push(t); }
      Object.assign(t, { status: 'open', adopted: iso(), positionId: String(p.positionId), fill: px, volume: +p.tradeData.volume, stop: +p.stopLoss || (t.stop ?? null), target: +p.takeProfit || (t.target ?? null) });
      if (!(+t.stop > 0) && r && px) t.stop = +(px - t.side * Math.abs(r.entry - r.stop)).toFixed(+t.digits || 2);
      if (r && !(+t.riskUsd > 0)) t.riskUsd = +((t.volume / 100) * usdPer(marketOf(r), Math.abs(r.entry - r.stop), r.entry)).toFixed(2);
      dirty = true; did.push(`${id} adopted from the broker`); open.push(t);
    }
    // manage what is open
    for (const t of open) {
      const p = positions.find((x) => String(x.positionId) === String(t.positionId)), r = byId.get(t.id);
      if (!p) { Object.assign(t, { status: 'closed-broker', closedAt: iso(), deskStatus: r ? r.status : null }); dirty = true; did.push(`${t.id} closed at the broker`); continue; }
      if (!(await guard(t, p))) { dirty = true; did.push(`${t.id} closed: no stop`); continue; }
      if (r && r.status !== 'open') { try { t.exit = await closeNow(p); } catch (e) { t.closeError = String(e.message || e).slice(0, 100); continue; } Object.assign(t, { status: 'closed', closedAt: iso(), deskStatus: r.status, deskR: r.R }); dirty = true; did.push(`${t.id} closed with its record (${r.status})`); }
    }
    if (fresh.length) {
      let gate = totalGate(dir, balance, L, now, J.trades.some((t) => t.positionId), sub);
      // the daily stop (owner, 29 Nov 2026: "Max DD is 20% day"): no new order once the balance is live.dayStop under the UTC day's
      // first balance, and no trade whose risk with the open ones would reach that line
      if (gate.ok) { const d = dayGate(dir, balance, now, L.dayStop, sub); gate = d.ok ? { ...gate, room: Math.min(gate.room, balance - d.start * (1 - L.dayStop)), dayStart: d.start } : { ok: false, why: d.why }; }
      J.gate = { at: iso(), balance, ...gate };
      let openRisk = J.trades.filter((t) => t.status === 'open').reduce((a, t) => a + (+t.riskUsd || 0), 0);
      const names = (await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES)).symbol || [], info = {};
      for (const r of fresh) {
        const mk = marketOf(r), rec = { id: r.id, kind: r.kind, market: mk, side: r.side, deskEntry: r.entry, deskStop: r.stop, deskTarget: r.target, seenAt: iso() };
        J.trades.push(rec); dirty = true;
        if (!gate.ok) { Object.assign(rec, { status: 'skip', why: gate.why }); did.push(`${r.id} skipped (${gate.halted ? 'stop line' : 'gate'})`); continue; }
        const sym = names.find((x) => String(x.symbolName).toUpperCase().replace(/[^A-Z0-9]/g, '') === SYMBOL[mk]);
        if (!sym) { Object.assign(rec, { status: 'skip', why: SYMBOL[mk] + ' is not offered on this account' }); continue; }
        const I = info[mk] || (info[mk] = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {});
        const digits = Number.isFinite(+I.digits) ? +I.digits : 2, dist = Math.abs(r.entry - r.stop), per = usdPer(mk, dist, r.entry), risk = (L.riskBy && L.riskBy[mk]) || (mk === 'xau' ? L.goldRisk : L.risk);
        const min = +I.minVolume || +I.stepVolume || 0; let volume = mk === 'xau' && L.goldMin ? min : volumeOf(I, balance * risk / per);   // goldMin: always the smallest gold volume
        if (!volume) volume = min > 0 ? min : null;   // every trade (owner): the smallest volume when the share is under it
        const riskUsd = volume ? (volume / 100) * per : Infinity;
        if (mk === 'xau' && L.goldMax && volume && riskUsd > balance * L.goldMax) { Object.assign(rec, { status: 'skip', why: `gold: the trade would risk ${riskUsd.toFixed(2)}, over ${(L.goldMax * 100).toFixed(1)} % of the balance` }); did.push(`${r.id} skipped (gold over its cap)`); continue; }
        if (!volume || openRisk + riskUsd > gate.room) { Object.assign(rec, { status: 'skip', why: `the trade would risk ${riskUsd.toFixed(2)} with ${openRisk.toFixed(2)} already open, past the ${gate.room.toFixed(2)} left before the permanent or daily stop` }); did.push(`${r.id} skipped (room)`); continue; }
        const order = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 1, tradeSide: r.side > 0 ? 1 : 2, volume, relativeStopLoss: relative(dist, digits), label: OBS.label, comment: `${OBS.label} ${r.id}`, clientOrderId: r.id.slice(0, 50) };
        if (r.target != null) order.relativeTakeProfit = relative(Math.abs(r.target - r.entry), digits);
        if (!(order.relativeStopLoss > 0)) { Object.assign(rec, { status: 'skip', why: 'no stop distance: no order' }); continue; }
        if (positions.some((p) => mine(p) && idOf(p) === r.id)) { Object.assign(rec, { status: 'skip', why: 'already at the broker (adopted)' }); continue; }
        rec.status = 'sending'; rec.digits = digits; let ev;
        try { ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, orderStep); }
        catch (e) { Object.assign(rec, { status: 'error', why: scrub(String((e && e.message) || e)).slice(0, 160) }); did.push(`${r.id} order error`); continue; }
        const fill = +(ev.deal && ev.deal.executionPrice) || +(ev.position && ev.position.price) || null, at = (v) => +(+v).toFixed(digits);
        Object.assign(rec, { status: 'open', openedAt: iso(), volume, balance, riskUsd: +riskUsd.toFixed(2), riskShare: +(riskUsd / balance).toFixed(4), fill, digits,
          positionId: ev.position && ev.position.positionId != null ? String(ev.position.positionId) : null,
          stop: fill != null ? at(fill - r.side * dist) : null, target: fill != null && r.target != null ? at(fill + r.side * Math.abs(r.target - r.entry)) : null });
        openRisk += riskUsd; did.push(`${r.id} ${r.side > 0 ? 'bought' : 'sold'}`); log(`live obsidian: ${r.kind} ${r.side > 0 ? 'buy' : 'sell'} ${SYMBOL[mk]} at ${fill}, stop ${rec.stop}, target ${rec.target}`);   // no volume or money in the public log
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
  return { did };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] || 'data', arg = process.argv[3] || null, sc = scrubber(process.env);
  const one = (who, tail, approvedAt = null) => { const tag = 'live obsidian' + (who ? ` (${who})` : '');
    return step({ dir, who, tail, approvedAt }).then((r) => { if (r.did && r.did.length) console.log(tag + ': ' + r.did.join(', ')); else if (r.why) console.log(tag + ': ' + r.why); }).catch((e) => { console.log(tag + ': ' + sc(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; }); };
  (async () => {
    if (arg !== 'members') return one(arg, null);
    // every member the owner allowed on the Users page and who approved trading (api/ctrader-link.js ?trade-members), one after another
    const list = await fetchMembers(process.env);
    if (!list) { console.log('live obsidian (members): ' + (fetchMembers.why || 'no list')); return; }
    if (!list.length) { console.log('live obsidian (members): none allowed and approved'); return; }
    for (const m of list) await one(m.u, m.tail, m.at || null);
  })();
}
