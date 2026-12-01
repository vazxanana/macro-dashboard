# NAS100 leads L8 and L6 on a holdout, 2021-2024: FAIL

Pre-registered (PREREGISTRATION.md, committed alone first). The two frozen rules of `nas100-leads-exec` (selected on 2025 on only)
run by the engine's own `simulate4` on OANDA NAS100 M5 (+ M30 built from it), fills 2021-01-01 to 2024-12-31, after the measured
spread (2.7e-5 x price) and 0.62 points a night on buys. 324,496 M5 candles from 2020-06-01.

**Verdict: FAIL, 0 of 2.** Neither rule repeats on years its search never read.

| Rule | n | Before costs | After costs | Month t | Holm p | 2x costs | Won |
|---|---:|---:|---:|---:|---:|---:|---:|
| L8 | 1172 | -0.0353R | -0.0857R | -1.12 | 1 | -0.1361R | 17 % |
| L6 | 818 | +0.0171R | -0.0329R | -0.85 | 1 | -0.0828R | 41 % |

By year, after costs: L8 2021 -0.0726R (n 316), 2022 -0.0431R (283), 2023 -0.0742R (282), 2024 -0.1525R (291);
L6 2021 -0.0497R (177), 2022 -0.0516R (202), 2023 -0.0003R (231), 2024 -0.0366R (208).

Both rules lose in every holdout year; their 2025-on results were found among very many tries on those years. Closed on these
years: no variant is tested here. Nothing live changed (the Obsidian desk's paper readings of L8 / L6 stay paper; none is sent live).
