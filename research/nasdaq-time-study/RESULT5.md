# Nasdaq books, part 5: drawdown step-down, the second book, the overnight break (12 Dec 2026)
Plan: PREREGISTRATION4.md (thresholds fixed before running). Code: objN.mjs (book N trades with the repo engine), compare.mjs, stepdown.mjs, nbuckets.mjs.
Books: O = Obsidian Nasdaq (f1, L8, L9, M1), N = NQ2's H1 leads l1 / l5. Additive % of starting equity, closed-trade drawdown at each entry.

## Two books, opposite eras (net R by year)
| year | O | N | O+N |
|---|---|---|---|
| 2020 | -40 | +83 | +43 | 
| 2021 | -61 | +113 | +52 |
| 2022 | -9 | +27 | +18 |
| 2023 | -25 | +126 | +101 |
| 2024 | -73 | +139 | +66 |
| 2025 | +176 | +46 | +221 |
| 2026 | +258 | +7 | +265 |
Monthly correlation -0.20 (Spearman, t -1.8, 84 months). Repo notes: N "earns only on trades held over the 21:00-22:59 UTC break, and fade by year", searched "on years the search had already read".
N trades that cross the 21:00 UTC break: +1.43R (2020-22), +1.36R (2023-24), +1.01R (2025-26), t 5.7-9.7; those that do not: -0.28, +0.11, -0.44R.

## Drawdown step-down (S1 0.5 -> 0.25 at 10 % DD -> 0.1 at 20 %; S2 15 / 30 %; S3 5 / 10 %)
Book O alone, actual sequence, return / max drawdown: fixed 0.5 %: before 2025 -104 % / 132 %; since 2025 +217 % / 10 %. S3: -21 % / 34 %; +119 % / 6 %. S1: -23 % / 41 %; +127 % / 6 %.
Bootstrap, pre-2025 pool, O alone: fixed 0.5 %: median -24 %, P(DD >= 20 %) 94 %, P(DD >= 40 %) 54 %; S3: median -10 %, 20 %, 0 %.
O + N each at half risk (same average exposure as O alone at 0.5 %): 2020-26 +192 % / 19 % (before 2025 +70 % / 19 %; since 2025 +121 % / 6 %), against O alone +113 % / 132 %. With S3 on the pair: bootstrap pre-2025 median +6 %, P(DD >= 20 %) 0 %.

## Book N and the 09:00 UTC hour; N's morning entries
N at 09 UTC: -0.52R (n 39: summer -0.60, winter -0.41) against +0.35R at other hours. O and N together at 09 UTC: 171 trades, about -0.44R.
N entries 04:00-10:59 UTC: -0.54R (2020-22, n 77), +0.34R (2023-24, n 53), -0.76R (2025-26, n 68). Skipping them: +541.8R -> +617.4R in total, by era +41.8, -18.1, +51.8: gains in 2 of 3 eras, not a clean repeat.
