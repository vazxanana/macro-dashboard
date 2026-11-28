# Pre-registration: usdjpy-ef48-exec (28 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner's request (28 Nov 2026): price the auto-researcher's strongest USD/JPY result at the demo
broker's own bid / ask. Owner's window (28 Nov 2026): **only 2025 onwards**: no order before 2025-01-01, and no candle before
2024-11-15 is loaded (six weeks of warm-up for the ATR, its 500-reading percentile and the 48-candle zones).

## Why

The auto-researcher's version `auto-3` (engulf rules only) has, among its results, the group **`usdjpy|ef48|long|none|3|4`**. Its
entry with the highest all-window t (worker-2-1): an H1 engulf zone up to 48 candles old fails (a close through its far side) and
USD/JPY is bought at the next H1 open; buys only, any hour and weekday, no trend filter, the H1 ATR in the lower half of its last
500 readings, stop 3 x ATR(14), target 4R, out after 48 H1 candles, one position at a time, the engine's skip when the cost exceeds
half the stop. The worker file reported check window 2024 on n 196, +0.338R, month t 3.32 (mid candles, the engine's 0.008 yen
cost). Those figures include 2024, which the owner now leaves out; they are not used below.

Doubts written down before this run: the rule was picked as one of the best of billions of tries on these same years (2025-26 lies
inside the researcher's check window, so this is not new evidence); it buys only, in a USD/JPY that rose over much of the window; it
overlaps the USD/JPY breakout rules already on the demo account (the breakout of the day and the morning breakout), so it may be the
same drift found again; and on 2025 onward alone the mid-candle figure is already much weaker than the worker's (below).

## The rule (unchanged) and its gate

The exact genome, `orders.mjs` (`G`), with the engine's own `sig` for the trigger. Gate, on the candle cache (OANDA mid 5-minute
candles from 2024-11-15 grouped to H1 the engine's way) before any tick: `orders()` over 2025-01-01 to 2026-11-18 gives **133
orders, mid mean +0.1034R**, equal to the engine's own `simulate` on the same candles and window (n 133, +0.1034R). Counted before
any tick was read, on mid candles: per-trade sd 1.43R, 60 time exits, 7 reaching the 4R target, median stop 0.548 yen, month t
1.17 over 23 months; 2025 +0.130R (n 67), 2026 +0.076R (n 66).

## The measurement (`council/tick-probe.mjs`, the `usdjpy-brk-exec` / `eurjpy-egr-exec` method, unchanged)

Pass 1 (marks, tag `jef-entry`): the quote at the entry moment (looked for up to 60 s before it); tag `jef-dead`: the quote at the
deadline (up to 3,600 s before it). A buy fills at the ask: A. No entry quote = entry unresolved (left out, counted). Pass 2 (fills,
tags `jef-fills-N`), only after A is known: stop X = A - D (D = the mid risk), target T = A + 4 x D; first bid at or under X, first
bid at or over T, windows of at most 1,800 s over the 5-minute candles that come within N of a level (N = 2 x W, 10 x W inside
20:55-23:04 UTC; W = 0.005 yen). A stop books at the tick's bid (a gap fills worse), a target at T, neither by the deadline = time
exit at the deadline bid. Exit unresolved = left out, counted.

R on ticks = (exit - A) / D. **After costs** = minus 0.000045 x A / D (the demo's USD/JPY commission, a round trip, from
`ctrader/symbols.json` `commissionRT`) plus the swap: `council/fills.mjs` `nights(entry, exit)` x 0.725 pips (0.00725 yen) a unit,
the demo's USD/JPY long swap on 28 Nov 2026 (`swap.long` +0.725, a CREDIT, Wednesday three) / D. Because the swap is a credit that
flatters a long, a second figure without the swap is reported, and the verdict needs it above zero too.

## Test and verdict (one test)

R a trade after costs, all resolved orders, t of calendar-month sums:

- **PASS**: mean > 0 after costs AND mean > 0 after commission without the swap credit, month t >= 2 (after costs), at least 100
  resolved orders, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

Power, said now: 133 orders over 23 months with a per-trade sd near 1.43R; month t 2 needs roughly +0.25R a trade, and the mid
figure is +0.10R (month t 1.17). A PASS is unlikely unless the broker's ticks are kinder than mid, which they rarely are. Reported
beside, none of it a verdict: before costs; tick minus mid per order; the entry spread in R; the swap in R; each year (2025, 2026);
the exit mix; trades open inside the 21:00-22:59 UTC rollover or not.

One run. No variant of the rule, stop, target, filters, swap or allowances on these years after the result. A PASS would only make
it a candidate for a forward paper record, never an edge. Deliverables: `run.mjs`, the query files, `RESULT.md`, `MEANING.md`,
`result.json`, `tests/usdjpy-ef48-exec.test.mjs`.
