# Pre-registration: nas100-eg15-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner's window (28 Nov 2026): **only 2025 onwards**. Candles from 2020 are read only as the
engine's own warm-up (the ATR, its 500-candle rank, the 200-candle average); no order before 2025-01-01 is taken.

## Why

The auto-researcher version auto-6 ran NAS100 at NO cost (owner: futures), so its NAS100 rules are mid-candle figures before
costs. Its most repeated family on 29 Nov 2026 is a NAS100 15-minute engulf with the stop past the signal candle, both sides, in
the early UTC hours: dozens of variants across ten workers clear its bars. Their stops are small (median about 24 index points),
so the broker's spread and its price basis may take a real share. These rules were found on these same years, out of about 39
million auto-6 tries: a PASS is a candidate for a forward record, never an edge.

## The rules (frozen, unchanged)

`orders.mjs` `RULES`: of each of the two groups, the entry with the highest 2025-now t in the auto-6 worker files. 15-minute
candles built from the 5-minute cache the engine's way (`loadSet`), entry at the next candle's open, one position at a time per
rule, buys and sells.

- **f1 (primary)** `nas100|15m|eg|noctx|mkt|cdl|both|with||3`: a 15-minute engulf completes (`egAt`, within 3 candles), entry
  hour 03-07 UTC, the signal candle's close on the trade's side of the 200-candle average, stop 0.1 x ATR(14) past the signal
  candle's far extreme, target 3R, out after 96 candles.
- **f2** `nas100|15m|eg|noctx|mkt|cdl|both|none||4`: the same signal, entry hour 01-07 UTC, no average, target 4R, out after 240
  candles.

Gate, on candles before any tick: `orders()` equals the engine's `simulate4` on the same candles (n and mean R identical;
checked: f1 511 / +0.2916R, f2 841 / +0.2836R). Window: entries 2025-01-01 to 2026-11-21 (the 5-minute cache ends 23 Nov); an
order whose time limit runs past the candles on file is left out (3 of f2). f1 and f2 share most of their entries: they are not
two independent results.

## The measurement (`council/tick-probe.mjs`, the `nas100-eg-exec` method unchanged)

Pass 1 (marks, tag `ne15-entry-<k>`): the quote at each entry moment (looked for up to 60 s before it). A buy fills at the ask,
a sell at the bid: A. No entry quote = entry unresolved (left out, counted). b0 = the broker's mid at that quote minus the
candle's entry open.
Pass 2 (fills, tag `ne15-fills-<k>`), only after A is known: stop X = A - s x D (D = the mid risk), target T = A + s x rr x D;
each looked for on 5-minute candles at L - b0, a candle being "near" within N = 10 points + 1 a day since the entry (25 + 1 a day
inside 20:55-23:04 UTC); the scan ends at a candle through a level by more than 3 x N. The first closing-side tick (bid for a buy,
ask for a sell) through X is the stop, booked at that tick (a gap fills worse); the first closing-side tick through T is the
target, booked at T.
Pass 3 (marks, tag `ne15-dead-<k>`): for orders with neither by the time limit, the closing-side quote at the limit (up to 3,600 s
before it). Exit unresolved = left out, counted.

R on ticks = s x (exit - A) / D. NAS100 pays no commission on this account. **Financing**: a buy pays 0.62 index points a night
held over 22:00 UTC (three on Friday), today's rate for every day; a sell is charged nothing and **credited nothing** (the account
credits 0.181 points a night; not counted, on the side of caution). **Net R = tick R - financing / D.**

## Tests and verdict

Per rule, net R a trade over its resolved orders, t of calendar-month sums; Holm over the two one-sided p values (normal
approximation of the month t).

- A rule **PASSES** with mean > 0, month t >= 2, Holm p < 0.05, at least **100** resolved orders, exit-unresolved at most 10 % of
  the entry-resolved. **INCONCLUSIVE** over 10 % unresolved; **TOO FEW** under 100; **FAIL** otherwise.
- The study's verdict is the primary rule's (f1); f2 is reported with its own verdict, "n of 2".

Reported beside, none of it a verdict: tick R before financing; mid R; tick minus mid; the entry spread in R; financing in R;
2025 and 2026 apart; buys and sells apart; the exit mix; orders open over the 21:00-22:59 UTC break against the rest.

Power and cost, said now: the median risk is about 24 points (f1) and 27 (f2), the tenth percentile 10-12; the demo's usual
NAS100 spread is about 0.8-1 point, so a round trip is near 0.04R a trade on the median and 0.1R on the tightest tenth, before the
price basis and the early-hour spread (not measured here before). The question the study can answer is whether the broker's own
prices keep the mid-candle figure; it cannot answer whether a rule picked out of millions of tries on these years holds forward.

One run. No variant of a rule, window or allowance after the result. Deliverables: `orders.mjs`, `run.mjs`, the mark and query
files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/nas100-eg15-exec.test.mjs`.
