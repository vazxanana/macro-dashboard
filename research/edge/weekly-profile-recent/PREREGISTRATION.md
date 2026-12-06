# Pre-registration: ICT weekly profiles on gold and the Nasdaq 100 CFD, 2024 onwards (5 Dec 2026)

Written and committed alone, before any candle was read for this study and before any result was computed.
Research only (CLAUDE.md rule 4): ICT stays a separate edge; nothing here touches the council, the ICT desk or any live job.

## Question

The ICT weekly profiles (`.claude/skills/ICT/SKILL.md` and the ict skill, section "Weekly profiles") say the week's low (high)
is often set early (Monday / Tuesday) by a raid on liquidity below (above) the previous week, and that a Wednesday raid of the
week's early extreme often reverses ("Wednesday reversal"). Do these, as mechanical rules, make money on spot gold (XAU/USD)
and the Nasdaq 100 CFD (NAS100) after costs and overnight financing, 2024 onwards?

Not a repeat of: `gold-week-raid` (a raid of last week's extreme at ANY time of the week, gold, target last week's 50 %,
2007-2026), `gold-monday-tell` (follow a big Monday), `gold-weekday` (day-of-week drift), `gold-week-exhaustion`,
`turnaround-tuesday*` (Monday close to Tuesday close on indices), `gold-weekly-open`, `holdout-weekly-fade`. New here: the
raid must fall on the profile's days (Monday-Tuesday, or Wednesday against the Monday-Tuesday range), the trade is held for the
rest of the week toward the far extreme, both markets, and 2024 onwards judged.

## Data

5-minute OANDA mid candles `[t, o, h, l, c]` (t = start, UTC) from the session candle cache (`<cache>/xau/5m-<year>.json.gz`,
`<cache>/nas100/5m-<year>.json.gz`), gold extended to 4 Dec 2026 with the extra file (`{t,o,h,l,c}`), cleaned with
`research/edge/gold-robust-search/search.mjs` `clean` (no weekend candles). Files stay outside git. H1 candles = 5-minute
candles grouped by UTC hour.

## Days and weeks (New York)

A trading day runs 17:00 New York to 17:00 New York (daylight saving per `research/edge/_lib/edgekit.mjs` `nyOffsetH`) and is
named by the date it ends on; a candle whose day would be a Sunday is Monday's, a Saturday one is dropped. A week = the Monday
to Friday days that share a Monday. The previous week's high / low (PWH / PWL) = the highest high / lowest low of every
5-minute candle of the previous week; used only when that week had at least 3 trading days. Friday's close = the close of
the last 5-minute candle of the week's Friday day (or the last day the week has). An H1 candle belongs to the day its start
falls in.

## Part 1: descriptive (no test)

For each complete week (all five days present): the weekday on which the week's high and the week's low were first set
(5-minute candles), in % of weeks, for all weeks, up weeks (Friday close above Monday's open) and down weeks, per market, for
2020-2023 and for 2024-01 to the end. Also: of the weeks with a Family A signal, how often the signal's sweep extreme stayed
the week's extreme.

## Part 2: the trades (one trade a week at most per rule; buys and sells both, reported apart)

Buffer b = one round-trip cost (gold $0.30; NAS100 2.7e-5 x price). Entry at the open of the H1 candle after the signal
candle (its first 5-minute open); no trade when that candle starts on Friday at or after 16:00 New York or in the next week,
when the stop distance is 0, when the one-round-trip cost is above 0.5R (same trades at twice the cost), or when the entry is
already at or beyond the target. Exits on 5-minute candles from the entry: the stop is checked first (a candle that reaches
both is a stop; a gap through the stop fills at the candle's open); the target fills at the target; else out at Friday's close.

**Family A: Monday / Tuesday raid of last week's extreme.** Buy: the first H1 candle of the week, starting in Monday's or
Tuesday's day, whose low is below PWL (the raid); then the first later H1 candle, at most 12 H1 candles after the raid and
starting no later than the end of Tuesday's day, that closes above PWL (the signal). Stop = the lowest low of the raid
candle to the signal candle minus b. Sell mirrors it at PWH. If both sides raid, the first signal of the week is the trade.
- A-T1: target = the far extreme of last week (PWH for a buy, PWL for a sell).
- A-T2: target = 2R.

**Family B (control, no raid): "the Monday-Tuesday extreme is in".** At the first H1 candle of Wednesday's day: buy when
Tuesday's day closed above the midpoint of the Monday-Tuesday range, else sell. Stop = the Monday-Tuesday low minus b (buy) /
high plus b (sell). B-T1: target = PWH (buy) / PWL (sell). B-T2: 2R. Reported beside A; not judged on its own.

**Family C: the Wednesday reversal.** Sell: the first H1 candle starting in Wednesday's day whose high is above the
Monday-Tuesday high (the raid); then the first later H1 candle, at most 8 H1 candles after the raid, that closes below the
Monday-Tuesday high (the signal). Stop = the highest high of the raid candle to the signal candle plus b. Buy mirrors it at the
Monday-Tuesday low. If both sides raid, the first signal is the trade.
- C-T1: target = the far Monday-Tuesday extreme (the Monday-Tuesday low for a sell, its high for a buy).
- C-T2: target = 2R.

Rules tested: A-T1, A-T2, C-T1, C-T2 on xau and nas100 = **8 candidate cells**; B-T1, B-T2 on both = 4 control cells. 12 in all.

## Costs

R = ((exit - entry) x side - cost - financing) / (|entry - stop|). Cost: gold $0.30 a round trip; NAS100 2.7e-5 x the entry
price. Financing, buys only: gold `FIN.xau.long` (council/fills.mjs) x the entry price x nights; NAS100 0.62 points a night;
nights = `nights(entry time, exit time)` from council/fills.mjs (22:00 UTC Monday-Friday rollovers, Wednesday counts three).
Sells pay nothing and are credited nothing. Every result is also given at twice the cost and twice the financing.

## Periods

D (discovery, chooses) = trades entered 2024-01-01 to 2025-06-30. C (confirmation, judges, never used to choose) =
2025-07-01 to the end of the data (gold 4 Dec 2026, NAS100 23 Nov 2026). Also reported, not judged: 2020-01-01 to 2023-12-31.

## Statistics

Per cell and period: n, net R a trade, gross R, win rate, calendar-month t (every month of the period counted, a month with no
trade = 0), buys and sells apart (n, net R), years. One-sided p from the month t (Student t, df = months - 1).

## Choice on D, judgment on C

1. **Carried to C**: a candidate cell (8) with, on D, n >= 15, net R > 0 after costs and month t >= 1.0. Nothing else is
   chosen; if no cell is carried the study FAILS.
2. **Holm** over the carried cells' one-sided C p values.
3. A carried cell **passes** when, on C: n >= 15; net R > 0 at the cost; net R > 0 at twice the cost; Holm-adjusted p < 0.05;
   its side-flipped twin (same entries and times, opposite side, the stop and target mirrored at the same distances) makes
   less net R than the cell; and its control (family B, same market, same target kind) makes less net R than the cell.
4. **Verdict**: PASS if at least one carried cell passes every line, else FAIL. 2020-2023 is reported with its sign and is not
   a gate. A PASS here would be a paper lead only, never a live rule (rule 3); the owner decides anything beyond research.

## Files

`study.mjs` (one run: `node research/edge/weekly-profile-recent/study.mjs <cache dir> <extra gold file>`), `result.json`,
`RESULT.md` (plain English; bold verdict line starting "**Verdict: PASS:" or "**Verdict: FAIL:").
