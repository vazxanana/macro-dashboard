# A regime gate for the Obsidian gold book and Nasdaq book O — FAIL

Pre-registered (PREREGISTRATION.md, committed alone first, 83ef81ca83). The question: is there a daily regime, known at the signal,
in which the Obsidian gold rules (g1-g3) and the live Obsidian Nasdaq rules (book O: f1, L8, L9, M1 with the live filters) should
stand aside? Both books were chosen on 2025-2026 and lost before, so each gate's "trade" half was **chosen on S = 2020-2022** and
**judged on J = 2023-2024** (both before the rules were chosen); **I = 2025 onwards** (and its part C = 2025-07 onwards) is in-sample
context only. Cleaned OANDA mid M5, gold $0.30 a round trip plus a buy's financing, NAS100 2.7e-5 of the price plus 0.62 a night for
a buy; twice the cost in result.json. `node --max-old-space-size=6000 gate.mjs <edge-data dir> <extra gold file>`.

**Verdict: FAIL: no gate holds for either book. Of 16 gates (8 a book) none reaches Welch t >= 2 on 2023-2024 (best: the Nasdaq
book's own trailing-60-trade switch, t 1.46, Holm p 0.58, time-shift placebo p 0.11); for gold the best is t 0.85, and three of
the eight gold gates chosen on 2020-2022 point the wrong way on 2023-2024.**

Checks: the gold list equals the gold-systems-drawdown study's trade for trade on fills 2021-02 to 2023-12 (2,868 trades, largest
net R difference 9e-16); book O on 2020-2023 equals the nas100-systems-drawdown study (n 3,182, -135.54R).

## The two books as they are

| Book | Period | n | Net R a trade | Total R | Month t | Max DD (R) | Buys (n, R a trade) | Sells (n, R a trade) | 2x cost |
|---|---|---:|---:|---:|---:|---:|---|---|---:|
| Gold g1-g3 | S 2020-22 | 2946 | -0.056 | -166.2 | -2.51 | 200.1 | 1495, -0.028 | 1451, -0.086 | -0.120 |
| | J 2023-24 | 1930 | -0.013 | -25.5 | -0.41 | 86.5 | 992, +0.038 | 938, -0.067 | -0.075 |
| | I 2025- | 2042 | +0.156 | +319.2 | 6.69 | 18.5 | 1027, +0.206 | 1015, +0.107 | +0.133 |
| Nasdaq book O | S 2020-22 | 2434 | -0.045 | -110.4 | -1.25 | 174.5 | 1462, +0.020 | 972, -0.144 | -0.075 |
| | J 2023-24 | 1554 | -0.063 | -98.0 | -1.16 | 154.2 | 951, -0.055 | 603, -0.076 | -0.109 |
| | I 2025- | 1501 | +0.286 | +428.7 | 8.36 | 19.8 | 927, +0.282 | 574, +0.291 | +0.255 |

## The gates on J (trade half chosen on S)

"In" = the condition is true. Net R a trade, trade half / stand-aside half; t = Welch t of the difference on J; placebo = share of
500 time-shifted label sets with t at least as large; flip = the same halves for the reversed trades.

| Book | Gate | Trade half | S: trade / aside | J: trade / aside (n) | J t | Holm p | Placebo p | Flip J: trade / aside | Book on J if gated: total R, max DD |
|---|---|---|---|---|---:|---:|---:|---|---|
| Gold | A200 (above 200-day) | in | -0.055 / -0.059 | -0.022 / +0.143 (1823 / 107) | -1.15 | 1 | 0.87 | -0.028 / -0.126 | -40.8, 97.1 |
| Gold | W200 (side with 200-day) | out | -0.042 / -0.071 | -0.043 / +0.015 (939 / 991) | -0.92 | 1 | 0.12 | -0.070 / +0.004 | -39.9, 70.3 |
| Gold | X50 (50-day > 200-day) | in | -0.041 / -0.078 | -0.030 / +0.135 (1732 / 198) | -1.53 | 1 | 0.89 | -0.034 / -0.032 | -52.2, 86.5 |
| Gold | VOL (20-day vol high half) | out | -0.031 / -0.082 | -0.036 / +0.012 (1004 / 926) | -0.77 | 1 | 0.84 | -0.016 / -0.054 | -36.4, 81.3 |
| Gold | TREND (strong trend half) | in | -0.052 / -0.062 | +0.012 / -0.041 (1002 / 928) | 0.85 | 1 | 0.13 | -0.052 / -0.015 | +12.3, 76.5 |
| Gold | SELF (last 60 trades >= 0) | out | -0.027 / -0.104 | +0.010 / -0.041 (1057 / 873) | 0.81 | 1 | 0.36 | -0.017 / -0.054 | +10.3, 70.7 |
| Gold | MOM (side with 21-day return) | in | -0.048 / -0.064 | +0.013 / -0.040 (980 / 950) | 0.85 | 1 | 0.35 | -0.036 / -0.032 | +12.6, 57.5 |
| Gold | XMOM (Nasdaq 21-day up) | out | -0.053 / -0.059 | -0.021 / -0.011 (463 / 1467) | -0.15 | 1 | 0.54 | -0.079 / -0.020 | -9.9, 39.8 |
| Nasdaq O | A200 | out | -0.009 / -0.064 | +0.275 / -0.074 (50 / 1504) | 1.34 | 0.64 | 0.11 | -0.120 / -0.026 | +13.7, 15.7 |
| Nasdaq O | W200 | in | -0.007 / -0.094 | -0.078 / -0.040 (941 / 613) | -0.41 | 1 | 0.95 | -0.051 / -0.014 | -73.6, 93.1 |
| Nasdaq O | X50 | in | -0.044 / -0.048 | -0.070 / +0.009 (1425 / 129) | -0.48 | 1 | 0.75 | -0.031 / -0.003 | -99.2, 147.4 |
| Nasdaq O | VOL | in | -0.012 / -0.095 | -0.111 / -0.041 (482 / 1072) | -0.76 | 1 | 0.75 | -0.119 / +0.014 | -53.7, 92.1 |
| Nasdaq O | TREND | out | -0.018 / -0.076 | -0.147 / +0.015 (746 / 808) | -1.83 | 1 | 0.97 | +0.010 / -0.066 | -109.9, 155.0 |
| Nasdaq O | SELF | in | +0.041 / -0.104 | +0.028 / -0.112 (545 / 1009) | 1.46 | 0.58 | 0.11 | -0.075 / -0.004 | +15.5, 34.9 |
| Nasdaq O | MOM | in | -0.044 / -0.048 | -0.096 / -0.018 (900 / 654) | -0.85 | 1 | 0.92 | -0.023 / -0.033 | -86.2, 111.9 |
| Nasdaq O | XMOM (gold 21-day up) | out | +0.008 / -0.089 | -0.006 / -0.094 (543 / 1011) | 0.93 | 1 | 0.20 | -0.105 / +0.013 | -3.1, 45.4 |

Buys and sells of each half, month t, max drawdown of each half, twice the cost, and the reduced-risk book (stand-aside half at
0.5R) for every period are in `result.json` (`books.<gold|nasdaqO>.gates.<gate>.periods`).

## What it means

- **Gold: no daily regime separates the good from the bad years.** The gold book was below zero in 2020-2022 in every half of
  every gate (-0.03 to -0.10R a trade), and in 2023-2024 the halves sit within about 0.05R of each other around zero. The trend
  gates chosen on 2020-2022 (above the 200-day, 50 over 200, trade against the 200-day) point the wrong way on 2023-2024. Trading with
  the 200-day trend was the better half on 2023-2024 (+0.015R) and in 2025 onwards (+0.232R against +0.077R), but not on
  2020-2022, so it is not a gate chosen before the fact. The 2025-26 gains came in every regime: the rules simply work better since
  2025, for a reason no daily tag here captures (the same finding as gold-bos-london-regime).
- **Nasdaq book O: the closest thing is the book's own record.** Taking a trade only while the book's last 60 closed trades sum
  to at least zero was the better half on 2020-2022 (+0.041 / -0.104R) and again on 2023-2024 (+0.028 / -0.112R): the gated book
  would have made +15.5R with a 34.9R drawdown on 2023-2024 instead of -98.0R with a 154.2R drawdown. It does not pass: t 1.46
  (needed 2), Holm p 0.58, the placebo that shifts the switch in time matches it 11 % of the time, and its trade half is below
  zero at twice the cost (-0.020R). In 2025 onwards it stands aside on only 4 % of trades, and those were the best (+0.75R a trade,
  n 57). The nas100-systems-drawdown study's "half risk after a losing run" lever (chosen on D) failed on C too. It is a reasonable
  thing to watch on the forward record, not a rule.
- The side-flipped twins add little because no gate passed: for the reversed trades the two halves differ by |t| <= 1.39 on
  2023-2024. For the Nasdaq self switch the reversed trades go the other way (trade half -0.075R, stand-aside half -0.004R),
  which is what a switch that reads the book's own edge, rather than an easy market, should show.
- **For the owner:** there is no switch, known in advance from the daily chart, that would have kept these two books out of their
  bad years. The protection is risk per trade (gold-systems-drawdown: at 0.5 % a trade the gold book's 2021-23 paths reached a 50 %
  drawdown 6 % of the time) and the forward record. No proposal is written; nothing live changed (rule 3).
