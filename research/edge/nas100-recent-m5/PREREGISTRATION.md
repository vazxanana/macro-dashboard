# Nasdaq 100, 2024 to today, M5: the structure grid one timeframe down — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "focus only on nasdaq and gold", "Focus only 2024
onwards", "Keep going, find more studies". `nas100-recent-search` ran the structure grid on the Nasdaq's M15-H4 (FAIL) and
`gold-recent-m5` ran it on gold M5 (FAIL, no rule passed discovery); the Nasdaq's M5 was never run. This copies `gold-recent-m5`
onto the Nasdaq. It is the second search of the Nasdaq on this split: its finalists face the same Holm bar, and that two searches
were run is written in the result. Doubt written first: the Nasdaq rose strongly through 2024-2026, so a rule that mostly buys can
look good for that reason alone; sells must not lose. On M5 the cost is a larger share of a small stop.

## Periods, data, costs
As `nas100-recent-search`: OANDA mid M5 NAS100 (research candle cache `nas100/5m-<year>.json.gz`), cleaned by
`gold-robust-search`'s `clean()`; discovery D = 2024-01-01 to 2025-06-30 (the discovery run reads no candle from 2025-07-01 on),
confirmation C = 2025-07-01 to the cache's last candle. Costs: a round trip of 2.7e-5 of the price, a buy's financing of 0.62 a
night (nights by `council/fills.mjs`); twice both for T2. The engine takes no trade whose cost is over 0.5R. Every trade has a stop.

## The grid (4,968 rules)
`gold-recent-m5`'s grid on the Nasdaq: timeframe M5 only; the same 23 triggers of `gold-robust-search` (engulf; EG return, EF,
EF return with life 12 / 24 / 48; BO / BOS / CHoCH on 2-, 3-, 5-a-side swings; 20- and 50-candle sweeps and breakouts); location
none or inside a standing M15 engulf zone of the same side (life 24); trend none or with the 200 average; entry the next open or a
limit 0.5 ATR behind for 6 candles; stop 1.5 ATR, 3 ATR or beyond the signal candle; 1R, 2R, 3R; entry hours any, 07-12, 12-17
UTC; out after 96 candles (8 hours).

## Selection on D and tests on C
`gold-recent-search`'s, unchanged. D: at least 100 trades, mean net R > 0, calendar-month t >= 2.5, sells net R >= 0 on at least
20; finalists by month t, at most one a family (timeframe + trigger kind), at most 5; committed before the confirmation run.
C: T1 net R > 0, month t >= 2, one-sided p Holm-adjusted over the finalists < 0.05; T2 at twice the cost and financing net R > 0;
T3 sells net R >= 0 on at least 10. **A finalist HOLDS with T1, T2 and T3.** Reported: how many rules and how many side-flipped
placebo twins pass D, buys and sells apart, and 2020-2023 (context only, not a test). If no rule passes D, the search reports that
and stops (no month of C is read). No variant is tried on these years after the run. A rule that HOLDS is a candidate for a
forward paper record put to the owner (rule 3); nothing live changes by itself.
