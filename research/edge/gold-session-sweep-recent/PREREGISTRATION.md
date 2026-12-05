# Gold session sweep, 2024 onwards: Asia range or previous day swept in London or New York, then an M5 FVG or CHoCH back inside (pre-registration, 5 Dec 2026)

Written and committed alone BEFORE any run on real candles. Research only: nothing live reads this folder, nothing is placed, no
rule, size, stop or config changes, and no rule is proposed whatever the result. ICT stays a separate edge (rule 4): this is an
ICT-style liquidity reading on gold, not a council system.

## Why, and what is already tested

The owner: "focus only on nasdaq and gold", "Focus only 2024 onwards". The ICT session model (a kill-zone raid of resting
liquidity, then a displacement or a change of character back inside) has been tested here on long histories, all FAIL or too thin:
`session-sweep` (Asia sweep + M5 QM, 27 out-of-sample trades, INCONCLUSIVE), `asia-sweep-ifvg` (Asia sweep in London + M5 inversion
FVG, FAIL), `pdhl-sweep-m5-shift` (previous day raid + M5 shift, FAIL), `smc-sweep-fvg`, `sweep-m5-engulf-limit`, `grid7-wide-sweeps`,
`mmxm-pdhl-raid-gold`, `ict-silver-bullet-gold`, `gold-london-reversal`, `gold-sweep-h1-zone` (all FAIL). Those were chosen on
2005-2014 / 2010-2019 and judged on 2015-2026. None was CHOSEN on 2024 onwards, none puts the London and New York kill zones side by
side, and none treats the Asia range and the previous day as one pool. This study asks only: on gold since 2024, does any of 12
fixed cells (trigger x session x target) carry a positive net R that holds on unseen months? Prior: these readings have failed on
older years, so a FAIL is the expected outcome; the test is whether the 2024-26 gold market is different.

## Data

- OANDA mid 5-minute gold candles (xau), the shared cache `scratchpad/edge-data/xau/5m-<year>.json.gz` (rows [t,o,h,l,c]) for
  2019-2026, plus the extra file `scratchpad/oh/xau-5m-2025-2026.json.gz` (objects, to 2026-12-04; it wins a shared time). Cleaned with
  `research/edge/gold-robust-search/search.mjs` `clean` (no weekend candles, the known bad ticks). Read only, no network.
- All clocks UTC. Days are UTC weekdays Monday-Friday.

## Periods (by entry time)

- **Discovery D**: 2024-01-01 to 2025-06-30 (18 calendar months). Cells are CHOSEN here only.
- **Confirmation C**: 2025-07-01 to the last candle on file (2026-12-04; 18 calendar months, December partial). JUDGED here only,
  never used to choose.
- **Older E**: 2020-01-01 to 2023-12-31, reported for every cell (rule 4), not used to choose or to judge.
- Month t: mean over every calendar month of the period of the month's summed net R (an empty month counts 0), divided by its
  standard error.

## Costs

$0.30 a round trip (taken off every trade, in R of its risk), plus for a buy FIN.xau.long x price x nights held
(`council/fills.mjs` `FIN`, `nights`; every trade here is out by 20:00 UTC, before the 22:00 rollover, so nights are 0 and this is
checked, not assumed). Every figure also at twice the cost ($0.60, and twice the financing).

## The levels (known before the session opens)

- **Asia range** of day D: highest high AH and lowest low AL of the candles starting in [00:00, 06:00). Skipped (both Asia levels)
  when fewer than 54 of those 72 candles exist or AH = AL.
- **Previous day**: PDH / PDL = high / low of all candles of the previous UTC weekday (Monday reads Friday). Skipped when that day
  has fewer than 200 candles.
- **Sessions**: London: window [07:00, 11:00), limit expiry 12:00, time exit at the close of the candle ending 16:00.
  New York: window [12:00, 16:00), limit expiry 17:00, time exit at the close of the candle ending 20:00.
- **Fresh at the session's open W0**: an Asia level is fresh when no candle starting in [06:00, W0) traded beyond it (high above AH /
  low below AL); a previous-day level is fresh when no candle starting in [00:00, W0) traded beyond it.

## The rule (a SELL after a high is swept; a BUY after a low is swept mirrors every step)

1. **Sweep**: the first candle starting in the window whose high is above at least one fresh high level (AH, PDH). The swept level L
   is the LOWER of the fresh high levels that candle trades above (the one taken first); its range is that level's pair (AH-AL or
   PDH-PDL), and "the other side" is AL or PDL. One sell setup a session at most (the first sweep); likewise one buy setup.
2. **Extreme** at candle j: the highest high from the sweep candle to j; the extreme candle is the first that made it.
3. **Trigger CHoCH**: M5 swing lows are 2-left-2-right fractals (low[i] below low[i-1] and low[i-2], not above low[i+1] and
   low[i+2]), usable only from the close of candle i+2. The reference low R at candle j is the latest usable swing low (i+2 < j)
   with i at or before the extreme candle and i no more than 36 candles before the sweep candle. The trigger is the first candle j
   after the extreme candle, starting inside the window, that CLOSES below R and below L. Entry: market, at the open of candle j+1
   (skipped when j+1 does not start 5 minutes after j). Stop: the extreme as read at j, plus $0.30.
4. **Trigger FVG**: the first three consecutive candles a, b, c with low(a) above high(c) (a bearish fair value gap), b bearish
   (close < open), b at or after the extreme candle as read at c, and close(c) below L, with c starting inside the window. Entry: a
   SELL LIMIT at high(c) (the gap's near edge), resting from candle c+1 until the limit expiry. Stop: the extreme as read at c, plus
   $0.30. Filled at the limit price when a candle's high reaches the limit (a candle that opens above the limit is still filled at
   the limit, conservatively; if it opens beyond the stop it then exits at that open, a loss over 1R). Cancelled unfilled when a
   candle's low reaches that cell's target first (that candle not reaching the limit), or at the expiry.
5. **One trade a session a day**: the first trigger candle (CHoCH close candle j, or FVG candle c) of either side ends that session's
   search; if its FVG limit is never filled or is cancelled, the session has no trade.
6. **Risk**: stop minus entry (for a buy, entry minus stop). Skipped when the risk is below $1.20 (the cost would be above 0.25R).
7. **Exits** (M5, from the entry candle on): a candle that opens beyond the stop exits at its open; else a candle reaching the stop
   exits at the stop; else a candle reaching the target exits at the target; else at the time exit's close. A candle holding both is
   a stop. In the FVG fill candle only the stop is checked (the target from the next candle).
8. **Targets** (three cells each): **1R**, **2R**, **other side** (AL / PDL of the swept level's range; skipped when it is nearer than
   1R from the entry; for the FVG limit, measured from the limit price).

## Cells (12)

Trigger (CHoCH, FVG) x session (London, New York) x target (1R, 2R, other side). Names like `fvg-lon-2R`.

## Choice on D (discovery only)

A cell is eligible when on D it has n >= 60, net R a trade after costs > 0 and month t >= 1.5. Up to three eligible cells with the
highest month t are chosen. None eligible: nothing is judged, the verdict is FAIL, and C is reported as description only.

## Tests on C (judged; Holm over the chosen cells, m = their number)

A chosen cell PASSES on C when all hold:
1. n >= 40;
2. net R a trade after costs > 0, and > 0 at twice the costs;
3. Holm-adjusted one-sided p of its month t (normal approximation, `pOne`) below 0.05;
4. buys and sells each (when n >= 10 on that side) not below -0.05R a trade after costs;
5. its side-flipped placebo twin (same entry time and price, the opposite side, the same risk and the same target distance, run
   on the same candles) makes less net R a trade on C than the cell.

**PASS** = at least one chosen cell passes every test. Anything else is **FAIL**. E (2020-2023) is reported for every cell and
named in the verdict when a passing cell loses there (a caution, not a test). Reported, not judged: every cell on D, C and E, at 1x
and 2x costs and before costs, buys and sells apart, exits, by year, the placebo twins of every cell.

## Files

`study.mjs` (one run, `node study.mjs <cache dir> <extra file>`), `result.json`, `RESULT.md`, and an offline test
`tests/gold-session-sweep-recent.test.mjs` of the rule's pieces on hand-made candles.
