# Obsidian, Mosha and the council as confirmation of each other, on gold: result

**Verdict: FAIL: 0 of 11 tests pass. Obsidian's gold trades (OBS) do no better when the Mosha desk or the council's setups lean the same way in the hour or four hours before (on 2025-07 onwards, OBS confirmed by Mosha in 4 h +0.168R a trade against +0.162R unconfirmed, n 633 / 789, Welch t 0.08; all three agreeing +0.275R against +0.148R, n 183, t 1.15, and 2021-24 −0.033R against −0.049R). Mosha trades that follow an OBS trade did better on 2025-07 onwards (+0.012R against −0.084R, t 3.18) but WORSE on 2021-24 (4 h: −0.204R against −0.163R, t −3.81), so it does not hold.**

Run 6 Dec 2026 as pre-registered (`PREREGISTRATION.md`, committed alone first, commit 606a07b). Research only: nothing live
changed, nothing is proposed. Never call any of this an edge. Per owner decision item 67 the Obsidian gold rules are named only by
the book code OBS here.

## What the owner asked, in plain words

"Can Mosha be a confirmation for Obsidian, and Obsidian a confirmation or confluence for the others?" The test: take every trade
of one source and ask whether, in the 1 or 4 hours before its fill, the other source(s) had been leaning the same way. Then
compare the trades that had that agreement with the ones that did not. If agreement mattered, the agreed trades would make clearly
more per trade, in the years 2021-2024 (before Obsidian's rules were chosen) AND from July 2025 on, and a fake copy of the
other source (the same signals moved three days back) would not show the same thing.

## What was run

- **OBS**: the Obsidian gold trades exactly as `systems-book-sizing` builds them (`gold-systems-drawdown` `obsTrades`). The check
  that the list is the same passed: D 1,480 trades, +50.07R; C 1,538 trades, +263.02R (both exactly the published figures).
- **MOSHA**: the Mosha desk's own reading on gold (`assets/mosha-sop.js` `deskTrades`, the tracker's own call, with the page's own
  functions), 2021 to October 2026: 318,214 records; 97,051 main readings after leaving out the 3R and 6R copies
  of the same entries. Outcomes on M1 candles (the timing check on 2020 matched the desk's own result on 9,009 of 9,009 records).
- **COUNCIL**: the council's engine setups on gold (scalp, intraday, rscalp, rintra; the shadow streams), replayed by
  `shadow-scalp-filters/run.mjs market xau` unchanged on the HistData gold M1 files: 14,082 closed trades 2020 to October 2026.
- **Lean** of a source in a window = its signals on the trade's side minus its signals on the other side, strictly before the
  fill. Confirmed = lean above zero, conflict = lean below zero. (The Mosha desk marks about 50 entries a trading day on gold, so
  "any Mosha entry on the same side" would have confirmed nearly every trade; the lean was fixed before any result.)
- Costs: gold $0.30 a round trip and a buy's overnight financing, on every OBS and Mosha trade; twice the cost reported too.
- Periods by fill: E = 2021-2024 (judged), D = Jan 2024 to Jun 2025 (reported), C = Jul 2025 to Oct 2026 (judged).

**One change from the pre-registration, made before any result was seen:** the pre-registration said the Mosha desk would be read one
calendar year at a time. A full year in one call ran over 40 minutes and was still going (the desk's code slows down with a longer
window), so it was stopped and each year was read one calendar month at a time instead: each month reads the candles the desk
needs before that month's start (`BACK` days a timeframe, as the tracker itself does with its 14-day window) and records the
entries inside the month. No outcome had been computed when this was changed.

## Each source on its own (net R a trade, after costs)

| Source | E 2021-24 | D Jan 2024 - Jun 2025 | C Jul 2025 - Oct 2026 |
|---|---|---|---|
| OBS | −0.047 (n 3,920) | +0.034 (n 1,480) | +0.165 (n 1,422) |
| MOSHA (main readings) | −0.172 (n 67,033) | −0.137 (n 25,452) | −0.077 (n 21,491) |
| COUNCIL | −0.220 (n 8,125) | −0.127 (n 3,403) | −0.131 (n 2,888) |

## The tests (net R a trade of the confirmed group A and the rest B; Welch t of A − B; Holm p over the 11)

| Test | What | E: A / B, t | C: A / B, t (Holm p) | C placebo t | Result |
|---|---|---|---|---|---|
| T1a | OBS, Mosha leans the same way in 1 h | −0.076 / −0.029, −1.08 | +0.212 / +0.136, 1.02 (1) | 1.02 | fail |
| T1b | OBS, Mosha leans the same way in 4 h | −0.040 / −0.053, 0.32 | +0.168 / +0.162, 0.08 (1) | 1.55 | fail |
| T2 | OBS, Mosha leans the OTHER way in 4 h (rest / conflict) | −0.031 / −0.073, 0.97 | +0.187 / +0.131, 0.77 (1) | 0.35 | fail |
| T3a | OBS, council leans the same way in 1 h | −0.062 / −0.044, −0.31 | +0.079 / +0.181, −1.00 (1) | 1.01 | fail |
| T3b | OBS, council leans the same way in 4 h | −0.041 / −0.049, 0.17 | +0.141 / +0.173, −0.39 (1) | 0.87 | fail |
| T4 | OBS, council leans the other way in 4 h (rest / conflict) | −0.051 / −0.036, −0.30 | +0.149 / +0.212, −0.77 (1) | −0.35 | fail |
| T5a | Mosha, an OBS trade the same way in 1 h | −0.173 / −0.171, −0.07 | +0.012 / −0.084, 3.18 (0.008) | 1.89 | fail (E) |
| T5b | Mosha, an OBS trade the same way in 4 h | −0.204 / −0.163, **−3.81** | −0.032 / −0.089, 2.88 (0.018) | 1.63 | fail (E; A loses) |
| T6 | Mosha, OBS the other way in 4 h (rest / conflict) | −0.182 / −0.135, **−4.43** | −0.064 / −0.121, 3.11 (0.009) | **2.69** | fail (E; placebo) |
| T7a | OBS, Mosha AND council lean the same way, 1 h | −0.060 / −0.046, −0.18 | +0.120 / +0.168, −0.33 (1) | 1.70 | fail |
| T7b | OBS, Mosha AND council lean the same way, 4 h | −0.033 / −0.049, 0.28 | +0.275 / +0.148, 1.15 (1) | **2.13** | fail |

Shares confirmed: OBS with Mosha 38-46 %, with the council 16-27 %, all three 8-13 %; Mosha with OBS 7-21 %. At twice the cost every
group falls by about the same amount and no ordering changes. D (Jan 2024 - Jun 2025) shows no test above t 1.5. Every figure,
buys and sells apart, the month t and the placebo, is in `result.json`.

## What it means

- **Mosha as a confirmation for Obsidian: no.** Obsidian's trades with the Mosha desk leaning the same way make about the same as
  the others in every period (4 h: +0.168R against +0.162R from July 2025; 2021-24 both lose). Mosha leaning the other way does not
  mark worse Obsidian trades either.
- **The council as a confirmation for Obsidian: no.** If anything Obsidian's trades with the council on the same side did a little
  worse from July 2025 (+0.079R against +0.181R in the hour before), not significant.
- **All three agreeing: no.** From July 2025 the 183 Obsidian trades with both others agreeing (4 h) made +0.275R against +0.148R,
  but t is 1.15, the same split three days earlier (the placebo) does as well (t 2.13: agreement with an old copy "helps" just as
  much, so it is the trend of those months, not timing), and in 2021-24 agreement made no difference (−0.033R against −0.049R).
- **Obsidian as a confirmation for Mosha: it flips with the years.** From July 2025 the Mosha trades that came after an Obsidian
  trade on the same side did better (1 h: +0.012R against −0.084R, t 3.18). In 2021-24 the same split went the other way (4 h:
  −0.204R against −0.163R, t −3.81; 1 h: no difference). Obsidian's rules were chosen on 2025-2026, so in those months Obsidian's
  side was, by construction, the side that worked; any reading that agreed with it looks better there. Outside those months the
  agreement does not help. Even where it helped, the confirmed Mosha trades only came to about break-even after costs.
- The owner's feeling that "the council still takes good trades" is not borne out on gold either: its gold setups lost −0.13R a
  trade after costs from July 2025 (n 2,888), in line with `shadow-best`.

## Limits

The Mosha desk's code was read one month at a time (above). Welch t treats trades as independent; Mosha trades overlap heavily, so
its t values are too generous, and the month t of the difference (2.06 at best on C) was also required. C is in sample for OBS's
own entries (its rules were chosen on 2025-2026), which is why 2021-2024 was a judged period. The council replay writes closed
trades only, so a council fill just before 31 Oct 2026 that had not closed is missing (end effect only).

## Files

`study.mjs` (builds the three lists into a scratch cache outside git, then the tests; `node study.mjs mosha <year> <cache>`,
`council <cache>`, `obs <edge-data> <extra gold file> <cache>`, `report <cache>`), `result.json`, `PREREGISTRATION.md`.
