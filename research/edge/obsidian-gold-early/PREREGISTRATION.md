# Obsidian gold on 2010-2019: three leads from 2021-2024 put to years never used — pre-registration

Written and committed alone before any result on these years was computed (5 Dec 2026). Owner, 5 Dec 2026: "study and find a way to
improve our accuracy", then "keep study keep going u can do it".

## Why
Five skip / keep checks on Obsidian's gold rules failed on 2021-2024. Three leads showed up in their reported (not tested) numbers,
seen AFTER the results, so they cannot be tested on 2021-2024 again. Gold M5 OANDA mid candles exist for 2010-2019; the rules were
found on 2024 onwards and no study has run them, or these checks, on 2010-2019. These years are the fair test.
- **L1, the M5 has turned** (`obsidian-choch-location`, reported): trades with an M5 line-chart CHoCH with them in the hour before
  the fill -0.036R (n 2,801), without -0.075R (n 1,119).
- **L2, a chased entry** (`obsidian-room-chase`, part C): an entry candle of at least 2x the mean true range running with the trade:
  -0.098R (n 416, win 34 %) against -0.041R (win 39 %).
- **L3, the room-chase check on sells** (`obsidian-room-chase`, sells): skipped sells -0.118R (n 947) against kept -0.028R (n 973).

## The checks (code fixed in the studies named, not changed)
- L1 KEEP = `checker(m5)(t, side).choch` of `obsidian-choch-location` (an M5 line-chart CHoCH with the trade in the last 12 closed
  M5 candles). Else SKIP.
- L2 SKIP = `checker(m5)(t, side, fill, dist).C` of `obsidian-room-chase`. Else KEEP.
- L3 (sells only) SKIP = `.skip` of the same checker (R, C or L). Else KEEP. Buys are not in L3.

## Trades checked
Obsidian's gold rules g1, g2, g3 on the `obsidian-holdout` harness (frozen rules, `simulate4`, its $0.30 cost and financing), on
OANDA mid M5 gold from the research candle cache (2009 as warm-up). Fills 2010-01-01 to 2019-12-31 tested; halves 2010-2014 and
2015-2019.

## Tests (after costs, one unit a trade), per lead
- A: KEPT beats SKIPPED, Welch t of the difference of mean net R; one-sided p, Holm-adjusted over the three leads, < 0.05; at least
  30 trades in each group.
- B: KEPT beats SKIPPED in both halves.
- C: SKIPPED alone loses: mean net R < 0.
**A lead PASSES with A, B and C.** Reported, not part of the verdict: win rates and a two-proportion z, per rule, twice the costs,
and the three rules themselves on 2010-2019 (no filter), by year.

## What a result means
A lead that passes is a candidate filter for Obsidian's gold rules, put to the owner as a live rule change (rule 3), and joins the
forward record from 7 Dec 2026; nothing live changes by itself. A lead that fails is dropped. No variant is tried on these years.
The rules' own result on 2010-2019 is reported as found: they were made for recent years, so a loss there is information about how
far back they hold, not a test of the leads.
