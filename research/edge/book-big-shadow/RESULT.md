# Result: the book's "Big Shadow" on D1 and H4, six markets (10 Dec 2026)

**Verdict: FAIL, 0 of 24: the Big Shadow does not pay after costs on gold, silver, USD/JPY, AUD/USD, US30 or SPX500, on daily or 4-hour candles (book's case, D1 plain with the swing target: OOS −0.078R a trade, n 74, t −0.97; best OOS row t +0.85, Holm p 1.00 everywhere).**

Pre-registered in `PREREGISTRATION.md` (committed and pushed alone, before `run.mjs` existed). Paper research only; nothing
live changed and nothing here is read by the council, the mirror, the live jobs or the pages.

**What was tested.** After Alex Nekritin, *Naked Forex*: an outside candle (higher high and lower low than the one before)
that closes in its outer quarter, whose rejected extreme lies beyond the range of the seven candles before it ("room to the
left"); in half the tests also the widest of the last ten, in half also within half an ATR(14) of an older confirmed swing
(the support / resistance zone). A stop order 0.02 ATR past the candle in the close's direction, live for the next candle
only; the stop 0.1 ATR past the other extreme; out at the nearest confirmed swing beyond the entry (the book's "nearest
zone"), or at a fixed 1R / 2R, or after 20 candles. Managed on H1 candles (stop first when stop and target share an H1
candle; on the fill's own H1 candle only the stop counts). OANDA mid H1 candles 2019-01 to 2026-12-09 through the site's
candle proxy; D1 = 22:00 to 22:00 UTC days, H4 on 22 / 02 / 06 / 10 / 14 / 18 UTC. **In sample** 2020-2023, **out of sample**
2024-01-01 to 2026-12-09. Net of one spread, the broker's commission, half a spread of slippage on each market fill, and the
demo broker's financing charges (credits counted as 0); table in the pre-registration. t on calendar-month sums of net R;
pooled = the six markets traded side by side; Holm over the 24 pooled configurations.

## The 24 pooled configurations (six markets)

| Configuration | IS n | IS net R | IS t | OOS n | OOS gross R | OOS net R | OOS t | OOS net 2x | Holm p | markets + |
|---|---|---|---|---|---|---|---|---|---|---|
| D1, widest of 10, at a zone, swing target | 24 | +0.075 | +1.03 | 21 | −0.015 | −0.043 | −0.41 | −0.071 | 1.00 | 3 of 6 |
| D1, widest of 10, at a zone, 1R | 24 | +0.691 | +3.03 | 19 | −0.099 | −0.167 | −0.68 | −0.234 | 1.00 | 2 of 6 |
| D1, widest of 10, at a zone, 2R | 24 | +0.816 | +2.16 | 19 | −0.091 | −0.170 | −0.67 | −0.248 | 1.00 | 3 of 6 |
| D1, widest of 10, swing target | 49 | +0.049 | +0.74 | 31 | −0.002 | −0.028 | −0.39 | −0.053 | 1.00 | 3 of 6 |
| D1, widest of 10, 1R | 46 | +0.374 | +2.57 | 27 | −0.068 | −0.121 | −0.86 | −0.175 | 1.00 | 3 of 6 |
| D1, widest of 10, 2R | 44 | +0.557 | +2.58 | 27 | −0.171 | −0.234 | −1.19 | −0.298 | 1.00 | 3 of 6 |
| D1, at a zone, swing target | 67 | −0.103 | −1.53 | 44 | −0.037 | −0.066 | −0.59 | −0.095 | 1.00 | 3 of 6 |
| D1, at a zone, 1R | 65 | +0.152 | +1.12 | 40 | −0.040 | −0.091 | −0.52 | −0.141 | 1.00 | 3 of 6 |
| D1, at a zone, 2R | 61 | +0.129 | +0.58 | 40 | +0.102 | +0.036 | +0.15 | −0.030 | 1.00 | 4 of 6 |
| D1, swing target | 114 | −0.037 | −0.46 | 74 | −0.051 | −0.078 | −0.97 | −0.105 | 1.00 | 2 of 6 |
| D1, 1R | 108 | +0.035 | +0.41 | 67 | +0.016 | −0.025 | −0.23 | −0.067 | 1.00 | 3 of 6 |
| D1, 2R | 100 | +0.083 | +0.48 | 64 | +0.055 | −0.003 | −0.02 | −0.061 | 1.00 | 3 of 6 |
| H4, widest of 10, at a zone, swing target | 147 | +0.009 | +0.16 | 89 | +0.028 | −0.010 | −0.19 | −0.049 | 1.00 | 2 of 6 |
| H4, widest of 10, at a zone, 1R | 144 | −0.003 | −0.04 | 89 | +0.141 | +0.094 | +0.85 | +0.046 | 1.00 | 4 of 6 |
| H4, widest of 10, at a zone, 2R | 141 | −0.057 | −0.64 | 87 | +0.092 | +0.034 | +0.22 | −0.024 | 1.00 | 4 of 6 |
| H4, widest of 10, swing target | 225 | −0.019 | −0.54 | 155 | −0.027 | −0.062 | −1.68 | −0.096 | 1.00 | 1 of 6 |
| H4, widest of 10, 1R | 218 | −0.029 | −0.55 | 154 | +0.081 | +0.036 | +0.42 | −0.010 | 1.00 | 3 of 6 |
| H4, widest of 10, 2R | 212 | −0.038 | −0.65 | 150 | +0.085 | +0.030 | +0.27 | −0.025 | 1.00 | 4 of 6 |
| H4, at a zone, swing target | 354 | +0.014 | +0.31 | 266 | −0.011 | −0.059 | −1.42 | −0.107 | 1.00 | 2 of 6 |
| H4, at a zone, 1R | 339 | −0.022 | −0.46 | 259 | +0.070 | +0.016 | +0.24 | −0.038 | 1.00 | 3 of 6 |
| H4, at a zone, 2R | 322 | −0.017 | −0.24 | 243 | +0.018 | −0.047 | −0.47 | −0.112 | 1.00 | 3 of 6 |
| H4, swing target | 564 | −0.014 | −0.47 | 459 | +0.022 | −0.029 | −0.86 | −0.080 | 1.00 | 1 of 6 |
| H4, 1R | 544 | −0.032 | −0.82 | 440 | +0.010 | −0.047 | −1.11 | −0.103 | 1.00 | 2 of 6 |
| H4, 2R | 510 | −0.024 | −0.45 | 423 | −0.014 | −0.079 | −1.33 | −0.144 | 1.00 | 2 of 6 |

"markets +" = markets with a positive OOS mean net R (the bar needs 4 of 6). No row clears even the first two bars together
(positive OOS net AND month t ≥ 2): the best OOS row, H4 widest-of-ten at a zone with a 1R target, is +0.094R a trade with
t +0.85 on 89 trades, after −0.003R in sample. The D1 rows that looked strong in sample (widest of ten, 1R / 2R: +0.37 to
+0.82R a trade, t 2.2 to 3.0 on 24 to 46 trades) turn negative out of sample (−0.12 to −0.23R): a small-sample in-sample
fluke, the usual sign of a rule fitted to its own years.

## What it shows

- **No edge on daily candles, the book's case.** The plain D1 Big Shadow made +0.016R before costs with a 1R target and
  +0.055R with 2R out of sample; costs and financing take it to about zero (−0.025R, −0.003R; t −0.23, −0.02). The widest-of-ten
  and zone filters make things worse out of sample, not better.
- **The book's "nearest zone" target is a bad exit read mechanically.** The nearest confirmed swing beyond the entry sits a
  median 0.1-0.4R away (D1 0.11-0.35R, H4 0.13-0.38R OOS): the trade wins often (61-77 %) but small, and the losses are full
  1R. Every swing-target row is negative out of sample (−0.01 to −0.08R).
- **H4 is no better.** The plain H4 rows lose 0.03-0.08R a trade out of sample on 423-459 trades (t −0.86 to −1.33); in
  sample they lost too.
- **Per market**: nothing stands out that survives both windows. US30 and SPX500 are positive in several D1 rows out of
  sample on 5-20 trades each (best: SPX500 D1 swing target +0.262R, n 11, t 2.39; US30 D1 widest-of-ten swing target
  +0.171R, n 9, t 2.16) but they were tested as part of 144 per-market rows, with n far below 30; silver is negative in almost
  every row.
- **Replication (reported only, not in the verdict).** The owner's own finding of no edge on EUR/USD, GBP/USD and the Nasdaq
  holds here too: on the plain D1 rows EUR/USD is +0.20 to +0.29R on 8-9 trades (t ≤ 0.96), GBP/USD −0.27 to +0.20R, NAS100
  −0.07 to −0.22R; on H4 all three are within ±0.08R a trade, |t| ≤ 1.1.

## Per market, out of sample (n / mean net R a trade / month t)

The last three columns are the replication markets (reported only, never in the verdict).

| Configuration | Gold | Silver | USD/JPY | AUD/USD | US30 | SPX500 | EUR/USD | GBP/USD | NAS100 |
|---|---|---|---|---|---|---|---|---|---|
| D1, widest of 10, at a zone, swing target | 1 / +0.878 / +1.00 | 3 / −0.660 / −1.44 | 5 / −0.038 / −0.19 | 2 / −0.367 / −0.68 | 5 / +0.163 / +1.39 | 5 / +0.061 / +1.42 | 2 / −0.064 / −0.09 | 2 / +0.169 / +1.27 | 2 / −0.470 / −0.93 |
| D1, widest of 10, at a zone, 1R | 1 / +0.991 / +1.00 | 3 / −0.334 / −0.58 | 5 / +0.019 / +0.05 | 2 / −0.026 / −0.04 | 4 / −0.215 / −0.46 | 4 / −0.584 / −1.12 | 2 / −1.034 / −1.43 | 2 / −0.015 / −0.02 | 2 / −0.804 / −1.39 |
| D1, widest of 10, at a zone, 2R | 1 / +0.188 / +1.00 | 3 / −0.402 / −0.75 | 5 / +0.041 / +0.09 | 2 / −0.509 / −0.99 | 4 / +0.007 / +0.01 | 4 / −0.355 / −0.54 | 2 / −1.034 / −1.43 | 2 / +0.016 / +0.02 | 2 / −0.804 / −1.39 |
| D1, widest of 10, swing target | 1 / +0.087 / +1.00 | 5 / −0.338 / −1.19 | 5 / −0.038 / −0.19 | 5 / −0.259 / −0.82 | 9 / +0.171 / +2.16 | 6 / +0.114 / +1.60 | 3 / +0.012 / +0.02 | 2 / +0.169 / +1.27 | 7 / +0.039 / +0.21 |
| D1, widest of 10, 1R | 1 / +0.010 / +1.00 | 5 / −0.621 / −1.39 | 5 / +0.019 / +0.05 | 5 / −0.025 / −0.06 | 6 / +0.199 / +0.54 | 5 / −0.269 / −0.57 | 3 / −0.360 / −0.61 | 2 / −0.015 / −0.02 | 7 / −0.097 / −0.33 |
| D1, widest of 10, 2R | 1 / +0.010 / +1.00 | 5 / −0.662 / −1.55 | 5 / +0.041 / +0.09 | 5 / −0.620 / −1.77 | 6 / +0.382 / +0.75 | 5 / −0.486 / −0.86 | 3 / −0.135 / −0.18 | 2 / +0.016 / +0.02 | 7 / −0.108 / −0.26 |
| D1, at a zone, swing target | 4 / +0.324 / +0.73 | 6 / −0.680 / −2.06 | 10 / −0.117 / −0.58 | 6 / −0.391 / −1.28 | 11 / +0.262 / +1.46 | 7 / +0.072 / +1.76 | 7 / +0.204 / +0.76 | 12 / −0.333 / −1.71 | 4 / −0.738 / −1.33 |
| D1, at a zone, 1R | 4 / +0.478 / +0.97 | 6 / −0.368 / −0.89 | 9 / +0.211 / +0.69 | 6 / −0.711 / −1.72 | 10 / +0.039 / +0.11 | 5 / −0.269 / −0.58 | 6 / −0.042 / −0.10 | 11 / −0.122 / −0.43 | 4 / −0.905 / −1.59 |
| D1, at a zone, 2R | 4 / +0.393 / +0.60 | 6 / −0.240 / −0.49 | 9 / +0.201 / +0.46 | 6 / −0.873 / −2.37 | 10 / +0.416 / +0.78 | 5 / +0.114 / +0.17 | 6 / −0.211 / −0.42 | 11 / +0.042 / +0.12 | 4 / −0.905 / −1.59 |
| D1, swing target | 9 / −0.076 / −0.25 | 9 / −0.536 / −2.18 | 12 / −0.130 / −0.49 | 13 / −0.206 / −0.72 | 20 / +0.056 / +0.44 | 11 / +0.262 / +2.39 | 9 / +0.201 / +0.96 | 13 / −0.274 / −1.49 | 13 / −0.124 / −0.59 |
| D1, 1R | 9 / −0.014 / −0.05 | 9 / −0.595 / −1.80 | 13 / +0.139 / +0.65 | 11 / −0.218 / −0.83 | 16 / +0.151 / +0.64 | 9 / +0.219 / +0.64 | 8 / +0.206 / +0.59 | 12 / −0.030 / −0.11 | 13 / −0.217 / −0.80 |
| D1, 2R | 9 / +0.128 / +0.30 | 9 / −0.509 / −1.35 | 11 / −0.145 / −0.49 | 11 / −0.411 / −1.43 | 15 / +0.427 / +1.04 | 9 / +0.328 / +0.68 | 8 / +0.285 / +0.58 | 12 / +0.204 / +0.57 | 13 / −0.073 / −0.20 |
| H4, widest of 10, at a zone, swing target | 15 / +0.105 / +0.57 | 14 / −0.213 / −1.14 | 13 / +0.180 / +0.98 | 15 / −0.014 / −0.12 | 18 / −0.061 / −0.44 | 14 / −0.040 / −0.35 | 20 / −0.017 / −0.16 | 27 / +0.095 / +2.55 | 25 / −0.248 / −2.05 |
| H4, widest of 10, at a zone, 1R | 15 / +0.346 / +1.35 | 14 / −0.013 / −0.05 | 13 / +0.271 / +1.04 | 15 / +0.105 / +0.45 | 18 / +0.036 / +0.17 | 14 / −0.172 / −0.69 | 20 / +0.097 / +0.45 | 27 / +0.190 / +1.14 | 25 / −0.106 / −0.56 |
| H4, widest of 10, at a zone, 2R | 15 / +0.022 / +0.08 | 14 / +0.051 / +0.13 | 13 / +0.232 / +0.71 | 14 / −0.031 / −0.07 | 17 / +0.104 / +0.34 | 14 / −0.173 / −0.47 | 20 / −0.056 / −0.26 | 26 / +0.041 / +0.22 | 25 / +0.025 / +0.10 |
| H4, widest of 10, swing target | 26 / −0.059 / −0.39 | 18 / −0.210 / −1.35 | 24 / −0.017 / −0.10 | 25 / +0.075 / +0.98 | 31 / −0.110 / −1.00 | 31 / −0.073 / −0.89 | 28 / −0.147 / −1.71 | 34 / +0.080 / +1.68 | 33 / −0.225 / −2.04 |
| H4, widest of 10, 1R | 26 / +0.129 / +0.65 | 18 / −0.133 / −0.65 | 23 / +0.058 / +0.31 | 25 / +0.264 / +1.46 | 31 / −0.089 / −0.55 | 31 / −0.020 / −0.12 | 28 / −0.019 / −0.11 | 34 / +0.231 / +1.66 | 33 / −0.183 / −1.10 |
| H4, widest of 10, 2R | 25 / +0.020 / +0.08 | 18 / −0.083 / −0.25 | 23 / +0.056 / +0.24 | 23 / +0.207 / +0.72 | 30 / +0.018 / +0.08 | 31 / −0.035 / −0.16 | 27 / −0.158 / −0.87 | 33 / +0.060 / +0.35 | 33 / −0.069 / −0.33 |
| H4, at a zone, swing target | 46 / +0.074 / +0.81 | 37 / −0.252 / −1.76 | 43 / +0.120 / +0.98 | 43 / −0.056 / −0.66 | 51 / −0.109 / −1.03 | 46 / −0.149 / −1.37 | 46 / −0.038 / −0.43 | 61 / +0.019 / +0.25 | 57 / −0.144 / −1.46 |
| H4, at a zone, 1R | 44 / +0.087 / +0.67 | 36 / −0.117 / −0.65 | 43 / +0.123 / +0.76 | 42 / +0.161 / +1.14 | 48 / −0.084 / −0.58 | 46 / −0.075 / −0.57 | 44 / +0.009 / +0.07 | 54 / +0.079 / +0.69 | 58 / −0.042 / −0.36 |
| H4, at a zone, 2R | 42 / −0.240 / −1.26 | 36 / +0.017 / +0.06 | 38 / +0.063 / +0.29 | 38 / +0.085 / +0.36 | 47 / −0.046 / −0.20 | 42 / −0.130 / −0.63 | 44 / −0.064 / −0.30 | 52 / +0.104 / +0.60 | 54 / +0.020 / +0.13 |
| H4, swing target | 68 / −0.025 / −0.27 | 66 / −0.199 / −1.73 | 66 / −0.057 / −0.51 | 75 / −0.019 / −0.24 | 95 / +0.136 / +1.02 | 89 / −0.069 / −0.74 | 73 / −0.076 / −1.08 | 90 / −0.017 / −0.24 | 83 / −0.031 / −0.27 |
| H4, 1R | 65 / −0.033 / −0.31 | 63 / −0.191 / −1.40 | 65 / +0.021 / +0.18 | 72 / +0.051 / +0.45 | 87 / −0.012 / −0.14 | 88 / −0.117 / −1.21 | 69 / +0.050 / +0.53 | 82 / +0.063 / +0.55 | 83 / −0.034 / −0.30 |
| H4, 2R | 62 / −0.211 / −1.37 | 63 / −0.174 / −0.91 | 60 / −0.044 / −0.24 | 67 / +0.087 / +0.45 | 86 / +0.039 / +0.25 | 85 / −0.187 / −1.44 | 67 / −0.014 / −0.09 | 79 / −0.044 / −0.32 | 78 / −0.075 / −0.54 |

## Per market, in sample (n / mean net R a trade / month t)

The last three columns are the replication markets (reported only, never in the verdict).

| Configuration | Gold | Silver | USD/JPY | AUD/USD | US30 | SPX500 | EUR/USD | GBP/USD | NAS100 |
|---|---|---|---|---|---|---|---|---|---|
| D1, widest of 10, at a zone, swing target | 4 / +0.108 / +0.32 | 2 / +0.204 / +1.42 | 6 / +0.135 / +1.56 | 3 / −0.265 / −0.76 | 5 / +0.110 / +1.95 | 4 / +0.100 / +1.46 | 2 / +0.205 / +1.16 | 2 / −0.469 / −0.92 | 2 / −0.455 / −0.90 |
| D1, widest of 10, at a zone, 1R | 4 / +0.458 / +0.95 | 2 / +0.912 / +1.43 | 6 / +0.543 / +1.47 | 3 / +0.312 / +0.54 | 5 / +0.968 / +2.33 | 4 / +0.971 / +2.07 | 2 / −0.019 / −0.03 | 2 / −0.012 / −0.02 | 2 / −0.005 / −0.01 |
| D1, widest of 10, at a zone, 2R | 4 / +0.969 / +1.27 | 2 / −0.345 / −0.53 | 6 / +0.705 / +1.45 | 3 / −0.037 / −0.04 | 5 / +1.368 / +1.98 | 4 / +1.360 / +1.79 | 2 / +0.481 / +0.43 | 2 / −0.602 / −1.17 | 2 / −0.263 / −0.47 |
| D1, widest of 10, swing target | 9 / +0.152 / +0.94 | 4 / −0.143 / −0.52 | 9 / +0.128 / +1.20 | 7 / −0.279 / −0.98 | 11 / +0.017 / +0.17 | 9 / +0.249 / +2.16 | 3 / +0.564 / +1.28 | 6 / −0.153 / −0.57 | 7 / +0.004 / +0.01 |
| D1, widest of 10, 1R | 9 / +0.500 / +1.63 | 4 / +0.438 / +0.91 | 8 / +0.202 / +0.64 | 7 / −0.168 / −0.44 | 9 / +0.460 / +1.49 | 9 / +0.709 / +2.75 | 3 / +0.318 / +0.54 | 6 / +0.313 / +0.77 | 8 / −0.052 / −0.15 |
| D1, widest of 10, 2R | 8 / +0.690 / +1.58 | 4 / −0.215 / −1.04 | 8 / +0.363 / +0.87 | 7 / −0.215 / −0.43 | 9 / +0.798 / +1.68 | 8 / +1.411 / +2.72 | 3 / +0.792 / +0.90 | 6 / −0.090 / −0.49 | 7 / +0.143 / +0.35 |
| D1, at a zone, swing target | 12 / −0.117 / −0.64 | 8 / −0.286 / −1.21 | 11 / +0.167 / +2.34 | 9 / −0.335 / −1.42 | 13 / −0.169 / −1.09 | 14 / +0.009 / +0.06 | 8 / −0.091 / −0.31 | 9 / −0.341 / −1.43 | 12 / −0.416 / −1.57 |
| D1, at a zone, 1R | 12 / +0.273 / +0.96 | 8 / −0.031 / +0.14 | 11 / −0.030 / −0.10 | 9 / −0.140 / −0.41 | 12 / +0.311 / +0.95 | 13 / +0.364 / +1.34 | 8 / −0.535 / −1.50 | 9 / −0.149 / −0.44 | 12 / −0.351 / −1.12 |
| D1, at a zone, 2R | 12 / +0.573 / +1.37 | 7 / +0.051 / +0.27 | 10 / +0.272 / +0.70 | 9 / −0.367 / −0.84 | 10 / +0.251 / +0.53 | 13 / −0.101 / −0.26 | 8 / −0.661 / −1.58 | 9 / +0.050 / +0.11 | 12 / −0.653 / −1.98 |
| D1, swing target | 21 / +0.133 / +0.84 | 13 / −0.074 / −0.35 | 17 / +0.178 / +1.34 | 18 / −0.256 / −1.24 | 20 / −0.067 / −0.53 | 25 / −0.125 / −0.86 | 12 / +0.002 / +0.01 | 15 / −0.015 / −0.06 | 21 / −0.161 / −0.73 |
| D1, 1R | 21 / +0.270 / +1.30 | 12 / +0.132 / +0.72 | 16 / −0.074 / −0.31 | 18 / −0.300 / −1.16 | 17 / +0.119 / +0.46 | 24 / +0.045 / +0.22 | 14 / −0.178 / −0.65 | 15 / +0.035 / +0.13 | 22 / −0.304 / −1.32 |
| D1, 2R | 20 / +0.501 / +1.69 | 10 / +0.381 / +0.69 | 14 / +0.005 / +0.01 | 17 / −0.284 / −0.83 | 16 / +0.052 / +0.15 | 23 / −0.072 / −0.25 | 12 / −0.339 / −0.93 | 15 / +0.138 / +0.24 | 20 / −0.468 / −1.85 |
| H4, widest of 10, at a zone, swing target | 20 / +0.090 / +1.28 | 28 / −0.097 / −0.81 | 25 / +0.013 / +0.13 | 27 / +0.029 / +0.31 | 27 / −0.046 / −0.45 | 20 / +0.118 / +0.99 | 29 / −0.007 / −0.07 | 33 / −0.016 / −0.25 | 23 / +0.172 / +1.36 |
| H4, widest of 10, at a zone, 1R | 20 / +0.169 / +0.81 | 27 / −0.136 / −0.72 | 23 / −0.090 / −0.50 | 27 / +0.021 / +0.13 | 27 / −0.104 / −0.68 | 20 / +0.208 / +0.91 | 27 / −0.215 / −1.28 | 32 / −0.006 / −0.04 | 23 / −0.257 / −1.27 |
| H4, widest of 10, at a zone, 2R | 19 / −0.115 / −0.53 | 26 / −0.107 / −0.45 | 23 / −0.028 / −0.13 | 27 / −0.119 / −0.63 | 26 / −0.135 / −0.72 | 20 / +0.216 / +0.65 | 25 / −0.140 / −0.58 | 32 / −0.110 / −0.67 | 23 / −0.200 / −0.73 |
| H4, widest of 10, swing target | 38 / +0.081 / +0.97 | 45 / −0.120 / −1.20 | 35 / −0.034 / −0.63 | 34 / −0.032 / −0.37 | 41 / 0.000 / −0.01 | 32 / +0.011 / +0.11 | 45 / −0.073 / −0.80 | 49 / −0.054 / −0.72 | 39 / +0.210 / +2.48 |
| H4, widest of 10, 1R | 36 / −0.006 / −0.04 | 44 / −0.081 / −0.56 | 33 / −0.163 / −1.28 | 34 / −0.057 / −0.41 | 39 / +0.104 / +0.82 | 32 / +0.023 / +0.14 | 43 / −0.273 / −1.98 | 48 / −0.068 / −0.46 | 39 / −0.069 / −0.46 |
| H4, widest of 10, 2R | 33 / −0.094 / −0.46 | 42 / +0.025 / +0.13 | 33 / −0.041 / −0.48 | 34 / −0.213 / −1.41 | 38 / +0.065 / +0.45 | 32 / +0.003 / +0.01 | 40 / −0.333 / −1.75 | 47 / −0.168 / −1.05 | 39 / −0.030 / −0.17 |
| H4, at a zone, swing target | 61 / +0.014 / +0.17 | 61 / −0.025 / −0.24 | 54 / −0.043 / −0.53 | 61 / +0.005 / +0.06 | 73 / +0.072 / +0.85 | 44 / +0.052 / +0.48 | 60 / −0.119 / −1.42 | 67 / +0.036 / +0.49 | 62 / +0.186 / +2.33 |
| H4, at a zone, 1R | 59 / +0.044 / +0.38 | 58 / −0.126 / −1.11 | 50 / −0.181 / −1.24 | 59 / +0.044 / +0.34 | 71 / −0.035 / −0.36 | 42 / +0.147 / +0.93 | 57 / −0.256 / −1.92 | 65 / −0.094 / −0.71 | 59 / +0.027 / +0.22 |
| H4, at a zone, 2R | 56 / −0.010 / −0.06 | 54 / −0.070 / −0.48 | 49 / −0.081 / −0.40 | 55 / −0.044 / −0.28 | 68 / −0.098 / −0.73 | 40 / +0.303 / +1.28 | 55 / −0.091 / −0.45 | 60 / −0.237 / −1.87 | 58 / +0.255 / +1.30 |
| H4, swing target | 106 / −0.010 / −0.15 | 101 / −0.115 / −1.34 | 84 / −0.041 / −0.57 | 89 / +0.012 / +0.16 | 105 / +0.070 / +0.98 | 79 / −0.003 / −0.03 | 104 / −0.142 / −1.69 | 103 / +0.101 / +0.93 | 103 / +0.083 / +1.16 |
| H4, 1R | 103 / −0.109 / −1.05 | 98 / −0.113 / −1.30 | 79 / −0.188 / −1.62 | 86 / +0.104 / +1.19 | 101 / +0.057 / +0.61 | 77 / +0.062 / +0.57 | 100 / −0.184 / −1.82 | 103 / −0.018 / −0.15 | 100 / −0.036 / −0.40 |
| H4, 2R | 95 / −0.084 / −0.63 | 91 / +0.015 / +0.12 | 78 / −0.042 / −0.37 | 80 / −0.014 / −0.11 | 93 / −0.020 / −0.16 | 73 / +0.009 / +0.06 | 95 / −0.141 / −0.96 | 94 / −0.068 / −0.50 | 96 / +0.048 / +0.36 |

## Caveats

- One mechanical reading of a discretionary pattern: "room to the left" read on the rejected extreme only, the zone as an
  older 2-a-side swing within half an ATR, the target as the nearest 2-a-side swing. Other readings were not tested.
- Candles are OANDA mid prices; the spread is charged as a fixed figure per market (the demo broker's measured medians
  rounded up), not hour by hour. D1 stops are 1.3-4.8 ATR wide, so costs are small on daily trades (0.03-0.08R a trade, most of it
  financing; 0.04-0.06R on H4); the result is close to a null before costs, not a cost story.
- D1 samples are small (n 19-74 pooled OOS), so a real but small edge could hide in them; nothing in the in-sample /
  out-of-sample pair points to one.

Files: `run.mjs` (fetch + study; the candle cache is kept out of git), `result.json` (every row, both windows, the costs),
`tests/book-big-shadow.test.mjs` (the rule on hand-made candles, no look-ahead, this page against `result.json`).
