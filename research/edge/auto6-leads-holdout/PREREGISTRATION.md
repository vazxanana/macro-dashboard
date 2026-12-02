# The auto-researcher's 82 leads on a holdout, 2021-2024 (pre-registration, 2 Dec 2026)

Written and committed, with the frozen lead list `leads.json`, before any candle of the test window was read for these rules.
Owner, 2 Dec 2026: "Test in the last 4/5 years and see which ones survive, there's too much leads let's filter the bests".

## Question
Version auto-6 of the auto-researcher searches candles from 2025-01-01 on only. On 2 Dec 2026 (worker files saved 12:59 UTC: about
1.31 billion tries, 2.58 million checks) its report lists 82 leads (check n >= 100, t >= 2, Holm under 0.05 over every check made).
`leads.json` holds them exactly as the engine's `report()` returned them, named A01 to A82 in the report's order (by the 2025-now t).
By market and working timeframe: NAS100 M1 48, M5 22, M15 6, M30 1; gold M5 1, M30 1; USD/JPY H1 1; USD/CHF M5 1; USD/CAD M15 1.
Do the SAME frozen rules make money after costs on 2021-01-01 to 2024-12-31, years the search never read?

## Data
OANDA mid candles 2020-01-01 (warm-up, so a weekly zone has a year behind it) to 2024-12-31 through the site's candle service,
kept outside git: M5 for the five markets, and M1 for NAS100. The timeframe set is built the engine's own way (M15 = `build` of
M5, then `setOf`; W1 = `build` of M15; M5 and M1 added as read). If the M1 history cannot be read (fewer than 100,000 candles),
the 48 M1 leads are reported "not tested" and leave the Holm family.

## Method (the method of `obsidian-holdout` and `nas100-leads-holdout`)
The engine's own `simulate4` on each market's set; trades whose fill is in 2021-01-01 to 2024-12-31. Costs, a round trip:
- nas100: the demo's measured spread, 2.7e-5 x price, plus financing 0.62 points a night on buys.
- xau: $0.30, plus `council/fills.mjs` `FIN.xau.long` a night on buys.
- usdjpy 0.008, usdcad 0.00007, usdchf 0.00007 (ASSUMED, the toolkit's figure), each plus an ASSUMED 0.5 pip a night either side.
Nights and R as in `obsidian-holdout` (its `COSTS` shape, `runRule`, `monthT`, `holm` are imported, not copied).

## Tests
- **Survives (primary)**: mean R a trade after costs > 0 AND t of calendar-month sums >= 2, Holm over every lead tested at 0.05.
- **Held up (second tier, reported, never called a pass)**: mean R after costs > 0, month t >= 1, at least 3 of the 4 years
  positive after costs, still positive at twice the costs, and at least 100 trades.
- Everything else: **did not repeat**.
Reported for each lead, not judged: each year, before costs, twice the costs, win rate, trades.
Many leads are near-copies of one idea (48 on NAS100 M1): survivors are also listed by family (market, timeframe, trigger kinds),
and a family counts once, not once per copy.

## Reading
A survivor repeats on years its search never saw: a candidate for the broker's-ticks check and a forward record, never an edge.
"Held up" is a shortlist to look at, nothing more. A lead that did not repeat is closed on these years: no variant is tested on
them. 2021-2024 was a rising Nasdaq with a bear year (2022): a long-only lead that passes may be the market, so the side split is
reported. Mid candles flatter M1 rules with stops of a few points (`nas100-1m-exec`): an M1 survivor still has to pass at the
broker's own ticks. Nothing live changes from this study (the owner decides).
