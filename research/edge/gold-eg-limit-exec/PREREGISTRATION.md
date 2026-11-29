# Pre-registration: gold-eg-limit-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's gold results at the demo broker's own quotes, 2025
onwards only. No signal before 2025-01-01 is used; earlier candles are the engine's warm-up only.

## Why

The strongest gold LIMIT-entry group in the auto-6 worker files (`gold-auto6-exec` took the two market-entry ones):
`xau|30m|eg|noctx|lim0.256|atr|both|none|2|0`, the group's entry with the highest 2025-now t (worker 4, lane 5): an M30 engulf (the
engine's `eg`) whose next candle opens on a Wednesday, Thursday or Friday (UTC), the ATR(14) in its busiest 70 % of the last 500, a
LIMIT 0.25 x ATR behind the signal candle's close (below for a buy) living 6 candles (a candle opening through it fills at its open),
stop 2 x ATR from the fill, no target, out after 8 candles counted from the fill candle; one at a time (an unfilled limit blocks its
6 candles). Worker file: n 641, +0.129R, month t 5.19 (check part n 454, t 5.89).

Doubts written first: picked among billions of tries on these years; a limit on MID candles fills on any touch and its fill price is
the level, which flatters it (at the broker a buy limit fills only when the ASK reaches it, and a gap fills at the tick); with no
target and an 8-candle hold the edge rests on drift over four hours; the weekday and volatility filters may be luck.

## The rule (unchanged)

`orders.mjs` (`RULE`). Gate, before any tick: the code's mid chain gives exactly the engine's `simulate4` over 2025-01-01 to
2026-11-21 with the engine's $0.30 cost: **632 trades, +0.1230R** (engine 632, +0.1230R), from **1,317 signals** that pass the
filters.

## The measurement (`council/tick-probe.mjs`)

Pass 1 (fills, tags `gel-fills-N`): for every signal, the first broker tick in its 6-candle wait at which a buy limit fills (ask <=
L, dir -2) or a sell limit fills (bid >= L, dir 2), searched in windows of at most 1,800 s over the 5-minute candles that come within
$1.00 of L. The fill price is that tick's ask (buy) or bid (sell): never better than L by assumption, a gap fills at the tick. No
fill = no trade. Pass 2 (fills, tags `gel-stop-N`): for each filled signal, stop X = fill - s x D (D = 2 x ATR, the mid risk), the
first closing-side tick through X (bid <= X for a buy) from the fill to the deadline (the close of the 8th candle after the fill
candle), windows over the candles within $1.00 + $0.25 a day of X ($2.50 inside 20:55-23:04 UTC). Pass 3 (marks, tags `gel-dead-N`,
up to 3,600 s back): the closing-side quote at the deadline for trades not stopped. A window not read = exit unresolved (counted).

Then the one-at-a-time chain is applied to the BROKER outcomes in time order, as the engine applies it on mid: a signal is taken only
when no earlier taken signal is still waiting (6 candles) or open (until the candle after its exit).

R = s x (exit - fill) / D, then minus 2 x 0.000024 x fill / D (commission) and, on a buy, nights x 0.000148 x fill / D (financing,
`council/fills.mjs` `nights` rule). Mid R beside it.

## Test and verdict

R a trade after costs over the chained broker trades, t of calendar-month sums:

- **PASS**: mean > 0, month t >= 2, at least 100 trades, exit-unresolved at most 10 % of the filled.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 trades. **FAIL** otherwise.

Reported beside, none a verdict: the fill rate on ticks against mid, before costs, each year, buys and sells, stops against time exits.

One run. No variant of the rule, limit distance, wait, stop, hold or filters on these years after the result. Deliverables:
`run.mjs`, the query files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/gold-eg-limit-exec.test.mjs`.
