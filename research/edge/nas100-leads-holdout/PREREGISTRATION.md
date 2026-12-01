# NAS100 leads L8 and L6 on a holdout, 2021-2024 (pre-registration, 1 Dec 2026)

Written and committed before any candle of the test window was read for these rules.

## Question
Two NAS100 rules of the auto-researcher, L8 and L6 (`research/edge/nas100-leads-exec/orders.mjs` `RULES`, imported, never copied),
were selected on candles from 2025-01-01 on only. Do the SAME frozen rules make money after costs on 2021-01-01 to 2024-12-31,
years their search never read?

- L8: M5 break of the last 2-a-side swing inside an M30 failed engulf zone (12 candles), both sides, stop 1 ATR(14), 6R, 48 candles.
- L6: M5 return to a failed engulf zone (48 candles), 01-09 UTC Mon-Wed, with the 200-candle trend, quiet ATR, stop 1.5 ATR, 1.5R, 96 candles.

## Data
OANDA NAS100 mid M5 candles from 2020-06-01 (warm-up) to 2024-12-31, read through the site's candle service
(`MD_BASE=https://aureumdesk.co.uk/md/`), kept outside git. M30 built from M5 with the engine's own `build` (as
`council/edge-desks-2.mjs` `obsidianLeads`).

## Method
The engine's own `simulate4` (`research/edge/auto-researcher/engine.mjs`) on that set, trades whose fill is in 2021-01-01 to
2024-12-31 (a trade still open at the end of the data closes at its time limit on the candles on file). Costs: the demo broker's
measured NAS100 spread, 2.7e-5 x price a round trip (`D.costRel`), plus financing 0.62 points a night on buys (every 22:00 UTC of a
weekday between entry and exit, Friday three; the `nights` rule of `nas100-leads-exec/run.mjs`), in R of each trade's stop distance.

## Tests
Primary, per rule: mean R a trade after costs > 0 AND t of calendar-month sums >= 2 (one-sided p from the t), Holm over the two
rules at 0.05. Reported, not judged: each year 2021-2024, the mean at twice the costs, before costs, win rate.

## Reading
A rule that passes repeats on years its search never saw: still a candidate for a forward record, never an edge. A rule that
fails is closed on these years: no variant is tested on them. Nothing live changes from this study.
