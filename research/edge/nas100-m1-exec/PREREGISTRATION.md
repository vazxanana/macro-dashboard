# Pre-registration: nas100-m1-exec (3 Dec 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (3 Dec 2026): "Do broker real quote" for the Obsidian rule M1, live since 3 Dec.

## Why

M1 (`council/edge-desks-2.mjs` `OBS_QM`, frozen genome) was found by the auto-7 search on 2025-26 mid candles before costs and was
never priced at the broker. The live account sends it as a MARKET order when the desk records the fill, so the broker test is the
`nas100-leads-exec` method: entry at the demo broker's NAS100 ask at the mid fill time, stop and target at the same distances from
that price, closed when the broker's bid reaches them, else at the quote at the time limit.

Doubts written first: found among millions of tries on these same years; buys only in a rising Nasdaq; a 4-candle hold on M5 with a
stop past the head is small, so the spread and the broker's price basis may take a large share.

## The rule (unchanged)

`orders.mjs`: the engine's `simulate7` with the frozen genome, cost 0, 2025-01-01 to 2026-11-21; orders whose time limit runs past
the candles on file are dropped. Gate: the orders equal the engine's own count and mean (printed by `node orders.mjs`).

## Measurement and verdict

`run.mjs` = `nas100-leads-exec`'s functions unchanged (tags `m1x-entry`, `m1x-fills`, `m1x-dead`); financing 0.62 points a night on
a buy. Net R a trade after financing, t of calendar-month sums. **PASS**: mean > 0, month t >= 2, n >= 100, exit-unresolved <= 10 %.
INCONCLUSIVE over 10 % unresolved; TOO FEW under 100; FAIL otherwise. Reported beside: mid R, tick minus mid, 2026 alone, exits.
One run; no variant on these years after the result.
