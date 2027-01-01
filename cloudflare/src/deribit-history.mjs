// https://docs.deribit.com/api-reference/market-data/public-get_last_trades_by_instrument
// Inverse perpetual trade amounts are USD. This is a snapshot of at most
// 1,000 trades, not a complete liquidation history for a fixed time interval.
const endpoint = 'https://www.deribit.com/api/v2/public/get_last_trades_by_instrument';

export async function deribitHistory(market, now, fetcher = fetch) {
  if (market !== 'btc' && market !== 'eth') throw new Error('Unsupported Deribit market');
  if (!Number.isSafeInteger(now) || now <= 0) throw new Error('Invalid snapshot time');
  const instrument = market === 'btc' ? 'BTC-PERPETUAL' : 'ETH-PERPETUAL';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetcher(endpoint + '?instrument_name=' + instrument + '&count=1000&sorting=desc',
      { redirect: 'manual', signal: controller.signal });
    if (!response.ok || response.redirected) throw new Error('Deribit history unavailable');
    const body = await response.json();
    const rows = body?.result?.trades;
    if (body?.error || !Array.isArray(rows) || !rows.length || rows.length > 1000)
      throw new Error('Invalid Deribit history');
    const seen = new Set(), peaks = new Map(), totals = { long: 0, short: 0 };
    let from = Infinity, to = 0, count = 0;
    function record(side, price, value, at) {
      totals[side] += value;
      const prior = peaks.get(side);
      if (!prior || value > prior.value || (value === prior.value && at > prior.at))
        peaks.set(side, { side, price, value, at });
    }
    for (const row of rows) {
      if (row?.instrument_name !== instrument || !Number.isSafeInteger(row.timestamp) || row.timestamp <= 0 ||
          typeof row.trade_id !== 'string' || !row.trade_id.trim() || seen.has(row.trade_id) ||
          !Number.isFinite(row.price) || row.price <= 0 || !Number.isFinite(row.amount) || row.amount <= 0 ||
          !['buy', 'sell'].includes(row.direction) ||
          (row.liquidation !== undefined && !['M', 'T', 'MT'].includes(row.liquidation)))
        throw new Error('Invalid Deribit trade');
      seen.add(row.trade_id);
      // New matches may occur while the request is in flight. Keep the
      // caller's original cutoff, including for ordinary trades at the edges.
      const { timestamp: at, price, amount: value, direction, liquidation } = row;
      if (at > now) continue;
      from = Math.min(from, at);
      to = Math.max(to, at);
      if (!liquidation) continue;
      count++;
      // direction describes the taker. A forced sale closes a long and a
      // forced buy closes a short. MT is ONE match but liquidates both sides,
      // so each side receives its notional once. Their sum is not trade volume.
      if (liquidation.includes('T')) record(direction === 'sell' ? 'long' : 'short', price, value, at);
      if (liquidation.includes('M')) record(direction === 'sell' ? 'short' : 'long', price, value, at);
    }
    const { long, short } = totals;
    if (!to || !Number.isFinite(long) || !Number.isFinite(short)) throw new Error('No usable Deribit snapshot');
    return { venue: 'Deribit', unit: 'USD', from, to, partial: true, long, short, count, peaks: [...peaks.values()] };
  } finally {
    clearTimeout(timer);
  }
}
