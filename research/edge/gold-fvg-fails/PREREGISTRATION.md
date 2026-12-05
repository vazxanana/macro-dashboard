# Gold: "price coming from an FVG normally fails" — pre-registration

Written and committed alone before any result of this question was computed (5 Dec 2026). Owner, 5 Dec 2026: "Price coming from
fvg normaly fails", then "Study it". He did not choose between the two readings shown to him, so both are tested here, each with
its own verdict.

## Data and costs
OANDA mid M5 gold, 2020-06 to 4 Dec 2026 (the caches of `m15-move-gold`); M15, H1, H4 built from them in UTC buckets. Trades from
2020-07-01; in sample 2020-07 to 2023-12, out of sample 2024-01 to 2026-12-04. Costs 0.30 a trade plus the long-side financing of
`obsidian-holdout` (`COSTS.xau`, `nights()`). Stops and targets checked on M5 highs / lows; both in one M5 candle = stop; out at the
close 24 hours after entry otherwise. One unit a trade.

## Reading A: a turn off an FVG fails
- **M15 FVG**: candles i-2, i-1, i; up when low[i] > high[i-2] (gap high[i-2] to low[i]), down when high[i] < low[i-2]; kept when
  the gap is at least 0.2 x ATR(14) of M15 at candle i.
- **Event**: the first M5 candle after candle i closes that trades into the gap, within 96 M15 candles (24 h); a gap never touched
  in that time gives no event.
- **The respect trade** (what the owner says fails): for an up-FVG, buy at the gap's top (the M5 open if it opens below it), stop
  0.30 under the gap's bottom, target the highest high from candle i-1 to the touch (the end of the push that left the gap);
  taken when the target is at least 1R away. Down-FVG the mirror.
- **Tests (A)**: A1 before costs the respect trade's mean R < 0 with month t <= -2 in sample; A2 the same out of sample.
  **Reading A holds = A1 and A2.** Reported: after costs, the stop rate, buys and sells, H1 FVGs the same way.

## Reading B: a push that leaves FVGs into a zone fails there (the zone holds)
- **Zones**: H1 and H4 engulf zones (`zones()` of `obsidian-m15-target`), made within the last 480 candles of their timeframe,
  untouched since they were ready.
- **Event**: the first M5 candle that trades into such a zone after it is ready.
- **Arrival**: FVG arrival when at least one M15 FVG (as above) in the direction of the approach (down for a demand touch, up for
  a supply touch) closed in the 8 M15 candles (2 hours) before the touch; else a quiet arrival.
- **The zone trade**: for a demand, buy at its top (the M5 open if it opens below), stop 0.30 under its bottom, target 2R; supply
  the mirror. Zones whose stop distance is over 3 x ATR(14) of their own timeframe are left out (reported).
- **Tests (B)**: B1 FVG arrival beats quiet arrival after costs, Welch t >= 2; B2 FVG arrival beats quiet arrival in both periods;
  B3 the FVG-arrival trades alone: mean net R > 0 with month t >= 2. **Reading B holds = B1, B2 and B3.**
  Reported: H1 and H4 apart, the hold rate (target before stop), before costs.

## What a result means
These describe gold's behaviour; neither becomes a bot rule without the owner (rule 3). Reading A holding means turns off M15
gaps lose before costs (do not trade them). Reading B holding means a fast push into a fresh H1 / H4 zone is a better zone trade
than a slow one. A reading that does not hold does not judge the owner's eye. No variant is tried on these years. No owner's trade
or level is written here.
