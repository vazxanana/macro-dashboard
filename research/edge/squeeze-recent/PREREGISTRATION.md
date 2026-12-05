# Quiet candle, then the break: volatility contraction and expansion on gold and the Nasdaq 100, 2024 onwards — pre-registration

Written and committed alone before any trade of this study was computed (5 Dec 2026). Owner, 5 Dec 2026: "focus only on nasdaq and
gold", earlier "Focus only 2024 onwards". Research only: nothing live reads this folder; no rule, job, page or account changes.

## Why this, and what was tested before
Volatility clusters, and a quiet stretch is often followed by a wider one (Crabel's narrow-range days; the Bollinger squeeze). Earlier
studies here tested close relatives on long windows and all failed: `nr7-breakout` (D1 NR7, gold and two US indices pooled with three
currency pairs, decisive 2016-2026), `gold-inside-day` and `gold-h4-inside-bar` (gold, out of sample 2017-2026), `gold-hikkake`,
`gold-squeeze` (gold H4 / D1 Bollinger-Keltner release, 2021 on), `compression-breakout` (M15 / H1 tight boxes, before costs),
`nas-vol-breakout-early` (2010-2015). None chose a rule on 2024-2025 and none tested the NR4 day, the H4 NR7 candle or an H1
Bollinger squeeze on the Nasdaq 100 on its own. So the cells below are the variants NOT tested before (NR4 instead of NR7 / inside
day; NR7 on H4 instead of an H4 inside bar; the squeeze on H1 instead of H4 / D1), chosen and judged inside the owner's window.
Doubt written down first: the earlier relatives all failed, and gold rose strongly through 2024-2026 and the Nasdaq mostly rose, so a
two-sided break rule can look good on its buys alone; buys and sells are judged apart.

## Data
- Gold: OANDA mid XAU/USD M5 candles, the research cache `xau/5m-2019.json.gz` to `5m-2026.json.gz` plus the extra copy
  `oh/xau-5m-2025-2026.json.gz` (it wins a shared time; candles to 2026-12-04).
- Nasdaq 100: OANDA mid NAS100 CFD M5 candles, `nas100/5m-2019.json.gz` to `5m-2026.json.gz` (to 2026-11-23).
- Cleaned with `gold-robust-search/search.mjs` `clean` (no candle Friday 22:00 to Sunday 21:00 UTC, its bad-tick windows).
- Trading day: 22:00 UTC to 22:00 UTC, Sunday evening folded into Monday; a day counts only with at least 150 M5 candles (a short
  holiday day is neither a signal day nor an order day, and breaks the NR count's run of days: the comparison uses the counted days
  before it). H4 candles on fixed UTC boundaries 22 / 02 / 06 / 10 / 14 / 18, counted with at least 24 M5 candles; H1 candles on the
  hour, counted with at least 6 M5 candles. Candles are built from the M5 candles; the path of every order and trade is walked on M5.

## The three quiet-candle triggers
- **D1 NR4**: a counted day whose high-low range is strictly smaller than each of the 3 counted days before it. Box = that day's
  high and low. Orders live for the whole next counted day.
- **H4 NR7**: an H4 candle whose range is strictly smaller than each of the 6 counted H4 candles before it. Box = its high and low.
  Orders live 8 hours from its end.
- **H1 squeeze**: Bollinger width on H1 closes (4 x the standard deviation of the last 20 closes / their average) at or below its
  lowest of the 119 H1 candles before it (the lowest of 120). Box = the high and low of the last 6 H1 candles, the signal candle
  included. Orders live 6 hours from its end.

## Orders, stop, exits (every trade has a stop from its fill)
- A buy stop at the box high and a sell stop at the box low, one cancels the other. Fill at the level, or at the M5 candle's open
  when it opens beyond the level. If one M5 candle touches both levels while both orders live: a loss of 1R on the side whose level
  is nearer that candle's open.
- Stop = the box's other side; risk = |fill − stop|. Target = fill ± rr x risk, rr = 1 or 2 (the two exits). The fill candle can hit
  the stop (a loss) but not the target; from the next candle on, stop and target both in one candle = the stop. A stop or target
  passed by an opening gap fills at that candle's open.
- Time exit, else: D1 NR4 at the last M5 close of the counted day after the order day; H4 NR7 at the last M5 close before fill + 24
  hours; H1 squeeze at the last M5 close before fill + 12 hours.
- One order or position per cell per market at a time: a signal while the cell's orders live or its trade is open is skipped.
  A trade not closed by the last candle is dropped. No trade whose round-trip cost is over 0.25R.

## Cells: 3 triggers x 2 exits (1R, 2R) x 2 markets = 12

## Costs (in R, after which every figure is net)
- Gold: $0.30 a round trip; a buy pays `council/fills.mjs` FIN.xau.long x the fill price for each rollover held (`nights`, 22:00 UTC,
  Wednesday triple). NAS100: 2.7e-5 x the fill price a round trip; a buy pays 0.62 a rollover. Sells pay no financing.
- Twice the cost: both the round trip and the financing doubled, on the same trades.

## Periods
Discovery D = 2024-01-01 to 2025-06-30 (choose here). Confirmation C = 2025-07-01 to the end of each market's candles (judge here;
never used to choose). Also reported, not judged: 2020-01-01 to 2023-12-31 (rule 4). A trade belongs to the period of its fill.
Month t: the mean of calendar-month sums of net R over every month of the period (an empty month = 0) / its standard error.

## Selection on D (per market, at most one cell)
A cell passes D with n >= 50, mean net R > 0 and month t >= 2.0. The chosen cell of a market is its passing cell with the highest
month t; a market with no passing cell stops there. Placebo: each cell's side-flipped twin (at the box high a SELL with the same risk
distance, stop above and target below; at the low a BUY), counted against the same D bar and reported.

## Tests on C (each chosen cell; Holm over the chosen cells, at most 2)
- T1: mean net R > 0 and month t's one-sided p (t distribution, months − 1 degrees of freedom), Holm-adjusted, < 0.05.
- T2: at twice the cost, mean net R > 0.
- T3: buys and sells apart: neither side with n >= 20 below −0.10R a trade.
- T4: better than its side-flipped twin on C (higher mean net R).
**A chosen cell PASSES with T1-T4; the study PASSES if one does** (a candidate for a forward paper record, put to the owner; not an
edge, nothing live changes). Reported but not judged: every cell on D, C and 2020-2023 with buys and sells apart, win rate, the
twin; and each chosen cell with a daily-trend filter (buys only while the previous day's close is above the average of the last 50
daily closes, sells only below). No variant is tried on these years after the run.
