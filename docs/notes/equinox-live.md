# Equinox, Obsidian, the demo jobs and the live accounts

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## Coach evolution (7 Nov 2026, owner: members evolve without overfitting)
`council/coach.mjs`, wired into the statistical Coach in `council/trader.mjs`. Filter changes (D1 / structure / session) need
`solid()` plus a shrunk expectancy ≥ 0.10R (empirical-Bayes prior around 0R), and each runs as a champion/challenger trial
(`config.coachTrials`): the old rule is followed as a shadow on the same signals and comes back by itself unless the new one wins
by ≥ +0.05R shrunk per disagreeing signal over 20 of them (60-day limit). Every Coach change lands in `coach.json` `ledger` with
its evidence and a 30-day result, shown in analysis/latest.md (`<!-- coach-ledger -->` block). Owner rules (`userOwned`) and
live setups (`focusSetups`) stay out of the Coach's reach. Knobs (buffer, min stop, R:R, break-even, news guard, dollar cap)
need 30+ trades and move once per 14 days (`knobGate`); promotion proposals need t >= 2 and a shrunk expectancy over the bar.
Regression against the robustness audit: `tests/coach-audit.test.mjs` (fixture `tests/fixtures/coach-audit.json`). Tests: `tests/coach-*.test.mjs`.

## cTrader demo accounts on the profile (8 Nov 2026)
`council/ctrader-account.mjs` (`accountSnapshots`) reads every account the mirror trades on (accountsFor: council/ctrader-accounts.json,
config.json mirrorAccounts, env) and writes council-data `ctrader/accounts.json { at, accounts: [{ label, books, base, account, balance,
equity, floating, open, orders, history | error }] }` plus `ctrader/account.json` (the base account, unchanged shape). Labels: Council,
ICT, Shadows, LIT, Replica. The owner's "My cTrader account" dialog (market-structure.html) shows an overview table of all accounts
(balance, equity, floating, closed 30 d, open; a totals row) and the clicked row's details below; falls back to account.json. Read
only, demo only; login numbers masked. Tests: `tests/ctrader-account.test.mjs`.

## Per-member permissions (8 Nov 2026, owner: "select on members what they can and can't do or see")
Keys `MS_PERM_KEYS`: charts, scanner, journal, desks (Gold / Crypto / LIT / NQ SDV), council (every tab; off = overview only),
macro (Macro desk switch), ct (demo accounts' results, labels only), mcp (ChatGPT connector on the profile), ict (false | 'read' |
'write'). `MS_PERM_DEFAULTS` per role (viewer: macro only; reviewer: all but ct / mcp / ict), then the record's flags (ict, ct, mcp)
and its `perms` override key by key (`msPerms(R, owner)`; the owner has everything). Bootstrap sets `html[data-deny="…"]` /
`data-allow`, and the ict / ictRo / ct / mcp flags follow; CSS gates use `html[data-deny~="key"]` (the old viewer-role rules for
charts / scanner / journal / desks / council were converted); the router sends a denied view home (`VIEW_PERM`, `msDenied`).
Users page: a "Permissions…" button per member opens `permDialog` (checkboxes + ICT radio, "Back to role defaults"); saved on the
record as `perms` plus ict / ct / mcp for the older checks. `api/users.js` `cleanPerms` whitelists keys and values (a bad perms
object rejects the save). `/api/login` and `/api/me` return the account's perms (cached in localStorage `ms-acct`); the post-load `/api/me` check reloads when they changed. MCP keys
and `granted(name)`: see the ICT MCP section above. The perms gate the page only: `/cdata` serves any file to any signed-in member
(docs/owner-decisions.md, item 3). Tests: `tests/users-perms.test.mjs`, `tests/mcp.test.mjs`.

## Demo account settings on the owner's Profile (27 Nov 2026, owner: "In my profile make me available to manage the demo account settings risk, assign strategies etc")
The owner's session only. Profile card `#ms-pf-dset` (row "Demo account settings" under More; `<style id="ms-ds-css">` + `<script
id="ms-ds-js">`, loads when the card comes on screen, keeps nothing in the browser): every book the demo mirror copies and every demo
job, each with its demo account (a picker of the mirror's accounts with login ending, label and balance; the base / the job's default;
or another account by number or `*<login digits>`), its risk a trade in % and an on / off switch. Save sends ONLY the fields changed
on screen, on top of what was saved before (`changes`), so a value never touched is not frozen into the file.
- **Rules, one copy** `api/_demo-settings.js` (pure; `BOOKS` = the mirror's books with their `LIMITS.risk` key and today's value,
  `JOBS` = vb, gotobi, nq (+ `ujRisk`), dom, dom4 with their defaults and limits; a test compares all of them with the code).
  `clean` checks every field (a book 0.01-5 %, a job its own limit; books sized together, council / replica / shadow / LIT, must agree),
  `apply(cfg, settings, accFile)` lays them over config.json: `mirrorAccounts`, `drain` (an account a book moved away from keeps a
  round to manage its open copies), `mirrorRisk`, `mirrorOff`, and the jobs' keys. `live` and every other key are untouched.
- **Endpoint** `api/demo-settings.js` (routed in `cloudflare/src/worker.mjs`, `vercel.json`): GET = the stored settings, today's
  mapping (`ctrader/mirror-accounts.json`), the jobs' config.json values and the accounts (a live account is never listed); POST
  (same origin) writes council-data `owner/demo-settings.json` through the GitHub contents API with `GH_MCP_TOKEN`, else `GH_TOKEN`
  (needs Contents: write); without such a token the card says saving is not set up and nothing is saved.
- **Council** `council/owner-config.mjs` `readConfig(dir)`: config.json with the settings on top (a missing or broken file changes
  nothing), read by `ctrader-mirror.mjs` (accounts, risk over `LIMITS.risk`, `openBooks` without the books switched off: their open
  copies are still managed to their exits), `ctrader-account.mjs`, `vb-demo.mjs`, `gotobi.mjs`, `nq-demo.mjs`, `dom-demo.mjs`.
  **The owner's saved values win over the code's defaults and config.json**: a later code change to a book's risk or account does
  not reach a field the owner saved. Demo only: `council/live.mjs` and the jobs' `--live` mode never read it; the mirror and the jobs
  still refuse a live account; nothing here moves or removes a stop. Test: `tests/demo-settings.test.mjs`.

## The shadow book on the former LIT demo account (20 Nov 2026, owner: "one demo account … no trades with 10k USD … LIT replace it with the shadow")
`council/ctrader-accounts.json`: `shadow` → 10152146 (the LIT account, idle since the LIT stream stopped on 17 Nov; it keeps the `lit`
book, so `council/gotobi.mjs` still finds it as the gotobi account) and `drain: ['10152145']` (the old Shadows account). `accountsFor`
adds a drain account as a group with no books (`drain: true`): its round opens nothing (`openBooks` empty) and keeps managing the
copies it holds (stop guard, stop moves, closes, cancels); the CLI runs it only while `stillHolds(state)` (an open copy or a resting
order), and `copiedIds` keeps any other account from copying those trades again. `mirror-accounts.json` lists it with `drain: true`
while it runs; `ctrader/accounts.json` labels it "Old shadows (draining)". Owner's choice of three: move the shadows and let the old
account run its 6 open copies out. Remove the `drain` entry once that account holds nothing. Test: `tests/mirror-drain.test.mjs`.

## Mosha 6R barrier on a demo account (23 Nov 2026, owner: "Mosha barrier 6 put it in one of the demo accounts on ctrader can be any one just swap with the one there previous")
The old Shadows demo account 10152145 (drained since 20 Nov) is the `mosha6` book: `council/ctrader-accounts.json`
`mirrorAccounts.mosha6`, `drain` empty. `council/ctrader-mirror.mjs` (the replica pattern): `BOOKS` + `'mosha6'`, `bookOf` = mosha6
for ids starting `mosha6:`; `moshaCandidates(desk, nowS)` (pure) reads council-data `mosha/desk.json` `records`: the 6R barrier reading
only (`isMosha6`: id `(^|:)bar-r6-`, the test of `assets/mosha-sop.js` `readings()`), gold only, a stop on the losing side (else
dropped), open, or closed within `MOSHA6.keep` 2 days of its `endT` (so the copy is closed with its record); ONE record per side and
fill time `t` (first in file order: several 6R records fill at the same second with near-identical levels, the account never doubles a
position). Records are written once filled, so copies are market orders through the usual path (late-copy check against the snapshot
mark with 1R = `r0`, stop-within-spread skip, `ensureStop`, every cap). Only a record the tracker first wrote (`first`) AND filled within
`MOSHA6.fresh` 2 h may be OPENED; an older, replayed or Kraken-priced record (`feed: 'Kraken'`, PAXG levels a few dollars from spot) is
`noCopy` with `noCopyWhy`, kept in the list so a copy made earlier follows its record. Candidates are added only while `moshaHasOwnAccount`
(mosha6 on another account than council); a missing or unreadable desk file = none. Risk `LIMITS.risk.mosha6` 0.25 % of the balance a
trade. The account's round still manages the old shadow copies it holds (every trade is passed to every account's round; `openBooks`
limits only what it opens). `ctrader-account.mjs` label "Mosha 6R barrier"; `ctrader-reconcile.mjs` reads the desk file too (copies
are not strangers; a noCopy record shows its reason). `forward.mjs` E5 reads the Council account only (unchanged). Demo only; a paper
reading of the desk copied to a demo, not a tested edge. Tests: `tests/ctrader-mirror.test.mjs` ("Mosha 6R": 4),
`tests/ctrader-reconcile.test.mjs`, `tests/mirror-drain.test.mjs`.

## The Equinox desks on the demo account ending 144, ICT copies stopped (24 Nov 2026, owner: "Break fade / Big-candle fade / FVG return / gold breakout ... running on demo account finishing 144 risking 0.25% per trade max 30 trades open at same time", "Stop ICT copies")
`council/ctrader-mirror.mjs` book `eqx` (`council/ctrader-accounts.json` `mirrorAccounts.eqx` = 10152144, the former ICT account):
`eqxCandidates(files)` reads council-data `fade/`, `bigfade/`, `fvg/`, `goldvb/` `desk.json` (the Equinox trackers; `EQX.desks`; DOM,
round-number, box fade and USD/JPY breakout are NOT copied), the Mosha 6R pattern: open records are copied as market orders through
the usual path (stop required, spread skip, `ensureStop`, caps); only a record first written and filled within `EQX.fresh` 1 h and not
more than `EQX.maxFloat` 0.75R from its entry at the desk's last reading is OPENED (else `noCopy`, kept so an earlier copy follows its
record); closed ones stay `EQX.keep` 2 days so the copy closes with them; no market = gold; one per desk, market, side and fill time;
ids `eqx:<desk>:<record id>`. Risk `LIMITS.risk.eqx` 1 % of the balance (owner, 24 Nov 2026; 0.25 % before); at most `EQX.maxOpen` 30 eqx positions at once (the
account's 40 cap and the 2 % daily loss stop also apply). `SYMBOLS` gained nzdusd, usdjpy, eurjpy, xag (so `ctrader-symbols.mjs`
reads their specs; USD/JPY and EUR/JPY leave the yen watch-only list's "never in symbols" rule). Copied only while `eqx` has its own
account (`eqxHasOwnAccount`). Trader rule `ict-mirror-off` sets `config.mirrorIct = false`: `ictCandidates(ict, false)` marks every
ICT signal `noCopy` (kept, so an old copy would still be managed); undo with a rule setting it true. `ctrader-reconcile.mjs` reads the
same files; `ctrader-account.mjs` label "Equinox". The four rules lose after costs on their studies: a demo record, not an edge.
Tests: `tests/ctrader-mirror.test.mjs` ("Equinox", "ICT copies stopped").

**Moved to the $200 account ending 155** (24 Nov 2026, owner: "And on the 200 account mosha barrier 6r", "200$ finish with 155", risk
0.25 % kept): `ctrader-accounts.json` `mosha6` = `"*155"` = the ONE demo account on the token whose login ends 155
(`ctrader-mirror.mjs` `pickAccount`, also used by `ctrader-account.mjs`; two matches or only a live one = not found, nothing sent);
its state file is `mirror-155.json` (`mirrorFile`: digits only, so the Trader's `mirror(-\d+)?.json` reader holds). 10152145 is in
`drain`: it opens nothing and manages its open Mosha copies to their exits. On $200, 0.25 % is $0.50 a trade: most gold trades need
more than the smallest lot allows and are skipped (`riskVolume`'s minimum-lot rule, at most 2 %).
**Checked 24 Nov 2026**: the token holds no demo account whose login ends 155 (`ctrader/accounts.json`: "account not found for this
token"; `mirror-155.json` "refused"), so nothing trades there until the owner authorises that account for the cTrader app. The
…144 account was reset from about $10,000 to $500 after the UTC day began and the 2 % day stop then held every copy ("95 % down
today"): a balance under `RESET_SHARE` 0.5 of the day's start is now read as an account reset and the day starts again
(`state.day.reset`). **Withdrawals and deposits** (owner, 24 Nov 2026: "I took money from the accounts … it is not a loss"): a
balance move of more than `CASH_SHARE` 1 % between two rounds while every position and resting order of the last round is still
there and the mirror sent no order last round is cash, not trading: the day's start moves with it (`state.day.cash`, a log line);
`state.day.lastBalance` / `ids` / `oids` / `sent` carry what the next round compares. `dom/trades.json` `conn` records a refused connection once (`{ error, acct, since }`, then `{ ok }` when back).

## The gotobi fade on a cTrader demo account (19 Nov 2026, owner: "start on any of the demo accounts ctrader"; item 61)
The one candidate the studies support after the replica and the council's own streams failed: the gotobi study's T2 (PASS,
REPLICATES, FEED-ROBUST). `council/gotobi.mjs` (pure rule + runner): on a gotobi day (calendar = `council/yen-spread.mjs`, a copy of
`research/edge/gotobi/run.mjs`, compared day by day 2016-2027 in the test) sell USD/JPY at 00:55:00 UTC with `relativeStopLoss` D
(= the study's `stopDist`, compared in the test), buy back at 06:00:00 UTC; risk 0.25 % of the balance. Run by
`.github/workflows/gotobi.yml` (GitHub cron 00:22 / 00:37 Mon-Fri, and the Worker's 10-minute cron through `api/_gotobi-kick.js`
in `/api/status?job=watchdog`, 00:25-00:49 on weekdays, one start an hour): the job waits, connects 40 s before, sends on the
second, re-reads the position (no stop: amend, else close at once), sleeps, closes; a run after 00:56 records "missed" and does not
enter; a position of an earlier day still open is closed late and said so. Account: `config.gotobi.account`, else
`CTRADER_GOTOBI_ACCOUNT`, else the LIT book's (idle since 17 Nov). Label "gotobi": the mirror ignores it (it only manages its own
label). Demo host, `isLive === false`, the mirror's message allowlist; council-data `gotobi/trades.json` (one record a day, R before
costs = (fill - exit) / D). `config.gotobi = { on: false }` stops it. Never call it an edge before its forward record says so.
Not checked live: the dispatch token's Actions: write, and the first real gotobi morning (20 Nov 2026). Tests:
`tests/gotobi-demo.test.mjs`.
**A third start, from the council loop (20 Nov 2026)**: the 20 Nov deploy log says `skip GH_DISPATCH_TOKEN (no repository secret)`,
so the Worker's timer cannot start the job. After each round `council/gotobi-due.mjs` (read only; the Worker's `decide` and window,
plus the study's calendar) answers yes on a gotobi weekday 00:10-00:49 UTC (23 Nov 2026: was 00:25, only one loop round landed in it) with no gotobi run active or started within the hour,
and `council.yml` dispatches main's `gotobi.yml` with the loop's own `actions: write` (never fails the round). Test:
`tests/gotobi-due.test.mjs`.
**23 Nov 2026, plumbing**: `gotobi.yml` 360 min; `connect()` closes its session on a refused connection and is retried (entry until 00:55:55, the 06:00 exit up to 6 times; never an order or a close retried); an exit that still cannot connect leaves the record open with `exitError` and the broker stop, closed by the next run. `vb-demo.mjs` writes a weekday with no order in its first 20 minutes as `missed` without connecting. `vb-forward.yml`: every record step after the first and Save run `if: !cancelled()`, so one failing record no longer throws the others away.
**20 Nov 2026, the first gotobi morning was missed**: no run by 00:31 UTC (GitHub's cron late; the Worker's start had no
`GH_DISPATCH_TOKEN`, which the deploy never copied), and a run started by hand at 00:31 stopped on `candles: HTTP 403` (the
website's /md refused the runner). Now: `gotobi.yml` reads candles from its own localhost service (`scripts/own-candles.sh`, the
OANDA_TOKEN repository secret; the website only without it), a candle failure is an `error` record for the day (it crashed
before), the deploy copies `GH_DISPATCH_TOKEN`, and `/api/status?job=watchdog` falls back to `GH_TOKEN`.
**The cost at the fix, measured (20 Nov 2026, `research/edge/gotobi-exec`)**: the demo broker's own USD/JPY quotes at 00:55 and 06:00
UTC on 211 gotobi days (Nov 2023 → Nov 2026) put a round trip at 0.81 pip median with commission (p90 0.96, worst 1.49; the study
assumed 2.0, break-even 3.73): the cost no longer threatens T2. On those executable quotes the fade made +0.163R a trade (month t
1.80, short of the pre-registered 2; per-trade t 2.01). Slippage beyond the quote is still unmeasured (the demo job's fills will show it).

## Desk slices tested, and the two breakouts on a demo account (21 Nov 2026, owner: "3 and 4 but show before merge")
- **`research/edge/desk-slices/`** (PREREGISTRATION.md committed alone first; `run.mjs fetch|run <dir>`, RESULT.md, result.json):
  the three slices that looked good on the desks' 90-day records, on OANDA candles 2020 → 22 Aug 2026 with the desks' own code
  (`council/edge-desks.mjs`), net of pre-registered costs, month-sum t, Holm. **FAIL, 0 of 3 (two fail, one invalid)**: the
  engulf reading on EUR/USD −0.136R a trade out of sample (n 3,205, t −4.80) and on GBP/USD −0.094R (n 3,255, t −2.92), both
  zero before costs on 16,000 trades. T3 (LIT "market on the break" as the desk records it: +0.738R, n 109, t 4.27) passes
  its checks and is **INVALID**: the desk records that execution only when neither limit order filled, which is known after
  the market entry (look-ahead by selection). The same entry on every candidate: n 468, month t 0.76, one +299R trade carries
  it (median −1R). **Never quote the LIT desk's "market on the break" rows as an entry rule; the desks' totals are not
  evidence.** `litTrades` takes `sets` (default `LIT_SETS`) for that check. Test: `tests/desk-slices.test.mjs`.
- **`council/vb-demo.mjs`** (council.yml: each round after the mirror and each quick pass, `timeout 45`, never fails the
  round): the studies' T1 on a cTrader DEMO account for gold and USD/JPY (labels `vb-xau`, `vb-usdjpy`; the mirror ignores
  them). In the first 20 minutes of a weekday (UTC) it places a buy STOP at O + 0.5 x the previous trading day's range and a
  sell STOP at O − 0.5 x it (`levels`, the study's `buildDays`), each WITH `stopLoss` = O and a 21:00 UTC expiry, only when
  neither level has traded yet (else `missed`); later passes cancel the other order once one filled, read the fill back
  (no stop at the broker: amend, else close at once), book a broker stop-out as −1R, and at 21:00 UTC cancel and close. Risk
  0.25 % of the balance (`config.vb.risk`); under the broker's smallest volume the smallest is used only while a stop-out
  costs at most 1 %. Account: `config.vb.account`, else the gotobi job's (`accountFor`: the former LIT / shadow demo account).
  Demo host, `CTRADER_ENV=demo`, `isLive === false` (gotobi's `connect`, now exported). Record: council-data
  `vb/trades.json` (statuses placed / open / closed / nofill / missed / skip / error; R before costs from the broker's
  fills). `config.vb = { on: false }` stops it. With nothing due it does not connect. A forward demo record, never an edge by
  itself. Not checked against the real broker (a STOP order carrying an absolute stopLoss, the cancel answers). Also fixed:
  `council/gotobi.mjs` treated a REFUSED stop amend as done (now `amendStep`, so a refusal closes the position). Tests:
  `tests/vb-demo.test.mjs` (fake broker).

## H1 dominant zone on the Council demo account (23 Nov 2026, owner: "Do h1 dom (all markets) to one of the demo acc use the one with no trades active")
`council/dom-demo.mjs` (council.yml: each round after the breakout job and each quick pass, `timeout 45`, never fails the round):
the one family the three combination grids found before costs (`research/edge/combo-grid-3`), as a forward DEMO record. Zone = the
grids' own `buildZones('dom')` (imported from combo-grid-3): two consecutive CLOSED H1 candles of one colour, the second closing
beyond the first's extreme; zone = the first candle's body; it stands until a closed H1 candle closes through its far side or 120
H1 candles pass (a forming candle never makes or ends one). Order: a LIMIT at the near edge, stop = far side -/+ (half the
round trip of combo-grid-2 `COSTS` + 0.25 x ATR(14) of H1), target 2R, `stopLoss` and `takeProfit` absolute on the order,
GOOD_TILL_DATE 24 h. Armed only for a standing zone on the right side of the price whose near edge is within 1 x ATR(14), one
order per zone ever (id `<market>-<side>-<first candle time>`, comment `dom <id>`, label `dom`); a resting order is cancelled as
soon as its zone no longer stands; expired orders are not re-armed; a stale market (newest candle over 2 h old) arms nothing.
Markets: xau xag, the 13 forex pairs of the grids, nas100 spx500 de40 (broker names by `normName`; a market the account does not
offer is logged and held off a day, `notOffered`). Account: the Council demo account (`CTRADER_ACCOUNT_ID`, the mirror's
'council' book); `config.json` `dom.account` overrides. Caps: 3 orders + positions a market, 20 of its own on the account; risk
0.5 % of the balance (owner, 23 Nov 2026) (`dom.risk` 0.0005-0.005; the vb minimum-volume rule, at most 1 %); `dom.markets` may narrow the list;
`config.dom = { on: false }` stops it. Rule 1: a fill is read back (no stop: amend, refused: closed at once) and any 'dom' position
with no stop and no record is closed. The closing deal is not read (the mirror's allowlist has no deal list): an exit is inferred
from the H1 candles after the fill (stop first in one candle) and marked `inferred`. Record: council-data `dom/trades.json`.
`council/forward.mjs` E5 leaves 'dom' out (the label on positions and orders, `api/ctrader-link.js` now carries it on orders;
closing deals by the position / order ids of `dom/trades.json`, which the Trader passes as `dom`). The mirror manages its own
label only. Note: the mirror's daily loss stop (`LIMITS.dayStop` 2 %) reads the account balance, so a bad day of this job on the
Council account can hold the live book's new copies for the rest of that UTC day. A forward demo record of a before-cost tilt,
NOT an edge (every grid failed after costs); the holdout test `research/edge/dom-zone-holdout` is pending. Test:
`tests/dom-demo.test.mjs`.
**Moved to the new $100 demo account, 1 % a trade** (24 Nov 2026, owner: "theres an account that got 100 usd put the mosha dom trading
there risking 1% per trade", "Its a new account", "Ending 6154", "DOM zone"): owner rule `dom-demo-6154` sets `config.dom = { account:
'*6154', risk: 0.01 }`. `council/gotobi.mjs` `connect` takes `*<digits>` = the ONE demo account on the token whose login ends so
(two, or only a live one: refused, nothing sent). `RISK_MAX` 0.01. A record carries `acct` (a tag `…6154`, never the number); a pass
reads, counts and caps only its own account's records, so the orders and positions left on the Council account run out at the broker
with their own stop, target and 24 h expiry (their records stay "placed" / "open" in the file). On $100 the smallest lot often risks
more than 1 % (then that order is a `skip`). Before 24 Nov the job traded the Council account at 0.5 %.

## The earlier scalp method: an EG is two candles, the zone is the first one (22 Nov 2026, owner on a GBP/USD sell of 20 Nov: "u marking eg wrong, next candle needs to close, remember eg is a 2 candle pattern that the second (right) engulfs the first candle (left)")
`council/edge-desks.mjs` `msnrTrades` (kinds `msnr-main` / `msnr-other`): the chart's "M15 EG" and "M5 EG" boxes were the range of
BOTH candles of the pair, so the box looked like the second candle; each is now the FIRST (left) candle, wick to wick. And the
study's candidates (body engulfs) are taken only when the second candle of the 15-minute pair and of the 5-minute pair closes
beyond the first one's high (buy) / low (sell) (`eg2`), the owner's rule of 21 Nov. Stop, target and the 45-minute arming are
unchanged. Stored closed records keep their old marks until the MSNR history is rebuilt. Open with the owner: whether a later
engulf that forms INSIDE an earlier EG zone still alive counts (his example: 13:45 / 14:00 yes, 14:15 / 14:30 no, though the
14:30 candle did close below the 14:15 low), and whether the Engulfing desk's any-number-of-candles reading should go now
that an EG is two candles. A paper reading, not an edge. Test: `tests/edge-desks.test.mjs`.

## A failed QM at a barrier against the direction is traded with the direction (22 Nov 2026, owner on a GBP/USD buy of 20 Nov: "this should be a sell not buy", "there is no new BO, the recent high closed below, remember BO, VR, CF / repeat SOP", "stop above VR, target last low")
`assets/mosha-sop.js` `barrierTrades`, the repeat of the SOP at a barrier, only where the barrier is AGAINST the direction of the
timeframe above (`wd === false`): once a candle of the confirmation timeframe, after the lower-timeframe VR, closes back through the
QM level, the QM made no new BO: the repeat gives no entry (it used to take a later CF), and that close is the CF with the
direction: a market entry at that close the other way, stop past the VR's extreme (the top the rejection made) by the desk's
buffer, target the last low (high for a buy) since price came back to the barrier; no minimum R (not answered: some targets are a
few pips). Record: id `bar-sop-f-…`, flags `rsop`, `qmFail`, `withDir: true`, label "… · QM failed · with H4"; `readings(r).qmFail`
is read back from the id; its own reading in the 20-minute rule. `fail: false` reads it as before. Barriers with the direction are
unchanged (there a pullback through the QM level is the sequence's own). On GBP/USD 18-20 Nov: 2 buys gone (−2R), 10 entries
added (+1.4R before costs). A reading, not a tested rule. Test: `tests/mosha-sop.test.mjs`.

## The other Equinox fade and gap rules, only the trades with room for the cost (24 Nov 2026, owner: "and the other edges")
`research/edge/equinox-cost-ratio/` (PREREGISTRATION.md pushed alone first; `run.mjs market <key> <dir>` per market, then `report
<dir>`; the trades come from the tracker's own adapters in `council/edge-desks-2.mjs`). Break fade, Round-number fade, Box fade and
FVG return, each kept only where the round-trip cost is at most 10 % of the risk. **FAIL, 0 of 4.** After costs in 2015-26: Break
fade −0.050R (n 72,658, month t −8.06), Round-number fade −0.059R (n 10,261), Box fade −0.012R (n 87,168, t −2.27), FVG return
−0.009R (n 26,637, t −1.31). Unlike the Big-candle fade, their before-cost R does not vanish in the kept trades (+0.02R to +0.05R);
it is simply about the size of the cost (0.06-0.07R). Box fade and FVG return are at zero after costs in 2005-14 (+0.003R each).
Context only, picked after looking, no threshold adopted: FVG return at 5 % is +0.016R in 2015-26 (n 10,728, t 1.32). These five
rules are a few hundredths of an R before costs: nothing to trade. The desks stay paper records; the two breakouts remain the only
rules that pass at measured costs. Test: `tests/equinox-cost-ratio.test.mjs`.

## Demo test order, and the Equinox account's name (24 Nov 2026, owner: "give equinox and place a order as a test i will cancel it manually")
- `council/test-order.mjs` + `.github/workflows/demo-test-order.yml` (started by hand only, input `account` as `*<last digits>`,
  default the Equinox book's account): ONE resting EUR/USD buy limit 3 % under the price, the broker's smallest volume, with a
  stop and a target on the order and a 24-hour expiry, label `aureum-test` (the mirror and the demo jobs manage only their own
  labels). Through the gotobi job's `connect()` (demo host, `isLive === false`); refuses unless `CTRADER_ENV` is demo. It writes
  nothing to council-data and never cancels, amends or closes anything. Test: `tests/test-order.test.mjs`.
- `council/ctrader-account.mjs` `labelOf` names Equinox before ICT, and `shown(books, cfg)` leaves a book whose copies are
  switched off (`config.mirrorIct === false`) out of the NAME of an account it shares: the …144 row reads "Equinox". The
  account's `books` list and the mirror's mapping are unchanged (ICT copies it still holds are managed as before).

## BreakFade.cs: the Equinox Break fade as a cTrader cBot (24 Nov 2026, owner: "make ctrader bot of the fade m15")
`ctrader/BreakFade.cs` (standalone, the broker's own M15 candles, label `BF`, `TimeZone = TimeZones.UTC`): the study cell
`m15 none atr 2R all` of `grid7-wide-fade` as the Equinox desk records it: a close beyond the last confirmed 3-a-side swing is
faded at market when the candle closes, stop 1 x ATR(14) from the fill, 2R, closed after 24 hours. `DemoOnly()` on start, every
poll and before the order (the fifth order-sending program; `tests/bridge-demo.test.mjs` lists it and pins its constants); dry
run by default; a position without a stop is closed. Parameters: symbols, risk %, caps a symbol and in all, UTC hours, the
spread limit. `BreakAt` walks the last 600 closed candles; compared with the study's `breaks()` on 5,300 seeded candles (0
mismatches) before it was written in C#. Not compiled (no cTrader in the sandbox). **The rule loses after costs (-0.118R a
trade 2015-26): a demo tool, never an edge.**
**MetaTrader 5 too** (same day, owner: "send orders to mt5 accounts as well"): `mt5/BreakFade.mq5`, the same rule and guards
(magic 261124, a timer every 2 s, every symbol of its list, absolute stop and target on the order). Not compiled here.

## MetaTrader 5 bridge with a personal key (24 Nov 2026, owner chose "A. Personal key")
A member's own MetaTrader 5 follows the Equinox desks; no broker login or password reaches the site, nothing is stored.
- `api/_eqx-bridge.js` (pure) + `api/eqx-bridge.js` (routed in `cloudflare/src/worker.mjs` `'eqx-bridge'`, `vercel.json` functions).
  Key = `<account>.<HMAC(session key, "eqx-bridge/v1:<account>")>` (`keyOf` / `whoOf`, constant time; never a session). `POST
  { action: 'mykey' }` (signed in, same origin, the owner or a member with the desks permission: `canUse`) answers the member's
  address `…/api/eqx-bridge?key=…` (host from the allowlist, else aureumdesk.co.uk). `GET ?key=[&desks=]` answers a CSV
  (`# eqx-bridge v1,<unix>`, then `id,desk,market,side,entry,stop,target,filled,state`) from council-data `fade/`, `bigfade/`,
  `fvg/`, `goldvb/` `desk.json` through `data.js` `readFile`: `open` (may be opened), `hold` (open at the desk, too late or over
  0.75R from its entry), `closed` (ended within 2 days). The SAME choices as the demo mirror's `eqxCandidates` (a test compares
  record by record and the constants); a record without its stop on the losing side is never written. Each read checks the account
  as it stands (user list cached a minute; removed, a viewer or desks off = 403; unreadable = 503); a wrong key counts as a failed
  password check; 60 reads a minute a key; `EQX_BRIDGE=off` stops it. No order, broker or storage code (test).
- `mt5/EquinoxBridge.mq5`: polls the address (WebRequest must be allowed for the site), opens each `open` line once at market with
  the desk's absolute stop and target unless the price is past either or over `InpMaxDriftR` 0.75R from the entry (a tag `eq:<hash>`
  in the comment and a terminal global variable keep it to once), closes the copy on `closed`, closes a copy without a stop.
  `DemoOnly()` on start, every poll and before the order; dry run by default; magic 261125. Not compiled here.
- Page: Profile card `#ms-pf-eqb` + `<script id="ms-eqb-js">` ("Show my bridge address", the four setup steps, a link to the
  program on GitHub); hidden for guests and accounts without the desks; keeps nothing in the browser.
- The desks are paper records of rules that lose after costs: a demo feed, never advice. Sending to real accounts would need the
  owner to change absolute rule 2. Tests: `tests/eqx-bridge.test.mjs` (5), `tests/bridge-demo.test.mjs`.

## Obsidian on MetaTrader 5, demo accounts (3 Dec 2026, owner: "we need a mt5 aswell", chose "Obsidian on demo MT5")
The Equinox bridge's mechanism, never a second one. `api/_eqx-bridge.js` `obsLines(file, settings, nowS)` + `OBS`, `canObs`: one CSV line
per Obsidian desk record of the set the live job trades, by the SAME choices as `council/live-obsidian.mjs` `candidates` (a test compares
record by record and every constant: paper-only rules, Nasdaq 20-24 UTC, f1's 06:00 hour, 15 min fresh, 0.5R from the entry); a rule the
owner switched off (`owner/live-settings.json` `rules`) leaves the feed, `paused` or an unreadable settings file opens nothing; the `desk`
column is the rule id. `api/eqx-bridge.js`: `POST { action: 'obskey' }` (signed in, same origin) answers `…/api/eqx-bridge?key=<the member's
key>&feed=obsidian`; `GET …&feed=obsidian` the feed. Who: any member unless `perms.liveTrade === 'no'` (the desks permission is not needed).
`mt5/ObsidianBridge.mq5` (a copy of EquinoxBridge's guards: `DemoOnly()` on start, every poll and before the order, dry run by default, a
copy without a stop is closed, each trade once): 0.5 % of equity a trade, magic 261203, tag `ob:<hash>`, inputs for the rules to follow and
the broker's Nasdaq symbol name. Profile card `#ms-pf-obb` + `<script id="ms-obb-js">` (every signed-in member; nothing kept in the
browser). Demo only: a real-money MT5 account would need the owner to widen absolute rule 2. Not compiled (no MetaTrader in the sandbox).
Tests: `tests/eqx-bridge.test.mjs` (last), `tests/bridge-demo.test.mjs`.

## Lyriac: the passing rules as one Equinox desk, on the Shadows + LIT demo account (24 Nov 2026, owner: "build as new edge called Lyriac and put it in equinox connect the 200$ acc to it")
The owner asked for "the ultimate edge" from everything tested. The evidence gives no new chart rule (19 of 20 combinations of
24 Nov failed, one still running); what passes is the book of `research/edge/passing-rules-book`. Lyriac is that book's three
intraday rules as ONE desk (the first tab of `/equinox`):
- **Tracker** `council/edge-desks-2.mjs` `lyriacTrades` (`DESKS2.lyriac`, markets xau + usdjpy, `extra: { '5m': 40 }` days of
  candles for the gotobi stop): the gold and USD/JPY breakout T1 through the breakout desks' own `vbDays` (kind `lyriac-t1`, the
  same entries, stops and R as `goldvb` / `jpyvb`: a test compares), and `gotobiTrades` (kind `lyriac-gotobi`): the gotobi study's
  own calendar, `legTimes('fade')`, `stopDist` and the order of its `trade()` (a gap at the open, then the stop, else 06:00 UTC);
  a gotobi day cut before 06:00 UTC is an open record. `mosha-desk.mjs` `clean` takes the `lyriac-` kinds. The loop line is
  `--only fade,…,jpyvb,lyriac,dom`; `datahealth.mjs` lists `lyriac/desk.json`. Not in it: gold before a US holiday and the Nasdaq
  Tuesday (other markets and calendars).
- **Page**: `equinox.html` `#v-lyriac` (first in `EQ_DESKS`), `assets/desk-trades.js` `DESKS.lyriac` (its "What this is" gives the
  book's figures and says they describe in-sample years, not proof), `assets/desk-live.js`.
- **The account** (owner, same day: "swap to the account shadows LIT"): Lyriac's rules are traded by the two demo jobs that
  already trade exactly these rules with real stop orders (`council/vb-demo.mjs`, `council/gotobi.mjs`), on their default
  account, the Shadows + LIT demo account (`gotobi.mjs` `accountFor`: the LIT book's account, 10152146), at 0.25 % a trade. No
  Trader rule: a first rule `lyriac-155` (the $200 account ending 155, where 1 oz of gold would risk about 12 % a trade and
  which the token did not hold) was removed before it ever ran. The shadow book's copies trade on that same account.
- **Lyriac alone** (owner, same day): Trader rule `shadow-mirror-off` sets `config.mirrorShadow = false`: the mirror opens no new
  shadow copy on any demo account (the shadow book has no other account); open copies are managed to their exits. The account
  then holds the breakout and gotobi jobs only. Undo: a rule setting it true.
- The standalone `VolBreakout` bots written the same day were removed on the owner's word ("dont do it").
- First 60-day read (before costs, not evidence): gold breakout 31 trades +18.9R, USD/JPY breakout 29 +0.2R, gotobi 11 +2.7R.
- **1 % a trade** (owner, 24 Nov 2026: "increase the risk of equinox to 1% and Lyriac to 1%"): Trader rule `lyriac-risk-1` sets
  `config.vb.risk` and `config.gotobi.risk` to 0.01 (the most either job allows); the Equinox copies' `LIMITS.risk.eqx` is 0.01 too.
  The mirror's daily loss stop is 2 % of the balance, so two Equinox stop-outs in a UTC day hold its new copies until the next day.
A paper desk and a demo record of rules whose studies passed; the forward records judge. Tests: `tests/lyriac.test.mjs` (4).

## Fades inside an H1 DOM zone, and liquidity sweeps as a filter (25 Nov 2026, owner: "test fade m15 inside h1 DOM and check the other edges if we can use liquidity to improve our trades", then "i mean big candle")
`research/edge/fade-liquidity/` (PREREGISTRATION.md committed alone first; `run.mjs`, RESULT.md, result.json). The Big-candle fade (M15,
the desk's 50 % target; gate reproduced exactly) and the Break fade (M15, 1 ATR stop, 2R) on ten markets, each trade tagged from closed
candles at the signal: fill inside a standing H1 DOM zone (`combo-grid-3` `buildZones('dom')`, by the zone's side against the trade),
the signal candle's extreme beyond the previous New York day's high / low (`pdl`), beyond the previous 96 M15 candles' extreme (`hi24`),
beyond the Asia range (`asia`, 07-17 UTC signals). Eight tests (desk x tag), Holm. **FAIL, 0 of 8**: inside a DOM zone the Big-candle
fade makes -0.263R a trade after costs in 2015-26 (n 26,017) against -0.231R outside: no better (Welch t -1.72), and worse when the
zone is against the trade (-0.384R, n 3,511). Liquidity sweeps do separate better from worse trades (tagged beats untagged by Welch
t 3.0-4.8 on `hi24`, `pdl`, `asia`) but every tagged group still loses after costs (Big-candle fade -0.196R to -0.205R; Break fade -0.090R
to -0.121R). Before costs the Big-candle fade is about +0.18R tagged or not: the cost decides, as in every earlier fade study. A first
version of the harness dropped zones whose end was not yet known; the cut test caught it (4 tag mismatches) and it was fixed before
the run counted. Nothing live changed; do not test variants of these tags on these years. Test: `tests/fade-liquidity.test.mjs`.

## The Big-candle fade on demo account 10152145, 5 % a trade (25 Nov 2026, owner: "Put big fade candle edge in one of the demo accounts replace it and risk 5% per trade"; account chosen: the old Shadows account)
`council/ctrader-mirror.mjs` book `bfade` (`council/ctrader-accounts.json` `mirrorAccounts.bfade` = 10152145; its `drain` entry is gone): `bfadeCandidates(file, nowS)` = the Equinox rules (`eqxCandidates`: stop required on the losing side, only a record first written and filled within 1 h and not over 0.75R from its entry is OPENED, closed records kept 2 days so the copy closes with them) on council-data `bigfade/desk.json` ALONE, ids `bfade:<desk record id>`, `bookOf` = `bfade`, copied only while the book has an account of its own (`bfadeHasOwnAccount`). Risk `LIMITS.risk.bfade` 5 % of the balance a trade. The mirror's 2 % daily loss stop would end the day at the first loser, so this book has its own, `LIMITS.dayStopBfade` 15 % (three stop-outs); every other book keeps 2 %. The copies are market orders through the usual path (late-copy check, stop-within-spread skip, `ensureStop`, margin share and open-risk caps; a trade whose 5 % needs more margin than `maxMarginShare` allows is cut or skipped by those caps, not widened). The account's round still manages the old shadow copies it holds. The Equinox account (…144) keeps copying the same desk at 1 %: the two accounts copy independently. Reconciliation and the account label ("Big-candle fade") follow. Demo only, a paper reading of a rule that loses after costs (`bigfade-*` studies: −0.2R a trade): 5 % a trade is the owner's choice and will lose quickly if the studies hold. Tests: `tests/ctrader-mirror.test.mjs` ("Big-candle fade book"), `tests/mirror-drain.test.mjs`, `tests/ctrader-account.test.mjs`.

## Box fade as the entry at a Mosha barrier, 6R target (26 Nov 2026, owner: "Why not use box fade for entry for barrier 6", "Run")
`research/edge/boxfade-barrier-6r/` (PREREGISTRATION.md committed alone first; one amendment committed alone before any result was read; `run.mjs year <Y> <dir> | cut <Y> <dir> | report <dir> <mosha-6r-quality year files>`, RESULT.md, result.json). The Equinox Box fade signal (`grid6-box-in-box` `signals`, the `fade-breaks-holdout` F1 cell, its 07-17 UTC filter kept, imported) taken on gold only when its fill is inside (or within 0.25 x ATR(14, M15) of the near edge of) a standing Mosha barrier zone of its own side that price came back to within the desk's watch (`assets/mosha-sop.js` `zonesOf`, one-candle structure, D1 to M15; BO / iBO origin and engulf boxes; sweep barriers and the sequence's CF / VR zones left out), the Box fade stop, a 6R target, out after 5 days, one position at a time, $0.30 a round trip, in sample 2018-21, out of sample 2022 to Oct 2026. **FAIL**: out of sample −0.003R a trade after costs (n 1,294, month t −0.04; +0.065R before costs, 18 % winners), in sample −0.108R (n 994), −0.070R at twice the cost. "At a barrier" selects almost nothing: 92 % of Box fade signals qualify (about 17,000 zones a year), and it does not pick the better trades (against the signals not at a barrier: Welch t 1.04 out of sample, −1.14 in sample). Beside it: the desk's own 6R barrier entries −0.082R out of sample (n 92,504), the at-barrier Box fade with its own 1R exit −0.053R (n 2,765). Cut tests 2020 and 2024 identical. Nothing live changed; no variant on these years. Test: `tests/boxfade-barrier-6r.test.mjs`.

## The Nasdaq leads at the broker's own ticks (26 Nov 2026, owner: "re price the nasdaq leads at fusion real quotes")
`research/edge/nq1-leads-exec/` (PREREGISTRATION.md pushed alone first, one amendment committed alone before any tick R was read; `orders.mjs`, `run.mjs orders|queries|dead|report <probe dir>`, MEANING.md, RESULT.md, result.json). The six NAS100 leads (NQ1's l1, l2, l4, l5, l6 and l3 = the 20-hour breakout), 2,386 orders 2023-12-01 to 2026-11-20, entered at the demo broker's NAS100 ask / bid (tick probe `marks` / `fills`, tags `nq1-entry-*`, `nq1-f2-*`, `nq1-dead-1`), stop and target at the broker's own ticks, financing 0.62 points a night on a buy. **2 of 6 pass (l1, l5)**; every rule stays positive after financing: l1 +0.269R (n 365, month t 3.19, Holm 0.0035), l5 +0.364R (n 317, t 3.98), l2 +0.189R (t 1.85), l3 +0.206R (t 1.55), l4 +0.139R (t 1.81), l6 +0.094R (t 1.49). Cost is small: entry spread about 0.013R, financing under 0.01R; 69 orders had no entry quote, none an unresolved exit. **Not new evidence**: these years lie inside the auto-researcher's holdout where the rules were chosen out of about 118 million tries; all six are long readings of one rising market, overlap heavily, earn only on trades held over the 21:00-22:59 UTC break, and fade by year (l1 +0.46R in 2024, +0.12R in 2026). A candidate for NQ1's forward record from 26 Nov 2026, never an edge. **The broker's NAS100 is not on the candles' price basis** (mid a median 15.9 points under the OANDA open at entry, 1st-99th percentile −82.9 to +8.9): a tick-exec study on an index must look for a level L on candles at L − b0 with a wide margin (`queriesOf`), or it misses the broker's own crossings (the first pass left 557 orders unresolved). Nothing live changed. Test: `tests/nq1-leads-exec.test.mjs`.

## The two Nasdaq leads on a demo account (26 Nov 2026, owner: "Get the nasdaq ready to live this night"; rules "l1 and l5 only", risk 0.5 % a trade)
`council/nq-demo.mjs` (council.yml: each round and quick pass after the DOM jobs, `timeout 45`, never fails the round). The two leads that passed `nq1-leads-exec` (NQ1_LEADS `l1`, `l5`, frozen genomes read from `council/edge-desks-2.mjs`): once an hour, in its first 12 minutes (`LOOK_FROM` 8 s to `LOOK_UNTIL` 720 s; `J.looked` = the hour already read), it reads 900 OANDA H1 candles of NAS100, builds the engine's arrays from the CLOSED ones (`frame`) and reads the signal at the last closed candle with the engine's own `sig` / `atr` / `sma` / `atrPct` (`signalAt`, one bar of the study's `orders()`; a test compares). A signal = a market BUY with `relativeStopLoss` = `g.stop` x ATR(14) and `relativeTakeProfit` = `g.rr` x that distance (both measured from the FILL: the broker's NAS100 sits about 16 points under the candles), volume = balance x 1 % / stop distance (owner, same day: "1% for both"; 0.5 % in his first answer) (one unit loses $1 a point; under the smallest volume only while a stop-out costs at most 1 %), labels `nq-l1` / `nq-l5`, comment `<label> <hour>`. Not sent when the forming candle has already moved over `MAX_DRIFT` 0.25 of the risk from the hour's open (`missed`), when the hour has no candle (market shut), or twice for one hour (a position found by label and comment is adopted). One position at a time a rule. Each later hour, while a position is open: rule 1 guard (no stop at the broker: amend to the record's stop, refused: closed at once), the time exit after `g.hold` CLOSED H1 candles since the fill bar (48 for l1, 240 for l5; candles, not clock hours, as the engine counts), and a position the broker closed is booked from the H1 candles moved onto the broker's price basis (`inferExit`, stop first, `inferred: true`; the allowlist has no deal list). With no signal and no open position it does not connect. Record: council-data `nq/trades.json`. Config: `config.nq = { on, account, risk }` (risk 0.0005-0.01, default 0.01; account default = the gotobi job's, the Shadows + LIT demo account); `{ on: false }` stops it.
**Demo only, said plainly**: the owner answered "Live tonight, real money" for this one job, but no real-money account is open, funded or authorised for the cTrader app, so the job runs on DEMO and cannot reach a live account: it goes through the gotobi job's `connect()` (demo host, `CTRADER_ENV=demo`, refuses any account whose `isLive` is not false; a test sends a live account and sees no account auth and no order). A live switch needs (1) the owner's live account authorised for the app and its last digits, (2) a deliberate, separate change for THIS job only (its own host and account check, never the shared `connect()` or the mirror), (3) the exception to absolute rule 2 written into the rules at the top and `docs/owner-decisions.md` (item 46 says paper and demo until at least November 2027). Never widen the demo lock of any other job.
What the evidence is: `nq1-leads-exec` (l1 +0.269R, l5 +0.364R a trade after financing at the broker's ticks, 2023-12 to 2026-11) on years the search had already read; both are long readings of one rising market, earn only on trades held over the 21:00-22:59 UTC break, and fade by year. A candidate judged by this forward record, never an edge. Order up to 12 minutes after the hour (the loop's heavy members can hold a pass): `lateS` and `drift` are on each record. Not checked against the real broker (a MARKET order carrying both relative levels on NAS100; the fake broker of the test stands in). Tests: `tests/nq-demo.test.mjs` (10).

**NQ2: the two leads the demo job trades, as an Equinox desk** (26 Nov 2026, owner: "Put the edge on the desk with the results since january on calendar"). `council/edge-desks-2.mjs` `nq2Trades` (`DESKS2.nq2`, `NQ2_IDS` l1 + l5, market nas100, `extra: { '5m': 60 }`; kinds `nq2-l1` / `nq2-l5`; `leadTrades(L, ctx, from, desk)` now takes the desk name): exactly the trades the NQ1 desk reads for those two leads (a test compares), one position at a time a reading. Loop line `--only …,nq1,zero,nq2,lyriac,dom`; `nq2/desk.json` + `detail/`; `mosha-desk.mjs` `clean`, `datahealth.mjs`, `desk-trades.js` `DESKS.nq2`, `desk-live.js`, `equinox.html` `#v-nq2` (tab "NQ2" after ZERO). Filled with `node --use-env-proxy council/edge-desks.mjs <dir> --days 330 --from 2026-01-01 --only nq2`: 202 closed trades to 26 Nov 2026, before costs: l1 112 trades, 30 won, +8.8R (October −8.0R, November −6.0R); l5 90 trades, 25 won, +6.4R. **Not new evidence**: 2026 lies inside the years the search and the tick study read; only trades from 26 Nov 2026 are forward. The readings overlap: totals are not additive. This is the PAPER reading on OANDA candles; the demo job's own fills are council-data `nq/trades.json`. Test: `tests/nq1-desk.test.mjs` ("NQ2").
**Gold breakout added to NQ2** (26 Nov 2026, owner: "add the gold break out on nq2"): `nq2Trades` with market `xau` = the Gold breakout desk's own T1 trades (`vbDays`, the same entries, stops and R as `goldvb`: a test compares) under kind `nq2-t1`, label "Gold breakout: UTC open ± ½ the previous range"; `DESKS2.nq2.markets` = `['nas100', 'xau']`. The desk is then the owner's planned book for a later live account less the USD/JPY breakout. Three readings on two markets: totals are not additive across the Nasdaq leads, and a desk total is never evidence.
**The gold 8-swing break added to NQ2** (27 Nov 2026, owner: "Put it in nq2"): `NQ2_GOLD` (kind `nq2-bo8`, the genome of
`research/edge/gold-bo8-exec` `G`, a test compares) read by `leadTrades` on gold H1 built from the 5-minute candles: an H1 close above the
last unbroken 8-a-side swing high, long at the next open, stop 0.75 x ATR(14), 6R, out after 24 hours, one position at a time, the
researcher's own skip when the stop is under twice the cost. Filled from 1 Jan 2026: 76 closed, 24 won, +41.7R before costs. Those months
lie inside the years the search and the tick study read: not new evidence; only trades from 27 Nov 2026 on are forward.

**Obsidian: the researcher's Nasdaq 15-minute engulf as an Equinox desk** (29 Nov 2026, owner: "Add the f1 and f2 to new desk called Obsidian, and fill calendar from january"). `council/edge-desks-2.mjs` `obsidianTrades` (`DESKS2.obsidian`, `OBS_RULES` f1 / f2 = the frozen genomes of `research/edge/nas100-eg15-exec` `RULES`, a test compares; market nas100, `extra: { '5m': 60 }`; kinds `obsidian-f1` / `obsidian-f2`): M15 built from the 5-minute candles (closed bars only), the engine's own `sig` (eg), the entry hour filter on the entry candle, f1 with the 200-candle average, market at the next M15 open, stop past the engulf candle's extreme by 0.1 ATR(14), f1 3R / 96 candles, f2 4R / 240; managed on 5-minute candles, one position at a time a rule. On a seeded market every desk entry and stop equals the study's `orders()` (test). Loop line `--only …,nq2,obsidian,lyriac,dom`; `obsidian/desk.json` + `detail/`; `mosha-desk.mjs` `clean`, `datahealth.mjs`, `desk-trades.js`, `desk-live.js`, `equinox.html` `#v-obsidian` (tab after NQ2). Filled from 1 Jan 2026: f1 237 closed, 78 won, +73.5R; f2 393 closed, 114 won, +165.4R, before costs. **Not new evidence**: 2026 lies inside the years the search and the tick study read; only trades from 29 Nov 2026 are forward; f1 and f2 share most entries, so totals do not add. Test: `tests/nq1-desk.test.mjs` ("Obsidian").
**Gold on Obsidian** (29 Nov 2026, owner: "sent them to obsidian"): `OBS_GOLD` g1 / g2 = the frozen genomes of `research/edge/gold-auto6-exec` `RULES` (a test compares), added BEFORE that study's broker-tick verdict: g1 an M30 engulf zone (12 candles) fails, traded the way of the failure at the next open, stop 2 ATR(14), 6R, 24 candles; g2 an M5 close beyond the last 2-a-side swing, entry 01-04 UTC, ATR in its top 70 %, stop 3 ATR, 2R, 96 candles; the engine's cost skip; kinds `obsidian-g1` / `obsidian-g2`; `DESKS2.obsidian.markets` = nas100, xau. Filled from 1 Jan 2026: g1 401 closed, +85.1R; g2 284, +44.9R, before costs, inside the years the search read: not evidence. **g3** (same day, after `gold-eg-limit-exec` PASSED): the M30 engulf Wed-Fri limit 0.25 ATR behind the close for 6 candles (5-minute candles fill it: an open through it at the open, a touch at the level with only the stop counting on that candle), stop 2 ATR, no target, out after 8 candles; kind `obsidian-g3`; from 1 Jan: 308 closed, +50.7R before costs.
**The Nasdaq leads L8 and L6 on Obsidian** (1 Dec 2026, owner: "Do that" to adding the two strongest passes of `research/edge/nas100-leads-exec`; L7 left out, it earns only over the 21:00 UTC break): `OBS_LEADS` = the study's frozen genomes (imported, a test compares), read through the engine's own `simulate4` on M5 (+ M30 for L8's failed-zone context) built from the 5-minute candles; kinds `obsidian-l8` / `obsidian-l6`. Filled from 1 Jan 2026: L8 238 closed, +102.0R; L6 157 closed, +45.7R, before costs, inside the years the search and the tick study read: not evidence. Paper only: `council/live-obsidian.mjs` `PAPER_ONLY` keeps both off the live accounts (the owner's and the allowed members') until the owner says otherwise. **Kept as paper rules (1 Dec 2026).** Both failed their 2021-2024 holdout (`research/edge/nas100-leads-holdout`, 0 of 2), and so did all thirteen live Obsidian rules (`research/edge/obsidian-holdout`, 0 of 13); the owner's yardstick is 2026 alone ("Im only interested whats working from january till today"), where after costs L8 made +86.6R (n 238, worst drawdown 16.2R) and L6 +35.4R (n 157). `PAPER_ONLY` keeps them off the live accounts.
**L9 and L10** (same day, owner: "do what u think is the best"): `OBS_NEW` in `council/edge-desks-2.mjs` = two auto-6 results (frozen genomes) that lowered the drawdown of the 2026 combination search: L9 an M5 return to an engulf zone with the trend, 02-05 UTC, stop 3 ATR, 2R (2026 after an assumed 1.5-point cost: n 170, +0.34R a trade); L10 an M15 engulf-zone failure, sells, 21-05 UTC, candle stop, 3R. Read by `obsidianLeads` (now also on M15); kinds `obsidian-l9` / `obsidian-l10`; PAPER ONLY, chosen on the year they are shown on: never an edge. **Priced at the broker's own ticks the same day** (`research/edge/nas100-l9l10-exec`, pre-registered; the `nas100-leads-exec` method, tags `nx-*`; 2025-01 to 2026-11-21): PASS, 2 of 2: L9 +0.163R a trade after costs (n 333, month t 3.29; 2026 alone +0.275R, n 140, worst drawdown 6.0R), L10 +0.166R (n 358, month t 2.74; 2026 alone +0.149R, month t 1.52, worst drawdown 11.6R; its trades open over the 21:00-22:59 UTC break lose, -0.232R, n 59, seen after the result). An execution check on years the search read, not new evidence; both stay paper only. Test: `tests/nas100-l9l10-exec.test.mjs`.
**j2's target is 1R** (1 Dec 2026, owner: "Do what u think is better", after the improvement search): `council/edge-desks-2.mjs` `OBS_RR = { j2: 1 }` lays the target over the study's frozen 0.5R genome (same signal, stop, time limit; the rule's name follows), so the desk and, through the record's target distance, the live account use 1R from the tracker's next run; a position already open at the broker keeps the target it was sent with. Why: about 140 one-change-at-a-time replays of the eleven live and paper rules on 2026 after costs found one change that held in both halves, j2's target; with the desk's own one-position-at-a-time code on 2026: 0.5R n 160, +21.6R, worst drawdown 2.9R; 1R n 129, +36.2R, drawdown 5.3R; 1.5R n 109, +32.5R. Chosen on the year it is shown on, the tick study priced 0.5R only: in sample, never an edge. Nothing else changed (g3's longer time limit and L10's 4R were weak hints, left). Undo: empty `OBS_RR`. Test: `tests/nq1-desk.test.mjs`.
**The gold M30 rules take 2R (2 Dec 2026, owner: "Gold m30 just do 2r")**: `OBS_RR` also holds `g1: 2` and `g3: 2` (g1 had a 6R target, g3 none; `obsidianGold` reads them through `rrOf`; signal, stop and time limit unchanged; a position already open keeps the target it was sent with). The owner's choice: on the desk's 2026 records, estimated from each trade's best excursion and before costs, 2R gives g1 +57R against +87R as it was (worst drawdown 16.5R against 14.6R) and g3 +48R against +52R, so it is not an improvement on that year.
**L8 and L9 live, L11 on the desk as paper (1 Dec 2026, owner: "do it")**: `council/live-obsidian.mjs` `PAPER_ONLY` = l6, l10, l11, so L8 and L9 records are sent to the live account (and to allowed members' accounts, which use the owner's settings) at the Nasdaq risk already set; each has its own on / off switch on the Live account page (`api/_live-settings.js` `RULES` l8, l9). Their records come from closed 5-minute candles (`obsidianLeads`, no forming-candle read), so the live order goes out about five minutes after the paper fill and only within `OBS.maxFloat` of the entry: the live result will differ from the desk's. `OBS_LEADS` gained L11 = the frozen genome of `research/edge/nas100-ef30-exec` (M30 failed zone, kind `obsidian-l11`), paper only. All chosen on 2026 itself: candidates, never edges. Tests: `tests/live-obsidian.test.mjs`, `tests/nq1-desk.test.mjs`.
**Live set (1 Dec 2026, owner: "do what u think is the best")**: council-data `owner/live-settings.json` = rules q1, q2, n2, f2, c1, c2 off (live: g1, g2, g3, j1, j2, f1, q3), 0.5 % a trade on Nasdaq, USD/JPY and USD/CAD, gold at the smallest size; chosen as the set of live rules with every 2026 month at +20R or more after costs and the lowest drawdown (with L8: +437R, worst drawdown 16.6R; a pick among 16.7 million combinations on one in-sample year). `council/live-obsidian.mjs` `NAS_LATE` / `lateNas`: no Nasdaq record filled at 20:00-23:59 UTC is sent live (the one hour block at about zero on the desk's 2026 Nasdaq trades, n 126). **Members' accounts risk 0.5 % a trade (2 Dec 2026, owner: "all conected accounts(users) use obsidian 0.5% per trade")**: `council/live-obsidian.mjs` `MEMBER_RISK` / `memberRisk()` lay a flat 0.5 % of the balance on every market, gold included (no smallest-size gold, no per-market risk), over the owner's settings for every member pass; the owner's own account keeps its settings. Rules on / off, pause, the daily stop and `goldMax` are still the owner's. Under the broker's smallest volume the smallest is used. Test: `tests/live-member.test.mjs`. **f1's 06:00 UTC hour is not sent live (2 Dec 2026, owner: "do what u think is the best" on the Nasdaq's poor trades)**: `F1_SKIP_HOURS` / `f1Late` in `council/live-obsidian.mjs` (the owner's and the members' accounts; the desk still records the trades). On the desk's 2026 f1 records after costs that hour made 0.00R a trade (n 45, 33 losers; +0.14R Jan-Jun, -0.18R Jul-Nov) against +0.21R / +0.46R / +0.41R at 03 / 04 / 05 UTC. Looked at and left: weekday (Wednesday 0.01R, n 42: likely luck), stop size, side, re-entry after a loss (each flips between the halves). In sample. Tested and left out: break-even and trailing stops (every variant made less in 2026), a dollar-index engulf / engulf-failure filter (no help, t -2.2 to 0.5 over 4,425 trades), entry filters on the Nasdaq trades (trend, stretch, chasing, weekday: none held in both halves of 2026).
**The other passes on Obsidian** (29 Nov 2026, owner: "add all to obsidian"): `OBS_AUTO` = the frozen RULES of `usdjpy-auto6-exec` (j1, j2), `usdcad-auto6-exec` (c1, c2), `nas100-auto6-exec` (q1, q2, q3) and `nas100-1m-exec` n2 (n1 failed: left out), imported, read by `obsidianAuto` the way their `orders()` read them (the engine's `sig`, side, 200-candle trend, hour / weekday / ATR-percentile on the entry candle, market at the next open, ATR or signal-candle stop, the engine's cost skip, the time limit in CANDLES, one position at a time a rule), managed on 5-minute candles (1-minute for n2: `DESKS2.obsidian.tfsBy.nas100`, a per-market timeframe list `council/edge-desks.mjs` now reads); kinds `obsidian-<id>`; markets nas100, xau, usdjpy, usdcad. A test checks every desk entry and stop against each study's `orders()` on a seeded market. Candidates found and priced on the same years, before costs on the desk: never edges.

**The live account's planned book** (26 Nov 2026, owner: "Lyriac (no gotobi) should be in the same live account as well"): when the owner's real account exists, the plan is the Nasdaq job (l1, l5) AND Lyriac's two breakouts (gold and USD/JPY, `council/vb-demo.mjs`), never the gotobi fade, on that ONE account. Today both jobs already share one DEMO account (the Shadows + LIT demo account, `accountFor`); nothing live is wired, and the three conditions of the section above apply to the breakout job as well (its own deliberate change, the account's digits from the owner, the exception written into the rules). The gotobi job stays demo. Risk on that account (owner: "1% for both"): 1 % a trade for the Nasdaq rules and for the breakouts (the breakouts were already 1 %, `config.vb.risk`).

## DOM zone on gold: can the better trades be told apart at the fill? (26 Nov 2026, owner: "DOM ZONE gold is good after costs but we need to improve it or filter the good trades")
`research/edge/dom-gold-quality/` (PREREGISTRATION.md pushed alone first; `run.mjs <ticks-XAUUSD.json at 0459ec37>`, RESULT.md, result.json). `dom-gold-hourcost`'s own gold trades (4R exit, measured costs C1), ten features known at the fill (side, session, cost share, stop size, sideways, H1 trend, 20-day move, efficiency ratio, zone age, weekday) shrunk into one score fitted on 2021-23 (8,850 trades) and judged on 2024 to now (8,909). **PASS on the pre-registered bar, with a large caveat**: the kept third made +0.190R a trade after costs on 2024-now (n 2,965, month t 5.01) against +0.072R for all trades (Welch t 3.86 against the rest, 40 of 40 shuffled refits beaten), and was positive in every year 2021-26 (+0.07R in 2021-23, in sample). But the score does not order the trades: the third it said to AVOID made +0.094R on 2024-now (more than the middle third, -0.056R), though it was the worst in 2021-23 (-0.146R). What agrees in both windows: with the H1 trend, a wide stop, not the 17-21 UTC hours. The side and 20-day-move gaps on 2024-now are the gold rise, not the fit. In-sample years (the grids read 2020-26), one demo broker's quotes on mid candles (at the broker's own ticks the limit filled worse, `dom-tick-exec`): a hypothesis for a forward record, never an edge; nothing live changed and the demo job (`dom-demo.mjs --variant gold4r`) takes every zone as before. The current council-data probe file has an empty hour profile (a later probe run overwrote it): the study reads the file at commit 0459ec37. One run: no variant on these years. Test: `tests/dom-gold-quality.test.mjs`.

## USD/JPY morning breakout on the Nasdaq job's demo account, 2 % a trade (26 Nov 2026, owner: "So the usdjpy risk 2%")
`council/nq-demo.mjs` has a third rule `uj` (`UJ`): the genome of `research/edge/usdjpy-brk-exec` (`G`, a test compares), market `usdjpy`, broker symbol USDJPY, label `nq-uj`, **2 % of the balance a trade** (`UJ.risk`, `maxRisk` 0.02; `config.nq.ujRisk` may lower it), the same hourly look, market BUY with a relative stop (3 x ATR(14)) and target (3R) on the order, time exit after 8 closed H1 candles, rule-1 guard, the 0.25R late-order guard. The job now reads one H1 feed a market (`MARKETS`, `oandaH1(now, mk)`; a market with no candle of the hour is skipped alone) and sizes by `usdPerUnit` (a USD/JPY unit loses dist / price dollars). The Nasdaq rules keep 1 %. Records stay in `nq/trades.json` (`market` on each). Demo only (the shared `connect()`); a candidate from in-sample years, never an edge. Test: `tests/nq-demo.test.mjs` ("the USD/JPY rule").
## Hour orders from one process (29 Nov 2026, owner: "Can we increase the speed of the orders?", "Yes")
A demo speed test (`council/speed-test.mjs`, run through `demo-test-order.yml` with `mode: speed`; BTC/USD market and limit orders
with stops, closed at once) measured the broker side: connect 840 ms, market order sent -> filled 182-187 ms, close about 180 ms,
a limit accepted about 180 ms. The delay is ours: a new node process, a candle read and a connect per pass. `council/order-runner.mjs`
(council.yml's hour watcher starts it 35 s before every hour, in the background, under the Nasdaq demo job's lock) opens the cTrader
connection before the hour through the SAME connect of the mode and runs `council/nq-demo.mjs` `step()` (new optional `session`
argument: the opened connection, not closed by the step) every 0.5 s from 1 s past the hour until the hour is done (90 s at most).
No rule, size, stop or check changes. **Demo only** until the owner has compared its timings: live joins only with
`ORDER_RUNNER_LIVE=on` and the live lock taken in council.yml; until then the live job keeps the 2-s fastorder loop (whose watcher
calls now skip, `jobq`, a job whose lock is held instead of waiting). Takes effect once on main. **Live on (same day, owner: "Connect it to the live account")**: the watcher starts it with `ORDER_RUNNER_LIVE=on` holding both the live and the demo Nasdaq job locks, so the live account *7653 gets its hour orders from the pre-opened connection; every live check of `live.mjs` (`CTRADER_LIVE=on`, config `live.on`, the one account ending 7653, the 15 % daily stop) still applies. Also fixed: `council/live-account.mjs` called `scrubber()` without the environment and failed every run ("Cannot read properties of undefined"), so the Profile's live card never had data. Tests: `tests/order-runner.test.mjs`,
`tests/speed-test.test.mjs`.

## The live account (27 Nov 2026, owner: "Ima set up the live account now, risk 0.5 per trade -15% daily stop"; rules "All")
The one exception to absolute rule 2 (docs/owner-decisions.md item 64). `council/live.mjs`: `liveConfig(cfg)` (config.json `live =
{ on, account: '*<last digits of the live login>', risk 0.005 (at most 0.01), dayStop 0.15 }`), `liveEnvOk(env)` (`CTRADER_LIVE=on`,
the app id and secret, `CTRADER_LIVE_ACCESS_TOKEN` else the demo token), `pickLive` (exactly ONE account with `isLive === true` whose
login ends in the digits; a demo account is never picked), `liveConnect` (the live host through `ctrader-mirror.mjs` `liveSession`;
`session()` still refuses every host but the demo's), `dayGate` (the UTC day's first balance seen = its start, `live/day.json`; no
NEW order once the balance is `dayStop` under it; open positions keep their own stops and exits), `modeOf`. The jobs: `node
council/nq-demo.mjs data --live` (l1, l5, uj and `BO8` = the gold 8-swing break, `LIVE_IDS`; every rule at `live.risk`; the
researcher's cost skip for bo8) and `node council/vb-demo.mjs data --live` (gold and USD/JPY breakouts), each round and quick pass
in council.yml; records `live/nq.json`, `live/vb.json`, labels `lv-<demo label>`; the demo records and labels are untouched and the
demo runs go on beside it. Every order carries its stop and is read back (rule 1). OFF until the owner (1) authorises the live
account for the cTrader app, (2) sets `CTRADER_LIVE=on`, (3) gives the login's last digits for config.json. Not checked against the
real live server (the build sandbox reaches no broker): the live host name is cTrader Open API's documented `live.ctraderapi.com:5036`.
Named 27 Nov 2026: owner rule `live-on-7653` = the Fusion USD live account ending 7653 (the GBP live account ending 7681 is never picked).
Faster orders (owner, 27 Nov 2026: "make sure the orders are faster"): council.yml `fastorder` (inside every 20-second `fastcopy`) runs the Nasdaq job (live and demo) in the first 12 minutes of each hour and the breakout job in the first 20 minutes of a UTC day, and `nap` wakes 9 s after the hour, so an hourly rule's order goes out soon after the candle close. Then ("more faster"): an hour watcher runs in the background beside the rounds, wakes 1 s after every hour and runs the order jobs every 2 s for a minute (live first), whatever member the round is on; every order-job call goes through `job` (one flock per job and mode, so the same job never runs twice at once and a live job never waits for a demo one); `nq-demo.mjs` `LOOK_FROM` 1 s, and a missing candle of the new hour counts as a shut market only after `SHUT_AFTER` 60 s (it marked the hour looked at once before).
Gold at 3 % (owner, 27 Nov 2026: "on gold change risk to 3 %", live): rule `live-gold-3` sets `live.goldRisk` 0.03 (`LIVE.maxGold` 3 %): the gold breakout and the gold 8-swing break risk 3 % a trade on the live account; the Nasdaq and USD/JPY rules stay 0.5 %. Then 5 % (owner: "gold change to 5%"): rule `live-gold-5`, `LIVE.maxGold` 5 %.
Tests: `tests/live-account.test.mjs`.
**The Obsidian desk only, stop for good at -50 %** (29 Nov 2026, owner: "Do everything on the live account, if reach 50% de stop" ->
"Only obsidian", "Stop for good at -50%", "I will deposit 200$"): owner rule `live-obsidian` sets `live.only = 'obsidian'`,
`start` 200, `stopAt` 0.5. `modeOf` then turns the earlier live rules off (nq --live, vb --live, the order runner's live mode send
nothing; none had an open live trade). `council/live-obsidian.mjs` (council.yml: every 20-s fast pass, each round after the Trader,
each quick pass after the mirror; the Obsidian tracker is read on every fast pass, `--only obsidian`, about 11 s) sends each open
`obsidian/desk.json` record ONCE when it was filled and first written in the last `OBS.fresh` 15 min and sits within 0.5R of its
entry: a market order, relative stop = the record's risk, relative target = its target distance (none for a no-target rule),
label `lv-obs`; size `live.risk` 0.5 % (gold `goldRisk` 5 %), the smallest volume when that is under it (every trade, the owner's
choice), skipped only when the open risk would pass the room left before the stop line. Read back (no stop: amend, refused:
closed); a position is closed when its desk record ends; one the broker closed is booked so. **Permanent stop** (`totalGate`): the
line is `start x (1 - stopAt)` ($100); once the balance is at or under it after a trade, `live/halt.json` is written and no new
order is sent until config `live.resume` names a later time; before the first trade a balance under the line is "waiting for the
deposit". Records `live/obsidian.json`; the Profile's live card lists them. On $200 a trade at the smallest volume can risk
many times 0.5 %: a run of losers can reach the line quickly. Then (owner, same day: "2% per trade risk and start only from midnight uk"): rule `live-obsidian-2pct` sets `risk` and
`goldRisk` 0.02 and `from` 2026-11-30T00:00:00Z (UK midnight, GMT): `LIVE.maxRisk` is 2 %; nothing is sent before `live.from`, and
no record filled before it. Then (owner, same day: "Don't add gold for now then, and the rest risk 2% per trade"): rule `live-obsidian-no-gold`
sets `live.skip = ['xau']` (`liveConfig` `skip`, `candidates(…, skip)`): no gold record is sent (1 oz risks about 5 % at $500);
Nasdaq, USD/JPY and USD/CAD stay at 2 %. Same rule, owner: "Max DD is 20% day": `live.dayStop` 0.2 and `live-obsidian.mjs` now reads `dayGate`: no new order once
the balance is 20 % under the UTC day's first balance (`live/day.json`), and a trade whose risk with the open ones would pass that
line is skipped (`room` = the smaller of the permanent and the daily room). Open positions keep their own stops. Then (owner, same day: "all the others risk 1% and gold risk the minimum
possible, and nasdaq risk 3%"): rule `live-obsidian-risk-by-market` = `skip: []` (gold back), `risk` 0.01, `goldMin: true` (every gold
trade at the broker's smallest volume, 1 oz), `riskBy: { nas100: 0.03 }` (`liveConfig` `riskBy`, at most 3 % a market). Then ("It stops at 600$ and daily drawdown at 20%"): rule
`live-obsidian-stop-600` = `stopLine: 600` (an absolute permanent line, over `start x (1 - stopAt)`), `dayStop` 0.2. Then (owner, same day, $500 deposited): the permanent line is $250 (owner settings file `owner/live-settings.json` `stopLine` 250, which wins over the rule's 600), and rule `live-obsidian-gold-max-2` = `goldMax` 0.02: a gold trade (1 oz) is sent only when it risks 2 % of the balance or less, else `skip` (`liveConfig` `goldMax`, at most 5 %). Then (owner, same day: "2.5"): rule `live-obsidian-gold-max-2.5` = `goldMax` 0.025 (at 2 % on $500 about 1 gold trade a year qualified, at 2.5 % about 31 of 993 in 2026, in sample). **Faster fills, and gold g1 / g3 fixed (29 Nov 2026, pre-launch):** the Obsidian desk is read with `--live` on the three fast lines, so a market entry is seen on the forming 5-minute candle (about 20 s after the open, not 5 min; signals still from closed candles; `tests/nq1-desk.test.mjs` checks every forming-candle record equals the closed one); the gold rules skipped the last closed working candle, so g1 / g3 (M30) were written 30 min after their fill, past the 15-min freshness window, and never sent: fixed. The order's log line no longer prints volume or dollar risk.
**Faster live sends** (30 Nov 2026, after the first live trade went out 3 minutes after the desk's fill): a background Obsidian watcher in
council.yml (`obs()`, lock `/tmp/council-obsidian.lock`, `flock -n`) reads the desk with `--live` and runs `live-obsidian.mjs`, waking 2 s after
each minute and at most 10 s apart, whatever the round's heavy members are doing; the inline passes call the same `obs` and skip while it
runs; the every-3rd-round line no longer reads Obsidian. n2 (1-minute) now reads its fill on the forming 1-minute candle (`B.live1`,
`withLive(B, M1, 'live1', 60)`, `liveBar(..., '1m')`; signals from closed candles only; `tests/nq1-desk.test.mjs` compares every forming-candle
record with the closed one).
**Never sent twice** (29 Nov 2026, pre-launch check): every live order's comment is `lv-obs <record id>`; each pass first adopts
any `lv-obs` position with no open record (an answer lost to a timeout, a pass cut off between order and record), puts it on its
stop (no known stop = closed, rule 1) and never sends that record again; one order failing is `error` and the others still go.
**The Live account page** (29 Nov 2026, owner: "set up the risk or edges ... a separate dashboard ... the accounts state and
statistics"): `live.html` at `/live` (owner only; Profile's live card links it). Reads `/api/live-settings` (`api/live-settings.js`,
owner session, same-origin POST; the account shown masked) and `/cdata/live/account.json` + `live/obsidian.json`. Controls: Pause
(no new trade), risk per market (Nasdaq, USD/JPY, USD/CAD, 0.05-3 %), gold (smallest size / off / a share up to 5 %), each Obsidian
rule on / off, the daily stop (5-50 %), the permanent stop line. Saved to council-data `owner/live-settings.json`; rules and limits
in ONE place, `api/_live-settings.js` (`clean`, `apply`), laid over config.json `live` by `council/owner-config.mjs` `readConfig`
(the owner's saved values win over the Trader's rules; a file that breaks a rule or does not parse changes nothing). Never settable
there: live.on, the account, live.only, live.from. Statistics: `council/live-account.mjs` now also reads the closing deals of 30 days
(`DEAL_LIST_REQ`, a read, added to the mirror's ALLOWED) into `live/account.json` `closed` (net after swap and commission); the page
joins them with `live/obsidian.json` by position: per rule trades, won, profit, R. Its log line no longer prints the balance.
Test: `tests/live-settings.test.mjs`.
**Pre-launch review fixes** (29 Nov 2026, an independent read of the live code): no new order from a desk file older than
`OBS.deskAge` 180 s (the tracker did not run); a record seen while paused or with its rule off is stored as `skip` and never sent
later; the day's start balance is read on every connected pass (it was read only at the day's first signal, so an overnight loss
could add to the daily stop); the owner's settings are checked field by field (one bad field no longer drops Pause). Known and left:
a lost `live/obsidian.json` (a run that fails its push) could let a record still inside its 15 min be sent again after the broker
already closed it (adoption only sees OPEN positions); overlapping rules (f1 / f2) open two positions on one signal, both counted in
the room. Test: `tests/live-obsidian.test.mjs`.
**Live account card** (27 Nov 2026, owner: "okey" to a card): `council/live-account.mjs` (council.yml every 2nd round, `timeout 40`) connects through `liveConnect` and sends only TRADER_REQ, RECONCILE_REQ and SYMBOLS_LIST_REQ (no order message, a test reads the file), writing council-data `live/account.json` (balance, the day's loss against the daily stop from `live/day.json`, open positions with stop / target, resting orders, `noStop`; login masked). `/cdata` serves `live/*` to the owner's session only (`api/data.js`; the council-data branch itself is still readable on GitHub while the repository is public). Profile card `#ms-pf-live` (`#ms-lv-css`, `#ms-lv-js`, owner only, read only): balance, today, room before the daily stop, open positions, the live trades of `live/nq.json` + `live/vb.json`. Test: `tests/live-account-card.test.mjs`.

## A member's approval is collected past the bot check (2 Dec 2026, owner: "carlos still not able to connect his ctrader account")
Carlos's approval was stored on the site (`?trade-status=carlos` approved), but the loop's `live-obsidian.mjs data members` logged
"the site answered 403" on every pass since 1 Dec: Cloudflare's Bot Fight Mode on the aureumdesk.co.uk zone challenges the GitHub
runner (security log: source `botFight`, user agent `aureum-council`), so the request never reached the Worker. The shared key was
right on both sides. `council/live.mjs` `siteGet` / `SITES`: `fetchMembers` and `fetchBox` ask the domain first and, when the answer
is not the site's own (not JSON, or `cf-mitigated`), or the request fails, the Worker's workers.dev address (same Worker, outside the
zone's bot check); the site's own JSON refusal is final. `SITE_ORIGIN`, when set, is the only address. Any other call the council
makes to the domain from a runner meets the same check: give it the same fallback, or use workers.dev. Not checked from a runner
(the build sandbox reaches neither Actions nor workers.dev). Test: `tests/live-member.test.mjs` (last test).
**View-only approvals are named** (2 Dec 2026, owner: "it can read his account only, but not place trades"): cTrader's account list
says what a token may do (`permissionScope`). `api/ctrader-link.js` `tradeCheck` asks at the member's approval: view only →
`ct=viewonly`, the allowed live account absent → `ct=noaccount`, neither stored (the page says what to do); the box records
`scope`; cTrader not reachable = as before. `council/live.mjs` `memberConnectFor` refuses a view-only list with a final error
that lands in `live/<member>/obsidian.json` `lastError`. Not checked against the real broker: whether cTrader keeps an older
view-only grant when trading is asked later (the suspected cause; the remedy on the page is to remove the app's access first).
**The trading answer stays on the trading card** (2 Dec 2026, owner: "after it doesn't login and asks him to log again but read
only"): back from cTrader, every `?ct=` answer opened the READ-ONLY link dialog (`#ctrader`), which asked for the password and
offered a view-only link, so a member who had just approved trading was led into a second, read-only grant. The trading button
now leaves `sessionStorage ms-tl-back`; with it (or `ct=trading` / `viewonly` / `noaccount`) the router goes to `#profile` and
`window.msTlBack` writes the answer on `#ms-pf-tl`; `#ms-tl-st` says "Connected for trading since …" from `?trade-status`.
**Connection check for a member's approval** (2 Dec 2026, owner: "check if carlos is connected now", "yes build it"): the loop
opened a member's account only when a fresh Obsidian signal was waiting, so an approval could sit unproven for hours.
`?trade-members` now carries each approval's time (`at`); `live-obsidian.mjs` `step({ approvedAt })` connects ONCE per approval with
no signal waiting, reads the account (TRADER_REQ only: no order, no start / day balance, no balance on the record) and writes
`live/<member>/obsidian.json` `check { at, ok, approvalAt, account, why? }`; a failed check is tried again after `CHECK_RETRY_S`
30 min. `memberConnectFor(who, tail, at)` drops a kept `tokens-<member>.json` whose `at` differs (a re-approval) and collects the
new one. The Profile's trading card shows the check's answer. Tests: `tests/live-member.test.mjs` (last two).

## Live Obsidian: the bot's own results, and a forward record (2 Dec 2026, owner: "the big losses was mine", "i want to improve the bot", "do all")
The owner trades the live account by hand as well. Of 145 closed deals on it, 27 were the bot's: net +$18.02, about +1.7R on
the risk each opened with (the desk booked the same 27 at −1.0R); the hand trades took the balance from about $915 to $4 on 1 Dec
and that tripped the bot's permanent stop. Four changes (`council/live-obsidian.mjs`, `tests/live-obsidian.test.mjs`):
- **Own results** `bookNets`: after a position closes, the broker's closing deals of that position id give the record `net`
  (gross + swap + commission) and `R` = net / `riskUsd`; a position closed for more volume than the bot sent is `byHand` (the
  −2.2R Nasdaq trade of 1 Dec 06:15 was one: its volume was doubled at the broker). At most `NET.tries` 6 reads a trade, within a
  day of its close; a pass connects for it. A failed read never stops a pass.
- **Owner rule `live-count-own`** (`config.live.count = 'own'`, `liveConfig` `count`): `totalGate(..., own)` reads the permanent
  stop as a LOSS BUDGET for the bot's own closed trades since the last resume (`ownBook`; an unread result counts as a full
  loss): budget = start − stopLine when the line is under the start, else start × stopAt. Hand trades never stop it for good;
  the daily stop still reads the balance and no trade may risk more than the balance holds. Members inherit it (budget = half
  their first balance). **The 1 Dec halt stays until `live.resume`.** Undo: a user rule deleting `live.count`.
- **Fill gap on record**: each order stores `gapR` (fill against the desk's entry in R, positive = worse) and `lateS`. On the 27
  trades: Nasdaq fills sat 12.6 points under the desk's entry on average (sd 9.3: the broker's price basis against OANDA, not
  lateness, median 22 s), +0.16R a trade worse on average; USD/CAD, USD/JPY and gold about zero. No cap was added: a market
  order's fill is not known before it is sent, and the stop and target already move with the fill.
- **Forward record** `research/edge/obsidian-forward` (pre-registered first): the desk's records of the eight rules live on
  2 Dec (g1 g2 g3 j1 j2 f1 l8 l9) from 3 Dec 2026, after a pre-set cost, read at 150 and 300 trades by the t of daily sums;
  `vb-forward.yml` writes council-data `research/forward/obsidian.json`. All thirteen rules failed their 2021-24 holdout: only
  this record, and the live account's own booked results, can say whether the set works. Test: `tests/obsidian-forward.test.mjs`.
Stop slippage seen: one Nasdaq stop filled 5.75 points past its level (−1.2R). Not changed: the Live account page still words the
stop line as a balance.
**Resumed (3 Dec 2026, owner: "resume the live account")**: owner rule `live-resume-2026-12-03` sets `live.resume` 2026-12-03T00:00Z,
after the 1 Dec halt, so the permanent stop no longer holds the owner's account; the bot's own loss budget ($100: start 200 x 0.5, the
stop line 250 being over the start) counts its closed trades from that time. The balance was $1.45 that day: every trade is skipped
("risk over the room") until the account is funded. The daily stop and every other lock are unchanged.
**No daily stop on a member's account (3 Dec 2026, owner: "obsidian must be always on to any account that is connected ctrader"; asked which stop, chose "Daily stop")**: `live-obsidian.mjs` reads `dayGate` for the owner's own account only (`gate.ok && !who`). A connected member account (live or demo) is still held by its own permanent stop (half its first balance, the bot's own trades), the owner's Pause and the owner's rules; every trade keeps its own stop. Test: `tests/live-member.test.mjs`.
**USD/JPY left Obsidian (3 Dec 2026, owner: "remove usdjpy from obsidian")**: `council/edge-desks-2.mjs` `OBS_MARKETS` = nas100, xau, usdcad (the j1 / j2 genomes stay in `OBS_AUTO` for the tests; the tracker drops the stored USD/JPY records on its next run); `council/live-obsidian.mjs` `SYMBOL` has no usdjpy, so no USD/JPY record is sent to the owner's or a member's account; the MT5 feed (`api/_eqx-bridge.js` `OBS.markets`) and the Live account page (`api/_live-settings.js` `RULES` / `MARKETS`; a stored j1 / j2 switch or USD/JPY risk is ignored, `GONE`) follow. A USD/JPY position already open keeps its own stop and target at the broker; with its desk record gone no time exit is applied. Said to the owner first: on the desk's 2026 records j1 and j2 had the fewest losing days of the thirteen rules (33 % and 27 % of their trading days) and were positive before costs.
**Obsidian upgrades (3 Dec 2026, owner: "All" to a list of eleven)**. `council/live-obsidian.mjs` (every account unless said): (1) **L8 / L9 on the forming candle**: `council/edge-desks-2.mjs` `obsidianLeads` reads `withLive(B, M5)`, so an M5 lead's fill is seen seconds after its candle opens (the engine reads every filter at the closed signal candle and only the entry candle's hour / weekday; M15 / M30 leads still wait for their built candle); the forming-candle test now takes the last three fills of EVERY rule (it used to take the last 40 of the list, all one rule's). (2) **One position a market and side** (`sameSide`): a record whose market already holds an open live position on its side is `skip`, never sent later. (3) **Time limit kept**: an Obsidian desk record carries `until` (`rec()`, kept by `mosha-desk.mjs` `clean`), stored on the live record; a position whose desk record is gone is closed `UNTIL_GRACE` 420 s after it. (4) **Sent before**: one read of the broker's order list of the last half hour (`PT.ORDER_LIST_REQ` 2175, a read, added to the mirror's `ALLOWED`: 15 messages) before any order; a record whose `lv-obs <id>` comment is on it is `skip`; a failed read changes nothing. **Not checked against the real broker** (the message number and the `order[].tradeData.comment` shape are cTrader's documented ones). (5) **Member day cap** (`dayOwnR`, `DAY_CAP_R` 3): a connected member account takes no new trade for the rest of the UTC day once the bot's own trades closed that day have lost 3R; hand trades, deposits and withdrawals never count; the owner's account keeps its balance daily stop. (6) **Losing run** (`losingRun`, `RUN_N` 3): three losing bot trades in a row on one market in a UTC day stop that market for the day. A result not read yet counts by the desk's result when known, else as a loss (`resultR`); a trade whose volume was added by hand is never counted. (7) **Phone alerts** (owner's account only; `openEvent` / `closeEvent` through `council/alerts.mjs` `sendAlerts`; needs `NTFY_TOPIC` or the Telegram pair, `COUNCIL_ALERTS=off` sends nothing; no money or volume in a message): one when a live trade opens, one when it closes with its R (sent once the broker's result is read). (8) **Live page**: the bot's figures leave out deals with no bot record behind them and bot positions added to by hand; a tile "Your own trades by hand (30 days)". (9) **Paper against live**: a closed live trade gets the desk's own `deskR` once its record has ended; the per-rule table shows live average, desk average and fill gap. (10) No rule was re-tuned: all thirteen failed 2021-24 and the forward record (from 3 Dec) is the judge. (11) **L12 / L13** on the desk, PAPER ONLY (`OBS_NEW`, `PAPER_ONLY`, the MT5 feed's `paperOnly`): A77 and A68 of `research/edge/auto6-leads-holdout`, which held up on 2021-24 (+0.090R, t 1.51; +0.070R, t 1.26: positive, not a pass), frozen genomes, not priced at the broker's ticks: never an edge. Constants (3R, 3 losses) are not on the Live account page. Tests: `tests/live-obsidian.test.mjs` (seven new), `tests/nq1-desk.test.mjs`.
**A member's own risk (3 Dec 2026, owner: "The account is 10K so risk 0.25% per trade")**: config.json `liveMembers.<member>.risk` (0.05-0.5 % of the balance; `council/live.mjs` `memberConfig` returns it, `live-obsidian.mjs` `memberRisk(r)` lays it over the members' flat 0.5 %, gold included; it can only lower the risk). Owner rule `live-member-vaz-risk-025` sets 0.25 % for the member vaz (every account that member connects). Test: `tests/live-member.test.mjs` (last).
**Broker symbol aliases (3 Dec 2026, owner: "NDXUSD is nasdaq")**: `live-obsidian.mjs` `ALIASES` / `symbolOf(names, mk)`: an account that does not offer `SYMBOL[mk]` is tried under the market's other names (nas100: NDXUSD), in the order sent, the test order and the test trade. Sizes, stops and targets come from that symbol's own specs and the fill. Not checked against that broker's NDXUSD (its price basis against the desk's is unknown; the 0.5R-from-entry guard reads the desk's price).
**A member's own settings: risk, strategies, news (3 Dec 2026, owner: "I would like the option to change risk strategy and news on my account"; chose every connected account, "The member, within my limits", "Also close open trades before news")**. Rules in ONE place, `api/_member-settings.js` (`clean`, `apply`, `newsAt`, `calEvents`): `risk` 0.05 % up to the member's ceiling (0.5 %, or the owner's lower `liveMembers.<m>.risk`), `rules` the member switched off (a rule the owner has off stays off), `news` off / pause / close. `api/member-settings.js` (routed in `cloudflare/src/worker.mjs`, `vercel.json`): GET / POST for the session's own account only (never the owner, never `perms.liveTrade: 'no'`), written to council-data `owner/member-settings/<member>.json` through `live-settings.js` `writeSettings` (now takes a path). `council/live-obsidian.mjs`: `memberSettings(dir, who)` laid over the member's pass after `memberRisk`; `newsEvents` = `council/events.mjs` tier 1 (CPI, jobs report, Fed statement, PCE; the schedule ends 31 Dec 2026) plus the same releases on `macro/cache.json` `cal`; inside 30 min before to 30 min after a release a record is stored as `skip` (never sent later), and with `close` the bot's open trades on that account are closed from 5 min before. One settings file a member covers every account that member connects. The owner's own account is unchanged (Live account page). A member can only narrow: never a higher risk, the owner's Pause, stops or account. Page: `#ms-tl-set` in the Profile trading card (`#ms-ms-css`, `#ms-ms-js`; nothing kept in the browser). Not checked against the real broker (the close before news uses the same close call as a record's end). Test: `tests/member-settings.test.mjs`.
**The check places one test order** (2 Dec 2026, owner, twice: "place a limit order just to test"): `testOrder` in
`live-obsidian.mjs`, run with a member's connection check, once per approval: ONE buy limit that cannot fill (the smallest volume
at HALF the market's last desk price, a stop under it, expiring 2 minutes on, label `lv-obs-test`), cancelled at once; a position
under that label is closed at once. `check.order { ok, cancelled, why }`; the Profile card says it. With no desk record of the
last 7 days no order is placed. A zero balance now reads "the account has no balance" (Carlos's account answered 0 at 20:30 UTC).
**Any member may connect a live account** (2 Dec 2026, owner: "and anyone can link his ctrader account aswell", "Any member, no
approval"): `api/ctrader-link.js` `tradeRule` = whose digits count: the owner's (`perms.liveTrade` digits), the built-in default
(Carlos), else the digits the member typed on their Profile (`start-trade { tail }`, kept in the site's store as
`trade-want-<member>`). `perms.liveTrade: 'no'` (Users page box "Not allowed to connect a live account") refuses; a stored `false`
(the dialog's old "empty") no longer refuses, and the dialog no longer writes it. The card `#ms-pf-tl` shows to every signed-in
member but the owner, with a digits field (`#ms-tl-dg`) when no digits are fixed. The approval still has to hold exactly one
live login ending in those digits (`ct=noaccount` otherwise), and the loop's list is "allowed AND approved" as before.
A check made before the test order existed gets its test order once (`needCheck`). Tests: `tests/live-member.test.mjs`.
**No digits to type** (2 Dec 2026, owner: "theres no need to put the digits of the account for ctrader"): the Profile card has no
digits field. A member whose account nobody fixed picks it by ticking exactly ONE live account on cTrader's page: at the approval
`tradeCheck` reads the approved live logins, one = its last four digits become the member's (`trade-want-<member>`, `by:
'approval'`; a later approval of another single account moves it), none or several = `ct=noaccount`, list unreadable =
`ct=failed` (nothing stored). The owner's fixed digits and Carlos's built-in ones are checked as before.
**One account, one member** (2 Dec 2026): the owner made a second site account (`carlosfx`) for Carlos with the same live login
(…0557); both were allowed and approved, so every signal would have gone to that account twice. `live-obsidian.mjs data members`
trades an account's digits for the FIRST member of the site's list only and logs the other as "not traded twice".
**Live, demo or both** (2 Dec 2026, owner: "Can be either live or demo account or both"): a member whose account nobody fixed may
tick live accounts, demo accounts or both on cTrader's page (`MAX_ACCOUNTS` 4; two of one kind with the same last four digits
are refused). `tradeCheck` returns `accounts`; the box and `trade-want-<member>` keep `accounts: [{ tail, live }]` (live first;
`tail` = the first). `?trade-members` passes them, `fetchMembers` gives the loop ONE ENTRY PER ACCOUNT (`demo`, and `sub` =
`<member>-<digits>[d]` for every account after the first: its own folder under `live/`); `memberConnectFor(..., { demo })`
connects a demo account on cTrader's demo server and takes exactly one account of that kind ending in the digits. The same
Obsidian rules, owner settings, stops and `CTRADER_LIVE=on` apply to each. The owner's fixed digits and Carlos's built-in ones
still mean that one LIVE account. The "traded once" guard keys on kind + digits. Tests: `tests/live-member.test.mjs` (last).
**The member's own accounts on the trading card, and a test trade button** (2 Dec 2026, owner: "it should show the acc data aswell as
soon login such balance which account open trades and pnl history, and a button to place a random test trade ... he can choose which
account"). `api/ctrader-link.js` (password-confirmed session, the member's own approval only): `{ action: 'trade-account' }` opens the
stored approval (`councilOpen`), reads each approved account at cTrader with read messages only (`readAccount`) and answers per account
`{ key (L|D + digits), tail, live, balance, equity, floating, open, orders, history (60), closedNet, closedN, check, test, asked }`;
never a login, an account id or a token; `light: true` skips the broker and returns the loop's results only. `{ action: 'trade-test',
account: key }` stores the time asked in `trade-test-<member>` (one an account a minute; only an account of the approval);
`?trade-members` hands it to the loop as `test` on that account, `fetchMembers` passes it, and `live-obsidian.mjs` `step({ testWant })`
runs the existing one-time `testTrade` (smallest size, a stop on the order, closed at once) once per time asked; the result is
`live/<sub>/obsidian.json` `testTrade`, read back by `trade-account`. Page: `#ms-tl-acc` in the card (`#ms-tl-css`; tiles, open trades,
closed trades of 30 days, "Place a test trade on this account" behind a styled confirm that names LIVE or demo, the result polled every
20 s for 6 minutes), "Show my accounts" for a device with no confirmed password; nothing kept in the browser. If the loop has since
refreshed the member's tokens, the site's read can fail ("could not be read just now") while trading still works. Not checked against
the real broker from the build sandbox. Test: `tests/live-member.test.mjs` (last).

## M1 on Obsidian: the structure-skill QM rule, paper (3 Dec 2026, owner: "Apply on obsidian and fill the calendar")
`council/edge-desks-2.mjs` `OBS_QM` = the auto-7 result that led the structure-skill search (`nas100|5m|qm2|w24|15m|al|||long|none|4`,
frozen genome): an M5 body CHoCH up (2 a side), the M15 body structure agrees, ATR in its busiest 30 %, a buy limit at the QM for 24
candles, stop past the head by 0.1 ATR, 4R, out after 4 candles; read by the engine's own `simulate7` inside `obsidianLeads`; kind
`obsidian-m1`. **Live from 3 Dec 2026** (owner: "Put it as edge aswell on obsidian and ready to go"): not in `PAPER_ONLY`, with its own switch on the Live account page (`api/_live-settings.js` RULES `m1`); the Nasdaq risk and every live lock apply. Found and shown
on the same 2025-26 years, before costs, buys only in a rising Nasdaq, not priced at the broker's ticks: a candidate, never an edge.

## Equinox check (4 Dec 2026, owner: "Check detailed I don't want no bugs, work on equinox see what we don't need")
- Clicked through all four desks (Obsidian, NQ2, Lyriac, DOM zone) in light and dark, desktop and phone: no script errors, no
  NaN / undefined text, no sideways overflow, every trade's chart opens and closes (Escape too).
- Fixed: the Obsidian text named two Nasdaq rules (it holds 19: gold g1-g3, Nasdaq f1, f2, m1, n2, q1-q3, L6, L8-L13, USD/CAD c1,
  c2); the NQ2 text left out the gold H1 8-swing break; a desk record's rule name was cut at 56 characters
  (`council/mosha-desk.mjs` `clean`, now 96; closed records keep the name they were booked with, so `assets/desk-trades.js`
  shows the longer name of the same rule when a stored one is its start); the DOM filter chip read "H1 DOM buy zone" for buys and
  sells, and Obsidian g1's chip took whichever target its newest trade had (`KN` names both).
- Measured for the owner's choice of what to drop (after costs with the desk's own cost table, 1 Jan 2026 to 4 Dec 2026, mostly
  replay on years the searches had read): DOM zone −451R over 8,661 trades (every market but gold below zero; gold +0.06R a
  trade); NQ2's l1 / l5 +0.05R / +0.03R a trade (t 0.3 / 0.2); Lyriac's gotobi fade −0.13R a trade; the gold breakout (t1) is the
  same 182 trades on NQ2 and on Lyriac; Obsidian's 19 rules all above zero after costs (t 1.4-3.8). Nothing was removed that day.
- **The cut (4 Dec 2026, owner: "Do what you think it's the best" over that list).** DOM zone keeps gold only: the desk
  (`DOM_DESK_MARKETS`) and the demo job (`council/dom-demo.mjs` `DESK_MARKETS`) arm gold alone; an order or position the job
  already holds on another market is still managed (an order expires at `expiresAt`), and `buildDesk` drops the stored records of
  the markets that left. The gold breakout is Lyriac's alone (no `nq2-t1` records). The gotobi fade left Lyriac, and
  `council/gotobi.mjs` opens nothing new unless `config.gotobi.on` is true (a record already open is still closed at 06:00 as
  before); `gotobiTrades` stays for the tests and studies. `assets/desk-trades.js` hides the stored `nq2-t1` / `lyriac-gotobi`
  records and DOM rows of other markets until the tracker rewrites the files. **Kept on purpose:** NQ2's l1 and l5. The same
  job (`council/nq-demo.mjs --live`) trades them on the owner's live account, and a live rule changes only on the owner's own word
  (rule 3).

## The council is Obsidian (4 Dec 2026, owner: "the council will now be the obsidian"; owner-decisions item 66)
- `council/shadow-cut.mjs` `dropNewCouncil`: with `config.councilObsidian.on` every NEW record a Trader block pushed this round is
  taken out of `trades.json` before it is written (live or shadow), so no mirror copy, alert or order follows it; records on file run
  to their exits with their stops (`snapshot.councilObsidian.dropped`). Owner rule `council-is-obsidian` turns it on (from = the time
  the rule first applied). `research.json` is untouched.
- `council/live-obsidian.mjs` mode `council` (`councilConfig`, `COUNCIL`): the Obsidian bot on the council's demo account
  (`CTRADER_ACCOUNT_ID`), through `gotobi.mjs` `connect` (demo server, refuses a live account), `memberRisk(0.005)`, the owner's rule
  switches (Live page) but not his Pause, no daily stop, no alerts, records filled after `councilObsidian.from` only, files
  `live/_council/` (a leading underscore: no site username can collide). No `CTRADER_LIVE` needed. council.yml runs it in the
  Obsidian watcher after the members' pass. The mirror leaves its `lv-obs` positions alone (it touches only its own label).
- Desk: perm key `obsidian` (`MS_PERM_KEYS`, `api/users.js` `PERM_KEYS`; defaults off for viewer and reviewer, on for the owner);
  view `#obsidian` (`#v-obsidian`, drawn by `renderEdgeDesk('obsidian')` after `msDeskLoad`); the nav's Council entries became
  Obsidian, Council stays as `.obs-not` for an account without the switch and through Home's links; `#ms-obs-js` reads
  `obsidian/desk.json` for an allowed account and hands Home `MS_OBS_CLOSED` (forward records only, `src: 'live'`). Equinox removes
  the Obsidian tab and view for a member without `perms.obsidian === true`. Test: `tests/council-obsidian.test.mjs`.
- Not checked against the broker from the build sandbox: the first council demo order will show in the loop's log as
  "council obsidian (demo): …".

## Obsidian, trades only (5 Dec 2026, owner: "Regarding obsidian I don't want which strategy is being used or marks on the charts of the strategy, the can see only trades ( only the ones i choose can see it )"; owner-decisions item 67)
- **Server** (`api/data.js` + `api/_obscut.js`): the owner reads every Obsidian file whole. A member with `perms.obsidian === true`
  reads `obsidian/desk.json` cut: each record keeps market, side, t, entry, stop, r0, target, status, R, endT, exit, float, mfe, src;
  the id becomes `o` + 14 characters of an HMAC with the session key (the stored id carried the rule, `usdcad:obsidian-c1-…`);
  kind = `obsidian`; the file keeps v, desk, at, since, through, markets and says `trades: true` (no note, counts, read, feed or
  detail index). Every other Obsidian file (`obsidian/detail/*`, `research/forward/obsidian.json`) and every request of a member
  without the switch answers 404. ETag variant `o`. A file the cut cannot parse is a 503, never the whole file.
- **Pages**: `assets/desk-trades.js` and `assets/desk-live.js` draw a `trades: true` file as trades only (`tradeOnly` / TRADES_ONLY):
  label "Obsidian" is not shown, no rule chips, no Log button, no marks, no day-log reads, the table's last column is "Result".
  The owner's whole file draws as before (rule chips, logs, marks). The desk entry's rule description and the `obsidian-g1` chip name
  left the public script; "What this is" says only what the trades are.
- **Home** keeps Obsidian's forward record as its headline (`msObsClosed` reads only results).
- **Not covered**: the repository is public (council-data and the rules' code can be read on GitHub; item 32), and the MT5 feed
  (`/api/eqx-bridge?feed=obsidian`) still carries rule codes in `desk` and `id` and is gated by "not refused for live trading"
  (item 67 lists the options; changing it touches `mt5/ObsidianBridge.mq5`'s order handling).
- Test: `tests/obsidian-trades-only.test.mjs` (owner whole, allowed member cut with no rule words, others 404 / 401, the scripts).
  Checked in a browser with the real desk file through the cut: 30 rows, no rule words, no Log or rule buttons; the owner's view
  keeps 20 rule chips and the logs.

## The Equinox page is gone (5 Dec 2026)
Owner: "Drop equinox and leave obsidian for the normal users"; asked who sees Obsidian, chose "Keep your switch"; asked about the jobs,
chose "Remove the page only".
- Removed: `equinox.html`, `scripts/equinox-page.mjs` (and its line in `scripts/build.sh`), `out/equinox.html`, and the Equinox link in
  the header switch of the Desk, Macro desk, ChronosTrade, Edge lab and Live pages. `/equinox` and `/equinox.html` rewrite to the Desk
  (`vercel.json`), so old links and installed shortcuts land somewhere.
- Kept: Obsidian on the Desk (`#obsidian`), trades only for a member with `perms.obsidian`, everything for the owner (item 67); the
  trackers of NQ2, Lyriac and DOM zone (`council/edge-desks-2.mjs`) and their demo jobs; `assets/desk-trades.js` / `desk-live.js`
  keep their entries (the Desk's Obsidian view uses them; the others draw nowhere now). `/api/eqx-bridge` (the Obsidian MT5 feed)
  keeps its name.

## Less risk on the jumpier systems, demo accounts (5 Dec 2026)
Owner: "do the 3" (cut the risk per trade; try "less risk on jumpier systems" on a demo account), then chose the halfway cut with
members' accounts unchanged. `research/edge/systems-book-sizing` found that the risk per trade, not any entry or exit lever, drives
the drawdown, and that inverse-volatility weights chosen on 2024-01 to 2025-06 gave the best return per drawdown on the unseen
months (not significant). Owner rule `demo-risk-cut` (`council/trader.mjs`), one weight = 0.5 % a trade, demo jobs only:
- the council's Obsidian copy (`councilObsidian`): gold 0.38 % (`goldRisk`), Nasdaq 0.30 % (`riskBy.nas100`), other markets 0.5 %;
  `councilConfig` in `council/live-obsidian.mjs` now reads `goldRisk` / `riskBy`, each held to 0.05 % - 0.5 %;
- the breakout demo job (`vb`) 0.75 %, the Nasdaq demo job (`nq`) 0.37 %;
- the DOM zone demo job (`dom`) 0.25 %, the owner's halfway cut (its weight alone would give 0.10 %).
Unchanged: the live account (its risk is the owner's `owner/live-settings.json`, set on the Live page: Nasdaq 0.5 %, gold at the
broker's smallest size; the halfway cut there is the owner's own setting, Nasdaq 0.25 %), members' accounts (0.5 %, the owner's
rule; vaz 0.25 %). Every order keeps its stop. Test: `tests/council-obsidian.test.mjs` (the shares, their cap, a Nasdaq order sized
at 0.3 %).

## Demo results measured right: planned risk and the broker's own exits (6 Dec 2026)
Found while checking the demo records against the backtests (owner: "keep improving it"). Reporting only: no order, stop or rule changed.
- **R against the planned risk.** `council/dom-demo.mjs` measured R from the fill to the stop. On 4 Dec at 13:30 UTC (a US release)
  a USD/JPY buy limit was gapped through and filled 0.4 pips above its stop; the broker dropped the stop and the guard closed the
  position at once (rule 1 worked), but the record said -76.75R. Against the risk the order was sized on (limit to stop) it is
  -2.46R. `Rof` now divides by entry to stop, and `rebaseR` measures each closed record again once (old figure kept as `rWas`,
  `rBase: 'planned'`). `council/vb-demo.mjs` `R1` likewise divides by the planned risk `D`. DOM's demo total moved from +65.9R to
  +136.2R over 89 measured trades (USD/JPY from -55.4R to +17.9R).
- **The broker's exit.** 98 of the 187 closed DOM demo records had no exit ("neither level on the H1 candles yet"), and the other 89
  an exit inferred from another feed's H1 candles: 71 targets against 11 stops, too good for a 2R target with a tight stop, because a
  stop the broker's price touches is often not seen on the other feed. The comment that the deal list was not allowed was out of date
  (`DEAL_LIST_REQ` is on the mirror's list), so step 1b now reads the account's deal list (last 30 days, 7-day pieces) and gives each
  closed record the broker's own closing price (`exitFrom: 'broker'`, the inferred one kept as `exitWas`). Until that has run, read the
  DOM demo record as an upper bound; the forward record (`council/forward.mjs`) reads the same R.
- **The live account against the desk (same day).** Each live Obsidian trade with a position id (`live/obsidian.json`) matched to the
  broker's closing deal (`live/account.json` `closed`), R from prices only (fill to stop, as the live bot sizes it): 27 trades from
  30 Nov to 4 Dec, live +3.4R against the desk's paper -1.5R for the same signals; 23 of 26 with a desk result end on the same side
  (Nasdaq 16 of 17). The three that differ closed early in profit live while the desk's paper trade went on to its stop. Live
  execution is not a drag on these 27; too few to say more.
- **The same for the VB and Nasdaq demo jobs (same day).** `closesOf` / `dealCloses` moved to `council/ctrader-mirror.mjs` (read only,
  7-day pieces). `council/vb-demo.mjs` gives a record booked at its stop price ("stopped at the broker") the broker's own close, so the
  stop's slippage is in its R (`vbBrokerExit`); `council/nq-demo.mjs` does the same for exits inferred from the H1 candles
  (`nqBrokerExit`; 5 records then). Each keeps the earlier exit as `exitWas`. Tests in the three jobs' test files.

## The Live page in words (6 Dec 2026)
Display only; no order, stop or live-trading code changed. `live.html` showed times in the browser's own order ("12/4/2026,
8:45:08 PM"), a raw stamp inside a skip reason ("stopped for good on 2026-12-01T15:30:35.000Z", then cut at 60 characters), market
codes ("usdcad", "nas100", "xau"), a rule with no name as "j2 ·", and the stop-for-good tile as "Room before the $600.00 stop:
−$598.90" when the balance was already under the line.
- Times: `stamp()` writes "4 Dec 2026, 20:45 UTC" (the account read, positions, every live order, the Nasdaq and breakout jobs);
  "Updated 15:36 UTC" in the header. `words()` rewrites an ISO stamp inside a reason before it is shortened; `cut()` ends a long
  reason at a word with "…" (the whole reason, in words, is its tooltip).
- Markets by name (`mkt()`: the settings' market names, then a short list, then the code). A rule with no name shows its id alone.
- The tile reads "Under the $600.00 stop by $598.90" (red) when the balance is under the line; "Room before the … stop" otherwise.
- The helpers sit between `// @live-words (` and `// @live-words end`; `tests/live-settings.test.mjs` runs them.
- **Phone header** (same day): the site switch was hidden under 761 px, so the logo was the only way to another page. It stays now
  and shows the side pages' phone places (Desk, Charts, Macro, ChronosTrade; the page's own Live item leaves it, the h1 names the
  page); the crumb, the page name, the "Updated" time and Refresh's word give way (Refresh keeps an icon and its label).

## The Live page reads the rules' descriptions at run time (6 Dec 2026)
`live.html` held a table of the Obsidian rules' descriptions (`RULE_NAME`), so the public page source and `out/live.html` carried
them, against "Never put an Obsidian rule's name or description in a page or asset". The table is gone. The owner's page reads
the descriptions at run time from `obsidian/desk.json` (each record's `label`, the newest per rule), which `/cdata` gives whole to
the owner only. A member gets the cut file (`trades: true`, no labels) and anyone else gets nothing; the page itself opens only after
`/api/live-settings` accepted the owner. A rule with no description there reads "Rule <id>". The file is read once per page load,
together with the live files. Test: `tests/live-settings.test.mjs` reads the old descriptions from the git history of the removed
block (none is written in the test) and checks that `live.html`, `assets/` and `out/` hold none of them. A shallow clone has no such
history, so there only the structural checks run (no `RULE_NAME`, no id-to-timeframe table).
- **Phone** (≤640 px): the four tables (open positions, rules, every live order, the Nasdaq and breakout jobs) stand as rows of
  label / value lines. The labels come from each table's header row (`cells()`, a MutationObserver sets `data-l`). Nothing scrolls sideways.
- **No first balance yet**: "Today" and "Room before the daily stop" read "Not yet", with "waits for the UTC day's first balance" /
  "set from the day's first balance" (or "Not set" without a daily stop), instead of "—".
Display only; no order, trading or stop code changed.

## The Live page draws first, the rules' descriptions come later (6 Dec 2026)
The run-time read of `obsidian/desk.json` (section above) sat inside the page's first `Promise.all`, so the Live page waited for a
2 MB file before it drew anything. Now the page draws from the live files alone, with "Rule <id>" on every rule. It then reads the
desk file in the background and puts the descriptions into each `[data-rn]` label in place. Nothing is re-drawn, so an unsaved form
keeps its edits. The id → description map is kept in sessionStorage (`mxLiveRuleNames`, read and written in try/catch) for the
tab's life: a reload in the same tab reads no file. A blocked storage reads the file as before. A cut file (`trades: true`) gives no
names, and the read is tried again at the next refresh. `/cdata`'s access rules are unchanged and no endpoint was added. A slim,
owner-only id → description file written by the council would remove the 2 MB read altogether. That is not built: it needs a
writer in the council and a `/cdata` rule, both outside a display change. Test: `tests/live-settings.test.mjs`, "the Live page draws
before the rules' descriptions arrive…".

## The Live page on a phone: the newest 10 orders (6 Dec 2026)
At 390 px the Live page ran to about 24,000 px: "Every live order" (up to 100) and the jobs list (up to 60) stood as rows of seven
label / value lines each. At 640 px and narrower each list now shows its newest 10. A button under it ("Show all 89 orders" /
"Show the newest 10 orders", `aria-expanded`) shows the rest, and the 60-second refresh keeps that choice (`capRows`). Measured
with the live files: 7,881 px. Wider screens are unchanged. Display only. Test: `tests/live-settings.test.mjs`, "the Live page
on a phone shows the newest 10…".

## The Live page: an order that never reached the broker is one line (6 Dec 2026)
Of the 89 orders in "Every live order", 62 never reached the broker (61 skipped, 1 error). Each stood as seven cells ending in
"Risk —" and "Result —", seven label lines on a phone. Such an order (no position, no risk share, no result) is now one line: its
time, rule id, market and side, then the status in words ("Skipped", "Error") and its reason. A filled order keeps its seven cells,
Risk and Result, and its status in words ("Closed at the broker" for `closed-broker`, the code's own phrase). The jobs list does the
same for a day with no fill, no stop and no result ("Missed: no order was placed …"). The page still reads only `live/*.json` and
the owner's `obsidian/desk.json`, after the owner check. On a phone the page is now 6,433 px, down from 7,881. Display only.
Test: `tests/live-settings.test.mjs`, "the Live page: an order or job day that never reached the broker is one line…".

## The Live page: the account at a glance (6 Dec 2026)
Under the title, before the explainer, one strip (`#glance`) answers the four first questions in words: **Bot** (Trading, Off,
Paused, Stopped when the balance is at or under the stop line, Stopped for today at the daily stop), **Today** (the result since
the UTC day's first balance, or "Not yet"), **Open** (the number of positions, and how many have no stop) and **Last fill** ("5
days ago"; the date in its tooltip; a skipped order is not a fill). No rule id, account number or position id goes into it. On a
phone it is a two-column block, above the fold at 390 x 844 (133-244 px); on a wide screen one row of pills. It reads only what
the page already has (`renderGlance`, from `renderState`); the state colour is the page's own buy / sell ink. With the live files
on 6 Dec it says "Stopped" (balance $1.10, stop $600), "Not yet", "None", "5 days ago". Display only.
Test: `tests/live-settings.test.mjs`, "the Live page: the account at a glance…".

## The Live page on a phone: words in place of dashes, short dates, dollars in the bot's reasons (6 Dec 2026)
Checked at 390 px (and 1366 px, light and dark): no card overflows the screen and no text is clipped. What changed:
- A card no longer shows a lone "—": a position with no target says "None"; an order with no recorded risk "Not recorded" and,
  not closed yet, "Not closed yet"; a job with no fill "No fill", "None" and "No trade"; the Statistics tiles "None yet"; the
  rules table "Not on the desk" and "Not measured" (desk average, fill gap); a missing stop line "No stop set".
- Dates of this year drop the year: "4 Dec, 20:45 UTC" (another year keeps it).
- The bot's reasons give amounts in dollars: "the trade would risk $24.11", "the balance $4.11".
Thousands separators and true minus signs were already right (`money`). Display only.
Test: `tests/live-settings.test.mjs`, "the Live page in words…".

## The test trade is EUR/USD (9 Dec 2026, owner: "instead of nasdaq use eurusd because of fees")
`testTrade` in `council/live-obsidian.mjs` (the Profile's "Place a test trade on this account") buys the smallest EUR/USD size with a
fixed 30-pip stop on the order (`TEST_MARKET`; no desk price is needed) and closes it at once; it no longer prefers the Nasdaq. An
account that does not offer EUR/USD says so and nothing is traded. The connection check's resting limit order (`testOrder`) is unchanged:
it never fills.

## Obsidian V3 trades the owner's demo accounts by itself (22 Dec 2026, owner: "Just focus on v3 working")
A market job on GitHub decides at each 5-minute opening and the site sends the order on the demo accounts turned on at the Live page
(0.25 % a trade, stop and target on the order, the trade's time limit kept by the site). Demo only. How it works, when an account can
be turned on and what is not proven yet: `docs/obsidian-v3-demo.md`.

## V3 on the Live page: what it did, and a small-account notice (22 Dec 2026, owner: "Keep improving our system and strategy")
- "What V3 did" on the Live page lists the trades V3 took, the signals it skipped and why, and the last check
  (`council/obsidian-v3-record.mjs`); the owner gets one notice when the market job goes silent and one when it is back.
- **Small account**: turning V3 on now says at once when the account is too small, with the balance it needs. The guide is the broker's
  smallest order x a wide stop of 2026 ($45 gold, 92 points Nasdaq) / 0.25 % risk (`v3BalanceNeeded` in `api/ctrader-link.js`);
  accounts in dollars only, nothing is guessed for others. The order desk's own sizing is unchanged and still decides.

## V3 says which connection step failed (22 Dec 2026)
All three demo accounts answered `demo-connection-unavailable` with no cause. The check on the Live page now adds the step and the
broker's error code (`demo-connection-unavailable:app-login:CH_...`, `:symbols:timeout`, `:no-trading-approval`): fixed words only, no
message, account or key (`council/obsidian-v3-ctrader-transport.mjs` `STEP_OF`). The skipped signals and the job's log keep the plain reason.
Its first answer, the same day at 13:30 UTC: `app-login:refused` on all three accounts. cTrader answers the app login with no payload and the
V3 transport took that for a refusal (the other cTrader jobs read `payload || {}`). Only that one answer may now be empty.

## The Live page's strong look (22 Dec 2026)
Owner: "Improve the design of Live", then "Thats too weak that design". Only the look and the order of the cards changed; no control, setting or
order path did.
- The page has no palette of its own any more: `--lc-*` in `live.html` name roles over the site's tokens, so it follows theme and tint.
- Overview: the balance stands large on a solid block of the accent, with the 30-day closed curve in it; the chosen account has the same colour.
- Accounts & orders: Obsidian V3's switches come first, a card an account, filled by state (`data-state` ready / fix / wait / off, from the
  last connection check); the header says how many are not connected.
- The section menu is a full-width tab row; on a phone a trade is one short block, three facts a line.
- The account cards' group name sits on a wrapper: a button straight inside a `role="group"` gets the site's white segment look (`soft.css`).
- Then ("Good but still can do better"): the Overview draws the trading. `positionItem` shows a position as a bar from stop to entry to target
  (no bar when the stop is no longer on the losing side; "No stop" in red); `drawCloseBars` shows the recent closing fills, up for a win and down for a loss;
  `readCurve` names the day and total under the pointer; `paintV3Now` puts each V3 account's state on the first screen, from the same data as the switches.
- Then nine more ("Improve desing and layout ,Do all them"): **All accounts** is the first view (`obsidian-v3-all`: `liveStream` with `detail`, one read-only stream while the
  Overview is on the screen; accounts leave the server as page keys). Demo and real money, and two currencies, are never added together; an unknown figure
  shows as unavailable. "If every stop is hit" is the open result moved from the price now to each stop (`_ct-live.js atStop`). One account's view adds a
  30-day calendar, the result by market / weekday / hour (UTC), and a trade on its chart (`openTradeChart`; cTrader keeps no stop or target of a closed trade).
- **V3 notices to the owner** (bell and email, `newEvents` in `council/obsidian-v3-record.mjs`, the Worker's ten-minute timer): a trade opened or closed, a signal
  skipped, an account lost (two looks in a row) or back. Each once, in one message a look; the first look only remembers. No rule name, no account number.

## V3 order speed, and the Original on demo accounts (22 Dec 2026, owner: "Make sure the orders are being filled quickly", "Original should be available to turn on", "Must leave in 1 second")
**V3 speed.** The second is counted from the market's first price of the new candle, not from the clock: that first price can itself
come a second or more after the opening. In 124 earlier openings the decision came at a median 2.65 s after the opening (p90 3.6 s) and
15 % were given up because the last look was at 3.4 s.
- The job looks for the first price every 0.2 s (0.4 s after 5 s) until 13.4 s; the opening window is 20 s, an order must still leave
  6 s before its end (`council/obsidian-v3-timing.mjs`).
- The closed candles are worked out while waiting. `prepKept` (`research/edge/auto-researcher/engine.mjs`) keeps a series' indicators
  while its candles are the same; anything changed is worked out in full. **The forming candle's row stays empty**: no rule may read it.
  A first version lost entries on the half hour; `tests/obsidian-v3-kept-series.test.mjs` compares each step with a full read.
- The order desk starts the second account read while the claim is written. The last switch read before an order is always fresh.
- Every order records its times (table `obsidian_v3_speed`); the Live page shows "sent x s after the first price".
**Not yet measured on a real order**: no V3 order had been sent when this was written.

**The Original on a demo account.** Each linked demo account has its own switch on the Live page (`obsidian-original-set`, D1 table
`obsidian_original_switches`, `api/_obsidian-original-switches.js`). `council/live-obsidian.mjs data original` reads the list from
`?trade-original` and trades each account with the runner's own rules at 0.5 % a trade, the smallest volume when that share is under it.
- Demo server and demo accounts only, checked at the switch and again at each connection; `CTRADER_LIVE` plays no part.
- One strategy an account: V3 and the Original refuse each other. The council's own demo account is refused (it trades it already).
- Off, or Stop All: no new trade; open ones are still guarded and closed with their record. Only signals after the switch count.
- The loop gets the approval sealed and without its refresh token, and never writes it. Folders `live/original-<hash>/` hold no digits.
- Its orders still wait for the loop's desk read (every 10 s or so): 37 earlier orders left a median 39 s after the signal. The four
  passes now start together after that read, so no account waits for another; one second needs the V3 path, which it does not use.

## Obsidian evolves by itself, up to demo (22 Dec 2026, owner: "something that allow self evolution", "yes auto up to demo"; owner-decisions item 70)
- `council/evolve.mjs` (every 3rd round, sends no order) with the locked `council/evolve-rules.mjs`; the test is fixed in
  `research/edge/obsidian-evolve/PREREGISTRATION.md`. Files: council-data `obsidian/evolve/log-<month>.json` (each forward trade with VIX,
  trend, volatility, session, news, cost and other open trades at its entry) and `state.json` (version in force, history, running
  tests, graveyard, what it learned, where the money goes). Owner only on the site, like every Obsidian file but the cut desk.
- `council/live-obsidian.mjs`, mode `council` only: a trade the version in force leaves out is booked as skipped. A missing or broken file
  skips nothing. The live, member and Original demo passes never read it: an Original demo account trades the desk unchanged.
- **Why forward trades only**: on 22 Dec 2026 the desk's 2026 replay read +0.245R a trade after costs and its 338 forward trades -0.054R.
- **Why t 3 on 60 trades**: t 2.5 on 40 let 3.5 % of worthless ideas through (many -1R, a few large wins); t 3 on 60 about 1.6 %.
- Not covered: V3 (its trades are in the site's database, not in council-data; its own rule: judge on trades after 22 Dec 2026 only).
- Test: `tests/evolve.test.mjs`.

## The Evolution tab (22 Dec 2026, owner: "build the Evolution page on the Desk")
Fourth tab of the Obsidian view, `#obsidian/evolve`, the owner's alone (the files answer 404 to anyone else; a member's page does not load
the script). `assets/ms-evolve.js` + `.css`, loaded when first opened (template `#ms-evolve-src`); mounted in `assets/desk-trades.js`.
- Shows: the loop with what is at each step, the ideas being tested and how far, versions, graveyard, the result by group and market, and the
  trade log with the market at each entry. Read again every two minutes while open. No rule is named in the files: names come from the data.
- **Two controls** (`api/evolve.js`, saved to council-data `owner/evolve.json`, laid over config `evolve` by `council/owner-config.mjs`):
  *Pause* (nothing suggested, tested or left out; the log goes on) and *Go back one version* (the bot trades the desk unchanged from its next
  pass; the engine books the new version and buries the idea at its next check). Neither can promote, suggest or change the test.
- Test: `tests/evolve-page.test.mjs`.

## Settings saved on the site reach the council, and a risk for each demo account (22 Dec 2026, owner: "Live i need to be able to save settings of the risk")
**Why no save ever arrived**: the pages wrote to council-data with a GitHub token the site never had; every settings commit on record was made
by hand. Four pages shared it: Live risk, demo settings, members' own settings and the Evolution tab.
- `api/_owner-store.js` keeps them in the site's database (D1 `owner_settings`). `council/owner-pull.mjs` runs beside the Obsidian passes, asks
  `api/ctrader-link.js` `?owner-settings` (the council's own key) every 25 s and writes the same council-data files when the site's copy is
  newer. A site that does not answer changes nothing. A newer change made by hand in council-data still wins.
- **Risk per demo account** (`api/_obsidian-risk.js`, D1 `obsidian_account_risk`, action `obsidian-risk-set`): V3 and Original apart, 0.05 % to 0.5 % a
  trade, the ceiling both runners already had. Real money stays in "Live risk". Saving never turns an account on. V3 already on: it stays on
  from the same moment, and an order being prepared with the old risk stands down (`setRisk` moves the control number).
- Original still sends the broker's smallest size when the share is under it, so on a small account the real risk can be higher.
- Tests: `tests/live-risk-save.test.mjs`.

## Several strategies on one demo account: V3, Original and the breakouts together (22 Dec 2026, owner: "Add the breakouts", "and V3 and Original together"; item 71)
Live page, Accounts & orders: each linked DEMO account has a switch and a saved risk for V3, Obsidian Original and the gold and USD/JPY
breakouts, in any combination. Real money is unchanged.
- **V3 and Original take many of the same trades** (`research/edge/v3-original-match`: all 350 V3 trades of 2026 are in the Original's record),
  so together those trades are up to double the size. It is not a second edge; the dialog and the page say so.
- **Breakouts**: `council/vb-demo.mjs data --linked`, the studies' rule unchanged, files `live/breakout-<ref>/vb.json` (no account number, no
  balance). Switched on during a day it starts at the next 00:00 UTC. Switched off: resting orders are cancelled, an open trade keeps its
  stop and its 21:00 exit. Under the broker's smallest size the smallest is used while a stop-out costs at most 1 % (as before).
- **Whose trade is it?** (`council/order-kind.mjs`) No order carries a mark, but the broker keeps the order's type: V3 sends market-range orders,
  the Original market orders, the breakouts stop orders. It is read when an answer was lost, and in the Original's "sent before?" check.
  V3's lost order beside a plain market order of the same size, side and seconds is left undecided for a day, never guessed.
- V3's "nothing open on this market" check is lifted only where another of these strategies has a switch row; elsewhere it stands.
- **A net account** (one position a market) is refused for sharing: two bots would share one stop.
- A deal list that does not answer no longer lets the breakout job book a trade as over (all modes): a filled one would have lost its exit.
- Not verified at the broker: that cTrader's order list returns the type as sent. If it does not say, nothing is adopted wrongly by V3's
  exact position ids; only a lost answer is affected. Tests: `tests/vb-linked.test.mjs`, the V3 order desk and live Obsidian tests.

## The Obsidian page opens on its forward record (23 Dec 2026)
- `#obsidian` opened on "Both": +1,646R over 6,083 closed trades, t 9.45, "clearly positive". 5,701 of them are replay (worked out afterwards; +1,660R). The forward trades alone, 30 Nov to
  23 Dec 2026: n 382, −13.0R before costs, −0.03R a trade, t −0.41: not clear of zero.
- The page opens on Live. With replay rows in the list, "Can it be judged?" says No and how many are replay. Both and Replay are one tap away, unchanged.
- An open trade's bar ends at its own target (a 2R target was drawn on a bar labelled "target +3R"). All desks.

## The Live page keeps the bot's record after 30 days, and says when cTrader stopped answering (23 Dec 2026)
- `council/live-account.mjs` asks the broker for 30 days of closing deals. A bot trade older than that would have left the bot's results and read "Not closed yet" in the order list (the first ones close 30 days ago on 30 Dec 2026). The writer now keeps the closing deals of the bot's own positions (`keepClosed`, the ids of `live/obsidian.json`) from the snapshot before, for the same account only. Hand trades keep their 30 days.
- A position closed in parts counted its last part only; its result is now the sum, and it is one trade in the count of hand trades.
- "Today" and the room before the daily stop used the last day on file; they need today's (UTC) first balance now, on the Live page and on the Profile's card.
- After 90 minutes without a read the page says "No answer from cTrader" instead of "Trading", with the time of the last read.
- Display and the snapshot only: no order, stop, gate or setting changed. Tests: `tests/live-record.test.mjs`.

## Open question: cTrader's conversion fee is not in our results (23 Dec 2026)
- Read on 23 Dec 2026, nothing changed. A closing deal carries `grossProfit`, `swap`, `commission` and, when the market is quoted in another currency than the account's, an optional `pnlConversionFee`. Every place that adds up a closed trade uses the first three only (`api/ctrader-link.js`, `api/_ct-live.js`, `council/live-account.mjs`, `council/live-obsidian.mjs`, `council/obsidian-v3-order-desk.mjs`), so on such an account results may read slightly better than the balance shows.
- The fee's sign and whether `grossProfit` already holds it are not in the documentation. Check once the new cTrader app is approved: compare the `balance` of two closing deals in a row on a demo account with the sum of the three fields, then decide.

## The Live page: closed trades whole, the demo check's last sentence (23 Dec 2026)
- The account view and the Live journal sent at most 1,000 closed trades to the page while the total counted all of them; the calendar and the breakdown could then disagree with it. The read is bounded already (`readAccount`), so nothing is cut a second time.
- `council/live-account.mjs`: a week of deals the broker did not answer for made the older trades vanish from the snapshot. `closedFrom` now marks how far back was read, and `keepClosed` fills the gap from the snapshot before (same account, 30 days).
- The check of a demo account always ended with "V3 automatic routing is still off". It now says whether V3 is on or off for that account.

## The Live page: Pause works whatever is typed (23 Dec 2026)
- Pause sent the whole risk form. With a field empty or out of range the server refused it, so the bot kept trading; with a valid unsaved field, that change was saved with the pause. `savePause` now sends the last saved settings with only `paused` changed, keeps what is typed, and a failure reads "the bot is NOT paused". Save takes the pause from the saved settings, never from an old form.
- One refresh that failed took the whole page away (it refreshes every minute). It stays now and says so under the title; a lost sign-in still closes it. A file missed once keeps its last reading; the account's own "last read" line still says how old it is.
- The limits in the server's messages are in per cent, as on the page.

## Evolution tab: the switch as saved (23 Dec 2026)
- After Pause, the two-minute refresh read `on` from the loop's own file, which follows up to about 35 minutes later: the text said the desk was trading beside a Resume button. The saved switch wins now, and a refresh that began before a save is dropped.
- A rolled-back idea's result was the saving, so trades that MADE money read as a minus. It says "they made +0.20R each" or "leaving them out saved +0.10R each".
- A month's log that could not be read showed "No trade logged". It keeps the last list, or says it could not be read.
- The redraw no longer closes the opened list of failed filters or scrolls the trade log back. Judging, limits and the demo account's behaviour are unchanged.

## Saved settings are never lost to a failed read or a switched-off strategy (23 Dec 2026)
- A member's own "off" for a strategy that was also off for everyone was dropped at the member's next save (the box is disabled, so it was not sent). When the owner switched the strategy on again, that member's live account would have traded it. `api/member-settings.js` keeps the stored choice of any strategy not sent; the card says "off for everyone, and by you".
- A settings file that could not be read was answered as "nothing saved yet": the owner's live and demo forms and a member's card showed defaults, and a save (Pause included) wrote those over the real values. `strict` in `api/_owner-store.js`: only a 404 means none; otherwise the site's own copy counts, else the read fails with a sentence.
- The member's card says when settings or the account could not be read, with Try again; it showed nothing before.
- The bot's own reading of these files is unchanged.

## Obsidian on futures prop accounts: the NinjaTrader bridge (24 Dec 2026)
Owner: "Lets build the connections", after the report on prop firms that allow bots (decision 74). `ninjatrader/AureumFuturesBridge.cs` runs in the
owner's NinjaTrader 8 and follows the same feed as `mt5/ObsidianBridge.mq5`; its guide is `ninjatrader/README.md`. No site or order code changed.
- **Why there**: Tradovate's help page excludes prop and evaluation accounts from API keys, so the loop cannot trade them.
- **Prices**: the desk's levels are CFD prices; they move onto the contract by the median of (futures mid - `/md/bars` last price) over 5 minutes.
- **Limits**: simulated connections and named accounts only, dry run first, one trade a market an account, no opposite sides across accounts, a
  floor and a daily loss limit, flat at 16:00 New York. A position without its stop is closed. Orders carry no name.
- **What fits** (this year's desk records, one micro contract, stop plus two ticks): gold 0 % of 1,143 trades at $100 a trade, 49 % at $250, 70 % at
  $300; Nasdaq 74 % of 2,841 at $100, 98 % at $250. So $100 a trade means Nasdaq only.
- **Tested** against a simulated broker (`ninjatrader/test/`, 25 scenarios, run in CI). **Not tested**: compiling in NinjaTrader itself, a real
  evaluation account, and whether Obsidian survives a firm's drawdown and flat-time rules.

## More prop connections: Topstep, and prop limits on MetaTrader 5 (24 Dec 2026)
Owner: "Keep getting more connections" (decision 74). Nothing on the site changed.
- **Topstep**: `topstep/AureumTopstepBridge.mjs`, a single Node file for the owner's own computer (Topstep bans servers; it refuses to start on a CI
  runner). Same feed and limits as the NinjaTrader bridge. It trades only accounts it is given by name that the API marks `simulated: true`. Only the
  stop rests at the broker, because the API does not link it to a target; the bridge closes at the target. Tests: `tests/topstep-bridge.test.mjs`.
- **MetaTrader 5**: `mt5/ObsidianBridge.mq5` 1.10 has a floor, a daily loss limit (both off at 0) and no opposite positions on a market. The
  demo-only check is unchanged. Not compiled here.
- **Not built**: Rithmic-only accounts (Quantower and others): the same firms offer NinjaTrader accounts, which the first bridge covers.

## More prop connections: a cTrader bot and TradeLocker (24 Dec 2026)
Owner: "Keep adding more connections" (decision 74). Nothing on the site changed.
- **cTrader**: `ctrader/ObsidianBridge.cs`, a cBot, so it needs no Open API approval. Demo accounts only (`Account.IsLive`), access rights None, no
  label. `ExecuteMarketOrder` takes stop distances only: the order carries one and `ModifyPosition` sets the exact price at once. Its record is in
  LocalStorage by account number; a lost record is rebuilt from a position with the desk's exact stop. Scenarios: `ctrader/test` (run in
  `futures-bridge.yml`). To check it against the real library: the `cTrader.Automate` package on nuget.org.
- **TradeLocker**: `tradelocker/AureumTradeLockerBridge.mjs`, on the owner's computer, demo server only. Rows come without names, so the columns are
  read from `/trade/config`; anything missing there stops it. The instrument's size fields are unconfirmed and a missing one means no trade.
- `ctrader/CouncilBridge.cs` saves under keys with a dot, which cTrader's library says it does not allow. Left alone: the council opens no new trades.

## V3 starts again by itself after a holiday close (25 Dec 2026)
On 24 Dec gold and the Nasdaq shut early at different times. V3 starts only when both markets' last candles meet, so the hand-over run refused (`model-prewarm-seed-unverified`) and V3 was off from 22:40 UTC, with the markets shut. They meet again once
both have reopened, but only GitHub's timer would have started it, and that came about five hours apart that day. The job (`.github/workflows/obsidian-v3-demo.yml`) now waits ten minutes on that one refusal and starts again until it is accepted. No trading
rule, stop or start check changed; every other stop is still a failed run. Test: `tests/obsidian-v3-restart.test.mjs`.

Same day, 01:08 UTC: one refused price read (OANDA 401 on the S&P 500 days) ended a run before that check and broke the chain for 40 minutes. `scripts/daily-cache.mjs` took every OANDA 4xx as final; only 400 and 404 (an unknown
market) are now, the others are asked again, four tries in about 9 seconds. Test: `tests/obsidian-v3-daily-context.test.mjs`.

## The Obsidian page is Obsidian X alone, with a strategy log (25 Dec 2026)
Owner: "remove these from obsidian X" (USD/CHF, S&P 500, EUR/USD, GBP/USD, USD/CAD, AUD/USD), "just keep obsidian X, keep a log of the strategies". Page only (`assets/desk-trades.js`); no order job, demo switch or live account changed.
- **Owner**: `#obsidian` opens X with no version tabs. The Original, V3, True Obsidian and Evolution open from X's folded **Strategy log** (`#obsidian/original`, `/v3`, `/v5`, `/evolve`; the way back is one button). Their paper
  records must keep running: X counts the Original's gold, V3 and four True Obsidian rules (`trackerRows`). V2 and V4 are lines in the log. A member still sees the Original and V3 (X has a switch of its own: "Obsidian X for a member").
- **Six markets** (`X_OFF`) count nowhere in X; the log lists each with its trades, result and rules. The sealed archive is unchanged. The others keep the size they had in the full portfolio.
- **Figures** are now worked out from the trades shown (`xMonths`, `xDrawdown`), where fixed text stood. Drawdown is between daily closes: the archive's five-minute figure belonged to the full portfolio. Choosing markets on the same history is
  one more in-sample choice, and the page says so. Test: `scripts/obsidian-x-browser.cjs` (CI).

## Obsidian X for a member, by its own switch (25 Dec 2026)
Owner: "Allow Ivan to access obsidian x". The "Obsidian" switch on the Users page opens the Original and V3 only; X was the owner's alone.
- **Switch**: "Obsidian X, trades only" on the Users page (`perms.obsidianX`, needs `obsidian` too). Off for everyone; on by default for one key (`OBSIDIAN_X_ON`, `api/_accounts.js`), and a saved switch wins.
- **What that member gets**: a third tab, open first, with X's trades, calendar, open trades and charts. No rule names, no source of a trade, no strategy log. The cut is made on the server: `xTrades` for the archive and the
  picks (`api/evolve.js`), `cut` for `obsidian/desk-new.json` (X's three gold rules only) and `v3-new.json`. Everything else in `api/evolve.js` stays the owner's.
- Tests: `tests/obsidian-x.test.mjs`, `scripts/obsidian-x-browser.cjs` (role `memberx`).

## Order flow beside Obsidian X's gold trades (25 Dec 2026)
Owner: "add the orderflow to obsidian X". Shown, not acted on: X takes the same trades with the same sizes and stops, because the study (`research/edge/order-flow`) found no order flow rule that pays and a filter that leans the right way without
proving it (with minus against: t 1.2 since 2024, on one gold rule). Making X skip trades against the flow is a rule change and waits for the owner.
- **Data**: `council/gold-flow.mjs`, each round of the loop, writes `obsidian/flow.json`: for each 5-minute step, who led the hour before it in PAXG/USDT (keyless public candles). History from 1 Dec 2024 is
  `council/gold-flow-seed.json`, from the study's files. A written step never changes; a failed read writes nothing. No order job reads it (tested).
- **Page** (owner only, `assets/desk-trades.js` `flowOf`, `flowCard`): each gold trade says "with the flow" or "against the flow", a small table compares the two, and three buttons show every trade, those with or those against. Nasdaq trades have no reading
  (futures flow is paid data). Members do not get the file.
- Tests: `tests/gold-flow.test.mjs`, `scripts/obsidian-x-browser.cjs`.

## Obsidian X replaces the council, on the page and on its demo account (25 Dec 2026)
Owner: "nice, council will be replaced by Obsidian X"; chose "Page and demo account" (docs/owner-decisions.md item 75).
- **The demo account**: `node council/live-obsidian.mjs data council` opens X's trades only (`xBook`): the Original's three gold rules from
  `obsidian/desk.json` at 0.5 % and V3's trades at 0.25 %, never above the owner's share for that market (`councilConfig`). A trade both follow is
  sent once, at V3's size. Demo only, one position a market and side, every order with its stop, no marks: all unchanged.
- **V3's trades** come from the site: `GET /api/ctrader-link?x-book=1`, key `xKey` (the loop only). It answers the trades of the last seven days, the
  time they were read to and the accounts V3 trades itself (an account V3 trades is not sent the same trade twice). No answer, or one older than
  8 minutes, opens nothing from V3 and closes nothing. V3 is read at each 5-minute opening, so its trades reach this account up to a few minutes
  after V3's own order; one older than 15 minutes is skipped.
- **Not sent**: X's four timed rules. They have no stop price, and every trade has a stop (rule 1). They stay on X's page as paper.
- **Trades already open** when the book changed run to their own exit, as before.
- **Evolution** applies to nothing on this account now: its versions are about the Original's rules. It goes on testing on paper.
- **Way back**: `councilObsidian.book: 'original'` in config.json. Live, members' and the Original's own demo accounts are unchanged.
- **The page**: `docs/notes/desk.md` "Obsidian X took the council's place". Tests: `tests/council-obsidian.test.mjs`.

## V3 and the Original are back in the Obsidian menu (31 Dec 2026)
Owner: "Put v3 back and original aswell in obsidian". The owner's menu on the Obsidian page is X, Y, V3, Original (`menu` in `assets/desk-trades.js`), the same four links on each; X still opens first. True Obsidian and Evolution
stay in X's strategy log. Page only: no record, order job, demo switch or account changed, and a member's lists are as they were. Test: `scripts/obsidian-x-browser.cjs` (CI).

## Risky trades, a daily loss limit and a Sunday message for the demo bots (26 Dec 2026, owner: "do all")
`api/_bot-guard.js`, run by the Worker's every-minute timer at minutes 3, 8, 13… (two minutes before V3's next look): one read-only pass over every linked account
(`readGuard` in `api/ctrader-link.js`, the Live page's "All accounts" reading, closed once each trade has its figures).
- **Alert**: an open trade with no stop for over 90 seconds, or whose stop would lose more than the set share of the balance (default 2 %), once a trade, by bell,
  email and phone (push kind `risk`, which also passes quiet hours). For the owner and for an account with full access (its own accounts, by phone).
  The message holds no balance or account number.
- **Daily loss limit** (the owner's, demo accounts only, off until set): lost today = closed today plus open now, against the UTC day's first balance. Past it the
  account is held (`guard_held`) until midnight UTC, also when it recovers. V3 (`readHeld` in the order desk), Original, the breakouts (`held` in the
  site's list; resting orders are cancelled) and the council's X account (`held` in `?x-book`) open nothing new. Nothing is closed, no stop is moved, real money
  is not touched. A figure that was not read holds nothing; V3 also sends nothing when the limit itself cannot be read.
  It is looked at every five minutes, so a fast loss can pass the limit before the bots stop.
- **Sunday message** (`api/_bot-week.js`, from 17:00 London, once): for each bot the week's money after costs, the costs, the trades, and whether the last 90 days sit in the
  range its tests leave open (90 % band, from 30 trades). A trade belongs to a bot by its position number, so trades by hand are not counted.
- **X and Y** (merged 31 Dec 2026): the order desk's switches are `api/_xy-demo.js` since 29 Dec; "V3" above means that desk. The Sunday message lists its X and Y trades
  apart, with money and costs but no verdict (each is a mix of rules never tested as one); V3's older trades keep their own line.
- The settings are the "Safety" card of the Live page's Accounts & orders. Tests: `tests/bot-guard.test.mjs`.
