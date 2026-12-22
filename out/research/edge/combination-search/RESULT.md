# A wide search for combinations on gold and the Nasdaq (22 Dec 2026)

**Verdict: FAIL.** None of 11,664 combinations passes even the first step on 2014-2019, so nothing reached the later years.

Pre-registration: `preregistration.md`. Code: `run.mjs`. Numbers: `result.json`.

| | Tested | t of 3 or more | Picked (every mark) | Picked by luck, mean of 20 random-side runs |
|---|---|---|---|---|
| Gold | 5,832 | 0 | 0 | 0.05 |
| Nasdaq | 5,832 | 2 | 0 | 0.90 |

- The two Nasdaq cells with a t of 3 fail another mark, so neither goes on. Random sides do as well as the real signals.
- Checks on the code: unit tests of the walk and the marks, and entries given the right side by hindsight score a t of 14 to 60.
- Limits: mid candles, modelled costs, M30 to H4 candles and these nine signals only.
- What does hold in this repository on years from before the ones it was found on: the daily volatility breakout on gold
  (`gold-vol-breakout-replicate`, 2007-15) and USD/JPY (`usdjpy-vol-breakout-early`, 2005-15). Those are the ones to build on.
