# The Desk page: Home, Council panes, accounts, users, phone view

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Public / admin split (6 Nov 2026, owner request)

`market-structure.html` has two modes: **public** (default) shows only trades (market, side, entry, stop, target, result)
and the chart markups; **admin** (signed in through `/api/login`, see "Server-side sign-in" below) shows everything (Setup, Scanner, system cards, shadow trades, scorecards,
reviews, notes). Anything that describes a rule, a system name, a note or a reason must sit inside an element with class
`adm`, or be guarded by `PUB` in the JS templates; `pubonly` is the public-only counterpart. Keep it that way in redesigns.
To change the owner password: compute `sha256` of the new one (e.g. `printf %s 'new' | sha256sum`) and replace `OWNER_HASH` in
`api/_accounts.js` (the only copy; the page holds no hash).

### Accounts and sign-in (6 Nov 2026)

The page opens on a centred sign-in card (`#ms-gate`, shown while `html[data-gate]`) unless the visitor is signed in or
chose **Continue as guest** (localStorage `ms-guest`, public view). Sign-in is password only (6 Nov): the password picks the account
(checked on the server by `/api/login` since 9 Nov), so every password must be unique.
Built-in members live in `api/_accounts.js` `BUILT_IN` (server only: `{ <key>: { name, hash: sha256(password), role, ict?, ct?, mcp? } }`);
a reviewer session gets the admin view
read-only (`html[data-role="reviewer"] .own` hides the owner's journal, log-trade button, CSV loader and Telegram
settings) and can write loss reviews, which carry `by: <name>`. The footer is hidden; log in / log out live in the account menu (`#ms-me`), which clicks the hidden `#ms-admin-link` (log out = `msSignOut()`). Add members on the Users page (or a `BUILT_IN` entry with the SHA-256 of their password).
Viewers (`role: 'viewer'`, currently **Luxus** (who also teaches on the Mosha desk, his main page since 10 Nov: see "Mosha desk") and **Carlos**; Orlando became a reviewer on 8 Nov, see "Accounts, desks";
`VIEWER` in the main script) are read-only with a reduced site (the role defaults; per-member permissions since 8 Nov): Home
(Today strip, open positions, setup now), Setup, and the Council overview (active trades + P&L calendar); no charts,
scanner, journal, other council panes, loss-review panel, alerts, settings, or photo/name changes.
Guests (owner, 6 Nov) see only `#v-guest`: an H4 gold chart (`renderGuest()`) with one system trade (the open/pending
gold system trade, else the latest closed) drawn as an entry line, a stop zone and a target zone, no labels; all other
views, the nav, the header badge, alerts and settings are hidden for `html[data-role="public"]`. Guests also see the results of
our main system only (`sysClosed()`: live system trades, the system's replay and NQ forward paper; never shadow): the
Today / week / month strip (`#g-today`, `renderToday()` with system-only numbers and live floating) and a P&L calendar
(`#g-cal`, `renderGuestCal()`).

Header (6 Nov): Settings and Alerts are icon buttons; the account area `#ms-me` (oval photo, time-of-day greeting,
name) opens a menu to change photo (resized, stored per user in localStorage `ms-photo-<user>`), display name
(`ms-name-<user>`) and log in/out. Default portrait: a gold monogram for named users, a silhouette for guests. The sign-in page is
branded "Aureum Desk" (renamed from Meridian X on 16 Nov 2026) with a gold chart background (no system names on it).

## Loss review (6 Nov 2026, owner request)

Admin-only card `#ms-loss` on `market-structure.html`: every losing trade (live and shadow, 7 or 30 days) stacked by the
strategy that took it; a row opens the trade chart, where `#ms-tv-rv` adds drawing (pen, line, text; points stored as
[UTC time, price]), reason tags, a "why it failed" note and a rule idea. Reviews are kept in localStorage `msLossRev` and,
when the owner pastes a GitHub fine-grained token (localStorage `msGhTok`, Contents read/write on this repo), written to
`council-data/reviews/losses.json`. The trader reads that file: tags hunt / noise / late / news count in its lesson
rules; other tags repeating 3+ times on a setup become `snapshot.ownerReviews.candidates`, which the twice-daily council
check tests before any rule change and answers in each review's `council: {at, verdict, note}`.
Analyst post-mortems (7 Nov): each Trader round writes a post-mortem of every closed losing live trade (`analystReviews` in
`council/analyst.mjs`) to `council-data/reviews/analyst.json` (`by: 'analyst'`, tags hunt / noise / late / news only on clear
evidence; news = the `council/events.mjs` calendar + the review's recorded ForexFactory news, tagged only for a tier-1 / central-bank
or recorded high-impact release within 2 h before the stop); `ownTags` in the trader uses the owner's review first and these only where none exists. They live in their own file,
not in `losses.json`, because the page PUTs the whole `losses.json` and a bot commit of it could overwrite a fresh owner review.
The loss review rows and trade dialog show them ("analyst: …"); `analysis/latest.md` gets "Loss post-mortems" and a daily
"What changed" block (rolling 20 vs whole record per setup, Welch t; never an edge without n and t).
The trade dialog has a timeframe row (`#ms-tv-tf`: Auto, M1–D1) and "More history" (+300 candles back each tap, up to
~3,800); candles come from the trade's own dates (`rangeBars`: Binance pages, Bitstamp for forex, latest candles as a
fallback). A timeframe switch keeps the review being written (`openTrade(id, keep)` skips `rvOpen`).

## Home and navigation (6 Nov 2026, renovation 2)

Home is a dashboard: quick-jump row (`.h-quick`), a "Today" strip (`#h-today`, `renderToday()`: floating now from
`window.FLOAT` set in `renderActive()`, closed R today / this week / this month from `COUNCIL.trades`, live + shadow with
the live part shown), then two columns: Setup now (admin) + Open positions (`#h-act-list`, biggest market+side groups,
rows open the trade chart) on the left, compact tiles (`.tile-s`) on the right. The bottom tab bar (`.btab`, now with
Scanner for admin) becomes a fixed left sidebar at ≥1180 px, where the header's top tabs are hidden.

**The graphite look (17 Nov 2026, docs/design/aureum-theme.md; owner rejected the 16 Nov black-and-gold).** The Desk's tokens live in ONE
place: the first `<style>` block of `market-structure.html` defines `--au-*` (bg, surface, surface-2, well, line, ink-1/2/3, accent,
primary / on-primary, gain / loss / warn / info, shadow, mark, font, sizes, spacing, radii) for dark (`:root`), light and midnight
(pro uses dark), and points every older name at them (`--bg`, `--panel`, `--ink*`, `--line*`, `--accent*`, `--buy*`, `--sell*`,
`--gold*` = the accent, `--au-gold*` = primary / accent, `--sans` / `--mono` = Figtree). The later redefinitions (4 Nov, Design pass
100, the midnight navy block, pro's oklch tokens, scoped light overrides on Home and the guest page) were removed: never redefine a
token further down. The frame (mark `.ms-coin` = silver rounded square with "A", wordmark `.wm` AUREUM / DESK in the header below
1180 px and for guests, in the sidebar and on the sign-in card; flat header with quiet icon buttons; the Desk | Macro | ChronosTrade
switch without its ring; nav active = surface-2 + a 2 px accent bar; 12 px cards; one neutral primary button; Home without the wash,
quiet jump links, open positions before the setup and the market cards after the grid at 641 px and up) is `<style id="ms-shell-css">`,
the LAST style block, so it wins over the older passes; it never mentions the simple phone view. The UI font stays Figtree (Inter is
not loaded on the Desk). `tests/qa-sweep.test.mjs` `tok()` follows `var()` into the first `:root` block, so the contrast checks
measure the real colours. Not done: a desktop "what waits on you" line (the phone has `#ps-need`).
**Design pass (17 Nov 2026, owner: "More improvements on the design"; found on screenshots of every page, dark / light, 1440 / 390 px).**
Display only. In `#ms-shell-css`: Home's three section tiles showed empty squares (an older rule painted the masked icon in
`--au-surface-2` on its own `--au-surface-2` square; the glyph is `--au-ink-2` again); the Market pulse cards are flat (the colour
stays in the trend bars); on phones up to 430 px the header's account button was cut off (17 px at 390, 7 px at 360): tighter
gaps, nothing hidden. The default portrait is a neutral silver bust with a sans "A" (it was sepia with a serif italic), and the
Profile card's copy gets its own gradient ids (it drew an empty circle). Setup's trade-card labels are sentence case. Every page's
favicon is the silver mark (`/assets/aureum-mark.svg`; offline.html inline), not the gold coin. ChronosTrade's Hide sits beside
the session title on a phone.
**Simpler Home (17 Nov 2026, owner: "Simpler home page, and improve the design").** From 641 px Home answers first (spec section 4):
`#hs-home` = the date line (mirrored from `#h-date` / `#h-clock`), ONE sentence as the page's title (`#hs-a`: today's forward paper
result of the main systems, "before costs", from `window.MS_TODAY` through `MS_PS.answer`; never a replay figure), two columns
**Open now** (ours first, the shadow trades in their own list "Shadow, followed on paper" with their own count and floating figure,
never one figure; `MS_PS.openRows` / `rowHTML`) and **Waiting on you** (`.hs-need adm`, hidden for viewers; `MS_PS.needs`, the
phone's `#ps-need` source), the places (Charts, Council, Desks, Macro desk, ChronosTrade; the Charts / Macro / desks gates kept),
then ONE closed disclosure "More on the desk" (`#hs-more-t`, toggles `#v-home.hs-open`; not remembered). Everything Home held before
(setup headline, jump links, Today strip, markets, open positions, setup now, sessions, possible trades, sections, market pulse,
the phone blocks) is unchanged inside `#hs-more-b`; up to 640 px that wrapper is `display: contents` and `.hs-only` is not drawn,
so both phone views are the page as they were (390 px: same blocks, numbers and height). CSS `<style id="ms-hs-css">` right before
`#ms-shell-css` (tokens only, never `data-phone` / `.ps-`); script `#ms-hs-js` after `#ms-ps-js` (fetches nothing, `window.MS_HS`).
The shell's desktop order rules now read `#v-home .hs-more-b > …`. First screen as the owner at 1440 px: 13 blocks / 64 numbers
before, 4 / 15 after (1024 px: 11 / 52 → 4 / 15); load CLS about 0.01-0.03. Test: `tests/home-simple.test.mjs`.

## Last seen on the Users page (20 Nov 2026, owner: "when last time users been online")
`api/_seen.js`: `touch(env, key, now)` writes `{ <account key>: ISO time }` to the private store file `presence/seen.json`
(overwritten in place, read with `cache=0`; at most one write an account per 5 minutes per instance; every failure swallowed, so
sign-in and pages never wait on it). Called by `/api/me` (each page load of a signed-in member) and `/api/login` after the account
is checked. Only the owner's `GET /api/users` returns `seen` (null = unreadable). Stores the account key and a time only: no IP,
device or page. Page: `window.msSeenText` under each name (`.u-nm` / `.u-seen`): "Online now" (under 5 min), "Last seen 3 h ago
(20 Nov, 07:22)", or "Not seen since 20 Nov 2026" (nothing recorded before this feature). Test: `tests/last-seen.test.mjs`.

## Users page (6 Nov 2026)

Owner-only view `#users` (sidebar "Users"): lists the built-in accounts (server side, `api/_accounts.js`; their public records
come from `/api/users`) and the ones added or changed on the page, which live in the private Blob list (see Vercel below; since
9 Nov saved with the owner's session, hashes never in the browser). The stored list overrides built-ins (`msMergeUsers`);
`disabled: true` removes one. A signed-in account is re-checked by `/api/me` after load and signed out if removed or if the
password changed. Passwords must stay unique per account (the server refuses a duplicate).

## Main systems first (7 Nov 2026, owner: "our main edge looks horrible")
The council calendar (`renderCalendar`) defaults to the main systems (`SYS_K` live trades + their replays + NQ paper); the
admin switch `.cal-src` ("Main systems" / "+ Shadow", localStorage `msCalSrc`) adds the shadow book and its back-filled
replay (research/shadow-replay.json, about −1,200R Jun–Oct, setups the live rules block). The Home Today strip
(`renderToday`) headlines `sysClosed()` and floating live R; shadow and retired-engine trades sit on the second line.

## Simple phone view (11 Nov 2026, owner: "On the mobile there's too much, we need a simpler version for the phone")
`market-structure.html` only; the other pages are untouched. On a screen up to 640 px the Desk opens in its **simple view**
(`html[data-phone="simple"]`, set by a small head script before the first paint); "Phone view: Simple | Full" at the end of every
view (`#ps-sw`, `window.msPhoneView`) switches to the dense phone layout as it was and remembers it on that device (localStorage
`ms-phone` = `full`; nothing stored for simple). Measured before → after at 390 x 844 as the owner: Home 2.6 → 1.7 screens and
39 → 21 numbers on the first screen, the ICT desk 9.5 → 3.4 screens, the Mosha desk 5.5 → 1.8 (Luxus's landing 5.9 → 2.0),
Profile 4.3 → 1.0. Rules to keep:
- **Nothing is removed, nothing moves on a wider screen.** `<style id="ms-ps-css">` has ONE rule outside its
  `@media (max-width: 640px)` block (`.ps-only { display: none; }`: every part the view adds carries `.ps-only`); every rule inside
  styles a `.ps-…` part or is scoped to `html[data-phone="simple"]`. A test parses the block. Checked with a box-by-box comparison
  of every visible element at 1440, 1024 and 700 px and in the Full view at 390 px against the build before (0 differences).
- **Home**: one answer (`#ps-a`: "Nothing closed today" / "Today: +0.40R on 1 closed trade", then the week; the forward paper
  record of the main systems before costs, the same sums as the Today strip, handed over as `window.MS_TODAY` + `ms:today`), what
  is open (`#ps-o-list`, at most three rows; **our own trades and shadow trades are never one row or one figure**, ours first;
  a row opens the trade by its `#trade/<id>` link), what waits (`#ps-need`: `MS_WEEK.decisions` on the loaded coach / health /
  config for the owner, the data feeds alone for a reviewer, plus the Review tab's unreviewed-loss count; robustness changes are
  only in the week pane, which the row opens), and four places (`#ps-go`). Everything else on Home is a `[data-ps]` section
  folded to a one-line row (`button.ps-fold[data-ps-for]`, static markup so nothing folds after the first paint; layout shift 0).
  The quick-jump chips are not drawn in this view (their places are Council tabs).
- **Council overview**: the same answer block (`#ps-c-ans`: our open trades and their float, the shadow book in its own
  sentence) and the first three positions; "Show all n with their details" (`#ps-act-more`) gives the full list.
- **ICT, Mosha, Profile**: `desks()` in `<script id="ms-ps-js">` folds every card but the ones a person comes for (ICT: Open
  now and Signals; Mosha: the teach form, the lessons, the "Your turn" card, and the record for a non-teacher; Profile: the
  identity card) to a row with the card's own heading. The rows are put in only while the simple view is on and taken out with
  it; a row follows its card when the desk moves it (the teacher's order) or renames it (French), and a card the account's own
  gate hides gets no row.
- **Gates**: a fold row carries the same `adm` / `own` class as its section (a test compares them); `#ps-need` is `adm` and
  hidden for viewers; the council shortcuts follow `.h-quick`'s rule; guests see no part of it (their page is unchanged, the
  switch is not shown). The script fetches nothing. Verified per role: no text is visible in the simple view (all folds opened)
  that the role could not see before, apart from the view's own labels and summaries of figures the role already saw.
- The bottom bar already kept four places plus More (shell 2, 7 Nov); unchanged.
- Tests: `tests/qa-sweep.test.mjs` ("simple phone view": the head script on fake media, the CSS scope, the gates, `MS_PS`
  pure pieces); the smoke test's phone owner run fails when the Desk does not open simple or Home's first screen holds more
  than 9 blocks / 3 open rows.
- Not done in this first pass: Charts, the Council's other panes, Setup, Scanner (second pass, below); the guest page and
  Journal (still as they were). The other pages got their own simple views the same day (their sections).

**Second pass (11 Nov 2026, owner: "Need more")**: the rest of the Desk, same key, switch, style block and fold helpers
(never a second mechanism). Order worked in, by how likely a phone opens it: Charts, Council → Trades, This week, Review,
Systems, Research, Macro, then Setup, Scanner, the Gold playbook, LIT and Crypto desks. Measured at 390 x 844 as the owner,
screens before → after: Trades 2.1 → 1.3, This week 6.9 → 1.9, Review 3.1 → 2.6, Systems 5.5 → 1.5, Research 37.9 → 1.4,
Macro 7.6 → 2.7, Setup 5.7 → 2.9, Scanner 3.2 → 1.4, Gold playbook 2.7 → 1.6, LIT 16.4 → 1.2, Crypto 5.0 → 2.9; on Charts
the chart started at 314 px and ended 110 px under the tab bar, now 255 px and above it.
- **Charts**: row 1 the markets and **More** (`#ps-ch-more`, `.ps-cmore`), row 2 the timeframes, then the chart, sized to end
  above the tab bar. Behind More (`#v-charts[data-ps-more]`): the markup switch, indicators, Context and its strip. Hidden is
  not switched off: the markup in use is named on the button ("ICT · More"), and the script never touches `setMode`,
  drawings or the watchlist. Every Charts rule is `html[data-phone="simple"]:not([data-role="public"]) #v-charts …`: a guest's
  chart page (the lock, Clean only) is untouched, and `html[data-role="public"] .ps-cmore` is never drawn (a test reads both).
- **An answer block per pane** (`.ps-ans`, static markup, filled from sums the pane already worked out; pure functions on
  `MS_PS`): Trades `#ps-t-ans` = `tradesAnswer(window.MS_TRADES)`: "Forward record: −2.05R on 5 closed trades · 1 won", and the
  backtest replay in its own sentence ("not traded and kept apart"); **forward and replay are never one figure**. The pane
  hands `MS_TRADES` over (`ms:trades`; tab, open, `fwdSplit`'s fwd / rp; never for a guest). This week `#ps-w-ans` =
  `weekAnswer(MS_WEEK_NOW, MS_WEEK_DEC)` (`ms:week`, from `renderHead` / `renderDec`): Meridian live after costs, the ICT desk
  in its own sentence ("a separate edge"), then how many decisions wait; the decisions card comes right under it
  (`order`, `.wk-col { display: contents }`), the tiles fold to "The week in numbers". Review `#ps-r-ans` =
  `reviewAnswer(n)` from the Review tab's own badge (losses of the last 24 h not reviewed, live and shadow together, said so)
  with "Show only the ones to review" (presses the pane's own To review filter).
- **Cards fold to a row with two lines** (`.ps-fold.ps-two`, `rowText`): the heading up to its first " · ", and one line: the
  rest of the heading, or the first sentence of the card's own summary once drawn (`.sb-sum`, `.dc-sum`, `.ex-sum`, `.bk-sum`,
  `.md-verdict`; never a line the account's gate hides). `DESKS` now also lists `ms-cp-systems` (keeps `#ms-sys-book`,
  **"Which systems trade live": open and first**, `order: -1`), `ms-cp-review` (keeps the loss review), `ms-cp-research`
  (every card a row), `ms-cp-macro` (keeps Next day; the veteran's discussion inside it is the static row `vet`),
  `ms-cp-week` (keeps the decisions), `v-setup` (folds the playbook check; price and levels are the static row `kv`),
  `v-gold` and `v-lit` (keep the first card), `v-crypto` (keeps the chart and the setups). A made row copies its card's
  `adm` / `own` class.
- **Lists**: Trades shows the latest five rows, Setup the first three possible trades, Scanner the first four markets (the
  page sorts ready ones first); "Show all n …" (`.ps-more`, `lists()`, `[data-ps-all]` on the card). One fold row may fold
  several parts (`[data-ps="tnum"]`: the Trades note, tiles and curve).
- **No fold after the paint** (the first pass's flaw): (1) the observer that folds a card drawn late runs `desks()` at once
  (before the next paint) instead of 120 ms later, falling back to the timer if it is ever called more than 12 times in half a
  second; (2) a desk a member lands on (ICT, Mosha) was painted with every card open until the script at the end of this
  long page ran: `html[data-phone="simple"]:not([data-ps-ready])` holds the same cards back from the first paint and the
  script sets `data-ps-ready` as its first statement (so a failure below shows the cards, never hides them). Open cards while
  the ICT desk loads: 10 then 3 before, 2 then 3 now; Luxus's landing 5 then 1 → 1. A desk that draws its cards again (LIT)
  keeps the rows a person opened (`OPENED`).
- Verified: every drawn element's box and all visible text, build before against build after, 0 differences at 1440, 1024 and
  700 px (owner), in the Full view at 390 px (owner, Fred, Orlando, Luxus, Carlos) and for a guest at 390 and 1440 px; per
  role, the text visible in the simple view with every fold opened is the text of before plus the view's own labels and
  sentences (figures the role already saw); AA, 12 px, 44 px and no cut-off at 360 / 390 / 430 in the three themes.
- Tests: `tests/qa-sweep.test.mjs` ("simple phone view 2": six tests); the smoke test's phone owner run opens `#charts` and
  `#setup` too and fails when a view does not lead as described (chart under the tab bar, Trades tiles unfolded or more than
  five rows, a Systems card other than "Which systems trade live" open, an open Research card, This week without its
  sentence, more than four Scanner markets).
- Left: Journal (1.6 screens, its two cards are what it is for), Users and NQ SDV (one screen), the guest page; the Council's
  status line and tab bar above every pane (about 230 px); the loss review's intro paragraph and three filter rows; a
  landing on a hash still paints Home for a frame before the router shows the view (seen while measuring, not the fold).

## This week report (8 Nov 2026)
Council pane `#council/week` (`#ms-cp-week`, admin; tab `#ms-cn-week`, home quick link; `#council/week/YYYY-MM-DD` opens that week). Self-contained
`<style id="ms-wk-css">` + `<script id="ms-wk-js">`; pure functions on `window.MS_WEEK`. UI only, reads council-data and changes nothing:
weeks are Monday-Sunday UTC with previous / next buttons (back to the first closed trade; Meridian's record starts 1 Nov, older weeks show the
ICT desk replay). Tiles: Meridian live net, ICT A-setups net, shadow book net, rule changes. P&L by system after costs (diverging bars, Live /
Shadow / Research tabs; live = council/alerts.mjs `alertable`, costs = `merNet` / `ictNet` of council/digest.mjs, research.json has no cost and
shows gross; ICT replay copies of forward signals are dropped), best / worst three trades with the post-mortem note, config.json history this
week by you / Coach / fixes (Coach entries joined to the coach.json ledger for before-stats and the 30-day check), and "now" cards: decisions
waiting (Coach proposals, live systems the decay monitor calls decaying, flagged ICT filters, robustness changes on a live system, data
feeds, what the Coach would pause), open live positions with floating R, edge decay and robustness verdicts, each with "Changes this week" read
from the shared verdict record digest.json `changes` (`changeLog` / `robustWeek` / `decayWeek`; the current week also diffs the live file against
the record's last snapshot; a week before `since` says it was not tracked). Only while digest.json does not exist yet does the robustness card fall
back to the verdicts this browser last saw (localStorage `msWeekRobust`). UI state in localStorage `msWeekRpt`. Bar colours `--wk-up` /
`--wk-dn` were checked with the dataviz validator per theme. Tests: `tests/week-report.test.mjs` (wiring, and every field the report reads
exists in what trader / fills / coach ledger / decay / robustness / digest / macro write).

## Edge scoreboard (7 Nov 2026, owner: "where is the edge across both systems, at a glance")
Admin card `#ms-sb` at the top of the Council research pane (deep link `#council/scoreboard`, Home quick link). Script `#ms-sb-js` at the
end of `market-structure.html`; pure functions on `window.MS_SB`, tested in `tests/scoreboard.test.mjs`. One row per stream: Meridian
setups (forward live / shadow from trades.json, 30-day replay from backtest.json under each setup's current rule, net of spread, and the
system replays in research/replay-2w.json), ICT A-rule (ict/replay.json A-setups + forward ict/trades.json), ICT variants and dip-buy
(shadowByVariant / shadow / totalsByVariant + ict/shadow.json), the cTrader demo mirror (mirror.json: council R less fill slippage,
execution summary in the curve panel). Optional files read when present: research/robustness.json (any object with a robust / fragile /
not-proven `verdict`, matched to rows by name) and macro/forecast.json (the gold direction scorecard, live log at 20+ days else replay,
hit +1R / miss −1R, t = z against the base rate → a "Macro forecast" row). Columns: n, win %,
R/trade, total R, max DD, t, halves, last 30 days, status (live / paper / shadow / watch / failed), verdict (Edge / Promising / Unclear /
Losing / Too few, text + colour) and the owner approval (Coach proposals, linking to `#ms-sleeve`). Sorted by t; thin shadow streams
hidden behind a checkbox. The main script hands its data over with `window.MS_COUNCIL` + the `ms:council` event (no second download).
**A verdict that rests on a backtest says so** (11 Nov 2026, owner's rule: never an edge without n, t and what it was measured on).
Every row carries `fwd` = how many of its trades are forward (live or paper) trades: all of a forward row, none of a 30-day or system
replay row, the forward part of an ICT row, the demo fills of the mirror, the live-log days of the macro row (unknown = not set, left
alone). `MS_SB.shown(r)` gives what the chip SAYS: an Edge or Promising with `fwd` under `FWD_MIN` 20 reads "Edge (backtest only)" /
"Promising (backtest only)" (dashed chip, no fill, no row tint; `r.vShow`, `r.vBt`, `r.vTip` = the counts and "A backtest is not a
forward record", shown as the chip's tooltip and as a line in the opened row, since a tooltip does not open on touch; a Meridian replay
row also names the same setup's forward count, `fwdSame`). The summary line counts them ("11 edge (all backtest only)", the state on
11 Nov) and the legend explains it. **`r.v` is the machine verdict and never changes**: the digest's movers (`verdictMap`), the sort,
the row class and the week pane read it; a test compares a baseline saved before the change with today's rows (no movers). Never put
display wording into `r.v`. Tests: `tests/scoreboard.test.mjs` ("backtest only").

## Guests: one page (8 Nov 2026)
Guests always land on `#charts`; at load the `#v-guest` children move into `#v-charts > #g-merged` (the gold trade card, results, the
P&L calendar, the invitation), so guest styles are scoped `:is(#v-guest, .g-merged)`. The desk's gold trade (`G.gplan`, set by
renderGuest) is drawn as Entry / Stop / Target price lines on every pane while the market is gold (`planLinesDraw`, PUB branch); the
separate guest H4 chart is gone, `guestCard()` writes the card (neutral wording, no system name). Each pane keeps a guest overlay (`P.gOv`) with the stop zone red and target zone green from the placing bar rightwards, like the main system. The "↓ Gold trade and
results" link in the charts toolbar jumps to that section.

## Profile page and guest view (8 Nov 2026)
`#profile` (v-profile, in VIEWS and the viewer allow-list) holds the identity card (copied from the account menu) and the council's
demo accounts rendered by the cTrader module in page mode (`MODE = 'page'` → `#ms-pf-b`; the dialog stays for the cTrader link
return). The account menu's first item is "Profile and demo accounts"; the old "My cTrader account" item is hidden. The cached account
info (`ms-acct`, from `/api/login` / `/api/me`) carries `ct`. Light theme defines `--panel-hover`,
`--line-strong`, `--accent-soft`, `--buy-soft`, `--sell-soft` (hovers used to fall back to the dark values). Guest view: the trade in
words (`#g-setup`), named price lines, a chart that follows the page theme with coloured candles, the header pinned to XAU/USD, and an
invitation (`.g-join`) whose Sign in opens the gate.

## Accounts, desks, header switch, gate (8 Nov 2026)
Users (built-ins in `api/_accounts.js`): Fred reviewer + ICT write (reviews) + mcp, Orlando reviewer (sees everything) + ICT read-only,
Luxus viewer, Carlos viewer; `ct: true` (Fred, Orlando, Carlos) shows the council's demo accounts on "My cTrader account" with edge labels only, never account numbers
(`html[data-ct]`, "owner" for the owner who also sees the logins). ICT, Gold and Crypto share one sidebar / header entry "Desks"
(`[data-desks]`, opens the desk used last, localStorage `ms-desk`) and each desk carries the `.desk-sw` switch. The header's
Desk | Macro control (`.hdr-sw`, conic ring) also sits on /macro-desk the other way round (Desk goes back). Home refresh: scoped
`#ms-home2-css` (gold wash, raised today band, lifting cards). The gate shows live proof for guests (`#gs-proof`: open paper trades,
the ICT replay record, the last signal; `#gs-tape` market tape) and an invitation line.

## Profile page like the owner's Figma example (17 Nov 2026, owner: "make profile like this example")
Display only, `market-structure.html` `#v-profile`. A filled name card (`.pf-hero`: portrait, name, role, edit button `#ms-pf-edit` =
rename), then the account as a list (`.pf-box.pf-list`, rows `.pf-row`: round icon, title, one line, chevron or switch): Demo
accounts (`data-pf-go` scrolls to the card, opening its fold on the phone's simple view), Change photo / Display name (ids
`ms-pf-photo` / `ms-pf-rename`, hidden when the menu has none), Light theme (`#ms-pf-theme`, `role="switch"`), Log out; "More"
(`#ms-pf-more`): notification / sounds / connector rows follow their card's `hidden` (`pfSync`, MutationObserver), Academy only where
the account menu shows `#ms-me-academy`. From 901 px the list column is sticky on the left and every section card in the right
column. The hero and lists are not `.card`, so the simple view still keeps the first card (Demo accounts) and folds the rest.

Coach for results (17 Nov 2026, owner: "do more critical and useful for productivity and results improvements for the coach").
Display and record only: nothing here places, changes or refuses an order and nothing moves a stop. Page block `// ---- Coach for
results (17 Nov 2026` … `// ---- end Coach for results` (after the live coach's; its state is `CFR`: `CR` is the drawing tools'
name), CSS `/* Coach for results (17 Nov 2026)` … `/* end Coach for results */` (outside the simple view's block). Pure helpers on
`BT`, tested in `tests/backtest-coach-leaks.test.mjs`.
- **One record across sessions**: `BT.gatherSessions(sessions, { current })` reads every saved session of `btLab:sessions` (read
  only; the live account replaces its saved copy), merges partial closes inside their own session, labels each trade with its
  market and timeframe (`sess.label`) and gives it the id `<session>#<id>`, so two sessions' trade #1 stay two trades. A scope
  switch "This session | All my sessions" (`.cr-sc`, localStorage `btLab:coachScope`) on "How you trade" and on the leak card; the
  journal filters still apply (`crPass` = jList's tests); the session question to the AI carries `scope`, `sessions` and each
  trade's `market` (`api/_chronos-coach.js` caps them). Never merges accounts.
- **Where your R goes** (card `#lk`, top of Statistics, `BT.coachLeaks(trades, barsFor)`): one row per habit (stop moved away,
  exited early, closed by hand, stopped out after +1R, revenge within a session, oversized, against the trend, away from your
  levels, outside your best session) with n, sum R, mean R and the R given up (`lost`), sorted by it, and one headline sentence.
  Exits by hand get a COUNTERFACTUAL (`BT.exitCf`): candles AFTER the exit only (`time > closedAt`, each ended by the replay
  moment), to the stop and target the trade OPENED with (`ctx.tgt0`, else the target; stop first when one candle holds both, a
  gap at the open); never a candle at or before the exit (a test rewrites them). Only the live session's candles are held: other
  sessions' exits are "not measured", never guessed. "Break-even at +1R" (trades that reached +1R and closed at a loss) and the
  winners' capture of their best move read the recorded MFE (approximate, said so). Under 20 trades a row is "too few to judge",
  else "your record, not a tested edge".
- **Patterns**: `coachSplits` now also returns every comparison (`diffs`); `BT.coachPatterns` keeps those with 20+ trades on BOTH
  sides and Welch |t| >= 2 (always over all sessions), `BT.patternMatch(pats, ctx)` the costly ones a context matches. A matching
  draft gets an amber line in the draft readout (`.dwarn`, from `draftSay`'s context `CSC`), a new position or a draft a note on
  the live panel ("Your pattern"). A warning only: it never refuses or changes an order. The leak card lists the patterns.
- **Session plan and tilt guard** (Trade card `details#pl`, localStorage `btLab:plan`, `BT.planNorm` / `BT.planCheck`): max trades a
  day, max daily loss in R, stop after n losses in a row today (the replay's UTC day), a focus rule, "Ask me before trading past my
  plan", "Ask a grade (A / B / C) on each entry". Past a limit a banner (`#pl-ban`) and, only when the owner ticked "Ask me", a
  styled confirm (`msConfirm`, "Trade anyway") before an order: `crGate(go)` is called by `instant()` and the draft's Confirm,
  each handing in its own step, which runs unchanged when the owner says go on (the stop is never touched). The grade: chips in the
  draft readout (`D.grade`) and in the Trade card for the next one-click entry (`#pl-grade`), stored as `rec.grade` and `ctx.grade`;
  "Your grade" is a split of "How you trade" and of the debrief.
- **Debrief** (`#debd`, "End session debrief" on the leak card and "Debrief" on the score line; offered there when the replay
  reaches the session's end or on a pause after 5 or more trades): the free part `BT.coachDebrief` (totals, plan adherence
  `BT.planAdherence`, the top 3 leaks, best and worst trade, results by grade, a focus rule from the top leak). AI on: kind
  `debrief` (`api/_chronos-coach.js` `debriefPayload`, no candles, every field capped; answer `{ summary, leaks 1-3, focus, drill }`
  checked by `parseDebrief` with the same stop and claim rules; its own daily count `CHRONOS_DEBRIEF_PER_DAY` 5, `debrief|<account>`,
  stored in answers.json), streamed. The debrief lives in memory, goes into the session report ("Session debrief") and the JSON
  export (`debrief`); its focus rule (the AI's, or "Use this focus") is kept as `plan.nextFocus` and becomes the focus of the next
  new session that has no trade yet.
- **Productivity**: **A** = the last closed trade's review dialog (`openMist`, now a function) and, AI on, "Ask the coach" on it;
  **Shift+A** = the live coach on and "What do you see?" (outside fields and open dialogs; no other A key on the page). The score
  line `#co-score` in the Trade card: today's trades, R, plan kept / broken, the top leak. `window.ctCoach()` is the audit's
  read-only view. Audit section 40 (seeded saved sessions; screenshots `coach2-leak.png`, `coach2-pattern-draft.png`,
  `coach2-plan-banner.png`, `coach2-plan-confirm.png`, `coach2-debrief.png`, `coach2-debrief-ai.png`).

## The signed-in screen (18 Nov 2026, owner: "a similar animation for the login")
Display only, `market-structure.html`. On a successful sign-in (password or passkey) the card's contents fade and `#ms-gate-ok`
plays inside the card (`<style id="ms-gate-ok-css">` + `<script id="ms-gate-ok-js">`, before `#ms-su-sent-css`, reusing its
`su-*` keyframes): a padlock pops in and unlocks, squeezes into a green check that draws itself, the glow turns green, confetti
(made by the script), "Welcome back" (a device with `ms-was-in`, else "Welcome"), "Signed in as <name>" as text, and a bar that fills.
`window.msGateWelcome(account)` resolves after about 1.25 s (350 ms under reduced motion, end state only), then both callers reload
as before; any failure resolves at once, so sign-in never waits on it. Nothing is stored. Test: `tests/gate-welcome.test.mjs`.

## Profile photo and name on the server (8 Nov 2026, owner: "the profile photo gets back to default")
They lived only in localStorage (`ms-photo-<name>`, `ms-name-<name>`), which Safari and the home-screen app keep separately, other
devices never see, and Safari wipes after about a week without a visit. `api/profile.js` stores them per account in the private
Blob store (`profiles/<key>.json`): GET `/api/profile`, POST `{photo?, name?}`; the account comes from the session cookie (9 Nov;
it used to trust a hash sent by the page), re-checked against the user list (removed users refused; fails closed); each account
reads and writes only its own record; photo must be a JPEG / PNG data URL under 160 KB. The account area (`pullProfile` on load, `pushProfile` on change / remove /
rename) keeps localStorage as the cache and uploads a browser-only photo once. Tests: `tests/profile.test.mjs`.

## Account surfaces, quality pass (11 Nov 2026, owner: "every bit of the website improved, not quantity but quality")
Profile, Users, the account menu, Settings, the price-alert dialog, the bell and the palette, walked as the owner, Fred, Orlando,
Luxus and Carlos at 390 px (touch) and 1440 px in dark / light / midnight, with the real `api/` handlers driven in memory (fake
stores) and saves failed on purpose (5xx, offline, an ended session). The permission dialog matched `msPerms` for every built-in
member and for every single-key combination; members never get a demo account number in the DOM or localStorage. Fixed:
- **Settings was cut off on phones**: the menu hung from its button and lost 68 px off the left edge. `#ms-acct-css` (a new style
  block after `#ms-profile-css`; put account-surface CSS there) pins it under the header at <= 560 px, above the tab bar.
- **Photo and display name** (`pushProfile(fields, what)` in the account-area script): a save the server did not take used to
  fail without a word, and the next visit put the server's old photo or name back. Now it says why (offline / ended session /
  server error) with **Try again**, the change waits in localStorage `ms-pfpend-<account>` and goes up first on the next load
  (`pullProfile` never overwrites a waiting field). `paint()` also refreshes the Profile card (it copied the menu 400 ms after
  the button press, before the member had chosen). A file that is not a picture clears the picker, so it can be chosen again.
- **Users page** (`saveUsers`): every failure names its reason (an ended session and a 500 both read "check your connection"),
  the table is redrawn from what is saved (a role select kept showing the refused role), keyboard focus survives the redraw
  (`US.fk`, `uRefocus`). "Back to role defaults" asks first and names the built-in settings that come back (for Fred that
  includes applying ICT changes without review). The owner note no longer names a model and says where the password lives.
- **Notifications**: send and delete share `post()` / `why()`; a failed delete used to say nothing (offline it threw). The
  slide-in card no longer takes the keyboard from someone typing or from an open dialog, hands focus back when dismissed, and
  "Mark all read" clears the card on screen.
- **Sounds**: the page called `msToast`, which does not exist: a save is now said in `#ms-snd-msg`, failures name the reason.
- **Price alerts**: failures in words (was "Failed to fetch" / "Server 500"), the message follows the last action, focus stays
  in the list after a delete. **Connector card**: the same for its errors. The cTrader link form no longer takes focus on every
  Profile visit (it opened a phone's keyboard). The palette lists "Profile and demo accounts"; the demo-account rows work by
  keyboard.
- No text under 12 px and every control at least 44 px on touch on these surfaces (`@media (pointer: coarse)` in `#ms-acct-css`;
  `assets/ms-dialog.js` buttons too); the permission dialog keeps Save / Cancel in reach (sticky row).
- Seen, left alone: the account button itself is 38 px wide on phones (the header's width budget at 390 px); deleting a price
  alert has no confirm (one tap, recreated in seconds); a member without `ct` sees "link your own cTrader account" on the
  profile (the older linking feature); a viewer's account menu counts shadow trades ("+ n shadow").
- Tests: `tests/qa-sweep.test.mjs`, `tests/users-perms.test.mjs`, `tests/notify.test.mjs` (page wiring). Playwright note: a
  `fullPage` or element screenshot resets touch emulation, so measure sizes before taking one.

## Profile pass (4 Dec 2026, owner: "Improve the profile page, everything")
- **Hidden parts stay hidden.** Several Profile parts had a `display` rule of their own that beat the `hidden` attribute, so the
  owner saw the members' compose form and members saw the owner's message list and edit button. `#v-profile [hidden]` now wins.
- **Wording by role**: the account card and its More row read "Demo accounts / The council's paper accounts, one per edge" for the
  owner and "My cTrader account / See your own account here, view only" for a member; the council's paper-trading note under the
  More list shows to the owner only. The owner's messages row reads "Messages from members / What members asked for".
- **The More list reaches every card**: rows for "Live trading on your account" (`ms-pf-tl`) and "Obsidian on MetaTrader 5"
  (`ms-pf-obb`) were added.
- **Controls**: the "email everyone" checkbox sits on its label's line; the live trading buttons keep their own width (the grid
  stretched them) and go full width on a phone; empty messages take no room; the Live account card's link to `/live` is a header
  button ("Risk, rules and statistics"); the main button of every card has one size (40 px; 44 px on touch screens).
- Pinned by `tests/profile-polish.test.mjs`.

## Profile in two groups (4 Dec 2026, owner: "More organised and improve structure")
- A layout review and the design checker's scan agreed: no faults, but every place showed twice (a More row and a card), personal
  settings and the owner's administration were mixed, and the spacing ran on 6, 10, 14 and 18 px.
- The cards now stand in `.pf-main` as two headed groups: **Your account** (`#ms-pf-mine`: cTrader account, live trading,
  Obsidian on MetaTrader 5, Face ID, Message the desk) and, for the owner, **Desk administration** (`#ms-pf-admin`: Live account,
  Demo accounts, Demo account settings, Messages from members, Send a notification, ChronosTrade sounds, the connector).
  `pfPlace()` (run by `pfSync`, also on a `data-role` change) moves the accounts and messages cards into the second group for the
  owner, hides a group with no card shown, orders the More rows like the cards and draws a line where the administration starts.
- 16 px between cards, 32 px between groups; the card insets are 16 px everywhere. The More list is the desktop's index only:
  up to 900 px it is hidden, the folded cards under the two headings are the index there. A ghost button stays a ghost.
- Pinned by `tests/profile-polish.test.mjs`.

## The photo on a phone's header (4 Dec 2026, owner, a phone screenshot: "Look my profile photo")
- On a 412 px phone the header held the mark, the market, the four dots, search, settings, the bell and the photo: 441 px of
  content (401 on 390, 395 on 360), so the photo ran off the right edge. Measured in a browser on Home with the market loaded.
- Up to 430 px search waits in the palette and the More tab (as under 400 px since 28 Nov), the dots take 28 px each and the sides
  12 px; up to 380 px the buttons are 36 px and the mark 26 px; up to 350 px the market name is 12 px. `.top-actions` never shrinks.
  Measured after: the photo ends 12 px inside a 412 px screen, 10 px inside 340 to 375 px.

## Structure pass, Desk (4 Dec 2026, owner: "Keep improving the whole website structure")
- A structure review of every Desk view (phone and desktop screenshots) ranked the faults; done here:
  - The Council's tab row holds tabs only: the "Calendar" jump button (Overview already shows the calendar; `#council/calendar`
    still scrolls to it) and the "Macro desk" link (the header switch has Macro on every page) left `#ms-c-nav`.
  - Empty states of This week no longer name files ("research/robustness.json", "research/ledger.json").
  - The NQ New York open run card says its shadow record stopped on 3 Dec 2026 (part 6) instead of promising a first trade.
  - From 1180 px the header switch draws a thin line (`.hz-sep`) between the Desk's own views and the other pages.
- Looked at and kept: Home's "More on the desk" tiles (part 7), the owner note on the Users page that names `api/_accounts.js`
  (pinned by `tests/users-perms.test.mjs`), the Gold replica card (live on paper since 20 Nov). The reviewer's "Home and This week
  disagree" came from its harness without data (the owner's own phone shows the same +9.10R on both).

## Profile in sections (5 Dec 2026, owner: "Profile needs more organised")
The Profile showed every card at once (about 2,400 px for the owner), offered Face ID three times (a switch in the left list, a
"More" row and its card) and listed every card twice (the More list and the cards). It now has sections, one shown at a time:
- **Account**: "You on the desk" (photo, display name), Face ID (its one switch, "This device", now inside its card; the card's
  separate "Turn on for this device" button is gone), Log out.
- **Appearance**: light theme, the site's colour, the paper account on the charts.
- **Trading** (`#ms-pf-mine`): a member's cTrader account, live trading, Obsidian on MetaTrader 5.
- **Messages** (`#ms-pf-s-msg`): a member's "Message the desk".
- **Administration** (`#ms-pf-admin`, owner): live account, the council's demo accounts, demo account settings, members' messages,
  notifications, ChronosTrade sounds, the connector. `pfPlace()` still moves the accounts and messages cards here for the owner.
The menu on the left (`#ms-pf-tabs`, WAI tabs: arrows, Home, End) picks the section; up to 900 px it is a sticky row of tabs under
the name card. A section with no card shown leaves the menu with its tab; the chosen tab is kept on the device (`ms-pf-tab`). The
More list, its rows (`data-pf-go`) and the footer note are gone. `window.msProfileCard(id)` opens a card's section and brings it into
view (the account menu's "My cTrader account", a live-trading approval coming back). The phone's simple view no longer folds the
Profile's cards: the tabs are the index. Tests: `tests/profile-polish.test.mjs`.

## Page pass: phone trades, desk rows, mirror log (5 Dec 2026, owner: "Keep improving the page")
The rest of the site-pass audit, on the Desk.
- **Council trades on a phone** (under 600 px): each row of `#ms-c-trades` is a small grid: date and side on the first line, market
  and result on the second, the setup on the third (one line, cut with an ellipsis); entry, stop and target are left to the trade's
  chart. Cells clear the 44 px minimum the coarse-pointer rules give them (the row is the tap target). `assets/soft.css`.
- **Selected desk trade** (`assets/desk-live.js` `list()`): the label is a real `<button class="dl-sel" aria-pressed>` instead of a
  focusable `li`; focus comes back to it after the list redraws. The site-wide pressed-button tint is overridden for it.
- **Mirror log** on Systems (`mirrorLog`): repeated lines are shown once with "×N since"; error lines are marked `.sl-err`.
- **Systems** opens with a "Now:" note that the council is Obsidian since 4 Dec (decision 66).
- The week bars sit in their own `role="tabpanel"` (`#ms-wk-panel`) that the week tabs control; the Profile's tab row gets the
  sideways-scroll fade (`assets/mx-ease.js` `STRIPS`); a few 11 px labels on ChronosTrade went to 12 px; Charts Pro's "More" menu
  is a four-column grid; the Macro desk's library links get room for a finger.

## Plain dates on the desks (6 Dec 2026, helper round: "make it impressive")
- The Obsidian view and the Mosha / Engulfing / MSNR desks wrote ISO stamps: "Open since 2026-12-04 20:45 UTC", "last reading
  2026-12-06 14:58 UTC", "Latest entry: ... 2026-12-04 20:45 UTC", "trades since 2026-01-01", and on the live chart's trade list
  "12-04 14:00 UTC". Found in a browser at 1366 and 390 px.
- `assets/mosha-sop.js` now has one date helper, `MS_MOSHA_SOP.when(t)` ("4 Dec, 20:45 UTC"; the year only when it is not this
  year) and `.day(t)` ("1 Jan 2026"); it reads seconds, a date-only string or an ISO stamp, and gives "—" for a missing or bad one.
  `assets/desk-trades.js` (the Obsidian / edge desk cards, history, logs) and `assets/desk-live.js` (the live chart's list) use it.
  Times stay in UTC, as before. The day files the desks fetch (`withDetail`) still use ISO names: those are file names, not text.
- Pinned by `tests/desk-live-chart.test.mjs` ("the desks write plain dates, never an ISO stamp").

## The Obsidian desk on a phone (6 Dec 2026, helper round 2)
Found in a browser at 390 px as the owner (whole file) and as a member with `perms.obsidian` (the trades-only file):
- **Rule names cut**: on a phone each open card's rule name was one ellipsed line ("M15 C…"), and everywhere the tracker's labels end
  mid-word, because `council/edge-desks-2.mjs` cuts them at 90 characters ("…2R, out afte"). The open card's rule name
  (`.pl.rule`) now takes its own line under the market, two lines at most; `MS_MOSHA_SOP.label(r)` shows a label at that cap up to
  its last whole word with "…" (shorter labels unchanged). `assets/desk-trades.js` and the live chart's list read labels through it.
  The side chip on the open cards had no inset (its round tint sat inside "sell"): `padding: 2px 8px`.
- **Twenty rule chips**: a desk with more than six rules (`KIND_CHIPS`, Obsidian has about twenty) shows the rule filter as one
  select, "Rule: Every rule (n)" (`select[data-dk-kind-sel]`, full width on a phone); up to six stay buttons (Mosha, Engulfing,
  MSNR unchanged). A trades-only file draws no rule filter, as before.
- **D1 on a row of its own**: up to 640 px the live chart's timeframes (`.dl-seg`) are equal columns on one row.
- Checked: owner and member at 390 and 1366 px, light and dark; the member's page shows no rule name, filter, log or mark.
- Pinned by `tests/desk-live-chart.test.mjs` ("Obsidian on a phone: …").

## Plain dates in the Council panes (6 Dec 2026, helper round 3)
Home and the four Council tabs were read as the owner and as a plain member at 390 and 1366 px, light and dark. Home showed no fault
of this kind. The Council panes still showed raw dates, a robot's id and a file name:
- Overview, the calendar's note: "plus the replay of our system (2022-12-27 – 2026-11-03, backtest)" → "(27 Dec 2022 – 3 Nov 2026, …)".
- Systems, the Coach's rule changes: "2026-12-05 · coach-stats" → "5 Dec 2026 · the Coach" ("you" for the owner's, as before).
- Systems, the NQ open run's regime tags: "on 2026-12-01 … (to 2026-11-30)" → "on 1 Dec 2026 … (to 30 Nov 2026)".
- Systems, the forward record: "1 position closed from 12 Nov 2026 to 12 Nov 2026" → "1 position closed on 12 Nov 2026".
- Systems, the forward card's foot named the repository file `research/proposals/2026-11-12-path-to-live.md`; it now says "the
  path-to-live proposal of 12 Nov 2026" (the decision link stays).
One helper, `plainDay` in the Desk's main script ("2026-12-05" or an ISO stamp → "5 Dec 2026"; anything else unchanged).
Looked at and left: the Trades tab's "This market only" checkbox is 22 px but its label is the 44 px target; on the desktop the
smaller buttons (36-40 px) are mouse targets, the phone's are 44 px. Pinned by `tests/council-plain-dates.test.mjs`.

## Stopped systems in the Council panes (6 Dec 2026, helper round 4)
The council is Obsidian (4 Dec, item 66) and the shadow systems record nothing new since 3 Dec (part 6), but the Council panes still
spoke of them as running. Display only: `config.systemsOff` and `config.councilObsidian` are read, never written; the Coach, the
Trader, the shadow cut and every rule and order are untouched.
- **Systems → Coach**: "Shadow trades (blocked by rules) closed: 1120, +256.9R. Blocked trades are winning: the Coach will loosen the
  rule that blocks them" now reads "… closed before the shadow systems stopped on 3 Dec 2026: 1120, +256.9R. No new shadow trade is
  recorded and the council trades the Obsidian desk: this is the record up to the stop, kept for reference." The old wording stays
  for a config with neither switch.
- **Overview calendar**: the backtest replay of a system in `systemsOff` (the NQ open run, Gold momentum pullback, Gold trend fast)
  is no longer added to the month; the NQ open run's forward paper trades stay ("its paper record, stopped 3 Dec 2026"), and a note
  with forward rows only says "paper records", not "the replay of our system".
- **Systems**: Mosha BO's chain ("waiting for the H1 BO … would be recorded as a shadow") and the Mosha cycle's reading now say
  "stopped on 3 Dec 2026, no new trade is recorded" (with any position from before the stop); the weekly line no longer says "the
  Mosha BO system takes only sells"; the gold volatility gate says "gate open" / "calm" and that no new replica trade is recorded,
  instead of "trading live".
- Left for later: the folded headers "Gold replica · paper shadow since 11 Nov" and "Pairs · crypto trend (paper shadow since 7 Nov)",
  and This week's system rows ("Healthy Meridian · shadow") still read as current.
- Pinned by `tests/council-stopped-systems.test.mjs`.

## Stopped systems' headings in the Council panes (6 Dec 2026)
Round 5 of the Desk pass. Three places still read as if stopped systems were running. Display only: config.json `systemsOff` (the
owner's stop of 3 Dec) and `councilObsidian` (item 66, from 4 Dec) are read, never written; the Coach, the Trader, the shadow cut and
order code are untouched.
- One reader, `stopInfo()` (next to `plainDay`): the stopped list, whether the council is Obsidian and from which day, and whether
  the shadow cut is on.
- **Systems**: while the council is Obsidian, `stoppedHeads()` rewrites the small part of two folded headers: "Gold replica · stopped
  4 Dec 2026: the council trades the Obsidian desk, no new replica trade is recorded" and "Pairs · stopped 4 Dec 2026: no new crypto
  trend trade is recorded (a paper shadow from 7 Nov) · forex research only". The phone view's folded rows read the same small, so they
  follow. The replica and the crypto trend are council systems, so their day is the Obsidian switch (4 Dec), not the shadow stop (3 Dec).
- **Overview, Active trades**: a shadow trade still open is tagged "shadow · stopped 3 Dec 2026, runs to its exit" (the blocking rule
  codes moved into the tag's title); a council trade from before the switch is tagged "stopped 4 Dec 2026, runs to its exit" instead of
  "older strategy".
- **This week**: each system row adds " · stopped 3 Dec 2026" (a system in `systemsOff`) or " · stopped 4 Dec 2026" (another council
  system while the council is Obsidian); ICT rows are unchanged. "The Coach would pause N setups" is no longer listed while the council
  is Obsidian: Home counts that list as things waiting on the owner, and a setup that records nothing is no decision.
- Pinned by `tests/council-stopped-heads.test.mjs`.

## Stopped systems on Home and the forward card (6 Dec 2026)
Round 6 of the Desk pass. Display only, read from config.json (`systemsOff` and `shadowCut`, the owner's stop of 3 Dec; `councilObsidian`,
item 66, from 4 Dec). No change to the Coach, the Trader, the shadow cut or any order code.
- **Forward card (Systems)**: the foot no longer calls the Mosha cycle "a paper shadow since". It now reads "then a paper shadow until it
  stopped on 3 Dec 2026". While the council is Obsidian, the foot adds that Gold trend and Gold daily engulf record no new trade, so
  the record holds their trades up to then (`foot()` in the forward script). Home's one line about the book also says "no new trade since 4 Dec 2026".
- **This week, robustness audit**: the audit file still marks ten council claims "live (paper)". Each one now reads
  "stopped 3 Dec 2026 (was live on paper)" or "stopped 4 Dec 2026 (…)", and its fold is titled "Systems the audit lists as live
  (11, 10 since stopped)". ICT keeps its live status (`robStat`).
- **Systems, Live setups**: "no engine setup trades live yet" now says they have recorded no new trade since 3 Dec 2026 (no "yet").
- **Home at 390 px** (owner, a member with Obsidian, a member without; no tap target under 44 px, no page error):
  - The headline card's "Nothing closed today" would never change. Its small line now says the record is the council's own
    systems and that they have recorded no new trade since 4 Dec 2026, when the council moved to the Obsidian desk.
  - Open now listed 13 stopped shadows as "followed on paper". It now reads "only shadows from before 3 Dec" and "All 13 open
    trades (13 shadow, run to their exit)". The full Home's "Shadow, followed on paper" list is now "Shadow, from before the 3 Dec stop".
  - These lines are drawn again when the council's data arrives (`ms:council`), because the first draw came before config was in.
  - The Market pulse's scan time used the browser's clock style ("04:20 PM"). It now reads "16:20 UTC", like the rest of the page.
- Members see no Obsidian rule name anywhere in these lines.
- Pinned by `tests/desk-stopped-home.test.mjs`.

## Council tabs, the Obsidian view and the Profile on a phone (6 Dec 2026)
Round 7 of the Desk pass. Display only: no order, trading or stop code, no change to `/cdata` or `api/_obscut.js`. The stop dates are
read from config.json as in round 6.
- **Council, Trades and Overview**: while the council is Obsidian, `stoppedHeads()` also rewrites two more card headings. The
  Trader card now reads "Trader · paper trades up to 4 Dec 2026; the open ones run to their exit" instead of "all markets, every
  4 min". Active trades now reads "opened before 4 Dec 2026, each runs to its exit with its stop" instead of "placed by the system
  now". Both headings are rewritten on the Overview and Trades panes too.
- The phone answer on Trades adds "· stopped 4 Dec 2026" on the Live and Closed tabs and "· stopped 3 Dec 2026" on Shadow (nothing
  on All). It redraws when the council's data arrives.
- At 390 and 1366, light and dark, nothing scrolls the page sideways and no tap target on a phone is under 44 px. Members see the
  Overview only.
- **Obsidian view**:
  - "Trade history" and "What this is" are folds, but `display: flex` hid their markers, so on a phone "Trade history" read as a
    heading over nothing. They now carry a chevron that turns when the fold opens.
  - On the live chart's list, a member's trades-only rows said "Obsidian" on every line. They now name the market (`desk-live.js`).
    The owner's rows are unchanged.
  - Checked as a member with `perms.obsidian`: none of the 38 labels and kinds in the owner's file shows in the view's text or markup,
    there is no log, and no rule filter.
- **Profile**: a viewer's role line said "setups, calendar, active trades", but the Setup view left on 3 Dec. It now reads
  "Viewer · Home, the open trades and the calendar".
- Pinned by `tests/desk-stopped-tabs.test.mjs`.

## Tap sizes, Home's council line and the Users page (6 Dec 2026)
Round 8 of the Desk pass. Display only.
- **"This market only" (Council → Trades)**: the box is 22 px on touch and 18 px with a mouse, but it sits inside its label, and the
  label is the tap target. Measured in a browser, the label is 142 × 44 px on a phone and 130 × 44 px with a mouse (`--c-tap`).
  Nothing to change; the rules are now pinned. Every other checkbox, radio, select and switch on the Desk's views (Home, the four
  Council tabs, ICT, Mosha, Engulfing, MSNR, Obsidian, Users, Profile) was measured the same way. All were at least 44 px on touch.
  Only the permissions dialog's rows were under 32 px with a mouse.
- **Users page, permissions dialog**:
  - With a mouse, the ICT, Mosha and live-trading rows were 18 px tall. They are now 32 px, like the boxes above them; on touch they
    stay 44 px.
  - The "Live trading" field is explained in one line: "The last digits of their one live account: empty lets them choose it, the
    box refuses." The long explanation is folded under "How it works", with a chevron.
  - The role select cut "Viewer · Home, the open trades and th…" on a phone. The viewer's role now reads "Viewer · Home and open
    trades" (on the Profile too).
  - At 390 px nothing scrolls sideways.
- **Home (wide)**:
  - The council line said "13 shadow records are followed on paper". It now says they are from before the 3 Dec stop and run to their
    exit.
  - For an account without Obsidian, the line under the headline said "Forward paper record of the main systems". It now says it is
    the council's own systems, which have recorded no new trade since 4 Dec 2026, read from config.
  - A member without the charts saw an empty band in each open-trade card. The line was drawn only while the gold chart was on
    screen, and such a member has no gold chart. It is now drawn whenever the cards are on screen (`/md/bars` is public).
- Pinned by `tests/desk-touch-home-users.test.mjs`.

## Obsidian for a member, the Coach's rules and the live account cards (6 Dec 2026)
Round 9 of the Desk pass. Display only.
- **Obsidian, as a member with `perms.obsidian`** (the trades-only file), at 390 and 1366 px, light and dark:
  - Checked for leaks: the view's text, the chart that opens over it, and every `title`, `aria-label`, `alt` and `placeholder` in the
    document. None of the 38 labels, kinds and log lines in the owner's file shows. There is no log and no rule filter.
  - "Show all" drew the whole file at once (5,793 rows). The desks' trade lists (Obsidian, Engulfing, MSNR) now grow by 100 rows a
    tap: "Show 100 more · 130 of 5793 shown".
  - An empty file showed "No trade is open now." twice, four zero tiles and "Both (0) Live (0) Replay (0)". It now reads one line:
    "No trade recorded yet. Each new trade shows here with its entry, stop, target and result, from 1 Jan 2026."
  - A trade's chart was titled "Sell of 2026-12-04 20:45 UTC". It is now "Sell of 4 Dec 2026, 20:45 UTC" (every desk).
  - The lines of the live chart's trade list were 21 px tall. They are now 32 px with a mouse and 44 px on touch.
- **Council → Systems, the Coach's card**:
  - The rules are in plain words. "Dollar cap 2 trades" is now "At most 2 trades on the same side of the dollar". "Min reward:risk
    1.2" is now "Least reward for the risk: 1.2 to 1".
  - Setup keys have names: "rscalp" is "Retrace scalp (M15 → M1)". Session keys have names and hours: "newyork" is "the New York
    session (16:00-21:00 UTC)".
  - A pause date reads "10 Dec 2026", as in the desk's other dates.
  - An owner rule shows "Your rule", not "Learned".
  - While the council is Obsidian, a line first says these rules ran the council's own systems, which open no new trade since
    4 Dec 2026.
  - A rule change that starts with a setup key starts with its name. The change's date is 11 px, up from 10.
- **Profile, Live account (owner)**:
  - Times read "1 Dec, 13:16 UTC". They were local time with no zone.
  - "closed-broker" reads "Closed at the broker".
  - "Closed live trades" counted only trades with an R on file and said 0 beside 27 closed trades. It now counts every closed
    trade and says when no R is on file.
  - The daily stop's room reads "20.0 %, all of it: no trade today yet". It used to read "from the first order".
  - The empty state no longer names an environment switch.
  - The list shows eight trades. The rest are folded under "17 earlier live trades", with a chevron.
- **Profile, Live trading on your account (member)**:
  - The wording already reads right for a member. The owner does not see this card, and a member does not see the owner's card.
  - Its times, and the "Connected for trading since" line, now read in UTC in the desk's style.
- Pinned by `tests/desk-obsidian-coach-live.test.mjs`.

## Home at a glance, the Users list, the desks' strip (6 Dec 2026)
Round 10 of the Desk pass. Display only.
- **Check first: the Coach card's names (round 9) are council-engine names, not Obsidian rules.** They are traced to:
  - `council/engine.mjs` `PAIRS` / `RETR` (scalp, intraday, swing, position, rscalp, rintra, rswing);
  - `council/trader.mjs` `PAIRS_T` (m30m1);
  - `council/trader.mjs` `sessionOf` (asia, london, overlap, newyork, late).
  None of them is among the 43 kinds and labels of `obsidian/desk.json`, and none describes an Obsidian rule. Nothing was removed.
- **Home on a laptop** (owner and member, light and dark): the first screen now answers what is open, what is next and how it is
  going.
  - When nothing closed today, the answer is set smaller (a sentence, not a figure). The other period sits right under it: "This
    week +9.10R on 7 closed trades." With "This week" on, the line says today's.
  - The tighter spacing brings the open-trade cards onto the first screen at 1366 × 768.
  - A member without the charts had half the hero empty where the gold chart is. The hero is one column for them now.
  - The phone's first screen already did this; it is unchanged.
- **Users page at 1366**:
  - A Sort select: by name, last seen first, or by access.
  - Esc clears the search in every browser.
  - The access summaries start at the same place on every row.
  - The hidden third column was headed "Password" but holds where the record comes from; it is now "Source".
  - The old "setups" wording is gone from the add form and the no-areas chip.
  - Checked by keyboard: Tab from the search reaches Manage, then Permissions…; the dialog opens with focus on its first box. Tab
    runs through it to Save; Esc closes it and focus goes back to Permissions…
- **Engulfing and MSNR at 390 px**:
  - The headings' subtitles are in plain words ("daily, 4-hour and 1-hour candles"). A key line under each explains the shorthand:
    EG, EF, SOP and barrier on the Engulfing desk; EG, SNR and QM on the MSNR desk.
  - Counts carry thousands separators (29,156; 10,059 of 29,143), on the tiles, the filters and "Trade history".
  - The judge tile says "t-score −2.54 · clearly negative, a paper record". It used to say "t -2.54".
- Pinned by `tests/desk-home-users-desks.test.mjs`.

## Council trades, the Profile on a phone, Obsidian's numbers (6 Dec 2026)
Display only. Nothing in the order, stop or trading code changed. `/cdata` and `api/_obscut.js` were not touched.
- **Council → Trades, at 390 and 1366 px**:
  - Each row has a spoken name, for example "XAU/USD sell, 4 Dec, 02:52, Loss −1.13R. Enter opens it on a chart". The rows already
    took Tab, Enter and Space.
  - "Show more" counts carry thousands separators (662 left of 722).
  - The R histogram's titles and its label use real minus signs.
  - On a phone, a long review tag ("retracement never came") squeezed the market name into the result ("XAU/USDLoss"). The tag now
    sits under the result.
  - The table header stays in view while the table scrolls. It was see-through, so the first row read through "Opened". It is
    solid now.
  - An empty tab says why in words:
    - Shadow: shadow trades stopped being recorded on 3 Dec 2026.
    - Live and Closed: the council's own systems open no new trade since 4 Dec 2026; the council trades the Obsidian desk.
  - On the Closed tab a trade's word follows its total once the adds are folded in. A break-even trade with a losing add read
    "Break-even −1.13R"; it now reads "Loss −1.13R".
- **Systems → the Coach's card**: each rule gives the plain name, then the council engine's own code beside it, for example
  "Retrace scalp, M15 → M1 (rscalp)". These are council-engine setups only, never an Obsidian rule.
- **Profile at 390 px, light and dark**:
  - A long name or username pushed the header card to 636 px, and pushed the section tabs off the edge. The side column's grid
    track is now `minmax(0, 1fr)`.
  - The name wraps to two lines at most, and the username wraps.
  - The section tabs sit two a row, so "Messages" and the owner's "Administration" are no longer hidden.
  - The owner's sound rows put their three buttons together on one line. "Play" used to sit alone at the end of the line above.
  - Every section keeps a 16 px gap between cards.
- **Obsidian view, member with `perms.obsidian`**, checked against the trades-only cut:
  - No rule names, in the text or in any title, aria-label, alt or placeholder (all 38 names scanned).
  - R totals and the prices shown carry separators ("+1,651.43R", "entry 3,708.21", "last price 3,794.59"). Dates read
    "4 Dec, 20:45 UTC".
  - The trade's numeric export still reads the plain price.
  - The same change reaches the Engulfing and MSNR desks, which share `desk-trades.js`.
- **cTrader card (Profile)**: dates and prices are now written like the rest of the Desk. History read "Dec 4 04:06 PM" and "3726.1"
  in a US browser; it now reads "4 Dec, 16:06" and "3,726.1".
- Pinned by `tests/desk-trades-profile-obsidian.test.mjs`.

## Home's captions, the Council in plain words, Users on a phone (6 Dec 2026)
Display only. Nothing in the order, stop or trading code changed. `/cdata` and `api/_obscut.js` were not touched.
- **Home at 390 and 1366 px, light and dark**:
  - When Home's figures are Obsidian's forward record (`#ms-obs-js`), the phone's caption now says so too. Before, it said "the
    council's own systems" while the laptop hero, showing the same figures, said Obsidian.
  - The headline is in plain words first: "waiting for the hourly turn (H1 VR)", "the pullback into the H4 zone", "the hourly
    confirmation (H1 CF)".
  - The gold card's change reads "+1.39%", like Markets now, with a dot before "no gold trade of ours is open".
  - When every open trade is a shadow, the open-trades count reads "13, all shadow".
- **Council → Overview**:
  - A trade open for more than two days shows its age in days ("35 days", not "828.4 h").
  - The calendar's best and worst day carry their month ("best day 4 Dec").
  - The calendar writes dates in the Desk's order in every browser.
- **Council → This week**:
  - Results are in words: "4 won, 3 lost", not "4W 3L".
  - The council's desk is called the Council, not Meridian (the site's first name). The stored key is unchanged.
  - In "Decisions waiting", a failed execution check of the forward protocol is named in words, with its code after it: "check
    failed: a trade on the demo account the mirror did not place (E5)".
- **Users at 390 px (owner)**: a row shows the name and Manage on one line, then the access summary in full under the name. The
  summary used to be cut to "Viewe…". A long name wraps to two lines, and Manage is 44 px tall. Checked by keyboard: Tab from
  the search reaches Manage, then Permissions…; Esc closes the dialog and returns focus.
- Not changed in this round: the desks' first-load time and their layout at 390 px. Nothing was measured.
- Pinned by `tests/desk-home-council-users.test.mjs`.

## Week brief, trade journal and account chips (6 Dec 2026, owner: "in home page i want him to have a brief of the macro news, what to expect this week, then make an journal to journal his trades, they cn connect they ctraders accounts, top corner will show the balance of 1 or 2 plus trading accounts they share and floating")
All three are in `assets/ms-tj.js` (loaded eagerly with defer; its styles are the `#ms-tj-css` block it adds). Display and notes
only: nothing places, sizes or closes a trade, no council member reads the journal, and the cTrader calls are the view-only ones.
- **Account chips** (`#tj-strip`): the top-right corner of Home (from 641 px the first row of `#hs-home`; on a phone the first row
  of Home, swiping sideways). Each account the member shared with the view-only link: Live / Demo and the login's last four digits,
  the balance and the floating result; two show, "+N" and a tap open the full list (balance, floating, equity, open trades, "Hide
  amounts" for screen sharing, stored as `ms-tj-hide`). Read with `POST /api/ctrader-link { action: 'balances' }` (new: at most
  six accounts, `BALANCE_MAX`; no deal history read), every minute while the page is in view. No link or an expired confirmation
  shows "Connect cTrader", which opens the Profile. The header has no room for them beside the Desk's menu at any width (tried at
  1180-1920 px: they overlapped the menu), so they are not in it.
- **Week brief** (`#hs-wk`, after Home's hero; on a phone after the phone's answer): from `macro/week-ahead.json` and
  `macro/forecast.json` (`press`), both already written by the council. The regime, the Gold Macro Score and the gold levels in one
  paragraph with gold's typical day; the week Monday to Friday with each day's top releases in London time (US first, three a
  day, holidays and early closes marked; today outlined, past days dimmed); "What to expect" (the week ahead's first three lines:
  prediction markets, nowcasts); five headlines (`pickHeadlines`: markets and the economy first, two an outlet). Links to the
  Macro desk's Week ahead (`/macro-desk#s-ahead`).
- **Journal** (`#journal`, nav: header, foot menu, Home's places; every signed-in account): the closed trades of the linked
  accounts over the broker's last 90 days (`summary` per account, kept in sessionStorage for 10 minutes; a position closed in
  parts is one trade, `groupDeals`) and trades added by hand. Each takes the member's setup, stop, plan followed (yes / partly /
  no), mood, a 1-5 rating of the decision, tags, notes and a lesson. Statistics in one currency (other currencies are counted
  apart, never summed): trades, win rate (break-evens left out), net, average win and loss, profit factor, plan followed against
  off plan, to review; tables by setup, market and mood. Filters: all / to review / journaled, market, search.
  Stored by `api/trade-journal.js` (new, `/api/trade-journal`): `journal-trades/<account>.json`, private, overwritten in place and
  read with `?cache=0`; each account reads and writes only its own entries; a cTrader trade is one entry by `account:position`; the
  login is kept as its last four digits only; 5,000 entries an account, 240 changes an hour. Unlike the decision journal
  (`api/journal.js`) an entry may be deleted: it is a diary, not a stamped call.
- Tests: `tests/trade-journal.test.mjs` (the server), `tests/ms-tj.test.mjs` (the pure parts and the wiring; the page sends only
  the read-only cTrader actions), `tests/ctrader-link.test.js` (`balances`).

## The account chips' floating P&L moves live (6 Dec 2026, owner: "the pnl i dont want static i want actual pnl moving smoothly")
- **Server**: `api/ctrader-link.js` action `live` answers with server-sent events over the POST (after the same session check as
  `balances`). One cTrader connection a host (demo, live) carries every shared account (at most `BALANCE_MAX`). Each account: balance
  and open positions (TRADER, RECONCILE), a spot subscription for the positions' symbols, and every 10 s the broker's own unrealized
  P&L. Between two readings each position moves with its price (`api/_ct-live.js`): net at the reading + k × side × (close price now
  − close price at the reading), the close price being the bid for a buy and the ask for a sell, k the position's money per point
  measured from the broker's own gross. An execution or a balance change re-reads the account. Figures go out at most every 250 ms
  and only when they changed; the stream ends after 270 s and the page opens the next one at once.
- **Read only**: the spot subscription and its end were added to `READ_ONLY` (a price question); nothing places, changes or closes
  a trade. `session()` takes an optional event handler (messages that answer nothing) and a `ping()` (cTrader answers no heartbeat).
- **Page** (`assets/ms-tj.js`): the stream is open only while Home's strip or the Journal is on a visible screen; leaving Home or
  hiding the tab closes it. Every balance, floating and equity figure (chips, account list, Journal cards) glides to each new value
  (an exponential ease of about a fifth of a second; at once with reduced motion); a change of accounts or open trades redraws. A
  failed stream is tried again after 3 s to a minute and the 60-second `balances` read stands in. The account list says
  "Live prices · view only" while the stream runs.
- Tests: `tests/ctrader-link.test.js` (the maths, the stream against the fake cTrader, the SSE answer); checked in a browser with a
  stubbed stream at 1440 and 390 px and with reduced motion.

## Connect cTrader from the Journal, the trading card by the owner's word (6 Dec 2026, owner: "On journal they can connect they ctrader from there, and hide the one in the profile to connect the bot, I'll decide which account will have access to it"; docs/owner-decisions.md item 69)
- **Journal**: a member with no view-only link sees a "Connect your cTrader account" panel at the top of the Journal (`#tj-cn` in
  `assets/ms-tj.js`): their Aureum Desk password once (a 30-day session for this browser, the same `session` / `start` actions as the
  Profile's card), then cTrader's own page. The Journal sets `sessionStorage['ms-tj-back']`; on the way back
  (`?ct=…#ctrader`) the Desk's link script sends the browser to `#journal` with the answer in `ms-tj-msg` instead of opening the link
  dialog. Home's "Connect cTrader" chip leads to the Journal. "Refresh from cTrader" shows only once linked.
- **Trading card**: `api/ctrader-link.js` `tradeRule` gives a member a trading approval only with the owner's `perms.liveTrade`
  digits, `'yes'` (they pick the account on cTrader) or Carlos's built-in digits; anyone else is refused (`trade-info` allowed false,
  `start-trade` / `trade-test` 403, absent from `?trade-members`). The Profile's `#ms-pf-tl` shows on the same rule. The Users page's
  "Live trading (real money)" is three choices: Not allowed (nothing stored; `'no'` only to overrule Carlos's built-in grant or an
  earlier refusal), Allowed: they choose the account, Allowed: only the account ending in the digits. `api/users.js` accepts `'yes'`.
- Tests: `tests/live-member.test.mjs` (a member not allowed), `tests/ms-tj.test.mjs` (the Journal's link and return).

## Home for every member (6 Dec 2026, owner: "when a normal user login he goes to the charts and he's not able to go to the home/desk")
- Accounts approved from a sign-up have the desk permission off (19 Nov 2026: "charts chronos and macro only"). Home was gated on
  it (`VIEW_PERM.home = 'desk'`), so such a member landed on Charts Pro, and its "back to the desk" link sent them straight back.
- Home is open to every signed-in member now (`VIEW_PERM` has no `home`); the Council stays behind the desk permission. Without it
  Home shows the member's own parts: "Your desk." (`.hs-mem`), the account chips, the gold chart, the week brief and links to the
  Journal, the Macro desk and ChronosTrade (`.hs-mem-x`). The council's results line, open trades, shadow list, setup cards, "More
  on the desk" and every Council link are hidden by `html[data-deny~="desk"]` (wide and phone layouts). Checked at 1440 and 390 px.

## The Aureum Desk chatbot, stage 1: the knowledge layer (9 Dec 2026, owner: cycles, halving, possible targets, institutions, headlines of each currency, core fundamentals)
Owner's choices: owner only first, a chat panel on every page later, v1 covers currency profiles, cycles and halvings, possible targets;
"do yourself" = the profiles were drafted here for the owner to correct. `api/_desk-knowledge.js` (pure, offline, no model, no store):
profiles of USD, EUR, GBP, JPY, AUD, CAD, CHF, NZD, gold and bitcoin (bank, meetings a year, what moves it, institutions, releases, cycle
note; **no current rate, price or coming date**, those come from the desk's live data); `cycleOf` (the halving cycle as calendar
arithmetic: days since the last halving, the next one as an estimate, what the three earlier cycles did, told as a small sample and never a
forecast); `currenciesIn` / `headlinesBy` (the news wire's headlines sorted by currency); `aboutQuestion`, `profile`. Tests:
`tests/desk-knowledge.test.mjs`. Next: stage 2, `/api/desk-chat` (owner only; facts picked per question, the structure assistant's
checked-answer pattern, the `ACADEMY_LLM_*` budgets), then the chat panel. Possible targets will come from the veteran's levels and the
structure reading, labelled a reading (rule 4).

## The Aureum Desk chatbot, stage 2: the owner-only endpoint (9 Dec 2026)
`api/desk-chat.js` (registered in the Worker and `vercel.json`) with `api/_desk-chat.js` (the request and the answer check) on the
knowledge of `api/_desk-knowledge.js`. **Owner only** (owner: "owner only first"): GET gives `{ enabled, reason, perDay, leftToday, cost }`;
POST `{ question, market? }` (same origin) answers from FACTS only: the currency profiles, the news wire (`macro/forecast.json` `press`)
and the veteran's gold readings (`macro/veteran.json`). The answer is CHECKED in code before it is shown (no figure outside the facts,
no trade instruction, no stop talk, no certainty, no forecast stated as fact, sources must exist); a refused answer is stored and not asked
again, a good one is cached by hash. Store folder `desk-chat/`. Budgets are its own: `DESKCHAT_LLM_*` (key falls back to
`ACADEMY_LLM_*` / `ANTHROPIC_API_KEY`; default $2 a day, $20 a month), `DESKCHAT_PER_DAY` (60), `DESKCHAT=off` stops it. Display only:
it places or changes no order. Stage 3 (next): the chat panel on every page.

## The Aureum Desk chatbot, stage 3: the chat panel (9 Dec 2026)
`assets/desk-chat.js`, linked on every page by `scripts/pwa.mjs`: an "Ask the desk" button and panel. Owner only: it asks `GET /api/desk-chat`
once (the answer is remembered 10 minutes) and draws nothing unless it is 200. It sends the question and the chart's market; the answer
(already checked on the server) shows its points and sources. Display only.

## Facts beside the chart: the data behind a market (9 Dec 2026)
Owner: "when a user choose a currency on top left it shows the charts like is now and should show data that affect the currency ... data
that can help the user decide". Charts Pro's side panel has two tabs, Watchlist and **Facts** (`assets/cp-fund.js`; owner only for now,
the tab is not built for anyone else). Facts follows the chart in use (`charts-pro.js` `wl()` fires `cp:market`) and shows, per currency
of the market: what moves it, the bank and how often it meets, the institutions, the releases to watch, how it has cycled (bitcoin: the
halving reading), the newest headlines naming it and, for gold, the desk's own readings. Data: `GET /api/desk-facts?market=` (`api/desk-facts.js`),
which only quotes `api/_desk-knowledge.js` and the news wire / veteran files; no language model, no cost. Background and news, never advice
or a forecast. "Where it stands" comes from the desk's own files: the next rate decision with its expected figure (`macro/events.json`: the Fed, BoE, RBA, RBNZ, BoC and SNB; the ECB and BoJ are not in that calendar, so no line), positioning (`macro/cot.json`: who, net contracts, percentile of three years, change on the week; no edge claim is shown) and the US 2-year, 10-year and real yields (`macro/cache.json`, shown for USD and gold). Not yet: ECB and BoJ rates and meeting dates.

## Markets
10 Dec 2026, owner: "an area where the user chooses the currency, and then it displays everything about it so he can take decisions if
he wants to invest, buy or sell; the theme for that is on the zip file" (a Liquid Glass dashboard: dark glass on a warm room backdrop,
lime accent). `markets.html` (`/markets`, built by `scripts/build.sh`, rewrite in `vercel.json`) with `assets/markets.js`. The page first
kept its own look; since 10 Dec 2026 it wears the site's (see "The site's look" below); it is linked from Home's places ("Markets") and
every page's header switch.
- **The list**: 37 forex pairs (majors, crosses, dollar exotics), five metals, eleven index CFDs, three energies, all keys of
  `api/_oanda.js`; a search matches names and currency names ("yen", "euro"). `?s=<key>` picks one; the last choice is kept per viewer.
- **Everyone** (candles from `/md/bars`, quotes from `/md/stream`): live bid / ask / spread, today's change and range, a candle chart
  (1H / 4H / 1D / 1W with the 20, 50 and 200 averages), performance from a day to ten years, trend, RSI, the normal day's range,
  volatility against the year's usual, the year's range, key levels (previous day / week / month, 52-week, averages) with the distance
  in daily ranges, the month-by-month history since 2006, and "Before you act": a stop 1.5 normal days away, the room to the next
  level, what the spread costs, the next high-impact release.
- **Members** (`/cdata/macro/forecast.json`, `cot.json`, `week-ahead.json`): the strategist's next-day chance and drivers where it
  covers the market (gold, EUR/USD, USD/JPY, Nasdaq, S&P), the dollar's lean for other dollar pairs, COT positioning of each currency
  (the quote currency's positioning read the other way), the week's releases per currency, and the next event's scenarios.
- **The reading** counts signs (trend averages, a month's momentum, RSI; for "Months to years" the year, the 10-month average, three
  years, the 50-day slope) and the strategist's lean; COT extremes and the year's range are shown as context with no weight. It says
  "Leans buy / Leans sell / Mixed: wait" with the words "not advice and not a tested edge"; the desk has no tested rule of this kind.
- **Fundamentals** (same day, owner: "use the fundamental info that is important for the chosen currency"): one panel per currency
  of the pair (an asset: its own drivers, then its currency's). For everyone, what moves it (`PROF`: three drivers each, e.g. the yen's
  US-Japan yield gap, the Bank of Japan, haven flows and intervention) and the releases to watch. For members, the numbers: the US
  from official series (`macro/cache.json` `release` and `fred`, `macro/hard-data.json`: the Fed's range, CPI / core CPI / core PCE a
  year, unemployment, jobs added, GDP, GDPNow, the 2-year, 10-year and real yields); the euro's 2-year yield (`ECB2Y`); the others from
  the economic calendar the council keeps (`cache.cal` + `week-ahead.json`), which carries the consensus and the previous print but not
  the result, so a past release reads "expected for the 1 Dec release; before 4.0%".
- **Central bank rates** (same day, owner: "add the central bank rates for every currency"): `council/cbrates.mjs` reads the BIS
  policy-rate series (WS_CBPOL, keyless, stats.bis.org) of 16 central banks every 6th loop round and writes `macro/cbrates.json`
  (rate, its day, the last change in bp, the rate a year ago, 24 month-ends; the Fed as its range). A failed fetch keeps the last good
  file; under 10 banks parsed writes nothing. Each currency panel opens with a "Central bank rate" tile (the last move, a year ago,
  and a decision the calendar holds after the BIS day with its consensus, since the BIS adds a decision a few days late; else the
  next decision). Under the panels, every rate highest first with a bar and ▲ / ▼ against a year ago, the pair's two legs marked, and
  for a pair the rate gap in points. Singapore has no policy rate (the MAS steers its dollar in a band). FRED's OECD policy-rate
  series stop in 2023, which is why the BIS is the source. Until the first run the page shows the calendar's rate tiles as before.
  `tests/cbrates.test.mjs` pins the parser, the summary and the page's wording.
- **Currency strength** (same day, owner: "keep improving the markets page"): a card under the fundamentals ranks the eight majors over
  1 day, 1 week, 1 month or 3 months (`mkSp` keeps the choice). From the seven dollar pairs' daily closes (public candles, loaded once
  a visit): each currency's log change in dollars, then its average change against the other seven, `(8 r - sum) / 7`. The pair's
  currencies are marked; a line names the strongest and weakest (with a link to that pair) and where the chosen market's currencies
  rank. Said as what has been strong, not a tested edge. Same pass: the event plan shows only a release of the market's own
  currencies (it had shown a GBP release on USD/JPY), the COT report date in words, the two fundamentals panels share the full width,
  "−0.00%" and "1 pips" are gone, and a trade that starts at a level says it has little room.
- **In the header** (same day, owner: "it should be the link on the top"): every page's header switch (`nav.hdr-sw`: the Desk,
  Macro desk, ChronosTrade, Edge lab, Live) carries Markets after Charts, a main place (not `hdr-x`), so it shows at every width; on
  a phone it is one of the switch's dots, with its title.
- **Crypto** (same day, owner: "u forgot crypto"): Bitcoin, Ether, Solana and XRP, the coins Charts Pro has, in a Crypto group. Candles
  are Kraken's through the site's candle service (`/md/bars?src=kraken`, 720 a read); `api/bars.js` now also gives Kraken's weekly
  candles (`1w`), and the page builds months from them (`months()`) for the long performance figures and the month-by-month history.
  The live quote is Kraken's public ticker read from the browser every 10 seconds (bid, ask, last trade). Crypto trades every day,
  so its Sunday candles stay. Each coin has its drivers (Fed and dollar liquidity, risk appetite, fund flows, the halving for bitcoin).
- **Macro check** (same day, owner: "use this skill to improve the markets", the macro-fundamentals skill the owner uploaded; only its
  SKILL.md came, not its reference guides): a members' card under the fundamentals. It runs the skill's weekly review in its order,
  each line with its source: the dollar's trend (FRED broad dollar index against its 50-day average and its month), US 2- and 10-year
  yields and their gap, inflation expectations and the real yield, the VIX and its term shape, the council's backdrop and GDPNow as the
  cycle, the next US CPI / payrolls / Fed and the market's own central bank (else the high-impact releases left this week: the
  calendar covers the current week only). Then one bias from the reading with what proves it wrong (days to weeks: a daily close
  through last week's high or low; months: a weekly close through the 200-day average). "How it has moved with them": the
  correlation of daily changes with two to four links per market over a year, with n and whether the last six months are weaker,
  measured in the browser (`corr()`, at least 40 days). "Tested on 2013-2026 data": the skill's findings as it states them (gold and
  the dollar, gold and the 10-year, oil and CAD, the yen and yields, yen repatriation, the trend filter). The drivers those findings
  weaken carry a "tested" note. The card says it is context and never an entry signal.
- The same PR fixed the macro desk on a phone (CI's smoke test, red on main with that day's data): a level crossed since the close wrote
  "broken since the close" past a 390 px screen (now "broken" where the label has under 180 px), and a batch release's scenario names,
  sentences kept on one line, ran 440 px wide (a name over 14 characters now wraps).
- `tests/markets.test.mjs` pins the route, the keys and the wording. `/?signin=markets` opens the Desk's sign-in and comes back.
- **The site's look** (10 Dec 2026, owner: "use the normal theme of the other pages"): the Liquid Glass look is gone. The page loads
  `assets/mx-page.css` (tokens, header, switch) and then `assets/soft.css` (the Haze finish), takes light or dark from `msPrefs.theme`
  like the side pages, and carries `header.top` with the standard `nav.hdr-sw` (Markets `on`, `aria-current="page"`; Charts keeps the id
  `lk-chart` and opens the chosen market on `/pro`). The page's short colour names (`--text`, `--muted`, `--up`, `--down` …) point at the
  shared tokens; no colour is written as a literal. The chart reads its colours from the tokens when it is made (`theme()` in
  `assets/markets.js`). The performance tiles are `.pt`, not `.tile`: the Haze sheet lifts every `.tile` like a card. The live line sits
  in the header beside the switch and is hidden up to 600 px, as on the Edge lab. Checked in light and dark at 1440 px and 390 px.
- **One currency at a time** (10 Dec 2026, owner: "i dont want cross currencies i want one currency only and the stats and fundamentals
  about them"): the list no longer holds pairs. It shows **Major currencies** (USD, EUR, GBP, JPY, AUD, NZD, CAD, CHF) and **Other
  currencies** (MXN, ZAR, SEK, NOK, SGD, HKD, CNH, TRY, PLN), then metals, indices, crypto and energy. A currency is drawn as an
  **equal-weight index** of its value against the major currencies (itself left out: seven for a major, eight for the others), built
  in the browser from the dollar pairs' candles (`pairBars`, `buildIdx`, `indexBars` in `assets/markets.js`); **100 = its close at the
  end of 2019** (the monthly candle that starts before 25 Dec 2019, `idxBase`). The open and close are exact; the high and low are
  estimates (the currency's own extreme against the basket's closes; for the dollar, the basket's extremes), and the page says so where
  it uses them. Every card reads the index: price, chart, performance, trend, levels, history, the reading, the macro check. The hero's
  three tiles become its dollar pair (EUR/USD for the dollar) and the major it did best and worst against over a month (`crossMoves`).
  The live price is the index from the pairs' last one-minute closes, every 30 seconds (the desk's stream carries one market a
  connection). Fundamentals, the central bank rate, positioning and the week's events are that currency's only; the rate gap is against
  the dollar. The strategist's call is read for the euro (EUR/USD), the yen (USD/JPY turned round) and the dollar (its index). Distances
  are in percent; "Before you act" says a currency is traded in a pair and puts the stop in its dollar pair's pips. Charts opens the
  currency's dollar pair on /pro. An old `?s=<pair>` address or saved choice opens the pair's non-dollar currency (`legacy`).

## Markets: where each number comes from (10 Dec 2026)
The owner asked for the useful parts of four data sites (a crypto dashboard, a market-data vendor, an open-data API, a crypto
fundamentals explorer). Read on 10 Dec 2026; only one idea fits the page as it is: the crypto dashboard states its sources and how
fresh each one is. `markets.html` now has a folded panel above the footer, "Where each number comes from, and how fresh it is": the
live quote (OANDA stream, crypto from Kraken), candles, central bank rates (BIS, read about hourly), official US numbers (FRED), COT
(weekly, a few days old) and the calendar and the strategist's read. Test: `tests/markets-sources.test.mjs`. Not adopted, with
reasons: the vendor's free plan is 20 calls a day with a key and its terms bar displaying the data (its cheapest licence that could
is not free); the crypto fundamentals explorer's REST API is a custom-priced plan, and its free tier is CSV, Sheets and an assistant
connector (nothing a Worker can call); the open-data API needs a key and its free-plan limits and display terms could not be
read (its pages draw in the browser; only its endpoint list was readable), and what it offers (rates, market status, news, calendar)
the page already has from OANDA, BIS, FRED and the council's calendar.

## Markets: what the options market expects (11 Dec 2026)
Owner: "use all data available to improve markets" and "use CondorEdge MCP as well". CondorEdge's site lists its options-surface
feeds as keyless (zero-auth) and its terms of use ask for the source to be credited; its MCP server is keyless for 3 calls a day and
15 with a free account, too few for a page, so the job reads the same data from the keyless feeds instead. `council/options-vol.mjs`
(every 6th loop round, a file under 55 minutes old is kept, one feed at a time with a pause) reads 18 of them and writes
`macro/options.json`: per Markets key the at-the-money implied volatility, the 25-delta risk reversal as call minus put (a minus sign
means puts cost more; the index feed gives put minus call and is turned round), the tenor, the feed's own time and its basis (quotes,
end-of-day settlement, or CondorEdge's model for FX). Covered: EUR, GBP, JPY, AUD, CAD (through their dollar pair), gold, silver,
copper, WTI, Brent, natural gas, S&P 500, Nasdaq 100, Russell 2000, Bitcoin, Ether, Solana, XRP. **Trap**: an FX pair the feed does not
support (NZD, CHF, NOK, SEK, MXN) silently answers with EUR/USD data, so `distil` drops an answer whose pair is not the one asked for.
The index and crypto answers are 1-4 MB; only a few fields are kept (the file is about 4 KB).
`markets.html` has a card, "What the options market expects" (`#opcard`, hidden until there is data; members only, because the
file loads with the council's): the expected day (implied volatility over the square root of 252), the options against the last 20
days' realised volatility from the page's own candles (rougher / calmer / level, at 1.25 and 0.8), and which side costs more (the
risk reversal over the implied volatility, lines at 5 % and 15 %; for a currency whose pair has the dollar first the sign is turned
round). It says which feed, its time and its basis, links the source, and says "not advice and not a tested edge". Open question for
the owner: the terms say data is for "professional and educational use" with credit; public display is not mentioned either way, and
a "commercial verification" tier exists, so this stays behind sign-in and credited. Tests: `tests/options-vol.test.mjs`. Not used:
EODHD (free plan 20 calls a day; its terms bar display), Financial Modeling Prep (its key did not reach this session; its terms
could not be read).

## Markets: headlines for each market (11 Dec 2026)
Owner: "each market should have headlines, important news of the chosen coin", and "use the full functionality of the 3 API". What
each could really give, tried on 11 Dec: **EODHD** has a news endpoint, but a call costs 5 of the free plan's 20 a day (four searches
a day for ~40 markets), its key lives in the owner's environment and not in the repository's secrets, and its terms bar displaying the
data; **Financial Modeling Prep**'s key did not reach this session, so its news could not be tried; **CondorEdge** has no news
(its options feeds are the card above). So the headlines come from sources the desk can run every hour for nothing.
`council/market-news.mjs` (round 4 of every 6, kept 25 minutes) pools the last three days of the FT, CNBC, MarketWatch, BBC, Guardian
and FXStreet feeds (`PRESS` in `council/macro.mjs`), the Fed, ECB, Bank of Japan, Bank of England, RBA and Bank of Canada feeds, CoinDesk,
Cointelegraph, Decrypt and OilPrice, and Finnhub's forex, general and crypto news when the loop holds `FINNHUB_KEY` (owner decision
68). A story is filed under every market whose name or driver its TITLE mentions (`TAGS`: "bullion", "OPEC", "Lagarde", "ECB" and so
on, whole words only, so "Goldman" is not gold); at most six a market, two an outlet, one row a story. A market the feeds leave short
(under three) gets GDELT's keyless news search (`GQ`, up to 24 searches a run, 5.2 s apart; a refusal ends the round). Written to
`macro/market-news.json`; a source that fails is skipped (named in `sources`); under 30 stories in all keeps the last file.
`markets.html` has a "Headlines" card (`#nwcard`, members only like the council's other files): title (a link to the outlet, new tab),
outlet and age, and a line that the desk does not read, score or trade on headlines. A market with none says so. Not verified from the
build machine (its network allows few hosts): the live feeds themselves; the filing, the window, the caps and the GDELT fallback are
tested offline (`tests/market-news.test.mjs`), and the first loop run's `sources` line shows which feeds answered.

## Markets: what each market moves with (11 Dec 2026)
`council/correlations.mjs` (round 2 of every 6; reads files only, no fetch; a file under 20 hours old is kept) correlates the daily moves of
every market the page lists with every other, over the last 60 days and the last 250, from the council's own daily candles
(council-data `research/daily/<key>.json`, kept up to date by `daily-cache.yml`). A currency is its value in dollars (its dollar pair,
turned round where the dollar comes first). A market is not compared with its own family (equity indices, the four precious metals, the
two crudes), which would only list its twin. Written to `macro/correlations.json`: per market up to three that move with it and three
against it (a correlation of 0.3 or more either way) over 60 days, the 250-day figure beside each. A market with no daily file (crypto, and
the dollar, which has no pair) has no entry. Checked on the real files on 11 Dec: the euro with sterling and the Swedish krona, gold with
copper and the Australian market and against crude oil, the yen against the Japanese and US stock indices. `markets.html` has a card,
"What <market> moves with" (`#crcard`, members only like the other council files): two lists, each name a link to that market, the
60-day figure and the year beside it, and a line that moving together is not one causing the other. A market with a file but no clear link
says so. Test: `tests/correlations.test.mjs`.

## Markets: the backdrop (11 Dec 2026)
(24 Dec 2026: the dollar, curve and liquidity feeds and every feed's own day / week change are no longer read; see "Markets: three readings of the backdrop stood still".)
Owner: "use the full functionality of the 3 API ... it was hard to get the API so make sure u use it to the fullest". **CondorEdge** is
the one of the three that can be used in full and for nothing. `council/backdrop.mjs` (round 5 of every 6, kept 55 minutes) reads ten of
its keyless macro feeds (`/api/canonical/*`, one shape: name, value, regime, change_1d, change_1w, interpretation): the Fed's rate
pricing, the 10Y-2Y curve, the dollar, 5-year breakeven inflation, global risk appetite, US breadth, the VIX, the equity risk premium,
BBB credit spreads and global central bank liquidity; and makes ONE call a day (at most every 11 hours; the keyless allowance is
limited per day) to its MCP server (`POST /api/mcp`, Streamable HTTP, no key, `initialize` then `tools/call`) for
`central_bank_probabilities` with bank ALL: the next three meetings of ten central banks with the futures curve's cut / hold / hike odds.
Seven map to Markets currencies (Fed, ECB, BoE, BoJ, BoC, RBA, Bank of Mexico). Written to `macro/backdrop.json`. The page's "The backdrop"
card (`#bdcard`, members only) shows, for a currency, its bank (rate, theme, the next three meetings' odds) and for every market the
readings that sit around it (`bdPick`: the dollar and the Fed for currencies; the Fed, dollar, inflation and risk for metals; risk, VIX,
breadth, equity risk premium and credit for the US indices; liquidity, risk, dollar and the Fed for crypto), each credited to CondorEdge.
The MCP server has 45 tools; the others (market wrap, correlation matrix, economic calendar, futures positioning, commodity and crypto
dashboards, surprise map, signal engine) need more than the keyless 3 calls a day. A free CondorEdge account is 15 calls a day (an OAuth
sign-in or a `ce_free_*` key): with that key as a repository secret the job could read several of them each day; not done, no key.
**EODHD** (free plan, key works through the environment's proxy only): a call to its sentiment endpoint costs 5 of the plan's calls per
market (6 markets cost 30 of the one-time 500 bonus), the plan allows 20 calls a day, and its terms bar displaying the data: not used on
the page. **FMP**'s key did not reach the session. Tests: `tests/backdrop.test.mjs`.

## Markets: what drives each one in particular (11 Dec 2026)
Owner: "keep looking on internet stuff that got effects in each currency differently and add to the markets". A card after the backdrop
(`#drcard`, grid area `drv`) names, for a currency, gold, silver, copper, platinum or crude, the two to four markets the standard
references tie to it, and reads how it has really moved with each: the correlation of daily moves over the last 60 days and the
driver's change over 21 trading days, with a word (moving as expected, moving the opposite way lately, not linked lately, judged
against the sign the link is expected to have). The map is `DRV` in `assets/markets.js`: Australian dollar with copper, gold, stocks and
its home index; Canadian dollar with WTI and US stocks; krone with Brent; yen and franc against stocks, with gold; rand with gold and
platinum; yuan with copper; peso with stocks and crude; and so on. It is a plain choice from published sources (Saxo's and CME's
commodity-currency guides, among others), not a tested rule: the page says a link can fade for months. Dairy for the New Zealand dollar
and yield gaps for the yen have no keyless daily series here, so they stay in the written profile (`PROF`). Public candles through
`/md/bars` only: no council file, so guests see it too. Added later the same day: bitcoin (with the Nasdaq, the dollar, gold), ether, Solana and XRP (with bitcoin and ether), and the Nasdaq and S&P 500 (with bitcoin or copper, and the yen). Pegged currencies (HKD, SGD), the lira and the other indices get no card.
Tests: `tests/drivers.test.mjs`.

Then ("I need more individual currency drivers"): every currency now has four to six drivers, not two or three (`DRV`). New series: the
US 2- and 10-year bonds, German Bunds and UK gilts (CFD prices, so a price that rises is a yield that falls and the expected signs run
the other way: the yen and euro with US bond prices, the dollar against them), China 50, Singapore 30, Swiss 20 and India 50, plus
gas, the Dow, Brent beside WTI, and palladium. Those without a page of their own are named in `DX` and shown without a link. The card
opens with "N of M usual links are holding". Soybeans, wheat, corn and sugar are in `DX` for later; dairy still has no daily series.

## Markets: the country's numbers (11 Dec 2026)
Owner: "I need data that is actually important". Before this, the eight majors had inflation, jobs and growth from the economic
calendar, and every other currency (peso, rand, krona, krone, zloty, yuan, lira, Singapore and Hong Kong dollars) had only its policy
rate. `council/world-data.mjs` (loop round i%6 == 3, kept 20 h, keyless) writes `macro/world.json` for all 17: inflation year on year
(BIS `WS_LONG_CPI`, unit 771, monthly, fresh to the month before last), the real effective exchange rate (BIS `WS_EER`, broad basket,
real, monthly) set against its own ten-year average, the ten-year government yield (FRED, OECD monthly `IRLTLT01<area>M156N`; the
euro's is Germany's) and unemployment (FRED `LRHUTTTT<area>M156S`, `UNRATE` for the US) where FRED has a current series. FRED's own
CPI, GDP and exchange-rate series for these countries stopped in 2024-25 and are not used; the World Bank's API is not reachable from
the build machine, so no annual series either. The page (`worldTiles` in `assets/markets.js`) adds tiles to each currency's
Fundamentals: inflation (only where the calendar gave none), the real policy rate (rate less inflation), dear or cheap (the real
effective rate against its ten-year mean; within 2.5 % is "near fair value"), the ten-year yield against the US one, and
unemployment (only where the calendar gave none). Members only (council data). Dairy, current accounts, reserves and debt stay out:
no keyless monthly source found. Tests: `tests/world-data.test.mjs`.

## Markets: the crucial numbers (11 Dec 2026)
Owner: "I want crucial data for each one". `council/crucial.mjs` (loop round i%6 == 0, kept 5 h, keyless) reads 17 FRED series, each checked
from the build machine on 11 Dec 2026 and current: daily the US 10-year real yield, the 10-year breakeven, the broad dollar, the VIX, the
high-yield and investment-grade credit spreads, the 10-year less 2-year curve and Henry Hub gas; weekly the St. Louis financial stress and
Chicago financial conditions indexes; monthly the IMF's iron ore, copper, aluminium, nickel, wheat and the European and Japanese gas
prices. Per series: the latest value and date, changes over about a week, a month, three months and a year (points for rates, per cent for
prices), and its place in the last year's range. The card (`#kdcard`, grid area `kd`; first put after the backdrop, then moved up the same day to sit right under the hero and the read, because on a phone the page is 14,000 px tall and the card was at 11,000; `KD` in `assets/markets.js`)
gives each market two to four of them with the reason on each line: gold with real yields, inflation expectations, the dollar and stress;
the Australian dollar with iron ore, copper and the VIX; the stock indices with the VIX, credit spreads, the curve, real yields and
financial conditions; the rand with iron ore, copper, the VIX and credit; gas with Henry Hub, Europe's and Japan's price; crypto with the
dollar, real yields, the VIX and financial conditions; every one of the 17 currencies and the metals, crude and indices has a list. The pairing is a plain choice from
standard references, not a tested rule, and the card says so. Members only (council data). Not found keyless: weekly US oil and gas
inventories (EIA's host is not open here and FRED no longer carries them), dairy prices. Tests: `tests/crucial.test.mjs`.

## Markets: who is positioned (11 Dec 2026)
Owner: "more more more". The COT desk (`council/cot.mjs`, the Macro desk's COT tab) covers gold, silver, six currencies and the two US index
futures, with signals and tests. Twelve more markets on the Markets page have a futures contract in the same CFTC reports, so
`council/positioning.mjs` (loop round i%6 == 3, kept 20 h, keyless) writes `macro/positioning.json`: WTI crude (also shown on Brent, with a
note), natural gas, copper, platinum, palladium (disaggregated report, managed money), bitcoin, ether, the peso, the rand, the dollar index,
the Russell 2000 and the Dow (financial futures, leveraged funds). Per market: net position, its share of open interest, its percentile
over three years, the last week's and four weeks' change, 26 weeks of history. It reuses `parseRow` and `features` from `cot.mjs`; it adds no
signal and no test and claims no edge, and the card says so. A contract is accepted only when the report's own contract name matches what
the code is meant to be (`name` in `MARKETS`), so a wrong code shows no card, never another market's numbers. The codes were written from
memory of the CFTC's list and could not be checked from the build machine (the CFTC host is not open there): the first loop run's log line
`positioning: N markets` shows which came back; any missing one shows no card. The card (`#pscard`, grid area `ps`, after the drivers) is
members only (council data). Tests: `tests/positioning.test.mjs`.

First live run of the headlines job (11 Dec 2026, 15:08 UTC; fix the same day): 72 hours of the free feeds gave headlines for only 13 of
the 40 markets (gold, silver, copper, most currencies and stock indices had none); the Guardian, FXStreet and the Bank of Canada answered
403, CoinDesk 429, Finnhub was skipped (no key in that step's environment) and GDELT refused its first search, which ends its round. The
job now also searches Google News' keyless RSS (`fillGnews`, one search a market the feeds left short, at most 34 a run, 1.2 s apart, the
outlet taken from the " - Name" Google puts on a title); GDELT still runs after it for what is left. The page's sources line names both.
Tests: `tests/market-news.test.mjs`.

## Weekly oil and gas inventories (11 Dec 2026)
Owner: "try to find where to get the inventory". Earlier this day they were listed as "not
found keyless": the EIA's release files on `ir.eia.gov` answer "access restricted" outside the release window (Wednesday 10:30 New York for
petroleum, Thursday for gas) and FRED dropped the weekly series. The EIA's own history pages on `www.eia.gov/dnav` do work, keyless, at any
hour: `/dnav/pet/hist/LeafHandler.ashx?n=PET&s=<series>&f=W` and `/dnav/ng/hist/nw2_epg0_swo_r48_bcfw.htm` are HTML tables of every week, a row
a month with up to five (week-ending, value) pairs. `council/inventories.mjs` (loop round i%6 == 0, kept 4 h) reads 11 of them (US crude
stocks, Cushing, gasoline, distillate, the SPR, refinery use, crude production, imports, exports, gasoline demand, and Lower-48 gas in
storage) into `macro/inventories.json`: the latest week, the change on the week and four weeks, a year earlier, and the five-year average for
the same week with the gap to it. The crucial-numbers card merges the file with `crucial.json`: oil leads with crude, Cushing, gasoline and
refinery use, gas with storage, and the Canadian dollar and krone with crude. The sandbox needed `www.eia.gov` allowed (it was added to the
environment's hosts). Checked live on 11 Dec 2026: crude 424.6 million bbl (3.3 below the five-year average), gas 3,811 Bcf (177 above).
Tests: `tests/inventories.test.mjs`.

## Markets: the page in tabs (12 Dec 2026)
Owner: "now the markets i want more organised". The page had grown to about eighteen cards in one column, 14,000 px tall on a phone
(the crucial numbers at 11,000 px). The hero and the reading stay on top; under them a tab bar (`#mk-tabs`, `role="tablist"`, arrow keys,
Home / End) and four tabs, each showing only its own cards (`data-t` on the card; `.grid[data-tab]` and the CSS rule that hides the
others): **Overview** (crucial numbers, chart, plan, the council's read), **Fundamentals** (the country's numbers and rates, the macro
check, drivers, backdrop, positioning), **Technicals** (currency strength, performance, indicators, levels, history), **News** (headlines,
options, correlations). Each tab has its own `grid-template-areas` at desktop, tablet and phone widths, so a hidden card leaves no gap. A
tab is 3,000 to 7,500 px on a phone (it was 14,000): Overview 4,100, Technicals 4,500, News 3,000, Fundamentals 7,400 (the Fundamentals card
alone is 2,200). The choice is kept per viewer (`mkTab` in localStorage) and a saved name that is not a tab is ignored. The cards' draw
functions are unchanged and still draw into hidden cards (the chart uses `autoSize`, so it fits when its tab is shown). **A new card
needs a `data-t`, a grid area and a place in all four templates of its tab at all three widths** (`tests/markets-tabs.test.mjs` checks).
The earlier layout notes in this file (grid areas in one list) are history. Tests: `tests/markets-tabs.test.mjs`.

First live run of the positioning job (12 Dec 2026): nine of the twelve markets came back (crude, gas, copper, platinum, palladium, bitcoin,
ether, the peso, the Dow). The rand, the dollar index and the Russell 2000 returned nothing: the contract name check dropped the rand
(the CFTC writes "SO AFRICAN RAND") and the dollar index ("USD INDEX"), and the Russell's code was wrong (the E-mini is 239742, not
23977A). Fixed from knowledge of the CFTC's list, not checked against the live report (its host is not open from the build machine); when
a code returns rows under a name the check does not accept, the job now logs that name, so the next loop's log says what to change.
Tests: `tests/positioning.test.mjs`.

## Markets: the monitor, and the road to a terminal (12 Dec 2026)
Owner: "goal is to become like bloomberg terminal". The standing goal for the Markets page (and the pages beside it). What a terminal has that
the desk lacks, in the order it is worth building with free data, and where each stands:
1. **Monitor** (done, this section): every market in one table, with the change over a day, week, month, three months, the year so far and a
   year, the 52-week range, the trend and a 40-day chart; heat-coloured, sortable, a click opens the market.
2. **Command bar** (next): one keyboard-first box ("gold", "eurusd", "eco", "cal", "curve"): jump to a market or a view with no pointing.
3. **Heat map** by group and **movers** (biggest changes today, this week).
4. **Economic calendar for every currency** as its own view (the council already keeps the calendar; it is only shown inside each currency).
5. **Rates monitor**: central bank rates, 2- and 10-year yields, curves and spreads for the countries the page covers (BIS, FRED, the council).
6. **Top news** across markets (the headline job already files 38 markets) with a market filter.
7. **Watchlists and alerts**: a member's own list of markets and price or change alerts, kept per member.
8. **Multi-panel workspace**: two or three views side by side (monitor, chart, news), saved per member.
Not available free and not to be faked: real-time depth, company fundamentals and estimates, credit and loan data, messaging.
The monitor (`#mk-mon`, mode switch `#mode-one` / `#mode-mon` in the top bar, `?view=monitor`): `monStats` reads 300 daily candles of each
market (`bars(k, '1d', 300)`, five at a time, drawn as they arrive; the 17 currency indexes share the pairs' candles), the 52-week range is
the last 252 candles and the trend arrow compares the 50- and 200-day averages. A currency row is its index against the other majors, not a
pair. Sorting: a first click on a heading sorts high to low (Market: A to Z), a second reverses, a third returns to the groups. Public data
only, so guests see it. Tests: `tests/markets-monitor.test.mjs`.

## Markets: the command bar (12 Dec 2026, step 2 of the road to a terminal)
"/" (when no field has the focus) or Ctrl+K / Cmd+K opens a box on the Markets page, as a terminal's command line does; the "Jump to…" button beside the
view switch does the same. Type a market ("gold", "eurusd", "btc", "oil", "nasdaq": names, codes, a trader's word, or an old pair link), a view
("monitor", "news", "levels", "options", "positioning": the tab that holds it) or a place ("pro", "macro", "cal"), move with the arrow keys, Enter goes, Escape closes
and gives the focus back. Matching is `cmdFind` in `assets/markets.js` (pure; `CMD_ALIAS` and `CMD_VIEWS` are its tables), up to eight results, an empty box lists the
views. Markup: `#cmd` dialog with a combobox and a listbox. Test: `tests/markets-command-bar.test.mjs`. Next on the road: heat map and movers, a calendar
of all currencies, a rates monitor, top news across markets, watchlists and alerts, a multi-panel workspace.

## Markets: the movers (12 Dec 2026, step 3 of the road to a terminal)
Above the monitor's table: the five markets that rose most and the five that fell most (`monMovers`, pure; `drawMovers`, chips that open the market). The period follows the sorted
column when it is a change column (1D, 1W, 1M, 3M, YTD, 1Y), 1D otherwise; markets that did not move are left out and nothing shows before six markets have loaded. The table's own
heat colouring is the heat map. Test: `tests/markets-monitor.test.mjs`. Next: a calendar of all currencies, a rates monitor, top news across markets, watchlists and alerts, a multi-panel workspace.

## Markets: the economic calendar (12 Dec 2026, step 4 of the road to a terminal)
Under the monitor's table: every currency's releases in one list (`calAll`, pure; `drawCal`). It reads `macro/cache.json` `cal`, the weekly Forex Factory feed the macro job
already keeps (no new job, no new host): the next seven days by day with time, currency, name, forecast and previous, and what was released in the last two days with its
actual. "High impact" (default) or "High and medium". At the weekend the next week's list is not published yet, so the card says so. The command bar's "cal" and "eco" open it.
The same pass fixed a bug from the monitor: its state object was also called `MON`, the month names, so every date read "undefined" for the month (now `MONS`).
Test: `tests/markets-monitor.test.mjs`. Next: a rates monitor, top news across markets, watchlists and alerts, a multi-panel workspace.

## Markets: the rates monitor (12 Dec 2026, step 5 of the road to a terminal)
On the monitor, above the calendar: one row for every currency with its policy rate, the change over a year, the ten-year yield, the yield less the policy rate (the slope), inflation and
the real policy rate (rate less inflation), highest rate first (`ratesMon`, pure; `drawRates`). Built from `macro/cbrates.json` and `macro/world.json` already on the page; a row opens the
currency. The command bar's "rates", "yields" and "inflation" open it. Test: `tests/markets-monitor.test.mjs`. Next: top news across markets, watchlists and alerts, a multi-panel workspace.

## Markets: top news across markets (12 Dec 2026, step 6 of the road to a terminal)
On the monitor, above the rates: the fifteen top stories of every market's headlines (`macro/market-news.json`, already read by the page). `newsAll` (pure) lists a story once
with every market it names, the widest first (a story that touches several markets matters more) and then the newest; each market is a button that opens it. The command bar's
"wire", "top" and "stories" open it. Test: `tests/markets-monitor.test.mjs`. Next: watchlists and alerts, a multi-panel workspace.

## Markets: the watchlist (12 Dec 2026, step 7 of the road to a terminal)
A star beside each market's name puts it in the viewer's own watchlist (`localStorage` `mkWatch`, up to 60 markets, never sent anywhere; `watchParse` drops anything unknown). The list shows
first in the sidebar ("Your watchlist"), and the monitor has an "All markets / My watchlist" switch (an empty list says how to add one). The command bar's "watchlist", "watch" and
"favourites" open the monitor on it. `tests/markets.test.mjs` and `tests/markets-monitor.test.mjs` now allow `mkWatch` among the few keys the page keeps. Next: price alerts, a multi-panel workspace.

## Markets: price alerts (12 Dec 2026, step 8 of the road to a terminal)
In the market's top card: "Price alert", at or above / at or below a price, "Set alert". Up to 20 alerts, kept in the browser only (`localStorage` `mkAlerts`, never sent anywhere;
`alertParse` drops bad entries, `alertHit` is the rule). They are checked while the page is open: the open market on every tick (`paintQuote`), the other markets about once a minute
from their latest one-minute candle (`alertPoll`; a currency's index is only checked while it is open, because it is built from seven pairs). A fired alert shows in a banner at the top
(with "Open") and is removed. No push or e-mail: that needs a server and a member's address, which is the owner's decision. Test: `tests/markets-monitor.test.mjs`. Next: a multi-panel workspace.

## Markets: the panels (12 Dec 2026, step 9 of the road to a terminal, the last)
A third view beside "One market" and "Monitor": "Panels", four panels side by side (two by two on a laptop, one column on a phone), each on a market of its own choosing from a list
inside the panel: price, change, a 120-day line, the 1-week / 1-month / 3-month / year-to-date changes, the 52-week range, the trend, the latest headline and the next high-impact release
of the market's currency; "Open" goes to the market. The four are kept in the browser (`mkPanels`) and start with the open market, gold, the euro and the Nasdaq. `?view=panels`;
command bar: "panels", "workspace". `panelDefaults` and `panelLine` are pure. Test: `tests/markets-monitor.test.mjs`.
**The roadmap above is now built**: monitor, command bar, movers, calendar, rates, top news, watchlist, alerts and panels (PRs 1659 to this one). Not built, and why: push or e-mail alerts
(needs a server and a member's address: the owner's decision), a live bond-price curve and futures curves (no keyless source of the prices), a per-minute server watchlist.

## Markets: the market regime (12 Dec 2026, owner: "More features like bloomberg terminal, make sure it's critical features or info that help decision making")
On the monitor, above the top news: the few numbers that say whether markets are calm or stressed, from `macro/crucial.json` (each carries its one-year percentile). `regimeRead` (pure) takes
the average percentile of the VIX, the high-yield credit spread and the St. Louis stress index: 80 and over "Stressed", 60 "Nervous", 30 "Normal", below "Calm", each with one plain sentence about
what it means for size and swings. Nine rows follow (VIX, high-yield and investment-grade spreads, financial stress, financial conditions, the broad dollar, the 10-year real yield, the
inflation priced in, the 10-year less 2-year curve), each with its value and a bar for where today sits in the year's range. The dollar, real yield and curve are shown, not judged good or bad.
Command bar: "regime", "risk", "vix", "credit". Test: `tests/markets-monitor.test.mjs`. This batch's other parts: the position-size planner, the correlation matrix and the volatility column.

## Markets: the risk planner (12 Dec 2026, owner: features that help decisions)
In the market's top card, a folded "Risk planner": account, the share of it to risk, entry (the last price when empty), **stop (required)** and an optional target. It answers how many units to buy
or sell, what is lost if the stop is hit, the stop distance in price and percent, the stop against a normal day's move (14-day average range: under half a day "tight", over three "wide"), the position
value as a share of the account (above 100 % it says the trade needs leverage), the 1R, 2R and 3R prices and the reward against the risk of the target. A trade cannot be sized without a stop
(CLAUDE.md rule 1). A currency is an index that cannot be bought, so there the card says to size the pair on Charts Pro. Only the account and the risk share are kept in the browser (`mkRisk`).
`riskCalc` is pure; test: `tests/markets-monitor.test.mjs`. A planning aid on paper and demo accounts, never an order.

## Markets: what moves together, and the typical day (12 Dec 2026, owner: features that help decisions)
Two additions on the monitor, both from the daily candles the monitor already loads (kept in `MONS.ser`, 260 days a market).
- **Typical day** (a column): the average daily move of the last 20 days (`v20`, absolute close-to-close change) with a mark when it is 1.3 times the year's usual or more (hot, ▲) or 0.7 or less
  (quiet, ▼); sortable. Use it to size: a market with a typical day of 3 % needs a smaller position than one with 0.3 %.
- **What moves together** (`corrMatrix`, `corrPairs`, pure): the correlation of daily returns over the last 60 days both markets traded, for the watchlist when it holds three or more markets, else a default eight
  (gold, euro, yen, pound, Nasdaq 100, S&P 500, Bitcoin, WTI). Two sentences name the pairs that move together (0.7 or more: "holding both is mostly one bet") and opposite (-0.4 or less: they offset). Past behaviour, not a forecast.
Also: the regime list's class was renamed `rgl` because `.rg` is the monitor's 52-week bar. Test: `tests/markets-monitor.test.mjs`.

## Markets: the Now strip (13 Dec 2026, owner: features that help decisions)
In the market's top card, above the risk planner: one or two lines of timing. **Sessions** (`sessionNow`, pure, with each city's own clock so summer time is right): Sydney, Tokyo, London and New York
open 08:00 to 17:00 local (Tokyo 09:00 to 18:00); the line says which are open, calls London with New York "the most liquid hours of the day", a lone session "quieter", none "thin trading, wide spreads", and says the forex
week is closed from Friday 22:00 UTC to Sunday 22:00 UTC. Crypto says it trades around the clock. **Next release** (`nextEvent`, pure): the soonest high-impact release in the next 24 hours for the market's
currencies (from `macro/cache.json` `cal`, the same calendar as the monitor's), with a countdown; under two hours it adds that prices often jump and spreads widen so many traders stand aside, and shows in the
down colour. Redrawn every minute. Test: `tests/markets-monitor.test.mjs`.

## Markets: Before you act, with how busy it is and the mood (13 Dec 2026, owner: features that help decisions)
The "Before you act" card (stop, room to the next level, spread, event risk) gained two rows: **How busy it is** (the last 20 days' average daily move against the year's usual, from `monStats`: 1.3 times or more "busier:
expect wider swings, so a smaller size or a wider stop keeps the loss the same", 0.7 or less "quieter ... often end with a bigger one") and **Market mood** (the regime read, for members, from `regimeRead`). Test:
`tests/markets-monitor.test.mjs`.

## Markets: what stands out (13 Dec 2026, owner: "keep improving", decision-critical features)
On the monitor, above the movers: a scan of every market for what is worth a look today (`standOut`, pure), strongest first, up to ten, each a button that opens the market. Five kinds, each from the daily
candles the monitor loads: an **outsized move** (today's change at least 2.5 times the market's own typical day and at least 0.4 %), a market **at the top or bottom of its 52-week range** (97 % or 3 %), a
**busy spell** (the last 20 days at least 1.6 times the year's usual), and a **fresh trend flip** (the 50-day average crossed the 200-day in the last ten candles; `tr10` in `monStats`). When nothing
qualifies it says so. Command bar: "scan", "unusual", "signals". Test: `tests/markets-monitor.test.mjs`. No coloured side stripes: a small dot marks the kind.

## Markets: my trade ideas (13 Dec 2026, owner: "keep improving", decision-critical features)
The risk planner gained "Save as an idea" (only when it has a stop, so every idea has one): the market, side, entry, stop, target (optional) and units go into the viewer's browser
(`localStorage` `mkIdeas`, up to 20, never sent anywhere; `ideaParse` drops anything with a stop on the wrong side). The monitor's "My trade ideas" table follows each in **R**, the multiple of the
risk taken (1 R is the stop distance): +1 R is a gain as big as the loss at the stop. `ideaStatus` (pure) judges an idea on the latest price and on the daily closes since it was saved, in order, so a close
through the stop (-1 R, "Stop reached") or the target (its R, "Target reached") counts, the first one winning; the text says it is not judged on every tick in between. A row opens the market, the cross removes the idea.
Command bar: "ideas", "blotter", "journal". Paper and demo planning log, never an order. Test: `tests/markets-monitor.test.mjs`.
- **Markets: the day's range, forecast** (13 Dec 2026, owner: "do your best", after the Nasdaq time and behaviour study in the session of 10-13 Dec):
  the plan section ("Before you act") has a card "Today's expected range" (or "Expected range of the next full day" when the market's last
  candle is a complete day). `rangeFit(D, now)` in `assets/markets.js` fits, on the market's own daily candles (a year or more, holidays and
  flat candles left out), the log range of a day against the log range of the day before and the mean of the last 5 and the last 22 days
  (least squares, no weekday terms), and reports the forecast, a usual band (one residual sd), how far from the open a stop would have
  needed to sit to be hit on 1 day in 4 and 1 day in 10 (that market's own record, in units of the forecast), how much of the day's range is
  already done, and how often the first box's stop (1.5 x the 14-day ATR) would have been hit. A candle younger than a day is today's: it
  is left out of the fit. For a currency index the figures are percentages. What backs it: on the Nasdaq 100, fitted on 2007-2019 and scored
  on 2020 onwards, the same model explained about 29 % of the next day's log range (out of sample), typical error a third; "the same as
  yesterday" scored below a constant. Stops sized to the forecast kept the stop-out rate even across calm, middle and wild days (28 / 27 /
  20 %) where a fixed stop did not (16 / 25 / 34 %). **A planning aid, not a signal**: it says how big a day to expect, never which way.
  Test: `tests/markets.test.mjs` "the range forecast" (synthetic days with known persistence).

## Markets: today in four lines (13 Dec 2026, owner: "keep going", decision-critical features)
The top of the monitor says in four lines what to know first: **Mood** (the regime word and sentence, for members), **Next 24 hours** (the next three high-impact releases of any currency from the
calendar on the page, releases of one currency at the same minute grouped, `briefEvents`, pure, with a countdown), **Stands out** (the three strongest from the scan) and **Yours** (open trade ideas and ones at
their stop or target, price alerts and watchlist markets). It reuses the cards below it, so nothing new is fetched. Command bar: "brief", "today", "morning". Test: `tests/markets-monitor.test.mjs`.

## Markets: open to every visitor (15 Dec 2026, owner: "Markets should be available for all users")
- `/markets` always answered without a sign-in, but a guest had no way to it: the Desk hides its header switch from the public role and
  the Markets page hid its own switch until sign-in. Now the guest page (`#v-guest`) opens with a "Markets" and a "Charts" link
  (`.g-places`), and the Markets header switch shows to everyone with Desk, Charts and Markets; Macro, ChronosTrade and Profile stay
  members' only (`data-mx-members`, set by `assets/mx-nav.js`); Live stays the owner's.
- No permission gates Markets (there is no `markets` key in `MS_PERM_KEYS`). What is still members' only is the council's own files
  behind `/cdata` (a guest's cards say "Members see more here"): candles, quotes, the monitor, movers, regime, risk planner, alerts,
  watchlist and trade ideas (kept in the browser) all work for a guest. Opening the council's files to guests is the owner's decision.
- Test: `tests/markets.test.mjs`. Checked at 1366 and 390 px as a guest: three places in the switch, no overflow, no page error.

## Markets: 44 px taps on a touch screen (15 Dec 2026)
A sitewide audit at 390 px (owner and guest, mocked data) found the Markets view, range and alert buttons at 29 px and the "Open in Charts Pro" link at 17 px. On `pointer: coarse` they are 44 px high now. The other flags of that audit were checked and left: the Edge lab's wide table already sits in a scrolling wrapper, ChronosTrade's quick-start row is a deliberate sideways strip on a phone, and the Desk's chart-settings block is in the hidden charts view.

## Markets: US economy, the yield curve, the currency heatmap and exports (22 Dec 2026, owner: "Improve Markets and Macro")
The owner sent a free terminal's feature list as the example. Taken from it: a Treasury curve with its inversions marked, the Fed's series, a currency
matrix, exports and short commands. None of its code was used (what it holds is a small text screen with stock and crypto quotes). Left out: a "dark
pool" estimate and a "hype" score, which would be made-up numbers on our data.
- **Data**: `council/us-economy.mjs` writes `macro/us-economy.json` (`markets-jobs.sh`, round 2 of 6, a file younger than five hours is kept) from FRED's
  keyless CSV: eleven Treasury maturities (latest, a month and a year before), the Fed's range and its last move, thirteen releases with two years of history,
  and the Sahm reading. **Changes are matched by date, never by position**: October 2025's CPI was never published, and counting twelve rows back is a month out.
  The figures are the latest revised ones; first prints are the Red folder study's.
- **Display**: `assets/us-economy.js` + `.css`, one drawing for two pages: the Monitor (`#mon-us`) and the Macro desk (`#s-econ`). Change it once.
- **Currency heatmap** (`#mon-fx`, `fxCross`): each major against each other one over a day, a week, a month or three, strongest first, or the rates themselves
  (kept in `mkFxh`). A Monitor view only: the market picker keeps one currency at a time, as the owner asked.
- **Exports**: beside the CSV, the visible rows as JSON and as tab-separated text for a spreadsheet's clipboard. A missing number is empty / null, never 0.
- **Command bar**: `curve`, `fed`, `treas`, `econ`, `cpi`, `nfp`…, `heat`, `fx`…, and `export` go to these.
- **Fixed**: "What it moves with" had not been drawn since the Monitor's matrix arrived: both functions were called `drawCorr`, and the second replaced the first.
  The matrix is `drawCorrMx` now, and a test refuses two functions of one name in `assets/markets.js`.
- Tests: `tests/us-economy.test.mjs`, `tests/markets-heatmap-export.test.mjs`; browser: `scripts/audit/markets-macro-economy.cjs` (both pages, 1366 and 390).

## The Desk bot: a paper bot on the Desk (22 Dec 2026, owner: "See how this bot is made and replicate and add to the desk", a link to an open-source trading bot)
Written here from that project's published ideas; its licence is copyleft and this repository is public, so **no line of it is copied**.
- **One engine**, `assets/desk-bot.js` (`MXBot`): strategies that only read candles, a stop on every trade that only moves toward the price, a profit ladder by time held,
  a trail, trade slots, and protections (cooldown, losing stops, a losing market, a fall from the peak). `advance(state, bars)` is the backtest, the running bot and
  a member's own try, so they cannot follow different rules; a test carries it candle by candle and compares.
- **The running bot**: `council/paper-bot.mjs` (every 2nd round, in `markets-jobs.sh`) writes `bot/state.json`. Paper only: it knows no account and sends nothing. It
  is no part of the council, ICT or Obsidian. A missing market makes the whole round wait; an unreadable record stops the job, it is never started afresh.
- **The page**: `#bot` in the desks' switch (permission `desks`), `assets/desk-bot-ui.js` + `.css`, loaded at the first visit (`msDeskLoad('ms-bot-scripts')`).
- **What its settings did since 2020**: lost 20 % (`research/edge/desk-bot`, rules written first, run once). The page says so above everything it claims; keep it there.
- Tests: `tests/desk-bot.test.mjs`; browser: `scripts/audit/desk-bot.cjs` (also the tester's stress test).

## Home counts Obsidian's open trades, and never answers before they are read (23 Dec 2026, owner: "Start second batch")
- **What was wrong**: for an account that may see Obsidian, Home said "Nothing closed today" for about 15 s (the file arrived, nothing redrew), and "No trade of ours is open" at all
  times: only the closed trades were read from Obsidian.
- **Now**: `window.msHomeLive()` (`#ms-ps-js`) gives Home its open list: Obsidian's open forward trades (`MS_OBS_OPEN`), then the council's own and the shadow records. It is null while
  `MS_OBS_WAIT` is set, and Home says it is still reading. `#ms-obs-js` reads the file at once on Home, redraws, and reads again every 4 minutes. After 15 s, or when the file cannot be read,
  Home goes on without it. The floating result is the desk file's own. Obsidian rows open `#obsidian`. The Council's panes keep `MS_LIVE` / `FLOAT`: they are about the council's own systems.
- **A member without the charts** has This week beside the answer from 1100 px, where the gold chart is for the others.
- **Sign-in card**: no backtest figure and no "crypto scalping"; the two boxes hide when nothing is open and the last trade is over a week old (`msGateProof().quiet`).
- Tests: `tests/home-obsidian.test.mjs`.

## The Council calendar shows Obsidian's closed trades (23 Dec 2026)
- The calendar counted the council's own systems only, so it was empty from 4 Dec, when the council became Obsidian. An account that may see Obsidian now has a third choice, "Obsidian", and
  opens on it: the closed forward trades (`window.msObsCal`, `MS_OBS_CAL`) by day, before costs. "Main systems" and "+ Shadow" are unchanged, and the other accounts see what they saw.
- The rows carry market, side and prices, never the rule. They do not open the trade viewer, which holds the council's own trades. NAS100 counts under "NQ".
- Nothing is drawn before the file is read, so an old figure never shows first. Tests: `tests/home-obsidian.test.mjs`.

## Rough edges: the closed Live page, the week card, one button (23 Dec 2026)
- `/live` for anyone but the owner was one line that told a signed-in member to sign in. It is a short page now: a member is sent to their Profile, a guest to the desk, and the owner is told when
  the settings could not be read.
- Home's week card: the days left of the week fill the row (it kept five columns), day names stay on one line, dates in words, no money-advice letters among the headlines, and no Macro desk link
  for an account without that desk.
- Users: "Try again" has the site's button style.

## Obsidian's small file for Home (23 Dec 2026)
Home, the header's open trades and the Council calendar read `obsidian/home.json` in place of `obsidian/desk.json` (about 12 KB compressed against 300 KB, on every visit and every four minutes).
The file does not exist on council-data: `/cdata` makes it from the desk file on each read (`home` in `api/_obscut.js`): forward trades only, each with its stop, no rule. The same people may
read it as the desk file. The Obsidian page itself still reads the desk file. Test: `tests/obsidian-trades-only.test.mjs`.

## Desk details: the menu's mark, the Council calendar's room, dates in words (23 Dec 2026)
- On ICT, Mosha, Engulfing and MSNR the menu's "Obsidian" was marked by a white box around the word: the Desk's rule for a place that is not the current one was as strong as the mark's rule
  (`assets/mx-header-refinement.css`). It is the same pill as elsewhere now.
- Council overview: the calendar has the wider column, and "Open Obsidian" stays inside its card.
- ICT's replay start and the Mosha records' times are written in words ("20 Nov, 01:22 UTC").

## Council, This week: running systems first; the Edge finder's one wording (23 Dec 2026)
- Edge decay lists and counts the systems that still take trades; the stopped ones are folded under "N stopped systems, record kept". The Coach's reading and "Decisions waiting" are unchanged.
- The Edge finder had a row called "-1": Gold momentum pullback recorded the daily trend as a sign. It is read as with / against the trade like the others, so its trades join those rows.
- `/live` told the owner to sign in when the settings could not be read and the account answer came later than the settings' one. It waits for the page's scripts now.

## Council, This week: Obsidian's own figure (23 Dec 2026)
The weekly report's figures left out Obsidian, what the council has traded since 4 Dec. For an account that may see it, "Obsidian, before costs" (forward trades closed in that week) is the first
figure, and the "Live book" is named "Older council systems". The shadow book's tile goes for those accounts; it stays under "Paper P&L by system". Others see the page as before. `obsWeek` in
`#ms-wk-js`; test `tests/week-report.test.mjs`.

## Council, Systems: old systems folded, the broker connection in words (23 Dec 2026)
"Which systems trade live" keeps its "Now" line in view and folds how it stood before 4 December and the financing note. The cTrader mirror's "not configured: CTRADER_CLIENT_ID, …" reads
"Not connected: …" (`mirrorWords`; a message it does not know stays as written). Test: `tests/council-plain.test.mjs`.

## Markets: when the prices fail, the rest still shows (23 Dec 2026)
When a market's candles did not load, the page also left its news, fundamentals, crucial numbers, macro read and positioning blank, though none of them needs a price. They are drawn now, and the six
cards that do need prices say so (`noPx` in `assets/markets.js`). Test: `tests/markets-no-price.test.mjs`.

## Markets monitor: a full year behind every market (23 Dec 2026)
Metals, indices and energy had no YTD, 1Y or 52-week figures in the Monitor and Panels: 300 daily candles hold about 50 Sunday stubs that are dropped, so the history began on 7 January. `MON_N` = 420
in `assets/markets.js`. Also: dates in words, "Retry unavailable markets" only when one is unavailable, the US release first when two share a minute. Test: `tests/markets-monitor.test.mjs`.

## The guest page tells an old trade from a running one (23 Dec 2026)
The guest page called a trade of 3 December "current" and pointed at gold charts "above" that left on 5 December. It now says "latest", and after seven days with no newer trade how many days ago it
opened (from the trade: `config.json` is not served to a guest). The BUY / SELL badge is no longer cut, the header's buttons stand on the right, and the invitation opens "Create an account"
(it still said seats are by invitation only). Test: `tests/guest-page.test.mjs`.

## Markets: the one-market page without holes (23 Dec 2026)
"Before you act" stands in columns (`#pl`), the range box folds its method under "How this is worked out", the details of the crucial numbers are smaller than their headings and clear of the note,
and "How busy it is" judges the rounded figure it prints (it said "1.3 × its usual: about as busy as usual"). Test: `tests/markets-one.test.mjs`.

## Markets: the Technicals tab, and a rate the BIS has not filed yet (23 Dec 2026)
"Price now" in Key levels had come apart (the Now strip's `.now` rule also hit the table row: it is `p.now` now) and the Performance tiles had no grid. The BIS file is days behind a decision: the central bank tile
says the newer rate of the futures feed with its source, and names the calendar's ECB figure as the main refinancing rate (the BIS row is the deposit rate). The Journal no longer says "empty" when it could not be read.
A currency's index had dropped today's candle: its change "since the previous close", today's range, the previous day's and month's levels and the dollar pair's price were a day (or month) old. `pairBars` keeps the live candle
and `buildIdx` marks it, so the closed-candle readers (Monitor, Panels) skip it as before. Test: `tests/markets-technicals.test.mjs`.

## Markets: a market is never its own driver (23 Dec 2026)
WTI crude shared Brent's list of drivers, so it stood among its own with a correlation of +1.00 and counted as a link that holds; it reads Brent there now. The dollar's real policy rate uses the inflation figure
shown beside it (it used the BIS file's, two months older). `inText(m)` writes a market's name inside a sentence. `council/market-news.mjs` drops a feed's placeholder titles. Test: `tests/markets-drivers.test.mjs`.

## Markets: facts said the right way round (23 Dec 2026)
Found by reading all 40 markets' text at once. **After a release has passed the calendar holds no result**, and the tile showed the consensus as its number; it shows the last known print and names the consensus
as one. **Positioning**: the percentile ranks net positions, so 90+ is "near the most long", also for a net short; a change says what it did ("the net short grew", "turned from net long to net short",
`posTurn`). **History**: "rose in 8 of 19 years; the average change was −1.46%". Real minus signs in the feed's figures (`mns`). Tests: `tests/positioning.test.mjs`, `tests/markets.test.mjs`.

## Home says it in plain words (23 Dec 2026)
"Waiting on you" read "check failed: ... the mirror did not place (E5)" and "Data feeds bad"; it says what happened (`EXN`, `feedWords`). The gold chart's caption names the time its change covers for the
chosen timeframe and no longer pushes the timeframe switch to a second line. Trade cards use London time, like the rest of Home, with "yesterday". The stopped gold book is called that, in one short line.

## Council: a figure in its own colour, stopped systems folded (23 Dec 2026)
In the calendar the small NQ (and shadow) figure took the day's colour, so −1.42R read green on a winning day; it keeps its own sign's colour and stays on one line. On Systems the NQ open run, Gold replica and
Pairs cards are moved into one folded "Stopped systems" block (`stoppedHeads`), only while `config.councilObsidian` is on; opening it draws them again. Test: `tests/council-stopped-heads.test.mjs`.

## Markets: one central bank rate on every card (23 Dec 2026)
The BIS file runs days behind a decision. `freshRates(c)` runs once when the council's files load: where the futures feed is newer and its rate differs (0.05 to 1 point), `cbr.rates` takes it and keeps the BIS
figure as `bis`, so the tile, the ranking, the rate gap, the real policy rate and the Monitor's rates table agree and say where it came from. Test: `tests/markets-technicals.test.mjs`.

## Council trades: the stop a trade was opened with (23 Dec 2026)
The Trades table's Stop column printed the last stop, so a sell whose stop had been trailed into profit read as a sell with its stop below the entry. `stopCell` prints the first stop (entry and `r0`, or `stop0`) with
"moved to ..." under it. Display only: no stored stop changes. Also: Home's week line says "no lean either way" for the score's AUCTION, and This week's "stopped systems" line has its style on a laptop too (it sat in a
narrow-screen block). Test: `tests/council-stop-column.test.mjs`.

## Toolbox: sizes at the stop, no minus zero (23 Dec 2026)
Four faults in the calculators, found by checking each sum by hand:
- **Position size** turned a loss in yen, francs or Canadian dollars into dollars at the entry price. The loss is taken at the
  stop, so a buy could risk slightly more than the page promised ("rounded down so you never risk more"): USD/JPY 150 to 149.5 at
  $100 gave 0.3 lots, which loses $100.33. It now uses the stop's price (0.29 lots).
- When the right size is under 0.01 lots, the price ladder read "−$0 / +$0". It shows the 0.01 lot and says it is more than asked.
- A figure that rounds to nothing printed "−0"; it prints "0". A percentage under 0.1 keeps three decimals instead of "0%".
Tests: `tests/toolbox.test.mjs`.

## A failed download is not "nothing open" (23 Dec 2026)
- `loadCouncil` ran every five minutes and put `null` in place of every file that failed to download, so one failed refresh made
  Home say "No trade of ours is open right now", "Nothing closed today" and "Nothing waits on you: no … data problem". It now keeps
  the last good copy of each file; a file of the wrong shape (an object where a list belongs) counts as failed too, where it used
  to stop the whole Council script.
- When the trades were never read, `window.msLost()` is true and every such line says "could not be loaded": Home (wide and
  phone), its "Waiting on you", the Council's status, open list and calendar, the Mosha systems card. The page tries again every
  45 seconds instead of five minutes, and Obsidian's own file counts for the accounts that read it.
- **A new line that says "nothing …" on these panes must ask `msLost()` first.** Guests keep their own wording.
Tests: `tests/no-false-empty.test.mjs`.

## Christmas Day and New Year's Day on the clocks (23 Dec 2026)
Every session clock knew the weekend but no holiday: on 25 December Home and the Toolbox would have said New York opens at 13:00, and
Markets "London is the only major session open". Forex and gold do not trade on those two days, from 17:00 New York the evening
before (the same two days as `sessionOpen('fx')` in `council/datacheck.mjs`). `window.msShut` on the Desk, `shut` in
`assets/pet-desk.js` and `assets/markets.js`, and `holiday` in `assets/cp-core.js` are one function, held equal by a test; when the
holiday is a Friday the countdown runs to Sunday. The Toolbox counts both days as closed in every city. Other holidays (Good Friday, a US bank
holiday) are not on the clocks; This week names them from the calendar.
Home's focus view kept fixed summer hours of its own (London to 16:00 UTC all year): it reads `window.msSess` now.
Tests: `tests/session-hours.test.mjs`, `tests/toolbox.test.mjs`.

## Markets: a page left open stays right (23 Dec 2026)
The candles and the council's files were read once a visit. A tab left open past midnight UTC still counted "since the previous close" from
the day before, showed the morning's calls and news all day, and a read that had failed stayed failed.
`refresh` in `assets/markets.js` reads again every 10 minutes and at the start of a UTC day (Monitor and Panels every 30 minutes and
at the start of a day), after a minute when something is missing, and when the reader comes back to the tab. It is quiet: the numbers stay until the
new ones are in, the chart keeps its place, a market whose new read fails keeps its old row. `cdata` keeps its last copy and asks with
the file's ETag, as on the Desk. Checked with candles that roll over at midnight: the previous close moves on in all three views.
Tests: `tests/markets-monitor.test.mjs`.

## The Desk left open overnight (23 Dec 2026)
Every page was opened at 23:50 and read again nine hours later with files that had changed, next to a fresh load at that moment. Three
parts stood still. The desk lists (Obsidian, Engulfing, MSNR, Mosha) read their file once a visit; only V3 read it again: now the desk on
screen asks every two minutes, an unchanged file is not downloaded, and the list is drawn again only for news, with the opened logs, the
button in focus and "What this is" as they were (`quiet` in `assets/desk-trades.js`, `again` and `kept` in `assets/mosha-sop.js`).
Home's week brief was drawn once: now every five minutes and on coming back to the tab (`assets/ms-tj.js`). Home's date line waited for
the gold reading: now it is set first (`renderHome`). The other pages were already right. Tests: `tests/desk-list-refresh.test.mjs`.

## What you typed is not thrown away (23 Dec 2026)
The trade journal's editor closed without a word on Escape, on a click beside it, and when text was selected in Notes and the mouse let go
outside the box: a long note was gone. `msKeepText` in `assets/ms-dialog.js` guards a form dialog: with text typed since it opened, Escape,
the backdrop and the × ask "Close without saving?", leaving the page asks too, and a press that began inside never counts as the backdrop.
Used by the journal's editor, "Log a call" and ChronosTrade's "Teach the Mosha desk"; Cancel still closes at once. A save that fails says so
in words ("Not saved: no connection. What you typed is still here"). A note on a stamped call, or its withdrawal, said nothing when offline:
now it says so and the note's text comes back. **A new form dialog should call `msKeepText`.** Tests: `tests/keep-text.test.mjs`.

## The trade journal says what its totals leave out (23 Dec 2026)
An account that did not answer dropped out of the list and every total without a word, for ten minutes. It now keeps the trades of its last
reading, the message names it, and it is asked again at the next visit. `summary` (api/ctrader-link.js) reads with `reportCoverage`, so the
page also says when cTrader cut a busy history short (500 deals a week, 1,000 in all) or when more than six accounts are linked. Trades in
another currency, or with none set, were left out of the numbers silently: a line under them says how many. Days are grouped on the reader's
clock, as their headings are written (they were grouped by the UTC day, so a trade after local midnight stood under a second heading of the
same date with half its total). The Profile's "All" row shows only when every account has the same currency. Tests:
`tests/journal-totals.test.mjs`.

## Markets: alerts, ideas and the planner miss nothing in between (23 Dec 2026)
- **Price alerts** looked at one price a minute, and not at all while the tab was hidden or closed: a level touched in between never fired. Each alert now keeps the time of its last check (`c`) and reads every candle since (`alertWas`; one-minute candles for eight hours, then five-minute, then hourly up to 1,000), on the minute, when the tab is opened again and when the page loads. The banner gives the time of the touch and the price now. A currency's index is still checked only while it is open.
- **Saved ideas** were judged on daily closes, so a stop hit inside a day stayed "Open". They now use each finished day's high and low; a day that reached both counts as the stop. The day an idea was saved on is not judged (the page says so).
- **Risk planner**: Germany 40, UK 100 and eight other indices are not priced in dollars. The result names the currency the account must be in.
- **Engulfing, Mosha and MSNR live charts**: when the candles cannot be read, the list no longer says the desk has no trade on the market.
- Tests: `tests/markets-monitor.test.mjs`.

## The account chips and the Journal while cTrader does not answer (23 Dec 2026)
- A first read that failed left "Accounts…" on Home for good; it now says "cTrader not answering" (a link to the Journal; asked again every minute). Figures older than two and a half minutes after a failed read carry their time ("at 14:05") on the chips and the account cards (`oldAt` in `assets/ms-tj.js`).
- The Journal said "No closed trade yet" when the trades could not be read; it now says that they are not shown and why.
- "Add a trade": lots, entry, exit and stop that cannot be read as a number are said, as the result was; they used to be saved as empty.
- No lookbehind in the scripts of the main pages (Desk, Macro desk, journal, companion voice): a Safari before 16.4 drops the whole script at the first one. `assets/pet-tasks.js` still builds one when a member asks the companion for an indicator.
- Tests: `tests/journal-not-answering.test.mjs`.

## Markets and Macro desk: "no release" only after the calendar was read (23 Dec 2026)
- When the calendar file did not come, Markets still said "No high-impact release for EUR in the next 24 hours" (the line at the top, Event risk, the week's list, Next dates), and the Monitor told a member that the calendar is for signed-in members. A reader could trade into a release because of it. `calOf` / `weekOf` in `assets/markets.js` say whether the file was read; without it each place says so, and the page asks again after a minute.
- The Macro desk said the strategist "has not written a forecast yet" and the veteran "has not spoken yet" when their files could not be read; it now says that. Tests: `tests/calendar-not-read.test.mjs`.
- Looked at and left: 34 ICT records (31 trades, 3 shadow) with a stop beyond the entry are trades whose stop was trailed into profit; every first stop is on the right side.

## Markets: a crypto year has 365 days (23 Dec 2026)
- The Volatility card and the options card scaled Bitcoin and the other crypto with 252 trading days. Their daily candles run every day, so realised volatility read a sixth too low and the day's move the options price a fifth too high; the "rougher / calmer" line compared the two. `yearDays` in `assets/markets.js` gives crypto 365; every other market keeps 252.

## The Live page and the Journal on made-up accounts (23 Dec 2026)
- The Live page needs the owner's sign-in and a broker, so the page sweep saw little of it. It was opened with invented answers (one demo and one live account, 26 closes, two saved entries, one without a result), every tab, at 1366 px. Mended: a net result under half a cent read "−USD 0.00" in red, and a day that ended level by a rounding hair was coloured as a win or loss ("−0"): a day's total is rounded to the cent first. The Journal's eight result tiles left an empty ninth place on a laptop: 8, 4 or 2 a row now, numbers on one line, a six-figure sum fits; a rating's five stars stay on one line. Not seen: "All accounts" (a live stream) and the order status. Tests: `tests/plain-figures.test.mjs`.

## Live figures: the money per point is measured away from the entry (23 Dec 2026)
- `api/_ct-live.js` measures how much a position makes per unit of price from the broker's own P&L and our last price. The two arrive a moment apart, so close to the entry the measure could be far off, and it replaced a good one every 10 s. "All accounts" builds the result at the stop on it. Now a measure is replaced only by one taken from about as far from the entry or further (`kd`), and where the units give it exactly (the market is quoted in the account's currency) only a price 0.1 % away corrects it.
- In a simulated 1 oz gold trade with a time gap on the harsh side, the result at the stop was more than 10 % off in 43 % of the readings before, and in 0 % (units known) or 0.2 % (not known) after.
- A price subscription that fails once is asked again at the next reading; it was marked as done.

## Demo settings and the Users page say what is so (23 Dec 2026)
23 Dec 2026, batch 78. No order code changed.
- **Demo account settings**: every strategy showed as switched on, though most copy nothing. `idle()` in `api/_demo-settings.js` names
  why (no demo account of its own, stopped by the council's rule, the council's account follows Obsidian); it repeats the mirror's own
  conditions and `tests/demo-settings-honest.test.mjs` compares the two. The gotobi job shows as off unless `config.gotobi.on` is true.
- "Another demo account" with nothing typed was saved as the base account; it is refused now. Strategies sized as one move together
  when one risk is typed (only the first row counted before, without a word).
- **Users page**: a failed read dropped the members added here and showed built-in ones with their old permissions. The last list stays,
  with a line saying so; with no list yet, "Try again". Live-account digits typed beside another choice select that choice.
- **Live account card**: says when cTrader has not answered for 90 minutes, no longer says live trading was never switched on when the
  file could not be read, and puts the minus before the dollar sign.

## Markets: price alerts in the background (23 Dec 2026)
23 Dec 2026, batch 81 (`alertCue`, `alertSeen`, `alertPoll` in `assets/markets.js`, `tests/markets-alert-hidden.test.mjs`). Alerts were only
checked while the tab was in front, then caught up on return. They are read every minute in the background too; the tab's title flashes
the alert until the member is back, and a browser notice comes when it was allowed (asked when an alert is set). Nothing is sent anywhere.

## Markets: a trade idea starts at its entry (23 Dec 2026)
23 Dec 2026, batch 84 (`ideaWalk`, `ideaRead`, `ideaPoll`, `ideaStatus` in `assets/markets.js`, `tests/markets-ideas-entry.test.mjs`). A saved idea was
scored from the moment it was saved, entry or not: a buy at 4,300 with gold at 4,400 showed "Target reached, +4.5 R" at once. It now waits until price
reaches the entry. It was also judged on whole days after the day it was saved, so a stop touched that same day was missed: the candles since then are
read (one minute for eight hours, then wider). In the candle that reaches the entry the stop counts and the target does not. Ideas saved before this
are read again from the moment they were saved. Checked in the same batch and found right: ChronosTrade's split charts and levels, and all 22 built-in
indicators on their own and on a higher timeframe (no value changes when later candles come).

## Journal: the result in R, and trades closed in parts (23 Dec 2026)
23 Dec 2026, batch 85 (`rOf`, `merge`, `stats` in `assets/ms-tj.js`, `tests/trade-journal-r.test.mjs`). The stop a member writes on a trade was saved and used
nowhere: with an entry, an exit and a stop on the losing side, the row now shows the result in R (the move over the distance to the stop, before costs), and the
Net tile the average with how many trades it covers. A saved trade closed in parts lost its older parts once they passed the broker's 90 days (its result and
size shrank on the page, and the next save kept the smaller one): when the broker shows fewer lots than were saved, the saved facts stay. Read in the same batch
and found right: My calls (`outcome` waits for the entry, stop first), the Live page's counts (it says fills).

## The Journal in cards, by day and by week, with a page for each trade (23 Dec 2026)
Owner, on the same video as the Liquid theme (`platform.md`): "The same journal". The layout is the same in every theme and on the Live page's Journal
(`assets/ms-tj.js`); nothing the Journal could do before was removed.
- **Top**: the number of trades logged; Trades / Daily / Weekly; Log trade. Performance with "Hide P&L" (the same switch as the account chips) and four cards:
  total P&L with its running line, win rate, win / loss size with the profit factor, average win and loss. Below: a trade on average, best and worst, plan followed, to review.
- **Filters** (notes, side, market) fold behind one button, which counts those in use; search beside it; cards or list (`ms-tj-lay`).
- **A card**: grade, side, account, result and R, setup, plan, tags, the candles around its close, the note and the rating. The grade is the member's own rating of the decision
  (5 = A+, 4 = A, 3 = B, 2 = C, 1 = D): the site gives no score of its own.
- **A trade's page** (browser Back closes it): Stats and Notes, and the candles at 5m to daily with entry, exit and stop. "Risk to your stop" is worked out from what the trade was paid a point
  (`riskOf`), only for a broker trade with a stop. cTrader's history does not say when a trade was opened, so the entry is a line and the dot is the close.
- **Candles** come from `/md/bars` when a card nears the screen; the window is on a grid so trades close together share one answer; one over a weekend reads further back;
  a trade held for days is drawn on slower candles until its entry fits. `mktOf` turns the broker's market name into ours; an unknown one says there are no candles.
- **Daily / Weekly** (`periods`): money from the main currency only, trades left out are counted; weeks start on Monday. A day opens to its trades. Tests: `tests/liquid.test.mjs`.

## Markets: three readings of the backdrop stood still (24 Dec 2026)
- **Fault**: of the ten outside readings behind "The backdrop", the US dollar index (104.20), the 10-year minus 2-year curve (+0.0 bps) and
  global liquidity (24.7T) had the same number in every copy looked at from 11 to 23 December, each stamped as fresh. On 23 December FRED had
  the curve at 0.17%, and the dollar index worked out from the desk's own candles of 18 December was about 106.4.
  The "a day / a week" lines were no better: +0.01% / −0.04% for inflation and +1 / −3 for risk in every copy, while the values themselves moved.
- **Now** (`council/backdrop.mjs`, `drawBackdrop` in `assets/markets.js`): those three feeds are not read; the dollar and the curve come from FRED
  (`macro/crucial.json`, with their date and the change on the week and over a month); no feed's own change is shown. Bitcoin and the other crypto
  markets show the VIX where liquidity was. The page is right with the old file too, so it does not wait for the loop.
- Also: `byPosition` in `assets/cp-plus.js`: a cTrader position closed in parts showed the last part's price as its exit on Charts Pro; it is now
  the average weighted by lots, as in the Journal. The money result was right before.

## Markets: headlines that name the market (24 Dec 2026)
Palladium and platinum listed silver stories: a search's answer was filed without checking its title. Now only stories that name the
market are kept, and city or shop price pages ("Silver Rate Today in Mehsana") are left out. Google refuses after about five searches and
every round restarted at the same five metals, so the markets behind them were never searched: the one searched longest ago now goes first
(`searched` in `macro/market-news.json`), and the last file's rows stay while they are inside the three days. Not tried against Google
from here (the host is not reachable from the test machine).

## Batch 97: the companion's answers checked on live data (24 Dec 2026)
Forty everyday questions were put to the companion (`assets/pet-desk.js`) with the live files. Wrong answers, fixed:
- **Position size**: "risk $100 stop $5 on gold" was read as a stop $100 away (0.01 lots, the right answer is 0.20). The number after "stop" now
  comes first. "risk 50 dollars" is read without the $ sign. A stop given as a price ("stop at 3,640") was used as a distance; it is measured from the
  entry given, else from the price now, and the answer says which.
- **Positioning** never worked: the page asked `macro/cot.json` for `xau`, the file says `gold` (`COT` maps them).
- **Release dates**: `macro/events.json` holds one week, so "when is CPI" had no answer for most of a month. `SCHED` holds the announced CPI, jobs,
  Fed, PCE, ECB and BoJ dates to Dec 2027, copied from `council/events.mjs`; a test keeps the two equal, so **new dates go into both**. They are used
  only after the weekly calendar's last day, also by "remind me 10 minutes before CPI" (`assets/pet-tasks.js`).
- **"Is the market open on Christmas / tomorrow / Friday"** gave today's sessions; it now answers for that day.
- "Did we win today", "how did gold do last week / yesterday" and "when is the next Fed meeting" are understood; "win rate" is this month's, with
  the percentage; weekly jobless claims read "in the week to".

## Batch 98: the companion's alerts and reminders do what was said (24 Dec 2026)
About forty tasks were put to the companion (`assets/pet-tasks.js`). It confirmed several it had set wrongly:
- **Alerts**: "when gold drops 1%" / "falls 20 dollars" / "on 1h" took the last number as the price (an alert at 1.0 that never fires). A move is now
  measured from the price now (`by`, `unit`), "moves 1%" sets one each side, "above X and below Y" sets both, a timeframe is no price. A price under
  half or over twice the market's own sets nothing and says so.
- **Reminders**: "in 1.5 hours" was 5 hours; "2 hours and 30 minutes" was 2 hours; "on Friday at 9" ignored the day; "10 minutes before London opens"
  and "1 hour before the Fed meeting" counted from now. All read as said; "half an hour" and "an hour" are understood. "Every day" sets nothing and says
  it cannot repeat. "Before" something it does not know asks when.
- "My account is 2.500" is 2,500, not $2.50 (`thousands` in `assets/pet-desk.js`, also in a size question). `5000*1%` is worked out.
- The names of releases live in one place now (`RELEASE`, `isRelease` in `assets/pet-desk.js`).

## Batch 99: a price alert asked of the companion is watched on every page (24 Dec 2026)
- **On Markets, an alert set through the companion was never checked** and the page's next save erased it: the page read the stored list (`mkAlerts`)
  once at the start, and the companion leaves the checking on that page to it. `alertPull` (`assets/markets.js`) now reads the stored list before every use,
  and the page redraws when the companion (`mk:alerts` event) or another tab changes it. An alert another tab has told is not told again.
- **Elsewhere, an alert missed a price that only touched the level** between two looks (30 s), or while no page was open. `tick` (`assets/pet-tasks.js`)
  reads the candles since the alert was last checked (`c`, the field Markets already used) and says when it was reached. A touch from before the alert was
  set does not count.
- The page's alert timer always runs now (it used to skip an empty in-memory list); with no alert it makes no request.

## Batch 101: the bot page names its next look when the market is shut (24 Dec 2026)
- The bot page (`#bot`, `assets/desk-bot-ui.js`) said "Next look at the candles after …" with the next 4-hour mark whatever the day: on Friday night, on Sunday, on
  Christmas and on New Year's Day it promised a look while the market is shut, and only on Saturday did it say the market was closed. `nextLook` now gives the end of the
  next candle the market is open in, and the line says it is closed for the weekend or the holiday, on the same clock as Home (`msSess`, `msShut`).
- The trailing stop of a sell read "moved up behind the price"; it moves down, and says so.

## Home: the broker warning and the open risk (24 Dec 2026, owner: "build them all, starting with the broker warning")
The council's cTrader jobs stood still from 22 Dec 22:01 (their keys were missing from the repository's Secrets) and only a small chip and a phone message said so.
- **The warning** (`assets/desk-guard.js` `broker`, `drawWarn`; owner only): first thing on Home, a red outline, since when, why and the steps to fix it. Read from `health.json` (a `ctrader/`
  file marked bad) and `live/account.json` (older than two hours in the forex week, not when `live.on` is off). A health report older than three hours says nothing: that is the
  stopped council's own pill. When V3's approval ran out (`obsidian-v3-all` answers `reconnect` or `not-linked`) it says so and links to Live. A failed read never clears it.
- **Your open risk** (`risk`, `bets`): every open trade of the linked accounts, what the broker's own readings give if every stop were hit now, floating, a trade without a
  stop, and "One bet": two or more markets on the same side of one currency, of metals, of share indices or of crypto. Live and demo, and different currencies, are never
  added together; an unknown figure is said, never counted as zero. The owner's accounts come from the Live page's stream, one short look a minute while Home is on screen;
  a member's from the chips' stream, which now sends each trade's stop (`detail: true`, their own accounts only; event `ms:bal`).
- Display only: no order code. Tests: `tests/desk-guard.test.mjs`.

## Exit lab, best setup, mistakes, losing runs, the true cost and the companion's case against a trade (24 Dec 2026)
Numbers 5 to 8 and 10 of the owner's best ten. The sums are one pure file, `assets/trade-lab.js` (`tests/trade-lab.test.mjs`); nothing here sends an order or changes a rule.
- **Journal, a trade's page: Exit lab.** The same entry and first stop closed ten other ways on the 1-minute candles that followed (5-minute after three days; ten days at most), in R before costs.
  Stop first inside a candle, a gap closes at the open, trailing stops never move back. Needs the opening time (cTrader gives it, `openedAt`; a manual trade has a field) and the written stop.
- **Journal, first page** (`#tj-learn`): best setup (from five trades), what each habit cost (off plan, mood, opened within 30 minutes of a loss, fourth trade of a day; from three trades), the losing run,
  and the exits averaged over the last 20 trades. A class named `own` hides an element from members: the row of the member's own exit is `tj-mine`.
- **Is this losing run normal?** (`streak`): the record's own results in 400 other orders with a fixed shuffle; the longest run and the deepest fall in 95 % of them. In the Journal and under the totals of
  every strategy record drawn by `desk-trades.js` and `mosha-sop.js`. Under 20 closed trades it says so. Shuffling treats trades as independent: trades open at the same time make real runs longer.
- **True cost** (`cost`): spread, commission and overnight as money and share of the risk, from the demo broker's figures of 22 Dec 2026 (constants in the file). Toolbox "True cost", the paper ticket,
  the position tool's summary. Update the constants from `ctrader/symbols.json` when the broker changes them.
- **The companion**: "argue against buying gold" and the line "Against it" on the paper ticket (`against` in `assets/pet-desk.js`): trend, day already run, levels near, stop inside noise, news, the same bet
  held twice, the weekend. Facts only; with none it says that this is no reason to take the trade. Its news heads-up names the trades the member holds: `desk-guard.js` keeps markets and sides
  (no size, price or account) on the device as `mxHeld`, used for 20 minutes.

## Journal: what costs you money, and trades from any broker's file (24 Dec 2026)
Improvements 8 and 9 of the owner's ten ("Do all apart 5 6"). `assets/tj-more.js` (pure parts tested in `tests/tj-more.test.mjs`), used by `assets/ms-tj.js`.
- **What costs you money**: under the performance tiles, the groups of the shown trades that lost in total (market, setup, side, closing hour, weekday,
  mistake, tag; plan and mood stand in the card of habits below it), each with its number of trades. Groups under 10 trades say "too few to judge" and come last; a group that holds every trade is
  left out. A description of the past, never called an edge. Mistakes are ten fixed tags ticked in the trade's editor (stored in `tags`).
- **Import a file**: CSV, Excel or HTML (MetaTrader, cTrader, any broker), read on the device; the file is not uploaded. The columns, the decimal comma, the
  day / month order and the time zone are worked out from the file or asked; six trades are shown before anything is saved. `POST /api/trade-journal`
  `{ saveMany, imp }`, at most 500 a call; each trade carries `ref` (a hash of the row), so the same file twice adds nothing; a trade already here from cTrader
  is left out. `{ removeImport }` takes an import back, except trades the member has written on. No account number is read or kept.

## The Morning page (24 Dec 2026)
Improvement 10. `morning.html` (`/morning`, members; `assets/morning.js`, `tests/morning.test.mjs`): eight markets since New York's 17:00 close (change, range, share
of a usual day = the average range of 14 days), the nearest level above and below (yesterday's, this week's, last week's high and low, round numbers), today's high and medium
impact releases by the reader's clock, open trades (Obsidian paper for those who may see it; the linked cTrader accounts) and headlines. Facts only, no direction. An unread calendar is
said, never shown as an empty day. Linked from Home, the phone's Home and the menus; `/?signin=morning` returns to it.

## Obsidian: its charts show again, a lighter page, and `macro` may open it (25 Dec 2026)
Owner: "Unlock obsidian to macro", "in obsidian it's not showing the charts properly", "the page is slow fix it".
- **Why the charts were gone**: `assets/desk-trades.js` `styles()` copies the Mosha sheet for the other desks by the text `#v-mosha`. Two rules meant for one desk went along: "replay off" (it hid every trade chart
  window on Obsidian X, True Obsidian, Engulfing and MSNR) and the room kept for a live chart (X has no such chart, so "Loading the live chart" stood there for good). Both now say `[id="v-mosha"]`, which is not
  copied. **A rule for the Mosha desk alone must be written that way.**
- **X has a live chart** (`desk-live.js` desk `obsidianx`, `own: true`): its trades come from the list on the page (`MS_EDGE_DESKS.rows`, the last 60 days and the open ones), results in per cent. A rule with no stop price on file shows its
  entry alone. A trade's own chart runs two hours past the exit.
- **Lighter**: the desks' ten scripts are asked for at once (they still run in order); X's trades are asked for while the scripts load; the Original's list is no longer loaded and drawn behind X; the minute's check reads an unchanged file
  no more and draws again for news only; the ring round the profile photo turns under the pointer only (it redrew every page 60 times a second); the live chart and the drawings look for movement five and four times a second at rest, every frame while a hand is on them. The glass pet sleeps between its pictures.
- **`macro`** sees Obsidian by default (`api/_accounts.js` `OBSIDIAN_ON`): trades only, like every member. The Users page's own switch, once saved, wins.
- Test: `scripts/obsidian-x-browser.cjs` (CI), `tests/obsidian-macro.test.mjs`.

## Obsidian opens faster on a computer (25 Dec 2026)
Owner: "make it load faster on the pc". Measured as a member who is already signed in (90 ms away, 1.5 MB/s), not as a first visit, which signs in and loads twice.
- **X is sent its newest trades only**: `/cdata/obsidian/desk-new.json` and `/cdata/obsidian/v3-new.json` (`api/_obscut.js` `newer`, the owner's alone) hold the open trades and those closed since X's own record ends: 2 KB in place of
  1.1 MB. X threw the rest away on arrival. Its first day (`NEW_SINCE`) is `goldCut` of `assets/desk-trades.js`; a test holds the two together.
- **Obsidian first**: on `#obsidian` its trades are asked for as the page starts (`msObsAsk`), and Home's, the Council's and the hidden charts' files wait for `window.msQuiet`: the first list on screen (`ms:desk-shown`), another view
  opened, or 2.5 seconds.
- Test: `tests/desk-load.test.mjs`, `tests/obsidian-trades-only.test.mjs`.

## Obsidian X took the council's place (25 Dec 2026)
Owner: "nice, council will be replaced by Obsidian X" (item 75; the demo account: `docs/notes/equinox-live.md`).
- The Council left every menu. The Obsidian entry reads "Obsidian X" for an account with that switch, "Obsidian" with the Original and V3 only.
- `#council`, `#council/overview`, `#council/trades` and `#council/calendar` open Obsidian (Home without it). **The owner keeps** `#council/week` (the
  week and "Decisions waiting") and `#council/systems`, from there the old trades too; X's strategy log links to it.
- Home reads X for the owner and members with X (`window.msObsX`): `desk-new.json` (the gold rules) and `v3-new.json`, a shared trade once, from 24 Dec 2026,
  before costs. One of the two files missing = "could not be loaded", never half a list. X's timed trades are on its page only. A member with
  Obsidian and without X keeps the Original's figures (`obsidian/home.json`).
- A member without Obsidian no longer sees a system's results on Home: their own parts stay (accounts, journal, week ahead). Nobody gained access.
- The council's bots keep running: health, the digest, alerts, the Macro desk and the ICT desk use them.
- Checks: `scripts/obsidian-x-browser.cjs` (phone and laptop, owner and members), `tests/home-obsidian.test.mjs`.

## The macro account has the owner's access (25 Dec 2026)
Owner: "give macro the same access as me (owner) everthing available for me should be available for him" (item 76).
- **One rule**: `ownerLevel(acct)` in `api/_accounts.js`: the owner, or an account in `FULL_ACCESS` (`macro`) that is not removed. By the account's key;
  a stored role `owner` is refused on save and not believed on read. Every owner check in `api/` asks it. `/api/me` answers `role: 'owner'`
  with `u: 'macro'`, and the pages look at the role. **A new owner-only part of the site uses `ownerLevel` and `role === 'owner'`; anything on the owner's trading accounts uses `u === 'owner'`.**
- **What macro gained**: Users and sign-ups, all of Obsidian, sending notices, the daily report's switch, ChronosTrade's lesson review, the live room
  and Studio as host, Facts and the companion with its memory of the talk, trading from X Charts, the Live page (its own accounts and Journal).
- **Trading accounts are each person's own** (owner, the same day: "the demo account should be his not my account , he needs to login ctrader").
  macro connects its own cTrader on the Live page; `api/ctrader-link.js` keeps that approval under `execKey(u)`, makes account keys per person
  (`linkedKey`) and gives chart trading and the copier tables of their own (`ownTables`: `chart_orders_macro` …). The Worker runs one copier each.
- **The owner's alone** (`u === 'owner'`, server side): V3, Original and breakout switches, their risk and record, the demo test, `/api/live-settings`,
  `/api/demo-settings`, the `live/`, `owner/` and `ctrader/` files, notices about the owner's trades, the owner's password, `api/lse.js`.
  Not built: the bots on macro's own accounts (their runners use the owner's approval).
- The Live page for macro (`html[data-own]`, `openOwn`) shows Overview, Accounts & orders (the sign-in) and Journal; without a connection it opens on the sign-in.
- **Each person's own as before**: name, password, passkeys, charts, scripts, chats, the documents library, journal, Studio link.
- Email page: macro writes from an address of its own on the site's domain. Replies need a forwarding rule on the account, not made yet.
- The Users page shows "Full access" for macro in place of the role and the permission boxes.
- Checks: `tests/full-access.test.mjs`; every page opened as macro at 390 and 1280 px.

## Profile: a banner, and email from one's own address (25 Dec 2026)
Owner: "On the profile he should be able to change his name, put banner, change photo, choose themes etc and me as well / make an area on profile for him to send emails from his aureum email and forward answers to his email".
- **Banner**: the name card stands across the top of the Profile with a banner (Add / Change / Remove), the photo over its edge, and buttons for photo and name beside the name. Any member but a viewer may set one. It is cropped to 1500 x 420, one JPEG
  under 260 KB, in a record of its own (`profiles/banners/<key>.json`): every page reads `/api/profile`, so that answer holds only the time it was set and `?banner=1` gives the picture. `assets/profile-more.js`. Themes and colours were already under Appearance.
- **Email**: a section of its own for the owner, Fred and accounts with the owner's access, the same form and script as `/email` (`assets/email.js`, `assets/email.css`); the ids must stay the same in both pages. `api/email.js` still decides who may send and from which address.
- **Answers** are forwarded by Cloudflare Email Routing, on the account and not in this repository. A forwarding rule can only be made once the receiving person has pressed the link Cloudflare emails them.

## Obsidian Y is drawn with Obsidian X's parts (25 Dec 2026, owner: "fix obsidian Y design and structure to match X")
- Y (`cloudflare/src/obsidian-y/page.txt`, `replay.txt`) has X's cards in X's order: live chart, open trades, filters, tiles, losing run, backtest, calendar, history, fold-outs. It uses X's own functions through `MS_EDGE_DESKS.kit`
  (trade card, trade window, dates, prices) and `MS_MOSHA_SOP` (calendar, history), so a change to X reaches Y.
- `styles()` in `assets/desk-trades.js` copies the Mosha sheet for `#v-obsidiany` too. Without it Y's calendar and buy/sell labels had no style.
- Calendar and history sit straight in the card, with no box around them: the site's rules for buttons in a card count on that.
- What only Y has is in the fold-outs under the history: risk, costs and rules; months, equity and drawdown; how it was tested, with the CSV. Results show in percent, R beside them. The figures did not change.
- Order flow and Refresh are X's only: Y has no flow data, and it is a finished replay.
- Check: `scripts/obsidian-x-browser.cjs` compares the two pages' cards, calendar, labels and tiles.
