# Result: ICT weekly profiles on gold and the Nasdaq 100 CFD, 2024 onwards (weekly-profile-recent, 5 Dec 2026)

**Verdict: FAIL: one rule of eight was carried from 2024-01..2025-06 (gold, Monday / Tuesday raid of last week's low or high, 2R target) and on 2025-07..2026-12 it made +0.067R a trade after costs (n 33, month t 0.28, Holm p 0.39); no weekly-profile rule holds on gold or the Nasdaq 100.**

Pre-registration: `PREREGISTRATION.md`, committed alone (d4a073dc7a) before any candle was read. Script: `study.mjs`
(`node research/edge/weekly-profile-recent/study.mjs <cache dir> <extra gold file>`, about 3 seconds). Numbers: `result.json`.
Research only (rule 4): ICT stays a separate edge; nothing here touches the council, the ICT desk or any live job.

## What was tested, in plain words

- **A, the Monday / Tuesday raid.** On Monday or Tuesday (New York days), price dips under last week's low (or above last
  week's high), then an hourly candle closes back inside last week's range. Buy (sell) at the next hour's open, stop just beyond
  the raid's extreme, held to Friday's close unless the stop or the target comes first. Target T1 = last week's far extreme,
  T2 = twice the risk.
- **B, the control with no raid.** At Wednesday's first hour, buy if Tuesday closed in the upper half of the Monday-Tuesday
  range (the "low of the week is in" profile), else sell; stop beyond the Monday-Tuesday extreme; same targets and Friday exit.
- **C, the Wednesday reversal.** On Wednesday price runs above the Monday-Tuesday high (or below its low), then an hourly
  candle closes back inside: sell (buy) the next hour, stop beyond the run's extreme, target the far Monday-Tuesday extreme (T1)
  or 2R (T2), out at Friday's close.

Costs: gold $0.30 a round trip, NAS100 2.7e-5 x price; buys pay overnight financing for every night held (Wednesday counts
three), which matters here because the trades hold for days. Everything again at twice the cost.

## Part 1: on which day the week's high and low are set (descriptive)

Complete weeks, % of weeks; "up week" = Friday's close above Monday's open.

| Market, period | weeks | low on Mon / Tue / Wed / Thu / Fri | high on Mon / Tue / Wed / Thu / Fri |
|---|---|---|---|
| Gold 2020-23, all weeks | 198 | 32 / 10 / 17 / 16 / 25 | 26 / 13 / 13 / 16 / 32 |
| Gold 2024 onwards, all weeks | 145 | 40 / 13 / 18 / 12 / 17 | 22 / 14 / 14 / 15 / 36 |
| Gold 2024 onwards, up weeks | 82 | 66 / 13 / 15 / 5 / 1 | 2 / 6 / 12 / 21 / 59 |
| Gold 2024 onwards, down weeks | 63 | 6 / 13 / 22 / 21 / 38 | 48 / 24 / 16 / 6 / 6 |
| NAS100 2020-23, all weeks | 200 | 36 / 13 / 10 / 18 / 24 | 17 / 19 / 14 / 14 / 38 |
| NAS100 2024 onwards, all weeks | 144 | 34 / 17 / 15 / 7 / 27 | 17 / 10 / 19 / 17 / 36 |
| NAS100 2024 onwards, up weeks | 84 | 54 / 21 / 18 / 6 / 1 | 5 / 6 / 13 / 19 / 57 |
| NAS100 2024 onwards, down weeks | 60 | 7 / 12 / 10 / 8 / 63 | 35 / 15 / 28 / 15 / 7 |

The profile's picture is real **in hindsight**: in an up week the low comes on Monday or Tuesday about 75-80 % of the time, and
the high on Thursday or Friday about 75-80 %; down weeks mirror it. But that needs the week's direction, which is only known
on Friday. Without it, the week's low is on Monday in 34-40 % of weeks and the high on Friday in about 36 %: Monday and Friday
are simply where the week's ends sit most often.

**The Monday / Tuesday raid is usually not the week's low (high).** When Monday or Tuesday took last week's low (high) and an
hour closed back inside (family A), the raid's extreme stayed the week's extreme in only 21-30 % of weeks on gold and 15-16 % on
the Nasdaq (2024 onwards; 21-24 % in 2020-23). In most weeks price came back through it later.

## Part 2: the trades

Net R a trade after costs and financing; month t = calendar-month t. D = 2024-01..2025-06 (chooses), C = 2025-07..end (gold to
4 Dec 2026, NAS100 to 23 Nov 2026; judges). The flipped twin takes the same entries on the opposite side.

| Cell | 2020-23 n | net R | month t | D n | net R | month t | C n | net R | month t | C at 2x cost | C flipped twin | C buys n / net | C sells n / net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| gold A-T1 | 98 | +0.175 | 0.53 | 33 | +0.542 | 0.80 | 33 | +1.197 | 1.39 | +1.163 | +0.099 | 19 / +0.180 | 14 / +2.577 |
| **gold A-T2 (carried)** | 98 | +0.167 | 1.11 | 33 | +0.264 | 1.08 | 33 | +0.067 | 0.28 | +0.043 | -0.035 | 19 / -0.392 | 14 / +0.690 |
| gold B-T1 (control) | 136 | -0.099 | -1.41 | 52 | +0.174 | 1.32 | 48 | -0.231 | -2.24 | -0.240 | +0.125 | 18 / -0.212 | 30 / -0.243 |
| gold B-T2 (control) | 205 | -0.042 | -0.63 | 75 | +0.153 | 1.23 | 75 | -0.080 | -0.67 | -0.093 | +0.168 | 35 / +0.038 | 40 / -0.182 |
| gold C-T1 | 125 | +0.182 | 0.70 | 43 | -0.496 | -2.24 | 43 | -0.324 | -1.37 | -0.364 | -0.181 | 22 / -0.230 | 21 / -0.422 |
| gold C-T2 | 125 | -0.123 | -1.08 | 44 | -0.367 | -1.89 | 43 | -0.149 | -0.79 | -0.187 | +0.130 | 22 / -0.252 | 21 / -0.041 |
| NAS100 A-T1 | 103 | +0.306 | 0.80 | 34 | -0.201 | -0.48 | 31 | -0.435 | -1.63 | -0.445 | -0.910 | 17 / -0.494 | 14 / -0.363 |
| NAS100 A-T2 | 103 | +0.196 | 1.23 | 34 | -0.340 | -1.50 | 31 | +0.161 | 0.53 | +0.152 | -0.429 | 17 / -0.109 | 14 / +0.489 |
| NAS100 B-T1 (control) | 125 | -0.121 | -1.33 | 49 | +0.094 | 0.57 | 49 | -0.208 | -2.39 | -0.212 | +0.031 | 27 / -0.076 | 22 / -0.370 |
| NAS100 B-T2 (control) | 205 | -0.065 | -0.88 | 75 | +0.051 | 0.37 | 73 | -0.152 | -1.39 | -0.157 | +0.067 | 43 / -0.071 | 30 / -0.268 |
| NAS100 C-T1 | 118 | -0.252 | -1.50 | 44 | -0.378 | -1.32 | 44 | +0.182 | 0.55 | +0.167 | -0.760 | 18 / +0.701 | 26 / -0.176 |
| NAS100 C-T2 | 119 | +0.027 | 0.23 | 44 | -0.177 | -0.83 | 44 | +0.073 | 0.28 | +0.057 | -0.309 | 18 / +0.594 | 26 / -0.288 |

**Judgment.** Only gold A-T2 met the discovery bar (n >= 15, net > 0, month t >= 1.0 on D). On C it stayed positive (+0.067R,
+0.043R at twice the cost) and beat its flipped twin and its no-raid control, but month t 0.28 and Holm p 0.39 are far from the
bar (0.05). Its buys lost on C (-0.39R) while its sells won (+0.69R): the two sides of the "same" profile disagree.

**The large far-target numbers are a few trades.** Gold A-T1 shows +1.20R a trade on C, but it wins only 21 % of the time and
two trades (the weeks of 20 Oct 2025, +16R, and 9 Nov 2026, +18R) carry it; without its three best trades it is -0.17R on C,
-0.17R on D and -0.28R in 2020-23, and its month t never reaches 1.4. It was not carried (D month t 0.80). Long-shot targets
across the week on a market that moved as much as gold did in 2025-26 give this shape by chance; the flipped twin also made
+0.41R in 2020-23.

**The Wednesday reversal (C) loses on gold** in D and C at both targets; on the Nasdaq it lost on D and 2020-23 and was
slightly positive on C (not carried, and its 2020-23 T1 was -0.25R). **The no-raid control (B) loses on C on both markets**,
so "the Monday-Tuesday extreme is in" has no edge on its own either.

## What it means for the owner

The weekly-profile day counts in the ICT material describe how weeks look after the fact. Traded as rules, a Monday / Tuesday
raid of last week's extreme, a Wednesday reversal, or simply betting that the Monday-Tuesday extreme holds, none makes money
on gold or the Nasdaq 100 since 2024 after costs. The raid of last week's low on Monday or Tuesday stays the week's low only
about one week in four (one in six on the Nasdaq). Nothing to add to any desk; no proposal.

Not covered: the material's own advice to combine the profile with a higher-timeframe key level, the calendar (news days) and
SMT; this study tests the timing alone. Results agree with `gold-week-raid` (the raid of last week's extreme at any time of
the week, FAIL).
