# Studies, forward records and the auto-researcher

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## NQ open run regime tags (8 Nov 2026, from the regime-switch study's proposal)
`council/regime.mjs` (pure, tests/nq-regime.test.mjs checks it against research/edge/regime-switch run.mjs on all 1,869 study trades):
every live NQ New York open run record (research.json `nq-nyflip-<day>`) gets `regime: { trend, ts, trendAsOf, meta, metaN, on, cut }`
at entry: TREND = NAS100 6-month trend strength |ln(C/C-126) / (sd x sqrt 126)| from OANDA daily closes (`/md/bars?sym=nas100&tf=1d`,
candles closed before the entry, weekend stubs dropped), META = the stream's own net R over the 365 days before. User rule
`nq-regime-shadow` (`config.nqRegimeShadow = { trendMin: 0.295 }`, the study's frozen cut): when |TS| >= 0.295 a paper copy of the
trade is pushed as `nq-nyflipt-<day>` (session `nyflip-trend`, `shadow: true`, `blockedBy ['regime-shadow']`, `of: <live id>`),
managed by the same nq-open loop. The live rule is untouched (the test pins its block by sha256). The shadow never alerts or gets a
futures ticket (`alertable` skips research shadows), is not "our system" on the page (`nqSys` / `nqLive`), and lands in the week
report's shadow book as "NQ open run, trend-on only (shadow)"; `snapshot.nqRegime` carries the latest tag, shown on the NQ card.
**12 Nov 2026, defect found, fix proposed (item 50)**: the open-trade loop (`for (const r of openNq)`, OUTSIDE the pinned push)
reads `r0 = |entry - stop|` on every run, and the `nq-runner` trail moves `stop`, so after a trail move (from the next run on) a
trailing-stop exit books about +1.00R whatever the profit, a time exit is divided by the larger distance, mfe stops growing,
and the trail's new stop `entry ± (mfe − 1) x r0` jumps past the rule's level (it can be put next to the price). The records
carry no `r0` / `stop0`. Effect so far: none (no `nq-open` record in research.json's whole history ever had `trailMoved`; the
only two runner records, 9 Nov, stopped at −1.05R); `research/replay-2w.json` rows come from another program that keeps the
opening stop and are unaffected. The fix (stamp the opening risk as a new field `r0`, from `tp1` / 2 for a record already
trailed) changes where the trail puts the stop, so it was a proposal (`research/proposals/2026-11-12-nq-open-r0.md`); **applied 18 Nov
2026** (owner: "do all"): the loop stamps `r0` before its trail can move the stop. Never compute an NQ open-run R from the current stop. Test: `tests/nq-open-r0.test.mjs` (lifts the loop from the trader's text).

## Council → Research, folded (20 Nov 2026)
Display only. The Analyst's weekly brief (`analysis/latest.md`) and the Coach's latest AI review (`reviews/latest.md`) were drawn open
and made the Research pane about 17,000 px tall at 1440 px. `mdFold(html, box)` (next to `md()`) wraps each `## ` section of the
rendered markdown in `details.c-mdf` (summary = the heading, 44 px; the title and the lines before the first section stay open);
open state is kept in memory for the visit (`MDF`). "Ready right now" (`#ms-c-ready`) shows six rows and "Show all n" (`.c-rbtn`,
`RDY_ALL`, memory only). Research pane 17,094 → about 5,000 px; the Analyst card 13,791 → 1,245 px. Test: `tests/qa-sweep.test.mjs`.

## What to expect (8 Nov 2026, owner: what each live system should do, and when a forward record can be judged)
`council/expect.mjs` (pure) + `council/expect-base.json` (built by `research/edge/expectations/build.mjs` from the untouched-data studies'
own per-position records: gold-systems-oos 2006-17, nq-open-oos 2004-22, replica-oos 2017-22, ict-oos-2008, mosha-oos 2006-17, the
robustness rebuild for the momentum pullback, crypto-trend-decay). The Trader writes coach.json `expect` with the decay block every 6 h (`buildExpect(cj.decay)`;
kept through the daily Coach rewrite): per system R a trade with the 5–95% band of the estimate, what one year of trades can show, the
drawdown band (decay-base `mcDD` MC95 to the worst drawdown on untouched data), trades until t ≥ 2 at the honest edge and at the backtest
edge (cap 2 years; > 50 years = "cannot be proven"), the regime note, and the forward record (decay `fwd`) placed against its band from
10 trades (`out`: above / below). Card `#ms-expect` (research pane, next to `#ms-decay`; `<style id="ms-ex-css">` + `<script id="ms-ex-js">`,
phone blocks under 760 px); the daily digest (`expectLine` in `waiting()`) names a live system only when it leaves its band. Expectations
only: never a rule, size or filter. Tests: `tests/expect.test.mjs` (maths against each study's result.json, digest, trader and page wiring).
Since 11 Nov 2026 every gold buy in these figures is after overnight financing (the four long-only gold systems, and the buys of the replica, Mosha BO and the momentum pullback) and five systems are marked shadow (sections "Supported book, financing" and "Financing, the rest").
**Every unit of the trend legs (12 Nov 2026, item 42 approved):** Gold trend and Gold trend fast come from the book study's unit
records (`research/edge/supported-book/legs.json`) through that study's own `positions()` (imported): net of $0.30 a unit and
financing on EVERY unit at its own entry and risk, and a window holds the positions CLOSED in it (`cut` by `day`, the study's
rule): gtrend +0.313R a position (n 74, t 1.20; was +0.398 / 75 / 1.49), gtrend5 +0.211R (n 128, t 1.17; was +0.289), equal to
`supported-book/result.json` `W1` `bySystem` (tested). Of gtrend's 0.085R drop about 0.040R is the add's financing and 0.045R the
close-day window (one Dec 2017 winner closed in 2018). expect-base `fin.everyUnit`, `units`; the line reads "a position after
financing on every unit"; the page's footnote and Per trade cell say so. geg (no add), gtl and the rest unchanged. **The decay
baselines were not changed**: their 2018-26 records (`decay-monitor/positions.json`, from the robustness rebuild whose bytes are
the Academy's) carry no add entry, so Gold trend / fast baselines still charge the first unit only (an understatement of the add's
share, roughly 0.03-0.04R a position judging by the 2006-17 figures).
Re-run the build after a study changes.

## Research ledger (8 Nov 2026, owner: ~20 pre-registered studies in two days, seen only through PR history)
`council/research-ledger.mjs`: one row per study in `research/edge/<topic>/` with a `result.json` or `RESULT.md` (the folders
`research/edge/build.mjs` publishes) → `{ topic, name, title, built, first, verdict, headline, systems, pr, cites, prereg, report, link }`.
`verdict` (pass / fail / inc) and `headline` are the Edge lab's own reading of the study (`research/edge/verdict.mjs` `studyVerdict`:
result.json `verdict`, else the RESULT.md "Verdict" line, else the candidates table; the ledger adds the opening sentence or a
"Numbers only" note where that leaves nothing), so ledger, digest, week pane and /edge-lab.html say the same thing; `systems` from
the topic / title (the result.json `system` line names data too), `cites` = the PRs the RESULT.md names, `pr` + `first` = the squash-merge
that landed it (git log where the checkout has history — a shallow clone's boundary commit is refused — else the GitHub commits API
once per new study, read only),
`built` = result.json `built` / `at` / `generated` or the report title's date. Written to council-data `research/ledger.json`
(`{ at, count, byVerdict, rows }`, newest first, only on a change) by council.yml every 3rd round and by `research-ledger.yml` on every
push to `research/edge/**`, so the site has it at `/cdata/research/ledger.json` the day a study lands. Readers: the daily digest
(`researchLines`: "New study: <name> — <headline>" on the day a study lands, a "Research this week" block in the Sunday preview, which
may run to 18 lines), the week pane's **Studies** card (`#ms-wk-studies`, `MS_WEEK.studies(ledger, from, to)`, each row a link to
`edge-lab.html#<topic>`), and `edge-lab.html`, where `#<topic>` opens that study's row (candidates unfold, scrolls under the sticky
bar, `.row.hit`; `hashchange` re-targets). Paper only; it reads the studies' words and changes nothing. Tests:
`tests/research-ledger.test.mjs` (a row for every committed study, the statement parser, digest lines, the ledger file, wiring).
`node council/research-ledger.mjs <dir> --dry` prints the rows.

## The US 10-year regime table and gold (19 Nov 2026, owner: "use the other documents too, keep going")
`research/edge/yield-regime/` (PREREGISTRATION.md committed first; `run.mjs`, RESULT.md, result.json). The owner's macro rule
book's "primary gauge": the 10-year's speed and direction (fast = 25 bp in 2 weeks or 50 bp in 4; slow = 25 bp over 6 weeks) and
"why it moves" (2-year-led vs term premium), against gold's next 20 sessions from the weekday after (yields known by then),
1,033 weekly readings 2007-26. **FAIL, 0 of 3** (Holm; same sign in 2007-16 and 2017 on required): rising fast +0.40 % (n 82,
t −0.23, not bearish), falling slowly +0.96 % (n 131, t 1.07), term premium vs 2-year-led t 0.18 (flips between halves); all
weeks +0.52 %. Falling yields lean gold-up in both halves, at t near 1. Live reading `research-watch.mjs` `regimeCheck` (classes
as the study's `classOf` / `whyOf`, a test compares) in "Your research, applied" with each class's record beside it; it changes
no score, call or trade. Tests: `tests/yield-regime.test.mjs`.
## Research candle clock (10 Nov 2026, owner: "the highest-priority task of this phase")
The HistData M1 research files (council-data `research/candles/*`) were read on three different clocks. The pre-registered audit
`research/edge/histdata-clock/` (PREREGISTRATION.md first, then `run.mjs`: release minutes, hourly returns against OANDA H1 for every
week, the weekly reopen, raw-file artefacts; 11 symbols, 2018 to Oct 2026) settled it: **New York time in 2018; from 2019 UTC−5, and
UTC−4 while Europe is on summer time** (4,755 of 4,755 decisive OANDA weeks, 327 of 327 in the US / Europe mismatch weeks; 2,191 of
2,195 release minutes; 73 of 99 symbol-years pass every strict criterion, 26 stay UNCERTIFIED and none points to another rule).
- **One converter**: `council/histdata.mjs` (`histStampUtc`, `histToUtc`, `histOffsetH`, `nyOffsetH`; pure, no imports, nothing live
  reads it). `tests/histdata-clock.test.mjs` proves it equals the audited rule for every label hour, checks 10 real release windows
  (`tests/fixtures/histdata/`) and FAILS on any file in research/, academy/, ict/, council/, scripts/, api/, ml/ that converts a
  HistData label by itself. A new loader imports the converter. The one listed exception is live code: `ict/replay.mjs` line 95 (line 79 on 10 Nov)
  (a dead EUR/USD / GBP/USD back-fill branch; docs/owner-decisions.md item 21).
- **What was wrong**: "EST without daylight saving" (label + 5 h; most ICT studies) is an hour late all of Europe's summer; New York
  time for every year (gold-systems, robustness, timing, costs, NQ open-run) is an hour early from 2019 in the weeks the US is on
  daylight time and Europe is not (2nd to last Sunday of March; last Sunday of October to 1st Sunday of November).
- **Re-runs** (no rule, parameter, filter or cost changed; a control run of the old loader on today's code was made for each, so the
  clock's effect is separated from code drift): the before → after table of every study is in `research/edge/histdata-clock/RESULT.md`;
  each re-run study's RESULT.md has a pointer under its title and a dated last section "Clock correction (10 Nov 2026)". One
  pre-registered verdict changed (ict-variants: one of nine now passes, not strong; owner item 20). Studies not re-run say so in the
  same place (owner item 23).
- **Academy**: `docs/academy/DATA-CLOCK.md`. **Baselines** `council/decay-base.json`, `council/expect-base.json`,
  `council/event-base.json` were rebuilt with their own scripts in one commit (owner item 19). Stale caches (`*-m1.bin`,
  `xau_m1.bin`) made before 10 Nov hold old times: delete them before any re-run.

## Edge review, and the trend-breadth / financing study (11 Nov 2026, owner: "now our edges, we need more improvement so we start make money")
An evidence review, a ranked plan and one study; no live rule, size, filter, stop or council member changed. The owner's
document is `research/proposals/2026-11-11-edge-review.md` (one row per system, where the R goes, five actions, five
decisions). What it found, from council-data of 11 Nov and the committed studies:
- **No system has an out-of-sample t of 2 after costs.** Nearest: Gold trend (+0.49R a position on 2006-17, n 75, t 1.77),
  Gold trend fast (+0.37R, n 129, t 1.92), Gold daily engulf (+0.19R, n 256, t 1.89). Flat or negative out of sample: H4
  trendline, Mosha BO, replica, momentum pullback, NQ open run, ICT A-setups. Forward: 5 main-system trades, −2.05R gross.
- Costs took 157R from the shadow book in eleven days (804 trades, +133.0R gross, −24.2R net). The replica's forward paper
  trades on ten markets: 568 closed, −0.08R a trade before costs; their demo copies fill 0.08R worse (n 121, t 3.9).
- `research/edge/honest-book` (7-8 Nov) was never put to the owner as a decision: it is decision 1 of the proposal (live
  paper book = Gold trend + Gold daily engulf, the rest as shadows). Not added to `docs/owner-decisions.md` here (other
  work was renumbering nothing but adding items the same day): add the proposal's five decisions there as new items.
- Seen and reported, not acted on: a 10-lot gold buy on the Replica demo account (closed 11 Nov 13:37 UTC, −$4,427) that
  is not in the mirror's records (the mirror's cap is 5 lots); the day's loss stop then refused the replica copies.
**`research/edge/trend-breadth/`** (PREREGISTRATION.md committed first; `run.mjs`, RESULT.md, result.json):
- **Part A, financing** (accounting, no rule tested). No cost model in the repository counts overnight financing
  (`council/fills.mjs` and the studies count spread and slippage). The demo broker charges a long gold position 5.903 pips
  of 0.1 a night (`ctrader/symbols.json`; the demo deals show −$0.59 an ounce a night), about 0.0148 % of price, 5.3 % a
  year. On the recorded positions of `gold-systems-oos`, untouched 2006-17, first unit only: Gold trend +0.489R → +0.398R
  (t 1.77 → 1.49), Gold trend fast +0.372R → +0.289R (t 1.92 → 1.53), daily engulf +0.186R → +0.141R (t 1.89 → 1.46),
  H4 trendline +0.048R → +0.013R (t 0.83 → 0.23: "does not survive at today's rate" by the pre-registered reading). About
  2.8R a year across gtrend, geg and gtl; with the add unit the trend legs pay about a third more. The broker's past rates
  are not known (a half-rate column is shown). Adding financing to `fills.mjs` / `expect-base.json` is a proposal, not done.
- **Part B, breadth: harness not validated, nothing interpreted.** The live Gold trend rule on the council's daily candle
  cache (four pre-registered sets: other metals, 17 equity indices, energies and agriculturals, currency majors both
  sides; monthly-sum t, Holm). The parity gate on gold passed on 2006-17 (72 positions against 75, gross +0.517R against
  +0.506R) and missed on 2018-26 (+1.644R against +1.347R; the gate allows 0.15R). Cause (post-hoc): the live rule buys
  again INSIDE a day after a stop-out while the last closed day is still an unused breakout (nine such positions in
  2018-26, eight losers); daily candles cannot place them, so a daily harness flatters the rule. The four sets' figures
  are in result.json under `uninterpreted`; never quote them as a finding. A real breadth test needs hourly candles and
  its own pre-registration (done the same day: `trend-breadth-h1`, section "Book study" below). **Any daily-candle replay of gtrend / gtrend5 has this bias.**
- To repeat: `node research/edge/trend-breadth/run.mjs fetch <dir>` (git show from `origin/council-data`, no network), then
  `… full <dir>`. Tests: `tests/trend-breadth.test.mjs`.

## Book study: the supported book as a book, the add, and trend breadth on hourly candles (11 Nov 2026, owner: "we need more improvement so we start make money")
Three pre-registered studies on the book the owner approved that day (Gold trend + Gold daily engulf). Research only: no
live rule, size, filter, stop, config or council member changed. The owner's document is
`research/proposals/2026-11-11-book-study.md` (one decision: `docs/owner-decisions.md` item 42). All three verdicts are
FAIL or "nothing to change": **never quote the book as proven, never call it an edge.**
- **`research/edge/supported-book/`** (PREREGISTRATION.md first; `run.mjs`, `legs.json`, RESULT.md, result.json). The
  committed `gold-systems-oos` engine (not edited) run once more on the same candles; its unit-level output for `gtrend`,
  `gtrend5`, `geg` is `legs.json` (963 units: fill, close, entry, r0, gross R, `of` for an add), gated against all 813
  committed positions (0 mismatches). Book = daily series booked on the close day, fixed 1R a unit, $0.30 a unit and
  **financing on every unit** by `council/fills.mjs` `nights` x `FIN.xau.long` (imported). One question: on untouched
  2006-07 to 2017-12, is the two-system book's t on daily book R at least 2 (both halves positive, positive at x2 costs)?
  **FAIL on the t: +59.3R, +5.16R a year (330 positions, t 1.86; 90 % bootstrap +0.3 to +10.3R a year)**; halves +55.3R
  (2006-11) and +4.0R (2012-17); x2 costs +48.7R. Worst drawdown 19.8R closed / 22.1R marked to market, from March 2014,
  not regained by the end of 2017 (988 weekdays); worst year 2013 −8.1R; 6 of 12 years positive; a unit open on 37 % of
  weekdays; the legs' daily correlation 0.01 (monthly 0.21). Financing took 20.5R (1.8R a year): the t is 2.43 without
  it and 2.15 at half the rate. With every unit charged Gold trend is +0.313R a position (n 74, t 1.20), not the +0.398R
  (t 1.49) of the first-unit table; the engulf +0.141R (n 256, t 1.46). At 0.25 % a unit: about +1.3 % a year with a 5 %
  drawdown. With Gold trend fast added (S3): +86.4R, t 1.77, drawdown 29.5R (same return ÷ drawdown, 2.9 against 3.0).
  2018-26 and 2020-26 are built-on years for these rules (all in sample; +13.4R and +15.1R a year): shown, never evidence.
  Tests: `tests/supported-book-study.test.mjs` (`tests/supported-book.test.mjs` is the Trader's own-rule test).
- **`research/edge/book-sizing/`** (the comparison was fixed in the supported-book pre-registration before any result):
  the Gold trend pyramid add on (as live) against off, same records and functions. Exact, because the add never changes
  the first unit's stop or exit. Untouched 2006-17, return ÷ closed drawdown: ON 2.99 (+59.3R on 19.8R, t 1.86), OFF 2.87
  (+54.3R on 18.9R, t 1.94); paired month bootstrap P(OFF better) 0.535, 90 % interval −0.99 to +0.99: **within noise, no
  proposal, the add stays.** The add units alone: 34, +5.0R, +0.148R, t 0.60 on untouched data against +1.08R (n 29,
  t 2.45) on the built-on years. No other sizing question is left worth a test (weights between systems: `sizing`,
  `portfolio-v2`). Tests: `tests/book-sizing.test.mjs`.
- **`research/edge/trend-breadth-h1/`** (PREREGISTRATION.md first; `markets.mjs`, `fetch.mjs`, `run.mjs`): the live Gold
  trend rule on OANDA H1 + D1 candles (`node --use-env-proxy fetch.mjs <dir>`: H1 is served from January 2004, gold and
  silver from March 2006; 23 MB kept out of git). Harness: one run at every H1 close, entries and adds at the next H1
  open, stops by `stopFill`, `spotSkip` hours for metals and currencies, so the re-entry inside a day is placed.
  **Parity gate on gold passed**: 75 of 75 positions (+0.526R against +0.506R gross) on 2006-17 and 59 of 59 (+1.286R
  against +1.347R) on 2018-26. Thirteen markets fixed before any run (`xag`; `nas100 spx500 us30 de40 jp225`; `eurusd
  gbpusd usdjpy audusd usdcad`, both sides; `wtico bco`), costs and financing as `trend-breadth`, t on calendar-month
  sums, Holm over 14 tests (13 markets + the pool), confirmation closed 2020-26, replication 2005-19. **FAIL, 0 of 14**:
  pool −0.059R a position net on 2020-26 (n 827, t −0.89; +0.040R before any cost) and −0.028R on 2005-19 (n 1,690,
  t −0.52); currencies −0.201R (n 422, t −2.91); best market Brent +0.586R (n 39, t 1.64, Holm p 0.71) which lost on
  2005-19. So the rule is not a general trend rule: read and size the gold record as one bet on gold rising with a
  trailing exit; do not propose it on another market without new, pre-registered evidence. The hourly harness is the one
  to reuse for any future replay of `gtrend` on a market without M5 history. Tests: `tests/trend-breadth-h1.test.mjs`.
- Not done, said to the owner: the broker's past financing rates are unknown (today's rate, the highest of the sample,
  is charged for every year); the other markets' financing is assumed, not measured; `council/expect-base.json` still
  charges the first unit only (item 42).

## Path to live: no lever left on the gold book, the forward-test protocol, what real money would mean (12 Nov 2026)
Owner: "keep improving dont stop reach our goal". A proposal and its arithmetic; **no study was run, on purpose**, and no
live rule, size, filter, stop, config, council member or demo-only code changed. The owner's document is
`research/proposals/2026-11-12-path-to-live.md` (decisions: `docs/owner-decisions.md` items 43-46, all answered by the owner on
12 Nov 2026, "Yes to all": the protocol adopted, no more tests on this book, the bridges refuse a non-demo account, paper and demo
only until at least November 2027).
- **Rule (owner, 12 Nov 2026, item 44): no further gate, exit, entry or size is tested on this book's 2006-17 window.**
- **The research on the two-system book is exhausted.** The proposal's section 1 is one table of every lever tested on the
  gold book (book, systems, Gold Macro Score as size step and as gate, real yields, volatility / trend / own-record
  switches, move-size forecast, 12 exits, 10 entries, limit against market entry, sizing rules, weights, the add, Gold trend
  fast, 13 other markets, weekend, calendar, news, costs, the random-entry control) with its study, n and t: none is
  open. The Gold Macro Score's record (weekly IC +0.149, t 3.24) is in sample for the score, and `macroscore-overlay`
  already put it on the gold longs and the gold books: do not run it again on the same positions. The two near misses
  (the engulf only when gold's six-month trend is up, `regime-switch` second-half t 1.43; another zone candle for the
  engulf, `geg-variants`, 1 of 5 fixed tests missed) have no third stretch of gold history to be confirmed on. **Do not
  pre-register another gate, exit, entry or size on 2006-17 for these systems** (a dozen studies and over sixty
  comparisons have read it) unless the owner asks for it knowing this (item 44).
- **`research/proposals/2026-11-12-path-to-live.mjs` → `…-path-to-live.json`** (deterministic, no network; imports the
  supported-book study's functions and `council/expect.mjs`; not a study, no verdict, not published to the Edge lab). From
  the untouched S2 book (330 positions, 28.7 a year, +0.180R a position, sd 1.73): t 2 on a forward record needs 369
  positions, about 13 years. A month-block bootstrap (138 months, 20,000 draws, seeded) in three worlds (as measured
  +5.2R a year; no edge; −5.2R a year, by taking 1x / 2x the mean off every position) gives the forward bands and the
  **pre-committed stop lines**: forward closed drawdown over 21.9R (the 95th percentile of three years as measured), or
  the total under −9.7R / −12.0R / −12.1R at 12 / 24 / 36 months (the 5 % lines). Their power, said in the proposal:
  stopped within three years 12 % as measured (false alarm), 43 % with no edge, 77 % when losing. Execution checks E1-E5
  on the first 30 demo copies (a stop on every copy, 28 of 30 copied, fills within 0.03R of paper and never over 0.05R
  worse, financing within a fifth of `FIN`, no order the mirror did not place). A stop line sends the book back to a paper
  shadow by the owner's rule; it never closes a trade. Nothing computes these lines in the council yet: adopting the
  protocol (item 43) is a document decision, a page card or a digest line would be a later build.
- **Risk table** (untouched book, simple %): 0.1 / 0.25 / 0.5 / 1 % a unit → +0.5 / +1.3 / +2.6 / +5.2 % a year, worst
  drawdown 2.0 / 5.0 / 9.9 / 19.8 % closed (22.1R marked), 3.8 years under water, 1-in-20 ten-year drawdown 34.1R. The
  broker's minimum gold lot is 1 ounce: a unit risks $39-48 (engulf) to $93-136 (trend) at $4,000 gold, so 0.25 % a trade
  needs about $55,000.
- **What enforces demo-only, listed for the owner, none of it touched**: `council/ctrader-mirror.mjs` (`DEMO_HOST`,
  `CTRADER_ENV` must be `demo`, the account's own `isLive` must be false before account auth), the same in
  `ctrader-suite.mjs`, `ctrader-account.mjs`, `ctrader-symbols.mjs`. **Found: the two bridge programs
  (`mt5/CouncilBridge.mq5`, `ctrader/CouncilBridge.cs`) print whether the account is a demo but do not refuse a real one**
  (item 45). **Done 12 Nov 2026 (approved):** every order-sending program in `mt5/` and `ctrader/` (the two bridges, `NQOpenRun.mq5`,
  `CryptoTrend.cs`, `CryptoScalper.cs`) has `DemoOnly()`: MetaTrader `AccountInfoInteger(ACCOUNT_TRADE_MODE) ==
  ACCOUNT_TRADE_MODE_DEMO` (else Print + `ExpertRemove()`, `OnInit` returns `INIT_FAILED`), cTrader `!Account.IsLive` (else Print
  + `Stop()`), checked on start, on every poll / tick and on the line right before every order call. Not compiled (no platform in
  the sandbox; the platforms' docs were not reachable either: the flags are the ones the files already printed). A new order call
  in these folders must sit right under `if (!DemoOnly()) return;` (`tests/bridge-demo.test.mjs` reads every call).
- Tests: `tests/path-to-live.test.mjs` (the json equals the script's output; every figure of the proposal against it and
  against the supported-book result; the bootstrap on a hand-made series; items 43-46 answered; the proposal never recommends
  a live step; the mirror's three locks are still in the file).

## Forward record of the live book against the forward-test protocol (12 Nov 2026; protocol adopted the same day)
A measurement of the live paper book (Gold trend + Gold daily engulf; NOT the Mosha cycle) against the forward-test protocol of
`research/proposals/2026-11-12-path-to-live.md` section 3, **adopted by the owner on 12 Nov 2026** ("Yes to all",
docs/owner-decisions.md item 43): every surface says "adopted by the owner, 12 Nov 2026". The reading changes nothing itself.
**The protocol's one consequence** (`council/forward.mjs` `stopSwitch`, applied by the Trader right after the `USER_RULES` loop,
from the LAST reading in coach.json): a crossed stop line S1-S4 adds `gtrend` and `geg` to `config.ownerShadow` (the 11 Nov
supported-book switch: their NEW trades are `shadow: true, blockedBy ['owner-shadow']`; the gtrend leg reads `ownerSh(LEG.k)`,
the engulf block `egSh`, its zone cancel and cap read `ownStream`), writes `config.forwardStop { at, lines, reading, systems,
what, alert }` and ONE `by: 'user'` history line quoting the protocol, and the alerts step sends one message (marked in
`state.forwardStopSent`). Once (a config with `forwardStop` is left alone); it never removes a system from `ownerShadow`
(putting the book back is the owner's, by a new rule); trades already open or pending run to their own exits with their stops
(the management loop never reads the switch). A failed execution check E1-E5 is only reported. The 11 Nov sha256 pins of the two
blocks (`tests/supported-book.test.mjs`) now pin the block with those lines put back. Tests: `tests/forward-stop.test.mjs` (7).
Before 12 Nov this section described a measurement against a PROPOSED protocol; what follows is that build, wording updated.
- **`council/forward.mjs`** (pure; inputs handed in, clock `now`). Counted: `alertable` (not a shadow) and `ownStream` trades of
  `BOOK` = gtrend, geg (the json's "S2 = gtrend + geg"), filled at or after `START` (12 Nov 2026 00:00 UTC, the proposal's
  "Clock start"), never a replay row, never a pending / expired / void record; R = the digest's `merNet` (after costs including
  financing). Record: positions closed (adds are units, not positions), total, drawdown from the record's own high (which starts
  at 0), closed and marked to the snapshot price (open trades before costs). Band: the json's `worlds.expected.horizons`
  p5 / p50 / p95, linear between its checkpoints (0R at the start), held past 60 months; "too few to say" under the json's
  smallest `bands` key (10). Stop lines from `gates`: S1 `ddStop` on the closed drawdown every reading; S2-S4 `floor[12/24/36]`
  judged on the total of the positions closed by that calendar checkpoint, "checked later" before it. **Never type a band or
  line number into the code: read the json.** E1-E5 thresholds are section 3's table (the json does not carry them): `EXEC`,
  pinned against the proposal's text by the test. E-checks read every `ctrader/mirror*.json` state (`mirror-accounts.json`)
  and `ctrader/accounts.json` (the account whose books include `council`), for the book's first 30 paper fills only: E1 a copy
  is flagged when the guard had to set its stop (`stopSetBy: 'guard'`, `noStopTries`, a "no stop" close) or the open position
  shows none; E2 copied n of m with each miss's reason (`skipped` / `wait`), a fill under `COPY_GRACE` (6 h) old is not a miss
  yet; E3 mean `slipR` (positive = worse); E4 the account's `swap` on gold-buy copies against `nights` x `FIN.xau.long` x fill x
  ounces (`volume` / 100); E5 a position, order or deal on the Council account since `START` that no mirror record holds.
  Decisions at 30 copies (E1, E5 and three E2 misses fail at once); before that "Counting", or "Not measurable yet".
  **Per-copy records are carried in the reading** (`exec.copies`, `exec.foreign`; a no-stop flag stays once seen) because the
  mirror drops finished copies after `LIMITS.keepDays` (30) and the account history keeps about 30 deals.
- **Trader**: coach.json `forward` (+ `slot`) on the decay monitor's 6-hour slot (`CC_SLOT`) in its OWN block with its own slot
  check, so **the first round after deploy writes the first reading** (it does not wait for the decay rebuild); the daily Coach
  rewrite carries it (`forward: prev.forward`). The protocol file is read from `research/` (`loadProtocol`): a runner without it
  (the Vercel bundle ships council/ and ict/ only) keeps the last reading instead of writing an error.
- **Page**: card `#ms-fwd` (class `card c-fwd adm`) on Council → Systems right under `#ms-sys-book`; `<style id="ms-fw-css">` +
  `<script id="ms-fw-js">` after `#ms-ex-js` (reads `MS_COUNCIL.coach.forward`, fetches nothing): the one sentence first (`.fw-sum`:
  "On track / Too few trades to say / Below the expected range / A stop line is crossed", n and dates), the band chart (accent
  band, dashed middle, the record in ink, stop lines S2-S4 as sell-ink dots; a legend word for each), S1-S4 and E1-E5 as rows
  with their state in words, the "Protocol adopted · 12 Nov 2026" tag and a link to item 43. An older coach.json without `forward` reads "No
  reading yet: the first one comes with the next Coach rebuild". Simple phone view: the Systems pane's existing fold helper
  makes it a two-line row (`.fw-sum` added to its summary selector; no new mechanism). Home's "things wait on you" and the
  daily digest's "Waiting on you" get ONE line only when `alerts` is non-empty (`MS_WEEK.decisions` item `k: 'forward'`,
  `forwardLine`), never otherwise.
- **Today's reading** (council-data of 12 Nov 07:46 UTC): too few to say, no book position closed since 12 Nov; one Gold daily
  engulf buy open (filled 12 Nov 00:09, copied at 3971.24, slipR −0.002); E1, E2, E3, E5 counting; E4 not measurable yet (no
  copy held over a rollover with its swap on file).
- **`council/ctrader-reconcile.mjs`**: a replica research trade left uncopied by the owner rule `replica-mirror-gold-only` is
  listed under "Not copied, with the mirror's reason" (`replicaRuleWhy`: "owner rule: replica gold only since 2026-11-11", from
  config.json `mirrorReplica`), not as a mismatch (17 rows read that way on 12 Nov). A recorded skip / wait reason still wins;
  an uncopied gold replica trade is still a mismatch; exit code logic unchanged.
- Tests: `tests/forward.test.mjs` (10: json bands and interpolation, every stop line, drawdown maths, shadows / replay / other
  systems / pre-start excluded, E1-E5 on fake mirror and account files, carry, digest line, Trader and page wiring),
  `tests/ctrader-reconcile.test.mjs` (the owner-rule reason), `tests/qa-sweep.test.mjs` ("forward card": 3).
- **Review (12 Nov 2026)**, two fixes in `council/forward.mjs`, each proven by a test that failed first (`tests/forward.test.mjs`
  "review: …"): (1) S1-S4 are judged on the unrounded figure (`ddRaw`, the raw checkpoint sum, float noise dropped at 1e-6): a
  drawdown of 21.904R is "more than 21.9R" and was read as 21.90R, clear; displayed values stay at cents. (2) E5: a carried flag
  is dropped once a mirror record holds it (the account file and the mirror state are written at different moments, so a limit
  that filled in between was flagged for good), an account order matching a mirror position adopted from a limit (`viaLimit`:
  symbol, side, limit price) is the mirror's, and a stranger position and its closing deal count once. Checked and left as
  is, said to the owner: S1 steps trade by trade within a day while the 21.9R line was drawn on daily book R (UTC close day), so
  the tracker can only read a drawdown as deeper, never shallower; E4 passes a demo that charges far LESS than the model (the
  protocol only names "over a fifth more" as a fail); an order the mirror cancelled after an older account read has no record
  left and would still be flagged.

## Gold carry: what a gold buy costs to hold, route by route (12 Nov 2026, item 46's "ask what your broker charges")
`research/edge/gold-carry/` (PREREGISTRATION.md committed first; `run.mjs`, `rates.json`, `basis.json`, RESULT.md, result.json).
Cost accounting only: **no rule tested** (item 44 holds), no rule, size, filter, stop, config, `FIN` or mirror setting changed.
The owner's document is `research/proposals/2026-11-12-gold-carry.md` (decision: `docs/owner-decisions.md` item 49, open).
- Each route is an annual rate charged per `nights` rollover (rate / 365, Wednesday three) on every unit of the supported
  book's `legs.json`, taken off gross R; the supported-book study's own `positions` / `bookStats` are imported (not edited).
  Gate: the `demo` route (`FIN.xau.long` x 365 = 5.40 %) reproduces supported-book x1F1 and `none` x1F0 exactly.
- Untouched 2006-17, S2 (330 positions): demo CFD 5.40 % → +5.16R a year, t 1.86; IC Markets Raw 4.69 % → +5.39, t 1.94;
  Afterprime 5.72 % → +5.05, t 1.83; Pepperstone UK 7.79 % → +4.37, t 1.60; micro gold futures 2.20 % + $2.12 a round trip
  and a roll → +5.51, t 1.96 (8.1R of fees, about half the carry saved); GLDM counting the interest its cash would earn
  3.98 % → +5.62, t 2.02. Break-even: t 2 at a flat 4.1 % a year. Holds: median 4 nights a position (Gold trend 12.5,
  engulf 2). **Not a new verdict on the book** (the supported-book FAIL stands; a cost picked after seeing it proves nothing).
- Futures carry measured from council-data `research/probe/cnbc-gc` (the files are `GCZ26`'s own prints, asked as `@GC.1`)
  against OANDA spot, 198 weekdays of 2026: 3.6 % over the year (lease about 0 to June), 2.2 % over the last 20 days, 3.8 %
  if the expiry is taken as 1 Dec: the late figure is fragile near expiry.
- History rows use FRED `DGS2` from the council's `macro/cache.json` (the overnight rate before Aug 2025 and gold's lease
  rate are not reachable from the build sandbox: FRED, Treasury, NY Fed, CME, broker and issuer hosts are refused); broker,
  CME and ETF figures are web search summaries, each with source and date, pages not opened. One figure (DLSM, 0.34 %) is
  below the cash rate and is listed, not relied on.
- Why the paper cost stays `FIN`: it is what the demo account really pays, and protocol check E4 (item 43) compares the two.
- To repeat: `node --use-env-proxy research/edge/gold-carry/run.mjs fetch`, then `node research/edge/gold-carry/run.mjs`.
  Tests: `tests/gold-carry.test.mjs`.

## Edge analyst: an AI second opinion on each live entry (11 Nov 2026, owner: "have an ai to study the trade decisions in the edge u can use the same of the academy"; chose "each entry, blind" and "an API key, automatic")
`api/_edge-analyst.js` (pure) + `api/edge-analyst.js` (endpoint), reusing the Academy's language-model adapter
(`api/_academy-llm.js`) and store (`api/_academy-store.js`, `blobBackend(env, { root })`; own folder `edge-analyst/`, preview
`edge-analyst-preview/`: `reviews.json` 400 rows, `state.json`, and the adapter's own `cost.json` / `llm-cache.json`).
- **Cron** `/api/edge-analyst?job=scan` every 10 min (`CRON_SECRET`): first puts closed results (`Rnet`, else `R`) beside
  earlier answers, then studies up to `PER_RUN` 3 new entries: live, non-shadow, not an add, of the seven edges (`EDGES`, keep
  in step with `council/decay.mjs`; trades.json + research.json `nq-open` with session `nyflip`), entered after the first run's
  `state.since` and within 3 days, never twice. A budget skip ends the run; a candle fetch failure is retried next run.
- **Blind, no look-ahead**: the request holds only `entryFacts` (system and rule in words, side, entry, the OPENING stop from
  `r0`, target, planned R:R, `feat` keys that are not outcome-like), OANDA mid candles D1 / H4 / H1 / M15 that ENDED at or
  before the entry (`cutCandles`), and releases 12 h before to 48 h after with consensus / previous only (`releasesAround`;
  never an actual). The answer is checked in code (`parseAnswer`: TAKE / REDUCE / SKIP, low / medium / high, 1-4 reasons);
  one that does not fit is stored as `refused`.
- **Read** `GET /api/edge-analyst`: owner or reviewer session; `{ enabled, reason, cost, since, rows (60), stats }`. `stats`:
  per verdict n / wins / R, taking every trade vs following the answer (SKIP 0, REDUCE ½); "Too few to judge" under
  `MIN_JUDGE` 20 closed; at 20+ "a forward comparison, not a tested edge". Card `#ms-ea` (`adm`) in the Council review pane,
  `<style id="ms-ea-css">` + `<script id="ms-ea-js">`.
- **Money**: a paid key, the owner's exception to absolute rule 5 (docs/owner-decisions.md item 47; owner, 12 Nov 2026: keep, "Yes to all"). Shares the provider
  settings (`ACADEMY_LLM_KEY`, `_URL`, `_MODEL`, `_FORMAT`); own budgets `EDGE_LLM_DAILY_USD` 0.50, `EDGE_LLM_MONTHLY_USD` 5,
  `EDGE_LLM_HARD_USD` 25, `EDGE_LLM_MAX_CALLS_DAY` 12; `EDGE_ANALYST=off` / `EDGE_LLM_STOP=1` stops it. No key = no call.
- **Output cap (17 Nov 2026)**: 900 -> `EDGE_LLM_MAX_TOKENS` (default 4000) through the adapter's `cap: 'feature'`: a model that
  always reasons spends output tokens on that first; an answer cut at the cap (stop `length`) is never cached and is stored as
  refused once (`LLM.cutAtCap`). Provider secrets and the reasoning effort (`ACADEMY_LLM_BODY`): docs/academy/LLM.md section 11.
- Paper only: it changes no rule, size, filter or trade, imports nothing of the council or the mirror (test), and no council
  member reads its file. Tests: `tests/edge-analyst.test.mjs`.
- **Money and safety review (12 Nov 2026)**, `tests/edge-analyst-money.test.mjs` (real adapter, fake provider / Blob / clock).
  Fixed: (1) `storeOf` made a new lock map per request, so two requests in one instance could interleave on `cost.json` and
  lose a reservation; one map per instance now (`TAILS`), as the store's rules say. (2) A call that may have been paid for but
  gave no usable answer (no text, a timeout, unreadable) was not stored and was paid for again every run; it is stored as
  `refused` now (an unbilled refusal is still tried next run). (3) With no `r0` / `stop0` the request fell back to the
  record's current `stop`: the NQ open-run records have neither and the Trader trails their stop, so a trailed stop could
  reach the model; `stopAtEntry` is null then (and when the stop is not on the losing side) and the entry is not studied.
  Known, not changed: the budget check is on the estimate (characters / 4), so a provider that counts more input tokens can
  take a day past its budget by that one call's difference; two INSTANCES writing `cost.json` at the same moment can still
  lose a reservation (the store's documented limit; the cron runs every 10 min with a 120 s limit); `ACADEMY_LLM_STOP=1` does
  not stop this feature (`llmEnv` replaces it; only `EDGE_ANALYST=off` / `EDGE_LLM_STOP=1` do).

## Edge check and the replica's sides (17 Nov 2026, owner: "Try to check the edges which ones can we improve and focus like the replica")
An evidence review and one pre-registered study; no live rule, size, filter, stop, config, Trader or mirror code changed. The
owner's document is `research/proposals/2026-11-17-edge-check.md` (decisions: `docs/owner-decisions.md` items 57-59, open).
- **Ranking** (what can still improve): (1) the live book (Gold trend + Gold daily engulf) only through its holding cost
  (item 49; book t 1.86 at the demo rate, about 1.96-2.02 on cheaper carry), no rule test (item 44); (2) the NQ open run as a
  regime bet (2023-26 +0.318R, n 309, t 3.45; flat 2004-22) with item 50 open; (3) one rule question item 44 does not block,
  the Gold daily engulf on silver (item 59, low prior). Every other system is null or negative on untouched data and a shadow
  already. The forward records are 0-2 closed trades a system: nothing to judge.
- **`research/edge/replica-sides/`** (PREREGISTRATION.md committed alone first; `run.mjs`, `months.json`, RESULT.md,
  result.json): the replica's RAW research signal (`replicaSignals` copied verbatim from the Trader via
  `research/edge/gold-systems/live.mjs`; every signal, market entry at the next M5 open, 2R, 48 h, gold round-number stops) on
  council-data HistData M1 (gold + five forex, `council/histdata.mjs`) and Binance 5m (four coins, from March 2022), net of
  `tradeCost` with the 17 Nov 2026 cost model pinned in `MODEL` (coin spreads as a share of the 17 Nov price). IS 2020-23,
  OOS 2024 - Oct 2026, three tests, Holm. **FAIL, 0 of 3**: sells −0.196R a trade OOS (n 44,458, month t −12.63); sells minus
  buys +0.007R (34 months, t 0.38); with the 20-day move −0.194R. Before costs every market is within 0.05R of zero (174,316
  trades). The forward split of 3-17 Nov (buys −0.41R, sells +0.26R) is a regime artefact: the side that wins a month is the
  side of that month's move in 61-84 % of months. ETH / SOL pay 0.49 / 0.45R a trade (66-72 % of stops under 5 CFD spreads).
  **Never propose a side rule for the replica from its forward records.** To repeat: `run.mjs fetch <dir>` (git, no network),
  `market <key> <dir> <out>` for the ten keys, `report <out>` (about a minute). Test: `tests/replica-sides.test.mjs`.
- **Replica demo slippage** (council-data `ctrader/mirror-10152148.json`, 157 copies 10-17 Nov): +0.062R a trade (t 3.06);
  ETH +0.19R, SOL +0.14R (half a CFD spread on tight stops), copies 5 min or more late +0.16R, forex about 0; the buy / sell
  gap (−0.003 / +0.127R) is mostly a price basis between the council's feed and the broker, which cancels across sides.

## Diversified time-series momentum, a CFD portfolio (17 Nov 2026, owner: "keep finding the ultimate edge")
`research/edge/tsmom-portfolio/` (PREREGISTRATION.md committed alone first; `run.mjs`, RESULT.md, result.json). The literature's
managed-futures rule, never tested here as a portfolio: 38 OANDA daily CFDs from the council's candle cache (5 metals, 13
indices, 3 energies, 6 bond CFDs, 4 ags, 7 forex majors; crosses, exotics and gold-in-other-currencies left out), each month
long / short on the sign of its 12-month return skipping the last (closes strictly before the first close of the month), 10 %
volatility per market from 60 days (notional cap 4x its share), equal risk, the book scaled to 10 % from its last 252 days;
pre-registered round trips per market and CFD financing (long pays DGS2 + 2.5 %, short pays 2.5 % − DGS2; forex 1 % either
side, no interest differential). **Verdict: FAIL, 0 of 5 checks**: net −0.34 % a month out of sample 2024-01 to 2026-10
(n 34, t −0.70), −0.23 % in 2020-23 (t −0.51), −0.13 % in 2005-19 (n 180, t −0.61). Before any cost +0.41 % a month on 2005-19
(t 1.85, Sharpe 0.48) and +0.40 % out of sample (t 0.85): financing at 2.3-3.0x gross notional (123-235 % of gross) is what
turns it negative; spreads are 9-21 %. Post hoc, financing at the rate alone (a futures-like excess return): t 1.49 / 0.40 /
0.37. The 3- and 6-month look-backs are worse (OOS t −2.13, −1.42). Not an edge on CFDs, no paper shadow proposed, no owner
decision. Nothing live changed. To repeat: `run.mjs fetch <dir>` (git, no network), `run.mjs run <dir>`. Test:
`tests/tsmom-portfolio.test.mjs`.

## Tick probe: the demo broker's own bid / ask history (20 Nov 2026, for the cost questions)
`council/tick-probe.mjs` + `.github/workflows/tick-probe.yml` (dispatch only, input `symbols`, default XAUUSD): reads the DEMO
broker's past ticks of both sides once through api/ctrader-link.js's read session (READ_ONLY allowlist, demo host, an account
with isLive false; nothing traded, sized or alerted) and writes council-data `research/probe/ticks-<SYMBOL>.json`: `depth` (how
far back the history goes: ticks in a 2-minute window 1-1095 days back), `hours` + `hourProfile` (the quoted spread in the first
2 minutes of every UTC hour of the last 60 weekdays: what the gold breakout really pays at 00:00-07:00 UTC,
research/proposals/2026-11-14-gold-vol-breakout.md) and `events` (the last bid and ask at T-10 to T+65 minutes, each minute plus
T+5 / 15 / 30 s, and the widest spread of each minute, for every US CPI, payrolls and FOMC statement of council/events.mjs inside
the depth: the executable prices the owner's news register asks for first). Research data only, no council member reads it.
A symbol may name its parts (`USDJPY:gotobi`; depth is always read): `gotobi` = the bid, ask and spread at 00:55:00 and 06:00:00 UTC of every gotobi day inside the history (`council/gotobi-calendar.mjs`), for `research/edge/gotobi-exec`. Test: `tests/tick-probe.test.mjs` (fake broker).
## Gold breakout at measured hourly spreads (20 Nov 2026, `research/edge/gold-vol-breakout-hourcost`)
Accounting, no rule tested, nothing live changed. The tick probe's first XAUUSD run (council-data `research/probe/ticks-XAUUSD.json`,
history reaching at least 1,095 days) puts the demo's quoted gold spread at $0.07-0.10 in EVERY UTC hour, Asian hours included
(1.7-2.6 × 10⁻⁵ of price; commission 0.000024): about 0.02R a trade for `gold-vol-breakout` T1 (the studies charged $0.60). At
that cost + 0.05 × M stop slippage T1 nets +0.105R a trade on 2021-26 (n 1,121, month t 2.79) and +0.139R pooled 2007-26 (t 6.47;
past years charged today's relative spread). The owner's decision is still the 14 Nov proposal (a forward paper / demo record,
whose first job is the stop-order slippage). Test: `tests/gold-vol-breakout-hourcost.test.mjs`.
`fills` (gold-vol-breakout-exec) = the first broker tick in a window where ask >= level (dir > 0) or bid <= level (dir < 0), queries from the same file's `fills` object. `marks` (fx-weekend-gap-exec) = the quote at given moments from a JSON file named by the workflow input `marks` (`PROBE_MARKS`, { SYMBOL: [unix sec] }, at most 600 a symbol). A symbol may name its parts (`USDJPY:gotobi`; depth is always read): `gotobi` = the bid, ask and spread at 00:55:00 and 06:00:00 UTC of every gotobi day inside the history (`council/gotobi-calendar.mjs`), for `research/edge/gotobi-exec`. Test: `tests/tick-probe.test.mjs` (fake broker).
`marks` (fx-weekend-gap-exec) = the quote at given moments from a JSON file named by the workflow input `marks` (`PROBE_MARKS`, { SYMBOL: [unix sec] }, at most 600 a symbol). A symbol may name its parts (`USDJPY:gotobi`; depth is always read): `gotobi` = the bid, ask and spread at 00:55:00 and 06:00:00 UTC of every gotobi day inside the history (`council/gotobi-calendar.mjs`), for `research/edge/gotobi-exec`. Test: `tests/tick-probe.test.mjs` (fake broker).

## The gold brief's "interim bottom" framework (20 Nov 2026, `research/edge/gold-interim-bottom`, pre-registered)
The veteran batch's gold brief (`gold-market-brief-2026-11-07.md`) quotes a bear-regime bottom signal (gold far below its 200-day,
a sharp 52-week dollar rise, low speculative positioning; 9 of 10 up after three months) and asks for a point-in-time test.
Public proxy with two of the three conditions (no COT before 2019), thresholds from earlier bear month-ends, OANDA spot 2007-26,
long 63 days with a 3 x ATR20 stop, net of costs and financing. **FAIL, too few to judge**: both conditions held at 2 month-ends
(Sep / Oct 2022), one trade, +1.56R, n 1, no t. Reported: the stretch condition alone 6 of 7 up (+0.67R, t 1.64) against every bear
month-end 40 of 62 (+0.21R): the brief's direction, intervals overlapping. Nothing live changed. Test: `tests/gold-interim-bottom.test.mjs`.

## Measured-cost studies of 20 Nov 2026 (tick probe)
Read the demo broker's own bid / ask (council/tick-probe.mjs). Nothing live changed. Results, each pre-registered before its data:
- `gold-release-quotes`: gold's spread at T+5 s after US CPI / payrolls / FOMC is about 18× normal ($1.48 median), the widest
  in minute T $6.71 (p90 $19); the news register's N4 continuation / reversal from T+5 to T+60 both FAIL (n 93).
- `silver-vol-breakout-hourcost`: the demo quotes silver at about $0.02 (20× gold's relative cost); the failed silver breakout
  holds in 0 of 4 checks.
- `gotobi-exec`: USD/JPY at the fix costs 0.81 pip a round trip with commission (assumed 2.0); on executable quotes T2 made
  +0.163R a trade over 211 gotobi days, month t 1.80 (FAIL on its bar; the cost no longer threatens the study's result).
- `fx-weekend-gap-exec`: the Sunday reopen costs about 11 pips of spread at Rule G's entry minute, and on 237 of 488 weekends
  this broker was not quoting yet; on the rest Rule G nets +0.165R (month t 1.52, FAIL). Not tradable as written on this account.
- `gold-vol-breakout-exec`: T1 filled at the broker's own ticks (first tick across the trigger / stop, the last quote before
  21:00 UTC), 24 Nov 2023 - 12 Nov 2026: **PASS**, +0.184R a trade after commission, n 572, month t 3.54 (OANDA mid +0.192R before
  costs); entry slippage $0.07 median, 0.011R. In-sample years (not new evidence); the ten best trades carry 55 %, 2024 +0.07R.
  21:00 UTC is gold's daily break on US summer-time days: the probe's marks take `PROBE_MARKS_BACK` (workflow input `marks_back`).
- `gold-vol-breakout-forward` (pre-registered 20 Nov 2026): T1's forward record on days from 13 Nov 2026 (after every candle
  any study read), cost = hourcost's C1 frozen, against a month-block band from the 2021-26 C1 trades (`baseline.json`, gated
  n 1121 / +0.105R / t 2.79). Readings: too few under 20, below the measured range (A p5), ahead of a no-edge rule (B p95);
  checkpoints at 120 (fails / holds so far) and 240 trades (confirmed / fails / not shown); the first crossing stands.
  `vb-forward.yml` (Tue-Sat 04:41 UTC) writes council-data `research/forward/gold-vol-breakout.json`; its candles run up to the
  run (`GGO_TO`; until 20 Nov 2026 they stopped at midnight UTC and the last complete day was left out). Nothing trades.
- `turnaround-tuesday-forward` (pre-registered 20 Nov 2026): R2 on NAS100 (a Monday down more than 1 %, buy the close, out at
  Tuesday's close or the study's stop) for weeks after 12 Nov 2026, the study's own functions (sha256-pinned), cost
  `MARKETS.nas100.cost`, DGS2 frozen at the study's last value; against a single-trade bootstrap of its 81 out-of-sample trades
  (2016-26, +0.098R). Too few under 10, checkpoints 20 and 40; the first crossing stands. Rebuilds the study's 2 Nov 2026 trade
  exactly (+0.129R). First reading: 1 trade (16 Nov, −0.135R). `vb-forward.yml` writes council-data
  `research/forward/turnaround-tuesday.json`. Paper research only.
- **Edge lab shows the latest forward readings** (20 Nov 2026): a row whose topic ends in `-forward` adds "Latest reading: …"
  from `/cdata/research/forward/<study>.json` once `/api/me` names a member (`forwardLive` in edge-lab.html, escaped, display
  only); the committed result.json stays the first reading. A new forward record needs its step in `vb-forward.yml` writing that
  file name (`tests/edge-lab-forward.test.mjs`). A card "Forward records" (`#fwc`, above the filter bar) shows the four records
  side by side (start, trades, total R, the file's `reading` word for word, a link to the row) through the same cached request
  (`fwdGet`), text only; signed out or an unreadable file is said in words (`forwardCard`, `tests/edge-lab-forward-card.test.mjs`).
- `gold-pre-holiday-forward` (pre-registered 20 Nov 2026): `gold-pre-holiday` T1's forward record on NYSE holidays after
  31 Oct 2026 (the study's own functions, sha256-pinned; reproduces its 2026 trades to the cent), against an event bootstrap of
  its 92 out-of-sample trades (+0.133R). Too few under 10; checkpoints at 20 (~2 years) and 40 events. The same `vb-forward.yml`
  writes council-data `research/forward/gold-pre-holiday.json`. First event: Thanksgiving (25 Nov 2026). Nothing trades.
- `vb-macro-size` (pre-registered 20 Nov 2026): the rule book's "size by the Gold Macro Score, never short above +0.25" on T1
  (2007-26, 3,713 trades, C1 cost, gate reproduced). **FAIL**: longs above +0.25 +0.268R vs +0.119R a trade (t 1.93, Holm p 0.054;
  month-sum t −0.07), shorts above +0.25 not worse (t −0.88); sized the book's way +0.155R per unit of risk vs +0.140R flat, same
  month t and drawdown. T1 stays flat 1R. Local reruns of research fetch scripts need `MD_BASE=https://aureumdesk.co.uk/md/`
  (their default meridianx.dev answers 402 since the Vercel project went).
- `nas-vol-breakout-early` (pre-registered 20 Nov 2026): T1 on NAS100 at the measured C1 cost on untouched 2010-2015 (OANDA M5).
  **FAIL**: −0.011R a trade net (n 1,110, month t −0.28; gross +0.001R), 2013-15 −0.026R, 30 of 40 placebos beaten. The 2016-26
  +0.043R does not replicate: the breakout is gold's, not an index rule. Do not test it on another index.
- `fx-vol-breakout` (pre-registered 20 Nov 2026): T1 on six forex majors (OANDA M5 2016-26) at the demo's cost (commission
  0.000045 of price + 0.5 pip). **FAIL**: pooled −0.022R a trade net (n 12,664, month t −1.59; gross +0.012R). USD/JPY alone
  passes its checks (+0.063R, t 2.50, Holm p 0.043, 40 of 40 placebos): by the pre-registration a hypothesis for its own test on
  other data, not an edge. The breakout is gold's. Nothing live changed.
- `usdjpy-vol-breakout-early` (pre-registered 20 Nov 2026, the follow-up `fx-vol-breakout` named): T1 on USD/JPY 2005-2015
  (years that study never read), same cost. **PASS**: +0.079R a trade net (n 2,089, month t 2.95; halves +0.078R / +0.081R;
  2x cost +0.050R; 40 of 40 placebos). With 2016-26 (+0.063R, t 2.50) it holds in both stretches of OANDA history. Limits:
  today's demo cost charged on old years, OANDA mid candles (not broker ticks), drawdowns of 20-42R. A candidate for a forward
  paper record only (its own pre-registration); never a live rule without the owner. Nothing live changed.
- `yen-crosses-vol-breakout` (pre-registered 20 Nov 2026): is USD/JPY's T1 result a yen effect? T1 on EUR/JPY, GBP/JPY, AUD/JPY,
  CAD/JPY, CHF/JPY 2005 → now, same cost. **FAIL** on the pool: +0.021R a trade net (n 21,088, month t 1.64; 2x cost −0.004R),
  positive in both windows and 40 of 40 placebos beaten, so a faint tilt, not an edge. GBP/JPY alone clears its checks (+0.050R,
  t 2.63, Holm p 0.020), CHF/JPY loses. By the pre-registered reading USD/JPY's result stands alone (one market of eleven); its
  forward record is the judge. Nothing live changed.
- `usdjpy-vb-feed` (pre-registered 20 Nov 2026): USD/JPY T1 on a second feed, HistData M1 (council-data, `histStampUtc`) grouped
  to 5m, 2018 → Oct 2026. **PASS**: +0.086R a trade net (n 1,582, month t 2.91); OANDA mid on the same window +0.073R (t 2.48);
  same side on 100 % of the 1,575 days both traded, daily R correlation 0.98. Not an artefact of OANDA's candles; same years as
  `fx-vol-breakout` (a feed check, not new evidence). Nothing live changed.
- Two breakouts as one book (20 Nov 2026, accounting, `research/proposals/2026-11-20-two-breakouts.md`): gold T1 (C1) + USD/JPY
  T1 at 1R each from the forward baselines, Jan 2021 - Oct 2026 (in sample): monthly correlation 0.03, book month t 3.47 (gold
  2.70, USD/JPY 2.28), +35.8R a year, worst drawdown 42.9R. No verdict; the forward records judge.
- `usdjpy-red-folder` (pre-registered 20 Nov 2026): `red-folder-surprise`'s design on USD/JPY (HistData M1, cost 0.015 %).
  **FAIL**: T+5 → T+60 with the miss −0.019 % (2018-21, n 24) and +0.041 % (2022 → Apr 2025, n 58, t 0.90). The first 5 minutes
  went the way of the miss on 65 of 82 releases and release → T+60 +0.41 % out of sample (t 5.37), not tradable: the dollar,
  like gold, moves at once. Know the side before the print; do not chase after it. Nothing live changed.
- `usdjpy-vb-k` (pre-registered 20 Nov 2026): USD/JPY T1 at k 0.3-0.7 (gate: k 0.5 reproduces both published studies).
  **BROAD**: net positive at every k in 2005-15 AND 2016 → now; pooled +0.097R (k 0.3, t 4.28) to +0.049R (k 0.7, t 2.69); k 0.5
  +0.071R (n 4,168, t 3.86). Not a lucky setting; k stays 0.5 (no setting is adopted from this). Nothing live changed.
- `yen-us-yields` (pre-registered 20 Nov 2026): the Japan brief's "global yields dominate" as a forecast: a 4-week US 10-year
  move over 25 bp, then USD/JPY over the next 20 sessions (FRED DGS10, OANDA daily, 1,001 weeks 2007-26). **FAIL, 0 of 2**: up
  t 0.63, down t −1.08 (both the claimed way, neither close). Same-4-week correlation 0.51: they move together, the move does not
  lead. Nothing live changed.
- USD/JPY T1's risk profile (20 Nov 2026, accounting, `research/proposals/2026-11-20-usdjpy-risk.md`, from the forward baseline,
  2016-26, in sample): +131.7R, worst drawdown 33.8R (Dec 2022 - Oct 2023), 574 days below a high, 3 losing years (2023 −15.4R).
  At 0.25 % a trade about +3 % a year with an 8.4 % drawdown. No verdict.
- `yen-gold` (pre-registered 20 Nov 2026): the macro skill's "falling USD/JPY helps gold": a 4-week USD/JPY move over 2 %, then
  gold's next 20 sessions (OANDA daily, 1,013 weeks 2007-26). **FAIL, 0 of 2**: yen strong t 0.96 (gold +0.9 % vs +0.5 % on all
  weeks), yen weak t −0.91; both the claimed way, halves agree in sign, neither close. A faint lean at most; the Gold Macro Score
  and the driver stack's carry row are unchanged. Nothing live changed.
- `audjpy-leads` (pre-registered 20 Nov 2026): the macro skill's "AUD/JPY turns before equities" on S&P 500 and Nasdaq 100
  (OANDA daily, 1,012 weeks 2007-26). **FAIL, 0 of 4**: AUD/JPY up first finds nothing (t −0.05 / 0.32); AUD/JPY down while the
  index rose was followed by weaker indices (t −2.12 / −2.26, same sign in both halves) but Holm p 0.10: a near miss on data now
  read. Nothing live changed.
- `vix-curve` (pre-registered 20 Nov 2026): an inverted VIX curve (VIX above VIX3M, FRED, 91 weeks in 43 episodes 2008-26) and
  the next 20 sessions. **FAIL, 0 of 2**: USD/JPY −0.20 % vs +0.18 % on other weeks (t −0.79), gold +0.47 % vs +0.57 % (t −0.10).
  Acute stress says nothing tradable about the desk's two markets a month on. Nothing live changed.
- `oil-hawkish` (pre-registered 20 Nov 2026): the macro skill's "slow, persistent oil rise = hawkish" (WTI +15 % in 63 sessions,
  up in each 21-session block; 128 weeks, 52 episodes 2007-26). **FAIL, 0 of 2**: USD/JPY nothing (t 0.22); gold weaker after
  (−0.11 % vs +0.89 %, t −2.10) but Holm p 0.07 and almost all in 2017 on: a near miss on data now read. Nothing live changed.
- `pgm-vol-breakout` (pre-registered 20 Nov 2026): T1 on platinum and palladium, OANDA M5 2016 → now, cost 0.30 % / 0.20 % of
  price (`gold-drd-pgm`'s, not measured). **FAIL**: pooled −0.181R a trade net (n 4,082, month t −8.67); before costs +0.060R
  (palladium +0.072R), so the verdict rests on the assumed cost. Nothing live changed.
- `pgm-vol-breakout-hourcost` (pre-registered 20 Nov 2026): the platinum / palladium T1 trades at the demo's measured hourly
  spreads (tick probe: XPTUSD 32-57 bp, XPDUSD 64-91 bp of price, wider than the assumed costs). **FAIL**: −0.474R a trade net
  (t −17.85). T1 on the metals other than gold is closed. Nothing live changed.
- `usdjpy-vol-breakout-forward` (pre-registered 20 Nov 2026): T1 on USD/JPY on days from 2026-11-20 (after every candle the two
  USD/JPY studies read), same pre-set cost, against month-block bands of the 2016-26 trades (`baseline.json`, gated n 2,079 /
  +0.063R) with the gold forward record's readings, checkpoints 120 / 240 (first crossing stands). `vb-forward.yml` writes council-data
  `research/forward/usdjpy-vol-breakout.json`. Nothing trades. First reading: too few (n 0).
- `usdjpy-vol-breakout-exec` (pre-registered 20 Nov 2026): USD/JPY T1 filled at the demo broker's own ticks (tick probe `fills` /
  `marks`, files `ticks-USDJPY-exec-a/-b.json`), 24 Nov 2023 - 19 Nov 2026. **PASS**: +0.148R a trade after commission (n 564
  filled, month t 3.11; OANDA mid +0.153R before costs; entry slippage 0.012R). Cautions: the ten best trades carry 75 %, buys
  +0.277R vs sells +0.028R (2005-26 mid: buys +0.148R, sells +0.001R): part may be USD/JPY's drift. In-sample years; the forward
  record judges. Nothing live changed.
- `fx-majors-vb-early` (pre-registered 20 Nov 2026): T1 on the five majors other than USD/JPY (EUR/USD, GBP/USD, AUD/USD,
  USD/CAD, USD/CHF) on 2005-2015, years no study had read for them; same rule, cost and placebo. **FAIL**: pooled +0.013R a trade
  net (n 10,699, month t 0.93; gross +0.038R; 2x cost −0.013R; 2005-10 +0.025R, 2011-15 −0.002R; 40 of 40 placebos beaten); no
  market clears its checks (best USD/CHF +0.051R, t 1.86, Holm p 0.157; USD/CAD −0.045R). A faint tilt before costs, not an edge:
  USD/JPY stands alone among the six majors in both decades. Nothing live changed.
- `energy-vol-breakout` (pre-registered 20 Nov 2026): T1 on WTI, Brent and natural gas, OANDA M5 2016 → now, 0.1 % of price a
  round trip. **FAIL**: pooled −0.014R a trade net (n 5,221, month t −0.85); before costs +0.059R, so the verdict rests on the
  assumed cost (the demo's energy spreads are not measured). Nothing live changed.
- `usdjpy-vb-side-control` (pre-registered 20 Nov 2026): **INVALID**: its control took each real trade's side (decided by the
  day's breakout) and entered at random times mostly before that breakout fired, i.e. look-ahead (+0.36R a trade). Nothing is
  concluded from it; kept as a record. Corrected in `usdjpy-vb-side-control-v2` (pre-registered after v1 was found invalid):
  long and short random entries on EVERY tradable day, no day or side chosen by the breakout. **PASS**: T1's buys +0.148R a trade
  (n 1,998) vs long at a random time +0.026R, 40 of 40 seeds, both halves; sells +0.001R vs short −0.056R (reported). The breakout
  entry adds about 0.06-0.12R a trade beyond USD/JPY's drift. Nothing live changed.
- `usdjpy-vb-exit` (pre-registered 20 Nov 2026): USD/JPY T1 (k 0.5) with exits 12:00 / 15:00 / 18:00 UTC and a 17:00 New York day
  (gate: 21:00 / 00:00 UTC reproduces both published studies). **BROAD**: net positive in 2005-15 AND 2016 → now at all four, month
  t ≥ 2 at 4 of 4 (pooled 15:00 +0.086R t 4.52, 18:00 +0.078R, rule +0.071R, NY day +0.049R t 2.70, 12:00 +0.039R t 2.23; 12:00
  thin after 2016, +0.014R). The rule stays 21:00 / 00:00 UTC (nothing adopted). Nothing live changed.
- `energy-vol-breakout-hourcost` (pre-registered 20 Nov 2026): the energy T1 trades at the demo's measured hourly spreads (tick
  probe; broker names XTIUSD / XBRUSD / XNGUSD; WTI and Brent about 0.03 % of price, gas about 0.24 %). **FAIL**: pooled −0.003R a
  trade net (month t −0.17); gas −0.088R (t −3.24) sinks it. WTI +0.031R (t 1.33) and Brent +0.047R (t 1.71) are positive in both
  windows but not significant; picking them after this is not a test. Nothing live changed.
- `index-vol-breakout-hourcost`: the failed index breakout at the demo's measured hourly spreads (NAS100 2.7 × 10⁻⁵ of price in
  every hour, US500 3.9-4.7 × 10⁻⁵, no commission; the original charged 3 / 1 points): **FAIL, 0 of 2**. NAS100 +0.043R a trade
  (n 2,040, month t 2.01, Holm 0.044) fails only the placebo (35 of 40 random entries beaten, 38 needed); SPX500 +0.015R (t 0.69).

## Discretion: taken against skipped signals (20 Nov 2026, owner: "the difference is discretion on all edges, because they work")
`research/edge/discretion` (pre-registered; read-only on council-data; aggregates only, never a person's trade, note or name).
Do the signals a person took before the outcome beat the ones they skipped, per stream (ICT its own section)? **TOO FEW TO
JUDGE: 0 take / skip decisions stamped before the outcome exist** (`ict/desk.json` was never written to council-data; the 8
human loss reviews are all after the close and losses only; no council system records a choice). Bar fixed for later: 20 a
side, Welch t >= 2, Holm. Power arithmetic: ICT A-setup per-unit R sd 1.69R (n 259), so +0.3R a trade needs about 254 a side
for an even chance of t 2, +0.5R about 92. Proposal for the owner (nothing built): `research/proposals/2026-11-20-discretion.md`
(a take / skip + reason + confidence stamped by the server before the outcome on every signal, "taken by a person" beside "all
signals"). Never quote picked examples as evidence of discretion. Test: `tests/discretion.test.mjs`.

## Lower-timeframe structure as an entry permission, tested (22 Nov 2026, owner: "you are not marking market structure on the lower timeframe")
`research/edge/ltf-structure/` (PREREGISTRATION.md committed alone first; `run.mjs run <trades dir> <candles dir>`, RESULT.md,
result.json). The one condition that looked best on the desks' 2026 records (+0.070R a trade, n 1,835, in sample, before costs):
at the entry the last H1 break is with the trade, the last M15 break is a structure shift with the trade known at most 6 hours
before, and the last M5 break is with the trade (the page's `msAnalyze(bars, 6)`, candles closed by the entry only; whole-series
reading checked against cut series on 1,800 random cuts, 0 mismatches). On the desks' own 112,330 trades of 2020-2025 (gold,
EUR/USD, GBP/USD, the desk-partial files), after the desk-rigor costs, IS 2020-23 / OOS 2024-25, 12 groups and the pool, Holm
over 26 tests, placebo = the structure against the trade. **FAIL, 0 of 13**: the condition keeps 3.6 % of trades; pool out of
sample −0.167R a trade with it (n 1,261, month t −2.77) against −0.102R without (difference −0.065R, Welch t −1.49); Mosha
barrier entry −0.090R with (n 584) and −0.090R without; no group reaches a positive month t of 2, the largest out-of-sample
Welch t for "with beats without" is 0.23; the placebo passes nowhere. The 2026 split did not repeat: agreeing with the lower
timeframes' structure does not pick the better trades of these readings. One run, no variants: the question is closed on
2020-2025 (no other timeframes, look-backs or freshness windows). Nothing live changed. Test: `tests/ltf-structure.test.mjs`.

## Box zone, the owner's box rule, tested (22 Nov 2026, owner: "the box is the high and low", "same process in lower timeframe", "no trend filter")
`research/edge/box-zone/` (PREREGISTRATION.md committed alone first; `run.mjs fetch|run <dir>`, RESULT.md, result.json). A box = the
high and low of the candles since the last close out of a box, following price until a close outside it (every timeframe). A
Daily box that turns (breaks the other way from the break before) is a zone; price leaves and comes back; on H4 a box breaks
against it (the test), then a box breaks with it: enter at that close, stop the other side of that H4 box, target the other
side of the test box; no trend filter. OANDA 2010-2019, five markets, after the demo's costs: **FAIL, 1 of 4**: 1,029 trades,
72 % won, -0.007R a trade (month t -0.29); before costs +0.006R; median target 0.35R. The 2020-26 look before it was in sample.
Not a judgement of the owner's own choice of zones and boxes. Nothing live changed. Test: `tests/box-zone.test.mjs`.

## Overnight studies (23 Nov 2026, owner: "improve every aspect of the edges ... at least 5 edges profitable long term")
Twelve pre-registered studies of direction, entries and the market cycle, built from the owner's lessons of 22 Nov (box from swing
low to swing high and its close outside, ChoCh as the start of a reversal, the Daily zone before a breakout, BO -> VR -> CF with QM
breaks, the box-edge touch with the H1 / H4 side, the timeframe chain). PREREGISTRATION.md of each was committed alone first
(27f35e08a); each runs on the shared toolkit `research/edge/_lib/edgekit.mjs` (OANDA mid 5m cache outside git, shared costs, swing
structure, boxes, QM, month-sum t, Holm; `tests/edgekit.test.mjs`), windows 2010-19 replication / 2020-23 in sample / 2024 on out of
sample, after costs. Every study was then audited by a separate reader trying to refute it (look-ahead on cut series, costs, fills,
the pre-registration, every figure): no defect changed a verdict. **Bottom line: 0 of 12 pass. None is an edge; nothing live changed;
no rule is proposed.** The two passing rules of the repository stay the gold and USD/JPY volatility breakouts (forward records running).
OOS = out of sample, R a trade after costs, t of calendar-month sums:
- `box-touch-trend`: limit at the edge of an M15 / M5 swing box on the H1 side, stop 0.2 x box, target the far edge. FAIL (n 4,950,
  −0.199R, t −7.00; −0.068R before costs; 2010-19 −0.214R, n 16,858).
- `daily-zone-retest`: the Daily box before a strong breakout candle, entered on an H1 box break on the return. FAIL (n 302, −0.030R,
  t −0.36; before costs about zero; with the Weekly box side no better).
- `storyline-qm-sop`: BO -> VR -> CF, VR and CF QM breaks, limit in the CF zone. INCONCLUSIVE (gold H1: 12 trades in 17 years, 1 OOS).
- `h4-pullback-end`: the end of an H1 pullback (first H1 ChoCh back) inside an H4 trend, from the right half of the range. FAIL
  (n 120, +0.125R, t 0.77; in sample −0.036R).
- `vb-structure-filter`: gold / USD/JPY breakout only on the side of the H4 structure. FAIL (kept n 557, +0.124R, t 1.93, against the
  unfiltered +0.143R; kept minus dropped Welch t −0.44): the structure side adds nothing to the two breakouts.
- `direction-chain-gate`: the Daily / H4 / H1 chain (structure sides, or key-level taps) as a gate on a plain H1 box break, five
  markets. FAIL, 0 of 4 (n 782, −0.049R, t −1.27): "agree with the chain" did not beat "disagree".
- `barrier-qm-janda`: gold barrier, QM, the second break, limit at its engulf. FAIL (n 311, −0.101R, t −1.08; 2010-19 −0.166R).
- `eg-chain-50`: H1 engulf zone -> M15 engulf -> M5 confirmation, limit at the middle. FAIL (n 1,031, −0.219R, t −2.06).
- `session-sweep`: sweep of the Asia range, then an M5 QM back inside, target the other side. INCONCLUSIVE (n 27, −0.007R).
- `storyline-daily-gold`: Daily rejection of a fresh level + H4 external break, limit at the H1 pullback QM. FAIL (n 16, −0.333R;
  in sample −0.312R).
- `trendline-qm`: H1 trendline break, retest, M15 QM. INCONCLUSIVE (n 6 OOS; 2010-19 −0.190R).
- `regime-switch-book`: 22 of the night's method streams each kept only in the H4 regime (trend / range / pullback) it did best in,
  chosen on 2020-23. FAIL (n 2,997, −0.066R, t −1.59; unfiltered −0.103R): no market-cycle label rescues the methods.
What it teaches: before costs these entries sit at zero, so costs decide them; agreeing with the timeframe chain or the H4 side
did not pick better trades on any of them (as `ltf-structure` and `desk-rigor` found); the strict storyline readings are too rare to
judge. Never call any of these an edge, do not re-test variants on these years. Owner document:
`research/proposals/2026-11-23-overnight-edges.md`. Tests: `tests/<topic>.test.mjs` for each.
**Phase 2: holdout studies and the phase reader** (23 Nov 2026). Five hypotheses picked from an in-sample scan of the night's
trades (private notes, not in the repository) were pre-registered (de6a84363) and run once on the UNTOUCHED holdout: Set A = the
five read markets 2005-2009, Set B = NZD/USD, USD/CAD, USD/CHF, EUR/JPY, silver 2010 on (`edgekit` `HOLDOUT`, `HOLDOUT_MARKETS`;
Set B costs ASSUMED, not measured). Five-study Holm over the primary p values. Each audited by a separate reader: no defect changed
a verdict. **0 of 5 pass.** Pooled holdout, R a trade after costs, month-sum t:
- `holdout-vb-early`: the gold / USD/JPY breakout rule, fills before 06:00 UTC only. FAIL (n 4,521, +0.063R, t 2.22, one-sided p
  0.014; Set A +0.239R, Set B +0.012R; 2x costs −0.002R; Holm p 0.068). The nearest miss: early fills beat late ones on both
  sets (early minus late +0.097R, Welch t 3.83), but NZD/USD, the cleanest slice, was −0.043R (n 1,070) and outside gold and
  USD/JPY it is about zero after costs. A hypothesis, not an edge.
- `holdout-pullback-deep`: the H4 pullback end only after the pullback passed the 50 % line. FAIL (n 607, −0.110R, t −1.65).
- `holdout-phase-pick`: the phase reader chooses among box break / zone retest / pullback end. FAIL (n 6,233, −0.042R, t −2.82;
  control without the choice −0.024R, n 13,391): the phase choice made it worse.
- `holdout-h1-veto`: the breakout rule skipping days with a fresh H1 break against the fill. FAIL (n 19,454, −0.011R, t −1.14).
- `holdout-weekly-fade`: with the Weekly, against the Daily, at a Daily level. FAIL (n 3,342, −0.007R, t −0.36).
The phase reader `research/edge/_lib/phase.mjs` (`readPhase`, closed candles only: per D1 / H4 / H1 / M15 side, stage, BO / ChoCh,
ranges and their 50 %, box, the storyline step below; `tests/phase.test.mjs`) is shown on Charts as the "Market phase" panel
(`assets/ms-phase.js`, a copy compared by `tests/ms-phase.test.mjs`; display only, hidden for guests). A reading, not a tested rule.

## Big-candle fade with the target 25 % further (24 Nov 2026, owner: "what if we let the trade run 25% extra of the distance between the entry and tp")
`research/edge/bigfade-target-125/` (PREREGISTRATION.md pushed alone first; `run.mjs` imports `big-candle-fade` `signals()` and the
shared `exits()`, gate reproduced: 47,354 / +0.307R and 54,443 / +0.193R). The Equinox Big-candle fade's own trades (m15 k1.5 nobreak,
same fill, stop and 1-day limit) with the target at 1.25 x the distance from the fill to the candle's middle. **FAIL**: the longer
target is better trade by trade (+0.012R in 2015-26, month t 2.02; +0.026R in 2005-14, t 4.16) but the rule still loses after
costs with it: −0.235R a trade (n 54,443, 26 % winners) against −0.246R (30 %) with the candle's middle. Context only, not tested:
1.5 x −0.222R, 2 x −0.209R; in 2005-14 the 2 x target is about zero after costs (−0.002R). Gold and silver are worse with the
longer target, the forex pairs slightly better. The desk's target stays the candle's middle; the loss is the cost, not the exit.
Test: `tests/bigfade-target-125.test.mjs`.

## Big-candle fade with the target at 65 % of the candle (24 Nov 2026, owner: "Instead of 50 % tp try 65 %")
`research/edge/bigfade-target-65/` (PREREGISTRATION.md pushed alone first; the sister study's harness with the target as a share of
the CANDLE from its extreme, gate reproduced). **FAIL**: 65 % is better trade by trade (+0.020R in 2015-26, month t 2.92; +0.031R
in 2005-14, t 4.44) and still a loss after costs: −0.226R a trade (n 54,443, 24 % winners) against −0.246R (30 %) at 50 %.
Context only: 80 % −0.220R, 100 % −0.211R; in 2005-14 they are about zero after costs (−0.012R, −0.008R). No market is positive.
The desk's target stays 50 %. Two exit variants on these trades are enough: do not test another target on these years.
Test: `tests/bigfade-target-65.test.mjs`.

## Big-candle fade: the target sweep, no sweet spot (24 Nov 2026, owner: "Find the sweet spot")
`research/edge/bigfade-target-sweep/` (PREREGISTRATION.md pushed alone first): fifteen targets (50 % to 300 % of the candle, and
none = the stop or the 1-day limit ends the trade) on the desk's own trades, the target CHOSEN by R after costs on 2005-14 and
JUDGED on 2015-26. **FAIL**: the curve only rises with the distance, so the choice is "no target" (+0.066R after costs in
2005-14); judged on 2015-26 it makes +0.332R before costs and −0.107R after (n 54,443, 5 % winners, month t −2.65), better than
the desk's 50 % (−0.246R; +0.140R a trade, t 3.68) and still a loss. Every one of the fifteen loses after costs in 2015-26.
By market with the discovery-chosen target: only EUR/USD is above zero (+0.138R, month t 1.34, not significant). The fade's
winners run far (the before-cost R grows from +0.19R to +0.33R as the target goes), but a 5 % win rate at −0.107R is not a rule
to trade. The desk keeps 50 %. **This closes the target question on these trades** (three studies).
Test: `tests/bigfade-target-sweep.test.mjs`.

## Big-candle fade with a target nearer than 50 % (24 Nov 2026, owner: "Check if less 50 %")
`research/edge/bigfade-target-short/` (PREREGISTRATION.md pushed alone first; targets 45, 40, 35, 30, 25, 20, 10 % of the candle
beside the desk's 50 %, chosen on 2005-14, judged on 2015-26; a target the fill has already passed closes at the fill). **FAIL**:
50 % is the best of the eight in both windows and every nearer target loses more after costs in 2015-26: 45 % −0.260R, 40 %
−0.283R, 30 % −0.378R, 20 % −0.549R, 10 % −0.640R (50 %: −0.246R). Winners rise to 46 % at the 25 % target but the wins shrink
against the same cost; under 25 % the rule loses before costs too. With `bigfade-target-sweep` the whole curve is known: it
rises with the distance from 10 % to no target and never crosses zero after costs on 2015-26. Test: `tests/bigfade-target-short.test.mjs`.

## Big-candle fade entered on a 1-minute or 30-second ChoCh (24 Nov 2026, owner: "find a way to improve the win rate or add maybe m1 choch or 30s choch")
`research/edge/bigfade-choch/` (PREREGISTRATION.md pushed alone first; OANDA 1-minute candles 2018 → Oct 2026 on xau, eurusd, gbpusd,
usdjpy, audusd and 30-second candles 2024-26 on xau and eurusd, fetched into the shared cache; `run.mjs` `base` / `choch` / `walk`).
The desk's signals; instead of entering at once, wait up to 60 minutes for the first 1-minute close beyond the last confirmed
1-minute swing against the candle (five-candle swing), enter at the next open, stop past the highest high since the candle + 0.1 ATR,
the same 50 % target. **FAIL**: the win rate does rise, 70.4 % against 29.3 % at once (2022-26, z 38), but the entry is so much
later that the planned reward is 0.38R (median) against 3.08R: before costs it makes −0.007R a trade, after costs −0.138R (n 2,361,
month t −9.33) against −0.212R at once. Better than entering at once (+0.074R, Welch t 2.95, month t 3.16), still a loss; 2018-21
the same (68 % winners, −0.182R). Only 19 % of signals give a ChoCh trade: on 65 % the stop level (the candle's extreme + 0.1 ATR)
trades first, on 16 % the 50 % comes first. 30-second ChoCh, context only (gold + EUR/USD, 2024-26): 64.6 % winners, planned 0.61R,
−0.115R after costs (n 1,027). The run that counts is the second: the first left out the desk's "risk under the cost is no trade"
rule (said in RESULT.md). **A high win rate here is bought with the reward: never quote the 70 % without the −0.138R.**
Test: `tests/bigfade-choch.test.mjs`.

## Big-candle fade, only the trades whose cost is small against their risk (24 Nov 2026, owner: "there must be a way to improve the fade of m15")
`research/edge/bigfade-cost-ratio/` (PREREGISTRATION.md pushed alone first; `bigfade-target-65` `trade()`, gate reproduced). The
desk's own trades, kept only when the round-trip cost is at most 10 % of the risk (both known at the entry). **FAIL**: 1,794 of
54,443 trades are kept in 2015-26 and they make +0.033R before costs, −0.041R after (month t −1.37); 2005-14 −0.040R (n 3,214).
**The finding that closes the fade: its before-cost R lives in the tight-stop trades.** The dropped trades make +0.198R before
costs and pay 0.45R; the trades with room for the cost make about +0.03R before it. So the "+0.19R before costs" is not an edge
waiting for a cheaper broker: it is the arithmetic of a stop a few pips from the entry. Context only: no threshold (5-30 %) is
positive after costs in both windows; gold alone +0.143R on 298 kept trades (t 1.47, not significant, picked after looking).
Six studies of these trades (target x4, entry timing, cost ratio): do not test another variant on these years. The desk stays a
paper record. Test: `tests/bigfade-cost-ratio.test.mjs`.

## FVG return with cost at most 5 % of risk, on eight unread markets (24 Nov 2026, owner: "I was expecting more studies")
`research/edge/fvg-cost5-holdout/` (PREREGISTRATION.md pushed alone first). The one cell `equinox-cost-ratio`'s context showed above
zero in both windows, tested where no FVG study had looked: GBP/JPY, AUD/JPY, CAD/JPY, EUR/GBP, EUR/AUD, Nasdaq 100, S&P 500, DAX,
2020-26, "large" = over the market's own 2019 median gap, costs ASSUMED. **FAIL**: +0.043R before costs, +0.014R after (n 7,074,
month t 0.89); 2020-22 +0.055R (t 2.46), 2023-26 −0.017R; at twice the cost −0.015R. The hint did not hold; the FVG return is
closed with the other fade / gap rules. Test: `tests/fvg-cost5-holdout.test.mjs`.

## GBP/JPY breakout, a forward record (24 Nov 2026)
`research/edge/gbpjpy-vol-breakout-forward/` (PREREGISTRATION.md pushed alone first; a copy of the USD/JPY forward record's code).
T1 on GBP/JPY for complete UTC weekdays from 2026-11-25, the yen-crosses study's cost, bands from its 2016 → 19 Nov 2026 trades
(`baseline.json`, gated n 2,069 / +0.070R). GBP/JPY was the best of five yen crosses on its history, so the measured range is
optimistic; "confirmed" at 240 trades also needs the total at TWICE the cost above zero. `vb-forward.yml` writes council-data
`research/forward/gbpjpy-vol-breakout.json`. Nothing trades. First reading: too few (n 0). Test:
`tests/gbpjpy-vol-breakout-forward.test.mjs`.

## Twenty combinations of the owner's methods (24 Nov 2026, owner: "use 20 agents to keep studying, do combinations of the strategies I've given")
Twenty pre-registered studies, one combination each (PREREGISTRATION.md committed alone before each run; `research/edge/<topic>/`,
`tests/<topic>.test.mjs`), five markets (xau, eurusd, gbpusd, usdjpy, audusd), discovery 2005-14 and confirmation 2015 to Oct
2026, judged AFTER the shared costs on month-sum t with Holm. **19 FAIL, 1 INCONCLUSIVE, 0 PASS; nothing live changed, no rule
proposed.** Best cell after costs in 2015-26 (R a trade, n, month t):
`h4eg-m15-range-cf` (H4 engulf zone + M15 break / range / confirmation) −0.049 (8,855, −3.36) · `vb-msnr-side` (direction call on
the breakouts) with the call +0.068 against it +0.121, difference t −0.96: no filter · `ifvg-daily-eg-zone` −0.012 (9,289, −0.80) ·
`sweep-m5-engulf-limit` −0.121 (3,152, −2.56) · `d1-dom-h1-ef` −0.043 (1,535, −1.10) · `asia-sweep-ifvg` −0.080 (3,425, −2.92; the
plain close back inside is +0.07 to +0.09 before costs) · `h1-origin-h4-range` (premium / discount) −0.063 (6,470, −3.49) ·
`eg-chain-msnr-side` −0.107 (8,920, −2.52) · `vb-next-day-eg` −0.082 (980, −2.42) · `gap-level-engulf` −0.018 (5,250, −0.66) ·
`pdhl-sweep-m5-shift` −0.017 (3,298, −0.70) · `h1-box-retest-engulf` −0.100 (6,443, −3.66) · `h1-qm-h4-turn-m15-eg` INCONCLUSIVE
(n 172 / 220) · `london-reversal-ny-eg` −0.054 (1,114, −1.32) · `ef-chain-h4-h1-m15` −0.106 (3,152, −5.88) · `dom-h4-vr-overlap`
−0.034 (17,428, −2.04) · `pair-divergence-ifvg` −0.044 (1,597, −1.22) · `h4-eg-cisd-m15` −0.061 (30,191, −6.49; inside a zone
loses about 0.05R less than away from one) · `equal-pool-m5-confirm` +0.063 (1,056, 1.41) but −0.076 in 2005-14 · `tl3-m15-engulf`
−0.121 (2,097, −3.99). The pattern is the one of every earlier grid: about zero before costs, the cost decides, and no key level,
direction call, session or confluence picks the better trades. Do not re-test variants of these on these years. The agents shared
one checkout and a three-slot run queue (4 cores); each committed only its own paths.

## The auto-researcher: nine workers that never stop (five at the start; four more on 25 Nov 2026, owner: "add more 4 helpers to the researcher to speed it more": workers 6-9, same version `auto-1`, only the seeds differ; `researcher.yml` runs `[1..9]`) (25 Nov 2026, owner: "a 24h researcher that does studies and try million of simulations of different combinations … never stops till i say", "5 researcher agents so its 5x the results")
`research/edge/auto-researcher/` (PREREGISTRATION.md committed alone first, `engine.mjs`, `tests/auto-researcher.test.mjs`) and
`.github/workflows/researcher.yml` (free runner minutes; five matrix jobs; each works about 5.5 hours, saves to council-data
`research/auto/worker-<n>.json` every 25 minutes and dispatches its own next run; cancel the runs, or set the repository variable
`RESEARCHER_OFF` to 1, to stop). A seeded generator of rules over H1 OANDA mid candles of ten markets: a trigger (breakout,
fade, pullback, big candle, block break, deviation, the owner's engulf, sweep; worker 5 combines two) + filters (hour, weekday,
trend, volatility) + an exit (stop 0.5-3 ATR, target 0-6R, time limit). **Three stages**: A search 2005-14 (n >= 250, +0.04R
net, month t >= 3), B validation 2015-19 (n >= 100, mean > 0, t >= 1.5, the side-flipped twin negative), C holdout 2020 on,
ONE look per market / trigger / side group, a **lead** only with t >= 2 AND Holm p < 0.05 over every C look made. Every try is
counted and the file says how many chance candidates the tries should give; a lead is never an edge (it goes to a pre-registered
forward record). About 100 tries a second a worker. Read the state: `node research/edge/auto-researcher/engine.mjs report
<dir with the worker files>`. A first smoke run: 8,600 tries in 90 seconds, 12 survived A, 1 candidate, which failed on C
(−0.088R, t −1.24). No threshold, grid or window changes while a version runs; a change is `auto-2` and is counted apart.
Not yet in it: the owner's EF zones, Mosha VR / CF, the iFVG and the Telegram-downloads folder on his laptop (needs the folder
shared with this session). Tests: `tests/auto-researcher.test.mjs` (7).

## The late-evening Break fade at the broker's own ticks (25 Nov 2026)
`research/edge/fade-late-tick-exec/` (PREREGISTRATION.md pushed alone first; `run.mjs fetch|report`, MEANING.md, RESULT.md, result.json). The `m15 none atr 2R all` Break fade whose break candle starts at 20-22 UTC, XAUUSD and USDJPY, 2023-12 to 2026-11-20, entered at the demo broker's ask / bid (tick probe `fills` / `marks`). **INCONCLUSIVE on coverage, negative in substance**: −0.452R a trade after commission (n 354 resolved of 523, month t −3.98) against +0.075R on mid candles; 119 orders had no entry quote, 50 an unresolved exit (49 "window not read", USD/JPY). 21:00 UTC (rollover) is the worst hour: USD/JPY −1.12R, entry spread median 0.53R. Gold about −0.23R everywhere. Hours were picked after looking at these years: an execution measurement, never a rule. Nothing live changed.

## The auto-researcher's USD/CHF lead at the broker's own ticks (25 Nov 2026)
`research/edge/usdchf-blk-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|report`, MEANING.md, RESULT.md, result.json). The researcher's one lead (USD/CHF, the 19:00 UTC H1 close beyond the previous 3 candles' range faded at the 20:00 open, stop 1 ATR, target 0.5R, out at 00:00 UTC; +0.081R on mid candles) filled at the demo broker's bid / ask, 185 orders 2023-12 to 2026-11 (every order quoted and resolved). **FAIL**: −0.011R a trade after commission (month t −0.26); tick minus mid −0.059R (month t −2.10). 138 of 185 trades were open inside the 21:00-22:59 UTC rollover and made −0.076R against +0.179R for the 47 that were not (found after the result, not a rule). No forward record, no variants on these years. A lead of the auto-researcher must be re-priced at the broker's quotes before anything else. Test: `tests/usdchf-blk-exec.test.mjs`.

## Worker 10: the auto-researcher on NQ alone (25 Nov 2026, owner: "have one worker just for NQ try all the edges possible and do combinations")
`research/edge/auto-researcher/engine.mjs` `FAMILY[10] = ['nq']`, `NQ_WORKER` 10, `NQ_COST`: the same engine, grids, three stages and bars as the other nine (still `auto-1`; like workers 6-9 only the market and the seed differ), but every rule is on NAS100 (OANDA H1 mid, the cache or the candle service; data starts about 2010, so window A is 2010-14), every trigger kind (breakout, fade, pullback, big candle, block break, deviation, engulf, sweep), one trigger or two combined (half each), with the usual filters and exits. **No cost is charged** (owner, 25 Nov 2026: "no cost because will be futures"; `NQ_COST` 0), so every NQ figure of this worker is BEFORE costs, against rule 4's usual "net of costs": micro futures still pay a tick and about a dollar a side, so a lead is re-priced at real quotes before it means anything. The engine can charge a share of the entry price (`D.costRel`; the demo's measured NAS100 spread was 2.7e-5, `index-vol-breakout-hourcost`) if `NQ_COST` is set. Its state is `worker-10.json` (and lanes `worker-10-<lane>.json`) in council-data `research/auto/`; `report` counts its looks in the same Holm. `researcher.yml` runs 1-10 (`worker=10` starts it alone). A lead stays a lead until it is re-priced at the broker's own quotes (`usdchf-*-exec`) and then judged forward. Test: `tests/auto-researcher.test.mjs` (the NQ-only test).

## The auto-researcher's second USD/CHF lead at the broker's own ticks (25 Nov 2026)
`research/edge/usdchf-fade-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|report`, MEANING.md, RESULT.md, result.json). The researcher's `usdchf|fade|short` lead (a close above the previous 5 H1 highs sold at the next open at 20-22 UTC; stop 0.75 x ATR(14), 1R, out after 12 candles; +0.240R on mid candles 2020 on, Holm 0.0036) filled at the demo broker's bid / ask, 127 orders 2023-12 to 2026-11. **TOO FEW as pre-registered**: 33 orders had no quote to enter on (the rollover), 94 resolved (bar 100). Mid +0.225R; at the broker +0.011R before and −0.034R after commission (month t −0.25); tick minus mid −0.214R (t −2.31). Both researcher leads are mid-candle results the broker's quotes remove. No forward record; no variant on these years. Test: `tests/usdchf-fade-exec.test.mjs`.

**Second runner for five workers (25 Nov 2026, owner: "More speed")**: `researcher.yml` has a matrix `shard` 0 / 1; shard 1 (lanes 4-7, files `worker-<W>-4..7.json`, same engine and seeds-by-lane) runs for workers 1-6 and 10 (17 research jobs in all; 25 Nov 2026 owner: "double the worker and jobs": the free plan's 20 concurrent jobs are the ceiling, so 17 leaves room for the council loop and CI), so the council loop and CI always find a free runner (a free plan allows 20 at once). Only shard 0 dispatches the next run (it starts both shards); the input `shard` (0 or 1) starts one shard alone. Never add shards to every worker: 20 jobs would starve the council loop.

## The auto-researcher's NAS100 breakout lead, tested on its own (25 Nov 2026, owner: "NAS100 breakout, long, focus on that")
`research/edge/nas100-brk-long-focus/` (PREREGISTRATION.md committed alone first, one wording amendment before any result; `run.mjs`,
RESULT.md, result.json; `tests/nas100-brk-long-focus.test.mjs`). The rule: worker 10's lead `nas100|brk|long` on OANDA NAS100 H1,
long when the close beats the previous 20 highs, entry 14-21 UTC, close above the 200-bar average, stop 1 ATR, 4R, out after 96 h.
Gate: the engine on the full file (131,132 bars from 2005) gives A n 1,018 +0.198R, B n 473 +0.370R, C n 645 +0.484R. **PASS on the
five pre-registered tests, so a CANDIDATE for a forward record, never an edge**: at an assumed 6e-5 cost C is +0.464R (t 4.86);
the same long filters with no breakout +0.098R and 2,000 random filter-only draws none near it; 16 of 16 one-at-a-time neighbours
positive in A, B and C; other indices positive but about a fifth the size (US500 +0.155R, pooled +0.095R, month t 2.28, JP225 0);
best year 25 % of the C total. Weak points said in RESULT.md: the other indices are one bull market seen five times, 2026 so far
is −0.05R (n 74), the rule came out of 118 million tries, and the cost is assumed, not a futures quote. Expect nearer +0.1R than
+0.46R forward. Proposed next (owner): a forward record from 26 Nov 2026, then a measured broker cost. Nothing live changed.
Local reruns of research fetches need `node --use-env-proxy`; the engine's `loadMarket` prefers a local 5-minute cache, so the
study reads its own fetched H1 file.

**NQ1: the auto-researcher's Nasdaq leads, one Equinox desk** (25 Nov 2026, owner: "all nasdaq studies put it altogether and call it NQ1 in
equinox, and fill from january till now", then "NQ1 should be the nasdaq leads"; it replaces the same-day NAS100 breakout desk, and turnaround
Tuesday and the breakout of the day were on it for a few hours and taken off). `council/edge-desks-2.mjs` `nq1Trades` (`DESKS2.nq1`, market nas100,
`extra: { '5m': 60 }` days; loop line `--only fade,…,jpyvb,nq1,lyriac,dom`; `nq1/desk.json` + `detail/`; kinds `nq1-l1`, `l2`, `l4`, `l5`, `l6`, `nq1-t1`; `datahealth.mjs`,
`mosha-desk.mjs` `clean` know them). Five of the seven NAS100 leads the auto-researcher had on 25 Nov 2026 (Holm below 0.05 over every holdout look;
`NQ1_LEADS`, genomes FROZEN, a lead found later joins only by a deliberate change; `l3`, the rule of `research/edge/nas100-brk-long-focus`, and `l7` were
taken off at the owner's word: "remove 3 and 7", both slightly negative in 2026) read
on H1 candles built from the 5-minute ones (closed bars only, thin bars dropped) with the engine's own `sig`, `atr`, `sma`, `atrPct` (the engine
now exports `sig` and `atrPct`; behaviour unchanged), the entry the next hour's open, managed on 5-minute candles like every desk, ONE position at a
time PER READING; **plus `nq1-t1` = index-vol-breakout T1 on NAS100** (`vbDays`, k 0.5: the UTC open +/- 0.5 x the previous range, stop back at the open, out at 21:00 UTC; it lost its placebo test; owner: "Nasdaq breakout of the day should be in NQ1"). Not in it: the NQ open run (a council system) and anything of the ICT desk (a separate edge). **Readings overlap (several are long
at once): totals are not additive, and the leads are probably one effect, the Nasdaq's rise, found in several forms.** Before costs (the research
ran at none: futures). **The January-onward history is NOT new evidence: 2026 lies inside the years the search and the follow-up already read;
only trades from 26 Nov 2026 are forward.** Filled with `node --use-env-proxy council/edge-desks.mjs <dir> --days 330 --from 2026-01-01 --only nq1`.
Tests: `tests/nq1-desk.test.mjs`.

**ZERO: turnaround Tuesday on the Nasdaq, one Equinox desk** (25 Nov 2026, owner: "put it in another strategy and call it ZERO"; "NQ1 and ZERO are 2 different
things"; the Nasdaq breakout of the day went back to NQ1). `council/edge-desks-2.mjs` `zeroTrades` (`DESKS2.zero`, market nas100; loop line `--only …,nq1,zero,lyriac,dom`;
`zero/desk.json`; kind `zero-tue`): turnaround-tuesday R2 on NAS100 by the study's own `tradingDays`, `weekPairs`, `buildDays`, `trade` (the first trading day of a week closed
down more than 1 %, buy that close, stop 2 ATR(20 days), out at the next trading day's close; R before costs and financing; an open trade is read to the last candle).
Before costs; 1 Jan - 25 Nov 2026: 5 trades, 4 won, +0.169R (inside the years the study read). Tests: `tests/nq1-desk.test.mjs`.

**The NAS100 breakout as an Equinox desk** (25 Nov 2026, owner: "make it an edge for equinox and fill the months from January").
`council/edge-desks-2.mjs` `nasbrkTrades` (`DESKS2.nasbrk`, kind `nasbrk-h1`, market nas100, `extra: { '5m': 60 }` days of warm-up for the 200-bar
average and the ATR; the loop line is `--only fade,…,jpyvb,nasbrk,lyriac,dom`): the study's rule read on H1 candles built from the 5-minute ones
(closed bars only, thin bars dropped as the engine does), the engine's own `atr` and `sma`; a long at the next open when that hour is 14-21 UTC,
stop 1 ATR(14) below, 4R, out after 96 hours, ONE position at a time (a signal waits until the hour after the last trade's exit; an open trade
blocks later ones). It is managed on 5-minute candles like every desk, so the order of stop and target inside an hour is read exactly (the study
read hourly candles, stop first). Before costs. Page: Equinox tab "NAS100 breakout" (`#v-nasbrk`), `desk-trades.js` `DESKS.nasbrk`,
`desk-live.js`; `datahealth.mjs` lists `nasbrk/desk.json`; `mosha-desk.mjs` `clean` takes the kind. History filled from 1 Jan 2026 with
`node council/edge-desks.mjs <dir> --days 330 --from 2026-01-01 --only nasbrk` (74 closed trades, 16 won, −2.4R before costs, −0.032R a trade:
the study's own 2026, n 74, was −0.05R after its assumed cost). A paper record of a candidate that passed its follow-up but is not an edge;
2026 so far is flat to slightly negative. Tests: `tests/nasbrk-desk.test.mjs` (signal bars checked one by one, one position at a time, the
engine's first trade, no look-ahead, wiring).

**Box fade without gold, silver and USD/CAD** (25 Nov 2026, owner: "in box fade remove usdcad silver gold"). `council/edge-desks-2.mjs` `BOX_MARKETS` = the study's ten markets less
xau, xag and usdcad (seven: EUR/USD, GBP/USD, USD/JPY, AUD/USD, NZD/USD, USD/CHF, EUR/JPY); `DESKS2.boxfade.markets` reads them; the other fade / gap desks keep their ten.
`council/edge-desks.mjs` `buildDesk` now drops a stored record of a market the desk no longer reads, so the three markets' Box fade records leave `boxfade/desk.json` on the
loop's next run after this merges (every other desk's markets list is the full list its records come from; nothing else changes). Test: `tests/edge-desks-2.test.mjs`.

**DOM zone desk on eight markets** (25 Nov 2026, owner: "DOM zone remove euraud cadjpy gbpjpy usdchf nzdusd dax40 sp500 silver eurusd and gbpusd"). `council/edge-desks-2.mjs`
`DOM_DESK_MARKETS` = the job's eighteen less those ten = gold, AUD/USD, USD/JPY, USD/CAD, EUR/JPY, AUD/JPY, EUR/GBP, Nasdaq 100; `DESKS2.dom.markets` reads them. The desk's stored
records of the ten leave `dom/desk.json` on the loop's next run after this merges (`buildDesk` drops a record of a market the desk no longer reads). The demo JOB (`council/dom-demo.mjs`,
its `config.dom.markets`, the $100 account) is NOT changed: it still arms its eighteen unless `config.dom.markets` narrows them; ask the owner if that is meant too. Test: `tests/edge-desks-2.test.mjs`.

**FVG return without GBP/USD** (25 Nov 2026, owner: "FVG return GBPUSD remove"). `council/edge-desks-2.mjs` `FVG_MARKETS` = the study's ten markets less GBP/USD (nine); `DESKS2.fvg.markets`
reads them. The desk's GBP/USD records leave `fvg/desk.json` on the loop's next run after this merges (`buildDesk` drops a record of a market the desk no longer reads). The other
fade / gap desks keep their markets. Test: `tests/edge-desks-2.test.mjs`.

**Round-number fade on five markets** (25 Nov 2026, owner: "Round-number fade trades remove gold silver nzdusd usdjpy eurjpy"). `council/edge-desks-2.mjs` `ROUND_MARKETS` = the study's ten markets less
those five = EUR/USD, GBP/USD, AUD/USD, USD/CAD, USD/CHF; `DESKS2.roundfade.markets` reads them (the round levels in play are the forex 0.0050 ones). The five markets' records leave
`roundfade/desk.json` on the loop's next run after this merges. Test: `tests/edge-desks-2.test.mjs`.

**Break fade without gold** (25 Nov 2026, owner: "Brake fade remove gold" = the Break fade desk). `council/edge-desks-2.mjs` `BREAK_MARKETS` = the study's ten markets less gold (nine);
`DESKS2.fade.markets` reads them; gold's records leave `fade/desk.json` on the loop's next run after this merges. Note: the Lyriac desk still trades its gold breakout (a different rule).
Test: `tests/edge-desks-2.test.mjs`.

**Orders follow the edge's markets** (25 Nov 2026, owner: "All the orders must be the ones included in the edge"). The demo mirror's Equinox book (`council/ctrader-mirror.mjs` `EQX.not`: Break fade not gold, FVG return not GBP/USD) and the bridge feed (`api/_eqx-bridge.js` `NOT`) never copy a record of a market its desk dropped, even an older stored one; the DOM demo job (`council/dom-demo.mjs` `DESK_MARKETS`) arms only the DOM desk's eight markets (`config.dom.markets` may narrow them, never widen). A test compares each list with `DESKS2` in `council/edge-desks-2.mjs`: change a desk's markets and these lists together. Positions already open on a dropped market run to their own exits with their stops.

**Box fade without EUR/JPY** (25 Nov 2026, owner: "Box fade remove eurjpy"): `BOX_MARKETS` is now six markets (EUR/USD, GBP/USD, USD/JPY, AUD/USD, NZD/USD, USD/CHF); its stored EUR/JPY records leave `boxfade/desk.json` on the loop's next run.

## The researcher looks for rules that follow market structure (26 Nov 2026, owner: "Tell the researcher to look the edges following market structure")
`research/edge/auto-researcher` workers **11** and **12** (PREREGISTRATION.md section "Two market-structure workers", committed alone first; version, windows, bars, stages and the Holm rule over every C look unchanged; workers 1-10 draw exactly what they drew before, checked against main's engine on 30,000 draws). `engine.mjs` `struct(D, P)`: swings of `P` candles a side, known only `P` candles later; a close beyond the last unbroken swing = a break; `bk` (+1 / -1), `kd` (1 = bos, with the structure; 2 = choch, against it), `st` (the structure's direction), `dp` (how far a non-break candle that closed with the structure pulled back into the leg). Triggers `bos`, `choch` (followed or faded), `mspb` (pullback of at least `d`); filter `ms` / `msP` = the same structure with a larger swing (with / against / none), read in `simulate` only when a rule carries it. Grids `MS_SPACE` (P 2-8, d 0.382-0.786, msP 8-30). Worker 11 = one structure trigger; worker 12 = a structure trigger plus a second trigger that must agree (structure or one of the eight older kinds). Markets `MS_MARKETS` = the ten and `nas100` (Nasdaq before costs, as worker 10). **Runner budget**: the workflow already used the 20 jobs a free plan allows, so workers 7 and 9 (duplicates of 5 / 6 and of 3) stopped: `researcher.yml` maps a start of worker 7 to 11 and of 9 to 12 (their own chains hand over by themselves after the merge), one runner each; the files of 7 and 9 stay and are still counted. The Agent Farm shows 11 and 12 ("Sol", "Ivy") at those two desks (`IDS`). A lead from these workers is a lead like any other: re-priced at the broker's quotes before it means anything. Earlier hand-made structure studies (`ltf-structure`, `direction-chain-gate`, `vb-structure-filter`) all failed, so the prior is low. Tests: `tests/auto-researcher.test.mjs` (two new).


## The auto-researcher, version auto-2: EG, EF and BO only, 2019 to now, t above 1 (26 Nov 2026, owner: "save what we got now and make it focus only in EG EF BO, and i only want results from 2019 till today t above 1 is okey")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-2" (committed alone first). **auto-1 is saved and stopped**: its 96 worker files are council-data `research/auto-1/`, its last report (593.7 million tries, 6,915 holdout looks, 9 leads, all long NAS100) is `research/edge/auto-researcher/auto-1-final.json`. `engine.mjs` `VERSION` is `auto-2`; a worker file of another version is started afresh, and `report` counts auto-2 files only. auto-1's `WIN`, `BAR`, `FAMILY`, `genome`, `sig` kinds and `simulate` stay exported unchanged (the desks, the Nasdaq demo job and the tick studies import them).
- **Rules** (`genome2`, `K2`): one trigger or two agreeing on the same H1 candle, of `eg` (an engulf completes; `egAt`), `egr` (the first return to a standing engulf zone that closes back out on the engulf's side), `ef` (the first close through a standing zone's far side, traded in the direction of the failure; `zones(D, life)`, one causal pass, life 12 / 24 / 48 / 96 candles) and `bo` (a close beyond the last unbroken swing, `struct`, P 2 / 3 / 5 / 8; any break, with the structure, or against it). Filters and exits as auto-1. Markets: the ten and the Nasdaq (before costs); worker 10 Nasdaq only. Every worker draws the same kind of rule (only seeds differ).
- **Windows and bars** (`WIN2`, `BAR2`, `resultOk`): search 2019-2022 (n >= 100, mean > 0, month t >= 1, the flipped twin negative), check 2023 to now once per group (n >= 50, mean > 0, t >= 1), and 2019 to now t >= 1. A rule clearing all three is a **result** (each file keeps its best 200 by the 2019-now t; `report` lists them). A **lead** still needs check n >= 100, t >= 2 and Holm under 0.05 over every check look.
- **What a result is worth**: about one random rule in forty clears these bars by luck, and a worker makes about a hundred tries a second: a one-minute trial gave 64 results. The list is something to look through, never an edge or evidence; anything taken further is re-priced at the broker's quotes first. Never quote a result's t without saying this.
- `researcher.yml` is unchanged (workers 1-6, 8, 10, 11, 12; a worker missing a market's candles skips that market). Read the state: `node research/edge/auto-researcher/engine.mjs report <dir with the worker files>`. Tests: `tests/auto-researcher.test.mjs` (two new).

## The auto-researcher, version auto-5: EG, EF, BO and CHoCH on 2024 to now (28 Nov 2026, owner: "Now look from 2024 till today focus hard on eg ef bo market structure choch combinations")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-5" (committed alone first). auto-4 is saved: its last local
report (1.94 million tries, 10,936 checks) is `auto-4-final.json`. `engine.mjs` `VERSION` is `auto-5`: the auto-4 rule shape
(timeframes M15-H4, higher-timeframe zone, entries, stop modes) with triggers `K5` = `eg`, `egr`, `ef`, `efr`, `choch` and `bo` (a
close beyond the last unbroken swing, 2 / 3 / 5 / 8 a side, `any` / `bos` / `choch`), one or two that agree on one candle (two of
the same kind only with different swing sizes; `group4` tells BO kinds apart). `WIN2`: search 2024-01-01 to 2025-07-01, check
2025-07-01 to now, all = 2024 to now; bars and the Holm lead rule unchanged. 2024 to now only (amendment, owner: "Just focus on the time I told u"): no
2021-2023 figure is read or reported. The exec studies that gated against `D.idx2.C[0]` now name their own start
date (2024 for the EUR/JPY ones, 2023 for gold-bo8). Shorter windows let luck clear the bars more easily, and 2024 on is a rising
gold / Nasdaq / USD/JPY: a result is a list to look through; a lead goes to the broker's quotes and a forward record.
Takes effect for the cloud workers once it is on main. Tests: `tests/auto-researcher.test.mjs` ("auto-5").

## Three auto-3 families at the broker's own ticks, 2025 onwards only (28-29 Nov 2026, owner: "Use 3 agents", "Only 2025 onwards")
Each pre-registered alone first; tick probe `fills` / `marks`; paper research, nothing live changed. **`nas100-eg-exec`: PASS, 3 of 3**
(NAS100 engulf buys: +0.349R a trade after financing, n 56, month t 3.91; +0.476R, n 55, t 2.78; +0.108R, n 85, t 2.21; e1 / e2 are the
same entries with two targets). **`usdjpy-ef48-exec`: FAIL** (+0.139R, n 131, month t 1.59; the auto-3 figure came mostly from 2024).
**`gold-ef24-exec`: PASS** (gold engulf-failure buy, Tue-Thu, stop 3 ATR, 4R: +0.602R after commission and financing, n 86, month t
2.39; 2025 +1.07R, 2026 +0.04R). All on years the search read: execution checks, not new evidence; all long readings of rising markets
that overlap NQ1 / NQ2 and Lyriac. Candidates for a forward record at most, never edges. Tests: `tests/<topic>.test.mjs`.

## Two gold auto-6 results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/gold-auto6-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|dead|report <probe dir>`, MEANING.md,
RESULT.md, result.json; probe tags `ga6-entry-1..3`, `ga6-fills-1`, `ga6-dead-1`). The two strongest market-entry gold results of auto-6 (gate:
equal to the engine's `simulate4`): g1 an M30 engulf zone (12 candles) fails, traded the way of the failure at the next open, stop 2 ATR, 6R, 24
candles; g2 an M5 close beyond the last 2-a-side swing, entry 01-04 UTC, ATR in its top 70 %, stop 3 ATR, 2R, 96 candles. **PASS, 2 of 2**:
g1 +0.176R a trade after commission and financing (n 772, month t 4.50; mid +0.182R), g2 +0.146R (n 579, month t 5.19); every order resolved.
g1 earns only on trades held over the 21:00-22:59 UTC break and its buys beat its sells (rising gold); g2 is even by side and holds no night. On
years the search read: candidates for a forward record (both on the Obsidian desk), never edges. Test: `tests/gold-auto6-exec.test.mjs`.

## Two USD/CAD auto-6 results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/usdcad-auto6-exec/` (PREREGISTRATION.md pushed alone first; tags `uc6-*`). c1 an M15 CHoCH (3 a side) faded Mon-Fri with the trend,
stop 2 ATR, 2R, 240 candles; c2 the same with 5 a side, busy ATR, stop 1.5 ATR, 2R, 48 candles. **PASS, 2 of 2**: c1 +0.173R a trade after
commission and an ASSUMED 0.5 pip a night (n 629, month t 4.45), c2 +0.237R (n 332, t 3.46). Raw-spread account (quoted spread 0 at the
entries). c1's sells make nothing (buys in a rising USD/CAD). On years the search read: candidates, never edges.

## Three Nasdaq 5-, 15- and 30-minute results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/nas100-auto6-exec/` (PREREGISTRATION.md pushed alone first, naming the mid-cost screen of 74 groups that chose them; probe batches of
1,000). q1 an M5 CHoCH (8 a side) faded Tue-Thu against the trend, stop 1 ATR, no target, 96 candles; q2 an M30 return to an engulf zone, busy
ATR, stop 0.5 ATR, 6R; q3 an M15 CHoCH followed, sells only, Tue-Thu, against the trend, candle stop, 6R. **PASS, 3 of 3**: q1 +0.518R a trade
after financing (n 643, month t 3.85), q2 +0.400R (n 541, t 3.74), q3 +0.559R (n 313, t 4.27); tick minus mid -0.02 to -0.05R. q1 lives on 88
time exits (+10.4R each); q2 / q3 earn most over the 21:00 UTC break. On years the search read: candidates, never edges.

## Two Nasdaq 1-minute results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/nas100-1m-exec/` (PREREGISTRATION.md pushed alone first, naming the mid-cost screen that chose the rules; n1 a seeded sample of 1,500
of its orders). n1 an M1 engulf 22-06 UTC with the trend, stop 1.5 ATR, 6R; n2 an M1 CHoCH faded 01-07 UTC with the trend, quiet ATR, stop 3 ATR,
3R. **FAIL on the primary, 1 of 2 pass**: n1 +0.017R a trade after financing (n 1,489, month t 0.19; mid +0.169R); n2 +0.087R (n 1,734, month t
2.11; 2025 -0.014R, 2026 +0.203R). Tick minus mid -0.15R / -0.09R: on a few-point stop the spread and the broker's stop fills take most of a
1-minute Nasdaq rule. The researcher's best 1-minute rule (+0.338R) fell to +0.009R at the spread on mid candles alone. Do not price more
1-minute Nasdaq results without a stop of 15 points or more.

## The EUR/USD, GBP/USD and AUD/USD auto-6 results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
Three pre-registered studies (`research/edge/{eurusd,gbpusd,audusd}-auto6-exec/`, the usdcad-auto6-exec method: entry marks, fills,
time-limit marks; commission measured, financing ASSUMED at 0.5 pip a night, Wednesday three; the account quotes a raw spread of 0).
Net R a trade after costs, month t:
- **EUR/USD: PASS, 2 of 2.** e1 (M30 engulf-zone failure, 96 candles, quiet ATR, 2 ATR stop, 6R, 24 candles) +0.185R (n 584, t 2.69);
  e2 (M15 CHoCH followed, Wed-Fri, busy ATR, candle stop, 3R) +0.159R (n 348, t 2.14). e1 lives on time exits held over the break.
- **GBP/USD: PASS, 2 of 2.** p1 (H1 CHoCH followed, quiet ATR, candle stop, 4R, 8 candles) +0.243R (n 420, t 3.01); p2 (M30 engulf-zone
  failure, no target, 48 candles) +0.175R (n 729, t 2.14; lives on time exits held over the 21:00-22:59 UTC break).
- **AUD/USD: FAIL on the primary, 1 of 2.** a1 (M5 CHoCH faded, 19-22 UTC, 3 ATR, 1R) -0.223R (n 344, t -3.27: a 6-pip stop open over
  the rollover, stop-outs fill at -1.25R at the broker); a2 (M15 engulf-zone return, 11-14 UTC, 2 ATR, 6R, 4 candles) +0.168R (n 319, t 3.32).
On years the search read: candidates for a forward record at most, never edges. Nothing live changed. Tests: `tests/<topic>.test.mjs`.

## Two USD/JPY auto-6 results at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/usdjpy-auto6-exec/` (PREREGISTRATION.md pushed alone first; the `gold-auto6-exec` method, tags `uj6-*`). j1 an H1 engulf against
the 200-candle average, busy ATR, stop 3 ATR, 0.5R, 24 candles; j2 an M30 return to an engulf zone (12 candles), same filters, out after 240
candles (gate equal to the engine). **PASS, 2 of 2**: j1 +0.116R a trade after commission and an ASSUMED 0.5 pip a night (n 329, month t 5.09),
j2 +0.111R (n 334, month t 3.90); about 3 in 4 trades win; even by side and year; not dependent on the 21:00 UTC break. On years the search
read: candidates, never edges.

## The auto-researcher's USD/JPY morning breakout at the broker's own ticks (26 Nov 2026, owner: "usdjpy run")
`research/edge/usdjpy-brk-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|report <probe dir>`, MEANING.md, RESULT.md, result.json). The near-lead of auto-1 (USD/JPY: an H1 close above the previous 10 highs and above the 200-hour average, bought at the next open at 07-12 UTC on a Tuesday, Wednesday or Thursday; stop 3 x ATR(14), 3R, out after 8 H1 candles; Holm p 0.067, so not a lead by the researcher's rule), 131 orders 2023-12 to 2026-11, filled at the demo broker's ask and closed at its bid (tick probe tags `jpyb-entry`, `jpyb-dead`, `jpyb-fills-1`). **PASS**: +0.250R a trade after commission (n 131, month t 3.31), equal to the mid-candle +0.252R; every order had an entry quote, no exit unresolved; 107 time exits (+0.50R), 23 stops, 1 target; 2024 +0.32R, 2025 +0.24R, 2026 +0.20R. The cost is not what it rests on (a stop of about 54 pips, never open in the rollover). **Not answered by the pass**: found on these years out of about 554 million tries; the weekday filter may be luck (Mon + Fri 0.000R, every weekday +0.129R on the search data); buys only in a rising USD/JPY; it overlaps the USD/JPY breakout of the day. A candidate for a forward paper / demo record, never an edge; no variant on these years. Nothing live changed. Test: `tests/usdjpy-brk-exec.test.mjs`.

## The researcher's gold 8-swing break at the broker's own ticks (27 Nov 2026, owner: "Yes" to pricing the gold result)
`research/edge/gold-bo8-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|report <probe dir>`,
MEANING.md, RESULT.md, result.json; probe tags `gbo8-entry`, `gbo8-dead`, `gbo8-fills-1/2`). The auto-2 result
`xau|bo8any|long|none|0.75|6` (an H1 close above the last unbroken 8-a-side H1 swing high, bought at the next open; stop 0.75 x
ATR(14), target 6R, out after 24 H1 candles; gate: equal to the engine's `simulate`), 282 orders 2023-12 to 2026-11, filled at the
demo broker's ask and closed at its bid, after commission (0.000024 a side) and the demo's overnight financing on a gold buy.
**PASS**: +0.714R a trade after costs (n 280, month t 4.02; mid +0.739R; 2 without an entry quote, none unresolved); every year
positive; without the ten best trades +0.52R. Found among about 4 million looks on these same years and long only in a rising gold:
a candidate for a forward record, never an edge; the rollover split in RESULT.md is a selection effect. Nothing live changed.
Test: `tests/gold-bo8-exec.test.mjs`.

## The NAS100 5-minute results at the measured spread (29 Nov 2026)
`research/edge/nas100-5m-cost/` (PREREGISTRATION.md and `family.json` = 1,747 frozen auto-6 rules, committed alone first; `run.mjs`,
RESULT.md, result.json). The engine's own `simulate4` with the demo's NAS100 spread (2.7e-5 x price a round trip), 2025-01 to
2026-11-21. **PASS on the bar** for the family's best rule (fade a 2-a-side M5 CHoCH, limit at the signal candle's middle for 12
candles, stop 1.5 ATR, out after 12 candles): +0.078R a trade after the spread (n 4,681, month t 3.69), but the check half alone
t 1.92 and +0.02R at twice the cost; it fades (+0.17R Jan-Jul 2025, +0.05R since). 1,728 of 1,747 rules stay positive (one effect
found many times). Mid candles flatter a limit at the middle: the broker's own ticks are the next test. In sample; never an edge.
Test: `tests/nas100-5m-cost.test.mjs`.

## The Nasdaq M30 failed-zone lead at the broker's own ticks (1 Dec 2026, owner: "I want guaranteed profit every month, and the lowest drawdown possible")
`research/edge/nas100-ef30-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|dead|report <probe dir> [commit] [obsidian desk.json]`, MEANING.md, RESULT.md, result.json; probe tags `ne30-*`; the `nas100-leads-exec` method). No rule guarantees a month (said to the owner); the bar is a screen. The one unpriced Nasdaq auto-6 lead that met it on mid candles, `L11` = an M30 engulf zone up to 12 candles old fails, traded the way of the failure at the next open, stop 1.5 ATR, 2R, 24 candles (the Nasdaq twin of gold g1). **PASS**: +0.096R a trade after financing (n 953, month t 4.21; mid +0.111R), 2025-01 to 2026-11-21. 2026 alone: +65.3R on 451 trades, 0 losing months of 11 (weakest May +0.38R), worst drawdown 11.2R. Caveats: chosen twice on these years; 2025 +0.051R against 2026 +0.145R; most of it in trades open over the 21:00-22:59 UTC break (+0.296R, n 218, against +0.036R); 209 of its 451 trades in 2026 overlap the live Nasdaq rules (f1, q3). On the desk's 2026 records after costs, one unit a trade: live set +355.8R, worst drawdown 14.3R; with L11 +421.1R, 14.9R. Screened beside it and not priced: USD/CAD 15-minute engulf (+100.8R, drawdown 20.9R) and USD/CHF 5-minute fade (21:00-23:00 UTC only; falls to +17.5R at twice the cost). A candidate, never an edge; not on the desk and not live: both need the owner. Test: `tests/nas100-ef30-exec.test.mjs`.

## What plain market structure does, event by event (1 Dec 2026, owner: "study about market structure, be a master on it")
`research/edge/structure-map/` (PREREGISTRATION.md committed alone first; `EDGE_DATA=<cache> node run.mjs`, MEANING.md, RESULT.md, result.json with all 480 cells). The auto-researcher's own detector (`engine.mjs` `struct`: P-a-side swings, a close beyond the last unbroken swing; BOS with the structure, CHoCH against it; pullback depth into the leg) on nas100, xau, usdjpy, usdcad x M5 / M15 / M30 / H1 / H4 x P 3 / 5 x four events (BOS followed, CHoCH followed, CHoCH faded, a 50 % pullback with the structure) x the structure of the timeframe above (any / with / against). Fixed stop 1.5 ATR, 2R, 48 candles, after costs, entries 2025-01 to 2026-11-21, 194,000 trades. **0 of 480 cells hold.** Before costs every event is between -0.02R and +0.02R a trade; the cost (about 0.07R) makes each a loss (-0.06R to -0.09R). By timeframe after costs: M5 -0.10R, M15 -0.05R, M30 -0.03R, H1 about 0, H4 +0.04R (n 2,657, not significant). With the timeframe above loses 0.02-0.04R less than against it on every event (a followed BOS: Welch t 3.09, same sign both years): a reason not to fight it, never a reason to enter. Character: gold rewarded following a BOS (+0.15R before costs, a trending market in both years), USD/CAD rewarded fading a CHoCH (+0.08R; the desk's c1 / c2 idea), the Nasdaq and USD/JPY nothing. So the passing Obsidian rules do not earn from the structure event but from what is added: the hour, the market's character, volatility, and the exit. No rule proposed; no variant on these years. Test: `tests/structure-map.test.mjs`.

## The owner's structure reading as one rule, tested (2 Dec 2026, owner: "Keep improving your market structure, learn anything u can")
`research/edge/owner-qm/` (PREREGISTRATION.md committed alone first; `EDGE_DATA=<5-minute cache> node run.mjs`, MEANING.md, RESULT.md, result.json). The
reading of the section above written as ONE mechanical rule: the move of the timeframe above (`major`: swings 3 a side; a BO with the trend sets the protected level
= the origin of the broken leg; the direction turns only on a close beyond that level, so a close through an inside swing is the pullback), its pullback one timeframe
down from the running extreme to the head (`setups`, swings 2 a side), the ChoCh (first close beyond the last swing against the move inside the pullback), the QM (the
swing before the head), stop past the head by one cost, target the pullback's start. Entries: L a limit at the QM, C a 5-minute ChoCh that CLOSES inside the zone
(QM to head; H4 → H1 only), M market at the ChoCh close (control). xau, nas100, usdjpy, usdcad, entries 2025-01 to 21 Nov 2026, after costs, 25 tests, Holm.
**FAIL, 0 of 25.** Pooled R a trade after costs: H4 → H1 limit −0.185 (n 192), confirmation −0.511 (n 33, too few), market +0.019 (n 439); H1 → M15 limit −0.106
(n 750), market −0.004 (n 1,620). What it teaches: the ChoCh entry is about zero (as `structure-map`); under half the setups come back to the QM and those are the
weaker ones (the runners never fill a limit); from the QM the target is 11-13R away on average and 17-20 % get there, so the exit is where this reading loses. It does
NOT judge the owner's own choice of setups or his hand exits. One run; no variant on these years. `major` / `setups` are the functions to reuse when marking a chart
the owner's way (they found his own 1 Dec trade's head, ChoCh level and QM exactly). Test: `tests/owner-qm.test.mjs`.

## The auto-researcher's 82 leads on 2021-2024 (2 Dec 2026, owner: "Test in the last 4/5 years and see which ones survive")
`research/edge/auto6-leads-holdout/` (PREREGISTRATION.md and `leads.json`, the 82 auto-6 leads of 2 Dec frozen as A01-A82, committed alone first;
`node --use-env-proxy holdout.mjs <cache dir>`: NOT named run.mjs, the imported `obsidian-holdout/run.mjs` starts itself for any file of that name;
RESULT.md, result.json). The engine's `simulate4` on OANDA candles 2021-2024, after costs, month t, Holm over 82. **1 of 82 survives, 2 held up, 79 did
not repeat** (17 above zero; median -0.033R; NAS100 M1 43 of 48 lose). Survivor A23 = USD/CHF M5 CHoCH fade at 21-23 UTC (+0.165R, n 767, t 3.67) but
negative at twice the assumed cost (rollover hours): a broker's-ticks check at most. Held up (a shortlist, not a pass): A77 NAS100 M5 engulf-zone return
(+0.090R, n 1,558, t 1.51), A68 NAS100 M5 engulf 02-03 UTC (+0.070R, n 655, t 1.26). A lead of the auto-researcher is a 2025-26 finding until it
repeats elsewhere; never an edge. Nothing live changed. Test: `tests/auto6-leads-holdout.test.mjs`.

## The auto-researcher, version auto-7: the owner's structure skill (3 Dec 2026, owner: "on but use the new skill")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-7" (committed alone first). auto-6 is saved: its last report
(1.47 billion tries, 82 leads, 1 of them repeating on 2021-24: `auto6-leads-holdout`) is `auto-6-final.json`, its worker files are
council-data `research/auto-6/`. `engine.mjs` `VERSION` is `auto-7`; the worker draws `genome7` / `simulate7` (older code stays exported).
`struct7(D, P)`: body swings (P 2 / 3 / 5 a side), a break = a BODY close beyond the last unbroken body swing (BO with the structure,
CHoCH against it); at a CHoCH the head = the extreme body swing of the leg it ends, the QM = the swing of that side before the head
(none, or a QM past the head = no trade). Entry = a limit at the QM from the CHoCH close for 6 / 12 / 24 candles (a new break or a
close past the head cancels it), stop past the head's wick by 0.1 ATR, target 1-6R or a time exit. Working timeframes M5, M15, M30,
H1 (`WORK7`), a higher one or two steps up (`UP7`); filters drawn on or off: the higher timeframe's body structure agrees (`align`),
the QM inside a standing higher-timeframe engulf zone of the trade's side (`inzone`), no opposite zone within 1R (`noOpp`). Windows,
bars, placebo and the lead rule are auto-6's. A result is a list to look through; the hand test of this reading (`owner-qm`) failed.
Test: `tests/auto-researcher.test.mjs` ("auto-7").

## The owner's structure reading as a check on Obsidian (4-5 Dec 2026)
Three pre-registered checks of the owner's structure reading on the Obsidian rules (f1 f2 q1 q2 q3 g1 g2 g3 c1 c2), each on the
`obsidian-holdout` harness, fills 2021-2024, after costs; each asked whether skipping the trades the reading rejects helps.
- `obsidian-h1-direction` (the L3XUS direction call on H1, trade with it): FAIL 0 of 3.
- `obsidian-tf-chain` (with the M15 move and the H1 target at least 1R ahead): FAIL 0 of 3; the kept trades did worse.
- `obsidian-m15-target` (5 Dec, owner: "use that to help Obsidian so you know when to trade the trade or not"): the owner's
  target rule, a continuation of the M15 aims at the M15 high / low and a reversal at the near edge of the next fresh M15 zone;
  a trade whose take-profit lies beyond that target is skipped. FAIL 1 of 3: about 60 % of trades aim past it and they did the
  same (kept -0.020R, skipped -0.021R, Welch t +0.02). A first run counted the sells of the two no-take-profit rules as skipped
  (a missing take-profit read as zero); fixed the same day, RESULT.md says so.
None of the three changes a live rule. The reading stays the owner's discretionary method for placing his own trades
(the `gold-structure-marking` skill, outside the repo); no variant of these checks is tried on the same years.

## The M15 move against the H4, tested on gold (5 Dec 2026, owner: "The gold sell against H4 worked because M15 was bearish", "Do studie on this")
`research/edge/m15-move-gold/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`, not run.mjs; RESULT.md,
result.json). The owner's small trade as one rule on gold: a flip of the M15 fast read starts a move, an M5 pullback and M5 turn back
within 8 hours, market entry, stop past the M5 pullback's head, target the next fresh opposing M15 engulf zone (>= 1R), split by
the H4 read at entry. OANDA mid M5, 2020-07 to 4 Dec 2026, after costs. **FAIL 1 of 3**: against the H4 -0.142R in sample
(month t -2.52) and -0.192R out of sample (-2.41); with the H4 -0.113R; before costs about zero (-0.021R), the 0.30 cost on
tight M5 stops makes it a loss. On Obsidian's own 2026 gold trades (desk R before costs, descriptive) the M15 direction alone
did not separate either (with +0.185R, against +0.163R). The reading stays the owner's eye for his own trades. Test:
`tests/m15-move-gold.test.mjs`.

## No trade into a zone just tapped, no trade after a sweep, tested on gold (5 Dec 2026, owner's reasons for three losses, then "Yes")
`research/edge/gold-zone-sweep-check/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`; RESULT.md, result.json).
The owner's reasons for three losses of `m15-move-gold` ("he tapped demand zone", "he wicked the last low", "recent supply was trap")
as two checks: Z, the fill in or just past an opposing M15 engulf zone tapped in the last 2 hours and not broken; S, an M5 sweep of the
latest swing against the trade in the last hour. **FAIL on both sets, 0 of 3 each**: they block 79 % of the `m15-move-gold` trades
(kept -0.209R, blocked -0.129R) and 74 % of Obsidian's gold rules g1-g3 on 2021-2024 (kept -0.052R, blocked -0.045R). Small zones and
swept swings are next to almost every fill; the owner picks the one that matters by eye. Nothing live changed. Test:
`tests/gold-zone-sweep-check.test.mjs`.


## "Price coming from an FVG normally fails", tested on gold (5 Dec 2026, owner: "Price coming from fvg normaly fails", "Study it")
`research/edge/gold-fvg-fails/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`; RESULT.md, result.json).
Two readings, each with its own verdict. **A, a turn off an M15 FVG fails: DOES NOT HOLD.** The respect trade at the first return into
the gap is +0.002R before costs in sample and +0.005R out of sample (15,098 trades): a coin toss, which loses only through its costs
(-0.216R after). **B, a push that leaves FVGs into a fresh H1 / H4 engulf zone, the zone holds: DOES NOT HOLD (2 of 3).** The zone
trade after an FVG arrival beats a quiet arrival (-0.023R vs -0.074R, Welch t 2.05, better in both periods and in every year
2020-2026, month-paired t 1.96), on H1 zones only; but it is not positive after costs (month t -0.97). At most a filter, not an edge.
Nothing live changed. Test: `tests/gold-fvg-fails.test.mjs`.

## A fast FVG push into a fresh H1 zone as a skip filter on Obsidian's gold rules (5 Dec 2026, owner: "The second one", "Yes, run it")
`research/edge/obsidian-fvg-push-check/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`; RESULT.md,
result.json). The owner's meaning of "price coming from an FVG normally fails" (a push that leaves FVGs into a zone fails there) as a
skip: an Obsidian gold trade (g1-g3, holdout harness) that goes with such a push into a fresh opposite H1 zone touched in the last 4
hours. **FAIL, 0 of 3**: on 2021-2024 it blocks 8 % of the trades and they did better than the kept ones (+0.001R vs -0.052R, Welch
t -0.65); the same with H4 zones and with quiet arrivals. Not a filter for Obsidian. Nothing live changed. Test:
`tests/obsidian-fvg-push-check.test.mjs`.

## An M5 CHoCH at a location as an entry condition on Obsidian's gold rules (5 Dec 2026, owner: "before enter why not waiting for m5 line chart choch", "Test the location one")
`research/edge/obsidian-choch-location/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`; RESULT.md,
result.json). On the week of 30 Nov the M5 line chart had already turned the trade's way at 22 of the 24 gold entries, so the CHoCH
alone sorts little; the test asks whether a CHoCH whose head came off a place (an H1 zone of the trade's side, or the M15 QM) does.
**FAIL, 0 of 3**: on 2021-2024 it keeps 44 % of g1-g3's trades and they did worse than the rest (-0.066R vs -0.033R, Welch t
-0.77); the M15 QM alone backs 149 trades (+0.064R, too few). Nothing live changed. Test: `tests/obsidian-choch-location.test.mjs`.

## No room, a chased entry, or the extreme already taken, as a skip filter on Obsidian's gold rules (5 Dec 2026, owner: "study and find a way to improve our accuracy")
`research/edge/obsidian-room-chase/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle dir>`; RESULT.md,
result.json). The three faults of the worked losing trade of Tue 1 Dec (a g2 sell) as one skip check on g1-g3: a fresh opposite
H1 / H4 zone within 1R ahead (R), an entry candle of at least 2x the mean true range running with the trade (C), the previous
day's low / high taken at least 30 minutes earlier with the fill near or past it (L). **FAIL, 2 of 4**: on 2021-2024 it skips half
the trades; kept -0.025R / win 39.4 %, skipped -0.070R / win 37.1 %, better in both halves, but Welch t 1.07 and win z 1.50 (bars
2). L alone picks the better trades; on 2025-2026 the skipped trades did better. Nothing live changed. Test:
`tests/obsidian-room-chase.test.mjs`.

## Obsidian's gold rules and three leads on 2010-2019 (5 Dec 2026, owner: "keep study keep going u can do it")
`research/edge/obsidian-gold-early/` (PREREGISTRATION.md committed alone first; `node study.mjs <candle cache dir>`; RESULT.md,
result.json). Three leads seen only after the 2021-2024 results (keep only after the M5 has turned; skip a chased entry candle; the
room-chase check on sells) tested on gold M5 2010-2019, years no Obsidian rule or check had been run on. **All three FAIL**: the
M5-turned lead points the wrong way, the chased-entry lead is a wash, the sells lead is right in both halves but t 0.51. Reported:
g1-g3 themselves lose on 2010-2019 (-0.055R a trade, n 9,607, month t -4.23, 9 of 10 years), as on 2021-2024 (-0.047R); they show
a profit only on 2025-2026, the years they were found on. Nothing live changed. Test: `tests/obsidian-gold-early.test.mjs`.

## A gold rule that holds in every period: searched, none found (5 Dec 2026, owner: "search for a rule that holds everywhere", "use 4 agents to help u")
`research/edge/gold-robust-search/` (PREREGISTRATION.md and PREREGISTRATION-family2.md committed alone first; two amendments before
any run, from a data check of the candles and an independent code review: weekend and bad-tick candles dropped, the twice-cost test
charged on the same trades, the broker's triple-swap day; RESULT.md, result.json, result-family2.json). Family 1: 19,872 rules of
the owner's structure entries (engulf, EG return / failure, BO / BOS / CHoCH, sweeps, breakouts; M15-H4) chosen on 2010-2019 only:
**none passes** (month t >= 3 and 7 of 10 years), and the rules look like their side-flipped placebo twins (646 vs 510 positive,
best month t 2.43 vs 2.11). Family 2: seven published gold effects (trend, Asian / US hours, fading big days, Monday): **none holds**;
the 252-day trend is positive in every period but small (t 0.60 on 2010-2019); fading a big day loses. The discovery files (9 MB)
are kept outside the repository. Nothing live changed. Tests: `tests/gold-robust-search.test.mjs`,
`tests/gold-robust-search-family2.test.mjs`.

## Gold structure rules on 2024 to today: one holds on its unseen months (5 Dec 2026, owner: "Only focus 2024 till today")
`research/edge/gold-recent-search/` (PREREGISTRATION.md committed alone first; finalists committed before the confirmation run;
RESULT.md, result.json). `gold-robust-search`'s 19,872-rule grid chosen on 2024-01 to 2025-06 (sells must not lose), tested on
2025-07 to 2026-12-04. **1 of 4 finalists HOLDS**: the M30 BOS (2-a-side swings) pullback limit 0.5 ATR behind the close in London
hours (07-12 UTC), stop 3 ATR, 2R: unseen months 106 trades, +0.295R, month t 2.48, Holm p 0.026, sells +0.43R, twice the cost
+0.27R. Doubts: as many placebo twins passed the discovery bar as real rules (7 vs 5); it lost on 2020-2023 (-0.063R); mid candles,
not yet at the broker's ticks. A candidate for a tick check and a forward paper record (owner's call). Nothing live changed. Test:
`tests/gold-recent-search.test.mjs`.

## Gold M5 and the Nasdaq on 2024 to today: none found (5 Dec 2026, owner: "Keep looking for studies")
Two more searches on `gold-recent-search`'s split (chosen on 2024-01 to 2025-06, kept only if they hold on 2025-07 onwards), each
pre-registered and committed alone first.
- `research/edge/gold-recent-m5`: the grid on gold M5 (4,968 rules, M15 engulf zone as the location). **0 passed discovery** (4
  placebo twins did); it stopped there. On M5 the $0.30 is a large share of the stop and the grid loses as a whole.
- `research/edge/nas100-recent-search`: the full grid on the NAS100 CFD (19,872 rules, measured spread and financing). 27 passed
  discovery against 31 placebo twins; **0 of 5 finalists hold** (best: H1 50-candle breakout +0.074R, month t 1.21, buys losing).
- Third pre-registration of the day: `research/edge/gold-bos-london-exec`, the one rule that held (the M30 BOS pullback in London)
  at the demo broker's own ticks, 2025 onwards; run separately.

## Breakouts that hold, and sweeps into a fresh H1 zone, tested on gold (5 Dec 2026, owner: "keep going, find more studies")
Two pre-registered studies of the owner's reading (gold-structure-marking 4b), gold 2010-2019 / 2020-07 to 2023 / 2024 onwards,
after costs; chart days are UTC+2.
- `research/edge/gold-breakout-hold`: breakouts of the previous day's and Asia's high / low taken on the first M15 close, two
  closes, the H1 close or a retest. **FAIL**: all lose on 2010-2023; 2024 onwards +0.03 to +0.05R (t about 1.2), from the buys
  only (gold's rise). No confirmation picks better breakouts than the first close. Fading them is worse.
- `research/edge/gold-sweep-h1-zone`: a sweep into a fresh H1 engulf zone, then an M5 CHoCH back. **FAIL**: -0.08R / +0.06R /
  -0.15R by window (n 169 / 58 / 54); the zone loses less than a sweep with no zone, not significantly (Welch t 0.73).
Shared code: `gold-breakout-hold/study.mjs` (chart days, levels, the trade).

## The M30 BOS pullback in London at the broker's own ticks: it holds (5 Dec 2026)
`research/edge/gold-bos-london-exec` (pre-registered, amendment for the limit-entry passes committed alone before any tick):
every limit order of `gold-recent-search`'s one survivor from 2025-01 to 2026-12-04 at the demo broker's own XAUUSD bid / ask
(`tick-probe.yml`, tags bosl-place-1, bosl-entry-1, bosl-exit-1), commission and financing charged. **PASS**: 2025-01 onwards
+0.255R a trade (149 fills, month t 2.67; mid +0.276R); 2025-07 onwards (unseen) +0.282R (105, month t 2.59). Tick fills as good
as mid; costs about 0.02R. Caveats in its RESULT.md (placebo, lost on 2020-23, small n). Next: a forward paper record, the owner's
call (rule 3). Nothing live changed.

## The M30 BOS pullback in London: a forward paper record (5 Dec 2026, owner: "Yes")
`research/edge/gold-bos-london-forward` (pre-registered, pushed alone first): the frozen rule's orders placed from Mon 7 Dec 2026,
on OANDA mid M5 gold, net of $0.30, commission and a buy's financing, judged against a month-block bootstrap of its 2025-07 to
2026-12-04 trades (`baseline.json`, n 106, +0.288R). Checkpoints at 50 closed trades (about 8 months: fails below the measured
range's 5th percentile) and 100 (confirmed only above the no-edge world's 95th percentile with month t >= 2). Runs in
`vb-forward.yml` (weekdays 04:41 UTC) to council-data `research/forward/gold-bos-london.json`. Paper only: nothing trades and no
live job reads it; a demo account or paper desk is a later owner decision (rule 3). The scheduled workflow runs main's code, so the
record starts once this branch is merged.

## The M30 BOS pullback in London: its neighbours, and ten other markets (5 Dec 2026, owner: "Continue")
Two pre-registered checks of the one surviving gold rule (both pushed alone first).
- `research/edge/gold-bos-london-neighbours` **PASS**: 86 % of its 486 neighbouring settings make money on 2025-07 onwards (median
  +0.119R; flipped twins 7 %). London hours 07-12 / 08-13 carry it (06-11 is about zero). 2020-2023: 24 % positive.
- `research/edge/bos-london-markets` **FAIL**: the frozen rule on ten other markets 2024 onwards: 1 of 10 positive, pooled -0.036R
  (n 2,409). Gold-only, recent-years behaviour; the forward record on gold decides.

## The M30 BOS pullback in London: not a matter of how much gold moves (5 Dec 2026, owner: "Keep going")
`research/edge/gold-bos-london-regime` (pre-registered alone first) **FAIL**: tagged by gold's daily ATR / close percentile
(previous 500 days), the frozen rule earns nothing on 2010-2019 (large range +0.023R, small +0.006R) and on 2020-2023 the large-range
trades lose (-0.176R, n 163). On 2024 onwards both halves earn (+0.289R / +0.281R). The 200-day average side does not split it
either. No switch known at the signal; the forward record decides.

## The owner's QM entry on gold, 2024 onwards, with nearer targets (5 Dec 2026, owner: "Focus only 2024 onwards")
`research/edge/gold-qm-recent` (pre-registered alone first) **FAIL**: `owner-qm`'s setups on gold, H4 -> H1 and H1 -> M15, limit at
the QM or market at the ChoCh, target 1 / 1.5 / 2 / 3R or the pullback's start, chosen on 2024-01 to 2025-06: 0 of 20 cells passed
(best month t +0.29). The H1 -> M15 limit at the QM loses at every target (-0.10R to -0.28R); market entries are about zero.

## Silver on 2024 to today: none found (5 Dec 2026, owner: "Keep going, more studies on 2024 onwards")
`research/edge/silver-recent-search` (pre-registered alone first; empty finalist list committed before any later month) **FAIL**:
`gold-robust-search`'s 19,872-rule grid on silver, chosen on 2024-01 to 2025-06: 0 passed the discovery bar (1 placebo twin did);
12 % of rules made money after costs against 21 % of their side-flipped twins. The search stopped before July 2025 was read.

## The New York open on the Nasdaq 100 CFD, 2024 onwards: none holds (5 Dec 2026, owner: "focus only on nasdaq and gold")
`research/edge/nas100-ny-open-recent` (pre-registered, one amendment before any result, 10 cells): opening-range breakout and its
failure (5 / 15 / 30 minutes), the overnight high / low sweep at the open, the first hour's direction on gap days; chosen on 2024-01
to 2025-06, judged on 2025-07 onwards. **FAIL**: 4 cells chosen (0 placebo twins), none holds (Holm p 1.00). Best on the unseen
months: first hour against a gap of 0.2 % or more +0.069R, month t 0.55, n 137. The 15-minute breakout lost (-0.027R) after
+0.074R on 2020-2023; fades of failed breakouts lose.

## A quiet candle, then the break, on gold and the Nasdaq 100, 2024 onwards: none found (5 Dec 2026, owner: "focus only on nasdaq and gold")
`research/edge/squeeze-recent` (pre-registered alone first, 12 cells): the D1 NR4 day, the H4 NR7 candle and an H1 Bollinger squeeze,
the break of the quiet candle's range with the stop at its other side, 1R or 2R, gold and NAS100. **FAIL**: none met the discovery
bar on 2024-01 to 2025-06 (best gold H4 NR7 2R +0.133R, month t 1.21; every Nasdaq cell lost), so nothing was judged. One of 12
side-flipped twins met it (fading the Nasdaq H1 squeeze), about chance.

## A zone's CMP, its failure and its retest, tested on gold and the Nasdaq (5 Dec 2026, owner: "focus only on nasdaq and gold")
`research/edge/zone-cmp-recent` (pre-registered alone first, 12 cells): the owner's "no CMP, the zone fails" rule on gold and the
Nasdaq 100, 2024 onwards, H1 and H4 EG zones with the CMP read on M15 / H1: (a) CMP, trade with the zone; (b) failure, trade
through to the next zone; (c) the failed zone's retest with its own CMP. **FAIL**: no cell met the 2024-01 to 2025-06 discovery bar.
As a description the reading is right (33-43 % of taps fail before any CMP), but trading the failure does not pay after costs, and
waiting for the CMP does no better than the plain tap (as `grid6-dom-confirm`). Exploratory only, chosen after the run: the Nasdaq
H1 failed-zone retest on zones tapped at least one candle after they formed (+0.34R / +0.25R / +0.10R on D / C / 2020-23); no
unseen candles are left to test it on, so only a forward record could judge it.

## Gold session sweep, 2024 onwards: no edge (5 Dec 2026, owner: "focus only on nasdaq and gold", "Focus only 2024 onwards")
`research/edge/gold-session-sweep-recent` (pre-registered alone first, 12 cells): a London or New York sweep of the Asia range or the
previous day's high / low, then an M5 CHoCH (market) or FVG (limit) back inside; stop beyond the sweep, 1R / 2R / the range's other
side. **FAIL**: all 12 lose after costs on 2024-01 to 2025-06 (best -0.009R, n 78), so none was judged. New York loses in every
period (FVG 1R -0.269R on 2025-07 onwards, t -3.27). The London FVG cells' gain on 2025-26 follows losses on 2024-25 and 2020-23: a
sign flip, not a rule. Cost is small (0.01-0.05R); most trades end at the stop. Test: `tests/gold-session-sweep-recent.test.mjs`.

## Gold systems: levers that do not touch the entries, tested (5 Dec 2026, owner: "find how to improve the ones we already have or reduce the drawdown")
`research/edge/gold-systems-drawdown` (pre-registered alone first; test `tests/gold-systems-drawdown.test.mjs`): break-even after
+1 / 1.5 / 2R, half off at +1 / 1.5R, daily and weekly loss stops, caps on open and same-direction trades, no new trade around US
CPI / payrolls / Fed decisions, on Obsidian gold, DOM 4R, Lyriac's gold breakout, the M30 BOS London candidate and the four as one
book; chosen on 2024-01 to 2025-06, judged on 2025-07 onwards. **FAIL**: no lever holds (three DOM cells cleared the discovery gate
and made DOM worse on the unseen months, Holm p 1). No proposal. Described, not tested: the four together have about 40 % of their
summed drawdown (weekly correlation 0.11-0.34), and risk a trade is the lever that matters: Obsidian at 2 % a trade reached -50 %
in 99 % of 12-month paths drawn from 2021-2023, at 0.5 % in 6 %.

## The Nasdaq rules we run: drawdown levers (5 Dec 2026, owner: "find how to improve the ones we already have or reduce the drawdown")
`research/edge/nas100-systems-drawdown` (pre-registered alone first; test `tests/nas100-systems-drawdown.test.mjs`): nine levers
that leave the entries alone, on the NQ2 leads l1 / l5 (book N) and on the live Obsidian Nasdaq rules (book O); chosen on 2024-01 to
2025-06, judged on 2025-07 onwards. **PASS, weak**: only skipping US CPI / payrolls / FOMC days on l1 / l5 held (max drawdown on the
unseen months 21.7R to 19.6R; random skips of as many trades match it 1 time in 9; it cost net R on 2024-25 and 2020-23). No lever
raises net R (Holm p >= 0.67); break-even and partial exits hurt l1 / l5; 87 % of l5's trades open while an l1 trade is open (one
bet). Book O lost 135R on 2020-2023, so its drawdown is set by risk a trade. Proposal (owner's choice):
`research/proposals/2026-12-05-nq-leads-release-days.md`.

## A daily regime gate on the Obsidian books (5 Dec 2026, owner: "Find better solutions")
`research/edge/obsidian-regime-gate` (pre-registered alone first) **FAIL**: 8 daily gates a book (200-day side, with / against the
200-day, 50 / 200, 20-day volatility half, trend strength, a self switch on the last 60 trades, the 21-day move, the other market's
21-day move) on the Obsidian gold book and the live Obsidian Nasdaq book, chosen on 2020-2022, judged on 2023-2024 (2025 onwards in
sample, reported). None reached t 2. Gold lost in every half of every gate on 2020-2022, and its gains since 2025 came in every
regime. Nearest: the Nasdaq book's self switch (trade only while its last 60 closed trades sum to >= 0): 2023-2024 +15.5R with a
35R drawdown against -98R / 154R, but t 1.46, Holm p 0.58, a time-shift placebo matches it 11 % of the time, and it is negative at
twice the cost. A thing to watch on the forward record, not a rule. No proposal.

## How to size the gold and Nasdaq systems as one book (5 Dec 2026, owner: "Find better solutions")
`research/edge/systems-book-sizing` (pre-registered alone first; test `tests/systems-book-sizing.test.mjs`; the folder `book-sizing`
was taken by an 11 Nov study) **FAIL**: Obsidian gold, DOM, Lyriac's breakout, the M30 BOS London candidate, the NQ2 leads and the
Obsidian Nasdaq book as one book, 8 schemes at the same average risk, Holm. Inverse-volatility weights beat equal risk a trade in
every window (return / max drawdown on 2025-07 onwards 23.5 against 17.5; -0.07 against -0.74 on 2020-2023) but p 0.06, Holm 0.37:
consistent, not proven. A cap on open risk, halving in a drawdown, a system switch and a gold-cluster limit add nothing. Equal risk a
trade is weak because 54 % of the trades are DOM, the weakest edge. Keeping the worst drawdown since 2020 under 15 % needs about 0.03 %
average risk a trade (three of the systems lost through 2021-2023). No proposal.

## The structure grid on the Nasdaq's M5, 2024 to today: none holds (5 Dec 2026)
`research/edge/nas100-recent-m5`: gold-recent-m5's 4,968-rule grid (23 structure triggers, an M15 engulf zone or not, the 200
average or not, market or limit, three stops, 1-3R, three hour windows) on the NAS100 CFD's M5, at the measured costs; chosen on
2024-01 to 2025-06 (D), judged on 2025-07 to 2026-11 (C). 6 rules passed D against 10 side-flipped placebo twins, all one family.
The finalist, an M5 EF return within 12 candles with the 200 average (stop 1.5 ATR, 2R), went from +0.089R a trade (n 1,449,
month t 2.94) to +0.004R (n 1,352, t 0.11) on C, -0.024R at twice the cost; 2020-23 -0.041R (n 3,900, every year negative).
**FAIL**: the same answer as the Nasdaq's M15-H4 and gold's M5. Nothing live changed.

## Opening prices as a premium / discount side, gold and the Nasdaq, 2024 onwards: no edge (5 Dec 2026)
`research/edge/open-price-bias-recent`: M15 engulf and CHoCH entries in London and New York on gold and the NAS100 CFD, taken only
below the New York midnight, 17:00 daily or weekly open for buys (above for sells), against the same entries unfiltered and the
opposite pairing; 12 cells, Holm. **FAIL, 0 of 12**: the aligned side beat the opposite in 7 of 12 cells on 2024-01 to 2025-06,
2 of 12 on 2025-07 onwards, 7 of 12 on 2020-23 (a coin flip); on the daily open it was worse (gold engulf aligned -0.143R a trade,
n 1,152, against -0.011R opposite, Welch t -3.48). The base entries are no edge either (gold M15 engulf about -0.07R net). Nothing
live changed; the open's side is not a filter on these entries.

## SMT divergence at session extremes on the Nasdaq, 2024 onwards: none (5 Dec 2026)
`research/edge/nas100-smt-recent`: sweeps of the previous day's, Asia's or London's untouched high / low in the London (02:00-05:00
New York) or New York (08:30-11:00) window, entered at a Nasdaq M5 CHoCH within 2 hours, stop at the sweep's extreme, 1R / 2R / the
range's other side; classed by whether the S&P 500 CFD took its level too (both = the control). 9 cells. **FAIL**: no cell met the
discovery bar on 2024-01 to 2025-06; on 2025-07 onwards the divergence cells lost (Nasdaq-only 1R -0.173R a trade, n 33) while the
plain sweep was flat (+0.023R, n 83); no divergence-minus-control difference reaches t 2 in any period. SMT adds nothing here, as
ict-smt and ict-smt-2008 found; a review tag at most. Nothing live changed.

## The minutes after US releases, gold and the Nasdaq, 2024 onwards: no edge, one lead (5 Dec 2026)
`research/edge/release-minutes-recent`: the first 5 / 15-minute range after US CPI and payrolls (08:30 New York) and FOMC (14:00) on
the NAS100 CFD and gold, M5 mid candles; a break (first M5 close beyond, stop at the range's other side) or the fade of a failed
break (first close back inside, stop past the break's extreme); 1R / 2R / out at 16:00 New York, chosen on 2024-01 to 2025-06,
judged on 2025-07 onwards; control = the same clock time on days with no release. **FAIL, 0 of 8.** Nasdaq breaks lose (5-minute
-0.361R a trade on 2025-07 onwards, n 43, month t -3.12; negative on 2020-23 too), while the same breaks on quiet days are about
flat. Gold: nothing (the 5-minute fade chosen on D, carried by 5 FOMC trades, lost -0.556R on C). **Lead**: the Nasdaq 5-minute
fade at 2R made +0.504R on C (n 37, month t 2.54, Holm 0.088, +0.493R at twice the cost) and +0.19R on 2020-23 (n 90), but was flat
on D (+0.020R, n 37). Small n; a forward paper record could judge it. Nothing live changed.

## The Elliott Wave ratios on gold and the Nasdaq 100, 2024 onwards: none (5 Dec 2026)
The owner shared an Elliott Wave rule of thumb (wave 2 = 0.618 of wave 1, wave 3 = 1.618, wave 4 = 0.382 of wave 3, wave 5 = wave 1).
`research/edge/elliott-ratios-recent`, pre-registered, waves on the line of closes (M15 / H1, 3 closes a side). **FAIL.** After a
0.382 / 0.5 / 0.618 pullback of a structure-break leg, price reaches the 1.618 extension as often as chance from where it stands
(gold M15 28.1 % vs 27.6 % fair, n 2,748; the Nasdaq a little below fair); wave 5 = wave 1 after a 0.382 wave 4: 26.4 % vs 26.3 %.
Real waves rarely match the ratios: wave 2's median depth is about 0.45 (11-14 % near 0.618), wave 3's median length about 0.93 x
wave 1 (5-7 % near 1.618), and only about half of wave 1s get a wave 3. None of 24 limit-entry streams (wave-2 limits at 0.382 /
0.618, the wave-4 limit; the picture's target or 2R) met the discovery bar; the best (gold H1 wave 4, +0.48R, n 86) was buys only
(gold's rise) and lost on 2025-07 onwards and 2020-23. The same answer as the 0.705, 50 % and AB=CD studies: ratios describe waves
after the fact. Nothing live changed.

## The systems we run against random entries, 2024 onwards (5 Dec 2026)
`research/edge/systems-vs-random`, pre-registered: each trade of the six lists of systems-book-sizing against 200 random entries
with the same market, side, UTC month and hour, stop in H1 ATR, target, time exit and costs (so the random entry also gets the
month's trend). Excess = real minus random, by month. On 2025-07 onwards: OBS +0.135R a trade (n 1,490, t 5.73), DOM +0.071R
(n 4,297, t 2.64), VB +0.162R (n 270, t 3.37), ONQ +0.264R (n 1,085, t 7.86) beat random (Holm p <= 0.03); BOS +0.191R (n 103)
and NQ2 +0.105R (n 319) are not shown (Holm 0.13). Verdict PASS, 4 of 6, with a large caveat: OBS's and ONQ's entries were chosen
on 2025-26, so that period is in sample for them; on 2024-01 to 2025-06 their excess is +0.05R (t 1.7 / 0.9) and on 2020-23 none
(+0.00R / -0.04R). **Only DOM and VB beat random in all three windows** (DOM through its buys, and thin after costs). NQ2 (buys
only) beat random on 2020-23 and 2024-25 H1 (t 3.6, 4.3) but on the latest months mostly earns the Nasdaq's rise. Nothing live
changed; the forward records (live Obsidian, the M30 BOS London paper record) are what judge OBS, ONQ and BOS.
Caveat added 6 Dec 2026: these runs use mid candles. DOM is a resting limit, and on the demo broker's own bid / ask a limit fills less
often and on the worse trades (`research/edge/dom-tick-exec`: -0.054R a fill, paired against mid candles, n 2,324), which takes most of
DOM's +0.07 to +0.09R lead over random; VB's stop orders do not carry that adverse selection. DOM's demo record, now booked at the
broker's own exits (equinox-live.md "Demo results measured right"), is its test.

## ICT weekly profiles on gold and the Nasdaq 100, 2024 onwards: none (5 Dec 2026)
`research/edge/weekly-profile-recent`, pre-registered: a Monday / Tuesday raid of last week's low (high) with an hourly close back
inside (target last week's far extreme or 2R, out Friday), the Wednesday reversal of the Monday-Tuesday extreme, and a no-raid
control, on gold and the NAS100 CFD, with the nights' financing. **FAIL**: only gold's raid at 2R was carried from 2024-01 to
2025-06 (+0.264R, n 33, t 1.08); on 2025-07 onwards it made +0.067R (n 33, t 0.28, Holm 0.39). The far-extreme target looked big
on C (+1.20R) but rests on two trades (without the best three, -0.17R). A Monday-Tuesday raid stays the week's extreme in only
21-30 % of weeks on gold and 15-16 % on the Nasdaq; the weekday counts (low on Monday in 34-40 % of weeks) describe weeks after the
fact. Nothing live changed.

## Untaken liquidity as the target of an M15 CHoCH, gold and the Nasdaq, 2024 onwards: none (5 Dec 2026)
`research/edge/liquidity-target-recent`, pre-registered: an M15 CHoCH (line of closes, owner-qm `major`, 3 closes a side) pointing
at an untaken previous New York day's high / low or Asia high / low at least 1R away (stop one cost past the M15 head), against
CHoCHs with nothing untaken their way. **FAIL.** Price reaches the level first 31-34 % of the time, what the distances alone predict
(30-35 %; every t under 1.6); the level sits a median 1.8-2.2R away and only 13-21 % are reached by the New York close. No trade cell
(market entry or QM limit; target the level, 2R or the nearest H1 swing) passed the 2024-01 to 2025-06 bar (gold market entry to
the level -0.138R a trade, t -2.77), and the level is never a better target than 2R or the H1 swing. Descriptive, Nasdaq only: a turn
whose side's liquidity was already taken did worse than fair on 2025-07 onwards and 2020-23 (t 2.4 / 2.9), not on 2024-25 H1.
"The target is where the liquidity sits" is a reading, not a rule. Nothing live changed.

## The Nasdaq release fade on unseen data: it does not hold (5 Dec 2026)
`research/edge/release-fade-confirm`, pre-registered: the one lead of release-minutes-recent (fade a failed break of the first
5-minute range after US CPI / payrolls / FOMC, 2R), frozen (its code imported unchanged, its numbers reproduced), on data it was
never judged on: NAS100 2019 and the S&P 500 CFD 2019 onwards (DE40 reported). **FAIL**: pooled n 192, -0.055R a trade (-0.107R at
twice the cost), month t -0.53; S&P 500 alone -0.047R (n 168); NAS100 2019 -0.108R (n 24). On the 2025-07 onwards release days where
the Nasdaq fade made +0.50R, the S&P 500 made -0.04R and the DE40 -0.02R: the lead was a small Nasdaq-only sample. No forward record
recommended. Seen after the fact, not tested: FOMC days alone were positive on all three indices since 2019 (a separate study on
statements after today would be needed). Nothing live changed.

## Skip a Nasdaq trade when its side's liquidity is already taken: tested, no help (5 Dec 2026)
`research/edge/nq-liquidity-taken-skip`, pre-registered: on the ONQ and NQ2 lists (rebuilt exactly as systems-book-sizing) and the
NAS100 M15 CHoCH events of liquidity-target-recent, skip a trade when the previous New York day's and the Asia high (low) on its side
are already taken (V1), or either one (V2). **FAIL**: no list or variant beat its skipped trades with Welch t >= 2 on 2025-07 onwards
(ONQ V1 +0.301R kept vs +0.284R skipped, t 0.15; the events V2 +0.071R vs -0.136R, t 1.87, Holm 0.37), and on 2024-01..2025-06 the
kept trades lost to the skipped ones in two lists. NQ2 buys strength (about 73 % of its buys come after the day's highs are taken)
and did better on the trades the check would skip (2020-23). The placebo (the other side's levels) was as strong. "Never buy at the
high after the high is taken" stays a reading of single turns, not a bot filter. Nothing live changed.

## Our own systems as confirmation of each other, tested (5 Dec 2026)
`research/edge/systems-combination-matrix`, pre-registered (owner: "try different combinations"): on gold, the OBS, DOM, VB and BOS
lists (rebuilt exactly as systems-book-sizing), the Engulfing and MSNR desks' gold readings and the council's engine setups (the
setups-promote replay on the HistData gold M1 candles, the Trader's 7 Nov filters); on the Nasdaq, ONQ and NQ2. Each trade is
confirmed, in conflict or alone by the side of another source's latest fill in the last 4 hours or the same New York day; 41 gold
pairs, 7 "two or more agree" rows and 2 Nasdaq pairs on 2021-2024 and 2025-07 onwards, 100 tests, Holm on each window, placebos
(the other source shifted 3 days, its sides flipped). ICT left out (rule 4); Mosha and OBS-by-engine are in the sister study.
**FAIL**: 0 of 100 hold after Holm. Closest: the engine setups taken only after a same-side VB fill, +0.08R vs -0.19R a trade on
2021-2024 (n 294 vs 1,967, t 2.72) and +0.68R vs +0.05R on 2025-07 onwards (n 72 vs 607, t 2.39), Holm p 0.34 / 0.88, placebos
flat: something to watch, not a rule. The Engulfing and MSNR desks still lose when confirmed (three rows pass the 3-day shift
placebo too: shared slow trends, not timing); OBS, DOM, VB and BOS do not confirm each other on both windows; NQ2 after a same-side
ONQ fill did worse on 2025-07 onwards (-0.17R vs +0.28R). Nothing live changed.

## Obsidian, Mosha and the council as confirmation of each other, on gold (6 Dec 2026)
`research/edge/obsidian-mosha-confluence` (pre-registered, commit 606a07b): **FAIL, 0 of 11.** Asked by the owner ("maybe [Mosha] can be
like a confirmation to obsidian and obsidian could be confirmation or confluence"). The Mosha desk marks about 50 entries a trading day,
so "a same-side reading in the last 4 h" would confirm almost every trade; the test uses the lean instead (same-side signals minus
opposite-side signals in the 1 h or 4 h before the fill), fixed before any result. The Mosha desk was read one month at a time instead of
one year (a year did not finish in 40 minutes; changed before any result, stated in RESULT.md).
- OBS confirmed by Mosha (4 h): 2021-24 −0.040R against −0.053R (t 0.32); July 2025 onwards +0.168R against +0.162R (n 633 / 789, t 0.08).
- OBS confirmed by the council's four gold setups (1 h): July 2025 onwards +0.079R against +0.181R (t −1.00): agreement does not help.
- All three agree (4 h): +0.275R against +0.148R on July 2025 onwards (n 183, t 1.15), but the placebo (the same signals moved three
  days earlier) does as well (t 2.13), and 2021-24 shows no difference.
- Mosha trades after an OBS trade: better from July 2025 (+0.012R against −0.084R, t 3.18), worse on 2021-24 (−0.204R against −0.163R,
  t −3.81): an artefact of OBS being chosen on 2025-26.
- The council's gold setups on their own: −0.13R a trade on July 2025 onwards, so "the council still takes good trades" does not hold
  on gold. Nothing proposed; nothing live touched.

## The auto-researcher's auto-7 results on 2021-2024: none repeats (6 Dec 2026)
auto-7 (the owner's structure skill: the QM after a body-close CHoCH) has searched its whole space: 20,144 distinct groups, every
worker has looked at about 20,000 of them, and no worker has made a new check look for one to three days (the workers keep adding
tries, not checks). Its report over all 51 worker files: about 41 billion tries, 921,630 check looks, 1,200 results, 0 leads.
`research/edge/auto7-results-holdout` (pre-registered, list frozen first) took the 25 best distinct results (NAS100 M5 23, NAS100 M30
1, USD/JPY M5 1) and the 10 best gold ones and ran them with the engine's `simulate7` on 2021-2024, after costs, Holm over 35:
**FAIL, 0 of 35** (best month t 1.52; they had 4.3-5.3 on 2025-now). The Nasdaq buys were the 2025 market (about +0.01R a trade on
2021-24, 2022 near zero); gold's make +0.03 to +0.14R before costs and lose after the $0.30 round trip on M5 stops. Three "held up"
at +0.03 to +0.04R a trade (R20, R23, R24): too thin for the broker's own fills. Nothing live changes.

## The auto-researcher, version auto-8: gold and the Nasdaq, 2025 to now and mid 2026 to now, costs inside (6 Dec 2026, owner chose "New search, gold + Nasdaq")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-8" (committed alone first). auto-7's last report is
`auto-7-final.json` (about 41 billion tries, 921,630 check looks, 1,200 results, 0 leads); each process copies its auto-7 worker file
to council-data `research/auto/auto-7/` before its first auto-8 save. `engine.mjs` `VERSION` is `auto-8`:
- **Markets** gold and NAS100 only (`MK8`); **candles** OANDA M5 from 2020 (`loadSet8`, its own cache file `<mk>-2020-5m.json.gz`),
  M15 to D1 built from M5, W1 from M15 (`setOf8`).
- **Windows** (`WINS8`, `D.idx8[win]`): first written as search 2021-2023, check 2024 to now; changed before any run (owner: "But only
  from 2025 till now", "And another one from mid 2026 till now") to two searches, each rule drawn into one half and half:
  **y25** search 2025, check 2026 to now; **h26** search July-September 2026, check October 2026 to now. Each search is its own Holm
  family (`report()` `checkLooksBySearch`; the window is the group's first part, `y25|…` / `h26|…`). h26's three months of search
  and two of check let luck clear t >= 1 easily: a result there is a list to look through, a lead goes to 2021-2024 first.
- **Bars per search** (`BAR8`, `barOf`; added before any run): y25 keeps auto-2's (search n >= 100, check n >= 50, lead n >= 100).
  Measured first: in h26's three months the median rule takes 1-2 trades and no QM rule of 300 reached 100, so h26 would have found
  nothing. Its bars are search n >= 30, check n >= 20, lead n >= 30; the t bars, placebo, costs and its own Holm family are unchanged.
- **A download with a hole is not used**: `fetchTf` throws when a span of candles never answers after four tries, so that market
  sits out the chunk (no look is spent on candles with a gap) and nothing half-filled is cached; before, the span was skipped silently.
- **Costs in every stage**: gold $0.30; NAS100 2.7e-5 x price (`NQ_COST8`, the demo's measured spread; auto-1 to auto-7 searched
  NAS100 before costs).
- **Two families, half and half** (`genome8`, `group8`, `sim8`): auto-7's QM after a body CHoCH, and auto-6's engulf family (no M1).
- **One look per group across the cloud**: a group's slot is a fixed hash of its name (`slotOf`, 12 slots); worker 1, 2, 10 and 11's
  lanes 0-2 each take one (`mySlot`), so the 12 GitHub processes never look at the same group; the laptop's workers 3-6 repeat the
  slots with other seeds (their looks count in Holm too). auto-7's processes each looked at every group, so its Holm count was about
  46 times its 20,144 groups.
- `researcher.yml`: the other lanes wait for the two M5 files (`NEED=2`). Worker 10 is no longer Nasdaq-only: every process searches
  both markets within its slot. Bench: `node engine.mjs bench 1 400 xau` (about 12-14 ms a try on M5 from 2020).
- **A new engine reaches every worker within a chunk** (6 Dec 2026): a run keeps the code it started with for 320 minutes, so on 6 Dec
  workers 1 and 11 went on with auto-7 for hours after auto-8 merged. Before each 25-minute chunk `researcher.yml` now compares the
  run's `engine.mjs` with main's (git blob ids, the contents API by curl); when they differ the run stops and its next-run step
  starts one on main. A failed lookup changes nothing. Runs started before this change still run their old workflow.
Tests: `tests/auto-researcher.test.mjs` ("auto-8").

## Two rules from trading books: the 200 EMA break-and-retest and the Fibonacci cluster, gold and the Nasdaq 100, 2020 onwards: none (10 Dec 2026)
`research/edge/book-ema-fib/` (pre-registration pushed alone first). **Verdict: FAIL, 0 of 6.** Paper research only; nothing live changes.
- **Rule A** (after Damir, *Day Trading Forex with S&R Zones*): H1 and H4 closes on one side of their EMA(200); the last H4 swing
  (3 a side) breaks on an H4 close; the first H1 candle within 48 that tests the level (low within 0.25 ATR) and closes back on
  the break side is the entry signal; stop beyond the retest swing; 2R (judged) or out after a close through the H1 EMA(20) (reported).
- **Rule B** (after Boroden, *Fibonacci Trading*): retracements (0.382-0.786) of the last H1 swing against the three swings before
  it and 1.272 / 1.618 extensions of the last two legs; a cluster = levels of two or more swings within 0.25 x the H1 ATR; a bullish
  (bearish) H1 close back out of it, with the H4 close on that side of its EMA(50); stop 0.25 ATR beyond the cluster; 1R and 2R.
- Gold and the NAS100 CFD, H1 from the site's proxy; IS 2020-2023, OOS 2024 to 9 Dec 2026; net of $0.60 (gold) / 5.4e-5 x price
  (NAS100) a round trip and financing on buys; Holm over six tests; a same-side random-entry baseline of 40 seeds.
- OOS net R a trade (n, month t): A gold −0.234 (113, −1.75), A NAS100 −0.090 (147, −1.02), B 1R gold −0.130 (814, −4.20),
  B 1R NAS100 −0.057 (674, −1.36), B 2R gold −0.067 (659, −1.33), B 2R NAS100 −0.004 (568, −0.07). In sample all lose but B 2R
  NAS100 (+0.013, t 0.28). Before costs every rule is about zero; none beats random same-side entries in more than 26 of 40 seeds.
- Rule A's EMA(20) exit: gold OOS +0.52R (t 1.29) from three long holds, negative in sample; NAS100 −0.32R (t −2.29). Not judged, not a lead.
Tests: `tests/book-ema-fib.test.mjs`.

## The book's Big Shadow on D1 and H4, six markets: no edge (10 Dec 2026)
`research/edge/book-big-shadow/` (pre-registration committed and pushed alone first). The "Big Shadow" from a trading book
(*Naked Forex*): an outside candle closing in its outer quarter with room to the left (its rejected extreme beyond the prior
seven candles), with and without "widest of the last ten" and a support / resistance zone (an older confirmed swing within half
an ATR); a stop order past the candle on the next candle, the stop 0.1 ATR past the other extreme; out at the nearest swing
beyond the entry (the book's "nearest zone"), or 1R / 2R, or after 20 candles. Gold, silver, USD/JPY, AUD/USD, US30, SPX500;
D1 (the book's case) and H4; OANDA H1 candles, in sample 2020-23, out of sample 2024 to 9 Dec 2026; net of spread, commission,
slippage and financing; Holm over 24 pooled configurations. **FAIL, 0 of 24.** The plain D1 rule is about zero out of sample
(−0.003 to −0.078R a trade, n 64-74, t ≥ −0.97); the D1 widest-of-ten rows that looked good in sample (+0.37 to +0.82R, t up to
3.0 on 24-46 trades) lose 0.12-0.23R out of sample; the best OOS row (H4, widest of ten, at a zone, 1R) is +0.094R, t 0.85. The
"nearest zone" target sits a median 0.1-0.4R away, so it wins often and small and loses every row. EUR/USD, GBP/USD and NAS100
(the owner's own earlier no-edge finding) were run beside as a replication only: no edge there either. Nothing live changes.

## Two book claims, tested: stand aside when the VIX is high, and price reaches the median line (10 Dec 2026)
`research/edge/book-vix-median` (pre-registered alone first; test `tests/book-vix-median.test.mjs`) **FAIL on both**. Gold and the
NAS100 CFD, IS 2020-2023, OOS 2024 to 10 Dec 2026, costs inside, Holm over 16 tests.
- **A, Chiente Hsu's "stand aside when the VIX is above its 90th percentile"** (FRED `VIXCLS`, the previous session's close against
  the 252 closes before it; 14 % of OOS days high): on the six system lists of `systems-book-sizing` and a daily long of each market,
  no book's high-VIX trades are reliably worse (nearest: the Obsidian gold book, OOS -0.09R a trade, t -1.47, Holm 0.86, the other
  sign on IS); the sign flips between IS and OOS in six of eight books, and the daily longs show nothing (t -0.44 gold, +0.54 Nasdaq).
  Skipping high days cut the OOS drawdown in seven books but cut total R in all eight.
- **B, Andrews' median line "reached about 80 % of the time"** (5-bar fractal forks, D1 and H4, 20 candles): reached 44-58 %, never
  near 80 %. It beats a line through a random point of the P2-P3 box on H4 (+7.6 / +9.8 points, t 8.5 / 7.1) but not the same fork
  shape moved to a random time (OOS -3.4 to +1.1 points, best t 0.89): the construction's geometry, not the pivots. A trade toward
  the line fails in every cell (Nasdaq H4 OOS -0.12R a trade, t -2.58). No proposal; nothing live changed.

## V3's two waiting-order rules on demo: the later entry fails (22 Dec 2026)
`research/edge/v3-late-limit`: entering those trades at the next 5-minute opening is +0.192R (n 173, t 2.42) over 2025-26, but the Nasdaq
rule is below zero (-0.037R, n 67), so it fails its own pass rule. The demo desk keeps leaving both rules out; its results will differ
from the V3 page by about a quarter of the trades.

## V3's single slot, and V3 on 2015-2020: the record does not hold up (22 Dec 2026, owner: "study how the actual one works and find improvements")
`research/edge/v3-one-slot` and `research/edge/v3-unseen-years` (pre-registered; the rebuild matches all 1,536 published trades).
- One slot per market, or a slot for demo's five rules alone, is worse than today: the trades it adds lose.
- Before its checks V3 is worth +0.006R a signal (n 5,494) on 2021-26: the whole result comes from checks chosen on those years.
- V3 unchanged on 2015-2020: -0.171R a trade (n 1,293, t -3.81), +0.020R (t 0.45) with costs scaled to price. **It fails.**
- So the 2021-26 record is not evidence of an edge. No real money on V3; judge it on trades made after 22 Dec 2026 only, and do not
  tune it further on 2021-26. V3 itself is unchanged.

## A wide search for combinations finds none; the breakouts are what holds (22 Dec 2026, owner: "We need more profit find other combinations")
`research/edge/combination-search`: 11,664 combinations on gold and the Nasdaq, picked on 2014-19 with two later checks: none is picked,
and random sides do as well. The rules that held on years before the ones they were found on are the daily breakouts on gold and USD/JPY
(`gold-vol-breakout-replicate`, `usdjpy-vol-breakout-early`), both also positive at the demo broker's ticks. Their demo job has placed
nothing since 8 Dec 2026: "the smallest volume would risk more than 1 % of the balance", the demo account holds next to nothing.

## V3 where the original desk agrees or clashes: no fewer losses (22 Dec 2026, owner: "Se where original and v3 match and maybe we could avoid some losses")
`research/edge/v3-original-match`: every V3 trade of 2026 is in the original record. Whether the other rules agree or clash in the 4 hours
before says nothing about the outcome in 2015-20 or 2021-26: FAIL. Signals V3's checks refuse lost in both periods (reported, not tested).

## V3 with a second trade at 1R and the first at breakeven (22 Dec 2026, owner: "Check what if I do rentry when trade is 1:1 and the first at BE")
`research/edge/v3-reentry`: more total profit in both periods, but on 2021-26 the drawdown grows faster than the profit: FAIL. Breakeven at
1R alone costs profit in both periods. Leaving the first stop where it is does better than moving it (reported, up to 2R at risk).

## Twelve strategies and 22 equations from two videos, tested: none holds (22 Dec 2026, owner: "Learn this strategies and test it")
`research/edge/video-12-strategies`. The videos give an entry rule each; stops, exits and markets are ours, fixed before the run. Ten markets, 2020 to now, after costs, beside
200 runs of random entries. 0 of 16 tests hold. Nearest: EMA 20 / 50 on daily candles, +0.46R since 2024 (n 66, t 1.4). The grid is the clearest loser (t -3.8). The triangle "lead" the
program printed was four days of a faulty feed. Of the equations' claims: 99 % value at risk is broken twice as often as the bell curve says; volatility does cluster.
Five of the rules can be tried on the Desk's bot page, whose own three textbook strategies also lost (`research/edge/desk-bot`: 1,098 trades, -0.04R, t -0.9).

## Edge lab: a dropped connection is not a running study (23 Dec 2026)
- When `lab.json` could not be read for any reason, the page fell back to reading every study's own file (815 downloads today). With the connection down all of those failed too, each study was marked "Running" and the message with "Try again" never showed, because the fallback never fails.
- Now the fallback is for a copy without `lab.json` (404) only. Any other failure keeps what the page last read, says so, and tries again after 3, 10, 30 and then every 60 seconds, and at once when the connection is back. Tests: `tests/edge-lab-pages.test.mjs`.

## Obsidian under prop firm loss limits: FAIL (24 Dec 2026)
Owner: "Test the loss limits" (decision 74). `research/edge/obsidian-prop-limits`: the desk replayed 2020 to now under a $50,000 futures evaluation (+$3,000, $2,000 end-of-day trailing) and FTMO (10 % / 5 %), with the bridges' own behaviour. **FAIL**: on 2020-2024 -0.087R a trade after costs (n 19,908, monthly t -5.33); at $250 a trade 21 % of accounts passed, no better than luck, and 4 % got through both stages. 2025-26 looks good (49 %) only because the rules were chosen on it. `sim.mjs` (tested) can take any desk's trade list. The four bridge guides say so now.

## Order flow on gold and Bitcoin: no signal pays its costs (25 Dec 2026, owner: "Try using orderflow")
`research/edge/order-flow` (pre-registered): real market buys against sells, from a gold token and the Bitcoin perpetual on Binance, 2020 to now. Follow, absorption and divergence: **0 pass**.
Following Bitcoin flow is right slightly more than chance in both periods, but costs are 3-4 times larger. As a filter on the gold breakout, trades with the last hour's flow did better in both periods
(+0.094R, +0.138R; t 0.9, 1.2): not proven, mostly 2025. The Nasdaq and gold's quote sizes were NOT tested (the source is too slow to read); real futures flow is paid data.
