# The Nasdaq rules we run: levers that cut the drawdown without touching the entries

Pre-registered (PREREGISTRATION.md, committed alone first). `study.mjs <cache dir>` → `result.json`. OANDA mid M5 NAS100 2019-2026
(fills 2020-01-01 to 2026-11-23), after the pre-registered costs (2.7e-5 of the price a round trip, a buy's financing 0.62 a night).
Every trade is 1R; book figures add R across rules. Settings chosen on D (2024-01 to 2025-06), judged on C (2025-07 to the end).

**Verdict: PASS: 1 of 8 judged levers holds on C, and only weakly: no new l1 / l5 trade on a US CPI, payrolls or FOMC day (book N). Random skipping of as many trades matches its Calmar on C 11 % of the time, and the same skip cost net R on D (-22.8R) and on 2020-2023 (-57.8R). No lever helps the live Obsidian Nasdaq rules (book O), and none raises net R (Holm p >= 0.67 for every lever).**

The check: with no lever the study's own entry loop gives exactly the engine's trades for f1, L8, L9 and M1 (n and R to the
third decimal) and the H1 study's `orders()` for l1 / l5 within the last trade at the data's end (l1 879 against 878, l5 773 against 770).

## The two books with no lever

| Book | Period | n | Net R | A trade | Month t | Max DD | Losing streak | Worst month | Worst day |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| N: l1 + l5 (NQ2, the demo job) | 2020-2023 | 968 | +350.1 | +0.362 | 4.50 | 22.3 | 22 | -18.3 | -5.1 |
| | D | 365 | +152.1 | +0.417 | 4.51 | 20.2 | 13 | -7.2 | -4.1 |
| | C | 319 | +46.6 | +0.146 | 1.10 | 21.7 | 19 | -10.2 | -6.1 |
| O: f1, L8, L9, M1 as the live account sends them | 2020-2023 | 3182 | -135.5 | -0.043 | -1.18 | 204.6 | 29 | -38.2 | -8.6 |
| | D | 1222 | +35.3 | +0.029 | 0.50 | 115.4 | 18 | -24.1 | -6.3 |
| | C | 1085 | +320.7 | +0.296 | 7.79 | 19.8 | 14 | +5.1 | -7.9 |

Book N is buys only. At twice the cost: N +0.343 / +0.399 / +0.129R a trade (2020-23 / D / C); O -0.076 / -0.011 / +0.264R.
By rule on C: l1 +0.185R (n 172, t 1.31, DD 15.2R), l5 +0.100R (n 147, t 0.71, DD 17.2R); f1 +0.277R (n 296, t 3.05), L8 +0.401R
(n 319, t 4.63), L9 +0.238R (n 271, t 3.32), M1 +0.233R (n 199, t 3.40). On 2020-2023 f1, L8 and M1 are below zero and L9 is +0.015R.
Book O uses the live filters (no Nasdaq fill 20:00-23:59 UTC, no f1 fill in the 06 UTC hour); book O's rules and those filters were
chosen on 2025-2026, so C is in sample for the rules themselves; the comparison below is paired, but the book is the same.

## Each lever, D and C (net R total and max drawdown in R)

Book N, baseline D +152.1R / DD 20.2R, C +46.6R / DD 21.7R, 2020-23 +350.1R / DD 22.3R:

| Lever | Setting | D net R | D max DD | C net R | C max DD | 2020-23 net R | 2020-23 max DD | Month-diff t on C | Placebo | Holds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Daily loss stop | 4R | 153.1 | 19.2 | 49.6 | 21.7 | 344.2 | 22.3 | +1.38 | 0.15 | no (Calmar on C +7 %) |
| Weekly loss stop | 4R (best on D) | 148.3 | 23.0 | 51.9 | 17.7 | 278.2 | 28.8 | | | not judged: worse on D |
| One position across l1 and l5 | K = 1 | 108.0 | 16.5 | 25.2 | 16.0 | 213.3 | 18.3 | | | not judged: worse on D |
| Stop toward profit | BE1 (best on D) | 124.9 | 19.5 | -4.0 | 30.9 | 289.9 | 19.2 | | | not judged: worse on D |
| Half off at +xR | 1.5R | 113.5 | 13.5 | 28.5 | 20.2 | 238.0 | 20.9 | -1.43 | | no |
| Shorter time exit | x 0.5 (best on D) | 132.9 | 19.9 | 39.8 | 24.5 | 320.7 | 24.0 | | | not judged: worse on D |
| **No fill on US release days** | CPI, NFP, FOMC | 129.4 | 12.0 | 58.6 | 19.6 | 292.3 | 21.2 | +0.68 | 0.11 | **yes** |
| Skip a weekday | Friday (worst on D) | 153.1 | 15.1 | 58.8 | 14.7 | 222.8 | 31.3 | +0.53 | 0.01 | no: 2020-23 DD 31.3R |
| Half risk after a losing run | last 40 trades < 0 | 141.0 | 16.3 | 35.4 | 17.7 | 315.9 | 20.4 | -1.57 | 0.62 | no |

Book O, baseline D +35.3R / DD 115.4R, C +320.7R / DD 19.8R, 2020-23 -135.5R / DD 204.6R:

| Lever | Setting | D net R | D max DD | C net R | C max DD | 2020-23 net R | 2020-23 max DD | Month-diff t on C | Placebo | Holds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Daily loss stop | 3R | 43.2 | 109.6 | 305.0 | 17.0 | -123.0 | 181.9 | -1.08 | 0.09 | no (just misses: t under -1.0) |
| Weekly loss stop | 8R (best on D) | 14.6 | 127.2 | 309.1 | 17.6 | -118.5 | 186.4 | | | not judged |
| Cap on open positions | K = 3 (best on D) | 35.3 | 115.4 | 320.7 | 19.8 | -135.5 | 204.6 | | | not judged (never binds) |
| Stop toward profit | BE2 (best on D) | 27.4 | 98.1 | 315.2 | 20.5 | -118.0 | 197.4 | | | not judged |
| Half off at +xR | 1.5R (best on D) | -11.3 | 99.9 | 231.2 | 17.1 | -177.7 | 231.8 | | | not judged |
| Shorter time exit | x 0.75 (best on D) | 17.8 | 106.4 | 296.3 | 16.0 | -112.7 | 193.1 | | | not judged |
| No fill on US release days | | 19.3 | 106.8 | 288.4 | 17.8 | -86.0 | 171.3 | | | not judged |
| Skip a weekday | Tuesday (worst on D) | 56.4 | 67.9 | 255.2 | 14.2 | -120.3 | 166.0 | -1.93 | 0.12 | no |
| Half risk after a losing run | last 20 trades < 0 | 42.8 | 79.9 | 258.1 | 15.3 | -77.3 | 132.4 | -5.39 | 0.29 | no |

"Placebo" = the share of 500 random skips (or halvings) of the same number of trades whose Calmar on C is at least the lever's.
Every setting of every lever is in `result.json` (`books.<N|O>.levers.<lever>.settings`).

## What it says

- **The release-day skip on l1 / l5 is the only pass, and a thin one.** It drops 250 of 1,652 trades (2020-now). On C those trades
  lost 12R, so skipping them lifted C (+46.6R to +58.6R) and trimmed its drawdown (21.7R to 19.6R); on D and 2020-2023 the same
  trades earned (+22.8R and +57.8R). It lowers the drawdown in all three windows (20.2 → 12.0, 21.7 → 19.6, 22.3 → 21.2) but costs
  about a sixth of the net R outside C, and random skipping does as well on C one time in nine. A choice of shape, not an edge.
- **l1 and l5 are one bet.** 87 % of l5's trades (128 of 147 on C) open while an l1 trade is open; their daily results correlate
  0.35-0.49; on C 53 of l5's 75 losing days were also l1 losing days. The book's worst drawdown on C (21.7R) is barely above the
  worse rule alone (l5, 17.2R). Holding one position across both cuts the drawdown (C 16.0R) but halves the profit (C +25.2R).
- **Nothing tested on the exits helps l1 / l5**: break-even at +1R turned C to -4.0R (it cuts the long winners of these 48- and
  240-hour holds), a half off at +1.5R or a shorter time limit lowered the net more than the drawdown.
- **Book O's drawdown is a regime, not a run of bad days.** All its profit is in C; on 2020-2023 it lost 135.5R with a 204.6R
  drawdown and on D it made 35.3R with a 115.4R drawdown. The levers chosen on D (half risk after a losing 20, skip Tuesdays, a 3R
  daily stop) cut those older drawdowns (to 132R, 166R, 182R) but cost R on C, so none holds. The one control that holds by
  construction is the risk a trade: the worst drawdown 2020-now is 264.3R (book O) and 22.3R (book N), so a 20 % worst drawdown needs
  about 0.08 % a trade on book O and 0.9 % on book N. At the live Nasdaq risk of 0.5 % a trade, a repeat of D's 115R drawdown
  would be about 58 % of the account; the account's permanent stop line is what bounds that today.

Not covered: the broker's ticks (mid candles here; the tick studies priced l1 / l5, f1, L8 and L9 at the broker and found the cost
small), the live sender's own timing (`OBS.fresh`, `maxFloat`), members' accounts. H1 for l1 / l5 is built from the M5 candles.
Tests: `tests/nas100-systems-drawdown.test.mjs`.
