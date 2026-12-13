# Nasdaq 100 time and behaviour study (10-13 Dec 2026)
Paper research only: nothing live changed. Plans were written before the runs (PREREGISTRATION*.md); results are in RESULT*.md. Scripts are in `scripts/` and were run in the session's layout (absolute paths, a scratch folder for the candle files, which are not kept here): fetch3y / fetch30 / fetch5old pull the OANDA candles through the site's candle service; run.mjs (3 years), run2.mjs (2007-2023 replication, forecast, rules), obs.mjs / obs2.mjs / objN.mjs (the Obsidian Nasdaq book and the NQ2 leads, rebuilt with the engine of `research/edge/nas100-systems-drawdown/study.mjs`; `studycopy.mjs` is that file with absolute imports and exported entry functions), and the rest for the later parts.

# Nasdaq 100: what three years (and sixteen) of data say, and how to use it (12-13 Dec 2026)
Parts: RESULT.md (3 years, time and behaviour), RESULT2.md (2007-2023 replication, range forecast), RESULT3.md (filters on Obsidian's Nasdaq book), RESULT4.md (where its record comes from, risk, the 09:00 UTC hour), RESULT5.md (step-down, the second book).

## What is solid
- The day's rhythm of movement (stable 2007-2026, correlation 0.95): the open is 1.65-1.78x an average half hour, the middle of the day about 0.8x, nights about 0.5x.
- Volatility clusters (autocorrelation of daily |move| about 0.2 at lags 1-5) and is forecastable: out-of-sample R^2 0.29 on the log range; typical error 33 %.
- Thursday is the widest weekday in both eras (+6 to +10 %).
- Obsidian's simulated 2026 trades match the desk's own replay (L9 desk +62.7R over 176 trades, engine +63.4R over 183).
## What is not there
- Direction by time of day, weekday, turn of the month, event days, or the day before: none replicated on 4,029 unseen days (Thursday, Monday, first 3 days: +1.9, +2.0, +1.8 bp, t about 0.4).
- Nine filter / sizing ideas on Obsidian's Nasdaq book: none passes.
## The book
- Obsidian Nasdaq (f1, L8, L9, M1): -40 / -61 / -9 / -25 / -73 R in 2020-24, +176 / +258 R in 2025-26. Chosen on 2026 data (repo notes: "a pick among 16.7 million combinations on one in-sample year"; 0 of 13 rules passed their 2021-24 holdout).
- NQ2 leads (l1, l5): the opposite: +83 / +113 / +27 / +126 / +139 in 2020-24, +46 / +7 in 2025-26; profit only from trades held over the 21:00 UTC break.
- Forward record (desk, since 3 Dec 2026, 8 live rules): 55 trades, +0.109R a trade, day t 0.77, first checkpoint at 150 trades (about 29 Dec at the current pace), second at 300 (about late January).
## Ways to improve, in order of value
1. Risk: at 0.5 % a trade the Nasdaq book would have lost 104 % of an account in 2020-24. A step-down (0.5 -> 0.25 % at 5 % drawdown -> 0.1 % at 10 %) cuts that to -21 % (max DD 34 %) and costs about 45 % of the 2025-26 gain. Fixed 0.25 % or 0.1 % are the simpler versions.
2. Run both books at half risk each: 2020-26 +192 % / max DD 19 % against +113 % / 132 % for the Nasdaq book alone at the same total exposure (both books are in-sample in their own eras).
3. L8: no entries in the 09:00-09:59 UTC hour (79 trades, -0.68R each; found on 2020-22, repeated on 2023-26; the NQ2 leads also lose there). Forward-test candidate.
4. NQ2 leads: no entries 04:00-10:59 UTC (they cannot reach the overnight break): weaker, 2 of 3 eras.
5. Use the volatility forecast for stops and size on discretionary trades and on the Markets page (stop 0.8 x forecast range keeps the stop-out rate level across calm and wild days: 28 / 27 / 20 % against 16 / 25 / 34 % for a fixed stop).
## Checked and cleared
- Live fills versus desk prices differ by up to 30 points, but the stop and target move by the same amount (stop distance 48.3 points both ways): a price-level difference between feeds, not slippage.
- Worth a look: in the live log's first days (30 Nov - 1 Dec, a small test account) the effective risk a Nasdaq trade was 0.5-3.0 % of the balance (median 1.5 %): a small account's minimum lot size makes the risk several times the nominal 0.5 %.

## Part 6: simple exposure rules, Nasdaq 100 daily 2007-10 to 2026-12 (plan: PREREGISTRATION4.md "Part 6"; code run2.mjs, extra 8)
- Where the return comes from: overnight (16:00 -> 09:30) +170 % log return, cash session +82 %; overnight positive in 17 of 20 years, cash session negative in 8 of 20.
- After costs (1 bp a change, 2 bp a night held = about 7 % a year financing): annual return / volatility / Sharpe / worst drawdown, whole period:
  always long 10 % / 23 % / 0.41 / 51 %; trend (above the 200-day average) 7 % / 16 % / 0.46 / 23 %; volatility-managed 11 % / 20 % / 0.51 / 43 %; trend + volatility 8 % / 17 % / 0.47 / 25 %.
  Before financing: 15 % / 23 % / 0.63 / 49 %; 12 % / 16 % / 0.72 / 22 %; 17 % / 20 % / 0.79 / 41 %; 14 % / 17 % / 0.75 / 23 %.
- Volatility-managed Sharpe against always-long by period (after costs): 0.25 vs 0.09 (2007-12), 0.65 vs 0.62 (2013-18), 0.75 vs 0.57 (2019-23), 0.47 vs 0.46 (2024-26): never worse, a clear gain in two of four.
- The trend rule halves the worst drawdown (51 % -> 23 %) and changes position 110 times in 19 years, for a lower return.
- These are the known risk-management effects, not an entry edge; they are the benchmark any Nasdaq rule has to beat.
