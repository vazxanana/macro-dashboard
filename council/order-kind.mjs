// Which bot sent an order, when several share one demo account (22 Dec 2026, owner: the breakouts, "and V3 and Original together").
// No order carries a mark (4 Dec 2026), but the broker keeps each order's own type, and the three bots use three different ones:
// V3 a market order with a price limit, the Original a plain market order, the breakouts a resting stop order.
// 'range' | 'market' | 'stop' | 'limit' | null (the broker did not say).
const NAMES = { MARKET: 1, LIMIT: 2, STOP: 3, MARKET_RANGE: 5, STOP_LIMIT: 6 };
export function kindOf(o) {
  if (!o) return null;
  const t = NAMES[o.orderType] || Number(o.orderType);
  if (t === 5 || (t === 1 && (Number(o.slippageInPoints) > 0 || Number(o.baseSlippagePrice) > 0))) return 'range';
  return t === 1 ? 'market' : t === 3 || t === 6 ? 'stop' : t === 2 ? 'limit' : null;
}
// position id -> the kind of the order that opened it
export function openersOf(orders) {
  const m = new Map();
  for (const o of orders || []) { if (!o || o.positionId == null || o.closingOrder === true) continue; const k = kindOf(o); if (k) m.set(String(o.positionId), k); }
  return m;
}
// one net position a market: two bots on it would share one stop, so they never do
export const isNetted = (trader) => !!trader && (trader.accountType === 1 || trader.accountType === '1' || trader.accountType === 'NETTED');
