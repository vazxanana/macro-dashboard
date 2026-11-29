# The Nasdaq engulf results at the broker's own bid / ask ticks (result)

**Verdict: PASS on the primary rule (e1); 3 of 3 pass (e1, e2, e3). At the broker's own NAS100 bid and ask, after financing: e1 +0.349R (n 56, month t 3.9109; mid +0.357R); e2 +0.476R (n 55, month t 2.7827; mid +0.462R); e3 +0.108R (n 85, month t 2.2092; mid +0.107R).**

Run 2026-11-28 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rules are the auto-researcher's NAS100 engulf results, found on these same years; they overlap.

## What was run

Every order of each rule, 2025-01-01 to 2026-11-21, entered at the demo broker's NAS100 ask (buy) or bid (sell); stop and target when the
closing side reaches them; else the quote at the time limit. Net = tick R less financing (0.62 points a night on a buy). e1 and e2 share their entries; e3 overlaps them.

| Rule | Orders | No entry quote | Exit unresolved | Resolved | Won | Mid R | Tick R | Financing R | Net R (month t) | Holm p | Verdict |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| e1 H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 1R | 56 | 0 | 0 | 56 | 67.9 % | +0.357 | +0.353 | 0.0042 | +0.349 (3.9109) | 0.0001 | PASS |
| e2 H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 2R | 55 | 0 | 0 | 55 | 54.5 % | +0.462 | +0.481 | 0.005 | +0.476 (2.7827) | 0.0054 | PASS |
| e3 Return to a failed H1 engulf zone (96 h), 16-24 UTC, 3 ATR stop, 0.5R | 93 | 8 | 0 | 85 | 67.1 % | +0.107 | +0.111 | 0.0024 | +0.108 (2.2092) | 0.0136 | PASS |

## Detail by rule

### e1 H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 1R

Tick minus mid −0.004R a trade (month t -2.4943); entry spread in R: median 0.0052, 90th percentile 0.0077; 1.0893 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 18 | −1.011 | −1.016 | −1.000 |
| target | 38 | +1.000 | +0.996 | +1.000 |
| never open over the break | 10 | +0.399 | +0.399 | +0.400 |
| open over the 21:00-22:59 break | 46 | +0.344 | +0.339 | +0.348 |
| 2025 | 27 | +0.254 | +0.248 | +0.259 |
| 2026 | 29 | +0.446 | +0.443 | +0.448 |
| buy | 56 | +0.353 | +0.349 | +0.357 |

### e2 H1 buy engulf, 17-20 UTC, high volatility, 1.5 ATR stop, 2R

Tick minus mid +0.018R a trade (month t 0.8661); entry spread in R: median 0.0052, 90th percentile 0.0077; 1.2727 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 22 | −1.010 | −1.015 | −1.000 |
| target | 20 | +2.000 | +1.994 | +1.941 |
| time | 13 | +0.665 | +0.662 | +0.662 |
| never open over the break | 4 | −0.253 | −0.253 | −0.250 |
| open over the 21:00-22:59 break | 51 | +0.538 | +0.533 | +0.518 |
| 2025 | 27 | +0.474 | +0.468 | +0.435 |
| 2026 | 28 | +0.487 | +0.483 | +0.488 |
| buy | 55 | +0.481 | +0.476 | +0.462 |

### e3 Return to a failed H1 engulf zone (96 h), 16-24 UTC, 3 ATR stop, 0.5R

Tick minus mid +0.004R a trade (month t 2.8325); entry spread in R: median 0.0029, 90th percentile 0.0055; 1.0118 nights held on average. Unresolved: {}.

| | n | Tick R | Net R | Mid R |
|---|---:|---:|---:|---:|
| stop | 7 | −1.021 | −1.023 | −1.000 |
| target | 41 | +0.500 | +0.498 | +0.497 |
| time | 37 | −0.106 | −0.109 | −0.115 |
| never open over the break | 27 | +0.291 | +0.291 | +0.294 |
| open over the 21:00-22:59 break | 58 | +0.027 | +0.023 | +0.020 |
| 2025 | 47 | +0.198 | +0.195 | +0.194 |
| 2026 | 38 | +0.003 | +0.001 | −0.000 |
| buy | 85 | +0.111 | +0.108 | +0.107 |

## What it means

The broker's own quotes do not take these three rules away: filled at Fusion's NAS100 ask, stopped and closed at its bid, after
financing, each stays where the mid candles put it (e1 +0.349R a trade against +0.357R on mid, e2 +0.476R against +0.462R, e3
+0.108R against +0.107R). Every order that had an entry quote was resolved (8 of e3's 93 had none). The cost is tiny against these
stops: the entry spread is about 0.005R (a stop of about 155 points), financing under 0.01R. All three clear the pre-registered
bar on 2025-01 to 2026-11, with Holm over the three.

What this does and does not show. It is an execution measurement on years the search itself read: 2025-2026 lies inside the
auto-3 check window (2024 on) where these rules were chosen out of about two billion tries, so it says the mid-candle figures were
not an artefact of the candle feed; it is not new evidence that the rules work. The samples are small (55-93 orders over 22
months), all three are long readings of one rising market, e1 and e2 are the same entries with two targets (not two results),
and they overlap the NQ1 / NQ2 Nasdaq leads and each other. e1 and e2 earn mostly on trades held over the 21:00-22:59 UTC
break; e3 made +0.20R a trade in 2025 and about zero in 2026. A candidate for a forward paper record at most, never an edge;
nothing live changed.
