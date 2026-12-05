# The owner's QM entry on gold, 2024 onwards, with nearer targets — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "Focus only 2024 onwards". `owner-qm` (2 Dec)
wrote the owner's structure reading as one rule and found it about zero after costs on 2025-01 to 2026-11, with its target (the
pullback's start) 11-13R away and reached 17-20 % of the time: "the exit is where this reading loses". This study asks whether the
same setups pay with a nearer, fixed target, on gold, 2024 onwards only, chosen on one stretch and judged on the next.

## Setups (unchanged, imported)
`owner-qm/run.mjs` `setups` on gold: the move of the timeframe above (`major`, swings 3 a side), its pullback one timeframe down
(swings 2 a side), the ChoCh, the QM, the head. Chains H4 -> H1 and H1 -> M15. Stop past the head by one cost, as in `owner-qm`.

## Cells (20)
- Entry: **L** a limit at the QM (alive 48 candles of the lower timeframe), **M** market at the ChoCh close.
- Exit: a fixed target at **1R, 1.5R, 2R, 3R** from the entry, or **X** the original target (the pullback's start). Time exit
  after 240 candles of the lower timeframe, as in `owner-qm`. A position walks on 5-minute candles, stop first.
- One position at a time per cell.

## Data, costs
Cleaned OANDA mid gold 5-minute candles (`gold-robust-search` `load`, with the extra file to 2026-12-04); $0.30 a trade; a buy pays
`FIN.xau.long` x price each night held (`council/fills.mjs` `nights`, Wednesday triple). A trade whose risk is under two costs is
skipped.

## Periods, selection, test
- **D** (choose): setups 2024-01-01 to 2025-06-30. **C** (judge): 2025-07-01 to 2026-12-04, never used to choose.
- A cell passes D when: n >= 60, net R a trade > 0, calendar-month t >= 2, and its sells do not lose (net >= 0, n >= 15).
- Finalists: up to 3 passing cells, best D month t first, at most one per chain-entry pair.
- **A finalist HOLDS** on C when: n >= 40, net R > 0, month t >= 2, one-sided p (month t) under 0.05 after Holm over the finalists.
- **PASS** = at least one finalist holds. No finalist = FAIL, and C is still reported for all 20 cells (read only).
A PASS makes a candidate for a broker-tick check and a forward record; it changes no rule (rule 3).
