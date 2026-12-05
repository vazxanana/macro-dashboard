# Gold: a rule that holds in every period — pre-registration (family 2, published gold effects)

Written and committed alone before any result of this family was computed (5 Dec 2026), beside family 1 (PREREGISTRATION.md).
The effects come from published work, not from these candles, so each is tested as written on every period; nothing is chosen.
Sources (abstracts and summaries; the PDFs were not read): Moskowitz, Ooi & Pedersen 2012 and Hurst, Ooi & Pedersen 2017 (trend);
Blose, Gondhalekar & Kort 2018, Donati & Jung 2019 (gold rises in Asian hours, falls in US hours); Caporale, Gil-Alana & Plastun
2021 (gold reverses after abnormal days); Blose & Gondhalekar 2013 (weekend / Monday weakness, weak evidence).

## Data, costs, stops
OANDA mid M5 gold, research candle cache, 2009 warm-up. Days are UTC days; daily ATR(20) and the 20-day standard deviation of daily
close-to-close returns use only days closed before the entry. Every trade has a stop (rule 1), checked on M5 candles: stop first if
a candle reaches it. Exit at the stop or the rule's exit time (the open of the first M5 candle at or after it). $0.30 a trade plus a
buy's overnight financing (`FIN.xau.long`, nights held). Net R = (exit - fill) x side, minus costs, over the stop distance.

## The seven rules
- **A1, A2 trend**: at the first M5 open at or after Friday 20:00 UTC, the side = the sign of the close then minus the daily close
  63 (A1) or 252 (A2) trading days before. Stop 2 x daily ATR(20). Exit at the next Friday 20:00 UTC (a new trade then).
- **B1 Asian hours long**: buy at the first M5 open at or after 22:00 UTC, Sunday to Thursday; exit at 12:00 UTC the next day. Stop
  1 x daily ATR(20).
- **B2 US hours short**: sell at 12:00 UTC, Monday to Friday; exit at 20:00 UTC the same day. Stop 1 x daily ATR(20).
- **C1, C2 reversal after a large day**: when a UTC day's close-to-close return is beyond 2 (C1) or 2.5 (C2) times the 20-day
  standard deviation, trade the other way at the next day's first M5 open; exit 24 hours later. Stop 1 x daily ATR(20).
- **D1 Monday short**: sell at the first M5 open at or after Friday 20:00 UTC; exit at Monday 20:00 UTC. Stop 1 x daily ATR(20).

## Tests (after costs), per rule
- T1, 2010-2019: mean net R > 0 and calendar-month t >= 2 (every month counted, an empty one as 0).
- T2, 2020-2024: mean net R > 0. T3, 2025-01-01 to 2026-12-04: mean net R > 0.
- T4, 2010 to 2026-12-04: one-sided p of the month t, Holm-adjusted over the seven rules, < 0.05.
- T5, 2010 to 2026-12-04 at twice the cost and financing: mean net R > 0.
**A rule HOLDS with T1 to T5.** Reported: n, win rate, net R and month t per period and per year, buys and sells apart for A.

## What a result means
A rule that HOLDS is a candidate for a forward paper record, put to the owner (rule 3). Nothing live changes by itself. No variant
(other hours, lookbacks, thresholds, stops) is tried after the run.
