# What plain market structure does, event by event (result)

**Verdict: 0 of 480 cells hold (the pre-registered bar; 20 are positive at p < 0.05 before the Holm step, about 12 expected by luck). E1 BOS followed: −0.019R before costs, −0.093R after (n 41,681); E2 CHoCH followed: −0.017R before costs, −0.091R after (n 45,826); E3 CHoCH faded: +0.018R before costs, −0.055R after (n 41,737); E4 pullback 50%: −0.003R before costs, −0.075R after (n 64,534).**

Run 2026-12-01 as pre-registered (`PREREGISTRATION.md`, committed alone first). Paper research only: nothing live changed, no rule is proposed.
Entries 2025-01-01 to 2026-11-23; stop 1.5 ATR, 2R, 48 candles; after the shared costs (Nasdaq 0.000027 of price).

## By event, every market, timeframe and swing size pooled

| Event | Trades | Before costs | After costs | Month t | 2025 | 2026 | With the TF above | Against it | Welch t | Does it matter |
|---|---:|---:|---:|---:|---:|---:|---|---|---:|---|
| E1 BOS followed | 41,681 | −0.019 | −0.093 | -6.5027 | −0.072 | −0.117 | −0.077 (n 26,446) | −0.120 (n 16,338) | 3.0943 | yes |
| E2 CHoCH followed | 45,826 | −0.017 | −0.091 | -7.4399 | −0.097 | −0.084 | −0.077 (n 21,363) | −0.101 (n 29,264) | 1.8742 | no |
| E3 CHoCH faded | 41,737 | +0.018 | −0.055 | -5.9166 | −0.043 | −0.069 | −0.055 (n 28,756) | −0.070 (n 20,874) | 1.1133 | no |
| E4 pullback 50% | 64,534 | −0.003 | −0.075 | -7.5737 | −0.067 | −0.085 | −0.070 (n 39,769) | −0.090 (n 29,505) | 1.8414 | no |

## By market and timeframe (mean of the cells, any structure above, R a trade after costs)

| Market | 5m | 15m | 30m | 1h | 4h |
|---|---:|---:|---:|---:|---:|
| nas100 | −0.025 | −0.004 | −0.022 | −0.001 | −0.023 |
| xau | −0.069 | −0.001 | +0.005 | +0.014 | +0.134 |
| usdjpy | −0.139 | −0.090 | −0.063 | −0.044 | +0.054 |
| usdcad | −0.184 | −0.091 | −0.035 | +0.028 | +0.010 |

## Cells that hold

None.

## The twelve best cells by month t (most are luck: see the Holm column)

| Market | TF | P | Event | TF above | Trades | Won | Before costs | After costs | Month t | 2025 | 2026 | 2026 total R | 2026 losing months | 2026 worst DD (R) | Holm p | |
|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---|
| usdcad | 15m | 5 | E3 CHoCH faded | with | 661 | 43 % | +0.248 | +0.162 | 3.4229 | +0.195 | +0.122 | +36.564 | 5 of 11 | 19.1864 | 0.1487 |  |
| usdcad | 1h | 3 | E3 CHoCH faded | any | 294 | 43 % | +0.279 | +0.240 | 3.0642 | +0.378 | +0.068 | +8.912 | 6 of 11 | 17.5257 | 0.5206 |  |
| usdcad | 1h | 3 | E4 pullback 50% | with | 287 | 43 % | +0.253 | +0.214 | 2.9113 | +0.140 | +0.299 | +40.033 | 2 of 11 | 12.466 | 0.8566 |  |
| usdcad | 30m | 3 | E3 CHoCH faded | with | 419 | 42 % | +0.232 | +0.174 | 2.8753 | +0.198 | +0.143 | +26.641 | 4 of 11 | 13.5806 | 0.9587 |  |
| usdcad | 1h | 3 | E3 CHoCH faded | with | 231 | 42 % | +0.244 | +0.204 | 2.6148 | +0.278 | +0.106 | +10.547 | 5 of 11 | 12.0601 | 1 |  |
| usdcad | 15m | 3 | E3 CHoCH faded | with | 958 | 40 % | +0.173 | +0.087 | 2.2991 | +0.092 | +0.081 | +37.109 | 4 of 11 | 16.0432 | 1 |  |
| xau | 1h | 3 | E1 BOS followed | with | 221 | 43 % | +0.269 | +0.253 | 2.2188 | +0.273 | +0.231 | +24.261 | 4 of 11 | 11.1812 | 1 |  |
| usdcad | 15m | 3 | E3 CHoCH faded | any | 1266 | 40 % | +0.155 | +0.070 | 2.1377 | +0.053 | +0.087 | +53.173 | 3 of 11 | 28.2298 | 1 |  |
| usdcad | 30m | 3 | E4 pullback 50% | with | 535 | 40 % | +0.166 | +0.109 | 2.0667 | +0.057 | +0.158 | +43.607 | 3 of 11 | 17.0981 | 1 |  |
| usdcad | 30m | 5 | E4 pullback 50% | with | 464 | 41 % | +0.193 | +0.136 | 2.0191 | +0.007 | +0.249 | +61.711 | 3 of 11 | 11.5672 | 1 |  |
| usdcad | 1h | 3 | E4 pullback 50% | any | 441 | 39 % | +0.157 | +0.118 | 1.9263 | +0.145 | +0.089 | +18.896 | 6 of 11 | 15.7905 | 1 |  |
| usdjpy | 1h | 3 | E4 pullback 50% | against | 203 | 41 % | +0.217 | +0.190 | 1.7074 | +0.399 | −0.035 | −3.377 | 5 of 11 | 22.0462 | 1 |  |

## The twelve worst cells

| Market | TF | P | Event | TF above | Trades | Won | Before costs | After costs | Month t | 2025 | 2026 | 2026 total R | 2026 losing months | 2026 worst DD (R) | Holm p | |
|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---|
| usdcad | 5m | 3 | E1 BOS followed | any | 3912 | 32 % | −0.065 | −0.230 | -11.3633 | −0.231 | −0.229 | −424.906 | 10 of 11 | 444.8404 | 1 |  |
| usdcad | 5m | 3 | E1 BOS followed | with | 2439 | 31 % | −0.086 | −0.251 | -9.2135 | −0.263 | −0.237 | −277.058 | 9 of 11 | 289.5455 | 1 |  |
| usdcad | 5m | 5 | E2 CHoCH followed | any | 3183 | 33 % | −0.037 | −0.206 | -8.7947 | −0.222 | −0.188 | −278.015 | 11 of 11 | 294.4138 | 1 |  |
| usdcad | 5m | 3 | E4 pullback 50% | any | 5527 | 34 % | −0.022 | −0.185 | -8.6682 | −0.169 | −0.203 | −533.879 | 11 of 11 | 550.3947 | 1 |  |
| usdcad | 5m | 3 | E3 CHoCH faded | any | 3737 | 35 % | +0.014 | −0.150 | -8.6108 | −0.140 | −0.161 | −285.745 | 11 of 11 | 286.1513 | 1 |  |
| usdcad | 5m | 5 | E4 pullback 50% | any | 5144 | 34 % | −0.014 | −0.176 | -8.1137 | −0.150 | −0.207 | −495.026 | 11 of 11 | 501.2349 | 1 |  |
| usdcad | 5m | 5 | E2 CHoCH followed | against | 1936 | 32 % | −0.065 | −0.231 | -7.947 | −0.226 | −0.236 | −212.540 | 10 of 11 | 228.7124 | 1 |  |
| usdcad | 5m | 5 | E1 BOS followed | any | 2866 | 32 % | −0.059 | −0.227 | -7.4663 | −0.260 | −0.192 | −260.395 | 10 of 11 | 285.8026 | 1 |  |
| usdcad | 5m | 5 | E4 pullback 50% | with | 3086 | 33 % | −0.022 | −0.182 | -7.355 | −0.171 | −0.194 | −283.006 | 11 of 11 | 291.5911 | 1 |  |
| usdcad | 5m | 5 | E1 BOS followed | with | 1778 | 34 % | −0.015 | −0.181 | -7.103 | −0.202 | −0.159 | −137.668 | 10 of 11 | 160.8866 | 1 |  |
| usdcad | 5m | 5 | E3 CHoCH faded | with | 1918 | 36 % | +0.040 | −0.124 | -6.873 | −0.128 | −0.119 | −106.253 | 11 of 11 | 118.591 | 1 |  |
| usdcad | 5m | 3 | E2 CHoCH followed | any | 4259 | 34 % | −0.014 | −0.181 | -6.8173 | −0.170 | −0.192 | −384.862 | 10 of 11 | 403.1077 | 1 |  |

## What it means

Plain market structure, traded mechanically, is worth nothing by itself on these four markets. Before any cost the four events sit between -0.02R and +0.02R a trade on 194,000 trades; the cost (about 0.07R a trade with this stop) is what makes every one of them a loss. None of the 480 cells holds; 20 are positive at p < 0.05 where about 12 would be by luck.
The timeframe decides how much the cost takes: M5 loses 0.10R a trade after costs, M15 0.05R, M30 0.03R, H1 about zero, H4 is +0.04R on only 2,657 trades (not significant). Structure on the 5-minute chart is the most expensive place to trade it.
Agreeing with the timeframe above helps a little and never enough. On all four events the trades with the higher structure lose less than the trades against it (0.02R to 0.04R a trade); on a followed BOS the gap is clear (Welch t 3.09, same sign in 2025 and 2026). It turns a loss of 0.12R into a loss of 0.08R: a reason not to fight the higher timeframe, not a reason to enter.
The markets differ in character. Gold rewarded following a BOS (+0.15R before costs, +0.25R on H1 with the structure above; gold trended in both years, so this may be the trend). USD/CAD rewarded FADING a CHoCH (+0.08R before costs; six of the twelve best cells are that one idea), the character of a pair that ranges; it is the same idea as the desk's own c1 and c2 rules. The Nasdaq and USD/JPY show nothing on any event.
What this says about the rules that do pass on the desk: their result does not come from the structure event. It comes from what is added to it: the hour of the day, the market's character, a volatility condition, and above all the exit (a wide stop with no target or a far target, held over the daily break). Structure tells where a trade may be taken and which side not to fight; it does not pay by itself.
The best cells are hypotheses and most are luck (their Holm p is 0.15 to 1). No rule is proposed and no variant is run on these years.
