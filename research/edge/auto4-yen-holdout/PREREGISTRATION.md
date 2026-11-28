# Pre-registration: auto4-yen-holdout (28 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and committed alone, **before any
candle of 2007-2020 is run through these rules**. Owner's request (28 Nov 2026): "Keep going" with the researcher's combinations.

## Why

After gold, the yen pairs hold most of the auto-4 local run's results: 383 distinct rules on USD/JPY (289) and EUR/JPY (94),
nearly all long (the engulf, engulf-retest, engulf-failure and CHoCH triggers, alone or paired). They were found on 2021-2023
and checked on 2024 on, years in which USD/JPY rose from about 103 to about 160. The gold family of the same run failed its
2007-2020 holdout the same day (`gold-h4-ef-holdout`), its positive members being long-only drift. Doubt written now: a long
rule on a pair that rose is expected to look good on those years.

## Data and rules

OANDA mid 5-minute candles of USD/JPY and EUR/JPY from the shared cache (`research/edge/_lib/edgekit.mjs` `load`), 2006 as
warm-up, the window 2007-01-01 to 2021-01-01, halves 2007-2013 and 2014-2020; the engine's own `build`, `setOf` and `simulate4`,
unchanged, at the engine's cost of each pair. The rules are the 383 genomes frozen in `family.json` with this file.

## Tests and verdict

**Two primary tests, Holm over two** (the market's best rule by its 2021-now month t, named in `family.json` before this run):
`usdjpy|4h|ef12|noctx|mkt|atr|long|none|1.5|3` and `eurjpy|30m|eg&choch2+|noctx|mkt|atr|long|none|1.5|1.5`. Each PASSES when,
after costs: at least 100 trades, mean > 0, month t >= 2 with a one-sided Holm p under 0.05, mean > 0 in both halves, and the
side-flipped rule has mean < 0.

**Family, per market (its own verdict line, not a pass)**: the share of rules with mean > 0 after costs on 2007-2020, the median
mean R and median month t; it "holds" when at least two thirds are positive and the median mean is above zero.

Reported beside, none of it a verdict: before costs, each year of the primaries, long-only against both-sides rules.

One run. No variant after the result. Deliverables: `run.mjs`, `RESULT.md`, `result.json`, `tests/auto4-yen-holdout.test.mjs`.
A PASS would only make a rule a candidate for broker pricing and a forward record, never an edge.
