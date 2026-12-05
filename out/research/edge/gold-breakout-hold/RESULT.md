# What makes a breakout hold on gold: no confirmation makes it pay

Pre-registered (PREREGISTRATION.md, committed alone first). Breakouts of the previous chart day's high / low and the Asia high /
low (chart day = UTC+2), four ways to call them "holding", traded with the break: stop 0.25 daily ATR on the other side of the
level, 2R, out after 8 hours, $0.30 a trade plus a buy's financing, cleaned OANDA mid M5. `node study.mjs <cache> <extra file>`.

**Verdict: FAIL.** The chosen cell (highest net R on 2020-07 to 2023: the H1 close beyond) loses on 2010-2019 and is not
significant on 2024 onwards; and its trades reach +1R first LESS often than the first close's.

| Confirmation | 2010-2019 n / net R / month t | 2020-07 to 2023 | 2024 to 2026-12-04 | reach +1R first (2024+) |
|---|---|---|---|---:|
| C1 first M15 close beyond | 4,132 / -0.059 / -3.87 | 1,495 / -0.073 / -2.48 | 1,187 / +0.043 / 1.49 | 39 % |
| C2 two M15 closes beyond | 3,279 / -0.061 / -3.77 | 1,136 / -0.039 / -1.24 | 922 / +0.033 / 1.06 | 36 % |
| CH the H1 close beyond (chosen) | 3,378 / -0.052 / -3.11 | 1,174 / -0.023 / -0.76 | 925 / +0.044 / 1.19 | 36 % |
| RT a retest that holds | 2,873 / -0.072 / -3.85 | 1,039 / -0.031 / -0.84 | 816 / +0.046 / 1.35 | 40 % |

- T1 (2010-2019 > 0, t >= 2) fails; T2 (2024+ t >= 2) fails; T3 fails (H1 close vs first close, +1R-first z -2.90 / -1.40).
- **2024 onwards is the only positive window, and only on the buy side**: first close buys +0.095R (660), sells -0.022R (527);
  every confirmation the same. That is gold's rise of 2024-2026, not the breakout.
- The faded twins lose too (2024+ -0.09 to -0.11R): fading a breakout is worse than taking it, as the owner says, but taking it
  does not pay after the cost.

## What it means
"Holding" cannot be told by counting closes: two closes, an H1 close or a retest pick no better breakouts than the first close.
Breakouts at these levels follow through a little before costs (the descriptive look), not enough to trade alone. Nothing live
changed.
