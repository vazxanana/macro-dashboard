# Obsidian's Nasdaq book: do the Nasdaq time and volatility findings work as filters or sizing? (12 Dec 2026)
Plan: PREREGISTRATION3.md (written before any trade was tested). Code: obs.mjs (rebuilds the book with the repo's own engine, no lever = the repo study's numbers),
obs2.mjs (levers). Figures: obs-result.json. Book: 5,534 trades, 2020 -> 11 Dec 2026, live hour filters on, cost 2.7e-5 of price a round trip plus long financing.
The book rebuilt exactly as research/edge/nas100-systems-drawdown (before: 3,182 trades, -135.5R, max drawdown 204.6R; D: 1,222 trades, +35.3R, 115.4R;
C: 1,130 trades (1,085 on 5 Dec), +325.4R, 19.8R, month t 7.4).
Forecast: fitted on 2007-10..2019-12 (3,028 days), coefficients fixed, applied forward. Clean test window for the 3-year findings = 2020-2023 ("before").

## Verdict: FAIL. None of the nine levers passes; none improves net R a trade on both before and C.
| Lever | keeps | before: total R (R/trade, max DD) | C: total R (R/trade, max DD) | kept - skipped, pooled t / Holm |
|---|---|---|---|---|
| base | 100 % | -135.5 (-0.043, 204.6) | +325.4 (+0.288, 19.8) | |
| L1 skip wild days (forecast top third) | 64 % | -64.7 (-0.031, 152.2) | +213.0 (+0.297, 19.8) | 0.44 / 1.0 |
| L2 skip calm days | 61 % | -58.6 (-0.031, 119.6) | +233.3 (+0.315, 17.4) | 1.03 / 1.0 |
| L4 only entries 09:30-12:00 | 8 % | -25.0 (-0.099, 38.2) | +44.4 (+0.435, 11.6) | 0.10 / 1.0 |
| L5 skip outside the cash session | 17 % | -15.6 (-0.028, 30.8) | +46.7 (+0.235, 12.7) | -0.05 / 1.0 |
| L6 skip Thursday | 80 % | -171.6 (-0.068, 230.8) | +231.1 (+0.255, 21.6) | -1.85 / 0.51 |
| L7 skip after a top-fifth |move| day | 78 % | -132.7 (-0.054, 194.9) | +286.1 (+0.321, 15.7) | 0.11 / 1.0 |
| L8 skip CPI / payrolls / FOMC days | 88 % | -86.0 (-0.031, 171.3) | +289.5 (+0.293, 17.8) | 0.94 / 1.0 |
| L9 only trades against yesterday's direction | 36 % | -18.0 (-0.017, 92.5) | +112.2 (+0.244, 18.2) | 0.45 / 1.0 |
| L3 size by forecast (equal average risk) | 100 % | -139.4 (DD 212.6) | +322.7 (DD 26.0) | paired monthly t -0.10 before, +0.69 D, -0.13 C |
Drawdowns fall when trades are skipped, but the skipped trades earned about the same as the kept ones: skipped wild-day trades -0.066R before and +0.272R in C; skipped Thursday trades +0.055R and +0.419R (skipping Thursday hurt);
skipped release-day trades -0.123R and +0.253R (the sign flips). The R-based stops (ATR) already equalise risk, so sizing by the forecast adds nothing (L3).
