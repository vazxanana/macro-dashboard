# The Obsidian rule M1 at the broker's own bid / ask ticks (result)

**Verdict: FAIL on the primary rule (M1); 0 of 1 pass. At the broker's own NAS100 bid and ask, after financing: M1 −0.170R (n 319, month t -2.8358; mid +0.262R).**

Run 2026-12-03 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. Both rules were picked on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy; a sell neither pays nor is credited).

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| M1 M5 CHoCH buy, limit at the QM, M15 structure agrees, busy ATR, 4R, 4 candles | 321 | 2 | 0 | 319 | 35.7 % | +0.262 | −0.170 | 0.0003 | −0.170 (-2.8358) | 0.9977 | FAIL |

## 2026 alone (reported, no verdict)

| Rule | n | Net R a trade | Total | Worst drawdown | Month t | Mid R a trade |
|---|---:|---:|---:|---:|---:|---:|
| M1 | 148 | −0.074 | −10.994R | 20.8154R | -0.8735 | +0.303 |

## Detail by rule

### M1 M5 CHoCH buy, limit at the QM, M15 structure agrees, busy ATR, 4R, 4 candles

Tick minus mid −0.432R a trade (month t -7.3349); entry spread in R: median 0.022, 90th percentile 0.0603; 0.0157 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 106 | −1.070 | −1.070 | −0.202 |
| target | 5 | +4.000 | +4.000 | +4.000 |
| time | 208 | +0.189 | +0.188 | +0.409 |
| never open over the break | 301 | −0.177 | −0.177 | +0.276 |
| open over the 21:00-22:59 break | 18 | −0.051 | −0.056 | +0.026 |
| 2025 | 171 | −0.253 | −0.254 | +0.226 |
| 2026 | 148 | −0.074 | −0.074 | +0.303 |
| buy | 319 | −0.170 | −0.170 | +0.262 |

## What it means

M1 does not survive the broker's own quotes. On mid candles its 319 orders made +0.262R a trade; at the demo broker's NAS100 ask and
bid the same orders made −0.170R after financing (month t −2.84), both years negative (2025 −0.254R, 2026 −0.074R). The loss is not
the spread (median 0.022R) but the entry: the mid fill is the QM limit touched inside a candle, while a market order sent when the
desk records the fill gets the broker's price of that moment on a few-point stop, so 106 trades were stopped at the broker (−1.07R
each) where mid stopped fewer and lost less. The rule's whole result rests on filling exactly at the QM; a market order cannot do
that. M1 is live on the Obsidian desk since 3 Dec 2026: by this result it should be switched off (the owner's switch on the Live
account page), or sent as a resting limit at the QM, which would need its own pre-registered test.
