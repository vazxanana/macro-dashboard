# The Obsidian desk's rules on a holdout, 2021-2024 (pre-registration, 1 Dec 2026)

Written and committed before any candle of the test window was read for these rules.

## Question
Every rule on the Obsidian desk was chosen by the auto-researcher on candles from 2025-01-01 on (auto-6) and priced at the broker's
ticks on those same years. Do the SAME frozen rules make money after costs on 2021-01-01 to 2024-12-31, years their search never read?

Rules (frozen genomes imported from their studies, never copied): f1, f2 (`nas100-eg15-exec`), q1, q2, q3 (`nas100-auto6-exec`),
n2 (`nas100-1m-exec`), g1, g2 (`gold-auto6-exec`), g3 (`gold-eg-limit-exec`), j1, j2 (`usdjpy-auto6-exec`), c1, c2 (`usdcad-auto6-exec`).
Thirteen rules. (L8 / L6 already failed `nas100-leads-holdout` and are not tested again.)

## Data
OANDA mid candles 2020-06-01 (warm-up) to 2024-12-31 through the site's candle service, kept outside git: M5 for nas100, xau,
usdjpy, usdcad (M15, M30, H1 built from M5 with the engine's own `build`), and M1 for nas100 (n2). If the M1 history of 2021-2024
cannot be read, n2 is reported "not tested" and leaves the Holm family.

## Method (the method of `nas100-leads-holdout`)
The engine's own `simulate4` on each market's set; trades whose fill is in 2021-01-01 to 2024-12-31. Costs, a round trip:
- nas100: the demo's measured spread, 2.7e-5 x price (`D.costRel`), plus financing 0.62 points a night on buys.
- xau: $0.30 (the gold studies' `COST`), plus `council/fills.mjs` `FIN.xau.long` (0.000148 of price) a night on buys.
- usdjpy: 0.008 (the study's `COST`), plus an ASSUMED 0.5 pip (0.005) a night on either side.
- usdcad: 0.00007 (the study's `COST`), plus an ASSUMED 0.5 pip (0.00005) a night on either side.
Nights = every 22:00 UTC of a weekday between entry and exit, Friday three (the `nights` rule of `nas100-leads-exec/run.mjs`).
Financing is taken off in R of each trade's stop distance.

## Tests
Primary, per rule: mean R a trade after costs > 0 AND t of calendar-month sums >= 2 (one-sided p from the t), Holm over all rules
tested at 0.05. Reported, not judged: each year 2021-2024, before costs, at twice the costs, win rate.

## Reading
A rule that passes repeats on years its search never saw: still a candidate for a forward record, never an edge. A rule that fails
is closed on these years: no variant is tested on them. Nothing live changes from this study (the owner decides).
