# Pre-registration: gold-auto6-exec (29 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner (28-29 Nov 2026): price the auto-researcher's results at the demo broker's own quotes, **2025
onwards only** ("theres nothing for gold? i was able to select nice trades on gold"). No order before 2025-01-01 is made or reported;
earlier candles are loaded only as the engine's warm-up (ATR(14), its 500-bar rank).

## Why

The auto-6 worker files (council-data `research/auto/`, read 29 Nov 2026) hold 1,611 distinct gold result groups. The two strongest
with a MARKET entry (a limit entry needs another fill method and is left out here), each taken as the group's entry with the highest
2025-now t:

- **g1 (primary)** `xau|30m|ef12|noctx|mkt|atr|both|none|2|6`: an M30 engulf zone up to 12 candles old fails (a close through its far
  side, the engine's `ef`), traded the way of the failure at the next M30 open, buys and sells, no hour / day / trend / volatility
  filter; stop 2 x ATR(14), target 6R, out after 24 candles. Worker file: n 791, +0.177R, month t 4.53 (check part n 559, t 4.07).
- **g2** `xau|5m|bo2any|noctx|mkt|atr|both|none|3|2`: an M5 close beyond the last unbroken 2-a-side swing, entry 01-04 UTC, ATR in
  its top 70 % of the last 500, stop 3 x ATR(14), 2R, out after 96 candles. Worker file: n 588, +0.152R, month t 5.50.

Doubts written down first: both were picked as the best of billions of tries on these same years (about one random rule in forty
clears the result bar by luck); the 30m engulf-failure family is the same idea as `gold-ef24-exec` (H1) and `gold-h4-ef-holdout`
(H4, FAIL on 2007-2020), so g1 may be the same effect found again; g2's 01-04 UTC window sits in gold's thin Asian hours, where the
spread is a larger share of a 5-minute stop. The question is narrow: do the broker's bid, ask, commission and the overnight
financing on a gold buy leave the mid-candle results standing. A PASS only makes a rule a candidate for a forward paper record.

## The rules (unchanged)

`orders.mjs` (`RULES`), the engine's own `sig`, `atr`, `atrPct` on the sets `loadSet6('xau')` builds. Gate, before any tick: the
code gives exactly the engine's `simulate4` over 2025-01-01 to 2026-11-21 with the engine's $0.30 cost: **g1 782 orders, +0.1819R**
(engine 782, +0.1819R); **g2 580 orders, +0.1508R** (engine 580, +0.1508R). One g1 order whose 24 candles run past the cache is left
out (781 counted). Median stop: g1 $20.95, g2 $14.20.

## The measurement (`council/tick-probe.mjs`, the `nas100-eg15-exec` method, unchanged)

Pass 1 (marks, tags `ga6-entry-N`): the quote at the entry moment (up to 60 s before it). A buy fills at the ask, a sell at the bid:
A. No entry quote = entry unresolved (left out, counted). Pass 2 (fills, tags `ga6-fills-N`), only after A is known: stop X = A - s x D
(D = the mid risk), target T = A + s x RR x D; the first closing-side tick crossing each level, windows of at most 1,800 s over the
5-minute candles that come within N of a level (N = W = $0.50 plus $0.25 a day since the entry, W_BREAK = $2.50 inside 20:55-23:04
UTC); a level on the broker is looked for on candles at L - b0 (b0 = broker mid minus candle open at the entry). Pass 3 (marks, tags
`ga6-dead-N`, up to 3,600 s back): the closing-side quote at the time limit for orders with neither level reached. A stop books at
the tick's price (a gap fills worse), a target at T. Exit unresolved = left out, counted.

R on ticks = s x (exit - A) / D. After costs = minus 2 x 0.000024 x A / D (commission) minus, on a buy only, `nights` (every 22:00 UTC
weekday with entry < t <= exit, Friday three) x 0.000148 x A / D (`council/fills.mjs` `FIN.xau.long`). A sell is neither charged
nor credited financing. Mid R (after the engine's $0.30) beside it.

## Test and verdict

Per rule, R a trade after costs, t of calendar-month sums, one-sided p, Holm over the two rules:

- **PASS**: mean > 0, month t >= 2, Holm p < 0.05, at least 100 resolved orders, exit-unresolved at most 10 % of the entry-resolved.
- **INCONCLUSIVE**: exit-unresolved over 10 %. **TOO FEW**: under 100 resolved. **FAIL** otherwise.

The verdict line names the primary (g1) first. Reported beside, none a verdict: before costs, tick minus mid, entry spread in R,
financing in R, each year, buys and sells, the exit mix, trades open over the 21:00-22:59 UTC break.

One run. No variant of either rule, its stop, target, hours or allowances on these years after the result. Deliverables: `run.mjs`,
the query files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/gold-auto6-exec.test.mjs`.
