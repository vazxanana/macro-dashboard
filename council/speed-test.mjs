// Order speed test on a cTrader DEMO account (29 Nov 2026, owner: "Place some orders on btc just to test the speed and if there's
// any delay, can be any account").   node council/speed-test.mjs <dataDir>   (workflow demo-speed-test.yml, started by hand only)
// N rounds (SPEED_ROUNDS, default 3, at most 5): a MARKET BUY of BTC/USD at the broker's smallest volume, WITH a relative stop
// (2 % of the price) and target (4 %) on the order (absolute rule 1); the position is read back (its stop must be there) and
// closed at once. Each step is timed: connect, symbol lookup, order sent -> filled, read-back, close sent -> closed; the fill
// is compared with the price quoted by Kraken's public ticker just before the send (a different venue: a rough gap only).
// No label or comment (4 Dec 2026, owner: "no labels on the trades placed on ctrader, no footprints nothing", every account):
// each position is the id the broker answers with (a filled limit's through the deal list); the mirror and the demo jobs only
// manage positions whose ids they hold, so nothing touches these. Demo only (absolute rule 2): the gotobi job's
// connect() (demo host, an account that reports isLive false). Account: TEST_ACCOUNT ("*144"), else the Equinox book's account.
// Owner, same day: "Instant and limits": after the market orders, LIMIT orders too (LIMITS = SPEED_LIMITS, default 2): (a) a buy
// limit 1 % under the price that rests (sent -> accepted, then cancel sent -> cancelled), (b) a buy limit 0.1 % OVER the price
// that fills at once (sent -> accepted, then the time until the position shows on the account), closed at once. Every limit carries
// an absolute stop under its entry and a target (absolute rule 1), and a 10-minute expiry in case a cancel or close is lost.
// It writes nothing to council-data. A position it cannot read back with a stop is closed at once.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PT, scrubber, orderStep, pendingStep, cancelStep, normName, relative, dealLinks } from './ctrader-mirror.mjs';
import { connect } from './gotobi.mjs';
import { accountOf } from './test-order.mjs';

export const SYMBOL = 'BTCUSD', STOP = 0.02, TARGET = 0.04, MAX_ROUNDS = 5;
export async function krakenPrice(f = fetch) {
  const r = await f('https://api.kraken.com/0/public/Ticker?pair=XBTUSD'); if (!r.ok) throw new Error(`kraken: HTTP ${r.status}`);
  const j = await r.json(), v = Object.values(j.result || {})[0], bid = +(v && v.b && v.b[0]), ask = +(v && v.a && v.a[0]);
  if (!(bid > 0 && ask > 0)) throw new Error('kraken: no price'); return { bid, ask };
}
const ms = (t0) => Math.round(performance.now() - t0);
export function summary(rows) {
  const ok = rows.filter((r) => r.fillMs != null), med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
  return { rounds: rows.length, filled: ok.length, fillMsMedian: med(ok.map((r) => r.fillMs)), fillMsMax: ok.length ? Math.max(...ok.map((r) => r.fillMs)) : null,
    closeMsMedian: med(ok.filter((r) => r.closeMs != null).map((r) => r.closeMs)), stopOnAll: ok.every((r) => r.stopSeen) };
}
export async function run({ env = process.env, dir = 'data', WS = globalThis.WebSocket, price = krakenPrice, log = console.log, wait = (t) => new Promise((r) => setTimeout(r, t)) } = {}) {
  const scrub = scrubber(env);
  if (String(env.CTRADER_ENV || '').trim().toLowerCase() !== 'demo') { log('speed test: refused, CTRADER_ENV is not demo'); return { error: 'not demo' }; }
  const account = accountOf(env, path.join(path.dirname(fileURLToPath(import.meta.url)), 'ctrader-accounts.json'));
  if (!account) { log('speed test: no demo account named'); return { error: 'no account' }; }
  const rounds = Math.max(1, Math.min(MAX_ROUNDS, +env.SPEED_ROUNDS || 3)), tag = String(account).replace(/\D/g, '').slice(-3);
  let t0 = performance.now(); const { s, ctid } = await connect({ env, dir, account, WS, scrub }); const connectMs = ms(t0);
  const rows = [], limits = [];
  try {
    t0 = performance.now();
    const names = await s.send(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: ctid }, PT.SYMBOLS_LIST_RES), sym = (names.symbol || []).find((x) => x.enabled !== false && normName(x.symbolName) === normName(SYMBOL));
    if (!sym) throw new Error(`${SYMBOL} is not offered on this account`);
    const info = ((await s.send(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: ctid, symbolId: [sym.symbolId] }, PT.SYMBOL_BY_ID_RES)).symbol || [])[0] || {};
    const lookupMs = ms(t0), digits = Number.isFinite(+info.digits) ? +info.digits : 2, volume = +info.minVolume || +info.stepVolume || 1;
    log(`speed test on the demo account ending ${tag}: connect ${connectMs} ms, symbol lookup ${lookupMs} ms, ${SYMBOL} volume ${volume / 100} (smallest)`);
    for (let k = 1; k <= rounds; k++) {
      const q = await price(), stopDist = q.ask * STOP, row = { round: k, quoteAsk: q.ask };
      const order = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 1, tradeSide: 1, volume, relativeStopLoss: relative(stopDist, digits), relativeTakeProfit: relative(q.ask * TARGET, digits) };
      if (!(order.relativeStopLoss > 0)) throw new Error('no stop: nothing sent');
      t0 = performance.now(); const ev = await s.send(PT.NEW_ORDER_REQ, order, PT.EXECUTION_EVENT, orderStep); row.fillMs = ms(t0);
      const pos = ev.position || {}, pid = pos.positionId ?? (ev.order && ev.order.positionId), fill = +(ev.deal && ev.deal.executionPrice) || +pos.price || null;
      row.fill = fill; row.gapUsd = fill ? +(fill - q.ask).toFixed(2) : null;
      t0 = performance.now(); const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES); row.readMs = ms(t0);
      const p = (rc.position || []).find((x) => String(x.positionId) === String(pid)); row.stopSeen = !!(p && +p.stopLoss > 0); row.stop = p ? +p.stopLoss || null : null;
      if (p) { t0 = performance.now(); const cv = await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(pid), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); row.closeMs = ms(t0); row.exit = +(cv.deal && cv.deal.executionPrice) || null; }
      log(`round ${k}: sent -> filled ${row.fillMs} ms at ${fill} (Kraken ask ${q.ask}, gap ${row.gapUsd} USD), read back ${row.readMs} ms, stop ${row.stopSeen ? row.stop : 'MISSING'}, closed in ${row.closeMs ?? '?'} ms at ${row.exit}`);
      rows.push(row); if (k < rounds) await wait(3000);
    }
    const nl = Math.max(0, Math.min(MAX_ROUNDS, env.SPEED_LIMITS === undefined || env.SPEED_LIMITS === '' ? 2 : +env.SPEED_LIMITS || 0)), at = (v) => +(+v).toFixed(digits);
    for (let k = 1; k <= nl; k++) {
      const q = await price(), base = { ctidTraderAccountId: ctid, symbolId: sym.symbolId, orderType: 2, tradeSide: 1, volume, timeInForce: 1, expirationTimestamp: Date.now() + 600e3 };
      // (a) resting limit, then cancel
      const rest = { ...base, limitPrice: at(q.ask * 0.99), stopLoss: at(q.ask * 0.97), takeProfit: at(q.ask * 1.03) }, lr = { round: k, kind: 'limit-rest', quoteAsk: q.ask, limit: rest.limitPrice };
      if (!(rest.stopLoss > 0 && rest.stopLoss < rest.limitPrice)) throw new Error('no stop under the limit: nothing sent');
      t0 = performance.now(); const ev = await s.send(PT.NEW_ORDER_REQ, rest, PT.EXECUTION_EVENT, pendingStep); lr.acceptMs = ms(t0);
      const oid = ev.order && ev.order.orderId;
      if (oid != null) { t0 = performance.now(); try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(oid) }, PT.EXECUTION_EVENT, cancelStep); lr.cancelMs = ms(t0); } catch (e) { lr.cancelError = String(e.message || e).slice(0, 80); } }
      log(`limit ${k} (resting 1 % under): sent -> accepted ${lr.acceptMs} ms, cancel ${lr.cancelMs != null ? lr.cancelMs + ' ms' : 'failed: ' + lr.cancelError}`);
      limits.push(lr); await wait(2000);
      // (b) limit over the price: fills at once
      const q2 = await price(), hit = { ...base, limitPrice: at(q2.ask * 1.001), stopLoss: at(q2.ask * 0.98), takeProfit: at(q2.ask * 1.04) }, lf = { round: k, kind: 'limit-fill', quoteAsk: q2.ask, limit: hit.limitPrice };
      if (!(hit.stopLoss > 0 && hit.stopLoss < hit.limitPrice)) throw new Error('no stop under the limit: nothing sent');
      t0 = performance.now(); const ev2 = await s.send(PT.NEW_ORDER_REQ, hit, PT.EXECUTION_EVENT, pendingStep); lf.acceptMs = ms(t0);
      let p = null; const oid2 = ev2.order && ev2.order.orderId, sentMs = Date.now();
      let pid2 = (ev2.position && ev2.position.positionId) ?? (ev2.order && ev2.order.positionId) ?? null;   // the fill's position: from the answer, else the deal list
      for (let n = 0; n < 20 && !p; n++) { const rc = await s.send(PT.RECONCILE_REQ, { ctidTraderAccountId: ctid }, PT.RECONCILE_RES);
        if (pid2 == null && oid2 != null) { try { pid2 = (await dealLinks(s, ctid, sentMs - 60e3, Date.now() + 60e3)).get(String(oid2)) ?? null; } catch (e) {} }
        p = pid2 != null ? (rc.position || []).find((x) => String(x.positionId) === String(pid2)) || null : null; if (!p) await wait(250); }
      lf.fillMs = ms(t0);
      if (p) { lf.fill = +p.price || null; lf.stopSeen = +p.stopLoss > 0; t0 = performance.now(); await s.send(PT.CLOSE_POSITION_REQ, { ctidTraderAccountId: ctid, positionId: Number(p.positionId), volume: +p.tradeData.volume }, PT.EXECUTION_EVENT, orderStep); lf.closeMs = ms(t0); }
      else if (oid2 != null) { lf.fillMs = null; try { await s.send(PT.CANCEL_ORDER_REQ, { ctidTraderAccountId: ctid, orderId: Number(oid2) }, PT.EXECUTION_EVENT, cancelStep); lf.note = 'not filled in 5 s: cancelled'; } catch (e) { lf.note = 'not filled, cancel failed (expires in 10 min)'; } }
      log(`limit ${k} (0.1 % over, fills): sent -> accepted ${lf.acceptMs} ms, position on the account after ${lf.fillMs ?? '?'} ms at ${lf.fill ?? '-'} (Kraken ask ${q2.ask}), stop ${lf.stopSeen ? 'set' : 'MISSING'}, closed in ${lf.closeMs ?? '?'} ms${lf.note ? ' (' + lf.note + ')' : ''}`);
      limits.push(lf); if (k < nl) await wait(2000);
    }
  } finally { s.close(); }
  const sm = summary(rows); log('speed test summary: ' + JSON.stringify({ connectMs, ...sm, limits: limits.map((l) => ({ kind: l.kind, acceptMs: l.acceptMs, cancelMs: l.cancelMs, fillMs: l.fillMs, closeMs: l.closeMs })) })); return { ok: true, connectMs, rows, limits, ...sm };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  run({ dir: process.argv[2] || 'data' }).then((r) => { if (!r || !r.ok) process.exitCode = 1; }).catch((e) => { console.log('speed test: ' + scrubber(process.env)(String((e && e.message) || e)).slice(0, 200)); process.exitCode = 1; });
}
