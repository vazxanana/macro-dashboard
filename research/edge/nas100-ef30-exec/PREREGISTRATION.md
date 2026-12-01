# Pre-registration: nas100-ef30-exec (1 Dec 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner (1 Dec 2026): "I want guaranteed profit every month, and the lowest drawdown possible", then
"Keep working". No rule can guarantee a month; the bar is used as a screen, and the one unpriced Nasdaq lead that met it on mid
candles is checked at the broker's own quotes before anything else is said about it.

## What was already seen

An auto-6 lead (search 2025-01 to 2025-08, check 2025-08 to now, NAS100 searched with NO cost; worker files of 1 Dec 2026, 19:24
UTC: 984 million tries, 75 leads): group `nas100|30m|ef12|noctx|mkt|atr|both|none|1.5|2`, check n 677, +0.129R, t 4.87; 2025 to
now n 968, +0.114R, t 4.63. It was then PICKED by a screen on 2026 alone, on mid candles with an ASSUMED spread of 2.7e-5 of price
a round trip: 454 trades, +70.1R (+0.155R a trade), no losing calendar month of eleven (weakest: April +1.3R, May +0.2R), worst
drawdown 11.2R; at twice that cost +66.4R with one losing month (May, -0.2R). Two other leads were screened beside it and are NOT
in this study: USD/CAD 15-minute engulf (+100.8R, one losing month, drawdown 20.9R) and USD/CHF 5-minute structure fade (trades
21:00-23:00 UTC only, +59.4R, falls to +17.5R at twice the cost).

Doubts, said before the result: chosen twice on the same year (by the search, then by this screen); every Obsidian rule failed its
2021-2024 holdout (`obsidian-holdout`, 0 of 13); it is the Nasdaq twin of gold g1 (an M30 engulf zone of 12 candles fails, traded
the way of the failure), and g1 earned only on trades held over the 21:00-22:59 UTC break; it has no hour filter, so some entries
fall inside the break, where this broker's NAS100 spread is wide and quotes can be missing; it probably overlaps the Nasdaq rules
already on the Obsidian desk (L8 uses the same M30 failed zone as context).

## The rule and orders

`orders.mjs` (`RULES`, one frozen genome, id `L11`, primary): an M30 engulf zone up to 12 candles old fails (a close through its
far side), market at the next M30 open in the direction of the failure, both sides, no filter, stop 1.5 x ATR(14), target 2R, out
after 24 M30 candles, one position at a time. The engine's own `simulate4` with no cost, **2025-01-01 to 2026-11-21** (the window
of `nas100-leads-exec`), orders taken through its `onTrade` callback. Orders whose time limit runs past the candles on file are
left out. Every order goes to the ticks (no sampling).

## The measurement (the method and code of `nas100-leads-exec`, tags `ne30-*`)

Entry at the demo broker's NAS100 ask (buy) / bid (sell) at the entry minute; stop and target when the closing side reaches them
on the broker's own price basis; else the quote at the time limit. Net = tick R less financing on a buy (0.62 points a night,
Friday three); a sell neither pays nor is credited. Mid R beside it. The functions are imported from
`research/edge/nas100-leads-exec/run.mjs` unchanged.

## Test and verdict

R a trade after financing, t of calendar-month sums, one-sided p (one rule, so no correction): **PASS** mean > 0, month t >= 2,
p < 0.05, at least 100 resolved, exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under 100
resolved; **FAIL** otherwise. Reported beside it, no verdict: 2026 alone (the owner's yardstick) with each calendar month's net R,
the number of losing months and the worst drawdown; by side; trades open over the break; and how many of its 2026 trades were open
at the same time as a trade of the Obsidian desk's other Nasdaq rules (from the desk's stored records). One run. No variant on
these years after the result. A PASS is a candidate for a forward record, never an edge, and never a guarantee of a month; adding
it to the Obsidian desk as a paper rule is a separate step, and anything live needs the owner.
