# The owner's QM entry on gold, 2024 onwards, with nearer targets

Pre-registered (PREREGISTRATION.md, committed alone first). `owner-qm`'s setups on gold (the move above, its pullback one timeframe
down, the ChoCh, the QM), chains H4 -> H1 and H1 -> M15; a limit at the QM (L) or market at the ChoCh close (M); target 1R, 1.5R,
2R, 3R or the pullback's start (X). Cleaned OANDA mid gold to 2026-12-04, $0.30 a trade plus a buy's financing.
`node study.mjs <cache> <extra file>`.

**Verdict: FAIL: none of the 20 cells passed the discovery bar on 2024-01 to 2025-06, so nothing went to the judging months.**

| Chain, entry | 1R | 1.5R | 2R | 3R | Pullback start |
|---|---:|---:|---:|---:|---:|
| H4 -> H1, limit at QM: D / C | -0.28 / +0.02 | -0.22 / +0.19 | -0.40 / +0.19 | -0.28 / +0.13 | +0.10 / -0.17 |
| H4 -> H1, market at ChoCh: D / C | -0.04 / +0.08 | -0.17 / +0.07 | -0.07 / +0.10 | -0.05 / -0.05 | -0.26 / -0.02 |
| H1 -> M15, limit at QM: D / C | -0.28 / -0.08 | -0.22 / -0.07 | -0.19 / -0.05 | -0.10 / +0.10 | -0.05 / -0.13 |
| H1 -> M15, market at ChoCh: D / C | +0.01 / -0.06 | -0.01 / +0.05 | -0.00 / +0.07 | -0.04 / +0.15 | -0.09 / +0.04 |

Net R a trade after costs, D = 2024-01 to 2025-06, C = 2025-07 to 2026-12-04 (read only). Trades: H4 -> H1 limit about 35 a
period, market 61-84; H1 -> M15 limit about 135-146, market 238-312.

- The best discovery month t of any cell is +0.29 (H4 -> H1 limit, pullback-start target, n 36); the bar was 2 with n >= 60.
- The H1 -> M15 limit at the QM loses on D at every target (-0.10R to -0.28R, month t down to -3.25), and its sells lose most.
- No cell is significant on C either (best month t 1.41: H1 -> M15 market, 3R, +0.15R, n 238).

## What it means
A nearer target does not rescue the QM entry on gold's recent years: with the exit fixed at 1-3R the limit at the QM still loses
and the market entry at the ChoCh stays about zero. Together with `owner-qm` (2025-2026, four markets) this mechanical reading of
the method has now been tried with its own target and four nearer ones. It does not judge the owner's own choice of setups,
which a forward record of his calls can. No rule is changed (rule 3).
