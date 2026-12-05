# SMT divergence at session extremes on the Nasdaq 100, 2024 onwards (pre-registration, 5 Dec 2026)

Written and committed alone BEFORE any signal or trade is computed. Research only (rule 4: ICT stays a separate edge): nothing
live reads it, nothing is placed, no rule is proposed, no file of the ICT desk or of any job is touched.

## Why, and what exists already

The ICT notes make SMT divergence (the Nasdaq takes a high or low while its partner index does not, or the reverse) a mandatory
confirmation at a session extreme. What the repository already holds, read before writing this:

- `ict-smt` (FAIL) and `ict-smt-2008` (FAIL): SMT at the sweep of the desk's mechanical **H1** A-setups (most recent H1 swing,
  partner holds its own swing), 2020-26 and 2008-19. A filter on another model, on H1 swings, not session levels.
- ICT skill section 28: a loose "prior-24h extreme" SMT proxy on the same H1 model, totals only, no n or t.
- `pdhl-sweep-m5-shift` (FAIL, gold and forex, no Nasdaq), `session-sweep` (INCONCLUSIVE, Asia range), `gold-session-sweep-recent`
  (FAIL, gold), `asia-sweep-ifvg` (FAIL), `grid7-wide-sweeps` (FAIL): sweeps without any partner market.
- `nas100-ny-open-recent` (FAIL): opening-range and overnight-sweep cells on the Nasdaq in the first hour, no partner, no CHoCH.

Not tested anywhere: Nasdaq 5-minute sweeps of **session extremes** (the Asia range, the London range, the previous day) with
the **S&P 500 as partner**, entered at a Nasdaq **M5 CHoCH**, with the same sweeps WITHOUT divergence as the control. That is
this study: does the divergence add anything to the plain session sweep, on 2024 onwards?

## Data (checked before writing: ranges and alignment only, no signal computed)

- OANDA mid 5-minute candles from the shared cache: `nas100/5m-<year>.json.gz` and `spx500/5m-<year>.json.gz`, 2019 to
  2026-11-23 10:25 UTC (both end at the same candle; 99.8-100 % of each year's Nasdaq candle times have an S&P candle). Loaded with
  `research/edge/nas100-recent-search/search.mjs` `load` (its cleaning: no weekend candles); the S&P file with the same code path
  (market folder `spx500`). Only candle times present in BOTH files are used (the S&P is read at the Nasdaq's candle times).
- Times are New York local (`research/edge/orb-nas100/run.mjs` `nyTime`, daylight saving handled). Days: New York weekdays the
  NYSE is open (`dayKind` 'trade'; early-close days and holidays skipped).

## The levels of day D (all known before the window opens; each index has its own copy, on its own candles)

- **PDH / PDL**: high and low of the previous NYSE trading day's 5-minute candles from 18:00 New York the evening before it to
  16:55 New York (Globex day), used only when that day has at least 200 candles.
- **Asia range**: high / low of the candles 20:00 New York (evening before D) to 23:55.
- **London range**: high / low of the candles 02:00 to 04:55 New York on D.
Each range needs at least 80 % of its candles present on both indices, otherwise that level is skipped that day.

## Windows and their levels

- **LON** window: candles 02:00 to 04:55 New York; levels: Asia high / low, PDH / PDL.
- **NY** window: candles 08:30 to 10:55 New York; levels: London high / low, PDH / PDL.
A level is **fresh** for a window when neither index has traded beyond its own copy of it from the end of the range that made it
(for PDH / PDL: from 18:00 New York the evening before D) to the window's first candle, and the window's first candle OPENS inside
it on both indices. Only fresh levels are used.

## The setup (high side; the low side mirrors everything, giving a buy)

For a window and one fresh high level (Nasdaq copy Ln, S&P copy Ls):
1. **Trigger**: x = the first window candle in which EITHER index trades above its copy (Nasdaq high > Ln or S&P high > Ls).
2. **Nasdaq M5 CHoCH**: for each Nasdaq 5-minute candle k = x, x+1, ..., x+24 (2 hours, may run past the window's end):
   - e = the candle of the highest Nasdaq high on [x, k] (the first one on a tie); E = that high.
   - S(k) = the low of the most recent confirmed Nasdaq 5-minute swing low (3 candles a side: its low is below the lows of the 3
     candles before and the 3 after; confirmed when its third later candle closed before k) whose candle is before e and at most
     48 candles before e, and that no Nasdaq candle from it to k-1 has closed below. None: k cannot confirm.
   - k **confirms** when it CLOSES below S(k). The first confirming k is the entry candle; none in the 25 candles: no setup.
3. **Classification at the entry candle k** (only candles x..k are read on both indices):
   - **NQ** (divergence, the Nasdaq swept, the S&P held): Nasdaq traded above Ln on [x, k], the S&P did not trade above Ls.
   - **ES** (divergence, the reverse: the S&P swept, the Nasdaq held): the S&P traded above Ls, the Nasdaq did not trade above Ln.
   - **BOTH** (control, no divergence): both traded above their copies on [x, k].
4. **Trade the Nasdaq**: sell at the close of k. Stop = E (the Nasdaq's highest high on [x, k]). Risk = E - entry; a setup with
   risk <= 0 is dropped.
5. **One trade a window a side**: when two levels of the same side give a setup in the same window, the one with the earlier entry
   candle is kept (same candle: the PDH / PDL one). So at most 4 trades a day (2 windows x 2 sides).

## Targets (three exits of the same entries)

- **1R**, **2R**: a limit at 1R / 2R from the entry.
- **OPP**: the opposite side of the swept level's own range, on the Nasdaq (Asia low, London low or PDL for a sell). When it is
  less than 1R beyond the entry the trade is skipped in this exit only.
- All exits: the stop is honoured first inside a candle (a candle touching both: stop); a candle opening beyond the stop fills at
  its open, one opening beyond the target fills at the target; no trade open at the close of the 15:55 New York candle is closed
  at that close. So nothing is held past 17:00 New York and no financing night occurs (the 0.62 a night for a buy is coded
  through `council/fills.mjs` `nights` and is zero by construction).

## Cells (9) and costs

3 groups (NQ, ES, BOTH) x 3 exits (1R, 2R, OPP). Group BOTH is the control. LON and NY windows pooled in every cell (reported
apart, not judged apart).

Costs: NAS100 round trip 2.7e-5 x entry price, charged as cost / risk in R; a trade whose cost is over 0.5R is skipped (in every
cell, same rule as `nas100-ny-open-recent`). Every cell is also reported at twice the cost.

## Periods

By entry time. **Discovery D** = 2024-01-01 to 2025-06-30 (chooses). **Confirmation C** = 2025-07-01 to the end of the cache
(judges; never used to choose). **2020-01-01 to 2023-12-31** reported (rule 4), not judged. Month sums count every calendar month
of the period, an empty month as 0.

## Selection on D, judgement on C

- **Chosen on D**: n >= 60, net R a trade > 0, calendar-month t >= 1.5. Every cell (controls too) can be chosen.
- **Judged on C**, Holm over the chosen cells (one-sided p of the C month t):
  T1 net > 0, month t >= 2 and Holm p < 0.05; T2 net > 0 at twice the cost; T3 the weaker side (buys or sells) net >= 0 when that
  side has n >= 10. A cell **HOLDS** when T1, T2 and T3 pass.
- **PASS** of the study = at least one cell HOLDS. Divergence "adds" only when an NQ or ES cell HOLDS **and** its C difference to
  the BOTH cell with the same exit is > 0 with a one-sided Welch p < 0.05 (on trades). A BOTH cell that holds alone would say the
  plain session sweep works on the Nasdaq and the divergence adds nothing.
- **The question asked (reported whatever is chosen)**: the six differences NQ - BOTH and ES - BOTH per exit, net R a trade with
  Welch t, on D, C and 2020-23.
- **Placebo**: each cell's side-flipped twin (the opposite side at the same entry, same stop and target distances), on D, with
  how many twins would have been chosen; and on C for the chosen cells.
- Reported: n, net R a trade after costs, gross, win rate, month t, buys and sells apart, LON / NY apart, exits by stop / target /
  time, years.

## Files

`study.mjs` (one script: `discover` reads candles before 2025-07-01 only and writes `chosen.json`; `confirm` reads everything,
checks D is unchanged, writes `result.json`), then `RESULT.md`. Nothing outside `research/edge/nas100-smt-recent/`.
