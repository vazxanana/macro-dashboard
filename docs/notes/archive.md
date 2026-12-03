# Removed features (history only)

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here. Everything in this file describes parts of the site that no longer exist.

## Simplified (17 Nov 2026, owner: "All")
The owner approved removing what the site no longer uses or never used. Backend and plumbing (the pages' own calls and markup were
a separate change). No trading rule, stop, stop guard, demo-only lock or ICT file changed. Older sections below still describe these
parts as they were; this section wins.
- **Hosting leftovers**: `netlify.toml`, `_redirects` (an early Netlify version), `.github/workflows/deploy.yml` (the GitHub Pages
  copy), `scripts/vercel-ignore.sh`, and `vercel.json`'s `crons`, `ignoreCommand` and `buildCommand` (the Vercel project is gone since
  16 Nov). `vercel.json` keeps its rewrites and headers (`cloudflare/src/routes.mjs` reads them) and the `functions` entries the tests
  read (limits and bundled files of the live handlers).
- **Backup council runner** `api/run.js` (the Worker answered it 410; GitHub Actions is the only runner) and the **Edge Config flags**
  `api/_flags.js` (notice bar, run mode, pause). `api/status.js` now answers `{ at, bots: { council, ict } }` (age and `stale` only;
  no `notice`, `noticeLevel`, `runMode`, `paused` or `lastRun`).
- **Preview image** `api/og.mjs` and the `@vercel/og` dependency: the Worker redirects `/api/og` to `/icons/og-card.png`.
- **TradingView**: `api/tv-webhook.js` and `api/pine.js`.
- **Price alerts (Web Push)**: `api/push.js`, `api/alert-cron.js`, `api/_alerts.js`, the Worker's every-minute cron (`wrangler.jsonc`
  triggers and `CRONS`: only `*/10` is left), the `web-push` dependency (root and `cloudflare/`), and the service worker's `push` /
  `notificationclick` handlers. `sw.js` keeps install, the offline page, the asset cache and the kill switch (`tests/pwa.test.mjs`,
  `scripts/audit/pwa.cjs`). Side effect: the store mirror's first-hour fast final pass after a `STORE=d1` switch ran on the minute
  cron; it now runs on the 10-minute one (same result, later).
- **Workflows**: `bars.yml` and `futures-roll-data.yml` removed; `macro-gold.yml` and `macroscore-overlay.yml` dispatch only (both
  studies are complete); `kraken-backfill.yml` once a day at 01:43 UTC (was every 30 min; the 25-minute box is unchanged, so a coin's
  Kraken cache catches up over more days).
- **VPS live runner** `council/live.mjs`, `scripts/live/`, `tests/live.test.mjs` and `livefresh()` in `council.yml`: never installed;
  the loop now runs the Trader and the mirror on every round and quick pass, exactly as it did with no heartbeat.
- **LIT paper stream**: owner rule `lit-off` (`config.litShadow = false`, applied after `lit-shadow`) and `council/lit-replay.mjs`
  (+ its test, its `council.yml` line and the `lit/replay.json` entry in `datahealth.mjs`) removed. No new LIT order is recorded; the
  LIT block in `trader.mjs` still runs while a LIT record is open or pending (`litLeft`: the day-end hold and the swing break-even),
  and the loop manages those records to their exits with their stops. `council/lit.mjs` stays (tests and the block import it).
  `snapshot.lit.on` says whether the stream places orders. Undo: a user rule setting `c.litShadow = true`.
- **Cleanup (17 Nov 2026, owner: "keep doing some cleanup")**: no code was left that imports a removed file (every export of
  `api/`, `council/` and `cloudflare/src` still has a caller; `out/` holds nothing the build does not make; both lockfiles are
  without `web-push` / `@vercel/og`). What went was stale text: `council/README.md` (the ICT desk row named `api/run.js?job=ict`),
  `council.yml` / `ci.yml` / `cloudflare-deploy.yml` comments (Pages, the Vercel fallback, the pwa audit's push checks, "does not
  touch the domain"), `api/_oanda.js` (price alerts), `app.webmanifest` description (price alerts), `docs/cloudflare.md` (secrets
  list without `EDGE_CONFIG` / `VAPID_*` / `TV_WEBHOOK_KEY` / `RUN_MODE`, the superseded R2 / KV storage plan, `/macro`),
  `MERIDIAN-X.md` and `README.md` (domain, price alerts, removed desks, the backup runner and VPS), the Academy docs
  (`ACCEPTANCE.md` domain, `PREVIEW.md` marked history, `LLM.md` / `ARCHITECTURE.md` Worker secrets), `MERIDIANX_BUILD_PROGRESS.md`,
  `api/mcp.js` `serverInfo.websiteUrl` and `academy/gen/clock-check.mjs`'s default candle host (aureumdesk.co.uk), and dated
  "Status, 17 Nov" lines on `docs/owner-decisions.md` items 5, 6, 12 (ticked: LIT stopped by "All"), 15, 28, 31 and 32.
  Kept on purpose: the `/macro-dashboard/*` rewrite and its asset headers (old links; three tests pin them), `meridianx.dev` in
  the connectors' `ORIGINS`, `ict/tracker.mjs` `MD_BARS` (Fred's; the workflows pass `ICT_MD_BARS`), research study code and
  generated Academy data, and the `GH_DISPATCH_TOKEN` read-token fallback in `api/data.js` / `api/mcp.js`.
## Simplified pages (17 Nov 2026, owner: "All")
The page side of the 17 Nov simplification (the backend side, push / alert-cron / tv-webhook / pine / run.js / flags / og, went in
its own change). Removed from the Desk (`market-structure.html`, 1,843,985 → about 1,582,000 bytes) with their tests:
- **Vercel Analytics / Speed Insights loader**: gone; `window.msTrack` is a no-op kept for its callers. **The Edge Config notice
  bar** `#ms-notice`: gone; the "Council bot behind" pill (`#ms-botwarn`, `/api/status`) stays. **Link previews**:
  `og:image` / `twitter:image` = `https://aureumdesk.co.uk/icons/og-card.png`.
- **Desks**: the Gold playbook view `#gold` (`renderGold`, `gpDays`) and the Setup card `#ms-pb` (`renderPlaybook`), the LIT
  desk `#lit` (`renderLit`, `litReplay`, `#ms-lit-css`), the NQ SDV placeholder `#sdv`, and the Crypto desk `#crypto` (the coins
  stay markets on Charts). The desk switch is **ICT | Mosha**; `VIEWS`, `VIEW_PERM`, the Desks entry's `DESKS`, the simple phone
  view's `DESKS` list and the palette names follow. The `desks` permission now opens the Mosha desk only.
- **Council → Macro pane** (`#ms-cp-macro`, `#ms-md-css`, `#ms-md-js`, the Home quick link): the Council's tab bar keeps a plain
  link `<a class="adm c-nav-link" id="ms-cn-macro" href="/macro-desk">` where the tab was (hidden for `data-deny~="macro"`).
  The Macro desk page (`macro-desk.html`) is unchanged; `tests/macro-desk.test.mjs` checks the strategist's output only.
- **Book weights card** `#ms-book` (`#ms-book-css`, `#ms-book-js`): gone; `council/book.mjs` and the digest's line are unchanged.
  `MS_BOOK_NOW` (the decay script's "between two Coach readings") is not part of it and stays.
- **Price alerts**: the dialog `#ms-pa`, Settings → Price alerts, the chart bell (and its key, right-click / Alt+click, the
  position chip's "Alert at entry"), the alert chips `#ms-pa-chips`, the palette entries. **TradingView**: the webhook owner
  dialog ("TradingView alerts in") and the Pine add-on. The `pa-*` dialog classes stay: the Broker bridge dialog uses them.
  The Setup page's level bells (`#ms-levels`, in-page notifications) and the header's setup-alert toggle `#ms-alerts` stay.
- **Journal**: the `#journal` view and its nav entries, the Home tile, the Setup button "Log selected trade" and the browser
  Trader (`autoTrade`, `jAdd`, `journalTick`, the hidden `#ms-auto` toggle). The council's closed system trades are the Council →
  Trades tab "Closed" (`data-ct="journal"`, the same `systemClosed()` list). A member's old localStorage `msJournal` is left
  alone, unused. The `journal` permission key stays in `MS_PERM_KEYS` (stored records keep validating) but gates nothing and is
  not offered in the permission dialog.
- **The /macro landing** (`index.html`): deleted; `scripts/build.sh` no longer makes `out/macro/`. `/macro` should rewrite to the
  Macro desk (`vercel.json`, owned by the backend change).
Folded: the Council research pane leads with the Edge scoreboard; the edge-decay monitor `#ms-decay` and "What to expect"
`#ms-expect` sit unchanged in one closed disclosure `<details class="c-dex adm" id="ms-dex">` "Decay and expectations" under it
(`.c-dex:not([open]) > .c-dex-b { display: none }`; the simple phone view does not fold the cards inside it again; the smoke test
counts the disclosure as one Research row). The forward card `#ms-fwd` stays the headline of Council → Systems. Home and the
Council overview were already apart (Home: Today strip, open positions, sections; overview: active trades and the calendar), so
nothing more was cut there. The sections below about these features are history: their headings say "(removed 17 Nov 2026)".

## Locked features — do NOT remove or replace in redesigns

These live in `gold-trading.html` (the gold terminal). It stays self-contained: no build step, no external JS beyond the
Lightweight Charts CDN and public data APIs.

- **Market structure engine** (`structureMap` + `makeStructPrimitive` +
  `renderStructReadout`): major-structure mapping on the Multi-Timeframe
  charts — `bos` only at the ratcheting trend extreme, `ChoCh` only at the
  protected origin swing, dashed gray `idm` inducement marks, dashed amber
  liquidity `sweep` marks, and the plain-language structure readout under
  each chart. The owner explicitly asked to keep this. Display preference
  (also owner-requested): all MTF charts hide the HH/HL/LH/LL swing tags
  and the "bos" label text (`structOpts: { hideTags, hideBosLabel }`);
  break lines still draw and ChoCh stays labelled.
- **Supply/demand order-block zones** (`sdZones` via `structureMap(...).zones`):
  green demand / red supply boxes at break-leg origins on the MTF charts
  (ChoCh origins drawn brighter), live until a body close through the far
  side. These replaced the engulfing zones on the MTF tab — do not bring
  the engulfing zones back there. The EG desk charts keep their own
  engulfing zones (that is the strategy being traded there).

## Macro driver stack

15 weighted drivers feed `computeDailyBias()` in `gold-trading.html` (real yields, macro composite,
daily structure, S/D block location, VIX, real-yield momentum, breakeven,
2Y, DXY momentum, COT, yield curve, HY spreads, Dollar Smile regime,
Eurozone growth pulse, Yen carry-unwind risk). The last three are mined
from an institutional macro handbook the owner supplied (Dollar Smile
theory, global dollar liquidity, Germany/Eurozone, Japan) — see
`dollarSmileRegime()`, and the `fundX.euGrowth` / `fundX.jpyMom` / `fundX.sofr`
fetches in `refreshFundamentalsX()`. The Yen carry-unwind row is
deliberately always `dir: null` (a volatility warning, not a directional
call) — don't "fix" it to always vote a direction.
The Eurozone growth pulse reads FRED `BSCICP03DEM665S`, which stopped at 2024-01-01: the strategist (`council/macro.mjs`
`MAX_AGE`) drops it as "no data", and since 9 Nov (#703) `gold-trading.html` ignores a value over about 4 months old too, so the row is
empty on both (a replacement series is still open: docs/owner-decisions.md, item 16).

## Gold playbook check (6 Nov 2026, owner's skills) (removed 17 Nov 2026)
The view is gone (section "Simplified pages"); the text below is history.

Admin card `#ms-pb` on the Setup view (`renderPlaybook()`, called from `renderHome()`), from the owner's skill collection
(gold-msnr-playbook §2-5, Mosha S.CODE, Zlankator, MMXM): context tiles (council Weekly structure `goldW1` vs the setup,
Daily regime = 20-day efficiency ratio on closed D1 candles, countdown to the 17:00 New York Daily close, NY midnight
open and price above/below it, session / kill zone), the playbook's pre-trade checklist (auto items + manual ticks kept
per day in localStorage `msPb-<inst>-<NY date>`), a verdict, and the management rules. Guidance only: the Daily-ER filter
failed the council's own 2023-26 test (council-data research/log.md, 6 Nov), so it is not a council rule.

## LIT paper shadow stream (8 Nov 2026, owner: "leave it as paper shadow or just LIT")
`council/lit.mjs` (pure; tests/lit-shadow.test.mjs) is a verbatim port of the LIT study's detector (research/edge/lit run.mjs: #596
pre-registration, #597 result INCONCLUSIVE / not an edge at the skill's defaults; the verdict stands). User rule `lit-shadow`
(`config.litShadow = true`): on gold, on the OANDA feed, the Trader reads ~4,000 closed 5m candles from the proxy once a round (the
whole previous trading week: previous-week level, weekly range), runs the pre-registered primary (M15 FBOS of a session / previous-day /
previous-week / accumulation / equal-highs level in London or the New York morning, M5 RBOS by wick, limit at the order block's open,
stop MX + spread + buffer capped at 0.08% of price, target the accumulation's far extreme, R:R > 3) and pushes each order as a pending
limit record `xau-lit-<s|b>-<orderBarTime>` (`k 'lit'`, name "LIT (paper shadow)", `shadow: true`, `blockedBy ['owner-shadow']`,
`entryMode 'limit'`, `validFor` 24 M5 bars, `maxHold` to 17:00 New York re-stamped from the fill, `noBe`; the swing break-even moves the
stop in the LIT block after two post-entry M5 swing breaks). Gates as the harness: one order at a time, <= 1 London + 1 NY_AM fill a
day, stop after a win or -1.5R. Never live, never alerted, not in SYSK / SYS_K / decay / expect; it shows on the shadow trades tab and
in the shadow book by name. Paper deviations (in each note): fills on any touch of the limit (the study needed a 1-tick trade-through
and filled at the open through a gap), the 09:30 candle can fill, prices at the Trader's 2 decimals, break-even applied a round late.
NQ is not covered (the Trader has no NAS100 5m feed in the Trader's shape). `snapshot.lit` carries the round's counts.

## Gold playbook view (7 Nov 2026, owner: "make dashboard only for this skill") (removed 17 Nov 2026)
The view is gone (section "Simplified pages"); the text below is history.
Admin-only view `#gold` (`#v-gold`, nav "Gold playbook"; hidden for viewers and guests) for the owner's gold-master-playbook skill
(kept locally only, never in this public repo). It shows the skill's tested edge in my own words: Weekly structure bullish (last
completed W1 body close above the last 2-bar-fractal swing high) + a New York-close Daily candle closing above the prior day's low
and in the top 30% of its range → buy the next Daily open, stop $0.30 under its low, 3R (2R option), out after 10 days, longs only.
Self-contained script at the end of the page (`window.renderGold`): Binance PAXG H1 since Nov 2020 grouped into NY 17:00 days
(`gpDays`, weekend hours dropped; closed days cached in localStorage `msGpDays1`), shifted onto spot via gold-api.com; context
(Weekly state and the level that flips it, 20-day ER, Daily close, session), backtest (each signal its own trade, $0.35 cost, stop
first; halves 2021-22 untested | Nov 22-Oct 24 | Nov 24-now), signal list with "Took it" ticks (`msGpTook`), checklist ticks per day
(`msGpCk-<NY date>`), variant switch (`msGpVar`), size calculator (`msGpSize`). Not a council system; not mixed with ICT.
Calendar and tweaks (7 Nov): a P&L calendar on the view (`renderCal`: closed trades by NY exit day, open ones on today with
floating R listed but never added in: a day's figure is closed trades only, owner 15 Nov 2026, `tests/calendar-closed.test.mjs`; month/year totals, "Every signal" / "Ones I took" switch `msGpCalSrc`). Tweaks tested on spot gold 2018-26 (exits,
targets, caps, regime/trend filters, overlay, candle colour): none gave more profit AND less drawdown in both 2023-24 and 2025-26,
so the rule stays as the skill wrote it; the table sits on the page (`TW`). 2018-20 also positive (+31.7R, PF 1.43).

## Book weights, paper comparison (8 Nov 2026; portfolio-v2 proposal, owner undecided) (removed 17 Nov 2026)
The card is gone (section "Simplified pages"); council/book.mjs and the digest line stay.
`council/book.mjs` (pure; tests `tests/book.test.mjs`): from the forward paper records (trades.json live + NQ open-run paper via
`alertable`, after costs; ICT A-setups from ict/trades.json with ict/replay.json filling the days the forward tracker has no record
of, replay copies dropped by id) it computes, day by day since `BK.from` (4 Nov, the legacy engine's retirement), the R of (a) the
live book as traded and (b) the SAME trades with the proposal's multipliers: equal risk per distinct idea (`IDEAS`: replica,
mosha-bo, gtrend = N20 + N5, gtl, geg, gmp, nq-open, ict-a), the gold family (`gold: true`; the replica is outside it, corr 0.07
in the study) capped at 40% and the rest renormalised, scaled to the live book's budget (one unit per live stream, M = 9R) so
only the spread differs. Trades of a setup outside `IDEAS` stay at live size (`other`). Running totals, drawdown, daily
correlation, Sharpe from 20 trading days, and the clean-half expectation (Sharpe 0.3, drawdown 9-21R per 1R of budget) in
`sizing`. The Trader writes it to coach.json `book` every 6 hours (next to `decay`; the daily Coach write carries it over); the
Council research pane card `#ms-book` (`<style id="ms-book-css">` + `<script id="ms-book-js">`, two-line running-R chart +
table per idea, colours validated per theme) shows it labelled "Paper comparison · no live change"; the Sunday digest adds one
line (`bookLine`). PAPER ONLY: it changes no rule, size, filter, trade or mirror setting; the owner decides.

## Council live runner (8 Nov 2026)
`council/live.mjs`: one always-on process (owner's VPS; `scripts/live/install-vps.sh`, `meridianx-live.service`; Windows files too)
that runs the Trader and the cTrader mirror every `LIVE_EVERY` s (30) against its own clone of council-data, pushes when a trading
file changes (`PUSH_FILES`) or every `LIVE_PUSH_EVERY` s, and writes the heartbeat `live.json`. council.yml `livefresh()` skips its
Trader, mirror and quick pass while the heartbeat is under `FRESH_SEC` (180 s) old, so there is one writer of trades.json; a stale
heartbeat hands the Trader back to the workflow. Secrets only in `~/meridianx/.env` (`scripts/live/env.example`, names only); the
GitHub token travels in a per-command header, never `.git/config`; child output is scrubbed (`scrubber`). With `OANDA_TOKEN` the
Trader reads candles from a local proxy (api/bars.js behind node:http, `serveHandler`) so the cadence costs no Vercel calls. Exit
code 3 = new council code on main: the wrapper pulls and restarts. Tests: `tests/live.test.mjs`.

## LIT replay, last two months (8 Nov 2026)
`council/lit-replay.mjs` (owner: "fill trades from the last 2 months so I can study them"): the pre-registered rule (council/lit.mjs
detector + the study's simulateOrder / selectTrades from research/edge/lit/run.mjs) over ~63 days of OANDA 5m gold read through
`MD_BASE` bars?from&to in 15-day windows (+9 days warm-up) → council-data `lit/replay.json`: funnel, build counts, every setup with
its drop reason or order and outcome, the taken trades with Rnet / Rnet2, the other variants. Runs in the council loop (the ICT round),
skipped while the file is < 20 h old and `version` matches (`--force` overrides; `--days N`, default 90). Paper research, not the
stream's records; the LIT desk shows it under "Last two months, replayed". The pre-registered rule rarely fills (8 Nov, 90 days: 101
setups, 2 orders, 0 fills), so `STUDY_SETS` (owner: "I need trades, find a way") keep the M15 manipulation and loosen execution, each
labelled "for study only": `loose-limit` (MX re-anchors, no quality filters, R:R > 1.5, no cap, touch fills, 48-bar life) and
`market-break` (market on the close after the M5 break); `buildStudy` / `simulateStudy`; each reports every fill and the gated trades.
First run: loose-limit 19 fills +3.7R (gated 14, +5.2R), market-break 9 fills −1.0R. Tests: `tests/lit-replay.test.mjs`.

## LIT and NQ SDV desks (8 Nov 2026) (removed 17 Nov 2026)
The view is gone (section "Simplified pages"); the text below is history.
The desk switch is ICT | Gold | Crypto | LIT | NQ SDV (soon). `#lit` (v-lit, `renderLit`, re-run when council-data lands) shows the paper
shadow stream: record from trades with `k 'lit'` / ids `xau-lit-*`, the detector funnel and dropped-candidate counts from `snapshot.lit`,
open / resting and closed tables. `#sdv` (v-sdv) is a placeholder that states the steps before a desk opens (pre-registration, 2020→now
backtest, verdict, paper first); nothing there is a signal.

## Candles with no delay, the charts-only app, touch (26 Nov 2026, owner: "I want the candles faster, no delays and make an app just for the charts, try to have easy to move touch smooth on phones as well")
Display only: nothing here places, changes or refuses an order.
- **Live candles** (`api/stream.js`, `market-structure.html` `startTicks(pre)`): the stream forwards every OANDA quote at once (`GAP_MS` 25 ms
  apart at most; it was 100) and sends OANDA's heartbeat as an `hb` event the page hears, so a silent connection is replaced after
  `STREAM_QUIET` 12 s (45 before; a quiet market's heartbeats keep its stream). `boot()` opens the stream BESIDE the candle reads (`early`,
  its last quote applied once the charts exist). `STREAM_LIFE` 240 s into a stream a second one is opened and takes over at its first
  price (`renew`, `G.esRenew`), so the server's 4.5-minute limit leaves no gap; back from another tab or app after `STREAM_AWAY` 8 s the
  same hand-over starts at once; `online` reconnects. The forming candle moves to each price in the same frame: "Smooth price motion"
  (the eased body) is OFF unless the member ticked it (`ms-smooth` === '1'; it was on by default and trailed the price a few frames).
  The other markets' streams (free charts, Markets) hear `hb` too. Not measured on a live market (written during the daily break).
- **Charts app** `/charts` (vercel.json rewrite to `charts.html`): `scripts/charts-app.mjs` (build.sh, after pwa.mjs, before
  stamp-assets) copies the built Desk page with `html[data-app="charts"]`, title "Aureum Charts" and its own manifest
  `charts.webmanifest` (id and start `/charts`), so a phone or desktop installs it as an app of its own (Add to Home Screen / Install
  from `/charts`). In it `showView` always shows Charts, the site header, tab bar, side rail and view switch are hidden on every
  screen (`<style id="ms-app-css">`; the toolbar's Menu button brings them back), the wheel bar sits at the bottom edge, the page never
  bounces or pulls to refresh, and two page-wide housekeeping observers stand down. Same sign-in, same candles, same tools: one source,
  the Desk page. Ways in: account menu "Charts app", the main app's shortcut. Phone chart 713 px tall at 390 x 844 (587 in the Desk).
- **Touch** (same style block, `pointer: coarse`): a chart that fills the view (`.ms-grid4:not([data-view="all"]) .ms-chart`, `.mm-chart`)
  has `touch-action: none`, so the browser never waits to choose between scrolling the page and moving the chart and never zooms the
  page on a pinch; no text selection, callout or tap flash on a chart; no vertical overscroll on Charts. The six-chart view keeps the
  page's scrolling. A phone on its side: Log a call and Structure leave the toolbar so it stays one row. Panning measured about 1 ms
  of script a frame on a phone profile; not checked on a real phone.
- Tests: `tests/charts-app.test.mjs`, `tests/desk-live.test.mjs` (the stream hand-over on a fake EventSource and clock).

## Side pages: /macro, /veteran/, Edge lab, gold terminal (9 Nov 2026, owner: "keep improving", "more visual, and simpler")
(17 Nov 2026: the /macro landing page, `index.html`, was removed; its bullet below is history.)
- Shared look: `assets/mx-page.css` (the desk's tokens per theme, top bar, Desk | Macro | ChronosTrade switch `.hdr-sw`, 44 px
  controls on touch screens via `--tap`) and `assets/mx-nav.js` (asks `/api/me` once, `window.MX_ME`; `[data-mx-members]` shows to
  signed-in members, `[data-mx-macro]` hides when `perms.macro === false`). Used by edge-lab.html, index.html and the veteran page.
- `/macro` (index.html → out/macro/index.html): replaced the 2024 React demo (616 KB, hard-coded 2024 rates/calendar, blank page once
  its last calendar date passed). Members see today's read from `/cdata/macro/forecast.json` (Gold Macro Score, gold up-odds vs base
  rate, regime, next playbook release in UTC + local); guests get "Sign in on the desk". Links to the tools. Its asset links use
  `/macro-dashboard/assets/` (works on Vercel and Pages; stamp-assets versions that form too).
- `/veteran/`: `scripts/veteran-library.html` is copied to out/veteran/index.html by veteran-index.mjs: search, groups, reader with
  `#<path>` deep links, CPI pilot card. Public like the files it reads.
- Edge lab: `research/edge/build.mjs` also writes `lab.json` (`lab-summary.mjs` `slimStudy`: only the fields the page reads, ~200 KB
  instead of ~7 MB of result.json); the page reads it first and falls back to the per-study files; fetches revalidate (`no-cache`).
  A study with only a RESULT.md shows its verdict ("Written report only"), never "Running".
- gold-trading.html: no 3900 placeholder shown as a live price or used for a signal before the first live tick; the 1.95% real-yield
  seed is labelled "est."; theme set in the head (goldDarkMode, else the desk's msPrefs, else dark); Lightweight Charts deferred.
- Tests: `tests/side-pages.test.mjs`.
- Design pass (9 Nov 2026, "go harder… more visual, simpler"). Gold terminal dashboard: hero `#gxHero` (price, change vs the prior
  UTC daily close, Live / Delayed / Offline in words, prior close, today's range, last update; dashes and "Waiting for a live price"
  until the first live tick) → the 5 min chart → folded `.gx-fold` panels (one-line summary each; open state in localStorage
  `gxFolds`). `<body data-section="dashboard">` hides the header's duplicate price from the first paint (it was a 0.07 shift).
  Charts: `gxPalette()` reads the theme tokens (`--gx-up/--gx-dn`, accents), `gxRestyleCharts()` on the theme toggle; the hero chart
  has an OHLC + change + UTC legend under the crosshair, the feed state as the last-price label's title, quiet prior-day high / low
  and round-number lines (`makeKeyLevelsPrimitive`), no zone boxes; candles are aligned to spot only with a LIVE price (the 3900
  placeholder used to shift them), the offset is held between refreshes and new bars go in with `series.update` (no refit each
  minute). `scalpLevels()` returns null until live. Tokens: `--fs-xs` 12 px replaced every 8-11.5 px size; `--amber` / `--gold-ink`
  replaced the inline #D97706 / #D4AF37; light accents darker for AA; `html.dark.midnight` when msPrefs.theme is midnight.
  Edge lab: verdict donut + legend with counts and shares, best candidate IS vs OOS bars (baseline OOS tick, t in words), equity
  line where a study lists its own trades (`lab-summary.mjs` `equityOf`: cumulative R sampled to 48 points, drawdown from the full
  series; today crypto-trend-decay and nq-open-oos), `[data-tip]` tooltips on hover and tap.
- Quality pass (11 Nov 2026; every page at 390 px touch and 1440 px, dark / light / midnight, owner / reviewer / viewer / signed
  out). **Macro desk**: since the 9 Nov `main[data-loading]` fix the charts were drawn while the story was still `display: none`,
  so `draw()` found no width and the score path, the level ladder, the expectation scale and the hit-rate chart stayed blank until a
  resize or the 5-minute reload; `load()` now removes the flag, then calls `redraw()`. "No hypothesis this run" is said once, the
  score chart's threshold names are drawn after the line, each dot of the header switch is a 44 px target on touch (25 px before)
  and the switch hides when signed out. **Edge lab**: a study whose result stores an object under `system` read "[object Object]"
  (only text is a description); `tidy()` mends a joined headline ("FAIL.; Intraday: …"); the report dialog renders the study's
  RESULT.md (`md` / `mdInline`, the veteran library's renderer: escaped first, tables scroll inside `.tbl`, relative links stay text)
  instead of raw Markdown in a monospace block. **Veteran library**: "Open raw" is 44 px on touch. **Gold terminal** (locked
  features and the driver stack untouched): the page clips sideways overflow, so on phones the Daily Bias banner's Target / Daily ATR
  column, the levels panels and Research → Edge Summary table were cut off with no way to reach them (the banner stacks under
  700 px, `.levels-grid` uses `minmax(0, 1fr)`, the table's card is `.gx-scroll-x`); `.edge-rule` notes were pale text on a pale slab
  in dark (2.3:1); the hero chart's key-level labels are drawn above the candles on a plate of the card colour (`P.plate`; the lines
  stay underneath); the MTF opportunity line no longer reads "Buy the pullback into the wait for a pullback block" when M15 has no
  block (`planTxt`). `scripts/audit/smoke.cjs` now opens every gold tab on the phone (body wider than the screen = "tab cut off on
  the right") and fails on a visible, empty chart host (`.vz[id]`, "chart not drawn"); both fail on the build before this pass.
  **Gold terminal, Research → Edge Lab tab: rule ideas, not tested edges** (11 Nov 2026, owner approved; text only, the locked
  features and the driver stack untouched). The tab stated win rates, profit factors, reward ratios, correlations and "high
  conviction" with no n, period, cost basis or test. Each claim was traced: three have a study here and the card now states its
  sample, period, costs and verdict with a link (`.edge-tested`; COT extremes: `research/edge/cot-positioning` FAIL; the PM fix
  fade: `seasonality` H4 FAIL; real yields: `macro-gold`, same-day correlation and the failed timing rule); everything else had no
  source and its number is gone (the seasonal monthly averages and "80%", the −0.85 / −0.73 / −0.25 correlations, every Bollinger
  figure, the AM-range win rate, the summary table's Win Rate and R:R columns, now "Tested here?" and "Study"). `#edge-lab-note` at
  the top says what the tab is and links the Edge lab page. The checklist score is described as a count (it can reach 4 of 6: COT
  and the squeeze are never read, DXY is always counted), its verdict line no longer gives sizing advice, and the seasonal month no
  longer lights the COT dot. The Dashboard signal feed's "80%" for the season reads "On". Never put a win rate or "edge" back on
  this tab without n, t, the period and costs from a study in the repository. Test: `tests/side-pages.test.mjs` (the quoted figures
  are compared with each study's RESULT.md). **Done 12 Nov 2026 for the rest**: the Live Analysis tab's "Seasonal Edge" tile is "Seasonal tendency (not tested here)" (no study here tests gold's month of the year; `seasonality` tested clock and calendar windows, 0 of 10 passed), and the Dashboard's signal panel claims no edge or percentage chance: "Rule ideas on" (was "Edge Confluence", sub "A count of untested ideas, not a signal"), "Rule ideas, not tested edges" with a note linking the Edge lab page (was "Active Edge Signals"), feed rows "Seasonal tendency … not tested here", "DXY idea · Always counted as on" (was "DXY Decoupled … Active"), "Session" (was "Session Edge"), the macro direction as Long / Short / Wait and "Score n/40" instead of "n% Confidence", the gauge's "Confidence n%" row now "Tested here? No". Scores (`seasS`, `computeEdgeScore`, `computeMacroScore`) unchanged; test "gold terminal Dashboard" in `tests/side-pages.test.mjs`. The same day the last two: the Live Analysis setup card's "72% Confidence" (`#setupConf`, the macro score out of 40 rescaled to a percent) reads "Score n/40 · not tested here", and the Daily Bias tab's "highest-probability setup on the platform" (zone + M15 engulfing, no study here) and the supply / demand alert's "highest-probability reaction" now say the idea is untested. No "% Confidence" or "high(est)-probability" is left on the page (test "the setup card shows its score").
  Tests: `tests/qa-sweep.test.mjs` ("Side pages quality pass"). Left for the owner: the header switch is dots only on phones (a
  site-wide choice shared with the Desk); the gold terminal's Research → Edge Lab tab stated win rates and "high conviction" with no
  n or t (done the same day, paragraph above); `research/macro-veteran/START_HERE.md` (shown in the veteran
  library) named an assistant product in its title and headings and had words run together in its source (done 12 Nov 2026: the
  names are neutral, the spacing mended, `tests/no-model-names.test.mjs` guards rule 6); the macro desk's levels
  and "last close" come from the weekly daily-candle cache, so mid-week they trail the live price (council side).
- **Graphite look on the side pages and the Macro desk** (16-17 Nov 2026, owner: "do another one with other colors like grey";
  spec `docs/design/aureum-theme.md`). `assets/mx-page.css` defines the `--au-*` tokens for dark / light / midnight and points every
  older name at them (`--bg`, `--panel`, `--ink`, `--accent` = the steel-blue `--au-accent`, `--buy` / `--sell`, `--gold` = the
  neutral `--au-primary`, `--gold-ink` = the accent), so the Academy, which loads the same file, follows it. Shared parts: the
  wordmark (`.coin` = the silver "A" mark, `.wm-a` / `.wm-d`; under 420 px DESK stays only in the link's name), the switch
  `.hdr-sw` (no conic ring: the active place raised with a 2 px accent underline), `.btn` (secondary), `.btn.gold` (the one
  primary action, a solid neutral fill despite its old name), `.btn.quiet`, `.mx-head` / `.mx-lede` / `.mx-head-a` (title, one
  sentence, the action on the right), `.mx-sh`, `.mx-card`, `.mx-chip` (filter toggles), `.foot .mx-fb`. Fonts: the pages' Google
  link asks for `Inter:300..800` (vendored) instead of Figtree. `macro-desk.html` does not load mx-page.css: it keeps literal token
  values per theme (a test reads its light blocks), so **keep the two in step**; its section titles and tile labels are sentence
  case in the ink, the stale stamp uses `--au-warn`, the signed-out gate `#md-gate` is a card with the mark and one primary button
  (same sentence). Edge lab: a filter bar `#flt` (search `#flt-q`, verdict chips `#flt-v`, order `#flt-s`: reading order /
  newest first / A to Z; `decorate` / `applySort` / `applyFilter` run at the end of `render()` before `deepLink()`, which clears
  the filter when the linked row is hidden; display only), rows stagger at most 12 x 30 ms, the "Running" dot pulses three times.
  Veteran library: a 16 px body at about 72 characters, the facts as one quiet line, the document list folded on phones (opens
  while searching, folds after a choice). /macro: the head action "Open the Macro desk" (members) and a "Tools" heading; tool dots
  are neutral. offline.html: the same tokens inline, the mark drawn in CSS, the Desk's theme setting read. Measured: every text
  token 4.5:1 or more on bg / surface / surface-2 in all three themes (lowest light gain on surface-2, 4.82); 72 page states
  (5 pages x 360 / 390 / 430 / 1440 x three themes, signed in and out, folds open) with no text under 12 px, no touch target
  under 44 px, no text under AA and no sideways scroll.
- **Gold terminal, simple phone view** (11 Nov 2026, owner: "on the mobile there's too much, we need a simpler version for the
  phone"; display only, no number, score or rule changed, the locked features untouched). At 640 px and under the head script sets
  `html[data-phone="simple"]` unless this device chose Full (localStorage `ms-phone` = "full": the Desk's key and its "Phone view:
  Simple | Full" wording, so one choice covers both; the switch `#gxPv` sits above the footer and in the More sheet). Every rule of
  the simple view hangs on that attribute, which a wider screen never gets; the new elements (`.gx-po`, `.gx-bar`, `.gx-pv`) are
  `display: none` otherwise. What the simple view does: (1) Dashboard = hero, a shorter 5 min chart, then one line each for the
  daily bias (`details[data-fold="pbias"]`, summary `#gxFoldBias`; the bias strip `#dash-bias-strip` is MOVED into it through
  `data-pv-slot` and put back for Full, never copied) and the macro score (the setup fold first, phone title from `data-pt`), the
  other folds, no shortcut tiles; (2) the two tab rows give way to a bottom bar `#gxBar` (Dashboard, Daily Bias, Charts = Multi-TF,
  Red Folder, More) and the sheet `<dialog id="gxMore">` (the other eight tabs, light / dark, price alerts, the view switch);
  `switchTab` tells it the tab (`window.gxPhoneTab`); (3) the header is one swipeable line of prices (none on the dashboard, where
  the hero has the price); (4) every block marked `data-pf="Title"` is wrapped at run time in the page's own `.gx-fold`
  (`details.gx-fold.gx-pf`, state in `gxFolds` through the one writer `window.gxFoldBind`) with a one-line summary: `data-pf-s`
  text, or the live text of the elements `data-pf-q` names inside the block (an Edge Lab idea's line is its own status pills, word
  for word; the Edge Lab note and each tab's answer block carry no `data-pf` and stay open); `undo()` takes every block out again,
  so Full view and a rotated phone are the page as it was; (5) Multi-TF shows one timeframe (`#gxTf` Daily | H4 | M15,
  `#tab-mtf[data-ptf]`, `data-ptf-w` on the three widgets, localStorage `gxPhoneTf`), each chart with its structure readout.
  A chart made while its block is hidden starts 600 px wide and stretched a `1fr` grid column past the screen: the simple view's
  `.mtf-grid` is `minmax(0, 1fr)`. To fold a new block on phones give it `data-pf` (and `data-pf-s` or `data-pf-q`); the block
  itself must not be re-created by a render (its inside may be). Measured at 390 x 844: Daily Bias 8.2 → 1.8 screens, Live Analysis
  9.2 → 1.1, Sessions 7.4 → 1.7, Edge Lab 14.1 → 1.7; at 1440 px and in the phone's Full view every element's box is unchanged
  (0 of about 2,300 and 2,070 compared differ). Not folded: Edge Tracker (its cards are re-rendered by the page), Backtest Lab (short; its
  "Honest assumptions" stay open). Tests: `tests/side-pages.test.mjs` ("phone simple view"); the smoke test opens each tab's folds
  on the phone and fails on a block or chart past the screen or a tab with no phone button.

- **Gold terminal, graphite look** (16-17 Nov 2026, owner: "do another one with other colors like grey"; display only, the locked
  features, the driver stack, every score and the candle colours untouched). One block `GRAPHITE (17 Nov 2026 …)` right before the
  phone simple view's block defines the `docs/design/aureum-theme.md` tokens (`--au-*`) for light, dark and midnight and points every
  older name at them (`--panel`, `--line`, `--text-*`, `--mint` = the steel-blue accent, `--accent-green/red/blue`, `--amber`,
  `--gold-ink`; the starfield, teal arc and mint glows are off). Its rules start with `:root:root` only to rise above the older
  theme layers; they set colour, font, border and shadow, never the simple view's layout (keep it so). `--gx-up` / `--gx-dn` (and
  `-rgb`) are not touched, so `makeStructPrimitive`'s marks and the S/D zones look as before. The top bar's first link is the
  wordmark (`.pnav-desk`: the text "Desk", `::before` "Aureum", `.ms-coin` silver mark, back to the Desk; the qa test reads its
  text), then `.rail-brand` "/ Gold terminal". Charts read `--au-line` (grid) and `--au-ink-3` (text) in `gxPalette`. The two
  infinite animations (hero live dot, session dot) run three times; the MTF legend no longer says "highest probability". Left:
  the daily bias still shows its "60%" agreement figure (computeDailyBias's `conf`), and the theme / alert buttons are emoji.

## MeridianX Academy (10 Nov 2026, owner's build directive; on `main` since the owner's "Deploy everything" of 10 Nov)
Owner-only page `/academy` (`academy.html`): a discretionary-trading school on top of the seven Meridian systems that were live until 11 Nov 2026 (the seven edges
of `council/decay.mjs`; five of them are paper shadows since that day, see "Supported book"; ICT stays separate). Edges produce candidates, the deterministic decision engine decides, the risk engine allows.
Read `docs/academy/ARCHITECTURE.md` (contract), `docs/academy/MODULES.md` (as built), `TRAINING.md`, `RESEARCH.md`; the running state is
`MERIDIANX_BUILD_PROGRESS.md`. Rules that must hold in any change:
- **No look-ahead.** A decision only ever sees `MXR.snapshot` (bars closed at or before t; the guard throws otherwise). Outcomes live in
  `academy/data/out-<edge>.json` and leave the API only after an attempt for that setup is stored. History rows carry no ids.
- **Exam pool** (whole months, `poolOf` in `academy/edges.mjs`) is for tests on new setups only: never trained on, never read by the
  research or training code, an exam setup is decided once. Same-trade replays prove recall only; the page says so.
- **Flagged setups** (`rule.clockShift`: since 10 Nov 2026 it means the week could not be verified against a second feed, 101 setups;
  `rule.pre2020`) stay out of lists and tests. The candle clock itself was corrected: `docs/academy/DATA-CLOCK.md`; the Academy data
  from before the correction is in `academy/archive/pre-clock/` (never shipped with the API).
- **Lessons are explicit and versioned** (conditions on features → an effect; relative level rules, never raw prices). Research only
  proposes inactive drafts; the mentor saves them. No scorer is used unless the owner registers and promotes it; none is promoted.
- **Paper only, isolated**: nothing under `academy/`, `ml/`, `assets/academy-*` or `api/academy*.js` imports the council, the mirror or
  any order code (tests pin this). The language-model adapter is off without `ACADEMY_LLM_KEY` and has daily / monthly / hard budgets.
- **The other tabs** (`assets/academy-tabs.js`, `window.MXAT`, registered with `MXAC.registerTab`; shared pieces on `MXAC.kit`):
  Lessons (versions, diff, switch off / on, research drafts), Progress (agreement, recall beside new setups, mistakes, the
  1 / 3 / 7 / 21-day review queue `MXAT.reviewQueue`), Research + notebook, Models (nothing promoted; promotion is a manual API
  step), Costs, Audit, Blind arena (the engine's answer is a hidden `blind` attempt until `blind.submit`; `?get=blind`), Session
  (notes through `POST miss`, `?get=misses`; sessions `kind: 'session'`). Every statistic shows its n; under 20 graded it says
  "too few to judge"; no number is shown as a probability. The Desk links to `/academy` from the account menu (`#ms-me-academy`,
  classes `adm own`: owner only).
- **The analyst** (`docs/academy/LLM.md`): the optional language model's second opinion on a decision the engine has already
  stored (`POST analyse`, `api/_academy-analyst.js`, page block `assets/academy-analyst.js`). Off without `ACADEMY_LLM_KEY`; never a
  made-up answer; no outcome field or later bar may reach its request; its answer is checked in code and held by the engine's
  hard gates; stored apart (`engine: 'language-model'`, files under `analyst/`) and never counted with the engine's numbers.
  Only ever run against the labelled fake (`node scripts/academy-dev.mjs --fake-llm`): no real provider call was made.
- **The assistant connector** (10 Nov 2026, owner: the analyst should be the owner's own assistant, "no need API";
  `docs/academy/LLM.md` section 9): with no provider key, `POST analyse` QUEUES the question (`analyst/queue.json`, 25 at most)
  instead of calling anyone, and the owner's assistant answers it through `api/academy-mcp.js` (`/api/academy-mcp/<key>`, MCP
  JSON-RPC like `api/mcp.js`; four tools: `academy_guide`, `academy_pending`, `academy_question`, `academy_answer`). The key
  (`api/_academy-connector.js`) is derived from the session secret and shown to the owner's session only (`?get=connector`,
  the page's "Set up the connector"); `ACADEMY_CONNECTOR=off` / `_SALT` / `_SECRET` switch, rotate or replace it. An answer
  goes through the same `parseAnswer` and the same write step as a provider's (`analystStore`), is stored apart with provider
  `connector` at cost 0, and three refused tries drop the question. The connector reads queued questions and sends answers,
  nothing else: never widen it to results, lessons, the store or any other route. With a provider key set it is not used.
  Tests: `tests/academy-connector.test.mjs`; audit section D (`--connector` on the dev server).
- **Rate limit**: every Academy call goes through `MXAC.makeApi` (at most 24 calls a minute, 429 waited out, writes one at a time);
  a run reads candidates, lessons, calendar and past cases once, so a train decision is two calls (the attempt, then the session position: round 2, 11 Nov 2026; one before), and since round 3 a Session-tab decision too. Keep new code on `ctx.api`.
- **Policy investigation** (10 Nov 2026, `research/edge/academy-policy/`, pre-registered; `docs/academy/RESEARCH.md` section 7):
  discovery = the earliest 60 % of each edge's usable train setups, validation = the latest 40 %, the exam pool untouched. The
  evidence margin does not rank trades and the replica gap did not repeat on validation. Five candidates, **0 of 16 tests accepted**
  (largest validation t 1.00): `policy-1.0` is unchanged, no `policy-1.1` exists. **`academy/data/exam-ledger.json`** logs every exam
  read made to judge a policy (one per frozen version, only after it passes validation, written first): zero reads. `eval.json`
  carries `drawdown`; `eval-trades.json` = the policy's action per train setup, no outcome field. Tests: `tests/academy-policy.test.mjs`.
- **Offline scorers** (`ml/`, `docs/academy/TRAINING.md`; review of 10 Nov 2026 in `research/edge/academy-ml-review/`): 20 scorers
  (the reference trees and four pre-registered low-capacity configurations), all **rejected challengers**, none promoted; mosha-bo,
  gtrend and geg are too small to fit at all. `python ml/train.py` (trainer `wf-2`) cannot read the exam pool (its loader drops
  those rows; a test pins it); walk-forward only, with an embargo as long as the edge's longest label window and thresholds chosen
  on closed trades. A scorer passes only on all five lines of the acceptance rule (t >= 2 and a Holm-corrected p over every
  scorer x edge test, kept above mechanical, drawdown not deeper, Brier no worse than the prior rate, last block agrees), and is
  then only marked "passed validation, not promoted: owner decision". Never tune on these few trades, never add a configuration
  without a pre-registration, never show a score as a probability. After a change: `python ml/train.py && node ml/parity.mjs &&
  python ml/review.py` (the tests compare the committed files with the code's hash).
- **Look pass** (10 Nov 2026, owner: "more visually good and approachable, it looks made with stones", "make sure all the
  charts are working"): shape and colour only, no decision, lesson or API logic changed. `academy.html`: a hero (`.ac-hero`:
  what the page is, the four steps; it folds to its title once a replay is on screen) and the setup as three numbered steps
  (`.stp`: which edge, which days, train or exam) with the rest (chart timeframe, speed, difficulty, balance, risk, costs)
  behind `#setup-opts` "More options". `assets/academy-ui.js`: the edges as cards (`#edge-cards`, `renderEdgeCards`; the
  select `#f-edge` stays as the value the page reads and sets, so resume and "Replay this setup" move the card), a preview
  chart (`#preview`, `preview()`: one-hour candles of the two weeks BEFORE the From date, nothing at or after the first
  replay day is asked for; no decision reads it), charts on a see-through background. `assets/academy.css` ("Look pass"
  section at the end): cards with depth (`--ac-card`, flat white in the light theme so the quiet text keeps AA), tabs as one
  bar with an icon per section and the three groups apart, segmented controls, stat tiles, empty states with an icon, the
  replay controls as a player, a long table scrolling inside its box under a sticky header (the research list). Checked on
  live candles: every edge x chart timeframe x higher timeframe draws (56 of 56), and the Session, Blind arena and preview
  charts. The audit opens "More options" before it sets the speed.
- **Usability pass** (11 Nov 2026, owner: "keep improving our system academy"; found by using the page end to end at 1366 and
  390 px in the three themes): page code and CSS only, no decision, lesson, policy or API logic changed. (1) When the clock stops
  on a setup, a line under the chart says so (`#point-bar`, `renderPointBar`, `MXAC.pointLine`: the answer and its confidence
  word, "See the decision", "Give your verdict"; `goTo` lands a card under the top bar, `scroll-margin-top`); on a phone the
  decision used to sit about 1,700 px below the chart with only "Continue replay" in sight. Continue brings the chart back on
  screen (`showNode`, also the Blind arena's "Next setup"). (2) Continue, Step, Jump, Restart and Space no longer drop a
  half-written verdict without a word: the first press says it is not saved (`leaveOk`, `MXAC.mentorUnsaved`, `M.dirty`,
  `#continue-msg`), a second press within 10 s leaves; a saved or untouched form never asks. The guard sends and stores nothing.
  (3) `MXAC.humanize(text, lessons)` shows a lesson's title where the engine's text carries its id ("conflicting lessons:
  ls_… vs ls_…") and mends a doubled full stop: display only, the stored text is unchanged. (4) The "What if" table leads
  with Net R and Exit (the card is narrow, the result used to be scrolled out of sight); a lesson condition's feature has its
  own line in a narrow column (names were cut); the setup preview shows the whole two weeks it names; the chart legend sits
  under the controls. Tests: `tests/academy-ui.test.mjs` ("usability pass"); audit checks for the line, the question and the
  phone jump. Known and not done: a reload returns to the last SAVED session point (the session is saved at the first
  decision and on "Save session", not after each one, because a train decision is kept to one API call); the Train decision
  card is long (the Session tab already folds the detail); two conflicting lessons are named but settled in the Lessons tab.
- **Usability pass, round 2** (11 Nov 2026, owner: "keep working improving everything"): page code and CSS only, no decision,
  lesson, policy, scorer or API logic changed. (1) **A reload keeps your place**: the session position is saved with every
  train and exam decision (`keepPlace`; the first decision of a run already saves the session before its attempt and that
  save now carries the setup, so it adds no call; every later decision is the attempt, then `session.save`: **two calls a
  decision**, approved by the owner's coordinator, one audit-trail row each). After a reload the top of the setup offers
  "Pick up where you left off" (`#resume-now`, from the sessions list the page already reads; nothing loads until Resume) and
  the resumed point comes back with its stored verdict (one `corrections` read, on resume only). (2) **The Train decision card
  is folded** (`decisionView` with `fold: true`): the answer, its sentence, the levels and the main reasons
  (`MXAC.mainReasons`) stay in sight; evidence, reasons to wait, uncertainty, risk, similar cases and lessons are each a
  `details.dfold` whose open state is remembered. Nothing is removed (a test lists every part); Session and Blind keep their
  own single disclosure. (3) Calmer forms: what is missing is a neutral "Before you save: …" line and the red "Problem" shows
  only when Save is pressed with something missing (mentor form and the Session / Blind answer forms; Save is offered once a
  choice is made and such a press sends nothing); the engine's own answer is not offered as a change (`MXAC.mentorChoices`: no
  "Change to WAIT" on a WAIT, its own BUY / SELL reads "Keep BUY, other levels"); setup ids in the engine's text and the log
  read "the sell setup of <time>" (`humanize`); the page and its sections open on the edge used last. (4) A decision that
  names two conflicting lessons has "Open them in the Lessons tab" (`MXAC.conflictIds`, `MXAC.lessonFocus`): the tab opens on
  that edge with the two outlined, once. (5) Session tab on a phone: the pause is announced above the controls with "See the
  decision" and the decision card comes first in its column; the hero folds to its title on every section but Train; the
  audit trail's ids no longer break a letter a line; a study's times show as dates. **Browser storage**: the page now keeps
  two display preferences of the device and nothing else (`prefGet` / `prefSet`, keys `mxacEdge`, `mxacFold`; a test pins the
  list and both writes); never a decision, a result or an API answer. The audit takes `ACADEMY_PORTS="a,b,c,d,e,f"` when the
  default ports are not free. Not done: the Session tab saves its position at its first stop only, and its Continue can
  still drop a half-written verdict; the conflict link opens the lessons but does not edit them for you.
- **Round 3** (11 Nov 2026: the Session tab and the Blind arena get the Train tab's protections; page code, CSS, audit and
  tests only, no decision, lesson, policy or API logic changed). (1) **One guard** `MXAC.leaveGuard({ unsaved, tell })` (pure,
  `LEAVE_MS` 10 s; on `kit`): Train's `leaveOk` is built from it and the sections use it, never a copy. The answer forms of
  Session and Blind report `unsaved()` by Train's own rule (`mentorUnsaved`). A reload or close over a half-written answer on
  any section gets the browser's own question (`beforeunload`, `kit.watchUnsaved`); the page stores nothing. (2) **Session
  tab**: the place is saved with every decision (first decision of a sitting: `session.save` then the attempt; every later
  one: the attempt then `session.save`: **two calls a decision**, one before); the save carries the setup the clock is on
  (`state.cur`). The sitting saved last and not ended is offered in the tab (`#ss-resume-now`) and, when it is the latest
  thing saved, at the top of Train ("Resume in the Session tab", `MXAC.sessionResume`, `MXAC.unfinished(rows, kinds)`).
  Resume comes back ON the setup with the stored decision and verdict (`restorePoint`: reads only, `attempts` +
  `corrections`, + `lessons` when a disagreeing verdict is stored; nothing is decided or written again). Continue, Step, End,
  another start or resume, an edge change and opening a note all ask before dropping a half-written verdict or note.
  (3) **Blind arena**: "Next setup" exists only once an answer is stored, so the guard sits where an answer can be lost
  (another "Start a round", an edge change). After a reload the page asks the server for no stored decision, a setup left
  open keeps its one hidden attempt and is named in the count line, and the API's refusal of a second answer (409, unchanged)
  is said in words ("the first answer stands", `#bl-already`). `kit.decided(id, pool, mode)` records the mode in the shared
  pool list: a setup whose engine answer was shown in Train or Session after its hidden attempt is answered as recall (a
  fresh hidden attempt, left out of every score), in the same sitting too. (4) **Lesson draft on resume**: made again from
  the stored attempt, the stored correction and the rebuilt snapshot's features (Train: one extra `lessons` read on resume to
  see whether it was already saved). Edits typed into a draft that was never saved are NOT kept: a draft carries the
  corrected answer and its level rules, so keeping it would put a decision in browser storage; the allowlist stays
  `mxacEdge`, `mxacFold` (test). (5) The Session and Blind setup card folds to one line while a sitting is on screen
  (`setupFold`, `.card.folded`); saved sittings list the latest first; an exam replay drops its cached exam list again (the
  line sat inside a comment since round 2). The audit has section 11k (its own server, port index 1 reused): Session guard,
  place and resume, Blind reload and the 409, the conflicting-lessons link in a browser. Not done: an edited, unsaved lesson
  draft is lost on reload (above); the Session tab's last lesson-saved count can be one short after a reload until the next
  decision saves the sitting.
- **The phone's simple view** (11 Nov 2026, owner: "on the mobile there's too much, we need a simpler version for the phone";
  page markup, CSS, page code, audit and tests only: no decision, lesson, policy or API logic changed, and it adds **no API
  call**). The site's one convention, as on the Desk, the Macro desk and ChronosTrade, so one choice covers every page: at
  640 px and under the page head sets `html[data-phone="simple"]` before the first paint unless localStorage `ms-phone` is
  `full` (no key = simple; the attribute is never set on a wider screen); the switch "Phone view: Simple | Full" (`#pv` at
  the foot of the page, `setPhoneView`, then the head's `msPhoneSet()`) writes it, and Full is the phone page as it was.
  **Storage allowlist**: `PREFS` is now `mxacEdge`, `mxacFold`, `ms-phone`, with a third helper `prefDel` (same allowlist)
  because that key means "simple" by being absent; the pin tests list the three writes and the one removal, and the page
  head only reads (still never a decision, a draft or an API answer). Every rule is in ONE block at the end of
  `assets/academy.css`, inside `@media (max-width: 640px)` and under the simple attribute (a test reads every selector), so
  a wider screen and the full view read none of it. Three inert-elsewhere pieces, all in `assets/academy-ui.js` ("the phone's simple view"):
  `.pm-host > .pm` + `button.pmore` (parts that wait behind a "more" button: `moreToggle`, `moreBtn`), `.pcard` + `pfold`
  (a card folds to its heading with a chevron; on `kit.pfold` for the sections; open state kept for the visit in `PF`) and
  `TAB_MORE` (`#tab-more`). What the simple view shows: before a replay the hero is its title and the setup is the edge
  cards (name and market), the days with the preview, train / exam, "More options" and a full-width Start ("About this
  edge" and "Lessons in force and saved sessions" are buttons); during a replay the hero and the long setup card step
  aside and the screen is the chart, Play / Step / speeds / "More" (Restart, Jump, Save and Resume session, the feed note,
  the keyboard line and the legend) and the line that says the clock stopped with two full-width buttons; then the
  decision, the verdict, the lesson, the proof and "What if" come straight after the chart (CSS `order`; the DOM is
  unchanged) and Paper account, Higher timeframe, Running thesis, Replay log and "Test on new setups" are folded cards.
  Decision card: levels in one row, "Setup facts and versions" behind a button, the analyst block hidden only while it is
  switched off (`:has(#an-off)`). Verdict form: answers two by two, entry / stop / target only when the answer is changed
  to a trade (`:has(input:enabled)`), "Bias, another edge, marks on the chart" behind a button, full-width Save: one
  screen. Tab bar: Train, Session, Blind arena, Progress, Lessons and "More" (Research, Models, Costs, Audit; it stays
  open while one of them is on screen). Sections open on their headline card and fold the rest (`PHONE_FOLD` in
  `assets/academy-tabs.js`: Lessons keeps the list; Progress keeps "Where things stand"; Research keeps the policy table;
  Models keeps the registry). Measured at 390 x 844: setup 3.2 -> 1.9 screens, a replay 2.9 -> 1.5, stopped on a setup
  6.7 -> 4.0 (decision card 1,323 -> 992 px, verdict form 985 -> 577 px), Progress 2.9 -> 1.5, Research 4.3 -> 1.9,
  Models 5.3 -> 1.3. Proof that nothing else moved: the box, font size, colour and display of every drawn element of
  `<main>` at 1440 px, and at 390 px in the full view, equal the build before (ten page states; the only differences are two
  new ids, the 76 px switch at the foot of the phone page and replay-clock text). Session and Blind keep their own
  round-3 layout (only the tab bar and the hero change there). The audit's phone part runs in the simple view (helpers
  `tabTo`, `unfold`) and adds 12 checks, the full view and the remembered choice among them; its Models check counts buttons
  other than the fold chevron. Done 12 Nov 2026: the What-if card folds too (`renderWhatIf` puts the chevron back with
  `pfold(box, 'What if')` after each build, since `whatIfCard` empties the box; `PF` keyed by its id keeps it open or folded
  through a redraw for the visit; no new CSS rule, storage key or call): 365 -> 62 px at 390 x 844 on a stopped setup, 1440 px
  and the full view unchanged. Not done: an open fold is forgotten on reload on purpose (nothing more goes into storage).
- **"The correction was not saved: no such attempt for this edge"** (11 Nov 2026, the owner hit it on the live site on a
  verdict on "attempt 2"). Cause, in `api/_academy-store.js`: the Blob backend read a file through the Blob CDN, which serves
  an overwritten file with its OLD bytes for up to a minute. One function instance remembers its own writes, but ANOTHER
  instance (every deploy starts new ones) read the attempts file without the row stored seconds earlier, so `correct`
  answered 404; a WRITE made from such a read would also have dropped the rows stored in between (attempts, dataset, audit).
  Fix: every Blob read of the store asks the origin (`?cache=0`, what the Blob client's own `get(…, { useCache: false })`
  sends for a private file). Never read a store file through the CDN copy again. The page (`saveCorrection`,
  `MXAC.correctionFailure`): a correction that cannot be saved leaves the form exactly as it is (verdict, levels, bias,
  reasons, words, marks), says in plain words that nothing was lost and what to do, and the button becomes "Try again"; the
  verdict still counts as unsaved for the leave guard. After a second "no stored attempt" answer in a row, the next press
  stores the decision the page holds once more through the usual `attempt` call (same mode, same snapshot hash; every server
  check applies; never an exam or a blind attempt) and saves the verdict on it. No new API route or field; a decision is
  still two calls; a retry is one more, a re-stored decision two. Not proven from production logs (they could not be read):
  the sequence is reproduced with the real handler and the real Blob backend over a fake Blob service that lags as documented.
  The same CDN read is in the other private-Blob modules (`api/notify.js`, `profile.js`, `sounds.js`, `mosha.js`,
  `mosha-lessons.js`, which overwrite one file in place): not changed here. Tests: `tests/academy-correction.test.mjs`; audit section 11l.
- **Graphite look** (16-17 Nov 2026, `docs/design/aureum-theme.md`, the site-wide spec; the 16 Nov black-and-gold draft was
  rejected by the owner). Display only. `assets/academy.css` section "Graphite", right before the phone block: the `--au-*`
  tokens for dark / light / midnight, and the Academy's older names (`--panel`, `--ink`, `--accent`, `--buy`, `--gold`, …)
  pointed at them by one rule whose selector list outweighs every theme rule of `assets/mx-page.css`, so the page looks right
  whether or not that file has the tokens. Candles keep their colours (`--ac-up` / `--ac-down`, read by `candleLook`); chart text
  `--au-ink-3`, grid `--au-line`. One primary (solid neutral) in view: `#c-play` gives way while a train verdict waits, the
  decision card's Continue becomes primary once the verdict is saved, Resume and "Test on 10 new setups" are secondary. From
  1081 px the decision, verdict, lesson, proof and What if lead the column beside the chart (CSS `order`; the phone's full view
  keeps chart, account, decision, verdict). Levels are one strip (`.kv.lvl`), the decision's folds one grouped list, entry / stop
  / target appear only for a changed trade (`.choices + .lv`), a chosen verdict reads in its colour. The verdict card is "Your
  verdict" (small: "on attempt N"; the audit's correction check reads that). No decision, lesson, API or storage change.
- **Desk examples** (22 Nov 2026, owner: "put 4 trades examples for each one of the edges … into the academy, 2 loss 2 wins …
  i will guide you and write and do drawing on the same chart what u should had done"). A section of the Academy (tab `examples`,
  after Blind arena; on the phone's simple view a row of its own under the five sections and "More", one tap): for every reading
  of the Mosha and Engulfing desks, four stored paper trades (two that won, two that lost) on a chart with the record's own
  marks, entry / stop / target and log; timeframes M1 to D1 (a window around the trade for each, `windowFor`; opens on M5, or
  the first timeframe that holds the whole trade), Before (only candles closed at the entry; marks and log known by then) /
  After. The owner writes "What should have been done" (2,000 characters), ticks quick verdicts (`CHIPS`) and DRAWS on the same
  chart: select, trend line, level, box, arrow, text; move, resize by handles, colours, Delete; press-drag or click-click, touch
  too. The geometry is the replay lab's own (`BT.drawGeom` / `drawHit` / `drawResize` / `drawMove`, `tfLogical` / `tfTimeAt`):
  a shape is [UTC seconds, price] points, so it stays in place on every timeframe. "Copy for the assistant" / "Copy all my
  notes" give plain text (id, reading, trade, result, verdict, the note, each drawing as its kind, points and text);
  "Download chart image" a PNG of chart and overlay.
  - Files: `assets/academy-examples.js` (`window.MXAX`, pure pieces first, tested in Node), styles in ONE block of
    `assets/academy.css` right before the phone's simple view (which must close the file), `TABS` in `assets/academy-ui.js`.
  - Data: council-data `academy/desk-examples.json`, read at `/cdata/academy/desk-examples.json` (owner session), written by
    `council/desk-examples.mjs` **run by hand after a desk rebuild, never in the loop**, so the set stays the same while he
    writes on it. No file yet = "No examples yet: they are written after the next desk rebuild."
  - Notes: `api/academy.js` `GET ?get=example-notes` → `{ notes: { <example id>: { text, chips, draw, at } } }` and `POST
    { action: 'example.note', id, text?, chips?, draw? }` (owner only, same origin, an audit row; a note is replaced as a whole,
    an empty one removes it). Store file `examples/notes.json` (`{ v, notes }`, 400 notes at most: the next is a 409; a failed
    read or a file of another shape is a 503 and is never overwritten). Checked on the server: id `[a-z0-9:._-]` up to 80, text
    up to 2,000, chips from `EX_CHIPS`, at most 60 shapes of type t / h / r / a / x, each rebuilt field by field (finite
    numbers, a text of 120 characters). The assistant connector (`api/academy-mcp.js`) does NOT read them: do not widen it.
  - Nothing is kept in the browser (the storage allowlist did not grow): an unsaved note lives in the page's memory, the shared
    leave guard asks once, a failed save keeps everything and offers "Try again".
  - Display and notes only: no rule, desk record or trade is changed by it. The examples are PICKED (two winners, two losers
    a reading): they show what a reading did, never how often it wins; never quote them as evidence.
  - Tests: `tests/academy-examples.test.mjs`; changed on purpose: `tests/academy-ui.test.mjs` (the tab list, the page's
    sections and scripts), `tests/academy-security.test.mjs` (a body for the new POST action). The audit opens the tab on its
    empty state (the dev server has no examples file).
- Regenerate data (candles outside the repo; delete any `*-m1.bin` / `xau_m1.bin` cache made before 10 Nov 2026 first):
  `ACADEMY_CANDLES=<dir> node academy/gen/run.mjs`, then `features.mjs`, `evaluate.mjs`,
  `research.mjs`, `calendar.mjs`. Local run: `sh scripts/build.sh && node scripts/academy-dev.mjs` (recorded candles; `--live` for the
  candle proxy). Audit: `node scripts/audit/academy.cjs` (in `ci.yml`). Tests: `tests/academy-*.test.mjs`.

## Gold playbook study: the weekly-bull daily rejection long, out of its own sample (11 Nov 2026, owner: "keep improving and follow our strategy and learn more about it")
`research/edge/gold-drd-long/` (PREREGISTRATION.md pushed first, then `run.mjs`, RESULT.md, result.json). The gold playbook
skill's best edge (weekly structure bullish + a 17:00 New York day closing above the previous low in the top 30% of its range
→ buy the next open, stop $0.30 under its low, 3R, 10 days) was found on November 2022 to October 2026 only. Tested on OANDA mid
H1 gold March 2006 to October 2022, net of $0.35, against the same trade on every bullish-week day. The code reproduces the
skill's window (294 trades, PF 2.17 vs its 271 / 2.20). **Verdict: FAIL**: out of sample +0.141R a trade, PF 1.22 (n 910),
profitable in 2006-19 and 2020-22, but lift over the baseline +0.10R, t 1.58 (bar t >= 2); worst drawdown -77R; it follows
gold's trend year by year (losing 2012-15, 2017-19, 2021). The mirror short has no edge. Not an edge of its own; the `#gold`
view's wording stays the skill's; nothing live changed. Tests: `tests/gold-drd-long.test.mjs`.

## Gold playbook study 2: the Daily-regime filter on that long (12 Nov 2026, owner: "Keep improve")
`research/edge/gold-drd-er/` (PREREGISTRATION.md pushed first; `run.mjs` imports gold-drd-long's rule, trade and statistics
unchanged). The one follow-up gold-drd-long named: skip the signal when the 20-day efficiency ratio of the 17:00 New York daily
closes (up to and including the signal day) is under 0.2. **Verdict: FAIL**: on 2006 to October 2022 the trending-Daily signals
made +0.139R a trade more than the choppy ones, Welch t 1.29 (bar t >= 2), and the difference reversed in 2020-22 (-0.10R) and
is flat in the skill's window. The other two checks passed: filtered PF 1.33 / 1.35 in both halves, worst drawdown -30.9R against
-77.4R (496 of 910 trades kept). A risk tool on this rule at most, not a better selection; not a council rule, nothing live
changed. ER >= 0.3 and the signed ER looked better but were chosen after the fact: their own pre-registration on other data or
nothing. Tests: `tests/gold-drd-er.test.mjs`.

## Gold playbook study 3: that long and its two cuts on silver (12 Nov 2026, owner: "Keep improving")
`research/edge/gold-drd-silver/` (PREREGISTRATION.md pushed first; imports gold-drd-long's days / weeks / statistics and
gold-drd-er's ER; buffer $0.004 and cost $0.03 scaled for silver). The two cuts gold-drd-er found after the fact (ER20 >= 0.3, and
ER20 >= 0.2 with the close up over 20 days) tested on a market they were not chosen on, OANDA mid H1 XAG 2006 to Nov 2026.
**Verdict: PASS on the pre-registered bar, and not robust**: T1 every signal +0.097R (n 1,146, PF 1.14), T2 ER >= 0.3 +0.176R
(n 450, PF 1.28, -49R worst drawdown against -107R), T3 signed +0.186R (n 531, PF 1.29), all PF > 1 in both halves, Holm p
0.018-0.029. But t counts overlapping trades as independent: on monthly sums t is 1.15-1.43, and without 2025 each stream is
about +0.04 to +0.10R with t near 1. Evidence the cuts are not pure curve-fit, not a proven edge; not a council rule, nothing live
changed. A next test would hold one position at a time on gold and silver together, judged on monthly sums, with its own
pre-registration. Tests: `tests/gold-drd-silver.test.mjs`.

## Gold playbook study 4: the two cuts on platinum and palladium (15 Nov 2026, the stop hook's "keep working")
`research/edge/gold-drd-pgm/` (PREREGISTRATION.md pushed first; imports gold-drd-long / -er / -silver unchanged; costs 0.30 %
of price on platinum and 0.20 % on palladium, the repository's figures; buffer 0.01 % of the signal day's low). Silver's lesson
built in: the bar is the t of calendar-month sums (plus PF > 1 in both halves, > 0 at 2x costs and without the best year).
**Verdict: FAIL, 0 of 4**: platinum T2 -0.164R (n 408, month t -1.50), T3 -0.183R (n 481, -1.88); palladium T2 +0.024R
(n 402, +0.19), T3 +0.092R (n 525, +0.81, Holm p 0.84). Reported only: palladium every signal +0.162R (n 1,120, month t +2.06),
mostly its 2016-20 rally. The cuts do not travel; do not test them on another market. Nothing live changed. Tests:
`tests/gold-drd-pgm.test.mjs`.

## Equinox (23 Nov 2026, owner: "the edges that pass make their own individual desk in the website with calendar and the trades from january till now", "dont forget DOM", "make this as new desk switch called Equinox, will be in the switch bar like Chronos, Macro and Academy, don't display on normal desk")
A page of its own, `equinox.html` at `/equinox` (vercel.json rewrite, read by `cloudflare/src/routes.mjs`; built by
`scripts/equinox-page.mjs` in build.sh, which copies three blocks from market-structure.html into out/equinox.html: the council-data
reader `ms-data`, the Mosha desk's sheet `#ms-mosha-css` and the replay card `#mo-replay`, so there is one source). Eight desks
behind a tab row (localStorage `eq-desk`, a display preference): Break fade, Big-candle fade, Round-number fade, Box fade, FVG
return, Gold breakout, USD/JPY breakout, DOM zone (views `#v-fade` … `#v-dom`). Each: Open now, the trades with filters and tiles,
the P&L calendar, the log, "Chart" (the replay dialog, Before / After) and the live chart, drawn by the Desk's own
`assets/desk-trades.js` / `mosha-sop.js` / `mosha-replay.js` / `desk-live.js` (no second mechanism; desk-trades finds its views by
its `DESKS` keys). Signed out (or without the desks permission): "Sign in on the desk first". **The Desk is unchanged**: its desk
switch stays ICT | Mosha | LIT | Engulfing | MSNR; the header switch gains "Equinox" (`.hdr-eq`, class `adm`, hidden by
`html[data-deny~="desks"]`), and the side pages (Macro desk, ChronosTrade, Academy, Edge lab, /veteran/) carry the same link with
`data-mx-desks`, shown by `assets/mx-nav.js` to the owner and a member with the desks permission (an explicit `perms.desks`, else the
reviewer default); macro-desk.html and backtest.html now load mx-nav.js for it.
- **Tracker** `council/edge-desks-2.mjs` (`DESKS2`, spread into `council/edge-desks.mjs` `DESKS`): one adapter a desk that runs the
  study's OWN exported signal code (imported, never edited) on the tracker's OANDA 5-minute candles (every higher timeframe is built
  from them the studies' way) and writes the usual records. Rules: `fade` = grid7-wide-fade cell m15 none atr 2R all; `bigfade` =
  big-candle-fade m15 k1.5 nobreak half; `roundfade` = round-number-breaks fade other 2R; `boxfade` = fade-breaks-holdout F1; `fvg`
  = grid7-fvg-wide 1h mkt large 1R ("large" = each market's 2005-14 median from the study's result.json); `goldvb` / `jpyvb` = the T1
  breakout (`vbTrade` of the hourcost / index-vol-breakout copies); `dom` = the H1 dominant-zone limit as `council/dom-demo.mjs` arms
  it (buildZones('dom') on closed H1, the job's plan / arming / 24 h life / one order a zone / 3 a market; its constants are copied
  because dom-demo.mjs carries order code, and a test compares them and checks each record against the job's own `read`, `plan` and
  `armable`; not modelled: its 20-an-account cap and stale pause). `walk()` manages a position with ONE target in the order of the
  studies' `exits()` / `manage()` (a test compares R trade by trade); the studies' "risk under the round-trip cost" skip is kept.
  Every signal is a trade, as the studies counted them (several open at once); a breakout day whose 21:00 UTC has not come is open.
  Kinds `fade-m15`, `bigfade-m15`, `roundfade-m15`, `boxfade-m5`, `fvg-h1`, `goldvb-t1`, `jpyvb-t1`, `dom-h1` (`mosha-desk.mjs`
  `clean` takes them; `merge`'s 20-minute "same trade re-read" rule never applies to them).
- **Markets**: the five fade / gap desks the studies' ten; DOM the job's eighteen. `assets/mosha-sop.js` `ALL` gained nzdusd,
  usdchf, eurjpy, gbpjpy, audjpy, cadjpy, eurgbp, euraud; the LIT and MSNR desks are pinned to their former eleven (`ELEVEN`).
- **Loop**: council.yml runs the eight on a line of their own every 3rd round, `timeout 150` (`--only fade,…,jpyvb,dom`; one read of
  a market's candles serves every desk of the run); the older line is `--only eg,msnr,lit`, 280 s unchanged. `--only` takes a comma
  list; `--from YYYY-MM-DD` starts the records there (the backfill: `--days 330 --from 2026-01-01`). `datahealth.mjs` lists the
  eight files (warn 6 h). `dom/desk.json` sits beside the demo job's `dom/trades.json` (its own file, its own `detail/`).
- **History** (council-data, pushed 23 Nov 2026, light files + `detail/<day>.json`), 1 Jan to 23 Nov 2026, before costs, mean R a
  closed trade: Break fade 15,582 records (+0.073R), Big-candle fade 4,328 (+0.180R), Round-number fade 12,567 (−0.007R), Box fade
  11,048 (+0.033R), FVG return 4,323 (+0.071R), Gold breakout 175 (+0.300R; its 16 and 18 Nov trades equal the forward record's,
  +0.756R and +3.575R), USD/JPY breakout 158 (+0.137R), DOM zone 18,696.
- **Page text** per desk: the rule, its study and verdict in words (the five fade / gap rules passed before costs and LOSE after
  costs; the breakouts passed at the broker's own quotes on in-sample years, their forward records too short; DOM passed before costs
  on mid candles, a random recent body does as well, and at the broker's bid / ask it lost, −0.111R a filled trade, n 1,706, month t
  −3.73), and that each desk is a paper record of the rule, not a trade signal. Never call a desk total an edge. Not in the decision
  journal's Take / Skip list (`MS_JOURNAL.DESKS`).
- PAPER RECORDS ONLY: no order, alert, broker or mirror code; a record without its stop on the losing side is never stored.
  Tests: `tests/edge-desks-2.test.mjs` (each adapter against its study's / the job's functions on a seeded market, stops, a cut
  test, the page and the Desk's link).

## Agent Farm (25 Nov 2026, owner: "do more interactive and funny … make it live on the site and allow to put as widget for android and iphone")
`farm.html` at `/farm` (vercel.json rewrite, copied by build.sh; manifest shortcut "Agent Farm" → `/farm`; the widget view is its button or `/farm#widget`): the auto-researcher's ten workers as 3D characters (three.js from jsdelivr, a blocky agent a desk). Signed-in members only (`/api/me`; signed out sees a line). Live: every lane file of every worker (`research/auto/worker-<w>[-<lane>].json`) through `/cdata` with `If-None-Match`, re-read every 3 minutes (a missing lane is asked again after 10 minutes); a lane is "working" when it saved within 40 minutes (lanes 8-11 of workers 3-6 are the laptop's). Speed is a made-up scale, one try = one metre (3.6 km/h per try a second), from the lane files' tries over their running time, then from the change between two readings; the distance is tries / 1000. Fun, cosmetic only: coffee, dance party, race, poke, jokes, "zzz" when a worker has not saved for an hour. `#widget` (Widget view button) is a compact list for a pinned window. **A website cannot be a native Android or iPhone widget**: installed from the browser (Add to Home Screen / Install) it is an app icon and, on Android, a long-press shortcut; a true widget needs a native app or a widget app that reads a data address. Display only: no order, no storage, no POST (`tests/farm.test.mjs`). Not checked in a real WebGL browser (the build sandbox has none): the list, the numbers and the page wiring were run in a headless browser.
**Portuguese voices, new characters, a cosy office** (26 Nov 2026, owner: "improve the farm make it more enjoyable to watch and see, they can speak portuguese so i can hear, improve the characters, the environment and design"). Still one page, display only, nothing stored (not even a preference). (1) **Voices**: the browser's own speech (`speechSynthesis`; `pickVoice`: a `pt-PT` voice, else `pt-BR`, else any `pt`), OFF until "Voices" is tapped (`VO.on`; browsers want a tap first), a volume slider, a pitch and pace per agent (`PITCH`, `PACE`). One speaker at a time through a queue of at most four with a pause between lines (`talk` / `pump` / `endTalk`); the speaker has a pulsing ring, a highlighted name tag and list row, a speech bubble with the same line, and the line under the buttons (`#nowsay`). No Portuguese voice on the device = bubbles only, said once (`#vnote`). The lines are European Portuguese, between `/* PT-LINES */` and `/* END PT-LINES */` (about 130; the page's own text stays English); **a line carries no digit of its own**: a number is a `{token}` filled by `fill()` from the files just read (tries, results, km/h, lanes, checks, totals; `ptNum` says "2,3 milhões de"), and a line whose number is missing is not spoken. (2) **Characters**: rounded heads, eyes that blink, a mouth that moves while speaking, a different hat / hair / headphones / glasses each (`dress`), typing, sipping, stretching, looking around, waving when poked, walking to the coffee corner, the wall board, the cooler and the sofa. (3) **Office**: wood floor, rug, a window whose sky follows the visitor's clock (`skyPaint`: sun or moon, stars, and the room's light with it), two lamps, plants, a bookshelf, desk monitors with a small moving chart (decoration) and the agent's real speed, and a wall board with the live totals (`boardPaint`). The camera sways slowly, drag looks around, a tap on an agent focuses it and opens its stats card (`#card`). (4) **Look**: the `--au-*` tokens and `/assets/soft.css`, dark in every system theme (`data-theme="dark"`), Inter, 12 px text and 44 px targets; reduced motion = no sway, no dance, no limb animation (voices still work). (5) **Data**: files of research version `auto-2` carry `cPasses` ("results") and `cLooks` ("checks"); only files of the newest `version` seen are counted (`verOf`); the page says "results (low bar: many are luck)" wherever it shows them. Shared geometries and materials, pixel ratio capped at 2, nothing drawn in a hidden tab. Without WebGL the list, totals, card and spoken lines still work (`html.nogl`). Checked in headless Chromium with software WebGL and stubbed files (1440 and 390 px, with and without WebGL): no page error, no sideways scroll, no request but GET. **Not checked**: a real Portuguese voice (the headless browser has none, so only the bubble path ran), a real phone's frame rate, Safari.

**What each one is doing, and the results board** (26 Nov 2026, owner: "improve the whole design of the farm and i would like to see what each one is doing and a big board showing results"). Display only, `farm.html`. Under the office: a card an agent (`#crew`, `doing(i)`, `drawRows`): working / not saving / no file yet, what it searches and where (`FAM`, `WHERE`: research version auto-2, every agent the same four kinds; worker 10 the Nasdaq only), rules a second over its lanes, and the LAST RULE IT TOOK TO A CHECK from its newest lane file's `looks` in plain words (`ruleText`, `trigText`, `sideText`) with whether it became a result; then the **Results board** (`#rb`, `results()`): four large totals, results a market, and the strongest result of each rule group over every agent's `results` (15 rows, "Show 200"): market, rule, trades, R a trade, t since 2019, t 2023 on, found by. Every value from a file goes through `esc`. The board says about one random rule in forty clears the bar by luck: a list to look through, never an edge. The office is full width (the stats card takes a column only while an agent is selected). `msFarm()` gained `board` and each agent's `doing`. **The board is inside the office too** (owner, same day: "the board is inside the farm environment"): the wall board is a large panel (10.6 x 5.3 units, canvas 1536 x 768, `boardPaint`) with the totals, the seven strongest results (market, rule, trades, R a trade, t, the agent's colour and name) and the luck caveat, repainted only when something on it changed; the page's own board under the office stays for the full list.
**25 Nov 2026, Desk fix**: with live OANDA candles the owner's Desk threw "Cannot read properties of undefined (reading 'low')" in `P.draw` (CI's `pages` smoke test failed on `/` and `/market-structure.html` from 22:03 UTC): `msInternalLeg` took `bars[ti]` of an origin index past the loaded candles. It now returns null then (display only; `tests/market-cycle.test.mjs`). The smoke test reads candles from `MD_ORIGIN` (the workers.dev host); a sandbox that cannot reach it runs on fallbacks and misses this: run it with `MD_ORIGIN=https://aureumdesk.co.uk`.

**Mosha 6R barrier moved to the Shadows + LIT account** (25 Nov 2026, owner: "swap mosha barrier to the shadows lit account"): `council/ctrader-accounts.json` `mosha6` = `10152146` (it was `*155`, which the token never held: `mirror-155.json` said "CTRADER_ACCOUNT_ID not found for this token" and nothing was copied). That account also holds the shadow and LIT books and runs the gotobi and breakout jobs; its mirror state is `mirror-10152146.json`. Rules unchanged (6R barrier reading, gold, first-hand fills within 2 h, one per side and fill time, 0.25 % risk, the late-copy and spread checks, the 2 % day stop). The `*155` mechanism (`pickAccount`) stays in the code. `mirror-155.json` on council-data is stale and can be ignored.
**No daily stop on the Mosha 6R barrier book** (25 Nov 2026, owner: "no stop for the day"): `mirrorRound` skips the `LIMITS.dayStop` check for ids starting `mosha6:`; every copy still has its own stop (rule 1). Other books keep the 2 % stop (`bfade` 15 %). Still filtered, on purpose: one copy per side and fill time (several 6R records fill in one second at near-identical levels), copies only within 2 h of the fill, the late-copy / spread / settle guards, the open-risk and margin caps.

**The Replica demo account is the Box fade book** (25 Nov 2026, owner: "replace replica with box fade and 2%risk"): `council/ctrader-accounts.json` `boxfade` = `10152148` (the former Replica account) and `replica` has no number of its own (it trades on the base account like any book without one; the old replica copies on 10152148 are still managed by its round). `council/ctrader-mirror.mjs` `boxfadeCandidates` = the Equinox rules on council-data `boxfade/desk.json` alone, ids `boxfade:<record id>`, only the desk's six markets (`EQX.not.boxfade`: not gold, silver, USD/CAD, EUR/JPY; keep it equal to `council/edge-desks-2.mjs`), stop required, fresh within 1 h and under 0.75R from the entry, risk `LIMITS.risk.boxfade` 2 % a trade, NO daily stop (owner: "no day stop"; `mirrorRound` skips the check for ids `mosha6:` and `boxfade:`; every copy keeps its own stop). The rule loses after costs on its studies: a demo record, not an edge. Test: `tests/ctrader-mirror.test.mjs` ("Box fade book").
**Every Mosha 6R record is its own copy** (25 Nov 2026, owner: "yes, every record"): `moshaCandidates` no longer keeps one record per side and fill time. The mirror's `dropTwins` still drops an EXACT duplicate (same side, second, entry, stop and target), and the freshness (2 h), late-copy, spread, margin and open-risk caps still apply, so several records at one second can still be held back by the caps.

**Copied desks are read every minute** (26 Nov 2026, owner: "We need to fix these delays and late entries"). The Box fade demo copies went out 17 to 42 minutes after the desk's fill (the Equinox trackers ran every 3rd round), about 0.3R worse than the desk, with their stop and target measured from the late fill, so desk and demo results differed (26 Nov: desk +3R on nine trades, the account down). `council.yml` now runs `council/edge-desks.mjs data --only fade,bigfade,boxfade,fvg,goldvb` (the desks the mirror copies; about 6 s, `timeout 60`, never fails the loop) every round and every quick pass, BEFORE the Trader and the mirror. The every-3rd-round line still reads all the Equinox desks. Still late by design: a copy can wait while a round's heavy members run (a few minutes), and the Mosha 6R tracker (heavy, every 3rd round) is unchanged.
**Fast copy, every 20 seconds** (same day, owner: "More speed"): `council.yml` `fastcopy()` reads the five copied desks again and, only when `council/copy-due.mjs` (read only: an OPEN record first written in the last `FRESH_S` 180 s in one of `DESKS`; unsure = no) says so, runs the mirror at once. Called twice inside each minute of the wait (`nap; fastcopy; nap; fastcopy; nap`, then the usual quick pass; `nap` = 20 s, or shorter so that it wakes 4 s after a 5-minute candle closes, the first moment a desk fill can be read) and five times between a round's heavy members. The mirror is not run when no desk has a fresh fill, so the broker is not contacted more often on quiet minutes. Keep `DESKS` equal to the desks the mirror copies (a test compares). Test: `tests/copy-due.test.mjs`.
**The forming candle gives the fill** (26 Nov 2026, owner: "More faster"): the first fast copy still came about 6 minutes after the desk's fill, because a market entry fills at the OPEN of the candle after the signal and the desks read closed candles only, so the fill was first seen when its own 5-minute candle had closed. `council/edge-desks.mjs --live` (the three fast lines of `council.yml` only) reads the 5-minute candle now forming (`liveBar`, `B.live5`; any failure = none) and `council/edge-desks-2.mjs` `withLive` appends it for the FILL in the fade, big-candle fade, round-number fade, box fade and FVG adapters. Signals still come from closed candles only (`frames(M5)`; the FVG study's signal code is run once more with the forming candle and only a fill ON that candle is taken); on the forming candle a stop or target already traded is booked, never a time exit (`walk`: `!b.live`). A test compares every record read on a forming candle with the record read once it has closed (same id, side, entry, stop, target). `nap` wakes 2 s after a 5-minute close (4 before). So a desk fill is read about 2-10 s after its candle opens. The every-3rd-round line reads closed candles as before.
**No daily stop on the desk-copy books** (26 Nov 2026, owner: "dont worry the daily stops OFF"): `mirrorRound` skips the daily loss stop for ids `mosha6:`, `boxfade:`, `eqx:` and `bfade:` (the Equinox account had stopped copying at 3.1 % down). Every copy keeps its own stop (rule 1); the council, shadow and ICT books keep the 2 % stop. `LIMITS.dayStopBfade` is no longer read. Demo accounts only: the mirror still refuses any account whose `isLive` is true.

**Gold DOM 4R, a second demo record** (26 Nov 2026, owner: "yes do gold dom 4r on demo"): `node council/dom-demo.mjs data --variant gold4r` (`VARIANTS.gold4r`; council.yml runs it right after the base job, each round and quick pass, `timeout 45`). The base job's zone, order, stop and guards on GOLD ONLY with a 4R target; its own label `dom4` (comment `dom4 <id>`), file council-data `dom4/trades.json` and config key `config.dom4 = { on, account, risk }`; account = `config.dom4.account`, else the gotobi job's (`accountFor`: the Shadows + LIT demo account), 0.25 % of the balance a trade. The base job and it only ever touch their own label. Why: `research/edge/dom-gold-hourcost` made +0.072R a trade at measured costs in 2024-now and -0.015R in 2021-23 (FAIL): a forward demo record to see which half repeats, never an edge. The job arms on H1 closes with a 24 h order, the study filled on M5 touches with a 12-candle life: the record is not the study's exact rule. Test: `tests/dom-demo.test.mjs`.

## Aureum Charts Pro: a charts-only app of its own (1 Dec 2026, owner: "Do a separate app that is only charts like tradingview but better")
`charts-pro.html` at `/pro` (vercel.json rewrite; manifest `pro.webmanifest`, so it installs as its own app; the Desk's account menu links it, `#ms-me-pro`).
Unlike `/charts` (a copy of the whole Desk page), this is a lean page of its own: `assets/cp-core.js` (pure, `window.CPC` / `module.exports`: every
market of the candle service = `api/_oanda.js` LIST with labels and names, the timeframes of `api/bars.js`, `parseTf` / `matchMarkets` for quick
typing, `clean` / `merge` / `fold` (a tick into its slot; a day candle is never opened from a tick), Heikin-Ashi, the indicator maths (SMA, EMA, WMA,
Bollinger, Donchian, VWAP, SuperTrend, RSI, MACD, Stochastic, ATR: `IND`), `dayRange`, `sessionOf`, `normState` = the saved layout checked field by
field), `assets/charts-pro.js` (the page) and `assets/charts-pro.css`. Signed-in members only (`/api/me`, else "Sign in on the desk first").
- **What it does**: 1 to 4 charts (Alt+1..4), each its own market and timeframe (5 s to a month), candles from `/md/bars` (1,200, older ones load on
  a scroll to the left, 12,000 at most), live ticks from one `/md/stream` a shown market (closed while the tab is hidden, replaced after 15 s of
  silence on a weekday) with a light poll as the safety net; candles / hollow / Heikin-Ashi / line / area (the candle series always stays, see-through
  under a line or area, so the drawing layer keeps its series); volume; up to 8 indicators, two of them in their own band under the price
  (price-scale margins; lightweight-charts 4.1 has no panes); session shading on a canvas BEHIND the chart (the chart background is transparent);
  previous day high / low and the day's open; a legend per chart; the candle countdown; Sync (crosshair on every chart, the time window on charts of
  the same timeframe; the chart under the pointer leads); bar replay (pick a candle; → ← Space Esc; nothing after the replay candle is drawn or
  handed to the drawing magnet); a picture of the chart with its drawings; the watchlist (last price and change against the previous day's close,
  from `/md/bars` 1d, every minute); the status bar: ranges, "Today's range = n % of a normal day" (the 14 complete days before; a description, not a
  forecast), clock and session, Log, Auto. Typing a letter opens the market search, a digit the timeframe box.
- **Drawing tools are the Desk's** (`assets/ms-draw.js` through `window.msCharts.add`, with `assets/backtest-engine.js` and `assets/ms-dialog.js`): the
  page provides `#ms-dr-bar`, `#ms-dr-note`, `#ms-toasts`, each chart host has class `ms-chart`, and `scripts/charts-pro-page.mjs` (build.sh) copies the
  Desk's `<style id="ms-dr-css">` into the built page (placeholder `<!-- @charts-pro:draw-css -->`), then sets the manifest after pwa.mjs
  (`--manifest`). Drawings are the drawing layer's own `ms-dr-<market>`, so a line drawn on the Desk shows here and the other way round.
- **Rules**: display only (no order, no POST; it reads `/api/me`, `/md/bars`, `/md/stream`); one browser key of its own, `cp-state` (a display
  preference); every colour token handed to a canvas goes through `auSolid`; a positioned child inside the scrolling toolbar needs a positioned
  parent (the visually-hidden labels widened a phone page to 600 px); a chart's cell has an explicit grid track (`minmax(0, 1fr)`), else the chart
  never shrinks with its cell. `window.cpState()` is the read-only view. In `scripts/audit/smoke.cjs` `PAGES`.
- **Speed** (owner, same day: "The app need to be top top super fast and smooth"): the page head asks `/api/me` and the first candles of every
  shown chart before any script loads (`window.CP_EARLY`, used once by `first()`); a chart opens on 500 candles (older ones on scroll); a market or
  timeframe seen this visit is drawn at once from memory (`CACHE`, 24 entries) and then refreshed; a watchlist row is read ahead while the pointer
  rests on it; ticks are folded at once and painted ONCE A FRAME (`paint`); indicator lines are made once per setting (`indSig`), a tick moves only
  their last point (removing and re-adding series each tick stuttered); the legend is written only when its text changes. Measured locally on live
  candles: first candles 0.3-0.85 s, a market switch 70-200 ms, four charts with five indicators while panning and zooming: every frame 16.7 ms.
- **Phone app** (owner, same day: "More more better ios and Android web app"): up to 700 px the page is an app. Top bar = the market, its
  timeframe and the live price with the day's change (`#cp-px`); a one-tap timeframe strip (`#cp-tfs`: 1m 5m 15m 30m 1h 4h D W, "⋯" = every
  timeframe); a bottom tab bar (`#cp-tabs`: Markets, Indicators, Draw, Replay, More), each tab pressing the toolbar's own control; every menu, the
  indicator list and the watchlist are bottom sheets over `#cp-shade` (pulled down by their top edge or closed by a tap on the shade, which never
  reaches what is under it); More (`openMore`) holds ranges, one / two charts, chart type, log, sync, "Share a picture" (`navigator.share` with
  the PNG, else a download), "Keep the screen on" (Wake Lock, memory only), Install (Android's own prompt from `beforeinstallprompt`; on an
  iPhone the Share → Add to Home Screen steps; nothing once installed) and tips for touch. Safe areas (`env(safe-area-inset-*)`) on every edge,
  16 px inputs on touch (no zoom on an iPhone), no tap flash, callout or text selection, 44 px targets. A phone on its side keeps the desktop
  toolbar as one thin scrolling row and drops the status bar. All in the "Phone app" block at the end of `assets/charts-pro.css` and the block
  `// ---- the phone app` of `assets/charts-pro.js` (display only: no request, no storage). **`.cp-pop[hidden]` must stay `display: none
  !important`** (a closed `.menu` sheet covered the tab bar). Checked with touch emulation at 320, 390 and 412 px and 750 x 342 on its side:
  no sideways scroll, no control under 44 px, no text under 12 px. Not checked: a real iPhone or Android phone, Safari, the installed app.
- **Real panes, and the Windows app** (owner, same day: "Everything on the charts pro and I want it for windows aswell"). Charts Pro alone
  runs the chart library's version 5 (`assets/lightweight-charts-5.3.0.js`, vendored from the npm package; every other page stays on 4.1.3):
  series are made with `chart.addSeries(LW.CandlestickSeries | LineSeries | HistogramSeries | AreaSeries, opts, paneIndex)`. Each oscillator
  (four at most) has a pane of its own under the price with its own scale; the line between panes drags to resize (`layout.panes`), the price
  pane keeps at least 61 % (`setStretchFactor`), its legend row sits inside the pane (`.cp-ol`, placed from `chart.panes()` heights).
  `paneH(c)` = the price pane's height: the session canvas and the drawing layer are clipped to it (`assets/ms-draw.js` `size()` reads the
  optional `cx.paneH`; the Desk passes none and is unchanged). The price axis shows 2 decimals from 1,000 and 1 from 10,000 (`pxFmt`); the
  previous day's high / low and the day's open are named on the chart. The library's logo is off and it is credited in Help with its link
  (its licence asks for that). **Windows**: `pro.webmanifest` `display_override: window-controls-overlay` (installed from Edge or Chrome the
  toolbar is the window's title bar: `app-region: drag`, buttons `no-drag`, clear of the window buttons by `env(titlebar-area-*)`),
  `shortcuts` (Gold, Nasdaq, EUR/USD, USD/JPY as taskbar jump-list entries, `/pro?s=<market>`), `launch_handler`; a toolbar "Install app"
  button (`#cp-b-install`, shown only when the browser offers the install). "New window" (`#cp-b-pop`) opens the chart in use at
  `/pro?s=<market>&tf=<timeframe>` for a second screen: such a window (`POP`) shows one chart and NEVER writes `cp-state`. A light / dark
  button (`#cp-b-theme`, `S.theme` in `cp-state`, checked by `normState`). Not a native .exe: an installed web app; not checked on a real
  Windows machine (the title-bar mode cannot be emulated in the headless browser).
- **Drawing tools made easy** (owner, same day: "Make the drawing tools easy to use"). In `assets/ms-draw.js`, so the Desk's Charts get it too
  (display only): while a tool is on, a bar on the chart (`#ms-dhint`, `STEPS`, `hint()`; styles `.ms-dhint` in the Desk's `#ms-dr-css`) names the
  tool and the next step ("Click where the line starts, or press and drag to the end" → "Click where it ends"; "Tap" on touch; at the foot of the
  chart on a phone), with **Keep on** (`STAY`: the tool stays after each drawing; a double-click on a tool does the same, `setTool(t, stay)`)
  and **Cancel** (a phone has no Esc). A line, box, arrow, Fibonacci, channel or measured move shows its price change, % and bars WHILE it is
  drawn. The magnet is weak by default (no stored choice = 1), a line is grabbed from 8 px and a handle from 9 px with a mouse.
  `MSDraw.tool(t, stay)`, `MSDraw.state()`, `MSDraw.undo()`. Charts Pro: the phone's Draw tab opens a sheet of NAMED tools (`openDraw`, it was
  a row of bare icons) with magnet, list, hide and undo; with a mouse a tool's name and key show at once beside the rail (`tips()`, `.cp-tip`).
- **More room, and the member's own colours** (owner, same day: "more screen dedicated to the charts … let people change color candles body
  wick fill, background color of some indicators"). `S.col` (checked by `cp-core.js` `cleanCol`: `up` / `dn` body, `bUp` / `bDn` border,
  `wUp` / `wDn` wick, `bg`, `grid`; #rrggbb only) is laid over the theme in `look()`; `relook()` applies it to every chart. A chart with its
  own background sets `--cp-bg` and `data-chart="light|dark"` on its cell (by `C.lum`), so the legend and on-chart buttons take an ink that
  reads on it whatever the page theme. Panel `openLook` (toolbar "Colours", the chart-type menu, the phone's More): five ready-made looks
  (`C.PRESETS`), a colour well each, grid lines, "Back to the theme's colours". **Indicators**: each line has a colour well (`x.c`, one per
  output, null = the default) and bands / zones a background (`x.fill { c, a }`, only where `IND[t].fill` is set: Bollinger and Donchian
  between their two lines, RSI and Stochastic between their two levels), painted by `fillsPaint` on the canvas BEHIND the chart (the
  session canvas; repainted on pointer moves and wheel while a fill is on, since the library has no price-scale event). **Room**: with a
  mouse the bars are thinner (toolbar 35 px, status bar 27 px), the right-hand buttons are icons with names in `title` / `aria-label`, the
  watchlist 236 px; **chart only** (`#cp-b-focus`, Shift + F; `body[data-focus]`) hides toolbar, rail, watchlist and status bar, with a
  small button and Esc to bring them back (memory only). At 1440 x 900 the chart area is 838 px tall (900 in chart-only). Everything stays
  in the one key `cp-state`.
- **More studies, hide and width** (owner, same day: "Keep improving the charts"): `IND` gained Hull average, Keltner channel (fill),
  Ichimoku (spans drawn at the current candle, cloud fill between Span A and B), ADX with +DI / −DI, CCI, Williams %R, MFI (zone fills)
  and OBV: 19 in all, each checked for finite values and no look-ahead by a test. An indicator can be hidden without removing it
  (`x.off`, the eye button; a hidden one keeps its default colours' place) and has a line width (`x.w` 2 / 3). The Add list is grouped
  ("On the price" / "In a pane of their own") with a search box; no match points to "Message the desk" on the Profile.
- **Speed and tools** (owner, same day: "improve performance utilities"). A tick recomputes each indicator on its newest candles only
  (`C.tailOf`: 1,500 or 40 x its longest length; a running total such as OBV or VWAP uses them all) and patches the last value of the
  arrays kept from the last whole compute (`c.indCache`); a test checks the tail value equals the full one for every study. Heikin-Ashi
  ticks read the last 400 candles. Status bar `#cp-st-feed`: Live (and how old the last price is) / "Reading every n s" / Market closed /
  Replay, with the candles loaded in its tooltip. The toolbar's Picture became **Tools** (`openTools`): a picture, the candles as a CSV
  file (`C.csv`, UTC times), go to a date (`goDate`, the styled `msAsk`), and **setups** (`S.sets`, `C.cleanSets`: a name with the
  indicators, colours and chart type; eight at most, on this device, in `cp-state`).
- Checked in a browser on live candles (1440 px dark and light, a 390 px phone): four charts with four streams, typing a market and a timeframe,
  indicators, a drawn trend line stored, replay stepping, no page error, no text under 12 px, no sideways scroll. Not checked: a real phone, Safari.
- Tests: `tests/charts-pro.test.mjs` (8: the market and timeframe lists against the service's, quick type, hand-worked indicator values, no
  look-ahead, candles, the saved layout, the page's wiring).
