# V3's two waiting-order rules, entered at the next check (22 Dec 2026)

**Verdict: FAIL.** One of the two rules loses after costs with the later entry.

Pre-registration: `preregistration.md` (committed first). Code: `run.mjs`. Numbers: `result.json`. Results in R after costs.

| | Trades | Mean | t |
|---|---|---|---|
| Later entry, 2025 and 2026 | 173 | +0.192 | 2.42 |
| 2025 | 105 | +0.225 | 2.40 |
| 2026 | 68 | +0.142 | 1.00 |
| Gold rule | 106 | +0.337 | 3.13 |
| Nasdaq rule | 67 | -0.037 | -0.33 |

The pass rule asked for every year and both rules above zero; the Nasdaq rule is not. **The demo desk keeps leaving both rules out.**

- 40 of 213 trades are skipped: the price had moved more than a quarter of the stop (38) or the trade was already decided (2).
- On the 173 trades both ways, waiting for the next opening costs little (+37.2 to +33.2). The skipped trades are where most is lost.
- Gold alone looks good, but it was picked out after seeing the split, on history the rule was built on. It would need its own forward
  record before anyone trades it that way.
- Control: 200 of 213 paper trades replay to the same result; the other 13 are time exits priced a candle apart (-0.8 in total).
- Why not a plain order resting at the broker: V3 decides at the touch whether it wants the trade. A resting order would also fill the
  ones V3 refuses, and that is a different strategy, not tested here.
- Limits: 5-minute mid candles, a fixed cost, two years only (2020-2024 candles are not at hand), and the same history as the rules.
