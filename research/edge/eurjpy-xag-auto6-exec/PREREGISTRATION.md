# Pre-registration: eurjpy-xag-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only**. No order before 2025-01-01 is made or reported; earlier candles are only the engine's warm-up.

## Why, and why no silver

The auto-6 worker files (council-data `research/auto/`, 104 files, read 29 Nov 2026) hold **no silver (xag) result at all**, of any
entry kind, so silver is not priced here. EUR/JPY has 48 results in 28 groups. The two strongest market-entry groups on M5 or above
(no 1-minute rule), each taken as the group's entry with the highest 2025-now t:

- **e1 (primary)** `eurjpy|30m|eg|noctx|mkt|atr|both|against|3|1` (worker 6, lane 6): an M30 engulf (the engine's `eg`) AGAINST the
  200-candle average, entry hour 09-17 UTC; market at the next open, stop 3 x ATR(14), target 1R, out after 48 candles. Worker
  file: n 336, +0.173R after the engine's cost, month t 3.46 (check part n 231, t 2.84).
- **e2** `eurjpy|5m|choch5-|noctx|mkt|atr|long|none|1.5|6` (worker 4, lane 5): an M5 change of character (5 candles a side)
  faded, buys only, ATR(14) in the top 30 % of its last 500; stop 1.5 x ATR, 6R, out after 96 candles. Worker file: n 433, +0.273R,
  month t 3.44 (check part n 304, t 3.05).

Neither is the group of the EUR/JPY engulf-retest sell that passed in `eurjpy-egr-exec` (`egr48`, H1, sells). Doubts written down
first: both are the best of billions of tries on these same years (about one random rule in forty clears the result bar by luck);
e2 buys only, in a EUR/JPY that rose through 2025-26, so part of it may be drift; e2's stop is small (median 11 yen pips), so the
spread and the commission are a larger share of 1R. The question is narrow: do the broker's bid, ask, commission and swap leave
the mid-candle results standing. A PASS only makes a rule a candidate for a forward paper record.

## The rules (unchanged)

`orders.mjs` (`RULES`), the engine's own `sig`, `atr`, `atrPct` on `loadSet6('eurjpy')`. Gate, before any tick: the code gives
exactly the engine's `simulate4` over 2025-01-01 to 2026-11-21 with its EUR/JPY cost (0.010): **e1 332 orders, +0.1614R** (engine
332, +0.1614R); **e2 431 orders, +0.2684R** (engine 431, +0.2684R). One e1 order whose 48 candles run past the cache is left out
(331 counted). Median stop: e1 0.481 yen, e2 0.113 yen.

## The measurement (`council/tick-probe.mjs`, the `usdjpy-auto6-exec` run.mjs with tags `ex6-*`)

Pass 1 (marks, `ex6-entry-N`): the quote at the entry moment (up to 60 s before it); a buy fills at the ask, a sell at the bid: A.
No entry quote = entry unresolved (left out, counted). Pass 2 (fills, `ex6-fills-N`), only after A is known: stop X = A - s x D,
target T = A + s x RR x D (D = the mid risk); the first closing-side tick crossing each level, looked for on 5-minute candles moved
onto the broker's basis (L - b0), windows within 0.02 + 0.01 a day of a level (0.10 inside 20:55-23:04 UTC). Pass 3 (marks,
`ex6-dead-N`, up to 3,600 s back): the closing-side quote at the time limit. A stop books at the tick's price, a target at T.

Net = tick R less the demo's EURJPY commission 0.000045 of the price a round trip (0.0000225 a side) and its swap
(`ctrader/symbols.json`, 27 Nov 2026: a short pays 1.007 pips = 0.01007 yen a night, a long is credited 0.298 pips = 0.00298 yen),
per 22:00 UTC weekday rollover with entry < t <= exit, Wednesday three. Mid R (after the engine's 0.010) beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two rules:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

The verdict line names the primary (e1) first. Reported beside, none a verdict: tick minus mid, entry spread in R, swap in R, each
year, buys and sells, the exit mix, trades open over the 21:00-22:59 UTC break.

One run. No variant of either rule, its stop, target, hours or allowances on these years after the result. Deliverables: `run.mjs`,
the query files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/eurjpy-xag-auto6-exec.test.mjs`.
