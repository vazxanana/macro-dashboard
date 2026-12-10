# Pre-registration: two rules from trading books, the 200 EMA break-and-retest and the Fibonacci price cluster (10 Dec 2026)

Written, committed and pushed alone, before `run.mjs` exists and before any trade or outcome of either rule is computed.
Paper research only: nothing here is read by the council, the mirror, the live jobs or the pages, and no live rule changes
whatever the verdict (rule 3). A PASS would only be a lead offered to the owner. Not an ICT study.

## The two rules, in the books' words, and how they are made mechanical

- **Rule A**, after Laurentiu Damir, *Day Trading Forex with S&R Zones*: trade only in the direction in which price is on the
  same side of the 200 EMA on both H4 and H1; a major support / resistance level breaks, price comes back to retest it, enter on
  the retest; the stop goes beyond the retest swing; exit on a trendline / wedge break.
- **Rule B**, after Carolyn Boroden, *Fibonacci Trading*: a price cluster is at least two Fibonacci levels (retracements and
  extensions of recent swings on one timeframe) inside a small band; the higher timeframe must agree; enter only on a trigger at
  the cluster; stop beyond the cluster; targets 1R and 2R.

The books describe discretionary readings. What follows is ONE mechanical reading of each, fixed now; a failure says this
reading does not pay on these two markets, not that a discretionary trader cannot use the ideas.

## Not a duplicate (read before writing)

- `gold-mtf-align` (H1 / H4 / D1 closes all on one side of their EMA(20); the agreement itself is the entry and the hold):
  here the averages are the slow EMA(200) on two timeframes and only a **filter**; the entry is a level break and retest.
- `gold-h4-average-retest` (the first return to a rising 50-day SMA after a 3-ATR stretch): there the **average is the level**;
  here the level is a price swing, the average only gives the side.
- `gold-ote-retrace` (a limit at the 0.705 retracement of ONE impulse leg after a break of structure, no cluster, no higher
  timeframe): here B needs **two or more levels from different swings, extensions included, inside a band**, an H4 trend side
  and a closing trigger candle; A has no Fibonacci at all.
- `daily-zone-retest` (a Daily zone from a strong box-breakout candle, entered on an H1 box break, target the next H1 swing):
  here the level is the last H4 swing, the entry is the H1 retest candle itself, the side must agree with two 200 EMAs, and the
  target is a fixed 2R.
- `mosha-retrace` (a limit at the broken H1 level, no average filter): A waits for an H1 candle that tests the level and
  closes back on the break side, and needs the two 200 EMAs.
- Windows and markets also differ from all four: 2020 onwards, gold and the NAS100 CFD.

The prior is weak: break-and-retest, moving-average side filters and Fibonacci retracements have each failed on gold here in
other forms. Said now.

## Data (fixed)

- OANDA mid H1 candles `[t, o, h, l, c]` (unix seconds of the candle start) of **XAU/USD** (`sym=xau`, main market) and the
  **NAS100 CFD** (`sym=nas100`), from the site's keyless candle proxy (`https://aureumdesk.co.uk/md/bars?sym=..&tf=1h&from=..&to=..`),
  2019-01-01 to the last complete candle of 9 Dec 2026, live candles dropped. `run.mjs fetch <dir>` writes the cache outside git.
- **H4** = UTC buckets starting 00, 04, 08, 12, 16, 20 built from the H1 candles (open of the first, close of the last,
  high / low over the bucket). An H4 candle is read only after its last H1 candle has closed (moment = last H1 start + 1 h).
  At the close of H1 candle i (moment t_i + 1 h) only H4 candles read-able at that moment are used.
- Trades are managed on H1 candles (no finer data): when one H1 candle touches both the stop and the target, the **stop**
  is taken. A candle that opens beyond the stop exits at its open; a target fills at the target (at the open if it opened
  beyond it).
- 2019 is warm-up only. **In sample (IS)**: entries 2020-01-01 to 2023-12-31. **Out of sample (OOS)**: entries 2024-01-01 to
  2026-12-09. A trade belongs to the window of its entry; a trade still open at the data's end is not counted.

## Indicators

- EMA(n) of closes on its own timeframe: the first value is the simple mean of the first n closes, then k = 2 / (n + 1).
- ATR(14) Wilder on H1 (first value the mean of the first 14 true ranges). "ATR" below = the H1 ATR(14) through the candle
  being read.
- Swings (both rules): a swing high at candle s = its high strictly above the highs of the 3 candles before and the 3 after;
  known only from the close of candle s + 3. Swing lows mirror.

## Rule A: the 200 EMA side, a broken H4 swing, the H1 retest (buy described; sell mirrors)

- **Level**: the most recent confirmed **H4 swing high** not yet broken by an H4 close. Each swing is broken once.
- **Break**: an H4 candle b, after the swing's confirmation, closes above the level L. From the first H1 candle that starts at
  or after H4 candle b's close, a **watch** of up to 48 H1 candles opens.
- **The watch dies** at the first H1 close below L (a failed break), or after 48 H1 candles with no retest.
- **Retest** (the entry signal): the first H1 candle r in the watch with low <= L + 0.25 x ATR and close > L.
- **Side filter** at r's close: H1 close(r) > H1 EMA(200), and the last read-able H4 close > H4 EMA(200). Not met = no trade
  from this break (the watch ends).
- **Entry**: the open of H1 candle r + 1.
- **Stop** (every trade has one): the lowest low of the H1 candles from the first watched candle through r (the retest swing),
  minus 0.1 x ATR. Fixed, never moved. A trade whose entry is not above its stop, or whose risk is under two round-trip costs,
  is skipped.
- **Main exit (judged)**: target at 2R; else out at the close of the 120th H1 candle held (the entry candle counts as the first).
- **Alternative exit (reported, never judged)**: the same stop; out at the next H1 open after the first H1 close below the H1
  EMA(20) (the book's "trendline break", read simply); time cap 120 H1 candles.
- One position at a time per stream; a retest while a position is open is ignored.

## Rule B: a Fibonacci cluster on H1, the H4 side, a rejection close (buy described; sell mirrors)

- **Swings**: H1 swings (3 a side) confirmed by the close of the candle before the one being read.
- **Levels for a buy**, with Hlast = the latest confirmed swing high:
  - retracements of Hlast against each of the 3 most recent confirmed swing lows before it: Hlast - r x (Hlast - L_k),
    r in {0.382, 0.5, 0.618, 0.786};
  - extensions of the 2 most recent completed down legs (a confirmed swing high and the first confirmed swing low after it):
    H_j - e x (H_j - L_j), e in {1.272, 1.618}.
  Each (anchor pair) is one source; there are at most five sources.
- **Cluster**: a set of levels whose highest minus lowest is at most 0.25 x ATR and that holds levels from at least two
  different sources; its zone = [lowest, highest] of those levels. Only clusters whose zone top lies below the previous H1 close
  are read (price comes down into them). The levels are sorted and every maximal group within the band is a cluster.
- **Trigger**: H1 candle i with low <= zone top, close > zone top, close > open (a bullish candle that closes back above the
  cluster). When several clusters qualify, the highest one is used.
- **Higher timeframe**: the last read-able H4 close > H4 EMA(50) at the trigger's close.
- **Entry**: the open of H1 candle i + 1. **Stop**: zone bottom - 0.25 x ATR. A trigger whose low is already below that stop,
  an entry not above it, or a risk under two round-trip costs = no trade.
- **Targets**: test B1 at 1R, test B2 at 2R (two streams); else out at the close of the 120th H1 candle held.
- A cluster (by its zone) is traded at most once; one position at a time per stream.

## Costs (net of the repository's costs)

- Gold: $0.60 a round trip (the gold studies' figure: the $0.30 spread plus half a spread of slippage on each order,
  `council/fills.mjs` `SLIP_SPREADS`), and on buys financing `nights(entry, exit)` x `FIN.xau.long` x entry price
  (`council/fills.mjs`, the demo broker's measured rate, charged on every past year). Sells pay and earn nothing.
- NAS100: 2 x 2.7e-5 x price a round trip (the demo's measured spread, `obsidian-holdout` `COSTS.nas100`, plus the same half
  spread of slippage on each order), and on buys 0.62 points a night (`nights` as for gold). Sells pay nothing.
- Everything in R of the trade's initial risk. **2x costs** doubles the round trip and the financing.

## Tests (six, Holm over the six)

| Test | Rule | Market | Exit |
|---|---|---|---|
| A-xau | A | gold | 2R target |
| A-nas | A | NAS100 | 2R target |
| B1-xau | B | gold | 1R target |
| B1-nas | B | NAS100 | 1R target |
| B2-xau | B | gold | 2R target |
| B2-nas | B | NAS100 | 2R target |

Both sides of every test trade as one stream; buys and sells are reported apart, never judged.

## Statistics

- Net R summed by **exit calendar month** over every month of the window (an empty month counts as 0); t = mean / (sd /
  sqrt(months)); one-sided p from the normal approximation. Holm over the six OOS p values.
- **Same-side random-entry baseline, 40 seeds** (mulberry32, seeds 1-40): each OOS trade of a test is moved to an H1 candle
  drawn uniformly from the OOS window of the same market (entry at that candle's open), keeping its side, its stop distance in
  ATR units (stop = entry -/+ the trade's risk / ATR at its signal x the ATR of the candle before the drawn entry), its target
  multiple and 120-candle cap, and the same costs. The baseline's mean net R a trade per seed is compared with the test's.

## Pass bar (per test; every line must hold)

1. OOS n >= 30;
2. OOS mean net R a trade > 0;
3. OOS month t >= 2 and Holm-adjusted p < 0.05;
4. IS mean net R a trade > 0;
5. OOS mean net R a trade > 0 at 2x costs;
6. the OOS mean beats the random-entry baseline in at least 38 of the 40 seeds.

**Verdict**: PASS, k of 6, if any test passes all six lines (a pass is a lead for a forward paper record, never an edge until
that record has its own n and t); otherwise FAIL, 0 of 6.

## Reported, never judged

Gross, net and 2x-cost means and month t for both windows; win rate; total R; worst drawdown in R; exits by stop / target /
time; buys and sells apart; by year; the median risk in ATR; the alternative exit of rule A; how many breaks, retests,
clusters and triggers were seen and how many were filtered out by the side filters.

No setting (EMA 200 / 50 / 20, swings 3 a side, 48-candle watch, 0.25 / 0.1 ATR, the ratios, five sources, the 0.25 ATR band,
1R / 2R, 120 candles) is tuned after any result; a changed setting needs a new pre-registration.
