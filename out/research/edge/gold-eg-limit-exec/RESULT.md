# The gold M30 engulf limit at the broker's own bid / ask ticks (result)

**Verdict: PASS**: +0.104R a trade after commission and financing (n 577, month t 3.4401); before costs +0.115R; on mid candles +0.123R (n 632).

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, pushed alone first). Paper research only: nothing live changed. M30 engulf on a Wed-Fri, ATR in its busiest 70 %, limit 0.25 ATR behind the close for 6 candles, stop 2 ATR, no target, out after 8 candles. Found on these same years.

Signals 1317; limit filled on the broker's ticks 1120, on mid candles 1131; taken one at a time 611; exit unresolved 34. Fill spread 0.0003R, financing 0.0011R a trade on average; 50.6 % won.

| | n | Tick R | Net R |
|---|---:|---:|---:|
| stop | 140 | −1.011 | −1.020 |
| time | 437 | +0.475 | +0.465 |
| 2025 | 307 | +0.129 | +0.117 |
| 2026 | 270 | +0.098 | +0.090 |
| buy | 288 | +0.127 | +0.116 |
| sell | 289 | +0.102 | +0.093 |

## What it means

The limit keeps its mid-candle result at the broker's quotes: the broker filled almost as many limits as mid candles did (1,120 of
1,317 signals against 1,131), the spread is tiny against a 2-ATR stop, and the hold is four hours, so financing is near zero.
The chain on broker outcomes took 611 trades; 34 exits (5.6 %) could not be read and are left out.

What the pass does NOT say:

- Found on these same years as the best of billions of tries: an execution check, not new evidence.
- With no target and an 8-candle hold, the result rests on the time exits (+0.47R, n 437) against the stops (-1.02R, n 140): it
  buys a small drift after an engulf, not a big move. That makes it sensitive to any change in gold's intraday behaviour.
- Even by side (buys +0.12R, sells +0.09R) and by year (2025 +0.12R, 2026 +0.09R): the most balanced of the three gold results.
- It shares the M30 engulf idea with g1 of `gold-auto6-exec` (an engulf against an engulf failure), so the three gold rules may
  be partly one effect.

A candidate for a forward record from 29 Nov 2026, never an edge. No variant on these years.
