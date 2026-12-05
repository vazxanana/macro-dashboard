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
