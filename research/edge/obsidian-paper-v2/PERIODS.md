# Obsidian V2 indicator periods • 20 December 2026

Exploratory historical replay, unchanged live rules. Start every year with December warm-up. Verify 2021–18 December 2026 against the single-position control and 06 UTC exclusion. Also evaluate earlier 2018–20 data where available. Prior research has seen historical data. No independent holdout claim.

Calculate on completed M5 candles at signal close, before limit fills. All gates act on the underlying V2 opportunities before directional admission. Rebuild the combined one-slot book for each test. Keep base costs and double costs on identical admissions. Test one market at a time with the other unchanged, with and without excluding gold fills from 06:00 through 06:59 UTC after directional admission. Retain all other V2 gates. Missing values pass through and disqualify the variant from selection.

* EMA trend pairs 5/20, 9/21, 12/26, 20/50, 34/89, 50/100, 50/200. Replace Nasdaq EMA inside the existing VIX-or-EMA rule. Require trend alignment for gold.
* Standard deviation of closes over 10, 20, 30, 50, 100 bars. Reject signed z at or above 1.5, 2, 2.5 or 3. Replace gold's 20-bar 2σ gate. Add to Nasdaq.
* VWAP of typical price with feed volume, UTC day or 12, 24, 48, 96 bars. Test alignment and countertrend.
* Stochastic 5, 9, 14, 21 or 34 bars, K smoothed 3, D smoothed 3. Test directional K versus D and separately avoid chasing above 80 or 90 for buys or below 20 or 10 for sells.
* VIX prior daily close vs 63, 126 or 252 preceding observations at 60th, 75th or 90th percentile. Replace Nasdaq VIX condition. Independently test high and low regimes on gold.
* RSI with Wilder smoothing over 7, 14 and 28 bars. Avoid chasing at 70/30 and 80/20. ATR relative to initial risk, 7, 14 and 28 bars, minimum risk 1, 1.5 and 2 ATR. Test risk at the simulated fill using previously closed ATR only.

For each market independently rank the unmodified-hour variants on 2021–24 by doubled-cost net minus realized ordinary drawdown, retaining at least half the control trades and no worse ordinary drawdown. Include the baseline. Lock the two choices together, report 2018–20 and 2025–26, and repeat selection annually with two preceding years only for 2021–26. Also report full-period leaders descriptively. A robust candidate must beat the corresponding control on net and doubled costs, have positive doubled-cost net, no higher realized drawdown and at least half the closed trades in each of 2018–20, 2021–22, 2023–24 and 2025–26. Do not promote a retrospective winner.

## Coverage sensitivity before results

The initial clock assertion stopped the run for signals without a matching M5 close in gold 2021 and Nasdaq 2023. Keep the primary pass-through convention and original disqualification rule. Add a secondary matched sample. Drop any opportunity missing any required indicator before directional replay for every setting and both controls. No future prices or interpolation. Report excluded counts, compare finalists on both samples, and treat matched-sample results as exploratory only.
