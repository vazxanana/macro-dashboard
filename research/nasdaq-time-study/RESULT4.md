# Obsidian's Nasdaq book, part 4: where its record comes from, what risk it can carry, and the one repeatable tweak (12 Dec 2026)
Code: dec.mjs (decomposition), risk.mjs (risk and market regime), hour9.mjs / hour9b.mjs (the 09:00 UTC hour), scan.mjs (every rule x hour / weekday / side). Book as in RESULT3.md (5,534 trades).

## Record by year (net R): 2020 -40 | 2021 -61 | 2022 -9 | 2023 -25 | 2024 -73 | 2025 +176 | 2026 +258
Every rule lost in 2020-2024 and gained in 2025-26. The repo's own notes say the live set was "a pick among 16.7 million combinations on one in-sample year"
and L9 "chosen on the year they are shown on: never an edge": 2025-26 is the selection window, so it is not out of sample.
The market's behaviour does not explain the swing: rank correlation of the book's monthly R with the month's realised volatility 0.07, with the 30m/5m variance ratio 0.16 (t 1.5), with 30-minute autocorrelation -0.01 (83 months).
Trades held under 2 hours lose (-0.30 / -0.24 / -0.16R in the three periods), those held 2-24 hours win: a result of how stops and targets work, known only after the trade, not a filter.

## Risk a trade (block bootstrap of the book's daily R, 21-day blocks, 252 days, additive, 4,000 draws)
| Pool | risk a trade | median year | P(year ends below -20 %) | P(max DD >= 20 %) | >= 40 % | >= 60 % |
|---|---|---|---|---|---|---|
| all 2020-26 | 0.5 % | +16 % | 12 % | 74 % | 18 % | 3 % |
| all 2020-26 | 0.25 % | +8 % | 3 % | 18 % | 0 | 0 |
| all 2020-26 | 0.1 % | +3 % | 0 | 0 | 0 | 0 |
| before 2025 | 0.5 % | -24 % | 56 % | 95 % | 54 % | 18 % |
| before 2025 | 0.25 % | -12 % | 27 % | 55 % | 4 % | 0 |
| before 2025 | 0.1 % | -5 % | 0 | 0 | 0 | 0 |
| since 2025 | 0.5 % | +113 % | 0 | 0 | 0 | 0 |

## The one tweak that repeats: L8 entries in the 09:00-09:59 UTC hour
L8 at 09 UTC: 79 trades, -0.68R each (t -3.5 over all years). Found on 2020-22 (-0.76R, n 28, t -3.3), unseen 2023-26 (-0.63R, n 51, t -3.0); negative in each of the 7 years (-1.03, -0.34, -1.02, -1.05, -0.73, -0.62, -0.12).
All rules at 09 UTC: 132 trades, -0.42R, 2020-22 -0.42 (t -2.8), 2023-26 -0.42 (t -2.8). It is a summer-time effect fixed to UTC: 09 UTC in US summer time -0.62R (n 91), in winter +0.02R (n 41); the same 05:00 New York / 10:00 London hour in winter (10 UTC) +0.21R (n 36). Mechanism unknown.
Skipping L8 at 09 UTC removes 79 trades (1.4 %): total +225.1R -> +278.5R; 2020-23 -135.5 -> -106.9; 2024 -72.8 -> -59.0; 2025-26 +433.5 -> +444.5.
Walk-forward (skip hours with n >= 40 and t <= -2 in earlier years): +34.2R over 2022-2026; random hour choices of the same count match it in 8.4 % of draws.
Scan of 90 cells (rule x hour / weekday / side, >= 20 trades in both halves): 14 lost at t <= -2 on 2020-22; only 2 (this hour, counted twice) repeated on 2023-26, 12 reversed. Post-hoc, found in the same data as the book was chosen on: a forward-test candidate, not proof.
