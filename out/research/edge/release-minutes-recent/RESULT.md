# Release minutes, 2024 onwards: break or fade the first range after US CPI, payrolls and FOMC (result, 5 Dec 2026)

**Verdict: FAIL: 0 of 8 judged rules meet the bar. The best on the judged window, the Nasdaq 100 fade of a break of the release's first 5-minute range (2R target), made +0.504R a trade net (n 37, month t 2.54, Holm p 0.088) but was flat on the window it was chosen on (+0.020R, n 37); breaking the range lost on the Nasdaq (-0.361R, n 43, month t -3.12), and no gold rule held.**

Pre-registration: `PREREGISTRATION.md` (commit 883df9f85f, before any trade was computed). Code: `study.mjs`; numbers:
`result.json`. OANDA mid 5-minute candles, NAS100 to 23 Nov 2026, gold to 4 Dec 2026. Releases from the list of
`vb-news-days` (CPI and payrolls 08:30 New York, FOMC 14:00): 48 on D, 43 (Nasdaq) / 44 (gold) on C, 127 on 2020-2023.
Costs: NAS100 2.7e-5 x price a round trip, gold $0.30; every trade is out by 16:00 New York, so no financing night is paid.
R is a trade's net result over its own risk (the stop distance).

## The rules (summary; the full text is the pre-registration)

Range = high and low of the first N minutes from the release (N = 5 or 15). **Break**: the first M5 close beyond it within two
hours, stop at the range's other side. **Fade**: after such a break, the first M5 close back inside, the opposite side, stop beyond
the break's extreme. Exit at 1R, 2R or the 16:00 New York close (14:00 before a same-day FOMC statement). One exit a cell chosen
on D (2024-01 to 2025-06), judged on C (2025-07 to now). Control: the same rules at 08:30 and 14:00 New York on days with no
CPI, payrolls or FOMC.

## The eight judged rules (C = 2025-07 to now; net R a trade after costs)

| Rule (exit chosen on D) | D n · net · month t | **C n · net (2x cost) · month t** | C buys / sells | C minus same-clock control | Flipped twin D / C | Holm p |
|---|---|---|---|---|---|---|
| NAS100 N5 break (2R) | 45 · -0.003 · -0.01 | 43 · **-0.361** (-0.367) · -3.12 | 26 -0.640 / 17 +0.066 | -0.309 (t -2.75) | +0.059 / +0.557 | 1 |
| NAS100 N5 fade (2R) | 37 · +0.020 · 0.08 | 37 · **+0.504** (+0.493) · 2.54 | 13 +0.374 / 24 +0.575 | +0.499 (t 2.65) | +0.093 / -0.396 | 0.088 |
| NAS100 N15 break (2R) | 42 · -0.016 · -0.07 | 43 · **-0.309** (-0.314) · -3.12 | 25 -0.565 / 18 +0.047 | -0.203 (t -1.89) | +0.155 / +0.517 | 1 |
| NAS100 N15 fade (session) | 30 · +0.343 · 0.56 | 36 · **+0.036** (+0.022) · 0.14 | 14 -0.095 / 22 +0.119 | -0.535 (t -1.35) | +0.568 / +0.090 | 1 |
| Gold N5 break (session) | 46 · +0.055 · 0.35 | 39 · **+0.084** (+0.073) · 0.36 | 23 -0.318 / 16 +0.663 | +0.035 (t -0.22) | +0.149 / -0.185 | 1 |
| Gold N5 fade (session) | 31 · +0.534 · 1.52 | 29 · **-0.556** (-0.588) · -2.20 | 12 -0.837 / 17 -0.357 | -0.776 (t -2.62) | +0.350 / +0.635 | 1 |
| Gold N15 break (session) | 44 · +0.131 · 0.96 | 36 · **-0.089** (-0.099) · -0.46 | 20 -0.398 / 16 +0.297 | -0.121 (t -1.00) | -0.220 / -0.099 | 1 |
| Gold N15 fade (2R) | 28 · +0.231 · 0.97 | 26 · **+0.092** (+0.059) · 0.33 | 12 -0.032 / 14 +0.198 | +0.163 (t 0.15) | -0.033 / -0.073 | 1 |

The bar (all on C): n >= 30, net > 0 at 1x and 2x cost, Holm p < 0.05 over the eight, above the same-clock control, and net > 0
on D. The Nasdaq N5 fade misses on Holm (0.088) alone; it is the only rule with a positive C at both costs and above its control.

## What the numbers say

- **The Nasdaq does not follow a release-range break; it tends to come back.** A break of the first 5- or 15-minute range lost
  on C at every exit (-0.31R to -0.44R at 1R / 2R, month t about -3 to -4.4) and on 2020-2023 too (-0.11R to -0.29R, n 110-114);
  the same break on days with no release is about flat (-0.10R to +0.25R). The fade of that break, its opposite, earned on C
  (+0.34R / +0.50R / +0.29R at 1R / 2R / session) and on 2020-2023 (+0.25R at 1R, month t 2.04, n 90; +0.19R at 2R), but on D,
  the window it was chosen on, it was about zero (-0.06R / +0.02R / -0.32R). Two windows out of three is a lead, not an edge:
  it is not proved on the judged window's bar, and on D it would not have been picked out.
- **Gold has nothing.** Every gold cell is within noise on C (best +0.092R, month t 0.33). The gold N5 fade chosen on D
  (+0.534R, but 5 FOMC trades carried it: +2.99R each on average) lost on C (-0.556R) and on 2020-2023 (-0.050R).
- The spread allowance does not decide anything: twice the cost moves the Nasdaq rules by about 0.01R and gold by about
  0.02-0.07R (gold's ranges are narrow against $0.30).
- By release type, the Nasdaq N5 fade 2R on C: CPI +0.231R (n 14), payrolls +0.601R (n 14), FOMC +0.778R (n 9); on D payrolls
  lost (-0.243R, n 16). No type is steady across D and C.

## Reported, not judged

- **Gold on M1 candles** (same rules, range and signals on 1-minute candles, exit from the M5 choice): N5 break (session) D +0.113R
  (n 47) / C +0.021R (n 40); N5 fade (session) D +0.511R / C -0.516R / 2020-2023 -0.392R (month t -3.22); N15 break D +0.166R /
  C -0.061R; N15 fade (2R) D -0.120R / C +0.024R. The finer clock changes nothing.
- Every cell and exit for 2020-2023, D and C, by type, buys and sells, the control and the matched difference: `result.json`
  `cells`. Median entry delay after the release: 15 to 75 minutes.

## What it means for the owner

Trading the first minutes after CPI, payrolls or the FOMC on a break of the first range is not an edge on either market since
2024; on the Nasdaq it has been a losing habit (about -0.3R a trade on 2025-07 to now and on 2020-2023). The opposite, fading a
failed break back inside the first 5-minute range, has the right sign in two of three windows on the Nasdaq only, and missed the
pre-registered bar. If the owner wants it followed, it would be a forward paper record of that one rule (NAS100, N = 5, 2R), judged
on releases after today; nothing live changes.

## Limits

Mid candles (the release spread is only allowed for by the 2x cost; the earliest entry is T+10 min); stops and targets on 5-minute
highs and lows, stop first; about 40-48 releases a window; control days still hold other 08:30 releases (claims, retail sales, PCE).
