# Obsidian gold: take or skip by the owner's structure reading, a forward record

Pre-registered 5 Dec 2026, before the first tag. Owner, 5 Dec 2026: "Only gold" (start the forward record on gold), and "The gold
sell against H4 worked because M15 was bearish".

## Why
Three mechanical versions of the owner's structure reading failed as a filter on Obsidian on 2021-2024 (obsidian-h1-direction,
obsidian-tf-chain, obsidian-m15-target). Code reads structure differently from the owner's eye. This record asks whether the
reading made by eye, at the entry and before the result, tells Obsidian's better gold trades from its worse ones. Paper reading
only: no Obsidian rule, order, stop or account changes because of it.

## What is tagged
- Every gold trade the Obsidian desk opens from Monday 7 Dec 2026 00:00 UTC (`obsidian/desk.json` on council-data, records with no
  `market` key or `market: "xau"`). Two rules opening the same trade (same time, side and entry) count once.
- Each trade gets TAKE or SKIP, the M15 direction at the entry (up / down), whether the M15 move had already reached its goal
  (yes / no), and one line of reason.
- The reading uses only candles closed before the entry (M15, H1, H4 on the line chart of closes, M5 for the zone), shown by a
  script that prints the trade's time, side, entry, stop and target and nothing that comes after. The tag and the time it was
  made are stored before the trade's result is looked at. A trade first seen after it closed is tagged from the same pre-entry
  view and marked `late`; late tags are scored separately as well as in the total.
- The rule of thumb for the tag (the owner's): TAKE when the trade goes with the M15 move and that move's goal is still ahead;
  SKIP when it goes against the M15, or the M15 move is done, or the target is past the move's goal with the stop inside a fresh
  opposing zone.

## Scoring
- Fixed end: when 40 trades are tagged or on 15 Jan 2027, whichever comes later; no look at the score before.
- Result per trade = the desk's own R (before costs, as the desk records it).
- Tests, all must pass:
  1. TAKE mean R > SKIP mean R, Welch t >= 2.
  2. TAKE mean R > 0.
  3. Both groups have at least 10 trades.
- Also reported, not tests: the same split by M15 direction alone (with / against the trade), the late tags apart, and the
  result after the measured gold cost.
- A pass is a forward record only; any use for the desk is a separate proposal to the owner (rule 3).

No price levels or the owner's own trades are written to this repository; tags are kept in a private record.
