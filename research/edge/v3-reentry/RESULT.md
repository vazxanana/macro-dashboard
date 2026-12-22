# V3: at 1R, first stop to breakeven and a second trade (22 Dec 2026)

**Verdict: FAIL.** The re-entry adds profit but more drawdown for it: on 2021-26 the result per worst drawdown falls from 46.0 to 37.3.

Pre-registration: `preregistration.md`. Code: `report.mjs`. Numbers: `result.json`. Price-scaled cost, total R / worst drawdown R.

| | 2015-20 (n 1,293) | 2021-26 (n 1,536, V3's own years) |
|---|---|---|
| A: V3 as it is | +26.0 / 57.3 | +568.8 / 12.4 |
| B: breakeven at 1R only | +11.1 / 51.8 | +463.2 / 10.2 |
| **C: breakeven and a second trade** | **+48.6 / 84.3** | **+701.6 / 18.8** |
| D: second trade, first stop left | +63.5 / 80.4 | +807.2 / 19.0 |

- C against A, paired: +0.017R (t 0.49) and +0.086R (t 2.30) a trade, t 2.11 over both.
- Breakeven alone costs profit in both periods: of the trades that reach 1R and come back to the entry, 92 of 252 and 120 of 279 then still
  end in profit before costs.
- Second trades alone: 2015-20 n 532, +0.070, t 1.02; 2021-26 n 744, +0.320, t 5.37.
- At fixed costs C is worse than A on 2015-20 (-315.4 against -221.3).
- Limits: 5-minute mid candles, no extra slippage on the second fill or the breakeven stop, V3's one slot kept as it was.
