# Pre-registration: structure-map (1 Dec 2026)

Paper research only. Nothing live changes, no rule is proposed. Written and committed alone, **before any figure of this run is
read**. Owner (1 Dec 2026): "study about market structure, be a master on it". The owner's yardstick since 1 Dec: 2026 alone, after
costs, every month and the drawdown; 2025 is read beside it so one year is not taken for a law.

## The question

What does plain market structure do, event by event, on the four markets the Obsidian desk trades, on each timeframe? Not one
rule picked from a search: every basic structure event, the same fixed way, so the answers can be set side by side.

Earlier structure studies here (ltf-structure, direction-chain-gate, vb-structure-filter, h4-pullback-end) tested structure as a
FILTER on another method and found nothing. This one measures the events themselves.

## Structure (the auto-researcher's own detector, `engine.mjs` `struct(D, P)`, unchanged)

Closed candles only. A swing high / low has P candles on each side. A close beyond the last unbroken swing is a break: with
the structure's direction it is a **BOS**, against it a **CHoCH** (and the structure turns). After a break the leg runs from its
origin to its extreme; a candle that closes with the structure after pulling back into the leg has a pullback depth.

## Events (the signal candle is closed; entry at the next open)

- **E1 BOS, followed**: trade with the break.
- **E2 CHoCH, followed**: trade with the break (the new direction).
- **E3 CHoCH, faded**: trade against the break (the old direction).
- **E4 Pullback**: a candle closing with the structure after a pullback of at least 50 % of the leg; trade with the structure.

Each read three ways by the structure of the timeframe above (the same detector, same P, on candles closed by the signal's
close; M5 under M30, M15 under H1, M30 under H4, H1 under H4, H4 under D1): **any**, **with** it, **against** it.

## Fixed (not searched)

Markets nas100, xau, usdjpy, usdcad. Timeframes M5, M15, M30, H1, H4, built from the 5-minute candles of the shared cache (UTC
aligned, the engine's `build`). P 3 and 5. Stop 1.5 x ATR(14), target 2R, out after 48 candles, on the fill candle only the stop
counts, one position at a time per cell (the engine's exit code path, copied). Costs: the shared round-trip costs (`edgekit`
COSTS); the Nasdaq 2.7e-5 of the price (the demo's measured spread); a stop under twice the cost is no trade. No financing.
Window: entries from 2025-01-01 to the end of the cache; candles before it are warm-up only.

That is 4 x 5 x 2 x 4 x 3 = 480 cells.

## Reported for every cell

Trades, win rate, R a trade after costs and its t on calendar-month sums over 2025-26; 2025 and 2026 apart; for 2026 the total,
losing months and worst closed drawdown.

## Reading (decided now)

- A cell **holds** when: at least 100 trades, mean > 0 in 2025 AND in 2026, month t >= 2 over both years, and Holm p < 0.05 over
  all 480 cells. Anything else does not hold.
- With / against the timeframe above **matters** on an event when, pooled over markets, timeframes and P, the "with" trades beat
  the "against" trades by a Welch t >= 2 on trades AND the difference has the same sign in 2025 and in 2026.
- The summary states, per event, the pooled R a trade before and after costs, so it is plain whether the event has nothing in it
  or the cost eats it.
- A cell that holds is a hypothesis for the broker's quotes and a forward record, never an edge: about 24 of 480 cells clear
  p < 0.05 by luck before the Holm step.

One run. No variant on these years after the result.
