# Obsidian with the owner's M15 target check, 2021-2024: FAIL

Pre-registered (PREREGISTRATION.md, committed alone first). Ten Obsidian rules on `obsidian-holdout`'s harness, fills 2021-2024,
after costs. A trade is BLOCKED when its own take-profit lies more than 0.1R beyond the owner's M15 target: the M15 high / low on
a continuation (with the M15 fast read), the near edge of the next fresh M15 zone on a reversal (against it).

**Verdict: FAIL, 0 of 3.** Skipping the blocked trades does not help; the blocked ones did slightly better.

| Group | Trades | Net R a trade | Win | Total | Worst DD | Month t |
|---|---:|---:|---:|---:|---:|---:|
| All | 12,119 | -0.020 | 27 % | -246.5R | 435R | -1.33 |
| Kept | 3,666 | -0.039 | 28 % | -143.9R | 252R | -0.97 |
| Blocked | 8,453 | -0.012 | 27 % | -102.6R | 286R | -0.53 |

- T1 kept minus blocked: Welch t -0.64 (bar +2). T2 kept: -0.039R, month t -0.97. T3: 2021-22 kept -0.094R / blocked -0.041R;
  2023-24 kept +0.017R / blocked +0.017R. Kept at twice the costs: -0.092R.
- 1,642 trades had no target ahead (kept, as fixed). Trades with no take-profit (time exits) count as not blocked.
- The two kinds apart: continuation trades kept -0.048R (n 1,909) / blocked -0.013R (n 5,039); reversal trades kept -0.030R
  (n 1,757) / blocked -0.011R (n 3,414). Neither kind sorts.
- Per rule, kept beats blocked in f2, q2, c2 and loses in the other seven (q3: kept -0.68R on 56 trades, blocked +0.13R).

What it says: about 70 % of Obsidian's trades aim past the nearest M15 target, and those trades are no worse than the rest. As
a mechanical skip rule the owner's target reading does not tell the good Obsidian trades from the bad on these years. This is
the third structure check on the same years (with `obsidian-h1-direction` and `obsidian-tf-chain`, all FAIL). It does not
judge the owner's own reading, which places his own entries and targets; nothing live changed and no variant is tried here.
