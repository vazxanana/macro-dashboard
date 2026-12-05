# The M30 BOS pullback in London hours at the broker's own ticks — pre-registration

Written and committed alone before any tick of these orders is read (5 Dec 2026). Owner, 5 Dec 2026: "Keep looking for studies".
`gold-recent-search` found one rule that held on its unseen months on mid candles (2025-07 to 2026-12-04: 106 trades, +0.295R, month
t 2.48): M30, an M30 close beyond the last 2-a-side swing with the structure (BOS), a limit 0.5 ATR(14) behind the close alive 6
candles, signals whose next candle opens 07:00-11:59 UTC, stop 3 ATR, 2R, out after 48 candles (`result.json` of that study holds
its exact `g`). Question: do the broker's own bid, ask, commission and financing leave it standing.

## Method (as `gold-auto6-exec`, unchanged)
Every order of the rule from 2025-01-01 to the last tick the probe returns, on the cleaned OANDA mid candles of `gold-robust-search`.
A buy fills when the broker's ASK reaches the limit (a sell: the BID), at the limit or better at an opening gap; stop and target when
the closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.000024 of the price a side) and, on
a buy, financing (0.000148 of the price a night, the broker's triple-swap day). Quotes from `tick-probe.yml` (the demo broker's own
history), its marks passes as in `gold-auto6-exec`.

## Tests
- T1: net R at the ticks > 0 with calendar-month t >= 2, over 2025-01-01 to the end (n reported).
- T2: the same on 2025-07-01 to the end alone (the months the rule was not chosen on): net R > 0.
**PASS = T1 and T2.** Reported: mid vs tick R, entry spread in R, orders with no fill or no quote, buys and sells.

## What a result means
A PASS makes the rule a candidate for a forward paper record (a demo account or paper desk), put to the owner (rule 3). Nothing live
changes by itself.

## Amendment (5 Dec 2026, written and committed alone before any tick of these orders is read)
The method above names `gold-auto6-exec`, which priced MARKET entries. This rule enters with a LIMIT, so its passes are spelled out
here; nothing about the rule, the window or the tests changes.
- **Orders** (`orders.mjs`): every limit the engine's `simulate4` places with its fill at or after 2025-01-01, in the engine's own
  sequence on the mid candles (a filled trade blocks new signals to its exit, an unfilled limit to its expiry), filled on the mid
  candles or not. Gate before any tick: the mid-filled orders are exactly the engine's trades (193 orders, 151 filled on mid,
  +0.2868R each after the $0.30; `simulate4` 151, +0.2868R; `gold-recent-search` `trades()` 151). Median risk $29.36.
- **Pass 1** (marks, tags `bosl-place-N`): the broker's bid / ask when the limit is placed (the open of the candle after the signal,
  up to 60 s before). The broker is not on the candles' price basis (`gold-auto6-exec`'s amendment): b0 = broker mid less the candle
  open there, and the broker limit is the mid limit + b0, rounded to the cent away from the market (a buy down, a sell up). No quote
  = entry unresolved (counted, left out).
- **Pass 2** (fills, tags `bosl-entry-N`): the first broker tick, from the placement to the end of the 6th candle, where the ASK is
  at or below a buy limit (the probe's dir -2) or the BID at or above a sell limit (dir 2), in windows of at most 1,800 s over the
  5-minute candles that come within $0.50 of the limit (the scan ends at the first candle $1.50 through it). Fill A = that tick's
  ask (buy) or bid (sell): the limit or better at a gap. No such tick = no fill at the broker (counted: filled on mid only, on the
  ticks only, both, neither). An order that fills only at the ticks is traded as well; it may overlap the next order.
- **Pass 3** (fills + marks, tags `bosl-exit-N`): stop A - s x D and target A + s x 2D (D = 3 x ATR(14) of the signal candle, as the
  engine); the first closing-side tick through each from the fill tick on, by `gold-auto6-exec`'s `queriesOf` windows and bands;
  the time limit is the close of the 48th M30 candle after the candle that holds the fill tick, and its closing-side quote (up to
  3,600 s before) is read in the same run. Pass 4 (`bosl-dead-N`) only if a time-limit quote is missing.
- **Costs**: commission 0.000024 x A a side, both sides; financing on buys only, 0.000148 x A a night with nights by
  `council/fills.mjs` `nights` (Monday-Friday 22:00 UTC, Wednesday three). All in R of D.
- **Month t**: every calendar month of the period counted (a month with no trade = 0), months by the fill at the ticks, as
  `gold-recent-search`. T2 takes the orders placed from 2025-07-01. More than 10 % of orders unresolved (no placement quote or no
  exit) = INCONCLUSIVE, as `gold-auto6-exec`.
