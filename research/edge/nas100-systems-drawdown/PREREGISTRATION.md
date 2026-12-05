# The Nasdaq systems we run: levers that cut the drawdown without touching the entries — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner, 5 Dec 2026: "find how to improve the ones we already have or
reduce the drawdown, focus only on nasdaq and gold". This study is the Nasdaq half. PROPOSALS ONLY (rule 3): nothing live changes.

Doubt written first: every rule below was chosen by a search, most of them on 2025-2026, which is the confirmation window C here;
the Obsidian Nasdaq rules failed their 2021-2024 holdout. A lever is judged as a PAIRED change (the same trades with and without
it), so the rules' own selection bias touches both sides, but a book that only earns in C can make any lever look good or bad there.

## The two books (entries frozen, imported, never edited)
- **Book N (the NQ2 desk / Nasdaq demo job)**: l1 and l5 (`council/edge-desks-2.mjs` `NQ1_LEADS`, H1), read like
  `research/edge/nq1-leads-exec/orders.mjs` `orders()` (the engine's `simulate`: market at the next H1 open, ATR stop, target on the
  fill candle allowed, time exit after `hold` candles, the cost skip), one position at a time a rule.
- **Book O (the live Obsidian Nasdaq rules)**: f1 (`nas100-eg15-exec` RULES, M15), L8 (`nas100-leads-exec` RULES, M5 + M30 context),
  L9 (`OBS_NEW`, M5) and M1 (`OBS_QM`, M5 + M15, the engine's `simulate7`), the rules the live account sends today (owner settings
  of 2 Dec: q1, q2, q3, n2, f2 off; `PAPER_ONLY` l6, l10-l13), with the live filters of `council/live-obsidian.mjs`: no Nasdaq fill at
  20:00-23:59 UTC (`NAS_LATE`) and no f1 fill in the 06 UTC hour (`F1_SKIP_HOURS`). Entries, stops, targets and time limits are the
  engine's `simulate4` / `simulate7` (a check: with no lever the study's own loop gives exactly the engine's trades), one at a time a rule.
- Candles: OANDA mid M5 NAS100 2019-2026 from the research cache (`nas100-recent-search` `load`, its `clean()`), higher timeframes
  built with the engine's `build`. Every trade is 1R of risk; book figures add R across rules (equal risk a trade, as the live account).

## Costs
`obsidian-holdout` COSTS.nas100: a round trip of 2.7e-5 of the price, a buy's financing 0.62 a night (`council/fills.mjs` `nights`);
twice both reported (T2). The engine's skip of a stop under twice the cost stays.

## Periods
Discovery D = fills 2024-01-01 to 2025-06-30 (levers' settings are chosen here only); confirmation C = 2025-07-01 to the last candle
(judged here only, never used to choose); 2020-2023 reported (rule 4), never used to choose.

## Measures (per book and period; trades ordered by exit time)
n, net R total and a trade, calendar-month t (month sums by fill month), max drawdown in R (peak to trough of the cumulative net R),
longest losing streak (trades in a row with net R < 0), worst calendar month and worst UTC day (R), buys and sells apart, and
Calmar = net R total / max drawdown.

## The levers (none changes an entry signal)
Each lever has its settings fixed here; one setting a lever and book is chosen on D by the highest Calmar on D. A lever whose chosen
setting does not beat the book's own Calmar on D is dropped (reported, not judged).
1. **Daily loss stop**: no new fill in a UTC day once the book's trades closed that day sum to -X R or worse; X in {2, 3, 4}.
2. **Weekly loss stop**: the same over the week from Monday 00:00 UTC; Y in {4, 6, 8}.
3. **Cap on open positions** in the book: a new fill is skipped while K positions are open; K in {1, 2, 3} (book N: K = 1 only).
4. **Stop toward profit** (rule 1: a stop may only move toward profit): once a candle's best price reaches the trigger, the stop moves
   from the next candle on: BE1 = to the fill after +1R, BE2 = to the fill after +2R, LK = to +1R after +2R. Not applied where the
   trigger is at or beyond the rule's target.
5. **Partial exit**: half the position closed at +1R or +1.5R (a resting order; the stop is checked first on a candle that holds both),
   the rest unchanged; settings {1, 1.5}.
6. **Shorter time exit**: `hold` x 0.5 or x 0.75 (candles of the rule's own timeframe).
7. **US release days**: no new fill on a UTC day with a US CPI, payrolls or FOMC release (`research/edge/vb-news-days` `releases()`
   over `council/consensus-history.json` and `council/events.mjs`). One setting.
8. **Day of week**: skip the book's weekday (UTC, by fill) with the lowest net R a trade on D, only if that is below zero. One setting.
9. **Risk scaling**: half risk on a new trade while the sum of the book's last N closed trades is below zero; N in {10, 20, 40}.
Levers 4-6 change exits; with an earlier exit the rule can take a later signal it skipped before (one position at a time), so those
are re-run through the entry loop, not patched onto the old trade list. Levers 1-3, 7-9 act on the book's trade list in time.

## Tests on C (fixed now)
A lever **holds** when on C, against the same book without it: (a) Calmar at least 1.10 x the baseline's, (b) max drawdown no larger,
(c) the paired calendar-month difference of net R (lever minus baseline) has t > -1.0 (it does not cost a clear amount of R), and
(d) on 2020-2023 its max drawdown is no larger than the baseline's. A lever **raises net R** only when the paired month-difference t
on C gives a one-sided Holm p < 0.05 over every lever judged on C (both books). Placebo for the skip levers (1, 2, 3, 7, 8, 9's
half-sizing): the same number of trades skipped (or halved) at random, 500 draws; the share of draws with a Calmar on C at least the
lever's is reported. Side-flipped twins are not meaningful for a lever on a fixed entry book and are not run. Also reported, not
judged: the overlap of l1 and l5 (positions open together, correlation of daily R, losing days in common, the drawdown of the book
against each rule alone), and the risk a trade at which each book's worst drawdown 2020-now stays within the live day stop of 20 %.

A proposal file in `research/proposals/` is written only for a lever that holds. **Verdict**: PASS when at least one lever holds on
a book, FAIL when none does.
