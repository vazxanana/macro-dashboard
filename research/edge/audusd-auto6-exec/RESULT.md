# The two AUD/USD auto-6 results at the broker's own bid / ask ticks (result)

**Verdict: FAIL on the primary rule (a1); 1 of 2 pass (a2). At the broker's own AUDUSD bid and ask, after commission and financing: a1 −0.223R (n 344, month t -3.267; mid +0.101R); a2 +0.168R (n 319, month t 3.3195; mid +0.146R).**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's AUD/USD results, found on these same years.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's AUDUSD ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less commission (0.0000225 of the price a side) and an ASSUMED financing of 0.5 pip a night on either side (Wednesday three); the demo's AUD/USD swap is not on file.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| a1 M5 CHoCH (2 a side) faded, entry 19-22 UTC, against the 200-candle average, stop 3 ATR, 1R, out after 96 candles | 387 | 43 | 0 | 344 | 50.9 % | +0.101 | −0.107 | 0.0601 | −0.223 (-3.267) | 0.9995 | FAIL |
| a2 M15 return to an engulf zone (12 candles), entry 11-14 UTC, no trend filter, stop 2 ATR, 6R, out after 4 candles | 319 | 0 | 0 | 319 | 55.2 % | +0.146 | +0.199 | 0 | +0.168 (3.3195) | 0.0009 | PASS |

## Detail by rule

### a1 M5 CHoCH (2 a side) faded, entry 19-22 UTC, against the 200-candle average, stop 3 ATR, 1R, out after 96 candles

Tick minus mid −0.207R a trade (month t -3.4296); entry spread in R: median 0, 90th percentile 0.1948; 0.7006 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 167 | −1.250 | −1.355 | −0.658 |
| target | 172 | +1.000 | +0.873 | +0.842 |
| time | 5 | +0.005 | −0.091 | −0.036 |
| never open over the break | 62 | −0.018 | −0.070 | −0.006 |
| open over the 21:00-22:59 break | 282 | −0.126 | −0.256 | +0.124 |
| 2025 | 162 | −0.259 | −0.363 | +0.095 |
| 2026 | 182 | +0.029 | −0.098 | +0.106 |
| buy | 184 | −0.189 | −0.303 | +0.017 |
| sell | 160 | −0.012 | −0.130 | +0.197 |

### a2 M15 return to an engulf zone (12 candles), entry 11-14 UTC, no trend filter, stop 2 ATR, 6R, out after 4 candles

Tick minus mid +0.053R a trade (month t 6.7847); entry spread in R: median 0, 90th percentile 0; 0 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 61 | −1.070 | −1.102 | −1.063 |
| target | 2 | +6.000 | +5.957 | +5.915 |
| time | 256 | +0.456 | +0.425 | +0.389 |
| never open over the break | 319 | +0.199 | +0.168 | +0.146 |
| 2025 | 168 | +0.205 | +0.176 | +0.157 |
| 2026 | 151 | +0.192 | +0.158 | +0.134 |
| buy | 164 | +0.202 | +0.171 | +0.150 |
| sell | 155 | +0.196 | +0.164 | +0.141 |

## What it means

The primary rule fails at the broker's quotes and the second keeps its result.

- **a1 (M5 CHoCH faded, 19-22 UTC) FAILS**: +0.101R a trade on mid candles becomes -0.107R at the broker's ticks and -0.223R after
  commission and financing (n 344, month t -3.27). Its stop is about 6 pips and 282 of its 344 trades are open over the 21:00-22:59
  UTC rollover, when the raw-spread account widens: stop-outs fill at -1.25R on average (-0.66R on mid), and 43 of 387 orders had
  no quote to enter on. This is what the pre-registration feared: the result was the mid candles' rollover, not a trade.
- **a2 (M15 return to an engulf zone, 11-14 UTC, out after an hour) PASSES**: +0.168R a trade after commission (n 319, month t
  3.32, Holm p 0.001); every order quoted and resolved; quoted spread 0 at every entry, no night held. It lives on the time
  exits (256 of 319, +0.46R each); the 6R target was reached twice. Even by side and by year (2025 +0.18R, 2026 +0.16R).

What the pass does NOT say:

- a2 was found on these same years among billions of tries; its 6R target is decoration (it is an "in for an hour" rule), so its
  record is the drift of the London / New York overlap hour after an engulf retest, on one market, 22 months.
- One demo broker's quotes; slippage on a real account is not measured.

a2 is a candidate for a forward record at most, never an edge. a1 is closed. No variant on these years.
