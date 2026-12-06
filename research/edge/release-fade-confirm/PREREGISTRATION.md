# Release-range fade, confirmation on unseen data: NAS100 2019 and the S&P 500 CFD (pre-registration, 5 Dec 2026)

Written and committed alone, before any trade of this study is computed. Paper research only: no live rule, size, filter, stop,
config or council member changes, and ICT is not involved. A PASS is a lead for a forward paper record the owner may choose
(rule 3), never a live change. Owner's scope: "focus only on nasdaq and gold", "Keep going, find more studies".

## Why

`release-minutes-recent` (FAIL, 5 Dec 2026) left one lead: on the NAS100 CFD, the **fade of a failed break of the release's first
5-minute range, 2R target** made +0.504R a trade on 2025-07 onwards (n 37, month t 2.54, Holm p 0.088), +0.19R on 2020-2023
(n 90), but +0.020R on 2024-01..2025-06 (n 37), the window it was chosen on. Two windows out of three is a lead. This study asks
once, with the rule frozen, whether it holds on data it has never been judged on. No re-tuning of any part of it.

## The rule (frozen; the code is imported, not copied)

Exactly `release-minutes-recent` cell `N5 | fade | 2R`, by importing `signals`, `trade`, `ny`, `summ`, `monthT` from
`research/edge/release-minutes-recent/study.mjs`:

- Releases: `releases()` of `research/edge/vb-news-days/run.mjs` (US CPI, payrolls, FOMC statement; one per type and day; times
  from `council/consensus-history.json`, `council/events.mjs` HISTORY and EVENTS). CPI / payrolls 08:30 New York, FOMC 14:00.
- Range = high and low of the release's own M5 candle (T to T+5 min); skipped if it is missing.
- Break = the first M5 close beyond the range, from the next candle up to the candle closing at T+120 min (and never later than
  30 minutes before the session end). Fade = the first later M5 close strictly back inside the range in the same window: the
  opposite side of the break, entry at that close, stop at the most extreme price beyond the broken side from the range's end to
  the entry candle.
- Exit: 2R target, the stop (rule 1), or the session end (close of the M5 candle ending 16:00 New York; 14:00 New York for an
  08:30 trade on a day with an FOMC statement). Fills on M5 mid candles: a gap beyond the stop exits at the open; stop first
  when a candle touches both.
- A trade whose 1x cost is over 0.5R is skipped (at both cost levels, so 1x and 2x are the same trades).

## Data and the unseen samples

OANDA mid 5-minute candles from the shared cache (`edge-data/<mk>/5m-<year>.json.gz`, 2019 to 23 Nov 2026), with the
`gold-robust-search` `clean` filter the Nasdaq loader uses. Releases from 2019-01-01 to the last candle (32 in 2019, about 250 in all).

- **U1: NAS100, 2019-01-01 to 2019-12-31.** The year before the earlier study's first window; never judged.
- **U2: SPX500 (OANDA SPX500_USD), 2019-01-01 to the end of the data, every year.** A market the rule was never run on. Said in
  advance: from 2020 on these are the same release days as the NAS100 windows, and the two indices move together, so U2 is an
  unread market but not independent days; 2019 is the only fully unseen stretch of days.
- **U3 (reported, not judged): DE40 (OANDA DE30_EUR), 2019 onwards, at the same US release times** (14:30 / 20:00 Frankfurt;
  the CFD trades until 22:00 Frankfurt, so the 16:00 New York session end is covered).

## Costs (in R = cost / risk)

- NAS100: 2.7e-5 x entry price a round trip; a buy pays 0.62 a night (`council/fills.mjs` `nights`).
- SPX500: round trip = the larger of 4.7e-5 x price (`desk-slices` model) and 0.4 index points (`combo-grid-2` COSTS), so the more
  expensive of the repo's two figures at each trade. A buy pays 6 % a year / 360 x price a night (the assumed rate of
  `fomc-even-week`).
- DE40: round trip = the larger of 5e-5 x price (`desk-slices`) and 1.5 points (`combo-grid-2`); financing as SPX500.
- Every trade is out by 16:00 New York, before the 22:00 UTC rollover, so financing is zero by construction (computed anyway).
- Every number also at **twice the cost** (spreads widen at releases).

## The one judged test and the pass bar

**Pooled unseen sample P = U1 (NAS100 2019) + U2 (SPX500 every year).** Calendar-month t = monthly sums of net R of all pooled
trades (both markets' trades in a month added), every month from 2019-01 to the last month of the data counted, empty = 0.

**PASS** only if all of these hold, else **FAIL**:
1. P has n >= 100 trades;
2. P net R a trade > 0 at 1x AND at 2x cost;
3. P calendar-month t >= 2.0 at 1x cost (one test, so no Holm; the one-sided p is reported);
4. SPX500 alone (U2) net R a trade > 0 at 1x AND at 2x cost.

## Reported, not judged

- U1 alone and U2 alone: n, net (1x / 2x), win rate, month t; U2 by year, and in the earlier study's windows (2019, 2020-2023,
  2024-01..2025-06, 2025-07 onwards) beside the NAS100 numbers of the same windows (NAS100 2020 onwards recomputed by this code as
  a check that the import reproduces the earlier result: 2020-2023 n 90 +0.19R, D n 37 +0.020R, C n 37 +0.504R).
- Buys and sells apart; by release type (CPI, NFP, FOMC).
- **Same-clock control**: the same rule at 08:30 and 14:00 New York on weekdays with no CPI, NFP or FOMC release (2019 onwards),
  per market and period, and the matched difference (each release trade's net R minus the mean of the same market's control
  trades at the same clock in the same calendar month; mean and month t). This says whether the fade is a release effect or the
  plain 08:30 / 14:00 behaviour of these indices.
- **Side-flipped placebo twin**: the same entry, the opposite side, the stop at the same distance, 2R target; on P, U1, U2.
- U3 (DE40) every year, the same tables.

## Limits said in advance

- Mid candles; the release spread is only allowed for by the 2x cost; stops and targets on 5-minute highs and lows, stop first.
- One release list (the 2025 US shutdown moved or dropped some prints; used as it is).
- SPX500 after 2019 shares its days with the NAS100 windows already read; a PASS leans on correlated evidence and would still
  be a lead for a forward paper record, not a proven edge.
