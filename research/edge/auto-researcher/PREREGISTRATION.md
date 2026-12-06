# Auto-researcher: five workers searching rule combinations around the clock (pre-registered 24 Nov 2026)

Written and committed alone, before the engine ran. Paper research only: nothing here trades, alerts or changes a rule. Results
go to council-data `research/auto/`, never to main.

## Why

The owner asked for a researcher that never stops, tries "a million simulations of different combinations" and thinks out of the
box, with five workers. A million tries on the same years WILL produce winners by chance, so the protocol below counts every
try and makes a winner prove itself on years it was never searched on.

## The search

Five workers (GitHub Actions jobs, `researcher.yml`), each a seeded random generator of rules over H1 OANDA mid candles of ten
markets (xau eurusd gbpusd usdjpy audusd nzdusd usdcad usdchf eurjpy xag), costs from `research/edge/_lib/edgekit.mjs` `COSTS`
(round trip, charged in R), entry at the next open after the signal, stop first when one candle holds both, a candle opening
beyond the stop exits at its open, one position at a time per rule.

A rule = trigger + filters + exit. Triggers (the worker's family): **brk** (close beyond the prior N-bar high / low, followed),
**fade** (the same, traded the other way), **pull** (a moving-average trend with an RSI pullback), **big** (a candle over k ATR,
faded or followed), **blk** (a break of the previous clock block's range, followed or faded), **dev** (a close z ATR from its
moving average, faded or followed), **eg** (the owner's engulf: a candle closing beyond the high / low of the nearest opposite
candle within the 3 candles before it, first close only; followed or faded), **sweep** (a wick through the prior N-bar high
or low that closes back inside: traded as the reversal, or against it), and for the "wild" worker two triggers that must agree on the side. Filters: UTC hour
window, weekdays, trend with / against the 200-bar average, ATR percentile below / above. Exit: stop 0.5-3 ATR, target 0.5-6R or
none, a time limit of 4-240 candles. Side: long, short or both. The grids are in `engine.mjs` (`SPACE`); nothing is added after
a run starts.

Workers: 1 brk + fade + eg, 2 pull + dev, 3 big + blk + sweep, 4 all families, 5 wild (two triggers). Seeds differ by worker and by chunk. Version `auto-1`; adding the `eg` and `sweep` triggers happened before any run.

## The three stages (windows by entry date)

- **Stage A, search: 2005-2014.** Every try is scored here. It survives with n >= 250, mean net R >= 0.04 and a month-sum t >= 3.0.
- **Stage B, validation: 2015-2019.** A survivor needs n >= 100, mean net R > 0, month-sum t >= 1.5, and its side-flipped twin
  (placebo) must have mean net R < 0 on A. Passing A and B = a candidate.
- **Stage C, holdout: 2020 to the day of the run.** Never searched. Candidates are grouped by market, trigger and side; ONE
  member per group, the first to reach C, is looked at on C, once. Pass: n >= 100, mean net R > 0, month-sum t >= 2.0, and a
  Holm-adjusted p < 0.05 over every group looked at on C so far.

## What is counted and reported

Every worker's counters: tries, A survivors, B candidates, C looks, C passes; the trial count is the SUM over workers. With T
tries the chance count at A is roughly T x 0.0013 (one-sided p at t 3), at B about 7 % of those, so the file reports the
expected number of chance candidates beside the real one. A C pass is the only thing called a **lead**, never an edge: a lead
goes to a pre-registered forward record before anyone trades it.

## Honesty rules

No threshold, grid, window or stage changes after a run starts; a change is a new version (`VERSION`), counted separately.
Results are never edited. The ledger keeps every C look, passes and fails. A rule that depends on a stop being absent is not
generated: every rule has a stop.

## Four more workers (25 Nov 2026, owner: "add more 4 helpers to the researcher to speed it more")

Workers 6-9 join workers 1-5, **version `auto-1` unchanged**: the same grids, windows, bars, stages and Holm rule; nothing in the
search space, a threshold or a stage changed. Only the seeds differ (`worker * 1000003`). Their families: 6 and 7 wild (two
triggers that must agree, the largest space), 8 all families, 9 big + blk + sweep. This is more tries, not another search:
every try is still counted and the report sums all nine files, so the chance count and the Holm correction over every C look
grow with the tries. A group that two workers both reach is looked at once per worker file and each look counts in Holm. No
result so far is edited or discounted by the change.


## Two market-structure workers (26 Nov 2026, owner: "Tell the researcher to look the edges following market structure")

Written and committed before any structure rule is run. Workers **11** and **12** join; the windows, bars, three stages, the
one-look-per-group rule, the costs and the Holm rule over every C look of every file are unchanged, and workers 1-10 draw
exactly the rules they drew before (their generator is not touched). The search space GROWS by three triggers and one filter
that only workers 11 and 12 can draw, so their tries are a new part of the search: they are counted in the same totals and the
same Holm correction (which makes every lead's bar stricter, never looser), and their looks are told apart by the worker number.

**Structure, from closed H1 candles only.** A swing high is a candle whose high is strictly above the highs of the `P` candles
before it and at or above the `P` after it (swing low mirrored); it exists only once its `P`-th following candle has closed. The last
confirmed swing high and swing low not yet closed beyond are the two levels. A close above the swing high is a break up, a
close below the swing low a break down; a broken level is spent. The structure's direction is the direction of the last break.
- **bos** (break of structure): a break in the direction the structure already had (continuation). Followed or faded.
- **choch** (change of character): a break against the direction the structure had (the first break the other way). Followed or faded.
- **mspb** (pullback in structure): with the structure up, a candle that is not a break, closes above its open, and whose low
  has retraced at least `d` of the leg from the leg's origin (the lowest low between the broken swing high's candle and the
  break) to the highest high since the break, without trading below that origin: a buy. Mirrored for a sell.
- Filter **ms** (the larger structure): the direction of the same structure read with a larger swing size `msP`; a rule may
  require its side to agree with it (`with`), to oppose it (`against`), or not read it (`none`).

Grids, fixed now: `P` in {2, 3, 5, 8}; `d` in {0.382, 0.5, 0.618, 0.786}; `msP` in {8, 12, 20, 30}; `ms` none / with / against
(with twice as likely as each other). Every other filter, exit and side grid is the one of `SPACE`.

Worker 11: one structure trigger. Worker 12: a structure trigger together with a second trigger that must agree on the side
(another structure trigger with a different `P`, or one of the eight older kinds). Markets: the ten of `MARKETS` and the Nasdaq
100 (`nas100`, at the NQ worker's cost setting: none charged, so every Nasdaq figure is BEFORE costs). A lead from these
workers is, like every lead, re-priced at the broker's own quotes before it means anything.

Runner budget: the workflow already uses the 20 jobs a free plan allows, so workers 7 and 9 (duplicates of 5 / 6 and of 3)
stop drawing and their runners go to 11 and 12; the files of 7 and 9 stay and are still counted.

## Version auto-2: EG, EF and BO only, 2019 to now, t above 1 (26 Nov 2026)

Owner, 26 Nov 2026: "save what we got now and make it focus only in EG EF BO, and i only want results from 2019 till today t
above 1 is okey". Written and committed alone before the engine changes. `auto-1` stops here and is kept: its worker files are
copied to council-data `research/auto-1/` and its last report is committed as `auto-1-final.json`; nothing of it is counted in
`auto-2`.

**What changes**

- Triggers, four kinds only, on H1 candles, all read from closed candles:
  - `eg`: an engulf completes at this candle (the engine's existing rule: the nearest opposite candle within the 3 before, this
    close the first beyond its high / low): trade its direction.
  - `egr`: the first return to a standing engulf zone (the base candle, wick to wick; alive `life` candles, until a close through
    its far side): this candle trades into the zone and closes back out on the engulf's side: trade the engulf's direction.
  - `ef`: an engulf zone fails: this candle is the first to close through the far side of a standing zone: trade the direction of
    the failure.
  - `bo`: a close beyond the last unbroken swing (`P` candles a side, known `P` candles later; the structure code of workers 11
    and 12): any break, or only a break with the structure, or only one against it. Trade the break's direction.
  A rule is one trigger or two that agree on the same candle. Grids: `life` 12 / 24 / 48 / 96, `P` 2 / 3 / 5 / 8.
- Filters and exits: the same grids as `auto-1` (entry hours, weekdays, 200-hour trend, volatility, stop 0.5-3 ATR, target 0-6R,
  time limit). Markets: the ten of `auto-1` and the Nasdaq 100 (before costs, as worker 10); worker 10 stays Nasdaq only.
- Windows: only 2019-01-01 to now. Search 2019-2022, check 2023 to now (one look per group, a group = market, triggers with their
  settings, side, trend filter, stop and target).
- Bars (the owner's): search n >= 100, mean > 0, month-sum t >= 1, and the side-flipped twin negative; check n >= 50, mean > 0,
  t >= 1; and the whole of 2019 to now t >= 1. A rule that clears all three is a **result** and is listed with all three sets of
  figures.

**What a result is worth, said before any is seen**

A t of 1 is what one rule in six shows by luck in any window. Clearing it in the search window and again in the check window
happens by luck about once in forty tries with no edge at all, and the workers make about a hundred tries a second, so the list
will fill with chance results within minutes. The 2023-now window is also read once per group, and groups are numerous, so it is
not a clean holdout. A result of `auto-2` is therefore a list to look through, never an edge and never evidence by itself. The
strict reading is kept beside it: a **lead** still needs check-window n >= 100, t >= 2 and a Holm p under 0.05 over every check
look made in `auto-2`. Anything taken further is re-priced at the broker's own quotes first, as before.

## Version auto-3: engulf (EG) and engulf failure (EF) only, 2021 to now (27 Nov 2026)

Owner, 27 Nov 2026: "from now on focus only 2021 till today, specially engulfing eg and ef". Written and committed alone before
the engine changes. `auto-2` stops here and is kept: its worker files are copied to council-data `research/auto-2/` and its last
report is committed as `auto-2-final.json`; nothing of it is counted in `auto-3`.

**What changes**

- Triggers, four kinds, all engulf-based, on H1 candles read from closed candles only:
  - `eg`, `egr`, `ef`: exactly as in `auto-2` (an engulf completes; the first return to a standing engulf zone that closes back
    out on the engulf's side; the first close through a standing zone's far side, traded in the direction of the failure).
  - `efr` (new): the first return to a FAILED engulf zone. A zone that failed (`ef`) becomes a zone of the other side, alive
    `life` candles from the failing candle until a close back through it; `efr` = the first candle that trades into it and
    closes back out on the failure's side: trade the failure's direction (the "EF barrier" of the Engulfing desk, on H1).
  `bo` is dropped. A rule is one trigger or two of these that agree on the same candle. Grids: `life` 12 / 24 / 48 / 96.
- Filters and exits: unchanged from `auto-2`. Markets: unchanged (the ten and the Nasdaq 100 before costs; worker 10 Nasdaq
  only; the structure workers 11 and 12 draw the same engulf rules as every other worker now).
- Windows: only 2021-01-01 to now. Search 2021-2023, check 2024 to now (one look per group), and the whole of 2021 to now.
- Bars: unchanged from `auto-2` (search n >= 100, mean > 0, month-sum t >= 1, side-flipped twin negative; check n >= 50,
  mean > 0, t >= 1; 2021-now t >= 1 = a **result**; a **lead** = check n >= 100, t >= 2 and Holm p < 0.05 over every check look
  made in `auto-3`).

**What a result is worth, said before any is seen**

The same as `auto-2`: about one rule in forty clears the result bar with no edge, the windows are shorter (fewer trades, wider
noise), and 2021 to now has already been read by `auto-1`, `auto-2` and the Engulfing desks' studies, so none of it is a clean
holdout. A result is a list to look through, never an edge and never evidence by itself; anything taken further is re-priced at
the broker's own quotes first.

## Version auto-4: engulf and engulf failure across timeframes, higher-timeframe zones and entry types (28 Nov 2026)

Owner, 28 Nov 2026: "Keep researching and do many combinations entry eg ef timeframe etc". Written and committed alone before
the engine changes. `auto-3` stops here and is kept: its worker files are copied to council-data `research/auto-3/` and its last
report is committed as `auto-3-final.json`; nothing of it is counted in `auto-4`.

**What a rule is now** (every part drawn at random, seeded per worker and lane):

- **Working timeframe** `tf`: M15, M30, H1 or H4 (M30, H1 and H4 built from the same candles as M15: UTC-aligned, a candle kept
  only when at least half of its finer candles are there; H4 starts at 00, 04, 08 … UTC).
- **Triggers** on that timeframe: one, or two that agree on the same candle, of `eg`, `egr`, `ef`, `efr` exactly as in `auto-3`
  (zone life 12 / 24 / 48 / 96 candles of the working timeframe).
- **Higher-timeframe zone** (half the rules, else none): one of the timeframes above the working one (M30, H1, H4 or D1; D1 = the
  UTC day), kind `zone` = the newest engulf zone of the trade's side still standing on that timeframe, or `ef` = the newest failed
  zone still serving the trade's side; life 12 / 24 / 48 candles of that timeframe. The working candle must trade into it. Only
  higher-timeframe candles CLOSED by the working candle's close are read.
- **Entry**: `mkt` at the next open (as before); `lim` = a limit `k` x ATR(14) behind the signal close (k 0.25 / 0.5); `mid` = a
  limit at the middle of the signal candle. A limit lives 3 / 6 / 12 candles; a candle opening through it fills at its open; on
  the fill candle only the stop counts (never the target).
- **Stop**: `atr` = 0.5 / 0.75 / 1 / 1.5 / 2 / 3 x ATR(14) from the fill, or `cdl` = past the signal candle's far extreme by 0.1 x
  ATR (a fill already past that level is no trade). Target 0.5-6R or none, time limit in candles of the working timeframe, the
  filters (entry hours, weekdays, 200-candle average, volatility) and the costs as in `auto-3`.
- Group key: market, timeframe, triggers, the higher-timeframe zone, entry, stop mode, side, trend, stop size, target.

**Windows, bars, leads**: unchanged from `auto-3` (search 2021-2023, check 2024 to now once per group, 2021-now; a result = t >= 1
in all three; a lead = check n >= 100, t >= 2 and Holm p < 0.05 over every check look made in `auto-4`). Markets: the ten and the
Nasdaq 100 before costs; worker 10 Nasdaq only.

**What a result is worth, said before any is seen**: the space is about a hundred times larger than `auto-3`'s, so luck finds
more: about one rule in forty clears the result bar with no edge, and the lead bar's Holm count grows with every check. 2021 to
now has been read by every earlier version and the desks; none of it is a clean holdout. A result is a list to look through; a lead
is re-priced at the broker's own quotes, then judged forward. Never an edge on this file alone.

**Amendment, 28 Nov 2026, before any auto-4 result was read** (owner: "And choch"; the local trial burst started earlier was stopped
and its file deleted unread): the trigger list also takes `choch`, a change of character on the working timeframe: a close beyond
the last unbroken swing (2 / 3 / 5 / 8 candles a side, known only that many candles later) AGAINST the structure the breaks had
made (the market-structure workers' `struct`). Followed (trade the new direction) or faded, drawn at random. It can stand alone or
agree with an engulf trigger on the same candle, with every other part of a rule as above. Nothing else changes.

## Version auto-5: engulf, engulf failure, breaks of structure and CHoCH, 2024 to now only (28 Nov 2026)

Owner, 28 Nov 2026: "Now look from 2024 till today focus hard on eg ef bo market structure choch combinations". Written and
committed alone before the engine changes. `auto-4` stops here and is kept: its last report is committed as `auto-4-final.json`
and its worker files stay in council-data; nothing of it is counted in `auto-5`.

**What a rule is**: as `auto-4` (working timeframe M15 / M30 / H1 / H4, an optional higher-timeframe zone, entry `mkt` / `lim` /
`mid`, stop `atr` / `cdl`, target, time limit, filters, costs), with one change to the triggers: one, or two that agree on the same
candle, of `eg`, `egr`, `ef`, `efr`, `choch` (as `auto-4`) and **`bo`** = a close beyond the last unbroken swing (2 / 3 / 5 / 8
candles a side, known only that many candles later; the engine's `struct`), of kind `any`, `bos` (with the structure the breaks had
made) or `choch` (against it), traded in the break's direction. Every pair of these may agree (EG with a BO, an EF with a CHoCH, a
BO with a BO of another swing size, and so on).

**Windows** (candles from 2020 are still read for warm-up only): search **2024-01-01 to 2025-07-01**, check **2025-07-01 to now**
(once per group), and the whole **2024 to now**. Bars and leads unchanged from `auto-4`: a result = search n >= 100, mean > 0,
month t >= 1, the side-flipped twin negative; check n >= 50, mean > 0, t >= 1; and 2024-now t >= 1. A lead = check n >= 100, t >= 2
and a Holm p under 0.05 over every check look made in `auto-5`. Markets: the ten and the Nasdaq 100 before costs; worker 10 Nasdaq
only. Each result also carries, as a label only (never a bar), its mean and t on 2021-2023, years it was not searched on.

**What a result is worth, said before any is seen**: the windows are shorter than any earlier version's (about 18 months to search,
17 to check), so a month-sum t rests on fewer months and luck clears the bars more easily; the auto-4 results found on 2021 on did
not repeat on 2007-2020 (`gold-h4-ef-holdout`, `auto4-yen-holdout`), and 2024 to now is a stretch in which gold, the Nasdaq and
USD/JPY mostly rose, so long rules on them will look good. A result is a list to look through; a lead is tested on the years before
2024 (a pre-registered holdout) and re-priced at the broker's own quotes before anything else. Never an edge on this file alone.

**Amendment, 28 Nov 2026** (owner: "Just focus on the time I told u"): results carry no 2021-2023 figure any more; auto-5 reads
and reports 2024 to now only. That label was never a bar, so no result or lead changes with it. Written after a 25-minute local
trial whose results were read; the windows, bars and lead rule above are unchanged.

## Version auto-6 (28 Nov 2026, owner: "1 minute to weekly", "and check msnr daily level reject daily h4 bo")

Written before any auto-6 rule is run. auto-5 ran only as one 25-minute local trial (its results were read); it never ran in the
cloud. auto-6 is auto-5 with three additions, and nothing else changed (windows 2024-01-01 / 2025-07-01 / now, bars, the
flipped-twin check, Holm over every check look, results and leads):

1. **Working timeframes M1, M5, M15, M30, H1, H4, D1** (was M15-H4). M1 and M5 are read from 2023-12-01 (OANDA mid), the others
   from M15 as before; D1 = the UTC day. **W1** (weeks from Sunday 00:00 UTC) is a higher-timeframe zone only: from 2024 a weekly
   rule has under 100 candles in the search window, so it could never clear n >= 100. A higher-timeframe zone is any timeframe
   above the working one, M5 to W1. To keep memory inside a runner, each process (lane) loads M1 for about a quarter of the
   markets (market index mod 4 = lane mod 4); a rule drawn on M1 for a market the lane has no M1 for is skipped and not counted.
2. **Trigger `snr`**: the MSNR direction switch of `council/eg-methods.mjs` `snrSides` (the desks' own code, imported): a Daily
   candle rejects a fresh Daily level (an A / V turn of the closes, or an open-close level) and an H4 close then breaks the last
   external H4 A / V level within 3 trading days. The trigger fires on the first working candle that closes at or after the
   moment that side is known, in the side's direction. D1 for it = trading days (`foldWeekend`), H4 from M15.
3. **Direction filter `snrDir`** on 30 % of rules: trade only in the direction of the latest MSNR side known by the signal
   candle's close (a candle before the first side takes no trade).

Every earlier hand-made MSNR test failed (`msnr-direction`, `msnr-entry`, `desk-rigor` R6 / R7); the prior is low. The space is
larger again, so luck clears the result bar more often: a result is a list to look through; a lead goes to the broker's quotes
and a forward record.

**auto-6, plumbing note (28 Nov 2026, before any cloud run):** a runner runs 3 processes instead of 4 (a process with M1 data
peaked near 3.5 GB) and each loads M1 for a third of the markets. Throughput only; no rule, window or bar changes.

### auto-6 amendment: MSNR taken out (28 Nov 2026)

Owner, 28 Nov 2026: "Focus on the rest then". Written after a 14-minute LOCAL trial of auto-6 was read (451,635 tries,
181 results, 0 leads; no MSNR trigger rule passed the check, and the MSNR direction filter's results were Nasdaq buys).
Before any cloud run of auto-6: the `snr` trigger and the `snrDir` filter are no longer drawn. Rules draw their triggers
from `eg`, `egr`, `ef`, `efr`, `choch` and `bo` only, on M1 to D1 with zones up to W1. Windows, bars, the lead rule and
everything else of auto-6 are unchanged. The local trial's figures are never counted with the cloud runs.

### auto-6 amendment: 2025 onwards only (28 Nov 2026)

Owner, 28 Nov 2026: "Only 2025 onwards", then "Yes" to the researcher too. Before any cloud run of auto-6 the windows are:
search 2025-01-01 to 2025-08-01, check 2025-08-01 to now, all = 2025 to now. Bars, the lead rule, triggers (no MSNR),
timeframes and exits are unchanged. M1 / M5 are read from 2024-12-01 (a month of warm-up for indicators and zones; no
trade before 2025-01-01 is counted). Said plainly: about seven months of search and four of check let luck clear the
t >= 1 bars far more easily than before, and fewer rules on slow timeframes (H4, D1) can reach 100 search trades; a
result is a list to look through, a lead goes to the broker's quotes and a forward record.

## Version auto-7: the owner's structure skill (3 Dec 2026)

Owner, 3 Dec 2026: "on but use the new skill" (the gold structure-marking skill taught on 2-3 Dec). Written before any run of
auto-7. auto-6 stops; its last report is `auto-6-final.json` and its worker files are kept in council-data `research/auto-6/`.

**Structure on bodies.** Swings are body swings (the body top or bottom with P candles a side, P 2 / 3 / 5), known P candles
later. A break is a BODY close beyond the last unbroken body swing; a wick alone is not a break. A break with the structure is
a BO, against it a CHoCH.

**The entry is the QM after the CHoCH**, never before. At a CHoCH down: the head = the highest body swing high since the last
break up, the QM = the body swing high before the head. A sell limit rests at the QM from the CHoCH close for `wait` candles
(6 / 12 / 24); a close back above the head, or a new break, cancels it. Stop past the head's wick by 0.1 ATR. Buys mirror it.
No QM (no swing before the head) = no trade. On the fill candle only the stop counts.

**Filters drawn from the skill** (each drawn on or off): (a) the higher timeframe's body structure agrees with the trade (M15
with H1 or H4, "aligned"); (b) the entry sits inside a standing higher-timeframe EG zone of its side ("H4 demand and supply
zones"); (c) no opposite higher-timeframe zone between the entry and 1R ("never enter into an opposite H4 zone").

**Working timeframes** M5, M15, M30, H1 (M15 is the owner's trading chart); higher timeframe one or two steps up (to D1).
Targets 1 / 2 / 3 / 4 / 6R or a time exit; hold, sides, hours, weekdays and markets as auto-6. Windows, bars, the side-flipped
placebo and the lead rule (check n >= 100, t >= 2, Holm under 0.05 over every check look) are auto-6's. A result is a list to
look through; a lead goes to the broker's quotes before it means anything. The earlier hand test of this reading
(`research/edge/owner-qm`, FAIL 0 of 25) was on fixed parameters; this searches the same family with filters.

## Version auto-8: gold and the Nasdaq, a search with a bear year, costs inside (6 Dec 2026)

Owner, 6 Dec 2026, chose "New search, gold + Nasdaq" when told auto-7 had looked at all its groups. Written and committed alone
before any run of auto-8.

**Why.** auto-7 (and auto-5 and auto-6) searched on 2025 only. Its 20,144 groups are all looked at; its 25 best results plus the 10
best gold ones were re-run on 2021-2024 (`research/edge/auto7-results-holdout`): 0 of 35 repeat. The Nasdaq ones were a rising
2025 (NAS100 was searched before costs, `NQ_COST = 0`); gold's lost after costs. auto-8 searches years that hold a bear market and
pays the costs in every stage.

**Markets**: gold (XAU/USD) and the Nasdaq 100 CFD (NAS100) only.

**Candles**: OANDA mid M5 from 2020-01-01 (a year of warm-up); M15, M30, H1, H4 and D1 built from M5 (the engine's `build`), W1
from M15.

**Windows (by the fill time)**: search 2021-01-01 to 2023-12-31 (36 months, the 2022 bear year inside); check 2024-01-01 to the
day of the run; all = 2021 to the day of the run.

**Costs, in the search, the placebo, the check and the whole**: gold $0.30 a round trip (`edgekit` `COSTS.xau`); NAS100 2.7e-5 x
the price a round trip (the demo's measured spread; `nas100-leads-exec`). Financing is not in the search (holds are 4-240 candles);
a lead is re-priced with financing, then at the broker's own ticks, before it means anything.

**Two families, drawn half and half**: (a) **QM**: auto-7's rule unchanged (the QM after a body-close CHoCH, its filters, working
M5 / M15 / M30 / H1, `genome7` / `simulate7`); (b) **engulf**: auto-6's rule (EG, EF, EG / EF retest, BO, CHoCH triggers, one or two,
an optional higher-timeframe zone or EF context, market / limit / mid entries, `genome6` / `simulate4`), working M5 to D1 (no M1).
Sides, hours, weekdays, trend and volatility filters, stops, targets and holds as drawn by those versions.

**Stages and bars** (as auto-7): search n >= 100, mean net R > 0, month t >= 1, and the side-flipped twin's mean < 0; then one
look per group on the check. A **result**: check n >= 50, mean > 0, t >= 1 and all-period t >= 1. A **lead**: check n >= 100, t >=
2 and a Holm-adjusted p under 0.05 over every check look of auto-8 (every worker file, every look counted).

**One look per group, split across the processes.** A group is the family plus auto-7's or auto-6's group key. Each group belongs to
one of 12 slots by a fixed hash of its name; the 12 processes on GitHub's runners (workers 1, 2, 10, 11, three lanes each) each look
only at their slot's groups, so the cloud looks at a group once. Laptop processes (workers 3-6), when on, take the same 12 slots with
other seeds; each of their looks also counts in Holm (stricter, never looser).

**auto-7 is kept**: its last report is `auto-7-final.json`; each worker file is copied to council-data `research/auto/auto-7/` by its
process before the first auto-8 save.

A result is a list to look through, never an edge. A lead goes to a 2015-2020 holdout (years neither window read), then to the
broker's ticks and a forward record; nothing live changes without the owner.

### auto-8 windows changed before any run (6 Dec 2026)

Owner, 6 Dec 2026, before auto-8 ran anywhere: "But only from 2025 till now", "And another one from mid 2026 till now". The
2021-2023 / 2024-now windows above are replaced by **two searches**, each rule drawn into one of them half and half:
- **y25**: search 2025-01-01 to 2025-12-31, check 2026-01-01 to the day of the run, all = 2025 to the day of the run.
- **h26**: search 2026-07-01 to 2026-09-30, check 2026-10-01 to the day of the run, all = 2026-07-01 to the day of the run.

Each search is its own family: a lead needs check n >= 100, t >= 2 and Holm under 0.05 over every check look of **its own**
search. The window is part of the group (`y25|…`, `h26|…`), so the slots split both searches. Markets, M5 candles from 2020
(warm-up), costs in every stage, the two rule families, the bars, the placebo and the one-look-per-group rule are unchanged.
Said plainly: three months of search and two of check (h26) let luck clear t >= 1 easily, fewer slow-timeframe rules reach 100
trades there, and neither search holds a bear year of the Nasdaq; a result is a list to look through, and a lead goes to the
years before its search (2021-2024) and the broker's ticks before it means anything.

### auto-8 bars for the h26 search (6 Dec 2026, before any auto-8 run)

Measured on the candle cache before any worker ran auto-8 (600 random rules a market, `bench`-style): in the three-month h26
search the median rule takes 1-2 trades, no QM rule of 300 reached 100 and 2 % of engulf rules did, so with auto-2's bars
(search n >= 100, check n >= 50, lead n >= 100) the second search the owner asked for would have produced nothing. Its bars are
scaled to its window: **search n >= 30, check n >= 20, lead check n >= 30**; the t bars (1 / 1 / 1, lead t >= 2), the placebo,
the costs and its own Holm family are unchanged. y25 keeps auto-2's bars. Said plainly: 30 trades is a thin sample, so an h26
result is weaker than a y25 one, and its Holm family (every h26 check look) is what keeps a lead from being luck.
