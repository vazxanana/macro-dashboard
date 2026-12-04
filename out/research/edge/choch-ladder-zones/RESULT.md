# The CHoCH ladder at H1 / H4 zones only: FAIL, 0 of 3 (3 Dec 2026)

Pre-registered in PREREGISTRATION.md (the parent study `choch-ladder` plus one condition: the head traded into a standing
H1 or H4 EG zone of the trade's side). OANDA mid gold 2020 to 2026-11-21, $0.30 a round trip, month-sum t.

| Test | IS n | IS R after costs | OOS n | OOS R after costs | OOS before costs | won | month t | x2 cost |
|---|---|---|---|---|---|---|---|---|
| Z1 M5 -> M15 | 1,688 | -0.245 | 1,180 | -0.047 | +0.078 | 25 % | -0.68 | -0.171 |
| Z2 M15 -> H1 | 611 | -0.191 | 402 | -0.138 | -0.066 | 22 % | -1.62 | -0.211 |
| Z3 H1 -> H4 | 143 | -0.009 | 90 | -0.079 | -0.048 | 27 % | -0.51 | -0.110 |

Against the parent (all CHoCHs), out of sample: M5 -0.115 -> -0.047, M15 -0.189 -> -0.138, H1 -0.056 -> -0.079.
**Verdict: FAIL.** The zone condition keeps 72-74 % of the CHoCHs (H1 and H4 EG zones are many, so most heads touch one)
and lifts the two lower rungs a little, never above zero after costs; the H1 rung is worse. Being at an H1/H4 zone does
not turn the mechanical CHoCH-QM entry into an edge. The same years were read for the parent rule. No variant on these years.
