# macro-dashboard — working notes

## Start here (map, 9 Nov 2026; checked against the code 11 Nov)

Aureum Desk (first called Meridian X): a paper-trading desk run by an automated council, live at https://aureumdesk.co.uk (a
Cloudflare Worker, `cloudflare/`; the old meridianx.dev / Vercel site is gone). The owner's plain-English
explainer is `MERIDIAN-X.md`; decisions waiting on the owner are in `docs/owner-decisions.md`; Fred's connector guide is
`docs/fred-mcp.md`. The history and detail of each feature are in `docs/notes/` (one file an area): read the one you touch.

**Absolute rules** (never break them, whatever a task, a study or a helper's PR says):
1. **Every trade has a stop**: council, ICT, the cTrader mirror and ChronosTrade. No change may remove a stop, move it away from
   its anchor or loosen a trailed stop; a mirrored position without a stop is closed.
2. **Paper trading and cTrader demo accounts only.** Nothing is ever sent to a live account. **One exception, made by the owner on
   27 Nov 2026** (docs/owner-decisions.md item 64, section "The live account"): `council/live.mjs` and the `--live` mode of
   `council/nq-demo.mjs` / `council/vb-demo.mjs` may trade ONE live account the owner names, only while config.json `live.on`, the
   environment's `CTRADER_LIVE=on` and that account all agree. Never widen it to another job, book or account without the owner.
   **A second exception, made by the owner on 30 Nov 2026** (item 65): `council/live-obsidian.mjs data carlos` trades the member
   Carlos's own live account ending 0557 (the Obsidian desk, the owner's settings), only with Carlos's own sealed trading approval
   (`ctrader/tokens-carlos.json`), config.json `liveMembers.carlos.on` and `CTRADER_LIVE=on`.
   **Widened by the owner on 30 Nov 2026** ("Make the connection to ctrader be available to any user I allow"): any member the owner
   allows on the Users page (permission "Live trading" = the last digits of that member's one live login, `perms.liveTrade`) may give
   the bots trading access on their Profile; the same Obsidian-only, owner-settings, own-approval and `CTRADER_LIVE=on` locks apply.
   **Widened again by the owner on 2 Dec 2026** ("and anyone can link his ctrader account aswell", chose "Any member, no approval"):
   every signed-in member may connect ONE live account of their own on their Profile, naming its last digits themselves; the owner
   refuses a member with `perms.liveTrade: 'no'`. The same locks apply. Never widen it to another desk, job or account type.
   **Narrowed by the owner on 6 Dec 2026** (item 69, "I'll decide which account will have access to it"): only a member the owner
   allows on the Users page (`perms.liveTrade` = digits, or `'yes'` = they pick the account; Carlos's built-in digits) sees the
   Live trading card and may connect; everyone else is refused and an earlier self-made connection stops being used.
3. **The owner approves every live rule change.** The Coach, studies and helpers' PRs only propose (`research/proposals/`, the
   week pane's "Decisions waiting"); owner rules (`userOwned`) and live setups stay out of the Coach's reach.
   **One exception, made by the owner on 10 Nov 2026:** Fred has full control of the ICT edge. Through his connector he may
   change the ICT edge's own files without the owner's review once the automatic checks pass (section "Fred applies ICT
   changes"). Rules 1 and 2 still bind him: a stop guard he cannot edit keeps every ICT trade on a stop, paper and demo only.
   Everything outside the ICT edge still needs the owner.
4. **Backtests run 2020 → now**, pre-registered, net of costs, in sample vs out of sample; never call something an edge without
   n and t. ICT stays a separate edge: never mix it into council systems, filters or reports.
5. **No paid services** beyond what the owner approved (Cloudflare Workers Paid, and the language-model key of the AI features with
   their own budgets). Keyless public data and free GitHub Actions minutes (the repo is public).
6. **No model names in repo files** (code, comments, docs, page text). Commit attribution lines are not repo files.
   `tests/no-model-names.test.mjs` scans every tracked text file (out/ excluded); its short allowlist names each exception and why.

**Where things live**
| Path | What |
|---|---|
| `market-structure.html` | The Desk (built to `/` and `/market-structure.html`): home, council panes, desks (ICT, Mosha, Engulfing, MSNR), the trade journal (`assets/ms-tj.js`), profile, users, the guest page (its Charts view became Charts Pro on 5 Dec 2026: section "The charts are Charts Pro") Public / admin split: `docs/notes/desk.md`. The Mosha desk's scripts are `assets/mosha-*.js` |
| `macro-desk.html` (`/macro-desk`) | Macro desk: veteran glance, event playbook, score / levels charts, briefing, calls, COT |
| `backtest.html` (`/backtest`) | ChronosTrade replay lab; engine `assets/backtest-engine.js`, review charts `assets/bt-review.js`, effects `assets/bt-fx.js` |
| `charts-pro.html` (`/pro`) | Aureum Charts Pro: THE charts, members and guests (`docs/notes/charts.md`); `assets/cp-core.js`, `charts-pro.js`, `charts-pro.css`, `cp-markup.js`, `cp-scripts.js`; the Desk's engine, indicator library, instrument table and two style blocks are copied in at build (`scripts/charts-pro-page.mjs`) |
| `markets.html` (`/markets`) | Markets: pick a currency or market, see price, chart, levels, history, the council's read; `assets/markets.js` (`docs/notes/desk.md` "Markets") |
| `live.html` (`/live`, owner only) | Live account page: the bot's settings, state and results |
| `edge-lab.html` | Side page; shared look `assets/mx-page.css` + `assets/mx-nav.js`. `/veteran/` holds the veteran's library files (`scripts/veteran-index.mjs`) and sends a visitor to the Macro desk's Library tab |
| `app.webmanifest`, `sw.js`, `offline.html`, `icons/`, `assets/pwa.js` | Installable app (head tags added at build by `scripts/pwa.mjs`, never by hand; the same step links `assets/mx-ease.js`: scroll hints and "Back to top" on every page) |
| `api/` | The site's functions, run by the Cloudflare Worker (`_*.js` are shared modules): sign-in (`login`, `logout`, `me`, `_session`, `_accounts`, `_guard`), `/cdata` (`data.js`), `/md/bars` + `/md/stream` (OANDA), `mcp.js` + `_ictlab.js` (Fred's connector), `ctrader-link`, `users`, `profile`, `notify`, `sounds`, `trade-journal` (each member's own trade journal), `mosha` (the Mosha desk's trade log), `mosha-lessons` (the lessons its teacher sends), `edge-analyst` (AI second opinion on each live entry; no card on the Desk since 3 Dec 2026), `trade-review` (+ `_trade-review`: the language-model part of the trade review), `status`, `bridge` (17 Nov 2026: `push`, `alert-cron`, `run.js`, `tv-webhook`, `pine`, `og.mjs`, `_flags` removed, section "Simplified") |
| `council/` | Council members: `trader`, `analyst`, `coach`, `macro`, `macroscore`, `veteran` (+ `briefing`, `glance`, `calibration`, `playbook`, `outlook`), `cot`, `cbrates` (central bank rates from the BIS, for the Markets page), `options-vol` (implied volatility and skew from CondorEdge's keyless feeds, for the Markets page), `market-news` (headlines filed by market, for the Markets page), `correlations` (what each market moves with, from the daily candles, for the Markets page), `backdrop` (CondorEdge's macro feeds and central bank odds, for the Markets page), `crucial` (17 FRED market, credit and commodity series, for the Markets page), `inventories` (the EIA's weekly oil and gas stocks against their five-year average, for the Markets page), `positioning` (CFTC speculators' positions in 12 markets the COT desk does not cover, for the Markets page), `world-data` (inflation, real effective exchange rate, 10-year yield and unemployment of each currency's country, for the Markets page), `trade-review` (after-the-fact check of the trades taken, proposals only), `ctrader-*` (demo mirror), `datacheck` / `datahealth` / `health`, `digest`, `research-ledger`, `datasync` / `jsonio`, `scoreboard.js` (the edge scoreboard's functions, read by the digest); the desk trackers `mosha-desk`, `edge-desks`, `edge-desks-2`; the demo jobs `vb-demo`, `gotobi`, `nq-demo`, `dom-demo`; the live jobs `live`, `live-obsidian`, `live-account` |
| `ict/` | ICT desk tracker, replay, CME calendar; its rule book is `.claude/skills/ICT/SKILL.md` |
| `research/edge/<topic>/` | Pre-registered studies (preregistration, `RESULT.md`, `result.json`), published to the Edge lab; `research/proposals/` = owner proposals; `research/macro-veteran/` = the veteran batch |
| `tests/` | `node:test`, offline; pinned council-data copies in `tests/fixtures/` |
| `scripts/` | `build.sh`, `audit/` (`smoke.cjs`, `chronostrade.cjs`, `pwa.cjs`), `daily-cache.mjs`, `make-icons.mjs` |
| `out/` | The built site, **committed** (CI fails when it is stale) |
| `council-data` branch | Everything the bots write (trades.json, snapshot.json, `ict/`, `macro/`, `ctrader/`, health.json, digest.json, `research/…`); the site reads it through `/cdata`. Never commit bot output to `main` |
| `.github/workflows/` | `council.yml` (the loop), `watchdog.yml`, `tests.yml` + `ci.yml` (CI), `cloudflare-deploy.yml` (the site), `ict-apply.yml` + `ict-apply-merge.yml` (applied ICT changes: on for Fred since 10 Nov), research / cache workflows (mostly manual) |

**Build, test, CI**
```sh
sh scripts/build.sh                    # builds out/; commit out/ with every page, asset or study change
for f in council/*.mjs ict/*.mjs api/*.js research/edge/*.mjs; do node --check "$f" || break; done
node --test tests/*.test.mjs tests/*.test.js
node ict/audit-test.mjs && node council/alerts-test.mjs && node council/proposals-test.mjs
# page checks (Playwright): serve out/ on $PORT (default 8766), e.g. python3 -m http.server 8766 --directory out, then
node --use-env-proxy scripts/audit/smoke.cjs && node --use-env-proxy scripts/audit/chronostrade.cjs
```
CI on every PR and push to `main`: `tests.yml` (syntax, unit tests, pinned audits) and `ci.yml` (build matches `out/`, page smoke
test, ChronosTrade audit). Keep new tests offline. The site deploys to Cloudflare with `cloudflare-deploy.yml` (section "Cloudflare
move"); the GitHub Pages copy (`deploy.yml`) and the Vercel deploy gate were removed on 17 Nov 2026.

**How it runs**: `council.yml` is the loop (GitHub Actions, restarts itself every ~5 h). One round takes **about 11-12 minutes**
(the members' work, then a 4-minute wait in which the Trader and the mirror run again every minute), so "every 2nd round" is
~23 min, "every 3rd" ~35 min (ICT desk, research ledger) and "every 6th" ~70 min (Macro strategist, veteran, COT). Older notes
below that say "5-minute round" or "~25 min" predate the quick pass. The loop is the ONLY council runner: the Vercel backup runner
(`api/run.js`, its crons and the Edge Config switches) and the never-installed VPS runner (`council/live.mjs`) were removed on 17 Nov
2026 (section "Simplified"). The Worker's one cron (`*/10`) runs the Blob backup / store mirror, the edge analyst and the trade
review. `watchdog.yml` pages when the loop stops.

**The detailed notes** are in `docs/notes/` (moved out of this file on 3 Dec 2026; map in "Where the notes are" below). Read the
file of the area you touch before changing it. A new dated note goes into that file, not here; this file keeps the rules, the
map and the standing instructions.

**Owner-facing docs** (11 Nov 2026: both re-checked against the code): `MERIDIAN-X.md` is the plain-English explainer;
`docs/owner-decisions.md` opens with "What needs you now" and every item carries a dated status line. Item numbers are stable
(1-69 today; add new ones at the end, never renumber), because this file, the studies and the tests cite them.

## Where the notes are (3 Dec 2026)
| File | What | Sections |
|---|---|---|
| `docs/notes/platform.md` | Hosting, sign-in, API, app shell, audits and design passes | 57 |
| `docs/notes/desk.md` | The Desk page: Home, Council panes, accounts, users, phone view, the Markets page | 65 |
| `docs/notes/charts.md` | Charts on the Desk and Charts Pro | 108 |
| `docs/notes/chronostrade.md` | ChronosTrade (the replay lab) | 20 |
| `docs/notes/macro.md` | Macro desk, the strategist, the veteran, daily reports, week ahead | 142 |
| `docs/notes/council.md` | Council systems, the Trader, costs, the demo mirror, reliability | 26 |
| `docs/notes/ict.md` | ICT desk, its replay and Fred's connector | 7 |
| `docs/notes/desks.md` | Mosha, Engulfing and MSNR desks: readings, trackers, markings | 31 |
| `docs/notes/equinox-live.md` | Equinox, Obsidian, the demo jobs and the live accounts | 43 |
| `docs/notes/research.md` | Studies, forward records and the auto-researcher | 98 |
| `docs/notes/archive.md` | Removed features (history only) | 21 |

Section titles per file (search the file for the title):
- **platform.md**: Cloudflare move; The 18 Nov 2026 outage and what the deploy now does; Sign-up, email verification and password reset; The watchdog's own timer; Working areas in the graphite look; Vercel; Loop watchdog; Desks in graphite; Sign-in and guest polish; Sign-in card and guest page: honest and main system only; Phone sign-in like the owner's Figma example; Sign in with email or username; unique usernames; Home's forward line, data revalidation, the logo on the sign-in screen; Face ID / fingerprint sign-in with passkeys; Server-side sign-in; Styled dialogs; Desk notifications; API hardening; API review; Load performance: delivery layer; Installable app; Post-merge QA sweep; Post-merge QA sweep; Post-merge QA sweep; Browser audits: false failures traced to their causes; Desk load: one request per file, late loading; /cdata conditional answers; The council's own OANDA candles; Soft look; Design pass: enjoyable to use; Lumen look; Reach and scrolling; Motion and touch pass; Haze look; Light by default, and the planet mark; Solid floating surfaces and quieter toasts; Side pages: header switch on a phone, Macro tab links; One look on every page; The plain mark; Crystal finish; Professional type: Inter; Site pass: three audits and their fixes; Laptop first; Sign-in screen: win / loss inks on its dark cards; Keyboard pass: skip links and the market list's Escape; Edge lab dates in words, and a page for a link that leads nowhere; Edge lab: plain study names, rules in words, what the verdicts mean; Edge lab: descriptions without file paths, market codes as names; Edge lab: verdict lines and notes without file names; the way back from the offline page; 404 and offline in the member's colour, the side pages' switch at 481-760 px, why the smoke run misses data; ChronosTrade's switch on a phone, page addresses revalidated, a heading on ChronosTrade; First load on a phone, the update path, dead links; M5 candles when idle, a focus ring on every page; Page script hashes; Bounded requests and early-response security headers; Security headers: CSP, COOP and security.txt; Security pass: server side (10 Dec 2026); Security pass: pages; Security pass, 9 Dec 2026.
- **desk.md**: Public / admin split; Loss review; Home and navigation; Last seen on the Users page; Users page; Main systems first; Simple phone view; This week report; Edge scoreboard; Guests: one page; Profile page and guest view; Accounts, desks, header switch, gate; Profile page like the owner's Figma example; The signed-in screen; Profile photo and name on the server; Account surfaces, quality pass; Profile pass; Profile in two groups; The photo on a phone's header; Structure pass, Desk; Profile in sections; Page pass: phone trades, desk rows, mirror log; Plain dates on the desks; The Obsidian desk on a phone; Plain dates in the Council panes; Stopped systems in the Council panes; Stopped systems' headings in the Council panes; Stopped systems on Home and the forward card; Council tabs, the Obsidian view and the Profile on a phone; Tap sizes, Home's council line and the Users page; Obsidian for a member, the Coach's rules and the live account cards; Home at a glance, the Users list, the desks' strip; Council trades, the Profile on a phone, Obsidian's numbers; Home's captions, the Council in plain words, Users on a phone; Markets; Markets: where each number comes from; Markets: what the options market expects; Markets: headlines for each market; Markets: what each market moves with; Markets: the backdrop; Markets: what drives each one in particular; Markets: the country's numbers; Markets: the crucial numbers; Markets: who is positioned; Weekly oil and gas inventories; Markets: the page in tabs; Markets: the monitor, and the road to a terminal; Markets: the command bar; Markets: the movers; Markets: the economic calendar; Markets: the rates monitor; Markets: top news across markets; Markets: the watchlist; Markets: price alerts; Markets: the panels; Markets: the market regime; Markets: the risk planner; Markets: what moves together, and the typical day; Markets: the Now strip; Markets: Before you act, with how busy it is and the mood; Markets: what stands out; Markets: my trade ideas; Markets: today in four lines; Markets: open to every visitor; Markets: 44 px taps on a touch screen; Week brief, trade journal and account chips; The account chips' floating P&L moves live; Connect cTrader from the Journal, the trading card by the owner's word; Home for every member; The Aureum Desk chatbot, stage 1: the knowledge layer; The Aureum Desk chatbot, stage 2: the owner-only endpoint; The Aureum Desk chatbot, stage 3: the chat panel; Facts beside the chart: the data behind a market.
- **charts.md**: The lab's look; The owner's Quant Lab brief: the split leak and the draft schema; Closing the gaps to TradingView and cTrader; Reports, round 3 of the tester's match; Optimisation, round 2 of the tester's match; Fill model, round 1 of the tester's match; Strategy tester page, saved on the account; Exchange price ticks on the charts; Guests on the charts, wide-screen density; Charts: markup switch and settings groups; Meridian markup: closed candles, failed breaks, line chart, more histo; Meridian markup: fresh entry zones after BO / iBO; Meridian markup: the Mosha layer; Meridian markup: the market cycle; Any timeframe on the Desk's Charts, and a quieter toolbar; Charts: market on the toolbar, no price chips, more forex pairs; Structure assistant on Charts; Charts fit the window, a phone on its side, the watchlist; Phone charts in an app look; Charts toolbar in groups; One frame on Charts; Charts status bar, watchlist headings, one-line chart headers; Charts: a waiting card on an empty chart, the market's hours in the st; Charts: one-line price line, readable menus; Legend on the free charts; Quick type and drawing undo on the Charts; Charts speed; Indicator values in the chart legend; Charts in a trading-terminal look; Charts bug hunt; Charts full screen, roomier; Charts on a phone: full screen and the Style panel; Drawing rail on the left, floating favourites; Fibonacci, arrow and text drawings; More drawing tools and 18 more indicators; Live candles with no delay, bid / ask lines, paper orders from the cha; Message the desk, and the charts announcement; Desk smoothness and toolbar order; Macro desk charts; Badge inks; Why the desk totals fell, 30 pips in each market's own pip, EG barrier; An engulf completes within four candles; Chart marks, one colour a kind; M1 BO at the tap of a barrier; A live chart on each edge desk; H4 EF barrier to the next H4 EG, and the H4 engulf map on the live cha; Colour faults after the soft look, and charts that use the page; Members write their own indicators in Pine Script and MetaTrader code; Paper look on the Charts, and the faint ink in the soft look; Wheel bar on the Charts; FVG tap after a continuation move, then an H1 QM or an M15 CHoCH; The FVG tap after a continuation move, other timeframes, on the holdou; Chart visual pass; Charts Pro, step 1a: the Desk's markups; Charts Pro, step 1b: the Desk's other chart layers; Charts Pro in the crystal look; Charts Pro, step 1c part 1: the Desk's indicators, members' scripts, the volume profile; Charts Pro, step 1c part 2: the paper trading account; Charts Pro, step 1c part 3: market phase and the structure assistant; Charts Pro, step 1c part 4: yearly candles, percent scale, compare, bid / ask lines; Charts Pro, step 1c part 5: crypto; Charts Pro, step 1d: guests; Step 2: the Desk's Charts view is gone, Charts Pro is the charts; Charts Pro: the account menu; Charts Pro: one chart again, and the short legend of a small chart; Charts Pro on a phone: a top bar that fits, two charts with room or a switch; Charts Pro: "Only this chart" beside the phone switch, whole names in the watchlist; Charts Pro: the indicator dialog fits the screen, one-line names; the watchlist's change fades under the remove button; Charts Pro: the indicator search pinned on top, folding groups on a phone, the Tools menu in two lines; Charts Pro: indicators fold to one row, the Markup in two columns, and the Markup on a phone; Charts Pro: the phone Markup sheet, and an empty chart that says what it waits for; Charts Pro: day names on the time axis, and the level tags off the price scale on a phone; Charts Pro: the last price clear of the scale's numbers on a phone, the day in the crosshair, the toolbar at 1101 px; Charts Pro: the crosshair price label on top on a phone, the toolbar on a tablet; Charts Pro: one More list for the phone and the tablet, 32 px buttons with a mouse; Charts Pro: the dates of rounds 7-11, the brand link on a tablet, 32 px to 1279 px with a mouse, the phone legend; Charts Pro: one price format a market, 32 px buttons with a mouse from 1280 px, a phone on its side; Charts Pro: a phone on its side, the chart taller and the watchlist beside it; Charts Pro: the drawing rail's arrows, the selected timeframe in the accent, the day change on a narrow phone; Charts Pro: the market's name whole on a narrow phone, the rail's names on touch, the popovers by keyboard; Charts Pro: the other pressed choices in the accent, the market search by keyboard, a narrow phone on its side; Charts Pro: the range in use, the script editor on a phone, arrow keys in the menus; Charts Pro: the editor's example and Save, a compact draw strip, synced ranges, the chart for a screen reader; Charts Pro: the Keys card for a screen reader, replay and the watchlist on a phone on its side, line numbers in the editor; Drawings: a line's own colour and its exact price; Charts Pro: the Long / Short position tool, and copy-paste for drawings; Charts Pro: faster level editing; Charts Pro: a cleaner chart, and favourites; Drawings: the style bar stands away and can be moved; Charts Pro: drawings remember their style, the favourites bar moves; Charts Pro: indicator settings like TradingView; Charts Pro: the strategy tester; Charts Pro: an indicator on a higher timeframe; Charts Pro: compact lists with a mouse; Charts Pro: the indicator dialog as chips; Charts Pro: a script's inputs as fields, and setups from your own indicator; Charts Pro: the strategy tester shows its trades (and its audit); Charts Pro: a design pass on the buttons and menus; Charts Pro: a phone audit of the newer panels; Charts Pro: one set of form controls; Charts Pro: the position tool shows its size; Charts Pro: the other panels in the tester's design; Charts Pro: Shift aligns a drawing as it is placed; Charts Pro: a compact style bar, a fill colour, templates and drawing sets; Charts Pro: chart keys like TradingView; Charts Pro: an app look; Charts Pro: a fixes batch from the study; Charts Pro: a dashboard look, stat cards above the chart; Charts Pro: the favourites bar in the dashboard look.
- **chronostrade.md**: Backtest lab; ChronosTrade design pass; ChronosTrade battles, seconds charts, compact order bar; ChronosTrade's chart tools on the Desk's Charts; Paper account, order flow and full screen on the Desk's Charts; Chrono; ChronosTrade trade effects; ChronosTrade sounds chosen by the owner; ChronosTrade audit: the Topstep check and a first-day failure; Workstation layout; ChronosTrade premium pass, and the mark in the site's colour.; Workstation finish: keys with depth, icons, the session at a glance; ChronosTrade design pass: labels, the side column, the journal; ChronosTrade: dates in words; ChronosTrade: the toolbar clock fits; ChronosTrade: a focus ring on the fields, and the first-run card never hides a control; ChronosTrade: a new member's first order and the report's next step; ChronosTrade: the checklist warning waits for the checklist, and the leak card on a phone; ChronosTrade: the summaries with 0 to 2 trades, and the phone's controls with a trade open; ChronosTrade: the first replay in three steps, and a faster replay on a phone; ChronosTrade: the page paints before its scripts load; ChronosTrade: full screen is solid.
- **macro.md**: Daily reports at 06:30 London; London Strategic Edge data, owner only; Macro strategist; Macro veteran; The "macro" account lands on the Macro desk; Macro veteran revision 1.3; Macro veteran: the 1.4 research outputs; Macro veteran revision 1.8; The veteran reads the release ledgers before the next release; The veteran reads the owner's briefs and research maps; Red folder study; Week ahead; Week in review; Hard-to-find data; Hard-to-find data, second batch; Your plan for the week, and the source scorecard; Nowcast against consensus: a forward record; Nowcast against consensus on 2022-24; Review of the 20 Nov macro work; Macro brain audit: what the veteran's output got wrong, and the week-a; Red folder surprise study; Two gauges of the macro rule book: VIX panic and the 2-year against th; Stress and reaction rules of the macro rule book; Blow-off veto on the Gold Macro Score; Veteran's calls; COT positioning desk; Veteran's calls: track record and COT calls; The veteran's briefing; The veteran at a glance, self-calibration, what changed; The veteran's event playbook; Macro desk calm pass; Macro desk: design pass on the newer sections; Macro desk: simple phone view; Macro desk: Your read, today / this week / this month; The veteran's closes are as fresh as the strategist's run; The macro rule book's Donchian swing rule; FRED studies of 24 Nov 2026; Financial Times headlines and the news wire; Macro desk: three groups, a goal and an action on each section; Macro desk look pass; Macro desk: the opened sections; Macro desk: words and the release plan; Macro desk: the market pulse; Macro desk: the levels on a price chart; Macro desk: the week at a glance; Macro desk: the calibration card says what it counts; Macro desk: the week in review, day by day; Macro desk: the daily report, the rest folded; Macro desk: the next event over a weekend; Macro desk: the last weeks as a small chart; Macro desk: readable headlines, and a release with no number; Macro desk: the folded lines of Where price sits and What he expects; Macro desk: the week ahead's folded line; Macro desk: your research, one line a document; Macro desk: the track record, week by week; Macro desk: the red folder study, every release day at a glance; Macro desk: the hypothesis cards read at a glance; Macro desk: what changed since last week, in groups; Macro desk: the discussion in words; Macro desk: the veteran's releases as a list; Macro desk: the strategist's brief in paragraphs; Macro desk: one way to write a date; Macro desk: the pair of cards on one line; Macro desk: the daily report's long lines end at a sentence; Macro desk: the This week card on a phone; Macro desk: short level names where room is short; Macro desk: the veteran's channel table and fail conditions; Macro desk: no empty release column, no file paths in Your read; Macro desk: the strategist's Coming up list without repeats; Macro desk: the key insights card stays in view; Macro desk: no "repository" in the page's words; Macro desk: the next release's case table without an empty column; Macro desk: the morning report's headlines are macro news; Macro desk: plain words in the Week ahead plan and the Why insights; Macro desk: plain dates in the sources, COT and ledger tabs; Macro desk: "undefined of 20 analogs" fixed, plain dates in What he expects; Macro desk: plain dates everywhere, as each part is drawn; Macro desk: every Brier score in words; Macro desk: the hypothesis card in words; The veteran waits on the next US event; Macro desk: the week's event first, not a release that barely moves gold; Macro desk: a price on the level, one row a price; The strategist's Coming up keeps the US releases; An event day is a CPI, jobs or Fed day; Macro desk: the channel leans in words; Macro desk: Next release says the week's event first; Macro desk: the forecast ledger in words; Macro desk: the library's own lines in the page's words; Macro desk: the folded Next release card on a phone; Macro desk: the Red folder study opens on the soonest release; Macro desk: a speech's cases as a tone, and the calibration line in words; Macro desk: the morning report's sections stay in one column; The week in review: past releases, minus signs and thousands; Macro desk: level names on the price ladder end at a word; Macro desk: your research names its documents, not their files; Macro desk: the release table's signs, consensus and missing minutes; Macro desk: the library's documents fit a phone; Macro desk: "none on file" for a missing consensus; Macro desk: the market pulse's units and period; Macro desk: the section bar is solid; Macro desk: a speech's cases read as a tone; Macro desk: the section bar marks the section being read; Macro desk: the score's label and minus signs in words; Macro desk: the score's inputs in words; Macro desk: the channel votes and the next-day chance in words; Macro desk: positioning as a percentile in words; Macro desk: the channel table's shorthands explained; Macro desk: no heading level skipped; Macro desk: one name for the Fed decision; Macro desk: the honesty check in words; Macro desk: the shock clues in words; Macro desk: the Fed odds in one wording; Macro desk: the second number says what it is; Macro desk: the This week card names the Fed decision too; Macro desk: a central bank's event without the currency in front; Macro desk: "usually 57%" for the base rate; Macro desk: calendar lists shorten a central bank's event too; Macro desk: the COT study in words; Macro desk: each market's COT edge line in words; Macro desk: the scoreboard's test score in words; Macro desk: the sources tab's shorthands explained; Macro desk: the CPI-day rates study in words; Macro desk: a call reads "55% chance", not its slot code; Macro desk: the score's input says which side of usual it sits; Macro desk: the score's inputs say which side of usual they sit; Macro desk: COT weeks in words, headline characters, one h1; Macro desk: the news wire keeps the macro headlines; Macro desk: the discussion explains its shorthands; Macro desk: a phone pass on This week; Macro desk: the Fed odds in one wording on older lines; Macro desk: the veteran's lines in dollars and words; Macro desk: the discussion's abbreviations stay on their line; Macro desk: a phone pass on What to do and the market pulse caption; Macro desk: a folded line ends at a whole sentence; The morning report's weekend reopen follows New York's clock; Macro desk: the Fed's expected move in words, and changes with no direction counted; Macro desk: an older morning report keeps its macro headlines; The morning report's Markets tab: a yield change in bp, four-decimal majors; Macro desk: the week ahead's notes without repeats, in the page's words; Macro desk: a speech's plan card reads its tone, not a print; Macro desk: a release on the next UTC day names its New York time; Macro desk: the week strip leads with the US release, not a speech.
- **council.md**: Supported book, financing in the costs, replica mirror gold only; Financing, the rest: baselines, replay rows, the engine replay, the pa; Council layout; Gold trend fast; Futures tickets for TradingView; Home and Council reading pass; Trader paper fills; Forex spreads: a raw-spread account, measured; Near-stop market fills; One order, recorded once; Reliability: tests and data health; Council data files health; council-data sync and safe writes; Daily owner digest; Council quick pass; cTrader demo mirror: same-time copies; cTrader symbol specs; Mirror stop safety; Mirror: the replica book takes the replica's research trades; Gold replica live again; One feed per market; Shadow cut: the engine setups' shadow signals are no longer recorded; Trade review: the after-the-fact edge check and its optional language-; Trade review audit: Holm over every test, by-day t, the regime note; No marks at the broker; Health check: no weekend pages, no alerts for retired accounts.
- **ict.md**: ICT desk; ICT desk: every result traceable to its execution; ICT replay: a trigger that does not depend on GitHub's cron; ICT study: what the sweep took, equal lows / highs vs one swing; ICT MCP server for outside helpers; Fred applies ICT changes: ON for Fred; ICT on the Nasdaq and FVG return.
- **desks.md**: MSNR entry study: the direction call as a gate in front of the engulfi; Mosha level reversal study; MSNR direction call study; Mosha desk; Mosha cycle: a main paper system; Gold daily engulf on silver; Desks re-read against the documents and skills; The best part of each desk as one rule, tested on 2007-2019; M1 EF entry inside an entry zone; Each reading keeps its best target; The desks keep 60,000 records; The four desks part by part: keep / drop; The barrier with its older 3R target, kept beside the current one; The barrier with a 6R target, a third reading; 5R and 6R on the other desks; Three-timeframe SOP on the Engulfing desk; an engulf completes within ; A SOP inside the SOP: the VR and the CF each start a lower-timeframe s; The Mosha desk: each reading on the structure it did best with; H1 barrier: M15 BO, pullback, then the M1 BO; The Mosha desk is gold only; Decision journal; Mosha 6R barrier: can the better trades be told apart at the entry?; After costs on every desk; The auto-researcher, version auto-3: engulf; The auto-researcher, version auto-4: engulf and engulf failure across ; The auto-researcher, version auto-6: M1 to weekly, and the MSNR Daily ; The gold M30 engulf limit at the broker's own ticks; The researcher's Nasdaq 15-minute engulf at the broker's own ticks; The researcher's EUR/JPY engulf-retest sell at the broker's own ticks; The USD/CAD 15-minute engulf lead at the broker's own ticks.
- **equinox-live.md**: Coach evolution; cTrader demo accounts on the profile; Per-member permissions; Demo account settings on the owner's Profile; The shadow book on the former LIT demo account; Mosha 6R barrier on a demo account; The Equinox desks on the demo account ending 144, ICT copies stopped; The gotobi fade on a cTrader demo account; Desk slices tested, and the two breakouts on a demo account; H1 dominant zone on the Council demo account; The earlier scalp method: an EG is two candles, the zone is the first ; A failed QM at a barrier against the direction is traded with the dire; The other Equinox fade and gap rules, only the trades with room for th; Demo test order, and the Equinox account's name; BreakFade.cs: the Equinox Break fade as a cTrader cBot; MetaTrader 5 bridge with a personal key; Obsidian on MetaTrader 5, demo accounts; Lyriac: the passing rules as one Equinox desk, on the Shadows + LIT de; Fades inside an H1 DOM zone, and liquidity sweeps as a filter; The Big-candle fade on demo account 10152145, 5 % a trade; Box fade as the entry at a Mosha barrier, 6R target; The Nasdaq leads at the broker's own ticks; The two Nasdaq leads on a demo account; DOM zone on gold: can the better trades be told apart at the fill?; USD/JPY morning breakout on the Nasdaq job's demo account, 2 % a trade; Hour orders from one process; The live account; A member's approval is collected past the bot check; Live Obsidian: the bot's own results, and a forward record; M1 on Obsidian: the structure-skill QM rule, paper; Equinox check; The council is Obsidian; Obsidian, trades only; The Equinox page is gone; Less risk on the jumpier systems, demo accounts; Demo results measured right: planned risk and the broker's own exits; The Live page in words; The Live page reads the rules' descriptions at run time; The Live page draws first, the rules' descriptions come later; The Live page on a phone: the newest 10 orders; The Live page: an order that never reached the broker is one line; The Live page: the account at a glance; The Live page on a phone: words in place of dashes, short dates, dollars in the bot's reasons; The Live page on a phone: words in place of dashes, short dates, dollars in the bot's reasons.; The test trade is EUR/USD.
- **research.md**: NQ open run regime tags; Council → Research, folded; What to expect; Research ledger; The US 10-year regime table and gold; Research candle clock; Edge review, and the trend-breadth / financing study; Book study: the supported book as a book, the add, and trend breadth o; Path to live: no lever left on the gold book, the forward-test protoco; Forward record of the live book against the forward-test protocol; Gold carry: what a gold buy costs to hold, route by route; Edge analyst: an AI second opinion on each live entry; Edge check and the replica's sides; Diversified time-series momentum, a CFD portfolio; Tick probe: the demo broker's own bid / ask history; Gold breakout at measured hourly spreads; The gold brief's "interim bottom" framework; Measured-cost studies of 20 Nov 2026; Discretion: taken against skipped signals; Lower-timeframe structure as an entry permission, tested; Box zone, the owner's box rule, tested; Overnight studies; Big-candle fade with the target 25 % further; Big-candle fade with the target at 65 % of the candle; Big-candle fade: the target sweep, no sweet spot; Big-candle fade with a target nearer than 50 %; Big-candle fade entered on a 1-minute or 30-second ChoCh; Big-candle fade, only the trades whose cost is small against their ris; FVG return with cost at most 5 % of risk, on eight unread markets; GBP/JPY breakout, a forward record; Twenty combinations of the owner's methods; The auto-researcher: nine workers that never stop; The late-evening Break fade at the broker's own ticks; The auto-researcher's USD/CHF lead at the broker's own ticks; Worker 10: the auto-researcher on NQ alone; The auto-researcher's second USD/CHF lead at the broker's own ticks; The auto-researcher's NAS100 breakout lead, tested on its own; The researcher looks for rules that follow market structure; The auto-researcher, version auto-2: EG, EF and BO only, 2019 to now, ; The auto-researcher, version auto-5: EG, EF, BO and CHoCH on 2024 to n; Three auto-3 families at the broker's own ticks, 2025 onwards only; Two gold auto-6 results at the broker's own ticks; Two USD/CAD auto-6 results at the broker's own ticks; Three Nasdaq 5-, 15- and 30-minute results at the broker's own ticks; Two Nasdaq 1-minute results at the broker's own ticks; The EUR/USD, GBP/USD and AUD/USD auto-6 results at the broker's own ti; Two USD/JPY auto-6 results at the broker's own ticks; The auto-researcher's USD/JPY morning breakout at the broker's own tic; The researcher's gold 8-swing break at the broker's own ticks; The NAS100 5-minute results at the measured spread; The Nasdaq M30 failed-zone lead at the broker's own ticks; What plain market structure does, event by event; The owner's structure reading as one rule, tested; The auto-researcher's 82 leads on 2021-2024; The auto-researcher, version auto-7: the owner's structure skill; The owner's structure reading as a check on Obsidian; The M15 move against the H4, tested on gold; No trade into a zone just tapped, no trade after a sweep, tested on gold; "Price coming from an FVG normally fails", tested on gold; A fast FVG push into a fresh H1 zone as a skip filter on Obsidian's gold rules; An M5 CHoCH at a location as an entry condition on Obsidian's gold rules; No room, a chased entry, or the extreme already taken, as a skip filter on Obsidian's gold rules; Obsidian's gold rules and three leads on 2010-2019; A gold rule that holds in every period: searched, none found; Gold structure rules on 2024 to today: one holds on its unseen months; Gold M5 and the Nasdaq on 2024 to today: none found; Breakouts that hold, and sweeps into a fresh H1 zone, tested on gold; The M30 BOS pullback in London at the broker's own ticks: it holds; The M30 BOS pullback in London: a forward paper record; The M30 BOS pullback in London: its neighbours, and ten other markets; The M30 BOS pullback in London: not a matter of how much gold moves; The owner's QM entry on gold, 2024 onwards, with nearer targets; Silver on 2024 to today: none found; The New York open on the Nasdaq 100 CFD, 2024 onwards: none holds; A quiet candle, then the break, on gold and the Nasdaq 100, 2024 onwards: none found; A zone's CMP, its failure and its retest, tested on gold and the Nasdaq; Gold session sweep, 2024 onwards: no edge; Gold systems: levers that do not touch the entries, tested; The Nasdaq rules we run: drawdown levers; A daily regime gate on the Obsidian books; How to size the gold and Nasdaq systems as one book; The structure grid on the Nasdaq's M5, 2024 to today: none holds; Opening prices as a premium / discount side, gold and the Nasdaq, 2024 onwards: no edge; SMT divergence at session extremes on the Nasdaq, 2024 onwards: none; The minutes after US releases, gold and the Nasdaq, 2024 onwards: no edge, one lead; The Elliott Wave ratios on gold and the Nasdaq 100, 2024 onwards: none; The systems we run against random entries, 2024 onwards; ICT weekly profiles on gold and the Nasdaq 100, 2024 onwards: none; Untaken liquidity as the target of an M15 CHoCH, gold and the Nasdaq, 2024 onwards: none; The Nasdaq release fade on unseen data: it does not hold; Skip a Nasdaq trade when its side's liquidity is already taken: tested, no help; Our own systems as confirmation of each other, tested; Obsidian, Mosha and the council as confirmation of each other, on gold; The auto-researcher's auto-7 results on 2021-2024: none repeats; The auto-researcher, version auto-8: gold and the Nasdaq, 2025 to now and mid 2026 to now, costs inside; Two rules from trading books: the 200 EMA break-and-retest and the Fibonacci cluster, gold and the Nasdaq 100, 2020 onwards: none; The book's Big Shadow on D1 and H4, six markets: no edge; Two book claims, tested: stand aside when the VIX is high, and price reaches the median line.
- **archive.md**: Simplified; Simplified pages; Locked features — do NOT remove or replace in redesigns; Macro driver stack; Gold playbook check; LIT paper shadow stream; Gold playbook view; Book weights, paper comparison; Council live runner; LIT replay, last two months; LIT and NQ SDV desks; Candles with no delay, the charts-only app, touch; Side pages: /macro, /veteran/, Edge lab, gold terminal; MeridianX Academy; Gold playbook study: the weekly-bull daily rejection long, out of its ; Gold playbook study 2: the Daily-regime filter on that long; Gold playbook study 3: that long and its two cuts on silver; Gold playbook study 4: the two cuts on platinum and palladium; Equinox; Agent Farm; Aureum Charts Pro: a charts-only app of its own.

## Cleanup, part 1: four pages removed (3 Dec 2026, owner: "a big clean up on the website and drop stuff that we not using and make it more organised")
The owner chose what goes from a list. This part removes four whole pages; later parts cover the Desk's Setup, Scanner and LIT
views, nine Equinox desks, the demo jobs and bots of dropped rules, the navigation and these notes. Sections below that describe
the removed pages are history; this section wins.
- **Gold terminal** (`gold-trading.html`, `/gold`): gone, with its tests. `/gold` now rewrites to the Macro desk (old links and the
  old installed "GOLD" app; `manifest.json` stays for that install, start `./`). The "Locked features" and "Macro driver stack"
  sections below describe a page that no longer exists; the strategist's port of the stack (`council/macro.mjs`) is unchanged.
- **The /charts copy** (`scripts/charts-app.mjs`, `charts.webmanifest`, `#ms-app-css`, the account menu's "Charts app"): gone.
  `/charts` rewrites to Charts Pro (`/pro`). The Desk's own Charts view is unchanged; the `dataset.app === 'charts'` checks left
  in its script were removed on 4 Dec 2026.
- **Agent Farm** (`farm.html`, `/farm`): gone. The auto-researcher keeps running.
- **Academy** (`academy.html`, `assets/academy*`, `api/academy.js`, `api/academy-mcp.js`, `api/_academy-analyst.js`,
  `api/_academy-connector.js`, `academy/`, `ml/`, `docs/academy/`, its audit, dev server, workflow, the desk-examples writer and the
  two studies of it): gone. **Kept, shared by other features**: `api/_academy-llm.js` (the language-model adapter of the edge
  analyst, trade review, ChronosTrade coach, daily summary and structure assistant; its `ACADEMY_LLM_*` environment names are
  unchanged) and `api/_academy-store.js` (their store). The adapter's guide is `docs/llm.md` (was `docs/academy/LLM.md`).
  `cloudflare/src/bundled.mjs` now bundles the two bridge files only. Stored Academy data in the site's store is left alone.
- Header switch on every page: Desk, Macro, ChronosTrade, Equinox (the Academy link is gone). App shortcuts: Charts (`/pro`),
  Macro desk, ChronosTrade.

## Cleanup, part 2: Desk views, Equinox desks, demo copies, bots, workflows (3 Dec 2026, the owner's choices from the same list)
Sections below that describe these parts are history; this section wins.
- **Desk**: the **Setup** and **Scanner** views and the **LIT desk** are gone (nav, routes, tiles, the Scanner's header badge). The
  Desk's views are home, charts, council, ict, mosha, eg, msnr, users, profile, guest. Home's "Setup now", its market cards and the
  charts' plan lines still read the top-down reading, so the old Setup markup stays in the page as a hidden data holder
  (`#ms-setup-data`, never shown, not a view). The scanner no longer reads candles of other markets: `SCAN.res` comes from the
  council's snapshot only (`scanAll` returns before any own scan when there is no `#ms-scan`). Old `#setup` / `#scanner` / `#lit`
  links land on Home. The `scanner` permission key stays in `MS_PERM_KEYS` (stored records validate) but gates nothing and is not
  offered. The desk switch is ICT | Mosha | Engulfing | MSNR.
- **Equinox** keeps four desks: **Obsidian, NQ2, Lyriac, DOM zone**. Dropped: Break fade, Big-candle fade, Round-number fade, Box
  fade, FVG return, Gold breakout, USD/JPY breakout, NQ1, ZERO (their entries left `council/edge-desks-2.mjs` `DESKS2`,
  `assets/desk-trades.js`, `assets/desk-live.js`, `equinox.html`, `council/datahealth.mjs`). Their reader functions stay in
  `edge-desks-2.mjs` (NQ2 and Lyriac use the lead and breakout readers; committed studies import the others). The LIT tracker entry
  left `council/edge-desks.mjs` `DESKS` (`litTrades` stays for the studies). Stored desk files on council-data are left as they are.
- **Loop** (`council.yml`): the every-3rd-round lines are `--only eg,msnr` and `--only nq2,lyriac,dom`; the three fast reads of the
  copied desks are gone and `fastcopy` is now the order jobs plus the live Obsidian pass (`council/copy-due.mjs` removed).
- **Demo copies stopped**: the books `eqx`, `bfade`, `boxfade`, `fvgm`, `litr` left `council/ctrader-accounts.json`, so no new copy
  is opened for them (a book copies only with an account of its own). Accounts 10152145 and 10152148 are in `drain`: they open
  nothing and manage the copies they hold until none is left (remove them from `drain` then); open copies keep their broker stop
  and target. The mirror's candidate functions for those books are still in `council/ctrader-mirror.mjs` (unused; removing them is a
  later, separate change to order code). Unchanged then (mosha6, ictnq and egd1 were stopped in part 6): the Nasdaq / breakout / gotobi / DOM demo jobs, the live
  Obsidian job.
- **Bots and bridge**: `mt5/EquinoxBridge.mq5`, `mt5/BreakFade.mq5`, `mt5/NQOpenRun.mq5`, `ctrader/BreakFade.cs`,
  `ctrader/CryptoScalper.cs`, `ctrader/CryptoTrend.cs` removed. `/api/eqx-bridge` serves the Obsidian feed only (the Equinox feed and
  `mykey` answer 410); the Profile's "MetaTrader 5 bridge" card is gone, "Obsidian on MetaTrader 5" stays. Order-sending programs
  left: the two CouncilBridge files and `mt5/ObsidianBridge.mq5`.
- **Workflows removed** (one-off or finished): `futures-test.yml`, `ict-smile.yml`, `macro-gold.yml`, `macroscore-overlay.yml`,
  `macro-probe.yml` (+ `scripts/macro-probe.mjs`), and in part 1 `academy-train.yml`.

## Cleanup, part 3: one navigation, notes by area (3 Dec 2026)
- **Navigation**: every page with a header switch (`nav.hdr-sw`: the Desk, Macro desk, ChronosTrade, Equinox, Edge lab, /veteran/,
  the Live account page) carries the same places in the same order: Desk, Charts (`/pro`), Markets (`/markets`, 10 Dec 2026), Equinox,
  Macro, ChronosTrade, Live (owner), Profile. The three added places carry class `hdr-x` and show only where the header has room (from 1101 px on the side pages, from
  1280 px on the Desk; on a phone the Live page's switch shows the side pages' places, 6 Dec 2026); gates are unchanged (`adm` / `own` on the Desk,
  `data-mx-desks` / `data-mx-owner` / `data-mx-macro` through `assets/mx-nav.js` elsewhere). Charts Pro has its own toolbar and no switch.
- **Notes**: this file was 1 MB of dated sections; they moved, unchanged, to `docs/notes/<area>.md` (table above). Tests that
  pinned a section title read the notes folder now.

## Cleanup, part 4: lighter Desk (3 Dec 2026, owner: "Keep cleaning and make it more efficient")
- **The desks' scripts load on demand.** The ten scripts of the Mosha, Engulfing and MSNR desks (`mosha-desk`, `mosha-record`,
  `mosha-systems`, `mosha-sop`, `mosha-replay`, `desk-trades`, `desk-live`, `mosha-i18n`, `mosha-tutor`, `mosha-teach`; about 500 KB,
  130 KB compressed) were loaded by every visitor of the Desk. They now sit in `<template id="ms-desk-scripts">` in the head (so
  `stamp-assets` still versions their addresses) and `window.msDeskLoad()` adds them once, in that order, at the first visit of
  `#mosha`, `#eg` or `#msnr`; the router then calls `renderMosha` / `renderEdgeDesk`. A failed load is tried again at the next
  visit. **A script the Desk needs outside those three views must not go into that template** (`ms-journal.js` stays eager: Home's
  "My calls" uses it). Equinox loads its own copies as before. Checked in a browser: Home requests none of them, each desk draws.
- Leftover styles of the removed views (`#ms-sz-css`, rules scoped to `#v-setup` / `#v-scanner` / `#v-lit` / the charts-app flag)
  and the unused Space Grotesk font files are gone. The smoke test opens `#eg` and `#msnr` too.
- `MERIDIAN-X.md` no longer describes the removed pages.

## Cleanup, part 5: faster test run (3 Dec 2026, owner: "keep improving")
- The Mosha replay's tests took about eight and a half minutes in one process and set the length of the CI test job. They are now
  `tests/mosha-sop.cases.mjs` (the tests; not matched by the test glob) run as four files `tests/mosha-sop-<1-4>.test.mjs`, each
  setting `globalThis.MOSHA_SOP_PART` and importing the cases. `PARTS` at the top of the cases file assigns each test, in file
  order, to a part (balanced by measured time); **a new test there needs an entry in `PARTS`** (the file's last test fails
  otherwise). Run them all with `node --test tests/mosha-sop-*.test.mjs`. Older notes that name `tests/mosha-sop.test.mjs` mean
  these. Measured on four cores: about 5 minutes for the slowest part, 506 s before.
- This file's map: the site's address and host, the council folder's trackers and jobs, and rule 5's wording were brought up to date.

## Cleanup, part 6: shadows, demo copies, two Council tabs, ChronosTrade's AI parts, the researcher (3 Dec 2026, owner: "all but on 4 leave the battles")
Five things the owner agreed to from a list. Older sections that describe these parts are history; this section wins.
- **Shadow paper systems record nothing new.** `council/shadow-cut.mjs` `SYSTEMS_OFF` (Mosha BO, Mosha cycle, H4 trendline, momentum
  pullback, Gold trend fast, NQ open run) and `ALL_SETUPS` (every engine setup): the Trader's owner rule `shadow-systems-off` writes
  them to `config.systemsOff` / `config.shadowCut.setups`, and `dropNewShadows` takes a NEW shadow record of those systems out of
  `trades.json` / `research.json` just before they are written (count in `snapshot.systemsOff.dropped`). A record that already
  exists is managed to its close as before; live trades are untouched. The Trader's own blocks were not edited.
- **Demo copies stopped**: the books `mosha6`, `ictnq`, `egd1` left `council/ctrader-accounts.json` (a book copies only with an
  account of its own). The shadow and LIT account entries stay because the demo jobs find their account there.
- **Council keeps Overview, Trades, Systems, This week.** The Review tab (loss list, AI second opinion card, trade review card) and
  the Research tab (edge scoreboard and its equity curves, decay monitor, what to expect, Analyst brief, scorecard, 30-day backtest)
  are gone with their scripts and styles (about 150 KB of the Desk). **Kept**: the Coach's card of live rules and rule changes, now
  at the end of Systems (`#ms-c-rules`, `#ms-c-hist`); the forward record of the live book (Systems); "Decisions waiting" (This
  week); a losing trade can still be reviewed from its chart (the trade viewer's review panel). Old `#council/review`,
  `#council/research`, `#council/scoreboard` links land on the Overview. **The scoreboard's pure functions moved to
  `council/scoreboard.js`**: the daily owner digest builds its rows with them (`council/digest.mjs` `loadScoreboard`), so that file
  must stay. The writers (`council/decay.mjs`, `expect.mjs`, `trade-review.mjs`, `api/edge-analyst.js`) still run: the digest, the
  alerts and "Decisions waiting" read them. The edge analyst's answers are no longer shown on the Desk (`GET /api/edge-analyst`
  still returns them); stopping its paid calls is the owner's decision.
- **ChronosTrade**: the AI coach ("Ask the coach", the AI debrief), the live coach panel and the edge lens ("Read the chart as") are
  gone: `api/chronos-coach.js`, `api/_chronos-coach.js`, `assets/coach-lens.js`, `scripts/coach-lens-gen.mjs`, their tests and audit
  sections. **Kept**: battles, the free trade coach (the sentence on a draft and in the journal, "How you trade"), Coach for
  results (leaks, patterns, the session plan, the free debrief), key A (review of the last closed trade). An older trade's recorded
  `ctx.lens` is still read by the engine's sentence.
- **Auto-researcher**: four workers on GitHub's runners (1, 2, 10, 11), one runner each (`researcher.yml`); the laptop's workers 3-6
  are unchanged. Since 6 Dec 2026 they run version auto-8 (gold and NAS100, two searches: 2025 to now and mid 2026 to now, costs inside; `docs/notes/research.md`).

## Cleanup, part 7: Equinox cut, one veteran library, one COT, the edge analyst off (4 Dec 2026, owner: "Do what you think it's the best")
Sections below and in `docs/notes/` that describe these parts are history; this section wins.
- **Equinox**: DOM zone is gold only (desk and demo job); the gold breakout is Lyriac's alone (left NQ2); the gotobi fade left
  Lyriac and its demo job opens nothing new unless `config.gotobi.on`. NQ2's l1 / l5 stay: the live account trades them (rule 3).
  Detail: `docs/notes/equinox-live.md` "Equinox check".
- **/veteran/**: the reader page of its own (`scripts/veteran-library.html`) is gone; `/veteran/index.html` sends the visitor to
  `/macro-desk#tab-library`. The library's files and `index.json` stay at `/veteran/` (the Library tab reads them). Guests no
  longer have a library page (the Macro desk needs a sign-in).
- **Macro desk**: COT is shown once, in its own tab (the 60-week gold bars left "Close to the source").
- **Edge analyst**: no language-model call unless `EDGE_ANALYST=on` (owner decision 47); closed results are still filed.
- **Looked at and kept**: the Profile's Live account card (the only place the Nasdaq and breakout live jobs' trades show: `/live`
  reads `live/account.json` and `live/obsidian.json` only); Home's "More on the desk" (the phone views show it in full); the Edge lab.

## Improvements, 4 Dec 2026 (owner: "Do more improvements u think u need", then a phone screenshot: "Needs improving aswell")
- **Solid floating surfaces**: the desk notice card (`.nt-in`), the bell's list (`.nt-pop`) and the trade toasts were on the
  see-through haze surface with no blur, so the page read through their text. `assets/soft.css` adds `--au-solid` (the tint's
  `--hz?-solid`) and puts them on it; the rule carries `#ms-toasts` because the glass list above it holds IDs.
- **Toasts** (`#ms-toast-js`): a tap closes one; up to 640 px only the newest shows, with "+N more".
- **/live** shows the Nasdaq and breakout live jobs' trades (`live/nq.json`, `live/vb.json`) under "Nasdaq and breakout jobs";
  the empty equity box is hidden before the second closed trade.
- The always-false `dataset.app === 'charts'` checks (part 1) are gone; the trade review's "Decisions waiting" item links to
  `#council/trades` (the Review tab left in part 6). Accessibility (axe, WCAG A/AA): the chart grid no longer gets
  `aria-pressed`, the two hover tooltips are `aria-hidden`; no contrast fault in light or dark. Left as they are: the ChronosTrade tab
  row holds a non-tab control (moving it would break its `>` styles); the Council's two left in the structure pass.
- **Profile** (owner: "Improve the profile page, everything"): hidden parts stay hidden, wording by role, the More list reaches
  every card, one button size. Detail: `docs/notes/desk.md` "Profile pass".
  Then ("More organised and improve structure") the cards stand in two headed groups, Your account and Desk administration
  (owner); the More list is the desktop index only. Detail: "Profile in two groups".
- **Phone header** (owner: "Look my profile photo"): the photo ran off a 412 px screen; up to 430 px search waits in the palette and
  the header is tighter. Detail: `docs/notes/desk.md` "The photo on a phone's header".
- **Structure pass** (owner: "Keep improving the whole website structure"): the Council's tab row is tabs only (Calendar jump and
  Macro link gone), no file names in empty states, the stopped NQ open run card says so, a line between the Desk's views and the other
  pages in the desktop header. Detail: `docs/notes/desk.md` "Structure pass, Desk".
  On the side pages a phone's header switch shows the main places only, and a Macro desk `#tab-…` link brings the reader to
  the tab row. Detail: `docs/notes/platform.md` "Side pages: header switch on a phone, Macro tab links".

## The council is Obsidian (4 Dec 2026, owner: "the council will now be the obsidian"; docs/owner-decisions.md item 66)
The council's own systems record no new trade (`config.councilObsidian`, `council/shadow-cut.mjs` `dropNewCouncil`); the council's demo
account trades the Obsidian desk at 0.5 % a trade (`council/live-obsidian.mjs data council`, demo only). The Desk's main nav entry is
Obsidian (`#obsidian`); each member sees it only with the owner's "Obsidian" switch on the Users page (`perms.obsidian`, off by
default). Detail: `docs/notes/equinox-live.md` "The council is Obsidian".
**Trades only** (5 Dec 2026, owner: "I don't want which strategy is being used or marks on the charts of the strategy, the can see only
trades ( only the ones i choose can see it )"; item 67): `/cdata` gives the owner every Obsidian file whole, a member with
`perms.obsidian` gets `obsidian/desk.json` cut to its trades (`api/_obscut.js`: no rule, log, marks or rule-bearing id; the file says
`trades: true`), everyone else not found; the pages draw a `trades: true` file with no rule filter, log or marks. Never put an Obsidian
rule's name or description in a page or asset. Not covered: the public repository and the MT5 feed (item 67).

## No marks at the broker (4 Dec 2026, owner: "i dont want no labels on the trades placed on ctrader, no footprints nothing")
No order to cTrader carries a label, a comment or a client order id, on every account (demo too). Know a trade by the broker's own
ids (`lostMatch`, `oldMark`, `dealLinks` in `council/ctrader-mirror.mjs`); never add a mark to a new job. Old labels are read only.
Detail: `docs/notes/council.md` "No marks at the broker".

## The charts are Charts Pro (5 Dec 2026, owner: "the charts and chart pro should be one")
Charts Pro (`/pro`) is the site's one charts page; the Desk's Charts view is gone from every link and route. Detail: `docs/notes/charts.md`
"Charts Pro, step 1a" to "step 2".
- **One source**: the Desk's structure engine (`@ms-engine`), indicator library (`@ms-ind`) and instrument table (`@ms-inst`), and its
  `#ms-dr-css` / `#ms-pp-css` / `#ms-sa-css` style blocks are copied into `/pro` at build. Change them on the Desk; the build carries
  them over. The paper account (`ms-paper.js`), drawings (`ms-draw.js`), scripts (`ms-script.js`), phase reader (`ms-phase.js`) and
  structure assistant (`ms-struct-assistant.js`) are shared files.
- **The Desk keeps its panes, hidden**: `#v-charts` stays in the page, never shown (like `#ms-setup-data`): Home's readings, the header
  market and the scanner read its panes. `#charts` (and `?s=<market>#charts`) opens `/pro?s=<market>`; a seat whose only view is the
  charts lands on `/pro`; guests land on `#v-guest` (the gold trade card, results, calendar) with a link to the gold chart.
- **Guests on /pro**: candles, indicators, drawings. Markups, paper orders, market phase and the assistant show a lock and a sign-in
  prompt to `/?signin=pro` (the Desk opens its sign-in card and returns to `/pro`).

## The Equinox page is gone (5 Dec 2026, owner: "Drop equinox and leave obsidian for the normal users")
`equinox.html` and its build step are removed; `/equinox` and `/equinox.html` open the Desk; no page links to it. Obsidian stays on the
Desk (`#obsidian`) for the members the owner switches on (Users page, `perms.obsidian`; the owner chose to keep the switch), trades only.
The NQ2, Lyriac and DOM zone trackers and demo jobs keep running (owner: "Remove the page only"); nothing shows them now. Sections that
describe the page are history. Detail: `docs/notes/equinox-live.md` "The Equinox page is gone".

## The look (3 Dec 2026)
The site's look is the **Haze look** on top of the Lumen look, all of it in `assets/soft.css` (`docs/notes/platform.md` "Haze look"):
change shared shapes there, not in a page's own token block. Its colours come from `scripts/haze-tints.mjs` (writes the token block;
never edit it by hand); the member picks one on the Profile (`data-tint`, stored as `mxTint`). The Desk's Home layout and one-menu
header are `#ms-hz-css` / `#ms-hz-js`. ChronosTrade's wide-screen layout is `#ct-ws-css` in backtest.html.

## Conventions

- A new dated note goes into the area's file under `docs/notes/`; add its title to "Where the notes are" above. Keep this file
  short: rules, the map, standing instructions.
- Skills in `.claude/skills/` (vendored, third party, loaded by the coding tool, not by the site): `ICT` (the desk's rule book), the design
  skills `impeccable`, `ui-ux-pro-max`, `design-motion-principles`, `frontend-design`, `premium-web-design`, `web-design-guidelines`,
  `ui-design-system`, `accessibility-auditor`, `web-performance-optimization`, and the code skills `systematic-debugging`, `find-bugs`,
  `code-reviewer` (the last nine added 3 Dec 2026 from the owner's archive; no paid service among them).
- Test headlessly with Playwright before merging (the page smoke test and the ChronosTrade audit, see "Start here");
  rebuild and commit `out/`; check that CI goes green. The site is deployed by hand (`cloudflare-deploy.yml`), only on the owner's word.

## How the owner marks market structure (1 Dec 2026, owner's own method; "I want you to know how to mark structure")
A discretionary reading, not a tested rule (`research/edge/structure-map`: plain structure events are about zero before costs). Use it
whenever the owner asks for structure, a markup or what is expected; never present it as an edge.
- **The chain**: a ChoCh on a timeframe says the next phase of the timeframe ABOVE has started. H4 ChoCh = the Daily started its
  retrace. H1 ChoCh = the H4 move started. M15 ChoCh = the H1 move started.
- **After a BO on a timeframe, the next push against it is its pullback**, read one timeframe down with small swings (2-3 candles a
  side). A break inside that pullback is NOT a ChoCh of the higher timeframe: `msAnalyze(bars, 6)` shows major structure only and
  misses the pullback's own ChoCh.
- **Entry = the QM**: for a buy, the low BEFORE the last low (after the ChoCh); for a sell, the high before the last high. Risk
  entry = a limit at the QM; confirmation entry = wait there for the ChoCh one timeframe lower. The idea is wrong beyond the head
  (the last low for a buy, the last high for a sell).
- **To mark a chart**: per timeframe find the last BO or ChoCh, treat the push against it as a pullback, go one timeframe down for
  its ChoCh and QM; say which phase each timeframe is in (move / pullback / continuation started) and what told us.
- **The market tells us** (owner, 2 Dec 2026: "market will tell u what he wants to do, if we in a zone and he don't give cmp then zone will fail"): inside a
  zone we wait for the CMP = the price action there, an engulf (EG, or an EF) with the trade on the lower timeframe. No CMP = no entry, and the zone
  is expected to FAIL (price goes through it to the next zone; the failed zone then serves the other side). React, never predict.
- Never commit the owner's own trades or levels (public repository).

