# Nasdaq 100 CFD, part 2: replication on 2007-2023 and deeper behaviour (12 Dec 2026)
Plan: PREREGISTRATION2.md (written before the older data was fetched; sections marked post-hoc were added after seeing results). Code: run2.mjs. Figures: result2.json.
Data: OANDA NAS100 M30 candles 1 Oct 2007 - 30 Nov 2023 (4,029 full cash days) and the M5 data of part 1 (752 days, 1 Dec 2023 - 11 Dec 2026).

## Verdict
The three calendar leads of part 1 do NOT replicate. The day's volatility rhythm and the range forecast hold. A buy-the-dip reversal after big down
days looked real on the old data but fails the rule tested with a stop, costs and no look-ahead.

## R. Replication (2007-2023, difference against the other days, cash day bp; Holm over 3)
Thursday below: +1.9 bp (t +0.4). Monday above: +2.0 bp (t +0.4). First 3 trading days above: +1.8 bp (t +0.3). None replicated.
Thirds: Thu +4.0 / -5.5 / +7.2; Mon -8.8 / -0.1 / +14.5; first 3 days +3.6 / +1.0 / +0.8. Pooled with 2023-26: Thu -3.3 (t -0.8), Mon +5.2 (t 1.3), first 3 +6.0 (t 1.3).
Rolling 3-year windows over 2007-2023 (159): best of 7 calendar groups reached |t| >= 2.5 in 4 % and >= 3.0 in 1 % of windows (they overlap: about 5 independent windows).
Thursday by half hour: 2023-26 only the 09:30 slot stands out (-12 bp, t -2.5, Holm 0.16); 2007-23 nothing (all |t| < 1.7).

## Stable facts
- Half-hour volatility profile of the cash day, 2007-23 against 2023-26: correlation 0.95. Open slot 1.65x -> 1.78x the average slot; last slot 1.15x -> 0.98x (a calmer close now).
- Thursday is the widest day in both windows: range 163 bp against about 154 (2007-23, +9.4 bp, t 2.0) and 156 against about 141 (2023-26, +14.5 bp, t 1.7).
- Range forecast (log range; fitted 2007-23, scored on 2023-26): out-of-sample R^2 0.29 (yesterday alone 0.16; "same as yesterday" -0.11); typical error 33 %.
  Weights: yesterday 0.19, last-5-day mean 0.49, last-22-day mean 0.24; weekday against Monday: Tue +5 %, Wed +6 %, Thu +7 %, Fri +1 %.
  Inside the 3 years: event days (CPI, NFP, FOMC) add 18 % to the range but no forecasting gain (R^2 0.288 -> 0.284); overnight and London size add 0.01.

## B. Behaviour after other days (3 years; none confirmed)
After two down / two up days: -2.9 / -3.2 bp. After a large down day (n 43): +45 bp (p 0.17; first half +90, second -19). NFP day -41 bp (p 0.10), CPI day 0, FOMC day -18.
Monday after a down weekend gap +33 bp (p 0.016, Holm 0.21) but on 2007-23 -9 bp (opposite); weekend gap vs Monday: rank r -0.15 in 2023-26, +0.07 in 2007-23.

## T. The reversal after big down days
Post-hoc on 2007-23: after a prior cash day of at most -1.5 sd (whole-history sd) the next cash day was +31 bp (t 2.8, month-clustered 3.05, n 258, up 58 %);
-2 sd +54 bp (t 3.1); -1 to -1.5 sd +10 bp (t 1.0); quintiles of yesterday's return low to high: +12, +6, -3, +1, -8 bp. Positive in all three thirds and 13 of 17 years.
Pre-registered rule (trailing 250-day threshold, buy 09:30, exit 16:00, stop 1.5x the 20-day mean range, 4 bp cost): 2007-23 -0.5 bp a trade (n 262, t -0.04, month-clustered t -0.05,
stopped 10 %), beat 57 % of random placebos (95 % needed): FAIL. 2023-26: +25.5 bp (n 50, t 0.95). At 8 bp: -4.5 bp. Stops of 1.0x / 2.0x / none: -1.6 / +5.9 / +8.4 bp.
Fixed drops (post-hoc): prior day <= -150 bp: 2007-23 +15.0 bp net (n 335, t 1.5, month-clustered 1.9), 2023-26 +31.9 (n 50, t 1.2); without 2008, 2009 and 2020 +6.4 bp (t 0.6).
The +31 bp came from a threshold that used the whole history's volatility (hindsight); the reversal lives in crash periods and is not an edge by rule 4 (t < 2 after stop and costs).
