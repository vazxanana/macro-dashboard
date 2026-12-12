# Pre-registration: the "Big Shadow" from a trading book, on D1 and H4 (10 Dec 2026)

Written, committed and pushed alone, before `run.mjs` exists and before any trade or outcome of the rule is computed.
Paper research only: nothing here is read by the council, the mirror, the live jobs or the pages, and no live rule changes
whatever the verdict (rule 3). A PASS would only be a lead offered to the owner, with a forward paper record first. Not an
ICT study.

## The rule, in the book's words, and how it is made mechanical

After Alex Nekritin, *Naked Forex*, the "Big Shadow": a candle that makes a higher high AND a lower low than the candle
before it (an outside candle), ideally the widest candle of the last ten, with "room to the left" (no trading in that price
area for the prior seven candles), closing near its extreme; entered with a stop order just beyond the extreme in the close's
direction, stop a few pips beyond the opposite extreme, target the nearest zone; best at a support / resistance zone. The book
trades daily candles.

The book describes a discretionary reading. What follows is ONE mechanical reading, fixed now; a failure says this reading
does not pay on these markets after costs, not that a discretionary trader cannot use the idea.

## Not a duplicate (read before writing)

- `candle-patterns` (daily engulfing, hammer, star patterns on 28 CFDs at a 10-day extreme, next-open entry): no outside-bar
  rule, no close-in-quarter rule, no stop-order entry.
- `gold-key-reversal` (key / outside reversal DAYS on gold): an outside day closing beyond the prior close, entered at the next
  open, gold only, 2008-26 windows; here the close must be in the candle's outer quarter, the candle must have room to the left
  (and in half the tests be the widest of ten), the entry is a stop order beyond the candle, and five other markets are tested.
- `gold-h4-pinbar` (a pin bar at a new 20-candle extreme on gold H4): a wick rule, no outside-bar rule.
- `big-candle-fade` and its variants: FADE a big candle; here a big outside candle is traded WITH its close.
- The owner reports that he already found no edge in the Big Shadow on EUR/USD, GBP/USD and the Nasdaq (his own test, not in
  the repository). Those three are run here as a reported replication only (below), outside the verdict.

Prior: weak. Outside / engulfing / key-reversal candles have failed after costs here in every form tested so far. Said now.

## Data (fixed)

- OANDA mid H1 candles `[t, o, h, l, c]` from the site's keyless candle proxy
  (`https://aureumdesk.co.uk/md/bars?sym=..&tf=1h&from=..&to=..`), 2019-01-01 to the last complete H1 candle starting before
  2026-12-10 00:00 UTC, live candles dropped. `run.mjs fetch <dir>` writes the cache outside git.
- **Judged markets (6)**: `xau` XAU/USD, `xag` XAG/USD, `usdjpy` USD/JPY, `audusd` AUD/USD, `us30` US30 CFD, `spx500` SPX500 CFD.
- **Replication, reported only (3)**: `eurusd`, `gbpusd`, `nas100`. Never in the Holm family, never in the verdict.
- **D1** = 22:00 to 22:00 UTC days built from the H1 candles; H1 candles on Sunday before 22:00 UTC join the Sunday 22:00 day
  (as `gold-h4-pinbar`). **H4** = UTC buckets starting 22 / 02 / 06 / 10 / 14 / 18, Sunday hours before 22:00 into the Sunday
  22:00 candle (as `gold-h4-pinbar`). Short holiday candles are kept as they are.
- **Windows** by the entry time: 2019 is warm-up only; **in sample (IS)** 2020-01-01 to 2023-12-31; **out of sample (OOS)**
  2024-01-01 to 2026-12-09. A trade still open at the data's end is not counted.

## Indicators

- ATR(14) of the signal timeframe: the simple mean of the last 14 true ranges ending with the signal candle.
- **Swings** (zone and target): a swing high at candle s = its high strictly above the highs of the 2 candles before and the 2
  after; known only from the close of candle s + 2. Swing lows mirror.

## The Big Shadow (signal candle i, closed; nothing later is read). Bullish described, bearish mirrors

Candle i with range R = high − low > 0:
1. **Outside**: high(i) > high(i − 1) and low(i) < low(i − 1).
2. **Close near the extreme**: bullish when close(i) ≥ low(i) + 0.75 R (top quarter); bearish when close(i) ≤ low(i) + 0.25 R.
3. **Room to the left**: bullish: low(i) < the lowest low of candles i − 7 … i − 1 (the candle reached a price area not traded
   in the prior seven candles, on the side it rejected); bearish: high(i) > the highest high of candles i − 7 … i − 1.
   (One reading: the extreme on the rejected side, where the support / resistance sits. The other extreme is not tested.)
4. **Widest of ten** (variant W only): R > the range of each of the 9 candles i − 9 … i − 1.
5. **Zone** (variant Z only): bullish: some confirmed swing low among candles i − 100 … i − 8 (confirmed by candle i − 1)
   lies within 0.5 × ATR(14) of low(i); bearish: a swing high within 0.5 × ATR(14) of high(i). Older than the seven-candle
   room window by construction.

## The trade (all streams)

- **Entry**: a buy stop at high(i) + 0.02 × ATR(14) (sell stop at low(i) − 0.02 × ATR), live for the next candle of the
  signal timeframe only (candle i + 1); cancelled if not touched. Resolved on the H1 candles inside candle i + 1: it fills at
  the trigger, or at the H1 open if that open is already beyond the trigger (a gap).
- **Stop** (every trade has one, fixed, never moved): low(i) − 0.1 × ATR(14) for a buy, high(i) + 0.1 × ATR(14) for a sell.
  Risk = |entry fill − stop|.
- **Exits, three streams per configuration**:
  - `zone` (the book's target): the nearest confirmed swing high (for a buy) among candles i − 100 … i − 1 (confirmed by
    candle i) strictly above the entry trigger: the LOWEST such swing high. None in the 100 candles = target at 3R.
    Sell mirrors (the highest swing low below the trigger).
  - `1R` and `2R`: fixed targets at entry ± 1 or 2 × risk.
  - Time exit for all three: at the close of the 20th candle of the signal timeframe counted from the entry candle (the entry
    candle is the first) if neither stop nor target is hit.
- **Managed on H1 candles**: a stop gapped through fills at the H1 open; a target gapped through fills at the H1 open (the
  better price); **stop and target in one H1 candle = the stop**. On the H1 candle in which the entry fills, the stop is
  checked (a touch after the fill is assumed) and the target is not.
- One position at a time per market and stream: the next signal is read only after the exit.

## Costs (in price, charged on every trade, in R of the trade's own risk)

Following `council/fills.mjs` `tradeCost`: one spread a round trip, plus the broker's commission, plus half a spread of
slippage on each market fill (the stop-order entry; a stop or time exit; a target exit is a resting limit and pays none).

| market | spread | commission (round trip, of price) | financing a rollover, of price (long / short) |
|---|---|---|---|
| xau | 0.30 (`spreadOf`, spot) | 0.000024 | 0.000148 (`FIN.xau.long`) / 0 |
| xag | 0.03 | 0.000024 | 0.000149 / 0 |
| usdjpy | 0.01 (1 pip) | 0.000045 | 0 / 0.000112 |
| audusd | 0.0001 (1 pip) | 0.000045 | 0 / 0.000034 |
| us30 | 2.0 points | 0 | 0.000172 / 0 |
| spx500 | 0.5 points | 0 | 0.000172 / 0 |
| eurusd, gbpusd (replication) | 0.0001 | 0.000045 | as `audusd`: 0 / 0.000034 |
| nas100 (replication) | 1.5 points | 0 | 0.000172 / 0 |

Spreads: the demo broker's measured medians (`ctrader/symbols.json` on council-data, 7-10 Dec 2026: xag 0.022, us30 1.6,
spx500 0.3; forex ~0 with commission) rounded UP, gold at the council's $0.30. Commission and financing: the same file's
commission and swap (charges only; a swap credit is counted as 0). Financing = `nights(entry, exit)` (`council/fills.mjs`,
Wednesday triple) × rate × entry price. Net R = gross R − (cost + financing) / risk; the **2× cost** version doubles both.

## Configurations and tests

Configurations: timeframe {D1, H4} × widest-of-ten {W required, not required} × zone {Z required, not required} × exit
{zone, 1R, 2R} = **24 configurations**. The **24 pooled tests** (the six judged markets traded side by side, each with its own
one-position rule) form the Holm family. Per-market rows (24 × 6) are reported, not tested.

## Statistics

- t on calendar-month sums of net R (every month of the window counted, empty months 0; a trade is booked in its exit month;
  pooled = the sum over the six markets each month).
- One-sided p = 1 − Φ(OOS month t) per pooled test, **Holm over the 24**.

## Pass bar (per pooled configuration)

All of:
1. OOS mean net R a trade > 0;
2. OOS month t ≥ 2 and Holm-adjusted p < 0.05;
3. IS mean net R a trade > 0;
4. OOS mean net R at 2× costs > 0;
5. OOS n ≥ 30;
6. OOS mean net R > 0 on at least 4 of the 6 markets.

**Verdict**: PASS when at least one of the 24 configurations passes ("k of 24"); FAIL otherwise. The D1 rows are the book's
case and are named first in the result; H4 is the second case, in the same family. The replication rows (EUR/USD, GBP/USD,
NAS100) are shown beside, never counted. Whatever the result: not a filter, gate, exit or size of any council, Obsidian or
live system.
