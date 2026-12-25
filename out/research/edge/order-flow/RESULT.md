# Result: order flow on gold and Bitcoin (25 Dec 2026)

**Verdict: FAIL, 0 of 14: no order flow signal pays its costs; as a filter on the gold breakout it leans the right way in both periods (t 1.218 out of sample) but does not prove it.**

Pre-registered in `PREREGISTRATION.md` (plan and code pushed before any flow data was downloaded; Amendment 1 pushed before any result). Every figure is in `result.json`, written by `run.mjs`. Paper research only: no live rule, size or stop changed.

**Not tested: the quote-size flow of gold and the Nasdaq (GQ, NQ; 7 of the 14).** The source gave about one file every three minutes. Holm still counts 14. So nothing here says anything about the Nasdaq. True COMEX / CME futures flow is paid data and was not used.

## Signals (R a trade; t on month sums)

| Market and flow | Signal | 2020-23: n, before costs (t), after | 2024 to now: n, before costs (t), after (t) | Double costs | Random entries | Beats | Pass |
|---|---|---|---|---|---|---|---|
| Gold, gold-token flow | S1 follow the flow | 971, +0.009 (+0.254), −0.123 | 875, +0.042 (+1.166), −0.020 (−0.527) | −0.081 | −0.064 | 35 of 40 | no |
| Gold, gold-token flow | S2 absorption | 622, −0.010 (−0.254), −0.148 | 570, +0.025 (+0.563), −0.044 (−0.989) | −0.114 | −0.068 | 27 of 40 | no |
| Gold, gold-token flow | S3 divergence at a new high / low | 2912, +0.019 (+0.837), −0.158 | 2540, −0.004 (−0.165), −0.091 (−3.356) | −0.177 | −0.064 | 2 of 40 | no |
| Bitcoin, its own flow | S1 follow the flow | 3938, +0.043 (+2.364), −0.102 | 2850, +0.051 (+2.396), −0.129 (−5.587) | −0.309 | −0.245 | 40 of 40 | no |
| Bitcoin, its own flow | S2 absorption | 134, −0.076 (−0.874), −0.197 | 165, −0.040 (−0.482), −0.187 (−2.204) | −0.334 | −0.237 | 29 of 40 | no |
| Bitcoin, its own flow | S3 divergence at a new high / low | 2813, +0.032 (+2.021), −0.173 | 2380, +0.009 (+0.357), −0.250 (−9.031) | −0.509 | −0.243 | 15 of 40 | no |

Following strong Bitcoin flow is right a little more often than chance in both periods (+0.043R and +0.051R before costs), and costs are three to four times larger than that.

## Flow of the last hour as a filter on the gold breakout

| Period | All breakouts | With the flow | Against the flow | Difference (t) |
|---|---|---|---|---|
| 2020-23 (flow from Aug 2020) | 747, +0.031 | 422, +0.005 | 190, −0.089 | +0.094 (0.883) |
| 2024 to now | 586, +0.159 | 393, +0.205 | 193, +0.067 | +0.138 (1.218) |

Net R a trade. The lean is not steady: with and against were level in 2023, 2024 and 2026; most of it comes from 2025 (looked at after the run). At this size it would take roughly twice as many trades, about six more years, to reach t 2. Skipping the trades against the flow would have kept about the same total from a third fewer trades, but that is a reading of the past, not a rule to switch on.

The breakout itself, unfiltered, on 2024 to now: +0.159R a trade after costs (n 586, t 3.014); 2020-23 +0.031R (n 747, t 0.65).

## Gold perpetual on Binance (about a year, reported, not tested)

| Signal | n | Before costs | After costs (t) |
|---|---|---|---|
| follow the flow | 617 | +0.035 | +0.004 (+0.107) |
| absorption | 275 | −0.007 | −0.037 (−0.539) |
| divergence at a new high / low | 869 | −0.039 | −0.074 (−1.936) |

## To repeat

`fetch.mjs <dir> btc | paxg | xauperp`, `prices.mjs <dir> xau | nas100`, optionally `hours.sh <dir>`, then `run.mjs <dir>`. The raw files stay out of git.
