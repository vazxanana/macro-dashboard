# The M30 BOS pullback in London: do its neighbours hold too? — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Continue" (after the rule passed at the broker's
own ticks and its forward record was set up). A rule picked from 19,872 can be a lucky point; if the rules around it (the same idea
with nearby settings) also make money on the months none was chosen on, luck is less likely. If only the exact rule works, it is
most likely a lucky pick.

## The neighbourhood (486 rules, fixed now)
The rule (`gold-recent-search`'s `g`) with each setting moved one step either way, every combination: swing size P 2 or 3 (BOS
of the last P-a-side swing); limit k 0.25, 0.5 or 0.75 ATR behind the close; alive 3, 6 or 12 candles; stop 2, 3 or 4 ATR; target
1.5, 2 or 3R; signal hours 06-11, 07-12 or 08-13 UTC. Everything else as the rule (M30, both sides, out after 48 candles).

## Data, costs, periods
`gold-robust-search`'s loader, engine and `trades()` (cleaned OANDA mid M5 gold with the extra file to 2026-12-04; $0.30 a trade,
no trade whose $0.30 is over 0.5R; a buy's financing). C = 2025-07-01 to 2026-12-04 (no rule of the neighbourhood was chosen on
it); also reported: D = 2024-01-01 to 2025-06-30 (the rule's choice months) and 2020-2023.

## Tests (on C)
- **T1**: at least 75 % of the 486 neighbours have net R > 0.
- **T2**: the median neighbour's net R is at least +0.10R.
- **T3** (placebo): of the 486 side-flipped twins, at most 50 % have net R > 0 (if the flips win as often, the neighbourhood's
  result is the market, not the rule).
**PASS = T1, T2 and T3.** Reported: the share and median on C, D and 2020-23, the share with month t >= 2 on C, and by setting
(the median C net R for each value of each setting).
