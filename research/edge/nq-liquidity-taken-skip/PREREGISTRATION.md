# Skip a Nasdaq trade when the day's liquidity on its side is already taken: pre-registration

Written and committed alone, before any result of this test was computed (5 Dec 2026). Paper research only; no rule changes
(rule 3). The Nasdaq 100 CFD (OANDA NAS100 mid 5-minute candles, 2019 to 2026-11-23).

## Why
`liquidity-target-recent` found, descriptively, that on the Nasdaq an M15 CHoCH whose way had no untaken liquidity left (the
previous New York day's high / low and the Asia high / low already taken) reached a matching target 8-11 points less often than
fair on 2020-2023 and on 2025-07 onwards (Welch t 2.9 / 2.4), not on 2024-01..2025-06. The owner's reading says the same: "never
buy at the high after the high is taken". This tests it as a skip check on the Nasdaq trades we run.

## The three trade lists (unchanged entries, exits and costs)
1. **ONQ** and 2. **NQ2**: rebuilt by `research/edge/systems-book-sizing/lists.mjs` `nasLists` (the source studies' own code).
   Gate before any result is read: n and total net R on D and C must reproduce `systems-book-sizing/result.json` `gate`
   (NQ2 D 365 / 152.141, C 319 / 46.582; ONQ D 1,222 / 35.275, C 1,085 / 320.657; n exact, total within 0.05R). If the gate fails
   the study stops. The book codes are used as `systems-book-sizing` uses them; no rule of these books is named or described here.
3. **EV**: the NAS100 events of `liquidity-target-recent` (`events()`: every M15 CHoCH of the line of closes, 07:00 UTC to two
   hours before the New York close, LIQ and AWAY groups as that study keeps them; its MID events are dropped there), traded with
   its own `trade()` at **market at the CHoCH close with a 2R target** (its stop, its end-of-day exit, one position at a time as its
   `stream`, but over every kept event, not LIQ only). Fixed here, not chosen on results: 2R is the target that matches the median
   1.8-2.2R distance of the descriptive finding and exists for every event.

Costs as built: NAS100 2.7e-5 x price a round trip plus 0.62 a night for a buy; every figure also at twice the cost (`net2`).

## The liquidity state at a trade's entry
Read from 5-minute candles that **closed by the entry time** `ts` (the fill bar's open for ONQ / NQ2; the CHoCH close for EV), so
no later price is used (a limit that fills inside its bar is judged at that bar's open).
- New York day = `edgekit.dailyNY` (ends 17:00 New York; weekend candles go to Monday). Day k = the first day ending after `ts`.
- **PDH / PDL** = day k-1's high / low. PDH is **taken** when a candle since day k-1's end has a high above it (PDL: a low below it).
- **AH / AL** = the high / low of 00:00-07:00 UTC on the UTC date day k ends (at least 12 candles). It exists only when `ts` is at or
  after 07:00 UTC of that date; it is **taken** when a candle from 07:00 UTC to `ts` has a high above AH (a low below AL).
- A buy's side = PDH and AH (when AH exists); a sell's side = PDL and AL.

## The two variants (no others)
- **V1 "all taken"**: skip the trade when every level on its side that exists is taken (buy: PDH taken and, when AH exists, AH
  taken). This is the AWAY condition of the descriptive finding.
- **V2 "any taken"**: skip when at least one level on its side is taken.

Placebo (reported, not judged): the same two checks on the OTHER side's levels (a buy skipped when PDL / AL are taken).

## Periods
D = 2024-01-01 to 2025-06-30, C = 2025-07-01 to the end of the data, B = 2020-01-01 to 2023-12-31 (rule 4).

## What is reported, per list x variant x period
Kept and skipped: n, net R a trade (1x and 2x cost), buys and sells apart; share skipped; Welch t of kept minus skipped net R a
trade; calendar-month t of the kept list; the full list's and the kept list's total R and maximum drawdown (R, one unit a trade,
trades in exit order) and the change in drawdown.

## Pass bar (fixed now)
Six tests on C and six on B (3 lists x 2 variants): one-sided p of the Welch t (normal approximation, `pOne`), Holm over all
twelve together. A cell (list x variant) **holds** when:
- on C and on B: kept net R a trade > skipped, Welch t >= 2, Holm-adjusted p < 0.05, at least 20 skipped trades, and kept also
  beats skipped at twice the cost;
- on D: the kept list's net R a trade >= 0 (it does not lose).
**Verdict PASS** when an ONQ or NQ2 cell holds (the systems we run); the verdict names it. EV is judged the same way and reported
beside: it says whether the descriptive finding holds as trades, but it is not a system we run, so it alone does not make a PASS.
A PASS is a proposal for the owner, never a change to a live rule.
