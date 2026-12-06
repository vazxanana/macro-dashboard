# Obsidian, Mosha and the council as confirmation of each other, on gold (pre-registration)

Written 5 Dec 2026 and committed alone before any result of this study was computed. Owner: "the council still takes good
trades, and what about mosha, maybe it can be like a confirmation to obsidian and obsidian could be confirmation or confluence".
Research only (rule 3): nothing live changes, no rule is proposed by this file; a test that holds may become at most one proposal
file. No entry, stop or target is changed (rule 1): a confirmation only says which trades of a source to keep. Work in R. Per
owner decision item 67 no Obsidian rule is named or described here: the Obsidian gold trades are the book code **OBS**, as in
`research/edge/systems-book-sizing`.

## What is known before this was written

- Earlier confluence studies all failed, none with Obsidian as a source: `confluence` (ICT with the council's Meridian setups),
  `grid6-confluence` (ten context signals on H1 breaks), `fade-confluence` (the five fade rules agreeing made things worse),
  `cycle-choch-mosha-msnr` (H4 cycle, MSNR call and a Mosha CF as confirmation of an H1 ChoCh).
- OBS (from `gold-systems-drawdown` result.json, published): about 1,000 trades a year; early 2021-23 −0.06R a trade, D +0.03R,
  C +0.17R after costs. OBS's rules were chosen on 2025-2026, so 2021-2024 is outside its selection years and C is in sample
  for its entries (not for any confirmation split).
- The council's engine setups lose after costs on every market (`shadow-best`, `shadow-scalp-filters`).
- The Mosha desk's barrier readings lose after costs (`mosha-barrier-6r`, `mosha-6r-quality`, `mosha-cycle`).
- Density, counts only (no outcome): the live Mosha record on council-data (`mosha/desk.json`, about 200 days of 2026) holds
  about 50 main readings a trading day; a same-side reading is in the 4 hours before about 95 % of random weekday moments and
  both sides in about 92 %. So "a Mosha reading on the same side in the window" would confirm nearly everything. This study
  therefore uses the **lean** of a source in the window (below), fixed here before any outcome was seen.
- A timing run of the Mosha desk's code on Nov-Dec 2020 (outside every period below) checked that recomputing each record's
  outcome with `SOP.outcome` on M1 candles gives the desk's own status and R exactly (9,009 of 9,009 closed records).

## The three sources (built by their own code, imported, not re-implemented)

| Code | Source | Built by | Signal time | Side |
|---|---|---|---|---|
| OBS | Obsidian's gold rules, the list of `systems-book-sizing` | `gold-systems-drawdown/study.mjs` `obsTrades` on `gold-robust-search` `load(edge-data, Infinity, extra file)` | fill (`ts`) | `side` |
| MOSHA | the Mosha desk's gold readings | `assets/mosha-sop.js` `deskTrades` (the tracker's own call) with the page's functions (`council/mosha-desk.mjs` `loadFns`), one calendar year at a time on `mosha-barrier-6r` `candles(Y)` cut at the year's end, `from` = the year's start; outcome by `SOP.outcome(r, M1 candles to the data's end, r.t, !r.mkt)` | entry (`t`, the fill) | `side` |
| COUNCIL | the council's engine setups on gold (scalp, intraday, rscalp, rintra: the shadow streams) | `shadow-scalp-filters/run.mjs market xau`, run unchanged on the HistData gold M1 files of `origin/council-data` (`git show`, no network) | fill (`filled`) | `side` |

- **OBS gate** (before anything else): the list reproduces `gold-systems-drawdown` result.json `baseline.OBS` on its D and C
  (n exactly, total net R within 0.05R). If not, the study stops and reports the mismatch.
- **MOSHA trades** (the base of tests 5 and 6) = every desk record except the 3R and 6R copies (`bar-old-…`, `bar-r6-…`: the same
  entries again with other targets); the lean counts unique entries (side, t, entry, stop) of these records. A record still
  open at the candles' end is marked at the last close.
- **COUNCIL**: the replay writes closed trades only; a fill shortly before 31 Oct 2026 that had not closed by then is missing
  (end effect only). COUNCIL is a confirmer only, never a base.

## Costs (net R a trade)

- OBS: `gold-systems-drawdown` `netOf(t, t.run({}), k)`: the engine's R, $0.30 a round trip, a buy's financing
  `FIN.xau.long` x price a night (`council/fills.mjs` `nights`, Wednesday triple).
- MOSHA: gross R from the outcome − k x 0.30 / r0 − (buys) k x nights(t, endT) x `FIN.xau.long` x entry / r0.
- k = 1 judged; k = 2 reported.

## Periods (by the base trade's fill time)

- **E** (judged): 2021-01-01 to 2024-12-31 (OBS's harness starts 2021; outside OBS's selection years). MOSHA is built from 2021.
- **D** (reported): 2024-01-01 to 2025-06-30.
- **C** (judged): 2025-07-01 to 2026-10-31 (the council replay's end; later trades of every source are dropped).
- 2020 is not reported: OBS and MOSHA are built from 2021 (rule 4 is met by the 2021 start of OBS's harness).

## The confirmation

For a base trade with fill time t and side s, and a confirming source X: **lean_X(W) = (number of X signals on side s) − (number
on side −s) with signal time in [t − W, t)** (strictly before the fill). Confirmed: lean > 0. Conflict: lean < 0.
OBS as a confirmer counts OBS fills; MOSHA counts its unique entries; COUNCIL counts its fills.
Windows W: 1 h and 4 h.

## Tests (11; Holm over the 11 on E and, separately, on C)

| Id | Base | Group A | Group B | W |
|---|---|---|---|---|
| T1a, T1b | OBS | MOSHA lean > 0 | the rest | 1 h, 4 h |
| T2 | OBS | MOSHA lean >= 0 (the rest) | MOSHA lean < 0 (conflict) | 4 h |
| T3a, T3b | OBS | COUNCIL lean > 0 | the rest | 1 h, 4 h |
| T4 | OBS | COUNCIL lean >= 0 | COUNCIL lean < 0 | 4 h |
| T5a, T5b | MOSHA | an OBS lean > 0 | the rest | 1 h, 4 h |
| T6 | MOSHA | OBS lean >= 0 | OBS lean < 0 | 4 h |
| T7a, T7b | OBS | MOSHA lean > 0 AND COUNCIL lean > 0 (all three agree) | the rest | 1 h, 4 h |

Statistic: Welch t of (mean net R of A) − (mean net R of B), one-sided p from Student t with Welch's degrees of freedom.

**Placebo twin of every test**: the same split with the confirming source's window moved 72 hours earlier, [t − 72 h − W, t − 72 h)
(the same source, the same side, a time-shifted copy). It tells timing from a slower trend common to both sources.

**Month t of the difference** (robustness, part of the bar): for each calendar month with at least one trade in A and in B, the
month's mean of A minus the month's mean of B; t = mean / (sd / sqrt(months)).

## Pass bar (a test passes only if all hold)

1. On E and on C: A − B > 0, Welch t >= 2 and Holm-adjusted one-sided p <= 0.05 (Holm over the 11 tests in that period).
2. On C: the month t of the difference >= 2.
3. On C: group A's net R a trade > 0 (k = 1).
4. On C: the placebo twin's Welch t < 2.

**Verdict PASS** if at least one test passes; FAIL otherwise. Twice the cost is reported, not judged.

## Reported for every test and period (E, D, C)

n of A and B, the share of base trades in A, net R a trade of A and B (k = 1 and k = 2), buys and sells apart, Welch t, p, Holm p,
the calendar-month t of A's net R summed by month, the month t of the difference, and the placebo's figures. Each source's own n
and net R by period.

## Files

`study.mjs` (builds the lists into a scratch cache outside git, then the tests), `result.json`, `RESULT.md` (plain English, bold
verdict line starting "**Verdict: PASS:" or "**Verdict: FAIL:"). No Obsidian rule id, name or description in any file.
