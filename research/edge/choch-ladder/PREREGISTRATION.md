# The CHoCH ladder on gold: a CHoCH on one timeframe targets the next one up (pre-registered 3 Dec 2026)

The owner's reading (3 Dec 2026): "m15 choch means h1 targets, h1 choch means h4 targets, m5 choch means m15 targets";
entry at the QM after the CHoCH; exit at the target or on a CHoCH against the trade on the entry timeframe.
Written down here before any result is read. A discretionary method tested as ONE mechanical rule; it does not judge
the owner's own selection.

## Data
OANDA mid gold M5 (edgekit cache), 2020-01-01 to 2026-11-21. M15, H1, H4 built from M5 (UTC aligned, closed candles only).

## Structure (line chart of closes)
Per timeframe, a state machine on closes: in an uptrend a close above the running high after a pullback of at least
`1.0 x` the mean absolute close-to-close move of the previous 200 candles is a BO (the pullback's low becomes the
protected HL); a close below the protected HL is a CHoCH down. Mirror for a downtrend. Known at the close of the
breaking candle.

## The trade (three tests, one per rung)
- T1: M5 CHoCH -> target M15. T2: M15 CHoCH -> target H1. T3: H1 CHoCH -> target H4.
- After a CHoCH down on timeframe X: head = the highest close of the leg it ended; QM = the level of the last BO
  (the high the head broke) when it lies between the CHoCH level and the head; else no trade. Sell limit at the QM
  from the CHoCH close, alive 48 candles of X; cancelled by an X close above the head or a CHoCH up on X. Buy mirrors.
- Stop: the highest high from the QM to the CHoCH (the head's wick) + $0.30. Fill on M5 candles; on the fill candle
  only the stop counts.
- Target: the newest confirmed swing low (sell) / high (buy) of the timeframe one step up, known at the CHoCH, beyond
  the entry; at least 1R away, else no trade.
- Early exit: a CHoCH against the trade on X, at that candle's close. One position at a time per test.
- Cost $0.30 a round trip.

## Judging
R a trade after costs; t of calendar-month sums. In sample 2020-2023, out of sample 2024-01-01 to now.
A test passes when out-of-sample mean > 0, n >= 100, month t >= 2 after Holm over three, in-sample mean > 0, and
mean > 0 at twice the cost. One run, no variants on these years.
