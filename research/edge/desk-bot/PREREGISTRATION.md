# Desk bot: three plain strategies in one paper bot (written 22 Dec 2026, before any run)

**Why.** The owner asked for a bot "made like" an open-source one (freqtrade): strategies, a timed profit ladder, a trailing stop, a
limited number of slots and "protections" that pause it. The engine is written here from the published ideas; none of that project's code is
used. This study says what its default settings would have done, before it starts its paper record. It is not a search: one setting, run once.

**Data.** The desk's OANDA mid candles, 4 hours, from January 2019 (2019 warms the averages up); trades from 1 Jan 2020 to the run date.
Markets: gold, EUR/USD, GBP/USD, USD/JPY, AUD/USD, USD/CAD, Nasdaq 100, S&P 500.

**Strategies** (a signal is read at a candle's close, the trade opens at the next candle's open; the settings are the textbook ones):
1. *Trend cross*: the 20 average crosses the 50 average, on the side of the 200 average, with ADX 14 at 20 or more. Leaves when they cross back.
2. *Pullback*: RSI 14 comes back over 40 while price and the 50 average are above the 200 average (under 60 for a sell, mirrored).
3. *Breakout*: a close beyond the highest / lowest of the last 40 candles, on the side of the 200 average.

**Management, the same for all.** Stop 2.5 x ATR 14 from the entry, never moved away. Profit ladder: out at 3R; after 30 candles at 2R; after 60
at 1R; after 120 at 0R or better. Trail: once 1.5R was reached, the stop follows 1R behind the best price, from the next candle. When one candle
holds both the stop and the target, the stop counts. A gap fills at the open.
**Money.** 0.5 % of the account a trade; at most four trades at once, one a market. If two strategies fire on one market, the first in the list.
**Protections.** Two candles off a market after a trade; four losing stops within 60 candles pause everything for 30; a market with four trades or
more in 180 candles that together lost is off for 60; a fall of 6R from the peak over the last 120 candles (eight trades or more) pauses everything for 60.

**Costs.** The desk's round-trip cost of each market (`COSTS`, S&P 500 0.4 points, Nasdaq 1.0) plus financing each night held: gold buys the
measured 0.0148 %, everything else 0.008 % on both sides (an assumption, on the high side). In R, off every trade.

**Judged on.** In sample 2020-2023, out of sample 2024 to now. Average R and t, the t taken over months (trades of one month overlap). The bot is
called promising only if the out-of-sample average is above zero after costs with a monthly t of 2 or more and the in-sample average is above zero
too. Anything else: "no edge shown". Each strategy, and the same bot with the protections off, is reported beside it, for information, not to choose from.
**What follows.** Whatever the answer, the bot may run on PAPER as an example of how such a bot works, with this result shown beside it. No order, no
demo account, no council use.
