// Market candles from OANDA (broker-grade spot gold, forex and index CFDs), proxied so the API token stays on Vercel.
// The page asks /md/bars?sym=xau&tf=5m&n=500, or &from=<unix>&to=<unix> for a past window (trade review).
// Environment: OANDA_TOKEN (personal access token), OANDA_ENV "practice" (default, demo account) or "live".
// Without a token it answers 503 and the page falls back to its exchange feeds.
const { SYM } = require('./_oanda'), FUT = require('./_chart-futures');
// tf: page keys plus OANDA's own names for the daily and weekly granularity (D / W), used by research scripts
// 15s / 30s (18 Nov 2026): ChronosTrade's seconds charts (OANDA S15 / S30); 2m / 10m / 30m / 2h (10 Nov 2026): ChronosTrade's extra timeframes; OANDA only (the Kraken comparison below has no such candles)
const TF = Object.assign(Object.create(null), { '5s': ['S5', 5, 2], '10s': ['S10', 10, 2], '15s': ['S15', 15, 2], '30s': ['S30', 30, 2], '1m': ['M1', 60, 2], '5m': ['M5', 300, 5], '15m': ['M15', 900, 10], '1h': ['H1', 3600, 20], '4h': ['H4', 14400, 30], '2m': ['M2', 120, 3], '10m': ['M10', 600, 8], '30m': ['M30', 1800, 15], '2h': ['H2', 7200, 25], '3h': ['H3', 10800, 30], '6h': ['H6', 21600, 40], '8h': ['H8', 28800, 45], '12h': ['H12', 43200, 50], '1d': ['D', 86400, 60], D: ['D', 86400, 60], '1w': ['W', 604800, 60], W: ['W', 604800, 60], '1M': ['M', 2678400, 60] });   // 19 Nov 2026: any timeframe on the Desk's charts (a year is built from months there)
const G = require('./_guard');
// 10 Dec 2026 (security pass): this endpoint is public (guests chart gold), and every distinct from / n value is a new upstream
// candle request, so a script could burn the broker's request budget for everyone. A generous per-IP ceiling (a busy page asks for a
// few dozen a minute); in memory per instance, a second layer under the firewall's own limit.
const PER_MIN = 600;
// price = first x second, candle by candle on the times both have (16 Dec 2026): open and close multiply, high and low are the products' extremes kept outside the body
function synth(A, B) {
  const m = new Map(B.map((b) => [b.time, b])), out = [];
  for (const a of A) { const b = m.get(a.time); if (!b) continue; const o = a.open * b.open, c = a.close * b.close; out.push({ time: a.time, open: o, high: Math.max(o, c, a.high * b.high), low: Math.min(o, c, a.low * b.low), close: c, volume: a.volume, ...(a.live || b.live ? { live: true } : {}) }); }
  return out;
}
module.exports = async (req, res) => {
  const q = req.query || {};
  { const slow = G.hit('bars', G.ipOf(req), PER_MIN, 60e3); if (slow) { res.setHeader('Retry-After', String(slow)); res.setHeader('Cache-Control', 'no-store'); return res.status(429).json({ error: 'too many requests' }); } }
  if (FUT.instOf(String(q.sym || ''))) return FUT(q, res, TF[q.tf]?.[1]);
  // src=kraken (7 Nov): the exact candles the council trader reads (Kraken OHLC; gold = PAXG), to compare with OANDA
  if (q.src === 'kraken') {
    const KP = Object.assign(Object.create(null), { xau: 'PAXGUSD', btc: 'XBTUSD', eth: 'ETHUSD', sol: 'SOLUSD', xrp: 'XRPUSD', eurusd: 'EURUSD', gbpusd: 'GBPUSD', audusd: 'AUDUSD', usdcad: 'USDCAD', usdchf: 'USDCHF' }), KI = Object.assign(Object.create(null), { '1m': 1, '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 1440, '1w': 10080 });
    const pair = KP[String(q.sym || '')], iv = KI[String(q.tf || '')]; if (!pair || !iv) return res.status(400).json({ error: 'unknown sym or tf for kraken' });
    try { const r = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=${iv}`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) { res.setHeader('Cache-Control', 's-maxage=5'); return res.status(502).json({ error: `Kraken ${r.status}` }); }
      const j = await r.json();
      if (j.error && j.error.length) { res.setHeader('Cache-Control', 's-maxage=5'); return res.status(502).json({ error: j.error[0] }); }
      const key = Object.keys(j.result).find((k) => k !== 'last'), bars = j.result[key].map((k) => ({ time: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[6] }));
      res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${Math.min(60, iv)}`); res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).json({ src: 'Kraken', inst: pair, tf: q.tf, bars });
    } catch (e) { res.setHeader('Cache-Control', 's-maxage=5'); return res.status(502).json({ error: String(e.message || e) }); }
  }
  const inst = SYM[String(q.sym || '')], legs = inst && inst.includes('*') ? inst.split('*') : null, tf = TF[String(q.tf || '')];
  if (!inst || !tf) return res.status(400).json({ error: 'unknown sym or tf' });
  const tok = process.env.OANDA_TOKEN; if (!tok) { res.setHeader('Cache-Control', 's-maxage=60'); return res.status(503).json({ error: 'OANDA_TOKEN not set' }); }
  const host = process.env.OANDA_ENV === 'live' ? 'api-fxtrade.oanda.com' : 'api-fxpractice.oanda.com', now = Math.floor(Date.now() / 1000);
  const p = new URLSearchParams({ granularity: tf[0], price: 'M', dailyAlignment: '0', alignmentTimezone: 'Etc/UTC', weeklyAlignment: 'Monday' });
  let hist = false;
  if (q.from) {
    const from = Math.floor(+q.from), to = Math.min(now, Math.ceil(+q.to || now));
    if (!(from > 0) || !(to > from)) return res.status(400).json({ error: 'bad range' });
    const fromC = Math.max(from, to - 4999 * tf[1]);   // OANDA's 5000-candle cap: keep the end of the window
    p.set('from', String(fromC)); p.set('to', String(to)); hist = to < now - 2 * tf[1];
  } else p.set('count', String(Math.max(1, Math.min(5000, Math.floor(+q.n) || 500))));
  try {
    // one leg's candles; a synthetic market (gold in yuan) asks for two and multiplies them
    const leg = async (name) => {
      const r = await fetch(`https://${host}/v3/instruments/${name}/candles?${p}`, { headers: { Authorization: `Bearer ${tok}`, 'Accept-Datetime-Format': 'UNIX' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) { const e = new Error(`OANDA ${r.status}: ${(await r.text()).slice(0, 160)}`); e.status = 502; throw e; }
      const j = await r.json();
      return (j.candles || []).filter((c) => c.mid).map((c) => ({ time: Math.floor(+c.time), open: +c.mid.o, high: +c.mid.h, low: +c.mid.l, close: +c.mid.c, volume: c.volume, ...(c.complete ? {} : { live: true }) }));
    };
    const bars = legs ? synth(...(await Promise.all(legs.map(leg)))) : await leg(inst);
    res.setHeader('Cache-Control', hist ? 'public, max-age=300, s-maxage=86400' : `public, max-age=0, s-maxage=${tf[2]}, stale-while-revalidate=${tf[2] * 3}`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).json({ src: 'OANDA', inst, tf: q.tf, bars });
  } catch (e) { res.setHeader('Cache-Control', 's-maxage=5'); return res.status(502).json({ error: String(e.message || e) }); }
};
module.exports.synth = synth;
