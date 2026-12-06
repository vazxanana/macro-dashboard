# Untaken liquidity as the target of an M15 CHoCH, gold and the Nasdaq 100, 2024 onwards — pre-registration

Written and committed alone before any result was computed (5 Dec 2026). Owner: "focus only on nasdaq and gold", "Focus only 2024
onwards", "Keep going, find more studies". The owner's reading (gold-structure-marking skill, sections 1, 1b, 4b): every move has
an END goal; an M15 CHoCH starts the H1 move; liquidity is the previous day's high / low and the Asia high / low; the target is
where the liquidity sits. An earlier descriptive check found that after an M15 CHoCH price reached the nearest H1 swing first
74 % of the time, but that swing sat a median 0.27R from the CHoCH close: about break-even. Question: **is untaken liquidity a
better target than a swing or a fixed R?**

Not repeated here: `m15-move-gold` (M15 move entered on the M5, target an M15 zone), `owner-qm` / `gold-qm-recent` (QM of the
H4 -> H1 / H1 -> M15 chains, fixed R and pullback-start targets), `gold-pdhl-break`, `pdhl-sweep-m5-shift`,
`mmxm-pdhl-raid-gold`, `gold-session-sweep-recent`, `fade-liquidity`, the `ict-*` studies: they trade the break or the sweep OF a
liquidity level. Here the liquidity level is only the TARGET of a structure turn.

## Data and markets
- Gold: cleaned OANDA mid 5-minute candles (`gold-robust-search` `load`, with the extra file to 2026-12-04).
- NAS100: OANDA mid 5-minute candles (`nas100-recent-search` `load`, to 2026-11-23).
- M15 and H1 candles are built from the 5-minute ones in UTC buckets (`edgekit` `resample`); New York days with `edgekit`
  `dailyNY` (17:00 New York to 17:00 New York).

## The event (fixed here)
1. **Structure on the line of closes**: each M15 candle becomes a point at its close (high = low = close) and `owner-qm/run.mjs`
   `major(b, 3)` reads it (main swings, 3 closes a side; BO with the trend, CHoCH on a close beyond the protected level). Only
   its **CHoCH** events are used. Direction d = the new direction.
2. **Head**: the extreme close of the last 60 M15 candles up to the CHoCH (the lowest for a buy). **Stop** = the extreme wick of
   the M15 candles from one before the head to the CHoCH candle (the lowest low for a buy), past it by one cost. **R** = distance
   from the CHoCH close to the stop. An event whose R is under two costs is dropped.
3. **Time**: the CHoCH candle closes at or after 07:00 UTC and at least 2 hours before that New York day's close.
4. **Liquidity levels**: the previous New York day's high and low (PDH, PDL), and the current UTC date's Asia high and low
   (candles 00:00-07:00 UTC). A level is **untaken** when no 5-minute candle has traded through it between its own end
   (the current New York day's start for PDH / PDL, 07:00 UTC for the Asia levels) and the CHoCH close, and it lies beyond the
   CHoCH close in direction d.
5. **Groups**:
   - **LIQ**: there is an untaken level in direction d at least 1R from the CHoCH close. Its target = the NEAREST untaken level
     at least 1R away (nearer untaken levels are mid goals and are ignored).
   - **AWAY (control)**: no untaken level in direction d at all.
   - Events with untaken levels in direction d only under 1R away are in neither group (counted).

## Part A: descriptive, no costs
For each event, a race on 5-minute candles from the candle after the CHoCH: does the target trade before the stop (stop first
when one candle touches both)? Horizon 5 days; an event still unresolved then is left out and counted.
- LIQ: target = its liquidity level, k = target distance / R; **fair odds** = 1 / (1 + k) (a driftless price reaches a level at
  distance kR before one at 1R with that chance).
- AWAY: a pseudo-target at k R, k drawn (seeded) from the LIQ events' k of the same market and period.
- Reported per market and period: hit rate, mean fair odds, mean excess (hit minus fair) with its t, LIQ excess minus AWAY excess
  (Welch t); also the hit rates at fixed 1R and 2R for both groups; and the LIQ hit rate before the New York close.
Part A is description only and does not enter the verdict.

## Part B: trades (12 cells, LIQ events only)
Market {gold, NAS100} x entry {M, L} x target {LIQ, 2R, H1}:
- **M**: market at the CHoCH close.
- **L**: a limit at the M15 QM = the close of the last swing of the line of closes (2 closes a side, confirmed by the CHoCH)
  before the head, between the head and the CHoCH close. It waits until the exit time; it is cancelled if price first moves 1R
  (the CHoCH-close R) beyond the CHoCH close in direction d. A candle that fills and touches the stop is a loss. No QM = no trade.
- **Stop** as in the event (same for both entries); R of a trade = fill to stop. A trade with R under two costs is skipped.
- Targets: **LIQ** the event's liquidity level; **2R** 2R from the fill; **H1** the nearest untaken H1 swing (H1 highs / lows, 3
  candles a side, confirmed before the CHoCH, within the last 120 H1 candles, not traded through since) beyond the fill in
  direction d; no such swing = no trade in that cell.
- **Exit**: stop or target on 5-minute candles (stop first in one candle; a candle opening beyond either is filled at its open),
  else at the last close before that New York day's close.
- One position (or waiting limit) at a time per cell.
- **Costs**: gold $0.30 a round trip, plus for a buy `FIN.xau.long` x price per night held (`council/fills.mjs` `nights`,
  Wednesday triple); NAS100 2.7e-5 x price a round trip, plus 0.62 a night for a buy. Reported at twice the cost too.

## Periods, choosing, judging
- **D** (choose) = events 2024-01-01 to 2025-06-30. **C** (judge) = 2025-07-01 to the end of the data; never used to choose.
  2020-2023 reported for every cell (rule 4), not used.
- A cell **passes D** when: n >= 60, net R a trade > 0, calendar-month t >= 2 (every month counted, empty = 0), and its sells do
  not lose (n >= 15, net >= 0).
- **Finalists**: up to 3 passing cells, best D month t first, at most one per market-entry pair.
- A finalist **holds** on C when: n >= 40, net R > 0, month t >= 2, one-sided p (from the month t) under 0.05 after Holm over the
  finalists, net R > 0 at twice the cost, and its C net beats its side-flipped placebo twin's (the same fills, the side flipped,
  stop and target mirrored at the same distances, costs charged the same way).
- **PASS** = at least one finalist holds. No finalist = FAIL, and C is still reported for all 12 cells (read only).
- **Secondary answer, "is liquidity the better target?"** (pre-registered, reported, does not change PASS / FAIL): for each market
  and entry, on C, the paired difference per event LIQ minus 2R and LIQ minus H1 (events traded in both cells of the pair), with
  the calendar-month t of the summed differences. "Liquidity is better" when both differences are > 0 with month t >= 2.

## What a result means
PASS makes a candidate for a broker-tick check and a forward record; it changes no rule (rule 3). FAIL means this mechanical
reading of "the target is where the liquidity sits" does not pay after costs on 2024 onwards; it does not judge the owner's own
choice of trades. No other swing size, session window, level set or buffer is tried on these years. No owner's trade or level
is written here.
