# Obsidian with the H1 direction call (L3XUS / MSNR), on a holdout — pre-registration

Written and committed before any 2021-2024 result of this question was computed (4 Dec 2026, owner: "test it").

## Why
On the Obsidian desk's own 2026 paper records (5,788 closed trades, in sample, before costs) trades that agree with the
L3XUS direction call on H1 (H1 the working chart, H4 the key levels: `council/eg-methods.mjs` `direction(H1, h4Key, 14400)`)
made +0.33R a trade against +0.24R for trades against it, with a worst drawdown of 38.5R against 59R. The same call on H4
(Daily key levels) did not help. That split was found after looking, on the years the rules came from. This tests it once
on 2021-2024, years no Obsidian rule was selected on.

## Data and trades
- The `obsidian-holdout` study's own harness, imported unchanged (`setOf`, the rules, the engine's `simulate4`, its costs and
  financing), OANDA mid M5 candles from 2020-06 (warm-up) with fills 2021-01-01 to 2024-12-31.
- Rules: the eleven Obsidian rules on Nasdaq, gold and USD/CAD that run on M5-built timeframes: f1, f2, q1, q2, q3, g1, g2, g3,
  c1, c2. Not tested: n2 (M1 candles, 1.6 million), j1 / j2 (USD/JPY left Obsidian on 3 Dec 2026), and the L / m1 rules (not in
  the holdout harness). Said here so it is not chosen afterwards.
- The direction call: H1 candles built from the same M5 candles (UTC hours), H4 the UTC 4-hour buckets; `direction()` called
  as above, unchanged. A trade's call = the call of the last H1 candle CLOSED at or before its fill time. Call 0 (no direction
  yet) counts as neither and is left out of both groups.

## Tests (pooled over the eleven rules, after costs, one unit a trade)
- T1: trades WITH the call make more than trades AGAINST it: Welch t of the difference of mean net R >= 2.
- T2: the WITH group alone is positive: mean net R > 0 and t of calendar-month sums >= 2.
- T3: WITH beats AGAINST in both halves, 2021-2022 and 2023-2024.
**PASS = T1, T2 and T3 all hold.** Reported beside it, not part of the verdict: win rate and worst drawdown (trades in fill
order) of all / with / against, the same per rule, and WITH at twice the costs.

## What a result means
PASS: the H1 direction call is a candidate filter for the live Obsidian rules, put to the owner as a live rule change (absolute
rule 3); nothing changes by itself. FAIL: the 2026 split was the in-sample look; no variant (another timeframe, another level
set) is tried on these years.
