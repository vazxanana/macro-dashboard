# Twelve strategies and 22 equations from two short videos (result)

**Verdict: none of the twelve holds.** Sixteen tests on eleven strategies: no edge in any. The twelfth (market making) cannot be tested with our data. Best of them: the 20 / 50
average cross on daily candles, +0.46R a trade since 2024 (n 66, monthly t 1.37), positive before 2024 too (+0.18R, t 0.75) and better than 96 % of random entries, but
far too few trades to tell from luck.

Run 22 December 2026 as written in `PREREGISTRATION.md` (committed first). The videos give one entry rule each and no stop, exit, market or timeframe: those
are ours, the textbook choice, not tuned. After costs and financing. In sample 2020-2023, out of sample 2024 to now.

| # | Strategy | Candles | Trades 2020-23 | Average | t | Trades 2024 on | Average | t | Better than random |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Trend following, EMA 20 / 50 | daily | 99 | +0.18R | 0.8 | 66 | +0.46R | 1.4 | 96 % |
| 1 | same | 4 hours | 606 | +0.07R | 0.9 | 471 | +0.08R | 0.8 | 97 % |
| 2 | Breakout of 20 | daily | 178 | +0.07R | 0.6 | 139 | +0.03R | 0.2 | 71 % |
| 2 | same | 4 hours | 1,110 | −0.05R | −0.7 | 751 | +0.08R | 1.2 | 81 % |
| 3 | Bollinger reversion | daily | 279 | −0.07R | −0.9 | 199 | +0.06R | 0.8 | 91 % |
| 3 | same | 4 hours | 1,767 | −0.03R | −0.7 | 1,343 | +0.03R | 1.0 | 100 % |
| 4 | RSI 2 pullback | daily | 284 | +0.00R | 0.1 | 280 | +0.04R | 1.0 | 88 % |
| 4 | same | 4 hours | 1,821 | −0.02R | −0.7 | 1,520 | +0.01R | 0.2 | 83 % |
| 5 | Opening range breakout | 15 minutes | 2,128 | +0.01R | 0.3 | 1,599 | +0.05R | 1.2 | |
| 6 | Liquidity sweep | daily | 143 | +0.02R | 0.1 | 92 | −0.08R | −0.4 | 51 % |
| 6 | same | 4 hours | 944 | −0.04R | −0.6 | 707 | −0.10R | −2.0 | 91 % |
| 7 | Pairs trading | daily | 104 | −0.16R | −1.5 | 83 | −0.21R | −1.7 | |
| 9 | Grid | 4 hours | 1,232 | −0.08R | −3.2 | 921 | −0.10R | −3.8 | |

The average is of the buys the video draws. "Better than random" = the share of 200 runs of random entries, same exits and stop, it beat since 2024.
The mirrored sells are worse almost everywhere (daily trend −0.55R, daily breakout −0.49R since 2024): much of what the buys made is the rise of gold and the indices.

- **8, momentum rotation** (hold the best three of ten by 12-month return): +0.54 % a month over holding all ten since 2024 (t 0.9), but −0.23 % a month before. No edge.
- **9, the grid** wins 54 % of its rounds and loses money with the clearest t of all: many small wins, then one long trend. The video's own "hates one long trend".
- **10, market making**: not tested. It needs the order book and a place in the queue; a CFD client pays the spread instead of earning it.
- **11, triangular arbitrage**: the program first printed "lead": the gap was larger than the cost in 4.4 % of 98,842 minutes. Looked at, 3,454 of those 4,389
  minutes fall on four days (3-4 May 2022, 3 May 2023, 4 May 2026) when one feed sat 1 to 2 basis points off to the same side, and the share doubles around the rollover, when spreads
  widen beyond the cost we assume. That is data, not money. Changed to "no edge" after the run, and said here.
- **12, machine learning signal**: the model never once reached 60 % (18,129 market-days). Its direction was right 52.1 % of the time; saying "up" every day was right 52.5 %.
- Seen after the fact, so a hint and no more: the opening range on the two indices alone made +0.06R (Nasdaq, t 1.9 then 1.7) and +0.08R then +0.04R (S&P 500, t 2.0 then 1.1); gold lost
  before 2024. Our earlier study of the New York open on the Nasdaq from 2024 found nothing that holds.

## The 22 equations

Log return, EMA, volatility, z-score, RSI, true range, VWAP, order book imbalance, beta, correlation, expectancy, position size, Kelly, Sharpe, maximum drawdown,
value at risk, GARCH(1,1), mean reversion, Kalman filter, Brownian motion, portfolio risk, Black-Scholes. They measure or size; none says when to buy. Three make a claim:

| Claim | What our ten markets did since 2020 |
|---|---|
| "VaR 95 % = 1.65 sigma" | A loss beyond it came on 5.6 % of days, close to the promised 5 %. At 99 % (2.33 sigma) it came on **2.1 %, twice the promise**: bad days are worse than the bell curve says |
| "Big shocks bring more shocks" (GARCH) | True. After a day of more than 2 sigma the next day moved 1.14 sigma on average, against 0.77 after a normal day; the GARCH forecast beat the plain 60-day one (loss 1.547 against 1.607). It says how much, never which way |
| Kelly "the bet that grows fastest" | Only as good as the edge put in: Bollinger on daily candles said "do not bet" (−8 %) before 2024 and "bet 7 %" after. On these rules it is noise |

**What follows.** Nothing changes on any live, demo or council system. Five of the entries (1, 2, 3, 4, 6) can be tried on the Desk's bot page with any stop and market.
