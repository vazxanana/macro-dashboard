# Nasdaq 100 CFD: time and behaviour, 3 years (written 12 Dec 2026, before any figure was computed)

Data: OANDA mid M5 candles of NAS100_USD through the site's candle service, 1 Dec 2023 to 11 Dec 2026 (complete candles only).
Times are New York (DST handled). Discovery half: 1 Dec 2023 - 30 Jun 2025. Confirmation half: 1 Jul 2025 - 11 Dec 2026.
A finding is CONFIRMED only if (a) significant in the discovery half at Benjamini-Hochberg q < 0.10 over its family, and
(b) the same sign with two-sided p < 0.05 in the confirmation half. Full-sample Holm-adjusted p is reported beside it.
Returns are log returns in basis points. Blocks need >= 90 % of their candles. A full cash day has >= 76 of 78 candles in 09:30-16:00.
Cost to compare any effect against: 0.04 % (4 bp) a round trip.

Families (each test fixed here):
F1 Drift by 30-minute slot of the New York day: 46 slots, mean return vs 0.
F2 Volatility by slot (descriptive: mean |return| and tick volume against the day's average); no test.
F3 Calendar: RTH return and overnight return (16:00 -> 09:30) by weekday (10 tests); first 3 and last 3 trading days of the month,
   RTH and overnight (4 tests).
F4 Sequences (Spearman rank correlation, one pair per test, n = full days):
  S1 Asia 18:00-03:00 vs London 03:00-09:30      S2 London vs first RTH 30 min (09:30-10:00)
  S3 overnight (prev 16:00 -> 09:30) vs RTH       S4 first RTH 30 min vs rest (10:00-16:00)
  S5 first 30 min vs last 30 min (15:30-16:00)    S6 first 60 min vs last 60 min
  S7 09:30-11:30 vs 11:30-14:00                   S8 14:00-15:30 vs 15:30-16:00
  S9 prev RTH vs overnight                        S10 prev RTH vs RTH
  S11 prev RTH vs first RTH 30 min                S12 London vs 10:00-16:00
F5 Events (CPI, NFP, FOMC from council/events.mjs): per event type, the release-window reaction against the rest of the cash day
   (CPI, NFP: 08:30-09:30 vs 09:30-16:00; FOMC: 14:00-14:30 vs 14:30-16:00) (3 Spearman tests); and the RTH range on event days
   against other days (descriptive).
F6 Volatility behaviour (descriptive, with t): autocorrelation of daily |RTH return| at lags 1-5; weekday mean range.
F7 Intraday shape (descriptive): when the cash day's high and low are made, against a random walk with the same hour-by-hour
   volatility; gap fill rate by gap size; 5-minute autocorrelation at lags 1-6.
