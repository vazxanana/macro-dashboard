# Twelve strategies and 22 equations from two short videos (written 22 Dec 2026, before any run)

**Why.** The owner sent two videos ("Learn this strategies and test it"). The first shows twelve strategies, one entry rule each, on simulated
data. The second shows 22 formulas. The videos give NO stop, exit, market or timeframe. Those below are ours: the textbook choice for each rule,
fixed here, run once, nothing tuned after.

**Data.** The desk's OANDA mid candles. Daily and 4 hours: gold, silver, EUR/USD, GBP/USD, USD/JPY, AUD/USD, USD/CAD, Nasdaq 100, S&P 500, Dow.
Daily from 2010 (used before 2020 only for warm-up and for training rule 12). Trades from 1 Jan 2020 to the run date.
Daily candles are UTC days; the feed's two-hour Sunday candle is folded into Monday (decided before the run).
**Signals** at a candle's close, entry at the next open. Stop first when a candle holds both stop and target; a gap fills at the open. One trade a
market at a time. ATR = 14 candles. Only the buys drawn in the video count for the verdict; the mirrored sells are reported beside them.

| # | Rule in the video | What we add |
|---|---|---|
| 1 | EMA20 > EMA50 | entry on the cross; out on the cross back; stop 3 ATR |
| 2 | close above the highest high of the last 20 | out on a close under the lowest low of the last 10; stop 2 ATR |
| 3 | close under the 20 average minus 2 deviations | out on a close at or above the average, or after 20 candles; stop 2 ATR |
| 4 | RSI 2 under 10 and close above SMA 200 | out on a close above SMA 5, or after 10 candles; stop 2 ATR |
| 5 | close above the high of the first 30 minutes | 15-minute candles; Nasdaq and S&P 500 from 09:30 New York (out 16:00), gold from 08:00 London (out 16:30 London); first break of the day; stop at the range's other side |
| 6 | low under a swing low, close back above it | swing = lowest of 5 candles a side, the latest confirmed one, at most 60 candles old; stop 0.1 ATR under the sweep's low; target 2R, or out after 20 candles |
| 7 | spread more than 2 deviations from its mean | daily log ratio, 60 days; gold / silver, Nasdaq / S&P 500, EUR/USD / GBP/USD, AUD/USD / NZD/USD; both sides (sell the rich leg, buy the cheap one, equal money); out inside 0.5 deviations or after 40 days; stop 2 more deviations away |
| 8 | hold the top 3 by 12-month return | the ten markets, monthly, equal money; stop 5 daily ATR for the month; judged on its monthly return OVER holding all ten |
| 9 | ladder of buys and sells at equal steps | 4 hours; step = half a daily ATR; five buys under and five sells over the start, each closed one step back; the grid is closed one step beyond its last order (its stop) or after 60 candles, then starts again |
| 10 | quote both sides | not testable: it needs the order book and our place in the queue, and a CFD client pays the spread instead of earning it |
| 11 | EUR/USD x USD/JPY differs from EUR/JPY | 1-minute closes, four days a quarter from 2020: how often the gap is larger than half a round trip on each of the three legs, and how much of it is left one minute later |
| 12 | P(up) > 0.6 | logistic regression, daily, all ten markets: returns over 1, 5 and 20 days (in ATR), RSI 14, distance to EMA 20 and SMA 200 (in ATR), ATR over its 100-day average; retrained each January on all earlier years only; buy over 0.6, held one day, stop 2 ATR |

Rules 1, 2, 3, 4 and 6 are run on daily AND 4-hour candles.
**Costs.** The desk's `COSTS` round trip (Dow 2 points, assumed), plus financing a night held: gold buys 0.0148 %, all else 0.008 % (assumed).

**Judged on.** In sample 2020-2023, out of sample 2024 to now; average R after costs and t over months. That is fourteen tests with a verdict (five rules
twice, plus 5, 7, 9 and 12; 8 on its excess return is the fifteenth), so luck alone gives a t of 2 somewhere.
- **Holds**: positive in both parts, out-of-sample t of 3 or more (about 5 % luck over fifteen tests), and better than 95 % of random entries.
- **Lead**: the same with a t of 2 to 3. Needs new data before anything else.
- **No edge** otherwise.
**Random entries** (rules 1-4, 6): 200 runs with the same number of entries a market and part, the same exits and stop, at random candles. A buy rule in a
rising market must beat buying at random there.

**The equations.** Most are definitions with nothing to test. Three make a claim that can be checked on our daily candles from 2020:
VaR ("95 % = 1.65 sigma": how often a day's loss is larger, sigma of the last 60 days; the same for 99 % = 2.33); GARCH ("big shocks bring more
shocks": is the next day's move larger after a day of more than 2 sigma, and does a GARCH(1,1) with fixed weights .05/.90 forecast the next day's squared move better than
the 60-day average); Kelly (what it would bet on each rule above, in and out of sample).

**What follows.** Nothing changes on any live or demo system. A lead becomes a proposal for the owner at most.
