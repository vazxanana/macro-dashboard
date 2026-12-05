# The M30 BOS pullback in London: does it work only when gold moves a lot? — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Keep going". The rule made money on 2024 onwards
and lost on 2020-2023 (-0.063R); its neighbours behave the same; it does not work on ten other markets. One explanation fixed now:
it works when gold's daily range is large against its own past (2024-2026 had gold's widest daily ranges), and not otherwise. If
that holds on years the rule was never chosen on, the forward record can be read with it; if not, the recent result is less
likely a regime and more likely chance.

## The rule, data, costs
The frozen rule (`gold-bos-london-exec/orders.mjs` `G`), `gold-robust-search`'s loader, engine and `trades()` (cleaned OANDA mid M5
gold with the extra file to 2026-12-04; $0.30 a trade, the 0.5R cost skip, a buy's financing).

## The regime (known at the signal)
V = gold's 14-day ATR of daily candles divided by the close, on the last complete daily candle before the trade's fill; its
percentile among the previous 500 such values. **High** = percentile >= 0.5, **low** = below. Secondary (reported, not tested): the
close above / below its 200-day average, and V in thirds.

## Periods and tests
E = 2010-01-01 to 2019-12-31, F = 2020-01-01 to 2023-12-31 (both before the rule's choice months; never split this way before);
2024-01-01 to 2026-12-04 reported.
- **T1**: high-V net R a trade > low-V net R a trade, in E and in F each.
- **T2**: high minus low over E and F together: Welch t >= 2.
- **T3**: high-V net R > 0 in E and in F each.
**PASS = T1, T2 and T3.** A PASS gives the forward record a reading (expect the rule to work only when V is high); it changes no
rule (rule 3).
