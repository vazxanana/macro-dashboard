# Obsidian gold: skip a trade with no room, a chased entry or a low / high already taken — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026: "study and find a
way to improve our accuracy", after the worked losing trade of Tue 1 Dec (a g2 sell, stopped at -1R). Its three faults, read
the owner's way: it sold at the close of a large drop candle (the extreme), into a fresh H4 demand under 1R away with the target
beyond it, below a previous-day low that had been swept an hour before ("never sell at the low after the low is taken"). Three
earlier skip checks failed on these trades (`gold-zone-sweep-check`, `obsidian-fvg-push-check`, `obsidian-choch-location`); this
one differs from them in using only H1 / H4 zones never touched, the entry candle's own size, and the previous day's extreme.

## The check (fixed here)
At a trade's fill time t, on candles closed by t only (M5 OANDA mid; H1 and H4 built from it in UTC buckets). j = the last M5
candle closed by t, `fill` and `dist` = the trade's fill price and stop distance, side +1 buy / -1 sell.
- **R (no room)**: an H1 or H4 engulf zone (`zones()` of `obsidian-m15-target`) OPPOSITE to the trade (a demand for a sell, a
  supply for a buy), ready by t, made within the last 480 candles of its timeframe, never touched by an M5 candle from its ready
  time to j (fresh), with its near side ahead of the fill by at most 1R: for a sell, the demand's top in [fill - dist, fill);
  for a buy, the supply's bottom in (fill, fill + dist].
- **C (chased entry)**: candle j's range is at least 2 x the mean true range of the 14 M5 candles before it, and it closed in the
  trade's direction (close > open for a buy, < for a sell).
- **L (extreme already taken)**: trading days end at 22:00 UTC. For a sell: an M5 candle of the current day traded below the
  previous trading day's low at least 6 candles before j (index <= j - 6), and fill <= that low + 0.5 x dist. For a buy, the
  mirror with the previous day's high (fill >= high - 0.5 x dist).
- **SKIPPED** when R, C or L holds. Else **KEPT**.

## Trades checked
Obsidian's three gold rules g1, g2, g3 on the `obsidian-holdout` harness (frozen rules, `simulate4`, its costs and financing), as
in the three studies above: fills 2021-2024 (the years no Obsidian rule was selected on) tested, halves 2021-2022 and 2023-2024;
2025 to 2026-12-04 (the years the rules were found on) reported, not tested.

## Tests (after costs, one unit a trade, 2021-2024)
- T1: KEPT beats SKIPPED, Welch t of the difference of mean net R >= 2, with at least 30 SKIPPED trades.
- T2: KEPT beats SKIPPED in both halves.
- T3: SKIPPED alone loses: mean net R < 0.
- T4 (accuracy, the owner's word): KEPT wins more often than SKIPPED (a win = net R > 0), two-proportion z >= 2.
**PASS = T1, T2, T3 and T4.** Reported, not part of the verdict: R, C and L each alone (kept vs skipped, Welch t, Holm over the
three), per rule, buys and sells, twice the costs, the share skipped, 2025-2026.

## What a result means
A PASS makes the check a candidate skip filter for Obsidian's gold rules, put to the owner as a live rule change (rule 3);
nothing live changes by itself. A FAIL means this mechanical form does not sort the bot's trades; it does not judge the owner's
reading. No variant (other distances, sizes, windows, timeframes) is tried on these years. No owner's trade or level is written
here.
