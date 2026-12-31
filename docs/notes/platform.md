# Hosting, sign-in, API, app shell, audits and design passes

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Cloudflare move (16 Nov 2026, owner: "Move the whole site"; Workers Paid $5 a month approved)
`cloudflare/` runs the site on Cloudflare Workers: `out/` as static assets, vercel.json's rewrites and headers read at
build time (`src/routes.mjs`), the api/ handlers UNCHANGED through a Node-style adapter (`src/adapter.mjs`: Vercel's
req / res, body parsing by content type, streaming, `x-real-ip` from `cf-connecting-ip` only), one cron (`*/10`: edge analyst,
trade review, backup, store mirror; the minute price-alert cron went on 17 Nov 2026). Stages, secrets list and what is still to port: `docs/cloudflare.md`. **Live since 16 Nov 2026** at
https://aureumdesk.co.uk (+ www; the site's domain since 16 Nov 2026, a Cloudflare zone with the Worker as its custom domain) and
https://meridianx.meridianx-cloudflare.workers.dev (the Vercel project is gone; meridianx.dev is no longer used),
deployed by `.github/workflows/cloudflare-deploy.yml` (by hand from main; on push only for the two Cloudflare branches).
The council, `daily-cache.yml` and `macro-gold.yml` read candles from the Worker (`MD_BASE`, repository variable
`MD_ORIGIN` overrides). Links, the bridges' default URL, the digest and the connectors' origin lists name aureumdesk.co.uk.
A copy of the Vercel Blob store is kept in KV `meridianx-blob-backup` (`cloudflare/src/backup.mjs`, 10-min cron, then daily).
**File store on D1** (17 Nov 2026, `docs/cloudflare.md` "File store on D1"): `@vercel/blob` is aliased to
`cloudflare/src/store-blob.mjs` (real package: `vercel-blob-real`); with the Worker secret `STORE=d1` every Blob call of the
unchanged api/ handlers goes to D1 `aureum-data` (`STORE_DB`, `src/store-d1.mjs`; store URLs on `d1.store.invalid` answered
from D1 by a wrapped `fetch`), otherwise to Vercel (the default). `src/store-mirror.mjs` keeps D1 a copy of Vercel (10-min
cron) and, once switched, makes one final pass that never overwrites a write made here. D1 mode fails closed until a complete
copy is recorded; a file the site wrote in D1 mode is never touched by the mirror. Never import `@vercel/blob` in
`cloudflare/src` for the real store: use `vercel-blob-real`. Tests: `tests/cloudflare-store.test.mjs`. Keep api/ handlers in Vercel's (req, res) shape so
both hosts run them; a new function needs its import in `cloudflare/src/worker.mjs` (`tests/cloudflare-worker.test.mjs`
fails otherwise). `/api/og` redirects to the static card `/icons/og-card.png` (17 Nov 2026; `api/run.js` and `api/og.mjs` are gone);
the connector's syntax check falls back to acorn where no child process can start (16 Nov 2026). Never put a secret in `wrangler.jsonc`.
**Bundled files (16 Nov 2026)**: what `api/academy.js` (per edge `academy/data/` cand / out / feat, calendar, research, eval,
`ml/models/index.json`; the registry `academy/edges.mjs` as code) and `api/bridge.js` (the two EA sources) read from disk on Node
ship inside the Worker as text modules (`cloudflare/src/bundled.mjs`, wrangler.jsonc `rules`), handed over through `useData` /
`useFiles` (Node and Vercel never call them), each file parsed on its first request (`src/academy-data.mjs`). The API's rules
are unchanged (outcomes only after an attempt, the exam pool apart); nothing of `academy/archive/` is bundled. A file the Academy
starts to read must be added to bundled.mjs (`tests/cloudflare-bundle.test.mjs` fails otherwise); regenerated data reaches the
Worker with its next deploy. Upload 1,471 KiB (340 gzip) before, 4,022 KiB (671 gzip) after. Never set `ACADEMY_STORE_DIR` on the
Worker (its /tmp lasts one request). The two custom domains are wrangler.jsonc `routes` (`custom_domain`), workers.dev stays
on. `/api/og` stays the icon: the pinned @vercel/og's Worker build fetches its font at module scope, which stops the Worker
from starting (tried locally); the alternatives add two packages and about 2 MB of wasm (`docs/cloudflare.md`, stage 3).

## The 18 Nov 2026 outage and what the deploy now does (owner: "make it all you can")
At 23:54 UTC on 17 Nov a Workers Builds deploy on the `aureum` Worker (the site; `meridianx` is deleted) published the pages
alone and the Worker lost its code AND every secret: /api and /md answered 404, then "OANDA_TOKEN not set"; the council ran on
Kraken for 14 hours and sign-in was off. Fixed by `cloudflare-deploy.yml`, which now (names only in its log, never a value):
copies a Worker secret from a GitHub repository secret of the SAME name (OANDA_TOKEN / OANDA_ENV came this way); makes
SESSION_SECRET, CRON_SECRET and CTRADER_LINK_KEY once, at random, only when the Worker has none (never replaced: that would sign
everyone out; the connector keys derived from them changed once, members copy theirs again from the Profile); and, with no real
Blob token, reads the file store from its D1 copy (`STORE=d1`, ready since 17 Nov 07:30, every folder present), with a
placeholder `BLOB_READ_WRITE_TOKEN` the D1 store never sends anywhere and `STORE_MIRROR=off`. Stored cTrader links are unreadable
under the new link key (members link again). Still missing: the six ACADEMY_LLM_* (AI features off), GH_TOKEN / GH_READ_TOKEN
(/cdata falls back to the public raw files). Workers Builds on aureum must use root `cloudflare`, `npm ci`, `npx wrangler deploy`,
or stay disconnected; the deploy's first look fails loudly when /api/status is not 200 and prints the candle route's answer.

## Sign-up, email verification and password reset (17 Nov 2026, owner: 'do 2')
People create their own account, confirm their email by a link, and the owner approves them; a member with an email can reset a
forgotten password by email. `api/signup.js` (one endpoint, Vercel's (req, res) shape, routed in `cloudflare/src/worker.mjs`):
- `POST { name, username, email, password }`: same-origin; per IP 5 an hour (`api/_guard.js` `hit`) on top of the shared password-guess
  limit; name 1-24, email shape and <= 254, password >= 10. **A password picks the account**, so one already used by the owner, a
  member or another request is refused with the neutral "Choose another password." and that refusal counts as a failed password
  check (`G.failed`: it would otherwise test passwords). The answer is the SAME for a new, a pending, a confirmed and a member's
  email (one link per email per 10 minutes). Pending record in the private store `signups/pending.json` (`{ id, name, email
  lowercased, hash: sha256(password), tokenHash, at, exp 24 h, verified }`, at most 200; written in place, so read with
  `?cache=0`). Token = 32 random bytes; only its sha256 is stored. Link `<origin>/api/signup?verify=<token>` (origin = the request's
  host when it is aureumdesk.co.uk / www / the workers.dev host / localhost, else aureumdesk.co.uk).
- `GET ?verify=`: once, within 24 h -> 302 `/market-structure.html?signup=verified` (else `?signup=expired`); the owner gets an
  email naming the person (to `OWNER_EMAIL`, else `GMAIL_USER`). The desk's bell has no owner-only items, so nothing goes there.
- Owner session only: `GET ?list=1` (confirmed requests: name, email, times; no hashes), `POST { approve: id, role }` (adds the
  account to the stored user list exactly as the Users page saves it: `users.js` `clean` + `saveList`, key from the name, made
  unique, record `{ name, role, hash, email }`; the person gets "Your seat … is ready"), `POST { refuse: id }`.
- `POST { forgot: email }`: ALWAYS the same answer; a member whose stored record has that email gets `/market-structure.html#reset=<token>`
  (1 h, once; `signups/resets.json`, hash only). `POST { reset, password }`: the new hash goes on the stored record (the session
  fingerprint changes, so every old session ends); a bad token counts as a failed password check. Members made by the owner have
  no email (reset by the owner as before).
- **The email stays on the server**: kept on the stored record (`users.js` `clean` keeps it, `withHashes` keeps the stored one
  when the Users page saves without it), never in `publicRecord`, `/api/me`, `/api/users` (not even the owner's), `/cdata`, the
  guest cut or a log line; only the owner's approval list shows it.
- **Mail senders** (`mailer`), in order: (1) the Worker's Cloudflare Email Service binding `env.EMAIL` (`send_email`, handed in per
  request by `signup.useMail`), from `MAIL_FROM` (default help@aureumdesk.co.uk); (2) Gmail SMTP, `api/_smtp.js` (pure: takes the
  socket function; the Worker hands in `cloudflare:sockets` `connect` through `signup.useSmtp`; smtp.gmail.com:465 implicit TLS,
  EHLO, AUTH PLAIN, dot-stuffing, CR/LF stripped from every header value, one plain address only), secrets `GMAIL_USER` /
  `GMAIL_APP_PASSWORD`; with both, a binding that throws is followed by one Gmail try. Neither: 503 "Sign-ups are not open yet."
  (and "Password reset by email is not open yet."); `GET /api/signup` answers `{ open }` for the page. **The binding line is not in
  `wrangler.jsonc` yet** (docs/cloudflare.md says which line, after the domain is onboarded). Never import `cloudflare:` from `api/`.
- Page: the sign-in card has "Create an account" / "Forgot password?" (`.gate-links`, quiet centred, 44 px, AA on the dark card)
  and three panels that take the card's place (`.gate-card[data-panel]`, `#ms-gp-su` / `-fg` / `-rs`, script `#ms-su-js` under the
  card); `?signup=` shows a line on the card (`#ms-gate-ban`), `#reset=` opens the new-password panel and is cleaned from the
  address at once (also on a hash change). Nothing typed there is stored in the browser. Users page: "Waiting for your approval"
  (`#ms-u-wait-card`, `renderSignups`) with a role and Approve / Refuse, failures in words.
- **The inbox screen and its automatic check** (18 Nov 2026, owner: "improve the confirmation design with a cool animation, and the
  confirmation link should be automatic"): every sign-up answer carries `watch` (a random code; only `watchHash` is stored on a
  new pending record, so a repeat, a member's or a confirmed email gets a code that never confirms: the answers still look
  alike). `GET /api/signup?watch=<code>` answers only `{ state: 'confirmed' | 'waiting' }` (unknown or expired = waiting; 1,200
  an hour per IP). Page: after "Create account" the panel shows `#ms-su-sent` (style `#ms-su-sent-css`): an envelope that takes
  its letter and closes after a paper plane flies in, a "1" new-mail badge and a light orbiting it, three steps in a card (sent /
  confirm / the owner approves), "Open Gmail" (Outlook, Yahoo, iCloud, Proton) for
  known domains; it asks every 4 s while visible, at once when the page comes back (from the email app), for 45 minutes, and
  turns by itself to "Email confirmed" (the envelope squeezes into a check that draws itself, the glow turns green, confetti made
  by the script, a short buzz on Android). 2D only (a 3D flip clipped the glow). `?signup=verified` (the email's
  link) opens the same confirmed screen. No endless animation; reduced motion shows the end states. Nothing is stored in the
  browser (the code lives in memory). Test: `tests/signup.test.mjs` ("watch").
- Not checked live: neither sender has sent a real email from the build sandbox (no network to Gmail or Cloudflare); the
  binding's call shape (`send({ from: { email, name }, to, subject, text, html })`) is from Cloudflare's docs as summarised by a
  web search, the docs site itself was not reachable. Tests: `tests/signup.test.mjs` (fake store, clock, binding, SMTP socket).

## The watchdog's own timer (18 Nov 2026, owner: "lets go"; docs/owner-decisions.md items 15 and 31)
`watchdog.yml` sends the "council stopped" alert but ran only on GitHub's :11 / :41 cron (a few times a day) and after a
completed council run (none comes when the loop hangs inside a run). The Worker's 10-minute cron now runs
`/api/status?job=watchdog` FIRST in its chain (`CHAINED`; no new trigger): `api/_watchdog-kick.js` (no imports) reads the `at` of
council-data `snapshot.json` and `ict/snapshot.json` through `api/data.js` `readFile` and, when the council is over
`COUNCIL_MIN` 20 min old or the ICT desk over `ICT_MIN` 45 min outside the futures weekend (the limits and weekend of
`council/health.mjs`, a test compares them), starts `watchdog.yml` on main with `GH_DISPATCH_TOKEN` (Actions: write). At most once
per `GAP_MIN` 30 min: no start while a watchdog run is queued or running or one was created in the last 30 min, by anyone
(GitHub's run list is the marker, as `council/replay-due.mjs`). Not sure is no: an unreadable snapshot or run list, or no token,
starts nothing; a fresh desk asks GitHub nothing. The watchdog still decides what to send and keeps its `watchdog.json` mark, so
no alert is doubled; this path sends no message and writes no file. Guarded by `CRON_SECRET` (401 otherwise, `private, no-store`);
the public `/api/status` answer is unchanged. Tests: `tests/watchdog-kick.test.mjs` (8). Not checked live: the dispatch itself
(Actions cannot be started from the build sandbox) and whether the Worker's token has Actions: write.

## Working areas in the graphite look (17 Nov 2026, docs/design/aureum-theme.md)
Charts (`#v-charts`), the Council workspace (`#v-council`) and the trade dialog (`#ms-tv`). Display only. `<style id="ms-wa-css">`
(between `#ms-hc-css` and `#ms-sz-css`) maps the `--au-` tokens to local `--wa-` names, each falling back to the old variable, and
re-points the Charts chrome tokens (`--cx-*`): neutral selected state (surface-2 + hairline), active Council tab = surface-2 + 2 px
accent bar, flat 12 px cards, sans titles weight 650 / 600, sticky Trades table header, 2 px accent focus ring; Style sits beside
Indicators on the right. No hex in it (only the spec's two shadows). The chart canvas reads `--au-surface` / `--au-ink-3` /
`--au-line` when defined (`auChart` beside `THEMES`, called from `applyTheme`); candle colours untouched. Bug fixed: the markup
switch (`setMode` and its click handler) matched every `[data-mk]` button, including the Council calendar's market filter
(`data-mk="all|xau|nq|pairs"`): the calendar never showed its selected market and a tap on "Gold" there reset the chart markup to
Meridian; both are now scoped to `.mk-mode`. The veteran discussion's "STRATEGIST" label no longer runs into its text.

## Vercel (7 Nov 2026, owner: move to Vercel Pro) — stage 1
`vercel.json` (since 12 Nov 2026 Vercel does NOT build: it serves the committed `out/`, which CI's build job checks against `sh scripts/build.sh`; the build cost about $60 of $99 over 7-12 Nov. Never put the build back into `buildCommand`; `/macro-dashboard/*` rewritten to the root so index.html's asset paths
work, `/gold`, `/macro-desk`, `/backtest`, `/cdata`, `/md/*`, `/api/mcp/<key>` rewrites, no-cache on HTML). The first stage's
`api/kick.js` (Vercel crons dispatching the GitHub workflows) is gone: the crons now call `api/run.js` directly (below) and
`/api/alert-cron`; `CRON_SECRET` guards them (compared in constant time); never commit it. GitHub Pages keeps deploying in
parallel (`deploy.yml`).
Status 7 Nov: Vercel project `macro-dashboard` (prj_4krxNideb9D2LfdcXkAWtAwzPLST) in team `xau` (team_40SuZQP47lNHxjlzDc8PeRH5),
production https://meridianx.dev. Protection: previews only (production public). The build copies only the pages,
assets and icons to out/; council/ and ict/ ship inside the api/run.js bundle and are never served. Owner wants the repo PRIVATE:
- api/data.js serves council-data files at /cdata/* with GH_TOKEN/GH_READ_TOKEN (falls back to the public raw file while none is set);
  the site uses /cdata on Vercel (window.MS_CDATA) and raw.githubusercontent elsewhere; MT5/cTrader bridges default to /cdata/mt5/signals.csv.
  Since 9 Nov only the guest allowlist is public; everything else needs a session (see "Server-side sign-in").
- api/run.js runs one council round (cron every 4 min, ~75 s) or ICT round (:04/:19/:34/:49, ~35 s): downloads only the files the job
  reads, runs the unchanged script in /tmp, commits the changed files to council-data via the Git Data API. RUN_MODE=live commits and
  sends alerts; otherwise dry run (no commit, alerts off). Owner, 7 Nov 16:3x: GitHub Actions is the council runner (council.yml);
  the Vercel council job stands down while Actions saved in the last 10 min and takes over by itself if the loop stops. A full
  cut-over (GH_TOKEN + the trader's NTFY/Telegram/FUT env on Vercel, RUN_MODE=live, the GitHub loop removed, repo private) has not
  happened; a private repo would end the free Actions minutes the loop relies on (see docs/owner-decisions.md, item 32).
Since 8 Nov the project deploys from GitHub `main` (production only, and only when a served file changed: `scripts/vercel-ignore.sh`).
Server-side login landed on 9 Nov (below); broker-order functions are a later stage.

### Vercel Pro features in use (7 Nov 2026)
- **Firewall** (project WAF): custom rules "Block scanner probes" (PHP/WordPress/dot-file paths, deny), "Only reads outside the API" (POST/PUT/PATCH/DELETE outside /api → deny), "Rate limit data" (/cdata 600/min per IP), "Rate limit API" (/api 30/min per IP); OWASP php/lfi/rfi/java/scanner-detection on deny, sqli/xss/rce/generic on log; managed AI-bot blocking. No persistent (timed) blocks: a shared mobile IP must never lose the site for an hour. Bot protection is NOT on: MT5/cTrader read /cdata/mt5/signals.csv without a browser.
- **Edge Config** store `meridian-flags` (ecfg_cma62alpxbxii4mkvlvxnixfi257), env `EDGE_CONFIG`, read by `api/_flags.js`: `runMode` (overrides RUN_MODE, no redeploy), `paused` (["council"], ["ict"], ["all"]), `notice` + `noticeLevel` (bar across the dashboard top). Edit it in Vercel → Storage → Edge Config.
- **Market data: OANDA** (`api/bars.js`, served at `/md/bars?sym=&tf=&n=` or `&from=&to=`): spot XAU/USD and forex mid candles, UTC daily alignment, edge-cached 2–60 s (past windows a day). Env `OANDA_TOKEN` (+ `OANDA_ENV=live` for a live account; default practice). Without the token it answers 503 and the page falls back to Binance/Kraken/Bitstamp with the PAXG→spot offset; with OANDA the offset is 0. Firewall "Rate limit market data": /md 900/min per IP. Crypto stays on Binance/Kraken. The bots (council/ict) still use their own feeds.
- **Live ticks**: `api/stream.js` at `/md/stream?sym=` streams OANDA prices as Server-Sent Events (≤5/s, closes after 270 s, EventSource reconnects); the page opens it only while the market is open and moves the forming candle on every timeframe. Instrument map in `api/_oanda.js`.
- **Link previews**: `api/og.mjs` (@vercel/og 0.11.1; 1.0.x fails to load in plain Node) draws a 1200×630 PNG with gold spot, 24 h change and a 2-day line from /md/bars; og:image / twitter:image point at it (edge-cached 10 min).
- **OANDA-only markets**: XAG/USD, NAS100, US500, USD/JPY (pip 0.01) have no exchange fallback.
- **OANDA symbol map** (`api/_oanda.js` `LIST` → `SYM` page key → instrument, `DEC` display decimals, `GROUP`; 8 Nov 2026, so the breadth
  studies can test every market): `tf` also takes OANDA's `D` and `W` (weekly, Monday-aligned). All keys lowercase, same rate limit / caching / candle
  shape; `tests/oanda-symbols.test.mjs` checks the map. Metals `xau xag xpt xpd xcu xaueur xaugbp xauxag`; indices `nas100 spx500 us30 us2000
  de40 (DE30_EUR) uk100 eu50 fr40 ch20 nl25 es35 (ESPIX_EUR) jp225 au200 hk33 cn50 sg30 in50`; energies `bco wtico natgas`; bonds (CFD price)
  `usb02y usb05y usb10y usb30y de10yb uk10yb`; ags `corn wheat soybn sugar`; forex majors `eurusd gbpusd audusd nzdusd usdjpy usdcad usdchf`,
  crosses `eurgbp eurjpy eurchf euraud eurcad eurnzd gbpjpy gbpchf gbpaud gbpcad gbpnzd audjpy audnzd audcad audchf nzdjpy nzdcad nzdchf cadjpy
  cadchf chfjpy`, exotics `usdmxn usdzar usdsek usdnok usdsgd usdhkd usdcnh usdtry usdpln`. A key OANDA's practice API does not serve answers
  502 "OANDA 400 …" (never add a market to a trading rule without the owner).
- **Daily candle cache for research** (`.github/workflows/daily-cache.yml`, Saturdays 03:17 UTC + dispatch, free; `scripts/daily-cache.mjs`
  through the keyless proxy): council-data `research/daily/<key>.json` = `{ sym, inst, tf: "D", src, updated, cols: [t,o,h,l,c,v], rows: [[unixSec,
  o, h, l, c, volume], …] }` (complete UTC daily candles, full OANDA history, ~50 bytes a day) for every mapped key, and `research/daily/_index.json`
  (rows / first / last / status per key; a market the proxy or OANDA rejects is `status: "error"`, the rest is saved). Studies read
  `/cdata/research/daily/<key>.json` instead of calling OANDA; a re-run refetches only the last week and merges by time.
- **Price alerts (Web Push)**: dialog `#ms-pa` (chart bell, Settings → Price alerts, Ctrl K). Device list in localStorage `ms-pa` + Blob `push/<device>/…` via `api/push.js` (with the push subscription). `api/alert-cron.js` runs every minute: OANDA S5 candles since each alert was set, web-push (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY env), removes fired alerts and dead subscriptions. `sw.js` shows the notification (it no longer caches data/API calls). `app.webmanifest` makes the dashboard installable (needed for iPhone push).
- **Users: Vercel Blob** (private store `meridian-users`, store_9ViGtEotT2PeSlXc, env `BLOB_READ_WRITE_TOKEN`): `api/users.js` GET (owner session: every member + the built-ins' public records; a member: their own record; guests 401; never a hash; falls back to council-data users.json read on the server if the store is empty); POST saves the whole list for the owner's session (or `ownerPw`): records go up without hashes and keep the stored / built-in one, `pw` sets a new password (hashed on the server, refused if another account or the owner uses it). Each save is a new `users/<time>-<rand>.json`, older ones deleted. Account changes need the Vercel site (no GitHub-token path any more). `package.json` holds only the functions' dependencies: `@vercel/blob`, `@vercel/og`, `web-push` (pinned versions).
- **`/api/status`**: notice + age of each bot's last round; the dashboard shows "Council bot behind" / "ICT tracker behind" to signed-in users (council > 20 min; ICT > 45 min outside the weekend).
- **Web Analytics** (custom events: View {view}, Sign in {result}, Guest, Trade review) and **Speed Insights**, loaded from /_vercel/* only on the Vercel site. Fluid compute, skew protection (12 h) and preview-only deployment protection are on.

## Loop watchdog (8 Nov 2026, reliability: the council's own health alert)
`council/health.mjs` (pure `problems()` + `decide()`, file `main()`) reads council-data snapshot.json / health.json / trades.json /
ict/snapshot.json and reports: loop stopped (snapshot `at` > 20 min, "expected ≤ 10"), a failed council.yml run, ICT desk stopped (> 45 min,
not in the futures weekend), open trades on an open market not re-checked for 60 min, the data check missing 90 min, the same
`snapshot.errors` key on 3 consecutive observed rounds, a feed health.json calls stale 30+ min (datacheck alerts first; this escalates).
ONE phone alert per state change (new problem / "Council back" / "still n problems"), a reminder every 12 h, marked in council-data
`watchdog.json` `healthSent` like coach.json decaySent; every channel failing keeps the old mark. Run only by
`.github/workflows/watchdog.yml` (cron :11/:41, every completed Council trader run except pending-push cancels, manual), never from the
loop it watches; it trades nothing and restarts nothing (council.yml's cron job does). GitHub fires the :11/:41 cron only a few times a day;
a Vercel-cron trigger is an open owner decision (docs/owner-decisions.md, item 15). Watchdog review of 6-8 Nov: 489 saves in 48 h
(one per 5.9 min), two outages (80 min: 330-min timeout; 262 min: a push cancelled the loop and GitHub fired the cron only twice that
day), zero data-branch push rejections in the logs read; the loop now aborts a stuck rebase and retries the hand-over dispatch.
Tests: `tests/health.test.mjs`.

## Desks in graphite (17 Nov 2026, owner: "do another one with other colors like grey"; spec docs/design/aureum-theme.md)
Display only, `market-structure.html`: the ICT, Gold playbook, LIT, Crypto and NQ SDV desks, the desk switch, Setup and Scanner.
One block `<style id="ms-dk-css">` (right before `#ms-ps-css`; every text 12 px or more, so the ICT typography test still holds):
inside these views `--gold` / `--gold-soft` / `--gold-line` / `--gold-ink` and the ICT desk's `--ict-*` tokens point at the
steel-blue accent (`--au-accent`, fallback #9db4d3 dark, #2f5e9e light), so every former gold mark turns blue without touching
the rule that draws it; cards flat with 12 px corners; selected segments are a raised neutral with a 2 px accent underline (the
ICT source switch was a gold fill); the desk switch is one look on every desk (each desk had its own colour). Header pattern:
title, ONE plain sentence (`.dk-ans`), the long description folded in `details.dk-more` (wording kept word for word). ICT:
`#ict-ans` ("n live trades open now. Latest signal: …", written by `render()` from `OL` and `T`), and the Signals card
(`#ict-sig`) now comes right after "Open now", before the markets strip. Also fixed: LIT / NQ SDV title tags styled, Crypto
READY green and IN ORIGIN amber (as Setup / Scanner), the LIT replay card escaped its strings twice ("&#39;"; the parse already
escapes them), its setups table scrolls under a sticky header, the Gold playbook's cards say "could not be loaded" when no
candles came (`.gp-fail`), and the Council calendar's today cell lost its gold outline (`#v-council .cal-d.today`).

## Sign-in and guest polish (9 Nov 2026)
Gate card (`#ms-gate`, CSS `#ms-gate3-css`, stays dark in every theme): "Sign in to the desk", a hidden fixed `username` field for
password managers, `#ms-gate-eye` show/hide (44 px, aria-pressed), one reserved message row `.gate-msg` (helper line, Caps Lock hint
or the error, so the button never moves). Submit (Enter) sets `aria-busy` + "Signing in…" with a bounded spinner and a 15 s timeout;
errors name the reason (empty, not accepted, 429 too many tries, 5xx server, offline / unreachable / timeout) with `aria-invalid`.
Phones: the card first, the live strip and proof under it, no tape. Proof cards use neutral wording (no system or rule names). No
infinite animation on the gate (live dot rings three times, the tape is static). Guest page order: charts, gold trade, results strip,
`#g-curve` (cumulative R of `sysClosed()` over 90 days, `renderGuestCurve()` from `renderGuestCal()`, fixed plot height), the P&L
calendar, then the invitation "Want a seat at the desk?" last. Shorter guest banner; the locked markup switch gets its own row on phones.

## Sign-in card and guest page: honest and main system only (11 Nov 2026, quality round)
Walked signed out and as a guest (390 px touch, 1440 px, dark / light / midnight; `/api/login` stubbed for every error state).
- **What a stranger is shown is the main system only.** The sign-in card's proof counted every open shadow trade ("Open now 25"
  with no main-system trade open) and named the newest shadow signal; `window.msGateProof(trades, ictReplay, now)` (pure, `MAIN` =
  `SYS_K`) now counts and names main-system paper trades only, a box whose file did not load keeps its dash, and the ICT card reads
  "ICT replay · a backtest", n, "since <replay.from>", "before costs" (it said "since 2020"; the replay starts 1 Aug 2025).
- **Guest memory** (`GUEST_DATA`, `guestRow`, next to `sysClosed`): for the public role, whatever the loader stores in
  `COUNCIL.trades / research / replay / snap` passes through setters first: main-system rows only, cut to `GUEST_F` (no name, pair,
  note, feat, blockedBy, pm), the snapshot cut to prices. Before, the hidden Home / Setup / Council views of a guest held 26 shadow
  trades with "Blocked by: …" and the scanner's setup texts. Guest toasts (`councilAlerts`) are main-system only and say "Paper
  trade", not the system's name. Never read a guest file into the page past these filters. Still true and NOT fixed here: the
  guest files themselves (`/cdata/trades.json`, `snapshot.json`, `research.json`, `research/replay-2w.json`) carry every book with
  names and notes to anyone who fetches them, the page source carries the admin views' static text, and the hidden views still
  hold what the page computes in the browser from public candles (the top-down steps, the scanner). Closing that needs the
  server to cut the guest files (`api/data.js`), an owner decision reported on 11 Nov.
- **The server cuts the guest files** (11 Nov 2026, owner: "do what you think is best"). `api/_guestcut.js` (pure) + `api/data.js`:
  a `/cdata` request without a valid session gets the five guest JSON files cut to what the guest page and sign-in card draw; a
  signed-in member gets the whole file, byte for byte. Sizes on 11 Nov, whole → guest: trades.json 1,588 KB → 1.4 KB (5 rows),
  snapshot.json 62 KB → 0.9 KB, research.json 599 KB → 0.3 KB (1 row), research/replay-2w.json 806 KB → 190 KB (710 rows),
  ict/replay.json 2,100 KB → 62 bytes. `mt5/signals.csv` is never cut (the broker bridges read it without a session).
  - Rows and fields are the PAGE's definitions (`SYS_K`, `NQ_SYS`, `SYSG`, `GUEST_F`, `GUEST_DATA`); the lists are written once
    more in `api/_guestcut.js` and `tests/guest-files.test.mjs` fails when one drifts, and when the cut keeps a row or value the
    page's own guest filter would not. Snapshot: `at`, `nqLast` (price, at), per market label / name / price / dec / open /
    chg, and gold's D1 / H4 / H1 trend arrows (the sign-in card). ICT replay: `from` and `totals` n / wins / R.
  - Three values are rewritten so no row names its system: `id` / `addOf` become an opaque id (HMAC with the session secret,
    the same in every file; with no secret set they are stable but guessable), `k` becomes `'main'` (`'other'` for a replay row
    outside `SYS_K`; `'nq-open'` + session `'nyflip'` stay: every NQ row a guest gets is that one system), and a gold trade the
    trade card may show carries `card: true`. The page takes them: `if (PUB) SYS_K.push('main')`, `SYSG.includes(x.k) || x.card`,
    `msGateProof` counts `'main'`. The page's own filters stay (the GitHub Pages copy reads whole files).
  - Cache: only a request with no session cookie and no member mark is answered `public` (as before, 20 s at the edge); the
    page adds `&m=1` to a signed-in member's requests (`msData` `member()`), and any request with a cookie or the mark is
    answered `private, no-store` whatever it gets; `Vary: Cookie` on the five files. A wrong or expired cookie, the mark without
    a session, or the sign-in check failing all get the cut file. A file that does not parse, or a cut that throws, is a 503 for
    a visitor (the page says "could not be loaded"), never the whole file. **Never add a file to `GUEST_OK` without a cut.**
  - **What is still public, said plainly**: the `council-data` branch itself is readable on GitHub while the repository is
    public (the Pages copy and the smoke test read it there); this closes the site's own door, not that one
    (docs/owner-decisions.md item 32). Also public: `mt5/signals.csv` (live main-system orders with their system key), the page
    source (system keys, the admin views' static text), and what the page computes in the browser from public candles.
  - Other readers of council-data without a session, unaffected: `api/status.js` and `api/pine.js` use `readFile` (not
    `/cdata`); the MT5 / cTrader bridges read only the csv; index.html and macro-desk.html read members' files.
- **A backtest is called a backtest.** The guest "Last 90 days" curve is mostly the replay of the rules on past candles (11 Nov:
  40 of 45 trades, +10.2R, against 5 forward paper trades, −2.05R) and was all labelled "paper trades". `guestSplit` counts the two
  apart; the replay is drawn dashed, the forward record solid from a dotted marker, and the label, the count, the note and the
  plot's aria-label name both; the calendar note gives the date before which days are a backtest. No number changed.
- Empty states: the trade card says loading / could not be loaded / no gold trade (it vanished); the strip, curve and calendar say
  when council-data could not be read (the calendar said "No closed trades"); "Floating now" no longer calls a waiting order open.
  The curve redraws when its plot gets a width (`ResizeObserver`): results that arrived first left "Loading results…" on screen
  until the next data load (2 of 3 desktop loads).
- Sign-in card: the page behind is `inert` while the card is up (`msGateInert`; Tab used to reach "Skip to content" behind the
  `aria-modal` card), closing hands focus back to the button that opened it, and Caps Lock + an error no longer stack and push the
  button (the wrong-password line names Caps Lock). The gate's layout shift and `loadCouncil` were left to the load-performance pass.
- "↓ Gold trade and results" did nothing: as a `#g-setup` link it changed the address, and the view router scrolled back to the
  top. A click handler scrolls to `#g-merged` and leaves the address alone. A guest's account menu no longer offers the profile.
- Tests: `tests/qa-sweep.test.mjs` (the five "sign-in card" / "guest" checks run `msGateProof`, `GUEST_DATA` and `guestSplit`).

## Phone sign-in like the owner's Figma example (17 Nov 2026, owner: "and the login as well, only for the phone")
Display only, up to 640 px, one block at the end of `#ms-shell-css`: the gate card is the screen (no frame), the mark centred,
title and one line, the password with its eye, "Continue as guest" and the invitation as quiet centred text, a full-width pill
Sign in at the bottom of the first screen (`.gate-card` flex column, its `form` `display: contents` so the button can sit last;
submitting unchanged), the live strip and proof under it. A device where someone was signed in keeps `localStorage ms-was-in`
(no name, no account) and its phone title reads "Welcome back". Wider screens unchanged; the laptop version is a mockup only.

## Sign in with email or username; unique usernames (18 Nov 2026, owner: "login with email or either username and password … unique username, so no repeated ones")
- **Sign-in** (`api/login.js` `{ id, password }`, `api/_session.js` `login(deps, pw, id)`): `id` = the account's username (its KEY,
  lowercased) or the email on its stored record; the owner is `owner` or `admin`. Only that account is checked; every miss is the same
  401. **Without an `id` only the owner and the built-in members are checked** (owner, 18 Nov 2026: "password-only login, only for
  built in users"; `deps.builtIns || A.BUILT_IN` keys, their current stored hash); sign-up and reset refuse only the owner's or a
  built-in's password (`pwClash`), members' passwords may repeat. The field is optional on the card, which
  asks "Email or username" (`#ms-gate-u`, `autocomplete="username"`, phone order 3 above the password) and sends `id`.
- **Usernames** (`api/signup.js` `userOf`, `USER_RE` 3-24 of a-z 0-9 "-", not starting with "-", case-insensitive; `RESERVED`
  owner / admin / aureum / desk / guest / help / support / root / system / council / member / api): required at sign-up (`#ms-su-u`,
  suggested from the name until typed), 409 `{ field: 'username' }` when a member, a built-in or another waiting request holds it;
  stored on the request, shown on the owner's approval list, and approval makes it the account's key (409 if it was taken meanwhile;
  a request from before usernames gets the old name-derived key). The "seat is ready" email names it. Built-in members' usernames
  are their keys (fred, orlando, luxus, carlos). The Profile hero shows "Username: <key>" (`#ms-pf-user`).
- **The welcome shows the photo**: `msGateWelcome` reads this device's `ms-photo-<name>` / `ms-name-<name>`, else GET `/api/profile`
  (1.5 s cap; a `data:image` only); if the photo is in when the lock turns (780 ms) it pops in inside the drawn green ring with a
  small check badge, else the check stays; the title is "Welcome back, <display name>".
Tests: `tests/signup.test.mjs` ("usernames"), `tests/gate-welcome.test.mjs`.

## Home's forward line, data revalidation, the logo on the sign-in screen (18 Nov 2026, owner: "yes" to the next three builds)
- **Home** (`#hs-fwd`, class `adm`, under the headline, from 641 px): "Live book against its plan: <state> · n positions closed since
  <date>, R after costs · n open · See the forward record" from coach.json `forward` (`MS_FWD.brief` / `home` in `#ms-fw-js`; no new
  figure, nothing fetched; hidden without a reading). Test in `tests/qa-sweep.test.mjs`.
- **msData revalidates**: the last ETag and text per file and variant (`V`, key `m|` / `g|` + file) stay in memory; a later read
  sends `If-None-Match` and a 304 hands back the same text (no body). Only for the site's own `/cdata` (never the raw GitHub copy:
  a preflight). Checked live: `/cdata/snapshot.json` answers 304 with 0 bytes. Test in `tests/desk-load.test.mjs`.
- **Sign-in screen**: the desktop left side leads with the mark at 44 px and a larger wordmark (`.gs-brand`, last style block); on
  phones the card's wordmark is `inline-flex` again (a flex column made it a block and the words ran together: "AUREUMDESK").

## Face ID / fingerprint sign-in with passkeys (17 Nov 2026, owner)
Owner: "Face ID or fingerprint login", like the Face ID button of the Figma login. WebAuthn passkeys; the password stays the
primary way in. No npm dependency: `api/_passkey.js` (pure) reads CBOR, COSE keys (ES256 P-256 and RS256 only), authenticator data
and DER signatures (to raw r || s) and verifies with WebCrypto `crypto.subtle`; `api/passkey.js` is the endpoint (Worker route in
`cloudflare/src/worker.mjs`, `vercel.json` `functions`).
- **Ops** (every POST refuses a foreign Origin): `reg-options` / `register` / `rename` / `remove` and GET (list) need the session
  cookie; `login-options` / `login` do not. Options ask for a discoverable credential (`residentKey: 'required'`) and
  `userVerification: 'required'`, attestation `'none'` (not verified; the key comes from the authenticator data). Checked: client
  data type, challenge, origin (the request's own `https://<host>`, or `http://localhost:<port>`), `crossOrigin` not true, RP ID
  hash, UP and UV flags, the signature over authData || SHA-256(clientDataJSON), the sign counter (a counter that does not grow is
  refused once either side is non-zero; synced passkeys that stay 0 pass), the user handle when sent.
- **RP ID** (`rpFor`): `aureumdesk.co.uk` for both aureumdesk.co.uk and www (one passkey serves both); the workers.dev host and
  `localhost` as themselves; env `PASSKEY_HOSTS` adds hosts; any other host gets 400 (no passkey on an unknown address).
- **Challenges** are stateless: HMAC-signed with a key derived from the session key (`S.secret`), bound to the operation, the RP ID
  and (registration) the account, 5 minutes; a used nonce is kept in the store until it expires, so a challenge works once.
- **Sign-in issues the same session as `/api/login`** (`S.issue`, `S.setCookie`, answer `{ account }`; a test compares the two).
  The account is re-read from the user list (removed / disabled: refused; list unreadable: 503, fails closed). Each passkey keeps
  `fp` = the session's keyed fingerprint of the password hash it was made under (`S.fingerprint`): **a password change ends every
  passkey of that account**, as it ends sessions (code `password-changed`, the page says to turn it on again). Failed sign-ins count
  in `api/_guard.js` with failed passwords (429 after 10 from one address). The owner may use a passkey too.
- **Store**: one private file `passkeys/all.json` (`{ creds: { <credential id>: { u, alg, pub (JWK), counter, fp, name, at,
  used } }, seen }`; public keys only, no hash), overwritten in place and read with `cache=0` (the freshness rule; listed in
  `tests/blob-fresh.test.mjs`), one write at a time per instance. At most 10 passkeys a member, 2,000 in all. Device name from the
  User-Agent (iPhone, Mac, Android phone…), renamable.
- **Page** (`market-structure.html`, one self-contained block right after the sign-in card: `<style id="ms-pk-css">` +
  `<script id="ms-pk-js">`; `window.MS_PK`): the button `#ms-gate-pk` / `#ms-gate-pkb` "Use Face ID or fingerprint" (face-scan glyph)
  sits in the form after Sign in, shown whenever WebAuthn exists on a secure page with the API; on the phone (<= 640 px) it is
  icon-over-label, centred under the password (`order: 5`, above the bottom Sign in pill); wider, a secondary button under Sign in.
  The password field has `autocomplete="current-password webauthn"` and the script starts conditional mediation, so a passkey is
  also offered in the field's own suggestion list. Success = the password form's path (store `ms-acct`, reload). Errors in words in
  `#ms-gate-err` (cancelled or no passkey here -> "Sign in with your password, then turn on Face ID in your Profile"; removed;
  password changed; 429; offline). Profile: switch row `#ms-pf-pkrow` ("On for this device" / "Off") in the account list, a More row
  `data-pf-go="ms-pf-pk"` and the card `#ms-pf-pk` (devices with Rename / Remove, "Turn on for this device"); hidden for guests
  and where WebAuthn is missing. After a password sign-in (a `sessionStorage ms-pk-pw` flag set on submit) on a device with a
  platform authenticator and no passkey here, `#ms-pk-offer` asks once per account and device ("Turn on Face ID for next time?",
  `ms-pk-asked-<u>`). Browser storage holds only public ids and flags: `ms-pk-<u>` = this device's credential id.
- Tests: `tests/passkey.test.mjs` (12: a software authenticator built with WebCrypto, real CBOR attestation objects and DER
  signatures, P-256 and RSA; refusals for origin, RP ID, challenge (foreign, other account, expired, reused), UV, signature,
  counter, user handle, removed / disabled / password-changed accounts, unreadable list, own-only rename / remove, the 10 limit,
  the rate limit; a CBOR unit test). Checked end to end in Chromium with a CDP virtual authenticator (register from the offer,
  Profile switch, sign-in through the suggestion list and through the button, `/api/me` after, remove, refusal after removal).
  Not checked: real Face ID / Touch ID / Android hardware, Safari and iCloud-synced passkeys, the live Worker and Blob store.

## Server-side sign-in (9 Nov 2026, security fix, owner: "Fix it properly")
The audit found password hashes readable by anyone (GET /api/users, `window.MS_USERS`, `MS_ADMIN_HASH`) while the page used a hash
as the session (localStorage `ms-admin`), so a pasted hash acted as that account and `/api/profile` took `{u, h}`; owner-only views
were CSS-hidden and /cdata served every file. Now:
- `api/_accounts.js`: `OWNER_HASH`, built-in members `BUILT_IN` (moved from the page), `userList` (built-ins overridden by the Blob
  list, disabled removed, "owner" reserved; throws 503 when the list cannot be read = fail closed), `blobUsers` (first-run fallback
  reads council-data users.json on the server, never through /cdata), `publicRecord` / `stripHashes`.
- `api/_session.js`: token = base64url JSON `{v:1, u, n, r, f, pv, iat, exp}` + HMAC-SHA256; `f` = keyed fingerprint of the
  password hash (a password change or a re-used key ends old sessions), 30-day expiry. Key: env `SESSION_SECRET` if set (16+ chars),
  else HMAC(`CTRADER_LINK_KEY` or `CRON_SECRET`, "meridian-x/session/v1"); none set -> sign-in 503. Cookie `ms_session`: HttpOnly,
  Secure, SameSite=Lax, Path=/. State-changing calls also refuse a foreign `Origin`.
- `POST /api/login {password}`: constant-time compare against the owner and every member (no early exit); every failure is the same
  401 "Password not accepted"; 503 when the list is unreadable. Returns `{account: {u, name, role, ict?, ct?, mcp?, perms?}}` + cookie.
  `POST /api/logout` clears it. `GET /api/me` re-checks the list on every call (current role / perms; removed or new password ->
  `{account: null}` and the cookie cleared; renews a session older than a day; 503 when unreadable).
- Session checks: `/api/profile`, `/api/users` (above), `/cdata` (`api/data.js`, user list cached a minute per instance), and the
  owner's session also opens `/api/bridge` downloads and the `/api/tv-webhook` URL/log (the owner password still works there).
  ctrader-link, mcp `mykey`, users `ownerPw` keep taking the real password.
- `/cdata` guest allowlist `GUEST_OK` (api/data.js, public edge cache + CORS; since 11 Nov a guest gets these files CUT, see "Sign-in card and guest page"): trades.json, snapshot.json, ict/replay.json,
  research/replay-2w.json, research.json (guest view, sign-in card proof, guest results/calendar) and mt5/signals.csv (the EAs).
  Everything else: 401 without a session, `Cache-Control: private, no-store`, no CORS. Never served: ctrader/tokens.json, users.json.
  `loadCouncil` fetches only the guest files for `PUB` (same list). `api/status.js` / `api/pine.js` read council-data with
  `readFile` instead of fetching /cdata.
- Page: head script reads localStorage `ms-acct` (non-secret account info) to draw owner / member / guest at once (`data-mode`,
  `data-role`, `data-deny`, `msPerms` unchanged); after load `/api/me` confirms it and the page reloads only when the answer differs.
  Old `ms-admin` / `ms-user` / `ms-user-rec` are ignored and cleared: everyone signs in once again. The gate posts the password to
  `/api/login`; `msSignOut()` calls `/api/logout`. `MS_ACCT.u` replaces `ms-user` (cTrader link, MCP card). The Users page gets the
  built-ins' public records from `/api/users` (`window.MS_USERS`, empty otherwise).
- `backtest.html` (ChronosTrade) and `macro-desk.html` ask `/api/me`; signed out they show "Sign in on the desk first".
- GitHub Pages / local copies (`github.io` or file:): no API, so no sign-in (the gate says so); the guest view reads the public raw
  council-data as before (`MS_CDATA` unchanged), and the macro desk there skips the check. Once the repo is private those copies
  show nothing; meridianx.dev is the site.
- Tests: `tests/auth.test.mjs` (login, same error, disabled, fail closed, tamper / expiry, /api/me refresh, users without hashes,
  cdata allowlist), `tests/profile.test.mjs`, `tests/security-review.test.js`. The ChronosTrade audit stubs `/api/me`.
- The old hashes were public for days: the members' and the owner's passwords should be changed (Users page "New password";
  the owner's in `api/_accounts.js`). Still open on 9 Nov, with stronger hashing: docs/owner-decisions.md items 1-2.

## Styled dialogs (8 Nov 2026, owner: native prompt boxes "very ugly")
`assets/ms-dialog.js` replaces the browser's prompt / confirm / alert on market-structure and ChronosTrade with a `<dialog class="msd">`
themed from page tokens: `await msAsk(label, value, {title, ok, type, max})` (null on cancel), `await msConfirm(msg, {title, ok, danger})`,
`msAlert`, `msCopy` (clipboard fallback). `window.alert` routes to it. Don't add native `prompt(`/`confirm(` calls; the audit clicks
`dialog.msd button.pri`.

## Desk notifications (9 Nov 2026, owner: bell in the corner, pops onto the screen at sign-in, owner sends to all from the profile)
`api/notify.js`: GET (signed-in session) → last 50 `{ id, at, title, body }`; POST (owner session, same-origin) `{ title ≤ 80, body ≤ 1000 }`
or `{ remove: id }`; private Blob `notices/list.json` (100 kept). Page: bell `#nt-bell` in the header (badge = unread; panel lists all),
unread ones slide in one at a time from the top (oldest first, Next / Mark all read), polled every 2 min and on tab focus; read state
per account in this browser (`ms-nt-seen-<u>`). Owner: Profile → "Send a notification" (`#ms-pf-nt`, list + delete). The price-alert
toggle `#ms-alerts` now uses a pulse icon so the bell means notifications only. Tests: `tests/notify.test.mjs`.
Audit 9 Nov (`tests/audit-nov9.test.mjs`): `/api/logout` and `/api/sounds` POST refuse a foreign Origin; the notify / sounds / profile Blob reads
throw on a failed read (they used to return empty, so the next save overwrote the list, the other sound or the photo); veteran
expectations fill a consensus the calendar posts after the first capture but before the release (never after).
**Email too (25 Nov 2026, owner: "Email them")**: `POST /api/notify { title, body, email: true }` (the owner's session; Profile → Send a notification has the box "Also email it to everyone who has an email address on file") mails the notice to the owner (`OWNER_EMAIL`, else `GMAIL_USER`) and every enabled member with an address on file, once each, at most 60, through the sign-up senders (`signup.js` `mailer`). Addresses are never logged or returned (counts only: `email { ok, failed, recipients }`); an unreadable member list or a failing sender never loses the notice. No permission filter: a notice by email goes to every address. Test: `tests/notify.test.mjs`.

## API hardening (9 Nov 2026)
`api/_guard.js`: one per-IP table of failed password checks shared by `/api/login`, ctrader-link `session`, mcp `mykey` and the
owner-password fallbacks of users / sounds / bridge / tv-webhook (the owner session is tried first there): 10 failures in 10 min →
429 + Retry-After (sliding window, a right password does not reset it, in memory per instance, on top of the firewall's /api limit);
the sign-in card shows the 429 text. `bearerOk` compares `CRON_SECRET` in constant time (run.js, alert-cron.js). `/api/status` (public,
edge-cached) no longer carries the runner's `stack` / `cause` (the error line and step stay; the Blob report keeps the rest). Public
errors are generic (bridge GET, push 500). push.js caps what a device may store (endpoint ≤ 1024, p256dh ≤ 200, auth ≤ 100 chars;
non-object alerts 400). alert-cron skips a malformed device record instead of failing every device. MCP `granted`: an explicit
`perms.mcp` wins over the record's `mcp` flag (as `msPerms`). `/cdata` answers GET / HEAD only; bridge GET / POST only; profile
refuses a non-object JSON body (400, was 500); a failed sounds read is answered `no-store`. Tests: `tests/api-hardening.test.mjs`.
Review of 11 Nov 2026 (every function read; `tests/api-review.test.mjs`): three fixes. (1) `/api/push` (no sign-in) took a price
such as "1e999": it passed "> 0", was stored as null, and `alert-cron` then threw for that device and ended the round for every
device after it, each minute. Push now wants a finite price and time; the cron leaves out an alert that is not whole and one
device's failure never stops the others. (2) `/api/mosha-lessons`: the owner's `remove` let a `book` or `add` sent in the same
body through (the owner reads and removes, only Luxus teaches); only the `remove` is carried out now. (3) `api/mcp.js` `granted`:
with an `MCP_KEYS` entry the stored user list was not read before `ictLevel`, so the first call on a cold instance got the
built-in ICT level whatever the Users page said; the list is read first for every key (an explicit key is still a grant while
the list cannot be read). The same file re-checks: a foreign Origin on every state-changing endpoint, `/cdata` path handling,
the Mosha assistant's key against every other endpoint, who teaches, who writes whose record, where `ictApply` can come from.
Blob freshness audit (11 Nov 2026, after the Academy lost a verdict to a stale read; `tests/blob-fresh.test.mjs`, lagging fake
Blob service `tests/fixtures/blob-lag.mjs`). The Blob CDN serves a file that was OVERWRITTEN IN PLACE with its old bytes for
up to a minute; a read with `?cache=0` asks the origin. Every reader / writer under `api/` was read:
- **Overwritten in place, read through the CDN until now** (old data on another instance, and its next save dropped what was
  stored in between): `notify.js` (notices/list.json), `profile.js` (profiles/<key>.json), `sounds.js` (sounds/config.json),
  `mosha.js` (mosha/trades.json), `mosha-lessons.js` (mosha/lessons.json, mosha/book.json). Each store now reads through
  `fresh(url)` (`?cache=0`), as `_academy-store.js` does. A lesson's picture is written once under its own name and may come
  from the CDN. **Rule: a module that writes with `allowOverwrite: true` reads with `cache=0`** (a test lists the six files).
- **Not affected, a new file name per save** (`addRandomSuffix: true`: a new URL, no CDN copy can exist; the reader takes the
  newest from the listing): the user list (`users.js` writes, `_accounts.js` `blobUsers` reads: sign-in, `/api/me`, profile,
  users, ctrader-link, the connectors), price alerts (`_alerts.js`), cTrader link tokens, TradingView alerts, run reports, the
  bridge ping. So a changed password, a removed member or a removed permission is never honoured from a stale Blob read.
- **What does lag by design**: `S.fromRequest(…, { cacheMs: 60e3 })` keeps the user list a minute per instance (and up to 10
  minutes while the list cannot be read) for READS on `/cdata`, notifications, the Mosha log and lessons. The one WRITE path
  that used it, a teacher's POST to `/api/mosha-lessons`, now checks the list as it is (a removed account, a new password or
  teaching switched off is refused on the next call); `handle` takes `d.deps` for tests.
- **Two small guards where real time passes between a read and its write** (not locks): `mosha-lessons.js` reads the list again
  after a picture upload (a lesson stored meanwhile is kept; a lesson removed meanwhile answers 404 and the picture is taken
  away); `alert-cron.js` reads a device's record again before saving it after the candles and pushes (an alert the device
  added meanwhile is kept, a device that removed itself is not written back).
- **Academy store**: its "own copy for a minute" shortcut is now used only while the listed ETag is the one its write returned
  (the upload-time rule, the fallback, let a write by another instance within 1.5 s go unseen for a minute and be dropped).
- **Still open, everywhere a file is overwritten in place**: two instances that both read and both write inside the same few
  milliseconds can lose one write (single-writer in practice: the owner, one teacher, one page at a time). The Blob client
  (2.8.2) has a conditional write (`put(…, { ifMatch: <listed etag> })`); it is not used because it could not be tried against
  the real service from the build sandbox and a wrong ETag form would refuse every save. Try it on a preview deployment first.
- Not verified against the real Blob service: that `cache=0` reads are read-your-writes, and that the listing is.

## API review (20 Nov 2026)
A correctness and security review of the server functions written or changed 17-20 Nov: `api/signup.js`, `_smtp.js`, `passkey.js`,
`_passkey.js`, `daily.js`, `_daily.js`, `_seen.js` (+ its calls in `me.js`, `login.js`, `users.js`), `battle.js`, `_battle.js`,
`cloudflare/src/battle-room.mjs`, `lse.js`, `_watchdog-kick.js`, `_gotobi-kick.js`, `chronos-coach.js`, `_chronos-coach.js`,
`trade-review.js` and the Worker's routing. Each defect has a test in `tests/api-review-20nov.test.mjs` that failed before its fix.
No trading rule, stop, demo lock, council or ICT file, page or secret was touched.
- **1. Daily email, members skipped for the day (medium).** The 06:30 job (and the owner's `send=all`) marked the day as sent and
  THEN read the member list with `.catch(() => ({}))`: one unreadable read sent the email to the owner alone and no member got it
  that day (`send=all` also used up its one send). Now `membersOf` is read first; unreadable = nothing sent, nothing marked, the
  job tries again at its next run (`email.why`), `send=all` answers 503. Test hook `d.userList`. Known cost: a list unreadable for
  the whole 3-hour window means no 06:30 email at all, the owner's included (sign-in is down then too).
- **2. Daily email, `?test=email&to=` from another site (low-medium).** An owner-only GET that sends mail had no cross-site check
  (`send=all` had one): a link on another page, opened by the signed-in owner, emailed the report to an address the link named
  (5 in 10 minutes) and with `fresh=1` paid for a model call. Both now share `fromElsewhere` (`Sec-Fetch-Site` cross-site /
  same-site refused; typed, same-origin or no header pass).
- **3. Daily email, `state.json` written from an old copy (low).** The job and `send=all` each wrote their end state from the copy
  they read at the start; an owner's `send=all` that ended after the job's run put `mailed` back to yesterday and the next run
  sent the 06:30 email again. Every write now joins its fields onto the file as it stands (`mark`).
- **4. Password reset, known addresses told apart (low-medium).** `forgot` answered the same words, but only after storing and
  mailing the link for a known address (hundreds of ms to seconds), and a failing reset store was a 500 for a known address
  only. The answer now leaves first; the link is stored and mailed after it (the Worker's adapter keeps the handler running under
  `waitUntil`), and a failure of that work is logged, never answered. Keep it so: nothing slow before `res.json` in that branch.
  A host that freezes a function at its answer would lose the email: the Worker is the only host.
- **5. Emailed links built from a header the client types (low).** `originOf` reads `X-Forwarded-Host` first (Vercel set it
  itself); on the Worker it was the caller's own header, so a forgot / sign-up request could have the member's link point at
  `localhost` or the old workers.dev host (a dead link, repeatable every 10 minutes per address; never another site, the host
  list holds). `cloudflare/src/adapter.mjs` `headersOf` now drops the header like the forwarded-for ones.
- **6. Sign-up, the mail provider's error shown to a visitor (low).** A failed confirmation email answered 502 with `why` = the
  provider's own error text and the shapes tried. The answer is the sentence alone; the reason is logged (addresses redacted)
  and the owner sees the tries through `/api/daily?test=email`.
- **7. The coach, provider detail to every member (low).** `errText` gave any signed-in account the provider's refusal text
  (it can name the model or the account) and the variable names to check. Only the owner gets that now; members get "could not
  be reached".
- **8. Names inherited from Object (low).** `/api/constructor` ran `Object(req, res)` as a handler (500 "ended without an
  answer") and `/api/lse?op=constructor` threw inside `target` (500): both lists are read with `Object.hasOwn` (404, 400).
- **Checked and found sound**: same-origin on every state-changing POST (signup, passkey, battle, coach, users, login) and the
  two battle Worker routes; the verify link and `watch` answer nothing but a state; no answer carries an email, hash, token or
  key except the owner's approval list (`?list=1`); sign-up gives one answer for a new, pending, confirmed and member's email;
  sign-in gives one 401; every in-place store (`signups/*`, `passkeys/all.json`, `presence/seen.json`, the daily / coach / review
  stores, notices) reads with `cache=0` and throws on a failed read, so no write follows one; tokens, watch codes and reset
  tokens are stored as hashes, single use, bounded lists; passkeys check challenge (signed, bound, once), origin, RP ID, UP + UV,
  signature, counter, the account as it stands and the password fingerprint, and count failures in `_guard`; CBOR / DER / base64
  inputs are length- and depth-bounded; SMTP header values and addresses cannot carry a line break; battle tickets cannot be
  read as sessions (own key, 2 minutes), the room only sees a verified ticket, messages are size- and rate-bounded and every
  setup field is clamped; the inbox is bounded and expires; `lse` is owner-only, GET, allowlisted, `redirect: 'error'`, never
  returns the key; the two kicks start one named workflow on `main` with no inputs, only when sure, and nothing live is in reach
  (the gotobi job holds the only order code, demo-locked); a cron failure never stops the chain (the adapter catches); every
  `api/*.js` endpoint is in `HANDLERS`; daily recipients come from the live user list (a removed or disabled account is not in
  it; `perms.macro === false` is skipped; test); `presence/seen.json` holds an account key and an ISO time only (`clean`).
- **Seen, left, said to the owner**: (a) sign-up is still timing-distinguishable (a new address waits for its email, a known one
  does not) and its "username is taken" check passes for the request's own email, so someone who guesses a waiting request's
  username can confirm its email; both need the 502 / 409 answers people rely on, and are limited to 5 tries an hour per
  address. (b) Every signed-in member can read the other members' usernames and names (battle invites, by design) and the
  coach's spend and budgets (`GET /api/chronos-coach`). (c) All per-IP and per-account limits are in memory per Worker
  instance. (d) A request body is read whole before any size check (the platform's limit applies). (e) Battle standings are
  each player's own report (a changed page can report any %), and a `stat` is still accepted after the host ends the battle.
  (f) The emails' HTML part is written as one line of several thousand characters, over SMTP's 998-character line limit;
  whether Gmail's relay minds was not checked (the Email Service binding is the first route). (g) `HOSTS` in `api/signup.js` and `api/_passkey.js` still names the deleted `meridianx`
  workers.dev host. **No secret needs rotating from this review** (none was found in an answer, a log line or a file).

## Load performance: delivery layer (9 Nov 2026, owner: "site-wide load performance")
Build-only, the source pages are untouched. (1) `vercel.json`: `/assets/*` and `/macro-dashboard/assets/*` WITH `?v=` →
`public, max-age=31536000, immutable`; WITHOUT `?v=` → `max-age=0, must-revalidate` (`has` / `missing` query `v`). Safe because
stamp-assets stamps every src/href and inline-style `url()` to an existing asset with its own sha256 (a changed file is a new URL);
URLs built in JS (`/assets/sounds/sl.mp3`) carry no `?v=` and always revalidate. Never add an /assets rule without the `has`.
(2) `scripts/self-host-fonts.mjs` (build.sh, before stamp-assets) turns each Google Fonts `<link>` in out/ into inline `@font-face`
on `/assets/fonts/` (variable woff2 per subset, same unicode-ranges and `font-display: swap`; SIL OFL, `assets/fonts/OFL.txt`) and
drops the Google preconnects: no render-blocking third-party CSS, no extra connections. Fonts come from `scripts/fonts-vendor.mjs`
(run by hand, `COMBOS`); a page asking for a family or weight range not in `assets/fonts/fonts.json` keeps its Google link and
`tests/delivery.test.mjs` fails until it is vendored. No font preload (it delayed first paint behind the chart library).
Measured (Playwright, phone 390 px / CPU 4x / 150 ms RTT / 1.6 Mbps, H2 + brotli q3 like the edge, live data replayed): cold
FCP −0.1 to −0.65 s on every page (macro desk 1.44 → 0.81 s, gold 1.57 → 0.92 s, Edge lab 1.50 → 0.94 s), warm loads make one
request (the HTML revalidation) instead of 3-6 asset 304s. Tried and dropped: inline JS/CSS minification (esbuild, −17% brotli on
the dashboard, no measurable time gain, adds a build dependency) and font preloads. Left for the page owners: the dashboard's
first load is 1.5 MB, two thirds live data (`cdata/ict/replay.json` ~400 KB, `trades.json` and `snapshot.json` fetched 2-3 times
under different cache-busters), and CLS 0.18 from the guest gate card (`.gate-wrap` / `.gate-card` resize after load).

## Installable app (9 Nov 2026, owner: "installable on phones and desktops")
`app.webmanifest` (id `/`, "Meridian X", standalone, `#08090c` = the desk's dark `--bg`, shortcuts /gold, /macro-desk, /backtest)
with icons in `icons/` drawn from the coin favicon by `scripts/make-icons.mjs` (any 192/512, maskable 192/512, apple-touch-icon 180,
badge-96 for push; run it by hand with Playwright, commit the PNGs). The old GOLD `manifest.json` and root icon-192/512 stay for old installs.
**Mark and icons, graphite (16-17 Nov 2026, docs/design/aureum-theme.md section 2):** the one drawing is `assets/aureum-mark.svg`
(brushed-silver rounded square, 8 px radius on 28 px, a bold "A" as a path in #16181B, no font); `assets/aureum-mark.css`
`.ms-coin` is the same letter as a mask (a test compares the paths). `NODE_PATH=$(npm root -g) node scripts/make-icons.mjs`
reads the SVG and draws every icon (any on transparent; maskable, apple-touch and the root icon-192/512 on #121315 with the
tile inside the 40 % safe circle; badge-96 = white tile, A cut out; favicon-32) and `icons/og-card.png` (1200 x 630 link
preview, vendored Inter embedded, not wired to pages yet). Manifest and pwa.mjs theme colour #121315 (`--au-bg`).
Tests: `tests/aureum-mark.test.mjs`, `tests/pwa.test.mjs`.
**Email logo** (18 Nov 2026, owner: "aureum should have a image or logo for email"): `icons/email-logo.png` (the mark + AUREUM
/ DESK on one line, graphite ink, transparent, 585 x 96 drawn at 3x by make-icons.mjs) heads every email of `api/signup.js`
**Email design** (19 Nov 2026, owner's screenshot: "improve the email design, make green shorter, remove red"): `api/signup.js` `html` =
the logo centred, a white card with a 3 px graphite top edge, a bold greeting, a larger button with an arrow, the fallback as one short
line "Button not working? Open this link (aureumdesk.co.uk)" (`shortLink`: the host only; the whole address is behind the link, the
token never printed), the note in a grey band, and a centred footer "Aureum Desk · aureumdesk.co.uk" WITHOUT the "paper-trading desk /
not financial advice" line. The sender picture in Gmail is not set by the email itself (a Google account for the sending address with
the logo as its photo, or BIMI, which needs a paid certificate): the owner's step.
(`LOGO`, always from https://aureumdesk.co.uk/, shown 195 x 32, alt "Aureum Desk"). PNG on purpose: most mail apps show no SVG.
- Build step `scripts/pwa.mjs out` (build.sh, before stamp-assets): adds the missing head tags to every built page (manifest,
  theme-color, apple-touch-icon, apple-mobile-web-app-capable / -title / -status-bar-style black, mobile-web-app-capable, and
  `/assets/pwa.js` which stamp-assets versions). Never hand-add these to page sources. It also writes out/sw.js `VERSION` = hash
  of pages + assets + icons + manifest + worker (data JSON excluded), so every site change is a new worker.
- `sw.js` rules (tests/pwa.test.mjs): navigations network-first, never cached, offline -> `/offline.html` ("You're offline —
  prices and trades need a connection"); `/api`, `/cdata`, `/md`, `/_vercel`, other origins, non-GET, Range: not touched (no
  respondWith, nothing stored: private data and API answers never enter Cache Storage); only `/assets/*?v=<hash>` is
  stale-while-revalidate (one entry per file). Unversioned assets (sounds) go to the network: the stale-sound bug cannot come back
  through the worker. Caches `mx-shell-<VERSION>` / `mx-assets-<VERSION>`; activate deletes older `mx-` / `meridian-` /
  `gold-terminal-` caches. skipWaiting + clients.claim: a deploy takes over within seconds of the next page load or of
  `assets/pwa.js`'s update check (tab visible again, every 15-30 min); open pages are not reloaded mid-use, only when they come back
  after 10+ minutes hidden with nothing in hand (`busy()`, 11 Nov note below). Push / notificationclick handlers unchanged (icons now /icons/).
- Kill switch: Vercel env `MX_SW_KILL=1` + redeploy -> the worker stops handling fetches and deletes its caches but stays
  registered (price-alert pushes keep working). One device: open any page with `?sw-reset` (unregisters + clears caches; that
  device's price alerts need turning on again).
- Install: iPhone Safari -> Share -> Add to Home Screen (needed for iPhone push); Android Chrome -> menu -> Install app; desktop
  Chrome / Edge -> install icon in the address bar.
- **Checked in a real browser with the worker ON** (11 Nov 2026): `node scripts/audit/pwa.cjs` (47 checks, about 25 s, in `ci.yml`
  `pages`; `PORT` = a FREE port, it serves `out/` itself with vercel.json's rewrites and cache rules; no network; every other audit
  blocks service workers). First visit, heavy use as the owner (Cache Storage holds only `/offline.html` and `/assets/*?v=`; 100+
  `/api`, `/cdata`, `/md` answers marked private and sent as cacheable never get in), offline on every page and back, a deploy under
  open pages (a copy of `out/` with one asset changed), the kill switch, `?sw-reset`, real push events, manifest, fonts. Found and fixed:
  - `assets/pwa.js` held the quiet-moment reload back for ANY open `<dialog>`. ChronosTrade's first-steps card is one (non-modal,
    up until dismissed), so that page never picked up a deploy by itself. `busy()` now means: a modal dialog, the cursor in a
    field, or text typed into a visible text box and not sent (that last case used to be reloaded away). A skipped reload is
    tried again at the next return.
  - `?sw-reset` with another window of the site open: the browser keeps the same worker and runs no install, so the page came
    back with no worker and no caches until the next deploy. The reset page leaves `sessionStorage mx-sw-reset`; the next load
    posts `mx-prime` and the worker in charge sets its caches up again (`prime()`, also the install step) and claims the page.
  - Push: a JSON payload of `null` threw in the handler (no notification of ours) and a bare string lost its text; `notice()`
    reads any payload, caps title / body / tag, and `inSite()` keeps the link inside this site (also on the tap).
  - A tap on a price alert navigated whichever window was open, so a ChronosTrade replay or an Academy session was replaced by
    the chart. Now a window already on the Desk is focused and taken there; other pages are left alone and the chart opens in
    a new window (an open one is navigated only when the browser will not open a window).
  - How the hand-over really goes (Chromium): the open pages get the new worker first, its `activate` step (old caches out) runs
    about a second later; a page that keeps talking to the old worker (or holds a response from it unread) can delay the
    hand-over until the worker is idle, 5 minutes at most. Old `?v=` URLs of an open page keep answering from the network.
  - The stamp misses only URLs built in script (today `/assets/sounds/sl.mp3`): those revalidate and are never stored, so they
    cost a request but cannot go stale. No `srcset`, preload, `@import` or stylesheet `url()` points at an asset
    (`tests/delivery.test.mjs` fails if one appears, or if a stamp is not the file's hash, or a font file is missing).
  - Not checked: Safari / iOS (install, push, `dialog:modal` falls back to any open dialog there if unsupported), a real push
    service, and the tap on a real notification (the handlers are pinned in `tests/pwa.test.mjs` on a fake worker).

## Post-merge QA sweep (9 Nov 2026, PRs #682-#705)
Every page at 390 / 1440 px in dark / light / midnight as owner, reviewer, viewer and signed out (stubbed /api/me, real council-data
at /cdata). Fixed: the side pages' header ring spun forever (`assets/mx-page.css`, now one sweep on hover / focus like the desk);
offline.html was 9 px too wide on phones; the Edge lab donut label fell to 10.8 px on phones; the macro desk jumped (layout shift
~0.45) while its story loaded (`main[data-loading]` until the first load); macro desk light green / red / link text and ChronosTrade's
quick Buy / Sell labels under AA; the gold terminal had no way back to the desk (the installed app's "Gold" shortcut). Checks:
`tests/qa-sweep.test.mjs` (also pins the owner's grey / black light-mode candles) and `scripts/audit/smoke.cjs` (offline.html, and no
visible endless animation of a custom property or box-shadow on any page).

## Post-merge QA sweep (11 Nov 2026, PRs #706-#722)
The Mosha desk (log, replay chart, teach cards, tutorial, French / English, the one-tap questions), the ICT desk's execution chips
and "Replay through" text, and ChronosTrade's split view, timeframe chips, session button and teach chip / dialog, at 390 px (touch)
and 1440 px in dark / light / midnight as owner, reviewer, viewer (Luxus, Carlos) and signed out (stubbed /api/me, real council-data
at /cdata, the lessons and log endpoints driven in memory by their own handlers with seeded lessons, answers, questions, a chart and
book lines). No page or console error, no permission leak and no dead deep link (`#mosha`, `#ict`, `#trade/<id>` both executions)
was found. Fixed:
- **Every desk view was 10 px too wide on a phone** for the owner and reviewers since Mosha became the sixth desk: `.desk-sw` had
  `width: max-content`, so the view's column grew to the switch and the right edge of every card was cut (the app clips, so nothing
  scrolled and the old smoke test saw nothing). The switch now takes the room there is and scrolls inside itself; tighter padding
  under 430 px; "soon" is 12 px and AA on the light panel.
- Mosha desk: the teacher's own buttons (right / not right, send, the lesson's actions, the book form, picture viewer, levels dialog,
  tutorial close) were 36-40 px on touch, now 44; 10-11 px text raised to 12; in the teach form's fold the date-and-time field pushed
  "Entry time" under the next label on phones (a field now stays in its cell, that one takes the row); the replay's Steps / Candles /
  Speed names sit beside their own buttons on phones; a record with no drawdown said "−0.00R"; light-theme green / red text and the
  buy / sell chips were 3.8-4.5:1 (`--buy` / `--sell` scoped to the desk, its tutorial and levels dialog).
- ICT desk: signal filters (34 px) and the review's fill / R fields (29 px) are 44 px on touch, 16 px text in the review fields on
  touch (no zoom-in on an iPhone), the result tiles' small print (won · lost · flat · near-flat) is 12 px.
- ChronosTrade: the chosen timeframe chip was white on the dark themes' accent (3.2:1; a fixed blue now, like quick Buy / Sell) and
  the toolbar's timeframe on the light panel sat at 4.50; chips are 44 px on touch; a position card cut its stop and target to
  "4180." (the old table's `#open input { width: 60px }`); the teach dialog's hints and the session form's labels are 12 px.
- Checks: `tests/qa-sweep.test.mjs` (one per fix) and `scripts/audit/smoke.cjs`: on the phone no inner view of the Desk may end
  past the screen ("view cut off on the right"; `#crypto` and `#sdv` joined the inner views).
- Seen, left alone in the first pass: see the second pass below for what was then done.

**Second pass, same day (branch `desk-polish`, owner: "keep working improving everything").**
- **Who teaches whom, on the page**: for a teacher who is not the owner (`html[data-mosha="teach"]:not([data-role="owner"])`) the
  cards `#mo-rules` ("What the fixed rules said", the five studies' figures) and `#mo-cycle` ("The cycle, as you described it": the
  desk's own summary, addressed to the owner) are hidden. The owner and readers keep both. Never show either to the teacher.
- **ICT typography pass**: every text on `#ict` and in the signal dialog is at least 12 px (chips, grades, pills, level labels,
  calendar, tags were 9.5-11.5 px); one block "ICT typography pass" after the desk's touch rules, so put later ICT rules at 12 px or
  more (a test reads every size after it; the smoke test measures the drawn desk). On a phone a signal with two executions keeps
  its result and both chips in a row of their own (they were cut off at the right edge, over the result); "Replay through … update
  pending" in the dialog is no longer clamped to three lines (it says which candles the result does not cover).
- **Light theme tokens** (`market-structure.html`): `--buy` #067a64, `--sell` #c8243f, `--ink-faint` #666d7a, `--accent` #2a62f0
  (were 4.46-4.50:1 as text on the white panel). Measured on all 20 views at 390 and 1440 px before and after: 272 texts reach AA,
  none got worse (the candle countdown `.ch-cd.up` takes white text in light for that). Styled dialogs (`assets/ms-dialog.js`
  `.msd button.pri`, `.own-acts button.pri`): fixed fills #2a62f0 / #c8243f, white at 5.1 / 5.6 in every theme (dark was 3.2).
- **The address matches the view**: a refused view (`#mosha` or `#ict` for a viewer, anything but charts for a guest) is rewritten
  with `history.replaceState` in `showView`. **Trade links**: the main `hashchange` handler leaves `#trade/<id>` to the trade router
  and a view transition draws from the address of its own navigation (`showView(hx)`); before, a pasted trade link or Forward after
  closing a signal sent the page home a frame later and an ICT signal's dialog sat "open" inside the hidden desk. `showBase` replaces
  a pasted link's entry even when its desk is already shown, so closing the sheet lands on the desk. A skipped transition's rejected
  promises are caught (they surfaced as "Transition was skipped" page errors).
- Mosha: a corrected book line's "The desk had: …" shows the translated seed line in French (`wasOf`); a date-and-time field takes
  the whole row on phones in the log form and its exit row too.
- Checked by hand in a browser, nothing to fix: choosing, pasting and dropping screenshots into the teach form (a 2600 px PNG is
  stored as an 1800 px JPEG of about 50 KB, captions kept, a text file refused with a message, the lesson shows its pictures); the
  owner's log form (no stop and a stop on the wrong side refused, open → Check candles → close → record → replay → locked levels →
  delete through the styled dialog); home, charts and the council panes at 390 and 1440 px.
- Checks: `tests/qa-sweep.test.mjs` ("Second pass": 8 tests), `scripts/audit/smoke.cjs` ("ICT desk text under 12 px").
- Still open: light-theme status badges with their own colours (`.ms-st.near` amber on amber 1.8:1, `.ms-st.ready` white on green
  3.6, the scanner's tags, the sidebar's gold "Aureum"), about 190 texts under AA in light; the macro pane's "agree" / "disagree"
  words (3.5-3.6); ChronosTrade's 32-36 px toolbar buttons on phones. **Done 12 Nov 2026** (branch `desk-open-qa`, display only):
  a viewer's (or a member without the council permission) `#council/<pane>` is rewritten to `#council` with `replaceState` in
  `showView`, like a refused view; calendar day and week cells write a figure through `MS_HC.calR` (two decimals under 10R, one
  from 10R, none from 100R: six characters; the cell's aria-label and the day detail keep two), and both calendars are 12 px on
  a phone in a 39 px box (the Council's six-character figures needed 38.8 px in 38.3, the guest's were 9.5 px); the Council
  status line's amber warning reads `--warn-ink` (light, at the gradient's darkest point: 4.2-4.5:1 → 5.0-5.4:1). Tests in
  `tests/qa-sweep.test.mjs` ("Open items of the 11 Nov sweep").

## Post-merge QA sweep (12 Nov 2026, the ~20 PRs merged since 11 Nov 21:00 UTC, two sessions in parallel)
Every page at 360 / 390 px (touch; simple view and Full view) and 1440 px, in dark / light / midnight, as owner, Fred, Orlando,
Luxus, Carlos, a guest and signed out (stubbed /api/me, council-data from `origin/council-data`, the guest files cut by
`api/_guestcut.js` as the server does). No page error, sideways scroll, cut-off view or dead in-page link; guests saw only
main-system rows; the guest-cut lists match the page's `SYS_K` / `SYSG` (Mosha cycle included). Fixed (display / wiring only):
- **Charts, simple view**: the market-cycle strip (`#ms-cycle`, #761) arrived 3.6 s after load between the timeframes and the
  chart: the chart started at 390 px instead of 255 and the page shifted (CLS 0.11 a load). It now waits behind "More" with the
  markup it reads (`.cycle` in the "More" rule; the button's label names it); the smoke test fails when it shows on a phone.
  Desktop keeps the strip (a 0.03 shift when it arrives, left).
- **The Mosha cycle's status line** (`#ms-rep-mcycle`, #763) sat inside the "Gold replica · paper shadow" card, folded on
  phones: the only live system without a line in sight. It is now in "Which systems trade live".
- **Live / shadow wording across the two sessions**: the Pairs card said "crypto trend (live paper)" (a shadow since 7 Nov);
  the AI second opinion card (#760) said it studies "the seven edges" (it studies live trades; five of the seven are shadows).
- **Viewers**: the browser Trader saved auto paper trades to a viewer's local journal and toasted "Trader saved … It's in your
  journal" (Luxus on landing; viewers cannot open the Journal): `autoTrade` stands down when the Journal is denied. The analyst
  card no longer calls `/api/edge-analyst` for a viewer (refused every 5 minutes). Toast titles use `--gold-ink` on light (1.8:1).
- Seen, left: the week pane's "Meridian live" (council/alerts.mjs `alertable`: every non-shadow NQ paper session, after
  costs, −0.41R on 5 this week) and Home's "this week" (main systems, before costs, −3.05R on 3) count different things under
  similar words (a definition, not display); text under 12 px and 32-40 px controls on Setup, Scanner, Crypto, LIT and in the
  header (older than these PRs); the first-visit gate-to-reload shift for members (one load); ChronosTrade's session form at
  35 px on a phone's first visit.
  **Done 15 Nov 2026** for Setup, Scanner, Crypto and LIT: `<style id="ms-sz-css">` (after `#ms-hc-css`, every rule scoped to
  the four views) raises every text under 12 px to 12 (chips, status badges, tags, scanner rows, trade-card labels, the LIT and Crypto
  tables; the coin icon letters `.cx-ic` excepted) and gives their buttons and checkbox rows 44 px on touch; measured at 390 and
  1440 px: none left, no view wider. The desk switch tabs are 44 px on touch on every desk (were 32), and ChronosTrade's session form
  too (backtest.html, a `(pointer: coarse)` rule on `#sess`; was 28-38 px); the header is unchanged. Test: `tests/qa-sweep.test.mjs` ("15 Nov"). Tests: `tests/qa-sweep.test.mjs` ("QA 12 Nov", six tests), `scripts/audit/smoke.cjs`.

## Browser audits: false failures traced to their causes (11 Nov 2026)
The three browser audits (`scripts/audit/smoke.cjs`, `chronostrade.cjs`, `academy.cjs`) share `scripts/audit/shared.cjs`. Rules for
any audit change:
- **Colours are read through `measured(page, expr, what)` only.** It waits until the page has no transition or finite animation
  running for two frames (`settle`), then reads once; `expr` returns `{ bad, n }`. A reading that measured no element, or a page
  whose colours never settle, is a FAILURE. No fixed wait after a theme change, no second reading. The smoke test reads no colours.
- **The cause of the "stale colour after a theme change"** (it was retried 700 ms later in `academy.cjs` until now): under
  `prefers-reduced-motion: reduce` the pages had `* { transition-duration: .01ms !important }`. `transition-property` defaults to
  `all`, so every element got a transition on every property; a theme change then went down the tree one level a frame (each child
  inherits the parent's still-old colour, sees it change a frame later and starts its own transition), while backgrounds set from a
  token changed at once: old-theme text on the new background for 6-7 frames on the Academy (260 ms idle, 700 ms at a sixth of the
  speed), 0.7-1.2 s on the Desk (which has a theme switch) and 2-2.5 s on the Edge lab. The rule is now `transition-duration: 0s`
  (no transition is started) in `assets/mx-page.css`, `market-structure.html` (both rules), `edge-lab.html`, `gold-trading.html`.
  **Never write a non-zero duration on `*`.** The Academy audit reads the contrast in the same task as the theme change, under
  reduced motion, to pin it.
- **The Desk, two view changes in quick succession**: the second skips the first one's View Transition, whose `ready` promise then
  rejects; `t.finished.finally(…)` handed that on to a promise nobody handled ("Transition was skipped", a page error whenever a
  runner needed over 600 ms for a view). Now `t.ready.catch(…)` and a caught `finished.finally(…)` (one handler, shared with the trade-link fix of the same day). The smoke test changes views back to
  back on purpose, and an inner view only counts when the Desk really shows it (`data-view`, the view and the Council pane visible).
- **Smoke settle time counts from the page's LAST load** (`calmer`): the Desk reloads once when `/api/me` first answers with an
  account; a check landing in or just after that reload was swallowed as a pass or read the page half drawn (413 px wide for half
  a second). A check that cannot be read is an error, never a pass.
- **Network**: `fetchRetry` tries a proxied request three times (network error, 429, 5xx) and keeps one answer per URL for the run;
  the ChronosTrade audit names candle requests that still failed. Its checks need candles relative to today (quick starts, the
  default day), so they stay on the live proxy: recorded candles would have to be re-stamped, which is not real data.
- **CI** (`ci.yml`): the retry of the ChronosTrade and Academy audits stays, but the checks that failed the first time are printed
  as warnings and both logs are in the `audit-screenshots` artifact. A check that only passes on a retry is a bug to trace.
- `academy.cjs`: every dev server it starts is stopped however the audit ends (`ACADEMY_PORTS` names its ports: one implementation,
  the one in the file's header). ChronosTrade's "closing a trade takes under 150 ms" is the middle of five closes.
- Tests: `tests/audit-shared.test.mjs` (the helper on a fake page and a fake fetch, the 0s rule on every page, the Desk's handler).
- **1 Dec 2026, three ChronosTrade checks red on main since 30 Nov**: the quick start's day (now - 30 days) was a Saturday, then a Sunday, so the
  replay began at Friday's close. (1) "daily loss / max loss trips the challenge" placed six blind buys with a 3R target: the first won +18 %,
  after which the losses no longer breached the day's limit (and "challenge progress" failed with it). The check now looks 12 candles ahead
  (→, then ← Undo), takes the side the price goes AGAINST, with no target, so the first stop-out trips the firm's limit. (2) "live coach:
  market events" stepped 40 candles and met none in the quiet weekend open; it steps on (200 more at most) until the market gives one.
  `AUDIT_TRACE=1` prints each attempt of the challenge check. The page was right in all three.
- **14 Nov 2026, ChronosTrade 7d** ("a limit the price already passed fills at market"): from 00:00 UTC on 14 Nov it failed on every run. Cause: the quick start's day (now − 30 days, 07:00 UTC) became 15 Oct, when gold only rose for 120 candles, so a buy limit 0.3 under the price was never reached. The check now looks ahead with →, goes back with ← (Undo), and drafts a buy limit under the price if it fell or a sell limit over it if it rose. A move under 0.3 either way in 60 candles fails with a message.
## Desk load: one request per file, late loading (11 Nov 2026)
Owner request: the Desk (`market-structure.html`) should load faster and steadier. Measured with Playwright on a phone profile
(390 px, DPR 3, CPU 4x) against a local server that streams like a slow connection (one shared 1.6 Mbps link, 150 ms before
each answer, brotli sizes; council-data and candles replayed from disk), median of 3 loads, before → after:

| | Guest (sign-in card) | Owner (home) |
|---|---|---|
| Requests in the first 20 s | 116 → 16 | 126 → 126 |
| Council-data files asked twice | trades.json x2, snapshot.json x3 → none | none → none |
| Bytes on the wire | 1,800 → 1,045 KB | 1,561 → 1,562 KB |
| Council-data | 8 requests, 739 KB → 3, 472 KB | 19, 552 KB → the same |
| First paint | 1.21 → 1.13 s | 1.18 → 1.12 s |
| First useful content | proof line 7.9 → 3.3 s | Today strip with real numbers 6.5 → 4.3 s |
| Layout shift (CLS) | 0.086 → 0.001 | 0.088 (one run 0.197) → 0.063 |
| Long tasks | 19, 2.9 s → 9, 1.2 s | 12, 1.6 s → 11, 1.6 s |

What was done, and the rules to keep:
- **`window.msData`** (head script, between the `ms-data` markers; `msData.json(file)`, `.text(file)`, `{ fresh }`): every reader
  of council-data on the Desk asks through it, so a file is one request per load (the sign-in card, the council, the ICT strip
  and desk, the macro pane, the scoreboard and the week report each had their own fetch and cache-buster). A request in flight
  is shared; a finished one is reused for 45 s (so every refresh timer on the page, 1 to 10 minutes, still reads new data);
  `ict/replay.json` (written once a day, 2 MB) for 10 minutes; `{ fresh: 0 }` always reads again (the ICT desk's own files);
  a failed read is never reused; each caller gets its own parsed copy. A visitor who is not signed in gets `null` without a
  request for anything outside the guest list (the same list as `GUEST_OK` in `api/data.js`; a test compares them).
  **Never add a direct `fetch` of a council-data file to the page**: the test lists the four left (files nobody else reads).
- **Early requests** (`msData.warm`, a small script at the top of the body): trades and snapshot for the sign-in card; those
  two plus the system replay and research.json otherwise. `loadCouncil` picks them up and, on the first load only, draws the
  home strip and open positions (`renderActive`) from those four before the other ten files are in (`COUNCIL.early`); the full
  council render follows when every file is, and later refreshes swap the whole set at once as before.
- **The app sleeps under the first-load sign-in card** (`window.msBootGate`: a promise while `html[data-gate]` was set at load).
  Leaving that card always reloads the page (sign-in, "Continue as guest", `/api/me` finding a session; the close button and
  Escape only exist once the guest view was chosen), so `boot()` (candles, streams, the scanner), `loadCouncil` and `mdQuotes`
  wait for it: 100 requests and half the main-thread work of that load were for a page nobody saw. If a way to close that card
  without a reload is ever added, the promise resolves and everything starts.
- **The sign-in card**: its script sits right under its markup (it was 1.3 MB further down); the three proof boxes are in the
  page from the first paint (hidden only when nothing could be read); the open trades and last signal come from the shared
  trades / snapshot requests; the ICT replay line is read last, after `load` and in idle time (`later(ictProof)`).
- **`scripts/hoist-styles.mjs`** (build step, right after the pages are copied): the 25 `<style>` blocks in the Desk's body
  (233 KB) go to the end of the head in the built page, order kept, so the cascade is the same and the first screen is drawn
  once with all its rules (the sign-in card used to change height by 230 px when `#ms-gate3-css` arrived). The page source is
  untouched: keep writing a feature's style block next to its markup, and never rely on a body style arriving late.
- **The charting library's script tag** is in the body, right before the app script (with its CDN fallback line), not in the
  head: it no longer blocks the first paint. No preload for it and no data request from the head: both took bandwidth from the
  styles of the first paint (measured: first paint 1.2 → 1.6-1.9 s).
- **Home holds its place**: a small script after `#h-mk` draws the empty market cards and the date line at once (the app
  script drew them seconds later and pushed the page down; the count, 10, is checked against `INSTRUMENTS`), and on phones the
  headline keeps two lines (`min-height: 2lh`).
- Not changed, measured: the page itself is 1.55 MB (400 KB compressed), a quarter of it CSS and about 150 KB compressed the
  app script, which the browser still parses under the sign-in card; the five Mosha scripts (65 KB compressed) load for every
  visitor; fonts swap at about 1.5 s on this profile (a 0.04 shift on the owner's home); candles are 90 requests, 470 KB.
  Open for the writers' owners: a slim companion to `ict/replay.json` without the 72-candle `path` arrays (the sign-in card
  needs `totals` only, the scoreboard and week report no paths), which also needs a `GUEST_OK` entry. ETag / 304 answers
  from `/cdata`: done 12 Nov 2026 (section "/cdata conditional answers").
- Tests: `tests/desk-load.test.mjs` (the helper with a fake fetch and clock, the build step, the wiring). The page smoke test
  fails when the Desk asks for a council-data file twice during a load or a signed-out visitor asks for a file outside the
  guest list, and has a fourth run, "phone, guest" (`ms-guest` set), since the sign-in card alone no longer runs the app.

## /cdata conditional answers (12 Nov 2026)
`api/data.js` answers conditional requests. Every 200 carries a strong `ETag` = `"<variant>-<sha256 of the exact bytes sent,
base64url, 32 chars>"` (`etagOf`), variant `c` for the guest cut and `f` for a whole file (a member's copy of a guest file, a
protected file, `mt5/signals.csv`), so a visitor's and a member's ETag for the same file can never be equal, even if the bytes
were. `If-None-Match` (a list, `W/` prefixes and `*` accepted, the weak comparison of RFC 9110) that matches the ETag of what
would be sent NOW gets `304` with no body and exactly the 200's headers (Cache-Control, Vary, CORS, Content-Type, ETag). The
decision is made after the session check and the cut, so a member holding a visitor's ETag (or a visitor holding a member's,
or the member mark without a valid session) never matches and gets the full answer of its own variant; errors (401, 404, 502,
503) carry no ETag. No byte a visitor or a member receives changed, and no Cache-Control / Vary / CORS rule changed. HEAD gets
the same headers. The broker bridges send no `If-None-Match` and get the csv as before. Note: the Desk's `msData` fetches with
`cache: 'no-store'` and a per-minute `?v=`, and member answers are `private, no-store`, so the page itself does not revalidate
yet; the gain is for clients that do (a browser's normal cache on a visitor's public answer, scripts). Making `msData`
revalidate is a separate page change. Tests: `tests/cdata-etag.test.mjs`.

## The council's own OANDA candles (15 Nov 2026, found during the Vercel outage)
`MD_BASE` (Trader, data check, macro strategist, replay) and `ICT_MD_BARS` (the ICT desk's silver shadow) defaulted to the
website's proxy (meridianx.dev/md/; aureumdesk.co.uk since 16 Nov). When Vercel blocked the account at 10:21 UTC on 15 Nov, every gold and forex market fell to
the Kraken fallback (`snapshot.feed` all "Kraken"; one-feed rule: OANDA-priced records held, adopted after 6 h; the weekend
close limited the effect). `council/md-proxy.mjs` serves `/md/bars` on localhost through the site's own `api/bars.js` (the
VPS live runner's `startProxy` since 8 Nov); `council.yml` starts it when the `OANDA_TOKEN` secret is set and moves `MD_BASE` /
`ICT_MD_BARS` to it only once it answers, else the website's proxy as before. Needs the owner to add `OANDA_TOKEN` (and
`OANDA_ENV` only for a live OANDA account) as GitHub repository secrets. `backtest.yml` and `macro-gold.yml` start the same service through
`scripts/own-candles.sh` (writes MD_BASE / ICT_MD_BARS to $GITHUB_ENV only once it answers). `daily-cache.yml` stays keyless
(a test pins it): it reads the website's proxy, weekly. The ICT replay does not use the proxy (CNBC and its fill files). Tests: `tests/md-proxy.test.mjs`.
**20 Nov 2026**: `backtest.yml` (the council's 30-day replay) and `macro-gold.yml` checked out only part of the repository without
`scripts/` and `api/`, so `sh scripts/own-candles.sh` failed and the daily replay had not run since 19 Nov (data health: "Daily
replay … not updated for 44 h"); both now check out `scripts`, `council` and `api` (`tests/own-candles-checkout.test.mjs`).

## Soft look (24 Nov 2026, owner: "make the design and theme of the website more soft and transparent, right now looks heavy like rock")
Display only. `assets/soft.css`, linked right before `</head>` on every page (Desk, Macro desk, ChronosTrade, Academy, Edge lab,
Equinox, gold terminal, /veteran/; offline.html stays self-contained), loaded last and written with `:root:root:root` / `html:root body`
so it wins over each page's own token block whatever the order. Surfaces are see-through (`--au-surface` rgba .58 dark / .68 light,
`--au-surface-2` .42 / .70) over a fixed soft background wash (`--soft-wash`, three faint radial gradients), cards and panels get a
16 px backdrop blur, header, phone tab bar and side rail are frosted glass (`color-mix` of the background at 72 %, 30 px blur; the header switch and round buttons see-through too), menus, popovers, dialogs and toasts a
more opaque glass (`--soft-glass`) with a 22 px blur, hairlines lighter, radii 10 / 16 / 22 px, diffuse shadows, h1 / h2 weight 600.
Text colours are unchanged. `prefers-reduced-transparency: reduce` gets solid surfaces. To undo: remove the link from the pages.
Second pass (same day, "keep improving the theme"): chips and BUY / SELL tags are tinted pills without an outline; calendar day
and week cells 12 px, their coloured frames gone (the result tint stays); segmented switches, timeframe chips and card buttons soft
filled without a frame, the chosen one a soft accent tint; inputs and selects a soft well; table rules lighter; list rows a soft
hover; primary buttons pills; clickable cards lift 1 px on hover (not with reduced motion).
Rules found by the ChronosTrade audit (24 Nov 2026): light is `data-theme="light"` OR the system set to light with no
`dark` / `midnight` chosen (every page's own rule); dark keeps the pinned background #121315, midnight #0b0c0e; a selected
item takes the page's ink on its accent tint; **no backdrop blur on a card that holds a chart** (`.chartc`, any card with a
canvas): a backdrop filter makes the card the frame of its fixed-position children and broke the synced panes and drawings.
Third pass (24 Nov 2026, "keep going"): the Macro desk's sticky section bar (`nav.toc`) is the header's glass as a rounded strip
(it was a 90 % slab of the page colour); the Edge lab's Forward records card has a sixth record, the gotobi fade (`gotobi-forward`,
written by `vb-forward.yml` since 21 Nov), in a grid of three; the early-against-late card says "no trades yet" before its first
trade. Found by the smoke test on today's data: a long line in the Macro desk's "Your read" list (`.pl-list .d`, no wrap) widened
the phone page to 607 px; its column now shrinks (`minmax(0, 1fr)`) and that line wraps.

## Design pass: enjoyable to use (28 Nov 2026, owner: "focus in the design, I want it to be enjoyable to use")
Display only; chart colours untouched (owner, 28 Nov: "Not the colors, just the structure"). Found on screenshots of Home, Charts,
Council, the ICT desk, Equinox and the Macro desk at 1440 and 390 px.
- **The price-feed notice** (`.ms-offline-box`, Desk) was a four-line amber block on top of every view whenever the feeds failed.
  It is one line now ("Live prices couldn't load. Charts wait for the price feeds; everything else works."), the reason folds under
  "Why" (`details.ofl-more`, the `#ms-offline-why` line inside it), and "×" (`.ofl-x`) hides it for the visit (a class, nothing stored).
  On a phone only the bold line, Why and × (one row).
- **Motion and feedback** (`assets/soft.css`, section "Design pass, 28 Nov 2026", every page): a view, an Equinox desk or a Macro
  desk section rises in when shown (opacity + 6 px, 240 ms, its parts 30 ms apart; NEVER on Charts or the guest page); menus,
  dialogs and toasts open with a small pop; tabs, switches and buttons give a 4 % press (`scale`, the separate property, so a
  button placed by its own transform keeps its place). The entrance fills BACKWARDS only, so nothing keeps a transform after it
  ends (a fixed child would otherwise find a new containing block). Nothing loops; none of it with reduced motion.
- One focus ring everywhere (2 px accent); rows that open something have a pointer; tabular figures on numbers; tab rows that
  scroll sideways on a phone (Equinox, the Council's tabs, the desk switch) fade at the far edge with 28 px of padding.
- **Phone page switch**: the side pages (Equinox, Macro desk, Edge lab; not ChronosTrade or the Academy, whose headers have no room) name the page you are on beside
  the dots (the wordmark's letters give way under 480 px; the mark and the link's name stay). The Desk keeps dots: its header
  has no room. Found on the way: the Desk's account button ran 22 px off a 390 px phone (12 px at 360) since Academy and Equinox
  joined the switch; search goes to the palette / More from 400 px down and the header's sides and dots are tighter under 380 px
  (the account button ends at 350 / 374 / 414 px at 360 / 390 / 430).

## Lumen look (3 Dec 2026, owner: "a crazy renewal on the aesthetic, I want something soft technology and professional, easy to use and nice on the eyes")
Display only; chart candle colours untouched. The whole look lives in `assets/soft.css` (loaded last on every page), so it replaces
the graphite palette of `docs/design/aureum-theme.md` without touching each page's own token block (those stay as the fallback).
- **Palette** (token blocks at the top of soft.css): neutrals tinted towards indigo in place of flat grey (dark `--au-bg` #12141b,
  light #f0f1f8, midnight #0a0b10), one iris accent (`--au-accent` = `--au-primary`: #a9b4ff dark, #4352c4 light) for the place you
  are, the one filled button and focus, softer result colours in the dark themes (#5fd3a2 / #f78b8b / #ebbf6c; light keeps its AA
  greens and reds). `--lm-tint` / `--lm-tint-2` are the accent's two selection tints. The mark is the accent's gradient.
- **Shape** (section "Lumen look" at the end of soft.css): radii 12 / 18 / 24, cards without a frame, the page switch a capsule whose
  current place is a filled tint (no dots on wide screens, no underline), tab rows as pills (Council, Equinox, the Macro desk's
  sections), quiet buttons tinted and never framed, inputs with an accent focus ring. The Macro desk's twelve sections read as four
  groups (a gap before 4, 8 and 11).
- The ChronosTrade audit pins the page background per theme: rgb(18, 20, 27) dark, rgb(10, 11, 16) midnight.
- To undo the look: restore soft.css from before this date. Not changed: `theme-color` metas, the web manifests and the app icons
  (still graphite).

## Reach and scrolling (3 Dec 2026, owner: "make sure some of the features is easy to access and scroll")
Every main view was measured in a browser at 1440, 1100 and 390 px (page length, sideways overflow, rows that scroll, what the
header shows). What was found and changed:
- **The Desk's menu was out of reach from 901 to 1179 px** (a small laptop, half a screen): Home, Charts, Desks, Council shared one
  header row with everything else and were squeezed to a 10 px sliver; the side rail only starts at 1180 px. From 761 to 1179 px
  the header is now two rows: brand, market, status and actions, then the menu with the site switch at its right
  (`market-structure.html`, the `.top::before` line break). From 701 to 900 px the greeting and the focus button give way.
- **Phones, side pages**: the page switch names every place and scrolls sideways (it was unlabelled dots with only the current
  place named). The Desk's phone header has no room for names and keeps its dots; Home's quick buttons carry the same places.
- **`assets/mx-ease.js`** (new, linked into every page by `scripts/pwa.mjs` like `pwa.js`): a row of tabs or pills that scrolls
  sideways gets `data-ov="l"`, `"r"` or `"l r"` while more is hidden on that side, and `soft.css` fades that edge; the current
  item is brought into view. A "Back to top" button (`#mx-top`) appears after a screen and a half of scrolling, above any bar
  fixed to the bottom. A new scrolling row is added to `STRIPS` in that file, or carries `data-strip`.
- `soft.css` "Reach and scrolling": the fades, the button, `scroll-margin-top` on sections so a link lands below the header, and
  tab labels that no longer wrap.
- Not changed: the journal tables that scroll inside their own box (ICT journal, Council trades); the Edge lab is about 130
  screens long and keeps its filter bar.

## Motion and touch pass (3 Dec 2026, owner: "use the new skills to improve the website")
The two design skills in `.claude/skills/` (`ui-ux-pro-max`: accessibility, touch, forms; `design-motion-principles`: motion audit)
were run as checklists against a browser measurement of every main view at 1440 and 390 px (looping animations, slow or
default-eased transitions, tap targets, unnamed controls, unlabelled fields, small type). The site passed most of it; what was
found and changed, all in `soft.css` "Motion and touch pass" unless said:
- **One curve for controls**: nearly every button, link and field used the browser's default `ease`; they now share
  `--mx-ease-out` (an ease-out curve), so hover and press answer at once.
- **View changes**: the parts of a view no longer arrive one after another (a 24 ms rise with four delays); moving between views
  happens all day, so it is one 140 ms fade.
- **Status dots do not pulse** (the header's live dot, the profile's connection dot, the guest page's and the fx dot). Loading
  shimmers and the sign-up celebration keep their motion.
- **Phones**: fields are 16 px (a smaller field makes iOS zoom the page in on focus); the Desk's header switch, the Macro
  desk's section buttons and the desks' fold rows are at least 40 px tall.
- `backtest.html`: the prop-firm dropdown has a name for screen readers.
- Left as they are: the overshoot curves on the sign-in / sign-up animation (a rare moment), the 500 ms flash on the header's
  open-trades chip when its number changes.


## Haze look (3 Dec 2026, owner: "make like this", "allow options to change colors", "like this … the whole website")
The owner chose mock-up G "Haze" (hazy glass, pills, a white circle on the main action) in its Night blue colours and asked for the
whole site to look like it, with a choice of colours.
- **Colours**: `scripts/haze-tints.mjs` writes the token block of `assets/soft.css` between `/* haze:tokens:start` and
  `/* haze:tokens:end */` (`node scripts/haze-tints.mjs --write`; never edit the block by hand). One base palette (sage) turned in
  hue for gold, blue, lilac and rose; light and dark sets; tokens stay hex / rgba (the chart libraries parse them).
  `tests/haze-tints.test.mjs` checks the block equals the generator and AA contrast of every ink on every colour and mode.
- **The colour choice**: `<html data-tint="gold|blue|lilac|rose">` (none = sage). Stored as `localStorage.mxTint` (default blue),
  set before the first paint by the `#mx-tint` tag that `scripts/pwa.mjs` adds to every built page. The Profile has the picker
  (`#ms-pf-tint`, next to the theme).
- **Shapes** (soft.css "Haze look" and "Haze, the whole site"): frosted panels with large corners, medium-weight titles, a quiet
  pill track for places and tabs, and the place you are (a selected tab, a pressed choice in a group) as the white pill; buy / sell
  choices keep their own colours. The side pages centre their place switch in the header from 1300 px, and their page title is
  large. On a phone the Desk's place switch stays a row of dots (the current one a longer white dot).
- **The Desk's Home** (`#ms-hz-css`, `#ms-hz-js` in market-structure.html, wider than 640 px): Today / This week, the answer, the
  Council's message (what is open, each with its stop; shadow records apart; decisions waiting), a gold chart (`/md/bars`, M15 /
  H1 / H4 / D1) with our own open gold trade's stop, entry and target as the record holds them, and the open trades as three cards
  (Ours / Shadow filters, "% there" = the floating R against the planned R to the target). Display only: nothing here changes a
  trade.
- **One menu** from 1180 px: the Desk's views (Home, Charts, Council, Desks, Users) sit in the header's pill in place of "Desk"
  (added by `#ms-hz-js`), and the foot menu is not shown; under 1180 px the header keeps "Desk" and the foot menu. Charts Pro is not
  in the Desk's header from 1180 px (it is on every other page and in the app shortcuts); Live and Profile show from 1700 px; under 1440 px the header leaves out the open-trades pill (the same figures are on Home and Council) (the
  account menu has Profile, the Profile has Live).
- The ChronosTrade audit's contrast pass now reads the background from the element itself upward (a filled chip against its own
  fill), as its onboarding pass already did. Its pinned body colours are the Haze ones (dark `rgb(13, 19, 33)`, midnight
  `rgb(8, 10, 14)`).
- Not changed: the Desk's chart canvas keeps its paper look ("Paper look on the Charts", charts.md).
- **Black (13 Dec 2026, owner: "add the colour black to the colour option in the profile")**: a sixth colour, `black` in `scripts/haze-tints.mjs` `TINTS` (`[0, 0]`: the sage palette with the colour taken out, so every shade
  keeps its lightness and the contrast test still passes), with its darkest shades pushed to black (`BLACK`: the dark theme's background is `#0a0a0a`, midnight `#000000`, the accent and primary in the light theme near black).
  Added to the Profile's Colour row (`market-structure.html`), the early tag in `scripts/pwa.mjs` and the 404 / offline pages' own lists; `node scripts/haze-tints.mjs --write` regenerates `assets/soft.css`, `404.html`
  and `offline.html`. Test: `tests/haze-tints.test.mjs`.
- **Red (13 Dec 2026, owner: "Add red")**: a seventh colour, `red` in `TINTS` (`[2, 1.9]`: the sage palette turned to hue 2 and made more vivid): a soft red page (`#efe0df`) with a deep red accent (`#770704`) in the
  light theme, deep maroon (`#220c0c`) in the dark. Same four places as Black (Profile row, `pwa.mjs` tag, the 404 / offline lists, the generated blocks); the row is Sage, Gold, Blue, Lilac, Rose, Red, Black. One thing to know: the loss colour
  is red too, so on this colour a falling number is less set apart from the page than on the others (it stays readable: the contrast test covers the inks and accent, and the loss ink is darker or lighter than the page by the theme).
- **Deep check of all seven colours (13 Dec 2026)**: every visible piece of text on the Desk, Markets (one market and the monitor), Macro desk, Charts Pro, ChronosTrade and the 404 page, in light and dark, measured against its real
  background (about 2,000 pieces a colour): every colour has the same findings as Sage (63, all the same elements: the top bar's frosted pills the measure cannot read, and a few badges), none of its own.


## Light by default, and the planet mark (4 Dec 2026)
- Owner: "the main one will be the white one". With no saved theme every page opens light: `scripts/pwa.mjs` adds `#mx-light`
  to each page's head (a saved `msPrefs.theme` of dark / light / midnight / pro still wins), and the Desk's own bootstrap falls back
  to `light` and no longer follows the device's light / dark switch. The ChronosTrade audit's dark contrast check sets
  `data-theme="dark"` itself instead of emulating the device.
- Owner: "improve the logo, right now looks too simple", then "like mysterious". 31 ideas were drawn (sheets shown in the
  session, not committed); the owner picked "25", the dark planet. `assets/aureum-mark.svg` is a violet night tile with a dark
  planet lit on its edge inside a tilted gold ring (`aureum-ring` behind, `aureum-planet`, `aureum-ring-front` in front); icons,
  the link card and the email logo are drawn from it (`scripts/make-icons.mjs`; the notification badge cuts out the planet and the
  ring), the wordmark is title case (Aureum 600, Desk 300). The CSS mark carries the SVG inline as a data URI
  (`assets/aureum-mark.css` and the Haze block in `assets/soft.css`): a stylesheet `url()` to a file is never versioned
  (`tests/delivery.test.mjs`). `tests/aureum-mark.test.mjs` checks that both stylesheets carry the current file, with every `#` written `%23` (a raw `#`
  ends a data URI: the first push of the star-A drew an empty square).
- After the deploy: the Macro desk gate's "Open the desk" (`.md-go`) was white on the quiet button tint in light mode, nearly
  unreadable. `assets/soft.css` now counts it among the filled accent buttons (white on navy in light, dark on light in dark).
- Two ChronosTrade audit checks that failed on some days were the test's timing, not the page: the split-chart pan was read
  while the first chart still glided (the panes trail it a frame and are level once it stops: 327 s apart at 400 ms, 0 at 1.9 s),
  so the check now waits for the chart to stand still; the journal click-through read the legend while the pointer hovered a
  candle, so the pointer now moves to the page corner first.
- The ChronosTrade audit's trend-line step moves its first click above the floating bar (`#dsel`) of the box drawn before it
  when the click would land on the bar: the bar sits where the live candles put the box.
- Design-bug pass (same day, owner: "Look for more designs bug"), every page in light and dark, desktop and phone, contrast
  measured on the rendered pixels: the Live account page now loads `assets/soft.css` like the other side pages (it showed the
  old "A" coin and none of the Haze look); a long book name in the Profile's demo-accounts table wraps
  (`.ct-books .ct-book`), so Balance, Equity and the rest stay in view; Charts Pro draws an indicator's legend value through
  `--c` and darkens it on the light theme (a gold or sky line's value was faint on white). No sideways overflow on any page.
- Site-wide check (same day, owner: "And the rest of the website / And try to simplify it the whole"): every page and view
  clicked through as the owner and as a guest, desktop and phone: no script errors, no NaN / undefined text, no overflow, no
  broken images. Dead code taken out of the Desk (22 KB, nothing visible changes): the backtest button's replay (`runBacktest`,
  `btSimulate`; its `#ms-bt*` left with the Setup view), the 30-day backtest card (`renderBacktest`, `btStat`; left with the
  Research tab), the guest chart's drawing (`#g-chart` is gone; the guest card and plan lines stay) and the old News page's
  session list (`renderSessList`).

## Solid floating surfaces and quieter toasts (4 Dec 2026, owner's phone screenshot: "Needs improving aswell")
- The screenshot showed the "From the desk" card over Home with the page's own text ("Gold is in a buy setup…", the Council
  tabs) reading through its words, and three trade toasts stacked over the market cards. Measured in a phone-sized browser: the
  card's background was `rgba(255,255,255,.64)` (dark `rgba(35,43,61,.6)`) with no backdrop blur; the bell's list the same; the
  toasts took the glass list's `--soft-glass` (90 %).
- `assets/soft.css` (end): `--au-solid` = the tint's `--hzL/D/M-solid` per theme; `.nt-in`, `.nt-pop` and `#ms-toasts > .ms-toast`
  sit on it with no backdrop filter. The toast selector carries the box's ID because the glass rule's `:is()` list holds IDs
  (`#ms-cmenu`, `#v-charts .dr-note`), which gives it an ID's weight.
- `#ms-toast-js` (after `#ms-toasts`): a tap closes a toast; up to 640 px only the newest is shown, with "+N more" (both writers
  of the box are covered by one MutationObserver). Desktop keeps up to three.
- Test: `tests/floating-surfaces.test.mjs`.

## Side pages: header switch on a phone, Macro tab links (4 Dec 2026)
Owner: "Keep improving the whole website structure".
- **Header switch on the side pages** (Macro desk, Equinox, Edge lab, ChronosTrade): the 760 px block of `assets/soft.css` showed every
  link with `!important`, so Charts, Live and Profile (`hdr-x`, part 3: only where there is room) came back and the switch ran to
  about 560 px on a 390 px phone. The rule is now `.hdr-sw a:not([hidden]):not(.hdr-x)`, with 10 px link padding up to 430 px; the
  Macro and Equinox switches fit their headers exactly.
- **Macro desk `#tab-…` addresses** (where `/veteran/` sends the reader, `#tab-library`): the tab opened but the reader stayed at the
  top, about 14,000 px above it. At load and on a later address change the page now opens the tab and brings its tab row to the top
  (smooth scrolling is off for that jump, so the browser's own animated jump cannot carry the page away). A short tab ends with the
  tab row lower on the screen: the page has reached its end.

## One look on every page (5 Dec 2026)
- Owner: "Make sure all the pages got same design and look". Measured in a browser on every page (light / dark, 1440 / 1920 /
  390 / 360 px, as the owner): the background, tint and frosted surfaces were already shared (`assets/soft.css`); these differed.
- **One typeface, Figtree.** The Desk and Charts Pro were in Figtree, the Macro desk, ChronosTrade, Equinox, Live and Edge lab in
  Inter. The side pages' font links ask for Figtree (+ JetBrains Mono where they had it; ChronosTrade Figtree only), and
  `--au-font-ui` (`assets/mx-page.css`), the Macro desk's `--sans`, ChronosTrade's `--au-font`, its chart scales and watermark,
  `assets/bt-fx.js`, `assets/bt-review.js` and the Desk's drawing hint follow. Inter's vendored files stay (`scripts/make-icons.mjs`
  draws the link card with it). The ChronosTrade audit checks for Figtree on the scales.
- **One header** (`assets/soft.css`, end): the Desk's header is the model. 60 px high (56 on a phone), its parts from the page's
  edge with a 16 px gutter (12 on a phone), not in the side pages' centred 1240 px column (the mark stood at x = 124 on Equinox,
  Live and Edge lab, 24 on Macro, 20 on ChronosTrade, 16 on the Desk); the switch in 12.5 px / 600 with 30 px places and a 1 px
  border on every page (Macro's places were grey, ChronosTrade's 700); the switch centred in the bar from 1300 px on the side pages
  and ChronosTrade, from 1400 px on the Desk (its longer switch with its own views keeps clear of the icons). ChronosTrade's crumb
  is "Aureum Desk / ChronosTrade" like the others (it was a bar).
- **One page width**: from 761 px every page's `body > main.wrap` runs edge to edge with the 16 px gutter, as the Desk (Equinox,
  Live and Edge lab were a centred 1240 px column, the Macro desk 1760 px); a page's own sections keep their reading widths.
- **Macro desk inks**: its literal token blocks stay (a test reads them); `body:has(#md-gate)` points `--ink*`, `--accent*` at the
  site's tokens, so its text is the same ink as the other pages.
- **Phones**: the side pages' switch shows its four places in full beside one header button (up to 430 px tighter places, up to
  380 px 12 px type; ChronosTrade's Help is a "?" and its "Desk" back link is hidden up to 560 px, `header.top a.back` so it
  outranks its touch rule, which had kept it visible on every phone: with the switch no longer shrinking it widened the page to
  435 px). The Desk's phone switch (dots, its foot menu) is unchanged.
- **The offline page** (`offline.html`, self-contained): the Haze look's blue tint and wash, light by default like every page, the
  planet mark inline (favicon too), a frosted card, the pill button; Figtree through the same versioned font files (the worker keeps
  them: offline it shows once any page has loaded them, system fonts before).
- Left as it is: Charts Pro's own toolbar (a chart workspace, no switch, by design), button shapes inside pages (pills on Equinox
  and Macro, 8-12 px elsewhere), each page's own content.

## The plain mark (5 Dec 2026, owner: "The logo let it be plain, without that square")
- `assets/aureum-mark.svg` has no tile: the planet in its ring, viewBox `56 62 400 400`, navy on a light page and silver on a dark
  one (the file follows the system's colour scheme, and class `dk` forces silver). A mask cuts a gap in the planet around the near
  side of the ring so it still reads in one colour. Detail and colours: `docs/design/aureum-theme.md` section 2.
- Pages (`assets/soft.css`, `.ms-coin` / `.coin`): light = the silhouette as a CSS mask over the member's tint (`--hzL-mark`) with
  the lit rim on top; `data-theme="dark"` / `"midnight"` = the silver drawing, no mask. No radius, no shadow; 34 px in a header
  (was a 30 px tile). `assets/aureum-mark.css` and `offline.html` carry the navy drawing (silver on a dark page in the stylesheet).
- Icons (`scripts/make-icons.mjs`, regenerated): favicon, email logo and the notification badge are the plain mark; the link-preview
  card shows it in silver; the app icons (home screen, maskable, Apple touch) keep a navy tile drawn by the script, with the silver
  mark on it, because a phone's icon must be an opaque square. The silver colours need `class="dk"` on the root `<svg>`: the
  gradients' stops sit in `<defs>`, outside the drawing (first run drew the ring navy on the tile).
- ChronosTrade's dark chart tokens and the mark no longer list `data-theme="pro"`: no page sets it, and the site reads it as light.
- **PNG files** (5 Dec 2026, owner: "Png"): `icons/aureum-logo.png` (navy, for light backgrounds) and `icons/aureum-logo-silver.png`
  (silver, for dark), 1024 x 1024, transparent, no square; written by `scripts/make-icons.mjs` with the other icons. The pages keep the SVG.

## Crystal finish (5 Dec 2026, owner: "Put extra quality and crystal on the aesthetic of the Web page, and improve it such charts and interface")
Light caught on the edges, no new colour and no new blur (`assets/soft.css`, block "Crystal finish"):
- **Panels** (`.card`, `.mx-card`, `.tile`, `.ict-m`, `.pos-card`, `.pf-box`, `.tile-s`, `.vc`, Home's `.hz-chart` / `.hs-card`, the
  Profile's `.pf-hero`, and the menus): `--cx-edge` (a lit top edge, a soft glow under it, a faint shade on the bottom edge) over the
  panel's own shadow, and a 1 px cut-glass ring on `::after` (`--cx-rim`, masked to the border: bright top left, fading across, a
  faint back-light on the far corner; in light themes the far edge takes the accent and the ink so it reads on a white card). The
  ring needs a positioned panel: `:where(…) { position: relative }` has no weight, so a page's sticky or absolute panel keeps its own.
  The Home tiles with their own `::before` / `::after` (`.h-go-i`) are left out. Box shadows only, so the cards that hold a chart get
  it too. Reduced transparency and forced colours turn it off.
- **The header** has a hairline of light under it; the page switch is a recessed well; the filled button and inputs are lit / inset.
- **Charts Pro** (`assets/charts-pro.css`): the bar, rail, watchlist, status bar and cycle strip take `--cx-edge`; the chart grid gets
  it as a `::after` layer above its cells (`pointer-events: none`, off in focus mode). `assets/charts-pro.js`: the crosshair is a
  dashed line in the panel's ink with its tags on the page's deep ink (light) or a raised graphite (dark), and each chart carries a
  faint watermark of its market and timeframe (`LW.createTextWatermark`, `mark()`), hidden in a cell under 480 px wide and redrawn
  when the grid resizes.
- **Desk header fix**: from 1440 px the open-trades pill (about 230 px with its shadow count and R) grew leftward under the centred
  page switch and drew over Macro and ChronosTrade; it now waits for 1800 px (it is on Home and the Council anyway).
- Checked in a browser on Home, Council, Obsidian, Macro desk, ChronosTrade and Charts Pro, light and dark, 1440 and 390 px.
  Tests: `tests/crystal-finish.test.mjs`.

## Professional type: Inter (5 Dec 2026, owner: "And the font looks childish put more professional font")
- Figtree (rounded, friendly) is replaced by **Inter** on every page: the Google Fonts links now name `Inter:wght@300;400;500;600;700;800`,
  which `scripts/self-host-fonts.mjs` turns into inline `@font-face` rules pointing at the vendored Inter files (`assets/fonts`, key
  `Inter:300..800`), so no request leaves the site. Every `Figtree` in page, script and chart font stacks now reads `Inter`
  (canvas labels in `cp-markup.js`, `ms-draw.js`, `bt-fx.js` and the others too); `--au-font` already named Inter first.
- `assets/soft.css` "Professional type": grayscale font smoothing on the body, tabular digits in tables and number cells.
- Left as they were: `scripts/make-icons.mjs` still draws the share card with the Figtree file (the card is a committed image),
  and the Figtree files stay vendored for it.
- ChronosTrade on a narrow card (mouse too): the Jump panel is anchored to the toolbar's left edge, as touch phones already had it;
  with Inter's wider letters its 270 px panel ended past a 390 px screen (CI smoke: 396 px wide).
- Side-page phone header (`soft.css`, up to 430 px): the places sit at 6 px padding and the switch may shrink and scroll inside itself,
  so the header never pushes a page sideways (CI measured ChronosTrade's at 396 px). The smoke test now names the elements past the edge.

## Site pass: three audits and their fixes (5 Dec 2026)
Owner: "Keep improving the whole website use all skills u need". Three read-only audits ran at once (the Desk; the side pages; speed
and code), each checked at 1440 and 390 px in light and dark; the fixes below were verified by hand (screenshots, tests).
- **Sign-in card readable in light**: soft.css's floating-surface list put `.gate-card` on the light glass while its text stayed the
  dark card's ink (1.1:1). The card is out of that list and stays dark, like the rest of the sign-in screen.
- **Charts Pro**: a menu is placed again whenever its size changes (most open empty and draw a moment later) and never runs past
  the window (the Indicators menu ended 29 px below a 900 px screen); the watchlist symbol ends in "…" instead of running into the
  price; the account letter and the gate's "Open the desk" use the primary pair; a failed sign-in check offers "Try again".
- **Desk**: a deep link (`/#ict`) survives the first sign-in reload (`MS_HASH0`); crypto sparklines on Home ask the exchange source
  (`src=kraken`; `sol` answered 400 and was asked again at every redraw); a candle request on its way is shared; a missing
  sparkline is not asked for again; the week tile reads "Live book, after costs"; the Users list says when it could not be loaded,
  with "Try again"; the header switch's links have names on a phone; phone tab labels and the guest ticker chips are 12 px;
  selected trade rows take the deep win / loss inks in light (3.8:1 → over 7:1); Home's answer keeps two lines while it loads
  (the page below jumped: CLS 0.18).
- **Speed**: the hidden charts' session clock built a date formatter per minute looked up (40-110 ms a second, about 10 % of the
  main thread on every Desk page): one formatter, 15-minute steps then the minute (checked equal on 800 random times), and the
  hidden status bar is not drawn. `desk-trades.js` injects one copy of the Mosha sheet for the desks the page has (`:is()` of their
  ids) instead of one per desk (444 KB of CSS). The council's `analysis/latest.md` and `reviews/latest.md` are no longer fetched
  (no pane reads them; their slots in `loadCouncil` are `Promise.resolve(null)`). The scroll-fade pass measures every box, then
  sets every class. Edge lab rows use `content-visibility: auto`; its donut says "studies" once every study is in.
- **Side pages**: a phone's header switch shows Charts (Charts Pro is the one charts page); the Macro desk's tab row has a scroll
  margin, so a `#tab-…` link shows it below the header; the Day picker has its focus ring; the Veteran library tab no longer grows
  with the version (the heading has it); the offline page loads the Inter files it names.
- Looked at and left: the Obsidian filter chips' cut names (owner view only); price axis labels under the level chips (the chart
  library has no hook to skip one); moving the chart-only scripts and styles off the Desk (pinned by tests, a later change).

## Laptop first (5 Dec 2026, owner: "Give more priority to the laptop version")
Every page was checked at 1366 x 768, 1280 x 800 and 1536 x 864 (a laptop is wide but short). Rules in `assets/soft.css`, section
"Laptop pass"; the phone views are unchanged.
- **Council** (from 1024 px): the title, the status chips and the scan line share one row (the scan line no longer fills a row of
  its own), so the panes start about 60 px higher. The tab row, already sticky, is a solid rounded strip so a long pane does not
  read through it while it scrolls. No backdrop blur (the Crystal finish forbids a new one).
- **Macro desk**: the numbered section bar stays on one line from 761 px (it wrapped its last chip at 1366 px); it scrolls sideways
  if it must, with tighter chips up to 1500 px.
- **ICT desk signals table** (from 701 px): the two execution badges read "Live" / "Replay", with a tick once reviewed
  (`data-rv`); fill, state and review are in the badge's title and in the signal's own view (`.ict-ex-d`, hidden in the table).
  The long badges ran the Result column into Review and pushed the table past the right edge at 1280 px.
- Desks: less space between the desk switch and the desk's title. Checked and left as they are: ChronosTrade once candles are loaded
  (the chart fills the first screen), Charts Pro, Edge lab (its wide table scrolls in its own box), Profile, Home.

## Sign-in screen: win / loss inks on its dark cards (6 Dec 2026)
A site-wide audit (every page at 1366 x 768 and 390 x 844, light and dark, signed out and in; axe WCAG A/AA, the header switch,
keyboard order) found one contrast fault, on the first screen every visitor sees: the sign-in screen's "ICT replay" proof showed
its result (+122R) in #17654b on the dark proof card, 2.5:1. The sign-in screen is dark in every theme, but the page-wide
`.pos` / `.neg` rule (`!important`, `var(--buy)` / `var(--sell)`) took the light theme's deep inks (light is the default, and the
dark scheme with no stored choice resolved the same way). `#ms-gate` now sets its own `--buy` / `--sell` / `--au-gain` /
`--au-loss` to the dark-surface inks the card already named (#3fbf8f / #ff6b81, over 7:1); a losing result is covered the same way.
Test: `tests/gate-welcome.test.mjs` (the scoped inks and their ratio on the card). Seen and left for later: on the Macro desk at
390 px, the fifth Tab onwards lands on controls that are not on screen (not yet traced).

## Keyboard pass: skip links and the market list's Escape (6 Dec 2026)
Tab was walked through the Desk (signed out, guest, owner), ChronosTrade, Live, Edge lab, the Macro desk and the offline page at
1366 x 768 and 390 x 844 in light and dark. On each stop the check asked: is it on screen, is it covered, does its look change when
it is focused? Opening each header menu and pressing Escape was also tried. Every control showed a focus change except two
ChronosTrade fields (left below). Fixed:
- **Skip links are fixed** (`assets/soft.css`, "Skip link on every page"). The Desk's and the Edge lab's skip links were
  `position: absolute`, so they sat at the top of the document. On the Desk's guest page on a phone, once Tab had wrapped round
  the scrolled page, the focused link was off screen. They are now fixed and slide in at the top left, in the primary pair.
- **A skip link on the pages that had none**: `assets/mx-nav.js` adds "Skip to content" as the body's first stop on any page
  that loads it and has no `a.skip` (ChronosTrade, the Live page, the Macro desk). It moves focus to the first visible `<main>`
  and never changes the hash. ChronosTrade's opening guide is a modal dialog, so the link is reached only once the guide is closed.
- **The Desk's market list**: Escape in its search box closed the list and dropped focus on the page top. Focus now goes back to
  the market button (`#ms-mk-btn`).
Test: `tests/side-pages.test.mjs` ("keyboard pass"). Seen and left for later: ChronosTrade's market `select` (`#sym`) and
start-date field (`#start`) look the same focused and unfocused; on a phone the Live page's header has no way to another page
but the logo (its switch is hidden under 761 px); on a phone the Desk's own skip link lands on a link instead of the view's
heading.

## Edge lab dates in words, and a page for a link that leads nowhere (6 Dec 2026)
- **Edge lab, Forward records card**: dates were ISO ("2026-11-13") and two records carried the label "Days after 2026-11-12".
  Every date on the page is now written the site's way, "12 Nov", with the year only when it is not this year
  (`day()` / `plainDates()` in `edge-lab.html`). That covers the card, the rows' latest reading and its "candles through", the
  equity chart's label and the "built" date. The card's first line is "Record began": a record with `start` began that day; a
  record with `after` (Turnaround Tuesday, gold before US holidays) counts the days after it, so it reads "the day after 12 Nov".
  The reading itself stays exactly as the file states it. "Published" and "Checked" use the 24-hour clock and day-month order
  (before, they read "Dec 6, 01:54 PM").
- **No file names in the page's own words**: the footer said results come from `research/edge/<study>/result.json` and two row
  states said "Waiting for result.json" / "result.json could not be parsed". These now read "the ones it published with its report",
  "Waiting for the study's results" and "The study's results could not be read". The rows' own fields (a rule such as
  `cf=bo & m=SPXUSD`, the study's id under its name) are the study's data and are left as they are.
- **Not-found page**: a mistyped or retired address gave an empty 404 body (`not_found_handling: "none"`). `404.html` is a
  self-contained card in the offline page's look ("This page isn't here", then links to the Desk, Charts and the Macro desk).
  The Worker's `asset()` serves it with status 404 when a browser asks for a page (no extension or `.html`, `Accept: text/html`)
  that has no file. Missing scripts, data and images keep their plain 404. `scripts/pwa.mjs` adds no head tags to it, as with
  `offline.html`. It takes effect at the next deploy, which is the owner's call. axe: none in light or dark at 1366 and 390 px.
- Tests: `tests/edge-lab-forward-card.test.mjs`, `tests/edge-lab-forward.test.mjs` and `tests/cloudflare-worker.test.mjs`.

## Edge lab: plain study names, rules in words, what the verdicts mean (6 Dec 2026)
- **Study names**: all but about 45 of the 807 studies had no name of their own on the page, so they showed their folder id in title
  case ("Gold vol breakout forward"). Rows that were running, report-only or unreadable also showed the raw id as a grey line.
  `research/edge/build.mjs` now writes each study's `title` into `lab.json`. `studyTitle()` in `research/edge/lab-summary.mjs`
  takes it from the first `# ` heading of the study's RESULT.md and drops what the page shows elsewhere: a "Result:" lead, the
  folder name as a lead, "(result, 24 Nov 2026)" / "(from 2026-11-13)" / "(edge research: …)" asides and a trailing ": result".
  A verdict written in the heading stays as written. 796 of 803 reports give a title; the rest fall back. The page's own names
  (`KNOWN` / `MORE`) still come first. The id remains in the name's tooltip ("Study <id>") and in the `#<id>` link, and the
  search still finds a study by it. `lab.json` grew by about 50 KB, so its size check is now 700 KB.
- **Rules in words**: a candidate rule written as `key=value` pairs is shown in words on the Best line and in the candidate
  table, e.g. `cf=bo & m=SPXUSD` reads "Entry on a breakout, S&P 500". This applies only when every pair is one the page knows
  (`m` / `market`, `cf`, `session`, `side`, `vol`, `struct`, `d1` / `h4` / `h1`, from the scalp study's own feature names).
  Any other rule is shown as written, and the written rule stays in the tooltip. No number or verdict changes (rule 4). The verdict
  line's dates are written the site's way too.
- **What the verdicts mean**: only Pass was explained ("the edge survived out of sample"). The lede now says a row is one study,
  and a short key reads: "Pass: held up out of sample: a lead to follow, judged by its n and t", "Fail: did not hold up on the
  unseen data" and "Inconclusive: too few trades, or a mixed result, to say yet". The filter chips carry the same words as
  tooltips, and the default order is called "Main studies first" (it was "Reading order"). The report dialog's title is the
  study's name, and a missing report reads "This study has no written report yet."
- Checked at 1366 and 390 px, light and dark: no grey id line left, no sideways scroll, axe clean on the page head, the
  no-match state shows, and a search by id finds 1 of 807. Test: `tests/edge-lab-forward-card.test.mjs` ("plain labels").

## Edge lab: descriptions without file paths, market codes as names (6 Dec 2026)
- **The grey description line** under a study's name showed file paths and code names: "MERIDIAN council Scalp (M15 → M1),
  council/engine.mjs buildSetup, …", "Lab engine api/_ictlab.js runMarket (the desk's signals / isASetup / sizeOf / simulate)".
  `plainSystem()` in `research/edge/lab-summary.mjs` now takes them out when `lab.json` is built: a path or file name
  (`council/x.mjs`, `frozen.mjs`, `backtest.json`, `council-data …`) and the camelCase code names sitting with one, with the
  separator or preposition that tied them in and any bracket left empty. 42 of the 155 descriptions change; a description with
  no path is kept exactly as stored (pairs such as AUD/NZD, "= NQ/ES", ratios and numbers untouched), and one with nothing
  readable left is dropped, so the page shows no line. The study's own `result.json` is unchanged ("Open raw" still shows it).
  Only the description is cleaned: headlines and notes may still name a file.
- **Market codes in rules written in words** read as names: "T1: long SPX500 (US500) over the CPI / payrolls release day" is
  "T1: long S&P 500 over the CPI / payrolls release day", "BTC > its 200-day SMA" is "Bitcoin > its 200-day SMA". The names
  come from the site's instrument table (the Desk's `@ms-inst` block, the one Charts Pro copies): `marketNames()` writes
  them into `lab.json` `markets` (gold, silver, Nasdaq 100, S&P 500, EUR/USD …), and the page adds them to its own aliases
  (SPXUSD, NSXUSD, US30, SPX …). A code inside a pair (XAU/USD), a broker name (NAS100_USD) or a `key=value` pair the page
  cannot read is left as written. No number, n, t or verdict changes (rule 4), and the rule as written stays in the tooltip.
- **The shared header at 1101-1279 px** (where the `hdr-x` places show on the side pages): checked on the Edge lab, Macro
  desk, ChronosTrade and /live (/veteran/ sends the reader to the Macro desk) at 1101, 1140, 1180, 1220 and 1279 px: the six
  places sit on one row, nothing wraps or overlaps, no sideways scroll. No change needed.
- Checked at 1366 and 390 px, light and dark. Test: `tests/edge-lab-forward-card.test.mjs` ("descriptions without file paths").

## Edge lab: verdict lines and notes without file names; the way back from the offline page (6 Dec 2026)
- **Verdict lines and notes** still named files: 35 verdict lines ("FAIL on the pre-registered bar (PREREGISTRATION.md, pushed
  before any number was computed)") and 26 notes ("Costs 0.30 $/round trip (council/backtest.mjs spreadOf for spot)", "Gross in
  RESULT.md."). `plainText()` in `research/edge/lab-summary.mjs` cleans them when `lab.json` is built, on the same rules as
  the description line, plus what a sentence needs: the pre-registration file is said in words ("Pre-registered in
  PREREGISTRATION.md" → "Pre-registered", "before PREREGISTRATION.md was written" → "before the pre-registration was
  written"), RESULT.md is "the report" (the row's Report button), a backtest file is "the backtest", council-data's files are
  "the stored" ones; a clause whose subject was a file ("api/bars.js asks for …; api/ was not changed") or that only pointed
  at one ("so there is no proposal.md") goes whole; a code name goes only when it is quoted or sits with a file (maxDD or
  signalAt alone are the study's own words). 66 lines change, none is left naming a file, and every number outside a file
  name stays (checked over all of `lab.json`); no n, t or verdict word changes (rule 4). `index.json` and each study's own
  files keep the text as written ("Open raw").
- **404 and offline**: both already used the site's look (the Haze blue tint, the planet mark, the frosted card, the Desk's
  light / dark setting). The offline page had no way back but "Try again"; it now also offers Desk, Charts and Macro desk
  ("Or go somewhere else once you're connected"), the owner's wording above it unchanged. The 404 page now names the address
  that led nowhere ("Nothing lives at /nope/deeper.", as text, long addresses cut at 80 characters).
- Checked at 1366 and 390 px, light and dark: no sideways scroll, every link and button at least 44 px high, axe clean.
  Tests: `tests/edge-lab-forward-card.test.mjs` ("verdict lines and notes"), `tests/pwa.test.mjs` (offline way back, 404
  address).

## 404 and offline in the member's colour, the side pages' switch at 481-760 px, why the smoke run misses data (6 Dec 2026)
- **The member's colour on 404 and offline**: both pages were fixed to the blue tint. They now read `mxTint` (inside try /
  catch, blue when none is saved, any other value ignored) and set `data-tint` like every other page; the colours come from a
  token block that `scripts/haze-tints.mjs` writes into both pages (`pageBlock()`, `--write` now writes soft.css and the two
  pages; never edit it by hand). The block is inline, so the offline page draws in the member's colour with no network at all
  (checked with every request refused). The hand-written blue rule stays as the colour of a browser without script.
  `tests/haze-tints.test.mjs` fails when a page and the generator disagree.
- **Header switch, compared** on the Desk, Macro desk, ChronosTrade, Edge lab, /live (as owner) and /veteran/ (which opens the
  Macro desk's Library tab) at 390, 600, 1101, 1280 and 1366 px, light and dark. The side pages agree: Desk, Charts, Macro,
  ChronosTrade, Live, Profile from 1101 px; Desk, Charts, Macro, ChronosTrade on a phone; the current page carries
  `aria-current` (the Edge lab is not one of the places, so none is marked); one row, nothing wraps. /live hides its switch
  under 761 px and the Desk keeps its own one-menu header (Live and Profile in the account menu up to 1700 px), both as
  documented. **The weakest**: from 481 to 760 px the side pages kept the wordmark, the "/" and the page name beside the named
  switch, so the switch scrolled and cut its last places (Edge lab "Desk Charts Mac" at 600 px, Macro desk "… Chron" at 540).
  `assets/soft.css` now keeps only the mark there (the link keeps its name; the page's h1 names the page), and the Edge lab
  hides its "Checked" time and the Refresh word up to 600 px (the button keeps its icon and name). Every place now shows from
  390 to 760 px. ChronosTrade's switch is 2 px wider than its box at phone widths (a rounding of its own budget); its last
  item is not cut.
- **Smoke run, 48 of 99 files**: 50 of the 51 misses are live candles (`/md/bars`) that the audit fetches from the Worker's
  own address; this sandbox's network proxy refuses that host (CONNECT 403), so they fail after three tries. The one other
  miss is `ict/desk.json`, which does not exist on council-data until someone saves an ICT desk review (the page then uses
  this browser's copy). Every council-data file that exists was fetched. Neither is the audit script's fault, so it is
  unchanged.
- Tests: `tests/haze-tints.test.mjs` (the two pages' colours), `tests/side-pages.test.mjs` (481-760 px header).

## ChronosTrade's switch on a phone, page addresses revalidated, a heading on ChronosTrade (6 Dec 2026)
Site-wide round 8, display and delivery only (no order, stop or trading code).
- **ChronosTrade's switch, 2 px too wide at 360-430 px**: the cause was not the places but the switch's outer ring
  (`.hdr-sw::before`, `inset: -1.5px` in backtest.html). Inside a switch that may scroll (the phone rule in `assets/soft.css`
  gives it `overflow-x: auto`), a ring past the edge is scrollable overflow, so the switch measured 248 px in a 246 px box. On
  the side pages' phone widths the ring now sits on the edge (`inset: 0`; the soft look's border draws the edge). Measured at
  360, 390 and 430 px, light and dark: scroll width equals the box, all four places whole, no sideways page scroll.
- **Installable app** (checked): both manifests name icons that exist at their stated sizes (192, 512, maskable 192 / 512,
  badge 96); `sw.js` precaches only `/offline.html` (inline fallback if that fails), caches only `?v=` stamped assets, never
  pages, and names no removed page (Equinox, Academy, the gold terminal, /charts); every deploy is a new worker that takes
  over and deletes older caches, and `assets/pwa.js` checks for one every 15-30 minutes. **The fault**: `vercel.json`'s headers
  are matched on the address asked for, and only `/` and `*.html` carried `Cache-Control: no-cache`, so the addresses the
  header switch links (`/macro-desk`, `/backtest`, `/pro`, `/live`, `/veteran/`, and the old `/gold`, `/charts`, `/equinox`)
  relied on the host's default. A rule for every address with no extension (`/([^.]*)`) now says `no-cache`, so a deploy
  shows at the next load on those too; files with an extension keep their own rules. The old install's `/manifest.json` gets
  its manifest type and `no-cache`.
- **Keyboard and screen reader**, the six pages at 390 and 1366 px, light and dark: the skip link is the first stop on the
  Desk, Macro desk, Edge lab and /live and lands in the page's main part (ChronosTrade opens its first-steps card with focus
  inside it, as designed); the header switch is tabbed in its visual order; every focused control shows a ring in both themes.
  **The weakest**: signed in, ChronosTrade had no `<h1>` (its only one is on the sign-in gate). The app now opens with one for
  screen readers (`.mx-vh`, a visually hidden utility in `assets/soft.css`); the gate and the app are never shown together.
  Left for the Macro desk's owner: a library document opened in the Library tab adds a second visible `<h1>`.
- Tests: `tests/side-pages.test.mjs` (the ring, the heading), `tests/cloudflare-worker.test.mjs` (page addresses revalidate).

## First load on a phone, the update path, dead links (6 Dec 2026)
Site-wide round 9. This changes display and delivery only, with no order, stop or trading code.

**Measured first.** The profile is a 390 px phone with 150 ms latency, 1.6 Mbps and 4x CPU slowdown. `out/` was served
brotli-compressed with `vercel.json`'s rewrites and headers, and each figure is the median of 3 to 7 runs. The pages were `/`,
`/macro-desk`, `/pro`, `/backtest` and `/live`, signed in as owner, with the API answering not-found.
- Bytes on the wire: about 170, 185, 330, 315 and 90 KB.
- First contentful paint: about 1.5 s, 0.75 s, 0.7 s, 1.5 s and 0.55 s.
- Largest contentful paint: about 1.6 s, 0.9 s, 0.7 s, 2.1 s and 0.6 s.
- The Desk's main thread had 13 long tasks, 2.25 s in all, the longest 0.59 s.

**The win: the phone view's fold rows.**
- On the Desk at phone width, `desks()` in the simple view's script put a fold row in front of each card and then asked
  `getComputedStyle` of the next card. Every card cost a full style pass of the 2 MB page: about 0.6 s of the 4x-slowed
  main thread on Home.
- Each desk's cards are now all read first (row, gate, heading), then the rows are put in. A row only hides its own card, so
  every read gets the same answer as before.
- Result: `desks()` dropped from 614 to about 130 ms. Long tasks dropped from 2.25 s to 1.57 s in all, and the longest from
  0.59 s to 0.27 s. Desk LCP was about 0.14 s earlier (one run each, network not throttled).

**Tried, measured and NOT kept** (the numbers decided):
- Preloading `soft.css` and the Inter font at the top of every head. The stylesheet arrived about 0.3 s sooner on the Desk.
  The font, though, took bandwidth from the render-blocking stylesheet: FCP was 70-190 ms later on every page. Preloading the
  stylesheet alone gave no gain either.
- Moving ChronosTrade's six head scripts to the end of the body, with or without preload links. FCP was about 0.2-0.4 s
  sooner, but LCP was 0.17-0.19 s later, because the app needs those scripts to draw.
- Dropping the Desk's three chart-only scripts (`ms-quick`, `ms-phase`, `ms-charts-guide`; inert while the Desk's Charts view
  is hidden). No measurable change.
- A two-phase read in the chart waiting card's `tick` (`look`). The forced layout only moved to the first read; it saved nothing.
- **Left for later**: the Desk's hidden Charts panes still ask for six gold timeframes of 1500 candles at load
  (`/md/bars … n=1500`). Home's readings and the header read them (section "The charts are Charts Pro"), so this is a design
  decision, not a quick fix.
- Cache headers were already right after round 8: `?v=` assets are immutable, pages and the worker are `no-cache`.

**The update path, checked in a browser.**
1. A first visit installs the worker and its two caches.
2. A deploy (new worker version, changed page) followed by `registration.update()` activates the new worker at once
   (controllerchange). The old version's caches are deleted, the worker answers with the new version, and the next load shows
   the new page.
3. With the network cut, a navigation gets the offline page from the new cache.

The worker's own inline answer, used only when the offline page could not be cached, was dark-only. It now follows the
device's light or dark (`Canvas` / `CanvasText`, `color-scheme`) and carries `lang`. The offline page itself was checked in
round 7, in every colour and both themes.

**Dead links.** A crawl of every built page, manifest and stylesheet in `out/` resolved each local href, src and `url()` through
`vercel.json`'s rewrites: none is dead. Within the pages, every `/#view` and `#tab-…` link has its target. No page names a
removed page; `/gold`, `/charts` and `/equinox` are rewrites.

Tests: `tests/site-speed.test.mjs` covers the read-then-write order, the offline answer, and the crawl of `out/`.


## M5 candles when idle, a focus ring on every page (6 Dec 2026)
Site round 10.

**The Desk's candles: M5 waits for an idle moment.** The Desk asked for six gold timeframes of 1500 candles at load. Home's
reading (`topDown`), the header market and the spot offset read D1, H4, H1, M15 and M1. M5 feeds only the market cycle's last
leg, the replica marks, the structure assistant's facts and the hidden M5 pane. `boot()` now fetches the five first and leaves
M5 to `lateLoad()`, which asks for it when the browser is idle (`requestIdleCallback`, at most 2 s on). M5's polling waits for
those first candles (`G.late`), and the price ticks already skip a pane with no candles. M5 is not deferred when the market
switch brought its candles over.
- Proof, in a browser, on the same mocked candles for both versions (all six at load against M5 late): the text of Home, the
  header market, the scanner's rows on Home, the setup steps and "now" line are the same at the first screen and after the
  M5 load. The structure assistant's facts lack the M5 leg until M5 lands (about 2 s), then match.
- Gain, measured with a 4x slower CPU and a shared 1.6 Mbps link (7 runs each): Home's headline was ready at a median of
  1.93 s against 2.13 s, about 0.2 s sooner. One fewer 1500-candle answer (about 14 KB compressed) shares the link.

**Keyboard focus on every page.** A Tab walk in light and dark (the Desk, Macro desk, ChronosTrade, /live, Edge lab, the Profile,
the sign-in card, Charts Pro, offline and 404) measured each stop's ring against what is behind it. Three gaps, fixed in
`assets/soft.css` only:
- ChronosTrade's fields (`#sym`, `#start`, `#days`, the guide's fields) had no ring at all.
- The Edge lab's filters had only the 10 % tint (about 1.2:1).
- On the sign-in card, the light look's ring was dark navy on the dark card (1.3:1).
Fields reached by keyboard now carry the same 2 px accent ring as buttons. Every stop now passes 3:1 on every page in both looks.

**The sign-in card in the light look.** The card is dark in both looks, but it took the light look's tokens. So its Sign in
button was dark navy on the dark card, the hardest thing on the card to see, and "Continue as guest" lost its frame. Inside
`#ms-gate` the tokens are now the dark look's tokens of the member's tint, so the card reads the same in both looks.

**Light-look contrast (axe, colour contrast only).** Checked at 1366 and 390 px: the Macro desk, ChronosTrade, /live and Edge lab,
with the council-data branch's files served as `/cdata/` and every folded section opened, plus the offline page and the 404 page.
No contrast fault was found, so nothing changed.

Tests: `tests/site-speed.test.mjs` covers M5 loading last (Home's reading never reads M5, polling waits, a late answer never
replaces candles a pane already has), the field ring and the sign-in card's tokens.

## Security pass, 9 Dec 2026 (owner: "Now let's work on security")
Reviewed this branch's code against `origin/main` (the cTrader link, the live P&L stream, the trade journal, the chat and Facts endpoints),
the repository for committed secrets and the headers the Worker sends.
- **Fixed: `GET /api/ctrader-link?trade-status=<name>` answered anyone**, signed in or not, for any member's name: it told a stranger who
  may trade live and when each approved. It now needs the site's sign-in and answers for the member's own name (the owner may ask for any).
- **Fixed: no limit on open live P&L streams.** A stream holds up to six broker connections for 270 s. `liveSlot` allows three at once a
  member (per server instance); a fourth gets 429.
- **Added: `Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'`** (vercel.json, which the Worker serves). A
  script policy is not possible yet: the pages carry many inline scripts. Not added: `form-action` (a redirect after a form post could break
  the cTrader grant).
- **Checked, sound**: the trade journal (sign-in, same origin on writes, one private file a member, every field cleaned and capped, an hourly
  limit), the chat and Facts endpoints (owner account only, answers checked, text drawn with `textContent`), no key or token in any tracked
  file, the other headers (nosniff, SAMEORIGIN, HSTS preload, referrer, permissions, noindex).
- **Left for the owner** (not a code change): `/md/bars` and `/md/stream` are open to anyone by design (guests use the charts) and each stream holds an
  OANDA connection for 4.5 minutes, so a script could use up the token's stream allowance. Cloudflare's own rate-limiting rule on `/md/stream`
  and Bot Fight Mode (owner task: Workers Builds settings and Bot Fight Mode) are the fix.

## Security headers: CSP, COOP and security.txt (10 Dec 2026)
The owner sent an outside scan report of aureumdesk.co.uk (11 findings: 1 critical, 2 important, 8 for information). What it said and
what was done:
- **No Content Security Policy (critical)**: `vercel.json`'s site-wide block (the Worker applies it to every answer, pages and
  functions) now sends `Content-Security-Policy`: `default-src 'self'`; scripts from the site and `cdn.jsdelivr.net` (the chart
  library's fallback copy); styles and fonts from the site only (fonts are self-hosted at build); images from the site, `data:`,
  `blob:` and any https address (members' photos, logos); `connect-src 'self' https: wss:` because the pages read keyless public
  APIs straight from the browser (Kraken, Binance, Bitstamp, gold-api, Yahoo, the economic calendar, GitHub, Telegram alerts);
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'`, `upgrade-insecure-requests`.
  **`'unsafe-inline'` stays for scripts and styles**: every page carries inline scripts, styles and handlers, and taking it away
  means hashing or moving all of them (a larger, separate change). So the policy stops outside scripts, plugins, a rewritten base
  address, forms posted elsewhere and framing by other sites; it does not stop an injected inline script. The pages escape what they
  draw (`esc()`), which stays the first defence. Checked in a browser: every page (Desk views, /pro, /markets, Macro desk,
  ChronosTrade, Edge lab, /live, offline, 404) as owner and as guest loads with no violation; an injected outside script and an
  `<object>` are blocked. A new outside script or stylesheet in a page fails `tests/security-headers.test.mjs` until the policy names it.
- **No Cross-Origin-Opener-Policy**: `same-origin` on every answer. The one window the pages open (/pro's pop-out) is the same site.
- **No security.txt**: `security.txt` (RFC 9116) at `/security.txt` and `/.well-known/security.txt` (a rewrite). Its contact is the
  repository's private vulnerability report form, not a personal address (the repository is public). **Renew `Expires` before
  10 Dec 2027.**
- **Technology stack revealed**: the only such header is `server: cloudflare`, set by Cloudflare's edge; a Worker cannot remove it.
  Nothing to do.
- **SPF, DMARC, DKIM, CAA missing**: false. The zone has had SPF (`v=spf1 include:_spf.mx.cloudflare.net -all`), DMARC
  (`p=reject`) and DKIM (selector `cf-bounce`, which a scanner cannot guess) since November, and CAA records since 08:51 UTC on
  10 Dec, before the scan. **MTA-STS**: the domain receives no mail on its own name (only the `cf-bounce` bounce address has MX), so
  it does not apply. DNS was left as it is.
- SSL valid and the CDN seen: nothing to do.

## Security pass: server side (10 Dec 2026)
A read of every function under `api/` and of `cloudflare/src/` (Worker, router, adapter, battle rooms) for ways in: sign-in and
sessions, who may read what, cross-site requests, guessing limits, secrets in answers, outside fetches, file paths, request sizes.
Three things fixed, each with a test in `tests/security-api.test.mjs`; the rest checked and left, with the reason.
- **Fixed, medium: any member could read the `owner/` files through /cdata.** `/cdata` kept `live/` for the owner but served every
  other signed-in file to every member, so a member could read `owner/member-settings/<another member>.json` (that member's risk,
  rule switches and news mode), `owner/live-settings.json` (the owner's live switches, with the Obsidian rule ids item 67 keeps
  from members) and `owner/demo-settings.json`. No page reads them through /cdata (the Live page and the Profile use
  `/api/live-settings`, `/api/demo-settings`, `/api/member-settings`, which check who asks). `api/data.js` `OWNER_ONLY`
  (`^(live|owner)/`) now answers not found to anyone but the owner. `tests/live-account-card.test.mjs` pins the new line.
- **Fixed, low: `/api/ctrader-link?trade-status=<member>` answered anyone.** A visitor could learn which usernames exist and which
  members gave the bots trading access, and when. It now needs that member's own session or the owner's (401 without one, 404 for
  another member); the Profile card asks for its own account, so nothing changes for it.
- **Fixed, low: no request size limit on Cloudflare.** The adapter read the whole body before any handler (up to Cloudflare's own
  100 MB), then parsed it. `cloudflare/src/adapter.mjs` `MAX_BODY` (8 MB, counted as the body arrives, chunked bodies too) answers
  413 before the handler runs. The largest real body is a Mosha lesson screenshot (1.5 MB, about 2.1 MB as base64 JSON).
- **Checked, sound**: session tokens (HMAC-SHA256, constant-time compare, tied to the password hash, current role re-read each
  call); the cookie is `HttpOnly; Secure; SameSite=Lax`; every cookie-authenticated POST refuses a foreign Origin; every password,
  bearer, ticket and key compare is constant time; the client IP on Cloudflare comes from `cf-connecting-ip` and the adapter drops
  a client's `x-forwarded-host`; `/cdata` paths are a strict character set with no `..` or dot segments, `users.json` and every
  `ctrader/tokens*.json` are never served, the Obsidian cut and the guest cut are unchanged; no function fetches an address taken
  from the request (market keys go through null-prototype tables); redirects go to fixed paths only; CORS `*` only on public guest
  files, candles and the connector (which takes a key, never a cookie); error answers carry no stack or secret (ctrader-link
  scrubs its tokens; the adapter answers "Server error"); battle sockets check Origin and a two-minute signed ticket; the sign-up
  and reset flows answer the same for known and unknown emails.
- **Left, for the owner** (`docs/owner-decisions.md` if wanted):
  - Passwords are stored as plain SHA-256 (no salt, no slow hash) and the Users page accepts 4 characters (sign-ups need 10). A
    leaked user list would give up short passwords quickly. A move to a slow salted hash needs every member to sign in once more.
  - The guessing limits (`api/_guard.js`: 10 failed checks an IP in 10 minutes) live in memory per Worker instance; Cloudflare
    runs many, so a spread attack gets more tries. A Cloudflare rate-limiting rule on `/api/login`, `/api/passkey`,
    `/api/signup`, `/api/ctrader-link`, `/api/mcp` and `/api/eqx-bridge` would hold across instances (a Cloudflare setting, not
    changed here).
  - A session stays valid until it expires (30 days, renewed daily) even after "Sign out" on another device; a password change
    ends them all. Server-side revocation would need a session list.
  - The cTrader link's OAuth return carries no `state` value; it relies on the 15-minute `ct_link` cookie set when the member
    pressed Connect. Someone who got a member to open a crafted return address inside those 15 minutes could link their own
    cTrader account to that member's profile. Low; worth a `state` check if cTrader returns one.
  - `/md/bars` and `/md/stream` are open to guests by design (the charts); each stream holds an OANDA connection for 4.5 minutes,
    so many open streams could use up the OANDA allowance. A per-IP cap would need a shared counter.
  - The Obsidian MT5 feed (`/api/eqx-bridge?feed=obsidian`) is open to every member the owner has not refused, whatever the
    Obsidian switch says (item 67 already names it); and the council-data branch is in a public repository, so whatever /cdata
    keeps back is still readable there (item 67).
  - The connector's browser origin list still names `meridianx.dev`, a domain the site no longer holds. It only matters to a
    browser page and every call still needs the member's key; drop it when the connector is next touched.

## Security pass: pages (10 Dec 2026)
A browser-side audit of the pages (Desk, Charts Pro, Markets, Macro desk, ChronosTrade, Edge lab, /live, offline, 404) and their
scripts: every value that can come from another person, a pasted script, a shared file, the address bar or an outside feed was
traced from its source to the place it enters markup. The server side (`api/`, `cloudflare/`) was audited separately. Each fix is
pinned by `tests/security-pages.test.mjs`. No visual change.

**Found and fixed**
| Severity | Where | Problem | Fix |
|---|---|---|---|
| Medium | `assets/ms-script.js` (run's result) → `assets/charts-pro.js` legend (`style="--c:…"`) | A member's Pine / MetaTrader script chooses its colours as strings (`color="…"`, `SetIndexStyle(…, "…")`); the Pine check only looked at the first character and MQL had none, and the legend wrote the colour into a style attribute. A script pasted from a forum could close the attribute and run code in the member's signed-in page, against the file's promise that a script "cannot reach the page". | The interpreter lets only a plain colour out (`safeCol`: `#hex`, `rgb()/rgba()` of numbers, or a colour word; otherwise none, and the page's default colour is used); the two legend sinks also `esc()` it. |
| Medium | `backtest.html` session import | A session file (made to be exported and shared) went into storage as it was, and the page writes a session's id into `<option value="…">`, a trade's side into a `data-tip`, a chart picture into `<img src="…">`. A crafted file ran code on import. | `cleanSession` on the way in: every text loses `<` `>` `"` (shown as ‹ › ”), the id must be a plain word (else a new one), the market a plain code, a picture a JPEG / PNG / WebP data address; `__proto__`-style keys are dropped. |
| Low | `assets/bt-review.js` tooltips | The shared tooltip reads `data-tip` back with `innerHTML`, so a text escaped once for the attribute came back as markup: a setup tag named `<img …>` ran on hover (the member's own tag, or one in an imported file). | Text inside `data-tip` (tag / group name, gauge label and note) is escaped twice (`tipTx`). |
| Low | `assets/ms-draw.js` drawings list | A text drawing's words went into the list's markup raw (the member's own typing, this browser only). | Escaped. |
| Low | `macro-desk.html` central-bank news | The link of a central-bank news item (the strategist passes the feed's link through) became an `<a href>` with no scheme check, so a `javascript:` link in a feed would have been clickable. The press list below already checked. | Only `http(s)://` links become links. |
| Low (depth) | Desk account photo (`market-structure.html`, the account menu) | The photo cached in this browser went into `<img src="…">` unchecked; the server only takes image data addresses, but the cache is written into markup. | Checked against the same image data-address rule before use. |
| Low (depth) | ICT desk (`market-structure.html`) | The tracker's size and break-even numbers went into markup raw; the ICT edge's code can be changed by the outside helper without the owner's review (CLAUDE.md rule 3's exception). | Escaped. |

**Looked at, nothing to change**: battles (the room strips `<` `>` from names, chat and status; the page escapes them); notifications,
Message the desk, the Users page and sign-up requests, the Profile's names; Mosha lessons and desk; the cTrader dialogs (the `why`
parameter goes to `textContent` / `esc`); address parameters (`?s=` is checked against the instrument tables, `#battle=`,
`#reset=` and the Edge lab's `#topic` by pattern); the Macro desk library and Edge lab reports (Markdown escaped first, only
absolute http links); press headlines (https only); the structure assistant (`textContent`); `/live`, Markets, the styled dialogs.
Members' scripts stay in this browser's storage (`ms-scripts-<member>`), are never sent or shared, and are parsed and walked (no
`eval`, no `Function`). No page listens for window messages; the service worker answers same-origin clients only, never caches
pages, `/api`, `/cdata` or `/md`; the one `window.open` is /pro's same-site pop-out.

**Storage**: no password is kept. Left as they are: the cTrader link session (a 30-day token proving the member's password,
`ms-ct-sess-<member>`, needed for the Profile's trading card) is removed at sign-out; the owner's Telegram bot token and chat id
(`msTg`) stay in the owner's browser by design and are not removed at sign-out (owner's decision whether they should be).

**CSP readiness** (`script-src` without `'unsafe-inline'`), counted on the built pages in `out/`:
| Page | Inline script blocks | Inline script, KB | `on…=` in the markup | `on…=` in script-built markup | `eval` / `Function` |
|---|---|---|---|---|---|
| Desk (`market-structure.html`) | 72 | 1,138 | 1 (the offline notice's close button) | 0 | 0 |
| ChronosTrade (`backtest.html`) | 6 | 309 | 0 | 1 (Print in the report window, written with `document.write`) | 0 |
| Macro desk | 4 | 248 | 0 | 0 | 0 |
| Charts Pro | 7 | 61 | 0 | 0 | 0 |
| Edge lab | 4 | 52 | 0 | 0 | 0 |
| /live | 4 | 26 | 0 | 0 | 0 |
| Markets | 3 | 1 | 0 | 0 | 0 |
| offline, 404 | 2 each | 1 each | 0 | 0 | 0 |

The pages are close on handlers (two to move to `addEventListener`) and far on blocks: 104 inline blocks, about 1.8 MB, most in
the Desk. Dropping `'unsafe-inline'` needs either those blocks moved into files under `assets/` (the build already versions asset
addresses) or a hash per block written by the build (any edit changes the hash, so the build must write the policy) or a nonce added
by the Worker on each answer. The early blocks in each head (theme and sign-in state before the first paint, added by
`scripts/pwa.mjs`) must stay first in order either way. Not attempted: a separate decision for the owner.

## Bounded requests and early-response security headers (11 Dec 2026)
- The adapter retains the 8 MiB request ceiling from the server security pass. Its shared reader now cancels a declared-oversized upload before reading, releases reader locks on success and failure, and counts actual bytes for chunked or understated bodies. `bodyOf(request, max)` and `MAX_BODY` stay compatible.
- The battle inbox uses that reader with a 4 KiB byte ceiling instead of buffering an unlimited body before checking string length.
- The public Worker handler adds the existing security headers to early battle and method errors. Unexpected dispatch failures return a generic, non-cacheable 500 without logging request data or exception text. Cache policies, cookies, redirects, streaming bodies and WebSocket upgrades are preserved.
- Tests: `tests/request-boundary.test.mjs` exercises cancellation, byte limits, reader cleanup, early response statuses, generic errors, streams, upgrades and the inbox. No trading rules, DNS or CSP script allowances change. Scanner scores need a fresh production scan.

## Page script hashes (14 Dec 2026)

Wrangler runs cloudflare/build-page-scripts.mjs before bundling. It reads the committed out/*.html files and writes an ignored JSON manifest for the Worker. The Worker substitutes exact script hashes for the inline script allowance on HTML, using the rewritten path, including 304 and the dedicated 404 page. Never generate hashes from a request or user content. The only inline actions allowed are the offline notice close button on the Desk and the report print button on ChronosTrade. The chart fallback is scoped to its versioned file. Inline styles still use the existing policy.

Run node --test tests/page-policy.test.mjs after build changes. Recheck the sign-in screen, navigation, chart loading and report printing when the page scripts change. For direct bundling outside Wrangler run node cloudflare/build-page-scripts.mjs first.

## One top bar (17 Dec 2026, owner: "make sure the top bar is equal on all pages apart from charts pro")
Every page except Charts Pro has the same bar, modelled on the Desk's: the logo at the left, the site's switch in the middle, the page's own tools and the
member's greeting and photo at the right. Markets, Macro desk, ChronosTrade, Astraea, Edge lab and the Live page use one markup (`header.top > .wrap` with
`a.mx-logo`, `nav.hdr-sw`, `.check` for the page's own tools, and `a.mx-me`) and one stylesheet, `assets/mx-hdr.css`, linked last. The switch is Desk, Charts,
Markets, Macro, ChronosTrade, Astraea (owner, macro and fred), Live (owner); Profile left the switch, the photo is the way to the profile. `assets/mx-nav.js`
shows the Astraea link and fills `.mx-me` (greeting, name from `/api/profile`, photo only as a JPEG / PNG / WebP data address; the greeting shows from
1600 px, as on the Desk). The old breadcrumb ("Aureum Desk / Page") is gone; each page's own title is its heading. The Desk keeps its view tabs in the middle
(it is the Desk), with the same logo, tools and photo. Astraea's page and `api/tester.js` also allow the account `fred`.

## The second theme, "Deep water" (22 Dec 2026, owner: "Make a second theme for Aureum but I can turn on if I want on my profile")
Profile → Appearance → Theme: Aureum (standard, the default) or Deep water, from the owner's screenshots of a water-bottle app design:
navy ground with a blue light at the top, frosted round cards, thin large headings (Urbanist, OFL, self-hosted), white pill buttons and
chosen places, a dotted ring behind Home's headline and the portrait card. Kept per device (`mxLook`).
`assets/mx-look.js` sets `data-look="deep"` and holds the dark set; picking Light or a colour turns it off.
`assets/mx-deep.css`: every rule needs `data-look="deep"` (`tests/mx-look.test.mjs`). Both are added to each page by `scripts/pwa.mjs`
(404 and offline keep the standard look). Not taken from the reference: its 3D shapes and product art.

The same day (owner: "Style only, keep my screens as they were"): the second round was taken out again. A design the owner sends as a
theme reference is an example of a STYLE: colours, surfaces, type and buttons. Do not rebuild a screen's layout from it unless asked.

### The pet's desk skills (22 Dec 2026, owner: "improve the pet smartness and functionality")
`assets/pet-desk.js` answers plain questions on the spot from the desk's own files and candles: a brief, results, open trades, price,
levels, trend, the calendar, sessions, position size, positioning, health, with follow-ups ("and silver?"). No language model and no
cost; a figure that cannot be read is said so. Obsidian answers name market, side and prices only, never a rule (item 67). It places
nothing. A heads-up appears beside the pet when a dollar release is under 30 minutes away. Tests: `tests/pet-desk.test.mjs`.

The same day (owner: "The design aswell"): the panel is one deep-glass sheet with pill chips and tabs, desk answers are laid out as
rows with Buy / Sell tags and results in green or red, and the creature is smaller (84 px, 62 px on a phone) with bigger eyes.

### The pet does tasks (22 Dec 2026, `assets/pet-tasks.js`)
Opens a chart, sets price alerts (the Markets page's own `mkAlerts`) and reminders, keeps a to-do list, changes theme / look / colour /
phone view, opens Desk pages, remembers account and risk, does sums and R multiples; up to four tasks in one sentence. All on the
device, no language model. It never places, changes or closes an order. Reminders and alerts show while a page of the site is open.

### Design pass after the pet's tasks (22 Dec 2026)
Astraea on a phone: the Run Studio card no longer cuts off its title, its six sections sit in two rows of three, small labels are
10.5px. The pet is 54px on a phone and fades while the page scrolls.

## Astraea: grey-white glass, and an "ask" that works without a model (22 Dec 2026)
Owner: "Aestrea use glass hydrogen theme grey white", then "Improve aestrea functions, smarter and useful and more organised / Make sure he
provides quality outcomes and ask functions works 101%".
- **Look**: `assets/astraea-hydrogen.css`, everything under `body[data-astraea-mode=hydrogen]`; the default mode in
  `assets/astraea-appearance.js` (a saved "precision" moves to it once, `v:2`; the older modes stay in the Appearance menu). Style only: no
  layout is changed. It ends with the fixed colours of the older looks (chart paint, gains and losses, icon tiles, the assistant panel).
- **Ask** (`assets/astraea-ask.js`, pure functions, tests in `tests/astraea-ask.test.mjs`): the first reader of a request in the assistant
  (`askRun` in tester.html), before the server planner. It tests a rule, changes the setup, compares markets / timeframes / rules (24 tests at
  most), improves the last test, answers questions about it (luck, why it lost, hours, sides, streaks, costs, sample) and explains terms.
  `parse` returns null for what belongs to other parts (chart tools, code, scripts, navigation, open talk).
- **Two rules to keep**: a word it cannot act on is named and nothing runs (never a silent partial test); every verdict uses the held-back
  part and the number of versions tried on that market and timeframe in the tab (`tNeeded`), and never says "edge". `improve` ranks on the
  earlier candles only and leaves the setup alone.
- **Without the AI service** open questions and code writing answer with what can be done here instead of a bare error
  (`docs/paid-ai-policy.md` is unchanged: no other route is tried).
- A comparison uses at least 5,000 candles unless the request names a number: 1,000 gave under 20 trades each.

## Astraea: harder asks, and Pure black (22 Dec 2026)
Owner: "Keep improving all aspects and try more explicit hard tasks", then a screenshot of the Colour row: "add an dark black #000000".
- **Harder asks**: `assets/astraea-ask-deep.js` (pure, on top of `astraea-ask.js`; `plan(text, current)` gives a list of steps). Chains ("test …, then improve
  it, then compare with silver": every step must be understood before the first runs), tuning ("find the best stop and target": ranked on the earlier candles only),
  what-ifs on the last test's trades (days, sessions, hours, one side), two rules combined or an average as a filter, pressure tests (random entries, robustness
  check, prop challenge, chance of a loss, money, months, thirds), one trade explained, undo, save under a name, this tab's history. A misspelt word is corrected
  and the correction is said.
- **Kept**: a part it cannot read stops the whole request; verdicts count every version tried in the tab; no result is called an edge; a tune, a filter or a
  combination leaves the setup as it was. A filter works on trades already taken, and says so. Tests: `tests/astraea-ask-deep.test.mjs`.
- **Pure black**: tint `pure` in `scripts/haze-tints.mjs`, a dark page of #000000 with no wash; picking it in the light theme turns the dark theme on. Charts Pro
  follows it (end of `charts-pro.css`). Astraea's own page keeps its own look.

## Fifty additions: strategies, questions, the Toolbox and colours (22 Dec 2026, owner: "make the biggest crazy update with new 50 stuff"; "They look boring remember this is for professional traders"; "more glass precisely like this")
- **18 entry rules** in the strategy tester (`assets/cp-strategy.js`, `Object.assign(RULES, …)`, their reasons in `READ`): Supertrend, Keltner breakout, squeeze release, Stochastic, CCI, ADX cross, Parabolic SAR,
  Ichimoku, Heikin-Ashi, inside bar, pin bar, narrowest range, pullback, previous day's high / low, Asian range, stretched from the average, momentum, candles in a row. Textbook settings, none tested as an edge.
  They run in the tester, Charts Pro and by Astraea's asks; they cannot be exported as code yet (`EXPORTS` lists the rules that can). Limits and words: `assets/cp-quant-schema.js`. "Find a strategy" now tries all 26 rules
  on three timeframes (78 tests; the cap on one comparison is 80), and the score a winner needs rises with that number (3.4 for 78).
- **13 questions** for Astraea (`assets/astraea-ask-deep.js` `more()`): how much to risk, recovery time, how many reached 1R, is the stop too tight, profit given back, after a loss, the next 100 trades, the losing streak to
  expect, how long until proven, quiet or busy market, with or against the trend, the distribution, weekend holds. Two-group answers use Welch's t and refuse under 30 trades a side. "break-even" with a hyphen was read as a breakout; fixed.
- **The Toolbox** (`/toolbox`, `toolbox.html`, `assets/toolbox.js`): 14 calculators for everyone, in the browser only; no order is ever placed. Each has a sum (`calc`), a drawing and a comparison table (`view`), all pure and tested.
  The market strip reads `/md/bars` (price, 24-hour change, ATR of 14 one-hour candles) and fills the price tools: stop 1.5 ATR away. Position size rounds down and refuses a trade with no stop. Reached from Workspaces, Markets, Ctrl+K and the companion.
  It always wears the Deep water look: `<html data-glass>` turns it on in `assets/mx-look.js` without changing the member's choice.
- **Deep water, corrected** to the owner's second set of screenshots with colours measured on them: whitened glass instead of blue, no outlines, charcoal light at the left, softer corners. Style only.
- **Six colours**: teal, copper, olive, plum, indigo, slate (`scripts/haze-tints.mjs`).
- **Side pages' header**: `mx-hdr.css` removed the header's padding and `soft.css` the row's, so the mark and the photo stood against the screen's edges; the row carries the 16 px (phone 12 px) now.

## Smoked glass on Astraea, the bubble pets, and every research tool checked
22 Dec 2026, owner: "this will be Astraea's main theme, and an optional theme in the profile", "The bubbles make it the new skin of the pets", "Make sure all
this functionalities are working into professional quant level with no errors".
- **Look**: `assets/astraea-glass.css`, mode `glass` in `assets/astraea-appearance.js` (default; a saved Hydrogen glass, only the default before it, moves once).
  Charcoal and blue light behind, whitened panes, white pills for the page you are on and the button that runs, thin type. The other looks stay under
  Appearance. The whole site wears the same colours through Profile, Appearance, "Deep water" (`assets/mx-deep.css`).
- **Pets**: `assets/glass-molecule.js` draws the glass bubbles in WebGL (no library), loaded by `companion-avatar.js` after the page has settled. One tint a pet
  (Saturn navy, Hyperion violet, Atassa teal). Moods move it: swirl while working, gathered and eyes shut asleep, bounce when happy, green or red light for the
  outcome, eyes follow the pointer and blink. Still under "Quiet FX", reduced motion or a slow machine; hidden tabs draw nothing. The "Skin" button in the
  pet's controls goes back to the drawn body, which is also what a browser without WebGL shows.
- **Research tools**: all 13 run end to end on real candles, desktop and phone, with the real Python runtime. Changed on the way:
  Discover compares every built-in rule (78 setups on most charts, 15 before) and holds each to a t that rises with the number tried; walk-forward gives t, how much
  of the training average survived and a verdict; both load at least 5,000 candles by themselves; the optimiser and the multi-market table show t, the latter with a
  verdict; Crossovers loads its own candles; "Generate with AI" drafts setups with the built-in reader when no paid model is connected (no inference).
- **Reader faults fixed** (`assets/astraea-ask.js`): "EMA 9/21 long" had tested both directions, "RSI back above 30" set the wrong level, "200 ema" was read as 20 and 0.

## Astraea's chat follows its newest reply, and no glass pet without a graphics card (22 Dec 2026)
The page audit `astraea-companion-stress` was red on `main`, for two reasons. (1) `tester.html`: a scroll event that arrived after new
messages counted as the reader leaving, so on a phone width the chat stayed at the top; now only a move by the
reader, up or down, stops the following.
(2) `assets/glass-molecule.js`: on a software renderer building the glass pet froze the page for up to two seconds; it now returns null
there and the drawn body stays (`failIfMajorPerformanceCaveat` does not refuse such a renderer, measured).

## Security pass, 22 Dec 2026: passwords, sign-in limits, the cTrader connection (owner: "Focus on the whole page security")
A read of the public answers of the live site, every function under `api/`, the Worker, the workflows and the packages.
- **Change your own password** (`api/password.js`, Profile card "Password", `#ms-pf-pw`): every account, the owner's included. It asks
  for the present password, refuses an easy one or one under 10 characters, and ends every other session and Face ID device of
  the account. The owner's record is `auth/owner.json` in the private store; once it exists it is the only one accepted, and a store
  that cannot be read lets nobody in as the owner. `GET /api/password` answers `renew: true` for every account whose
  password is still in the earlier form, except `macro` (owner, 22 Dec 2026: "put notification to change password, apart from macro"); the Desk then shows a notice once a visit.
- **How passwords are kept** (`api/_password.js`): a new or changed one is `s1$<salt>$<scrypt>`. Earlier records keep working until
  changed. Check one with `A.checkPw(pw, hash)` and a record's shape with `A.isHash(h)`; never compare records. **Anything that needs
  the owner's record asks `S.ownerHash(deps)`**, not the constant.
- **Users page**: a password set for a member needs 10 characters (was 4), and the page no longer says that a password belongs to
  another account.
- **Guessing limit across the Worker's copies**: `SIGNIN_LIMIT` (`ratelimits` in `wrangler.jsonc`): 20 posts a minute an address for
  sign-in, password, passkey and sign-up, on top of `api/_guard.js`. An unknown username takes as long to refuse as a wrong password.
- **cTrader connection**: every flow now carries its own random `state` in the cookie and through cTrader's page, and links nothing
  when they differ (members' flows had none).
- **Packages**: `zod` pinned to a fixed version through `overrides`, wrangler 4.171.1; `npm audit` finds nothing in either list.
- **Checked, sound**: protected files and functions refuse a visitor; page and API headers; no key, token or email address in the
  tracked files; no workflow runs a stranger's code with secrets; the V3 job's identity check; shared chart links carry no account.
- Tests: `tests/password.test.mjs`; the flow was also run on the local Cloudflare runtime with a throwaway store.

## The installed app no longer sticks when the site updates (23 Dec 2026)
The CI check `pages / offline` failed at random at "the new worker takes over the open pages". It was a real fault: the browser hands
over to a new `sw.js` only while the old worker is idle, and every request of an open page woke the old one, also those it never
answers (`/cdata`, `/api`, `/md`, an asset without `?v=`). One that came during the hand-over left the old worker in charge until
it was idle again (minutes). The page load that hung in the audit comes from the debugger the test tool attaches; an ordinary
visitor's next page load gets the new deploy either way. `sw.js` now gives the browser static routes at install (`ROUTES`): pages and `/assets/*?v=` keep
the fetch handler, everything else goes to the network without waking the worker. **A new kind of request the worker should answer
needs a rule there as well as in `route()`.** It helps from the second deploy on: the worker in charge must already have the routes.
Measured on one slow core: before, 3 of 13 updates stuck; after, 12 of 12 full audits (`scripts/audit/pwa.cjs`) passed.

## A new password every Sunday for a listed member (23 Dec 2026, owner: "Every Sunday generate a new password for macro and send to his email")
`api/_weekly-password.js`, called by the Worker's 10-minute timer, acts once a Sunday from 09:00 London. Who and where to is a list in
the private store, `password-rotation.json` = `[{ u, email }]` (**never write the address in this public repository**; no list = off).
It emails the password through the sign-up mail senders, then saves its hash (`users.saveList`). An email that fails changes nothing;
three tries a Sunday, then the owner gets an email (`OWNER_EMAIL`, else `GMAIL_USER`). No password or address is logged.

## Site tidy, batch 1: one menu, the resting pet, the first-run card, a false data alert, old trades folded (23 Dec 2026, owner: "do look around into whole website and look what we can add remove improve or fix", then "Start the first batch")
- **One menu on every page but Charts Pro**, from 1180 px: Home, Charts, Obsidian, Journal, Users | Markets, ChronosTrade, Astraea, Live. The Desk builds its own (`#ms-hz-js`);
  the side pages get the same places from `placesFor` in `assets/mx-nav.js` (it follows `msPerms`: change both together). Live shows from 1280 px on both. The Desk's
  "Profile" link is gone (the photo opens it) and its menu is centred from 1360 px. Under 1600 px a side page's "updated" words leave the header (the page says it under its title).
- **The pet rests at the edge** on a computer: half its size, half out of sight. It comes out under the mouse, by keyboard, while it works, with a message and with its panel open (`companion.css`, end).
- **ChronosTrade's first-run card** stands at the right in step 1 when the left corner would cover Load candles; later steps stay left (Buy and Sell are at the right).
- **Data health**: a drained demo account that holds no copy and no order gets no more rounds, so its file is finished, not stale (`mirrorFinished`). One that still holds a copy is checked as before.
- **Council, Active trades**: the shadow trades of the stopped systems are one folded line; the figures still count them and each runs to its exit with its stop.
- Tests: `tests/site-tidy.test.mjs`, `tests/datahealth-mirror-use.test.mjs`.

## Edge Lab: the first 30 studies of a group, passed first (23 Dec 2026, owner: "do look around into whole website")
- The page drew all 818 studies at once: 97,600 px tall and 65,000 elements, with failed studies on top. Each group now shows 30, with "Show 30 more" and "Show all". It opens at
  8,600 px and 34,000 elements. The table of candidates is drawn when a row is opened (`rec.more`, `fillMore`).
- Default order: passed first, then inconclusive, then failed, the newest first in each. The old order is "Main studies first".
- Search and filters read every study, shown or not. A link to a study (`#<topic>`) shows its row wherever it stands. No figure or verdict changed.
- Tests: `tests/edge-lab-pages.test.mjs`.

## Home and Council download less: files and a script loaded at first use (23 Dec 2026)
- `backtest.json` (113 KB compressed; the Systems tab's edge finder) and `research/shadow-replay.json` (92 KB; the calendar's "+ Shadow") were read on every visit of the Desk. `lateFile` in
  market-structure.html reads each when its part is opened, at most once in 10 minutes, and draws that part again.
- `assets/ms-script.js` (93 KB; the engine of members' own indicators) sits in `<template id="ms-script-src">` and is added by `msDeskLoad` when an own indicator is drawn or edited. Charts Pro
  loads its own copy as before.
- **Kept on every visit**: `ms-draw.js` and `ms-paper.js`. They check the price alerts of drawings and the paper orders while the Desk is open.

## The framed gold chart is a chart only; Try again on two pages (23 Dec 2026)
- `/embed/gold` (the page other websites frame) got every app tag at build: install code, chat panel, companion, header script. A signed-in reader saw the companion inside someone else's site.
  `NO_APP` in `scripts/pwa.mjs` leaves it out: two scripts in place of fourteen.
- Chart of the Day and Markets have a Try again button when the prices cannot be read; Markets no longer prints the server's code.

## Session clocks agree, and the Markets chart shows its dates (23 Dec 2026)
- The sign-in card, Home's clock line, Home's dial and the companion each had fixed UTC hours of their own: at 10:46 UTC Home said New York opens in 1 h 14 min, the Toolbox 2 h 14 min. All now take each
  city's local hours (Tokyo 09-18, London 08-17, New York 08-17; the week ends and starts at 17:00 New York), as the charts, Markets and the Toolbox did: `window.msSess`, copied in `assets/pet-desk.js`.
  Display only: no trading rule reads these clocks.
- Markets' own table styles reached the chart library's table and pushed half the date axis out of the box.
Test: `tests/session-hours.test.mjs`.

## Readable in both themes (23 Dec 2026)
Fourteen pages measured in the dark and light themes for contrast (4.5:1) and text under 11 px. Only two needed work. **Charts Pro**: its third ink was 3.2 to 3.7:1 in the light theme and the watchlist's market codes
used it; the ink is darker, the codes are in full ink, day changes and "Add this market" pass on their tints. **Astraea**: labels of 8 to 10.5 px are 11 px. Test: `tests/readable.test.mjs`.

## Edge lab: every public forward record, with its expected range (23 Dec 2026)
The Forward records card listed seven of the nine public records; the London gold pullback (one of the few passes) and GBP/JPY were missing. Both are in, and each card shows its study's own 5th to 95th percentile of the
total at that many trades (`bands.A` / `range.A`), so a total can be judged. The Obsidian forward record stays off the page (owner decision 67). Test: `tests/edge-lab-forward-card.test.mjs`.

## The last copy stands in for a failed read (23 Dec 2026)
- `window.msData` (every reader of council-data on the Desk) and the Macro desk's `get` answered `null` when a refresh failed, and
  the panes drew that as "nothing": the Macro desk emptied (310 lines to 36), the Council's This week said "No live position
  open", the ICT desk lost its record line. A failed read (network, or a 5xx answer) now hands back the last copy the page read;
  the next reader asks again at once. A 4xx answer still means gone or not allowed, and is forgotten.
- Files of the wrong shape no longer stop a script: ICT trades, the snapshot, the config, the calendar the companion reads.
- How it was checked: each page loaded, its data then cut, the clock moved 15 minutes on, and the visible lines compared before
  and after. Obsidian, the edge desks, Markets, Live, the Edge lab and Charts Pro already held.
Tests: `tests/desk-load.test.mjs`.

## Unchanged files are not downloaded again, for real (23 Dec 2026)
The 18 Nov revalidation (an ETag with each question, a 304 with no body for an unchanged file) never ran on the site:
`msDataMake` took only a path ("/cdata/") for its own address, and `window.MS_CDATA` is the full one (`location.origin + '/cdata/'`).
The test used the path, so it passed. The site's own origin now counts, and the test uses the address the page really sets. The
Macro desk's `get` does the same. Checked against the live server: 304, 0 bytes, for the plain and the compressed (weak) ETag.
Measured with files that do not change, over 20 minutes on screen (compressed): Home 2.16 MB to 0.01, ICT desk 3.46 to 0.01, Macro
desk 0.66 to 0.01. On the site the saving is smaller: a file the council has rewritten is still downloaded in full.
Tests: `tests/desk-load.test.mjs`.

## Sign in from a closed page and come back to it (23 Dec 2026)
The Macro desk, ChronosTrade and the Live page told a visitor "Sign in on the desk first, then come back here" and linked to the
Desk, where a visitor who had once pressed "Continue as guest" saw no sign-in card. They link to `/?signin=macro`, `chronos` or `live` now,
as Charts Pro and Markets already did: the card opens, and the member lands back on the page. The list is fixed in
`market-structure.html` (`toPg`); an address in the link is never followed. ChronosTrade's Help button is removed for a visitor (its
guide sits in the closed part and could not open).
Every control of the main pages was clicked as a member, a new member and a guest, with the files cut as `/cdata` cuts them: no page errors.
Tests: `tests/signin-return.test.mjs`.

## The companion's heads-up keeps off the controls (23 Dec 2026)
Before a dollar release the companion shows a short line above itself for a minute; at 1366 x 800 it lay on Home's "Open the charts".
`seat` in `assets/global-companion.js` tries above the pet, beside it, the bottom edge, then higher up, and takes the first place
that covers no link, button or field; it looks again after a scroll or a resize. Where nothing is free (the full-height lists of Markets and the
Toolbox) it stays above the pet. Tab order was walked on 15 pages: each visible stop is marked.
Tests: `tests/companion-heads-seat.test.mjs`.

## A data read that never answers fails, and the page recovers (23 Dec 2026)
A request that hangs (a laptop waking up, a change of Wi-Fi) froze its panes for good: readers share a request in flight
(`window.msData`, the candle readers), and one that never ended was never asked again. With `/cdata` and `/md` held open for three
minutes and then let go, all pages but the Macro desk still said "Loading" eight minutes later.
`NET` in `scripts/pwa.mjs` (inline, `#mx-net`, first script of every app page, added at build) gives a GET of `/cdata/*`, `/md/bars`,
`/api/me`, `/api/status`, `/api/profile` and `/api/notify` 30 s to start answering and 90 s for the rest, then aborts it; the
reader sees a failed read and its own timer asks again. Saves, live streams and requests that bring a signal are not touched. In the
same check every page with a timer now fills by itself (Markets only its live parts: it reads its files once a visit). The Edge lab says its records could not be loaded and needs a reload.
Tests: `tests/data-timeout.test.mjs`.

## Typed prices: one reader for commas (23 Dec 2026)
The site prints a price as "4,050.50", and typing "4,050" back made it 4.05 in the Markets alerts, the trade journal and the ICT review (they
turned the first comma into a point), while the drawings turned a decimal comma "1,0852" into 10852, and the planner, the paper order and "Log
a call" refused either. `assets/ms-num.js` `msNum(text, near)` now reads both ways of writing everywhere; a lone comma with three digits after
it is thousands unless a price of the same market says otherwise. NaN for anything else: no field guesses. **A new field that takes a price
as text uses `msNum`.** `type="number"` fields are the browser's own. A paper order's stop is still required and checked as before.
Tests: `tests/typed-numbers.test.mjs`.

## Studio: live sessions and recordings (23 Dec 2026, owner: "introduce a Go Live feature", "start work on it without deploying it")
`/studio` (`studio.html`, `assets/studio.js`). **Live since 23 Dec 2026.** Share a screen, go live to invited members, record, keep recordings by category.
- **How it connects**: the picture and the sound go straight between the host's browser and each guest's (WebRTC). The site only introduces them: `api/studio.js`
  signs a two-minute ticket (kind `studio`, `api/_battle.js`), `/api/studio-ws` opens the room `studio:<code>` on the existing `BattleRoom` Durable Object,
  `cloudflare/src/studio-room.mjs` passes the connection messages. No new binding or migration, no video bill (rule 5).
- **Who**: the owner hosts; anyone with the link `/studio?room=<code>` joins, signed in or not (owner, 24 Dec 2026: "Anyone with link can join they don't need to have an account"). Without an account they write a name; the host sees "no account" beside it. Removing them also keeps out others without an account from the same network until the session ends (a keyed mark of the address, never the address). 60 tries in ten minutes a network. Six guests at most: the host's upload carries one copy each
  (up to 8 Mbit/s, 24 in all). Anyone may record their own screen. The older live room of Charts Pro (`/pro?live=1`) is unchanged.
- **The door** (owner, 24 Dec 2026: "Do it", to a waiting room, mute buttons and one link): a guest waits until the host lets them in, one by one or all; the host sees who has no account. The room holds them (`wait` in
  `studio-room.mjs`), so a changed page gets no picture, chat or class name. Whoever was let in comes back by themselves after a reload or a deploy, until the session ends. "No" keeps that person out until then. Twenty wait at most, eight from one network.
  On by default; "I let each person in" in the settings turns it off (`studio-door` in the browser). A host's page from before the door says nothing about it and is treated as off.
- **One link** (`studio/link.json` in the private store, `api/studio.js`): the owner's code is the same on every computer and for every class, and shows before going live. "Make a new link" replaces it, not while live. If the store cannot
  be reached the class opens with a link of its own. As the room is the same each time, `end()` leaves nothing for the next class; a class nobody ended is cleared when the host comes back more than two hours later.
- **Questions from the class** (owner, 24 Dec 2026: "Yes, start on those two as a draft"): a guest asks (three open ones each), others press "Me too", the most wanted stand first, the host presses "Answered". Only the host is told who asked, and says so on the
  page, so nobody is shy. The mini window shows the first one. In the room's memory only; the summary at the end lists open and answered ones. On a phone the list starts closed, so the chat stays in reach.
- **From a phone** (24 Dec 2026, after the owner's test between two iPhones got stuck at "Connecting"): no phone or tablet browser shares its screen, so Studio says that and does not offer it (`NOSHARE`; some have the function and refuse only on use). A browser
  gives its address on the local network only once its microphone is on, so a microphone that comes on, the guest's or the host's, starts a stuck connection again (`retry`). That can help two devices on one Wi-Fi; between two strict networks only a relay does,
  and there is none. A connection that never begins is now told of after 20 seconds too.
- **Another window while recording** (same day): the recorder takes the joined picture (`desk()`), so "Switch" only gives the worker another source. While recording the picture keeps its shape (`lock` in `studio-cam.js`): a window of another shape is
  put in the middle at full sharpness, with dark bars, as some players would stretch it. Chrome and Edge; elsewhere the button still waits for the end of the recording. Closing the shared window itself still ends the recording: switch first.
- **Mute** (one guest, or everyone): the host's browser stops the voice at once, for the class and the recording, and the guest's page turns the microphone off and says so. They can unmute.
- **Look**: an app, not a page (owner, 23 Dec 2026: "Improve the design to look like an app"). The window is filled once and only the parts scroll: the screen, one bar of icon buttons under it, one side panel
  for people and chat, and a switch between Live and Recordings (cards with a picture taken at the start). On a phone the picture is on top and the buttons are at the thumb. Icons are masks (`--i-*` in `studio.html`);
  a button shows a short word and carries its whole name in `aria-label` (`name()`).
  The colours are Astraea's (owner, 23 Dec 2026: "The ui use the hydrogen from aestrea", then "Smoked glass hydrogen like aestrea"): Smoked glass, or Hydrogen glass for a reader who chose that in Astraea's
  Appearance. The page loads `assets/astraea-glass.css` and `astraea-hydrogen.css` themselves, so a change there shows here too; its own parts take their colours from the `--st-*` set of each look. A small script holds
  the page dark or light to match, whatever theme the Profile has, and leaves the saved choice alone. A shared picture keeps its dark ground.
- **Picture**: AV1 first, then VP9. On a full HD chart small text is much sharper just after a change, with half the data and the same work for the host's computer; with six guests
  28 frames a second against 22 (measured with `scripts/audit/studio-picture.cjs`, 4 cores). Recordings stay VP9, which is sharper there.
- **The host's camera** (`camera()` in `assets/studio.js`, `assets/studio-cam.js`): a round picture in a corner of the shared screen, joined to it in a worker, so guests and the recording have it with no second video to
  send. Off by default; the corner and the size are kept in the browser (`studio-cam`). Measured with a moving face: the chart's text as sharp as without, 30 frames a second, about 0.4 Mbit/s more for each guest.
  A recorder ends when its picture is swapped, so every recording is made through the joined picture (`desk()`), and the camera can go on and off in the middle of it. Chrome and Edge only; elsewhere the button is not shown. The
  camera is allowed on this page alone (`vercel.json`). Not tried with a real camera yet.
- **Pointing and drawing** (owner, 23 Dec 2026: "Do number 2"): Draw on the picture gives a pointer, a pen, an arrow, a zone, three colours, drawings that fade by themselves after 4 s (off at first), undo, clear and full screen. The host works on the picture in this page, not in
  the chart's own window; the marks are joined to the picture in the same worker as the camera, so guests and the recording have them with nothing more to send. Places are kept as parts of the picture, so the window's
  size does not matter. A new screen clears them. Guests cannot draw. With the whole screen shared this page would be in its own picture: the page says so and offers no full screen. Chrome and Edge only, as the camera.
- **Weak lines**: voices go out twice (audio/red), so lost data is seldom heard. Tried and left out, as repeated runs showed no gain: layered video (L1T2, L1T3) and a longer wait before playing (200 ms).
- **Files**: the browser's WebM has no length or index. `assets/studio-file.js` builds one while recording (0.25 ms for each 2 s) and puts it in front when the recording is opened or downloaded; an hour (1.6 GB) opens in
  6 ms instead of 2 s. MP4 recordings are left as they are.
  Trimming (`cut()`) takes whole stretches between pictures that stand on their own, so the start can fall up to about 3 s early. The recorder is asked for such a picture every 3 s: left alone, a screen that hardly changes had one in 20 s. `trim` on the recording holds the choice; the full recording stays, and Undo brings it back.
- **Sound**: the host's browser mixes, so guests hear each other and nobody hears themselves. Background noise is
  taken out on the speaker's own computer (`assets/studio-voice.js`, RNNoise 0.2 in `assets/vendor/rnnoise`, open source and free; Krisp is paid): 30 ms of delay, loaded
  when a microphone is turned on (2 MB, once), off with a tick in the settings. If it cannot start, the browser's own noise removal is all there is. It needs
  `'wasm-unsafe-eval'`, given to this page alone (`data-wasm` in `studio.html`, `cloudflare/build-page-scripts.mjs`).
- **Many guests** (`pace()`): the browser encodes the picture anew for each guest. Six guests on a 2560 × 1440 chart filled a four-core computer: 13 to 19 uneven pictures a second. Every 3 s the time spent encoding is read; too much twice running and the pace goes 30, 20, 15, 10, each picture as sharp, and back up when the next step fits.
  Unevenness went from about 150 ms to 27 on that computer (which also ran the six guests); one guest stays at 30. "Video and movement" is left to the browser, which makes the picture smaller instead.
- **Sound quality** (measured 23 Dec with a voice-like signal): 64 kbit/s for a voice, where the browser would choose 32, is about 5 dB cleaner from 1 to 8 kHz, for 0.06 Mbit/s more a guest (it goes out twice). A line that is found weak gets 32 again. Every mix goes through a limiter (`bus()`):
  a voice over a loud video crackled (11% distortion, now 0.5%), one voice alone is untouched. Recordings were measured too, up to 4K: 48 dB or better 0.5 s after a change, so their rate was left alone. Stereo was left out: a class is voices.
- **Is anyone heard?** (`hear()` in `assets/studio.js`) The microphone's sign fills with the speaker's voice, and a guest who speaks has a ring in the host's list. A microphone that is on and gives nothing at all for
  6 s (its own mute button, a dead input) is told of; the limit lies under the noise of a quiet room. The microphone can be chosen, also while live or recording; the choice is kept in the browser (`studio-mic`), and one
  that is no longer plugged in gives way to the usual one. Not tried with real microphones yet.
- **In the menu** (owner, 23 Dec 2026: "on the tab with the others"): Studio stands after Astraea on every page with the shared menu and among Home's places, for every signed-in member (`data-mx-members`; on the Desk `data-studio`, `assets/tester-link.js`). A guest does not see it.
- **Recordings** are made and kept by the host's browser (IndexedDB `aureum-studio`, a part every two seconds, so a closed tab loses seconds). They are never uploaded.
  Guests see "This session is being recorded", late ones too. The shared screen can be swapped while recording in Chrome and Edge.
- **Limits**: no TURN relay, so some office and mobile networks cannot connect (the guest is told); a phone can watch but not share. The microphone and screen
  permissions are given to this page alone (`vercel.json`).
- **In the room**: chat (the last 40 messages are kept in the room's memory for late guests and dropped when the session ends), a raised hand, and Remove: a member
  the host removes cannot come back with the link until the session ends.
- **Using it**: going live puts the link to join first in the side, with small copy and share buttons beside it (owner, 23 Dec 2026); share shows where the browser has it. While live the settings fold away, so the guests and the chat stay near the top. A message nobody can see (chat off the screen, or full screen) shows as
  "1 new message" by the controls and as a count in the tab's name. Full screen keeps the buttons (they fade while nothing moves). Remove, and End session with guests
  in it, ask first. A guest's row is changed in place, never drawn again, and a button that goes away hands the keyboard on (`hand()` in `assets/studio.js`).
- **A question to the class** ("What would you do here?" Buy, Sell, Wait): a guest answers once and may change it; the host sees the counts, the guests only the result
  when it is closed, and who chose what is never sent. In the room's memory only (idea: BigBlueButton).
- **Call the trade**: one button asks "What would you do here?" with Buy, Sell and Wait. The host closes it, lets the chart play out, then says which answer was right (`right` in the room). Each guest is told only
  their own score of the session, the host only how many were right; nothing is stored. A question sent while recording marks its moment. The small window has the same steps.
- **How it goes** (owner, 23 Dec 2026): a guest taps "Got it" or "I'm lost"; the host alone sees it, by name, in the list and the small window. "Lost" stays until the guest takes it back or the host clears it, "Got it" fades
  after 30 s. While recording, "A student was lost" marks the moment, once a minute at most, without a name.
- **A weak line**: every 3 s the host's browser looks at what each guest's browser reports (over 8% lost, over 0.6 s there and back, or under 150 kbit/s of room). Three times running and the host is told whose; when it is
  everyone's, that it may be their own.
- **Closer up**: a guest zooms into the picture (two fingers, a double tap, the wheel or the buttons, up to 6 times) and drags it. On a phone a whole shared screen is a few centimetres wide. Only their own view changes; Save chart still keeps the whole picture.
- **Save chart**: a guest keeps the picture as it is, drawings and all, as a PNG on their own device (`keep` in `join()`).
- **The class in short** (`report()`): when the host ends a session someone came to, a summary shows who came and for how long, the questions with their counts, the chat messages with a question mark and how often someone was lost.
  Kept in this tab's session storage so a reload does not lose it, and dropped when the session ends; Copy is the way to keep it.
- **Practice**: a trade called while recording is kept on the recording (`calls`: when, the answers, what was right and when that was said). Played with "Practice" on, it stops there, the watcher answers, and hears what was
  right only when the recording reaches that moment. "Call the trade" also works alone, while recording without guests. The last score stays on the recording, on this device. "Add a trade here" puts one on any recording already made, and "Set answer" gives one that was called but never answered its right answer.
- **The practice score**: over all recordings, above the list. Only the first try at each trade counts (`first` on the call), and only Buy, Sell and Wait. No trend or habit is claimed from a few: 20 tries for the trend, 5 wrong ones for the habit. A deleted recording takes its trades with it.
- **Practice for a student**: a downloaded recording with trades carries them inside the video (`tag` and `untag` in `studio-file.js`: a box at the end that players skip), so it plays anywhere. "Add a video" under Recordings takes such a file, or any MP4 or WebM, and keeps it on that device. The trades and named moments go along;
  the notes, the chat and anyone's tries never do. What is read from a file is checked (`unpack`), as it may come from anyone. An added video cannot be trimmed. A chat app that shrinks the video drops the box, so the page says to send it as a document.
- **Trades so far**: a guest who comes late gets the trades already called (`past` in the room), and it stays on the page at the end with their own score. Nobody gets another's answers.
- **On a recording**: a name, a category, notes, named moments and the session's chat, each line with its time (guests are told); the search reads all of them. A
  recording can be paused (chat in the pause is not kept) and played faster (ideas: Loom, BigBlueButton).
- **The small window** (Chrome and Edge, `popOut()` in `assets/studio.js`): the host watches a chart, not this page, so the state, raised hands, the chat and the main buttons
  can stay above other windows. Guests see it too when the host shares the whole screen, not when they share a window or a tab; the page says so when it opens.
- **What the room stores**: only the people the host let in and the accounts the host removed, until the session ends or a day at most.
- **Checked**: `scripts/audit/studio.cjs` (a host and two guests in real browsers, 167 checks, by hand like the Charts Pro audits) and `tests/studio.test.mjs`; the first
  version also ran through the Worker on this computer. Not checked: two real networks, Safari, Firefox, an hour-long class.

## Studio: nothing typed is lost, and an invitation survives signing in (23 Dec 2026)
Owner: "I've added Studio, include it aswell on your tasks".
- **A chat message** sent while the connection was down left the box and went nowhere. It now stays, with a line that says so. The same for an answer to the host's question and for closing a question. (The mini window already did this.)
- **An invited member who is signed out** got the Desk in a second tab; after an earlier "Continue as guest" that tab showed no sign-in card. "Sign in" now goes to `/?signin=studio&room=<code>`: the card always opens and the member lands back in the same session. Only a six-character code is carried, never an address.
- Tests: `tests/signin-return.test.mjs`; `scripts/audit/studio.cjs` (three new checks, 70 in all).

## Studio: questions about prices arrive as typed (23 Dec 2026)
- The room dropped `<` and `>` from the session's title, a question and its answers ("Close > 4,000?" lost its sign). They pass as typed (`plain` in `cloudflare/src/studio-room.mjs`); every place that shows them writes text, never markup. Names still lose them.
- The answers were split at every comma, so "Above 4,000, Below 4,000" became four. A comma inside a number no longer splits (`answers` in `assets/studio.js`, without a lookbehind: older iPhones cannot read one).
- The host's count said "3 of 2 answered" once a guest who had voted left; it is now "3 answers so far".
- Ending a session while the site cannot be reached says that the guests were not told and see a lost connection.
- Tests: `tests/studio.test.mjs`, `scripts/audit/studio.cjs`.

## Studio: today's drawing and call-the-trade, joined with the earlier fixes (23 Dec 2026)
- The open batches changed the same lines of Studio as the drawing tools and "call the trade" that went live on 23 Dec. Both are kept: prices such as "Above 4,000" stay one answer, the count reads "3 answers so far" (someone who answered and left made it "3 of 2"), signing in comes straight back to the session, and a vote or a question that did not reach the site says so.
- "Close the question" in the mini window said nothing when the connection had just dropped, so the host could take it for closed. Both windows use `closeIt` now. Tests: `tests/studio.test.mjs`.

## A decimal comma is a decimal everywhere a size is worked out (23 Dec 2026)
- The Toolbox, the Long / Short position tool's account and risk fields, and the companion's sizing dropped every comma, so a risk typed as "0,5" % was worked out as 5 %: a position ten times too big. They read numbers with `assets/ms-num.js` now, as the other pages do ("10,000" stays ten thousand). In the Toolbox only a price, or a field of small decimals, settles a lone "1,085" (`nearOf`); "1,000" leverage is a thousand.
- The gold chart for other websites (`assets/embed.js`) read three candles after a sleep of hours, which left a hole and a wrong "in a day"; it reads the chart again. Tests: `tests/toolbox.test.mjs`, `tests/pet-desk.test.mjs`, `tests/pet-tasks.test.mjs`.

## The companion's days are trading days (23 Dec 2026)
- `assets/pet-desk.js` counted the UTC Sunday candle (two hours of trade) as a day: on a Monday its "previous day" high and low, the change on the day and the movers came from it, and the 14-day range was too small. `realDays` leaves it out, as Charts and Markets do. When the market is shut the answer names the day it closed on (`oldDay`) and no longer says "today".
- A size that is exactly a hundredth of a lot was rounded down one more (15 dollars, 75 pips on EUR/USD: 0.01 in place of 0.02). Test: `tests/pet-desk.test.mjs`.

## Figures that round to nothing, and a sweep of every page (23 Dec 2026)
- Every page but Studio opened at 1366 px on the real council files, its visible text searched for NaN, undefined, raw timestamps, "−0" and long decimals, and its width checked: no page error, no broken value, no sideways scroll. Mended: "−0.00R" (the R writers of the Mosha scripts, the Desk and the Edge lab give a sign only when the rounded figure is not zero), a raw build time in the Edge lab, and the live settings form, which showed 14.000000000000002 for a 14 % daily stop (what is saved is unchanged). Tests: `tests/plain-figures.test.mjs`.

## Morning emails that failed are tried again (23 Dec 2026)
- Review of the sign-up, password, notice and morning-report endpoints. One gap: `api/daily.js` marks the day as mailed before it sends (so a crash never sends twice) and left the mark when every email failed, so a mail outage at 06:30 lost the day. When not one got out, the next 10-minute run tries again, three times in all; one success ends the day. The rest read clean (a removed member cannot come back through a password reset; an unreadable member list sends nothing).
- The Live page's "All accounts" view and order status, seen with made-up answers: "−0.00" gone from the day's percentage and V3's closed results (`twoSigned`).

## Pages that stay still while they load, and a lighter ICT desk (23 Dec 2026)
- Measured at 1366 px on the real council files. The ICT desk drew all 283 signals at once: with that many cells every size question elsewhere on the page cost about 0.2 s, and the page did not answer for 3.6 s while loading. It draws the newest 40 and a "Show all" button (1.2 to 1.5 s; ready at 2.1 s, was 3.7 s). Filters, totals, the calendar and "What works" read every signal as before.
- Layout shift (Google's limit for good is 0.1): Macro desk 0.42 → 0.10, Markets 0.25 → 0.13. Kept from the first paint: the "Markets / Macro desk" bar's 60 px, only in a browser that had the bar last time (`mxCtx`; given back after 4 s when the bar does not come), and the Macro desk's market pulse and section bar.
- Looked at and left: Home (0.30) and the Mosha, Engulfing and MSNR desks (0.3 to 0.5) still move while their cards fill; what they show depends on the account. No unreadable text in dark, midnight or light on any page; the filters of the ICT desk and the Edge lab and the sorting of the Markets monitor checked by their results.

## The desks stay still while they load (23 Dec 2026)
- The ICT, Mosha, Engulfing and MSNR desks moved down twice while loading: the "Obsidian / Desks" bar was added above them (60 px), then the live chart's card (633 px) came with the desk scripts. Both keep their room from the first paint: the bar only in a browser that had it last time (`mxCtxDesk`; given back after 6 s on a desk without it), the chart card for the owner from 1100 px, with "Loading the live chart…" in it and gone if the scripts fail (`data-dlfail`).
- Layout shift at 1366 px, Google's limit for good is 0.1: Mosha 0.54 → 0.01, Engulfing 0.39 → 0.02, MSNR 0.33 → 0.02, ICT 0.17 → 0.03 (its two top cards also keep 264 px).
- Home (0.3) is left: its open trades and week card arrive one after the other above what is already drawn, so no fixed room fits it.

## Liquid: a black, white and grey theme, light and dark (23 Dec 2026)
Owner, with a video of a trading journal: "Learn and understand this theme design color, replicate and call this theme liquid. This will be one of the
themes for aureum". Profile → Appearance → Theme now offers Aureum, Deep water and Liquid (`mxLook` = `liquid`, `data-look="liquid"`).
- **Files**: `assets/mx-liquid.css` (every rule under `html[data-look="liquid"]`; colours are the tokens in its first two blocks), `assets/mx-look.js`
  (the switch, the typeface, the phone's bar colour), one link added by `scripts/pwa.mjs`. The companion answers "liquid" and "liquid off".
- **It has two sides**: picking it opens the light one (the video's); the member's own Light / Dark switch then turns it to pure black. Deep water stays dark only.
- **Profit and loss carry no green or red**: a gain is the strong ink and a loss the grey one, always with its sign; rising candles are black (white on
  dark), falling ones grey. Amber stays for warnings, blue for the first average on the charts. Every text colour is at least 4.5 : 1 on a card (`tests/liquid.test.mjs`).
- **Typeface**: DM Sans (OFL, self-hosted, loaded only with the theme). The video names Satoshi, whose licence does not allow it in a public repository.
- The Toolbox and the Studio keep the look they were made in.
- **Ink, smoke and smoked glass** (24 Dec 2026, owner: "I want the same effect he got like glass Smokey liquid"): `assets/mx-liquid-fx.js`, loaded by
  `mx-look.js` only with Liquid. One layer behind the page: a drop of ink follows the pointer and breaks into smoke (a small fluid simulation on the
  graphics card, stops 4 seconds after the last move), two drifting smoke textures, and the word "Aureum." while a view of the Desk or a trade's page wipes
  in. Cards let it through, blurred; a card that holds a chart is never blurred (it would move the chart's overlays). Pop-ups come up out of a blur.
  A machine that cannot keep up draws it smaller, then not at all; "reduce motion", "reduce transparency" and the Profile's switch
  (`mxInk` = `off`) are respected.
- **Cards that are dark on purpose** (24 Dec 2026, owner's screenshot): the glass rule had turned the Live page's balance block light under its white figures.
  `.live-hero` is left out of the glass list; a new card with a solid colour of its own must be too. Every page was compared with the glass on and off: no other.
  The same day the Live page uses a wide screen whole: from 1400 px the totals, the accounts and V3 stand side by side and the open trades run across.
- **Astraea, the Studio and the Toolbox** (24 Dec 2026, owner: "keep improving the liquid theme on all pages") were navy while the rest of the site was Liquid. While Liquid is on
  they follow it, light and dark: Astraea and the Studio on their two glass looks (`hydrogen` = light, `glass` = dark), the Toolbox on its own tokens. Every fixed colour in those
  sheets carries a name with the old colour as its default (`var(--n-161e29,#161e29)`, `--st-*`, `--tb-*`); Liquid sets the names, so the other themes are unchanged. A new
  fixed colour there needs a name too. Astraea's four older looks stay a choice under Appearance.
- The trading desks (Obsidian, Mosha, Engulfing, MSNR, ICT) and the week card had a green and a red of their own on the light side; they are ink and grey now. In the desks' calendars a losing
  day is hatched and a winning one filled. Left in colour on purpose:
  warnings (amber), the chart's zones, the market badges and flags, the companion.

## The companion talks like a person, and understands everyday questions (23 Dec 2026, owner: "Improve the PET", then "Should be able to have human conversation with him")
A hundred everyday sentences were tried: about 6 in 10 found no answer of its own ("why is gold falling", "thanks", "last 5 trades").
- **Conversation** (`api/_hyperion.js` `talkSystem`, `talkPrompt`, `decodeTalk`; the page sends `talk: true`). Free text that is no command and no desk
  question goes to the same no-charge chat route as before with a person's tone. `WORK` keeps sentences about tests, scripts, indicators and commands
  with the planner that can act. **Memory**: the last 10 turns of this talk (what was typed in conversation and what it answered), the owner's account
  only, kept in the tab for an hour (`aureum.pet.talk.v1:`), cleared with the chat. Never sent: saved chats, desk answers, results, trades, files. The
  other accounts send the current message only, after their consent box, as its label says. The backup route may keep what it receives, so it gets
  the current message alone. `now` = one line of public facts (time, gold, sessions, next release: `mood()` in `assets/pet-desk.js`).
  It never gives a buy or sell call and says it is software. When the chat cannot be reached, small talk and a bad day have ready answers
  (`CHAT`, `FEEL`), and anything else gets a line and three things it can answer.
- **Desk questions** (`assets/pet-desk.js`, no model, no cost): why a market moves (the move first, headlines and releases as what came with it, a wrong
  premise put right), headlines, "should I buy" (facts, never a call), safe to trade, tomorrow's news, last / best / worst trades, averages, distance to
  a price, the day's range, two markets compared, currency strength, central bank rates, US figures, 26 trading words, a size given in pieces, slips
  of the finger (`mend`, only when the sentence was not understood).
- **Tasks** (`assets/pet-tasks.js`): Explore's tools (trap spotter, chart twin, two futures, big days, clip, honest odds), structure, zoom, picture,
  "tell me when London opens", "hide". "Undo that" switches the Explore tools back too.
- **Tap next**: three whole commands under the newest reply (`next()`); `tests/pet-tasks.test.mjs` proves that each one is understood.
- Not changed: Astraea's own panel (`/tester`) keeps its planner. No order code anywhere.
- **The window** (24 Dec 2026, owner: "and the design aswell"; the "third design" block at the end of `assets/companion.css`). Every colour comes from the
  page's tokens (`--w-*` from `--au-*`), so it is light on a light page and follows the tint, Liquid and Deep water; on Charts Pro it is that page's neutral
  surface. One header: his face, his name, the page and market he looks at, "Tools & settings" (three dots) and Minimise. Before the first word a greeting in
  the reader's own hour and the quick commands; afterwards they wait behind the + (`.ac-more`, `data-commands`). His replies are plain text, the reader's are
  bubbles; the send, stop and + buttons stand inside one round field; "Ready" is not shown (`data-quiet`). A new part of the window takes `--w-*`, never a
  colour of its own. Astraea's panel (`#hyperionPanel`) keeps its own look.
  Then ("Continue and better design", "use liquid glass smoke theme from the accounts theme") the window became **smoked glass** (the last block of the
  stylesheet): the Liquid theme's black, white and grey (`assets/mx-liquid.css`) on every page and in every look, a blurred pane, two smoke textures that drift
  inside it (`.ac-sky`) and a drop of ink that trails the pointer (`.ac-ink`). A gain is the strong ink and a loss the grey one, always with its sign. The first
  commands are tiles with a drawing (`ICONS`), under the greeting stand two live facts from `mood()` (`lookAround`, `.ac-glance`; nothing shows when they cannot be
  read), his face stands beside each reply, and a price sentence is drawn as a card (`priceCard`); the sentence stays for a screen reader and "Copy latest reply".
- **His skin is moving ink and smoke with sharp eyes** (24 Dec 2026, owner): `INK` in `assets/glass-molecule.js`, a flat shader drawn on the page and in the greeting,
  on Astraea too (the pets are shared). Smoke is dark on a light page and pale on a dark one, with a trace of the pet's own colour; the eyes blink, follow the pointer,
  close to slits asleep, turn green on a result and red on a fault. The "Skin" button goes on to the bubbles and the original (`aureum.pet.skin.v2`, so everyone starts
  on ink once). It is light enough to run without a graphics card; still with reduced motion or "Quiet FX".

## Batch 95: links in phone alerts, and a trade on its own market's candles (24 Dec 2026)
What was wrong, each checked against the code and, where noted, against the live data of 24 Dec 2026:
- **Phone alerts opened a dead page.** `council/alerts.mjs` `DASH` (the link of every trade alert, and the "Dashboard" button) still named the
  GitHub Pages copy, removed on 17 Nov 2026. It is now `https://aureumdesk.co.uk/#council`. The edge-decay alert no longer sends the reader to
  the Council's Research tab (gone since 3 Dec); it says the daily digest keeps naming the system.
- **Live, "See the chart"**: a US2000 trade opened on the Dow's candles, and DE40, UK100, JP225 and oil trades on none. The broker's market
  names now come from one table, the same in `live.html` (`siteKey`), the Journal (`assets/ms-tj.js` `mktOf`) and Charts Pro
  (`assets/cp-plus.js` `marketOf`, whose "Your trades" missed the same markets and names such as USDJPYm). A test compares the three. A market
  the site has no candles for says so. Gold in euros and in pounds is known to all three.
- **Live, the order list**: a closed trade whose result had not been read said "Closed" and "Not closed yet" on one line. It shows the result
  kept on the bot's own record, else "Result not read yet". An order just sent reads "Sending", not a code.
- **Trade review**: "Connect GitHub (Loss review card)" named a card removed on 3 Dec; it names the ICT desk's Saving card, which holds the
  same connection. An unused GitHub reader (`ghFile`) with the same dead instruction is gone.

Not tried: a real phone message, or a real cTrader account with such a trade.

## Batch 96: which market a headline is about, and the stopped-council alert (24 Dec 2026)
- `api/_desk-knowledge.js` matched the START of a word: a headline on France or San Francisco counted as the Swiss franc, and Goldman Sachs
  as gold. Names now match as whole words (plural allowed), with the country words that were missing (German, British, UK, Japanese,
  Australian, U.S. inflation / jobs / stocks). Gold ETF flows no longer count as bitcoin.
- A pair written as one word (EURUSD, gbpjpy, xauusd) names both currencies in "Ask the desk"; before, it named none and the answer fell
  back on the page's own market.
- `council/health.mjs`: the "council stopped" phone alert said a Vercel runner takes over on its own. That runner was removed on
  17 Nov 2026. The alert now says that only GitHub's timer restarts it, which can take hours.
- Checked, no fault: password-guess counting uses the address Cloudflare reports (`cloudflare/src/adapter.mjs` overwrites the client's own header).

## Phone notifications with the site closed (24 Dec 2026, number 3 of the owner's best ten)
Web Push again (the first one went on 17 Nov 2026 in "Simplified"), smaller and without a package or a key to set up.
- **Server**: `api/push.js` (on, off, test, the page's price alerts) and `api/_webpush.js` (RFC 8291 encryption, RFC 8292 signature, checked against the RFC's own example).
  The site's key pair is made once and kept in D1 sealed with the site's secret. Only the browsers' own push services are ever called (`HOSTS`). Tables `push_subs`, `push_alerts`,
  `push_sent` (each thing once), `push_state`.
- **Timer**: a second cron, every minute, for this alone (`EVERY_MINUTE` in the Worker). Price alerts are checked on every one-minute candle since the last look, so a touch between two
  looks counts and a failed read loses nothing. The desk's notices go out as they stand in the bell (V3's trades: owner only), a big US release about ten minutes before, and a stopped or
  restored cTrader connection is told to the owner once (bell and email too, through `notify.tellOwner`).
- **Page**: `assets/push.js`: the Profile's card (this device, kinds, quiet 22:00 to 07:00 in the device's own time, price alerts excepted, a test). Markets alerts and level lines and rays with an
  alert on Charts Pro are handed over (market, price and side only); a sloped line still needs the open page. An iPhone needs the site on its Home Screen first; the card says so.
  Signing out takes the device off. A message holds no balance and no account number.
- `sw.js` shows the message; a tap opens a page of this site in a window of its own. Tests: `tests/push.test.mjs`. Not tested: a real phone (needs the deployed site).

## A lighter Home: the Desk's long styles and scripts in files of their own (24 Dec 2026, number 9 of the owner's best ten)
The Desk's page was 2.1 MB (563 KB compressed) and all of it came again after every change. `scripts/split-desk.mjs`, a build step right after `hoist-styles`, moves style runs and body scripts of
9 KB or more to `out/assets/desk/` (versioned, kept by the browser until they change). The page is now 335 KB (100 KB compressed); a first visit loads about the same total, side by side.
- Edit `market-structure.html` as before, never the files in `out/assets/desk/`. Neighbouring `<style>` blocks become one stylesheet at the first one's place; a script stays a blocking script at its place.
- `ms-mosha-css` keeps a link of its own with its id, because `desk-trades.js` copies its rules. A script that reads another style block by id must be added to `OWN` in the step.
- Checked: every rule and line in order (`tests/split-desk.test.mjs`), and six views on a laptop and a phone with every element at the same place, size and colour as before.

## Pages that hold their places, names in the phone header (24 Dec 2026)
Owner: "Do all apart 5 6" (the ten best of a list of 100 improvements). This is 1 to 3; the lighter Desk (4) and the phone notifications (7) came with the pull request before it.
- **Phone header**: the Desk showed six dots without words up to 760 px. A "Sections" button (`#ms-hdr-menu`) opens the same links by name, as on the other pages.
- **The pet on a phone** rests at the screen's edge (20 px of it look out) and comes out while it works, speaks or is open. A tap on the edge opens it.
- **Places held while a page loads** (`assets/mx-steady.js`; Desk, Macro desk, Markets, Astraea): what a view shows depends on the account, so no fixed size fitted. The device keeps the height
  of each block of a view (never what it says; `mxSteady`, 28 views at most) and gives it that room at the next visit; a block that is not there yet gets an empty place, removed in the frame the
  block arrives. It starts while the page is still being read (the first paint comes before DOMContentLoaded) and lets go after 6.5 s. A block put in place by CSS `order` keeps it.
  Layout shift on a SECOND visit, local copy: Mosha phone 1.04 to 0.10, Engulfing 1.2 to 0.11, MSNR 0.94 to 0.09, Bot 0.49 to 0.10, Home phone 0.25 to 0.06, Home wide 0.19 to 0.01, Macro desk 0.59 to 0.12,
  Astraea 0.43 to 0.00, Markets 0.22 to 0.03, Obsidian phone about 0.3 (its chart's bar). The first visit on a device moves as before.
- Obsidian's tabs are one sliding row on a phone. Tests: `tests/steady.test.mjs`.

## The owner's email (24 Dec 2026)

Owner: "build the send email page". Mail to the owner's address on the site's domain comes in through Cloudflare Email Routing, which forwards it to the owner's inbox; that is set up on the Cloudflare account, not in this repository. `/email` (`email.html`,
`assets/email.js`, `api/email.js`) writes from the same address through the Worker's `EMAIL` binding. The owner's account, and Fred's since the same day (owner: "yes"), each from its own address and no other (`FROM` in `api/email.js`), read afresh for every request; same origin; ten people an email and 30 emails an hour for each account at most. One route and one try: the Gmail route of
`api/signup.js` would show another address, and a second try could send twice. Nothing is stored: "Send me a copy" sends one to the address itself, which the routing brings to the inbox. No files can be attached, and a reply is a new email with its subject typed in.
The apex records (MX, one DKIM) belong to the routing: do not remove them.

## The AI answers again: a free lane with four services (24 Dec 2026)
Owner: "fix and improve the AI inside our app, add more free ai api".
- **What was wrong**: the desk assistant, the structure assistant, the morning summary and the trade review were all off, because they accepted only a paid route approved by exact name and price, and none was set. The companion and
  Astraea had one free route and nothing behind it. The desk assistant also threw away good answers for one wrong source label.
- **Now** (`api/_free-ai.js`): Cloudflare's own free daily allowance (no key), then Groq, Ollama Cloud and OpenRouter when they are set up; the next answers when one is full or down. Terms, caps and what was left out: `docs/hosted-ai-policy.md` "The free lane".
- **The owner's view**: Profile, "AI services" (`assets/ms-ai.js`, `api/ai-status.js`): what is ready, what is left today, a Test button.
- Every feature was run on 24 Dec 2026 through the lane with the real models: companion talk (English, Portuguese, with memory), a workspace command, two Pine drafts, a Python draft, a rule draft, the trade review: all answered and passed their checks; desk assistant 4 of 4.
  The morning summary passed its checks but named a yield wrongly, so it stays off (`DAILY_AI=free` turns it on). The edge analyst stays off (decision 47).
- Who may ask is unchanged: the desk assistant is the owner's; the companion and Astraea are the owner's, Fred's and Macro's. Tests: `tests/free-ai.test.mjs`.
- **The companion answers market questions from the desk's facts** (same day, owner: "keep improving the AI"). "Ask the desk" had been out of reach on every page, because its button steps aside where the companion is, and its facts held no
  price, rate or date. Now a question about a market, a central bank or a release (`fromFacts` in `api/_hyperion.js`) gets the latest price on file with its time, policy rates, US and country figures with their month, headlines, and the dated releases of 45 days
  (`liveText` in `api/_desk-chat.js`), and every figure in the answer must be in them. A sentence or point with a wrong figure is taken out; an instruction to trade refuses the whole answer. When nothing holds up, the facts themselves are shown, never a loose reply.
  Someone talking about their own day keeps the plain talk. Fred's and Macro's questions go without earlier talk and without the veteran's claims.
- Astraea's planner acts at once and keeps every setting that was not named, where it used to ask for seven things first.
- Tried on 24 Dec 2026 with the real models: 14 of 14 questions answered, 2 to 14 seconds. What the checks do not catch: a wrong word about a right figure (one answer called unemployment unchanged when it had eased by 0.1).

## The Christmas email (24 Dec 2026)
Owner: "Send a email to all aureum users wishing a good Christmas / Show me before send", then "Yes, send". The one-time announcement `announce-christmas-2026` in `api/_announce.js` (a greeting card, no picture but the logo): the Worker's
timer sends it once to the owner and every active member with an address on file, each on their own, and puts the same words on the bell. Never after 26 Dec 00:00 UTC. The next greeting is another entry with `card: true`.

## The pages rest: what made them slow and lagging (25 Dec 2026)
Owner: "for some reason the pages look slow and lagging". The server answers in 0.1-0.5 s; the time went in the browser. Measured on the signed-in Desk with the council's real files, processor slowed four times, against the live version:
- **Unseen animations**: the companion's ink body covers its older drawing (opacity 0), but the drawing's 88 animations kept running on every page. Under the ink and glass skins they are paused now (`assets/companion.css`).
- **Rules that looked the page up**: `body:has(#v-home)`, `body:not(:has(#v-home))`, `body:has(.top-actions)`, `body:has(#md-gate)` and `.hs-home:has(...) > *` made the browser search, and often restyle, the whole page at each clock tick or price. The
  Desk's body carries `data-desk` and the Macro desk's `data-macro`; the rules read that, with `:not(#_)` in place to keep their weight. **Never look a fixed page up through `:has()`, and never end a `:has()` rule in `> *`.**
- **Measuring inside the frame**: the scroll-box fades are measured 120 ms after the frame, once for many changes, and the Desk's hidden chart panes are not measured at all (`msPaneOff`).
- Home: load work 3.4 s to 1.0 s, idle work 860 to 270 ms a second. Obsidian X: 4.6 s to 1.7 s, 970 to 290. The look was compared on 7 pages, 4 widths, light and dark: no element differs. Tests: `tests/page-lag.test.mjs`.

## The companion: voice, chart pictures, search, the journal coach, members (25 Dec 2026)
Owner: "do all but dont merge or deploy", to a list of eight improvements. All free, all counted; `docs/hosted-ai-policy.md` "The free lane" says what goes where.
- **One endpoint**, `api/ai-tools.js`: `hear` (speech to words, put in the box, never sent by itself), `see` (a chart picture described: advice is refused, and on X Charts every price must lie inside the chart's own range), `find` (studies, macro documents and
  pages by meaning; the list is `out/research/edge/search.json`, made by `scripts/search-list.mjs` at build), `why` (what was published around a candle), `habit` (the journal coach). The page part is `assets/companion-more.js`, on every page. The reader's own journal is searched on the device only.
- **"Why did it move?"**: X Charts, Tools, then a tap on a candle; or asked of the companion ("why did gold move today"). The dated releases and three days of headlines. The sentence must say "may", must fit the direction of the move (`push` in `readWhy`; a trial had explained a fall in gold with a
  reason for a rise) and may not guess a release's result.
- **The journal coach** (Journal, "What costs you money"): the page works out the figures, the AI words them. A group's share is its losing trades against all losing trades.
- **The nightly test** (`api/_ai-quality.js`, chained on the Worker's 10-minute timer): eight fixed questions after 02:00 UTC with checks in code; the owner is told when fewer than six are right or two more fail than the night before. The score is on the Profile's "AI services" card.
- **The morning summary is back**: `misnamed` in `api/_daily.js` refuses a figure given to the wrong thing, and a pair read backwards (USD/JPY up is a weaker yen).
- **Members**: "AI companion" on the Users page (`perms.ai`, off by default), 20 uses a day, page actions and questions only, no saved chats.
- The microphone is allowed by the site's own pages (`vercel.json`; the browser still asks each time), never by the framed gold chart.
- A tap on a candle is read from the finger's lift, not the click, which the chart swallows on a phone ("Has this happened before?" had that fault too).
- Tried on 25 Dec 2026 with the real models: speech in Portuguese, pictures in 4 to 5 s, search, three journal reads, six moves, three morning summaries, the nightly test 8 of 8. Not tried: this computer's own AI, which needs a real Chrome. What the checks do not catch: a wrong word about a right figure.
  Tests: `tests/ai-tools.test.mjs`.
- **What the companion may do is asked at its first opening** (`open()` in `assets/companion-more.js`), once a page, not on every page load; a failed read is tried again at the next opening.

## Live talk with the pet (25 Dec 2026, owner: "focus on the pet, i want to have live conversation with him")
One tap on Talk (the greeting, or the round button in the field) opens the microphone and it stays open like a call: `assets/companion-live.js`, `assets/companion-ear.js` (the microphone at 16 kHz).
- **Ears**: `hearer` finds where a sentence starts and ends on the device (it learns the room's noise). Only finished sentences go out, as WAV, to `/api/ai-tools` `hear` with `live: true`. A sentence costs about 2 of the
  day's 8,000 free units; it is booked by its length and not as one of the day's AI answers (`_free-ai.js`, `book` n 0).
  Each person has 80 live sentences a day (the team 400), counted apart from their questions; the site's daily limit in units stands over all of it. A pause for breath that cuts a sentence in two is mended before anything is answered.
- **Mind**: the pet's usual `ask()`, so the desk's figures, tasks on the charts, alerts and plain talk all work by voice. `aloud` tells the model that its words are read out. After 2.6 s he says he is looking.
- **Mouth**: the device's own voice or the neural pack (`voice.aloud`), sentence by sentence, never a voice that sends the words elsewhere. `spoken` turns figures into words. Long answers stop after one breath: "go on" says the rest.
  The host's own voices were left out: at their price about 15 to 30 replies would use up the free day.
- **Turns**: speak over him, tap his face or press Esc and he stops. A cough, his own echo or a "yeah" (`nod`) does not take the word: he says the cut-off sentence again and goes on. A sentence that plainly
  has not ended (`open`: "what is the price of") is waited for. What is added while he thinks joins the question. An answer never starts over the person. If the microphone hears him twice, he stops listening while he speaks. "Stop", "say that again", "goodbye" steer the talk. Three quiet minutes end it.
- With the chat closed the talk goes on in a small bar, so the page stays in view. A command that opens another page carries the talk over; where the browser wants a tap first, the bar asks for it.
- Needs `FREE_AI_HEAR_MODEL` and the AI companion switched on for the account; without them no button shows. Checks: `tests/companion-live.test.mjs`, `scripts/audit/companion-live.cjs`.
- "Use a more natural voice" fetches the free neural pack once (120 MB); later talks use it by themselves while it is still stored. "Slower" and "faster" change the pace. A soft tick says a sentence was heard.
- **Studio voice** (owner: "use eleven labs plugin"): for the owner, Fred and Macro the sentences are spoken by ElevenLabs from the owner's own plan (`api/_pet-voice.js`), one stock voice for each pet. It needs two
  secrets on the site, `PET_VOICE_KEY` (a key limited to text to speech) and `PET_VOICE_MODEL` (the service's id of its fast conversation model); without them nothing changes. Characters are counted before each call:
  10,000 a day and 250,000 a month for all three together (`PET_VOICE_DAY`, `PET_VOICE_MONTH`), about half of the plan's credits. A refusal, a spent day or a slow answer falls back to the device's voice for the rest of the
  talk. The spoken words leave for the service, so the talk says so on screen, and one tap goes back to the device's own voice. Members always have the device's voice.

## Liquid made one's own: colour, clearer glass, a background picture (25 Dec 2026)
Owner: "in profile we can change the background of the whole website, this is only available when choosing liquid ink because its transparent, if u can make liquid ink more transparent / and able to change its colors". Profile, Appearance, while Liquid is on:
- **Colour** (eight, or any): the ink, the smoke, the glass's tint, the filled buttons and the accent. Gains and losses stay ink and grey. The accent is moved towards black or white until it is 4.5 : 1.
- **How clear the glass is**: a slider; the default is clearer than before (26 Dec, "make it more transparent": about 24 %; the slider ends at 8 %). **Background**: plain, five ready-made ones, or a picture of one's own, behind every page. The picture stays on the device (IndexedDB `mx-liquid`), as the theme does.
- **Reading it**: a veil brings the picture's darkest parts (light side) or brightest (dark side) to where the page's ink can be read, the quiet inks are stronger, and picking a picture turns the site to the side that suits it. The worst cases are in `tests/liquid.test.mjs`.
- Files: `assets/mx-look.js` (`mxLiquid`: values set before the first paint), `assets/mx-liquid-mine.js` (the picture and the controls), the end of `assets/mx-liquid.css`. The chart on X Charts is glass too since 26 Dec; menus over the page stay solid. A card's glass uses `--lq-a`; a chart card adds `--lq-more`.

## A trading session with the pet (25 Dec 2026, owner: "do it and publish")
`assets/companion-session.js`: "start my session", or the button under Mute and End in the live talk. By voice or typed. He only talks: nothing in the file places, sizes, changes or closes a trade.
- **Start**: gold, yesterday's range, the next dollar news, then the question for the limits ("three trades, stop at two percent, half a percent a trade"; "same as yesterday"; "no limits"). They can be changed at any time.
- **Before a trade**: "I want to buy gold, stop five dollars, target fifteen" gets the reward against the risk, the size for the account, two reasons against it (`AureumPetDesk.against`) and the count so far. Without a stop he asks for one.
  In a session "buy gold, stop 5" is enough; outside one it has to be said as an intention. A trade check is spoken to its end, unlike other long answers.
- **During**: he reads the person's own open trades (`/api/ctrader-link` `live`, or `obsidian-v3-all` for the owner's level), read only. He says once each: a new trade and its number, no stop, a bigger size or a new trade right after a loss, near the stop
  (80% of the way) or target, closed, 75% and 100% of the loss limit, yesterday's high or low reached, news ten minutes away.
- **A bot's trade is never the person's**: the stream marks a position that carries a label at the broker (`bot`, `api/_ct-live.js`); the label itself is not sent. Orders from X Charts and by hand carry none.
- Results are percent of the account at the start, never money, because his words may go to the voice service. Live and demo, and two currencies, are never added together: the worse one is said. The result of a closed trade is the last one
  seen, so it is "about". An account that could not be read closes nothing.
- One tab watches (`navigator.locks`; the tab with the talk takes over), so nothing is said twice. The session is kept on the device for 14 hours (`aureum.pet.session.v1:<name>`) and goes on across pages. **A page of the site has to be open.**
- In a session three quiet minutes do not end the talk: the microphone goes off and he stays. It opens again when he speaks up, or with Unmute. A microphone the person muted stays muted.
- **End**: "end my session" sums up the day and asks how it felt; the words go into the journal on each of the day's closed trades, below what is already written there.
- Checks: `tests/companion-session.test.mjs`, `scripts/audit/companion-session.cjs` (CI).

## Saturn V128: voice words, strategy documents, coaching, follow-ups and distress (29 Dec 2026, local only)
Batch 125. Four modules beside Saturn: `assets/saturn-voice.js` (misheard trading words in live talk), `saturn-strategy.js` (rules from a Library document: a sentence is a rule only when every word is accounted for), `saturn-coach.js` (goals, habits and mistakes, saved only on a yes or an explicit "remember"), `saturn-talk.js` (follow-ups, tilt, distress); `api/_care.js` adds a crisis instruction to model calls.
- **Measured on messages the builders never saw** (sets and grading differ between rounds): voice 39 of 86 mishearings repaired, no ordinary sentence changed; strategy reader 0 of 9 checks wrong but only 9 of 89 entry, filter and exit rules checked; coaching 84 of 132 turns, nothing saved without a yes; follow-ups 23 of 35 judged.
- **Distress is NOT safe to rely on.** The on-device check caught 52 of 100 fresh messages (11 of 27 of immediate danger), 6 false alarms of 100. Phrase rules do not generalise: each round scored high on its own messages and low on new ones. The model instruction has only been tested against a mock model.
- Not tried: real speech, a real model, signed-in members, phone voice.
- **Coaching, 29 Dec follow-up** (`saturn-coach.js`): a line can be forgotten by number, order, topic, its own words or "I don't do that any more" (asked first; several lines at once are asked too). The member sets how often it speaks up (once a day, every 3 days, weekly) and one focus; anything only inferred from feedback (less often, a focus, muting a line) waits for a yes. The view lists these settings; "reset coaching style" restores them. Not re-measured by an independent tester.

## Saturn V129-V131: the branches combined for testing (29 Dec 2026, local branch `saturn/integration-v131`, not deployed)
Multi-timeframe reading (`saturn-mtf.js`), indicators from words (`saturn-indicators.js`), chart and screen control (`saturn-control.js`), drawing list/edit/remove (`saturn-planner.js`), proactive remarks (`saturn-proactive.js`), follow-ups and corrections (`saturn-recover.js`), coaching, strategy documents and voice fixes, faster chat.
- **Phrase readers miss a lot of new wording** (independent tests understood roughly a quarter to a half of fresh requests in several parts). Treat every score in the builders' own tests as optimistic.
- **The Samaritans text shows on ordinary messages**: 63 of 199 replies in the combined end-to-end test with the AI service unreachable. Owner decision pending; do not release like this.
- Proactive "near your alert" remarks ignore alerts that existed before the page opened, so they rarely fire.
- Not tried: real price feed, real speech, real AI model, signed-in members on the live site.

## Privacy, terms, and a member deletes their own account (31 Dec 2026)
Owner: two lists found online ("20 ways a stranger hacks your app", "8 ways your app is getting sued") and "We need this". All 28 points were read against the code.
- **Security list**: nothing open. Edge (Cloudflare): request floods, smuggling. Not used here: SAML, GraphQL, XML, sign-in through another company. Held in code: usernames `a-z0-9-` only, scrypt
  (no length cut), single-use codes, fixed signature algorithms, the visitor's address from the edge header, `private, no-store` answers, random tokens from `crypto`, equal-time comparisons,
  authenticated encryption, no prototype keys, escaped text, sockets that check the origin and a signed ticket.
- **`/privacy` and `/terms`** (`privacy.html`, `terms.html`): linked from the sign-in and sign-up cards, the guest page and the Profile. A new kind of data the site keeps, or a new outside company it goes to,
  belongs on `/privacy` in the same change.
- **`POST /api/account`** (`api/account.js`): a member deletes their account with their password and username. Data first, account last; a failure leaves the account and the round can be repeated.
  `filesOf`, `foldersOf`, `SHARED` and `TABLES` list every per-member store: **a new store goes in there** (`tests/account-delete.test.mjs` reads `api/` for tables and files that are missing).
  Refused: the owner and full-access accounts, and a member whose real cTrader account the bots may trade (the owner ends that first). A built-in member stays as a closed record without data.
  Not reached: a lesson a teacher sent to a desk, and older versions of the member list in the safety copy until they age out.
- **Safety copy** (`cloudflare/src/backup.mjs`): a file gone from the store for 30 days (`GONE_MS`) leaves the copy too. An empty listing, or one that lost most files, deletes nothing.
- The answer to a person in distress was already there (`api/_care.js`, `assets/saturn-talk.js`).

## Five signs of a generated look removed (31 Dec 2026)
Owner: a list of "21 AI slop indicators", then "yes, fix all five". Seven pages were checked; five signs were there.
- **Sign-in**: the headline has no italic word; the drawn planet is replaced by a real chart (`assets/gate-chart.webp`, gold H1, dated in its caption; take a new one from `/pro` when it looks old); the three
  icon points are gone, their content is in the sentence under the headline.
- **Sparkle icons**: Home's "Open the charts" has an arrow (`.hz-arrow`), Smart on Charts has a line with a target, and the ✦ before Smart names is gone.
- **Macro desk**: the three groups have no numbers. Numbers stay where the order is real (ChronosTrade's first steps).
- Not to bring back: cream backgrounds, emoji as icons, purple gradients, pulsing dots, made-up numbers, reviews or logos.
