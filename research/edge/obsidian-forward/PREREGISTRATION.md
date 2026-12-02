# Obsidian live set: a forward record (pre-registered 2 Dec 2026)

Owner, 2 Dec 2026: "i want to improve the bot", "do all". Every Obsidian rule was chosen on 2026 itself, and all thirteen
failed their 2021-2024 holdout (`research/edge/obsidian-holdout`, 0 of 13). No further look at 2026 or earlier can say
whether the live set works. Only trades made after the choice can. This file fixes how that record is read, before any
of its trades exists.

## What is counted

- **Rules** (the set sent to the live account on 2 Dec 2026, frozen here): `g1`, `g2`, `g3` (gold), `j1`, `j2` (USD/JPY),
  `f1`, `l8`, `l9` (Nasdaq 100). A rule switched on or off later does not change this list.
- **Records**: the Obsidian desk's own records (council-data `obsidian/desk.json`, written by the tracker from closed
  candles) of those rules, filled at or after **2026-12-03 00:00 UTC**, closed, with a finite R. A Nasdaq record filled
  at 20:00-23:59 UTC is left out (the live account never sends it). Nothing filled before the start is ever counted.
- **Cost**, fixed now, taken off every trade as cost / |entry - stop| in R: Nasdaq 0.000054 of the entry price (twice the
  demo broker's measured quoted spread, no commission), gold $0.20 a round trip (measured spread and commission),
  USD/JPY 0.0081 (0.81 pip, measured), USD/CAD is not in the set.
- One number: the mean net R a trade of the whole set (the "book"). Rules are listed one by one for reading only: no
  rule gets a verdict (eight rules, few trades each).

## How it is read

- t = the mean of the UTC-day sums of net R divided by its standard error (trades of one day share that day's move).
- Under **50** closed trades: "too few".
- Checkpoint at **150** trades: mean > 0 and day t >= 2 = "holds so far"; mean <= 0 = "fails so far"; else "not shown".
- Checkpoint at **300** trades: mean > 0 and day t >= 2 = "confirmed forward"; mean <= 0 = "fails"; else "not shown".
- The first checkpoint reading that says "fails" or "confirmed forward" stands. Nothing is re-read on another split,
  another start date or another cost.
- No band from the 2026 history is drawn: that history chose the rules, so it is not an honest expectation.

## Limits, said now

The desk's records are a paper reading of each rule on OANDA candles, not the live account's fills; live orders go out
seconds to minutes later at the broker's price. The live account's own results (booked by the bot per trade since
2 Dec 2026) are the truer record and will be shown beside this one when there are any; this record exists because the
paper desk never stops. Paper research only: it changes no rule, size, switch or trade.
