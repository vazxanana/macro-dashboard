# Pre-registration: gold-ef24-exec (28 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner's request (28 Nov 2026): price the auto-researcher's strongest gold result at the demo
broker's own quotes, **2025 onwards only** (the owner's word of the same day: no candle, order or figure before 2025-01-01 is
computed or reported; candles from 2024-11-01 are loaded only as warm-up for ATR(14) and the 24-candle zones, and the one-at-a-time
chain starts at 2025-01-01, so no 2024 trade is made or carried).

## Why

The auto-researcher (version `auto-3`, engulf and engulf failure only) had as its strongest gold group
**`xau|ef24|long|none|3|4`**. The genome taken is the group's entry with the highest ALL t across the auto-3 worker files
(worker 1, lane 9): an H1 engulf zone up to 24 candles old **fails** (an H1 close through its far side; the engine's `zones(D, 24).ef`),
long only (a failed sell zone = a buy), bought at the next H1 open when that open is on a Tuesday, Wednesday or Thursday (UTC); no
hour, trend or volatility filter; stop 3 x ATR(14) of H1, target 4R, out after 240 H1 candles, one at a time, the engine's skip when
the cost exceeds half the stop. In the worker file its check window showed n 146, +0.719R, month t 4.34 on mid candles after the
engine's $0.30 cost.

Doubts written down before this run: it was picked as the best of its group among billions of tries and millions of check looks on
these same years (at the result bar about one random rule in forty passes by luck, so a t near 4 is what the best of them looks
like); it is long only in a gold that rose over these years (the same drift as the gold 8-swing break, the gold volatility breakout
and every gold buy of earlier studies, and it may overlap those trades); a 4R target over a ten-day hold rests on a few big moves;
the weekday filter may be luck. The question here is narrow: do the broker's own bid and ask, its commission and the overnight
financing on a gold buy (large here: the hold is up to ten trading days) leave the mid-candle result standing. A PASS would only
make it a candidate for a forward paper record, never an edge.

## The rule (unchanged)

The exact genome, `orders.mjs` (`G`), with the engine's own `sig` for the trigger, on H1 built from the OANDA mid 5-minute cache as
the engine's `loadMarket` does. Gate, on the candle cache before any tick: the same code from 2025-01-01 to the end of the cache gives
89 orders and +0.7001R, equal to the engine's own `simulate` over the same span (n 89, +0.7001R). The window: entries from
2025-01-01 to 2026-11-20, only orders whose whole 240-candle window is on file (the cache ends 2026-11-22). Counted before any tick
was read, on mid candles: **89 orders**, mid mean +0.700R after the engine's cost ($0.30), per-trade sd 2.30R, 9 time exits,
28 reaching the target, median stop $45.6.

## The measurement (`council/tick-probe.mjs`, the `gold-bo8-exec` method, unchanged)

Pass 1 (marks, tags `gef-entry`, `gef-dead`): the quote at the entry moment (looked for up to 60 s before it) and at the deadline
(up to 3,600 s before it). A buy fills at the ask: A. No entry quote = entry unresolved (left out, counted). Pass 2 (fills, tags
`gef-fills-N`), only after A is known: stop X = A - D (D = the mid risk), target T = A + 4 x D; first bid crossing each level,
windows of at most 1,800 s over the 5-minute candles that come within N of a level (N = 2 x W, 10 x W inside 20:55-23:04 UTC;
W = $0.50). A stop books at the tick's bid (a gap fills worse), a target at T, neither by the deadline = time exit at the deadline
bid. Exit unresolved = left out, counted.

R on ticks = (exit - A) / D. After costs = minus 2 x 0.000024 x A / D (commission, as `gold-bo8-exec`) minus financing:
`council/fills.mjs` `nights(entry, exit)` x `FIN.xau.long` (0.000148 of the price a rollover, Wednesday three) x A / D. Mid R beside it.

## Test and verdict (one test)

R a trade after costs, all resolved orders, t of calendar-month sums:

- **PASS**: mean > 0, month t >= 2, at least 60 resolved orders, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 60 resolved. **FAIL** otherwise.

The 60 is `gold-bo8-exec`'s 100 lowered for the shorter window the owner set (89 orders against 282). Power, said now: with about
89 orders over 23 months and a per-trade sd near 2.3R, month t 2 needs roughly +0.5R a trade; the mid figure is +0.70R, and
financing over holds of several nights takes a part of it. Reported beside, none of it a verdict: before costs; tick minus mid per
order; the entry spread in R; the financing in R; each year; the exit mix.

One run. No variant of the rule, stop, target, weekday filter or allowances on these years after the result. Deliverables:
`run.mjs`, the query files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/gold-ef24-exec.test.mjs`.
