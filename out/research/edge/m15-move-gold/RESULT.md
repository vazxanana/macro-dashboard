# Gold: the M15 move traded on its own, against the H4 or with it — FAIL

Pre-registered (PREREGISTRATION.md, committed alone first). OANDA mid M5 gold, entries 2020-07-01 to 2026-12-04, after costs
(0.30 a trade plus long financing). The rule: a flip of the M15 fast read (line chart of closes, 2 closes a side) starts a move;
inside 8 hours the M5 read pulls back and turns back with it; market entry at the next M5 open, stop past the M5 pullback's head
by 0.30, target the near edge of the nearest fresh opposing M15 engulf zone (else the nearest M15 swing), taken when >= 1R.
`node research/edge/m15-move-gold/study.mjs <candle dir>`; numbers in result.json.

**Verdict: FAIL, 1 of 3** (T1 and T2 fail, T3 holds). The M15 move against the H4 loses after costs in both periods.

| Group | Trades | Net R a trade | Win | Total | Month t |
|---|---:|---:|---:|---:|---:|
| All taken | 3,458 | -0.145 | 27 % | -502.8R | -4.62 |
| Against the H4, 2020-07 to 2023 | 1,154 | -0.142 | 27 % | -164.3R | -2.52 |
| Against the H4, 2024 to now | 988 | -0.192 | 24 % | -189.5R | -2.41 |
| With the H4, all years | 1,316 | -0.113 | 30 % | -149.1R | -2.49 |
| Target under 1R (not taken) | 2,472 | -0.138 | 56 % | -340.7R | -9.28 |

- T1 against the H4 in sample: -0.142R, month t -2.52 (bar > 0 and >= 2). T2 out of sample: -0.192R, month t -2.41.
  T3 against minus with: Welch t -0.78 (bar > -1): against the H4 is not clearly worse than with it; both lose.
- Before costs the taken trades make -0.021R a trade: the rule is about zero and the cost (0.30 against a median M5 stop of a few
  dollars) makes it a clear loss. Twice the costs: -0.270R.
- Exits: target 834, stop 2,465, time 159. The target is a median 2.96R away (the next fresh M15 zone is usually far) and is
  reached in about a quarter of trades.
- H1 apart: with -0.171R, against -0.120R. Against the H4 with the H1: -0.224R. Buys -0.148R, sells -0.143R.

What it means: the Friday 4 Dec reading ("the sell against the H4 worked because the M15 was bearish") does not hold as this
mechanical rule on six years of gold. The code's fast M15 read is not the owner's eye: on 4 Dec it flipped up at 01:00 when the
owner read the M15 as bearish from Thu 23:30, and it takes no sell at 01:55 or 03:50. It does not judge the owner's own trades.
Nothing live changed; no variant is tried on these years.
