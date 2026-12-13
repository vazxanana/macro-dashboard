# Obsidian's Nasdaq book: do the part 1-2 findings work as filters or sizing? (written 12 Dec 2026, before any trade was tested)

Book: the live Obsidian Nasdaq rules as `research/edge/nas100-systems-drawdown/study.mjs` builds them (the engine's entries, the live hour filters,
cost 2.7e-5 of price a round trip plus long financing), M5 candles through the site's candle service, 2020 -> 2026-12. Paper research only.
Entries are never changed: each lever only skips trades or scales their size. Periods as in that study: before = 2020-2023, D = 2024-01..2025-06, C = 2025-07 onwards.
Contamination rule: the Nasdaq findings behind levers L2-L7 came from 2023-12 to 2026-12 data, so their clean test is "before" (2020-2023);
the volatility forecast is fitted on 2007-10..2019-12 only and applied forward with fixed coefficients.

Levers (each fixed here, no tuning):
  L1 skip trades on days the volatility forecast puts in the top third of the last 250 forecasts ("wild day")
  L2 skip trades on days in the bottom third ("calm day")
  L3 size by forecast: weight = clip(1 / (forecast / its trailing-250-day median), 0.5, 1.5), rescaled to mean 1 inside each period (equal average risk)
  L4 skip trades entered outside 09:30-12:00 New York
  L5 skip trades entered 16:00-09:30 New York (outside the cash session)
  L6 skip trades with the weekday of the Thursday finding (Thursday)
  L7 skip trades on a day after a prior cash day of |return| in the top fifth of the last 250 (volatility clustering)
  L8 skip US CPI / payrolls / FOMC days (the repository's release list; the earlier study found this the only lever that held, weakly)
  L9 keep only trades whose side is against the prior cash day's direction (the reversal tilt)
Measures per period: n, total net R, net R a trade, month-sum t, max drawdown (R), and the paired monthly t of the lever against the base book.
PASS for a lever: better net R a trade AND not-worse max drawdown on BOTH before and C, with a Holm-adjusted p < 0.10 over the 9 on the pooled kept-minus-skipped
trade difference (Welch), and positive at twice the cost. L3 (sizing) passes on higher return / max drawdown in both windows with paired month t >= 1.65.
