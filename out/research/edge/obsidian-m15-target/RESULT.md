# Obsidian with the owner's M15 target check, 2021-2024: FAIL

Pre-registered (PREREGISTRATION.md, committed alone first). Ten Obsidian rules on `obsidian-holdout`'s harness, fills 2021-2024,
after costs. A trade is BLOCKED when its own take-profit lies more than 0.1R beyond the owner's M15 target: the M15 high / low on
a continuation (with the M15 fast read), the near edge of the next fresh M15 zone on a reversal (against it).

**Verdict: FAIL, 1 of 3.** Skipping the blocked trades changes nothing: kept and blocked trades did the same.

**Corrected run (5 Dec 2026).** The first run counted every SELL of the two rules with no take-profit (q1, g3: exit at the stop
or by time) as blocked: the code subtracted a missing take-profit as zero. The pre-registration leaves those trades unblocked
("unknown = not blocked"), so the code was fixed to match and run again; nothing else changed. The first run's numbers (kept
-0.039R, blocked -0.012R, Welch t -0.64, 0 of 3) are replaced by these.

| Group | Trades | Net R a trade | Win | Total | Worst DD | Month t |
|---|---:|---:|---:|---:|---:|---:|
| All | 12,119 | -0.020 | 27 % | -246.5R | 435R | -1.33 |
| Kept | 4,896 | -0.020 | 27 % | -97.6R | 226R | -0.62 |
| Blocked | 7,223 | -0.021 | 27 % | -148.9R | 291R | -0.88 |

- T1 kept minus blocked: Welch t +0.02 (bar +2). T2 kept: -0.020R, month t -0.62. T3 (holds, by a hair): 2021-22 kept -0.056R /
  blocked -0.057R; 2023-24 kept +0.017R / blocked +0.017R. Kept at twice the costs: -0.071R.
- 1,642 trades had no target ahead and every trade of q1 and g3 has no take-profit: all kept, as fixed.
- The two kinds apart: continuation trades kept -0.030R (n 2,551) / blocked -0.018R (n 4,397); reversal trades kept -0.009R
  (n 2,345) / blocked -0.025R (n 2,826). Neither difference is near a t of 2.
- Per rule, kept beats blocked in f2, q2, c2 and loses in f1, q3, g1, g2, c1 (q3: kept -0.68R on 56 trades, blocked +0.13R).
- Reported, not a test (before financing): in about two blocked trades in three (68 %), price did reach the M15 target before
  the exit; but that target sits a median 0.44R from the fill, while these rules risk 1R for 2-6R. Taking profit there instead
  (not pre-registered) does not help either: -0.016R a trade as taken, -0.018R with that exit.

What it says: about 60 % of Obsidian's trades aim past the nearest M15 target, and those trades are no worse than the rest. As
a mechanical skip rule the owner's target reading does not tell the good Obsidian trades from the bad on these years. This is
the third structure check on the same years (with `obsidian-h1-direction` and `obsidian-tf-chain`, all FAIL). It does not
judge the owner's own reading, which places his own entries and targets; nothing live changed and no variant is tried here.
