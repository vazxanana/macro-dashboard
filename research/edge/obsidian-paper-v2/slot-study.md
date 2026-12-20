# Obsidian V3 shared-slot checks

Keep the 16/70 paper challenger unchanged. The [pre-registered holdout](../obsidian-holdout/RESULT.md) changes the earlier USD/CAD assessment. Across 2021–24 the original C1 lost 0.0608R per trade on 1,378 trades and C2 lost 0.0448R on 706. These are standalone rules. The 2025–26 search years cannot establish that adding either improves V3.

Run ledger.mjs with --cad-slot or --engulf-slot using the overall study inputs. Both overlays merge separately generated orders with the fixed gold and Nasdaq book, prioritizing original orders on ties. One position at a time with the existing annual resets. Displaced trades are dropped without regenerating the underlying book. Drawdowns use closed trades.

## USD/CAD timing sensitivity

The order archive contains midpoint outcomes. The two fills files contain broker quote search intervals, not execution timestamps. For stop or target outcomes, approximate the exit with either the first matching interval start plus five minutes or the last interval end, rounded up to M15 and capped at expiry. Use expiry for missing intervals or time exits. The deadline stress keeps every slot blocked until expiry. All cases retain the recorded midpoint outcome and charge an assumed 0.5 pip per weekday rollover with triple Friday. These are hypothetical occupancy scenarios using known outcomes, unsuitable as forecasts or live trading logic.

| C2 with 16/70, 2025–26 | C2 admitted | Original displaced | Change R | Double-cost change R | Closed DD R |
|---|---:|---:|---:|---:|---:|
| Original book | 0 | 0 | 0 | 0 | 11.14 |
| First interval | 258 | 69 | +54.08 | +34.38 | 14.23 |
| Last interval | 260 | 126 | +28.41 | +7.61 | 14.23 |
| Deadline | 234 | 204 | −22.29 | −45.42 | 13.27 |

USD/CAD orders end in November 2026. The original book runs through December 18. C1 changed net by +37.95R, −45.08R and −234.78R respectively. A deadline can exceed the holding time by days. None of these numbers provides an exact portfolio return.

## Nasdaq return to engulf and trend engulf

Use the [A77 and A68 definitions](../auto6-leads-holdout/RESULT.md) and simulate4. The V3 M5 export lacks opens, so use the previous close and perturb it by ±0.5 index points. Synthetic opens can fall outside the candle, especially across session gaps. A real OHLC replay is required. Only admit consecutive signal and entry bars with a full holding horizon available. Charge 0.0027% round trip plus 0.62 points per long rollover. Apply sizing and UTC entry cutoff after generating the independent signal book. A68 already trades early, so both cutoffs repeat that case.

No tested overlay increased net while keeping closed drawdown at or below 14.19R. Under the unshifted proxy, full-size A68 gained 6.35R but drew down 26.04R. Full-size A77 raised drawdown to 54.95R. Restricting A77 to before noon UTC and half size produced 556.71R with 19.43R drawdown. Changing the open proxy by −0.5 points took that result down to 508.89R. Only three of six years improved at the unshifted setting. Smaller orders still occupied the sole slot, which displaced 16/70 trades.
