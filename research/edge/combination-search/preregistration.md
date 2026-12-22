# A wide search for combinations on gold and the Nasdaq, with two later checks (written 22 Dec 2026, before any result)

**Why.** V3's checks were picked on the years they were judged on, and it fails on earlier ones. This search picks on old years only.

**Grid**: 11,664 combinations. Market (gold, Nasdaq) x candle (M30, H1, H4) x signal x trend filter x session x volatility x stop x exit.
- Signals (9), both ways, on a closed candle: close beyond the last 20 or 55 candles; engulfing body; failed break of the last 20 (faded);
  RSI(2) under 10 / over 90 (faded); EMA 20/50 cross; candle over 2 ATR (followed / faded); pullback through EMA 20 with EMA 20 beyond EMA 50.
- Trend: any, with, or against the 200-candle average. Session of entry (UTC): any, 0-6, 7-12, 13-19. Volatility: any, ATR(14) above or
  below its 250-candle median.
- Stop 1.5 or 3 ATR. Exit: 2R, 4R, or no target; always out after 48 candles. Every trade has a stop.
- Entry at the next 5-minute open, one trade at a time per combination, walked on 5-minute candles, stop first when both are touched.

**Costs.** Spread and slippage scaled with price (gold 0.35 / 3,000, Nasdaq 2 / 20,000 of the entry) plus 5 % a year for holding a buy
and 1 % for a sell, by calendar time.

**Steps**
1. Pick, 2014-2019: at least 150 trades, t of 3 or more, buys and sells each above zero, 2014-16 and 2017-19 each above zero. Only the best
   t of each market x candle x signal goes on (at most 54).
2. First check, 2020-2022: mean above zero with t of 1.65 or more, buys and sells each above zero.
3. Last check, 2023-2026, read once: mean above zero and t of 2 or more. PASS also needs Holm at 5 % (one-sided) over the finalists.

**Luck control.** The whole search is repeated 20 times with the side of every signal drawn at random (seeded). The number that reaches
each step by luck is reported next to the real number.

**Already seen.** Many plain rules on these markets were studied in this repository on 2019 onwards, so 2020-2026 is not untouched by the
people choosing this grid. A pass is a candidate for a demo forward test, never a live rule. The owner decides.
