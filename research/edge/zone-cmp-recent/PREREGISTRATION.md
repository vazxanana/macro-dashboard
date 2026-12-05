# The market tells us: a zone's CMP, its failure and its retest, on gold and the Nasdaq 100, 2024 onwards (pre-registration)

Written 5 Dec 2026 and committed ALONE before any code of this study runs. Paper research only: nothing live changes, no
council file is read or written.

## Why

The owner's rule (CLAUDE.md, "How the owner marks market structure", 2 Dec 2026): "market will tell u what he wants to do, if
we in a zone and he don't give cmp then zone will fail". Inside a zone we wait for the CMP, an engulf (EG or EF) with the
trade on the lower timeframe. No CMP = no entry, and the zone is expected to FAIL: price goes through it to the next zone, and
the failed zone then serves the other side. Owner's focus: gold and the Nasdaq only, 2024 onwards.

What exists: `grid6-dom-confirm` (DOM zones, 2010-2019, five markets, no Nasdaq) found that an engulf confirmation inside the
zone does no better than a plain touch; `sd-flip-wide` and `grid6-msnr-ef-market` traded broken zones the other way on wide
grids (2010s). None tested the owner's sequence as one rule (tap, then CMP or failure, whichever comes first; the failure
traded to the next zone; the failed zone's retest with its own CMP), none on the Nasdaq, none on 2024 onwards. This study does.

## Data (fixed)

- 5-minute OANDA mid candles: gold (`xau`) from the edgekit cache plus the extra file `oh/xau-5m-2025-2026.json.gz` (the extra
  file wins a shared time; through 2026-12-04); Nasdaq 100 CFD (`nas100`) from the cache (through 2026-11-23). Cleaned with
  `gold-robust-search/search.mjs` `clean` (no weekend candles). Candles from 2019-07-01 for warm-up.
- Higher timeframes built from the 5-minute candles with `auto-researcher/engine.mjs` `build` (UTC-aligned; a candle kept when
  at least half its 5-minute candles exist).
- Periods by the FILL time: **D (discovery, choose here)** 2024-01-01 to 2025-06-30; **C (confirmation, judge here)**
  2025-07-01 to the end of the data; **Before** 2020-01-01 to 2023-12-31, reported only (rule 4: 2020 to now).

## Costs

- Gold: 0.30 a round trip; a buy also pays `council/fills.mjs` `FIN.xau.long` x entry price per night held (`nights`,
  Wednesday counts three).
- Nasdaq 100: 2.7e-5 x entry price a round trip; a buy pays 0.62 a night held.
- Every result is net of these; each judged number is also reported at twice the cost and twice the financing.

## The zone (zone timeframe Z = H1 or H4)

The owner's EG zone (skill "gold-structure-marking" section 3; `engine.mjs` `egAt`): a buy EG = the last bearish candle within
the 3 before a candle that is the first to close above its high; a sell EG = the last bullish candle within the 3 before a
candle that is the first to close below its low. Zone = that base candle, wick to wick; side = the engulf's direction; known at
the close of the engulfing candle. It stands until a Z candle closes beyond its far side, or for 120 Z candles.

## The sequence, on the lower timeframe L (one step down: H1 zone -> M15, H4 zone -> H1)

1. **Tap**: the first L candle that starts at or after the zone is known and trades into it (buy zone: low <= top; sell zone:
   high >= bottom), while the zone stands. Only the first tap of each zone counts.
2. **Window**: the tap candle and the next 23 L candles (24 in all). Walk them in order; at each L close:
   - **Failure**: the close is beyond the zone's far side (buy zone: close < bottom; sell zone: close > top).
   - otherwise **CMP**: this L candle completes an engulf of the zone's side (`egAt` on L) or an EF of the zone's side (it is
     the first close through the far side of an opposite L EG zone: `engine.mjs` `zones(L, 24).ef` = the zone's side).
   The first of the two decides; neither in 24 candles = nothing.

## The three legs (traded) and one baseline (reported only)

Entry is always a MARKET order at the open of the first 5-minute candle starting at or after the deciding L candle's close.
- **(a) CMP, trade with the zone**: side = the zone's side. Stop = the zone's far side -/+ one round-trip cost.
- **(b) No CMP, the zone failed: trade the break**: side = against the zone. Stop = the failed zone's other edge (for a failed
  buy zone, its top) + one round-trip cost (- for a failed sell zone).
- **(c) The failed zone retested from the other side**: after a (b) failure (whether or not (b) traded), the zone serves the
  other side s'. Retest = the first L candle after the failure candle that trades back into the zone (s' = sell: high >=
  bottom; s' = buy: low <= top), within 48 L candles of the failure. Then the CMP of s' (`egAt` or EF of s' on L) on the retest
  candle or the next 11 (12 in all), before an L close beyond the zone's far side for s' (s' = sell: close > top), which
  cancels. Side = s'; stop = that far side -/+ one round-trip cost.
- **Baseline (not judged)**: the plain tap, with the zone, entered after the tap candle closes when it did not close beyond the
  far side; the same stop and target as (a). Reported beside (a) with a Welch t: does waiting for the CMP do better?

**Target = the next zone** (the owner's "zone to zone"): at the decision time, the Z zones standing on Z candles closed by then
(standing EG zones, and failed zones serving the other side for up to 120 Z candles until a Z close back through them), on the
trade's way: for a buy, sell-side zones (standing sell EGs, failed buy zones) whose bottom is above the entry; the target is the
nearest such near edge at least 1R from the entry. None: 3R. The traded zone itself is never its own target.
**Time cap**: H1 zone 48 hours, H4 zone 120 hours, closed at the open of the first 5-minute candle at or after the cap.
**Management** on the 5-minute candles: an open beyond the stop or target exits there; a candle reaching both is a stop.
A trade is skipped when the entry is at or past its stop or target, or its risk is under twice the round-trip cost. One trade
at a time per cell: a signal while the cell's previous trade is open is skipped. Every trade has its stop (rule 1).

## Cells (12, judged) and placebo twins

2 markets (xau, nas100) x 2 zone timeframes (H1, H4) x 3 legs (a, b, c) = 12. Each cell's **side-flipped twin** (same entry
time, side reversed, stop and target at the same distances on the other side, same costs) is reported beside it.

## The bar

- **Discovery (D)**: a cell goes on to C when, net of costs: n >= 40, mean R > 0 and calendar-month t >= 1.5 (every month of
  D counted, an empty month = 0).
- **Confirmation (C)**: each cell carried over is tested on C; one-sided p from its month t (normal approximation,
  `gold-robust-search` `pOne`); Holm over the cells carried to C. A cell **holds** when on C: n >= 30, mean R > 0 net of costs,
  mean R > 0 at twice the cost, month t >= 2, and Holm p < 0.05.
- **Verdict**: PASS = at least one cell holds; FAIL = none (also when no cell passes D).
- Reported for every cell: n, mean R net, win share, month t on D, C and Before; buys and sells apart; twice the cost; the
  placebo twin; exits by kind. Also the tap outcomes (CMP first / failure first / neither) per market and timeframe, as a
  plain description of how often "no CMP" is followed by a failure.

## No look-ahead

Zones, taps, CMPs, failures and targets read only candles closed at the decision time (zones are walked candle by candle);
the entry is the next 5-minute open. A pass is a hypothesis for a forward record, never an edge on its own; never call a result
an edge without its n and t.
