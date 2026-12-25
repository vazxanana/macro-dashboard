// The floating P&L of a member's cTrader accounts between two of cTrader's own readings (6 Dec 2026, owner: "the pnl i dont want
// static i want actual pnl moving smoothly"). Pure: no network. api/ctrader-link.js `live` feeds it the broker's own prices (spot
// events) and, every few seconds, the broker's own unrealized P&L per position; this file moves each position's last reading
// with the price since that reading:
//   P&L now = the broker's net P&L at the reading + k × side × (close price now − close price at the reading)
// where the close price is the bid for a buy and the ask for a sell, and k is the position's money per unit of price, measured
// from the broker's own gross P&L (gross ÷ (side × (close − entry))). So the conversion to the deposit currency, the contract size
// and the swap and commission (in the net) are the broker's own; only the move since the last reading is worked out here, and the
// next reading replaces it. A position whose k cannot be measured yet (its price still at its entry) keeps its last reading, or
// uses its units when the deposit currency is the symbol's quote currency.
const PRICE = 1e5;   // cTrader's spot prices are integers in 1/100000 of a price unit

// a spot event changes one side or both: the other keeps its last value
function mergeSpot(prev, ev) {
  const bid = ev && ev.bid != null && Number.isFinite(+ev.bid) && +ev.bid > 0 ? +ev.bid / PRICE : prev ? prev.bid : null;
  const ask = ev && ev.ask != null && Number.isFinite(+ev.ask) && +ev.ask > 0 ? +ev.ask / PRICE : prev ? prev.ask : null;
  return { bid, ask };
}
const closeOf = (dir, spot) => (!spot ? null : dir > 0 ? spot.bid : spot.ask);

// money per unit of price when the quote currency is the deposit currency (EURUSD on a USD account): the units themselves
function unitsK(symbol, ccy, units) {
  return symbol && ccy && /^[A-Z]{3}$/.test(ccy) && String(symbol).toUpperCase().replace(/[^A-Z]/g, '').endsWith(ccy) && units > 0 ? units : null;
}

// a reading of the broker: pnl = { gross, net } in deposit money, spot = the symbol's last prices
function calibrate(pos, pnl, spot) {
  const c = closeOf(pos.dir, spot);
  // The broker's P&L and our last price are a moment apart, so a k measured close to the entry can be off by far (23 Dec 2026). `kd` is
  // how far from the entry the k in use was measured: a new one replaces it only from at least as far (nine tenths, so a slow change
  // of the conversion rate is still followed). k from the units is exact: only a price 0.1 % away may correct it.
  let k = pos.k != null ? pos.k : pos.kUnits != null ? pos.kUnits : null, kd = pos.k != null ? pos.kd || 0 : k != null ? pos.entry * 1e-3 : 0;
  if (c != null && pnl && Number.isFinite(pnl.gross) && Number.isFinite(pos.entry) && pos.entry > 0) {
    const d = pos.dir * (c - pos.entry);
    if (Math.abs(d) > pos.entry * 2e-5 && Math.abs(d) >= kd * 0.9 && pnl.gross / d > 0) { k = pnl.gross / d; kd = Math.max(kd, Math.abs(d)); }
  }
  return { ...pos, netRef: pnl && Number.isFinite(pnl.net) ? pnl.net : pos.netRef ?? null, closeRef: c, k, ...(kd ? { kd } : {}) };
}

function positionPnl(p, spot) {
  if (p.netRef == null) return null;
  const c = closeOf(p.dir, spot);
  return p.k != null && c != null && p.closeRef != null ? p.netRef + p.k * p.dir * (c - p.closeRef) : p.netRef;
}
// the account's floating result now, rounded to its money digits; null when no position has a reading yet
function floatingOf(positions, spots, digits = 2) {
  let sum = 0, any = false;
  for (const p of positions || []) { const v = positionPnl(p, spots.get(String(p.symbolId))); if (v == null) continue; sum += v; any = true; }
  return any ? +sum.toFixed(digits) : (positions || []).length ? null : 0;
}

// For the Live page's "All accounts" (22 Dec 2026). `atStop`: the trade's result if its stop were hit now, from the broker's own last
// reading; null when the stop is missing or the money per price is not measured yet.
function atStop(p) { return p.sl == null || p.netRef == null || p.closeRef == null || p.k == null ? null : p.netRef + p.k * p.dir * (+p.sl - p.closeRef); }
const cents = (n, d) => (n == null || !Number.isFinite(n) ? null : +n.toFixed(d));
// the positions and today's closed result of one account, as the page shows them
function detailOf(st) {
  return { today: st.today || null, positions: (st.positions || []).map((p) => { const spot = st.spots.get(String(p.symbolId));
    return { id: p.id, symbol: p.symbol || null, side: p.dir > 0 ? 'buy' : 'sell', entry: p.entry, sl: p.sl ?? null, tp: p.tp ?? null, openedAt: p.openedAt || null, units: p.units ?? null, ...(p.bot ? { bot: true } : {}),   // bot: opened by a program (it carries a label), not by hand
     
      price: closeOf(p.dir, spot), pnl: cents(positionPnl(p, spot), st.md), atStop: cents(atStop(p), st.md) }; }) };
}
// today's closing deals: how many, and their net result; null when the broker's answer is missing or cut short
function closedToday(r, md) {
  if (!r || r.hasMore === true || (r.deal || []).length >= 500) return null;
  let net = 0, n = 0;
  for (const d of r.deal || []) { const c = d.closePositionDetail; if (!c) continue; const x = 10 ** (Number.isFinite(+c.moneyDigits) ? +c.moneyDigits : md);
    const v = (+c.grossProfit + (+c.swap || 0) + (+c.commission || 0)) / x; if (!Number.isFinite(v)) return null; net += v; n++; }
  return { net: cents(net, md), n };
}

module.exports = { atStop, detailOf, closedToday, mergeSpot, closeOf, unitsK, calibrate, positionPnl, floatingOf, PRICE };
