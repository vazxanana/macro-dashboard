# The owner's structure reading as a rule: pullback, ChoCh, entry at the QM (pre-registration)

Written 2 Dec 2026, before any result. Committed alone first. Paper research only: nothing live changes, whatever the result.

## Why

The owner taught his way of marking structure on 1 Dec 2026 (CLAUDE.md, "How the owner marks market structure") and asked to keep
learning it. A hand count on three weeks of gold gave 14 setups: far too few to say anything. `structure-map` found plain structure
events at about zero before costs. This asks whether the owner's composite (a higher-timeframe move, its pullback read one timeframe
down, a ChoCh, then the QM) is different. It is a discretionary method written down as ONE mechanical reading: a fail here does not judge
the owner's own choice of setups.

## The reading (fixed)

- **Move of the timeframe above** (swings 3 candles a side, closed candles only): a close beyond the last unbroken swing with the trend
  is a BO and the protected level becomes the origin of the broken leg (the extreme between the broken swing and the break). The
  direction turns only on a close beyond the PROTECTED level (a ChoCh); a close through an inside swing is the pullback, not a turn.
- **Pullback on the timeframe below** (swings 2 a side): from the move's running extreme to the head (the deepest point since).
  A new extreme starts the pullback again.
- **ChoCh**: the first close, after the head, beyond the last swing against the move inside the pullback. Needs a QM.
- **QM**: the last swing with the move inside the pullback, before the head and not beyond it (for a buy: the low before the last low).
- **Stop**: past the head by one round-trip cost. **Target**: the extreme the pullback started from. No trade when the risk is under
  twice the cost. Out at the close after 240 candles of the pullback's timeframe. One setup a head; one order or position at a time per
  market, chain and entry.
- **Entries**: L = a limit at the QM for 48 candles of the pullback's timeframe, cancelled when the head or the target trades first
  (on the fill candle only the stop counts). C = once price has traded into the zone (QM to head), the first M5 ChoCh (swings 2 a side,
  a close beyond the last swing against the trade formed since the zone was entered... or in the 40 candles before) whose candle CLOSES
  inside the zone; entry at that close; chain H4 → H1 only (H1 → M15 would need M1). M = market at the ChoCh candle's close (a control:
  does waiting for the QM add anything).
- Fills, stops and targets are read on 5-minute candles; a stop and a target in one candle is the stop; a gap through the stop fills at
  the open.

## Data and tests

OANDA mid 5-minute candles (the shared cache), every higher timeframe built from them; markets xau, nas100, usdjpy, usdcad; entries
2025-01-01 to the end of the cache; costs = the shared table (Nasdaq 2.7e-5 of price). Streams: chain (H4 → H1, H1 → M15) x entry
(L, M, and C for H4 → H1) = 5, each per market and pooled = 25 tests, Holm over all.

**A stream holds** only with n >= 100, mean R after costs > 0 in 2025 AND in 2026, month-sum t >= 2 and Holm p < 0.05.
Reported beside it, no verdict: before costs, the share of setups that fill, L against M (Welch t), 2026 alone (total R, losing
months, worst drawdown). One run; no variant on these years.
