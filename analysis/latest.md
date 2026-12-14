# Week of 2026-11-09

**Clean:** ETH, SOL, GBP/USD and USD/CHF are down on D1, H4 and H1; USD/CAD is up on all three.
**Messy:** Gold (D1 now down, H4 and H1 up), BTC and AUD/USD (D1 up, H4 and H1 down), EUR/USD (D1 down, H4 up) and XRP (H1 against D1 and H4). In those, trade with D1 only from its Origin, never against it.

_Snapshot 2026-11-09 05:40 UTC. Paper trading only._

<!-- live-rule:start -->
## Live Scalp rule check

Built by the Trader at 2026-12-14 04:25 UTC from snapshot, config and the 30-day replay. Rule now: Scalp (M15 → M1) against D1 only, not in asia, skips audusd. **Scalp is not live right now** (not in focusSetups), so nothing below trades live.

Session now: **asia** — the rule skips it, so no live Scalp until it ends.

| Market | D1 (source) | Live Scalp would | Scalp now | Replay, live rule |
|---|---|---|---|---|
| XAU/USD | down (OANDA) | no (not live, trades the replica instead, asia session) | IN ORIGIN buy | 23 trades, 13% won, −0.61R a trade |
| BTC/USD | down (Kraken) | no (not live, asia session) | READY sell (blocked: wrong side) | 46 trades, 30% won, −0.06R a trade |
| ETH/USD | down (Kraken) | no (not live, asia session) | WAIT RETRACE buy | 28 trades, 18% won, −0.31R a trade |
| SOL/USD | down (Kraken) | no (not live, asia session) | READY buy | 37 trades, 19% won, −0.53R a trade |
| XRP/USD | down (Kraken) | no (not live, asia session) | READY sell (blocked: wrong side) | 49 trades, 10% won, −0.71R a trade |
| EUR/USD | down (OANDA) | no (not live, asia session) | READY buy | 40 trades, 10% won, −0.83R a trade |
| GBP/USD | down (OANDA) | no (not live, asia session) | READY buy | 24 trades, 13% won, −0.74R a trade |
| AUD/USD | down (OANDA) | no (not live, rule skips AUD/USD, asia session) | WAIT RETRACE buy | 12 trades, 8% won, −0.93R a trade |
| USD/CAD | up (OANDA) | no (not live, asia session) | READY sell | 24 trades, 25% won, −0.40R a trade |
| USD/CHF | up (OANDA) | no (not live, asia session) | READY sell | 24 trades, 21% won, −0.52R a trade |

Replay total on the markets it trades live: 272 trades, −0.51R a trade (−138.73R), after spread and overnight financing on gold buys. Each signal still has to clear reward:risk ≥ 1.2, the 2-trades-per-market cap and the 3-hour re-entry rule.
<!-- live-rule:end -->

<!-- coach-churn:start -->
## Coach rule changes

Built by the Trader at 2026-12-14 04:25 UTC from the rule history. Rules the Coach changed by itself in the last 7 days (owner rules are not counted).

| Rule | Changes | Steps (oldest first) |
|---|---|---|
| intraday · "only a continuation BO as the confirmin | 1 | 12-09 "only a continuation BO as the confirming break" |

1 changes on 1 rules. A rule that keeps moving is reacting to noise: the 150-day study found the Coach's choices do no better than dropping the same number of trades at random (research/edge/coach-learning).
<!-- coach-churn:end -->

<!-- desk-status:start -->
## Desk & mirror status

Built by the Trader at 2026-12-14 04:25 UTC. ICT desk: the last 7 days; mirror: the cTrader DEMO account (0.01 lot, demo only).

**ICT A-setups:** 5 signals (3 open, 2 closed, −1.50R, 0% won); 13 other signals tracked, not A-setups.
- open: NQ buy from 26180, stop 25637.75 (H1 iFVG reversal, A+)
- open: ES buy from 7081.5, stop 6990 (H1 iFVG reversal, A+)
- open: RTY buy from 2661.6, stop 2631.2 (H1 iFVG reversal, A+)

**Dip-buy candidate (NQ/ES, paper only):** 3 signals in 7 days, 1 closed −1.00R · recording since 2026-11-07.

**cTrader mirror:** ok · demo Fusion Markets · balance 9653.05 · 0 open (checked 2026-12-14 04:24 UTC).

**Execution vs paper:** 9 demo fills; slippage against the council entry +0.04R on average (median +0.07R, worst +0.09R; positive = worse than paper), median 172s from council fill to demo order.

Last mirror events:
- 12-12 14:29 error: CANT_ROUTE_REQUEST: Cannot route request
- 12-05 19:13 error: could not reach the cTrader demo server
- 12-05 18:52 error: CANT_ROUTE_REQUEST: Cannot route request
- 12-05 18:52 error: CANT_ROUTE_REQUEST: Cannot route request
- 12-05 18:50 error: CANT_ROUTE_REQUEST: Cannot route request
<!-- desk-status:end -->

<!-- coach-ledger:start -->
## Coach change ledger

Built by the Trader at 2026-12-14 04:25 UTC. Every rule the Coach changed by itself, the evidence it used and what happened 30 days later. Filter changes run as champion/challenger trials: the old rule keeps running as a shadow and the change stays only if it beats it on the same forward signals (20 where they disagree, shrunk edge ≥ +0.05R a signal; else back to the old rule after 60 days). Owner rules and live setups are not Coach changes.

**Trials running**

| Setup | Challenger (in force) | Champion (shadow) | Since | Disagreeing signals | Challenger vs champion |
|---|---|---|---|---|---|
| scalp | trade the overlap session | skip the overlap session | 2026-12-05 | 0 of 20 | +0.00R (shrunk +0.00R a signal) |

| Date | Change | Evidence | Before → after (the sample it used) | Trial | 30 days later |
|---|---|---|---|---|---|
| 2026-12-09 | intraday: "only a continuation BO as the confirming break" dropped (backtest) | +0.06R each over 100, the excluded side +0.09R over 144: the filter no longer helps. | 34 at +0.95R in the 30 days before | — | due 2027-01-08 |
| 2026-12-05 | scalp: trading the overlap session again | 90 trades at +0.36R (t 2.01, shrunk +0.32R) | 251 at +0.37R → 341 at +0.37R | running | due 2027-01-04 |
| 2026-11-27 | intraday: hold to the second target (backtest) | 107 trades over the last 30 days: the second target +0.79R per trade versus the first (t = 2.6), +1.47R and +0 | 101 at +0.58R in the 30 days before | — | due 2026-12-27 |
| 2026-11-27 | News guard on | Reviews: 14 losses came from high-impact news; no short-term trades from 15 min before to 45 min after news. | 1087 at +0.18R in the 30 days before | — | due 2026-12-27 |
| 2026-11-26 | News guard off for a re-test | Trades it blocked made 0.89R over 21. | 1082 at +0.18R in the 30 days before | — | due 2026-12-26 |
| 2026-11-17 | scalp: hold to the second target (backtest) | 456 trades over the last 30 days: the second target +0.36R per trade versus the first (t = 2.7), +0.38R and +0 | 510 at +0.20R in the 30 days before | — | due 2026-12-17 |
| 2026-11-12 | intraday: only a continuation BO as the confirming break (backtest) | 226 trades over the last 30 days: a continuation BO as the confirming break +0.28R each, a CHoCH as the confir | 85 at +0.34R in the 30 days before | — | 9 at +2.01R (better by +1.67R a trade) |
| 2026-11-07 | intraday: "only against D1" dropped (backtest) | -0.46R each over 135, the excluded side -0.37R over 99: the filter no longer helps. | 48 at +0.25R in the 30 days before | — | 44 at +0.89R (better by +0.64R a trade) |
| 2026-11-07 | m30m1: only with D1 (from history) | against: -0.62R over 8 trades, too costly to keep taking while with is tested. | 28 at +0.71R in the 30 days before | — | 95 at +0.10R (worse by +0.61R a trade) |
| 2026-11-07 | scalp: skip the overlap session (from history) | -0.61R over 10 trades there; +0.32R elsewhere. | 274 at +0.09R in the 30 days before | — | 228 at +0.31R (better by +0.22R a trade) |
| 2026-11-07 | m30m1: dropped the D1 rule (from history) | The trades it blocked made +1.36R over 19. | 28 at +0.71R in the 30 days before | — | 95 at +0.10R (worse by +0.61R a trade) |
| 2026-11-07 | rintra: dropped the D1 rule (from history) | The trades it blocked made +1.33R over 10. | 32 at +0.28R in the 30 days before | — | 17 at −0.16R (worse by +0.44R a trade) |
| 2026-11-07 | scalp: trading the overlap session again (from history) | Blocked trades made +0.27R over 12. | 268 at +0.06R in the 30 days before | — | 229 at +0.32R (better by +0.26R a trade) |
| 2026-11-07 | Minimum stop 1 → 1.1 ATR (from history) | Win rate 17% over 36 trades: stops get hit by normal candle noise. | 531 at +0.10R in the 30 days before | — | 606 at +0.28R (better by +0.18R a trade) |
| 2026-11-06 | scalp: skip the overlap session (from history) | -1.00R over 9 trades there; +0.04R elsewhere. | 234 at −0.08R in the 30 days before | — | 254 at +0.31R (better by +0.39R a trade) |
| 2026-11-06 | rscalp: skip the newyork session (from history) | -0.51R over 31 trades there; +0.02R elsewhere. | 140 at +0.11R in the 30 days before | — | 140 at −0.34R (worse by +0.45R a trade) |
| 2026-11-06 | m30m1: only with D1 (from history) | against: -0.62R over 8 trades, too costly to keep taking while with is tested. | 19 at −0.15R in the 30 days before | — | 96 at +0.09R (better by +0.24R a trade) |
| 2026-11-06 | m30m1: dropped the D1 rule (from history) | The trades it blocked made +0.45R over 9. | 16 at −0.18R in the 30 days before | — | 96 at +0.09R (better by +0.27R a trade) |
| 2026-11-06 | rscalp: trading the asia session again (from history) | Blocked trades made +0.26R over 11. | 128 at +0.08R in the 30 days before | — | 153 at −0.29R (worse by +0.37R a trade) |
| 2026-11-06 | rscalp: trading the overlap session again (from history) | Blocked trades made +0.77R over 14. | 128 at +0.08R in the 30 days before | — | 153 at −0.29R (worse by +0.37R a trade) |

38 changes with a 30-day result: 24 helped, 14 did not. Changes outside the trials (stop buffer, minimum stop, pauses) are a before/after, not a controlled test.
<!-- coach-ledger:end -->

<!-- macro:start -->
## Macro strategist

Built by the Macro strategist at 2026-12-14 03:04 UTC for 2026-12-15 (paper only, changes no rule or trade; full view in macro/forecast.json). Regime: **Dollar Smile left side (stress) · liquidity flat · VIX curve inverted (stress)**.

Gold Macro Score -0.31 → AUCTION (no macro edge) (real yield 4w z -0.13, DXY 4w z -0.73, 2Y 13w z -0.05, curve 13w z -0.34; 6-week path -0.96 → -0.75 → -0.75 → -0.99 → -0.33 → -0.31; week to 2026-12-18, not closed; gold below its 10-week average). Direction only, never a sell; paper reading.

| Market | P(up) | Lean | Exp. move | Main drivers | Replay hit / base | Brier vs coin |
|---|---|---|---|---|---|---|
| Gold | 52% | base rate, no macro tilt | ±1.7% (20-day avg) | real yields down; macro composite down; real-yield 1-week momentum up | 54% / 54% (880 d) | 0.249 vs 0.25 |
| EUR/USD | 48% | base rate, no macro tilt | ±0.27% (20-day avg) | real yields down; real-yield 1-week momentum up; fed expectations up | 50% / 52% (879 d) | 0.2504 vs 0.25 |
| USD/JPY | 56% | base rate, no macro tilt | ±0.2% (20-day avg) | real yields up; us 10y yield trend down; real-yield 1-week momentum down | 57% / 57% (879 d) | 0.2462 vs 0.25 |
| NQ (Nasdaq 100) | 55% | macro tilt down 1 pt | ±1.89% (20-day avg) | real yields down; real-yield 1-week momentum up; credit stress down | 55% / 55% (879 d) | 0.2475 vs 0.25 |
| ES (S&P 500) | 52% | macro tilt down 2 pts | ±1.17% (20-day avg) | real yields down; credit stress down; vix term structure up | 53% / 54% (877 d) | 0.2484 vs 0.25 |

Next high-impact events:
- 2026-12-14 13:30 UTC CAD CPI m/m (cons. -0.4%, prev. 0.2%): hot if ≥ -0.3%, cool if ≤ -0.5%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-14 13:30 UTC CAD Median CPI y/y (cons. 2.1%, prev. 2.0%): hot if ≥ 2.2%, cool if ≤ 2.0%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-14 13:30 UTC CAD Trimmed CPI y/y (cons. 1.9%, prev. 1.8%): hot if ≥ 2.0%, cool if ≤ 1.8%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-15 07:00 UTC GBP Unemployment Rate (cons. 4.6%, prev. 4.6%): hot if ≥ 4.7%, cool if ≤ 4.5%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-15 13:30 UTC USD Core PPI m/m (cons. 0.2%, prev. 0.3%): hot if ≥ 0.3%, cool if ≤ 0.1%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ down.
- 2026-12-15 13:30 UTC USD PPI m/m (cons. -0.2%, prev. 0.3%): hot if ≥ -0.1%, cool if ≤ -0.3%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ down.

Lessons from the Macro veteran: no challenger has beaten its incumbent on the replay yet; v_ry4w hit 0.516 t 0.82 vs ry hit 0.524 t 1.31; v_d2_4w hit 0.523 t 1.06 vs dgs2 hit 0.539 t 2.21; v_dxy4w hit 0.499 t -0.04 vs dxymom hit 0.493 t -0.4.

Macro strategist, Mon 14 Dec 03:04 UTC, for Tue 15 Dec (UTC day, open to close). Regime: Dollar Smile left side (stress) · liquidity flat · VIX curve inverted (stress). Tue 15 Dec has USD Core PPI m/m on the calendar; not a CPI, jobs or Fed day, so the move forecast stays a normal day's. Gold: 52% up (base rate 53%; base rate, no macro tilt). Drivers lean down: real yields, macro composite; against: real-yield 1-week momentum. Expected move ±1.7% (20-day average). EUR/USD: 48% up (base rate 48%; base rate, no macro tilt, the replay finds no edge in its drivers). Drivers lean down: real yields, usd 5-day momentum; against: real-yield 1-week momentum. Expected move ±0.27% (20-day average). USD/JPY: 56% up (base rate 56%; base rate, no macro tilt). Drivers lean down: us 10y yield trend, real-yield 1-week momentum; against: real yields. Expected move ±0.2% (20-day average). NQ (Nasdaq 100): 55% up (base rate 56%; macro tilt down 1 pt). Drivers lean down: real yields, credit stress; against: real-yield 1-week momentum. Expected move ±1.89% (20-day average). ES (S&P 500): 52% up (base rate 54%; macro tilt down 2 pts). Drivers lean down: real yields, credit stress; against: vix term structure. Expected move ±1.17% (20-day average). DXY: 52% up (mirror of EUR/USD). Gold Macro Score -0.31 → AUCTION (no macro edge) (real yield 4w z -0.13, DXY 4w z -0.73, 2Y 13w z -0.05, curve 13w z -0.34; 6-week path -0.96 → -0.75 → -0.75 → -0.99 → -0.33 → -0.31; week to 2026-12-18, not closed; gold below its 10-week average). Direction only, never a sell; paper reading. Coming up: CAD CPI m/m Mon 14 Dec 13:30 UTC (consensus -0.4%, previous 0.2%): if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.7%; GBP Unemployment Rate Tue 15 Dec 07:00 UTC (consensus 4.6%, previous 4.6%): if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.7%; USD Core PPI m/m Tue 15 Dec 13:30 UTC (consensus 0.2%, previous 0.3%): if hot, gold down, USD up, NQ down; gold usually moves ±1.7%; USD Core Retail Sales m/m Wed 16 Dec 13:30 UTC (consensus -0.1%, previous 0.6%): if hot, gold down, USD up, NQ mixed; gold usually moves ±1.7%. Honesty check: on the 880-day walk-forward replay the gold calls hit 54% against a 54% base rate (Brier 0.249 vs 0.25 for a coin flip, Pesaran-Timmermann 1.26): no proven edge (about the base rate). Treat the direction odds as context, not trade signals. Move size: all five markets keep the naive 20-day average: none of the 4 models tried beat it out of sample on both MAE and QLIKE, on all days and on CPI / NFP / FOMC days. CPI / NFP / FOMC days moved gold 1.035% on average against 0.891% on other days, but no model turned that into a better forecast.
<!-- macro:end -->

<!-- postmortems:start -->
## Loss post-mortems

Built by the Analyst (last post-mortem 2026-12-06 23:06 UTC) from the live paper losses of the last 7 days, once the Trader has watched what price did after the stop. Tags (hunt / noise / late / news) are set only when the evidence is clear; where the owner reviewed a loss, the owner's tags count instead.

No live loss with a finished post-mortem in the last 7 days.
<!-- postmortems:end -->

<!-- what-changed:start -->
## What changed

Daily, for 2026-12-14 (UTC). Each setup's last 20 closed paper trades (live and shadow) against its whole record, in R after costs. The change is tested last 20 vs the trades before them (Welch t): |t| under 1 is noise, 1 to 2 a weak sign, 2 or more (with 20+ earlier trades) a fair one. Nothing here is an edge unless its n and t say so.

**Last 24 h:** 0 trades closed (0 live), +0.00R (live +0.00R).

| Setup | Trades (live) | All-time R a trade | Last 20 | 20 as of 24 h ago | Change | Confidence |
|---|---|---|---|---|---|---|
| Scalp (scalp) | 510 (15) | −0.01 (t -0.1) | −0.42 | −0.42 | **decaying** | low (t -1.3, 20 vs 490) |
| Retrace (rscalp) | 282 (6) | −0.35 (t -3.7) | −0.10 | −0.10 | steady (within noise) | none (t 0.8) |
| Intraday (intraday) | 101 (5) | +0.50 (t 2.9) | +1.33 | +1.33 | **improving** | fair (t 3.0, 20 vs 81) |
| M30 (m30m1) | 97 (0) | +0.08 (t 0.5) | −0.58 | −0.58 | **decaying** | fair (t -2.7, 20 vs 77) |
| Position (position) | 51 (1) | +1.36 (t 2.8) | +2.24 | +2.24 | **improving** | low (t 1.3, 20 vs 31) |
| Retrace (rintra) | 50 (5) | −0.10 (t -0.3) | −0.59 | −0.59 | **decaying** | low (t -1.4, 20 vs 30) |
| Swing (swing) | 29 (1) | +1.06 (t 2.4) | +1.15 | +1.15 | too few to compare | small sample (n 29) |
| Retrace (rswing) | 29 (0) | −0.21 (t -1.6) | −0.19 | −0.19 | too few to compare | small sample (n 29) |
| Replica add (replica) | 9 (9) | +1.11 (t 1.4) | +1.11 (only 9) | — | too few to compare | small sample (n 9) |
| Gold momentum pullback (gmp) | 6 (0) | +0.51 (t 1.0) | +0.51 (only 6) | — | too few to compare | small sample (n 6) |
| Gold H4 trendline (gtl) | 3 (1) | −0.10 (t -0.2) | −0.10 (only 3) | — | too few to compare | small sample (n 3) |
| Gold daily engulf (geg) | 2 (2) | −1.03 (t -34.3) | −1.03 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha BO system add (mosha-bo) | 2 (0) | +0.78 (t 1.0) | +0.78 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha cycle (pullback) (mcycle) | 1 (0) | −1.02 (t 0.0) | −1.02 (only 1) | — | too few to compare | small sample (n 1) |

**Why:**
- **Intraday** (intraday) is improving: +1.33R a trade over the last 20 vs +0.29R before; won 80% of the last 20 (was 41%); biggest mover: with-D1 trades, 14 of the last 20 (was 47% of trades) at +1.27R a trade (was +0.23R a trade). Confidence fair (t 3.0). Whole record: positive and unlikely to be luck (n 101, t 2.9), on paper.
- **M30** (m30m1) is decaying: −0.58R a trade over the last 20 vs +0.26R before; won 15% of the last 20 (was 38%); biggest mover: with-D1 trades, 6 of the last 20 (was 71% of trades) at −1.01R a trade (was +0.62R a trade). Confidence fair (t -2.7). Whole record: no proven edge (n 97, t 0.5).
- **Retrace** (rintra) is decaying: −0.59R a trade over the last 20 vs +0.23R before; won 30% of the last 20 (was 43%); biggest mover: asia session, 3 of the last 20 (was 40% of trades) at −2.73R a trade (was +1.01R a trade). Confidence low (t -1.4). Whole record: no proven edge (n 50, t -0.3).
- **Scalp** (scalp) is decaying: −0.42R a trade over the last 20 vs +0.00R before; won 25% of the last 20 (was 33%); biggest mover: overlap session, 11 of the last 20 (was 21% of trades) at −0.84R a trade (was +0.12R a trade). Confidence low (t -1.3). Whole record: no proven edge (n 510, t -0.1).
- **Position** (position) is improving: +2.24R a trade over the last 20 vs +0.79R before; won 75% of the last 20 (was 58%); biggest mover: GBP/USD, 3 of the last 20 (was 10% of trades) at +8.87R a trade (was +2.28R a trade). Confidence low (t 1.3). Whole record: positive and unlikely to be luck (n 51, t 2.8), on paper.

**Edge check:** intraday +0.50R a trade (n 101, t 2.9); position +1.36R a trade (n 51, t 2.8): positive with t ≥ 2 on paper (after modelled costs); live fills can still differ.
<!-- what-changed:end -->

<!-- fidelity:start -->
## Replay fidelity

Checked 2026-12-13 18:03 UTC; live signals 2026-11-13 to 2026-12-13.

- **Same price feed** (the fair test): the replay found 68% of 99 live signals; on 37 closed pairs the result had the same sign 100% of the time (live −0.11R vs replay −0.10R a trade before costs).
- **All markets:** 68% of comparable live signals found (67 matched of 99); outcome sign agrees 100% on 37 closed pairs.
- **Why live signals were missed:** replay gap 105, data feed 18, setup label 6 (of 137).
- **Feeds (replay / live):** sol Kraken / live Kraken · eurusd OANDA / live OANDA · xau OANDA / live OANDA · gbpusd OANDA / live OANDA · usdchf OANDA / live OANDA · xrp Kraken / live Kraken · usdcad OANDA / live OANDA · btc Kraken / live Kraken · eth Kraken / live Kraken · audusd OANDA / live OANDA.
- **Live loop gaps (48 h):** none.
<!-- fidelity:end -->

<!-- gold-systems:start -->
## Live gold systems now

Built by the Trader at 2026-12-14 04:25 UTC from its own snapshot and the live record. Status only: what each Meridian system is waiting for right now; the Book column says which trade live on paper and which are paper shadows; the Scalp block below describes a shadow system.

| System | Book | Now | On |
|---|---|---|---|
| Gold replica | live | gate open: 2.70% average daily range, gate 2.54% | nothing on |
| Mosha BO | shadow (paper, owner 11 Nov) | H4 BO sell at 3717.66 (12-10 20:00 UTC); waiting for the H1 BO the other way (the retracement). Weekly structure agrees. | nothing on |
| Mosha cycle | shadow (paper, owner 11 Nov) | H4 moving down from 3717.66; waiting for the H1 ChoCh that starts the pullback. | nothing on |
| Gold trend | live | waiting for a daily close above the 20-day high 3854.38 (last close 3737.79) | nothing on |
| Gold trend fast | shadow | in a trade, stop 3619.68 | paper only |
| Gold H4 trendline | shadow (paper, owner 11 Nov) | falling H4 line at 3648.53; waiting for an H4 close above it (blocked: direction) | nothing on |
| Gold daily engulf | live | daily close 3732.05 above the 20-day average 3685.48; waiting for the next engulfing close | nothing on |
| Gold momentum pullback | shadow (paper, owner 11 Nov) | D1 up; no pullback zone watched · paper test | nothing on |
| NQ New York open run | shadow (paper, owner 11 Nov; research.json) | last session 2026-12-01: sell loss −1.00R; next at the 09:30 New York open | — |
<!-- gold-systems:end -->

<!-- veteran:start -->
## Macro veteran

Built by the Macro veteran at 2026-12-12 23:58 UTC from the strategist's data (paper only; full view in macro/veteran.json). Shock fingerprint: **Risk-off / de-risking, funding still calm** (medium confidence). Consensus: **AUCTION**.

| Topic | Macro strategist | Macro veteran | Stance |
|---|---|---|---|
| Direction for gold | Gold Macro Score −0.33 → AUCTION (no macro edge); next-day P(up) 52% | 7 of 8 channels observed; tally −2 → against gold | qualify |
| Real yields | 10Y TIPS 2.80%, falling (vote down); score z (4-week fall) +0.51 | 10Y TIPS 2.80%, −15 bp on the week, +2 bp over 4 weeks | qualify |
| US dollar | +0.53 pts in 5 sessions (vote down); score z (4-week fall) −0.92 | DXY 105.47, +0.50% on the week, +1.95% over 4 weeks · broad USD +2.63% over 4 weeks | agree |
| Inflation and the next release | 2.09%, −2 bp a week (vote down) | 10Y breakeven 2.09%, −2 bp on the week. No red-folder event within 72 hours. | qualify |
| Positioning | 99k net, −13k in 4 weeks, 32th pct, week of 2026-12-08 (vote down) | COT managed money 99k net, −13k over 4 weeks, 18th percentile of 3 years (positions as of 2026-12-08) | qualify |
| Regime | Dollar Smile left side (stress) · liquidity flat · VIX curve inverted (stress) | Risk-off / de-risking, funding still calm (medium confidence) · clues: VIX/VIX3M 1.015, HY +28 bp on the week, SOFR−EFFR 1 bp, DXY +0.50% | agree |

Channels lean against gold and the score shows no edge, and never a macro sell (shorts had no edge in any sub-period). A short needs a separate short-term reason at quarter size.

Fails if: 10Y TIPS real yield above 2.95% (+15 bp from 2.80%) ends the real-rate support; DXY above 107.1 (+1.5%) says the dollar is still rising against gold; gold is already below the 10-week average 3913: the trend tiebreaker is off until a weekly close back above it.

Channels: Real-rate opportunity cost 0 · Inflation expectations 0 · US dollar − · Central-bank path 0 · Risk, safe haven and liquidity 0 · Investment flows and positioning 0 · Official reserves and physical demand n/a · Price confirmation −.

Forecast ledger: 6 issued, 2 resolved, Brier 0.2985 (base 0.3204, score rule 0.2704). 2 resolved: too few to judge calibration (20 weekly forecasts is the minimum the playbook asks for)

Scoreboard (who was right on gold's direction per topic, 20 trading days on): 2 resolved weeks, 4 pending · veteran 75% (4) vs strategist 100% (5).

Releases (expectation captured before, first print kept): GDP m/m 2026-12-11 exp 0.1%, print pending · Core CPI m/m 2026-12-10 exp 0.2%, print pending, 10Y TIPS 1 bp · Core CPI y/y 2026-12-10 exp 2.9%, print pending, 10Y TIPS 1 bp · CPI m/m 2026-12-10 exp -0.1%, print pending, 10Y TIPS 1 bp · CPI y/y 2026-12-10 exp 3.7%, print pending, 10Y TIPS 1 bp · SNB Press Conference 2026-12-10 exp n/a, print pending · SNB Monetary Policy Assessment 2026-12-10 exp n/a, print pending · SNB Policy Rate 2026-12-10 exp 0.00%, print pending.

Teaching: The strategist has adopted none of the veteran's challengers yet. v_ry4w hit 52%, t 0.82 vs ry hit 52%, t 1.31; v_d2_4w hit 52%, t 1.06 vs dgs2 hit 54%, t 2.21; v_dxy4w hit 50%, t -0.04 vs dxymom hit 49%, t -0.4. A challenger is adopted when it is proven on the replay (t ≥ 3, n ≥ 30) and beats its incumbent; it is handed back when it stops being proven.

**This week: the macro leans against gold (51% chance it is higher by 8 Jan, base 56%). No major release is scheduled this week. Watch $3,800 above and $3,700 below. Levels as of the 11 Dec close.**

Calibration: Underconfident so far: future probabilities are moved further from their base rates (k = 1.197).

Since last week: Bias unchanged: against (51%); Gold $3,666 → $3,732 (+1.8%); 200-day average $4,310 → $4,303 (−0.2%); 50-day average (= the 10-week average) $3,921 → $3,913 (−0.2%); Last week's high $3,797 → $3,854 (+1.5%); 20-day average $3,693 → $3,686 (−0.2%); Last week's low $3,571 → $3,642 (+2.0%).

### The veteran's briefing

1. **Stress gauges are lit (VIX 26, curve inverted), funding still calm**: VIX 26.2, VIX/VIX3M 1.02 (inverted) (2026-12-10; Cboe via FRED VIXCLS / VXVCLS); HY OAS 3.76%, +28 bp on the week (2026-12-10; FRED BAMLH0A0HYM2 (ICE BofA)); SOFR − EFFR 1 bp (2026-12-10; NY Fed SOFR / EFFR via FRED). What would change the view: VIX/VIX3M back below 1 ends the stress read; SOFR − EFFR above 15 bp would make it a funding squeeze (gold sold for cash).
2. **The 20 closest past set-ups: gold higher 20 sessions later in 75% of them (all weeks 56%)**: 20-session median +1.94% (middle half +0.3% to +4.9%); 5-session median −0.25%, up 50% (2026-12-11; council daily candles + FRED weekly history, analogs since 2007-03-16). What would change the view: a week that moves the fingerprint (real yields, the dollar or gold's place in its range) changes the analog set.
3. **Speculators' gold length is light (18th percentile of 3 years)**: managed money net 99k, +6.6k on the week, −13.5k over 4 weeks (+0.89 sd) (2026-12-08 (positions; published about 2026-12-11); CFTC Disaggregated COT). What would change the view: the next COT (Friday) moving net length into the top or bottom 20% of its 3-year range.
4. **Gold below its 10-week average (−4.6%); Gold Macro Score −0.33 (AUCTION)**: gold 3732.05 vs 10-week average 3913; −32.3% from the 52-week closing high (2026-12-11; council daily gold candles (OANDA)); Gold Macro Score −0.33 → AUCTION (no macro edge) (2026-12-11; council/macroscore.mjs (tested 2007-26, 4-week horizon)). What would change the view: a weekly close above the 10-week average 3913, or the score crossing +0.25.
5. **Dollar firmer over 4 weeks (DXY 105.47, +1.95%)**: DXY 105.47, +1.95% over 4 weeks (z +0.9) (2026-12-11; ICE DXY formula on the council's OANDA daily FX closes). What would change the view: DXY through 103.89 (−1.5%) would turn the dollar channel.
6. **Real yields flat 6 bp in 4 weeks (10Y TIPS 2.80%)**: 10Y TIPS 2.80%, −6 bp over 4 weeks (the analogs compare week-end to week-end and read −11 bp: z −0.5 vs every week since 2007-03-16) (2026-12-10; FRED DFII10 (US Treasury real par curve)). What would change the view: 10Y TIPS back above 2.95% (+15 bp).

- H1 · 55%: If gold stays below $3,800 (round number), it closes at or below $3,700 (round number) by 2026-12-18 before any close above $3,800. Of 20 analogs, 11 (55%) made this move first within 5 sessions vs 43% of all 1018 weeks since 2007-03-16; the analogs favour this side, council tilt −2 pts applied. Invalidated by a daily close above $3,800 before the target; and watch: VIX/VIX3M back below 1 ends the stress read; SOFR − EFFR above 15 bp would make it a funding squeeze (gold sold for cash).
- H2 · 75%: Gold's daily closes stay between $3,642 (last week's low) and $3,854 (last week's high) every day through 2026-12-18. 15 of 20 analogs stayed inside the same distances for 5 sessions vs 74% of all weeks: a contained week is the more likely path. Invalidated by any daily close outside $3,642-$3,854.
- H3 · 57%: DXY closes 2027-01-08 below 105.47 (the 2026-12-11 close). 12 of 20 analogs saw the DXY lower 20 sessions on vs 49% of all weeks. Gold usually moves the other way, except in stress (both bid). Invalidated by DXY above 107.05 (+1.5%) on a close.

_Near-inside information here means reading public data early and carefully: CFTC positioning, funding and stress gauges, central-bank wording and the release calendar, expectations captured before each release, real yields and the dollar. Nothing on this page is, or uses, non-public information._
<!-- veteran:end -->

## Top 3 to watch

1. **GBP/USD sell** — D1, H4 and H1 all down. Position D1 → H1 is READY: sell the pullback up to **1.33960**, stop 1.35046, first target 1.31808 (1.98R). Price 1.33796 is just under it: it has to come back up to 1.33960 first.
2. **USD/CAD buy** — up on all three timeframes. Position D1 → H1 is READY: buy the pullback down to **1.40146**, stop 1.39282, target 1.42998 (3.3R). Price 1.4103 is above: wait for the dip.
3. **SOL sell** — down on all three. Position D1 → H1 is READY: sell the pullback up to **88.10**, stop 91.64, target 81.01 (2.0R). Price 86.82: it needs a bounce of about 1.3 first.

Position and Swing are research (shadow) setups since the owner's 3 and 7 Nov changes; their zones still mark where the trend is likely to resume.

## Market by market

- **Gold (XAU/USD) 4,121.7** — D1 down, H4 and H1 up: messy. Intraday H1 → M5 READY buy at 4,081.2 (stop 4,053.9, target 4,146.9) is against D1. Live gold systems: replica gate closed (1.60% range under 2.47%), Gold trend needs a daily close above 4,199.08, Gold daily engulf has a resting buy at 3,971.36, Mosha BO waits for the H1 retracement with the weekly against it.
- **BTC 74,302.6** — D1 up, H4 and H1 down. Intraday H1 → M5 READY sell at 75,574.8 (stop 75,888.6, target 73,444.3, 6.8R) is a pullback against D1; Position D1 → H1 IN ORIGIN buy at 70,265.5 is the with-trend zone.
- **ETH 2,127.1** — down on all three. Intraday H1 → M5 READY sell at 2,220.0 (stop 2,235.2, target 2,071); D1 Origin sell zone around 2,308.6.
- **SOL 86.82** — down on all three. Position D1 → H1 READY sell at 88.10 (see Top 3).
- **XRP 1.0993** — D1 and H4 up, H1 down. Intraday and Scalp READY sells at 1.1461 / 1.1400 are against D1; D1 Origin buy zone at 1.0839.
- **EUR/USD 1.11598** — D1 down, H4 up, H1 down: messy. Position D1 → H1 READY sell at 1.12132 (stop 1.12454, target 1.11129, 3.1R).
- **GBP/USD 1.33796** — down on all three. Position D1 → H1 READY sell at 1.33960 (see Top 3).
- **AUD/USD 0.68924** — D1 up, H4 and H1 down. Nothing READY; D1 Origin buy zone at 0.70105, H4 Origin sell at 0.69895.
- **USD/CAD 1.4103** — up on all three. Position D1 → H1 READY buy at 1.40146 (see Top 3).
- **USD/CHF 0.82** — down on all three. Swing H4 → H1 READY sell at 0.81492 (stop 0.82183, target 0.81010, 2.0R); D1 Origin sell zone at 0.82483.

## Last week (2–8 Nov, closed trades)

- **Live paper book:** 33 trades, 6 won (18%), **−12.4R**. Most of the loss came from engine setups that were still live early in the week: BTC Retrace −5.0R (5), gold Scalp −5.0R (5), XRP and SOL Scalp −2.0R each. The main gold system that traded, the replica, made +1.0R over 2.
- **Shadow book:** 514 trades, 179 won (35%), +84.3R, led by XRP Scalp +36.2R, BTC Scalp +26.7R and gold Retrace +22.9R; SOL Scalp −12.9R and USD/CAD Scalp −10.1R were the worst.
- **Coach:** raised the minimum stop five times, 0.6 → 1.1 ATR (win rate 17% on tight stops); flipped Scalp, rscalp, rintra and m30m1 session / D1 rules back and forth (see the churn table above); dropped intraday's "only against D1" on 7 Nov.
- **Owner:** new gold systems through the week (trend, H4 trendline, daily engulf, momentum pullback, trend fast); on 7 Nov Scalp, Swing, crypto trend and gold trend fast went to shadow; on 8 Nov LIT started as a gold shadow stream.

## News to respect

- **No US jobs report this week:** NFP came out on Fri 6 Nov; the next is Fri 4 Dec (08:30 New York).
- **Wed 11 Nov, Veterans Day:** US bond market holiday; thin dollar liquidity possible.
- US CPI and other releases: check the page's **News** tab for the exact days and times; the news guard is on.
