# Pre-registration: gold-h4-ef-holdout (28 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and committed alone, **before any
candle of 2007-2020 is run through these rules**. Owner's request (28 Nov 2026): "Keep going" with the researcher's combinations.

## Why

A local run of the auto-researcher's version `auto-4` (EG, EF and CHoCH entries across M15 to H4, on 2021-2023 search and 2024
on check) gave 776 results and 2 leads. One family recurs more than any other: **gold, H4, the first close through a standing
engulf zone's far side traded in the direction of the failure (`ef`)**, 56 distinct rules among the results, both leads among
them (`xau|4h|ef96|noctx|mkt|atr|both|none|3|3` and the same with no target). Every one of them was found on 2021 on only; the
search never loaded gold before 2020.

Doubts written down now: the 56 are variants of one idea chosen out of about 1.9 million tries, so on their own years they look
better than they are; gold rose over 2021-26 and part of the family is long only; earlier studies read gold 2007-19 with
related H4 engulf rules (`h4-zone-trail`: an H4 engulf zone limit with a trail, FAIL), though not this failure trigger.

## Data and rules

OANDA mid 5-minute gold candles from the shared cache (`research/edge/_lib/edgekit.mjs` `load`), 2006-01-01 to 2020-12-31,
grouped to M15 and then to H4 / D1 by the engine's own `build` and `setOf` (2006 is warm-up only). The rules are the 56
genomes frozen in `family.json` (written from the run's files before this test), run with the engine's own `simulate4`,
unchanged, at the engine's gold cost. Window: H4 candles from 2007-01-01 to 2021-01-01. Halves: 2007-2013, 2014-2020.

## Test and verdict

**Primary (one test): the lead rule** `xau|4h|ef96|noctx|mkt|atr|both|none|3|3` (EF of a zone up to 96 H4 candles old, either
side, ATR in the top 30 % of its last 500, market entry at the next H4 open, stop 3 x ATR(14), target 3R, out after 8 H4
candles). PASS when, after costs: at least 100 trades, mean > 0, t of calendar-month sums >= 2, mean > 0 in both halves, and
the same rule with the side flipped has mean < 0. FAIL otherwise.

**Family (reported, its own line in the verdict, not a second pass)**: of the 56 rules, how many have mean > 0 after costs
on 2007-2020, their median mean R and median month t. The family "holds" when at least two thirds are positive and the median
mean is above zero. A held family with a failed primary is said as such; it is not a pass.

Reported beside, none of it a verdict: before costs, each year of the lead, long against short, the trades count.

One run. No variant of the rules, windows or bars after the result. Deliverables: `run.mjs`, `RESULT.md`, `result.json`,
`tests/gold-h4-ef-holdout.test.mjs`. A PASS would only make the lead a candidate for pricing at the broker's quotes and a
forward record, never an edge.
