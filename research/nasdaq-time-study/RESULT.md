# Nasdaq 100 CFD: time and behaviour, 3 years (12 Dec 2026)

Data: OANDA NAS100_USD mid M5 candles, 1 Dec 2023 to 11 Dec 2026 (214,432 candles, 752 full cash days). New York time.
Plan fixed before any figure: PREREGISTRATION.md. Discovery half 1 Dec 2023 - 30 Jun 2025 (391 days), confirmation half
1 Jul 2025 - 11 Dec 2026 (361 days). Confirmed = significant in the first half at BH q < 0.10 and same sign with p < 0.05 in the second.
Code: run.mjs (re-run: node --use-env-proxy fetch3y.mjs; node run.mjs). Every figure: result.json, extra.json.

## Verdict
Time structure of VOLATILITY: strong and stable. Direction: nothing confirmed. Three calendar leads (Thursday, first 3 trading days, Monday)
are worth a test on older data but did not meet the confirmation bar.

## The day's rhythm (mean |return| of a 30-minute slot against the average slot; tick volume in brackets)
overnight 18:00-02:30: 0.5-0.7x (0.3-0.7x) | 03:00 London: 1.0x | 08:30 data: 1.4x | 09:30 open: 2.9x (3.8x) | 10:00: 2.3x | 10:30: 2.0x
| 11:30-14:30: 1.5x falling to 1.3x | 15:30 last half hour: 1.6x (2.0x) | 16:00: 1.1x | after 16:30: 0.6x.
Average cash-day range 141 bp (1.4 %). Drift in any slot: none (46 slots, every Holm p = 1.0).

## Volatility behaviour
- Clusters: autocorrelation of daily |return| 0.20, 0.24, 0.17, 0.13, 0.13 at lags 1-5 (t 5.4, 6.6, 4.7, 3.7, 3.7).
- Event days (cash-day range): CPI 158 bp (n 36), NFP 173 (n 34), FOMC 158 (n 25) against 141 on other days.
- Weekday range: Thu 156, Wed 148, Fri 144, Mon 137, Tue 136 bp (not tested).

## Direction: tested, not confirmed
Sequences (Spearman, n about 750): all 12 fail. Nearest: first 30 min vs 10:00-16:00 r +0.07 (p 0.06; second half 0.03);
09:30-11:30 vs 11:30-14:00 r +0.08 (p 0.04, Holm 0.43); 14:00-15:30 vs last 30 min r -0.08 (first half -0.13, second half 0.00).
Overnight vs cash day r -0.01; yesterday vs today r -0.00. Event reactions vs rest of day: CPI r +0.07, NFP -0.17, FOMC +0.02 (n 25-36).
Following the sign in the second half paid -11.6 to +2.4 bp a day before costs against a 4 bp cost.
5-minute autocorrelation: |r| <= 0.021 at lags 1-6 (lag 5: -0.021, detectable, worth far less than a basis point).

## Leads (against the average cash day, +1.4 bp, sd 108 bp)
| Group | n | difference | t | first half | second half | up days |
|---|---|---|---|---|---|---|
| Thursday | 149 | -31 bp | -3.0 | -36 (t -2.7) | -26 (t -1.6) | 46 % |
| First 3 trading days of a month | 111 | +28 bp | +2.8 | +26 (t 1.7) | +31 (t 2.2) | 67 % |
| Monday | 144 | +22 bp | +2.5 | +19 (t 1.4) | +26 (t 2.1) | 60 % |
Placebo: random day-groups of the same sizes give a best-of-seven |t| of 3.0 or more 1.4 % of the time. Not confirmed under the plan
(Holm over its 14 calendar tests: 0.18 Thursday, 0.09 first 3 days, 0.18 Monday). Next step: the same three rules on 2007-2023.

## Shape of the day
High / low of the cash day by half hour matches a random walk with the same volatility profile, except lows: 34.6 % made in the first
30 minutes (random walk 28.8 %) and 12.1 % in the last 30 (16.7 %); highs 29.3 % and 17.2 % (28.4 %, 17.1 %). Descriptive, not pre-tested.
Gaps (overnight, against the day's ATR): small gaps (14 bp) fill 87 % of days, medium (47 bp) 56 %, large (127 bp) 28 %; following or
fading the gap pays nothing (-2.6, +8.1, -6.7 bp, all |t| < 1.5).
