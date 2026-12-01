# Pre-registration: usdcad-eg15-exec (1 Dec 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker tick
of these orders is read**. Owner (1 Dec 2026, "do it"): price the USD/CAD 15-minute engulf lead at the demo broker's own quotes
before deciding on it. The owner's yardstick: 2026 alone, after costs, every month and the drawdown.

## Why

One lead of the auto-6 worker files (recorded 29 Nov 2026), `usdcad|15m|eg|noctx|mkt|atr|both|with|2|0`: an M15 engulf, entry
09-17 UTC on Monday-Friday, on the side of the 200-candle average; market at the next open, stop 2 x ATR(14), NO target, out after
240 candles. Worker file: n 379, +0.438R after the engine's cost, t 4.42. A screen on mid candles put its 2026 at about +100R with
one losing month and a 20.9R drawdown.

Doubts: one of billions of tries on these years; it has no target, so it lives on time exits held up to 60 hours over several
daily breaks; financing is assumed (the demo's USD/CAD swap is not on file); a rule with the 200-candle average in a trending
USD/CAD may be the trend.

## The rule (unchanged)

`orders.mjs` (`RULES` e1), equal to the engine's `simulate4` with its USD/CAD cost (0.00007) over 2025-01-01 to 2026-11-21:
**375 orders, +0.4323R** (engine identical). Orders whose time limit runs past the cache are left out (371 counted).

## The measurement (the `usdcad-auto6-exec` run.mjs with no target, tags `uce-*`)

Entry at the broker's USDCAD ask / bid at the entry moment (up to 60 s before); the stop on the closing side (windows within 0.0002
+ 0.0001 a day of the level, 0.001 inside 20:55-23:04 UTC, on the broker's basis); else the quote at the time limit. Net = tick R
less commission 0.0000225 of the price a side and an ASSUMED financing of 0.5 pip (0.00005) a night on either side, Wednesday
three. Mid R beside it.

## Test and verdict

R a trade after costs, t of calendar-month sums, one-sided p: **PASS** mean > 0, month t >= 2, p < 0.05, at least 100 resolved,
exit-unresolved at most 10 %; **INCONCLUSIVE** exit-unresolved over 10 %; **TOO FEW** under 100 resolved; **FAIL** otherwise.
Reported beside it, no verdict: 2026 alone (net R by month, losing months, worst closed drawdown), by side, by year, trades open
over the 21:00-22:59 UTC break. One run. No variant on these years after the result.
