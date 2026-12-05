# The M30 BOS pullback in London: not a matter of how much gold moves

Pre-registered (PREREGISTRATION.md, committed alone first). The frozen rule on cleaned OANDA mid gold, $0.30 a trade plus a buy's
financing, each trade tagged with gold's 14-day daily ATR / close on the last complete daily candle before its fill, as a
percentile of the previous 500 days. `node study.mjs <cache> <extra file>`.

**Verdict: FAIL: the rule earns nothing on 2010-2023 whether gold's daily range is large or small, and on 2024 onwards it earns in both.**

| Period | Large range (percentile >= 0.5) | Small range | High minus low, Welch t |
|---|---:|---:|---:|
| E 2010-2019 | +0.023R (n 320, t 0.32) | +0.006R (n 475, t 0.10) | 0.19 |
| F 2020-2023 | -0.176R (n 163, t -1.91) | +0.046R (n 169, t 0.46) | -1.64 |
| E and F together | -0.044R (n 483) | +0.016R (n 644) | -0.78 |
| 2024-01 to 2026-12-04 (reported) | +0.289R (n 153, t 2.72) | +0.281R (n 86, t 1.89) | 0.05 |

- T1 (large > small in E and in F) fails: F goes the other way. T2 (pooled Welch t >= 2) fails: -0.78. T3 (large > 0 in E and F)
  fails: F is -0.176R.
- Thirds of the range percentile: no order in any period (2024 onwards: small +0.435R n 45, middle +0.108R n 73, large +0.339R
  n 121).
- Close above / below its 200-day average: 2010-2019 +0.032R / -0.008R, 2020-2023 -0.043R / -0.094R, 2024 onwards +0.283R /
  +0.313R. No side carries it either.

## What it means
The rule's recent gains are not explained by gold moving more each day, nor by gold trending above its 200-day average. On
2010-2023 the rule is about zero in every split. So there is no switch, known at the signal, that says when to trade it. Either
gold's London session has behaved differently since 2024 for a reason no tested tag captures, or the recent result is partly
chance. The forward paper record (`gold-bos-london-forward`) is the honest judge; no rule is changed (rule 3).
