# Council systems, the Trader, costs, the demo mirror, reliability

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Supported book, financing in the costs, replica mirror gold only (11 Nov 2026, owner on the edge review)
The owner was shown `research/proposals/2026-11-11-edge-review.md` and answered "yes anything that is better for the system and
that applies it": approval (absolute rule 3) of exactly its three recommended changes, nothing wider (docs/owner-decisions.md
items 37-39; 40 and 41 are open). Each is a Trader `USER_RULES` entry, so it reaches council-data `config.json` the way every
owner rule has: applied once on the first round after deploy, logged in `config.history` (`by: 'user'`). No entry rule, filter,
size, stop or exit of any system changed; nothing of ICT was touched.
- **1. `supported-book` → `config.ownerShadow = { replica, 'mosha-bo', gtl, gmp, 'nq-open': <unix start> }`.** Live on paper:
  **Gold trend (`gtrend`) and Gold daily engulf (`geg`) only** (their Trader blocks are pinned by sha256 in
  `tests/supported-book.test.mjs`). The five listed are **paper shadows**, the 7 Nov `gold-trend-fast-shadow` precedent: the same
  block pushes the same record with `shadow: true, blockedBy ['owner-shadow']` (`ownerSh(k)` in trader.mjs; Mosha BO adds
  `'owner-shadow'` to its blocker list; the momentum pullback keeps its 6 Nov `['test']`; the NQ open run's record is marked
  AFTER the sha256-pinned push, like the regime tag), managed by the same loop, never alerted, no futures ticket, not in
  `mt5/signals.csv`, no "Mosha armed" heads-up. **A trade already open as live stays live to its own exit with its stop**: the
  management loop never reads the switch. `fills.mjs` `ownStream(x)` (live, or shadow with blockedBy exactly `['owner-shadow']` /
  `['test']`) is "the system's own trades": the replica's cap / daily stop / equity filter, the trendline's one-position rule,
  Mosha's cap, the decay monitor's forward record (`recordOf`) and the regime tag's META read it, so each shadowed system keeps
  one continuous record (live trades before, owner-shadow trades after) and a trade another rule blocked is never in it.
  `council/decay.mjs` `SYSTEMS`: `shadow: true, since` on the five (`SHADOW_11NOV`; `shadowSince` in coach.json decay / expect, shown
  as "shadow since 11 Nov"); live = gtrend, geg, ict-a. To put one back: a new user rule deleting its key from `ownerShadow`.
  **The page needed no list change**: `SYS_K`, `NQ_SYS`, `SYSG`, `GUEST_DATA` and `api/_guestcut.js` take a row only when it is
  not `shadow`, so the five systems' new trades drop out of "main" by their own flag and the trades they took live before stay
  main (history is not relabelled). The scoreboard reads `config.ownerShadow` (`OWNER_SH`: status "shadow", "paper shadow by the
  owner since <date>"); the Systems pane opens with `#ms-sys-book` ("Which systems trade live · since 11 Nov 2026", class `adm`).
  Still true and said to the owner: the system replay (`research/replay-2w.json`, ends 3 Nov) keeps its replica / NQ rows, so the
  guest's replay curve is the systems that were main then; `council/book.mjs` `IDEAS` (a paper comparison) is unchanged; the
  Academy still teaches the seven rules. On the cTrader mirror a shadow trade of the five goes to the shadow book's account
  (`bookOf`; the gold replica stays on the replica book), as Gold trend fast does.
- **2. `count-financing` → `config.financingFrom`.** `council/fills.mjs` `FIN` (named constant with source and date: gold longs
  0.000148 of price a rollover, the demo broker's XAUUSD `swap.long` of 11 Nov 2026), `nights(t, c)` (Mon-Fri 22:00 UTC, Wednesday
  three: the study's function, compared on 3,000 holds), `financing(t)` = nights x rate x entry / r0 per unit. `tradeCost` adds it
  to `costR` (records get `finR`, `nights`), so `Rnet`, `snapshot.costs` (`fin` per book, `financing` block), the digest, week
  pane, scoreboard and decay record carry it with no change of their own. **costR is stamped once at the close**
  (`annotateCosts`), so it applies to trades closed from the first round after deploy; no closed trade was recosted (a dry run on
  the live files changed none). Gold longs only: shorts credited nothing, no other market charged (no rate measured). "What to
  expect": `research/edge/expectations/build.mjs` charges the four long-only gold systems' study positions (expect-base `fin`,
  `financing`; gtrend +0.489 → +0.398, geg +0.186 → +0.141, gtl +0.048 → +0.013, gtrend5 +0.372 → +0.289, equal to
  `research/edge/trend-breadth/result.json` `partA`, tested). The replica, Mosha BO, the momentum pullback, the decay baselines,
  the council replay rows and the engine's 30-day replay were done the same evening: next section. Today's rate is used for
  every past year. Never change `FIN` without a source.
- **3. `replica-mirror-gold-only` → `config.mirrorReplica = { markets: ['xau'], since, until: { n: 200, grossR: 0, text } }`.**
  `ctrader-mirror.mjs` `replicaMarkets(cfg)` / `replicaCandidates(research, own, markets)`: a replica research trade of a market
  outside the list gets `noCopy: true` and the one place that opens anything (`fresh`) skips it. **It stays in the trade list on
  purpose**: a position copied before the rule keeps following its record (stop guard, stop moves, the close), never orphaned.
  Gold replica copies and every other book are unchanged. Condition (in the config and counted every round in
  `snapshot.mirrorReplica { closed, grossR, need, met }`): 200 or more forex / crypto replica paper trades closed since the rule,
  total R before costs above zero. **Nothing resumes by itself**; off-switch: a user rule setting `c.mirrorReplica = null`.
- Tests: `tests/supported-book.test.mjs` (17), `tests/ctrader-mirror.test.mjs` (3 new), `tests/expect.test.mjs`,
  `tests/decay.test.mjs`. Changed on purpose: `tests/academy-edges.test.mjs` (the seven edges are the systems live until 11 Nov),
  `tests/trend-breadth.test.mjs` (the Trader and fills.mjs may now NAME the study as the rate's source; none imports it).
- Item 41 (a 10-lot gold buy on the Replica demo account, 11 Nov 13:37 UTC, not placed by the mirror): answered 12 Nov 2026, the
  owner placed it; the owner resets that account in the broker's own app before its record is read (nothing in the repo resets a
  demo balance; `council/ctrader-reset.json` resets the mirror's records on EVERY account, so it is not the tool for this).
- **Since 12 Nov 2026 the live paper book also includes the Mosha cycle (`mcycle`)** by the owner's choice of 11 Nov, kept on
  12 Nov ("Yes to all"; docs/owner-decisions.md item 48; section "Mosha cycle: a main paper system"). It is not in
  `council/decay.mjs` / expectations (no base study): the decay and "What to expect" cards say so in their first line
  (`MS_NO_BASE`, shown while `config.moshaCycle` is on and `mcycle` is not in `ownerShadow`), and `#ms-sys-book` names it. The
  forward-test book (`council/forward.mjs` `BOOK`) stays Gold trend + Gold daily engulf only. Its Trader block does not read
  `ownerShadow` yet. Never invent a baseline for it.

## Financing, the rest: baselines, replay rows, the engine replay, the page between two readings (11 Nov 2026)
The loose ends of the section above, inside the same approval (the approved cost model made the same everywhere). No entry
rule, filter, size, stop or exit changed; no stored trade or cost was rewritten; nothing of ICT was touched.
- **One rule for a backtest row**: a gold BUY pays `nights(entry, exit) x FIN.xau.long x entry price / initial risk`, first unit
  only; a sell pays nothing and is credited nothing; no other market is charged. Three helpers in `council/fills.mjs`, all on
  `financing()`: `rowFinancing(x)` (a replay / study row with no stamped cost; risk = `r0`, else the first stop `stop0`, else
  `stop`; a row with `costR` / `Rnet` gets 0, so a closed forward trade is never recosted) and `replayFin(tr, v)` (one engine
  replay trade, for one exit variant).
- **Decay baselines** (`council/decay-base.json`, `research/edge/decay-monitor/run.mjs`; `financing` block, per system `fin`
  `{ perTrade, nights, charged, before }`). Before → after, R a trade: Gold trend +1.640 → +1.504 (0.136R a position, 22.8
  nights), Gold trend fast +1.064 → +0.940, daily engulf +0.198 → +0.139, H4 trendline +0.106 → +0.068, momentum pullback
  +0.043 → +0.032, Mosha BO −0.064 → −0.093, replica +0.877 → +0.865; NQ, ICT, crypto unchanged. Drawdown limits a little
  wider (Gold trend 6.88R → 7.47R, daily engulf 22.28R → 25.49R). **No decay status changed** on council-data of 11 Nov.
  - The rebuild records (`research/edge/robustness/out/*.json`) hold t / R / gross / side only. **Never edit
    `research/edge/robustness/systems.mjs` or `lib.mjs` for a reason like this: their bytes are the Academy's version of the
    momentum pullback edge** (`academy/edges.mjs` `ruleSource`; a changed byte means regenerating Academy data).
    `research/edge/decay-monitor/positions.mjs` instead loads that file's own functions (the text above its main part, the shared
    `simTrade` wrapped), runs them, refuses to write unless every position equals the committed record, and writes
    `positions.json` (`[t, o, c, e, r0, side]` per position, row for row with the record). Candles: `research/candles/xau-histdata`
    from `origin/council-data` (`git show`, no network) + the Mosha event cache (`systems.mjs mosha` once, about 2 minutes).
  - The council replay rows (`research/replay-2w.json`) are read through `decay.mjs` `replayNet` (= `merNet` less
    `rowFinancing` x size) in `recordOf` AND in the baseline build, so a record and its baseline are costed alike. Forward
    trades keep `merNet`. coach.json `decay.financing` says a reading's baselines carry the charge.
- **"What to expect"**: the replica (−0.052 → −0.057R on 2017-22, t −0.19), Mosha BO (+0.137 → +0.121R on 2006-17, t 0.48) and
  the momentum pullback (−0.043 → −0.052R on 2018-22, t −1.05) are charged too (their records do allow it: `mosha-oos`
  positions carry side / times / r0, `replica-oos/positions.json` lines up with `sizing/inputs.json`, gmp from positions.json).
  The four long-only gold systems are unchanged; every system's "backtest" block follows the new baselines.
- **Engine replay** (`council/backtest.mjs`): a new LAST column `fin` (financing of the live exit `R_none`, in R; `null` for an
  open row) and `backtest.json` `financing { rate, asOf, of, trades, R }`. **The `cost` column is still the spread alone**:
  `trader.mjs`'s Coach statistics (which move live filters) subtract `cost` only, on purpose, so financing can never move a
  live filter (a test pins that line). Readers that judge `R_none` take `fin` off: the scoreboard's 30-day rows, the
  Analyst's Scalp table, `proposals.mjs` (proposals only). A fresh 90-day gold replay (13 Aug - 11 Nov 2026, OANDA, 776
  live-style trades): R_none −69.99R, spread 31.18R, financing 3.73R on 77 buys held over a rollover; net −101.17R → −104.90R
  (−0.130 → −0.135R a trade). The forex rows carry 0. The 8 Nov "pinned" 90-day file is not in the repository (the window
  rolls with the clock), so this is a new run, not a re-cost of that one.
- **Scoreboard system-replay rows** (`#ms-sb-js` `nightsOf` / `finOf`, a mirror of `fills.mjs` compared on 2,000 holds in the
  test): a gold buy of `research/replay-2w.json` pays at the rate the Trader publishes in `snapshot.costs.financing.perNight`
  (no rate in the page; no rate on file = nothing charged, and the row does not say "after financing"). On 11 Nov: Gold trend
  +37.0R → +34.0R (t 2.49 → 2.36), Gold trend fast +66.8R → +62.6R, replica +186.0R → +183.4R, others under 0.5R; **no
  verdict moved** (`r.v` unchanged for all 43 rows). `digest.mjs` hands the snapshot to the same function.
- **Between two Coach readings** (`#ms-decay-js` `MS_BOOK_NOW(coach, config)`): coach.json `decay` / `expect` are rebuilt
  every 6 hours, so after an owner's supported-book rule they said "8 live systems" for up to 6 hours. The page marks a
  system listed in `config.ownerShadow` as shadow in its own copy (`bookLate`, display only, before the `ms:council` event)
  and both cards add "This reading was made before your decision…". The financing clauses of the two footnotes
  (`#ms-decay-fin`, `#ms-expect-fin`) follow the reading in hand (an older one says its figures are before financing).
- **Wording**: the Academy's seven edges are "the seven Meridian systems that were live until 11 Nov 2026"
  (`academy/edges.mjs` comment, `docs/academy/ARCHITECTURE.md`, `MERIDIAN-X.md`); no Academy logic, data or page file changed.
- Not done, on purpose: `council/fidelity.mjs` and `research/portfolio.mjs` (research tools) still read `cost` only; the add
  unit of a trend position is not charged in any backtest (the records do not carry its entry); the quoted worst drawdowns
  of the gold systems (`gold-systems` RESULT.md) are before financing; `research/replay-2w.json` itself is not rewritten.
- Tests: `tests/financing-rest.test.mjs` (11), `tests/expect.test.mjs` (`finCheck`). Changed on purpose:
  `tests/backtest-oanda.test.mjs` (the last column), `tests/research-ledger.test.mjs` (the decay-monitor's build date),
  `tests/supported-book.test.mjs` (the replica's `fin`, the footnote).

## Council layout (6 Nov 2026 renovation)

The Council view is a workspace with a sticky section bar (`#ms-c-nav`, tab pattern, arrow keys) and five panes
(`#ms-cp-<name>`): **overview** (active trades + calendar), **trades** (Trader table), **systems** (`adm`: NQ, gold
replica, pairs; their static rule texts fold into `<details class="c-how">`), **review** (`adm`: loss review + trade
reviews; the tab badge counts losses of the last 24 h not reviewed yet) and **research** (`adm`: analyst, coach, scorecard,
backtest). Deep links `#council/<name>`; the last pane is remembered (localStorage `msCpane`); public mode only sees
overview and trades. The trade chart dialog `#ms-tv` lives at the end of the app container, not inside a card, so it opens
from any pane. Card titles (`.ms-k`) are sentence-case headings, not uppercase eyebrows. New council cards go into the
pane they belong to, not into one long grid.

## Gold trend fast (7 Nov 2026, owner goal: more profit from the skills)
Second gold-trend leg `gtrend5` (user rule `gold-trend-fast`, `config.goldTrendFast = { n: 5, k: 2 }`): the gold trend rule on
the prior 5 daily highs, its own position and add next to the 20-day leg (`gtrend`); the trader runs both from one loop
(`LEG`). Sizing guide 0.25% (bridges: the shared gold risk). Replay 2023-Oct 2026 in research/replay-2w.json (39 trades).
Adopted on return per drawdown of the gold book (+39.3% → +45.5% | +68.6% → +79.9%, worst drawdown −2.34 → −2.61% |
−6.21 → −6.47%), positive every year 2019-26 alone.
Same day, later (owner, #530; user rule `gold-trend-fast-shadow`, `config.goldTrendFastShadow`): the fast leg's new trades are
paper shadows (`blockedBy owner-shadow`), still managed by the same loop, never alerted; `council/decay.mjs` lists it `shadow: true`.


## Futures tickets for TradingView (7 Nov 2026, owner: council trades on TradingView, option 1)
TradingView takes no orders from other programs and its terms ban automating its site, so the council does not trade there:
each phone alert (ntfy / Telegram) for a live gold or NQ trade carries a micro-futures ticket from `council/futures.mjs`
(gold → MGC even months rolled a week before the delivery month, NQ → MNQ quarterly rolled 8 days before expiry; contracts from
repository variables `FUT_ACCOUNT` / `FUT_RISK`, default $10,000 / 0.25%; stop / target as distances and, for gold, futures
prices = spot + the GC−spot basis from the ICT snapshot) and opens that contract's TradingView chart. Limit systems get a
LIMIT ticket when placed and a cancel when they expire; closes get a CLOSE ticket. Manual workflow "Futures ticket test"
(`council/futures-test.mjs`) sends one sample ticket. Later option 2: broker API (TradeStation / Tradovate) with TradingView as the screen.

## Home and Council reading pass (11 Nov 2026, quality round)
Display only, `market-structure.html` Home and Council panes; no council member computes anything differently. Found by using
the panes as owner, reviewer and viewer at 390 px touch and 1440 px in the three themes, each figure checked against council-data.
- **Forward and replay are never one figure.** The Trades pane's "Live · our system" tiles said Closed 715, Win rate 42%, Total
  +497.9R; 710 of those were backtest replay rows (research/replay-2w.json, +499.97R) and the forward paper record was 5 trades,
  1 won, -2.05R. `fwdSplit(closed)` (main script, `window.MS_HC`) splits by `x.replay`: the tiles show the forward record
  ("Closed, forward", win rate with "1 of 5", "Total, before costs") and one labelled line carries the replay ("Backtest replay,
  not traded: n trades since <month>, % won, R"). The Home council tile says both apart too. Keep any new total on that split.
- **Edge decay counts match the rows**: a live system with `few: true` is "too few to judge", not healthy, and a shadow system the
  monitor calls decaying / on watch is named (`MS_DECAY_TALLY` in `#ms-decay-js`, `MS_WEEK.decayCount` for the week pane's chips).
  The card said "8 healthy, 0 decaying" over a "Too few" row and a "Decaying" one.
- **One way to write R** in the Home / Council templates: `rTxt(v, d = 2)` (sign, the minus glyph, two decimals; "—" when not a
  number). The loss review, trade table, equity labels and the Home strip use it; `mnTxt` shows a hyphen-minus in council-written
  text (the Analyst's report, rule history, the macro brief) as the minus glyph, leaving dates, ranges and arrows. A planned
  reward:risk reads "target 2.00R", not "2R" like a result.
- **Stamps**: `stampTxt(iso, everyH)` = day, time, zone name, and "Stale: …, N h old (written every 6 h)" past twice the cadence
  (decay, what to expect, book weights); the trade table and loss review say whose clock their times use.
- **`<style id="ms-hc-css">`** (after `#ms-desk-css`, scoped to `#v-home` / `#v-council`): no text under 12 px in these panes
  (the Home session ring's hour ticks excepted), 44 px touch targets (Data chip, folded status line, checkbox labels, scoreboard
  sort buttons and links), the Systems mirror row no longer stretched to 966 px by the broker table on a phone, report tables
  with readable columns that scroll inside their box, long tags wrapping beside the R figure in Active trades, the Active list
  holding its place while loading (layout shift 0.62 → 0 on a phone), and no dead Macro / This week tabs for a member without the
  council permission. Add new Home / Council size fixes there, never a second block.
- Tests: `tests/qa-sweep.test.mjs` ("Home and Council reading pass"), `tests/week-report.test.mjs` (`decayCount`).
- Seen, left alone: the scoreboard's verdict chip "Edge" on replay-only streams (n and t are in the row); the
  replica track chart's axis uses a hyphen; "Journal · No trades yet" on Home while the council has trades (the owner's own journal).
- Done 12 Nov 2026 (two of the items above): **the trade chart dialog** (`#ms-tv`: title, key, chart labels, Before / After
  pills, ticket text, the review's strategy line) writes every R through `rTxt` ("Loss −1.00R", "Best +0.61R", "Now −0.51R") and
  a planned reward:risk through `rrTxt` ("Planned target 8.04R", "target 2.00R at …"; `MS_HC.rrTxt`); council-written text in it
  (post-mortem, lesson, note) goes through `mnTxt`. **Costs basis named**: Home's Today / This week / This month sublines say
  "before costs" (tooltips too), the week pane's tiles are "…, after costs" (was "net") and Meridian live's gross is "before
  costs". No sum changed. Tests: `tests/qa-sweep.test.mjs` ("trade chart dialog", "Home strip says before costs").

## Trader paper fills (8 Nov 2026)
`council/fills.mjs` (pure, tested in `tests/trader-*.test.mjs`): every closed trade in trades.json keeps its raw `R` and gets
`costR` (round-trip cost in R per unit) and `Rnet` (= R − costR × size). Cost = the Backtest's `costOf` (moved here; spread + Kraken
fees on crypto) + half a spread of slippage per market order (market entry, stop / time / at-market exit; none for a limit entry or a
target exit). Spread from the broker when `ctrader/symbols.json` has `{ symbols: { XAUUSD: { spread } } }`; entry slippage from the
demo mirror's fills (ctrader/mirror.json, fill − council entry) once a market has 5. `snapshot.costs` sums gross vs net by book and
group. Stale-signal guard (shadow stat only): `drift` = fill vs the signal's price in R; `snapshot.staleGuard` splits fills beyond
0.25R (chased / better) from the rest. Trade state: a stop gapped through fills at the candle's open (`gapR`, `exitPx`), a limit
fill + target in one candle (opened outside the entry, stop not hit) is `missed`, candles while spot is shut (Fri 17:00 – Sun 17:00 NY)
are ignored for gold / forex, holes before the oldest candle are logged as `dataGap`. Entry rules and filters are untouched.
The daily replay (`council/backtest.mjs`) manages its trades with the same rules, shared from fills.mjs (`replayBar` /
`manageVariant`, tests/backtest-fills.test.mjs incl. a parity check against the Trader's order of checks): every exit variant's stop
(first, break-even, the pt1 trail) fills at a gapped open, fill + target in one candle is an unfilled 0R row, shut-spot candles are
skipped; `markets[m].gapStops / gapR / fillTarget` count them. Effect on a pinned 90-day OANDA replay (8 Aug – 7 Nov 2026, gold + 5
forex): 249 of 9,230 rows changed, R_none −131 → −182R; most gap R is the forex 17:00 NY rollover candle, then weekend reopens.
Shadow audit (8 Nov, `research/edge/shadow-audit`): the shadow book's −300R week was costs, not trading (+92.6R gross; 300R of Kraken fees on
139 crypto scalps). One repair: `council/repairs.mjs` `voidM30Twins` gives the 29 pre-dedupe m30m1 copies of Scalp entries status
`duplicate` (`dupOf`, `void`; no tally counts that status). Near-stop market fills (the engine's stop floor is checked on the planned entry,
not the fill): done 12 Nov 2026, section "Near-stop market fills". Crypto venue, owner's decision 7 Nov: the council trades through cTrader (CFD), so crypto
paper trades pay the costs study's CFD round trip (0.04% of price, `CFD_CRYPTO` in `council/fills.mjs`) instead of Kraken spot fees.
Gold fidelity (8 Nov, research/edge/gold-fidelity): (11 Nov 2026: the cost also carries overnight financing on gold longs, `FIN` / `financing`, section "Supported book, financing".) `manageLive` / `addUnit` / `expireOrder` / `sizeR` in fills.mjs are the Trader's
"Manage open trades" step for one candle as pure functions (trail, beAt, maxHold, pyramid add included), used by that replay;
`tests/fills-live.test.mjs` lifts the Trader's loop text out of trader.mjs and checks parity, so a change to the live loop must be
mirrored there. A pyramid add inherits its parent's `shadow` flag (a blocked Mosha chain's add is not a live trade).
**Moved-stop audit (12 Nov 2026, after item 50; `research/proposals/2026-11-12-moved-stop-audit.md`, item 51).** 1R is the risk a
trade OPENED with, never `|entry - stop|` once a trail, break-even or ratchet has moved the stop. Every Trader loop (the NQ
open run's too since item 50 was applied) reads a stamped `r0`: pushed with the record for every system whose stop moves (also outside the loop: the
gold trend and crypto ratchets, the LIT swing break-even), stamped on the first managed candle otherwise (`tr.r0 || (tr.r0 =
...)` before any move); a test lists every `.stop = ` in trader.mjs, so a new stop move must be audited. Readers use
`fills.mjs` `openRisk(x)` (`r0`; else `|entry - stop|` while unmoved; else `stop0`; else the NQ open run's 2R mark / 2; else
null = leave the figure out): the mirror's `fillQuality` (imported as `riskAtOpen`: the round has a local `openRisk` = cash),
the reconciliation report, the digest's floating R; copies in `api/_edge-analyst.js` (`stopAtEntry`; an unknown opening stop is
not studied) and the page (`risk0`: Active trades, the trade table's live R, the guest trade card, "R now"), compared by
`tests/moved-stop-audit.test.mjs`. On the replica `stop0` is the level BEFORE the round-number step, not the opening stop.
Item 51, **applied 18 Nov 2026** (owner: "do all"): a trade whose stop already sits past its entry is never copied as a market
order (its relative stop would land on the losing side of the fill; ICT A-setups copied late were the case), and the late-copy
check reads 1R from the opening risk (`riskAtOpen(t) || |entry - stop|`). Tests: the two "item 51" tests in `tests/ctrader-mirror.test.mjs`.

## Forex spreads: a raw-spread account, measured (12 Nov 2026, owner approved the cost-measurement fix)
council-data `ctrader/symbols.json` showed `spread: 0` on EUR/USD, GBP/USD, AUD/USD (and at times USD/CAD, USD/CHF), so
`council/fills.mjs` charged its assumed 1-pip default. **Cause: not a decoding bug.** The demo (Fusion Markets) is a raw-spread
account: its majors are quoted bid = ask on 93-99 % of the reads of 8-12 Nov outside the rollover (GBP/USD 83-89 %), and wide
only at the 17:00 New York rollover (USD/CAD and USD/CHF exactly 2.0 pips there, which the file then showed). The cost is a
commission: `commissionType` 1 = USD per million USD of notional, a side, 22.5 on forex and 12 on gold (`preciseTradingCommissionRate`
/ 1e8), matching the demo's own deals (0.07 lot EUR/USD paid 0.34 a round trip). The mirror's demo fills of every account
confirm it: forex fills sit 0.0-0.1 pip from the council's (OANDA mid) entry, median 0 (n 61-81 a pair).
- `council/ctrader-symbols.mjs` `spreadFields`: `spread` is only ever POSITIVE: measured this run (`spreadSrc 'measured'`), else
  the last positive one kept up to `SPREAD_KEEP_DAYS` 7 with its own `spreadAt` (`'kept'`), else null (`'default'`); an old file's
  0 is never carried. `quoteSpread` / `quoteSpreadAt` = this run's ask - bid as quoted (0 allowed). `spreadLog` = the last 300
  fresh reads (14 days, zeros included) and `spreadTypical { n, median, mean, zeroShare, from, to }` over reads outside 21:00-22:59
  UTC (`rolloverHour`). `commissionRT` = round trip as a fraction of the price (type 1 only; 0 where none; null for another type).
- `council/fills.mjs` `costModel`: quoted spread = `spreadTypical.median` once `MIN_QUOTES` 20 reads exist (a median of 0 only
  when the commission is known), else a positive broker spread, else the default; **a 0 from anywhere else is missing**
  (`tradeCost` too). The commission (`commissionRT x entry`) is charged on top. Slippage stays half a spread, of the DEFAULT
  spread when the quoted one is 0 (assumed, not measured: no exit-slippage evidence is read yet). Entry slippage reads every
  demo account's fills (`mirrorMaps`: mirror.json + the files in `mirror-accounts.json`; before, the council account only, which
  holds no forex). `src` / a trade's `costSrc` name the basis: `quotes | broker | default`, then `+commission`, `+mirror`.
- **Effect** (report only; `costR` is stamped once at the close and no stored trade was recosted): the shadow book's forex trades
  closed 9-12 Nov (265, +41.26R gross) carry 65.10R of stamped cost; the measured model gives 33.85R (0.246R → 0.128R a trade, a
  5-pip scalp pays about 0.6 pip instead of 2), so net −23.8R would read about +7.4R. Gold moves little (live: 3 trades 0.09R →
  0.02R; shadow 1.59R → 1.42R: median spread $0.06 + $0.09 commission instead of the last single read).
- Left as it was, on purpose: the mirror's stop-inside-the-spread guard reads `spread` (now the last positive, often the nightly
  rollover read: more conservative, never a looser stop); the page's broker table shows "—" for a null spread. After deploy the
  quote median needs about 20 rounds (~4 h) before it is used; until then a kept rollover spread or the default applies.
- Tests: `tests/forex-spread.test.mjs` (5, on `tests/fixtures/ctrader/symbols-raw-12nov.json`: the real 12 Nov file and every
  distinct quote of 8-12 Nov), `tests/ctrader-symbols.test.mjs` (bid = ask, kept, 7-day limit, commission). The pinned
  `tests/fixtures/ctrader/symbols.json` is unchanged.
- **Yen watch list (14 Nov 2026; merged 19 Nov 2026 by the owner's "Merge all", docs/owner-decisions.md item 60):** `WATCH` (USDJPY, GBPJPY, AUDJPY, CADJPY, CHFJPY)
  read only into `symbols.json` `watch` (never `symbols` / `markets`: the mirror, cost model and data health never see them),
  with tick-history spreads around 00:55 / 06:00 UTC (`windows`); `council/yen-spread.mjs` splits them gotobi / other. Not wired
  into any rule, page or alert. Tests: `tests/ctrader-symbols.test.mjs` ("watch list"), `tests/yen-spread.test.mjs`.

## Near-stop market fills (12 Nov 2026, owner approved: docs/owner-decisions.md item 53, fix 2 of the week review)
The engine (`buildSetup` / `buildRetrace`) widens every planned stop to the minimum stop `max(CFG.minRisk x ATR(14) of the
lower timeframe, 5 spreads)` from the PLANNED entry; a READY setup the Trader takes at market (price through the entry, or
`config.entry[k] === 'market'`) used to fill at the price of the moment whatever its distance to the stop (9-12 Nov: 7 fills
within half the planned risk, an AUD/USD buy 0.4 pip above its stop booked about -6R after costs).
- `council/fills.mjs`: `atrN` (= engine `atr` = review `atrOf`), `minStopDist(bars, spread, minRisk)` (the engine's floor),
  `fillCheck(side, px, stop, t1, floor)` -> `'past-stop'` / `'past-target'` / `NEAR_STOP` (`'fill-near-stop'`, distance under
  the floor; a fill exactly at the floor opens) / null, `fillCheckText`.
- Trader, "Take new Ready setups", the `if (mkt)` step: the floor from `src[def.l].bars`, `spreadOf(M, price)`, `CFG.minRisk`
  (the same inputs the engine used a moment before). A refused fill is pushed as `status: 'skipped'`, `reason`, `fillPx` (the
  price it would have filled at), `minStop`, `closed: now`, `R: 0`, the planned entry and the stop untouched, NO `filled`,
  `r0` or `drift` (a past-stop / past-target skip is now the same; before, it carried the fill time and price). An opened fill
  now stamps `r0` (the opening risk) at once. `state.seen` already holds the signal, so it is not taken again.
- Replay (`council/backtest.mjs`): the market fill at the signal and the `@mkt` twin use the same `fillCheck` (refused = no row).
- Never a trade: tallies count win / loss / be only (`DONE` in fills / digest / decay / book, the page's `done`), `forward.mjs`
  leaves `skipped` out of the book, the mirror copies only open / pending, the edge analyst and the Desk's chart markers skip
  it; the page shows it as "Skipped". `fidelity.mjs` names the reason.
- Before the change (council-data of 12 Nov, `minRisk` as it stood at each trade from config history, ATR from `ctx.atr`):
  65 of 332 recorded engine market fills inside the floor (2 live, 2-3 Nov; the rest shadow), +10.2R before costs, -28.9R
  after; since 9 Nov 33, +1.7R / -18.6R. Stored trades were not rewritten.
- Tests: `tests/near-stop-fill.test.mjs` (lifts the Trader's market-fill block as text and runs it; the engine's floor
  formula is pinned there, so a change to it must change `minStopDist` too).
## One order, recorded once (12 Nov 2026, owner approved: "count duplicates once")
Plumbing only: no entry rule, filter, size, stop, exit or pinned block changed. Two setup keys built on shared structure can
give the SAME order in one round; it was recorded and counted twice. `council/dedupe.mjs` (pure) defines an **exact duplicate**:
equal market, side, `opened` second, entry, stop AND target `t1` (prices within `DUP_TOL` 1e-9 of the entry, float noise only;
neither a pyramid add). Every price the Trader manages by is equal, so the R is equal by construction. Only difference left: a
resting limit's life (`WAIT` by timeframe, Scalp 3 h vs Intraday 12 h); the kept record's applies (no pending twin of 1-12 Nov
filled after 3 h).
- **Trader**: `recordOnce(trades, tr, now)` right before the setup loop's `trades.push(tr)`: the twin becomes status
  `'duplicate'`, `dupOf`, `void`, `voidWhy`, `shadow: true` + blocker `duplicate`, `R: null`, closed at once (never managed,
  alerted, copied or counted). **The live record is kept over a shadow** (an earlier shadow of this round becomes the
  duplicate), else the first. Every tally reads `win/loss/be` only (digest, `alertable`-based books, fills costs, book, decay,
  forward, page `sysClosed`), so the status drops it; `forward.mjs` `DONE` and `api/_edge-analyst.js` already skip it.
- **Repair** `council/repairs.mjs` `voidExactTwins` (key `void-exact-twins-2026-11-12`, once, marks, never deletes; R kept;
  an open / pending duplicate closed at the repair's time): on council-data of 12 Nov **5 records**, all Scalp copies of an
  Intraday order (audusd 1 Nov live +2.11R, audusd 3 Nov -1R, usdcad 9 Nov -1R, gbpusd 12 Nov +1.65R, audusd 12 Nov open):
  +1.76R gross / +1.19R after costs counted twice; 1 of them live (legacy engine, 1 Nov).
- **Mirror** (`ctrader-mirror.mjs` `fresh`): `dropTwins` drops a duplicate record, a trade whose twin is already copied on
  any account (`st.map`, `st.orders`, `exclude`), and the second twin of a round. Test fixtures in
  `tests/ctrader-mirror.test.mjs` give trades of another id another second (`secOf`).
- **Not duplicates, left as two trades** (rule questions for the owner, reported 12 Nov): the same entry, stop and second
  with ANOTHER target (6 pairs on 1-12 Nov: Position vs Swing / Retrace swing, Intraday vs Retrace scalp, Retrace intraday vs
  Retrace scalp; BTC 4 Nov Position -1R vs Retrace +0.43R), and same market + side within 15 minutes (109 pairs of records
  opened 9-12 Nov: 53 the same setup re-firing, 50 another setup with other levels, 3 exact, 3 other target; 1 involves a live
  record). Never fold those into `sameOrder`.
- Tests: `tests/dedupe.test.mjs` (7), `tests/ctrader-mirror.test.mjs` (one round test).

## Reliability: tests and data health (7 Nov 2026)
- **CI** `.github/workflows/tests.yml` (every PR and push to main, Node 22, no npm install, no secrets, no network): `node --check` on
  council/ict/api, `node --test tests/*.test.mjs tests/*.test.js` (incl. `tests/page-scripts.test.mjs`: every inline script of the
  pages must parse), `node ict/audit-test.mjs` and `node council/alerts-test.mjs` on pinned council-data copies in `tests/fixtures/`
  (refresh them only on purpose: the checks name real trades of that week), `node council/proposals-test.mjs`. Keep new tests offline.
- **Site CI** `.github/workflows/ci.yml` (9 Nov, same triggers, ~2-3 min): job `build` fails if `sh scripts/build.sh` changes `out/`, so
  commit the rebuilt `out/` with every page / study change (the build is deterministic: edge `generated` and veteran `builtAt` keep the
  old stamp when nothing else changed). Job `pages` (Playwright headless shell, cached): `scripts/audit/smoke.cjs` opens every page
  (phone owner / phone signed out / 1366 desktop) and fails on a page error or sideways scroll at 390 px (`/api/me` stubbed, other
  `/api/*` 404, `/cdata` from the public council-data branch, other third-party hosts cut), then the ChronosTrade audit (exits 1 on any
  FAIL; retried once since it reads live `/md/bars`). Locally: serve out/ on `PORT` and run either script with `node --use-env-proxy`.
- **Data health** `council/datacheck.mjs` (council loop, every 2nd round, ~23 min): 5m candles from the OANDA proxy, Kraken (crypto) and the ICT
  desk's CNBC futures → council-data `health.json` (per market: stale in open-market minutes, gaps, zero/negative prices, broken candles,
  jumps > `CFG.jumpAtr` 25x the 50-candle ATR). Weekend, the 17:00-18:00 New York halt and CME US holidays are closed, never errors. One
  phone alert per bad episode through `alerts.mjs` `sendAlerts` (bad on 2 checks in a row; new markets at most every 30 min; 12 h
  reminder; one all-clear); state in `health.json` `alert`. Shown as the admin **Data chip** in the Council status line (`dataChip`,
  `.c-dh`, tap for the per-market list). Tests: `tests/datacheck.test.mjs` (fake fetch).
- **Crypto replay feed** (8 Nov): the replay (`backtest.mjs`) reads a coin from Kraken (the live feed) only once its per-day trade
  cache covers the whole window, else the whole market from Binance (`markets.source`, `markets.feeds`, `markets.krakenCoverage`,
  `markets.fallback`; never a mix). `kraken-backfill.yml` (`council/krakenfill.mjs`, every 30 min, 25-min box) fills that cache:
  BTC is ~175 Kraken calls a day (~5,600 for 30 days at ~1 call/s). Both workflows save the `duka-*` cache even when cancelled
  and merge the newest saved copy first. Tests: `tests/kraken-backfill.test.mjs` (fake Kraken + Binance).

## Council data files health (9 Nov 2026, reliability: no silently broken feed)
`council/datahealth.mjs` (pure, injected reader + clock; `node council/datahealth.mjs <dir>` prints the report) holds the inventory
`FILES` of every council-data file the site and council read, with its writer, cadence and per-file thresholds: wall clock for the
24/7 loop files, open CME minutes for the ICT desk (`openSecs('cme')`), US business days (bond holidays too) for FRED inputs and
reviews, the CFTC Tuesday/Friday week for COT, the digest's send days (`digestDue`) and the macro log's target days (`historyDue`).
Content checks: parse / missing, sanity bands (`PX` prices, `LV` VIX / yields / curve / DXY / P(up) cap / scores), cross-file checks
(spot gold vs the GC future, the Trader vs mt5/signals.csv, config `btAt` vs backtest.json, veteran vs strategist, trade levels).
`datacheck.mjs` runs it in a council-data checkout (skips health.json itself) and stores it in health.json as the pseudo-feed
`feeds.files` (label "Council data files", per file `{ label, status, ageMin, issues }`) plus `brief` (`{ status, line, bad, warn,
notes }` across candles and files); `status` / `summary` include it, so the admin Data chip, week pane and digest show it with no
page change (a dedicated desk tile would read `health.brief`). Severities: bad pages through datacheck's alert ("Council data
problem: n files", 2 checks in a row, 12 h reminder) unless the issue is `quiet` (staleness the watchdog already pages: snapshot,
state, mt5 csv, ICT, health.json); warn shows; note is a standing gap listed only. The loop's data check flags a watchdog.json older
than 3 h (pages at 12 h), so loop and watchdog watch each other. Thresholds are monitoring only, never trading rules. Tests:
`tests/datahealth.test.mjs`.
**20 Nov 2026**: an open trade whose stop has moved past its entry (break-even, trail) is judged against the risk it opened with
(`r0`): a stop further from the entry than `r0` is flagged ("further from the entry than the opening risk", rule 1); the plain
"stop not over / under the entry" check stays for pending orders and trades without `r0` (it flagged a Mosha BO shadow sell whose
trail had locked profit).

## council-data sync and safe writes (9 Nov 2026, reliability audit)
Every pull / save of council-data in council.yml (round, quick pass, account minute) and watchdog.yml goes through
`node council/datasync.mjs data pull` / `save "<msg>" [paths]`: uncommitted files ride along (autostash), a half-done rebase or
merge is cleared first, a conflicting file keeps the council-data copy (the loop rebuilds its own next round), a JSON file that
does not parse is never committed (last good copy restored), push with three tries. The run logs of 8-9 Nov showed the plain
pull refused every minute ("unstaged changes": accounts.json was never committed by the minute step). Members run under
`timeout` write with `council/jsonio.mjs` `writeAtomic` (temp + rename); macro.mjs never overwrites an append-only log that
does not parse (sources `file:<name>`), keeps a failed calendar week from its cache (`mergeCalendar`), extends the weekly
daily-candle cache with the run's closed OANDA days for the DXY / gold; the Gold Macro Score flags an input older than 10 days
(`stale`) and is withheld past 28. `injectSection` drops a lone block marker. Tests: `tests/datasync.test.mjs` (local git
repos), `tests/jsonio.test.mjs`, `tests/macro-reliability.test.mjs`, `tests/macroscore-stale.test.mjs`, `tests/analyst-report.test.mjs`.

## Daily owner digest (8 Nov 2026, owner: one message instead of many alerts)
`council/digest.mjs`, run by council.yml every round (120 s cap, never fails the round); it sends ONE phone message per UTC day through
`alerts.mjs` `sendAlerts` (ntfy + Telegram, same env as the other alerts): from 21:15 UTC Mon-Fri (not on a CME full-closure holiday,
`datacheck.mjs` `usHolidays`) and a Sunday 21:15 UTC "Week ahead" preview covering the past 7 days. About 13 lines: closed paper R gross /
after costs for Meridian live (`alertable`: trades.json non-shadow + NQ open-run paper; `Rnet`) and the ICT desk's A-setups (cost = the
CME micro round trip, `ICT_COST_PTS` as in research/portfolio.mjs), the cTrader demo balance and day P&L (equity − ctrader/mirror.json
`state.day.startBalance`), open positions with floating R (snapshot.json / ict/snapshot.json prices), the macro regime and next-day
playbook headline (macro/forecast.json), what waits on the owner (actionable Coach proposals, health.json problems or a stale check,
research/robustness.json verdict changes) and edge scoreboard movers (the page's `MS_SB.build` run headless from market-structure.html,
compared with the last digest). Taps open `meridianx.dev/market-structure.html#council`. State in council-data `digest.json`
(`sent.day`, verdict baselines `sb` / `robust`, `last`): a restart never resends; if every channel fails nothing is marked and the next
round retries. `COUNCIL_ALERTS=off` sends and marks nothing; `--dry` prints, `--force` sends now. Tests: `tests/digest.test.mjs`.
**Shared verdict record** (8 Nov): digest.json is also written every round, in or out of the window (`recordVerdicts`): `robust`
(research/robustness.json claim id → verdict), `decay` (coach.json decay system id → status), `changes` (`[{ at, kind: 'robust' | 'decay',
id, name, from, to }]`, the last 200), `since`, `at`; the Trader calls the same function after each 6-hour decay rebuild. Written only when
something changed. The digest's "Robustness:" line is the log since the last send (`changesSince`, per id first → last, round trips drop out);
the week pane's robustness and edge-decay "Changes this week" read the log, so changes of past weeks are kept.
- **Obsidian in the digest** (6 Dec 2026): the council has been Obsidian since 4 Dec (item 66) but the digest reported only Meridian and
  ICT. A line after Meridian now gives Obsidian's FORWARD records (`obsidian/desk.json`, `src: 'live'`, not the replay of past candles)
  closed in the window, gross / after costs, then after costs by market (`obsLine`, `obsTally`, `obsNet`): the desk records R before
  costs, so the digest takes off the round trip in R of the opening risk (`OBS_COST`: gold $0.30, NAS100 2.7e-5 x price, USD/CAD 0.7
  pip, the researcher's figures; a test pins them to `combo-grid-2` `COSTS`). The title leads with Obsidian's net. Markets only: no
  rule name or label (item 67). No desk file = no line. On the data of 6 Dec: Fri 4 Dec +4.41R / +4.05R (24 trades); the 7 days to
  Sun 6 Dec -5.24R / -7.23R (101), Nasdaq -17.8R, gold +10.3R, USD/CAD +0.3R.
- **Obsidian check in the digest** (6 Dec 2026, `obsCheck` / `obsCheckLine`): the decay monitor (`council/decay.mjs`) covers the
  older systems, not Obsidian. Per market, the forward record (after costs) summed by closing day is set against every run of the same
  number of days in the desk's replay before the first forward trade (days with a closed trade; days because one market's rules lose
  together). A line only when fewer than 10 % of those stretches were as bad ("watch"; under 5 %: "below"), with at least 5 forward
  days and 60 replay days. Status only: nothing changes a rule or a size (rule 3). The replay is where the rules were found, so it
  flatters them. First reading (6 Dec): Nasdaq −17.8R over 5 days, 3 % of replay stretches as bad (below); gold and USD/CAD fine.
- **Late finds on the Obsidian desk are backfill, not a tracker fault** (6 Dec 2026): records after 29 Nov with `src: 'replay'` are
  the trades of a rule on the days before it joined the desk (l6 / l8 / l9 / l10 / l11 on 1 Dec, l12 / l13 / m1 on 3 Dec). The
  tracker replayed every 5 minutes over 90 days of Nasdaq candles, a forming candle included (1,705 runs), found every trade of
  every rule within the hour.

## Council quick pass (8 Nov 2026)
council.yml: every minute of the 4-minute wait between rounds the Trader runs again and the mirror copies what it recorded
("Council quick pass" commit on council-data), so a setup reaches cTrader within about a minute (owner, 8 Nov: 2 minutes, then
every minute; a VPS live runner is the next step); the heavy members (Analyst,
Coach, Macro, veteran, data check, digest, ledger) keep the full round (~11-12 min since the pass was added; 5 min before). Owner: "ok build it, start at 2 minutes". If the
data-health monitor shows the OANDA proxy or Kraken throttling, drop the pass (delete the quick-pass block) before shortening anything else.

## cTrader demo mirror: same-time copies (8 Nov 2026)
`council/ctrader-mirror.mjs` runs straight after the Trader and the ICT desk in each council round (council.yml). A council trade
that is still `pending` gets a resting LIMIT order at the broker: price = the council entry, absolute `stopLoss` / `takeProfit` = the
council levels, GOOD_TILL_DATE at the council's own expiry (`validUntil`: `validFor`, else `WAIT[h]`, else a day; keep `WAIT` in step
with trader.mjs). State: `state.orders` by trade id (orderId, limitPrice, lots, riskCash); counts toward `maxOpen` and the open risk.
The broker filling first → the position is adopted by label + comment (`viaLimit`, one open alert); the council filling first → the
limit is cancelled (`CANCEL_ORDER_REQ`, the only cancel the mirror may send, own orders only) and the usual market order follows the
same round; the council expiring / missing / dropping the trade → cancelled; a rejected cancel (filled meanwhile) → adopted next round.
A buy whose entry is above the current price (or a sell below) is left to the council's next candle and copied as a market order. Open
council trades are copied as market orders with relative distances measured from the council's latest price (snapshot.json `marks`),
so the demo stop/target equal the council's; a price already past the stop/target or more than `LIMITS.maxDriftR` (1R) into the trade
is skipped (council trades only: ICT trades carry futures levels, so they skip this late-copy check; docs/owner-decisions.md item 10). Minimum-lot orders risking over `LIMITS.maxMinLotRisk` (2%) wait for a bigger balance. Closed market, holidays and the
capacity caps are waits (symbol paused `LIMITS.pause`), broker rejections skips; notes live while the council trade is open or pending.
One demo account per book (8 Nov, owner): `bookOf` (ict / lit / replica / shadow / council), `accountsFor(env, cfg)` from council-data
config.json `mirrorAccounts` or env `CTRADER_ACCOUNTS` ("council:1,ict:2,shadow:3,lit:4"; wins), books without a number trade on
CTRADER_ACCOUNT_ID; the CLI runs one round per account (the token pair is shared and handed on), writes mirror.json for the base
account and mirror-<account>.json for the others, plus mirror-accounts.json (the map); alerts carry [book]. Shadows are mirrored unless config.json `mirrorShadow: false`; ICT signals that are not A-setups count as shadows
(`ictCandidates`) and go to the ICT book's account (docs/owner-decisions.md item 9). When the council moves an open trade's stop or target (break-even, trailing, a re-planned target) the demo position's protection follows
(`AMEND_POSITION_SLTP_REQ`, own positions only; council trades take the absolute levels, ICT trades move the broker stop by the
council's distance; `AMEND_TRIES` rejections then left alone; 8 Nov, owner approved). `council/ctrader-reset.json { at }` drops the copied-trade records once per `at` (owner closed everything by hand). **RULE (owner, 8 Nov):
a mirrored position never sits without a stop.** A market order's relative stop is measured from the fill, so a stop distance inside
the spread is dropped by the broker and the position stays unprotected; `ensureStop` sets the council's absolute stop (ICT: the
council's distance from the fill) by amend right at the fill and on every round for any held position without one, and CLOSES the
position at once when the broker refuses the stop (only no answer at all waits a round, with a `nostop` alert); step 3 skips a trade
whose stop distance is within 1.25× the broker spread (ctrader/symbols.json). Tests:
`tests/ctrader-mirror.test.mjs` (fake broker with resting orders, `fillOrder`, cancel / cancel-rejected paths).

## cTrader symbol specs (7 Nov 2026)
`council/ctrader-symbols.mjs` (each council round, before the mirror; read only through `api/ctrader-link.js`'s `READ_ONLY` session,
demo only) → council-data `ctrader/symbols.json`: for the broker symbol the mirror picks per market (`markets`, `missing`): lotSize /
units a lot, min / step / max volume (raw and lots), digits, pipPosition, base / quote asset names, tradingMode, schedule + holidays,
leverageId + tiers, commission / swap / distance fields, last bid / ask and `spread` (price; kept from the last open market when shut,
the Trader's cost model reads it), `quoteToDeposit` (broker conversion chain + its ticks), `valuePerPoint`, margin for 1 lot and the
leverage it implies, P/L per point seen on the demo's own deals (`observed`), and a sample ICT trade (0.20% of $50k, typical stop)
sized by `riskVolume`. The mirror sizes with it (`specFor` → `quoteRate`: quote = account currency 1, base = account currency
1/price, else the broker rate at most 3 days old; no file → the old USD-account rule). Admin view: "Broker specs" under the Council
mirror row. Tests: `tests/ctrader-symbols.test.mjs`, `tests/ctrader-mirror.test.mjs`. Real Fusion specs (first file, pinned in
`tests/fixtures/ctrader/symbols.json`): USD account 1:500; XAUUSD 100 oz a lot ($100 a $1 move), NAS100 / US500 / US30 / US2000 1
unit a lot ($1 a point, 1:100), forex 100,000; all min / step 0.01 lot, max 100. `impliedPrice` (margin × leverage ÷ units) checks
the lot size with the market shut.

## Mirror stop safety (9 Nov 2026, owner: "fix that, the most important part of this project")
Monday open: every market order logged "set the missing stop". Two changes in `council/ctrader-mirror.mjs`:
1. After a market fill whose fill event shows no stop, the mirror waits `slWaitMs` (1.5 s) and reads the position back
   (RECONCILE); only a stop that is really missing goes to `ensureStop` (amend to the council stop, or close at once if refused).
   A stop found records `brokerStop` / `stopCheckedAt` on the map entry.
2. `LIMITS.settle` (20 min): market orders on a symbol wait that long after its last "market closed" answer (`state.closedSeen`),
   so copies never go out in the widest-spread minutes after a reopen (where a stop inside the spread is dropped). Limit orders
   (absolute stops) are not held. Tests: `tests/ctrader-mirror.test.mjs` (stop read-back, settle).
Audit (9 Nov, owner: "keep finding bugs, this can't have errors"): the stop guard no longer skips a position whose council trade
left the list (uses the stop saved at the open, `m.stop`); `ensureStop` never sets a stop from a missing level (it read as 0) and
rejects one on the wrong side of the current mark (closes instead); step 2d closes any position with our label the mirror does
not manage that has no stop (one with a stop is reported once, `state.orphans`).
Bug hunt (9 Nov, 3): another account never opens a trade any account has copied, whatever the copy's status (`copiedIds`; before,
only open copies were excluded and 4 trades stopped at the broker on the base account were opened and lost again on the shadow
account, 8 Nov); a finished copy is kept past `keepDays` while the council trade is open; an ICT futures roll (`rolled`) is
absorbed into the copy's saved levels (`absorbRolls`) instead of moving the cash-CFD stop by the roll offset; a pending order the
council re-quotes cancels the resting limit (`requoted`) and a limit filled at old levels is amended to the council's; mirror files
are written atomically. The Trader writes with `writeAtomic` and stops (writes nothing) when config / state / trades / research /
coach.json exists but does not parse (it used to write trades.json out empty). Tests: `tests/ctrader-mirror.test.mjs` ("bug hunt"),
`tests/trader-state-guard.test.mjs`.

Limit read-back (10 Nov 2026): an AUD/USD buy limit was placed a minute after the price had fallen through its entry and its
stop; it filled at once, the broker dropped the stop (above the fill) and the position sat without one for three minutes until
the next round's guard closed it. Now every round that places a limit reads the account back before it ends (`limitsPlaced`,
after `slWaitMs`): a limit that already became a position is adopted in the same round; without a stop it gets the council's
stop by amend, or is closed at once when the stop is on the wrong side of the fill or the broker refuses it. A failed read-back
leaves the next round's guard in charge. Tests: `tests/ctrader-mirror.test.mjs` ("a limit that fills at once").

## Mirror: the replica book takes the replica's research trades (10 Nov 2026, owner: "the mirror is not taking the replica trades")
The Replica demo account stayed empty because the mirror read only trades.json and the ICT desk, while the replica's forward
paper trades (gold, forex and crypto; `k: 'replica'`) are recorded by the Trader in research.json; trades.json holds only the
live gold replica, which fires rarely. `council/ctrader-mirror.mjs` `replicaCandidates(research, own)` now adds them as
candidates for the `replica` book: same path as every other trade (a stop is required, `ensureStop`, the late-copy guard, the
limits, stop moves and closes follow the record). A record also in trades.json is taken from there (by id and by market +
side + time, never twice); one whose own filter failed (`pass: false`) counts as a shadow (config.json `mirrorShadow: false`
leaves it out). They are copied only while the replica book has a demo account different from the council's
(`replicaHasOwnAccount`), so they can never land on the council account. Demo only. Tests: `tests/ctrader-mirror.test.mjs`.
**Since 11 Nov 2026 (owner) no NEW copy is opened for the replica's forex and crypto research trades** (`config.mirrorReplica`,
`noCopy`; gold unchanged, positions already copied managed to their close): section "Supported book, financing in the costs,
replica mirror gold only".
Reconciliation (same day, owner: "check all the trades from the edges opened match everything on cTrader"):
`node council/ctrader-reconcile.mjs <council-data dir>` reads files only (no broker contact) and lists, for every open or
pending trade of every book, whether its demo account holds the copy and whether side, stop and target match; then every demo
position or order with no open council trade behind it, and any position without a stop. Levels are compared the way the
mirror copies them: a market copy keeps the council's distances from the fill (the broker's price sits a small basis from the
council's feed), an amended, limit or guard-set copy has the council's own levels, an ICT copy the desk's stop distance. Exit 1
on a mismatch. Tests: `tests/ctrader-reconcile.test.mjs`.

## Gold replica live again (20 Nov 2026, owner: "And mine replica shadow to live")
User rule `replica-live-again` (council/trader.mjs (the id `replica-live` was taken by an older rule), after `replica-mirror-gold-only`) removes `replica` from `config.ownerShadow`: the gold
replica's NEW trades are live paper trades again (alerted, main book, council demo account); its rule, stops, gates and
`config.replicaLive` are unchanged; trades opened as owner-shadow run to their exits. `replica-mirror-gold-only` stays (its forex and
crypto RESEARCH trades are still not copied). `council/decay.mjs` lists it live (`ownStream: true`, `liveAgain`), so its record stays
one stream (live, owner-shadow 11-20 Nov, live); `council/expect-base.json` `live: true`. Said to the owner: no out-of-sample edge
on record (replica-oos 2017-22 −0.05R, n 115; replica-sides FAIL). Undo: a user rule setting `ownerShadow.replica` again. Tests:
`tests/supported-book.test.mjs`, `tests/decay.test.mjs`, `tests/expect.test.mjs`, `tests/financing-rest.test.mjs`, `tests/replica-live.test.mjs`.

## One feed per market (12 Nov 2026, plumbing fix, owner approved)
council-data 9-12 Nov: the Trader's gold / forex candle feed flipped OANDA -> Kraken -> OANDA for a few minutes at a time (189
switch events in the trade notes: gold 43, AUD/USD 35, USD/CAD 35, EUR/USD 31, GBP/USD 25, USD/CHF 20; 112 on 12 Nov alone; gold's 21
Kraken episodes lasted 3 minutes in the median, 24 at most). The 8 Nov hysteresis (`feedDecision`) fell to Kraken on the 2nd
missed read and went back on the 1st good one, and every switch re-based every open position's stop / target / 2R mark by a
one-minute basis between two feeds (`requoteMarket`): 914 re-base notes on 107 trades, 435 of them loosening the stop, 38 shadow
orders cancelled and 19 re-quotes; the 12 Nov Gold daily engulf took 18 re-bases (stop ended 3893.955 against the rule's 3895.27,
$1.32 looser) and its demo copy 18 amends; the H4 trendline's stop ended 4053.235 against 4054.72 while its broker stop sat at
4055.22. 100 demo copies of re-based trades took 727 amends. No stored trade was rewritten for this (20 open shadow records still
carry their old `feedBasis`). Now (`council/feed.mjs`, `council/trader.mjs`, `council/ctrader-mirror.mjs`):
- **Hysteresis both ways**: `FEED_MISSES` 3 missed reads in a row before a market leaves OANDA (the rounds in between skip the
  market, as before), `FEED_BACK` 3 good reads in a row before it returns (`state.feedOk`); a timeframe that does not answer is
  asked once more (1.5 s) before the round counts a miss. First round and crypto unchanged.
- **A record is managed only by its own feed's candles**: the manage loop skips `tr.feed !== FEED` (one line at its top; the
  lifted-loop tests in `fills-live`, `supported-book` and `one-feed` run it); retire-legacy too.
- **Held, not re-based**: while a market is on its fallback, records priced on the primary are HELD (`feedHeld`, one note per
  episode, `snapshot.feedHeld`): never filled, stopped, re-quoted, cancelled or re-based by the fallback; `checked` stays, so on the
  return the gap is read from OANDA itself.
- **Adoption = ONE offset that never loosens a stop**: a record priced on the fallback is adopted when the primary returns, and a
  primary record held over `ADOPT_AFTER_S` (6 h) is adopted by the fallback. The basis is measured on the record's OWN feed's last
  minute (`state.feedLastBy[key][feed]`), targets / 2R mark move by it, the stop (and `midStop`) only when that tightens it
  (`shiftStop`); logged in `feedMoves` and the note; `feedAdj { stop, t1 }` sums what offsets did. Pending orders: re-derived (geg)
  or cancelled on adoption only, as before.
- **Mirror**: `feedOnlyMove(t, m, tick)` = the council's levels differ from the copy's only by `feedAdj` since the copy: the copy
  takes the new numbers, `m.brokerShift` records the gap, nothing is sent to the broker. A real move (break-even, trail) is sent as
  before and clears the shift; `ctrader-reconcile.mjs` reads `brokerShift`.
- **Visible**: `state.feedSwitch` → `snapshot.feedSwitches[market] = { n, since, last24h, last7d, lastAt }` (`countSwitch`,
  `switchSummary`); `snapshot.feedChanges` keeps the per-switch log, now with `held`.
- Not changed, said: a gold trend daily ratchet or a geg zone cancel can still read the fallback's daily candle during an episode
  (both sha256-pinned blocks; a ratchet only tightens); the open shadow records' past re-bases stay; why the proxy misses reads
  (rate limit, a slow timeframe) was not traced, only absorbed. Tests: `tests/one-feed.test.mjs` (6), `tests/feed-hysteresis.test.mjs`,
  `tests/feed-requote.test.mjs`, `tests/ctrader-mirror.test.mjs` ("one feed").

## Shadow cut: the engine setups' shadow signals are no longer recorded (12 Nov 2026, owner: "filter the best shadows", "yes apply the cut when it's done")
`research/edge/shadow-best/` (PREREGISTRATION.md pushed first; `run.mjs` imports shadow-scalp-filters' replay unchanged) tested
every (setup, market) stream of scalp, intraday, rscalp and rintra (32 cells: six M1 markets x four setups, four coins x
intraday / rintra) on 2020-26 net of `tradeCost`: keep a stream only when net R a trade > 0 in 2020-23 AND 2024-26, OOS t >= 2
on calendar-month sums after Holm, OOS n >= 100; placebo of 40 random partitions. **FAIL, 0 of 32 kept** (31 of 32 negative
out of sample; the best, gold rintra +0.014R, t 0.14, lost in sample; placebo 0 keeps). The 11-day forward "best" streams
(XRP / USD/CHF / BTC scalps) are luck among 55.
- User rule `shadow-best` → `config.shadowCut = { setups, keep: [], since, study }`; `council/shadow-cut.mjs` `dropShadow`:
  a NEW signal of those four setups that would be a shadow is not recorded (one line right before `recordOnce`; the
  management loop never reads it). Live trades are never dropped; open and pending shadows run to their exits with their
  stops. swing, position, rswing, m30m1 and the systems are untouched. `snapshot.shadowCut.dropped` counts the dropped ones.
- Effects: the shadow book, the Shadows demo account and the week pane's shadow totals shrink; the 30-day replay
  (`council/backtest.mjs`) and the Coach's backtest evidence still cover the setups. Off-switch: a user rule setting
  `c.shadowCut = null`; a stream comes back only through a new pre-registered study. Tests: `tests/shadow-cut.test.mjs`,
  `tests/shadow-best.test.mjs`.

## Trade review: the after-the-fact edge check and its optional language-model reviewer (17 Nov 2026, owner: "Check as well the edges and add an AI to check the actual trades and help the edge bots to trade better")
Proposals only (absolute rule 3): nothing here changes `config.json`, a rule, a size, a stop or a filter, and no council member
reads its output. ICT is Fred's separate edge: no `ict/` file is read and an `ict…` record or the ICT demo account is never counted.
- **`council/trade-review.mjs`** (pure + `main(dir)`; council.yml every 6th round, `timeout 60`, never fails the loop) reads
  trades.json, research.json, coach.json (decay / expect), config.json, the demo mirrors through `ctrader/mirror-accounts.json`
  (books with `ict` skipped) and `reviews/analyst.json` + `reviews/losses.json`; writes council-data `research/trade-review.json`
  (`hash` = content without its time; written when it changes, re-stamped at least every `REFRESH_S` 6 h; `datahealth.mjs` warns
  at 12 h, bad at 48 h). One **stream** per system and book: `live` (not a shadow; the NQ open run's `nyflip` research rows as
  `alertable` counts them), `shadow`, `research` (research.json's other forward paper streams: the replica's research trades,
  NQ variants by session). Closed = win / loss / be with a finite R, never `void`, `replay` or a duplicate. Engine setups are
  named apart (`SETUP_NAME`: three of them are "Retrace" on the records). Per stream, last 7 / 30 days and the whole record on
  file: n, win rate, R before costs (`R`) and after (`merNet`, the digest's), t, cost per trade and share of gross wins (research
  rows carry no cost: "no cost on record", never a made-up cost); where the R goes: exits by type (`exitType`: target / stop /
  trail / breakeven / time), stops within `FAST_S` 30 min of the fill, trades that reached +1R and closed at a loss, MFE given
  back, the paired counterfactual "close at +1R once reached" (`lock1R`, from the recorded MFE: approximate, said so), losses
  whose target came after the stop (post-mortem `pm.after.hitT1`); demo slippage (`slipR`, positive = worse); session (the
  council's UTC clock), 4-hour block, side and market splits, each against the rest by Welch t with a Student-t p.
- **Flags** (`flagsOf`), every one with n and t: `losing` / `positive` (n >= 10, |t| >= 2 on R after costs), `costs` (gross > 0,
  net < 0, cost >= 0.1R a trade), `weak-*` / `strong-*` splits (both sides >= 10 trades, |t| >= 2), `exit-lock1R` / `exit-runs`.
  Splits carry `p` and `holm` (Holm over every split test of the file, `thresholds.splitTests`). **Proposals** (`proposalOf`):
  skip session / hours / market, one side only, change exit, cut costs, move to shadow / keep off live; each with evidence (n,
  mean, t, p, Holm, `inSample: true` and the warning) and `test` = the pre-registered study that would confirm it (`TEST_BASE`:
  2020 → now, in sample 2020-2023 vs out of sample 2024 → now, net of the council cost model, OOS t >= 2 on month sums after
  Holm, PREREGISTRATION.md first). `strong` = n >= 30, |t| >= 2 and (a split) Holm passed. One subset under two names (Asia =
  00-04 UTC) is proposed once. Nothing is proposed for a live engine setup no longer in `config.focusSetups` (`retired`) or a
  shadow the owner's shadow cut stopped recording (`stopped`): reported, not proposed.
- **Language-model reviewer** (`api/_trade-review.js` pure, `api/trade-review.js` endpoint; the Academy's adapter
  `api/_academy-llm.js`, own budgets `TRADE_REVIEW_LLM_DAILY_USD` 0.50 / `_MONTHLY_USD` 5 / `_HARD_USD` 25 / `_MAX_CALLS_DAY` 2,
  `TRADE_REVIEW=off` or `TRADE_REVIEW_LLM_STOP=1` stops it, no key = off and the page shows the rule-based review alone). Cron
  `GET /api/trade-review?job=review` (Bearer `CRON_SECRET`): reads the file through `api/data.js` `readFile`, asks once per new
  `hash` and at most every `MIN_GAP_S` 12 h; store `trade-review/` (`latest.json`, `state.json`, the adapter's `cost.json` /
  `llm-cache.json`). The answer is checked in code (`parseAnswer`): unknown streams dropped, a proposal must name one of ITS
  stream's own flag ids or it is dropped (`dropped` counted); its evidence and test are copied from the file, never the model's
  numbers. A billed answer that fails the checks is stored as refused (never paid twice); a budget skip is retried. `GET` for
  the owner or a reviewer: `{ enabled, reason, cost, ai }`. Cloudflare: handler `'trade-review'` in `HANDLERS`, run after the
  10-minute cron through `CHAINED` (no new trigger; `wrangler.jsonc` unchanged; vercel.json has no crons since 17 Nov 2026).
  Output cap (17 Nov 2026): 3000 -> `TRADE_REVIEW_LLM_MAX_TOKENS` (default 8000, `cap: 'feature'`); a cut answer is stored as
  refused, naming the variable.
  No connector queue (optional, not built).
- **Page**: card `#ms-tr` (class `adm`) in Council → Review after `#ms-ea`; `<style id="ms-tr-css">` on the graphite tokens of
  `docs/design/aureum-theme.md` with the page's tokens as fallbacks (`--au-ink, var(--ink)`); `<script id="ms-tr-js">` reads the
  file through `msData` and `/api/trade-review` (owner / reviewer; viewers and guests read nothing), `window.MS_TR` pure pieces.
  Live / Shadow / Research / All filter (localStorage `msTrBook`), a stream row opens its review, numbers, exits, splits, flags;
  then the proposals with evidence and test; then the language-model review. The week pane's "Decisions waiting" lists the
  file's **strong** proposals only (at most three, `k: 'review'`, `loadExtra` reads the file); the simple phone view folds the
  card like the other review cards (`.tr-sum` is its summary line).
- **First reading (council-data of 17 Nov 2026 07:14 UTC)**: 30 streams, 18 flags, 2 proposals. The live book's main systems
  have too few closed trades to judge (Gold daily engulf 2, −2.06R after costs; H4 trendline 1; live replica 2, +0.95R; NQ open
  run 1); the four legacy engine setups' live record of 1-4 Nov is −24.2R after costs on 31 trades (retired, nothing proposed).
  Shadow book (stopped by the 12 Nov cut except Position / Swing / M30): +182.2R before costs, −6.3R after on 970 trades; the
  scalps +114.2R gross, +7.9R after (costs 106.3R, 24 % of gross wins; 121 of 326 losses stopped within 30 min); Retrace scalp
  −92.4R after costs (t −3.41); Intraday +48.3R (n 96, t 2.86, whose 2020-26 study `shadow-best` failed: a forward 15 days, not
  an edge). Replica research trades: −85.7R before costs on 977 (t −1.91), buys −0.40R vs sells +0.25R a trade (t −7.21, Holm
  passed: in sample over two weeks of one market regime), demo copies 0.065R a trade worse than paper (n 152, t 3.10).
- Tests: `tests/trade-review.test.mjs` (9), `tests/trade-review-ai.test.mjs` (7); fixture `tests/fixtures/trade-review/`
  (a made-up desk, `make.mjs` builds it).
- **Proposal ledger (17 Nov 2026, owner: "improve the brain")**: council-data `research/trade-review-ledger.json`, APPEND-ONLY
  (`ledgerOf`): each proposal is recorded once (`ledgerId` = stream key + `#` + flag id) with its evidence of that day
  (`recordedAt`); an entry is never edited or removed, and the file is written only when a new one is added. Every run
  re-measures each entry (`forwardCheck`) ONLY on its stream's trades closed strictly after `recordedAt` (never the trades
  that suggested it): the subset against the rest by Welch t (a session / hours / side / market flag), t against zero
  (losing, costs), the paired +1R counterfactual (exit flags). Status (`FWD`): `too few` (under 20 new trades, or under 10 in
  the rest), `held` (the recorded sign and |t| >= 2), `faded` (the sign turned, or |t| < 1), `unclear`. The review file
  carries `ledger { n, counts, items }` and each proposal `forward`; a **faded proposal is not strong** (`fadedForward`), so
  the week pane's "Decisions waiting" drops it with no page change. A ledger file that does not parse is never overwritten
  (`ledger.error`, nothing new recorded). "Held" is a second small sample, never an edge. `datahealth.mjs` lists the file
  (no staleness: written only on a new proposal).
- **Pre-registration drafts**: each strong proposal carries `prereg`, the text of a PREREGISTRATION.md (`preregOf`: why, H1 /
  H0 and the variant, data 2020 → now, IS 2020-23 / OOS 2024 →, the council cost model, month-sum t of the paired difference
  (or of the rule against zero for losing / keep-off-live), Holm, the pass bar), dated the day the proposal was recorded so
  the hash does not move daily. No study folder is made; the owner approves and commits it alone.
- **Already tested** (`STUDIED`, `studiedOf`): a proposal whose question a committed study already answered (key: system id |
  action; `replica|one side only` -> `replica-sides` FAIL, `replica|keep off live` -> `replica-oos` FAIL) carries `studied`
  (verdict, one line, Edge lab link), is never strong and gets no draft; the card shows "already tested". Add a row only for a
  study with a result in `research/edge/` (a test checks the folder exists).
- **The language-model reviewer** gets each stream's `forwardChecks` and `parseAnswer` drops a proposal on a faded flag.
  **The edge analyst** (`api/_edge-analyst.js` `forwardRecord`, passed by `api/edge-analyst.js` as `buildRequest`'s 4th
  argument) adds `systemForwardRecord`: the same system's trades (not shadow, add, replay, void, nor the trade itself; the NQ
  open run's `nyflip` session only) closed STRICTLY before the entry: n, win rate, mean R after costs (`Rnet`, else before,
  said in `basis`), the last 10 results; under 10 closed it says "Too few" and gives no win rate or mean. No id, time or price
  of another trade is sent. Card `#ms-tr`: the ledger counts in the summary, a forward chip and line per proposal, the draft
  in a fold (inside `#ms-tr-js`). Tests: `tests/trade-review-ledger.test.mjs` (7), `tests/brain-forward.test.mjs` (3).
- **First reading with the ledger** (council-data of 17 Nov 2026 12:00 UTC): 30 streams, 19 flags, 3 proposals, all on the
  replica's research trades, all recorded and "too few" forward (0 trades since): take only sells (buys n 525, −0.41R, t −7.58,
  Holm, strong; already answered by `replica-sides` FAIL), keep off live (n 1,009, −0.09R, t −2.00, strong), skip 04-08 UTC
  (n 214, t −2.57, not Holm).

## Trade review audit: Holm over every test, by-day t, the regime note (20 Nov 2026, owner: "make the brain more useful and more correct")
`council/trade-review.mjs`, the Analyst's `postMortem` / `analystReviews`, and the validation side of `api/_trade-review.js`,
audited against council-data of 20 Nov 15:07 UTC. Proposals only, as before (absolute rule 3): no rule, size, stop, filter,
config or page changed; every new field of `research/trade-review.json` is optional and the old ones keep their meaning.
Tests (each failed on the code before): `tests/trade-review-audit.test.mjs` (11), three in `tests/analyst-postmortem.test.mjs`,
one in `tests/trade-review-ai.test.mjs`; `tests/trade-review-ledger.test.mjs` rows now span days.
**Defects fixed** (before → after on that day's data):
- **Holm ran over the flagged comparisons only** (15 of the 107 made), so it corrected for the tests that had already passed
  |t| >= 2: 9 flags "survived", 3 do (shadow scalp on SOL, the replica's buys / sells). Now over every comparison (`splitTestKey`;
  buys against sells is ONE test, so 100 tests), on the unrounded p (`pRaw`, non-enumerable). The one strong proposal of the day
  ("Skip entries 04-08 UTC" on the replica's research trades, p 0.002) is no longer strong: strong 1 → 0.
- **The "+1R close" counterfactual was flattered.** The Trader updates `mfe` only on candles where the trade did not exit, so a
  win that ran to its target inside one candle keeps an MFE under its own R and was left unchanged by the counterfactual (25 of
  1,032 trades with an MFE). `reached1R` = max(MFE, R) >= 1, `lockDiff`: shadow scalp −0.092R (t −1.13) → −0.119R (t −1.45),
  shadow intraday −0.354R (t −3.11) → −0.397R (t −3.47); "reached +1R" 260 → 272 scalps. (A LOSS with MFE >= 1 was honest: it
  reached +1R on an earlier candle.)
- **Counted twice**: the two live gold replica trades of 4 Nov are in trades.json and research.json; a research record whose id
  is in trades.json is read from trades.json (as the mirror does). Replica research 1,367 → 1,365 trades, −111.20R → −112.20R.
- **Wrong name**: a ten-market stream was named after its last record ("USD/CHF replica"); a multi-market stream drops the
  market label ("Replica"). `systems[].markets`.
- **Proposed away a profitable half**: "Take only sells in Position (shadow)" while its buys made +0.17R a trade (n 13). A
  `weak-*` subset is proposed only when its own mean is negative (the flag stays). Proposals 5 → 4.
- **A t on two trades** ("Gold daily engulf (live): t −34.33", n 2): under `STREAM_N` 10 the head says "too few to judge".
- **Stale after the owner's decisions**: `STUDIED['replica|keep off live']` said the replica "has been a paper shadow"; it is
  live again since 20 Nov. `OWNER_DECISIONS` (keyed by the Trader's user rule id; a test checks the id exists) + `decisionFor`:
  a proposal on a stream the owner has just decided, with fewer than 10 trades closed since, carries `decided` and is not
  strong. A LIVE record of a system now in `config.ownerShadow` is history (`shadowed`, in the head): nothing is proposed.
  `totals.liveNow` leaves retired and shadowed live records out (`live`: 39 trades, −26.97R; `liveNow`: 4, −1.11R).
- **"After costs" said of rows with no cost** (the forward check's `basis` on research rows): now "before costs (no cost on record)".
- **Language model**: it could propose for a stream the desk itself proposes nothing for (retired, stopped, shadowed);
  `parseAnswer` discards those (`closedWhy`), the request carries `closed`, `tByDay` and `regimeNote`.
- **Analyst post-mortems** (latent: 0 of the 28 on file change, all are unmoved stops at −1R): a loss closed by its TIME limit
  was written up as "stopped" and could be tagged hunt / noise / news (no stop was hit: no stop is judged, `evidence.exit
  'time'`); "how far past the stop" assumed the stop sat 1R away, wrong for a trailed or break-even stop (`stopAtR` from `r0`);
  a `void` loss gets no post-mortem. `PM_VERSION` unchanged, so no stored review is re-stamped.
**Improvement 1, the by-day t.** Trades of one UTC day share that day's move (twins on correlated pairs, overlapping holds), so
a per-trade t counts dependent trades as independent. `clusterT` / `clusterDiff` (cluster-robust, CR1) by fill day and by close
day, the weaker of the two reported (`rowsT` / `rowsDiff`); null under `DAY_N` 5 days ("too few days to judge"). On `stats().net.byDay`,
every `vsRest.byDay`, `lock1R.byDay`, each flag (`byDay`, `robust`, and in its text), proposal evidence. **Strong needs both**,
and the ledger's "held" too (`FWD.DAYS`). Shadow Position +0.98R a trade: t 2.87 per trade, 1.63 over 8 days; shadow Intraday
2.86 → 2.09 (14 days); Retrace scalp −3.41 → −2.14 (13); the legacy live Scalp's t −8.25 rests on 3 days (no by-day t). Ledger:
1 held, 2 faded, 1 unclear, 2 too few → 0 held, 2 faded, 2 unclear, 2 too few. Not a full answer to multi-day overlap: a floor.
**Improvement 2, the regime note** (`regimeOf`, `regimeForSide`). Per market the move = last fill price against the first; a
buy in a market that rose traded WITH the move. On that day's data the better side was the side of the market's own move in 10
of 10 markets for the replica's research trades and for the shadow scalps, 6 of 7 for the retrace scalps; replica with the
move +0.34R (n 638) against −0.45R (n 727), t 10.60, against the side split's t −8.27: what `replica-sides` found. A side flag
that this explains carries `regime` (in the proposal's `why`, so the page shows it unchanged), is not strong, and a forward
check that "holds" in the same move says "the regime again, not evidence for the rule". The direction is known only
afterwards: a reading, never a rule.
**Sound, left as it was**: the closed set (42 duplicates, 98 missed, 25 void research rows, replay rows and open trades never
counted; no ICT file or ICT demo account read; the drain account's copies still read for slippage); R after costs on every
closed trades.json record (1,054 of 1,054 carry a cost); the ledger's forward check reads only rows closed strictly after
`recordedAt`; retired / stopped follow `focusSetups` (now empty) and `shadowCut`. Not done: the demo slippage t is still per
trade; hour and session splits get no regime reading; the page does not show `byDay` or `regime` as fields yet (they are in the
flag and proposal texts it already prints).

## Gold daily engulf reads trading days (12 Nov 2026, owner approved fidelity fix, docs/owner-decisions.md item 52)
On 10 Nov 2026 the engulf (`geg`) took its zone from OANDA's Sunday 8 Nov daily candle, the ~2-hour stub between the 22:00 UTC
reopen and midnight (volume 18k against 400k+ on a weekday, range $19): stop about $21 away, stopped the same day
(`xau-geg-1794096000`). How the tested rules built their days: `research/edge/gold-systems` (2018-26 HistData) UTC weekdays with
Sunday folded into Monday; the robustness rebuild behind `council/decay-base.json` 17:00 New York days (no stub);
`research/edge/gold-systems-oos` (2006-26 OANDA, behind `expect-base.json`, supported-book, path-to-live) raw UTC days WITH the
stub, as live. The pre-registered `research/edge/gold-weekend` compared the two on 2006-26: engulf ADOPT the trading-day rule (not
worse, gain within noise), trend legs KEEP the raw days (the fold widens their ATR stop and is worse). So:
- `council/fills.mjs` `foldWeekend(bars)` (Saturday / Sunday candles into the next weekday: its time and close, the first weekend
  open, high / low over all; a trailing weekend candle belongs to the forming Monday and is left out; equal to the study's
  `replay-intended.mjs` fold, tested) and `gegFresh(dayTime, now)` (24 h from the reopen after the day: Mon-Thu the day end,
  Friday the Sunday 17:00 New York reopen; never while `spotClosed`). The engulf block reads
  `foldWeekend(src['1d'].bars.filter((b) => b.time + 86400 <= now))` and `gegFresh(last.time, now)`; `council/feed.mjs`
  `rederiveGeg` folds too (a Sunday-dated base is cancelled on a feed switch). Entry, stop, target, trail, hold, cap and zone
  cancel unchanged. On the real candles the 10 Nov signal becomes a Friday 6 Nov zone (4029.83-4107.09, stop 4029.53).
- **Gold trend / Gold trend fast are NOT changed** (still `slice(0, -1)` raw days; a test pins it). Other daily readers in the
  Trader (Mosha BO weekly, the trendline's MSNR direction, the momentum pullback's SMA) were not touched.
- `tests/supported-book.test.mjs` pins the engulf block with these two lines put back as well (the sha256 of the 11 Nov block).
  Holidays: `spotClosed` covers the weekend only, so after a weekday closure the window counts from the day end (the study's
  replay from the first quote): a handful of days a year. The forward bands (item 43) and "What to expect" stay on the raw-day
  engulf (within noise of each other). Test: `tests/geg-trading-days.test.mjs` (runs the Trader's own block on the real OANDA
  daily candles of that week, `tests/fixtures/xau-d1-oanda-2026-11.json`, the old block against the new).

## No marks at the broker (4 Dec 2026)
Owner: "i dont want no labels on the trades placed on ctrader, no footprints nothing"; chose every account, demo too.
- **No order the site's code sends to cTrader carries a label, a comment or a client order id**: the mirror (`council/ctrader-mirror.mjs`),
  the Obsidian bot (`council/live-obsidian.mjs`, every account), the demo jobs and the one-off test tools. Tests pin it.
- **How a trade is known without a mark**: by the id the broker answered with. A market order's position id; a limit's order id,
  linked to its position through the account's deal list (`dealLinks`); an order whose answer was lost: the ONE unknown, unmarked
  position of the same symbol, side and volume opened from 5 s before to 90 s after the send (`lostMatch`, `MARK`). None, or two that
  could be it: nothing is adopted, nothing is guessed, and the position keeps the broker stop it was sent with (rule 1).
- **The mirror** keeps a lost answer in `state.lost` for a day. A round whose state was lost entirely: before a market order the ONE
  unmarked position of that symbol, side and volume opened since the trade's fill is taken as the trade's (never opened twice); two
  or more: no order, skipped after `LIMITS.retries` rounds. The step-2d rule (close a stopless position of ours) now reads only the
  OLD label: an unmarked position cannot be told from a hand trade and is never touched.
- **The Obsidian bot** saves the record as `sending` (symbol, side, volume, send time) before the order goes, so a pass that ends
  before the answer finds its position next pass. "Sent before" reads the broker's order list: an unmarked market order of that
  market, side and size that no record owns skips the record (a hand order of the same size in that half hour costs one trade).
  The connection check's test order / test trade are found by their order / position id.
- **Old positions**: those opened before the change still carry `council`, `lv-obs`, `dom`, … and are still recognised by them
  (`oldMark`), so nothing open was orphaned. The labels are only read, never sent.
- **What the broker still sees** (not a mark of ours, and nothing the code can remove): the application the orders come through
  (the Open API app's client id, which the broker logs with each order), the account, and the trades themselves.

## Health check: no weekend pages, no alerts for retired accounts (6 Dec 2026)
health.json read "bad" on a Saturday morning and paged at 23:56 UTC on Friday for three things that were not faults:
- `ctrader/account.json` / `accounts.json` are saved only on a change, so they stand still from the Friday close; they are now aged in
  open-market minutes (`clock: 'cme'`, as the ICT files already were).
- `ctrader/mirror-155.json` (an account the token never found, 24 Nov) and `mirror-10152148.json` (drained; its round stopped on 3 Dec)
  read as stale for ever. `mirrorInUse` in `council/datahealth.mjs` checks a mirror file only while its account is in
  `council/ctrader-accounts.json` (a book's account or a drained one).
- 10152148 held no open copy, so it left `drain` as the 3 Dec note in that file says. 10152145 still manages one copy and stays.
Test: `tests/datahealth-mirror-use.test.mjs`; the drain pins in `tests/ctrader-mirror.test.mjs` and `tests/mirror-drain.test.mjs` follow.
- **Mirror log, weekend refusals folded**: the broker's demo server answers `CANT_ROUTE_REQUEST` on a Saturday and the mirror runs every
  minute, so about 60 identical error lines a weekend pushed the week's opens and closes out of each account's 300-line log (10152144's
  log reached back only to 2 Dec). `foldLog` in `council/ctrader-mirror.mjs` folds the same error line again, with nothing between,
  into the one before it (`n`, `lastAt`); trade lines and anything else are kept as they were. The Desk's mirror row reads `n`
  (`×n since`). Test `tests/mirror-log-fold.test.mjs`.
- **Two standing warnings that were not faults** (same day): (1) Hard-to-find data `auctionResults` read "failed: nothing parsed" when no
  note or bond auction fell in the last ten days (25 Nov to the 3 / 10 / 30-year week); `recentAuctions` in `council/hard-sources.mjs`
  now keeps the last auction day's results, ten days back from it, and a read that finds no auction at all still fails. (2) The Coach
  daily review and the weekly Analyst brief stopped when their scheduled sessions were switched off (19 Nov); a gap past ten business
  days (review) or fifteen days (brief) is a note, a shorter one still warns. Tests in `tests/hard-sources.test.mjs` and
  `tests/datahealth.test.mjs`.
- **Owner close list** (owner: "close the usdcad demo copy"): `council/ctrader-close.json` names demo copies to close
  (`{ account, positionId, trade, why }`). The mirror closes each at the next round of its account whatever its council trade is doing
  (`ownerCloses` / `ownerCloseFor` in `council/ctrader-mirror.mjs`); the record reads "closed by owner". `trade` is added to every
  account's exclude list, so the copy is never opened again, including after its draining account retires. A failed close is tried
  each round and logged and alerted once per distinct answer (a shut market answers every minute). First entry: the 0.01-lot USD/CAD
  shadow copy on 10152145 (position 47373486, open since 8 Nov, stop 1.449, target 1.292), the last copy holding that account in
  `drain`. Test `tests/mirror-owner-close.test.mjs`.
- **Two more false warnings** (6 Dec 2026, a Sunday): (1) "next week's calendar failed (HTTP 404): the 1-5 day playbook misses
  Monday's releases" no longer fires on a Sunday: the calendar's week starts on Sunday, so by then the "this week" file already
  holds Monday to Friday (checked: 22-23 events a day for 7-11 Dec) and "next week" is the week after, not published yet; Thursday
  afternoon to Saturday it still warns. (2) "shadow trade with impossible levels" judged a position's stop against its raw entry; a
  position carried across a feed change keeps its filled entry while its stop and target sit in the new feed's prices, so the check
  now reads the entry as the Trader's R does (`entry + feedBasis`). `audusd-position-1793601653` (shadow, open since 7 Nov) was
  2.9 pips "looser" against the raw entry and is 5.1 pips TIGHTER than its opening risk in its own feed: no rule-1 fault. A stop
  further than the opening risk in its own feed still warns (shadow) or pages (live). Tests in `tests/datahealth.test.mjs`.

### A quiet demo account is not a dead feed (22 Dec 2026)
`ctrader-account.mjs` rewrote its files only on a change, so a quiet night left them hours old and the health check reported the
feed stale. It now also rewrites them every 30 minutes (`HEARTBEAT_MS`, under the check's 45).

## cTrader's keys come from Secrets only (22 Dec 2026)
The six workflows that use cTrader read the app id, app secret, access and refresh token from repository Secrets, with no fallback to a
Variable (`tests/workflow-secrets.test.mjs` keeps it so for every workflow). Without them the cTrader jobs say "not configured" and do nothing:
no new copy, no trailing; stops and targets already at the broker stay.

## The event calendar holds 2027, and says when it runs low (23 Dec 2026)
- **What was wrong**: `council/events.mjs` ended on 31 Dec 2026. From January the week ahead, the veteran's next release, the strategist's event days, the ICT desk's jobs-report skip and the
  news pause of the live Obsidian accounts would have had no CPI, jobs, PCE or Fed date from it. The ICT desk would have traded through the 8 January jobs report: past the last listed
  report it trusts the list for 40 days.
- **Now**: 2027 is in, from the BLS, BEA, Fed, ECB and BoJ schedules as published. The Fed's revision of 12 Nov 2026: no December meeting (it is 16-17 Nov); 26-27 Oct is a strategy
  meeting with no decision, so it is not listed. ISM and claims follow their rules. **The list is extended by hand each year**: `calendarLow` puts a warning on the Data chip 45 days
  before the last Fed, CPI or jobs date.
- **Fed odds of a past meeting are dropped** (`council/hard-data.mjs`): with no next meeting on the list, the 9 Dec odds were kept as the last good copy for two weeks.
- No rule changed. `research/edge/gold-pre-nfp-replicate` keeps the calendar it was run on. Tests: `tests/events.test.mjs`, `tests/hard-data.test.mjs`.

## Deal lists read whole: busy weeks, long trades (23 Dec 2026)
- `readAccount` in `api/ctrader-link.js` (Journal, Live page, a member's trading card) asked for 500 deals a week and left out the rest. A week that is cut is now read again in halves (`DEAL_SPLITS` = 16 more requests at most, 210 ms apart), up to 3,000 deals in all. What is still cut sets `historyComplete: false`; the member's card now says "(not all)" beside its closed total.
- The live bot's reader of its own results (`bookNets`) asked for seven days and a minute once a trade had been open over a week, and `dealLinks` asked for its whole span at once. Everything else here keeps to one week a request (cTrader's documentation gives no figure for deals). Both now do. A result that cannot be read counts as a full loss in the bot's loss budget, so a refused read would have stopped it early, never late. No order, stop or rule changed.

## Daily digest: the time since the last one, the US release first, prices that are missing (24 Dec 2026)
- The daily digest counted trades closed in the last 24 hours, but it goes out at the first round after 21:15 UTC: earlier than the day before it counted
  some trades twice, later it never told some. It now covers the time since the last digest when that is 12 to 36 hours back, else 24 hours (`sinceLast`).
- Tomorrow's headline event was the first by the clock, so a UK release in the morning hid a US CPI. Order now: a US release, a US speech, the others.
- "Floating" names the open positions that have no price, and shows a dash, not 0.00R, when none has one.
