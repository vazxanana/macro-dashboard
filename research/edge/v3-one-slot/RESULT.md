# V3's single slot: is it holding back good trades? (22 Dec 2026)

**Verdict: FAIL.** Neither change beats what demo trades today; the single slot stays.

Pre-registration: `preregistration.md`. Code: `run.mjs`, `report.mjs`. In R after costs, 2021-2026. The rebuild gives all 1,536 published
trades with the same results.

| Book | Trades | Mean | t | Total | Worst drawdown |
|---|---|---|---|---|---|
| A: V3 as published | 1,536 | +0.361 | 8.03 | +554 | 12.9 |
| B: what demo trades today | 1,122 | +0.417 | 7.19 | +468 | 12.4 |
| C: demo's five rules keep the slot to themselves | 1,168 | +0.378 | 6.71 | +441 | 13.9 |
| D: all rules, one slot per market | 1,710 | +0.292 | 6.98 | +499 | 13.8 |
| E: five rules, one slot per market | 1,311 | +0.309 | 5.96 | +405 | 18.7 |

- **The trades a busy slot blocked lose**: 176 trades that passed every check, -0.293 each (t -3.05). Trades that passed the same checks
  and got the slot make +0.361. Good checks would work on both.
- **Before its checks V3 is worth nothing**: 5,494 signals after the base filter, +0.006 each (t 0.28). The checks turned away 3,782 of
  them (-0.124). All of the profit comes from those checks, and they were chosen on these same years.
- Both point to checks fitted to the past. `v3-unseen-years` tests that.
