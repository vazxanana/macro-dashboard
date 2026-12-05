# What makes a breakout hold on gold — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Yes, a close beyond and holding is breakout",
"keep going, find more studies"; his open question: how many closes, on which timeframe, make "holding". Source of the reading:
the gold-structure-marking notes, section 4b (a wick beyond that comes back = sweep; candles that close beyond and hold =
breakout, trade with it, never fade it).

## Data, levels, costs (both studies of 5 Dec 2026, `gold-breakout-hold` and `gold-sweep-h1-zone`)
- Cleaned OANDA mid M5 gold (`gold-robust-search` `load()`, its cleaning, the extra file to 2026-12-04). M15 and H1 candles are
  built from M5 on UTC boundaries.
- **Chart day** = the owner's platform day (UTC+2): 22:00 UTC to 22:00 UTC. **PDH / PDL** = the previous chart day's high / low.
  **Asia high / low** = the high / low of 00:00-04:59 UTC (02-07 chart time); live from 05:00 UTC. Events only from the chart
  day's start (Asia levels from 05:00) to 20:00 UTC. **A** = the 14-day ATR of chart-day candles, to the previous day.
- A trade enters at the open of the next M5 candle after its signal; stop and target on M5 highs / lows (both in one candle =
  the stop; an open through the stop exits at the open); otherwise out at the close 8 hours after the entry. One trade at a time
  per cell. $0.30 a trade, no trade whose $0.30 is over 0.5R, a buy's financing 0.000148 x price a night (`council/fills.mjs`
  `nights`). Every trade has a stop.
- **Periods**: E = 2010-01-01 to 2019-12-31 (never read for these questions), D = 2020-07-01 to 2023-12-31, C = 2024-01-01 to
  2026-12-04. Doubt written first: on 5 Dec 2026 a descriptive look (before costs, not a test) at sweeps and breakouts on
  2020-07 to 2026 found breakouts follow through beyond a fair coin and sweeps into a fresh H1 zone reverse more. D and C were
  therefore seen in outline; E is the clean test and every verdict needs it.
- Statistic: calendar-month t (every month of the period, empty = 0). The side-flipped twin of every cell is reported (placebo).

## Events and the four confirmations
Per chart day and level (PDH, PDL, Asia high, Asia low): the first M15 candle that CLOSES beyond the level (above a high, below a
low) in the event window. From it, four ways to call the breakout "holding" (cells):
- **C1**: that first close. Signal = its close.
- **C2**: the next M15 candle also closes beyond. Signal = that close; else no trade.
- **CH**: the H1 candle holding the first close closes beyond. Signal = that H1 close; else no trade.
- **RT** (retest that holds): within the next 8 M15 candles, with no M15 close back inside the level, an M15 candle trades back
  to within 0.05 A of the level and closes beyond it. Signal = that candle's close; a close back inside first ends the event.
Trade with the break: stop on the other side of the level, 0.25 A past it; target 2R; out after 8 hours.

## Tests
The cell with the highest net R a trade on D is the chosen cell (one choice among four).
- **T1**: the chosen cell on E: net R > 0 and month t >= 2.
- **T2**: the chosen cell on C: net R > 0 and month t >= 2.
- **T3** (only if the chosen cell is not C1): its share of trades reaching +1R before the stop is higher than C1's on E and on C
  (two-proportion z >= 1.65 each).
**PASS = T1, T2 (and T3 when it applies).** Reported for every cell and period: n, net R, win, month t, share reaching +1R
first, buys and sells, the fade twin. A PASS is a candidate for a forward paper record put to the owner (rule 3), nothing more.
