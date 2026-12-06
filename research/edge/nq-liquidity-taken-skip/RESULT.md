# Skip a Nasdaq trade when the day's liquidity on its side is already taken

Pre-registered (`PREREGISTRATION.md`, committed alone first). Three NAS100 trade lists, entries and exits unchanged: **ONQ** and
**NQ2** as rebuilt by `systems-book-sizing` (gate passed: ONQ D 1,222 / 35.275R, C 1,085 / 320.657R; NQ2 D 365 / 152.141R, C 319 /
46.582R, all exact), and **EV**, the M15 CHoCH events of `liquidity-target-recent` traded at market with a 2R target. Liquidity for
the day = the previous New York day's high / low and the Asia (00:00-07:00 UTC) high / low, read from candles closed by the entry.
**V1** skips a trade when every level on its side is taken (a buy after the day has traded above both the previous day's high and
the Asia high); **V2** skips when either is taken. OANDA mid 5-minute candles to 2026-11-23, costs as built, every figure also at
twice the cost. `TMPDIR=<scratch> node skip.mjs <edge-data dir>`.

**Verdict: FAIL: no list and no variant holds; skipping a Nasdaq trade because its side's liquidity is already taken never beat the trades it kept with a Welch t of 2 on 2025-07 onwards (best +0.27 on the systems we run, +1.87 on the CHoCH events), and on NQ2 the skipped trades were the better ones.**

## Kept against skipped, net R a trade after costs

Kept net with its calendar-month t in brackets; Welch t of kept minus skipped (Holm-adjusted p over the twelve judged tests in
brackets); drawdown in R of the whole list and of the kept list, one unit a trade, in exit order.

| List, variant | Period | All n | All net | Kept n | Kept net (month t) | Skipped n | Skipped net | Skipped | Welch t (Holm p) | Max drawdown all → kept | Kept / skipped at 2x cost |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ONQ V1 | D | 1222 | +0.029 | 864 | +0.035 (0.52) | 358 | +0.015 | 29 % | 0.19 | 115.4 → 87.7 | -0.008 / -0.017 |
| ONQ V1 | C | 1085 | +0.295 | 718 | +0.301 (8.35) | 367 | +0.284 | 34 % | 0.15 (1) | 19.8 → 15.5 | +0.269 / +0.254 |
| ONQ V1 | 2020-23 | 3182 | -0.043 | 2224 | -0.022 (-0.46) | 958 | -0.090 | 30 % | 1.07 (1) | 204.6 → 135.0 | -0.058 / -0.118 |
| ONQ V2 | D | 1222 | +0.029 | 643 | -0.010 (-0.12) | 579 | +0.072 | 47 % | -0.79 | 115.4 → 79.4 | -0.055 / +0.038 |
| ONQ V2 | C | 1085 | +0.295 | 580 | +0.310 (7.98) | 505 | +0.279 | 47 % | 0.27 (1) | 19.8 → 12.9 | +0.278 / +0.249 |
| ONQ V2 | 2020-23 | 3182 | -0.043 | 1709 | -0.006 (-0.12) | 1473 | -0.085 | 46 % | 1.27 (1) | 204.6 → 122.6 | -0.044 / -0.113 |
| NQ2 V1 | D | 365 | +0.417 | 101 | +0.417 (1.57) | 264 | +0.417 | 72 % | 0.00 | 20.2 → 20.2 | +0.403 / +0.397 |
| NQ2 V1 | C | 319 | +0.146 | 89 | +0.172 (0.66) | 230 | +0.136 | 72 % | 0.15 (1) | 21.7 → 13.6 | +0.156 / +0.119 |
| NQ2 V1 | 2020-23 | 968 | +0.362 | 257 | +0.165 (1.09) | 711 | +0.433 | 74 % | -1.80 (1) | 22.3 → 20.7 | +0.149 / +0.413 |
| NQ2 V2 | D | 365 | +0.417 | 23 | +0.286 (0.76) | 342 | +0.426 | 94 % | -0.32 | 20.2 → 8.1 | +0.276 / +0.407 |
| NQ2 V2 | C | 319 | +0.146 | 17 | -0.485 (-1.40) | 302 | +0.181 | 95 % | -1.74 (1) | 21.7 → 12.2 | -0.498 / +0.164 |
| NQ2 V2 | 2020-23 | 968 | +0.362 | 63 | -0.172 (-0.63) | 905 | +0.399 | 94 % | -2.45 (1) | 22.3 → 20.3 | -0.183 / +0.380 |
| EV V1 | D | 424 | +0.033 | 300 | +0.051 (0.62) | 124 | -0.009 | 29 % | 0.58 | 22.3 → 19.1 | +0.043 / -0.013 |
| EV V1 | C | 404 | -0.034 | 295 | -0.006 (-0.09) | 109 | -0.108 | 27 % | 0.98 (1) | 41.2 → 35.2 | -0.015 / -0.112 |
| EV V1 | 2020-23 | 1108 | -0.053 | 804 | -0.059 (-1.13) | 304 | -0.035 | 27 % | -0.39 (1) | 69.0 → 60.8 | -0.066 / -0.038 |
| EV V2 | D | 424 | +0.033 | 186 | -0.019 (-0.18) | 238 | +0.074 | 56 % | -0.81 | 22.3 → 14.2 | -0.029 / +0.069 |
| EV V2 | C | 404 | -0.034 | 198 | +0.071 (0.79) | 206 | -0.136 | 51 % | 1.87 (0.37) | 41.2 → 21.6 | +0.063 / -0.141 |
| EV V2 | 2020-23 | 1108 | -0.053 | 515 | +0.007 (0.11) | 593 | -0.105 | 54 % | 1.64 (0.56) | 69.0 → 32.3 | -0.000 / -0.109 |

- **ONQ**: kept is a little ahead of skipped on C and on 2020-2023 in both variants (+0.02 to +0.08R a trade), but the Welch t is
  0.15-1.27, and on D V2's kept trades lose (-0.010R) while the skipped ones made +0.072R. By side (V1): on C the skipped sells
  did better than the kept sells (+0.459 against +0.293); on 2020-2023 both sides did better kept. Nothing to act on.
- **NQ2** buys only, and about three quarters of its trades come after the day's highs are taken: it buys strength. On 2020-2023
  the skipped trades were the better ones (+0.433 against +0.165, t -1.80 for V1; -2.45 for V2). The check works against it.
- **EV** (the M15 CHoCH events): V1 is the descriptive study's AWAY group (537 of its 538 AWAY trades are V1 skips, no LIQ trade
  is), and as trades it does not repeat the hit-rate gap on 2020-2023 (kept -0.059, skipped -0.035). V2 comes closest (C t 1.87,
  2020-23 t 1.64, mostly from sells: on C kept sells +0.138 against skipped -0.186) but loses on D (kept -0.019 against +0.074).
- **Drawdown**: the kept lists' drawdowns are smaller mostly because they hold 30-95 % fewer trades. On ONQ 2020-2023 (205 →
  135R for V1) a random 30 % cut of a steadily losing list would give about 143R, so the check adds little beyond thinning, and
  the kept trades still lose there (-0.022R a trade).
- **Placebo** (the same checks on the OTHER side's levels): Welch t -1.40 to +0.99 on every list and period; no larger than the
  real checks, so the real checks carry no signal the placebo lacks.

## What it means
The owner's "never buy at the high after the high is taken" is a fair description of how a single M15 turn tends to stall on
the Nasdaq, but as a mechanical skip check it does not improve the Nasdaq systems we run: ONQ's kept and skipped trades are
about the same, and NQ2, which buys strength, does better on the trades the check would skip. No rule is changed (rule 3); the
owner's discretion over which trades to take is not judged here.
