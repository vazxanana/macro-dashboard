# Pre-registration: nas100-l9l10-exec (1 Dec 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner (1 Dec 2026, "Do what u think is the best"): the two paper rules added to the Obsidian desk
that day (L9, L10) are checked at the broker's own quotes before anything else is said about them.

## What was already seen

Both are auto-6 results (search 2025-01 to 2025-08, check 2025-08 to now, NAS100 searched with NO cost) that were then PICKED on
2026 alone: of the researcher's results they were the two that lowered the drawdown of the owner's minimum-20R-a-month
combination search. On the Obsidian desk's 2026 records after an ASSUMED 1.5-point round trip:

| Rule | Group | 2026 n | R a trade | Total | Worst drawdown |
|---|---|---:|---:|---:|---:|
| L9 (primary) | nas100\|5m\|egr48\|noctx\|mkt\|atr\|both\|with\|3\|2 | 170 | +0.342 | +58.2R | 5.8R |
| L10 | nas100\|15m\|ef24\|noctx\|mkt\|cdl\|short\|none\|\|3 | 188 | +0.250 | +47.0R | 8.3R |

Doubts, said before the result: chosen twice on the same year (by the search, then by the combination search); every Obsidian
rule failed its 2021-2024 holdout (`obsidian-holdout`, 0 of 13) and so did L8 / L6 (`nas100-leads-holdout`); L10 enters at
21:00-05:00 UTC, so many of its entries sit in or next to the 21:00-22:59 UTC break, where this broker's NAS100 spread is wide and
quotes can be missing, and its stop is the signal candle (small), so the spread is a large share of its risk; L9 trades 02-05 UTC
on a 3 ATR stop, where cost should matter less. L9 is primary because its stop is the wider one.

## The rules and orders

`orders.mjs` (`RULES` = `council/edge-desks-2.mjs` `OBS_NEW`, the frozen genomes; a test compares): the engine's own `simulate4`
with no cost, **2025-01-01 to 2026-11-21** (the window of `nas100-leads-exec`), orders taken through its `onTrade` callback. Orders
whose time limit runs past the candles on file are left out. Every order goes to the ticks (no sampling; both rules are under 600).

## The measurement (the method and code of `nas100-leads-exec`, tags `nx-*`)

Entry at the demo broker's NAS100 ask (buy) / bid (sell) at the entry minute; stop and target when the closing side reaches them
on the broker's own price basis; else the quote at the time limit. Net = tick R less financing on a buy (0.62 points a night,
Friday three); a sell neither pays nor is credited. Mid R beside it. The functions are imported from
`research/edge/nas100-leads-exec/run.mjs` unchanged.

## Test and verdict

Per rule, R a trade after financing, t of calendar-month sums, one-sided p, Holm over the two: **PASS** mean > 0, month t >= 2,
Holm p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under
100 resolved; **FAIL** otherwise. Reported beside it, no verdict: 2026 alone (the owner's yardstick), by side, and trades open
over the break. One run. No variant on these years after the result. A PASS is a candidate for a forward record, never an edge;
both rules stay paper only on the Obsidian desk whatever the result, until the owner says otherwise.
