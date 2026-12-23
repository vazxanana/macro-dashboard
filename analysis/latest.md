# Week of 2026-11-09

**Clean:** ETH, SOL, GBP/USD and USD/CHF are down on D1, H4 and H1; USD/CAD is up on all three.
**Messy:** Gold (D1 now down, H4 and H1 up), BTC and AUD/USD (D1 up, H4 and H1 down), EUR/USD (D1 down, H4 up) and XRP (H1 against D1 and H4). In those, trade with D1 only from its Origin, never against it.

_Snapshot 2026-11-09 05:40 UTC. Paper trading only._

<!-- live-rule:start -->
## Live Scalp rule check

Built by the Trader at 2026-12-23 02:51 UTC from snapshot, config and the 30-day replay. Rule now: Scalp (M15 → M1) against D1 only, not in asia, skips audusd. **Scalp is not live right now** (not in focusSetups), so nothing below trades live.

Session now: **asia** — the rule skips it, so no live Scalp until it ends.

| Market | D1 (source) | Live Scalp would | Scalp now | Replay, live rule |
|---|---|---|---|---|
| XAU/USD | down (OANDA) | no (not live, trades the replica instead, asia session) | IN ORIGIN buy | 25 trades, 12% won, −0.65R a trade |
| BTC/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 43 trades, 19% won, −0.32R a trade |
| ETH/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 23 trades, 17% won, −0.57R a trade |
| SOL/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 30 trades, 23% won, −0.37R a trade |
| XRP/USD | down (Kraken) | no (not live, asia session) | IN ORIGIN buy | 49 trades, 10% won, −0.71R a trade |
| EUR/USD | down (OANDA) | no (not live, asia session) | IN ORIGIN buy | 41 trades, 15% won, −0.70R a trade |
| GBP/USD | down (OANDA) | no (not live, asia session) | IN ORIGIN buy | 22 trades, 9% won, −0.80R a trade |
| AUD/USD | down (OANDA) | no (not live, rule skips AUD/USD, asia session) | READY buy | 25 trades, 16% won, −0.67R a trade |
| USD/CAD | up (OANDA) | no (not live, asia session) | IN ORIGIN sell | 21 trades, 19% won, −0.62R a trade |
| USD/CHF | up (OANDA) | no (not live, asia session) | READY buy (blocked: wrong side) | 35 trades, 17% won, −0.65R a trade |

Replay total on the markets it trades live: 264 trades, −0.59R a trade (−154.97R), after spread and overnight financing on gold buys. Each signal still has to clear reward:risk ≥ 1.2, the 2-trades-per-market cap and the 3-hour re-entry rule.
<!-- live-rule:end -->

<!-- coach-churn:start -->
## Coach rule changes

Built by the Trader at 2026-12-23 02:51 UTC from the rule history. Rules the Coach changed by itself in the last 7 days (owner rules are not counted).

| Rule | Changes | Steps (oldest first) |
|---|---|---|
| intraday · back to the first target | 1 | 12-20 back to the first target |
| News guard off for a re-test | 1 | 12-18 News guard off for a re-test |
| scalp · back to the first target | 1 | 12-18 back to the first target |

3 changes on 3 rules. A rule that keeps moving is reacting to noise: the 150-day study found the Coach's choices do no better than dropping the same number of trades at random (research/edge/coach-learning).
<!-- coach-churn:end -->

<!-- desk-status:start -->
## Desk & mirror status

Built by the Trader at 2026-12-23 02:51 UTC. ICT desk: the last 7 days; mirror: the cTrader DEMO account (0.01 lot, demo only).

**ICT A-setups:** 4 signals (0 open, 4 closed, +8.15R, 100% won); 7 other signals tracked, not A-setups.

**Dip-buy candidate (NQ/ES, paper only):** 1 signal in 7 days, 1 closed +2.84R · recording since 2026-11-07.

**cTrader mirror:** not configured: CTRADER_CLIENT_ID, CTRADER_CLIENT_SECRET, CTRADER_ACCESS_TOKEN, CTRADER_REFRESH_TOKEN missing (checked 2026-12-22 22:01 UTC).

**Execution vs paper:** 7 demo fills; slippage against the council entry +0.03R on average (median +0.02R, worst +0.09R; positive = worse than paper), median 107s from council fill to demo order.

Last mirror events:
- 12-19 11:12 error: could not reach the cTrader demo server
- 12-19 10:26 error: CANT_ROUTE_REQUEST: Cannot route request
- 12-19 04:49 error: could not reach the cTrader demo server
- 12-18 09:00 balance 1.11 against a day start of 26.77: read as an account reset, the day starts again
- 12-18 07:46 balance moved -11.09 with no position closed: read as a withdrawal, the day start moves with it
<!-- desk-status:end -->

<!-- coach-ledger:start -->
## Coach change ledger

Built by the Trader at 2026-12-23 02:51 UTC. Every rule the Coach changed by itself, the evidence it used and what happened 30 days later. Filter changes run as champion/challenger trials: the old rule keeps running as a shadow and the change stays only if it beats it on the same forward signals (20 where they disagree, shrunk edge ≥ +0.05R a signal; else back to the old rule after 60 days). Owner rules and live setups are not Coach changes.

**Trials running**

| Setup | Challenger (in force) | Champion (shadow) | Since | Disagreeing signals | Challenger vs champion |
|---|---|---|---|---|---|
| scalp | trade the overlap session | skip the overlap session | 2026-12-05 | 0 of 20 | +0.00R (shrunk +0.00R a signal) |

| Date | Change | Evidence | Before → after (the sample it used) | Trial | 30 days later |
|---|---|---|---|---|---|
| 2026-12-20 | intraday: back to the first target (backtest) | 219 trades over the last 30 days: the second target -0.00R per trade versus the first (t = -0.0), +0.01R and - | no trades in the 30 days before | — | due 2027-01-19 |
| 2026-12-18 | scalp: back to the first target (backtest) | 456 trades over the last 30 days: the second target -0.06R per trade versus the first (t = -0.5), +0.04R and - | no trades in the 30 days before | — | due 2027-01-17 |
| 2026-12-18 | News guard off for a re-test | 21 days old: re-testing without it. | 134 at +0.30R in the 30 days before | — | due 2027-01-17 |
| 2026-12-09 | intraday: "only a continuation BO as the confirming break" dropped (backtest) | +0.06R each over 100, the excluded side +0.09R over 144: the filter no longer helps. | 34 at +0.95R in the 30 days before | — | due 2027-01-08 |
| 2026-12-05 | scalp: trading the overlap session again | 90 trades at +0.36R (t 2.01, shrunk +0.32R) | 251 at +0.37R → 341 at +0.37R | running | due 2027-01-04 |
| 2026-11-27 | intraday: hold to the second target (backtest) | 107 trades over the last 30 days: the second target +0.79R per trade versus the first (t = 2.6), +1.47R and +0 | 101 at +0.58R in the 30 days before | — | due 2026-12-27 |
| 2026-11-27 | News guard on | Reviews: 14 losses came from high-impact news; no short-term trades from 15 min before to 45 min after news. | 1087 at +0.18R in the 30 days before | — | due 2026-12-27 |
| 2026-11-26 | News guard off for a re-test | Trades it blocked made 0.89R over 21. | 1082 at +0.18R in the 30 days before | — | due 2026-12-26 |
| 2026-11-17 | scalp: hold to the second target (backtest) | 456 trades over the last 30 days: the second target +0.36R per trade versus the first (t = 2.7), +0.38R and +0 | 510 at +0.20R in the 30 days before | — | no trades |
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

38 changes with a 30-day result: 24 helped, 14 did not. Changes outside the trials (stop buffer, minimum stop, pauses) are a before/after, not a controlled test.
<!-- coach-ledger:end -->

<!-- macro:start -->
## Macro strategist

Built by the Macro strategist at 2026-12-23 02:54 UTC for 2026-12-24 (paper only, changes no rule or trade; full view in macro/forecast.json). Regime: **Dollar Smile trough (global growth) · dollar liquidity rising · normal volatility**.

Gold Macro Score -0.52 → AUCTION (no macro edge) (real yield 4w z -0.36, DXY 4w z -0.93, 2Y 13w z -0.12, curve 13w z -0.66; 6-week path -0.75 → -0.75 → -0.99 → -0.31 → -0.47 → -0.52; week to 2026-12-25, not closed; gold below its 10-week average). Direction only, never a sell; paper reading.

| Market | P(up) | Lean | Exp. move | Main drivers | Replay hit / base | Brier vs coin |
|---|---|---|---|---|---|---|
| Gold | 50% | macro tilt down 3 pts | ±1.4% (20-day avg) | real yields down; macro composite down; real-yield 1-week momentum down | 53% / 53% (880 d) | 0.2488 vs 0.25 |
| EUR/USD | 48% | base rate, no macro tilt | ±0.33% (20-day avg) | real yields down; real-yield 1-week momentum down; fed expectations down | 51% / 52% (879 d) | 0.2503 vs 0.25 |
| USD/JPY | 58% | macro tilt up 1 pt | ±0.18% (20-day avg) | real yields up; us 10y yield trend up; real-yield 1-week momentum up | 57% / 57% (879 d) | 0.2462 vs 0.25 |
| NQ (Nasdaq 100) | 56% | base rate, no macro tilt | ±1.64% (20-day avg) | real yields down; real-yield 1-week momentum down; credit stress up | 56% / 56% (879 d) | 0.2473 vs 0.25 |
| ES (S&P 500) | 55% | macro tilt up 1 pt | ±1.08% (20-day avg) | real yields down; credit stress up; own price trend up | 53% / 54% (877 d) | 0.2485 vs 0.25 |

Next high-impact events:
- 2026-12-23 13:30 UTC CAD GDP m/m (cons. 0.2%, prev. -0.3%): hot if ≥ 0.3%, cool if ≤ 0.1%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold mixed, EUR/USD mixed, USD/JPY mixed, NQ mixed.
- 2026-12-23 13:30 UTC USD Core PCE Price Index m/m (cons. 0.2%, prev. 0.3%): hot if ≥ 0.3%, cool if ≤ 0.1%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ down.
- 2026-12-23 13:30 UTC USD Final GDP q/q (cons. 4.3%, prev. 4.3%): hot if ≥ 4.4%, cool if ≤ 4.2%, in line in between (one reporting step; ±1 SD once 8 surprises are logged); hot → gold down, EUR/USD down, USD/JPY up, NQ mixed.
- 2026-12-24 01:05 UTC JPY BOJ Gov Ueda Speaks: no consensus published: judge it against the previous print; hawkish → gold mixed, EUR/USD mixed, USD/JPY down, NQ mixed.

Lessons from the Macro veteran: no challenger has beaten its incumbent on the replay yet; v_ry4w hit 0.515 t 0.75 vs ry hit 0.527 t 1.46; v_d2_4w hit 0.523 t 1.02 vs dgs2 hit 0.54 t 2.28; v_dxy4w hit 0.502 t 0.08 vs dxymom hit 0.495 t -0.29.

Macro strategist, Wed 23 Dec 02:54 UTC, for Thu 24 Dec (UTC day, open to close). Regime: Dollar Smile trough (global growth) · dollar liquidity rising · normal volatility. Thu 24 Dec has JPY BOJ Gov Ueda Speaks on the calendar; not a CPI, jobs or Fed day, so the move forecast stays a normal day's. Gold: 50% up (base rate 53%; macro tilt down 3 pts). Drivers lean down: real yields, macro composite; against: inflation expectations. Expected move ±1.4% (20-day average). EUR/USD: 48% up (base rate 48%; base rate, no macro tilt, the replay finds no edge in its drivers). Drivers lean down: real yields, real-yield 1-week momentum; against: usd 5-day momentum. Expected move ±0.33% (20-day average). USD/JPY: 58% up (base rate 56%; macro tilt up 1 pt). Drivers lean up: real yields, us 10y yield trend; against: usd 5-day momentum. Expected move ±0.18% (20-day average). NQ (Nasdaq 100): 56% up (base rate 56%; base rate, no macro tilt). Drivers lean up: credit stress, own price trend; against: real yields. Expected move ±1.64% (20-day average). ES (S&P 500): 55% up (base rate 54%; macro tilt up 1 pt). Drivers lean up: credit stress, own price trend; against: real yields. Expected move ±1.08% (20-day average). DXY: 52% up (mirror of EUR/USD). Gold Macro Score -0.52 → AUCTION (no macro edge) (real yield 4w z -0.36, DXY 4w z -0.93, 2Y 13w z -0.12, curve 13w z -0.66; 6-week path -0.75 → -0.75 → -0.99 → -0.31 → -0.47 → -0.52; week to 2026-12-25, not closed; gold below its 10-week average). Direction only, never a sell; paper reading. Coming up: USD Core PCE Price Index m/m Wed 23 Dec 13:30 UTC (consensus 0.2%, previous 0.3%): if hot, gold down, USD up, NQ down; gold usually moves ±1.4%; CAD GDP m/m Wed 23 Dec 13:30 UTC (consensus 0.2%, previous -0.3%): if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.4%; JPY BOJ Gov Ueda Speaks Thu 24 Dec 01:05 UTC: if hawkish, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.4%. Honesty check: on the 880-day walk-forward replay the gold calls hit 53% against a 53% base rate (Brier 0.2488 vs 0.25 for a coin flip, Pesaran-Timmermann 0.93): no proven edge (about the base rate). Treat the direction odds as context, not trade signals. Move size: all five markets keep the naive 20-day average: none of the 4 models tried beat it out of sample on both MAE and QLIKE, on all days and on CPI / NFP / FOMC days. CPI / NFP / FOMC days moved gold 1.036% on average against 0.896% on other days, but no model turned that into a better forecast.
<!-- macro:end -->

<!-- postmortems:start -->
## Loss post-mortems

Built by the Analyst (last post-mortem 2026-12-06 23:06 UTC) from the live paper losses of the last 7 days, once the Trader has watched what price did after the stop. Tags (hunt / noise / late / news) are set only when the evidence is clear; where the owner reviewed a loss, the owner's tags count instead.

No live loss with a finished post-mortem in the last 7 days.
<!-- postmortems:end -->

<!-- what-changed:start -->
## What changed

Daily, for 2026-12-23 (UTC). Each setup's last 20 closed paper trades (live and shadow) against its whole record, in R after costs. The change is tested last 20 vs the trades before them (Welch t): |t| under 1 is noise, 1 to 2 a weak sign, 2 or more (with 20+ earlier trades) a fair one. Nothing here is an edge unless its n and t say so.

**Last 24 h:** 0 trades closed (0 live), +0.00R (live +0.00R).

| Setup | Trades (live) | All-time R a trade | Last 20 | 20 as of 24 h ago | Change | Confidence |
|---|---|---|---|---|---|---|
| Scalp (scalp) | 510 (15) | −0.01 (t -0.1) | −0.42 | −0.42 | **decaying** | low (t -1.3, 20 vs 490) |
| Retrace (rscalp) | 282 (6) | −0.35 (t -3.7) | −0.10 | −0.10 | steady (within noise) | none (t 0.8) |
| Intraday (intraday) | 101 (5) | +0.50 (t 2.9) | +1.33 | +1.33 | **improving** | fair (t 3.0, 20 vs 81) |
| M30 (m30m1) | 97 (0) | +0.08 (t 0.5) | −0.58 | −0.58 | **decaying** | fair (t -2.7, 20 vs 77) |
| Position (position) | 54 (1) | +1.40 (t 3.1) | +2.69 | +2.69 | **improving** | low (t 1.9, 20 vs 34) |
| Retrace (rintra) | 50 (5) | −0.10 (t -0.3) | −0.59 | −0.59 | **decaying** | low (t -1.4, 20 vs 30) |
| Swing (swing) | 29 (1) | +1.06 (t 2.4) | +1.15 | +1.15 | too few to compare | small sample (n 29) |
| Retrace (rswing) | 29 (0) | −0.21 (t -1.6) | −0.19 | −0.19 | too few to compare | small sample (n 29) |
| Replica add (replica) | 9 (9) | +1.11 (t 1.4) | +1.11 (only 9) | — | too few to compare | small sample (n 9) |
| Gold momentum pullback (gmp) | 6 (0) | +0.51 (t 1.0) | +0.51 (only 6) | — | too few to compare | small sample (n 6) |
| Gold H4 trendline (gtl) | 3 (1) | −0.10 (t -0.2) | −0.10 (only 3) | — | too few to compare | small sample (n 3) |
| Gold daily engulf (geg) | 2 (2) | −1.03 (t -34.3) | −1.03 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha BO system add (mosha-bo) | 2 (0) | +0.78 (t 1.0) | +0.78 (only 2) | — | too few to compare | small sample (n 2) |
| Mosha cycle (pullback) (mcycle) | 1 (0) | −1.02 (t 0.0) | −1.02 (only 1) | — | too few to compare | small sample (n 1) |
| Gold trend fast (gtrend5) | 1 (0) | −0.38 (t 0.0) | −0.38 (only 1) | — | too few to compare | small sample (n 1) |

**Why:**
- **Intraday** (intraday) is improving: +1.33R a trade over the last 20 vs +0.29R before; won 80% of the last 20 (was 41%); biggest mover: with-D1 trades, 14 of the last 20 (was 47% of trades) at +1.27R a trade (was +0.23R a trade). Confidence fair (t 3.0). Whole record: positive and unlikely to be luck (n 101, t 2.9), on paper.
- **M30** (m30m1) is decaying: −0.58R a trade over the last 20 vs +0.26R before; won 15% of the last 20 (was 38%); biggest mover: with-D1 trades, 6 of the last 20 (was 71% of trades) at −1.01R a trade (was +0.62R a trade). Confidence fair (t -2.7). Whole record: no proven edge (n 97, t 0.5).
- **Position** (position) is improving: +2.69R a trade over the last 20 vs +0.63R before; won 90% of the last 20 (was 53%); biggest mover: GBP/USD, 4 of the last 20 (was 9% of trades) at +7.16R a trade (was +2.28R a trade). Confidence low (t 1.9). Whole record: positive and unlikely to be luck (n 54, t 3.1), on paper.
- **Retrace** (rintra) is decaying: −0.59R a trade over the last 20 vs +0.23R before; won 30% of the last 20 (was 43%); biggest mover: asia session, 3 of the last 20 (was 40% of trades) at −2.73R a trade (was +1.01R a trade). Confidence low (t -1.4). Whole record: no proven edge (n 50, t -0.3).
- **Scalp** (scalp) is decaying: −0.42R a trade over the last 20 vs +0.00R before; won 25% of the last 20 (was 33%); biggest mover: overlap session, 11 of the last 20 (was 21% of trades) at −0.84R a trade (was +0.12R a trade). Confidence low (t -1.3). Whole record: no proven edge (n 510, t -0.1).

**Edge check:** intraday +0.50R a trade (n 101, t 2.9); position +1.40R a trade (n 54, t 3.1): positive with t ≥ 2 on paper (after modelled costs); live fills can still differ.
<!-- what-changed:end -->

<!-- fidelity:start -->
## Replay fidelity

Checked 2026-12-22 10:54 UTC; live signals 2026-11-22 to 2026-12-22.

- **Same price feed** (the fair test): the replay found 81% of 37 live signals; on 15 closed pairs the result had the same sign 100% of the time (live +0.40R vs replay +0.40R a trade before costs).
- **All markets:** 69% of comparable live signals found (40 matched of 58); outcome sign agrees 91% on 22 closed pairs.
- **Why live signals were missed:** replay gap 63, feed differs 6, setup label 4 (of 81).
- **Feeds (replay / live):** eth Binance / live Kraken · eurusd OANDA / live OANDA · gbpusd OANDA / live OANDA · usdcad OANDA / live OANDA · usdchf OANDA / live OANDA · btc Binance / live Kraken · audusd OANDA / live OANDA · xau OANDA / live OANDA · xrp Binance / live Kraken · sol Binance / live Kraken.
- **Live loop gaps (48 h):** none.
<!-- fidelity:end -->

<!-- gold-systems:start -->
## Live gold systems now

Built by the Trader at 2026-12-23 02:51 UTC from its own snapshot and the live record. Status only: what each Meridian system is waiting for right now; the Book column says which trade live on paper and which are paper shadows; the Scalp block below describes a shadow system.

| System | Book | Now | On |
|---|---|---|---|
| Gold replica | live | gate closed: 2.35% average daily range under the 2.61% gate, so no new replica trade | nothing on |
| Mosha BO | shadow (paper, owner 11 Nov) | H4 BO sell at 3613.64 (12-22 04:00 UTC); waiting for the H1 BO the other way (the retracement). Weekly structure agrees. | nothing on |
| Mosha cycle | shadow (paper, owner 11 Nov) | H4 moving down from 3613.64; waiting for the H1 ChoCh that starts the pullback. | nothing on |
| Gold trend | live | waiting for a daily close above the 20-day high 3854.38 (last close 3606.25) | nothing on |
| Gold trend fast | shadow | waiting for a daily close above the 5-day high 3719.30 (last close 3606.25) | paper only |
| Gold H4 trendline | shadow (paper, owner 11 Nov) | falling H4 line at 3654.88; waiting for an H4 close above it | nothing on |
| Gold daily engulf | live | daily close 3606.25 below the 20-day average 3676.39 | nothing on |
| Gold momentum pullback | shadow (paper, owner 11 Nov) | D1 down; no pullback zone watched · paper test | nothing on |
| NQ New York open run | shadow (paper, owner 11 Nov; research.json) | last session 2026-12-01: sell loss −1.00R; next at the 09:30 New York open | — |
<!-- gold-systems:end -->

<!-- veteran:start -->
## Macro veteran

Built by the Macro veteran at 2026-12-19 23:51 UTC from the strategist's data (paper only; full view in macro/veteran.json). Shock fingerprint: **Positive growth / demand news** (low confidence). Consensus: **AUCTION**.

| Topic | Macro strategist | Macro veteran | Stance |
|---|---|---|---|
| Direction for gold | Gold Macro Score −0.48 → AUCTION (no macro edge); next-day P(up) 50% | 7 of 8 channels observed; tally −2 → against gold | qualify |
| Real yields | 10Y TIPS 2.84%, rising (vote down); score z (4-week fall) −0.41 | 10Y TIPS 2.84%, +5 bp on the week, −4 bp over 4 weeks | qualify |
| US dollar | +0.95 pts in 5 sessions (vote down); score z (4-week fall) −1.18 | DXY 106.42, +0.90% on the week, +2.49% over 4 weeks · broad USD +2.14% over 4 weeks | agree |
| Inflation and the next release | 2.14%, +5 bp a week (vote up) | 10Y breakeven 2.14%, +5 bp on the week. No red-folder event within 72 hours. | qualify |
| Positioning | 107k net, +5k in 4 weeks, 47th pct, week of 2026-12-16 (vote up) | COT managed money 108k net, +5k over 4 weeks, 51st percentile of the last 60 weeks (positions as of 2026-12-14) | qualify |
| Regime | Dollar Smile right side (US outperformance) · dollar liquidity rising · normal volatility | Positive growth / demand news (low confidence) · clues: 10Y real +5 bp, HY −5 bp, VIX −5.9 on the week | agree |

Channels lean against gold and the score shows no edge, and never a macro sell (shorts had no edge in any sub-period). A short needs a separate short-term reason at quarter size.

Fails if: 10Y TIPS real yield above 2.99% (+15 bp from 2.84%) ends the real-rate support; DXY above 108.0 (+1.5%) says the dollar is still rising against gold; gold is already below the 10-week average 3865: the trend tiebreaker is off until a weekly close back above it.

Channels: Real-rate opportunity cost 0 · Inflation expectations 0 · US dollar − · Central-bank path 0 · Risk, safe haven and liquidity 0 · Investment flows and positioning 0 · Official reserves and physical demand n/a · Price confirmation −.

Forecast ledger: 7 issued, 3 resolved, Brier 0.2739 (base 0.2764, score rule 0.2571). 3 resolved: too few to judge calibration (20 weekly forecasts is the minimum the playbook asks for)

Scoreboard (who was right on gold's direction per topic, 20 trading days on): 3 resolved weeks, 4 pending · veteran 38% (8) vs strategist 63% (8).

Releases (expectation captured before, first print kept): BOJ Press Conference 2026-12-18 exp n/a, print pending · BOJ Policy Rate 2026-12-18 exp <1.50%, print pending · Monetary Policy Statement 2026-12-18 exp n/a, print pending · ECB Press Conference 2026-12-17 exp n/a, print pending · Main Refinancing Rate 2026-12-17 exp 2.90%, print pending · Monetary Policy Statement 2026-12-17 exp n/a, print pending · Monetary Policy Summary 2026-12-17 exp n/a, print pending · MPC Official Bank Rate Votes 2026-12-17 exp 6-0-3, print pending.

Teaching: The strategist has adopted none of the veteran's challengers yet. v_ry4w hit 52%, t 0.75 vs ry hit 53%, t 1.39; v_d2_4w hit 52%, t 1.02 vs dgs2 hit 54%, t 2.21; v_dxy4w hit 50%, t 0 vs dxymom hit 49%, t -0.33. A challenger is adopted when it is proven on the replay (t ≥ 3, n ≥ 30) and beats its incumbent; it is handed back when it stops being proven.

**This week: the macro leans against gold (51% chance it is higher by 15 Jan, base 56%). No major release in the next 72 hours; next on the schedule: US PCE (Wed 23 Dec, 13:30 UTC). Watch $3,674 above and $3,614 below. Levels as of the 18 Dec close. Holiday trading ahead: early close Thu 24 Dec, Christmas Fri 25 Dec (markets closed).**

Calibration: Underconfident so far: future probabilities are moved further from their base rates (k = 1.246).

Since last week: Bias unchanged: against (51%); Gold $3,690 → $3,658 (−0.9%); Moved up to #2 (from #4): Dollar firmer over 4 weeks (DXY 106.42, +2.49%); New: Real yields flat 7 bp in 4 weeks (10Y TIPS 2.84%); Dropped: Speculators' gold length is middle of its range (28th percentile of 3 years); 13-week high $4,400 → $4,383 (−0.4%); 200-day average $4,273 → $4,266 (−0.2%); 50-day average (= the 10-week average) $3,876 → $3,865 (−0.3%); Last week's high $3,854 → $3,748 (−2.8%); 20-day average $3,668 → $3,674 (+0.2%); Last week's low $3,642 → $3,614 (−0.8%).

### The veteran's briefing

1. **The 20 closest past set-ups: gold higher 20 sessions later in 70% of them (all weeks 56%)**: 20-session median +1.95% (middle half −1.2% to +4.3%); 5-session median +1.04%, up 70% (2026-12-18; council daily candles + FRED weekly history, analogs since 2007-03-16). What would change the view: a week that moves the fingerprint (real yields, the dollar or gold's place in its range) changes the analog set.
2. **Dollar firmer over 4 weeks (DXY 106.42, +2.49%)**: DXY 106.42, +2.49% over 4 weeks (z +1.2) (2026-12-18; ICE DXY formula on the council's OANDA daily FX closes). What would change the view: DXY through 104.82 (−1.5%) would turn the dollar channel.
3. **Gold below its 10-week average (−5.4%); Gold Macro Score −0.48 (AUCTION)**: gold 3657.89 vs 10-week average 3865; −33.7% from the 52-week closing high (2026-12-18; council daily gold candles (OANDA)); Gold Macro Score −0.48 → AUCTION (no macro edge) (2026-12-18; council/macroscore.mjs (tested 2007-26, 4-week horizon)). What would change the view: a weekly close above the 10-week average 3865, or the score crossing +0.25.
4. **Policy path: the 2Y rose 18 bp in 4 weeks (4.81%)**: 2Y Treasury 4.81%, +18 bp over 4 weeks (2026-12-18; FRED DGS2 (US Treasury par curve)); ECB: Decisions taken by the Governing Council of the ECB (in addition to decisions setting interest rates) (2026-12-18; ECB press feed (read the wording yourself; the council does not grade tone)). What would change the view: the 2Y down 15 bp.
5. **Stress gauges calm (VIX 17)**: VIX 17.4, VIX/VIX3M 0.86 (normal) (2026-12-18; Cboe via FRED VIXCLS / VXVCLS); HY OAS 3.71%, −5 bp on the week (2026-12-17; FRED BAMLH0A0HYM2 (ICE BofA)); SOFR − EFFR 3 bp (2026-12-17; NY Fed SOFR / EFFR via FRED). What would change the view: VIX above 25 or an inverted VIX curve.
6. **Real yields flat 7 bp in 4 weeks (10Y TIPS 2.84%)**: 10Y TIPS 2.84%, +7 bp over 4 weeks (z +0.3 vs every week since 2007-03-16) (2026-12-18; FRED DFII10 (US Treasury real par curve)). What would change the view: 10Y TIPS back above 2.99% (+15 bp).

- H1 · 66%: If gold holds above $3,614 (last week's low), it closes at or above $3,674 (20-day average) by 2026-12-25 before any close below $3,614. Of 20 analogs, 14 (70%) made this move first within 5 sessions vs 62% of all 1019 weeks since 2007-03-16; the analogs favour this side, council tilt −2 pts applied. Invalidated by a daily close below $3,614 before the target; and watch: a week that moves the fingerprint (real yields, the dollar or gold's place in its range) changes the analog set.
- H2 · 49%: Gold's daily closes stay between $3,614 (last week's low) and $3,748 (last week's high) every day through 2026-12-25. 10 of 20 analogs stayed inside the same distances for 5 sessions vs 48% of all weeks: a break of the range is the more likely path. Invalidated by any daily close outside $3,614-$3,748.
- H3 · 54%: DXY closes 2027-01-15 below 106.42 (the 2026-12-18 close). 11 of 20 analogs saw the DXY lower 20 sessions on vs 49% of all weeks. Gold usually moves the other way, except in stress (both bid). Invalidated by DXY above 108.02 (+1.5%) on a close.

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
