# Two claims from trading books: stand aside when the VIX is high, and price reaches the median line (pre-registration)

Written 10 Dec 2026 and committed alone, before any code of this study was written or any result computed. Research only (rule 3):
nothing live changes, no entry, stop, target or exit of any system is changed (rule 1), no proposal is written unless a test passes.
Work is in R; no money amounts. Obsidian's books appear only as aggregate trade lists by market (OBS gold, ONQ Nasdaq); no rule is
named or described.

Two separate tests in one folder. **A**: Chiente Hsu, "Rule Based Investing": stand aside when the VIX is above its 90th
percentile. **B**: Patrick Mikula on Alan Andrews' median line (pitchfork): "price reaches the median line about 80 % of the time".

**Not repeated.** `vix-term` (the VIX term structure as an equity-exposure switch; INCONCLUSIVE, the data was not reachable then),
`vix-curve` (an inverted VIX curve and USD/JPY / gold; FAIL), `obsidian-regime-gate` (8 daily gates on the Obsidian books, one a
20-day realised-volatility half; FAIL) and `gold-systems-drawdown` / `nas100-systems-drawdown` (exit and book levers) tested other
things. None used the VIX level against its own trailing percentile as a stand-aside filter, and no study in `research/edge` tests
median lines.

## Data

- **Candles**: OANDA mid 5-minute candles of `xau` (XAU/USD) and `nas100` (the NAS100 CFD) through the site's candle proxy
  (`research/edge/_lib/fetch-cache.mjs`, cache outside git), 2019-01-01 to the last candle fetched on 10 Dec 2026. Cleaned by each
  market's own loader (`gold-robust-search/search.mjs` `load`, `nas100-recent-search/search.mjs` `load`).
- **VIX**: FRED `VIXCLS` (daily close of the Cboe VIX), keyless, `https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS`, saved
  outside git; the file's SHA-256 and last date go into `result.json`. Missing days (".") are dropped. Cboe's own file is the
  fallback only if FRED cannot be reached. If neither can be fetched, part A is reported INCONCLUSIVE (no substitute) and part B runs.

## Windows

Warm-up 2019 (and whatever a list's own harness needs). **IS** = fills 2020-01-01 to 2023-12-31. **OOS** = fills 2024-01-01 to the
end of the data. Every pass is judged on OOS with IS in the same direction; nothing is tuned (every setting below is fixed here).

## Costs

Gold: $0.30 a round trip, plus for a buy `FIN.xau.long` x fill price x nights held (`council/fills.mjs` `nights`, Wednesday
triple). NAS100: 2.7e-5 x price a round trip, plus for a buy 0.62 x nights (as `nas100-recent-search` / `systems-vs-random`). The
system lists carry their own studies' costs unchanged. Every trade result is also given at twice the cost.

## Part A: the VIX stand-aside filter

**Signal, known before the trade.** For a trade filled at time ts: x = the last `VIXCLS` close whose date is strictly before the
UTC date of ts (so at least the previous US session's close, never the same day's). **High** = x is above the 90th percentile of the
252 `VIXCLS` closes before x (x itself excluded; percentile = the value at rank ceil(0.9 x 252) of the sorted 252). A trade with
fewer than 252 earlier closes is not classed (none from 2020 on).

**Books (trade lists, not re-implemented)**:
- The six systems of `systems-book-sizing/lists.mjs` (`goldLists`, `nasLists`): OBS, DOM, VB, BOS (gold); NQ2, ONQ (NAS100), each
  trade's fill time `ts` and net R at x1 and x2 cost as those builders give them. **Gate**: on D = 2024-01-01 to 2025-06-30 each
  list must reproduce `systems-book-sizing`'s published gate (n exact, total net R within 0.05R); if not, part A reports the
  mismatch and those lists are not judged. (Later windows are not gated: this run's candles run longer than theirs.)
- Two always-in benchmarks, LG (long gold daily) and LN (long NAS100 daily): every Monday-Friday UTC date d, a buy at the open of
  the first 5-minute candle at or after 00:00 UTC of d, stop = 1 x ATR(14) below the fill (ATR of the 14 last completed UTC-day
  candles built from the 5-minute candles), no target, out at the close of the last 5-minute candle before 00:00 UTC of d+1. The
  walk on 5-minute candles: an open beyond the stop exits at that open, a low through the stop exits at the stop. R = ATR; net R =
  (exit - fill) / ATR - costs / ATR (costs as above, nights by `nights`).

**Measures (per book, IS and OOS, x1 cost; x2 reported)**: n and mean net R of High trades and of the rest; **difference** = mean(High)
- mean(rest) and its Welch t; the same t on day clusters (the book's net R summed per UTC fill date, the High dates against the other
dates) as a check; for the book with High trades skipped against the book whole: n, mean net R, total R and max drawdown in R
(cumulative net R in fill order, peak to trough).

**Test A (one per book, 8 tests)**: one-sided p of the Welch t on OOS for difference < 0. **Pass** for a book: Holm-adjusted p < 0.05
(Holm over all 16 primary tests, below), difference < 0 on IS too, the day-cluster t below -1 on OOS, and skipping the High trades
lowers the OOS max drawdown. The claim **passes** if at least one book passes; it "holds broadly" only if most books pass. A book with
fewer than 20 High trades on OOS is reported, not tested (its p set to 1 in the Holm family).

## Part B: the median line

**Candles**: gold and NAS100, D1 and H4 built from the 5-minute candles with the day starting at 22:00 UTC (H4 boundaries at 22, 02,
06, 10, 14, 18 UTC); a candle is complete at its end. ATR(14) = simple mean of the true range of the 14 candles up to and including
the candle in question.

**Pivots (5-bar fractals)**: candle i is a swing high if its high is strictly above the highs of candles i-2, i-1, i+1, i+2; a swing
low likewise with lows. A pivot is **confirmed** at the close of candle i+2. A candle that is both a swing high and a swing low is
ignored. Confirmed pivots, in confirmation order, are kept as an alternating list: a new pivot of the same kind as the last one
replaces it only if it is more extreme (higher high / lower low), otherwise it is dropped; a pivot of the other kind is appended.

**The fork**: each time a pivot is **appended** (not when one is replaced), the last three pivots P1, P2, P3 (bar index i, price p)
form a fork, confirmed at the close of candle c = i3 + 2. Median line: through P1 and M = ((i2 + i3) / 2, (p2 + p3) / 2), value at
candle j: L(j) = p1 + (j - i1) x (Mp - p1) / (Mi - i1), in candle (bar) units.

**Touch**: the line is reached if for some candle j in c+1 .. c+N, N = 20, low(j) <= L(j) <= high(j), or the candle opens on the
other side of L(j) from the close of c. Forks whose c+N is past the end of the data are dropped. **Touch rate** = touched forks /
forks.

**Baselines (fixed seed 20261210, 50 draws a fork)**:
- **R1, a random point between P2 and P3**: the line from P1 through (x, y), x uniform in [i2, i3], y uniform between p2 and p3;
  the same touch rule.
- **R2, the same shape at a random time**: the fork's shape moved to a random confirmation candle c' of the same market and
  timeframe, drawn uniformly from the candles of the same window (IS or OOS) whose c'+N is in the data: the three points keep their
  bar offsets from c, and their prices are p' = close(c') + (p - close(c)) x ATR(c') / ATR(c); the median line of the moved points;
  the same touch rule on the candles after c'.

**Test B (8 tests: 2 markets x 2 timeframes x 2 baselines)**: per fork, d = touched (0 / 1) minus the mean touch of its 50 draws;
the forks' d averaged by calendar month of c (a month with no fork is left out), t of the monthly means (one-sided, d > 0). **Pass**
for a cell and baseline: Holm-adjusted p < 0.05 (the 16-test family), the OOS excess (real rate minus baseline rate) at least 5
percentage points, and the IS excess positive. The claim **passes** if each of the four cells passes against both baselines; it
**partly passes** if some do. Also reported: whether the real touch rate is within the 95 % binomial interval around 80 % ("about
80 %" matched) per cell and window.

**Holm family (primary)**: the 8 OOS tests of A and the 8 OOS tests of B, one Holm adjustment over the 16 one-sided p values.

## Secondary: a trade toward the median line (reported, its own Holm family of 4)

At each fork: if L(c+1) is above the open of candle c+1 and P3 is a swing low, a buy at that open; if L(c+1) is below the open and
P3 is a swing high, a sell; otherwise no trade. Stop: 0.1 x ATR(c) beyond P3's price (below a low, above a high); no trade if the
open is already beyond the stop. Target: the line itself, L(j) on each candle j. Walk on the timeframe's own candles c+1 .. c+N: an
open beyond the stop exits at that open; an open beyond the line exits at that open (a win); a low / high through the stop exits at
the stop (checked first); a high / low through L(j) exits at L(j); otherwise out at the close of candle c+N. Trades may overlap
(every fork is its own trade). Net R = gross R minus the costs above / stop distance. Measures per cell, IS and OOS: n, mean net R,
x2 cost, win share, month t (net R summed by calendar month of the fill, every month of the window counted, empty months 0), max
drawdown. **Pass** for a cell: OOS month t >= 2 with Holm p < 0.05 over the 4 OOS cells, mean net R > 0 at x2 cost, and IS mean net R
> 0. A pass is a lead for a forward record, not a rule.

## Verdict line

One line naming A and B separately (PASS / FAIL / PARTLY), with n and t of the deciding numbers, in `RESULT.md`; `result.json`
holds every figure above.
