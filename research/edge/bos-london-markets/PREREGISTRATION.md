# The M30 BOS pullback in London on ten other markets, 2024 to today — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Continue". The rule was chosen on gold only; every
other market is data it never saw. If the idea (a break of structure, then a limit on the pullback, London hours) is real, it
should show on markets like gold; if it is a lucky pick on gold, it should not.

## The rule (frozen)
`gold-recent-search`'s `g` unchanged (M30; an M30 close beyond the last 2-a-side swing with the structure; a limit 0.5 ATR(14)
behind the close, alive 6 candles; signals whose next candle opens 07:00-11:59 UTC; stop 3 ATR, 2R, out after 48 candles).

## Markets, data, costs
EUR/USD, GBP/USD, USD/JPY, AUD/USD, NZD/USD, USD/CAD, USD/CHF, EUR/JPY, silver (the research cache's round trips, `_lib/edgekit.mjs`
`COSTS`; no financing: trades last at most a day and these swaps are small both ways) and the NAS100 CFD (a round trip of 2.7e-5 of
the price, a buy's financing 0.62 a night, as `nas100-recent-search`). OANDA mid M5 from the research cache, cleaned by
`gold-robust-search` `clean()`; the engine skips a trade whose cost is over 0.5R. Main period P = 2024-01-01 to the last candle of
the cache; 2020-2023 reported.

## Tests (on P)
- **T1**: all ten markets' trades together: net R > 0 and calendar-month t >= 2.
- **T2**: at least 6 of the 10 markets have net R > 0.
**PASS = T1 and T2.** Reported per market: n, net R, win, month t, buys and sells, 2020-2023; and the side-flipped twins pooled.
