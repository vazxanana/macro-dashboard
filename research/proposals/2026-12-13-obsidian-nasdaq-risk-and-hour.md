# Proposal: how much the Obsidian Nasdaq book risks, and one hour to skip (13 Dec 2026)

From `research/nasdaq-time-study` (every plan written before its run; numbers in `RESULT3.md` to `RESULT5.md`, summary in `README.md`).
A proposal only (rule 3): nothing is changed until the owner decides. Paper research; no live setting was touched.

**Why it is asked.** The Obsidian Nasdaq book (f1, L8, L9, M1, rebuilt with the repository's own engine; it matches the desk's own
2026 replay) made -40, -61, -9, -25 and -73R in 2020-2024 and +176R and +258R in 2025 and 2026. The live set was picked "among 16.7
million combinations on one in-sample year" and 0 of 13 rules passed their 2021-2024 holdout (`research/edge/obsidian-holdout`), so
2025-26 is the window it was chosen on, not evidence. Market behaviour does not explain the swing (monthly rank correlation with the
month's volatility 0.07, with trendiness 0.16). The forward record (`obsidian-forward`, since 3 Dec 2026, eight live rules) stands at 55
trades, +0.109R a trade, day t 0.77; its first reading is at 150 trades (about 29 Dec).

**What risk a trade means for it** (the book's own daily results, resampled in 21-day blocks over 252 days, additive, 4,000 draws):

| Risk a trade | If the next year looks like 2020-24 | If it looks like 2025-26 | Pooled 2020-26 |
|---|---|---|---|
| 0.5 % | median -24 %, 56 % chance of a year below -20 %, 54 % of a 40 % drawdown | median +113 % | median +16 %, 74 % chance of a 20 % drawdown, 18 % of 40 % |
| 0.25 % | median -12 %, 55 % of a 20 % drawdown, 4 % of 40 % | +56 % | +8 %, 18 % of 20 %, 0 of 40 % |
| 0.1 % | median -5 %, no 20 % drawdown | +23 % | +3 %, none |

On the actual 2020-2024 sequence at 0.5 % the book would have lost 104 % of an account (maximum drawdown 132 %).

**The choices, none of them an edge** (all are risk controls; the owner decides):

(a) **Step the risk down with the book's own drawdown**: 0.5 % normally, 0.25 % from a 5 % drawdown, 0.1 % from 10 % (back up as the equity
recovers). On 2020-2024 it turns -104 % / 132 % into -21 % / 34 %; on 2025-26 it gives +119 % against +217 %: about 45 % of the good
years' gain is the price. Looser versions (10 % / 20 %: -23 % / 41 %; 15 % / 30 %: -30 % / 48 %). Thresholds were fixed before the run.
(b) **A lower fixed risk** (0.25 % or 0.1 %).
(c) **Run the NQ2 leads (l1, l5) beside it, each at half the risk**, the same total exposure as the Nasdaq book alone at 0.5 %: 2020-26 +192 %
with a 19 % maximum drawdown against +113 % with 132 %. The two books are slightly opposite (monthly correlation -0.20), but each is
strongest in the years its rules were found in (the NQ2 leads: +83 to +139R a year in 2020-24, +46R in 2025, +7R in 2026), so this is
diversification of two selection-biased books, not proof.
(d) **Leave it as it is** and let the forward record read at 150 and 300 trades.

**One hour to skip: L8 entries between 09:00 and 09:59 UTC.** 79 trades, -0.68R each (t -3.5); found on 2020-2022 (-0.76R, t -3.3) and
repeated on the unseen 2023-2026 (-0.63R, t -3.0); negative in each of the seven years; the NQ2 leads also lose at that hour (-0.52R, 39
trades) while earning +0.35R at other hours. It is a US-summer-time effect fixed to UTC (09 UTC in summer -0.62R over 91 trades, in
winter +0.02R) and the cause is not known. Skipping it removes 1.4 % of the book's trades and adds 53R across 2020-2026 (2020-23
-135.5R to -106.9R, 2024 -72.8R to -59.0R, 2025-26 +433.5R to +444.5R). **Evidence is post-hoc**: found in the data the book was chosen on,
the one cell of 90 (rule x hour / weekday / side) that repeated, 12 of 14 reversed. A forward-test candidate, not a proof. Skipping the NQ2
leads' 04:00-10:59 UTC entries (+75.6R in total) gained in two of three eras only.

**Not found.** Nine filter and sizing ideas from the volatility and time-of-day findings (wild days, calm days, hours, Thursday, release days,
the day after a big move, the prior day's direction, sizing by the forecast) did not improve it; the Nasdaq's weekday, turn-of-month and
day-after patterns of the last three years did not appear on 4,029 days of 2007-2023 (+1.9, +2.0, +1.8 bp, t about 0.4).

**One thing to check.** On the live log's first days (30 Nov - 1 Dec, a small test account) a Nasdaq trade risked 0.5-3.0 % of the
balance, median 1.5 %: a small account's minimum lot size makes the risk several times the nominal 0.5 %. Whether the live accounts still
size that way is a question for the owner.

**The owner's choice**: any of (a)-(d), the L8 hour (yes / no / only after the 150-trade reading), and the lot-size check.
