# The Elliott Wave ratios on gold and the Nasdaq 100, 2024 onwards — pre-registration

Written and committed alone before any result (5 Dec 2026). The owner shared an Elliott Wave rule-of-thumb picture ("check if
this can help"): wave 1 = 1.000; wave 2 retraces 0.618 of wave 1; wave 3 = 1.618 x wave 1 from the end of wave 2; wave 4
retraces 0.382 of wave 3; wave 5 = wave 1 from the end of wave 4; then a correction A-B-C. Owner's standing instructions:
gold and the Nasdaq 100 only, 2024 onwards. Paper research only; a PASS changes no rule (rule 3).

Already done and not repeated here: `gold-ote-retrace` (limit at 0.705 of an H1 break leg, target the leg's extreme: FAIL),
`luxus-impulse-50` (50 % of an H4 leg: FAIL), `gold-h4-pullback-resume` (FAIL), `gold-measured-move` (AB=CD: FAIL),
`owner-qm`, `gold-qm-recent` (FAIL). What is new here: the picture's own numbers (0.382 / 0.5 / 0.618 retrace, the 1.618
extension of wave 3, wave 5 = wave 1) on the line of closes, M15 and H1, both markets, 2024 onwards, and an honest
descriptive count before any trade.

## Markets, data, timeframes
- Gold (`xau`) and the Nasdaq 100 CFD (`nas100`), OANDA mid 5-minute candles (gold: `gold-robust-search` `load` with the extra
  file to 2026-12-04; Nasdaq: `nas100-recent-search` `load`, to 2026-11-23), both cleaned by `gold-robust-search` `clean`.
- Swings and waves on **M15** and **H1** candles built from them (`edgekit` `resample`). Fills, stops and targets walk on the
  5-minute candles, stop first when a candle touches both.

## Waves (closed candles only, on the line of closes)
- **Swing**: a close higher (lower) than the 3 closes on each side (strictly above the 3 after, at least the 3 before), known
  only when the 3rd later candle has closed (as `owner-qm` `pivots`, P = 3, applied to closes).
- **Structure break up**: a candle closes above the last confirmed swing high. **Wave-1 start A** = the lowest close between that
  swing high and the break. **Wave-1 end B** = the first confirmed swing high on closes at or after the break candle, provided no
  close went below A before it was confirmed. **W = B - A.** The setup is known at the close of the candle that confirms B
  (time T0). Mirror for a break down (sells).
- **Wave 3 / wave 4**: after T0, the first close above B (before any close below A, within 240 candles) starts wave 3; **wave-2
  end C** = the lowest close between B and that candle. **Wave-3 end D** = the first confirmed swing high on closes at or after it,
  provided no close below C before it was confirmed. Known at the close confirming D (T1). Mirror for sells.

## Part A, descriptive (no costs, reported plainly, no pass bar)
Per market and timeframe, for 2024-01-01 to the end and for 2020-2023 apart:
1. From T0 (within 48 candles of the timeframe): the share of setups whose price **touches 0.382, 0.5, 0.618** of W (measured down
   from B) before it breaks A (a 5-minute wick beyond A); and the share already beyond that level at T0.
2. After each touch, within 240 candles: the share that reaches the **1.618 extension** (the touch level + 1.618 W) before A, set
   against the **fair odds** from where price stands, (distance to A) / (distance to A + 1.618 W): 27.6 % from 0.382, 23.6 % from
   0.5, 19.1 % from 0.618. Unresolved setups are counted apart.
3. Wave 4: from T1 (48 candles), the share that touches the 0.382 retrace of wave 3 (D - C) before it breaks B; after the touch,
   the share that reaches wave 5 = the touch level + W before B, against the fair odds (touch - B) / (touch - B + W).
4. The actual ratios: quartiles of the wave-2 depth (B - C) / W and of wave 3 / wave 1 (D - C) / W where a wave 3 formed, and
   the share of wave-3 lengths within 1.5-1.75 x W.

## Part B, trades: 12 cells (6 rules x M15, H1), each run on gold and the Nasdaq apart (24 streams)
- **W2-382-F / W2-382-2R**: a buy limit at B - 0.382 W, placed at T0 and alive 48 candles of the timeframe; stop A - 0.05 W;
  target the entry + 1.618 W (F, wave 3 from the end of wave 2) or 2R.
- **W2-618-F / W2-618-2R**: the same at B - 0.618 W.
- **W4-F / W4-2R**: a buy limit at D - 0.382 (D - C), placed at T1, alive 48 candles; stop B - 0.05 W (wave 4 must not enter
  wave 1); target the entry + W (F, wave 5 = wave 1) or 2R. Skipped when the level is not above B.
- Sells mirror every rule. No order when price is already at or beyond the level at placing time; the order is cancelled when the
  stop level or the target is touched before the fill. A fill candle that also touches the stop is a full loss. Time exit after
  240 candles of the timeframe. A trade whose risk is under two costs is skipped. One position or order at a time per stream.

## Costs
Gold: $0.30 a round trip, and for a buy `FIN.xau.long` x price each night held (`council/fills.mjs` `nights`, Wednesday counts
three). Nasdaq 100: 2.7e-5 x price a round trip, and 0.62 a night for a buy. Everything in R of the trade's risk. Also reported at
twice the cost (cost and financing doubled).

## Periods, selection, tests
- **D** (choose): fills 2024-01-01 to 2025-06-30. **C** (judge): 2025-07-01 to the end of the data, never used to choose.
  2020-2023 reported for every cell (rule 4), read only.
- Calendar-month t on monthly R sums over every month of the period (empty months count as 0).
- A stream passes D when: n >= 60, net R a trade > 0, month t >= 2, and buys and sells each do not lose (net >= 0, n >= 15 each).
- **Finalists**: up to 3 passing streams per market, best D month t first, at most one per rule family (W2-382, W2-618, W4).
- **A finalist HOLDS** on C when: n >= 40, net R a trade > 0, month t >= 2, net > 0 at twice the cost, and one-sided p (month t)
  < 0.05 after Holm over all finalists of both markets.
- **PASS** = at least one finalist holds. No finalist = FAIL; C is still reported for all 24 streams (read only).
- **Placebo twins**: every stream has a side-flipped twin (the same fill time and price, the opposite side, stop and target at the
  same distances, the twin's own financing). Reported for every stream on D (and on C for finalists), with the number of twins
  that would pass the D bar.

Code `study.mjs`, results `result.json` and `RESULT.md` in this folder.
