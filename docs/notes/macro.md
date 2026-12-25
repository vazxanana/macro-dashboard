# Macro desk, the strategist, the veteran, daily reports, week ahead

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Daily reports at 06:30 London (19 Nov 2026, owner: "daily reports every 6:30 am … (those who got macro activated), 2 reports: the world economy … and the markets")
`council/daily-report.mjs` (council.yml, every round, `timeout 30`; builds once a London day from 06:00, `--force` rebuilds) reads
the files the council already wrote (macro/forecast.json: regime, assets, central-bank `news`, Gold Macro Score; macro/cache.json
`cal` = the week's economic calendar; macro/veteran.json: summary, levels, week calls, research items; macro/cot.json; snapshot.json
prices) and writes council-data `macro/daily-report.json` (`reports[]`, last 14 London days: `day`, `publishAt` = 06:30 London in
UTC, `world` and `markets` = `{ title, lead, sections: [{ h, lines }] }`, `note`). Deterministic text, fetches nothing, no language
model, no system, trade or rule names, no third-party licensed data (London Strategic Edge's licence forbids showing it to members).
**Delivery** (`api/daily.js`, `?job=daily` in the Worker's `CHAINED` 10-minute chain, Bearer CRON_SECRET), only inside the publish
window (06:30 London to 3 h later, so a late build never wakes everyone), once each per day: (1) the **AI summary** (owner: "use AI
to do the daily brief"): the shared language-model adapter (`api/_academy-llm.js`; model `DAILY_LLM_MODEL` else `ACADEMY_LLM_MODEL` else `CHRONOS_LLM_MODEL`; key `DAILY_LLM_KEY`, `ACADEMY_LLM_KEY`, else (owner, 20 Nov 2026: "re use from other variable") `ANTHROPIC_API_KEY` / `CLAUDE_API_KEY`, which bring the provider's messages address and format when none is set;
own budgets `DAILY_LLM_DAILY_USD` 0.5 / `_MONTHLY_USD` 5 / `_HARD_USD` 25 / `_MAX_CALLS_DAY` 2; `DAILY_AI=off` stops it (since 25 Dec 2026 the free lane writes it by default, `docs/hosted-ai-policy.md`); off without
`ACADEMY_LLM_KEY`) writes two short paragraphs from the report's facts only; `api/_daily.js` `parseBrief` refuses any figure not in
the report (small whole numbers apart), advice, stops and claims of certainty; stored `daily/brief-<day>.json` (a refused billed
answer too, never paid twice); (2) the **bell notice** (`notify.js` `dailyNotice`: `id daily-<day>`, `perm: 'macro'`, `link`);
notify GET shows a `perm` notice only to the owner and accounts whose `perms.macro` is not false (`allowed`); the bell and the
slide-in card draw the body's lines and an "Open the reports" link (same-site paths only); (3) the **email** (owner: "add the 6:30
email too") to the owner (`OWNER_EMAIL`, else `GMAIL_USER`) and every stored member with an email and macro on (`recipients`, at
most 60), through the sign-up senders (`signup.js` `mailer`); `daily/state.json` marks the day BEFORE sending (never twice);
`DAILY_EMAIL=off` stops it; addresses are never logged or returned. `?brief=1` (a member with macro) = the day's summary for the
page; `?test=email[&to=]` (the owner's session, 5 in 10 min) sends the latest report now, marked "Test". **Page**: Macro desk
section `#s-daily` first (TOC "Daily reports"), the AI summary box `#dr-ai` above each report, tabs World economy / Markets
(localStorage `mdDaily`, a display preference), a day picker; a report shows only from its publish time. Build rule: the first
file is built at once; a report built before 06:00 London is built again from 06:00. `datahealth.mjs` warns after 27 h. **The email as a morning note** (20 Nov 2026, owner: "more professional … highlights and bullet points … just Summary, not AI
summary … like a person writes it"): subject "Morning note · <day>"; "Summary" (never "AI") = the model's `headline` and 3-5
`points` (optional fields, each checked by `parseBrief` like the paragraphs; an older stored summary shows its two paragraphs);
`SYSTEM` asks for the desk analyst's own voice ("we", short sentences, never naming a model or a report) and `parseBrief` refuses
text that talks of itself; "At a glance" tiles (`glance`: price, normal day, today's odds against the usual rate, from "Where
markets stand", + the VIX); "On the calendar today" (`agenda`, from the world report's "Today" section); then both reports with
at most `LINES` 4 bullets a section ("n more on the Macro desk"); signed "The Aureum Desk". The Macro desk's box reads "Summary" and shows the same headline and bullet points as the email (`#dr-ai-h`, `#dr-ai-l`, as text), then the open tab's paragraph.
**Plain words** (20 Nov 2026, owner: "normal people should be able to understand"): `SYSTEM` asks for everyday words a non-trader understands (a term named is explained in a few words); the tiles say "Moves about x% a day", "n% chance up today", "normally n%", the VIX is "Fear gauge (VIX)"; sections "Prices this morning", "Coming out today"; a "What the words mean" box (`glossary`, `WORDS`) explains each market term the email uses. `?test=email&fresh=1` (owner) writes the day's summary again first (one call; a refused rewrite keeps the good one). `?send=all&day=<day>[&fresh=1]` (owner, 20 Nov 2026: "send to the registered email users") sends the latest report to the 06:30 list now, unmarked, once a day (`state.resent`, marked first), refused when `Sec-Fetch-Site` says another site; counts only. **Email with the hard-data lines** (20 Nov 2026): `agenda` keeps the report's "High · 13:30 · …" rows (they were left out, so the day's main release was missing) and marks them "key release" (over 8 rows the high-impact ones stay); the Today lines that are not calendar rows (the nowcast before the print, Fed events, Treasury auctions, "no release today") show under the calendar as "Also today" (`todayNotes`, 6 at most); `WORDS` explains nowcast, PCE, GDPNow, prediction markets, Beige Book, Treasury auction, and "25bps" brings the basis-point entry. Tests:
`tests/daily-report.test.mjs`, `tests/daily-delivery.test.mjs`, `tests/daily-email-hard.test.mjs` (fixture `tests/fixtures/daily-email-hard.mjs`).

## London Strategic Edge data, owner only (19 Nov 2026, owner: "build option 1")
`api/lse.js` (routed in `cloudflare/src/worker.mjs`), key = the Worker secret `LSE_API_KEY` (set by the owner in Cloudflare; host
`download.londonstrategicedge.com`, header `X-API-Key`, free plan: 60 calls a minute, 12.5 GiB a week, 12.5 M rows a day).
**Their licence**: the owner's own research, backtesting and trading are allowed; showing their data to anyone else (members,
guests, a page, a public repository, the council-data branch, a bot post) is distribution and needs their Enterprise licence. So
the endpoint answers the owner's session only, GET only, `private, no-store`, previews and lists only (ops `usage`, `refs`, `ref`,
`macro`, `series`; parameters allowlisted and checked, never an export), stores nothing, never returns the key. Studies may use
the data from a folder outside git and publish results only (n, t, verdict), never the rows. Never show it on the Desk, the Macro
desk or any member page without the owner buying a licence. Test: `tests/lse.test.mjs`.

## Macro strategist (7 Nov 2026, owner: a council member for macro, paper only)
(17 Nov 2026: the Desk's Council → Macro pane described below was removed; the Macro desk page is `macro-desk.html`.)
`council/macro.mjs`, run by council.yml every 6th round (~70 min; "~25 min" when rounds were shorter; `timeout 180`, a failure never stops the loop). Mixes the
15-driver stack of `gold-trading.html` (`computeDailyBias`, `dollarSmileRegime`, `refreshFundamentalsX`, ported, not imported)
with the handbook knowledge encoded there, a VIX/VIX3M term-structure input, and net liquidity / the FOMC calendar as context.
Free keyless sources only, each with a timeout and a fallback: FRED fredgraph.csv (4 at a time, a circuit breaker after 4 failures;
Cboe CSV for VIX/VIX3M and the US Treasury daily par / real curve CSVs for DGS2, DGS10, T10Y3M, DFII10, T10YIE), ECB data API (EA 2Y),
Forex Factory calendar JSON (faireconomy; ~2 pulls per 5 min, so the last good copy is cached), Fed / ECB / BoJ RSS, CFTC COT,
prices from `/md/bars` (OANDA; Kraken fallback). Writes council-data `macro/forecast.json` (next-day P(up) for gold, EUR/USD
(DXY = its mirror), USD/JPY, NQ, ES with drivers and a regime label; a 1-5 day event playbook with consensus, previous, hot /
in-line / cool scenarios per asset and expected moves; a plain-language `brief`; the scorecard), `macro/history.json` (append-only
log, one entry per asset and day, written at the first run from 21:00 UTC before the day opens, resolved on the UTC-day close),
`macro/events.json` (consensus / actual log for ±1 SD surprise cut-offs) and `macro/cache.json`, plus the `<!-- macro:start -->`
block in `analysis/latest.md`. Honesty rules from the deep-research report: P(up) = σ(logit(base up-rate) + b·score), b fitted
walk-forward on earlier days only, shrunk, never negative, capped 0.35-0.65; FRED values only after their publication lag (`LAG`);
scorecard = hit rate vs base rate, Brier vs coin flip and base rate, calibration, Pesaran-Timmermann, typical-move error vs the
naive 20-day average; a driver is "proven" only with a replay t ≥ 3, and weights are never auto-tuned. It changes no rule or
trade. Page: the **Macro desk**, Council pane `#council/macro` (`#ms-cp-macro`, admin; tab `#ms-cn-macro`, home quick link; replaced the old
research-pane card `#ms-c-macro`, 7 Nov). Self-contained `<style id="ms-md-css">` + `<script id="ms-md-js">` reading `/cdata/macro/forecast.json`,
`events.json` and `history.json`: header (freshness, Paper only, No direction edge, regime tags), Next day (expected move ± and price range per
market, recent vol vs 1-year norm, model used and why with MAE-vs-naive bars on the hold-out half, drivers with replay hit / t, P(up) shown
dimmed as context), Calendar (coming up from the playbook with hot / in-line / cool scenarios, recent releases, central-bank wire), Regime
(Dollar Smile diagram with the current phase, phase tabs, VIX scale, liquidity, real yield, DXY, rate gap, curve, funding), Track record
(direction hit vs base rate with the 95% luck band, event-day vs ordinary move size, live log). UI state in localStorage `msMacroDesk`.
Display only: the smile lean per phase mirrors `SMILE_MAP` (keep in step). Tests: `tests/macro.test.mjs`, `tests/macro-desk.test.mjs`
(page wiring + every field the desk reads exists in `buildForecast` output).

## Macro veteran (8 Nov 2026; revision 1.2 the same evening, 1.3 on 9 Nov: see below)
Revision 1.2 (owner: "this is our updated veteran macro, insert on the system and deploy it on the website"): the whole batch
lives in `research/macro-veteran/` (SKILL.md, BATCH_INDEX.md, DATA_LICENSES.md, validation.json; `references/` = the batch's
`outputs/` without the two provenance ZIPs; `notes/` = its authored `work/*.md`; raw publisher captures, one-time scripts and
synthetic fixtures stay out, see README.md). `scripts/veteran-index.mjs` (in build.sh) publishes it at `/veteran/` with
`index.json` (version, groups, titles, `cpiPilot` from the real October 2026 core-CPI ledger, validation summary); the Macro
desk's fourth tab "Veteran library" (`loadLib`, `md()` renderer, `libOpen`) shows the CPI pilot card and every document.
`veteran.mjs` exports `SKILL_VERSION` and `cpiPilot()` (null in the Vercel bundle) into veteran.json. The batch's own 50
evaluator tests pass from the repository copy (`node --test references/scripts/*.test.mjs` in research/macro-veteran).
Tests: `tests/veteran-library.test.mjs`. vercel-ignore deploys on `research/macro-veteran` changes.
`council/veteran.mjs`: the owner's gptmacro_v.1 research skill as a council member (its SKILL.md and the four frameworks the port
uses are in `research/macro-veteran/`). Runs right after the Macro strategist (every 6th round, council.yml), reads only what the
strategist fetched (macro/forecast.json, macro/cache.json) plus the council's daily candles (research/daily/*.json), fetches nothing.
Writes macro/veteran.json, macro/veteran-ledger.json and its own `<!-- veteran:start/end -->` block in analysis/latest.md. Parts:
`fingerprint` (cross-asset regime framework §2: candidate shock from matched 1-week changes, competing explanation, gold test),
`channels` (gold driver map: one row per causal channel with observation, as-of, stale flag, lean and what it cannot establish),
`debate` (topic by topic: strategist vs veteran, stance agree / qualify / disagree, why; `verdict` keeps the tested Gold Macro
Score's direction, can only lower conviction, never a macro SELL; named invalidation levels; `hypothesisCard` §7), and the forecast
ledger (`ledgerIssue` one binary forecast a week, "gold's close 20 trading days on is above today's", probability in [0.4, 0.7]
from the base rate plus a bias tilt, the score rule as the named comparator; `ledgerResolve` scores Brier / log loss against base
and comparator; append-only). Page: Macro desk `#ms-md-vet` (`renderVet`, `macro/veteran.json`). Tests: `tests/veteran.test.mjs`.
The argument teaches (owner: "the veteran will argue with him to fortify his understanding and prediction"): `macro.mjs`
`CHALLENGERS` are the strategist's drivers read over the veteran's 4-week window (`v_ry4w` vs `ry`, `v_d2_4w` vs `dgs2`,
`v_dxy4w` vs `dxymom`); the replay tracks their hit rates with no weight; `lessons(prev, drvRe.gold, now)` adopts a challenger
proven on the replay (`LESSON`: t ≥ 3, n ≥ 30, ahead of the incumbent by 0.02 or the incumbent unproven) into `assetScore` (it
takes the incumbent's weights, the incumbent keeps half) and reverts it when it stops being proven; append-only records in
macro/lessons.json, exposed as `fc.learned`. The veteran keeps the argument's record: `debatesIssue` / `debatesResolve` /
`scoreboard` (per topic, who was right on gold's direction 20 trading days on; macro/veteran-debates.json) and `teaching(fc)`
(what the strategist has adopted, what is pending). Both show on the desk under the discussion.

## The "macro" account lands on the Macro desk (18 Nov 2026, owner: "the first page for user macro will be the macro area not the desk")
`api/_session.js` `account()` gives the account whose key is `macro` `home: 'macro'` (`api/_accounts.js` `publicRecord` passes
`home` only as `mosha` or `macro`); the Desk's head script sends such a member (role viewer / reviewer, `macro` permission on) to
`/macro-desk` once per browser tab (`sessionStorage ms-landed`), never when the address names a view (`#…`), so the Desk switch
still opens the Desk afterwards. Test: `tests/macro-home.test.mjs`.

## Macro veteran revision 1.3 (9 Nov 2026, owner: "update veteran macro with this new info")
Batch rev 1.3 installed the 1.2 way: `START_HERE.md` added at the root, new `outputs/` in `references/` (CPI first-print ledger
2022-24, BLS release-integrity case, Treasury CPI-day study with its Python scripts, FOMC-exclusion variant), new `work/*.md` in
`notes/`; `work/` scripts, JSON review dumps, `work/raw/` (about 78 MB) and `batch-inventory.json` stay out (README.md lists
them). README.md's "## What's new in 1.3" bullets feed `index.json.whatsNew` (desk: "What's new" in the library tab; group
"Release integrity and rates study"; `validation.tests` falls back to the packaged Python tests since 1.3's validation.json has
no `forecast_tests`). `veteran.mjs` (`SKILL_VERSION '1.3'`) ports the release discipline: `captureExpectations` keeps an
append-only `macro/veteran-expectations.json` (one record per playbook release: calendar consensus captured before the release,
never edited; the first print attached once, never replaced by a revision; flagged if first seen before the scheduled time or
more than `PRINT_LAG_HOURS` 48 h after); `releaseCheck` scores a surprise only as print minus the captured expectation when all
checks pass (never print minus previous) and, for CPI, reads the release-day 10Y TIPS change against `CPI_RATE_STUDY` (6.11 vs
4.06 bp, descriptive); `releaseView` → `veteran.json.releases` (desk: "Releases" in the veteran card). An untrusted print adds
a note to the verdict; no probability, rule or trade changes. `CLAIM` labels (descriptive association / prospective prediction
/ causal / execution) on the hypothesis card (`claimType`) and release records; `cpiPilot().label` never calls the unresolved
pilot scored. Not ported (reading only): the NBU gold route, the Cleveland-vs-baseline plan, the GLD study.

## Macro veteran: the 1.4 research outputs (18 Nov 2026, owner uploaded three zips)
`research/macro-veteran/`: the new and changed `outputs/` files are in `references/` and the authored `work/*.md` in `notes/`
(the 1.2 / 1.3 rule; scripts, raw captures, the synthetic CPI-resolution rehearsal and the forecast-schema test cases stay out).
README.md "What's new in 1.4 research outputs" feeds the library (`index.json.newIn` = the heading's own words, since SKILL.md is
still 1.3: `SKILL_VERSION` unchanged). Rule 6: product names in the markdown were made neutral (as in 1.3);
`cpi-model-benchmark-protocol-2022-2024.json` is left out (it names a product and its bytes are bound by a published SHA-256, so
it is never edited; the `.sha256` stays). **The CPI pilot**: the batch appended a `record_type: "resolved"` line with
`outcome: null` (a pending attempt: today's archive shows 0.3%, the original release-day evidence is unauthenticated). Both readers
(`council/veteran.mjs` `cpiPilot`, `scripts/veteran-index.mjs` `cpiPilot`) count a resolution only with a numeric outcome; a null
one is `pending` (the desk and /veteran/ say "unresolved · 1 resolution attempt on file, no qualifying first print yet"). Before
this fix the desk would have called it "resolved against the BLS first print". Tests: `tests/veteran.test.mjs`,
`tests/veteran-library.test.mjs`.

## Macro veteran revision 1.8 (19 Nov 2026, owner: "more stuff to implement on macro")
The 1.5 top-level files (SKILL.md 1.5, START_HERE.md, DATA_LICENSES.md, validation.json, and `package-tests.txt` kept because
1.5's validation.json has no test counts) and the 1.8 combined news batch (the 1.6-1.8 increments) installed the 1.3 way:
`outputs/` into `references/` (handoff readmes renamed `v1-6-…`, `v1-7-…`, `v1-8-…`), assistant and tool names in the text made
neutral (rule 6); left out: the `work/` Python scripts and five overlap JSONs carrying raw-file paths from the author's computer
(their `.md` notes were already in `notes/`). `scripts/veteran-index.mjs` reads the revision from README.md's title (else
SKILL.md), the test count from `package-tests.txt` when validation.json has none, and has a "News and release research" group.
`SKILL_VERSION` '1.8'. What it adds (README "What's new in 1.8"): PPI before CPI in 5 of 36 months; CPI + PPI → PCE no robust
added skill; a 36-release jobs ledger (payrolls, unemployment, earnings, hours, revisions); pre-release consensus deliberately
EMPTY (never a "surprise" from it); 7 verified same-day ISM overlaps on jobs days; a ten-hypothesis news register, none
validated. Library only: no council member, probability, rule or trade reads it.

## The veteran reads the release ledgers before the next release (19 Nov 2026, owner: "this cannot be only just notes, he needs to get insights for the next results")
`council/news-context.mjs` (pure + `loadBatch`, which reads three 1.6-1.8 batch files from `research/macro-veteran/references/`; null in a
bundle without them): `facts` (from the 36-month CPI / PPI / PCE panel, the 36-release jobs ledger and the ISM overlap list),
`kindOf` (US CPI, PPI, PCE, NFP, ISM, FOMC statement; speakers and minutes are not a statement), `contextFor(card)` = points for one
upcoming release: PCE = the core PCE that went with this month's core CPI print in 2022-24 (an in-sample fit on 36 months, a ± typical
miss; when no print is on file a 0.2 / 0.3 / 0.4 lookup: the Forex Factory feed carries no actuals), CPI / PPI = the release order
(PPI first in 5 of 36), NFP = the two-month revisions (negative in 22 of 35), hours, an ISM the same day, FOMC = a CPI within two days
before (4 of 24 meetings) and statement vs press conference; `ahead` = one point for each US release of the next 7 days. Calendar =
macro/cache.json `cal` (`calendarOf`) and the veteran's captured expectations. `veteran.mjs` `build` puts `e.batch` on each event card
and `v.newsAhead`; the Macro desk shows them on the Next release card (`#nx-batch`, "What the 2022-24 record says", "Later this week")
and in Your read → This week (+ the copied text). Facts and descriptive fits with their n: never a surprise (no consensus from the
batch is used), never a call on the record, a rule or a trade. Test: `tests/news-context.test.mjs`.

## The veteran reads the owner's briefs and research maps (19 Nov 2026, owner: "all this stuff I've sent you about macro and fundamentals, you are not using it")
`council/research-watch.mjs` (pure + `loadDocs`; run inside `veteran.mjs` `build` → `veteran.json.research`, cards' `research`)
checks five batch documents' OWN conditions on the data the council already has (fetches nothing): the 7 Nov gold brief's three
scenarios (4-week real yield, dollar, gold against its late-October low, managed money; "correction" needs real yields and the
dollar rising together), the funding research map's evidence ladder on the strategist's gauges (SOFR-EFFR, broad dollar, HY
spread, VIX curve; its own words per level, and a caution when the strategist's "stress" label lacks a funding-market
confirmation), the Japan brief's "global yields dominate" scenario (US 10Y vs USD/JPY over 4 weeks), the positioning map's
weekly COT note, and the news-trading register V2 (N1-N10, `hypIds`) on each release card ("What your news register says to
test", never validated). Desk: card `#c-res` "Your research, applied" in Why. Display only: no probability, call, rule or trade
reads it. Same day (owner: "do the next ones too, nyfed surveys and cpi plan"): the NY Fed Survey of Market Expectations'
two verified cells (source contract: the panel's expected year-end-2027 SEP median, n 61, and its 2026 core PCE, n 58) beside
today's 2-year yield (`nyfedSurvey`, with the clock caveat: results published after the meeting, never a pre-release
consensus), and the October CPI pre-release plan generalized to every US CPI card (`cpiPlan`: its interpretation matrix,
response windows, and the confounders the calendar shows: a same-day auction, a Fed statement within two days, a same-half-hour
US release; desk "Your CPI plan"). Then (owner: "do china briefs too") the September China briefs (NBS property, MOF local
fiscal; `chinaBriefs`): their figures read from their own tables, a staleness line once the next NBS / MOF release should be
out (about mid-month after the month), and the next CNY release on the strategist's calendar. Then (owner: "do all the content
you think might be useful"): on CPI cards the 2022-24 CPI model benchmark (`cpiBenchmark`: core nowcast vs "same as last
month" vs a 50/50 blend, headline too, and this release's persistence baseline from the calendar's previous), on every card the
expectation timing gates (`consensusGate`: missing / late / context; a Forex Factory value is never above the gate for a scored
surprise; the Cleveland nowcast must be the pre-08:30 ET value), and on US GDP cards the 2023 Q3 revision case (`gdpCase`: SAAR to
quarterly, parts over headline, revision is not surprise). Left out on purpose: the issuer, producer, oil-major, bank and credit
cases (equities, not this desk), the NBU gold notes, and the playbooks already ported in code (regime framework, gold driver map,
calibration, yield decomposition). Tests: `tests/research-watch.test.mjs`.

## Red folder study (19 Nov 2026, owner: "a section of the most important red folders … study, compare previous months, the news, what we expect, what came out, how the market reacted, so we can prepare")
`council/redfolder.mjs` (pure + `loadInputs`; run by `veteran.mjs` `run()` → council-data `macro/redfolder.json`; a failure writes
nothing). Types CPI (core + headline), jobs report (payrolls, unemployment, hourly earnings), Fed decision, core PCE, PPI, retail sales,
ISM manufacturing, GDP. Per release since 2022: **expected** = the calendar consensus the council captured before it
(veteran-expectations, events.json, the calendar cache; a calendar value, not a survey) or, CPI 2022-24, the Cleveland model from the
batch (labelled model); **printed** = the batch's first prints 2022-24, else the current FRED value of the reference month (m/m to one
decimal as printed; can include revisions); prior; surprise only against a captured consensus; **gold / dollar** = UTC release-day
close vs the close before (council daily closes) and first 5 / 60 minutes from `council/event-base.json` (to Oct 2026). Dates from
`council/events.mjs` (history and the 2025-26 schedule), event-base, the batch and the captures. Per type: the next release (calendar
consensus when listed, else the schedule date), and descriptive summary lines (median day move, up share, higher vs lower than the
prior, above vs below consensus once 6+ captured). The strategist (`macro.mjs` `releaseSeries`) fetches the ten FRED release series
(`RELEASE_FRED`) once a UTC day into `cache.release`, never while FRED is unreachable that run. Desk: section 3 `#s-red` "Red folder
study" (tabs per type, `localStorage mdRed`; phones show 6 rows then "Show all"). Descriptive only: no rule, call or trade reads it.
**Consensus history** (19 Nov 2026, owner: "add the consensus history so expected isn't empty", chose "use it, label it"):
`council/consensus-history.json` = the US releases of these types from the community copy of the Forex Factory calendar
(Hugging Face `Ehsanrs2/Forex_Factory_Calendar`, MIT as tagged by its uploader; 2018 to 4 Apr 2025, 929 rows of title, time,
consensus, actual, previous), built by hand with `node scripts/consensus-history.mjs <csv>`. The copy's clock is wrong on about
half its rows (00:00, or a display-zone offset), so each row is put on its New York release time on its local DATE (08:30; ISM
10:00; Fed 14:00): every CPI / NFP / FOMC date the council knows matches exactly (test); ADP is not payrolls; the two
unscheduled March 2020 Fed moves (no consensus) are left out. Shown as `expSrc` "Forex Factory via a community dataset" (the
table's caption counts each source); its actual is used only where the batch has no first print (`actSrc` 'calendar'). The study
now starts in 2018 and keeps 120 rows a type (the desk shows 18, then "Show all"). Nothing is on file between April 2025 and the
council's own captures of November 2026. A calendar consensus, not a verified survey.
Tests: `tests/redfolder.test.mjs`.

## Week ahead (20 Nov 2026, owner: "focus on improving the macro and fundamental so next week we can smash the markets")
`council/week-ahead.mjs` (pure + run from `veteran.mjs` `run()` after the Red folder study → council-data `macro/week-ahead.json`; a
failure writes nothing). The coming trading week day by day: from Friday (New York date) on, next Monday to Friday, else the rest
of this week (`weekOf`). Per day: US market holidays and early closes (`ict/calendar.mjs` `cmeYear`; `nyseHoliday` = CME's full
holidays plus the named ones CME only shortens), the releases (`releasesOf`: the strategist's calendar `cache.cal`, high impact any
currency + US medium of the Red folder types; the council's own schedule `council/events.mjs` fills what the calendar lacks, so the
big US releases show before Forex Factory publishes next week), each US release with its Red folder record (`recordOf`: median gold
move, up share, above / below consensus from `macro/redfolder.json`), and the calendar rules the desk has TESTED (`RULES`:
gold-pre-holiday, post-holiday-metals, gotobi, turnaround-tuesday-forward, gold-turn-of-month) with their own study's verdict and
headline (`research-ledger.mjs` `studyRow`) and the forward record's latest reading (`research/forward/<x>.json`). A failed study
is listed as "Tested: failed" so it is not chased; a pass is never called an edge. The frame: Gold Macro Score (a negative score is
not a sell), regime, the veteran's levels and month call, the rule book's readings that are on, and the week's dated calls once
issued. The Sunday 21:15 UTC phone digest carries its first three top lines (`digest.mjs` `weekAheadLines`, only when the file covers the coming week; the preview may run to 21 lines; `tests/digest-week-ahead.test.mjs`). Macro desk section `#s-ahead` "Week ahead" (after Daily reports, TOC chip, folds on the phone), `renderAhead`, every string
as text. Display only: no rule, size, call or trade reads it. Add a calendar rule only with a committed study. Test:
`tests/week-ahead.test.mjs`. **Nowcast beside the consensus** (20 Nov 2026, `prepFor`, `parseExp`): a CPI / PCE release with a
calendar consensus and a Cleveland nowcast gets `prep` (core nowcast for a "Core" title, else headline; `side` above / below / in line
under `IN_LINE` 0.05 points) with the Red folder study's average gold day move on past prints above / below consensus (only with
`MIN_PREP` 6+ a side) and the caveats "a model's estimate, not a forecast; a calendar consensus, not a survey; descriptive, not a
tested edge"; one top line "Before <day>'s …" each. Test: `tests/week-ahead-prep.test.mjs`.
**Browser pass (20 Nov 2026)**, display only: the frame's parts ran together on one line (`.wa .wa-r` is a block now), the
study links were 16 px tall on touch (`a.wa-st`, 44 px on a coarse pointer), and a study link / verdict from the file reached an
`href` / class unchecked (`WA_HREF`: only `/<page>.html#<anchor>` of this site; a class only for pass / fail / inc). Checked at
390 px touch and 1440 px in three themes: no text under 12 px or under AA, no sideways scroll. Test: `tests/macro-ahead-ui.test.mjs`.
**Final browser check with real next-week data (20 Nov 2026)**, display only: each day's range line read "Gold, typical move: A typical day's move is …" and ended in the same caveat five times (`WA_RG` drops the echo, the caveat is said once under the days, `.wa-rgn`); two or more positioning lines of the frame are one "Positioning (CFTC)" block with their shared caveat once (`WA_POS_TAIL`); a viewer whose clock is UTC is not told the release time twice (`WA_LOC`); on a phone the Daily reports tabs take the row ("World economy" wrapped). Second pass the same day with real next-week data (ranges, auctions, COT lines): the day's gold range read like the faint "no release" note beside it, so it is labelled "Gold range:" in `--ink-dim` (`.wa-rg`); nothing else to fix (0 texts under 12 px or AA, no cut-off, 44 px links, at 390 touch and 1440 in three themes).
`tests/week-ahead.test.mjs`. **Positioning** (20 Nov 2026): `positioningOf(cot)` (veteran.mjs hands it `macro/cot.json`) adds
`frame.positioning` and one frame line per market of gold, silver, EUR, JPY, NQ, ES only when crowded (3-year percentile >= 90 /
<= 10) or a big week (|z| >= 1.5, the COT desk's flow cut), with net, percentile and report date; the yen futures' inversion said
plainly; "positioning, not a tested signal" unless the COT study passed a cell there. Test: `tests/week-ahead-cot.test.mjs`.
`tests/week-ahead.test.mjs`. **How big a day** (20 Nov 2026, `dayRange` → `d.range`, a quiet line `.wa-rg` under each day
heading): a normal gold day = the strategist's `fc.assets.gold.expMovePct` of its `last` price, in $ and %; on a day with a US Red
folder release, that type's median absolute day move (`stats.absMed`, else from its rows) only with n >= `RANGE_MIN_N` 8; thin-
trading words on holidays and early closes; "a range for planning, not a forecast of direction"; no forecast = no range. Test:
`tests/week-ahead-range.test.mjs`.
**A normal day now** (20 Nov 2026): `normalDays(fc)` → `frame.normalDays` = one line per market of forecast.json `assets` (gold $, EUR/USD and USD/JPY pips, NQ / ES points, from `expMovePct` x `last`; `volRatio` >= 1.3 "1.4x its usual", <= 0.75 "quieter than usual"), drawn as ONE frame item with "A range for planning, not a forecast of direction." Test: `tests/week-ahead-normal.test.mjs`.

## Week in review (20 Nov 2026, owner: "Lets make an area for week review of the market")
`council/week-review.mjs` (pure, no imports; run from `veteran.mjs` `run()` after the Week ahead → council-data `macro/week-review.json`;
a failure writes nothing; `datahealth.mjs` warns at 150 min). The counterpart of the Week ahead: what the markets the desk follows DID.
The week = Monday to Friday (UTC days) of the last gold close on file: "so far" until Friday's close is in (`complete`), so on a Monday
before any close it still shows the week just ended. Per market (`MARKETS`: gold with traded high / low, the dollar index, EUR/USD,
USD/JPY, S&P 500, Nasdaq 100; rows `{ t, c }` or `{ t, v }`, weekend stubs and the forming day left out): the move from the last close
before the week, each day's move, the week's high / low, `times` = the move against a normal week (median absolute weekly move of up
to 52 complete weeks before, n/a under 12), the run of weeks the same way, the last 8 weeks. Also: day by day gold and the dollar with
that day's red-folder releases (expected / printed, from `macro/redfolder.json`), the veteran's dated calls that came due and are
scored (hits against the sum of his odds), the Gold Macro Score against a week before, and plain `lines`. Macro desk section
`#s-review` "Week in review" after Week ahead (TOC chip, folds on the phone; `renderReview`, every value as text; styles "Week in
review" beside the Week ahead's, tokens only). Descriptive: no rule, size, call or trade reads it. Test: `tests/week-review.test.mjs`.

## Hard-to-find data (20 Nov 2026, owner: "Hard to find information will play a big role here, try to get it")
`council/hard-data.mjs` (council.yml every 6th round, right BEFORE the veteran, `timeout 120`; → council-data `macro/hard-data.json`):
keyless public sources, each checked from a GitHub runner first (`scripts/macro-probe.mjs` + `.github/workflows/macro-probe.yml`, runs
on a PR that changes them; the build sandbox reaches none of these hosts): the **Cleveland Fed inflation nowcast** (`nowcast_month.json`,
FusionCharts charts, one per target month: CPI / core CPI / PCE / core PCE m/m and the "Actual" prints; `parseNowcast`), the **Atlanta Fed
GDPNow** (FRED `GDPNOW`, `parseGdpNow`), **prediction-market odds of the next Fed decision** (Kalshi `KXFEDDECISION-<YY><MON>` markets,
mid of bid / ask else last; Polymarket public-search for "fed decision in <month> <year>", the event ending within 3 days of the meeting;
`nextFomc` from `council/events.mjs`), and **the Fed's own calendar** (`federalreserve.gov/json/calendar.json`: speeches, testimony,
FOMC, Beige Book, 2 days back to 14 ahead; `parseFedCal`). A failed source keeps its last good copy and says so in `sources`
(`datahealth.mjs` warns). The Week ahead reads it: the nowcast on a CPI / PCE release whose reference month has no actual print yet
(`nowcastFor`; "a model's estimate, not the consensus"), the Fed calendar on its days, the odds and GDPNow in the frame, a "Before
the print" and an odds line on top. Context only: the odds are "what traders pay, not a forecast of ours"; nothing reads it for a
rule, call or trade. The 06:30 world report (`council/daily-report.mjs`, `hd`) carries it too: "Before the print: …" and the
Fed's own events of the New York day under Today, the odds and GDPNow under What we expect, then up to four `moves` lines (how they moved over the day and week), and the day's Treasury note and bond auctions under Today (`tests/daily-report-hard.test.mjs`). The Week ahead draws each release's `prep` ("Nowcast beside the consensus") as text. First readings (20 Nov 2026): 9 Dec FOMC hike 25 bp 92% (Kalshi) / 92.5% (Polymarket); October core PCE nowcast
+0.27%, headline +0.31%; GDPNow Q4 3.2%. Not usable from a runner on 20 Nov: GLD holdings (the CSV URL now serves a PDF), CME gold
stocks (binary .xls), the Treasury's upcoming-auctions API (stale), Forex Factory's next-week file before the weekend (404). Test:
`tests/hard-data.test.mjs`.
**Memory** (20 Nov 2026): the file keeps `hist` (`histEntry` / `addHist`): one compact reading per UTC hour (a second run that hour
merges), 14 days (`HIST_DAYS`): Kalshi's top 3 `{ label, p }` with the meeting, each nowcast month still waiting for a print (printed
series null), GDPNow `{ quarter, value }`; only parts read fresh that run (a kept copy is never recorded again). `moves(hd, now)` =
plain lines "92% now, 90% a day ago, 85% a week ago" (newest reading at most 6 h old; day = 20-30 h back, week = 6-8 days; same
meeting / month / quarter only; nothing without an earlier reading); the Week ahead puts them in `frame.lines` (`frame.moves`) and
`bigOddsMove` (5 points or more over a week) on top. A change in what a model or traders say, never a signal. Test:
`tests/hard-data-history.test.mjs`.
**Treasury auctions** (20 Nov 2026): `auctions` = the notes, bonds, TIPS, FRNs and 52-week bill announced for yesterday to +14 days
(`parseAuctions`, `auctionText`; other bills left out), from TreasuryDirect `TA_WS/securities/announced?format=json`, then
`…/upcoming`, then the stale Fiscal Data file (the first with auctions in the window wins; all failing keeps the last copy); the
Week ahead puts them on their day (`d.auctions`, text) and in the day line. Checked from a runner on 20 Nov 2026: TreasuryDirect's rows carry no `auctionDate` key, so the
parser takes any "auction ... date" key; first read: 2-year $69bn (23 Nov), 5-year $70bn + 2-year FRN + 52-week bill (24 Nov), 7-year $44bn (25 Nov). Test: `tests/hard-data-auctions.test.mjs`.

## Hard-to-find data, second batch (20 Nov 2026, owner: "More focus and effort on Hard-to-find data info and sources")
`council/hard-sources.mjs` (no imports; pure parsers + `collectMore`, called at the end of `hard-data.mjs` `collect`, each part failing
alone and keeping its last copy). About 80 candidate keyless sources were read once from a GitHub runner first (probe 3, taken out
after use); what answered and is read every macro round into `macro/hard-data.json`:
- `priced` (Kalshi `events?series_ticker=X&with_nested_markets=true`, `LADDERS`: KXCPICORE, KXCPI, KXPCECORE, KXPAYROLLS, KXU3, KXGDP,
  KXFED (3 meetings), KXRECSSNBER, KXGOLDMON, KXJOBLESSCLAIMS ("At least x" rungs), KXISMPMI, KXADP, and KXCBDECISIONJAPAN read as named
  outcomes (`choice`: the most likely one, the next from 10 %); 700 ms between calls, a runner got 429 after about 13 in a row): an "Above x" ladder
  (`ladderOf`: price = middle of a bid / ask at most `WIDE` 0.15 apart, else the last trade; never rising with x) becomes the most
  likely print and its chance where the print has a grid (`buckets`, step 0.1; the Fed's upper bound 0.25), else the ladder's middle
  (`quantile`); fewer than `MIN_RUNGS` 3 priced rungs = not read. Always "what traders pay: not a consensus survey and not a forecast of ours".
- `auctionResults` (TreasuryDirect `auctioned?days=150`; the day is `competitiveAuctionCloseDate`, shares from the
  `indirectBiddersCompetitiveParAwarded`, `directBidders...` and `primaryDealers...` fields): notes, bonds, TIPS, FRNs of the last 10
  days, each against the earlier auctions of its original tenor (`tenorOf`: a "9-Year 10-Month" reopening is a 10-year), "softer /
  stronger" at `SOFT_BTC` 0.1 either way.
- `plumbing` (NY Fed `rates/all/latest.json` and reverse-repo operations, Fiscal Data `operating_cash_balance` (the closing balance
  sits in `open_today_bal`), FRED WALCL / WRESBAL / IORB): SOFR against the rate on reserves (5 bp or more over = "reserves getting
  tighter"), net liquidity = balance sheet - Treasury cash - reverse repo, with its 4-week change. "A rough gauge, not a signal."
- `vol` (Cboe `daily_prices/<ID>_History.csv`: GVZ, VIX1D, VIX9D, SKEW, VVIX, OVX; the OFR Financial Stress Index csv): GVZ as a
  one-day move (divided by the square root of 252) with its place in the last 252 readings. "The size traders pay for, not a direction."
- `under` (FRED: trimmed-mean PCE, sticky CPI, median CPI, wage tracker, one-year expected inflation, claims, WEI, term premium).
`board(hd, { goldPx })` = titled groups `[{ k, title, src, at, lines }]` -> `week-ahead.json` `hard`, drawn by the Macro desk in the Week
ahead as the fold `#wa-hard` (text, each group with its source and read time). `pricedFor(hd, type, t)` puts a ladder on its own
release (same type, closing within 36 h) -> the release's `priced` and one top line; the morning report adds two priced lines and
gold's implied day under "What we expect" and yesterday's / today's auction results under what happened. `hist` records the leading
print and its chance (`priced`) and GVZ; `moves` says how that chance changed over a day and a week (kind `priced`). Answered 403 or
unusable from a runner: Cboe delayed quotes and put/call, LBMA prices, GLD holdings (PDF / xlsx), iShares (HTML), the Atlanta Fed
tracker (404). Answered but not used yet: Polymarket economy
tags, NY Fed primary-dealer and SOMA files, the 5-7 MB Cleveland year / quarter nowcast files. Context only: no rule, call or trade
reads any of it. Tests: `tests/hard-sources.test.mjs`, `tests/hard-board.test.mjs`.
**Later the same day**: `official` = the agencies' own release calendars (`collectOfficial`: BLS `bls.ics`, times in New York through
`nyToUnix`, and BEA `release_dates.json`; `OFFICIAL` maps a title to the Week ahead's type; 2 days back to 21 ahead; one agency
failing leaves the other): a board group "The agencies' own release dates", and `onOfficial(hd, type, t)` lets the Week ahead say
"Check the date: … the agency's own release calendar has no such release that day" (only when that agency's calendar was read and
covers the day; null = say nothing). `besideNowcast` puts the Cleveland Fed nowcast beside a priced CPI / PCE print ("rounds to the
same print" / "the model and the traders differ"). Probe 4 (taken out after use) found no open Kalshi series for PPI, retail sales,
headline PCE, JOLTS or the ECB.

## Your plan for the week, and the source scorecard (20 Nov 2026, owner: "make it in a way I'm able to use all of our work for the next weeks to increase accuracy")
`council/game-plan.mjs` (pure; imports `jsonio.mjs` only). (1) `planOf(days, hd)` -> `week-ahead.json` `plan { routine, cards, note }`:
one card per US release of a known type (the day's rows of one type share a card, core first; a row from the council's own schedule
stands for the core figure): **Before** = what each source says (calendar consensus, Cleveland Fed nowcast, a prediction market's
most likely print, `sourcesOf`), whether they agree or differ, the Red folder record's above / below line, "Check the date" when
the agency's calendar lacks it; **At the print** = the tested facts for that type (`FACTS`: `red-folder-surprise` 60 of 83 first
five minutes with the miss and the failed chase, CPI / NFP; `gold-release-quotes` spread about 18x at T+5 s, CPI / NFP / FOMC;
constants a test compares with each result.json), else "no test of the first minutes exists"; **After** = the type's median gold day
move, the day's typical range, and where the print gets compared. `ROUTINE` = six fixed steps (Sunday, each morning, the evening
before, at the print, after the close, Friday) with where each is on the site. (2) **Source scorecard**, council-data
`macro/source-record.json` (append-only; `capture` / `resolve` / `score` / `updateFile`, run by `veteran.mjs` `run()` after the prep
record -> `week-ahead.json` `sources`): per m/m CPI / PCE row still to come (id `<type>:<month>:<core|headline>`), each source's
figure written the FIRST time it is seen before the release with its own time (`at.<source>`), never edited; after the release the
first print on the nowcast file is attached once with each source's miss (`err`), whether it had the exact one-decimal print
(`exact`) and which was `closest`. `score`: under `MIN_SCORE` 10 scored "too few to judge", else each source's mean miss and
exact count; "a forward record, not a tested edge". Only CPI / PCE resolve (the nowcast file carries their prints; it keeps three
months). Macro desk: fold `#wa-plan` "Your plan for the week" (open, first in the Week ahead card; cards, the scorecard's line,
the routine in its own fold; every string as text). No rule, size, call or trade reads either; never call a source "accurate"
before the scorecard has its 10. `datahealth.mjs` lists the file. Test: `tests/game-plan.test.mjs`.

## Nowcast against consensus: a forward record (20 Nov 2026)
`council/prep-record.mjs` (pure + `updateFile`; run by `veteran.mjs` `run()` right after the Week ahead is built → council-data
`macro/prep-record.json` `{ v, label, records }`, append-only, written only on a change; a file that does not parse is never
overwritten and nothing is recorded that run). The question: did the Cleveland Fed nowcast point the right way against the calendar
consensus? `capture(prev, wa, now)`: one record per CPI / PCE release of the plan that has `prep` and is still to come (`r.t > now`;
a year-on-year title is skipped, the nowcast is month on month), id `<type>:<nowcast month>:<core|headline>`, with `capturedAt`,
`nowcast`, `consensus`, `gap`, `side`; the first capture is never edited, a later pre-release reading goes to `last` only.
`resolve(records, hd, now)`: after the release time, once `hard-data.json` `nowcast.months[].actual` has that series, attach once
`actual`, `print` (one decimal, as published), `actualSide` (the Week ahead's 0.05 threshold against the captured consensus), `hit`
(`side === actualSide`; null when the capture was in line), `resolvedAt`; never rewritten. `score(records)` → `week-ahead.json`
`prepRecord` (`captured`, `resolved`, `judged`, `hits`, `text`): under `MIN_JUDGE` 20 judged "too few to judge (n X)", else the hit
rate with a two-sided exact binomial p against 50% and "a forward record, not a tested edge". About two releases a month are
captured (core and headline of one release are not independent), so 20 judged takes most of a year. Limits, said plainly: the nowcast
file keeps three months, so a print not read within about two months is never resolved; the "actual" is whatever that file shows
on the first read after the release. No page shows it yet; no rule, call or trade reads it. `datahealth.mjs` lists the file
(no staleness). Test: `tests/prep-record.test.mjs`.

`prepFor` gives no prep to a year-on-year title (the nowcast is month on month); the Macro desk shows the record's one line in the Week ahead's note (`#wa-note`).

## Nowcast against consensus on 2022-24 (20 Nov 2026, `research/edge/nowcast-vs-consensus`, pre-registered)
The question the forward record needs a year for, asked offline on the 36 US CPI releases of 2022-24: the veteran batch's
first-print ledger with the Cleveland nowcast dated the day before each release (`cpi-model-benchmark-inputs-2022-2024.json`,
`forecasts.C`; NOT an authenticated real-time vintage: `model_original_delivery_authenticated` false on all 36) joined by release
date to `council/consensus-history.json`. Lean = nowcast against consensus with `IN_LINE` 0.05; print to one decimal; a print on
the consensus is not judged; exact two-sided binomial against 50%; bar: 20+ judged, p < 0.05, above 50% in both 18-release
halves. A direction-of-surprise test, not a trade (no costs). **INCONCLUSIVE**: core CPI 8 of 13 judged (62%, p 0.58; halves
5 of 8 and 3 of 5); the nowcast leaned on 19 of 36 releases and 6 of those printed on the consensus. Headline (secondary, no
verdict) 5 of 12 (p 0.77). The lean was one-sided: 17 of 19 core leans were ABOVE the consensus, so "above" was the usual
state in those years, not that month's signal. `council/week-ahead.mjs` `PREP_STUDY` (a constant; the test compares it with
result.json) adds the study's sentence to the prep text of a core CPI row and `prep.study`; never on headline CPI or PCE rows.
Nothing live changed. Never quote 8 of 13 as the nowcast "working". Test: `tests/nowcast-vs-consensus.test.mjs`.

## Review of the 20 Nov macro work (20 Nov 2026)
A read-only review of the day's diff found six defects of wording or scoring, none a crash; all fixed. (1) `prep-record.mjs`: a
print ON the consensus is not judged (`hit: null`; core PCE printed on it in about half of past releases, so counting it a miss
would bias the rate). (2) `hard-data.mjs` `outcomeWords`: "Hike >25bps" / "50+ bps increase" read "a hike of more than 25 bp" /
"of 50 bp or more", never "a 25 bp hike". (3) `prepFor` and the record's `monthlyPrice`: the nowcast sits only beside an m/m CPI /
PCE price row (never income, spending, q/q, y/y). (4) the above / below gold record is shown on the core row only (the Red folder
study sorts by the core surprise). (5) the morning report files Fed events and auctions under the London day it is headed with.
(6) `dayRange` says "A typical day's move … close to close" (the desk label is "Gold, typical move") and, where a release-day
median is smaller, "measured over other years and as a median, so it is not comparable one for one". Also: only readings that
moved make a line (four at most; the report's nowcast moves only for a month with a release in the next week; a broken history
never stops the report), and the Sunday digest skips a Week ahead file that ended before today (preview up to 22 lines).
Test: `tests/macro-review-fixes.test.mjs`. Later the same day: the morning report shows the Fed's events and the note / bond auction results in London time (`daily-report.mjs` `nyUnix`: "19:00 London (2:00 p.m. New York)"), and a holiday's or early close's range line says "the typical figure comes from full trading days" instead of repeating the market note's "thin trading".
**Wording found in the browser check, same day**: the frame's levels line reads from the latest price ("Gold near $3,575 now ($3,607 at the
19 Nov close); above, $3,590 (13-week low, broken since the close)…"; it said "watch $3,590 above" under a $3,607 close); no nested
brackets in the top lines; the morning report's "Later this week" adds the high-impact US releases of the council's schedule the
calendar does not hold yet, instead of "No high-impact release…" before the weekend's calendar file.

## Macro brain audit: what the veteran's output got wrong, and the week-ahead additions (20 Nov 2026, "make the macro brain's output more correct and more useful for next week")
Today's council-data files (veteran.json, week-ahead.json, daily-report.json, redfolder.json) were read as a trader preparing for
the Thanksgiving week would, then each member was re-run on a copy of the data. No rule, size, trade, probability on the record or
strategist maths changed; veteran-calls / -ledger / -debates / -expectations are byte-identical on today's data. New output fields
are optional (macro-desk.html was not touched). Defects, each: what a reader saw, the cause, the fix.
- **The veteran batch never reached the live loop.** `council.yml`'s sparse checkout held `research/edge` and `research/proposals`
  but not `research/macro-veteran`, so on the live desk `cpiPilot` was null, `newsAhead` and the release cards' `batch` were absent
  ("The veteran reads the release ledgers"), "Your research, applied" showed only the four rule-book checks (no gold brief, funding
  map, Japan, positioning, China, NY Fed survey, CPI plan, news register), and the Red folder study had no batch first prints or
  model column. Every loader fails soft, so nothing warned. Fix: the folder is in the sparse checkout; a test reads every
  `new URL('../…')` and `from '../…'` of council/*.mjs against that list. **A council member that reads a repository folder needs
  it in council.yml's sparse checkout.** It reaches the loop with its next restart.
- **A Sunday stub was counted as a trading day.** OANDA's UTC daily candles carry a two-hour Sunday row (one row in six), and every
  count of rows was short of its label: "200-day average" $4,314 was the last 167 trading days (true $4,418), "13-week high" $4,443
  the last 10.8 weeks (true $4,697), "50-day (= the 10-week average)" $4,065 (true $4,106); the week / month calls' base rates and
  touch levels came from 5 / 20 ROWS (4.2 / 16.7 trading days) against due dates 5 / 20 weekdays on (levels too near, the 60% range
  too narrow); "over 4 weeks" was 3.3 weeks; the analogs' "first close after Friday" was the Sunday stub; the Red folder's day move
  of a Monday release was measured from the stub (49 of 748 rows change). Fix (`veteran.mjs` `tradingDays`, `foldBars`: weekend rows
  dropped from close series, a stub's high / low / open folded into the next weekday's bar; weekday holiday stubs stay): the display
  build, the resolution closes, the ledger and the Red folder read trading days at once. **The record build moves with the week of
  `TRADING_DAYS_FROM` 2026-11-21**: this week's calls were issued from raw rows and a second build would add a second set (ids carry
  the level) to the calibration sample. From then the base rates and levels of new calls are on true horizons (said here so a shift
  in calibration is not a surprise). The two issued ledger forecasts (0 resolved) resolve at the 20th trading-day close, as their
  own text says ("about 28-30 calendar days on"). Not changed: the strategist's and the score's own reading of the same rows.
- **"53% chance it is higher by 11 Dec"** read as odds against today's price; it was the month call set at the 13 Nov close on a
  close above $3,885, with gold at $3,575. Now, from `FAR` 2 % between the price and the call's level: "(at the 13 Nov close he put
  53% on gold closing above $3,885 on 11 Dec, base 57%; gold is now 8.0% below that level, so read the lean, not the odds)"
  (`summary.bias` + `level`, `from`, `gapPct`; the Week ahead's month-call line the same). Calls name their starting close by date
  ("(the 2026-11-13 close)", `outlook.week.asOf`), never "today's close" / "the latest close". The recorded p is never changed.
- **"No major release is scheduled this week"** was a 72-hour check. With no event in 72 h the sentence names the next top-tier US
  release on the council's schedule within 8 days (`nextScheduled`, `summary.next`: "next on the schedule: US PCE (Wed 25 Nov,
  13:30 UTC)"). The morning note's "No high-impact release is on the calendar for the next six days" (a Friday, PCE five days away:
  the calendar feed holds one week) now lists the schedule's releases through the Week ahead's `releasesOf` (never twice) and the US
  holiday; its heading is "The next six days".
- **Week ahead: "Gold near $3,607 (as of the 2026-11-19 close); watch $3,590 above"**: the levels are picked either side of the
  latest price ($3,575), the line quoted the close. Now "Gold near $3,575 now (last close $3,607 on 2026-11-19); watch $3,590 above
  (13-week low, traded through since that close) and $3,550 below".
- **Decided calls shown as open odds.** "Gold closes at or below $3,860 on some day by 20 Nov: 47%" three days after it closed
  there. `outlook.mjs` `callStatus` (display only, never recorded: a test) stamps each shown call `status` (`happened` with the date
  and close; else where the last close stands: on / off track, % away); the morning note prints "already happened: the 2026-11-17
  close was 3,849 (he gave it 47%)".
- **"Fails if … a weekly close below the 10-week average 4065"** with gold 11 % under it, and "real yield above 3.03% ends the
  real-rate support" while that channel already leaned against gold. The lines say what is already true ("gold is already below
  …: the tiebreaker is off until a weekly close back above it", "adds to the real-rate headwind", "the dollar is still rising").
- **One report, two ranks.** The gold COT rank read "53th percentile" in the channel and the digest (over the strategist's last 60
  reports, unlabelled) and "33rd percentile of 3 years" in the briefing. The channel names the 3-year rank when cot.json holds the
  same report (`S.cot.pct3y`), else its window; `S.cot.pct` stays the 60-week rank the research check reads and labels.
- **Releases without a country, "pending" for good.** `veteran.json.releases` showed "Employment Change · 25.2K" (Australia's) with
  no country, and every past release as "pending" (the calendar feed carries no actuals). `releaseCheck` returns `country` and,
  past the 48-hour first-print window, "no first print was captured …: no surprise is scored".
- **"29% before calibration" on an 18% hypothesis**, with calibration behind its gate (k = 1). `freezeHypotheses` showed the
  recorded claim and p beside the LIVE reading's `pRaw`, and the desk prints "before calibration" whenever the two differ. The
  record's own `pRaw` travels with it now (`freezeEventCalls` the same); the live reading keeps its own in `live`.
- **"Over 4 weeks" measured from the clock.** `research-watch.mjs` `chg` / `lchg` took the last observation against the value N
  days before NOW; FRED runs about two days behind (more over a US holiday), so "over 2 weeks" was 12 days and "over 4 weeks" 26.
  On 20 Nov the rule book's regime check read "10-year +7 bp over 4 weeks, 2-year +11 bp" while the veteran's channel said the
  2-year was +1 bp: a 16 bp day fell inside one window and outside the other. Both are measured back from the last observation
  now (10-year −6 bp, 2-year −1 bp). The real-yield insight says which number its z belongs to when the analogs' week-end frame
  differs from the 28-day change.
- **A failed rule given as an instruction.** The playbook's hot-print action ended "if gold closes up anyway, cancel any sell
  bias": the rule book's C5, which FAILED its own study (`rulebook-stress`: after such days gold fell more, n 12, t −1.04; the
  research card on the same page says "do not use it"). The action now says the rule failed and an up-close is not an all-clear.
Additions (display only):
- **The release ledgers reach next week** (`news-context.mjs` `scheduleOf`, `cpiPrintFrom`). `newsAhead` read the calendar feed,
  which holds one week and no actuals: on a Friday it said nothing of the PCE five days away, and its PCE point could never name
  the month's core CPI. The council's schedule fills the days the feed does not hold (once per kind and day), and the month's core
  CPI print comes from the Cleveland Fed file hard-data.mjs already fetches (`build({ hd })`, display build only): "Core CPI for
  October printed 0.30% m/m … went with core PCE near 0.24% (fit on 36 months, typical miss ±0.07 pp): a descriptive fit …". The
  Week ahead carries it on the release (`releases[].context`) and in its lines, beside the nowcast (+0.27%).
- **Holidays on the calls** (`glance.mjs` `holidaysBetween`, the ICT desk's CME calendar): `summary.holidays` and a closing
  sentence ("Holiday trading ahead: Thanksgiving Thu 26 Nov (US stocks closed, gold thin), early close Fri 27 Nov"),
  `outlook.holidays` for the calls' window with `due`. `session` says what a day is for a dated call: a shortened CME day prints a
  daily close and counts (Thanksgiving); on a full closure (Good Friday, Christmas, New Year) a call due that day is scored on the
  last close on file by then (what `resolveCall` does: the feed's thin stub candle on 25 Dec and 1 Jan, the close before on Good Friday). `addSessions` still counts weekdays: the week calls of 19 Dec fall due on 25 Dec.
- **A consistency guard** (`glance.mjs` `consistency`, `summary.check { ok, issues }`): a level "above" not above the price (or
  below not below), a lean that contradicts its own odds, odds quoted without their level once the price is 2 % away, a month call
  whose date has passed, a release named beside "no release", a macro SELL. A failed check withholds the sentence ("Summary
  withheld this run: its parts disagree (…)", the original in `withheld`); the parts stay for the desk.
- **Week ahead `days[].focus`** (`focusOf`, from fields the veteran already wrote): the two levels (once, on the first day), on a
  top-tier US release day his own real-yield and dollar lines, the dated calls and hypotheses due at that close, and what a holiday
  or early-close session means for them.
Sound, left alone: calibration stays k = 1 behind its gate (14 of 30 scored, 2 of 4 weeks); no macro sell anywhere; "tested" /
"failed" wording on the Week ahead's calendar rules matches each study; the Thanksgiving rules fall on the right days (pre-holiday
Wednesday, post-holiday Friday, gotobi the 25th); release times are New York local converted to UTC;
levels' freshness and broken-level wording (11 and 19 Nov). Known, not changed: two releases at the same minute with the same
title share an expectations key (a US and a Canadian "CPI m/m"); a call due on Good Friday names a day with no candle; the
strategist's own 20-row trend mean and base rates still read the raw rows (macro.mjs is outside this change).
Tests: `tests/brain-veteran.test.mjs` (14); changed on purpose: `tests/glance.test.mjs` (the no-event sentence),
`tests/daily-report.test.mjs` (the heading), `tests/veteran-fresh.test.mjs` (a call's `status` follows the fresh closes),
`tests/news-context.test.mjs` (the calendar-only path passes `schedule: []`; the `contextFor` call carries `hd`).

## Red folder surprise study (19 Nov 2026, from the owner's red-folder research note, test B)
`research/edge/red-folder-surprise/` (PREREGISTRATION.md committed first; `run.mjs`, RESULT.md, result.json). With the consensus
history, gold's first hour after US core CPI (2018 to Apr 2025, n 48) and payrolls (2022 to Apr 2025, n 35) split by the miss
against the calendar consensus (hot = gold down), HistData M1 from `council/event-base.json`. **FAIL** on the pre-registered
trade (T+5 to T+60 with the miss, after 0.03 %): −0.144 % in 2018-21 (n 24, t −2.03), −0.007 % in 2022-25 (n 59, t −0.11).
The reaction itself is real: the first 5 minutes went the way of the miss on 60 of 83 releases (p 0.0001); the release minute
to T+60 (not tradable) +0.33 % out of sample (t 4.01). The red folder study shows this as a prep line on CPI and payrolls
("know the side before the print; do not chase after it", `loadInputs().surprise`). Nothing live changed. Tests:
`tests/red-folder-surprise.test.mjs`.

## Two gauges of the macro rule book: VIX panic and the 2-year against the policy rate (19 Nov 2026, owner: "use the other documents too, keep going")
`research/edge/rulebook-gauges/` (PREREGISTRATION.md committed first; `run.mjs` fetches FRED VIXCLS / DGS2 / DFEDTARU / DFEDTAR
keyless, RESULT.md, result.json). Values known at the next weekday's close; gold OANDA daily, 2007-26. **A FAIL** (VIX at 40 or
above, 9 episodes: gold dipped every time, median about −4 %, but higher 60 sessions later in only 4 of 9; +0.98 % against
+1.80 % on all days). **B1 FAIL** (2-year more than 25 bp above the upper policy target, "hikes priced": +0.44 %, t −0.83).
**B2 PASS** (2-year more than 25 bp below it, "cuts priced": gold's next 20 sessions +1.76 %, up 67 %, n 241 weeks, t 3.05, Holm p
0.005, both halves positive) on about five easing cycles (12 runs, 9 positive): a tested lean of the same family as the Gold Macro
Score's falling-2-year driver, never a trading rule. The rule book's "double tightening" claim is untestable here (FRED's
high-yield spread starts in 2023). Live reading `research-watch.mjs` `policyGapCheck` (veteran passes `cache.release` DFEDTARU as
`policy`) in "Your research, applied" with the record beside it; it changes no score, call or trade. Tests:
`tests/rulebook-gauges.test.mjs`.
Same gauge on the yen (`research/edge/rulebook-gap-yen`, pre-registered 20 Nov 2026; `gapRows` / `testB` imported, run on 1 / USD/JPY):
**FAIL, 0 of 2** (B1 hikes priced → USD/JPY up t −0.67 the wrong way; B2 cuts priced → USD/JPY down t 0.04), 1,001 weeks 2007-26;
USD/JPY's next 20 sessions about +0.1 % in every class. The gauge is a gold lean, not a dollar one.

## Stress and reaction rules of the macro rule book (19 Nov 2026, owner: "keep going with the other documents")
`research/edge/rulebook-stress/` (PREREGISTRATION.md committed first; `run.mjs` reuses `rulebook-gauges`' FRED parser, known-at
rule and Newey-West t; RESULT.md, result.json). Five gold-overlay and event rules of the owner's rule book on FRED DGS2 / DFII10 /
VIXCLS / DTWEXBGS and OANDA daily gold 2007-26, outcome gold's next 20 sessions. **1 of 5**: C2 "stress exception" (real yield +25
bp in 5 sessions, VIX > 30, dollar lower) PASS on its count bar (6 episodes, 4 above, +3.05 % vs +0.60 %) but four are 2008-09:
consistent, not proven. FAIL: C1 "rescue setup" (2-year down > 30 bp in 2 sessions; 10 episodes, only 5 above), C3 "resilience"
(t 0.33), C4 "deleveraging, hold" (t 1.23, 13 weeks), C5 "gold up on a hawkish day cancels the sell bias" (the wrong way, t -1.04:
do not use it). Live check `research-watch.mjs` `stressCheck` (`STRESS` = the study's thresholds, a test compares) in "Your
research, applied" with the record; it changes no score, call or trade. Tests: `tests/rulebook-stress.test.mjs`.

## Blow-off veto on the Gold Macro Score (19 Nov 2026, owner: "there are still other documents I've sent you … how to predict or increase the chances to be correct")
`research/edge/blowoff-veto/` (PREREGISTRATION.md committed first; `run.mjs`, RESULT.md, result.json). The owner's macro rule
book's blow-off veto (no new gold BUY when gold is > 15 % over its 50-day average, > 20 % up in 20 sessions or > 10 % up in 7;
the implied-volatility clause left out, no history on file), tested on the score's own weekly reading (the council's
`macroscore.mjs` drivers, parity with `goldMacroScore`), 2007-24 = data the veto was not fitted to. **FAIL**: 1 of 177 BUY weeks
flagged (it did better), the long-or-flat Sharpe no better (0.343 / 0.338); the 2025-26 blow-offs peaked mid-week, no Friday was
flagged. Reported after the result, descriptive: on the 16 DAYS it fired in 2007-24 (7 episodes) gold averaged −1.3 % over the
next 20 sessions (+0.5 % on all days). Live check `research-watch.mjs` `blowoffCheck` (`BLOWOFF` = the study's `VETO`, a test
compares them) in the Macro desk's "Your research, applied", with that record beside it; it changes no score, call or trade.
Not testable from the repository: the rule book's exhaustion veto (sells only; the score never sells), headline-spike veto (no
headline history) and priced-event veto (no FedWatch history). Tests: `tests/blowoff-veto.test.mjs`.

## Veteran's calls (8 Nov 2026, owner: week and month predictions with a % chance, plus a summary of the registry data)
`council/outlook.mjs` (called from `council/veteran.mjs` build → `veteran.json.outlook`): dated gold calls for 5 and 20 trading days
(close above today, near / stretch touch levels, middle-60% range, big move, DXY direction). Each p is gold's 10-year empirical
frequency for that horizon plus the council tilt (veteran ledger probability − base rate, carrying the strategist's Gold Macro
Score; half for the week), clamped 5–95%. `digest` turns the observed channels into a plain read with limits and lists what is
not observed. Macro desk: "The veteran's calls" card and "What the pros' data says right now" in Close to the source.
Tests: `tests/outlook.test.mjs`.

## COT positioning desk (8 Nov 2026, owner: COT per pair, week-to-week change, a small fundamental edge)
`council/cot.mjs` (council.yml, every macro round; CFTC fetch cached 12 h in `macro/cot-raw.json`) → `macro/cot.json`: per market
(gold, silver, EUR, GBP, JPY, AUD, NZD, CAD, CHF, NQ, ES) speculators' net (TFF leveraged funds; Disaggregated managed money for
metals), week and 4-week change, trader counts long/short and their change, open interest, 3-year percentile. Two pre-specified
signals are tested on council daily prices since 2020 from the first close after the Friday release: `extreme` (contrarian at
90th/10th pct) and `flow` (follow a 1.5-sd weekly change), 5 and 20 days. Edge = n≥15, hit ≥ base+8 pts, t≥2; otherwise the page
says "no tested edge yet". Fields are matched by pattern (sandbox cannot reach CFTC; `src` logs the keys if parsing fails).
Macro desk tab "COT positioning". Tests: `tests/cot.test.mjs`. Paper only. Returns start after report date + `RELEASE_LAG` (6) days: holiday weeks publish on Monday (9 Nov audit).

## Veteran's calls: track record and COT calls (9 Nov 2026, owner: "keep improving our veteran macro")
Every dated call now carries structured fields (`asset`, `kind`: closeAbove / touchUp / touchDown / range / bigMove / pairUp /
pairDown, levels, `by`). `callsLedger` (council/outlook.mjs, run from veteran.mjs) records each call once in
`macro/veteran-calls.json`, resolves it on the daily closes after its date and scores it (hit, Brier); `callsScore` gives hit rate vs
expected, Brier and high/low-probability bands. `cotCalls` turns COT signals that passed the desk's test (macro/cot.json, edge true)
into dated pair calls at the tested hit rate (clamped 50–75%). Macro desk: COT calls and the track record under the veteran's calls.

## The veteran's briefing (9 Nov 2026, owner: "he needs to give us key insights and near-inside information, and he needs to make hypotheses with some base from what happened in the past, levels of the price, and what he knows")
`council/briefing.mjs`, built by `council/veteran.mjs` → `veteran.json.briefing`. "Near-inside information" = early, careful
reading of PUBLIC data only (COT, funding/stress gauges, central-bank wire and calendar, expectations captured before releases,
real yields, the dollar); `PUBLIC_ONLY` says so on the desk. Deterministic, no fetches. Parts: `insights` (3-6 ranked by how
unusual each reading is vs its history (analog-frame z), release proximity, COT stretch; each with evidence text / as-of /
source, why for gold, dollar and majors, what would change the view); `findAnalogs` (weekly Friday fingerprints since 2007:
DFII10 and DGS2 4-week change from `cache.score.fred` weekly + recent daily, DXY 4w, gold 4w, gold vs 10-week average, vs 52-week
closing high, place in 13-week range, S&P 20-day realized vol as the VIX stand-in; every series is cut at `now` first; outcomes
from the first close after the analog Friday; picks ≥ 6 weeks apart, ≥ 13 weeks before now; similarity 1/(1+RMS z distance);
descriptive, not a tested edge; COT is not in the fingerprint (history only since 2019)); `levelsFor` (last complete week and
month high/low, 20/50/200-day, nearest swing high/low (3 bars each side, 90 sessions), 13-week high/low, round numbers, the
outlook's 60% ranges, analog medians; DXY on closes); `hypotheses` (H1 week race: nearest structural level ≥ 0.4% away reached
before the guard on the other side, side chosen by how far the analogs move the all-weeks frequency; H2 every close inside last
week's range; H3 DXY 20-session direction). p = analog frequency shrunk toward all weeks (`SHRINK` 10 pseudo-cases) + half the
council tilt for gold, clamped `P_CLAMP` 10-90%. Recorded via `callsLedger(..., { extra })` with id `hyp:<weekKey>:H1..3` (the
week's first version is kept; `freezeHypotheses` shows the recorded one with the live reading beside it); new kinds
`firstTouchUp` / `firstTouchDown` (with `guard`) and `stayInside` in `resolveCall`. Desk: "The veteran's briefing" card on top of
macro-desk.html (`#c-brief`, `renderBrief`). Tests: `tests/briefing.test.mjs`. Paper only.

## The veteran at a glance, self-calibration, what changed (9 Nov 2026, owner: "be the best of all time veteran, more visual, simpler")
`council/glance.mjs` (built by `council/veteran.mjs`): `summary(v)` → `veteran.json.summary`: one plain sentence ("This week: …"), the
bias meter (his month "closes above today" call vs its 10-year base rate: supportive / against at ±`LEAN_PTS` 3 points, else neutral;
confidence from the tested score's conviction, one step lower into an event; channel tally), the event that matters most (the
briefing's `event` insight, which now carries `event: { title, country, at, consensus, previous, goldMovePct }`) and the two levels
to watch (`nearestLevel` above / below, ≥ 0.4% away). `snapshot` / `archiveWeek` keep one compact briefing per week (latest run of the
week, `KEEP_WEEKS` 26) in `macro/veteran-briefings.json`; `briefDiff(previousOf(...), snap, calls)` → `veteran.json.changes` (bias,
gold price, insights new / dropped / lean flips / rank jumps, structural levels moved ≥ 0.1% matched without dates, last week's
hypotheses with their outcome from veteran-calls.json). `council/calibration.mjs` → `veteran.json.calibration`: every scored call
(dated, COT, hypotheses, the weekly ledger) binned by stated % vs came true (10 bins, Wilson 95%), Brier vs each call's base rate,
and one pre-registered adjustment p' = base + k·(p − base): k = Brier-optimal slope on the RAW probabilities with a prior `PRIOR`
0.3 toward 1, clamped `K_BOUNDS` 0.25-1.5, and exactly 1 until `MIN_SCORED` 30 calls are scored over `MIN_WEEKS` 4 due weeks. It is
computed in `run()` from the record before today's calls (no look-ahead) and applied to the outlook calls, COT calls and hypotheses
(each keeps `pRaw`; calls carry `baseP`, recorded in veteran-calls.json); the weekly ledger forecast keeps its own method. It cannot
fix base rates that are themselves off (`inTheLarge` shows that). No rule, size or trade changes. Desk (macro-desk.html), progressive
disclosure: `#c-glance` (sentence, meter, event, levels, "Public data only") → `#c-changes` + `#c-calib` (SVG reliability chart) →
`#c-brief` (insights as tap-to-open rows, hypotheses with big %, levels and analogs folded) → the calls (`#c-calls-d`, folded) →
`#deep` "The discussion and the data" (strip, member cards, tabs; open state in localStorage `mdDeep`). Tokens `--gold`,
`--gold-ink`, `--neutral-strong` per theme; every colour has a word beside it. Tests: `tests/calibration.test.mjs`, `tests/glance.test.mjs`.

## The veteran's event playbook (9 Nov 2026, owner: "be the best of all times veteran", "keep improving all the bits")
`council/playbook.mjs` (pure, no fetch; built by `veteran.mjs` → `veteran.json.events`, `eventsRecord`): one card per red-folder
release on the strategist's calendar within `WINDOW_H` 72 h (kept `KEEP_H` 12 h after the print), same time + country grouped
(Core first). Expectations: the consensus `captureExpectations` froze before the release, the forecast cluster only where the
repo has one (the batch's CPI pilot 0.255% and its captured Cleveland core nowcast 0.21%, `cpiPilot().comparator`), range n/a.
Hot / in-line / cool rows (the strategist's `rule`, Fed path, dollar, gold, the action: act after the release, not before; a ¼
starter after the first hour on a retest, the skill's rule G; funded accounts flat). History: `council/event-base.json`, built by
`node research/edge/event-reaction/build.mjs <council-data>` from HistData M1 gold + dollar index (86 CPI 2018-26, 51 NFP and 34
FOMC 2022-26; CPI 2018-21 dates spike-checked, 15 dropped), split by the dollar's first 5-minute read (±`READ_PCT` 0.05%, not a
consensus surprise) and, CPI 2022-24, by the core print vs the Cleveland nowcast; the release-day move from the daily closes at
run time; rows and days cut at `now`. The one pre-registered test (CPI T+5→T+60 follows the dollar's read) FAILED (34/73, p 0.76),
so every figure is labelled "Descriptive, not a tested edge". HistData clock: the files are UTC−5, and UTC−4 while Europe is on
summer time, and New York time in 2018 (`council/histdata.mjs`; see "Research candle clock" below), not "EST without DST" all year. The call: P(gold's release-day UTC close
> the prior close) = past same-type release days shrunk (`SHRINK` 20) to every weekday's 10-year up-rate (`baseP`), band 30-70%,
calibrated, issued only before the release, one per day (`evt:<date>:gold:dayUp`), recorded once via `callsLedger`, scored by the
new `dayUp` / `dayDown` kinds in `resolveCall`; calibration source `event`. Desk: `#c-next` under the glance (countdown UTC + local,
expectation scale, scenario table, strip of past first hours, folded detail). Tests: `tests/playbook.test.mjs`. Paper only.

## Macro desk calm pass (9 Nov 2026, owner: "more simpler", "more visual", "keep improving all the bits")
macro-desk.html reads as one story, each a `<section class="story">` numbered by a CSS counter (a hidden section leaves no gap) and
hidden by `syncStory()` when none of its cards has data: 1 This week (`#c-glance`, "What changed" folded inside as `#c-changes`) →
2 Next release (`#c-next`; the three cases in one row, the full hot / in-line / cool table in its detail fold) → 3 Why (`#c-score`
path beside its drivers, then `#c-ins` key insights) → 4 Where price sits (`#c-ladder`) beside 5 What he expects (`#c-brief`
hypotheses; his dated calls `#c-calls-d` and the analogs folded) → 6 Track record (`#c-calls` hit rate over time, `#c-calib`) →
7 The detail (`#deep`, unchanged). Card anatomy: `.c-t` title, `.c-take` one line, the chart, `details.fold` (44 px summary).
Tokens `--s1..--s6`, `--fs-xs..--fs-2xl`, `--well` (inner tiles have no border); chart colours: gold = his number or the series,
ink tick = base rate, green / red = up / down with a word or glyph. `#toc` sticky section chips (≥ 900 px, aria-current via
IntersectionObserver). `#stamp`: "Updated N min ago", or "Stale: last update …" when the older of forecast.json / veteran.json is
over `STALE_MIN` 90 min (red over `OLD_MIN` 6 h). COT tab: the pre-registered study's verdict in words (`#cot-edge`: failed
overall, the markets with a passing cell, "no tested edge" for the rest) and a tag per gauge from `edgeStatus` / `edgeText`.
No council logic changed. Tests: tests/macro-visual.test.mjs (calm pass).

## Macro desk: design pass on the newer sections (20 Nov 2026)
macro-desk.html only; display only, no number, probability, claim wording or council logic changed. Found by measuring every drawn
text and control (size, contrast against its composited background, touch size, overflow, layout shift) at 1440 and 390 px in
dark / light / midnight with every section and fold open. Fixed, in the page's own tokens:
- **Week ahead**: in "The frame for the week" the detail lines ran into each other ("…Fed decisionKalshi: … 4%Polymarket: …":
  `.wa-r` was a block only inside a day); it is `.wa .wa-r` now. Day tiles are wells with no border (they were bordered boxes in
  a card), their title weight 600; verdict chips are the colour on its 14 % tint over the panel (they were outlined; the plain
  soft tint over a well gave 4.26:1 in dark); "The study" is 44 px on touch (was 16 px).
- **Red folder study**: the up / down moves read `--buy` / `--sell` (they read undefined `--up` / `--dn` with hex fallbacks,
  3.1-3.7:1 on dark and midnight); small print and the caption are `--ink-faint` instead of `opacity` (4.37:1); "Show all n
  releases" sits on its own line (it floated right over the note); on a phone the eight tabs are one row that scrolls inside itself (they wrapped to two rows of two-line labels),
  and the chosen tab is brought into view with the row's own `scrollLeft`, never `scrollIntoView` (it would move the page).
- **Daily reports**: tab labels never wrap ("World economy" broke in two on a phone); the Summary box is a plain well with a
  sentence-case label (it had a 3 px accent stripe and an uppercase label reading an undefined token); the report text keeps a
  measure of 88 characters (lines ran 1,330 px wide at 1440).
- **Your read**: the "Market by market" table scrolls inside its box on a phone and now keeps the market column in place.
- **The detail**: source links (16 px tall) and veteran library documents (42 px) are 44 px on touch.
- Four dead literal fallbacks on defined tokens (one the old gold `#e3b341`) and three undefined tokens (`--accent-ink`,
  `--ink-2`, `--up` / `--dn`) are gone.
Rules to keep (block "Design pass (20 Nov 2026)" right before the simple phone view's block; that block got nothing new):
every colour is a token this page defines, never `var(--x, #hex)` and never `opacity` to dim text; a tile inside a card is a
well without a border; a chip is its colour on `color-mix(in srgb, <colour> 14%, var(--panel))`; a tab label never wraps; a
table that scrolls sideways keeps its first column sticky. Measured after: 0 texts under 12 px, 0 under AA, no sideways scroll,
layout shift 0.002-0.003 (1440) and 0 (390) in all three themes. Left: the level ladder's focusable chart rows are 33 px tall
on touch (a chart row, tooltip only); older parts still use 12.5 / 13.5 px sizes off the spec's scale; with every file
unreadable the stamp says "No macro data yet: the council has not written its files." (wording, not changed here).
Test: `tests/macro-design-pass.test.mjs`.

## Macro desk: simple phone view (11 Nov 2026, owner: "On the mobile there's too much, we need a simpler version for the phone")
macro-desk.html only; display only, no number, probability or claim wording changed. On a screen up to 640 px the page opens in
its simple view: the head script sets `html[data-phone="simple"]` before the first paint unless this device chose the full view
(localStorage `ms-phone` = `full`; `window.msPhoneView(v)`, event `ms:phone`). Key, attribute and the switch's wording
("Phone view: Simple | Full", `#ps-sw`, foot of the page, phones only) are the Desk's, so one choice covers the site.
Measured at 390 x 844 on the 11 Nov files: 8.9 screens → 1.9, 1,357 words → 282, 6 charts drawn on load → 1.
- **First screen = the glance alone** (`#c-glance`): bias with the meter, the chance against its base and "Confidence …"; the
  event; the two levels with the price now. Three plain rows in one card (no boxes in a box). The stale stamp (`#stamp`), the
  stale-levels notice (`lvStale`) and "broken since the close" stay on it in words. Behind `#g-more` "The week in one sentence,
  and more": the sentence (`.g-sent`) and the lines marked `gx` (channel tally, the playbook link, where the levels are from,
  the daily-close line, the long form of "Public data only"). The page lede is hidden; "paper only" stays in the section header.
- **Sections 2 to 6 fold** (`section.story.sfold`: Next release, Why, Where price sits, What he expects, Track record) to the
  title and ONE line (`.st-go` button in the header, the whole row is the target; `.st-one`), and open on tap. The line is
  COPIED by `syncOne()` from what the open card already prints (`#nx-take`, `#sc-top`, `#ld-take` with the `#ld-stale` notice in
  front, `#hyp-take`, `#calls-take` / `#calib-take`), less the parts wrapped in `.tk-x` (chart legend words, the level list the
  glance already shows): never a number or a sentence of its own. A section with no takeaway shows its sub-label instead.
- **Charts**: a folded section has no width, so `draw()` leaves its charts undrawn (cheap); `foldSet(sx, true)` calls
  `redraw(sx)` on EVERY opening, `ms:phone` (switching the view) redraws all, resize as before. The 11 Nov "blank on first
  load" order (show the story, then `redraw()`) is unchanged and pinned. An address like `/macro-desk#s-price` opens that
  section and goes to it.
- **The detail** stays last and folded: in the simple view a stored `mdDeep = 1` is not restored on load (desktop and Full
  still restore it). The section chips (`#toc`) stay desktop-only.
- **Full view** is the phone page as it was plus the switch: every rule of the simple view sits in one
  `@media (max-width: 640px)` block at the end of the sheet and, the switch apart, under the attribute. Checked by comparing
  every visible element's box, font size, colour and text before / after at 1440 (three themes), 768, 641, 390 Full, 360 Full
  and signed out: identical but for four wrapping spans (`gx` / `tk-x`, same text in the same place) and the switch.
- Not simplified: the content of an opened section (it is today's card), and the detail once opened (many screens: the
  discussion, sources, COT, ledger, library are reference reading).
- Tests: `tests/macro-visual.test.mjs` (simple phone view: three tests). `scripts/audit/smoke.cjs`: on the phone, as a member,
  every folded section is opened and each chart in it must be drawn at its host's width (fails with "folded section opened: …").

## Macro desk: Your read, today / this week / this month (18 Nov 2026, owner: "we don't need 'check a trade', find ways to be able to use it daily weekly and monthly")
Display only, `macro-desk.html` section 2 `#s-plan` / `#c-plan` (`sfold`, folds on the phone; TOC chip "Your read"). It replaced the
same day's "Before you trade" (its Check-a-trade form, `MD_CHECK` and `tests/macro-trade-check.test.mjs` are gone). One switch
(`.pl-tabs`, Today | This week | This month, arrow keys; localStorage `mdPlan`, a display preference) over what load() already has
(forecast.json, veteran.json, cot.json); nothing else is fetched and nothing is computed as a new forecast.
- **Today** (`MD_PLAN.day`): per market the strategist's lean (pUp ± 0.03), a normal day as ± % AND as a price range around the price
  now (gold: the strategist's latest mark), "1.7x usual" from `volRatio` >= 1.3, the next release in 24 h that reaches it (Wait within
  an hour), positioning (COT 3-year percentile, crowded at 90 / 10, the yen inverted); gold's nearest levels above and below the PRICE
  NOW from `briefing.levels.gold.list`; the mood (VIX, curve, markets moving more than usual).
- **This week** (`MD_PLAN.week`): the veteran's week calls (`outlook.week`, stretch calls left out) and hypotheses (`horizon: 'week'`,
  with "Wrong if"), each as his % beside the base rate; the header names the close they were issued from (`outlook.anchor.asOf`:
  "today's close" inside a call means that close); the week's levels (kind `week`, week `range60`), releases over 7 days (veteran
  cards + the strategist's playbook, once each), `changes.items`, the Gold Macro Score now against last week (`hist`), positioning
  with the week's change in net contracts.
- **This month** (`MD_PLAN.month`): month calls, month hypotheses, the dollar's calls apart, the slower levels (month extremes,
  averages, the quarter's range, month `range60`), the last 8 weekly Gold Macro Scores, and the record so far (calibration n of
  `need.scored`, "too few to judge" until then; the weekly ledger's issued / resolved).
- Every view's first line (`#pl-take`) is the folded header's line (`syncOne`). Wording: "Leans, not calls", never an edge or advice.
- **More useful (18 Nov 2026, owner: "keep improving it make it more useful")**: every week / month call and hypothesis shows where it
  stands NOW (`MD_PLAN.status`: the price now, gold = the strategist's mark, the DXY = `regime.dxyProxy`, against the call's level;
  On track / Off track / Open with the distance; a race read by its geometry, not its kind's name) and the daily closes left
  (`daysLeft`: weekdays' 22:00 UTC closes still to come, today's included until it is in); a note says the record is scored on daily closes, not this reading. Today adds the next release's
  hot / in-line / cool cases (`nextRelease`, from `veteran.json.events` scenarios, its own "not a tested edge" label). "Copy as
  text" (`#pl-copy`, `MD_PLAN.text`) puts the open view on the clipboard as plain text with the same honesty line.
- **Found and fixed on the way**: `council/veteran.mjs` `freezeHypotheses` showed the recorded claim with the LIVE reading's kind,
  base and "Wrong if" when the two differed (18 Nov: H1 read "closes at or above $4,000" with kind `firstTouchDown`, H2 "between
  $3,853 and $4,149" with "Wrong if: outside $3,800-$3,900"). Display only: scoring reads the ledger, which was right. Now the kind
  and base come from the record, "Wrong if" is rebuilt from it (`invalidOf`), and the live why / Wrong if go to `live`.
  Tests: `tests/macro-plan.test.mjs` (runs the page's pure block), `tests/macro-visual.test.mjs` (six folding sections).

## The veteran's closes are as fresh as the strategist's run (11 Nov 2026)
Found mid-week: the Macro desk said "Last close 2026-11-06" and "Watch $4,100 above and $4,045 below" with gold near 4,030.
Cause: `veteran.mjs` `run()` read its closes only from the weekly candle cache (`research/daily/<key>.json`, Saturdays); the
strategist's "this run's closed days" extension (9 Nov) lived only inside `scoreSeries` for the Gold Macro Score and was never
written anywhere the veteran reads. Display / freshness only: no probability, calibration, rule or trade maths changed.
- **Hand-over** `macro.mjs` `handDaily` → `macro/cache.json` `daily: { src, days: { <cache key>: [[dayStart, o, h, l, c]] } }`
  (`HAND_KEYS`: xau, the five DXY pairs, spx500, nas100; last `HAND_DAYS` 30): COMPLETE UTC days only (never the forming
  candle: a level must not move intraday), only when the run's candles are OANDA's (a Kraken fallback has another price
  basis), a failed fetch keeps the last good days, no timestamp. `veteran.mjs` `extendDaily` appends them after the cache's
  last day only when they reach back to that day AND agree with its close (same feed, no gap: the ledger counts rows), cut
  at the veteran's `now`; otherwise the cache is used alone. The veteran still fetches nothing. `veteran.json.closes` says per
  market how far the cache went, how many days were added, or why none. xag / audusd / nzdusd are not fetched by the
  strategist: their COT calls are resolved from the weekly cache as before. The handed candles are the candle cache's own
  (1,396 overlapping gold days compared, identical).
- **The record keeps its weekly cadence** (`veteran.mjs` `run`). Rule: everything RECORDED (the dated week / month calls,
  the COT calls, the hypotheses, the weekly ledger forecast, the debates, the event calls) is built, by the unchanged
  pipeline, from the closes BEFORE the start of the current Saturday-based week (`weekKey`): exactly what the candle cache
  held after Saturday's refresh, which is what every record so far was built from. So the anchor is the last Friday's
  close, the due dates and ids (`asset:kind:level:by`) are the ones main wrote, and one set is added a week whatever day
  the week's first run falls on (a "range" call can still be re-issued when the council tilt moves its bounds: the id rule
  as it was). The DISPLAY is a second `build` on the fresh closes with `keep` = the recorded outlook and ledger view:
  last close, levels, ladder, glance, analogs move daily; "his dated calls" are the recorded ones (`outlook.anchor` says
  from which close; the desk prints it) and a recorded hypothesis shows today's reading beside it through the existing
  `freezeHypotheses` `live`. Results are read from every complete close, so they arrive on the day they are due instead of
  after Saturday. Never issue the dated calls from the fresh closes: daily overlapping calls would fill the calibration
  sample (its pre-registered 30 calls / 4 weeks gate, the Wilson bands) with correlated records and cut the 600-record
  ledger from about nine months to seven weeks.
  Proof: on the real council-data files of 11 Nov, main's code and this code (with the hand-over) write byte-identical
  `veteran-calls.json`, `veteran-ledger.json`, `veteran-debates.json` and `veteran-expectations.json`; on the two-week
  fixture (`tests/fixtures/vet-fresh-fixture.mjs` `simulate`) both write the same 54 records, pinned in
  `tests/veteran-fresh.test.mjs` by count and by a hash of every id, issue date, level, due date, p, pRaw and baseP taken
  from main's own code, with the same 8 scored calls and the same calibration block.
- **`resolveCall` waits for the data**: a call is scored only once the closes on file reach its date. This changes the
  outcome only for a candle file that ENDS before the call's date (it used to be scored on the file's last day); on a
  file that reaches the date the result is what it was.
- **Honesty** (`glance.mjs`): `closeAge(asOf, now)` = weekday sessions fully ended since the close, skipping full-closure
  days of `datacheck.mjs` `usHolidays` (no second calendar) → `fresh { asOf, sessions, stale, text }` on each level block:
  "as of <date> close", or "Stale: last close <date>, <n> trading days ago" from one missed session. `markOf(fc)` = the
  strategist's latest gold price (`assets.gold.last` at `fc.at`, OANDA only); `markLevels` stamps `mark` and `crossed: true`
  on every level between the close and that price; `watchLevels` then picks the two levels either side of the PRICE, tags a
  crossed one, and `broken` names the level that was the one to watch at the close. When the price is past every level on file on a
  side (19 Nov 2026: gold 3.7% under the close), that side is the next $50 round number beyond the price, `made: true`, labelled
  "price is under every level he tracks" (the rule of "Your read"); never added to the list. The sentence says "Gold has traded below
  $X (label) since the <date> close and is near $Y". None of it is read by a hypothesis or a call (`nearestLevel`'s `ref`
  argument is display only; a test pins that hypotheses, calls and level prices are the same whatever the latest price is).
- **Desk** (macro-desk.html): `lvFresh` / `lvStale` / `hmUtc`; the glance tile, the ladder (`#ld-stale`, a hollow dot for
  the latest price, "broken since the close" on crossed rows, next above / below from the price) and the level table.
  An older veteran.json without the fields reads as before.

## The macro rule book's Donchian swing rule (20 Nov 2026, `research/edge/macro-donchian`, pre-registered)
The rule book's execution layer (close beyond the 20-day channel with EMA20 / EMA50, stop 2 ATR, out after 5 days; "longs only,
full size when the Gold Macro Score > +0.25"), on OANDA spot gold 2007-26 net of 0.0001 a round trip and long financing.
**FAIL**: longs +0.082R a trade (n 170, month t 1.35; the book quoted +0.24R before costs on futures), no better than random
longs in the same up-trend (placebo median +0.078R, 95th percentile +0.152R): it is gold's drift. Score > +0.25 wins more often
(60 % vs 46 %) but the R a trade is the same (+0.083 vs +0.080, t 0.02). Shorts −0.005R. Nothing live changed. Test:
`tests/macro-donchian.test.mjs`.

## FRED studies of 24 Nov 2026 (owner allowed fred.stlouisfed.org; "keep doing studies … new combinations")
Four pre-registered studies (each PREREGISTRATION.md pushed alone first), all **FAIL**; nothing live changed, no rule proposed.
- `fred-gauges` (0 of 7): weekly, next 20 sessions, 2007-26, Newey-West t, Holm. Net liquidity rising (WALCL − WDTGAL − RRP) → gold
  t −0.97, S&P t 1.62; NFCI tightening → gold t −0.49, S&P t −1.76; jobless claims rising → gold t 0.20, USD/JPY t −1.50; double
  tightening (real yield +25 bp in 4 weeks with the Baa spread wider; 40 weeks) → gold t −0.40, opposite signs in the two halves.
- `fred-gauges-2` (0 of 5): policy-uncertainty spike → gold t 1.65 (+1.16 % against +0.34 %, both halves positive, not significant);
  breakevens rising → gold t 0.24; St. Louis stress rising → USD/JPY t −1.64, S&P t 0.49; steepening after an inversion → gold t 1.28
  (14 episodes).
- `vb-fred-regime` (0 of 5): the gold and USD/JPY breakouts (T1, `vb-vol-regime`'s harness, gate reproduced) split by a gauge known
  the day before (GVZ above its 20-day mean, policy uncertainty, real-yield moves; VIX, 2-year moves): largest Welch t 0.72.
- `vb-rate-side` (0 of 2): a breakout WITH the rate trend against one AGAINST it: gold with falling real yields +0.065R (Welch t
  1.14), USD/JPY with a rising 2-year −0.027R (t −0.49).
The breakouts stay flat 1R with no macro gate; do not test another FRED gauge on these trades or these weeks without a new reason.
Local reruns: `run.mjs fetch <dir>` (FRED + `git show` of the candle cache), then `run <dir>`. Tests: `tests/fred-gauges.test.mjs`,
`tests/fred-gauges-2.test.mjs`.

## Financial Times headlines and the news wire (5 Dec 2026, owner: "Can u add financial times for the macro", then "find free news api for u", all four sources chosen; docs/owner-decisions.md item 68)
- **Read by the strategist** (`council/macro.mjs` `PRESS`, `GDELT_URL`, `FINNHUB_CATS`, `MARKETAUX_SEARCH`), at every run:
  - free RSS feeds, keyless: the FT (global economy, markets), CNBC economy, MarketWatch top stories, BBC business, Guardian
    economics, FXStreet news. Kitco publishes no feed of its own and is not read;
  - GDELT DOC 2.0, keyless: one call, the last day of English world news on gold, the Fed, inflation, central banks, yields and
    the dollar (`parseGdelt`; a rate-limit text answer is no items);
  - with a free key (decision 68, GitHub secrets `FINNHUB_KEY`, `MARKETAUX_KEY`, passed by `council.yml`'s loop step): Finnhub's forex
    and general news (2 calls), Marketaux (1 call, 3 stories on its free plan, with a sentiment score). Without its key a source is
    skipped (`news:Finnhub` / `news:Marketaux` in the run's sources); a key is never in a source line or a stored link.
  Each source has its own key in the run's sources (`rss:…`): a failed read is a note in the data health. Headline, link and time
  only: the FT's articles are behind its subscription (rule 5); the owner's own FT subscription is not used.
- **Kept apart from the central-bank wire**: `data.press` → `forecast.json` `press` (`pressList`: the last 3 days, newest first, one
  row per story by link or title across all sources, at most four rows an outlet, at most 24, http(s) links only). `fc.news` stays
  Fed / ECB / BoJ only, so a busy news day never pushes a central-bank item out and a headline never sets `policy`.
- **Shown**: the daily world report's "What happened (last 30 hours)" adds up to five headlines after the central banks, one an
  outlet first (`council/daily-report.mjs`); the Macro desk's "The detail" has a "News wire" list (14 rows, outlet, "via GDELT" etc.,
  the Marketaux score) beside "Central-bank communications", and the sources list names them. No rule, score or call reads a
  headline. Tests: `tests/macro-news.test.mjs`.

## Macro desk: three groups, a goal and an action on each section (5 Dec 2026, owner: "make the macro more organised and direct, with intended goal and action")
- The page is three numbered groups: **1 Now · decide** (This week, Next release, Your read, Daily reports), **2 Ahead · plan**
  (Week ahead, Red folders, Where price sits, What he expects), **3 Evidence · check** (Why, Week in review, Track record), then The
  detail and the tabs. The section menu (`nav.toc`) follows that order; a `.tg` link starts each group.
- Each section's header is followed by `p.st-goal`: **Goal** (what the section is for) and **Action** (what to do with it). The page's
  lede says the page's own goal.
- This week's glance carries a "What to do" list (`#g-act`): the next release within 24 h (open nothing new just before it, act on
  the reaction after the print), the bias line, the two alert levels, and the note that none of it is a tested edge (paper only).
- On a laptop the sections of groups 2 and 3 open folded (`data-dfold`: header, one line and the goal / action stay); a click or a
  `#s-…` link opens them. The phone's simple view folds as before. The page is about 4,900 px tall at 1366 px (was about 12,000).
- Tests: `tests/macro-visual.test.mjs` pins the new order; `tests/macro-plan.test.mjs` slices up to the Daily reports.

## Macro desk look pass (5 Dec 2026, owner: "aesthetically the macro is the weakest one")
Display only, in `macro-desk.html` ("Look pass" block); the Desk's Home anatomy.
- A large title with the page's goal under it (72 characters a line at most), then the updated line.
- The three groups are the page's headings (a ringed number, a 24-32 px title, the line under it). The sections and the menu
  chips no longer carry a number of their own, so the page counts once.
- Goal / Action in sentence case (Goal in ink, "Action →" in the gold ink), not small capitals.
- The glance's three columns sit flat in their card, split by a hairline (a line between them on a phone). The shared card look
  in `assets/soft.css` had made them blurred cards inside a card. "What to do" is numbered steps on a gold-tinted panel.
- The morning report runs in two columns from 1100 px (an item never splits across them).
- From 761 px a folded section is one panel: its title row and its goal / action line together; folded panels sit 16 px apart.

## Macro desk: the opened sections (5 Dec 2026, owner: "keep improving it")
- A folded section opens from its whole row: the title and the goal / action line, not only the one-line summary under the
  title (a click that selects text, or lands on a link or button, does not toggle). Open, its title row is a plain heading again
  with its chevron to fold it; on a phone the empty summary button no longer leaves a 40 px band in the title box.
- No card inside a card: the week's days (Week ahead, Week in review), the key insights, the hypotheses, the two nearest levels
  and the public-data note are rows split by a hairline. From 901 px the Week ahead reads as a calendar (the day and its line on
  the left, the plan on the right), and the first column of the Week in review and Your read tables no longer sticks (a pinned
  cell showed as a white block on the see-through card); it still sticks where the table scrolls.
- The Fed calendar's double-escaped numeric entities ("December 8 - 9&#10;&#10;Press Conference") are decoded:
  `council/hard-data.mjs` `unesc` for new files, the page's `unent` for files already written. Test: `tests/hard-data.test.mjs`.

## Macro desk: words and the release plan (5 Dec 2026, owner: "keep improving it")
- The daily report cut long lines mid-word ("What traders pay on a predic", "a shift between cha"): `council/daily-report.mjs`
  `clean` now cuts at a word and adds an ellipsis. Test: `tests/daily-report.test.mjs`.
- Key insights' analog line read "gold higher 20 sessions on in 70%", and a "lower" line gave the share that went up: it now reads
  "gold lower 20 sessions later in 70% of them (all weeks 44%)", the share in the direction it names
  (`council/briefing.mjs`; test in `tests/briefing.test.mjs`).
- Your plan for the week: from 1100 px each release's Before, At the print and After stand side by side (`.wa-stgs`).

## Macro desk: the market pulse (6 Dec 2026)
Owner: "keep improving it, impress me". The page opened on words; the backdrop's numbers sat deep in the sections. A **market pulse**
panel now stands under the title (`#pulse`, `renderPulse(cache)`), drawn from `macro/cache.json`, which the page already loads: gold
(council daily candles, `daily.days.xau`) and five FRED series: the 10-year real yield (DFII10), the broad dollar (DTWEXBGS), the
2-year (DGS2), the 10-year breakeven (T10YIE) and the VIX (VIXCLS). Each column shows the last value, the move over 20 sessions
(bp for yields, % for gold and the dollar, points for the VIX) and a 60-session line. A tag says which way the move leans on gold by
the macro rule book (real yield, dollar, 2-year up = weighs; breakeven up = supports; the VIX: calm / jumpy / stress), and a
footnote says it is context, not a signal. The change figures are neutral ink; only the tag carries colour, so a rising yield is
never green. Six columns on a laptop, three under 1100 px, two on a phone; hidden when fewer than three series have 21 points.

## Macro desk: the levels on a price chart (6 Dec 2026)
"Where price sits" drew its levels as labels on a bare rail, pushed apart so the spacing said nothing. With the council's daily gold
closes from `macro/cache.json` (30 today), `ladderSvg(L, w, closes)` now draws them as a chart: the closes as a gold line, each level
a dotted line across it at its true price (the nearest above and below a little darker, the band between them tinted), the last close
a dot at the line's end, and the labels on the right joined by leads (labels are still pushed apart; the lines are not). Dates under
the chart; the count in the middle only where there is room. Under 10 closes or 300 px the old rail is drawn. The tooltips, the
"broken since the close" wording and the aria label are unchanged; the note under it says how many closes the line holds. The market
pulse's footnote now says gold's line is 30 sessions (the cache keeps 30 daily candles, the FRED series 300 points).

## Macro desk: the week at a glance (6 Dec 2026)
The Week ahead card opened with eight paragraphs before the first day. It now opens with a **strip, one column a day**
(`#wa-strip`): the weekday and date, the day's top release (high impact first; with none, the day's own line, e.g. its auction), its
time in UTC and "high impact", what else is on ("+ 2 Fed events", "+ 1 release, 1 auction"), and a gold "Busiest day" mark on the
day with the most high-impact releases. A column jumps (smooth, or instant under reduced motion) to that day's row, which now carries
`id="wa-d-<date>"`. The first three notes stay in view; the rest fold under "More notes for the week" (`#wa-more`). Five columns on a
laptop, one row a day under 760 px. Display only: `macro/week-ahead.json` is unchanged.

## Macro desk: the calibration card says what it counts (6 Dec 2026)
"Is he calibrated?" showed its progress meter after the threshold was passed: "67 of 30 scored · 4 of 4 weeks". Once both needs are
met (`c.n >= need.scored && c.weeks >= need.weeks`) it now reads "67 calls scored over 4 weeks" with a line saying what it needs
(30 calls over 4 weeks); before that, the meter stays (weeks capped at the need). The per-kind line in small print became a table
(kind, calls, said, true, gap in points): the gap is gold ink at 10 points or more, and a kind with under 5 calls says "too few" in
place of a gap. Display only: `macro/veteran.json` `calibration` is unchanged.

## Macro desk: the week in review, day by day (6 Dec 2026)
The week's days were five heading rows (day, gold %, dollar %) with wide gaps and the release lines between them. They are now one row
of columns (`#wr-strip`): the weekday and date, gold's move (gold ink) and the dollar index's (faint ink) as bars on one zero line,
the numbers under them and the day's releases below; the day with gold's largest move is tinted and marked "Gold's biggest day". Both
series share ONE scale (the week's largest move is full height), so the dollar's smaller moves look smaller; a key under the strip
says so. A release line that repeated its own title ("ISM manufacturing: ISM manufacturing PMI …") shows it once. One row a day under
760 px. With no days in the file the old rows are drawn. Display only: `macro/week-review.json` is unchanged.

## Macro desk: the daily report, the rest folded (6 Dec 2026)
The daily report drew every section open: on a phone about 2,500 px of bullets, most of them in "What we expect" (17 lines). When a
report has more than four sections, the first three (the picture, what happened, today) stay in view and the rest fold under "The
rest of the report", whose summary names them and counts their lines ("Later this week · What we expect · 19 lines"). The fold
(`#dr-more`) sits outside the tab panel, keeps its open state across the World economy / Markets tabs and the day picker, and its
body takes the same two columns as the report on a wide screen. On a phone the card went from about 2,500 px to about 1,000.
Display only: `macro/daily-report.json` is unchanged.

## Macro desk: the next event over a weekend (6 Dec 2026)
On Saturday 5 Dec "This week" said "The event that matters most: None scheduled" and "What to do" opened with "No red-folder release
this week … trade your system as usual", while the coming week held the FOMC statement (Wed) and CPI (Thu): the veteran's glance has
no event once its week has none left, and its `events` list was empty. When the glance has no event, the card now shows the next
scheduled release within 8 days, from the veteran's `events` or else the first high-impact release in `macro/week-ahead.json`
(kept as `WA_LAST` by `renderAhead`, which runs before `renderGlance`): label "Nothing left this week · next", the release, its UTC
time, "in N days", the reader's local time and the playbook link; step 1 says "Nothing red-folder is left this week. Next: … Mark it
now; act after the print, not before." With nothing within 8 days the old wording stays. Display only.

## Macro desk: the last weeks as a small chart (6 Dec 2026)
The week in review's "Last 8 weeks" column was a row of 11-pixel bars with no zero line and no way to tell this week from the others.
`wrSpark(past, normal)` now draws an SVG (132 × 40): bars on a zero line, one scale per market, the earlier weeks lighter and this week
(the file's last `past` entry) in full ink, and a faint band of a normal week's size (`m.normal`, the same figure as the "Against a
normal week" column) either way, so a week bigger than normal can be seen. The column header says how to read it; the screen-reader
label lists every week and the normal size. Display only.

## Macro desk: readable headlines, and a release with no number (6 Dec 2026)
- The daily report's headlines came from news feeds with HTML entities still in them, so the page showed "Huang&#x2019;s" and
  "&#x2014;". `deEnt` decodes numeric (decimal and hex) and the common named entities to plain text before `esc()`, for the report's
  lead, section titles and lines.
- The next-release card filled a speech (no consensus, no previous print) with six "n/a"s. With `noNum` (no consensus, previous,
  print or forecast cluster) the lead says "No number to forecast", the "What is expected" card explains that a speech moves on what is
  said and skips the empty scale, each case shows its path (hawkish / unchanged / dovish) in place of "above consensus", "(strategist:
  n/a)" is dropped from the gold line, the gate's `consensus_missing` reads as words, and "your time" is left out when it equals UTC.
  Display only.

## Macro desk: the folded lines of Where price sits and What he expects (6 Dec 2026)
Folded (the phone view and the section rows), "Where price sits" said only "Gold closed at $3,795 on 2026-12-04" and "What he expects"
only "3 hypotheses, due …": the answer was a tap away. The fold now reads "Gold $3,795 · ▲ $3,797 last week's high +0.1% · ▼ $3,744
20-day average −1.3%" (`LD_ONE`, the same nearest levels the card names) and "Dollar index closes below 104.94 by 1 Jan: 69% vs 49%
base · 2 more" (`HY_ONE`: the hypothesis furthest from its base rate, in a few words by kind, with both numbers). Display only; both
fall back to the card's own line when their card is hidden.

## Macro desk: the week ahead's folded line (6 Dec 2026)
Folded, "Week ahead" listed each day's line ("Monday EUR ECB President-Designate Hernandez de Cos Speaks, AUD RB…") and ran off a
phone's line before reaching the week's real event. It now names the week's one big release, US and high impact first and the Fed,
CPI and payrolls ahead of the rest (`WT`), with its day and UTC time, then counts the rest: "7 Dec to 11 Dec: Wed USD FOMC Statement,
19:00 UTC · 7 more US high-impact, 3 auctions". With no high-impact release it falls back to the day list. Display only.

## Macro desk: your research, one line a document (6 Dec 2026)
Opened, "Why" ran into "Your research, applied": ten documents, each a bold paragraph with three to five lines of checks under it,
about 1,400 px on a laptop and twice that on a phone. Each document is now one line (`details.res-d`, its own conclusion as the
summary); its checks, what would weaken it and the source open under it. The card's lead line still names the first. The score's
label on the page reads "No macro edge (auction)" in place of the strategist's code "AUCTION (no macro edge)" (the data keeps its
label). Display only.

## Macro desk: the track record, week by week (6 Dec 2026)
"His calls over time" was two near-flat lines on a 0-100% scale, four dots and two dates: nothing showed how each week went. Each due
week is now a faint bar of its own share that came true, with the number of calls scored that week inside it, behind the running
line and the expected line; with eight weeks or fewer and room, every week carries its date ("9 Nov"). The chart is a little taller
and its ends are padded so the first bar clears the axis. On "Is he calibrated?" the rotated "came true" title sat on the 100% label;
the plot moved right to clear it. Display only.

## Macro desk: the red folder study, every release day at a glance (6 Dec 2026)
The study's action says "compare gold's usual move on a surprise with your stop", but the usual move was only in a sentence and a
106-row table. `rfChart` draws gold's release-day move for every release of the chosen type as one bar each, oldest left (green up,
red down, the date on hover), with a shaded band of the median absolute move either way; the heading gives the count, the typical
move and how many days gold rose ("105 releases · typical move ±0.6% (median) · up on 63 of 105"). It sits above the table and
follows the release tabs. Display only, from the file's own `goldDay`.

## Macro desk: the hypothesis cards read at a glance (6 Dec 2026)
Each card under "What he expects" led with the full claim in bold ("If gold holds above $3,744 (20-day average), it closes at or above
$3,954 (50-day average (= the 10-week average)) by 2026-12-11 before any close below $3,744"). The card now leads with the claim in a
few words (`hyShortOf`, shared with the folded line: "Gold to $3,954 first", "Gold stays $3,571–$3,797", "Dollar index closes below
104.94"), then the claim as written in plain weight with its ISO dates as "11 Dec", the doubled bracket cut to one and "DXY" named.
The due line reads "Due 11 Dec (in 5 d)" while open, and the card's lead names its due dates the same way. Display only.

## Macro desk: what changed since last week, in groups (6 Dec 2026)
Owner: "keep improving and be faster". "What changed since last week" was one flat list of seventeen lines, each with a capitals tag
(BIAS, LEVEL, HYPOTHESIS), ISO dates and the full text of every call. `renderChanges` in `macro-desk.html` now draws it in groups,
each under a heading with its count and how many went up and down: Bias and price, What he sees, Levels (sorted by the size of the
move, the biggest first), Last week's calls (the outcome as a small word: "did not happen" in the sell colour, "pending · due 25 Dec"),
This week's calls (the claim under its name). Dates read "4 Dec" (`hyClaim`); an area the groups do not know falls into "Other". The
summary line reads "17 changes since 4 Dec · 5 up, 6 down". Only the drawing changed; `council/` writes the same `changes` items.
Test: `tests/macro-desk.test.mjs`.

## Macro desk: the discussion in words (6 Dec 2026)
In "The discussion" the side labels were capitals in a 72 px box, so "STRATEGIST" ran into its text ("STRATEGISTGold Macro Score");
`.side` is now a two-column grid (76 px label in sentence case, one column on a phone). The footer's teaching line printed the series'
code names ("v_ry4w hit 52%, t 0.82 vs ry hit 52%, t 1.24"); `renderDebate` now draws each of the veteran's challengers as a row in
words ("Real yields over 4 weeks 52% right, t 0.82 vs the 5-day real-yield vote 52% right, t 1.24", tag "needs t ≥ 3" or "proven"),
from `veteran.json` `teaching.pending` (an unknown code shows as itself; with no `pending` the old line is shown). The veteran's
hypothesis card names its keys in words (kind of claim, next review, record id, proved wrong if) and its dates read "7 Dec 13:30 UTC".
Drawing only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the veteran's releases as a list (6 Dec 2026)
The veteran card's "Releases: expectation first, first print kept" was one paragraph with ISO stamps ("2026-12-10 13:30 UTC"), and the
same CPI study note (the 10-year real yield's move on CPI days) was printed in full under each of the four CPI lines. It is now one row a
release, soonest first: the name, "Thu 10 Dec 13:30" on the right, and "exp. 0.2% · pending" (or "no forecast", or the print with its
surprise) under it. Each failed check and study note is shown once in a numbered list under the rows, with the releases it belongs to,
and a superscript on each release points to it. "No expectation captured" is not repeated as a note (the row says "no forecast").
Drawing only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the strategist's brief in paragraphs (6 Dec 2026)
"The strategist's brief" (the strategist card's fold, `macro/forecast.json` `brief`) was one paragraph of about 40 lines. `briefHtml` in
`macro-desk.html` cuts it at its own section starts (Gold, EUR/USD, USD/JPY, NQ, ES, DXY, Gold Macro Score, Coming up, Honesty check,
Move size) into short paragraphs led by the section's name in bold; "Coming up" becomes a list, one event a line (split only where the
next part starts with a country code, so "gold usually moves ±1.66%" stays with its event), the event's name in bold. The text is
unchanged; `council/macro.mjs` writes the same brief. Test: `tests/macro-desk.test.mjs`.

## Macro desk: one way to write a date (6 Dec 2026)
The page wrote dates three ways: "1 Dec" in its own lines, ISO stamps inside the council's sentences ("positions as of 2026-12-01",
"(2026-12-03)" breaking over two lines in the veteran's channel table, "for 2026-12-07" on the strategist card) and, through the
browser's locale, "Mon, Dec 7, 01:30 PM" on the event chip. `dIso` in `macro-desk.html` turns an ISO date inside a sentence into
"1 Dec" (a date in another year keeps its year, "27 Dec 2025") and is applied to the veteran's channels, shock clues and fail
conditions, the discussion, the key insights, the COT tab's line, the strategist card's header and score line and the strategist's
brief. Every `toLocaleString([], …)` now asks for `en-GB`, so times read "Mon 7 Dec, 13:30" whatever the browser's language (still in
the reader's own time zone). Drawing only; the council writes the same text. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the pair of cards on one line (6 Dec 2026)
"Where price sits" and "What he expects" stand side by side (`.pair`). Folded, the left card took the section's 40 px top margin and
the right one the 16 px margin of a card that follows a card, so the right card stood 24 px higher, and the 0.85 / 1.15 columns made
two closed cards of unequal width and height. On a laptop and wider the pair now carries the 16 px gap itself, both cards start on one
line, and while both are folded the columns are equal and the cards stretch to one height (`main .pair:not(:has(> .sfold.open))`); an
opened card brings back the 0.85 / 1.15 columns. CSS only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the daily report's long lines end at a sentence (6 Dec 2026)
The daily report (`council/daily-report.mjs`) cuts a long line to 220 characters at a word, so a line whose last sentence was the
usual caveat read "...the middle of the ladder is +2.8%. What traders pay on a…". `clean` now ends the line at its last whole
sentence when that sentence ends past half the room (abbreviations such as "vs." and decimals are not taken for a sentence end), and
only cuts at a word with "…" when no sentence fits. The page also turns the report's ISO dates into "1 Dec" (`dIso`). The report
text changes from the next 06:30 build; nothing about what it says or which sources it reads. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the This week card on a phone (6 Dec 2026)
Read on a 390 px phone, the first card still carried ISO dates: "55% chance gold is higher by 2027-01-01", "$3,795 as of 2026-12-04
close", and "latest 2026-12-04" under the market pulse; the release time was repeated as "your time: Wed 19:00" for a reader whose clock
is on UTC. They now read "by 1 Jan 2027", "as of 4 Dec close" and "latest 4 Dec" (`dIso` on `lvFresh` where the card and level table print it, the bias line and the pulse
footer; the call cards' "On the record since" and "scored on the" too), and "your time" is shown only when the reader's clock is not on
UTC, as the next-release card already did. Drawing only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: short level names where room is short (6 Dec 2026)
On a phone the This week card's "Two levels to watch" read "$3,954 50-day average (= the 10-week average) · +4.2%" over two lines.
`lvShort` in `macro-desk.html` drops a "(= …)" equivalence from a level's name where room is short: the This week card, the levels
chart's labels, the folded line's level text and the levels in "What changed since last week". The level table under "Where price
sits" keeps the full name, so the equivalence is still on the page. Drawing only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the veteran's channel table and fail conditions (6 Dec 2026)
In the veteran card's "Gold driver channels" the channel names did not wrap, so "Official reserves and physical demand" took half the
table and squeezed each observation to four or five lines. The name column is now 34 % and wraps, the lean column a fixed 44 px on the
right, so most observations take two lines. "Fails if" is a list, one condition a line (it was lines joined by breaks). "Your read"
(today / this week / this month) shows its ISO dates as "11 Dec" (`dIso` on the plan's HTML, which carries no attribute with a date).
Checked in the dark theme too. Drawing only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: no empty release column, no file paths in Your read (6 Dec 2026)
- "Market by market" left its "Next release, 24 h" column saying "None" on every row when no market had a release in the next
  day. With no release on any row the column is left out and the heading says "no release in the next 24 hours" once.
- A scenario quoted a repository path ("research/edge/rulebook-stress C5"). The page's `noPath()` turns any `research/edge/<topic>`
  path into "the <topic> study" (the rule book's studies read "the rule book's … study"); `council/playbook.mjs` now writes the
  plain name itself, so the next run's text needs no fix. Test: tests/macro-desk.test.mjs.

## Macro desk: the strategist's Coming up list without repeats (6 Dec 2026)
- Each event in the brief's "Coming up" list ended "gold usually moves ±1.66%", and most said "if hot, gold mixed, USD mixed, NQ
  mixed". When every event carries the same move size it is said once beside the heading ("gold usually moves ±1.66% on each"); an
  all-mixed effect reads "no clear lean for gold, the dollar or the Nasdaq". Different move sizes stay on their events. Page only
  (`briefHtml`); the strategist's text is unchanged. Test: tests/macro-desk.test.mjs.

## Macro desk: the key insights card stays in view (6 Dec 2026)
- In "The discussion and the data", "Key insights today" stood beside the strategist's and the veteran's long columns and stretched
  to their height: a tall empty box under eight lines. From 1101 px it keeps its own height and is sticky 116 px from the top (below
  the header and the tab row), so the insights stay beside whatever part of the two columns the reader is on; a card taller than the
  window scrolls inside itself. Narrower screens are unchanged (it spans the row). Card id `c-kins` (`c-ins` is the Why tab's card).

## Macro desk: no "repository" in the page's words (6 Dec 2026)
- The next-release card said "No release history for this event in the repository: no call", its empty chart "No release history
  for this event in the repository yet", the plan's footnote "where the repository has one" and the event table "n/a: no release
  history in the repository". A reader does not know what the repository is. They now say "No past releases of this kind on record
  (a speech or a first-time event): no call", "No past releases of this kind on record yet: a speech or a first-time event has
  none", "from past releases of the same kind where there are any" and "none on record". `council/playbook.mjs` writes the new call
  note; the page rewrites today's stored one until the next run. Test: tests/macro-desk.test.mjs.

## Macro desk: the next release's case table without an empty column (6 Dec 2026)
- "If it prints, in full" under the next release kept a "Past releases, this read" column that said "none on record" on all three
  cases for a speech or a first-time event. With no case on record the column is left out and the heading says "no past releases of
  this kind on record" once. Its "What to do" text now passes `noPath()` too: it still quoted "research/edge/rulebook-stress C5"
  from today's stored playbook (the same text the plan cleaned in an earlier round). Test: tests/macro-desk.test.mjs.

## Macro desk: the morning report's headlines are macro news (6 Dec 2026)
- The daily report's "What happened (last 30 hours)" took the news wire's newest headlines, one an outlet, whatever they were about:
  on 6 Dec a CEO's Senate hearing (twice) and a city's energy deals stood beside the one about the dollar. `council/daily-report.mjs`
  now puts first the headlines that touch rates, prices, the dollar, gold, bonds, jobs, growth, trade, markets or a central bank
  (`isMacroHeadline`, a word list); when two or more do, the others are left out; with fewer, the list fills as before (up to five,
  one an outlet first). Takes effect at the next report (06:30 London). Test: tests/macro-news.test.mjs.

## Macro desk: plain words in the Week ahead plan and the Why insights (6 Dec 2026)
- With its sections open, the Week ahead plan still said "(study: gold-release-quotes)", "(study: red-folder-surprise)", "Record
  2007-26 (research/edge/rulebook-gauges)" and "Gold closes 2026-12-11 above $3,795 (the 2026-12-04 close)"; the Why tab's insights
  gave their sources as "veteran-expectations.json" and "macro/forecast.json playbook" and their dates as 2026-12-06. A new
  `noFile()` turns "(study: slug)" into "(the slug study)", names the two data files in words ("the veteran's captured
  expectations", "the strategist's playbook") and drops any other `.json` name; `tidyText(root)` runs `noPath`, `noFile` and `dIso`
  over every text node of a drawn section. It runs on `#c-ahead` after `renderAhead` and on `#brief-ins` after the insights are drawn.
  Checked in a browser: neither section has a slug, a path, a `.json` name or an ISO date. Test: tests/macro-desk.test.mjs.

## Macro desk: plain dates in the sources, COT and ledger tabs (6 Dec 2026)
- A scan of the whole page with every section open found the last raw dates and a path in three tabs of The detail: Close to the
  source ("as of 2026-12-03"), COT positioning ("the pre-registered study (research/edge/cot-positioning)") and the Ledger ("the close
  of 2026-12-04", the issued column). `tidyText()` now runs on `#tab-source`, `#tab-cot` and `#tab-ledger` once they are drawn
  (each is drawn once per load). The hypothesis card keeps its record id (`xau-4w-2026-12-05`) as written: it is an id, not a date.
  Test: tests/macro-desk.test.mjs.

## Macro desk: "undefined of 20 analogs" fixed, plain dates in What he expects (6 Dec 2026)
- Each hypothesis's "Why, and what breaks it" (and its bar's tooltip) said "Base: undefined of 20 analogs (0%) vs 5% of all  weeks": the briefing stores the
  analog share (`base.analog`) and the count (`base.n`), not the hits. The page works the hits out (share × count, rounded) when
  `base.k` is missing, and drops the empty "all … weeks" count. The card (`#c-brief`: the hypotheses, his dated calls, the analogs)
  also gets the plain-text pass, so "issued 2026-12-05, due 2026-12-11" and "Gold closes 2026-12-11 above $3,795 (the 2026-12-04
  close)" read "5 Dec", "11 Dec", "4 Dec". Found on a phone screenshot with every section open. Test: tests/macro-desk.test.mjs.

## Macro desk: plain dates everywhere, as each part is drawn (6 Dec 2026)
- A text-node scan with every section open still found raw dates in eight places (the ladder and its levels table, Week in review's
  calls, the track record, the analogs chart, the Red folder table, the score history), some of which redraw themselves (a chart on a
  resize, a Red folder tab). A `MutationObserver` on `main` now gives every added text node the plain-text pass (`noPath`, `noFile`,
  dates as "28 Oct"). A date inside an id or a file name ("xau-4w-2026-12-05", "…-2026-11-07.md") is left as written, and so is
  anything under `[data-raw]` (the veteran library tab, the research list: the owner's own document names). Scan after the change:
  only those kept items remain. Test: tests/macro-desk.test.mjs.

## Macro desk: every Brier score in words (6 Dec 2026)
- Five places quoted a bare "Brier 0.2461" (the hypotheses' record, the event calls, the ledger line and table, the calibration
  card). `brierSays(b, base)` adds a reading after each: "better than / worse than / no better than the base rate" when a base is
  quoted with it, otherwise against a coin flip (0.25); lower is better, within 0.005 counts as the same. On 6 Dec: event calls
  0.2663 "worse than a coin flip", hypotheses 0.2461 "no better than a coin flip", the ledger 0.3204 vs 0.3204 "no better than the
  base rate". Test: tests/macro-desk.test.mjs.

## Macro desk: the hypothesis card in words (6 Dec 2026)
The veteran's hypothesis card (Macro desk, the veteran's read, "Hypothesis card") showed the store's key ("record id
xau-4w-2026-12-05") and a coded confidence line: "none; 1 of 8 channels unobserved (official); base rate 57% up over 20 days
(9 Dec 2016..4 Dec, n 2573)". The page now leaves the record id out and reads the confidence line with `cardConf`: "None. 1 of 8
channels has no reading (official). Base rate: gold was higher 20 days later 57% of the time (9 Dec 2016 to 4 Dec 2026, 2,573
days)." A line of another shape is shown as it is. The stored card (`council/veteran.mjs`) is unchanged. Test:
`tests/macro-desk.test.mjs`.

## The veteran waits on the next US event (6 Dec 2026)
The veteran's "event within 72 hours" (the verdict's note, the hypothesis card's "surprise" and "next review", the inflation
topic's playbook line) was the first event on the strategist's playbook, whatever its country. In the week of 7 Dec 2026, with
the FOMC on the 9th and US CPI on the 10th, the card waited on an ECB speech, then the RBA and RBNZ. Gold is priced in dollars and
the playbook's studies are US releases, so `nextGoldEvent` (`council/veteran.mjs`) takes the next US event; another country's
event only when no US event is ahead. Test: `tests/veteran.test.mjs`.

## Macro desk: the week's event first, not a release that barely moves gold (6 Dec 2026)
On 6 Dec 2026 "This week" named the FOMC (Wed 9 Dec) as the event that matters most, yet What to do's first step and the whole
Next release card were about an ECB speech the next day, whose own cases all said "Gold: little direct effect", followed by the RBA
and RBNZ. The page's `minorGold` marks an event whose every case reads "Little …" for gold. When the next event within 24 hours is
one of those and the week has another event, What to do names the week's event ("Mark USD Federal Funds Rate, Wed 9 Dec, 19:00
UTC: the week's biggest scheduled risk…") and adds "Before it, EUR ECB … in 23 h has little direct effect on gold." When every
release within 72 hours is one of those, Next release still shows the nearest one and says first: "None of the releases in the
next 72 hours moves gold directly. The week's event is USD Federal Funds Rate, Wed 9 Dec, 19:00 UTC." Test:
`tests/macro-desk.test.mjs`. The veteran's own pick of the next event changed the same day ("The veteran waits on the next US event").

## Macro desk: a price on the level, one row a price (6 Dec 2026)
Four slips in Your read and the morning report, seen on 6 Dec 2026:
- A close call whose level is the price now (gold $3,794.6 against "closes above $3,795") said "Off track now · Below $3,795 now:
  needs +0.0%". Within 0.05% of the level it now says "Open · On $3,795 now: the next close decides" (closeAbove, pairUp, pairDown).
- "67 of the 30 scored calls calibration needs" is "67 calls scored; calibration needs 30".
- The slower levels listed $3,427 twice (November low, 13-week low): `plMerge` makes one row a price, "November low = 13-week low",
  with both explanations.
- The morning report's "(50-day average (= the 10-week average))" is "(50-day average, the 10-week average)" (`lvLab` in
  `council/daily-report.mjs`).
Tests: `tests/macro-desk.test.mjs`, `tests/macro-news.test.mjs`.

## The strategist's Coming up keeps the US releases (6 Dec 2026)
The strategist's brief (`council/macro.mjs` `brief`, shown on the Macro desk under "The strategist's brief") listed the playbook's
first four events as "Coming up". For the week of 7 Dec 2026 that was an ECB speech and three RBA items (rate, statement, press
conference): the FOMC on the 9th and US CPI on the 10th were left out. `comingUp` keeps one event a country and day (the first of
its cluster), puts US events first, takes at most four and lists them in time order: ECB speech, AUD Cash Rate, Federal Funds Rate,
Core CPI m/m. Test: `tests/macro-news.test.mjs`.

## An event day is a CPI, jobs or Fed day (6 Dec 2026)
The strategist's brief said "Mon 7 Dec is an event day (EUR ECB President-Designate Hernandez de Cos Speaks): expect bigger moves",
and the owner digest "event day …, expect bigger moves", while the move forecast itself (`dayKind` type null) treated Monday as a
normal day: only CPI, jobs and Fed days raise it. The forecast now stores `targetType` (`council/macro.mjs`); with no type the brief
says "Mon has EUR ECB … on the calendar; not a CPI, jobs or Fed day, so the move forecast stays a normal day's." and the digest
"… on the calendar; a normal day's move expected." An older forecast without `targetType` keeps the old wording. Test:
`tests/macro-news.test.mjs`.

## Macro desk: the channel leans in words (6 Dec 2026)
The veteran's "Gold driver channels" table (The discussion) ended each row with a code: "−1", "0" or "n/a". It now says "▼ against",
"flat", "▲ for gold" or "no reading" (the colours are unchanged), and the column is as wide as its words (`.ch` last column `width:
1%; white-space: nowrap`; it was a fixed 44 px). Key insights' ledger line says "1 forecast resolved", not "1 forecasts". Test:
`tests/macro-desk.test.mjs`.

## Macro desk: Next release says the week's event first (6 Dec 2026)
The note added earlier the same day ("None of the releases in the next 72 hours moves gold directly. The week's event is USD
Federal Funds Rate, Wed 9 Dec, 19:00 UTC.") sat after the nearest release's line. On a phone the Next release card is folded to
its first lines, so it showed only "EUR ECB President-Designate … Speaks … before…". The note now comes first (`nxMin` in
`renderNext`); the folded card reads it. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the forecast ledger in words (6 Dec 2026)
The ledger tab showed the record's raw text ("The daily close 20 trading days after 4 Dec is above 3794.59 (the close of 4 Dec)"),
four-place Brier numbers and "score rule 0.2704", a name the page never explained (it is the Gold Macro Score rule's own Brier, the
record's comparator). Now: "Gold's close 20 trading days after 4 Dec is above $3,795 (that day's close)" (`ledDesc` in
`macro-desk.html`), and the summary reads "Error score (Brier, 0 is perfect, lower is better): his 0.32 against 0.32 for the base
rate (no better than the base rate) and 0.27 for the Gold Macro Score alone. Too few to judge yet: the playbook asks for 20 resolved
weekly forecasts first." Each resolved row says "error 0.32". The record itself (`macro/veteran-ledger.json`) is unchanged. Test:
`tests/macro-desk.test.mjs`.

## Macro desk: the library's own lines in the page's words (6 Dec 2026)
The Library tab's header read "gptmacro_v.1 revision 1.8 · prepared 2026-11-17 · 214 files · packaged Python tests 12/12", a What's
new item named a code file in brackets ("(council/news-context.mjs)"), and the CPI pilot card mixed an ISO time ("2026-11-08 14:12
UTC") with the browser's locale ("Nov 10 01:30 PM"). Now the header says "the owner's research batch, revision 1.8 · prepared 17 Nov
· 214 files · its own tests: 12 of 12 pass" (`libSub`), What's new drops bracketed code paths and writes dates plainly (`libLine`),
and the card says "Issued 8 Nov, 14:12 UTC · BLS first print 10 Nov, 13:30 UTC". The documents themselves are shown as delivered
(`[data-raw]`). Test: `tests/macro-desk.test.mjs`.

## Macro desk: the folded Next release card on a phone (6 Dec 2026)
On a phone the folded Next release card showed its take cut at the clamp, ending mid-name ("EUR ECB President-Designate
Hernandez…"). When none of the next releases moves gold directly, the folded card now says that sentence alone: "None of the
releases in the next 72 hours moves gold directly. The week's event is USD Federal Funds Rate, Wed 9 Dec, 19:00 UTC." (`syncOne`,
`.nx-minor`). Opening the card shows the full take as before. Also checked: the Tab order on a 390 px phone lands only on visible
controls; a read taken right after a Tab press sees the control off screen only while the page's smooth scroll is still moving.

## Macro desk: the Red folder study opens on the soonest release (6 Dec 2026)
The folded Red folder card said "Next: CPI Thu 10 Dec" and a first visit opened the CPI tab, because CPI is the study's first tab,
while the Fed decision on Wed 9 Dec came first. Now the folded line names the soonest upcoming release of any kind ("Next: Fed
decision Wed 9 Dec, 19:00 UTC"), and a first visit opens that tab (`rfSoonest`); a tab the member picked is still remembered
(`mdRed`). Test: `tests/macro-desk.test.mjs`.

## Macro desk: a speech's cases as a tone, and the calibration line in words (6 Dec 2026)
Your read's next-release cases said "above consensus / near / below" and "gold: Little direct effect (strategist: n/a)" for a speech
with no number (the ECB's Hernandez de Cos, 7 Dec). For a release with no consensus and no previous print the cases now read
"hawkish tone / as expected / dovish tone" (`caseWhen`) and the "(strategist: n/a)" tail is gone. This week's card closed on
"Self-calibration: widening (k = 1.248)"; it now says "His record so far is underconfident, so his chances are moved further from
the base rate (factor 1.25)." (`calWords`; overconfident and waiting have their own sentences). Test: `tests/macro-desk.test.mjs`.

## Macro desk: the morning report's sections stay in one column (6 Dec 2026)
On a laptop the morning report runs in two columns, and its sections were allowed to break across them: "What happened (last 30
hours)" showed one headline at the foot of the left column and four at the top of the right. Each section now stays in one column
(`break-inside: avoid` on `.dr-sec`); a section taller than a column still breaks, as it must. Test: `tests/macro-desk.test.mjs`.

## The week in review: past releases, minus signs and thousands (6 Dec 2026)
The week in review said "ISM manufacturing PMI not on file yet against 55.0 expected" about a release already past, wrote
"Payrolls (k) -6k against 92K expected" (a hyphen for minus, two ways to write thousands) and "Gold Macro Score -1.09 … (-0.75 a week
before)". `council/week-review.mjs` now writes "no printed figure on file", a real minus sign and "92k". The veteran's briefing
named the week's event "on Wed, 09 Dec"; it now says "on Wed 9 Dec" (`council/briefing.mjs`). Both show from the next run of the
writers. Tests: `tests/week-review.test.mjs`, `tests/briefing.test.mjs`.

## Macro desk: level names on the price ladder end at a word (6 Dec 2026)
The ladder cut a long level name at a character count: "50-day average (= the 10-week ave…". A name that does not fit now drops
its bracketed aside first ("50-day average"), then ends at a whole word with "…" (`ldFit`); the tooltip and the table below keep
the full name. Test: `tests/macro-desk.test.mjs`.

## Macro desk: your research names its documents, not their files (6 Dec 2026)
"Your research, applied" printed each document by file name ("Source: gold-market-brief-2026-11-07.md (2026-11-07)",
"nyfed-survey-source-contract-2026-11-09.json") and kept the council's ISO dates in its lines ("As of 2026-12-01", "Survey of
Market Expectations, 2026-09"). A document now reads by title and date ("Source: your gold market brief of 7 Nov", "your China
local fiscal pulse of Sep 2026"; `resDoc`), and every line of the section goes through `resT` (noPath, dIso and a year-month
pass, `resYm`, that leaves year ranges such as "2007-26" alone). Display only. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the release table's signs, consensus and missing minutes (6 Dec 2026)
The Red folder study's table printed "▼ -0.24%" and "vs consensus -12k" with a hyphen, "vs consensus 0" for a print on the
consensus, and "n/a" in the minutes column of every release before the minute data begins (36 cells). Negatives now carry a real
minus sign (`rfN`), a print on the consensus says "on consensus" (`rfSur`), and the minutes cell reads "no minute data" in the
faint ink. The calls card's "Brier 0.3362" reads "Error score (Brier, 0 is perfect) 0.34 (worse than a coin flip)". Display only.
Test: `tests/macro-desk.test.mjs`.

## Macro desk: the library's documents fit a phone (6 Dec 2026)
In the Library tab at 390 px, a 64-character hash in inline `code` ran the open document 130 px past the screen's edge, so the whole
document scrolled sideways. Inline code now breaks anywhere, and on a phone a wide table scrolls on its own row instead of the
document. Checked in a browser: the document's scroll width equals its width. Test: `tests/macro-desk.test.mjs`.

## Macro desk: "none on file" for a missing consensus (6 Dec 2026)
The release table wrote "n/a" for a release with no consensus on record ("4% · n/a · 4%", 14 Fed rows). It now says "none on file" in
the faint ink, with a tooltip; the table's caption already says which years have a consensus. After this pass no visible cell of the
Macro desk reads "n/a" on any tab. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the market pulse's units and period (6 Dec 2026)
The VIX tile at the top read "▼ −9.7 20 sessions": no unit, and the period ran into the number. A change now says "in 20 sessions",
the VIX's carries "pts" (index points), and each tile's spoken label gives its date in words ("as of 4 Dec"), not ISO. Test:
`tests/macro-desk.test.mjs`.

## Macro desk: the section bar is solid (6 Dec 2026)
The numbered section bar (`nav.toc`) is sticky under the header, but `assets/soft.css` gave it the header switch's 6 % track, so the
headline it scrolled over read straight through its chips. It now sits on the tint's solid surface (`--au-solid`, 5 % ink); the
header's switch keeps its track. Checked in a browser at 1366 px, dark. Test: `tests/macro-desk.test.mjs`.

## Macro desk: a speech's cases read as a tone (6 Dec 2026)
The Next release card for a speech (no consensus, no previous, nothing to print) still headed its cases "If it prints…" with
"Hot / In line / Cool", and its full table's column said "Fed path" for an ECB speaker. For such a release the cases now read
"If it sounds…" with "Hawkish / As expected / Dovish", the table's first cell gives the tone (`caseWhen`), and the column is
"Policy path". A release with a number keeps its wording. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the section bar marks the section being read (6 Dec 2026)
The bar's chip marked the FIRST section touching a band under the bar, so the tail of "Next release" kept its chip lit while "Your
read" filled the screen, and before the data drew the chip sat on "Where price sits" (first in the page's markup). The marked section
is now the last one, in the bar's own order, whose top has passed 45 % of the window; it is checked once a frame while scrolling and
again whenever the sections are redrawn (`window.mdSpy`). Your read also says "Macro leans up on 2 of 5 markets today" (was "2 up of
5") and "1.6× usual" (was "1.6x"). Test: `tests/macro-desk.test.mjs`.

## Macro desk: the score's label and minus signs in words (6 Dec 2026)
A scan of the page's text still found the strategist's own lines as written: "Gold Macro Score -1.09 → AUCTION (no macro edge)" (an
ASCII hyphen as a minus, and the bias code AUCTION beside its meaning), "exp. -0.1%" in the veteran's release list, the verdict's big
word "AUCTION", and three Brier scores to four decimals ("Brier 0.2663", "Brier 0.3204 vs base 0.3204").
- `mdPlain(t)` (page only) turns "AUCTION (no macro edge)", "(AUCTION)" and a bare AUCTION into "no macro edge" and a hyphen before a
  digit (after a space, "(" or "[") into a real minus sign; "2020-21" stays. `gsLab` is the same with a capital first letter, for a label.
- Applied where the strategist's or veteran's text is drawn: the brief's paragraphs, the debate's two sides, the daily report's lines,
  the week ahead's frame, the week in review, What changed, the release list's consensus; the score's label (strip, strategist card,
  the Why section's top) and the veteran's verdict and the consensus pill. The council's files are unchanged.
- `brN` writes a Brier score to two decimals; the event calls, the hypothesis record, the ledger and the calibration card say "error
  score (Brier, 0 is perfect)" and "against 0.32 for the base rate". The replay's honesty check keeps 0.249 against 0.25: the third
  decimal is the point there.

## Macro desk: the score's inputs in words (6 Dec 2026)
The strategist card read "real yield 4w z −1.46, DXY 4w z −1.19, 2Y 13w z −1.06, curve 13w z −0.63", and the brief repeated it with
"next-day P(up) 49%". The card now says "each input against its usual move, in standard deviations: real yields over 4 weeks −1.46,
the dollar over 4 weeks −1.19, the 2-year yield over 13 weeks −1.06, the yield curve over 13 weeks −0.63" (a tooltip names the
z-score). `mdPlain` writes the brief's copy the same way with "sd" after each number, and "next-day P(up)" as "chance of a higher close
the next day". The numbers and the council's files are unchanged.

## Macro desk: the channel votes and the next-day chance in words (6 Dec 2026)
The veteran's channel lines read "(vote down); score z (4-week fall) −1.46"; the next-day table's column was "P(up)" and the ledger
line "P(gold higher in 20 trading days)". `mdPlain` now writes "(counts against gold)" / "(counts for gold)" / "(neutral for gold)"
and "in the score, its 4-week fall is −1.46 sd from usual", and "macro tilt down 5 pts" as "5 points"; the column is "Chance up" and
the ledger says "chance gold is higher in 20 trading days". The council's files are unchanged.

## Macro desk: positioning as a percentile in words (6 Dec 2026)
The plan table's Positioning column read "10th pct · crowded sell", the COT gauge "10th pct", and the veteran's debate line "10th pct, week
of 1 Dec". They now say "10th percentile"; in the plan table it carries a tooltip ("where speculators' net position sits in its 3-year
range: 0 is the most short, 100 the most long") and a market with no report reads "no report" instead of a dash. `mdPlain` turns
"Nth pct" into "Nth percentile" in the strategist's and veteran's text. Numbers unchanged.

## Macro desk: the channel table's shorthands explained (6 Dec 2026)
The veteran's channel table reads in market shorthand: "HY OAS 3.48%", "SOFR−EFFR 4 bp", "10Y−3M 0.67%", "VIX/VIX3M 0.91", "10Y TIPS",
"COT managed money". `mdAbbr` (page only) wraps each in an `<abbr>` whose title says what it is (e.g. HY OAS: "high-yield bond
spread over Treasuries: wider means more credit stress"); `abbr[title]` gets a dotted underline and the help cursor. The readings
and the council's files are unchanged.

## Macro desk: no heading level skipped (6 Dec 2026)
A heading scan found three places where an `<h4>` followed a section's `<h2>` with no `<h3>` between: the next release's case table
("If it prints…"), the plan's "Market by market" table and each daily report section. A screen reader's heading list jumped a level
there. They keep their tag and look, and carry `role="heading" aria-level="3"`; the scan now finds no skip.

## Macro desk: one name for the Fed decision (6 Dec 2026)
The Red folder card said "Next: Fed decision Wed 9 Dec", while the Week ahead's folded line said "Wed USD FOMC Statement", the next
release card "The week's event is USD Federal Funds Rate", and the veteran's lines "Mark USD Federal Funds Rate" and "USD Federal Funds
Rate on Wed, 09 Dec is the week's pivot": one event under three names. `evName(country, title)` names the US rate decision "Fed
decision" (other events keep "USD Title"), used by the Week ahead line, the next release card and the Your read action; `mdPlain` turns
"USD Federal Funds Rate" / "USD FOMC Statement" into "the Fed decision" (capital at a sentence start) in the strategist's and veteran's
text and the insight titles. The Week ahead's day-by-day calendar keeps the calendar's own titles (Statement, Projections, Press
Conference are separate entries there).

## Macro desk: the honesty check in words (6 Dec 2026)
The strategist's brief ended "Honesty check on the 880-day walk-forward replay the gold calls hit 53% against a 54% base rate (Brier
0.249 vs 0.25 for a coin flip, Pesaran-Timmermann 0.64)": a run-on sentence and two names a reader does not know. `mdPlain` now
reads it "on 880 days of replay that use only what was known each day, the gold calls hit 53% against a 54% base rate (error score
0.249, 0 is perfect, against 0.25 for a coin flip; timing test 0.64, where above 1.96 would mean real skill)". The numbers are the
strategist's own, unrounded (0.249 against 0.25 is the whole point); a missing timing test drops its clause. `council/macro.mjs` is
unchanged.

## Macro desk: the shock clues in words (6 Dec 2026)
The veteran's shock fingerprint, its line in the strategist-vs-veteran debate and the hypothesis card's "observed" row read "10Y real
+22 bp · HY −29 bp · VIX −8.3 on the week". `mdPlain` now writes a signed change of these in words: "the 10-year real yield +22 bp",
"high-yield bond spreads −29 bp", "the VIX −8.3 points on the week", "the 2-year yield", "the yield curve", "the 10-year breakeven"
(only a signed change in bp: a level such as "2Y 4.86%" in the channel table keeps its abbreviation, which carries a tooltip). The
fingerprint's clues and every hypothesis card value now pass through it (`gsLab` on the card, so a row starts with a capital).
`council/veteran.mjs` is unchanged.

## Macro desk: the Fed odds in one wording (6 Dec 2026)
The prediction-market line read "Kalshi Hike 25bps 97%, Polymarket 25 bps increase 97%": each market's own outcome label, so one
outcome looked like two. `oddsLine` (`council/hard-data.mjs`) now writes "Kalshi 97% on a 25 bp hike, Polymarket 97% on a 25 bp hike"
with the `outcomeWords` the Kalshi history line already used, and the Week ahead's odds rows pass each label through the page's
`mdOdds` (the same wording, capitalised: "A 25 bp hike", "A hike of more than 25 bp", "No change"). The stored line changes at the
next hard-data run.

## Macro desk: the second number says what it is (6 Dec 2026)
"What he expects" folded to "Dollar index closes below 104.94 by 1 Jan: 69% vs 49% base", the event card to "His call: 55% gold up
on the day, against a 52% base", and the track records to "33% came true vs 55% expected": the second number was a word a reader
had to look up. They now read "69% (49% in a usual week)" (the base is how often it happened in all weeks since 2007), "against
52% on a usual day", and "33% came true, against the 55% his chances implied" (the hypotheses, the event calls and the week-by-week
chart's tooltip).

## Macro desk: the This week card names the Fed decision too (6 Dec 2026)
"One name for the Fed decision" left the page's first card out: its sentence ("USD Federal Funds Rate (Wed 9 Dec, 19:00 UTC) is the
event that matters most"), its event tile and "What to do" ("Mark USD Federal Funds Rate") still used the calendar's title. The
sentence now passes through `mdPlain` and the tile, the "next" tile, the What to do steps and the Next release card's own tile through
`evName`. Lists that can hold the Statement and the rate as two entries (the Week ahead's days, "Also within 72 h", Your plan's
timeline) keep the calendar's titles, so no list shows "Fed decision" twice.

## Macro desk: a central bank's event without the currency in front (6 Dec 2026)
"What to do" read "Before it, EUR ECB President-Designate Hernandez de Cos Speaks in 20 h": the currency repeated what the title
already says, and "Speaks" kept the calendar's capital. `evName` now leaves the currency off a title that starts with its central bank
(ECB, BoE, BoJ, SNB, RBA, RBNZ, BoC, FOMC, Fed, "Bank of", "Reserve Bank") and writes a speech as "speaks": "ECB President-Designate
Hernandez de Cos speaks". Other events keep "EUR German Ifo …"; the calendar lists keep the calendar's titles. The plan table's
"Watch" cell and each market card's "Next release" use `evName` too, and What to do's "Before it, X in 20 h has little direct effect
on gold" (a verb too many once the event is "… speaks") reads "Before it, X in 20 h: little direct effect on gold".

## Macro desk: "usually 57%" for the base rate (6 Dec 2026)
The This week card read "55% chance gold is higher by 1 Jan 2027 · base 57%", and the veteran's sentence and the morning report's
"What we expect" "(55% chance it is higher by 1 Jan, base 57%)". "Base" is a word a reader has to look up; the line now says "usually
57%" (a tooltip says it is how often gold was higher over the same span in the past), and `mdPlain` writes the sentence "(55% chance
it is higher by 1 Jan; usually 57%)". The meter's spoken label says the same.

## Macro desk: calendar lists shorten a central bank's event too (6 Dec 2026)
Round 73 dropped the currency in front of a central bank's own event ("EUR ECB President Speaks" → "ECB President speaks") on the
cards, but the three calendar lists (the Week ahead's days, "Also this week" and the plan's timeline) still wrote the raw title.
They now go through `evName(country, title, 1)`: the `list` flag keeps the calendar's own title (no "(…)" cut and no "Fed decision",
because the calendar lists the Statement and the rate as two entries) and only drops the currency and lowers "Speaks". The copy-text
export's "Next release:" line uses `evName` as the card does. The same goes for the strategist's release list, its "Coming up" lines, the
"Event within 72 h" pill and line, and the week strip; `mdPlain` lowers " Speaks" and drops a currency in front of a central bank
("EUR ECB" → "ECB") in council sentences, and the veteran's verdict note now goes through `mdPlain`. Checked in a browser: no
"Speaks" and no "EUR ECB" left in the page's text. Test: `tests/macro-desk.test.mjs` "calendar lists shorten …".

## Macro desk: the COT study in words (6 Dec 2026)
The COT tab's "Tested edge?" lines carried the study's shorthand: "FAIL:", "pooled", "in and out of sample", "(H4-1w)", "4-week IC
-0.199" and "IS 2020-23, OOS 2024-2026". `cotPlain` in the page writes them in words: "Failed: no positioning rule across all the
markets together …", "(extremes, 1-week)" (the hypotheses of `research/edge/cot-positioning/preregistration.md`: H1 1-year crowding,
H2 3-year crowding, H3 weekly flow, H4 extremes, H5 extremes with commercials opposite), "a rank correlation of −0.199 on the years
it was fitted on and 0.325 on the unseen years (0 is none; the earlier estimate was +0.01)" and "fitted on 2020-23, checked on unseen
2024-2026". The study's numbers and verdict are unchanged. Test: `tests/macro-desk.test.mjs` "COT study lines in words".

## Macro desk: each market's COT edge line in words (6 Dec 2026)
Each market's row in the COT tab (the table and the gauges' tooltips) read "Edge: none (pre-registered test IS 2020-23, OOS 2024-2026:
nothing passed in and out of sample)" or "…, 1w: OOS 35 cases, …". `edgeWords` now passes the council's text through `cotPlain`
(moved next to `evName` so both the study card and the rows use it): "Edge: none (no rule of the pre-registered test held on both the
years it was fitted on, 2020-23, and the unseen years, 2024-2026)" and "…, 1-week: on the unseen years 35 cases, 57% right, 0.1% a
case"; an IC cell reads "a rank correlation of … over N weeks (t …)". `council/cot.mjs` is unchanged. Test: "each market's COT edge
line in words".

## Macro desk: the scoreboard's test score in words (6 Dec 2026)
The discussion tab's footer read "veteran 50% vs strategist 100%", "Waiting to be proven on the replay (t ≥ 3, n ≥ 30)", "52% right,
t 0.82 vs …" and a tag "needs t ≥ 3"; the direction topic's note read "(IC +0.15, > +0.25 up 69%)". Now: "against", "(a test score
of 3 or more, on at least 30 cases)", "52% right, test score 0.82 against …", "needs a score of 3", and `mdPlain` (now applied to each
topic's note) writes the score's record as "(a rank correlation of +0.15 with the next 4 weeks; above +0.25, gold was higher 4 weeks
later 69% of the time)", the figures of `council/macroscore.mjs`. The thresholds themselves are unchanged. Test: "the scoreboard and
the discussion say "test score"".

## Macro desk: the sources tab's shorthands explained (6 Dec 2026)
The sources tab's list of what each public source says (`#dig`) wrote its readings raw: "Fed H.4.1", "VIX/VIX3M 0.91", "HY OAS 3.48%",
"SOFR−EFFR 4 bp", "10Y−3M", "10Y TIPS", "DXY" and "score -1.09" with a hyphen. Each line now goes through `mdPlain` (minus signs,
"no macro edge") and `mdAbbr`, which puts the page's one-line explanation on each shorthand as a hover title, as the channel table
already did; `MD_AB` gains DXY and H.4.1. Test: "the sources tab's driver list".

## Macro desk: the CPI-day rates study in words (6 Dec 2026)
The veteran's release notes carried the CPI-day study as "the 10Y real yield moved 6.11 bp on average (absolute) vs 4.06 bp on
matched days; 20 of 36 events above their controls" and a release's own read as "10Y TIPS moved 7 bp". Each note now goes through
`mdPlain`: "the 10-year real yield moved 6.11 bp on average, up or down, against 4.06 bp on comparable days without the release; 20
of the 36 release days moved more than their comparison days" and "The 10-year real yield (TIPS) moved 7 bp". The study's figures
(`council/veteran.mjs` `CPI_RATE_STUDY`) are unchanged. Test: "the CPI-day rates study in words".

## Macro desk: a call reads "55% chance", not its slot code (6 Dec 2026)
"What changed since last week" led each call with its slot code and chance, "H1 (55%) did not happen" and "H3 (69%)". The slot code
means nothing to a reader, so the label is now the chance alone ("55% chance did not happen", "69% chance"), and a call on the dollar
reads "The dollar index (DXY) closes …" as the hypothesis cards do (`hyClaim` on the call's text). The hypothesis cards keep their slot
under the chance. Test: "What changed: a call reads "55% chance"".

## Macro desk: the score's input says which side of usual it sits (6 Dec 2026)
The discussion's strategist side read "in the score, its 4-week fall is −1.19 sd from usual" for the dollar while the veteran's side
of the same row said the dollar rose 2.52% over 4 weeks. The score measures each input as a fall (`council/macroscore.mjs`: a falling
real yield or dollar supports gold), so a negative value is a rise. `mdPlain` now says so: "its 4-week change sits 1.19 standard
deviations on the rising side of usual, which counts against gold" (a positive value: "on the falling side of usual, which supports
gold"; zero: "is neutral"). Test: "the score's input says which side of usual it sits".

## Macro desk: the score's inputs say which side of usual they sit (6 Dec 2026)
The Gold Macro Score line listed its four inputs as "real yields over 4 weeks −1.46 sd, the dollar over 4 weeks −1.19 sd, …": a
shorthand, and a sign the reader had to decode (`council/macroscore.mjs` measures real yields, the dollar and the 2-year as falls and
the curve as a steepening, so a positive value supports gold). `mdPlain` now writes each as "real yields over 4 weeks 1.46 standard
deviations on the rising side of usual (against gold)"; the curve reads "steepening" or "flattening"; zero reads "at its usual pace
(neutral)". Test: "the Gold Macro Score's inputs say which side of usual they sit".

## Macro desk: COT weeks in words, headline characters, one h1 (6 Dec 2026)
- The COT table and the gauges' hover said "+2.22 sd" for a week's change in net positions. `cotZ` now says "an unusually large week
  (2.2 standard deviations)" (2 or more), "a larger week than usual" (1 to 2) or "an ordinary week".
- The news wire showed MarketWatch headlines with raw character codes ("Don&#x2019;t"). The page decodes numeric codes (`unEnt`,
  double-escaped ones too) and the strategist's `unxml` (`council/macro.mjs`) decodes them at the source from its next run.
- A library document opened in the Macro desk added a second h1 (site-wide audit, 6 Dec). Its headings now sit under the tab's h2,
  as h3 to h6 with classes `lh1`-`lh4` carrying the old sizes. Test: "COT weeks in words, feed character codes decoded, one h1".

## Macro desk: the news wire keeps the macro headlines (6 Dec 2026)
The news wire listed the last 14 headlines of every feed as they came, so a Sunday evening read "Warren Buffett found 3 magic
beans…" and a personal-finance letter above any macro line. It now keeps the headlines about rates, prices, the dollar, gold, bonds,
jobs, growth, trade, markets and central banks (`MD_MACRO`, the same words as `council/daily-report.mjs` `MACRO_WORDS`; a test keeps
the two equal), tops up to six with the newest others when fewer match, and says how many it left out. Test: "the news wire keeps
macro headlines".

## Macro desk: the discussion explains its shorthands (6 Dec 2026)
The strategist / veteran discussion repeats the channel table's readings ("HY OAS 3.48%", "10Y TIPS 2.95%", "SOFR−EFFR 4 bp",
"DXY 104.94") but, unlike the table, gave no hover explanation. Both sides now go through `mdAbbr` too, and `MD_AB` gained
"10Y breakeven" (the inflation rate bonds price in). Test: "the discussion explains its shorthands on hover".

## Macro desk: a phone pass on This week (6 Dec 2026)
Read at 390 px: "usually 57%" broke after "usually" (now one unit, class `nw`); the What-changed head of last week's calls counted
"0 up, 2 down", which says nothing for a call, and now counts "2 did not, 1 pending" (happened / did not / pending, from the same
outcome words as each line); "Wed, 09 Dec" in the veteran's lines reads "Wed 9 Dec" like the rest of the page (`mdPlain`).
Nothing on the page is wider than the screen, and no text is under 11 px. Test: "phone pass".

## Macro desk: the Fed odds in one wording on older lines (6 Dec 2026)
`council/hard-data.mjs` `oddsLine` writes "Kalshi 97% on a 25 bp hike" since 6 Dec, but the morning report and the week ahead
stored before then still read "Kalshi Hike 25bps 97%, Polymarket 25 bps increase 97%" (each market's own label). `mdPlain` now
rewrites that form the same way (hike, cut or no change). Test: "an older odds line reads in one wording".
Same round: on a phone the strategist's "Next day, per market" table ran each row's four cells into a two-column grid (the base
cell hid, the move did not), so names, bars and numbers interleaved. The base cell now carries `mk-b` and hides with its header;
three columns remain (market, chance up, expected move). Test: "the next-day table keeps one market a row on a phone".

## Macro desk: the veteran's lines in dollars and words (6 Dec 2026)
Phone pass on the veteran's card: "the score shows no edge: auction" (the score's old label, lower case, missed by the AUCTION
rule) now reads "shows no edge" at the source (`council/veteran.mjs`) and on the page for stored notes; the channel table's price row
and the Fails-if list read "gold $3,794" and "the 10-week average $3,954" (they printed "gold 3794.59", "average 3954"); the
strategist's move-size line names "both error measures (MAE and QLIKE)". The observation keeps its plain number: the veteran's
fails-if line reads it back. The channel observations and Fails-if lines now go through `mdPlain`. Test: "the veteran's lines".

## Macro desk: the discussion's abbreviations stay on their line (6 Dec 2026)
A side of the discussion (`.side`) is a grid: the label, then the words. The words were bare text with `<abbr>` tags among them, so
each abbreviation ("10Y", "TIPS", "DXY", "COT", "10Y breakeven") became a grid item of its own: on a phone each sat alone on a line
before its value, and on a laptop it fell into the label column. The words are now one `<span>`, so the grid has two items and the
abbreviations flow with the sentence. Test: tests/macro-desk.test.mjs.

## Macro desk: a phone pass on What to do and the market pulse caption (6 Dec 2026)
- **What to do** (This week): on a phone the box's later rule (inset 16 / 24 px) won over the phone rule, and with the 36 px number
  column the steps wrapped every few words. Under 561 px the inset is 12 px all round and the number column 32 px.
- **The market pulse's caption** read "The lines: the last 60 sessions (gold: 30), latest 4 Dec". It now reads "Each line shows the
  last 60 sessions (30 for gold), up to 4 Dec". Test: tests/macro-desk.test.mjs.

## Macro desk: a folded line ends at a whole sentence (6 Dec 2026)
A folded section's one line (`.st-one`) is clamped to two lines (five in the simple phone view). Past the clamp it ended mid-word with
"…": on a phone Why read "Gold Macro Score −1.09 · No macro edge. Under +0.25 the macro layer has no direction…". `fitOne` now keeps
the full line in `data-full` and, when it overflows, drops whole parts from the end (a sentence, or a " · " part) until it fits, so
Why reads "Gold Macro Score −1.09 · No macro edge." The fit runs after the story is laid out, on a resize, on folding a section and on
switching the phone view. It covers the six lines built in `syncOne` (Your read, Next release, Why, Where price sits, What he expects,
Track record); the other three are short already. Test: tests/macro-desk.test.mjs.

## The morning report's weekend reopen follows New York's clock (6 Dec 2026)
On a weekend with no release, the daily report said "Markets reopen Sunday evening (22:00 UTC for gold and currencies)". The reopen
is 17:00 New York, which is 22:00 UTC only in winter; under US summer time it is 21:00 UTC. `reopenLine` (council/daily-report.mjs)
now works the time out from New York's clock for that Sunday: "Markets reopen Sunday evening (22:00 UTC, 17:00 New York) for gold
and currencies." Text only: the engine's own 22:00 UTC rollover and session rules are not touched. Test: tests/daily-report.test.mjs.

## Macro desk: the Fed's expected move in words, and changes with no direction counted (6 Dec 2026)
- **The event that matters most** (This week): a rate decision read "Expected 4.25% · previous 4.00%", two numbers to subtract.
  `rateMove` adds the move after the consensus when both are percentages and the event is a decision or a rate: "Expected 4.25%
  (a 25 bp hike) · previous 4.00%" (cut and no change too). Other releases are unchanged.
- **What changed since last week**: the count read "17 changes since 4 Dec · 5 up, 6 down", and 6 were neither. It now adds
  ", 6 with no direction". Test: tests/macro-desk.test.mjs.

## Macro desk: an older morning report keeps its macro headlines (6 Dec 2026)
The writer's rule (council/daily-report.mjs, 6 Dec: when two or more wire headlines touch rates, prices, the dollar, gold or the
economy, the others are left out) applies to reports written after it lands; today's 06:30 report, written before, still listed a
CEO's Senate hearing and a city's energy deals under "What happened". The page now applies the same rule when it draws that section
(`drMacroOnly`, with `MD_MACRO`, the writer's own words): only wire lines (an outlet or a site name before the colon) are filtered;
central-bank, auction and release lines stay. Display only. Test: tests/macro-desk.test.mjs.

## The morning report's Markets tab: a yield change in bp, four-decimal majors (6 Dec 2026)
The Markets tab read "US 10-year real yield 2.95% (+0.22 on the week)" (points, no unit), "Other majors: GBP/USD 1.29882 · AUD/USD
0.65842 …" (five decimals against EUR/USD's four a line above) and "$3,954 (50-day average (= the 10-week average))". The writer
(council/daily-report.mjs) now writes "(+22 bp on the week)" with a real minus sign and four decimals for the other majors (the
bracket was fixed on the same day by `lvLab`). Reports already written read the same on the page through three `mdPlain` rules.
Text only. Test: tests/macro-desk.test.mjs.

## Macro desk: the week ahead's notes without repeats, in the page's words (6 Dec 2026)
The Week ahead's "Before the print" gave the Cleveland Fed nowcast sentence four times, once for each of CPI y/y, CPI m/m, Core CPI
y/y and Core CPI m/m, and its notes were drawn raw: "Kalshi Hike 25bps 97%, Polymarket 25 bps increase 97%" and "headline -0.06%".
The writer (council/week-ahead.mjs) now gives releases of one day that share a sentence one entry ("CPI y/y, CPI m/m, Core CPI y/y
and Core CPI m/m (Thursday): …"); the page does the same for a file written before (`waNow`) and draws each note through `mdPlain`
("Kalshi 97% on a 25 bp hike", a real minus sign). Text only. Test: tests/macro-desk.test.mjs.

## Macro desk: a speech's plan card reads its tone, not a print (6 Dec 2026)
The Week ahead's plan card for a speech (e.g. "Friday: FOMC Member Waller speaks") said "No expectation is on file yet" and "Decide
now which side you take if it prints above and if it prints below": a speech has no number. `council/game-plan.mjs` `planOf` now gives
a speech or testimony (`SPEECH`) the fixed `SPEECH_PLAN` card: the tone on rates and inflation, a hawkish / dovish side decided in
advance, headlines as noise until a candle closes, then what was said beside how gold moved (no scorecard). The page (`waSpk`) maps
an older stored file the same way and heads the middle step "During the speech". Test: `tests/game-plan.test.mjs`.

## Macro desk: a release on the next UTC day names its New York time (6 Dec 2026)
The Week ahead files each release under its New York day, so the RBA's 03:30 UTC Tuesday decision sat under Monday and the strip's
Tuesday read "RBNZ Rate Statement 01:00 UTC" for a Wednesday 01:00 UTC release. A day's release whose UTC date is the next day now
reads "Tue 8 Dec, 03:30 UTC (Monday 22:30 in New York)" (`WA_NY`), and the strip names the UTC day ("Wed 01:00 UTC"). The grouping
is unchanged. Test: `tests/macro-desk.test.mjs`.

## Macro desk: the week strip leads with the US release, not a speech (6 Dec 2026)
The Week ahead's day strip showed each day's earliest high-impact row, so Wednesday 9 Dec read "CAD Overnight Rate 14:45 UTC" on the
Fed's day and Monday read an ECB speech before the RBA's decision. Within the same impact, a US row now leads (gold's market) and a
speech, testimony or press conference comes after a number or a decision (`WS_RANK`); time breaks the tie. Test:
`tests/macro-desk.test.mjs`.

## Macro desk: the US economy and the yield curve (22 Dec 2026, owner: "Improve Markets and Macro")
A folded section `#s-econ` between Why and Week in review: the Fed's rate and what it is after core PCE, inflation against the 2% goal, jobs with the Sahm
reading, the curve in words and drawn, and the thirteen main releases with the print before, a year ago and two years as a line. The folded line gives core PCE,
unemployment, payrolls and the 10-year less 2-year gap. Data and drawing are shared with the Markets page: `docs/notes/desk.md` "Markets: US economy, the yield
curve, the currency heatmap and exports". Information only: the Gold Macro Score, the veteran and every rule are unchanged and do not read it.

## Macro desk: at the same minute the US release leads (23 Dec 2026)
On 23 Dec "Next release" and "What to do" led with Canadian GDP while US Core PCE, the week's event, came out at the same minute ("before it, CAD GDP"). The list was sorted by time only. `upcoming`
in `council/playbook.mjs` and `usFirst` in macro-desk.html put the US release first when the times are equal. Test: `tests/playbook.test.mjs`.

## Fed odds stop at the meeting (23 Dec 2026)
Home, the Macro desk and the morning report still quoted the prediction-market odds of the 9 Dec Fed decision on 23 Dec. The odds file keeps its last reading, and with no meeting after 9 Dec on the
calendar (the 2027 dates come with `council/events.mjs`) nothing replaced it. `oddsAhead` in `council/hard-data.mjs` gates both writers on the meeting's own time; the two pages drop the line from a file
written before it. Test: `tests/hard-data.test.mjs`.

## Late reports say which day they are about (23 Dec 2026)
- Macro desk, morning report: a report of another day (an older one from the list, or the newest when today's is not written yet)
  still said "Today, Wed 23 Dec" and "Today: Canada GDP". `drDay` names the day instead, and the line under the title says "the
  newest one, not today's".
- Home's week brief: a plan whose week has ended is headed "The last week on file" and its "What to expect" is left out (it said
  "A short week: US markets closed Friday" the week after). Weekends keep the plan just finished.
- Profile, Face ID and fingerprint: an answer that is not JSON left "Loading…" for good; it says the list could not be loaded.
Tests: `tests/late-reports.test.mjs`.

## The US table names a month that has no figure (23 Dec 2026)
- US prices were not collected in October 2025, so CPI and core CPI have no yearly change for October 2026. The US economy table (`assets/us-economy.js`, Markets and the Macro desk) put September under "Before" beside a November figure without saying so. It names the month now (`gapped`), with a line below the table.

## The strategist skips 25 December and 1 January, and says why the composite votes against its percentage (24 Dec 2026)
- `targetDay` (`council/macro.mjs`) skipped weekends only. The candle of 25 December and of 1 January is about an hour long (the evening
  reopen), yet it got a full day's forecast (gold ±1.38% on 25 Dec 2026) that was then graded. Those two dates are skipped now: on 24 Dec 2026
  the forecast is for Monday 28 December. Entries already in the log are left as they are, and the replay is unchanged.
- The "Macro composite" driver could read "55% gold-supportive" and still count against gold, because rising real yields with a strong dollar
  overrule its percentage. Its line now says so. The vote itself, the weights and every number are unchanged.

## A dated call counts the close of the day it was made (24 Dec 2026)
- `resolveCall` (`council/outlook.mjs`) read only the closes after the issue date. A call is made during its issue day, from the close before, and its
  odds count that day as the first session; the page (`callStatus`) already said "already happened" for it. So "gold closes at or above X on some day"
  could be reached on the issue day and still be scored as missed. The issue day's close counts now.
- Measured on the 113 gold calls scored so far: two results differ (both made on 9 Nov 2026: the $4,100 touch happened and was scored false; H1 of that
  week was scored true though its guard was hit first). The record is append-only, so those two stay as they were scored; calls scored from now on use the
  corrected rule.
- Week ahead: the gotobi rule said the demo account runs it. That job opens nothing since 4 Dec 2026, and the line now says so.

## Macro desk: funding against the range, and what would change a view (24 Dec 2026)
- The funding line always said "inside the Fed's range". SOFR and fed funds are now each placed above, inside or below it (SOFR can trade
  over the range at year end). SOFR is compared with the reserve rate of its own day: FRED carries that rate days ahead.
- The Bank of Japan's decision is dated by the day it comes out (22 Jan), not New York's evening before.
- Briefing: "flat 7 bp" reads "little changed (+7 bp)"; after a rise in real yields the thing that would change the view is a fall, not a
  further rise; the 2-year's note on EUR/USD follows its direction; the Gold Macro Score is no longer dated in the future.
- Morning report: a US holiday line no longer carries the calls' scoring rule.

## The CFTC's positioning report comes out twice a week (24 Dec 2026)
Since 16 Dec 2026 the CFTC publishes the Commitments of Traders on Wednesday (Monday's positions) and Friday (Wednesday's); press
release 9336-26. The code took each report as one week, so "on the week" was a two-day change and "4 weeks" about two and a half. On
the file of 24 Dec sterling read "big buying this week" (+11,737, z 1.57) while the week's change was −1,956; the Canadian dollar
had a false flow signal too, and the S&P 500 read −17,907 for +52,594.
- `council/cot.mjs` `weekBack` / `weeklyRows`: a report is compared with the one closest to a week before it. Percentiles, flow z, the
  four-week change and the small charts count one report a week. The second report of a week (`mid`) is shown and never tested. On
  the 4,554 weekly rows before 14 Dec every feature is unchanged, so the study's numbers stand. The strategist's and the veteran's own
  gold rows (`council/macro.mjs`, `veteran.mjs`) use the same helper; `publicLag` = 3 days for the new schedule, 4 before.
- The other markets' card (`council/positioning.mjs`) reads the same functions (peso on the week: −47,903, not −8,656).
- Veteran: a speech, press conference or statement has no "print" to wait for (`noNumber`); a flat real-yield channel "turns against
  gold", it does not "end the support"; a release whose number was never captured says "no print on file" after 48 hours.
- The calendar feed carries no actual, so none of the 82 captured releases had a first print: see "First prints from FRED".

- Trade review: a stream over ten markets is "Replica", not "Gold replica". Data health: missing cTrader keys are said in words.

## First prints from FRED, and GDP read from the right quarter (24 Dec 2026)
Three faults in how the results of US releases were read.
- **No release ever got its result.** The calendar feed carries no "actual", so all 82 captured releases stayed without a first print.
  `council/veteran.mjs` `attachPrints` now takes the main US ones (CPI and core CPI m/m, core PCE, jobs, unemployment, earnings, PPI,
  retail sales, GDP, the Fed's rate) from the FRED series already on file, once, within 48 hours, and only from a read made after the
  release (`redfolder.mjs` `printOf`). Other countries, y/y figures and ISM still say "no print on file".
- **GDP.** The November and December estimates were looked up in the fourth quarter instead of the third: empty at first, then the next
  quarter's number. A GDP estimate or a policy rate read before its release no longer counts as its result.
- **Core PCE of November** rose 0.2458 %, published as 0.2 %; the nowcast file says 0.25 and rounding that again gave 0.3, a false hit in
  the prep record and wrong "exact" marks in the source record. `printed1` lets the index settle a second decimal of 5; the stored
  record's rounding is corrected at the next run, its value never changes.
- The release series are read twice a day (the second time from 15:00 UTC) so a 13:30 release shows the same day. Free data, 10 small files.
- A jobs surprise is in thousands ("+30K"), not "pp".
