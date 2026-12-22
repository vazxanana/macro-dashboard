# V3 on years before its record: 2015 to 2020 (22 Dec 2026)

**Verdict: FAIL.** V3 does not hold up on the six years before its record: it loses at today's fixed costs and is about zero at costs scaled to price.

Pre-registration: `preregistration.md`. Code: `../v3-one-slot/run.mjs`, `report.mjs`. In R.

| | Trades | Mean | t | Total | Years above zero |
|---|---|---|---|---|---|
| All seven rules, main cost | 1,293 | -0.171 | -3.81 | -221 | 1 of 6 |
| All seven rules, cost scaled with price | 1,293 | +0.020 | 0.45 | +26 | 2 of 6 |
| All seven rules, no cost | 1,293 | +0.110 | 2.48 | +143 | 4 of 6 |
| Demo's five rules, main cost | 928 | -0.180 | -3.04 | -167 | 1 of 6 |
| Demo's five rules, cost scaled with price | 928 | +0.044 | 0.75 | +40 | 3 of 6 |

The same rules, settings and code make +0.361 a trade (t 8.03) on 2021-2026, the years V3 was built on.

- **The checks do not work there**: trades V3 takes beat the ones it refuses by +0.065 (t 1.29) at scaled cost and
  +0.097 (t 1.89) at the main cost. The mark was a t of 2.
- **Before costs there is a little** (+0.110, t 2.48), too small to pay for trading.
- No single rule has a t of 2 in both periods, with or without the checks (looked at afterwards).
- Limits: mid candles; a fixed cost is harsh on the old low prices, which is why the scaled cost is shown; markets change, so the past
  failing does not prove the future will. It does mean the 2021-2026 record cannot be taken as evidence of an edge.
- Only trades made after V3 was frozen (revision 043c34464cc5) can settle it: the paper record from now on, and demo fills.
