# A liquidity sweep into a fresh H1 zone, then the M5 CHoCH back, on gold — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "keep going, find more studies". Source of the
reading: the gold-structure-marking notes, section 4b (the decision sits at the H1 / H4 zone, above all the one left at a
liquidity sweep; a wick beyond that comes back = the reversal starts there) and section 5 (the entry is timed by an M5 CHoCH).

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

## The event
- **Sweep** of a level (PDH, PDL, Asia high, Asia low): the first M5 candle of the day to trade beyond it, when the M15 candle
  holding it closes back inside and the next 3 M15 candles do not close beyond either (known at the close of the 4th M15
  candle). X = the extreme beyond the level over those 4 M15 candles.
- **Fresh H1 zone** (for a high sweep, a sell zone; mirror for a low): an H1 bullish candle followed within 3 candles by an H1
  candle closing below its low; the zone is that candle, high to low; born (its engulf confirmed) at most 120 H1 candles before
  the first poke, no H1 candle has traded into it between its birth and the H1 candle of the first poke, and no M15 candle of the
  sweep closes above its top. The sweep went INTO it: X >= the zone's bottom.
- **Entry**: in the 2 hours after the 4th M15 candle, the first M5 close below the last M5 swing low of closes (a close lower than
  the two closes each side) confirmed after the first poke = the M5 CHoCH back. Entry at the next M5 open (mirror for a low).
  Stop = X + 0.05 A (beyond the sweep), target 2R, out after 8 hours.
- Cells: **Z** = with a fresh H1 zone, **N** = the same sweep and entry with no fresh H1 zone.

## Tests
- **T1**: Z on C: net R > 0 and month t >= 2.
- **T2**: Z on E: net R > 0 and month t >= 2.
- **T3**: Z better than N: Z minus N > 0 on E, D and C each, and the pooled Welch t (all three) >= 2.
**PASS = T1, T2 and T3.** Reported: n, net R, win, month t, buys and sells, by level type, and the side-flipped twins. A PASS is a
candidate for a forward paper record put to the owner (rule 3), nothing more.
