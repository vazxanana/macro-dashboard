# Release minutes, 2024 onwards: break or fade the first range after US CPI, payrolls and FOMC, Nasdaq 100 CFD and gold (pre-registration, 5 Dec 2026)

Written and committed alone, before any trade of this study is computed. Paper research only: no live rule, size, filter, stop,
config or council member changes, and ICT is not involved. A PASS is a proposal to the owner (rule 3), never a live change.
Owner's scope: "focus only on nasdaq and gold", "Focus only 2024 onwards".

## What is already on file, and why this is new

- `red-folder-surprise` (FAIL): gold, T+5 to T+60 with the consensus miss. `gold-release-quotes` (FAIL): gold, the direction of
  T-1 to T+5, held to T+60, on executable quotes; it measured the spread at T+5 s at about 18x the hour's median, near normal by
  T+1 min. `cpi-follow` / `nfp-follow` / `fomc-follow` (FAIL): follow or fade the first 15 / 30 minutes, entered at one fixed
  minute, held to 11:00 or the close, 2012/2020 onwards. `vb-news-days`, `news-filter`, `nas100-systems-drawdown`: existing
  systems on release days against other days. `event-reaction`, `gold-payroll-day`, `gold-post-fomc-drift`: hour-to-days drifts.
- None of them trades a **range break**: an opening range of the first N minutes after the release, entered only when a later
  M5 candle closes beyond it (or, as the opposite, closes back inside after such a break), with the stop at the range's other side
  (or beyond the break's extreme), and none has a **same-clock control on days with no release**, which tells a release effect
  apart from the plain 08:30 / 14:00 New York open-range behaviour. That is the angle here, on 2024 onwards only.

## Data (fixed)

- Candles: OANDA mid 5-minute candles, NAS100_USD (`edge-data/nas100/5m-<year>.json.gz`, to 23 Nov 2026) and XAU_USD
  (`edge-data/xau/5m-<year>.json.gz` plus `oh/xau-5m-2025-2026.json.gz`, to 4 Dec 2026; the extra copy wins a shared time), loaded
  with the loaders of `nas100-recent-search` and `gold-robust-search` (their `clean` filter). Gold M1
  (`edge-data/xau/1m-<year>.json.gz`) is used only for the reported M1 check below.
- Releases: `releases()` of `research/edge/vb-news-days/run.mjs` (the list `nas100-systems-drawdown` used): US CPI, payrolls
  (NFP) and the FOMC statement, one per type and day, time in UTC from `council/consensus-history.json`, `council/events.mjs`
  HISTORY and EVENTS. 2024 to 2026 on the list: 35 CPI, 35 NFP, 24 FOMC (the December 2026 CPI and FOMC fall after the data) (the 2025 shutdown moved or dropped some; the list is used as it is).
- Release time T: the list's time. CPI and NFP are 08:30 New York, FOMC 14:00 New York.

## The two rules (one trade per event per cell, first signal only)

Range: the high and low of the candles from T to T+N minutes (N = 5: the release's own M5 candle; N = 15: three M5 candles).
A cell is skipped for an event if any of those candles is missing. Signals are read on M5 closes from the first candle after the
range up to the candle that closes at T+120 min, and never later than the candle closing 30 minutes before the session end.

- **Break**: the first M5 candle that closes above the range high (buy) or below the range low (sell). Entry at that close.
  Stop at the range's other side (the low for a buy, the high for a sell). Risk = |entry - stop|.
- **Fade**: after a break signal as above (on the same candles), the first later M5 candle in the window that closes back strictly
  inside the range: sell after an upward break, buy after a downward one. Entry at that close. Stop at the most extreme price
  reached beyond the broken side from the range's end to the entry candle (the highest high after an upward break, the lowest low
  after a downward one). If no candle closes back inside within the window, no fade trade.
- **Exits** (three, each computed): **1R** target, **2R** target, or **session end** (no target). Every exit variant keeps the stop
  (rule 1) and is out at the session end if neither level is hit. Session end = the close of the M5 candle ending at 16:00 New York
  (DST from the IANA zone); on a day with both an 08:30 release and an FOMC statement, the 08:30 trade is out at the close of the
  candle ending at 14:00 New York (before the statement). If the session-end candle is missing, the last candle before it.
- Fills on the M5 mid candles after the entry candle: a candle that opens beyond the stop exits at its open; a candle that touches
  both the stop and the target counts as the stop; a target is filled at the target (or the open if it gaps through).
- **Costs** (in R = cost / risk): NAS100 2.7e-5 x entry price a round trip; gold $0.30 a round trip. Financing: a buy pays NAS100
  0.62 a night, gold `FIN.xau.long` x price a night (`council/fills.mjs` `nights`, 22:00 UTC, Wednesday triple); every trade here
  is out by 16:00 New York, before the rollover, so this is zero by construction (computed anyway). Each cell is also reported at
  **twice the cost** (spreads widen at releases). A trade whose 1x cost is over 0.5R is skipped (the repo's engine convention),
  at both cost levels, so the 1x and 2x numbers are the same trades.

Cells: 2 markets (NAS100, gold) x 2 ranges (N = 5, 15) x 2 rules (break, fade) = **8 cells**, each with the 3 exits.

## Control: days with no release, same clock time

Every weekday from 2020 on that has no CPI, NFP or FOMC release (other releases, e.g. jobless claims, retail sales, PCE, are not
removed; said as a limit) gets the same 8 cells run at 08:30 New York and again at 14:00 New York, with the same window, session
end, exits and costs. **Matched difference**: for each release trade, its net R minus the mean net R of the same cell's control
trades at the same clock time in the same calendar month. Reported as mean difference and its month t (months with both).

## Periods

- **D (choose) = 2024-01-01 to 2025-06-30.** For each of the 8 cells, the one exit (1R, 2R, session end) with the highest net R a
  trade at 1x cost on D is chosen. Nothing else is chosen.
- **C (judge) = 2025-07-01 to the end of the data.** Only the 8 chosen (cell, exit) rules are judged; C is never used to choose.
- **2020-2023**: reported for every cell and exit (rule 4), not judged. Same for every non-chosen exit on D and C.

## Statistics and pass bar

- Per rule and period: n, net R a trade (1x and 2x cost), win rate, calendar-month t (monthly sums of net R, every month of the
  period counted, empty months = 0), buys and sells apart, by release type (CPI, NFP, FOMC), and the matched difference.
- **Side-flipped placebo twin** for each chosen rule: the same entry candle and price, the opposite side, the stop at the same
  distance on the other side, the same exit; reported on D and C.
- One-sided p from the C month t (Student t, months - 1 degrees of freedom); **Holm over the 8 judged rules**, family alpha 0.05.
- **A rule passes** when, on C: n >= 30; net R a trade > 0 at 1x AND at 2x cost; Holm-adjusted p < 0.05; matched difference
  > 0; and on D its net R a trade at 1x cost was > 0. **Verdict PASS** if at least one of the 8 passes, else FAIL.
- Reported, not judged: gold on M1 candles (range of M1 candles T to T+N, signals on M1 closes, same window, stops, exits and
  costs; the chosen exit taken from the M5 choice), D and C.

## Limits said in advance

- About 45-50 events per market in each of D and C: a pass would still be a small sample, not a proven edge.
- Mid candles: the release minutes' spread is not in the candles; the 2x cost is the only allowance. The earliest entry is the
  close at T+10 (N = 5), when `gold-release-quotes` found the gold spread back near normal; the Nasdaq spread at that time is not
  measured.
- Stops and targets checked on 5-minute highs and lows (stop first when both are touched), so fills are approximations.
- The control days still carry other 08:30 releases (claims every Thursday, retail sales, PCE, PPI).
