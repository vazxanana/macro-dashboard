# Does V3 lose less where the original desk agrees with it? (22 Dec 2026)

**Verdict: FAIL.** Neither agreement nor a clash with the original desk's other rules tells V3's good trades from its bad ones.

Pre-registration: `preregistration.md`. Code: `report.mjs`. Numbers: `result.json`. R a trade at the price-scaled cost; 4-hour window.

| V3 trades | 2015-20 | 2021-26 (V3's own years) |
|---|---|---|
| All | n 1,293, +0.020, t 0.45 | n 1,536, +0.370, t 8.25 |
| Agree | n 47, +0.112, t 0.41 | n 70, +0.470, t 1.77 |
| Clash | n 87, +0.093, t 0.47 | n 92, +0.370, t 1.90 |
| Alone | n 1,159, +0.011, t 0.24 | n 1,374, +0.365, t 7.84 |

- Skip clashes: FAIL, clash trades made money in both periods; against the rest Welch t 0.19. The worst drawdown gets larger, not smaller.
- Take agreement only: FAIL, Welch t 0.62, and it drops 95 % of the trades.

**Reported, not part of the test**
- In 2026 all 350 V3 trades are also in the original record.
- Signals of the same seven rules that V3's checks refuse: 2015-20 n 4,263, -0.054, t -2.29; 2021-26 n 3,986, -0.112, t -4.74. V3's kept trades
  beat them by Welch t 1.47 in 2015-20 (not enough) and 9.50 on its own years.
- The original desk's extra trades of those rules in 2026 made money: n 1,642, +0.145. 1,092 of them fall at V3's first filter (+0.192) and
  550 at its later checks (+0.050). All of 2026 is in sample.
