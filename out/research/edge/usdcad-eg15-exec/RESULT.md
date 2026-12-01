# The USD/CAD 15-minute engulf lead at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (e1); 1 of 1 pass (e1). At the broker's own USDCAD bid and ask, after commission and financing: e1 +0.397R (n 370, month t 3.9164; mid +0.452R).**

Run 2026-12-01 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rule is an auto-researcher lead, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's USDCAD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Friday three); the demo's USD/CAD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| e1 M15 engulf, entry 09-17 UTC Mon-Fri, with the 200-candle average, stop 2 ATR, no target, out after 240 candles | 371 | 1 | 0 | 370 | 24.3 % | +0.452 | +0.502 | 0.0526 | +0.397 (3.9164) | 0.0000 | PASS |

## Detail by rule

### e1 M15 engulf, entry 09-17 UTC Mon-Fri, with the 200-candle average, stop 2 ATR, no target, out after 240 candles

Tick minus mid +0.050R a trade (month t 2.09); entry spread in R: median 0, 90th percentile 0; 1.3459 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 278 | −1.045 | −1.114 | −1.063 |
| time | 92 | +5.177 | +4.964 | +5.030 |
| never open over the break | 204 | −1.039 | −1.094 | −1.062 |
| open over the 21:00-22:59 break | 166 | +2.395 | +2.230 | +2.313 |
| 2025 | 203 | +0.362 | +0.263 | +0.345 |
| 2026 | 167 | +0.672 | +0.560 | +0.583 |
| buy | 194 | +0.573 | +0.464 | +0.550 |
| sell | 176 | +0.424 | +0.324 | +0.344 |

2026 alone, e1: 167 trades, +93.578R after costs, 2 losing months of 11, worst closed drawdown 21.1202R. By month: 2026-01 +5.717, 2026-02 +6.000, 2026-03 +10.568, 2026-04 +15.648, 2026-05 −0.330, 2026-06 +13.769, 2026-07 +5.917, 2026-08 +4.497, 2026-09 +20.710, 2026-10 −3.938, 2026-11 +15.021.

## What it means

The rule keeps its result at the broker's own quotes: +0.397R a trade after commission and the assumed financing (n 370, month t 3.92), against +0.452R on mid candles. USD/CAD is quoted at a raw spread of 0 on this account, so the entry costs nothing in spread; commission and financing take about 0.1R a trade.
It is a rule of few large winners: 278 of 370 trades are stopped out at about -1.1R, and the 92 that reach the 60-hour time limit make about +5R each. One in four trades wins. Every one of those winners is open over the daily 21:00-22:59 UTC break; trades that never see the break all lose (-1.09R, n 204), which is what a no-target rule looks like, not a sign that the break itself pays.
On the owner's yardstick, 2026 alone: +93.6R on 167 trades, 2 losing months of 11 (May -0.3R, October -3.9R), worst closed drawdown 21.1R. That is a larger drawdown than any rule now live on the Obsidian desk, and it does not meet "every month profitable".
Financing is assumed (0.5 pip a night; the demo's USD/CAD swap is not on file) and the trades are held 1.3 nights on average, so a real swap twice as large would take about another 0.05R a trade.
Found among billions of tries on these same years, with the 200-candle average in a market that trended: an execution check, not new evidence. A candidate for a forward paper record at most, never an edge.
