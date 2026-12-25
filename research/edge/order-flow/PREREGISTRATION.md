# Order flow on gold, the Nasdaq 100 and Bitcoin (written 25 Dec 2026, before any flow data was downloaded)

**Why.** The owner: "Try using orderflow". Earlier volume studies here (`gold-absorption`, `gold-volume-spike`, `volume-premium`) used a count
of price updates, which has no side. This one uses data that says which side was active.

**Data, free, 1 Jan 2020 to the last complete day before the run.** 5-minute candles built from:

| Source | Price traded | Flow | What the flow is |
|---|---|---|---|
| GQ | Dukascopy XAU/USD, bid and ask | size offered on the bid minus size offered on the ask, summed over the quotes | quotes, NOT trades: who waits, at one bank |
| NQ | Dukascopy USA 100 index CFD, bid and ask | the same | the same |
| GP | Dukascopy XAU/USD | market buys minus market sells of PAXG/USDT (a gold token) on Binance, from its listing | real trades, a thin market beside COMEX |
| BT | Binance BTC/USDT perpetual | market buys minus market sells of that contract | real trades, a deep market |

COMEX and CME futures flow is paid data and is not used. Binance's gold perpetual (XAUUSDT) has about a year only: reported, not tested.

**Signals**, at the close of a 15-minute candle. N = the candle's net flow; z = N against its own mean and deviation over the 1,920 candles before it.
- **S1 follow**: |z| >= 2 and the candle closed in the flow's direction: trade with it.
- **S2 absorption**: |z| >= 2 and the candle closed against the flow: trade with price, against the flow.
- **S3 divergence**: the candle makes the highest high of the last 16 candles while net flow over those 16 is negative: sell. Mirrored: buy.

**Trade.** Entry at the next 5-minute open, stop 2 x ATR(14 candles of 15 minutes), target 2R, out after 4 hours. Stop first when a candle holds
both; a gap fills at the open. One trade at a time per test. Gold and the Nasdaq: entries 01:00 to 16:45 UTC (always flat before 21:00).
Costs: gold and the Nasdaq buy the ask and sell the bid of the data, plus $0.10 / 0.5 points of slippage a side; Bitcoin 0.06 % a side.
Double costs are reported: every cost, spread included, charged twice.

**F, flow as a filter on the gold breakout** (`gold-vol-breakout` T1, unchanged, its own $0.60 cost, on the mid price of the same data):
net flow over the 12 five-minute candles before the fill candle, on the trade's side ("with") or not ("against"). Two tests, GQ and GP:
with minus against, net R a trade, Welch t.

**14 tests**: S1, S2, S3 on four sources, F on two. In sample 2020-2023, out of sample 2024 to now.
**S passes** when, out of sample: net > 0, t on calendar-month sums >= 2, Holm p < 0.05 over the 14 (one-sided), net > 0 at double costs, more than 38 of
40 random-entry runs beaten (same number of trades, random allowed candle and side, same exits and costs); and in sample net > 0; n >= 100 in each.
**F passes** when the difference is above zero in both periods, its t out of sample is >= 2, Holm p < 0.05 and "with" is above zero after costs.

Nothing is tuned after the run. A pass is a candidate for a forward paper record by the owner's decision; no live rule, size or stop changes.
Bitcoin is here because its flow is the best free one, not because the desk trades it.

## Amendment 1 (25 Dec 2026, after download trouble, before any signal, trade or result was computed)

Dukascopy answers only a few files a minute, so its ~7,000 minute files cannot be read. Changed for that reason only:
- **Prices** of gold and the Nasdaq come from the desk's own feed (OANDA mid, 5 minutes) for all their tests. Round-trip cost: $0.60 for gold (as in
  the breakout studies), 2 points for the Nasdaq; double costs double it.
- **GQ and NQ flow** come from Dukascopy's hour files (one a month and side). Their candles become 1 hour: the score looks back 480 hours, ATR is 14
  hours, S3's window stays 16 candles, trades still end after 4 hours. The filter F-GQ reads the last full hour before the fill.
- If those files cannot be read, GQ and NQ are reported as **not tested**; the count for Holm stays 14 (stricter, never easier).
- Bitcoin and the gold token (BT, GP) are unchanged apart from the gold price source.
