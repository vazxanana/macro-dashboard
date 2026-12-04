# Week of 2026-11-09

**Clean:** ETH, SOL, GBP/USD and USD/CHF are down on D1, H4 and H1; USD/CAD is up on all three.
**Messy:** Gold (D1 now down, H4 and H1 up), BTC and AUD/USD (D1 up, H4 and H1 down), EUR/USD (D1 down, H4 up) and XRP (H1 against D1 and H4). In those, trade with D1 only from its Origin, never against it.

_Snapshot 2026-11-09 05:40 UTC. Paper trading only._

<!-- live-rule:start -->
## Live Scalp rule check

Built by the Trader at 2026-12-04 04:58 UTC from snapshot, config and the 30-day replay. Rule now: Scalp (M15 → M1) against D1 only, not in asia/overlap, skips audusd. **Scalp is not live right now** (not in focusSetups), so nothing below trades live.

Session now: **asia** — the rule skips it, so no live Scalp until it ends.

| Market | D1 (source) | Live Scalp would | Scalp now | Replay, live rule |
|---|---|---|---|---|
| XAU/USD | down (OANDA) | no (not live, trades the replica instead, asia session) | IN ORIGIN buy | 10 trades, 50% won, +0.70R a trade |
| BTC/USD | down (Kraken) | no (not live, asia session) | READY sell (blocked: wrong side) | 33 trades, 30% won, −0.01R a trade |
| ETH/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 18 trades, 28% won, +0.05R a trade |
| SOL/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 22 trades, 23% won, −0.49R a trade |
| XRP/USD | down (Kraken) | no (not live, asia session) | READY sell (blocked: wrong side) | 49 trades, 33% won, −0.04R a trade |
| EUR/USD | down (OANDA) | no (not live, asia session) | IN ORIGIN sell | 28 trades, 18% won, −0.59R a trade |
| GBP/USD | down (OANDA) | no (not live, asia session) | IN ORIGIN buy | 15 trades, 33% won, −0.17R a trade |
| AUD/USD | down (OANDA) | no (not live, rule skips AUD/USD, asia session) | READY sell (blocked: wrong side) | 19 trades, 37% won, −0.04R a trade |
| USD/CAD | up (OANDA) | no (not live, asia session) | READY buy (blocked: wrong side) | 18 trades, 28% won, −0.34R a trade |
| USD/CHF | up (OANDA) | no (not live, asia session) | IN ORIGIN sell | 27 trades, 48% won, +0.54R a trade |

Replay total on the markets it trades live: 210 trades, −0.11R a trade (−23.06R), after spread and overnight financing on gold buys. Each signal still has to clear reward:risk ≥ 1.2, the 2-trades-per-market cap and the 3-hour re-entry rule.
<!-- live-rule:end -->

<!-- coach-churn:start -->
## Coach rule changes

Built by the Trader at 2026-12-04 04:58 UTC from the rule history. Rules the Coach changed by itself in the last 7 days (owner rules are not counted).

| Rule | Changes | Steps (oldest first) |
|---|---|---|
| intraday · hold to the second target | 1 | 11-27 hold to the second target |

1 changes on 1 rules. A rule that keeps moving is reacting to noise: the 150-day study found the Coach's choices do no better than dropping the same number of trades at random (research/edge/coach-learning).
<!-- coach-churn:end -->

<!-- desk-status:start -->
## Desk & mirror status

Built by the Trader at 2026-12-04 04:58 UTC. ICT desk: the last 7 days; mirror: the cTrader DEMO account (0.01 lot, demo only).

**ICT A-setups:** 5 signals (2 open, 3 closed, +1.46R, 33% won); 8 other signals tracked, not A-setups.
- open: ES buy from 7378.25, stop 7315 (H1 iFVG reversal, A+)
- open: YM buy from 50943, stop 50678 (H1 iFVG reversal, A+)

**Dip-buy candidate (NQ/ES, paper only):** 2 signals in 7 days, 2 closed +1.76R · recording since 2026-11-07.

**cTrader mirror:** ok · demo Fusion Markets · balance 9386.49 · 5 open (checked 2026-12-04 04:56 UTC).
- open: XAUUSD sell replica (xau-replica-1796306855-s) · fill 3747.23 vs council 3749.95 (+0.09R slippage)
- open: XAUUSD sell replica (xau-replica-1796313302-s) · fill 3753.09 vs council 3754.72 (+0.09R slippage)
- open: XAUUSD sell replica (xau-replica-1796329434-s) · fill 3752.25 vs council 3751.32 (−0.06R slippage)
- open: XAUUSD sell replica (xau-replica-1796313302-s-add) · fill 3726.06 vs council 3726.1 (+0.00R slippage)
- open: XAUUSD sell replica (xau-replica-1796306855-s-add) · fill 3703.29 vs council 3704.12 (+0.02R slippage)

**Execution vs paper:** 21 demo fills; slippage against the council entry +0.01R on average (median +0.02R, worst +0.86R; positive = worse than paper), median 23808s from council fill to demo order.

Last mirror events:
- 12-04 04:56 moved XAUUSD 52801892 protection: stop 3754.72 -> 3694.25 (council replica)
- 12-04 04:56 moved XAUUSD 52788361 protection: stop 3695.23 -> 3690.81 (council replica)
- 12-04 04:56 moved XAUUSD 52777464 protection: stop 3754.72 -> 3694.05 (council replica)
- 12-04 04:51 moved XAUUSD 52788361 protection: stop 3696.18 -> 3695.23 (council replica)
- 12-04 04:48 moved XAUUSD 52788361 protection: stop 3698.39 -> 3696.18 (council replica)
<!-- desk-status:end -->

<!-- coach-ledger:start -->
## Coach change ledger

Built by the Trader at 2026-12-04 04:58 UTC. Every rule the Coach changed by itself, the evidence it used and what happened 30 days later. Filter changes run as champion/challenger trials: the old rule keeps running as a shadow and the change stays only if it beats it on the same forward signals (20 where they disagree, shrunk edge ≥ +0.05R a signal; else back to the old rule after 60 days). Owner rules and live setups are not Coach changes.

| Date | Change | Evidence | Before → after (the sample it used) | Trial | 30 days later |
|---|---|---|---|---|---|
| 2026-11-27 | intraday: hold to the second target (backtest) | 107 trades over the last 30 days: the second target +0.79R per trade versus the first (t = 2.6), +1.47R and +0 | 101 at +0.58R in the 30 days before | — | due 2026-12-27 |
| 2026-11-27 | News guard on | Reviews: 14 losses came from high-impact news; no short-term trades from 15 min before to 45 min after news. | 1087 at +0.18R in the 30 days before | — | due 2026-12-27 |
| 2026-11-26 | News guard off for a re-test | Trades it blocked made 0.89R over 21. | 1082 at +0.18R in the 30 days before | — | due 2026-12-26 |
| 2026-11-17 | scalp: hold to the second target (backtest) | 456 trades over the last 30 days: the second target +0.36R per trade versus the first (t = 2.7), +0.38R and +0 | 510 at +0.20R in the 30 days before | — | due 2026-12-17 |
| 2026-11-12 | intraday: only a continuation BO as the confirming break (backtest) | 226 trades over the last 30 days: a continuation BO as the confirming break +0.28R each, a CHoCH as the confir | 85 at +0.34R in the 30 days before | — | due 2026-12-12 |
| 2026-11-07 | intraday: "only against D1" dropped (backtest) | -0.46R each over 135, the excluded side -0.37R over 99: the filter no longer helps. | 48 at +0.25R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | m30m1: only with D1 (from history) | against: -0.62R over 8 trades, too costly to keep taking while with is tested. | 28 at +0.71R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | scalp: skip the overlap session (from history) | -0.61R over 10 trades there; +0.32R elsewhere. | 274 at +0.09R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | m30m1: dropped the D1 rule (from history) | The trades it blocked made +1.36R over 19. | 28 at +0.71R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | rintra: dropped the D1 rule (from history) | The trades it blocked made +1.33R over 10. | 32 at +0.28R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | scalp: trading the overlap session again (from history) | Blocked trades made +0.27R over 12. | 268 at +0.06R in the 30 days before | — | due 2026-12-07 |
| 2026-11-07 | Minimum stop 1 → 1.1 ATR (from history) | Win rate 17% over 36 trades: stops get hit by normal candle noise. | 531 at +0.10R in the 30 days before | — | due 2026-12-07 |
| 2026-11-06 | scalp: skip the overlap session (from history) | -1.00R over 9 trades there; +0.04R elsewhere. | 234 at −0.08R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | rscalp: skip the newyork session (from history) | -0.51R over 31 trades there; +0.02R elsewhere. | 140 at +0.11R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | m30m1: only with D1 (from history) | against: -0.62R over 8 trades, too costly to keep taking while with is tested. | 19 at −0.15R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | m30m1: dropped the D1 rule (from history) | The trades it blocked made +0.45R over 9. | 16 at −0.18R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | rscalp: trading the asia session again (from history) | Blocked trades made +0.26R over 11. | 128 at +0.08R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | rscalp: trading the overlap session again (from history) | Blocked trades made +0.77R over 14. | 128 at +0.08R in the 30 days before | — | due 2026-12-06 |
| 2026-11-06 | Minimum stop 0.9 → 1 ATR (from history) | Win rate 17% over 36 trades: stops get hit by normal candle noise. | 425 at −0.07R in the 30 days before | — | due 2026-12-06 |
| 2026-11-05 | Minimum stop 0.8 → 0.9 ATR (from history) | Win rate 17% over 36 trades: stops get hit by normal candle noise. | 329 at −0.04R in the 30 days before | — | due 2026-12-05 |

17 changes with a 30-day result: 11 helped, 6 did not. Changes outside the trials (stop buffer, minimum stop, pauses) are a before/after, not a controlled test.
<!-- coach-ledger:end -->

<!-- macro:start -->
## Macro strategist

Built by the Macro strategist at 2026-12-04 03:48 UTC for 2026-12-07 (paper only, changes no rule or trade; full view in macro/forecast.json). Regime: **Dollar Smile right side (US outperformance) · liquidity flat · normal volatility**.

Gold Macro Score -1.07 → AUCTION (no macro edge) (real yield 4w z -1.28, DXY 4w z -1.26, 2Y 13w z -1.06, curve 13w z -0.66; 6-week path +0.13 → +0.05 → -0.96 → -0.75 → -0.75 → -1.07; week to 2026-12-04; gold below its 10-week average). Direction only, never a sell; paper reading.

| Market | P(up) | Lean | Exp. move | Main drivers | Replay hit / base | Brier vs coin |
|---|---|---|---|---|---|---|
| Gold | 49% | macro tilt down 5 pts | ±1.58% (20-day avg) | real yields down; macro composite down; real-yield 1-week momentum down | 53% / 54% (880 d) | 0.249 vs 0.25 |
| EUR/USD | 48% | base rate, no macro tilt | ±0.32% (20-day avg) | real yields down; real-yield 1-week momentum down; fed expectations down | 50% / 53% (879 d) | 0.2506 vs 0.25 |
| USD/JPY | 59% | macro tilt up 2 pts | ±0.24% (20-day avg) | real yields up; us 10y yield trend up; real-yield 1-week momentum up | 57% / 57% (879 d) | 0.2459 vs 0.25 |
| NQ (Nasdaq 100) | 53% | macro tilt down 2 pts | ±1.76% (20-day avg) | real yields down; real-yield 1-week momentum down; credit stress up | 55% / 55% (879 d) | 0.2476 vs 0.25 |
| ES (S&P 500) | 51% | macro tilt down 3 pts | ±1.04% (20-day avg) | real yields down; credit stress up; own price trend down | 53% / 54% (877 d) | 0.2484 vs 0.25 |

Next high-impact events:
- 2026-12-04 13:30 UTC CAD Employment Change (cons. 19.2K, prev. -4.7K): hot if ≥ 19.2K, cool if ≤ 19.2K, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-04 13:30 UTC CAD Unemployment Rate (cons. 6.7%, prev. 6.7%): hot if ≥ 6.8%, cool if ≤ 6.6%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-04 13:30 UTC USD Average Hourly Earnings m/m (cons. 0.3%, prev. 0.4%): hot if ≥ 0.4%, cool if ≤ 0.2%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ down.
- 2026-12-04 13:30 UTC USD Non-Farm Employment Change (cons. 92K, prev. 165K): hot if ≥ 115K, cool if ≤ 69K, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ mixed.
- 2026-12-04 13:30 UTC USD Unemployment Rate (cons. 4.1%, prev. 4.1%): hot if ≤ 4.0%, cool if ≥ 4.2%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ mixed.

Lessons from the Macro veteran: no challenger has beaten its incumbent on the replay yet; v_ry4w hit 0.516 t 0.82 vs ry hit 0.523 t 1.24; v_d2_4w hit 0.522 t 1.02 vs dgs2 hit 0.538 t 2.14; v_dxy4w hit 0.498 t -0.08 vs dxymom hit 0.492 t -0.44.

Macro strategist, Fri 4 Dec 03:48 UTC, for Mon 7 Dec (UTC day, open to close). Regime: Dollar Smile right side (US outperformance) · liquidity flat · normal volatility. Gold: 49% up (base rate 53%; macro tilt down 5 pts). Drivers lean down: real yields, macro composite. Expected move ±1.58% (20-day average). EUR/USD: 48% up (base rate 48%; base rate, no macro tilt, the replay finds no edge in its drivers). Drivers lean down: real yields, real-yield 1-week momentum; against: credit stress. Expected move ±0.32% (20-day average). USD/JPY: 59% up (base rate 57%; macro tilt up 2 pts). Drivers lean up: real yields, us 10y yield trend. Expected move ±0.24% (20-day average). NQ (Nasdaq 100): 53% up (base rate 56%; macro tilt down 2 pts). Drivers lean down: real yields, real-yield 1-week momentum; against: credit stress. Expected move ±1.76% (20-day average). ES (S&P 500): 51% up (base rate 54%; macro tilt down 3 pts). Drivers lean down: real yields, own price trend; against: credit stress. Expected move ±1.04% (20-day average). DXY: 52% up (mirror of EUR/USD). Gold Macro Score -1.07 → AUCTION (no macro edge) (real yield 4w z -1.28, DXY 4w z -1.26, 2Y 13w z -1.06, curve 13w z -0.66; 6-week path +0.13 → +0.05 → -0.96 → -0.75 → -0.75 → -1.07; week to 2026-12-04; gold below its 10-week average). Direction only, never a sell; paper reading. Coming up: CAD Employment Change Fri 4 Dec 13:30 UTC (consensus 19.2K, previous -4.7K): if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.58%; CAD Unemployment Rate Fri 4 Dec 13:30 UTC (consensus 6.7%, previous 6.7%): if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.58%; USD Average Hourly Earnings m/m Fri 4 Dec 13:30 UTC (consensus 0.3%, previous 0.4%): if hot, gold down, USD up, NQ down; gold usually moves ±1.58%; USD Non-Farm Employment Change Fri 4 Dec 13:30 UTC (consensus 92K, previous 165K): if hot, gold down, USD up, NQ mixed; gold usually moves ±1.58%. Honesty check: on the 880-day walk-forward replay the gold calls hit 53% against a 54% base rate (Brier 0.249 vs 0.25 for a coin flip, Pesaran-Timmermann 0.77): no proven edge (about the base rate). Treat the direction odds as context, not trade signals. Move size: all five markets keep the naive 20-day average: none of the 4 models tried beat it out of sample on both MAE and QLIKE, on all days and on CPI / NFP / FOMC days. CPI / NFP / FOMC days moved gold 0.991% on average against 0.884% on other days, but no model turned that into a better forecast.
<!-- macro:end -->

<!-- postmortems:start -->
## Loss post-mortems

Built by the Analyst (last post-mortem 2026-12-04 01:07 UTC) from the live paper losses of the last 7 days, once the Trader has watched what price did after the stop. Tags (hunt / noise / late / news) are set only when the evidence is clear; where the owner reviewed a loss, the owner's tags count instead.

**1 loss:** no clear tag 1. Small sample: read these as single cases, not a pattern.

| Closed (UTC) | Trade | Finding | Tags | MFE; after the stop | Timing | HTF against |
|---|---|---|---|---|---|---|
| 12-03 01:06 | XAU/USD Replica sell | Ordinary loss | — | +0.90R; no target in 24 h | — | none |
<!-- postmortems:end -->

<!-- what-changed:start -->
## What changed

Daily, for 2026-12-04 (UTC). Each setup's last 20 closed paper trades (live and shadow) against its whole record, in R after costs. The change is tested last 20 vs the trades before them (Welch t): |t| under 1 is noise, 1 to 2 a weak sign, 2 or more (with 20+ earlier trades) a fair one. Nothing here is an edge unless its n and t say so.

**Last 24 h:** 23 trades closed (1 live), +10.60R (live −0.77R).

| Setup | Trades (live) | All-time R a trade | Last 20 | 20 as of 24 h ago | Change | Confidence |
|---|---|---|---|---|---|---|
| Scalp (scalp) | 510 (15) | −0.01 (t -0.1) | −0.42 | −0.42 | **decaying** | low (t -1.3, 20 vs 490) |
| Retrace (rscalp) | 282 (6) | −0.35 (t -3.7) | −0.10 | −0.10 | steady (within noise) | none (t 0.8) |
| Intraday (intraday) | 101 (5) | +0.50 (t 2.9) | +1.33 | +1.33 | **improving** | fair (t 3.0, 20 vs 81) |
| M30 (m30m1) | 95 (0) | +0.11 (t 0.6) | −0.58 | −0.56 | **decaying** | fair (t -2.7, 20 vs 75) |
| Retrace (rintra) | 50 (5) | −0.10 (t -0.3) | −0.59 | −0.59 | **decaying** | low (t -1.4, 20 vs 30) |
| Position (position) | 44 (1) | +1.33 (t 2.4) | +1.64 | +1.23 | steady (within noise) | none (t 0.5) |
| Retrace (rswing) | 29 (0) | −0.21 (t -1.6) | −0.19 | −0.13 | too few to compare | small sample (n 29) |
| Swing (swing) | 26 (1) | +0.95 (t 1.9) | +1.17 | +0.94 | too few to compare | small sample (n 26) |
| Gold momentum pullback (gmp) | 6 (0) | +0.51 (t 1.0) | +0.51 (only 6) | — | too few to compare | small sample (n 6) |
| Replica (replica) | 3 (3) | +0.06 (t 0.1) | +0.06 (only 3) | — | too few to compare | small sample (n 3) |
| Gold H4 trendline (gtl) | 2 (1) | −0.22 (t -0.3) | −0.22 (only 2) | — | too few to compare | small sample (n 2) |
| Gold daily engulf (geg) | 2 (2) | −1.03 (t -34.3) | −1.03 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha BO system add (mosha-bo) | 2 (0) | +0.78 (t 1.0) | +0.78 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha cycle (pullback) (mcycle) | 1 (0) | −1.02 (t 0.0) | −1.02 (only 1) | — | too few to compare | small sample (n 1) |

**Why:**
- **Intraday** (intraday) is improving: +1.33R a trade over the last 20 vs +0.29R before; won 80% of the last 20 (was 41%); biggest mover: with-D1 trades, 14 of the last 20 (was 47% of trades) at +1.27R a trade (was +0.23R a trade). Confidence fair (t 3.0). Whole record: positive and unlikely to be luck (n 101, t 2.9), on paper.
- **M30** (m30m1) is decaying: −0.58R a trade over the last 20 vs +0.29R before; won 15% of the last 20 (was 39%); biggest mover: with-D1 trades, 8 of the last 20 (was 71% of trades) at −1.02R a trade (was +0.68R a trade). Confidence fair (t -2.7). Whole record: no proven edge (n 95, t 0.6).
- **Retrace** (rintra) is decaying: −0.59R a trade over the last 20 vs +0.23R before; won 30% of the last 20 (was 43%); biggest mover: asia session, 3 of the last 20 (was 40% of trades) at −2.73R a trade (was +1.01R a trade). Confidence low (t -1.4). Whole record: no proven edge (n 50, t -0.3).
- **Scalp** (scalp) is decaying: −0.42R a trade over the last 20 vs +0.00R before; won 25% of the last 20 (was 33%); biggest mover: overlap session, 11 of the last 20 (was 21% of trades) at −0.84R a trade (was +0.12R a trade). Confidence low (t -1.3). Whole record: no proven edge (n 510, t -0.1).

**Edge check:** intraday +0.50R a trade (n 101, t 2.9); position +1.33R a trade (n 44, t 2.4): positive with t ≥ 2 on paper (after modelled costs); live fills can still differ.
<!-- what-changed:end -->

<!-- fidelity:start -->
## Replay fidelity

Checked 2026-12-04 04:36 UTC; live signals 2026-11-04 to 2026-12-04.

- **Same price feed** (the fair test): the replay found 69% of 720 live signals; on 390 closed pairs the result had the same sign 98% of the time (live +0.20R vs replay +0.16R a trade before costs).
- **All markets:** 58% of comparable live signals found (564 matched of 966); outcome sign agrees 97% on 444 closed pairs.
- **Why live signals were missed:** replay gap 150, data feed 147, feed differs 136 (of 552).
- **Feeds (replay / live):** eurusd OANDA / live Kraken+OANDA · gbpusd OANDA / live Kraken+OANDA · eth Kraken / live Kraken · sol Kraken / live Kraken · usdchf OANDA / live Kraken+OANDA · xau OANDA / live Kraken+OANDA · audusd OANDA / live Kraken+OANDA · btc Kraken / live Kraken · usdcad OANDA / live Kraken+OANDA · xrp Kraken / live Kraken.
- **Live loop gaps (48 h):** 12-02 02:13 for 3.6 h, 12-02 05:51 for 4.1 h, 12-02 09:57 for 3.1 h, 12-02 17:09 for 7.6 h, 12-03 02:11 for 3.3 h, 12-03 05:35 for 3.9 h: no live signals were possible then.
<!-- fidelity:end -->

<!-- gold-systems:start -->
## Live gold systems now

Built by the Trader at 2026-12-04 04:58 UTC from its own snapshot and the live record. Status only: what each Meridian system is waiting for right now; the Book column says which trade live on paper and which are paper shadows; the Scalp block below describes a shadow system.

| System | Book | Now | On |
|---|---|---|---|
| Gold replica | live | gate open: 2.68% average daily range, gate 2.50% | 5 open |
| Mosha BO | shadow (paper, owner 11 Nov) | H4 BO buy at 3704.49 (12-03 12:00 UTC); waiting for the H1 BO the other way (the retracement). Weekly structure is against it: the trade would be recorded as a shadow. | nothing on |
| Mosha cycle | shadow (paper, owner 11 Nov) | H4 moving up from 3704.49; waiting for the H1 ChoCh that starts the pullback. | nothing on |
| Gold trend | live | waiting for a daily close above the 20-day high 4141.45 (last close 3728.45) | nothing on |
| Gold trend fast | shadow | in a trade, stop 3505.90 | paper only |
| Gold H4 trendline | shadow (paper, owner 11 Nov) | no falling H4 trendline through two pivot highs right now | nothing on |
| Gold daily engulf | live | daily close 3728.45 below the 20-day average 3757.78; zone 3587.39-3677.56 (blocked: below 20-day average) | nothing on |
| Gold momentum pullback | shadow (paper, owner 11 Nov) | D1 up; no pullback zone watched · paper test | nothing on |
| NQ New York open run | shadow (paper, owner 11 Nov; research.json) | last session 2026-12-01: sell loss −1.00R; next at the 09:30 New York open | — |
<!-- gold-systems:end -->

<!-- veteran:start -->
## Macro veteran

Built by the Macro veteran at 2026-11-29 23:34 UTC from the strategist's data (paper only; full view in macro/veteran.json). Shock fingerprint: **Dovish repricing driven by growth fear** (medium confidence). Consensus: **AUCTION**.

| Topic | Macro strategist | Macro veteran | Stance |
|---|---|---|---|
| Direction for gold | Gold Macro Score −0.65 → AUCTION (no macro edge); next-day P(up) 53% | 7 of 8 channels observed; tally −1 → neutral | agree |
| Real yields | 10Y TIPS 2.73%, falling (vote down); score z (4-week fall) −0.59 | 10Y TIPS 2.73%, −15 bp on the week, +9 bp over 4 weeks | qualify |
| US dollar | +0.19 pts in 5 sessions (vote flat); score z (4-week fall) −0.91 | DXY 104.02, +0.18% on the week, +1.92% over 4 weeks · broad USD +1.85% over 4 weeks | qualify |
| Inflation and the next release | 2.15%, −1 bp a week (vote flat); playbook: BOJ Gov Ueda Speaks 2026-11-30 01:05 UTC | 10Y breakeven 2.15%, −1 bp on the week. A red-folder event lands within 72 hours (BOJ Gov Ueda Speaks): the view is conditional and the plan is to read real yields and the dollar after the print, not before. | agree |
| Positioning | 103k net, −1k in 4 weeks, 34th pct, week of 2026-11-17 (vote flat) | COT managed money 103k net, −1k over 4 weeks, 21st percentile of 3 years (positions as of 2026-11-17) (lagged more than 12 days) | agree |
| Regime | Dollar Smile left side (stress) · dollar liquidity rising · VIX curve inverted (stress) | Dovish repricing driven by growth fear (medium confidence) · clues: 2Y −19 bp, 10Y real −15 bp, HY +25 bp, VIX 26.8 | agree |

No macro edge from either member: auction. Direction comes from the technical systems; the macro layer sets event risk and size only. Event within 72 hours (BOJ Gov Ueda Speaks): the bias is conditional until the print.

Fails if: 10Y TIPS real yield above 2.88% (+15 bp from 2.73%) ends the real-rate support; DXY above 105.6 (+1.5%) says the dollar is still rising against gold; gold is already below the 10-week average 4018: the trend tiebreaker is off until a weekly close back above it.

Channels: Real-rate opportunity cost 0 · Inflation expectations 0 · US dollar − · Central-bank path 0 · Risk, safe haven and liquidity + · Investment flows and positioning 0 (stale) · Official reserves and physical demand n/a · Price confirmation −.

Forecast ledger: 4 issued, 0 resolved. 0 resolved: too few to judge calibration (20 weekly forecasts is the minimum the playbook asks for)

Scoreboard (who was right on gold's direction per topic, 20 trading days on): 0 resolved weeks, 4 pending.

Releases (expectation captured before, first print kept): Employment Change 2026-12-04 exp 20.3K, print pending · Unemployment Rate 2026-12-04 exp 6.7%, print pending · Average Hourly Earnings m/m 2026-12-04 exp 0.3%, print pending · Non-Farm Employment Change 2026-12-04 exp 92K, print pending · CPI m/m 2026-12-02 exp -0.3%, print pending · GDP q/q 2026-12-02 exp 0.5%, print pending · RBA Gov Bullock Speaks 2026-12-01 exp n/a, print pending · GDP m/m 2026-11-30 exp -0.1%, print pending.

Teaching: The strategist has adopted none of the veteran's challengers yet. v_ry4w hit 52%, t 0.82 vs ry hit 52%, t 1.17; v_d2_4w hit 52%, t 1.02 vs dgs2 hit 54%, t 2.29; v_dxy4w hit 50%, t -0.08 vs dxymom hit 49%, t -0.4. A challenger is adopted when it is proven on the replay (t ≥ 3, n ≥ 30) and beats its incumbent; it is handed back when it stops being proven.

**This week: no macro edge for gold, neutral (57% chance it is higher by 25 Dec, base 57%). CHF CPI m/m (Wed 2 Dec, 07:30 UTC) is the event that matters most. Watch $3,690 above and $3,600 below. Levels as of the 27 Nov close.**

Calibration: Not enough scored calls yet: 40 of 30, over 3 of 4 weeks. Probabilities are used as computed until then.

Event playbook: JPY BOJ Gov Ueda Speaks 2026-11-30 01:05 UTC: consensus n/a (previous n/a). Act after the release, not before (¼ starter). Descriptive, not a tested edge. · CAD GDP m/m 2026-11-30 13:30 UTC: consensus -0.1% (previous 0.0%). Act after the release, not before (¼ starter). Descriptive, not a tested edge. · AUD RBA Gov Bullock Speaks 2026-12-01 08:15 UTC: consensus n/a (previous n/a). Act after the release, not before (¼ starter). Descriptive, not a tested edge. · AUD GDP q/q 2026-12-02 00:30 UTC: consensus 0.5% (previous 0.4%). Act after the release, not before (¼ starter). Descriptive, not a tested edge. · CHF CPI m/m 2026-12-02 07:30 UTC: consensus -0.3% (previous 0.2%). Act after the release, not before (¼ starter). Descriptive, not a tested edge.

Since last week: Bias unchanged: neutral (57%); Gold $3,568 → $3,652 (+2.4%); New: CHF CPI m/m on Wed, 02 Dec is the week's pivot; Dropped: Real yields flat 6 bp in 4 weeks (10Y TIPS 2.73%); 13-week high $4,632 → $4,511 (−2.6%); 200-day average $4,383 → $4,377 (−0.2%); 50-day average (= the 10-week average) $4,032 → $4,018 (−0.4%); 20-day average $3,842 → $3,830 (−0.3%); Last week's high $3,901 → $3,690 (−5.4%); Last week's low $3,503 → $3,427 (−2.2%).

### The veteran's briefing

1. **CHF CPI m/m on Wed, 02 Dec is the week's pivot**: CPI m/m at 2026-12-02 07:30 UTC: consensus -0.3%, previous 0.2% (2026-11-29 05:55 UTC (captured before the release); economic calendar (Forex Factory feed via the strategist); veteran-expectations.json); typical gold day move 1.53% (naive: mean absolute move of the last 20 days) (2026-11-29; macro/forecast.json playbook); also this week: BOJ Gov Ueda Speaks, GDP m/m, RBA Gov Bullock Speaks, GDP q/q, Employment Change, Unemployment Rate, Average Hourly Earnings m/m, Non-Farm Employment Change, Unemployment Rate (2026-11-29; calendar). What would change the view: the print against the captured -0.3% and the release-day 10Y TIPS move against the 6.11 bp typical CPI day (2022-24 study).
2. **The 20 closest past set-ups: gold higher 20 sessions on in 75% (all weeks 56%)**: 20-session median +3.35% (middle half +0.3% to +4.5%); 5-session median +1.08%, up 70% (2026-11-27; council daily candles + FRED weekly history, analogs since 2007-03-16). What would change the view: a week that moves the fingerprint (real yields, the dollar or gold's place in its range) changes the analog set.
3. **Stress gauges are lit (VIX 27), funding still calm**: VIX 26.8 (2026-11-26; Cboe via FRED VIXCLS / VXVCLS); HY OAS 3.77%, +25 bp on the week (2026-11-26; FRED BAMLH0A0HYM2 (ICE BofA)); SOFR − EFFR 7 bp (2026-11-25; NY Fed SOFR / EFFR via FRED). What would change the view: VIX/VIX3M back below 1 ends the stress read; SOFR − EFFR above 15 bp would make it a funding squeeze (gold sold for cash).
4. **Gold below its 10-week average (−9.1%); Gold Macro Score −0.65 (AUCTION)**: gold 3652.32 vs 10-week average 4018; −33.8% from the 52-week closing high (2026-11-27; council daily gold candles (OANDA)); Gold Macro Score −0.65 → AUCTION (no macro edge) (2026-11-27; council/macroscore.mjs (tested 2007-26, 4-week horizon)). What would change the view: a weekly close above the 10-week average 4018, or the score crossing +0.25.
5. **Speculators' gold length is middle of its range (21st percentile of 3 years)**: managed money net 103k, −9.4k on the week, −1.3k over 4 weeks (−1.24 sd) (2026-11-17 (positions; published about 2026-11-20); CFTC Disaggregated COT). What would change the view: the next COT (Friday) moving net length into the top or bottom 20% of its 3-year range.
6. **Dollar firmer over 4 weeks (DXY 104.02, +1.92%)**: DXY 104.02, +1.92% over 4 weeks (z +0.9) (2026-11-27; ICE DXY formula on the council's OANDA daily FX closes). What would change the view: DXY through 102.46 (−1.5%) would turn the dollar channel.

- H1 · 55%: If gold holds above $3,600 (round number), it closes at or above $3,690 (last week's high) by 2026-12-04 before any close below $3,600. Of 20 analogs, 12 (60%) made this move first within 5 sessions vs 46% of all 1016 weeks since 2007-03-16; the analogs favour this side. Invalidated by a daily close below $3,600 before the target; and watch: the print against the captured -0.3% and the release-day 10Y TIPS move against the 6.11 bp typical CPI day (2022-24 study).
- H2 · 44%: Gold's daily closes stay between $3,427 (last week's low) and $3,690 (last week's high) every day through 2026-12-04. 8 of 20 analogs stayed inside the same distances for 5 sessions vs 51% of all weeks: a break of the range is the more likely path. Invalidated by any daily close outside $3,427-$3,690.
- H3 · 63%: DXY closes 2026-12-25 below 104.02 (the 2026-11-27 close). 14 of 20 analogs saw the DXY lower 20 sessions on vs 49% of all weeks. Gold usually moves the other way, except in stress (both bid). Invalidated by DXY above 105.58 (+1.5%) on a close.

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
