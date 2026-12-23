# Mosha, Engulfing and MSNR desks: readings, trackers, markings

Working notes moved out of CLAUDE.md on 3 Dec 2026 (the owner's cleanup). Each section is dated; where two disagree the later one wins,
and the "Cleanup" sections in CLAUDE.md win over everything here.

## MSNR entry study: the direction call as a gate in front of the engulfing entry (11 Nov 2026, owner: "what about the strategies? use the skills")
`research/edge/msnr-entry/` (PREREGISTRATION.md committed first, then `run.mjs`, RESULT.md, result.json). Both skills used (the
direction procedure and the research pipeline) are the owner's private material: never copy their text into the repository; the
study words every rule itself (a test checks identifying words are absent). The follow-up the direction-call study
(`research/edge/msnr-direction`, 0 of 6) named as untested: the call (H4 working, Daily key levels; its detector copied into this
`run.mjs`, nothing imported) as a GATE in front of the pipeline's entry, as trades net of $0.30 a round trip. Entry: an M15 body
engulf, then within 45 minutes an M5 body engulf the same way, market at the next M5 open, stop $0.30 past the trigger pair (every
trade has one; none under $1.00 away), target 1.5R, out after 12 hours, one at a time. The same candidates three ways: ALL (no
gate), WITH the call, AGAINST it. Three tests: T1 trigger 12:00-15:55 UTC, T2 the same at 2R, T3 any hour. OANDA gold M5 from
2006 (the mosha-sweep file, kept out of git), 2020-26 confirmation, 2007-19 replication. **Verdict: FAIL, 0 of 3**: with the call
T1 -0.110R a trade net in 2020-26 (n 795, t -2.51) and -0.159R in 2007-19 (n 1,269, t -4.63); without the gate -0.147R and
-0.172R; before costs every stream is within 0.09R of zero (a 1.5R target hit 40 % of the time), so the loss is the cost. The gate
adds nothing measurable (WITH minus AGAINST +0.01R to +0.11R, largest Welch t 1.55, absent at all hours); 47 of 48 hour-by-window
cells are negative; the pipeline's own H4 closing-price structure filter does not help either. Not tested, because the skill gives
no rule for them: its stacks built on the engulfing-failure signal, the abbreviated signals, an M1 entry and an exit by signal.
Never call this method an edge; do not automate it; a further test needs those signals written down as rules by the owner and its
own pre-registration. Nothing live changed. Tests: `tests/msnr-entry.test.mjs`.

## Mosha level reversal study (10 Nov 2026, owner: "This is how I was expecting Mosha to work")
The owner showed a gold sell of that morning (sell 4120.42, stop 4128.92, target 4072.84, about 5.6R, target reached). The live
Mosha BO (H4 BO, H1 BO against, M15 BO back, weekly direction) is a different trade: it could not have taken it (wrong side, M15
not M5, weekly filter against) and has placed no live trade since 4 Nov. `research/edge/mosha-level/` (PREREGISTRATION.md
committed first, then `run.mjs`, RESULT.md, result.json) writes the owner's trade down as one rule in the direction rule book's
words: tap of a live H4 swing high or low, M5 close through the last three-candle swing made before the tap (external BO), the
next M5 swing broken by a close, limit at that broken level, stop $0.30 past the break candle's base, target the nearest live H4
engulf zone (the barrier, at least 2R away), one at a time, $0.30 cost, fills on M1. The detector finds the owner's own trade on the
council's candles (`node run.mjs example`). **Verdict: FAIL**: 365 trades 2020 to October 2026, -0.35R a trade after costs, t -3.10,
win rate 14.5 % (in sample -0.50R, out of sample -0.12R; 312 of 365 stopped, median stop $2.77); the three labelled variants lose
too. Nothing live changed; the live Mosha BO is untouched. Tests: `tests/mosha-level.test.mjs`.
**The owner's correction, same day** ("after a H4 we can look for H1 to know when the retracement or pullback starts, then we use
M15 or M5 to trade that retracement"): `research/edge/mosha-retrace/` (its own PREREGISTRATION.md first; imports the shared pieces
of mosha-level). The chain: H4 BO (close beyond the last 3-a-side H4 swing), the FIRST H1 BO the other way after it (close beyond
the last three-candle H1 swing), sell or buy limit at the broken H1 level, zone = the M5 candle that broke it and the 3 before, stop
$0.30 past, target the H4 engulf barrier (2R or more), one signal per H4 BO, one at a time. The live Mosha BO shares the first two
steps and then trades the END of the retracement (an M15 BO back with the H4); this trades the retracement itself. It reads the
owner's own trade (`node run.mjs example`). **Verdict: FAIL on the pre-registered bar, in substance break-even**: 445 trades,
+0.02R a trade after costs, t 0.17 (in sample +0.07R, out of sample -0.03R; before costs +0.13R, median stop $3.21). Variants,
reported only: zone on M15 +0.10R (t 0.81, positive in both halves: a hypothesis, Holm p 1.00 over the day's nine tests), weekly
direction only -0.11R, H4 key level only -0.04R, fixed 3R 0.00R. Not an edge, never call it one; any follow-up (M15 zone, buy
side) needs its own pre-registration on other data (OANDA 2006-17 as mosha-oos used). Tests: `tests/mosha-retrace.test.mjs`.
**The owner's three answers, same day** (asked what "high time frame aligned" means, what happens at the barrier, how the entry zone
is picked): top-down order only (H4, then H1, then M15 or M5; no Daily / Weekly condition, no level requirement); the zone of the
break; and at the barrier "close, then buy with H4": the buy is the MAIN trade, the retracement sell is the first half. So
mosha-retrace is the owner's first half read correctly. `research/edge/mosha-cycle/` (own PREREGISTRATION.md first) tests the second
half: after the H4 BO and the H1 retracement, price reaches the H4 engulf barrier; the first H1 BO back with the H4 within 72 h of
the tap; limit at the broken H1 level, zone = the M5 break candle and the 3 before, stop $0.30 past, target the high the retracement
came from (2R or more). **Verdict: FAIL**: 132 trades, -0.22R a trade after costs, t -0.99 (in sample -0.12R, out of sample -0.35R);
variants (stop under the barrier, M15 zone, fixed 3R) all negative. The whole cycle, both halves on one timeline (descriptive):
577 trades, -0.03R, t -0.29. Thirteen tests in the three Mosha studies of the day, none positive after Holm: no mechanical version
of the owner's Mosha cycle is an edge on gold 2020-26. What the rules cannot hold is the owner's own selection, so the open step is
the owner's own logged trades (docs/owner-decisions.md item 27). Tests: `tests/mosha-cycle.test.mjs`.
**The owner's own examples, checked** (same day, "check the trades I sent you": the 2 Nov screenshots, labelled "M5 vr", "M5 cf
for sell", "M30 sweep high", "i just took entry after bo sell", and the 10 Nov sell): five trades, five winners on OANDA M5 (+2.8R,
+4.6R, +2.1R as closed, +16.4R, +5.6R; table in owner decision 27). They show what the three tests did not hold: the trigger is the
VR and its CF on M5 / M15 (the red "5 mn" box = from the extreme to the last swing inside it; a close out of it = CF), earlier than
the H1 BO; every sell starts from a SWEPT prior high at a higher-timeframe point; the main trade (28 Oct, with the H4 BO sell) is
entered where the pullback ends, at the retest of the H4 BO level, by that same M5 CF; exits are managed by hand and stops are a
few dollars (a $0.30 feed difference decided the 2 Nov buy).
**That reading tested** (owner: "Test both", the two ways of entering): `research/edge/mosha-sweep/` (own PREREGISTRATION.md first;
OANDA gold M5 from June 2006 through the candle proxy, `node run.mjs fetch <dir>`, 18 MB kept out of git; window A 2006-19 untouched
by the day's other tests, window B 2020 to now; fills on M5). A swept H1 swing (2 a side, live 10 days), the M5 VR (the extreme to
the last three-candle swing before it), the CF (a close out of it within 12 h), then entry CF (at the CF close, stop $0.30 past the
extreme) or entry ZONE (limit at the next M5 swing broken after the CF, stop $0.30 past that break's base); target the nearest H4
engulf zone or H4 swing 2R or more away; one at a time per entry. It finds the owner's 28 Oct and 10 Nov sells (the 2 Nov trades
were read on M1 / M30). **Verdict: FAIL, both entries**: at the CF 6,260 trades -0.11R a trade after costs (t -4.62; 2006-19 -0.10R,
2020 on -0.12R; before costs -0.03R); at the zone 6,478 trades -0.21R (t -7.36; -0.23R and -0.18R); 2 and 1 of 21 years positive.
The pattern prints about five times a trading day, so the owner's five winning examples are picked from thousands of look-alikes:
the selection is not in any rule. Fifteen tests in four Mosha studies on 10 Nov, none an edge (the retracement chain breaks even,
the rest lose). Tests: `tests/mosha-sweep.test.mjs`.
**Which sweeps are worth taking?** (owner: "Keep going"; `research/edge/mosha-select/`, own PREREGISTRATION.md first): the same
mosha-sweep candidates split by four conditions known when the order is placed (with / against the last H4 BO; the sweep also took a
live H4 swing or an H1 swing only; session Asia / London / New York; target 4R or more away or nearer), nine cells per entry, each
its own one-at-a-time stream; a cell had to be positive on 2006-12 (100+ trades), hold on 2013-19 after Holm, and stay positive on
2020 on. **Verdict: FAIL**: 0 of 18 cells positive on discovery; all 54 cell-period results negative (best -0.05R; with the H4 at
the CF -0.07R / -0.07R / -0.16R; a far target is worse than a near one in every period). So neither the pattern nor one of these
simple conditions holds the owner's selection. Five Mosha studies, thirty-three tests on 10 Nov, none an edge. Do not write another
mechanical reading or filter; the open step is the owner's own logged trades (owner decision 27). Tests: `tests/mosha-select.test.mjs`.

## MSNR direction call study (11 Nov 2026, owner: use the "MSNR direction SOP" skill)
`research/edge/msnr-direction/` (PREREGISTRATION.md committed first, then `run.mjs`, RESULT.md, result.json). The skill is the
owner's private material: never copy its text into the repository; the study describes the rule in its own words. A direction
FILTER test, no trades: the call (buy / sell) = a close beyond the last swing level that existed before price first tapped a
live key level one timeframe above (swing, engulfing, failed engulfing or dominant zone), while the structure was the other
way; it stays until the opposite sequence completes. Ladders H4 / Daily and Daily / Weekly, on OANDA gold H4 from June 2006
(Daily and Weekly built from the same candles; `node run.mjs fetch <dir>`, cache kept out of git). Measured at each daily
close against the next 1, 5 and 20 daily closes as an excess over the window's own base rate (call x (return - mean
return), Newey-West t), six tests, Holm, 2020-26 confirmation and 2007-19 replication. **Verdict: FAIL**: 0 of 6; largest t
in 2020-26 +1.35 (Daily / Weekly, 5 days, 1,768 days), every test has opposite signs in the two windows; on H4 / Daily gold
rose more after a sell call than after a buy call in 2020-26 (hit 48.4-50.7 % against a base of 51-52.5 %). The breakout-only
call is noise too. Not an edge, never a council filter or bias gate; it does not judge the owner's own chart reading, the
skill's entry sessions or forex. Tests: `tests/msnr-direction.test.mjs` (each element on hand-made candles, no look-ahead,
the report against result.json).

## Mosha desk (10 Nov 2026, owner: "And a place to mosha")
After five studies found no fixed rule of the owner's Mosha trading that makes money, the measurement left is the owner's own
selection (owner decision 27, option a). The desk switch is ICT | Gold | Mosha | Crypto | LIT | NQ SDV; `#mosha` (`#v-mosha`, class
`adm`, permission key `desks`) is the place for it: the record, the cycle in the owner's words, the log form, the trades and the five
studies' figures (linked to the Edge lab; a test compares them with the result files).
- **Log** `api/mosha.js` (private Blob `mosha/trades.json`, 500 kept; a failed read throws, so a save never overwrites the log):
  GET for the owner and for a member who may open the desks (an explicit `perms.desks` wins, else reviewers; viewers and guests
  get nothing), `{ trades, canWrite }`; POST `{ save }` / `{ remove }` for the owner's session only, same origin. Server rules the
  page cannot bend: **every trade has a stop on the losing side of its entry** (absolute rule 1; no stop, no record), the target on
  the winning side, `R` computed on the server from entry / stop / exit, and `pre: true` only for a trade written down while still
  open. A trade logged already closed is `pre: false` ("added afterwards"); a closed trade keeps its side, entry, stop and target
  (notes and tags stay editable). Fields: market (xau, xag, eurusd, gbpusd, nas100), side, at, entry, stop, target, how (cf / zone
  / retest / other), tf, h4 (with / against), swept, note, status, exit, exitAt.
- **Page** `assets/mosha-desk.js` (`window.MS_MOSHA` pure pieces + `window.renderMosha`, loaded with `defer`; styles
  `<style id="ms-mosha-css">`): the record counts ONLY `pre` trades (tiles n / winners / R a trade / total / t / drawdown, a
  running-total line from zero, splits by entry, H4, session and side with "under 10 trades" marked); trades added afterwards are
  listed and totalled apart. `verdict()`: "Too few to judge" under `MIN_JUDGE` 20 closed trades, then negative / "positive, but
  not yet apart from luck" / positive only with t >= 2. Never call it an edge on the desk; the log is a measurement, not a rule.
  "Check candles" replays one logged trade on `/md/bars` 5-minute candles (`replay`: was the entry traded within 30 minutes of
  the logged time; stop first when one candle holds both; up to the logged exit). CSV download. Phones: the table becomes cards
  under 760 px. The form shows only when the server says `canWrite`.
- **The chart and replay** (same day, owner: "Check the screenshots of trades I've sent you so you can understand and replicate
  them now in the charts and replay"): `assets/mosha-replay.js` (`window.MS_MOSHA_RP`, card `#mo-replay`). `EXAMPLES` = the owner's
  five trades (10 Nov sell, 28 Oct sell, 29 Oct sell "Janda", 2 Nov sell, 2 Nov buy) with the owner's own marks read off the
  screenshots and placed on our OANDA M5 candles (`/md/bars`): purple `level` lines, the red `vr` box (the owner's "5 mn" box:
  from the extreme to the last swing before it), the green `bvr` box (a buy's range), the lavender `zone` of the break, an `htf`
  zone, and the position (red stop band, grey target band). The screenshots' clock is New York (UTC-4 until 1 Nov 2026, UTC-5
  after); the data is in UTC. Replay: Start / Back / Play / Next / End, a slider, numbered steps with a one-line caption
  (`aria-live`), M5 / M15 / H1 (built from M5), 1x / 3x / 10x; a mark appears only from the moment it was known and grows with
  the cursor (`marksAt`), so the replay never shows the future. `outcome()` finds the fill and the exit on our candles (stop
  first; the owner's hand close for the 2 Nov sell) and the card states both "You" and "On our candles". A logged trade's
  "Replay" opens it in the same chart (`specOfTrade`, levels only). "Trade it yourself in ChronosTrade" leaves
  `localStorage btLab:handoff` (`handoff()`: market, 5m, start = when the VR is in, the marks known by then as drawings) and
  opens `/backtest`, which reads it once, checks it (known market, under 10 minutes old, at most 24 line / box shapes) and
  starts that session (`HAND` / `handDraw` at the end of backtest.html's script). The examples are the owner's picks: the card
  says they show the pattern, not how often it wins. Tests: `tests/mosha-replay.test.mjs`.
  **The bigger pictures** (same day, owner: "And do the same of the previous": the higher-timeframe screenshots of 2 Nov):
  `STUDIES` in the same file, offered apart from the trades ("The bigger picture" in the picker). `cycle` = "POV 26 October",
  "M15 vr", "2000 pips": the H4 low 4066.5 and the high 4217.4, the H4 BO sell of 22 Oct, the M15 VR (green box, 23 to 27 Oct),
  its CF up, the pullback to the H4 level, the 28 Oct "5 mn" VR and sell, and the fall to 3870 (M15 candles fetched; M15 / H1 /
  H4, H4 candles from 17:00 New York, `h4off`). `oct29e` = "H1" and "no vr just after gave M5 vr m5 cf for sell": two H1 BO
  sells, no VR under the level, then the M5 VR and its CF; the screenshot has no position, so none is drawn and `follow()` only
  measures what price did after the CF candle. A mark has `at` (it appears once its high or low is in) and a line is renamed
  "BO sell" only when the break is in (`relabel`). Never give a picture a position its screenshot does not show.
- A log only: nothing under it places, copies or changes a trade, and no council member reads it. A study of the logged trades
  needs its own pre-registration (n and t, the `pre` trades only).
- **Luxus's main page, and the lessons** (same day, owner: "This will be main page of LEXUS (one of the users, he will train
  u, allow him to send you trades images so u can learn"; the account is Luxus, whose screenshots the examples came from).
  - Permission `mosha`: false | 'read' | 'teach' (`MS_PERM_KEYS`, `cleanPerms`; `api/mosha.js` `moshaLevel` and the page's
    `msPerms` give the same answer, a test compares them). A stored `perms.mosha` (Users page → Permissions → "Mosha desk")
    wins; then the account's own flag; then the member reads the desk when the other desks are open to them. Luxus's built-in
    record carries `mosha: 'teach', home: 'mosha'`, applied by key in `api/_session.js` `account()` so a stored copy of his
    record (a new password) keeps them. `home: 'mosha'` = he lands on `#mosha` when the address has no view; `html[data-mosha]`
    opens the Desks entry and the Mosha link of the desk switch on their own. He stays a viewer everywhere else, and the
    trade log stays the owner's (he reads it, cannot write it).
  - `api/mosha-lessons.js` (private Blob `mosha/lessons.json`, 300 kept, + `mosha/shots/<id>.<ext>`): a lesson = title, note
    and up to 12 screenshots, each with its caption. GET list / `?img=<id>` for readers; POST `{ add }` (one picture a
    request: a new lesson, or one more picture on the teacher's own), `{ edit }`, `{ remove }` for the lesson's teacher or the
    owner; `{ reply }` = what the desk understood. A picture must really be a JPEG, PNG or WebP (first bytes checked) of at
    most 1.5 MB, is stored under the checked type and served with it and `nosniff`; 80 pictures a day per teacher.
  - **The assistant's key**: the desk's assistant has no account. It sends `Authorization: Bearer <key>`; the key is derived
    from the session secret (`readerKey`; `MOSHA_READER=off`, `MOSHA_READER_SALT` rotates it), shown to the owner's session
    only (Lessons card, "Show the assistant's key"), and can read the lessons and write a reply, nothing else; a wrong key
    counts in `api/_guard.js` like a wrong password. Never widen it, never write it in a file or a chat.
  - **Only Luxus teaches** (owner, 10 Nov: "The functionality is only to work for" Luxus, "the key is his password").
    `TEACHER = 'luxus'` in `api/mosha.js`: `moshaLevel` gives 'teach' to that account alone (a stored `perms.mosha:
    'teach'` on any other account counts as 'read', the owner reads too), and the page's `msPerms`, ChronosTrade's
    `TEACH` and the Users page (the "Teaches the desk" option is offered for Luxus only) follow the same rule. His
    sign-in is all he needs: no key, no setup. Sending lessons, "right / not right", every change to the book and
    teaching from ChronosTrade are his; the owner reads the lessons and the book, may remove a lesson or a picture, and
    may still switch Luxus's access (none / read / teaches). Never give teaching to another account without the owner.
  - **The key the assistant sets for itself** (owner, 10 Nov, asked to copy the key by hand: "No need for key u can read
    and do whaeva"). The server also accepts `MOSHA_ASSISTANT_KEY` (`ownKey`: 32-128 plain characters, else ignored): the
    assistant makes a random one, saves it as that Vercel environment variable (Production) and uses it as
    `MOSHA_READER_KEY` for the script. It opens exactly what the derived key opens, nothing more, and `MOSHA_READER=off`
    shuts both. A later session CANNOT read the value back (found 11 Nov: the variable is stored as sensitive, and Vercel
    never returns a sensitive value): it sets a NEW key the same way (replace the variable, redeploy), or uses the network
    secret the owner saved for meridianx.dev. The key never goes into the repo, a commit, a PR or a page. To change it: replace the variable and redeploy; to end it: delete it.
  - **Reading the lessons in a session** (the "learn" part): `node --use-env-proxy scripts/mosha-lessons.mjs pull <dir>` saves
    `lessons.json` and the pictures of the lessons not read yet (2.5 s apart: the firewall allows 30 API calls a minute); look
    at each picture with its caption and note, then `… reply <lesson id> <file>` writes back what was understood (levels read
    off the picture, the steps in the teacher's words, what is unclear). The key comes from the session's environment (a
    network secret for meridianx.dev, saved by the owner in the secure form) or `MOSHA_READER_KEY` locally. A lesson is the
    teacher's pick, like the examples: it shows the pattern, not how often it wins. A rule drawn from lessons is tested with
    its own pre-registration before anyone calls it an edge, and no live rule changes without the owner.
  - Page: `assets/mosha-teach.js` (`window.MS_MOSHA_TEACH` pure pieces, `msMoshaTeach`), cards `#mo-teach` (shown on the
    server's `canTeach`; choose, drop or paste up to 8 screenshots, a caption each, resized in the browser to 1800 px JPEG) and
    `#mo-lessons` (a lesson unfolds to its note, pictures and "What the desk understood"; pictures load only when unfolded).
    For a teacher who is not the owner the two cards come first and the heading speaks to him (`.mo-own` / `.mo-tch` /
    `.mo-rdr`). Tests: `tests/mosha-lessons.test.mjs`.
- **100 % teachable** (same day, owner: "He needs to be 100% teachable"): the desk takes every way of teaching, keeps what it
  is taught, and shows back what it understood so the teacher can check it. This replaces the single reply of the first version.
  - **A lesson** may be words only (title + note, no picture) and may carry the trade's own levels (`trade`: market, side, at,
    entry, stop, target; `tradeOf`: no stop on the losing side, no record). "Give / Change the levels" edits them later.
  - **The conversation** (`thread`): the desk's answer (`{ reply }`, assistant or owner), then the teacher's `{ say: { id, text?,
    verdict? } }`: "right", or "wrong" with the why (required). `stateOf` (the same function on the server and the page, a
    test compares them): new → read ("The desk answered: is it right?") → agreed ("Understood"), or more ("Waiting for the
    desk": new pictures, "not right", or words after the answer). `score`: of the lessons whose FIRST answer was judged, how
    many were right first time.
  - **The desk's reading on the chart**: a reply may carry `chart` (market, base 5m / 15m, window, marks, steps, and a
    position only with its stop on the losing side; `chartOf` checks every field and keeps only known ones). "See the desk's
    reading on the chart" opens it in the replay (`MS_MOSHA_RP.specOfLesson`, `msMoshaReplayLesson`); a lesson with levels but
    no chart opens with the levels alone. Never draw a position the teacher did not give.
  - **The book**, card `#mo-book` "What the desk knows" (private Blob `mosha/book.json`, 400 lines; kinds term / step / rule /
    avoid). The assistant only PROPOSES (`{ learn }` with the key → `proposed`, shown as "The desk's reading, not confirmed");
    a teacher confirms, corrects (the desk's first wording is kept in `was`) or erases (`{ book }`), or teaches a line directly
    (`{ learn }` → `confirmed`). The key cannot confirm, change or erase any line. `SEED` = the desk's own first twelve lines,
    all `proposed`, shown until the first change stores the book.
    **20 Nov 2026**: `SOP` = twelve more proposed lines (ids `sop-NN`) from the owner's course documents, in the desk's own
    words (never the documents' text): joined to the book on every read, stored or not, until the teacher confirms, corrects
    or erases them; an erased seed / SOP line leaves a `{ id, gone: true }` marker in the stored file so it never comes back
    (the page never gets the markers). They may contradict the older seed lines: Luxus settles it.
  - **Who teaches whom** (owner, 10 Nov: "Remember he is the one teaching you mosha strategy"). Luxus teaches the Mosha
    method and the desk's assistant is his student. Mosha is HIS method, not the desk's and not the studies'. In every
    answer, book line and page text: restate what he showed in his own terms, read the levels off his pictures, ask
    where something is unclear. Never teach the method back to him, never tell him what a term "should" mean, never judge
    whether a trade was good, never quote the five studies or their mechanical readings at him as if they were his
    method (they were the desk's attempts to write it down, and they failed), and never treat the desk's own twelve
    first lines or the examples in `assets/mosha-replay.js` as settled: they are guesses from a few screenshots until he
    confirms them. Where the desk's reading differs from his, his is right. The tutorial says this to him in its first
    chapter, and `BOOK.md` opens with it (`WHO` in `scripts/mosha-lessons.mjs`). The tutorial may show him HOW to
    teach (the form of a lesson); it must never tell him WHAT Mosha is.
  - **How the assistant learns, every time** (`scripts/mosha-lessons.mjs`): `pull <dir>` writes `BOOK.md` (the teacher's word
    first, the unconfirmed readings last and marked) and a folder per lesson that waits for the desk (`lesson.txt` with the
    note, levels, captions and the whole conversation; the pictures). Read `BOOK.md` FIRST: a confirmed or corrected line is
    the teacher's word and overrides the studies' wording, the examples in `assets/mosha-replay.js` and anything the desk
    wrote before. Then answer each lesson in the teacher's own terms (`reply <id> <file> [chart.json]`: what is seen, the
    levels read off the picture, what is unclear, and the chart when times and levels can be placed on our candles), and
    propose only what is new (`learn <kind> <file> [lesson ids]`). When told "not right", restate the correction, do not
    argue it, and propose the corrected line. Never present a taught line as tested: it is how the teacher trades.
  - **The desk's questions** (11 Nov 2026, owner: "Keep improving the learning"; the teacher had sent three new lessons
    instead of answering seven questions written inside one answer). A reply may carry `ask`: up to 6 (`MAX_ASK`) short
    questions, each a string or `{ q, yn: true }` (`askOf`), stored on the desk's message as `{ q, yn, a, aat }`;
    `{ reply: { id, ask } }` with no text puts them under the desk's last answer while none is answered. The lesson's
    teacher answers under that answer with one tap (Yes / No where `yn`) or a few words (`{ say: { id, answers: [{ i, a }] } }`,
    his lesson only, the last answer's questions only; an answer can be changed until the desk answers again; the
    assistant's key cannot answer). An answered question moves the lesson to "Waiting for the desk" (`stateOf`, the same
    rule on the server and the page; answers given with or before "right" do not reopen it) and he can still press
    "That is right" / "Not right…" (`judge` in `talkHTML`). Page: `askHTML`, `answer`, `.mo-q`; a half-written answer
    survives a redraw (`T.qd`). Script: `reply <id> <file> [chart.json] [questions.json]` (a list is the questions, an
    object the chart), `ask <id> <questions.json>`; `lesson.txt` prints each question with "THE TEACHER ANSWERED: …",
    which is his word on that point. Ask few, one thing each, yes / no where it fits: he teaches between trades.
  - **Backtesting with the teacher** (same day, owner: "And do backtest with him, he will teach you"): a member who may
    teach (`TEACH` in backtest.html: the owner, or effective `mosha === 'teach'` from `/api/me`) teaches from ChronosTrade.
    Each closed trade's journal row has "Teach" (`[data-teach]`, "Taught" once sent; the records keep `taught` = the lesson
    id): `teachTrade` frames the trade on the chart, takes a picture of chart + overlay (`teachShot`, up to 1600 px JPEG)
    and opens `#teachd` with a title and a note prefilled from the trade's own note, tags, mistakes and ticked rules; the
    toolbar's `#tch-btn` ("Send this moment to the Mosha desk", `teachMoment`) sends the chart as it stands, with no trade.
    Both post `{ add }` to `/api/mosha-lessons` like the desk's own form. The trade travels as the lesson's levels with
    what a replay knows: `market` (the lesson `MARKETS` list is wider than the log's), `exit` + `exitAt` (both or neither;
    `R` computed on the server), `tf`, `src: 'replay'`. The stop sent is the stop the trade was OPENED with (`stop0` from
    `r0`), never a trailed or break-even one, and `tradeOf` still refuses a stop on the wrong side. The desk shows "from a
    ChronosTrade replay" on the lesson and opens it on the replay chart with its exit. A replay trade is practice on past
    candles: never count it in the Mosha record, never as evidence of an edge. The teach card links to `/backtest`.
  - **Easier for the teacher** (same day, owner: "Do better and easier for" Luxus "to work with"). Keep it this simple:
    the teach form is pictures, then words, then Send; the name, the levels and "goes with" sit in the fold `#mo-t-more`.
    A lesson needs no name (`nameOf` on the server: the first caption, else the first words of the note) and a lesson in
    words needs only the note. `#mo-todo` "Your turn" (`MS_MOSHA_TEACH.todo`: the desk's answers to his own lessons, the
    book's unconfirmed lines; first for a teacher) jumps to the first answer to check or shows only the book lines left
    (`T.bookOnly`). Captions are tapped (`captionIdeas`: his own most used, then the usual ones; `addCaption` joins them).
    A screenshot dropped or pasted anywhere on the desk lands in the form; "Add pictures" opens the picker and
    `#mo-t-to` says which lesson they go to. The note and name are kept in localStorage `msMoDraft:<account>` until sent.
    "Not right…" is typed under the desk's answer (no dialog; `T.wrong`); Ctrl / Cmd + Enter sends. From four lessons
    on, `#mo-l-flt` filters them (All / Your turn / Waiting for the desk / Understood) and the lesson that waits on him
    opens first. In ChronosTrade: `#tchip` offers "Teach this trade" on the chart right after a close (only trades closed
    in this visit, `TCH.old`; × dismisses), T or `#tch-btn` teaches the trade just closed, else the moment (`teachNow`),
    Ctrl + Enter sends, a cleared name falls back to the suggested one, and `#tch-n` counts the desk's answers that wait
    for him (one read of `/api/mosha-lessons` on load). None of this runs for a member who may not teach.
  - **The tutorial** (same day, owner: "a tutorial to help him understand how to use the teaching and what he needs to
    do"): card `#mo-guide` "How to teach the desk", first on a teacher's page. Five steps (`MS_MOSHA_TEACH.STEPS`: send
    a trade, the desk answers, say right or not right, check what the desk knows, backtest and teach from the replay),
    each with one plain paragraph and "Show me" (`showPart`: scrolls to that part and outlines it for two seconds; the
    last step links to `/backtest`). `guide(lessons, book, who)` ticks a step from what he has really done (his lessons,
    the desk's answers, his verdicts, the book, a replay lesson), so it is right on every device, and names the `next`
    step that is his to do. Shown by itself until he hides it (localStorage `msMoGuide:<account>`) or has done all five
    (then done steps fold to one line); "How to teach" (`#mo-guide-open`, teach card) brings it back in full, for the
    owner too. Never shown to a reader. ChronosTrade shows one hint toast the first time the chip appears
    (`btLab:teachTip:<account>`); the chip itself is for a teacher who is not the owner (the owner keeps T and the
    button). Keep the steps' words free of any promise: it is a tutorial for teaching, not a claim that the trades win.
  - **The full tutorial, and French** (same day, owner: "a proper tutorial because the better he knows how to work with
    you he would do better", "the more the quality of the tutorial the better for him", "give him choice to choose french
    instead but the trading terms leave it as english").
    - `assets/mosha-tutor.js` (`MS_MOSHA_TUTOR`): "How to work with the desk", nine chapters in a `<dialog id="mo-tut">`
      opened from the guide card ("Start / Continue / Read the tutorial again"): what the desk is, a good lesson, sending
      it, what the desk can and cannot read on a screenshot, checking and correcting its answer, the book, teaching from
      a ChronosTrade replay, the habits that help, a first session. A chapter = a lead, blocks (`p`, `h`, `ul`, `ol`,
      `tip`, `warn`, `fig`, `cmp` weak against good, `dd` do / avoid), one question with every answer explained, and
      sometimes a button to that part of the page. The pictures are drawn in code (`FIGS`: the loop, the order of
      pictures, the annotated chart, mock-ups of the form, an answer, a book line, the replay chip): no image files.
      Chapter list at the side (hidden on phones), arrows and Escape, progress kept in localStorage `msMoTut:<account>`.
      It teaches TEACHING: it must keep saying that the desk never places a trade, does not answer at once, and that
      whether a rule makes money is tested separately; it never promises a result (a test bans those words).
    - `assets/mosha-i18n.js` (`MS_MOSHA_I18N`): English is the source, `FR` is looked up by the English phrase, a phrase
      with no entry stays English. `tr`, `fill`, `apply(el)` for fixed page text (`data-tr`, `data-tr-ph`,
      `data-tr-aria`, `data-tr-title`), `seed(b)` (a book line still in the desk's own words is shown translated; a
      corrected line is the teacher's). In `mosha-teach.js` every word goes through `L('…')`, in `backtest.html`
      through `ML('…')`, in the tutorial through `T('…')`; the tutorial's chapters are written out in both languages
      (`TUT.en` / `TUT.fr`). **The words of the method are never translated** (`TERMS`: trade, sell, buy, entry, stop,
      target, level, sweep, VR, CF, BO, zone of the break, barrier, pullback, swing, high, low, timeframe, top-down,
      H4 … M5, backtest, replay); "the levels" of a trade (its prices) is "niveaux de prix", the method's "level" stays.
    - The choice (`.mo-lang`: top of a teacher's page, the guide card, the tutorial) is kept per account on the device
      (localStorage `msMoLang:<account>`; a new device takes the language of his last lesson) and travels with each
      lesson and reply (`lang` on `add` / `say`, stored on the lesson, `langOf`). `scripts/mosha-lessons.mjs` prints
      "Answer in FRENCH … keep the words of the method in English" in `lesson.txt`: answer a lesson, and propose its
      book lines, in the lesson's language. Only the teaching surfaces are translated (the desk's teacher cards, the
      tutorial, ChronosTrade's teach chip, dialog and messages); the rest of the site stays English.
    - Adding a phrase: write it in English through `L` / `ML` / `T` or `data-tr`, add its French line to `FR`.
      `tests/mosha-i18n.test.mjs` fails on a phrase with no French line, a French line nothing uses, a method word
      translated away, a `{blank}` or `<b>` that differs, a chapter whose two languages differ in shape or right
      answer, and a French button name the page does not show.
  - **His turn first, one tap away** (11 Nov 2026, quality round; he had sent lessons but judged no answer and confirmed no
    book line). On his page `#mo-todo` now comes BEFORE the guide (`order: -6`) and is no longer a row of jump buttons: it
    counts what waits ("3 answers to check · 4 questions from the desk", then the book's lines) and holds the FIRST item,
    answerable in place with the lesson's own buttons (`drawTodo`): the desk's answer (clamped past 280 characters, "Read it
    all"), its first open question (Yes / No or a few words; the next one follows by itself), "That is right" / "Not right…"
    (typed in place), "Open the whole lesson", "Later" (to the back of the queue, this visit only). When no answer waits,
    the first unconfirmed book line with Right / Correct / Erase. After each tap the item rests (`mo-busy`), then
    `#mo-td-flash` (the only live region) says what happened and "Here is the next one."; a phone hides the intro line
    while something waits (`#v-mosha.mo-turn`) so the judge buttons stay on the first screen. `turnOf(l)` (pure): a lesson
    is still HIS while the desk's last answer has an unanswered question and he wrote nothing after it, although the server
    already calls it "more" after his first answer; `todo()` returns `turn` (oldest first) and `ask` beside `judge`; the
    "Your turn" filter and the lesson's chip ("The desk has 2 questions for you") follow it. `stateOf` is unchanged (the
    server's rule). A correction or answer stays in its box until the desk has it (`T.sd`, `T.qd`); errors say what to do
    (no connection, too many requests, a picture too large), the lessons that cannot be read offer "Try again". No new
    permission, endpoint or concept; `api/mosha*.js` untouched.
  - **The chart card and the log in his language, addressed to no one** (11 Nov 2026). `assets/mosha-replay.js` and the
    reader's side of `assets/mosha-desk.js` go through `L(...)` like the teach cards (controls, captions, every step of
    the examples, the result line, the log's record, table and candle check; `msMoshaReplayLang` / `msMoshaDeskLang` redraw
    on a switch). The examples are HIS screenshots and every reader sees the card, so the desk's text about them says
    "the red "5 mn" box", "Closed by hand", "On the screenshot: +5.6R" / "In the log:" / "The lesson:", never "you" /
    "your" (a test bans it); the owner's own sentence on the 10 Nov example shows to the owner only (`ownLabel`). The
    owner's log form and prompts stay English. `scripts/mosha-lessons.mjs`: `lesson.txt` says under its heading whose move
    it is and why (`why`), `BOOK.md` counts the teacher's lines against the desk's, and `pull` prints first how many
    lessons wait for the desk, for the teacher, and are understood (`counts`, `countsText`).
- **Luxus's record** (14 Nov 2026, owner: "Ask Luxus and log his trades"; display only): card `#mo-lux` under the record,
  `assets/mosha-record.js` (`window.MS_MOSHA_REC`, fed by `msMoshaRecord(T.lessons)` from the teach cards' own read, no second
  request). Counts a lesson of the teacher (`TEACHER`, as `api/mosha.js`) whose `trade` has market, side, `at`, entry, a stop on
  the losing side and a target, never `src: 'replay'`. Outcome on our 5-minute candles through `MS_MOSHA.replay` (stop first when
  one candle holds both); only where neither level is reached before his own exit does his exit stand; both are shown. In the
  record only when the lesson's `at` is before the outcome (the start of the candle that reached the level, else his exit time);
  otherwise "added afterwards", kept apart. **Timing caveat**: the server stamps no time on the levels themselves, so levels given or
  changed later by `edit` carry the lesson's time (said on the card); proving it needs a server stamp, not added. R before costs in
  the tiles, after $0.60 a round trip on gold (other markets before costs); `MS_MOSHA.verdict` / `MIN_JUDGE` 20. Hidden for a
  teacher who is not the owner (CSS beside `#mo-rules` / `#mo-cycle`; no candle read then); owner-English, so not in the French
  dictionary. Folds on the simple phone view through `desks()`. Tests: `tests/mosha-record.test.mjs`.
  **Levels time-stamped by the server** (14 Nov 2026): `api/mosha-lessons.js` `stampTrade` stamps `trade.setAt` (unix s, server
  clock) whenever an `add` or `edit` sets or changes market, side, `at`, entry, stop or target, keeps `firstAt` (first time levels
  were set, kept on the lesson as `tradeFirstAt` if they are removed) and `exitSetAt` (an exit-only edit, which never moves
  `setAt`); the page cannot send them (`tradeOf` builds a fresh object), older lessons keep none until their levels change; the
  record judges `setAt` against the outcome candle and marks rows without it "levels not time-stamped (older lesson)". Tests:
  `tests/mosha-trade-stamp.test.mjs`.
  **Browser check (14 Nov 2026)**: a trade still open on our candles was read again after every draw (hundreds of `/md/bars`
  requests a second while the desk was open); now once per read of the lessons (`S.tried`, cleared by `msMoshaRecord`). The rows
  carry the log's cell classes (`mo-c-time`, `mo-c-side`, `mo-c-res`, `data-l`), so on a phone they are the log's cards (the side
  chip sat over the entry time). Tests in `tests/mosha-record.test.mjs`.
- **Why the systems missed the owner's trades** (17 Nov 2026, owner: "I've been taking good trades on mosha so I don't
  understand why u not catching them"; `research/proposals/2026-11-17-mosha-misses.md`, items 55-56; nothing live changed).
  The owner's log `mosha/trades.json` was never written (0 logged, 0 `pre`) and no lesson carries levels, so the six shared
  examples were replayed through the Trader's Mosha BO block and `mosha-cycle.mjs` on OANDA candles: 4 never signalled (the
  engine's H1 break, 6 candles a side at the protected swing, came days later or never; the owner's turn is an M5 sweep, VR,
  CF), 2 seen in the same move (an earlier entry stopped by the owner's sweep, then the one-per-leg cap; a Mosha BO signal
  blocked by weekly + slow pullback, stop 5.5x wider). Mosha BO recorded nothing 1-17 Nov; the one cycle record came from
  weekend candles of the fallback feed (item 56). The M5 trigger that would catch all six is the one `mosha-sweep` /
  `mosha-select` already failed: never present a rule that catches these picked trades as evidence. Never commit the
  owner's or Luxus's individual trades or lesson text (public repository): aggregate counts only.
- **The council's Mosha systems on the desk** (20 Nov 2026, owner: "why mosha desk doesnt have the trades like ict and executions",
  "do it"): card `#mo-sys` before `#mo-rules`, `assets/mosha-systems.js` (`window.MS_MOSHA_SYS`: `isMosha`, `copies`, `rowOf`, `build`).
  One row per forward trade the Trader recorded for Mosha BO (`k: 'mosha-bo'`) and the Mosha cycle (`mcycle`), newest first (40 at
  most), with two executions in its last cell: **Paper** (the trades.json record: fill, result before and after costs) and **Demo**
  (the mirror's own record of that trade id: fill, lots, slippage in R, status, times, which demo account; "not copied" with the
  mirror's reason, or "no copy on file"). Reads `MS_COUNCIL.trades` (event `ms:council`) and, only while the desk is open, the
  mirror files of `ctrader/mirror-accounts.json` through `msData` (never the ICT account's; at most once a minute). A line per system:
  recorded / open / closed with R, and "Too few to judge" under 20 closed, else "a forward record, not a tested edge". The note says
  both are paper shadows whose studies failed. Hidden for the teacher (CSS beside `#mo-rules`) and never drawn for a guest; folds on
  the simple phone view like the other cards. Display only. Test: `tests/mosha-systems.test.mjs`.
- **The method, replayed on the last two weeks** (20 Nov 2026, owner: "try to replicate the last 2 weeks", "show the trades like the
  council and logs"): card `#mo-sopr` after `#mo-sys`, `assets/mosha-sop.js` (`window.MS_MOSHA_SOP`: `sopTrades`, `barrierTrades`,
  `outcome`, `summary`). When the desk opens it reads gold candles from `/md/bars` (D1 to M1, 13 requests) and walks the last 14
  days one closed candle at a time with the page's own `msAnalyze` / `msMosha` / `msZones` / `msInternal`: (1) **BO, VR, CF** on
  the documents' ladder (`LADDER`: D1→H4, H4→H1, H1→M30, M30→M15, M15→M5), entry on the EG after the pullback, target the VR's
  extreme; (2) **barrier entry**: a fresh H1 or M15 zone, first return of price, a QM (BO Structure) on M1 with the barrier, entry at
  that close, stop $0.30 past the extreme made at the barrier, target `BARRIER_R` 3R (the replay's own choice, said in the log).
  One row per entry like the council's table, "Log" opens its steps with their times, "Chart" opens it in the replay chart
  (`msMoshaReplayTrade`). Summary a kind: entries, reached target / stopped, R before costs, "Too few to judge" under 20 closed, else
  "two weeks of one reading, not a tested rule". First run (7-20 Nov): the sequence 5 entries, +7.1R; the barrier entry 56 entries,
  −4R (it takes EVERY fresh barrier; the method says to mark the best one). It found two of Luxus's three trades of 18-20 Nov within a
  dollar (not shown or stored anywhere: his trades are never committed). Display only: no storage, no council file, no API call,
  nothing traded; hidden for the teacher and guests. Never call it a record or an edge. **The card leads the desk** (20 Nov 2026, owner: "mosha desk must be like normal desk showing the replay trades"): for the owner and readers `#mo-sopr` is first and the chart `#mo-replay` second (CSS `order`, the DOM stays), laid out like the ICT desk: one answer line (`.mo-sop-ans`), tiles (entries, reached target, total before costs, "Too few" under 20 closed else "Not a test"), Open now, the trades, closed R by UTC exit day (`byDay`, open trades never added in), and the per-type lines and the caveat in a fold; kept open in the simple phone view; a trade opened on the chart is labelled "From the replay" (`replayed: true`). Test: `tests/mosha-sop.test.mjs` (a seeded
  market: stops on the losing side, logs in time order, no look-ahead by cutting and by changing every later price).
- **The Mosha tracker: trades stored like the ICT desk's** (21 Nov 2026, owner: "do the mosha edge the same as ict with the trades").
  `council/mosha-desk.mjs` (council.yml every 3rd round beside the ICT tracker, `timeout 120`, never fails the round; `assets` is in
  the loop's sparse checkout for it) runs the SAME reading as the card (`assets/mosha-sop.js` on the page's own functions, lifted
  from market-structure.html by `loadFns`) on gold candles from `MD_BASE` and writes council-data `mosha/desk.json`
  (`{ at, through, since, counts, records }`, 600 kept). `merge`: a closed record is frozen as booked, an open one is followed, a new
  one is stamped `first` and `src` (`live` = recorded within `LIVE_S` 1 h of its entry, else `replay`), the same trade re-read
  under another id within 20 min is not added twice, a record out of the run's 14-day window is kept; `clean` stores nothing
  without a stop on the losing side. The card (`#mo-sopr`, now "Mosha trades") reads that file through `msData` first (Both / Live /
  Replay switch, "last run", "trades since"), so it shows trades when the candle service is down and keeps them past two weeks;
  only without the file does it replay in the browser. PAPER RECORD ONLY: no order, alert, mirror copy or Trader read; not a
  tested rule, never "an edge" (the barrier entry still takes every fresh barrier). `datahealth.mjs` lists the file (warn 6 h).
  Tests: `tests/mosha-tracker.test.mjs`.
  **Second source** (21 Nov 2026, owner: "if mosha cannot use oanda use something different"; OANDA answered 520 from the 20 Nov
  close on): `candles()` reads every timeframe from OANDA or, when any fails, every timeframe from Kraken's gold token (PAXG/USD,
  the Trader's own gold fallback; weekend candles dropped, `spotShut`), never a mix; the file says `feed`. On the fallback
  `merge(…, 'Kraken')` adds only entries of the last `FALLBACK_NEW_S` 2 h (stamped `feed: 'Kraken'`, a log line says the prices
  sit a few dollars from spot) and never updates a record read on OANDA; back on OANDA a Kraken record is left as it stands
  (an open one stays open: known, not solved). Not checked against the live exchange (not reachable from the build sandbox).
  **More history, and the trade on the chart** (21 Nov 2026, owner: "we need more trades, and fix the see trades on chart"):
  `node council/mosha-desk.mjs <dir> --days N` (or `MOSHA_DAYS`; the loop's own runs stay at 14) reads N days back once to fill
  the record (`KEEP` 1500); the first 90-day file: 473 records from 24 Aug 2026, 422 barrier entries −18.0R and 51 sequence
  entries −4.7R before costs (a paper record of one reading; never call it an edge). Each record carries `marks` (the BO level,
  the VR box, the CF zone; the barrier and the QM level; `clean` keeps six, checked) and "Chart" hands them and the log to
  `assets/mosha-replay.js` `specOfTrade`: the window starts 3 h before the first mark (at most 6 days back, 15-minute candles
  over 2.5 days), the log's lines are the replay's steps, the card's heading reads "This trade, on the chart", and the
  result is found on the candles (no hand exit). A logged trade without marks opens as before. The table shows 30 rows first.
  **More markets** (21 Nov 2026, owner: "more trades", twice): the SAME reading on silver, EUR/USD, GBP/USD and the Nasdaq 100
  (`MS_MOSHA_SOP.MARKETS`, tracker `OTHER`; main price source only, one market failing leaves the rest). No new entry rule: on
  another market the stop buffer, the risk limits and the smallest barrier are the same share of price as gold's dollar figures
  near $4,000 (`sizes`, the desk's own choice, said on the card); gold's figures are unchanged. A record of another market
  carries `market`, an id prefixed `<market>:` and six decimals; the card has a market filter and the chart's price scale takes
  the market's decimals. `KEEP` 4000 (14,000 since the January 2026 backfill, 21 Nov). The 90-day file: 2,186 records, all closed, before costs: gold −22.7R (473), silver −62.8R
  (416), EUR/USD +39.8R (421), GBP/USD +19.5R (459), Nasdaq −40.1R (417); −66.3R in all. A paper record of one reading before
  costs: never call a market's plus an edge. **Do not put a file of over 600 records into council-data before main's tracker
  has `KEEP` 4000** (the older tracker cuts the file to its newest 600 on its next run).
  **Open now** (21 Nov 2026, owner: "the same panel with active trades like ict desk"): card `#mo-open` first on the desk (before
  `#mo-sopr`; hidden for the teacher, kept open in the simple phone view): one card per OPEN record of the tracker's file, every
  market, whatever filter the table is on (`openPanel` / `openCard` in `assets/mosha-sop.js`): side, market, entry type, R at the
  tracker's last reading (never a live quote: said on the card), a −1R to target bar, entry / stop / target / best so far, open
  since; a card opens the trade on the chart. No open trade = one dashed line saying so. Display only.
- **LIT desk and Engulfing desk** (21 Nov 2026, owner: "The same for LIT and the same for engulfing. Plenty of trades and same panel
  like ict"). The desk switch is **ICT | Mosha | LIT | Engulfing** (`#lit` / `#v-lit`, `#eg` / `#v-eg`, class `adm`, permission
  `desks`; `tests/qa-sweep.test.mjs` no longer lists `v-lit` as removed: this LIT desk is new, the 8 Nov one stays gone).
  - **Trackers** `council/edge-desks.mjs` (council.yml every 3rd round after the Mosha tracker, `timeout 150`, never fails the
    round; `--days N`, `--only lit|eg`) → council-data `lit/desk.json`, `eg/desk.json`, in the Mosha file's shape (it shares
    `bars`, `clean` and `merge` of `council/mosha-desk.mjs`; a record carries `label`, kinds `eg-<tf>` / `lit-<set>`).
    **Engulfing** (`egTrades`): the live Gold daily engulf rule (close beyond the last opposite candle of the 3 before, right
    side of the 20-candle average; limit at that candle's edge, stop past its far edge, 10R, 1R trail from +2R, out after 10
    candles; a close through the zone or 20 candles cancels) on D1 (trading days, `foldWeekend`), H4 and H1 of the Mosha five
    markets, buys AND mirrored sells, one order a zone, the Trader's cap of 3 not applied. The H4 / H1 readings, the sells and the
    other markets are the desk's own choice. **LIT** (`litTrades`): `council/lit.mjs` `fbosCandidates` on eleven markets
    (`MS_MOSHA_SOP.ALL`), the first of `LIT_SETS` that fills: `rule` (the pre-registered execution), `loose` and `break` (the
    8 Nov replay's study executions, restored from the removed `council/lit-replay.mjs`), managed by the LIT study's own
    `managePosition` (break-even after two swing breaks, out at the New York day's end), one position at a time a market.
    Sizes on a market other than gold are the same share of price as gold's (`sizes`). No costs are charged.
  - **Page** `assets/desk-trades.js` (`renderEdgeDesk(k)`, `MS_EDGE_DESKS`): per desk the Open now panel (`[data-dk="open"]`),
    then the trades card (filters by entry type, market and Live / Replay, tiles, 30 rows then "Show all", closed R by day, "What
    this is"). Reads only the stored file through `msData` (no browser replay). The Mosha desk's style sheet is copied once at
    run time with `#v-lit` / `#v-eg` in place of `#v-mosha` (`#ms-dk2-css`), so both desks look like it with no second sheet.
    "Chart" LENDS the page's one replay chart: `#mo-replay` is moved into the desk (`borrowChart`; the Mosha examples' picker and
    legend hidden there) and put back when the Mosha desk opens (`returnChart`, a marker `#mo-replay-home`).
  - First files: Engulfing 1,503 records over 90 days (+57.7R before costs: H1 1,171 trades +36.0R, H4 284 +5.0R, D1 48 +16.7R);
    LIT 348 over 180 days (+6.9R: loose 311 −14.5R, break 20 +25.2R, rule 17 −3.5R). PAPER RECORDS of one reading with NO costs
    (an H1 engulf's stop is a few pips, so costs would take a large share): never call either total an edge; the LIT study was
    inconclusive and the engulf's book study failed its bar. Tests: `tests/edge-desks.test.mjs`.
  - **P&L calendar on the three desks** (21 Nov 2026, owner: "Calendar as well"): `MS_MOSHA_SOP.calMonth` (pure) / `calHTML` in
    `assets/mosha-sop.js`, used by the Mosha trades card and by `assets/desk-trades.js` in place of the "Closed R by day" tiles: a
    month grid (Monday first) of closed R by the UTC day a trade ended, arrows to the months that have a close, a tint by size,
    a day opens its trades with "Chart"; it follows the card's filters; open trades are never added in; before costs. Styles
    `.mo-cal*` in `#ms-mosha-css`.
  - **A desk's trade opens over the page** (21 Nov 2026, owner: "the chart should open before and after like council, I don't like
    this thing going down to the chart"): `msMoshaReplayDialog(trade, host)` in `assets/mosha-replay.js` moves the page's one replay
    card `#mo-replay` into `<dialog id="mo-rp-dlg">` made INSIDE the desk's own view (so the desk's styles still reach it; a
    placeholder `#mo-replay-dlg-home` holds its height, the page behind does not move) and puts it back on close. Header: the
    trade's name, **Before** (the chart as it stood at the entry) / **After** (the whole trade, the default), Close; Escape and a
    click outside close. Every "Chart" button, Open now card and calendar day row of the three desks uses it (a day's row is
    clickable as a whole); the Mosha examples' picker stays on the desk. The trade history was rebuilt from 1 Jan 2026 the same
    day (`KEEP` 14,000): Mosha 7,618 records, Engulfing 5,326, LIT 604; paper records before costs, never evidence.
  - **MSNR desk, and three zone methods on the Engulfing desk** (21 Nov 2026, owner: "do the edge desk for msnr", "improve the
    engulfing, learn from these documents"; four private documents and the direction skill, read in the desk's own words and
    NEVER copied or named in the repository: a test bans the identifying words). The desk switch is **ICT | Mosha | LIT |
    Engulfing | MSNR** (`#msnr` / `#v-msnr`, permission `desks`; `assets/desk-trades.js` `DESKS.msnr`, file `msnr/desk.json`).
    `council/eg-methods.mjs` (pure): `zones(C, tf)` (an engulf = a candle closing beyond the high / low of the opposite candle
    before it; the zone is that candle's range; `touch`, `fail`, `end`: a zone still alive at the newest candle has no end),
    `methodTrades` = kinds `eg-plan` (the Daily's last engulf gives the side; price in an H4 zone of that side, a 15-minute
    engulf, then on M5 an opposite zone fails and a limit rests at the M5 zone behind it), `eg-simple` (the same entry where
    the Daily is not on that side) and `eg-direct` (a fresh H4 zone left alone for two H4 candles, a fresh H1 zone inside it,
    a fresh M15 zone inside that, a limit at the M15 zone): stop 30 pips ($3.00 on gold; the same share of price elsewhere),
    target 2R (the direct entry's target is the desk's choice), out after 24 h, one position at a time a market.
    `snrTrades` (gold only, kind `msnr-sop`): a Daily candle rejects a Daily level and an H4 candle breaks its last swing the
    same way within 3 days = the side; in an H4 zone of that side (or an opposite zone that failed) a 15-minute engulf, a limit
    at its zone, stop 30 pips, target 90 pips, at most 2 a UTC day; the plan's second entry type is not written.
    `council/edge-desks.mjs` `msnrTrades` (kinds `msnr-main` 12-16 UTC / `msnr-other`): the `msnr-entry` study's own
    `candidates` / `calls` / `simulate` (imported; `P.PAD` / `P.MIN_R0` scaled for another market inside a try / finally), the
    call from hourly candles grouped into the study's UTC 4-hour buckets (`extra: { '1h': 170 }` days of history), entries
    WITH the call only, 1.5R, 12 h. `DESKS` = eg, msnr, lit; the loop's step is `timeout 280`. First files from 1 Jan 2026,
    before costs: Engulfing 6,172 records (H1 4,051 +119.8R, H4 1,093 +21.3R, D1 182 +22.9R, plan 408 +32.8R, simple 396
    +22.0R, direct 42 −6.0R); MSNR 6,912 (other hours 5,208 −191.6R, 12-16 UTC 1,416 −64.1R, gold plan 288 −48.0R).
    PAPER RECORDS of readings with no costs: never an edge (`desk-slices` showed the engulf reading is zero before costs on
    2020-26 and loses after them; `msnr-entry` FAILED). Tests: `tests/edge-desks.test.mjs`.
  - **Marking audit: the desks follow the methods' own definitions** (21 Nov 2026, owner: "make sure you are marking the key levels
    such as V level, engulfing, EG fail, BO, VR, CF … some of them you are not following the strategy rigorously"). Checked
    against the owner's private documents (never copied) and fixed: (1) **Mosha sequence**: the VR and the CF must each be a BO
    Structure (a QM, `e.structure !== false` in `msMosha`; `sopTrades` now hands the flag over), never a continuation break; a
    record carries `deep` (did the pullback reach 50% of the range before the CF: recorded, not required, by the owner's 13 Nov
    reading) and a "50% of the range" mark. (2) **Barrier entry** (`assets/mosha-sop.js` `BARRIER`): the method's own table, D1
    barrier confirmed on H1, H4 on M15, H1 on M5, M15 on M1 (it was H1 and M15 barriers both on M1); the CF is a QM on that
    timeframe within `BARRIER_WATCH` 60 candles of the first touch, and the entry is the PULLBACK to the level it broke (a limit
    for `BARRIER_FILL` 12 candles, read on the finest candles; it was a market entry at the QM close); label "H4 barrier · BO
    origin" / "iBO origin". (3) **Engulf zones** are BODY engulfs, zone from the pair's wick to the engulfed candle's open
    (`zones`); **A / V levels are turns of the CLOSES** (line chart), never wicks. (4) **MSNR direction** is the desk's own
    `council/eg-methods.mjs` `direction(work, keyOf, htfSec)` (the failed study's detector is no longer used for the call):
    Daily key levels = V / A levels, EG zones, EF (an EG zone that failed, turned) and the dominant pair; a switch needs a
    tapped Daily level and an H4 close beyond the last A / V level that existed BEFORE the tap (external); `events[]` carries
    the zone, the tap and the level. (5) **Every record's chart marks name its key levels** ("Daily V level", "Daily EG zone",
    "H4 A level · BO buy", "H4 EF (zone failed)", "M15 EG zone", "M5 EF (zone failed)", "M5 EG zone · entry", "M5 VR",
    "M5 CF zone", "M15 CF (QM)"; `clean` keeps 8 marks). Not written, said on the desks: open-close levels, the gold plan's
    second entry type, "mark the BEST barrier" (every fresh BO / iBO origin is taken). These are readings, not tested rules.
  - **The readings after the audit, tested** (21 Nov 2026, owner: "do a study in how to improve each edge";
    `research/edge/desk-rigor/`, PREREGISTRATION.md committed alone first; `run.mjs fetch|market <key>|report <dir>`). The desks'
    own code on gold, EUR/USD and GBP/USD, OANDA M5, in sample 2020-23, out of sample 2024-25 (nothing of 2026), net of costs,
    month-sum t, Holm over 13 tests. **FAIL, 0 of 13.** Readings, out of sample, R a trade after costs: Mosha sequence −0.172
    (n 978, t −2.22), Mosha barrier −0.113 (n 2,112, t −2.12), engulf plan −0.069 (n 893), simple −0.068 (n 1,008), direct
    −0.075 (n 97, too few), MSNR with the direction −0.300 (n 3,957, t −11.87), MSNR gold plan +0.079 (n 775, t 1.31, and
    −0.042 in sample). Conditions the methods name (50% pullback before the CF, CF clear of the VR, a major-BO barrier, with the
    Daily structure, plan against simple, with against the direction): none picks better trades (largest t 1.51). Before costs
    the engulf methods are about zero. The M15 barrier on M1 was not tested (no one-minute history). The desks stay paper
    records of one way to read each method; none of these conditions is made a requirement; do not look at them again on
    these years. Test: `tests/desk-rigor.test.mjs`.
  - **Direction: the tap candle can be the breakout candle** (21 Nov 2026, point-by-point check of `direction()` against the
    direction procedure): a working candle that tapped the key level AND closed beyond the external level was read one candle
    late, or at a later re-break; the tap is now read before the break in the same candle (about 6-10 of 163 switches a
    market move, 2019-26). Checked and left: A / V levels on closes, the dominant pair, EF from a failed EG zone, the level
    fixed at the first tap, no switch without a tapped level. The desk's own choices stay `DIR` (2-candle turns, a level's
    life 60 candles, 10 candles from tap to break) and the opposite structure at the tap.
  - **Gold plan: the H4 break reads an A / V level of the closes** (21 Nov 2026, same check): `snrSides` confirmed a Daily
    rejection by a close beyond the last H4 swing of the WICKS; it is the last H4 A level (V for a sell), a turn of the
    closes, like every level on these desks; mark "H4 A level · BO buy". On gold 2020-25 after costs: in sample -0.047R
    -> -0.050R a trade (n 1,452), out of sample +0.073R -> +0.058R (n 780, trade t 0.91): nothing changes in `desk-rigor`.
  - **Mosha sequence: no entry once the target was reached** (21 Nov 2026, same check): `msMosha` took an EG after price had
    already traded to the VR's extreme (the target) and come back; that move is done (`vr-broken`, repeat the SOP). Gold
    2025: 266 -> 249 sequence entries, the 17 dropped summed +0.14R, so the record barely moves.
  - **LIT desk: each execution is its own stream** (21 Nov 2026, same check): `litTrades` recorded a sweep under the FIRST
    execution that filled, so "market on the break" held only sweeps whose limit orders later did not fill (the look-ahead
    by selection `desk-slices` T3 named). Now every sweep is tried with every execution (`rule`, `loose`, `break`), one
    position at a time per execution and market; `first: true` is the old reading, used only by the desk-slices study.
  - **Barrier entry: the confirmation starts when price is AT the barrier** (21 Nov 2026, found on a chart): the zone's
    `touch` is the OPEN time of the barrier-timeframe candle that came back (an H4 candle for an H4 barrier), and the QM was
    looked for from that time, so a QM that closed hours before price reached the barrier inside that candle was taken
    (knowing the candle would touch: look-ahead). The return is now the first of the finest candles that trades into the
    zone, and the confirmation is read from the candle holding that moment. Gold 2025, D1 / H4 / H1 barriers: 460 -> 462
    entries, 23 changed, +4.0R -> +18.0R before costs.
  - **Independent audit of the Mosha replay** (21 Nov 2026, a separate read-only review; three confirmed defects fixed):
    (1) a sequence entry is recorded only AT the candle whose close is its EG (`M.trade.fillT !== L[i].time`): the
    1,500-candle window slides, so a later look could re-read an old stretch and record an entry days after the fact (one
    such row was +20.95R on the test market); (2) `msMosha`: a wick back to the VR's extreme between the VR and the CF also
    ends the move (`xHit`), not only a candle after the CF; (3) `zonesOf` lists breaks by time, so a zone belongs to the
    EARLIEST break of its origin candle and a later BO never makes a visited barrier fresh again. Test: "no hindsight"
    (unaligned cuts, three markets, every full-replay entry must exist when cut just after it). Gold 2025 before costs:
    sequence 249 -> 231 entries, -15.7R -> -5.4R; barriers 462 -> 466, +18.0R -> +30.0R.
  - **Independent audit of the Engulfing / MSNR / LIT trackers** (21 Nov 2026, a second read-only review; each confirmed
    defect fixed and pinned by an "audit:" test in `tests/edge-desks.test.mjs` that fails on the code before):
    (1) LIT: a trade still running on the last candle read was booked "day end" and frozen (the study's management calls
    the last candle the day's end): it is open now; (2) MSNR on 5-decimal markets: the failed study's code rounds stops and
    exits to 3 decimals (written for gold), so every forex stop sat on a 0.001 grid and "target" trades booked odd R; the
    desk now works the stop and the result out itself at full precision (`msnrSim`); **every MSNR figure on a forex pair
    before this is wrong, `desk-rigor` R6 on EUR/USD and GBP/USD included**; (3) LIT "market on the break" entered up to
    20 minutes before the M15 sweep was confirmed: the entry is the later of the candle after the break and the candle
    that closes with the confirmation (`mk`); (4) a LIT limit's fill candle that also reaches the stop is stopped; (5)
    `egTrades` reads signals from `EG.life + EG.hold` candles before the window, so a daily order placed earlier still
    fills and closes (its record stayed open for good) and a zone keeps its one order at the window's edge; (6) the gold
    plan books in the order of the FILLS (a signal was dropped because an earlier signal's limit would fill later); (7) a
    candle that opens beyond the stop exits at its open, worse than -1R (`egOutcome`, `outcome`, the Mosha `outcome`);
    (8) `snrSides`: the H4 candle must TAKE the level (the one before had not closed beyond it); (9) a method trade's 30
    pips scale from its own entry price, not the newest price (a stop changed between two reads). Direction: a zone tapped
    just before the working chart's BO the other way now counts (`q.opp`: a BO the other way at the tap or after it), and a
    switch's zone is marked from when it was known (`known`). Left: `merge`'s 20-minute near-duplicate rule; the LIT and
    MSNR size scale still reads the newest price; engulf life and hold are calendar time (as the live rule).
  - **Third independent audit: the store and the chart** (21 Nov 2026). The store held up (closed records frozen, no
    record lost or stuck on the Engulfing and LIT desks over 1,235 rolling runs; tiles, calendar and filters equal the
    records). Fixed: (1) **a desk trade's chart shows the trade as BOOKED** (`spec.stored`, `how` = the stored status):
    the chart used to work a second result out from the first stop and target, so a trailing-stop win read "neither stop nor
    target", a time exit "stop touched", a stored loss on a limit's fill candle "target reached"; now "filled …, trailing
    stop … (+1.07R)". The owner's own log and the examples are still worked out on the candles. (2) **Before** ends at the
    last candle CLOSED at the entry (it drew the fill candle and sometimes the exit), shows the planned entry / stop /
    target and the marks known by then (`nowOf`), and its line says nothing of the result. (3) **Play** stopped at once on
    the LIT, Engulfing and MSNR dialogs (it tested the Mosha view): it follows the card. (4) `merge` `near()` dropped a real
    re-entry within 20 minutes of a closed trade (3 of about 270 MSNR records): only a record at the same price while the
    stored one has not ended is the same trade. (5) the one unescaped record field on the desk rows. Known, left: a
    `--days` backfill of barriers is not exactly what the loop would have recorded (zones read the whole history given); an
    open record the run no longer reads stays open (not seen in practice: the longest ran 5.8 days of a 14-day window).
  - **A stop does not change between two reads** (21 Nov 2026): on a market other than gold the LIT buffer and the MSNR
    buffer / smallest stop scaled from the NEWEST candle's price, so a later read gave the same trade another stop (an open
    record's stop moved; a rebuild differed from the loop). They scale from the trade's own price now (LIT: the sweep's
    extreme, `stopExtra(atr5, px)`; MSNR: the entry, the study's candidates listed with `PAD` / `MIN_R0` 0 and both applied
    in `msnrTrades`). Gold is unchanged; stored closed records are frozen as booked. Test in `tests/edge-desks.test.mjs`.
  - **An open record the run no longer reads is settled** (21 Nov 2026): `council/mosha-desk.mjs` `settle(records, freshIds,
    M5, market, feed)`, run after `merge` by both trackers: an OPEN stored record of the market just read that the run did not
    give again (a slid window, a moved id) is closed on the 5-minute candles after its entry at its STORED stop and target
    (stop first in one candle, a gap at the open), marked `settled: true` with a log line; neither reached = still open.
    Never a record the run read, of another feed or market, or from before the candles on file. It stayed open for good
    before. A plain settlement: it does not apply a reading's trail or time exit. Test in `tests/mosha-tracker.test.mjs`.
  - **The documents checked page by page by an independent reader** (21 Nov 2026, owner: "make sure everything you understand
    from the documents, and how to apply"; every page image read against the code). Fixed, each with a test: (1) **Mosha
    sequence: a CF inside the VR is the method's "likely to fail" case**: `sopTrades` records no entry (`case === 2`; `o.case2`
    brings them back for research only); (2) **plan / short method: a FAILED opposite H4 zone is a zone too** (`h4Zone`, as the
    gold plan already read it), mark "H4 EF (zone failed)"; (3) **the trigger is a 15- OR a 30-minute engulf** (`triggers`,
    `m30of`: 30-minute candles from the 15-minute ones; plan, short method and gold plan; a gold-plan record on M30 has id
    suffix `-30` and `l: '30m'`); (4) **direct entry: "inside" is wholly inside** the zone above (an overlap was enough);
    (5) **exits are the stop or the target** on the three engulf methods and the gold plan (the 24-hour exit was the desk's),
    and the gold plan has no one-at-a-time rule (its own limit is 2 a day). Left and said to the owner (need the teacher's
    or the owner's wording, or are the owner's own earlier choices): the sequence's EG entry, $0.30 stop and VR-extreme target
    (owner, 12 Nov: "i want eg as entry"); the 50% pullback not required (owner, 13 Nov); a QM required for the VR and CF (the
    page can also be read "preferred"); the barrier entry at the broken LEVEL (the pictures suggest the origin zone of the
    confirming leg); the second-BO barrier entry (not coded); VR and CF boxes as barriers and barriers against the direction
    "only give a rejection" (every barrier gets 3R); internal breakouts traded with the same sequence; the sequence's ladder
    below H1 (the pages keep direction on Daily / H4 / H1); "strong" H4 BO in the gold plan undefined; trailing the direct
    entry's stop with the M5 EF. The direction procedure is on no page (it is the direction skill's text, checked earlier).
    `research/edge/desk-rigor` was run on the code BEFORE these five changes: its result stands as the record of that code.
  - **Barriers with and against the direction** (21 Nov 2026, the pages: a barrier with the direction runs, one against it
    "only gives a rejection"): `barrierTrades` reads the structure of the timeframe above the barrier's (`UP`: D1 over H4, H4
    over H1, H1 over M15; none for a D1 barrier; `dirAt`, candles closed when price came back) and records `withDir`
    (true / false; kept by `clean`), names it in the label ("· with H4" / "· against H4") and the log; the desk's rows say so
    and "By entry type" lists the two apart. Entry, stop and the 3R target are unchanged (the method gives no other target).
  - **The CF as a barrier** (21 Nov 2026, the pages give the sequence's entry as the BARRIER entry "before or after the CF"; the
    EG entry stays as the owner's own choice of 12 Nov): `sopTrades(…, { cfOut })` hands over each clean CF zone (never a CF
    inside the VR) once, at the candle that first shows it; `barrierTrades(…, { extra })` reads it like any barrier (return on
    the finest candles, a QM on the table's confirmation timeframe, the pullback limit at the broken level, stop past the
    extreme made there). Only CF zones on H4, H1 and M15 have a confirmation timeframe in the table. Target: the VR's extreme
    when it is 1R or more away on the winning side (the sequence's own target), else the replay's 3R. Record: `kind: 'barrier'`,
    id `bar-cf-<tf>-<fill>`, label "H1 CF barrier · H4 BO". Without `extra` nothing changes (`desk-rigor` passes none).
  - **A desk trade's chart stays readable** (21 Nov 2026, `assets/mosha-replay.js`, display only): the window opens before the
    first mark made in the 36 hours before the entry (an older Daily / H4 mark is drawn from the left edge, it no longer zooms
    the chart out six days); a mark more than half the candles' range away from them is kept out of the price scale (`setTf`)
    and named at the top or bottom edge with its prices ("▲ Daily EF zone 4103.52 – 4141.60"); a small zone's label sits to
    its left; no tag is drawn over another (`placed`, 20 px steps). Test: `tests/mosha-replay.test.mjs`.
  - **A limit's fill candle: only the stop counts** (21 Nov 2026, found on the charts). `egOutcome` (`council/edge-desks.mjs`),
    `outcome` (`council/eg-methods.mjs`) and the Mosha barrier (`assets/mosha-sop.js` `outcome(tr, bars, after, limit)`) counted
    the fill candle's favourable extreme toward the target, the best-so-far and the trail, though it may have come BEFORE the
    fill. Now that candle can only stop the trade (the worst case). On the 2026 paper record: engulf plan +112.7R → −106.3R
    (804 trades), simple +61.1R → −104.9R, direct +4.0R → −20.0R, H1 engulf +118.0R → +82.1R, H4 +21.3R → +5.5R, MSNR gold
    plan −28.0R → −52.0R; LIT already refused such a candle. `desk-rigor` was run again (RESULT.md "After the result": every
    limit reading worse, no verdict changed); `desk-slices` T1 / T2 (the engulf reading) were measured with the flaw and failed
    anyway. Every desk total before this fix was flattered: never quote one.
  - **Every page rule applied, second pass** (21 Nov 2026, owner: "apply the edge to the detail", "recheck all the documents"; a
    read-only page-by-page recheck found nothing that contradicts a page). Mosha (`assets/mosha-sop.js`): the **Janda** entry (after
    the QM at a barrier, the next normal BO the same way, limit at its level; `bar-j-…`, "· Janda"; H4 / H1 barriers also on M1,
    "· Janda (M1)"), the **VR box as a barrier** (handed over with its clean CF, target the CF zone's near side when 1R or more, else
    3R), **internal BOs run the whole sequence** (`sop-i-…`, `o.ibo: false` turns it off), a CF is handed over only on the candle that
    made it and never after it failed or the VR extreme was reached, and a CF barrier takes no entry once price reached the VR extreme.
    Gold plan (`council/eg-methods.mjs`): the **second entry type, a QM** on M15 / M30 (`qmSetups`, kind `msnr-qm`; the shape is read
    from a sketch, `QM.wait` 20 candles is the desk's), Daily **open-close levels** (two same-colour candles) in `snrSides` and as
    kind `oc` in `direction()`. Direct entry: **no target, the stop trails** to the far edge of each failed opposite M5 zone
    (`efTrail`, status `trail`, `stopNow`; `clean` keeps `stopNow` and a null target, which it used to store as 0; `settle` settles at
    `stopNow`). Not coded, owner / Luxus questions: entry at the broken level vs the confirming leg's origin zone; a target for a
    barrier against the direction ("only a rejection", no size); the M30 steps of the ladder; the repeat of the SOP inside the CF and
    trading a failed CF; QM required vs preferred; "strong" H4 BO; "the best barrier".
  - **The owner's four readings** (21 Nov 2026, after comparing the desk with his five example trades; owner chose each): (1) every
    simple-QM barrier is recorded twice, at the broken level and at the zone's near side ("· at the zone", id `-z-`); (2) H4 and
    M15 barriers are also confirmed on M5 ("· M5 confirm", `-m5-`, `M5_ALT`); (3) a swept swing (3 a side; the first candle beyond
    it closes back inside) is a barrier from the level to the wick ("sweep barrier", `sw-`, `sweepsOf`), and a zone is used again on
    each later visit (left by a closed candle wholly outside, not broken; "· second visit", `-v<n>-`); (4) the desk's VR runs from the
    extreme to the nearest internal swing confirmed by then (`msMosha(…, o)` `o.near`, the desk's default; the charts' layer keeps the
    old box). The older BARRIER readings are unchanged (pinned by hash on the code before them, `near: false`, no CF / VR hand-over); the sequence, CF and VR barriers do change with the nearest-swing VR, which is the desk's default (review, 21 Nov 2026); a new reading is deduplicated only against its own kind, and `merge`'s
    near-duplicate rule applies only within one reading. Of the five examples, 2 Nov buy and 2 Nov sell are now caught; 10 Nov is
    found at his level but entered earlier; 28 Oct (an M5 box at the pullback's spike) and 29 Oct (an M5 break zone) are not. The
    record is about four times larger (30 days: 3,136 records, 4.7 MB); `KEEP` 14000 now holds about four months.
  - **Review of the second pass** (21 Nov 2026, independent read-only review; each fix has a test that failed first): (1) `settle`
    applied a trailed stop from the fill on: a record now carries `stopAt` (when the trail moved; `clean` keeps it) and `settle` uses
    `stopNow` only from that candle (without it, the opening stop); (2) `qmSetups` gave the same QM twice when two heads sat under one
    shoulder and break (the copy took one of the gold plan's two slots a day): one per tf / side / shoulder / break; (3) a limit placed
    before the 5-minute candles on file filled at their first candle: skipped; (4) the plan's hour and the gold plan's two hours are
    clock time (they counted candles, so a window ran over the daily break or a weekend); (5) a stop that gapped books worse than −1R
    and the log now says so.
  - **Review of the Mosha readings** (21 Nov 2026, independent read-only review): an M1 Janda of an H1 / H4 barrier gave exactly
    the order of the M15 barrier's own Janda (same side, entry, stop, fill minute) and both were stored, each −1R counted twice: an
    M1 Janda is a reading of its own now (`isNew`), dropped when it repeats an order; a barrier id carries its side before the fill
    time (`…-b<time>` / `…-s<time>`), since a buy and a sell can fill in one minute and the store kept only one.
  - **Settling reads the fill's candle** (21 Nov 2026): `settle` starts at the 5-minute candle that holds the fill, which can only stop
    the trade; `endT` is that candle's open. After-costs figures were added and taken out the same day (owner: "forget the costs").
  - **The desk files are light** (21 Nov 2026; mosha/desk.json had reached 20 MB, three quarters of it logs and chart marks):
    `council/desk-store.mjs` `writeDesk` writes `<desk>/desk.json` WITHOUT `log` / `marks` (+ `detail: { dir, by: 'day' }`) and
    `<desk>/detail/<YYYY-MM-DD>.json` = `{ <id>: { log, marks } }` by the UTC day of the entry (written only when it changes; a
    day no record points at is removed AFTER desk.json is written); `readDesk` joins them back for the trackers (a desk.json or
    day file that does not parse stops the run; an older desk.json with logs inside is read as it is). The page reads the light
    file and one day file only when a trade's Log or Chart is opened (`MS_MOSHA_SOP.withDetail`; "Reading the log…", and "could
    not be read" when the day file fails). Never publish a light file to council-data while main's trackers predate the store
    (they would read it as records without logs and write them back so).
  - **Exits tested on the desks' own trades** (21 Nov 2026, owner: "check how will look if u target 1/2/3 rr or tralling stop on
    all edges"; `research/edge/desk-exits/`, PREREGISTRATION.md committed first; `run.mjs fetch|run <dir>`). 30,904 closed 2026
    records of the four desks, each run alone on OANDA 5m from its own fill and opening stop with a 1R / 2R / 3R target or a
    trailing stop 1R behind the best price from +1R (5-day cap), against the booked R; before and after the desk-rigor costs;
    paired month t, Holm over 60. **1 of 60 better on the bar**: Engulf short method with the trailing stop, −0.156 -> −0.060R a
    trade after costs (t 3.42), STILL A LOSS. The trailing stop is the least bad exit on most losing groups (Engulf plan, MSNR,
    LIT loose); 1R targets are the worst almost everywhere; no exit makes a losing group profitable after costs. The comparison
    with the booked R also carries harness differences (5m fills, the 5-day cap). In sample: no exit is changed on any desk.
  - **Half at +1R, the rest left to run** (21 Nov 2026, owner: "plenty of them could be winner", "yes"; `research/edge/desk-partial/`,
    PREREGISTRATION.md first, amended before any result when the EG rule changed). PT = half closed at +1R, the rest trailed 1R behind
    the best price from the entry; P3 = half at +1R, the rest to 3R with its stop at the entry. Stage A (the desks' 2026 records,
    descriptive) and stage B (the desks' code on gold, EUR/USD, GBP/USD 2020-2025, 116,330 trades, out of sample 2024-2025, after
    the desk-rigor costs). **FAIL, 0 of 30**: no group is profitable out of sample with either exit, and neither beats the desk's
    own exit on the bar. Out of sample every group loses after costs whatever the exit; the plain trailing stop is the least bad
    on most. Stage B's Mosha sequence ran before the owner's 21 Nov "M15 turned sell / sell the VR retest" change.
  - **EG = a close beyond the opposite candle's HIGH (buy) / LOW (sell)** (21 Nov 2026, owner: "u marking the eg wrong", chose
    "close above the HIGH"): `council/eg-methods.mjs` `zones` (it was a body engulf, a close beyond the other's open). Affects the
    Engulf plan / short method / direct entry, the MSNR gold plan and the direction's Daily EG levels. The stored desk records
    from before it are as booked under the old rule until the histories are rebuilt.
  - **A turned chart sells the VR retest** (21 Nov 2026, owner on two EUR/USD buys: "this should be a sell"; chose "Both", "the
    last low", "the top of vr or entry on new cf made once touch and cf box high is the sl"): in `sopTrades`, once the chart
    under the BO has its newest internal break (3 candles a side) the other way after the BO (`turnAt`, kept for that BO; read
    whatever `ibo` says) and price has gone 1R (VR top to level) past the VR level (armed: a normal pullback also breaks small
    swings, so the turn alone stops nothing), the BO gives no more entries; instead the VR level is traded the other way when
    price comes back: entry A at the level, stop past the VR's top (`sop-vr-`), or entry B on a new CF (BO Structure) after the
    touch, stop past that CF box (`sop-vc-`); target the last low before the touch (high for a buy). A close past the VR's top
    ends it. No minimum R (not answered). `retest: false` turns it off. EUR/USD 20 Nov: the 13:20 buy is gone, a sell at
    1.09914 (stop 1.1011, target 1.09569) instead. Not tested: a reading, not an edge.
  - **The Mosha desk keeps gold, EUR/USD and GBP/USD** (21 Nov 2026, owner: "mosha keep gold and eurusd and gbpusd"):
    `MS_MOSHA_SOP.MOSHA` (`MARKETS` stays the Engulfing desk's five); the tracker reads `OTHER` = EUR/USD and GBP/USD and drops
    every other market's records before it writes (`keepMarkets`); the card shows only those three markets. Silver and the Nasdaq 100
    records (about 5,300 in the 21 Nov rebuild) leave the file on the first run of the merged code.
  - **Plan / short method: the failed M5 zone must be at the zone** (21 Nov 2026, owner on a EUR/USD plan buy of 17 Nov: "stupid
    loss, there is no eg sell fail on m5 to enter buy"; its "M5 EF" was a 1.4-pip sell engulf above the H4 and M15 zones, the
    engulfing skill: "the EF that counts = the close through the last opposite engulf formed into or at the zone"): in
    `methodTrades` the opposite M5 zone that fails must touch the H4 zone or the M15 / M30 engulf zone (`atZone`). On the 2026
    record (five markets, before costs): plan 998 -> 714 trades, -40.9R -> -13.9R; short method 966 -> 692, -86.6R -> -22.9R.
    Still losing; a reading, not an edge.
  - **An EF counts like an EG, on the MSNR gold plan** (21 Nov 2026, owner: "the fail is the same logic as entry for other
    timeframes", chose "EF counts like an EG"; then "keep the msnr"): `triggers(M15, true)` (the gold plan only) adds the opposite
    15- / 30-minute zones that FAILED as triggers the other way (`efsOf`, `ef: true`, from the close that broke them, their own box
    as the zone; `zones` keeps the fail candle `fi`; id suffix `-ef`, mark "M15 EF zone · entry"). Tried on the Engulfing plan and
    short method too (EF triggers and M5 EF entries): plan 714 -> 1,373 trades, -13.9R -> -159.9R; short method 692 -> 1,278,
    -22.9R -> -92.6R, so they keep EG triggers. Gold plan 2026 before costs: 233 -> 299 trades, -11.0R -> +13.0R (EF triggers
    133 trades, +19.0R). A paper reading, not an edge.
- Tests: `tests/mosha-desk.test.mjs` (permissions, the stop rule, R on the server, `pre`, the locks, statistics, the candle check,
  CSV, page wiring, the studies' figures). The page smoke test opens `#mosha`.
- **Graphite look** (16-17 Nov 2026, `docs/design/aureum-theme.md`; the owner rejected black-and-gold for graphite grey): display
  only, in `<style id="ms-mosha-css">`. `html` defines `--mo-*` aliases (each reads an `--au-*` token, falling back to the
  page's older variable), and `#v-mosha, .mo-tut, .mo-lv-dlg, .mo-l-dlg` point the older names the rules use (`--panel`,
  `--ink*`, `--line*`, `--accent`, `--gold*`, `--buy` / `--sell`, `--sans`) at them, so the desk and its three dialogs follow the
  tokens with no rule rewritten; the desk's old gold marks (`--mo-gold`) are the steel-blue accent. Generic card, title and
  button rules sit EARLY in the block (later, more specific rules such as the green "That is right" must still win); the
  "last word" rules sit just before the light-theme `--buy` / `--sell` line (kept: it is AA and pinned). One primary button a
  view ("Send to the desk"; the guide's tutorial button is secondary). Markup, ids, gates (`#mo-rules`, `#mo-cycle`, `#mo-lux`
  hidden for the teacher) and the French dictionary unchanged.

## Mosha cycle: a main paper system (11 Nov 2026, owner: "H4 move, H1 ChoCh tells pullback or retracement started, M15 / M5 to entry and target H4 or H1 … the ai should trade with the bot"; chose "main system")
`council/mosha-cycle.mjs` (pure: `cycleState`, `cycleTrades`, `cycleText`) + the Trader block after Mosha BO (user rule
`mosha-cycle`, `config.moshaCycle`; records `k: 'mcycle'`, ids `xau-mcycle-<leg>-<H4 break time>`). Gold only. From the BO
events the Trader already builds (closed candles): the last H4 BO = the move (origin edge `far`, broken level), the first H1 BO
the other way after it = the H1 ChoCh, the pullback started; `ext` = the move's extreme on H1 candles up to that ChoCh.
Leg `pull`: the first M15 or M5 BO with the pullback after the ChoCh → limit at the broken level, stop $0.30 past its origin,
target the H4 50% (`p50`). Leg `main`: after it, the first M15 / M5 structure flip back with the H4 → same entry and stop
rules, target the H4 extreme `ext`. Valid 24 h, out after 72 h, no break-even; one open trade per leg. Shadow (`blockedBy`)
when the target is under 1R (`room`), the leg already has a trade (`cap`) or price is past the stop (`price`). Every trade has
a stop on the losing side (the function returns nothing without one). A main system: in `SYS_K` / `MAIN` / `SYSG` / `SYS_ON`
(page) and `api/_guestcut.js`, the Trader's `SYSK` and retire list; alerts, futures tickets and the council demo account take
it like any non-shadow trade. Not yet in the decay monitor, expectations or book weights (no base study). **Not a tested
edge**: the mechanical studies of this cycle (mosha-retrace, mosha-cycle) did not pass; the owner chose to trade it on paper
and judge its forward record. `snapshot.moshaCycle` → `#ms-rep-mcycle` under the Mosha BO chain line. Tests:
`tests/mosha-cycle.test.mjs`. Owner, 12 Nov 2026: keep it as a main paper system ("Yes to all"; docs/owner-decisions.md item 48).
12 Nov 2026: owner-shadowable like the others: `cycleBlockers(o, trades, price, ownerSh('mcycle'))` (pure, in mosha-cycle.mjs)
adds `'owner-shadow'` when `config.ownerShadow.mcycle` is set (none today: live records unchanged, pinned against the old
blockers); the one-per-leg cap and `snapshot.moshaCycle.open` count `ownStream`, not `!x.shadow`; a trade already open stays
live. The Analyst's "Live gold systems now" table has a "Mosha cycle" row (`tests/analyst-gold.test.mjs` now expects 9 systems).
**14 Nov 2026, owner decision 54 ("Make it a paper shadow"):** owner rule `mcycle-shadow` adds `mcycle` to `config.ownerShadow`, so its
new trades are paper shadows (`blockedBy ['owner-shadow']`, never alerted, no council demo copy); an open trade runs to its exit.
Why: both studies of the live code fail after costs (`research/edge/mcycle-base` 2020-26 −0.574R, n 115, t −3.99;
`research/edge/mcycle-oos` untouched 2007-19 −0.175R, n 244, t −1.50, break-even before costs). Undo: a rule deleting the key.
Test: `tests/mcycle-shadow.test.mjs`.

## Gold daily engulf on silver (17 Nov 2026, item 59's recommendation)
`research/edge/geg-silver/` (PREREGISTRATION.md committed alone first; `fetch.mjs`, `run.mjs`, RESULT.md, result.json). The live
`geg` rule (trading days via `foldWeekend`, the reopen freshness window, maxOpen 3, 10R, 2R / 1R trail, 240 h) on OANDA XAG/USD
M5 + D1, buffer $0.30 -> $0.004, cost 0.10 % of price a round trip and 0.015 % a night on longs (assumed: no XAGUSD on the demo
broker's file). Parity gate first: the harness reproduces `gold-weekend`'s gold engulf exactly (n 247 +0.207R, n 176 +0.326R).
**Verdict: FAIL**: OOS 2024 on +0.098R a position (n 63, month-sum t 0.52), IS 2020-23 −0.158R (n 85), replication 2006-19
+0.060R (n 252, month t 0.55); one at a time is worse. No paper shadow, nothing live changed; do not test it on another
market. Test: `tests/geg-silver.test.mjs`.

## Desks re-read against the documents and skills (21 Nov 2026, owner: "re check now the documents and trades … with the skills together", then "build", "keep going")
Fourteen read-only reviews (every page of the owner's private documents, every installed skill; never copied or named in the repository)
were set against the desk code, then built in three rounds and checked by an independent reviewer. PAPER RECORDS of one reading of
each method: none of this is a tested edge, and every stricter rule so far gives fewer trades and smaller losses, not profits.
Owner's answers: an engulf may take "as many candles as it needs"; keep the msnr-main / msnr-other records; "the VR is specified in the pdf".
- **One engulf definition** `council/eg-methods.mjs` `engulfAt` (used by `zones`, `direction`, `egTrades`): the base is the last candle of
  the other colour; ANY later candle closing beyond its high (buy) / low (sell) completes it; a newer candle of the base's colour
  replaces the base, a close through the base's other side cancels it; a doji is never a base. The zone is the base candle wick to
  wick, known only from the completing close. `egTrades` output is unchanged except that an H4 and an H1 reading that are the same
  order are recorded once (the H4 one).
- **Engulfing plan / short method** (`methodTrades`): the M15 / M30 trigger zone is WHOLLY inside the H4 zone; the entry price is
  inside the H4 zone; the M5 entry zone must be at the zone (`atZone`) and is the M5 engulf completed by the candle that fails the
  opposite M5 zone when there is one (a failure inside the trigger's completing candle counts); a turned (EF) H4 zone dies once H4
  closes back through it (`turnBack`, also the gold plan's zones); setups are sorted by when they become known before the
  one-position rule (the old order was hindsight: an order could vanish with later candles). Direct entry: "left alone" = two CLOSED
  H4 candles. The short-method document's own example order is placed to the cent (fixture `tests/fixtures/xau-oanda-2024-05-01.json`)
  but not filled: the one-hour order life is an open owner question.
- **MSNR gold plan**: `snrSides` breaks the last H4 A / V turn that stood before the tap (a turn completed by the tap candle counts,
  walking back to the most recent unbroken one), searched from the tap, the window `SNR.boDays` 3 in TRADING days; the rejected Daily
  level must be fresh (a wick spends it, a body through refreshes it); Daily engulf zones in `direction()` use `engulfAt`; a QM break
  right after the head is kept; `snrTrades` takes ONE entry per visit of price to an H4 zone and side (a visit ends when a closed M15
  candle is wholly outside), then the 2-a-day cap; one order found by a 15- and a 30-minute trigger is one trade and one slot.
  msnr-main / msnr-other are labelled "Earlier scalp method" (the owner's own earlier pipeline, not a document's entry).
- **Mosha desk** (`assets/mosha-sop.js`; old behaviour by option for the pinned tests: `vr: 'major'`, `qm: 'internal'`, `box: 'candle'`,
  `janda: 'level'`, `table2: false`, `rsop: false`, `case2: false`): the VR, CF and barrier QM break the last 3-a-side swing BEFORE the
  extreme (`swingEv` / `smallEv`; the level moves only on a new extreme); a barrier's box runs from the broken level to the leg's
  origin extreme (`boxesOf`; the Charts layer's `msZones` is untouched); the Janda limit rests at the near side of the engulf pair
  inside the second BO's leg (stop unchanged); the second barrier table (H4→M30 `-c30-`, H1→M15 `-c15-`, M30→M5; M30 built from M15);
  "repeat SOP": after a barrier's QM a VR and CF one timeframe lower (`bar-sop-`), and inside the sequence's own CF zone a nested VR
  and CF with no QM first (`bar-sop-cf-`); one order under two ids is recorded once (`uniq` / `orderKey`: sequence over barrier, major
  BO over internal, higher timeframe first); a market entry whose next candle gaps past the stop books the gap; a CF inside the VR is
  its OWN reading (`sop-c2-`, `case2: true`, never mixed into the other kinds); every `sop-*` record carries `withWeekly` (last
  completed week's close against the week before) and `er20` (20-day efficiency ratio of Daily closes), tags only.
- **LIT desk** (`litTrades`, desk only; `council/lit.mjs` untouched): the method's daily limits on all three executions (one London and
  one New York-morning fill a day per market, a win ends the day, stop at −1.5R); a plain Asia high / low alone is not faded
  (`litAsiaAlone`); a re-sweep in `loose` / `break` is judged by the detector's own sweep tests, at most 2 inside one waiting period,
  smallest stop 0.014 % of price (skip, never widen); a repeated id is recorded once. `first: true` keeps the old reading for the
  desk-slices study, whose "every candidate" figure no longer reproduces on the new `break` set.
- **`research/edge/desk-exits`** is classed FAIL as a study (its "PASS" came from 1 of 60 comparisons that still loses after costs).
- **Found sound by the independent review** (cut tests on seeded and real candles): no look-ahead in zones, sides, barrier boxes, the
  small-swing VR or the VR retest; no record without a stop or with a stop on the winning side (about 12,700 records).
- **Open with the owner (not built; each changes the trades)**: the 30-pip stop at today's gold price (literal, share of price, or past
  the zone); the H4 candle clock (the documents' charts open H4 at 18:00 New York, the desk at midnight UTC: on the charts' clock the
  direct entry reproduces its document's zones to the cent); the turned-chart rule replacing the BO's CF entries (one document's main
  setup) or being added beside them; order lives (plan / short method, QM); which day the gold plan's 2-a-day cap counts on; one
  trade per H4 zone after a stop; a bad CF = overlap with the VR or any CF before price is back at the origin; the 50 % pullback;
  what ends a Janda; M30 or M15 under H1; a single holdout on 2007-2019 (draft pre-registration kept outside the repository; 2020-26
  has been read under too many definitions on 21 Nov to judge anything). Never present a desk total as evidence.
- Tests: `tests/edge-desks.test.mjs`, `tests/mosha-sop.test.mjs`, `tests/mosha-tracker.test.mjs`, `tests/desk-exits.test.mjs`.

## The best part of each desk as one rule, tested on 2007-2019 (22 Nov 2026, owner: "check the trades from all edges, and get the best of each one", "test it", "run")
`research/edge/h4-zone-trail/` (PREREGISTRATION.md committed alone first; `fetch.mjs`, `run.mjs`, RESULT.md, result.json). The
desks' 31,500 closed 2026 paper records were split part by part (direction, key level, confirmation, entry, stop, target,
hours; before costs, about 200 comparisons). What looked best: a Daily / H4 level, no lower-timeframe confirmation and no
direction filter, a stop past the zone, no target with a trailed stop (the ICT desk's exit), no entries 17:00-24:00 UTC. The one
rule those give (an H4 next-candle engulf zone, limit at its near edge, stop past the far edge, trail 1R behind from +2R, out
after 40 hourly candles; gold, EUR/USD, GBP/USD) on OANDA H1 2007-2019, net of the desk-rigor costs: **FAIL**, pooled -0.027R a
trade (n 6,253, month t -1.33; +0.014R before costs); gold +0.035R (t 0.98), EUR/USD -0.067R, GBP/USD -0.048R. The trail loses
less than a fixed 2R target (-0.067R) and skipping the late hours a little less, neither enough. The question is closed: no
variant of this rule on 2007-2019, and never build a rule from the desks' best-looking splits without a holdout. Nothing live
changed. Test: `tests/h4-zone-trail.test.mjs`.

## M1 EF entry inside an entry zone (22 Nov 2026, owner: "inside the entry zone i want m1 buy eg to become ef to entry for sells, for buy i want in the entry area a sell m1 eg to fail thats my moment to entry"; on six marked examples: "example 3 use the recent one and the rest is perfect")
`council/eg-methods.mjs` `m1Trades(B, { from, market })` (`M1E`), a fifth reading on the Engulfing desk (kind `eg-m1`, label "M15 EG
zone · M1 EF entry", `l: '1m'`; `DESKS.eg.tfs` now reads `'1m'`, 16 days): the entry zone is an alive 15-minute engulf zone of the
trade's side; wholly inside it, formed after it, a one-minute engulf of the OTHER side; a one-minute close through that engulf's far
side (it failed: an EF on the trade's side) is the entry, at that close. Of several such engulfs only the MOST RECENT counts (an
older one failing while a newer one still stands is no entry). A zone can give several entries (the owner's first example is a
second visit); one position at a time a market. The desk's own choices, shown on the examples and not the owner's words: stop past
the extreme made between the engulf's first candle and the failing candle by 0.01 % of price, target 2R; read on the one-minute
candles from the candle after the entry. The M15 zone only (M5 / H4 entry zones were not asked for). A paper reading, not a tested
rule. Test: `tests/edge-desks.test.mjs` ("M1 EF entry").

## Each reading keeps its best target (22 Nov 2026, owner: "check how will be if i target 1r 2r 3r 4r", "i meant all edges", "base on that keep the best rr for each individual one")
Every closed 2026 record of the Mosha, Engulfing, MSNR and LIT desks was replayed alone from its own fill and opening stop on
5-minute candles with a plain 1R / 2R / 3R / 4R target (stop first in one candle, a 5-day limit, before costs) and set beside the
desk's own booked exit. No desk total is positive at any target, and the share of trades reaching the target sits at break-even
(about 49 / 32 / 24 / 19 %) on every desk. The owner chose to keep, per reading, the best of the five. PICKED IN SAMPLE on one
year before costs: a choice, not a tested result; never quote the rebuilt totals as evidence.
- **Changed**: Mosha barrier 3R -> 1R (`assets/mosha-sop.js` `BARRIER_R`; `barrierTrades(…, { rr: 3 })` reads it the older way for the
  pinned tests; CF / VR barriers keep their structural target when it is 1R or more away). Engulf rule on D1 and H4: a 4R target,
  no trail, 5-day limit (`council/edge-desks.mjs` `EG.fixed`; an H4 and an H1 reading of one zone are two trades now, two exits).
  Engulfing plan, plan next-candle, short method: 1R; short method next-candle: 4R (`council/eg-methods.mjs` `RR`). Earlier scalp
  method: 4R in the 12-16 UTC window, 3R at other hours, 5-day limit instead of 12 hours (`MSNR.rrMain` / `rrOther` / `hold`).
  MSNR gold plan: 2R (60 pips; 90 before).
- **Kept, their own exit was best or equal**: Mosha sequence, Engulf H1 (10R with the trail), the M1 EF entry (2R), the gold plan's
  QM entry (3R), LIT rule and LIT loose. **Kept on purpose**: the direct entry (its document's exit; 4R was 4.6R better on 44 trades)
  and LIT market on the break (its structural target; 1R and 3R tied 4.6R better on 138 trades): both differences are noise.
- The one group that rose steadily with the target is the scalp method at 12-16 UTC (+22.6R at 1R to +68.1R at 4R, n 551, before
  costs): one of eighteen groups, picked after looking, and the same method failed its after-costs study on earlier years. A
  hypothesis for a pre-registered test on other years, never an edge.
Tests: `tests/edge-desks.test.mjs`, `tests/mosha-sop.test.mjs`.

## The desks keep 60,000 records (22 Nov 2026, owner: "raise the limit so it goes back to january")
`council/mosha-desk.mjs` `KEEP` 14,000 -> 60,000 (shared by the Mosha tracker and `council/edge-desks.mjs`). With the M1 EF entry
and the 1R barriers 14,000 records held only about six months, so the Mosha and Engulfing histories started in May. The light
`desk.json` the page reads grows with it (about 0.35 KB a record). Never publish a file of over 14,000 records to council-data
before main's tracker has this limit (the older tracker cuts the file on its next run).

## The four desks part by part: keep / drop (22 Nov 2026, owner: "recheck every part of the edges … find what to drop and what to keep", "follow market structure")
`research/proposals/2026-11-22-desks-keep-drop.md` (a proposal; no desk rule changed). The desks' 50,049 closed 2026 paper
records split after the fact, before costs: every desk is at zero (Mosha -0.010R, Engulfing -0.011R, MSNR +0.007R, LIT
-0.053R a trade). Trading WITH the M15 / H1 / H4 / D1 structure was not better than against it, alone or stacked (with H4
-0.030R, against +0.012R, n 49,880): the owner's hypothesis does not hold on these records. The one consistent difference:
the next-candle engulf beats the four-candle engulf on the plan and the short method. A half-size stop with a 1R / 2R target
(M1 EF entry, 30 days on one-minute candles, n 1,271) is inside noise of zero and doubles the cost in R. The document
differences five independent readers found are listed there as 21 owner questions (their notes stay outside the repository).
Same day: the desk notes that still named the older targets and "any number of candles" were corrected (text only).
In-sample splits: never quote one as an edge.

## The barrier with its older 3R target, kept beside the current one (22 Nov 2026, owner: "add the old barrier as different separate", "the old barrier I mean is the one with higher R")
`assets/mosha-sop.js` `oldBarrierTrades(B, F, { from, market, extra })` (`OLD_BARRIER` = `{ rr: 3 }`): the SAME barrier entries as
the current reading (zones, confirmations, entry, stop; the tap entry included) with the 3R target the desk used until 22 Nov 2026
instead of 1R. Entries whose target is not the fixed one (a CF / VR barrier's structural target, the repeat of the SOP, a failed
QM) are the same trade under both and are not recorded twice. A reading of its own: ids `bar-old-…`, flag `old`, label "· 3R
target", `readings(r).old` (read back from a stored id); joined AFTER the current list in the tracker (`council/mosha-desk.mjs`
`build`) and the browser replay, so it never replaces a current record, and the 20-minute rule compares it only with its own
reading. Desk: chip "Barrier, 3R target", its own line under "By entry type"; "Barrier entry" and every barrier split count the
current reading only. It about doubles the barrier records on file. The tracker adds it for its 14-day window; older history
needs a `--days` rebuild. A paper reading before costs, never an edge. (A first version the same day read the barrier the way the
code did before the 21 Nov re-read; the owner meant the target.) Test: `tests/mosha-sop.test.mjs`.

## The barrier with a 6R target, a third reading (22 Nov 2026, owner: "check if the mosha 3r barrier on 4r 5r 6r", then "Yes add the 6r target")
On the 60 days to 21 Nov 2026 (gold, EUR/USD, GBP/USD, before costs) the barrier entries with a 3R / 4R / 5R / 6R target made
+0.044 / +0.075 / +0.088 / +0.112R a trade (about 9,900 trades; 26 / 22 / 18 / 16 % reached the target; GBP/USD near flat at every
target). `assets/mosha-sop.js` `r6BarrierTrades` (`R6_BARRIER` = `{ rr: 6 }`) records the same entries and stops with a 6R target
beside the 1R and 3R readings: ids `bar-r6-…`, flag `r6`, label "· 6R target", `readings(r).r6` from the id, one-candle structure
(`sixCandle` false), its own reading in the 20-minute rule; desk chip "Barrier, 6R target" and its own line. Picked after looking at
one 60-day stretch before costs: never quote it as an edge. Test: `tests/mosha-sop.test.mjs`.

## 5R and 6R on the other desks (22 Nov 2026, owner: "Any of these changes can improve the other edges?", then "the changes you think are best")
The desks' closed 2026 records (the 22 Nov 03:04 files) were replayed alone from their fill and opening stop on 5-minute candles
at 1R to 6R (stop first in one candle, 5-day limit, before costs). Only one reading rose steadily with the target: the earlier
scalp method in its 12-16 UTC window (`msnr-main`, n 551): +23 / +45 / +57 / +68 / +70 / +102R at 1R-6R. Its target is now 6R
(`council/edge-desks.mjs` `MSNR.rrMain` 4 -> 6); other hours stay 3R. Not changed: the engulf rule on D1 / H4 (4R; 6R was
+28R against +26R / +0R, not steady), H1 (its trail), the plan / short method / M1 EF / LIT / gold plan readings (lose at every
target or no steady rise). The same replay on the OLDER Mosha barrier records was best at 1R and worst at 5-6R, against the
60-day run on the current code where 6R did best: the barrier's best target is not stable; the 6R barrier stays a separate
reading so its record can show it. Picked in sample, before costs: never quote as an edge.

## Three-timeframe SOP on the Engulfing desk; an engulf completes within three candles (22 Nov 2026, owner's table: marking zone / engulf at the zone / confirmation = Daily / H4 / H1, H4 / H1 / M15, H1 / M15 / M5, with three pictures of an engulf completed by the 1st, 2nd or 3rd candle; then "Change to 3 candles")
`council/eg-methods.mjs` `sopTrades3(B, { from, market })` (`SOP3`), a sixth reading on the Engulfing desk (`DESKS.eg.read`; kind
`eg-sop3`, id `<market:>eg3-<zone timeframe>-<b|s><order time>`, label "D1 zone → H4 EG → H1 CF", `h` = the zone timeframe, `l` =
the confirmation timeframe, tag `style` swing / intraday / scalp, which `council/mosha-desk.mjs` `clean` now keeps). Per chain:
(1) a marking engulf zone on the first timeframe, still alive, gives the side; (2) price comes back into it (a closed candle of the
second timeframe trades into it) and an engulf of the same side then completes on the second timeframe, its zone touching the
marking zone; (3) an engulf of the same side then completes on the third timeframe, its zone touching the second one's, both higher
zones alive. Entry: a limit at the MIDDLE (50 %) of the third zone; stop past the far side of the SECOND timeframe's zone by the
desk's buffer ($0.30 on gold, the same share of price elsewhere); target 2R; a trade ends at its stop or its target; on a
limit's fill candle only the stop counts. One order a confirmation zone (the most recent engulf zone behind it), one position at a
time per chain and market (by fill time; of two fills in one candle the order known first). The desk's own choices, said in the
code and on the desk: the confirmation within 24 candles of its timeframe, the order alive 24 such candles and cancelled by a
close through the second zone's far side, exactly 2R, the one-position rule. Read on the candles the desk already had (no new
timeframe; an order placed before the 5-minute candles on file is not read). Page (`assets/desk-trades.js`): the filter chip
"Three-timeframe SOP" (`KN`), the style beside each row's label, the "What this is" text.
**An engulf completes within three candles on every desk** (owner, 22 Nov 2026: "Change to 3 candles"; it was four, the owner's
earlier "3 max 4"): `EG_SPAN` 3 in `council/eg-methods.mjs` and in the page copy `assets/mosha-sop.js` `egBoxes`. The next-candle
kinds (`-n`) and the earlier scalp method's two-candle rule are unchanged; stored records keep the older rule until the
histories are rebuilt. On the test's seeded market: plan 26 -> 22 trades, short method 30 -> 27, direct entry 2 -> 2.
A paper reading of the owner's table before costs, not a tested rule: never call its total an edge. Tests:
`tests/edge-desks.test.mjs` ("three-timeframe SOP": three tests; "an engulf completes within three candles").
**Three fixes measured, none adopted** (22 Nov 2026, after the owner's 2-loss / 1-win charts): `sopTrades3` takes comparison options
(`conf: 'inside'` the confirmation zone wholly inside the engulf's; `stop: 'conf'` past the confirmation zone / `'pips'` 30 pips;
`target: 'zone'` the nearest opposite engulf-timeframe zone 1R or more ahead; `rr`); the defaults are the desk's reading (test). On the
last 60 days of the five markets, before costs, no option or mix makes the H4 or H1 chain positive (best H4 −11.4R on 254 trades with
the stop past the confirmation zone; every H1 variant −30.8R or worse); the D1 chain is 18-76 trades in any variant. In sample and
picked after looking: nothing changes on the desk without the owner, and never quote these as evidence.

## A SOP inside the SOP: the VR and the CF each start a lower-timeframe sequence (22 Nov 2026, owner: "on mosha you need to repeat sop inside sop. Bo1 vr ( start new low time frame sop bo vr cf for sells if bo1 is bullish, and buys if bo1 is bearish), CF (start new low time frame sop bo vr cf for buys and main structure as well)")
`assets/mosha-sop.js` `sopTrades` (`nestAdd`, `nestRun`). The main sequence (BO on h, VR and CF on l, the EG entry) is unchanged
and recorded as before. Beside it, each of its two breaks is read as a BO one timeframe lower (`LOWER[l] || DOWN[l]`: H4 → H1,
H1 → M30, M30 → M15, M15 → M5, M5 → M1; M30 built from M15 where none is handed in; no candles = nothing) and a whole BO, VR, CF
is waited for there with `msMosha`: the **VR leg** (id `sop-nv-<tf>-<b|s><t>`, `nest: 'vr'`) against the first BO (sells under a
bullish BO, buys under a bearish one), read until the main CF forms or a lower candle closes back beyond the main VR's extreme;
the **CF leg** (`sop-nc-`, `nest: 'cf'`) with the first BO, read until a lower candle closes through the CF zone's far side; a
main CF inside its VR (the "likely to fail" case) starts one too, said in its log (`cfIn: true`; `case2: false` leaves it out). A
leg first seen late (its break known only once the BO's candle closed) takes no entry from before it was seen. Both at most `BARRIER_WATCH` candles of
l. Entry, stop and target are `msMosha`'s own (EG close, stop past the pullback's extreme, target the nested VR's extreme; the
repeat SOP's size and losing-side checks; a nested CF inside its VR is skipped); one record a main sequence and leg. Record:
`kind: 'sop'`, `h` = l, `l` = the lower timeframe, `up` = h, `of` = the first BO's side, label "H4 BO → H1 VR → M30 SOP inside
the VR". No hindsight: a leg is registered at the candle whose close shows its break, walked one closed lower candle at a time
with the main sequence as the last closed l candle left it, and the entry is taken only at the candle whose close is its EG.
`o.nest === false` leaves them out. `uniq` ranks them last (an order another reading already gave keeps the other id);
`council/mosha-desk.mjs` `merge` reads each leg as its own reading from the id; the desk names them (`isNest`, `kindText`) and
lists "SOP inside the VR (against the BO)" / "SOP inside the CF (with the BO)" apart from "BO, VR, CF". A reading, not a tested
rule: never quote its record as an edge. Test: `tests/mosha-sop.test.mjs` ("a SOP inside the SOP"; the older tests read the list
with `nest: false`, `ST` is the whole one).
**The CF one timeframe under the VR** (same day, owner sent the method's own timeframe table for BO / VR / CF): D1 → H4 → H1,
H4 → H1 → M15 (owner, same day: "one of them is h4 h1 m15 (not m30)"), H1 → M30 → M15, M30 → M15 → M5, M15 → M5 → M1 (`CFTF`: the VR's timeframe → the CF's; M1 stays M1). The BO on h and
the VR on l are read as before (the same VR event, box and extreme); the CF, the pullback into its zone, the EG, the stop and the
fill are read on the CF timeframe by a walker per sequence (`walkAdd` / `walkRun`: `msMosha`, untouched, gets the l timeframe's
VR as its first event and the CF timeframe's small breaks after it, one closed candle at a time; the "CF inside the VR" case
and the target are judged against the l timeframe's VR). Records keep their id shape (`sop-<l>-<EG candle>`), carry `ll` = the
CF timeframe and the label "H4 BO → H1 VR → M30 CF". `cf: 'same'` reads the CF on l as before (the older tests pin it); with no
candles of the CF timeframe the CF is read on l and the log says so. The CF zones handed to the barrier entry (`cfOut`) are on
the CF timeframe now (an M5 or M1 CF zone has no barrier table, so it gives no barrier entry). The nested legs follow the table:
the SOP inside the VR one step under the VR's timeframe, the SOP inside the CF one step under the CF's (M1 on M1). The table's
last row (M5 → M1 → M1) is NOT a ladder step: `LADDER` still ends at M15 → M5. The tracker already reads every timeframe the
table needs (`BACK`: M1 16 days for a 14-day window), nothing changed there. A reading, not a tested rule. Test: "the CF one
timeframe under the VR".
**"Both": where the CF may form, and a limit at the CF line** (same day, owner on the method's own drawing of the sequence: BO,
the VR at the extreme, price back near where the BO broke, the CF there, then "pullback & entry" at the CF line; asked which
of the two readings, he answered "Both"). (B) A CF counts only once price, after the VR, has traded back to the level the BO
broke (a buy BO: a low at or below it), on closed candles up to the CF's own candle (`backEv`; an earlier break with the BO is
handed to `msMosha` as a continuation break, a later one can still be the CF). Every sequence record carries `back: true` and its
log says so; the nested legs read the same rule on their own BO (the VR / CF break they start from). `cfBack: false` = as before.
(A) Beside the EG entry, a plain limit at the CF line (the level the CF's break took): id `sop-l-[i-]<l>-<b|s><fill>`,
`cfLimit: true`, label "… CF · limit at the CF line", `known` = the close of the CF-timeframe candle of the fill. It rests from
the CF candle's close until price reaches the VR's extreme, a CF-timeframe candle closes through the CF zone's far side, or
`CF_LIMIT` 24 CF-timeframe candles pass (the desk's choice). Stop past the CF zone's far side by the desk's buffer, target the
VR's extreme; the fill is the first 5-minute (M1 for an M1 CF) candle that reaches the line and can only stop the trade; the
sequence's size checks; never for a CF inside the VR. Its own reading in `uniq` (`orderKey`) and in the tracker's `merge`.
Only where the CF is read on its own timeframe (none with `cf: 'same'`). `cfLimit: false` leaves it out. The desk lists "BO, VR,
CF: entry on the EG" and "BO, VR, CF: limit at the CF line" apart. Readings, not tested rules: never quote either record as an
edge. The research scripts that call `sopTrades` (`desk-rigor`, `desk-partial`) were run on the reading before; a re-run reads
the new defaults. Test: '"Both"' (the older tests pin `nest: false, cf: 'same', cfBack: false, cfLimit: false`).
**Scalp / intraday / swing on the Mosha desk** (22 Nov 2026, the owner's "Yrs" to the Engulfing table's tag): `MS_MOSHA_SOP.styleOf(r)`
reads the trade's TOP timeframe (`r.up || r.h`: the BO's for a sequence, the main BO's for a SOP inside the SOP, the barrier's for
a barrier): D1 swing, H4 intraday, H1 and lower scalp (the Engulfing chains' split). Shown on each row and Open now card, and three
lines under "By entry type". A label from stored fields, nothing stored, no rule reads it. Test: `tests/mosha-sop.test.mjs`.

## The Mosha desk: each reading on the structure it did best with (22 Nov 2026, owner: "test the results of the market structure i told u", then "keep the good ones and replace the bad ones")
The owner's marked H1 chart (29-30 Oct): in a running move a new low (high) counts once ONE candle has closed after it, and a
close beyond it is a BO; the page waited six (`msAnalyze`'s extreme fixed after N candles). `msAnalyze(bars, N, NB)` takes the
number of confirming candles as a third argument (default N: the Charts page and every other caller are unchanged).
`assets/mosha-sop.js` `deskTrades(B, F, { from, market })` (used by the tracker's `build` and the browser replay) runs the
readings twice and keeps, per reading, the structure that did better on the last 60 days of gold, EUR/USD and GBP/USD:
one-candle (`oneCandle(F)`, `ONE_N` 1) for the CF limit, the CF inside the VR, the VR retest, the SOP inside the CF, the
barrier with its 3R target, the M1 BO at the tap and the repeat of the SOP; six-candle (`sixCandle(r)` true) for the EG entry,
the SOP inside the VR and the barrier with its 1R target. Records carry `structN`. 60 days before costs: today -36.7R on
13,617 trades, one-candle everywhere +539.7R on 21,226, mixed +667.9R on 18,846. PICKED ON THOSE 60 DAYS, BEFORE COSTS: a
choice, not a tested result; never quote it as an edge. A run takes about twice as long: `council.yml` gives the tracker
`timeout 240` (was 120). Tests: `tests/mosha-sop.test.mjs` (the test file wraps `M.sopTrades` with older options: compare with
`ST`, the unwrapped one).

## H1 barrier: M15 BO, pullback, then the M1 BO (22 Nov 2026, owner: "m1 is only entry to confirm the trade, h1 barrier we need m15 bo pullback then m1 bo entry")
`assets/mosha-sop.js` `TAP_FIRST` = `{ '1h': '15m' }`: at an H1 barrier the tap entry (`bar-tap-`, and its 3R / 6R copies) first
needs an M15 BO Structure with the barrier (the table's QM test), then the first M1 BO Structure with the barrier whose leg starts
after the M15 BO candle closed (the pullback); entry at that M1 close, stop past the pullback's extreme by the desk's buffer, the
reading's target. A close past the extreme made at the barrier, or no M1 BO within 12 M15 candles, gives no trade. Label "· M15+M1 BO"
(short, so "with / against H4" still fits the stored 56 characters); `tapFirst: false` (also through `deskTrades`) reads it as before. Other barriers keep the M1 BO at the tap; an M15 / M30 barrier's tap entry that was the same order as the old H1 one
comes back under its own name (`uniq` kept the H1 record before). 60 days before costs: H1 tap entries 971 -> 204 across gold,
EUR/USD and GBP/USD; gold worse, EUR/USD better, GBP/USD mixed. A reading, not a tested rule.

## The Mosha desk is gold only (22 Nov 2026, owner: "mosha drop GU keep only gold")
`assets/mosha-sop.js` `MOSHA` = `['xau']`: the card shows gold only and `council/mosha-desk.mjs` `OTHER` is empty, so the tracker
reads no other market and `keepMarkets` drops the stored EUR/USD and GBP/USD records on its next run. `MARKETS` (the Engulfing
desk's five) is unchanged.
## Decision journal (23 Nov 2026, overnight)
The design of `research/proposals/2026-11-20-discretion.md`: the studies say a person's edge, if any, is in the choosing, and only
a choice stamped BEFORE the outcome can measure it. Practice and record only: nothing goes to a broker, the council or the mirror,
no council member reads it, and nothing is kept in the browser.
- **`api/journal.js`** (Vercel (req, res) shape, routed in `cloudflare/src/worker.mjs` `HANDLERS.journal` and `vercel.json`
  functions; one private store file per account, `journal/<account>.json` (review 23 Nov 2026: one shared file let two accounts'
  writes overwrite each other), overwritten in place, read with `?cache=0`, a failed read throws and is never saved over; one
  account's writes run one at a time per instance (`TAILS`); `tests/blob-fresh.test.mjs` lists it). Who: the owner, and a member whose `perms.desks` is on (an explicit one
  wins, else reviewers). GET = the account's OWN calls (the account key never leaves the server). POST same-origin:
  `{ call: { market (xau eurusd gbpusd usdjpy audusd nas100 xag), side, action: take | skip, entry, stop, target?, tf, method
  (<= 40), reason (<= 300), confidence 1-5, source? { desk, id } } }` → the SERVER stamps `at` (a sent `at` is ignored); a stop
  not on the losing side (or a target not on the winning side) is refused; a call cannot be edited after its stamp (a body with
  an `id` is refused), only `{ note: { id, text } }` (500 chars, `noteAt`); `{ remove: id }` only within `DELETE_S` 120 s of `at`,
  and it WITHDRAWS (the record stays, `withdrawn` = the time; counted apart, never in taken / skipped: the proposal's "nothing is
  deleted"). A stored file that is not a list throws (never saved over).
  2,000 calls an account (no total cap, so members can never close it to the owner); 60 posts an account an hour (429).
- **Rules, one copy** `assets/ms-journal.js` (pure; `window.MS_JOURNAL` on the page, re-exported by `api/_journal.js`): `check`,
  `outcome(call, bars)` = candles that START at or after `at` only (never a forming one); the entry must be REACHED by one of them
  (else `pending`, not scored: a call written with the price already past its entry cannot book a result); on the fill candle only
  the stop counts; then stop first when one candle holds both, a gap through the stop fills at the open, then the target, else open
  marked at the last close; `joinBars` = 5-minute candles for the first 14 days, hourly only from where they end (the result of a
  call never changes as it ages); R before costs; a skip is scored
  the same way (the counterfactual). `stats(rows)` = resolved calls only: taken vs skipped n, mean R, Welch t, by method and by
  confidence; "too few to judge" under `MIN_SIDE` 20 a side; never the word edge for a result.
- **Page** (`market-structure.html`, `<style id="ms-jr-css">` + `<script id="ms-jr-js">` before the structure assistant's block):
  "Log a call" in the Charts toolbar (`#ms-jr-btn`, Style's CSS order; shown only when GET answers, so never for guests or
  accounts without the desks permission), dialog `#ms-jr` (market from the page, side, take / skip, entry / stop / target
  prefilled from the last one-minute close and the 15-minute ATR(14): 1 ATR stop, 2 ATR target; method, reason, confidence),
  and the card "My calls" `#ms-jr-card` at the END of Home (after "More on the desk", so no first screen changes): the latest 40
  calls with their outcome from `/md/bars` (5-minute candles for two weeks, then hourly joined after them; re-read every 2 minutes
  while open or pending), the taken-vs-skipped line, "Add a note" (styled `msAsk`) and "Withdraw" in the first 2 minutes. Graphite tokens, 12 px min, 44 px on
  touch. `window.msJournal()` is a read-only view.
- **Take / Skip on the desks' own signals** (23 Nov 2026): every OPEN record row and Open now card of the Mosha, Engulfing, MSNR and
  LIT desks carries an empty slot (`span.dc[data-dc][data-dc-r]`, `MS_MOSHA_SOP.dcSlot`, used by `assets/mosha-sop.js` and
  `assets/desk-trades.js`); `#ms-jr-js` fills it, only once GET answered `canWrite`, with Take / Skip (or "Your call: …" when this
  account already called that signal). Both open the SAME dialog in a small form (`openDlg(pre)`, class `jr-pre`: market, side,
  levels, timeframe and method are the record's own and not shown as fields; a one-line reason (required there) and a confidence).
  `MS_JOURNAL.fromRecord(desk, r)` builds the preset (market the journal takes, stop on the losing side, a wrong-side target
  dropped, timeframe from `r.l`, method = the kind label, `source { desk, id }`; null for a closed record); `findCall` = the latest
  call, withdrawn ones included. The server refuses a second call on the same desk signal by the same account (409), a withdrawn
  one too (review 23 Nov 2026: Take, withdraw after a bad first move, then Skip would have hidden the first choice); the slot then
  reads "Your call (withdrawn, kept on the record)", and `stats().withdrawnOut` gives what withdrawn calls went on to do, beside the split. The click is caught in the capture phase so a button inside an Open now card does not also open the chart. The journal's
  own rule still applies: an open record's entry is usually already past, so its call counts only once price comes back to the
  entry. Never for guests (`span.dc` hidden for the public role; the script returns there). Practice only.
- Not built (the proposal's later steps): the study's report from this file. Tests: `tests/journal.test.mjs`, `tests/desk-calls.test.mjs`.

## Mosha 6R barrier: can the better trades be told apart at the entry? (25 Nov 2026, owner: "mosha 6r barrier, find how choose better quality trades and avoid bad ones")
`research/edge/mosha-6r-quality/` (PREREGISTRATION.md pushed alone first; `run.mjs year <Y> <dir> | cut <Y> <dir> | report <dir>`, RESULT.md, result.json). The desk's own 6R barrier reading on gold (`mosha-barrier-6r`'s `entries`, imported), ten features known at the entry (timeframe, kind, entry type, with / against, visit, cost over risk, stop over ATR, session, trend, efficiency ratio) shrunk into one score, fitted on 2018-21 (66,834 trades) and judged on 2022-26 (92,504), net of $0.30. **FAIL** (the USEFUL-TO-AVOID branch): the kept fifth made +0.018R a trade after costs (n 18,763, month t 0.53), so no better-quality set exists; the avoided fifth lost −0.232R (Welch t −7.4 against the rest). The placebo of 40 shuffled refits was beaten 34 times, under the bar of 38. The separation is mostly cost against risk (cost over 0.20 of the stop: −0.29R in both windows; before costs every group is near zero). Cut test 2024 identical. Nothing live changed; do not refit on these years. Test: `tests/mosha-6r-quality.test.mjs`.

## After costs on every desk (26 Nov 2026, owner: "on all edges add the option after costs")
Display only. Every desk's trade card (Mosha, Engulfing, MSNR, LIT and the Equinox desks) has an "After costs" switch beside Refresh (`data-sop-costs` / `data-dk-costs`). On, each trade's R (and an open trade's floating R) has one round trip taken off, measured on the risk it opened with: `assets/mosha-sop.js` `COSTS` (price units a market: the demo broker's figures for gold, the majors and the Nasdaq, ASSUMED for the rest, the studies' own table), `costR`, `costed(rows)`; tiles, filters' totals, the calendar and "By entry type" follow, and the labels read "after costs". No financing. The choice is `window.MS_DESK_COSTS` (memory, shared by the desks for the visit; nothing stored, the stored records are never changed). The trade chart dialog still shows the record's own R. Test: `tests/desk-costs.test.mjs`.

## The auto-researcher, version auto-3: engulf (EG) and engulf failure (EF) only, 2021 to now (27 Nov 2026, owner: "from now on focus only 2021 till today, specially engulfing eg and ef")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-3" (committed alone first). auto-2 is saved and stopped:
its 104 worker files are council-data `research/auto-2/`, its last report (2.37 billion tries, 5.17 million checks, 3,605 results,
0 leads) is `research/edge/auto-researcher/auto-2-final.json`. `engine.mjs` `VERSION` is `auto-3`; `K2` = `eg`, `egr`, `ef` and
the new `efr` (the first return to a FAILED engulf zone, which then serves the other side until a close back through it, closing
back out on the failure's side; `zones()` returns it, causal like the others); `bo` is dropped. `WIN2`: search 2021-2023, check
2024 to now, all 2021 to now. Bars, filters, exits, markets and the workflow are unchanged; the structure workers 11 and 12 draw
the same engulf rules now. 2021 to now has been read by every earlier version and the desks: a result is a list to look through,
never an edge; anything taken further is re-priced at the broker's quotes first. Tests: `tests/auto-researcher.test.mjs`.

## The auto-researcher, version auto-4: engulf and engulf failure across timeframes (28 Nov 2026, owner: "Keep researching and do many combinations entry eg ef timeframe etc")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-4" (committed alone first). auto-3 is saved: its last report
(1.97 billion tries, 2.17 million checks, 2,921 results, 2 leads) is `auto-3-final.json` and its worker files are council-data
`research/auto-3/`. `engine.mjs` `VERSION` is `auto-4`; the worker draws `genome4` / `simulate4` (auto-1/2/3 code stays exported for
the desks and studies that import it). A rule now has a working timeframe (`WORK4`: M15, M30, H1, H4; `loadSet` builds them from M15
since 2020 with `build`, UTC aligned, a candle kept when half its finer candles are there; D1 = the UTC day), the auto-3 triggers or a CHoCH
(`K4`; amendment of the same day, owner: "And choch": the market-structure workers' `struct`, 2-8 candles a side, followed or faded) on
it, an optional higher-timeframe zone (`ctx`: the newest standing engulf zone, or failed zone, of the trade's side on M30 / H1 / H4 /
D1, read through `mapUp` = only higher candles closed by the working candle's close; `zones()` now also returns `st`, the newest
standing zone of each side per candle), an entry (`mkt`, `lim` k x ATR behind the close, `mid` the signal candle's middle; a limit
lives 3 / 6 / 12 candles, a candle opening through it fills at its open, on the fill candle only the stop counts) and a stop mode
(`atr`, or `cdl` past the signal candle's far extreme by 0.1 ATR). Windows, bars and leads as auto-3. The runners fetch M15 from
2020 (`fetchTf`, cache `<mk>-15m.json.gz`; the workflow's lanes wait for those files). The space is about a hundred times larger:
more luck clears the result bar; a result is a list to look through, a lead goes to the broker's quotes first. Takes effect for the
workers once this is on main. Tests: `tests/auto-researcher.test.mjs` (three auto-4 tests: the timeframes, a cut test with every
later candle changed, limit entries).

**Holdout of the gold H4 engulf-failure family** (28 Nov 2026, owner: "Keep going"): `research/edge/gold-h4-ef-holdout/` (PREREGISTRATION.md
and `family.json`, the 56 frozen rules, committed alone first). The auto-4 local run's most repeated family (gold, H4, `ef`; both leads among
them) on OANDA gold 2007-2020, years the search never loaded. **FAIL**: the lead −0.047R a trade after costs (n 929, month t −2.41; found at
+0.120R, t 4.10), both halves negative, the flipped rule not negative; 23 of 56 rules positive, median −0.009R: the family does not hold (the
positive ones are long-only gold drift). No broker pricing or forward record for it; no variants on these years. Test:
`tests/gold-h4-ef-holdout.test.mjs`.

**Holdout of the yen families** (28 Nov 2026): `research/edge/auto4-yen-holdout/` (pre-registered with the 383 frozen USD/JPY and EUR/JPY
rules of the same auto-4 run). **FAIL, 0 of 2**: USD/JPY's best (4h ef12 long) −0.039R a trade on 2007-2020 after costs (n 666, t −0.88);
EUR/JPY's best (30m eg & choch long) +0.014R (n 646, t 0.27); 94 of 289 USD/JPY rules and 51 of 94 EUR/JPY rules positive, medians about
zero: the rising USD/JPY of 2021-24 seen many times. With the gold family: the auto-4 run's results do not repeat before 2021. Test:
`tests/auto4-yen-holdout.test.mjs`.

## The auto-researcher, version auto-6: M1 to weekly, and the MSNR Daily rejection + H4 break (28 Nov 2026, owner: "1 minute to weekly", "And check msnr daily level reject daily h4 bo")
`research/edge/auto-researcher/PREREGISTRATION.md` section "Version auto-6" (committed alone first). auto-5 ran only as a local trial.
`engine.mjs` `VERSION` is `auto-6`: the auto-5 windows (2024 to now only), bars and lead rule, with (1) working timeframes `WORK6` =
M1, M5, M15, M30, H1, H4, D1 and higher-timeframe zones `UP6` up to W1 (a week from Sunday 00:00 UTC, `build`); a weekly working
rule could never reach 100 search trades from 2024, so W1 is a zone only. M1 / M5 are read from 2023-12-01 (`loadSet6`, `loadFine`:
the local cache, else the candle service); a lane loads M1 for a third of the markets (`m1Here`: index mod 3 = lane mod 3; a
one-market worker on every lane) and a runner runs 3 lanes (`LANES`; a process with M1 peaked near 3.5 GB, typed arrays outside the
JS heap; an M1 series keeps at most 16 cached series); a rule on M1 for a market the lane lacks is
skipped, not counted. (2) Trigger `snr` (`K6`) = the MSNR switch of `council/eg-methods.mjs` `snrSides` (the desks' own code,
imported; D1 trading days by `foldWeekend`, H4 from M15; `snrOf`, `snrArr`): fires on the first working candle closing at or after
the side is known. (3) `snrDir` on 30 % of rules: trade only with the latest known MSNR side. `researcher.yml` checks out `assets`
(eg-methods reads `assets/mosha-sop.js`) and the lanes wait for the M5 files. Every hand-made MSNR test failed before: a result is a
list to look through. **MSNR taken out** (28 Nov 2026, owner: "Focus on the rest then", after a 14-minute local trial: no `snr` rule
passed the check, the `snrDir` results were Nasdaq buys): `genome6` draws triggers from `K5` only and `snrDir` is always false;
`snrOf` / `snrArr` stay exported and tested, never drawn. **2025 onwards only** (28 Nov 2026, owner: "Only 2025 onwards", "Yes"): `WIN2` search 2025-01-01 to
2025-08-01, check 2025-08-01 to now, all = 2025 to now; M1 / M5 from 2024-12-01 (warm-up). Shorter windows let more luck through. Tests: `tests/auto-researcher.test.mjs` ("auto-6": the timeframes, Sunday weeks, M1 by lane, the sides from a
cut market equal the full one's, fire / side follow them).

## The gold M30 engulf limit at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/gold-eg-limit-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|stops|dead|report <probe dir>`,
MEANING.md, RESULT.md, result.json; probe tags `gel-fills-1/2`, `gel-stop-1`, `gel-dead-1/2`). The strongest gold limit-entry result of auto-6
(an M30 engulf on a Wed-Fri, ATR in its busiest 70 %, a limit 0.25 ATR behind the close for 6 candles, stop 2 ATR, no target, out after 8
candles; gate equal to the engine's `simulate4`, 632 trades +0.123R). The limit filled when the broker's ASK (buy) / BID (sell) reached it, the
one-at-a-time chain applied to the broker outcomes. **PASS**: +0.104R a trade after commission and financing (n 577, month t 3.44); 34 exits
unread (5.6 %); even by side and year; it lives on the time exits (no target). On years the search read: a candidate, never an edge.
Test: `tests/gold-eg-limit-exec.test.mjs`.

## The researcher's Nasdaq 15-minute engulf at the broker's own ticks (29 Nov 2026, 2025 onwards only)
`research/edge/nas100-eg15-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|dead|report <probe dir>`,
MEANING.md, RESULT.md, result.json; probe tags `ne15-entry-*`, `ne15-fills-1..3`). Two auto-6 results on NAS100 M15: f1 (an engulf,
entry 03-07 UTC, with the 200-candle average, stop past the signal candle, 3R, out after 96 candles; primary) and f2 (01-07 UTC, no trend
filter, 4R, 240 candles), 2025-01 to 2026-11-21, filled at the demo broker's ask / bid, after financing. **PASS, 2 of 2**: f1 +0.226R a trade
(n 511, month t 4.70; mid +0.292R), f2 +0.208R (n 838, month t 3.58); every order quoted and resolved. The cost is real here (stop about
24 points, tick minus mid about -0.07R); sells make about as much as buys and almost no trade is held over the break. On years the search
read: an execution check, not new evidence; f1 and f2 share most entries. A candidate for a forward record at most, never an edge.
Nothing live changed. Test: `tests/nas100-eg15-exec.test.mjs`.

## The researcher's EUR/JPY engulf-retest sell at the broker's own ticks (28 Nov 2026, owner: "yes price the eurjpy sell")
`research/edge/eurjpy-egr-exec/` (PREREGISTRATION.md pushed alone first; `orders.mjs`, `run.mjs orders|queries|report <probe dir>`,
MEANING.md, RESULT.md, result.json; probe tags `ejegr-entry`, `ejegr-dead`, `ejegr-fills-1..10`). The auto-3 lead
`eurjpy|egr48|short|none|0.75|1.5` (the first return to a standing H1 engulf zone up to 48 candles old that closes back out, sold at
the next open at 10-15 UTC with the ATR in the top 70 % of its last 500; stop 0.75 x ATR(14), 1.5R, out after 24 H1 candles; gate:
equal to the engine's `simulate`), 106 orders 2023-12 to 2026-11, filled at the demo broker's bid and closed at its ask, after its
commission (0.000045 a round trip) and swap on a short (1.007 pips a night). **PASS**: +0.409R a trade after costs (n 106, month t
4.69; mid +0.364R; every order quoted and resolved; entry spread 0.004R, swap 0.005R). Lead 2 (12-candle zones, 07-18 UTC, out after
96 candles) beside it: +0.347R (n 176, month t 5.08), the same idea. Found among about 1.1 million looks on these same years, one
market, sells only: a candidate for a forward record, never an edge. Nothing live changed. The researcher was paused for the run
(owner: "pause the researcher") and restarted after it. Test: `tests/eurjpy-egr-exec.test.mjs`.

**Its forward record** (28 Nov 2026, owner: "Nice keep going"): `research/edge/eurjpy-egr-forward/` (PREREGISTRATION.md pushed
alone first; `run.mjs baseline|fetch|run`). The same orders (`eurjpy-egr-exec/orders.mjs` `orders(D, G)`) on OANDA mid H1 read
from 2025-06-01, filled from 2026-11-30 and counted once all 24 hold candles are on file; cost = the engine's round trip + the
demo's commission + the short's swap (frozen); bands from the exec study's 106 window orders on mid (gated n 106, mid +0.364R;
net mean +0.320R). Readings and checkpoints as `gold-vol-breakout-forward` (too few under 20, 120 / 240; "confirmed" also needs the
total at twice the cost above zero). `vb-forward.yml` writes council-data `research/forward/eurjpy-egr.json`; the Edge lab's
Forward records card has its row. About three trades a month: 20 take half a year. On the fetched H1 the 2026 orders match the
cached ones 28 of 28 (one extra order on a thin hour). Nothing trades. Test: `tests/eurjpy-egr-forward.test.mjs`.

## The USD/CAD 15-minute engulf lead at the broker's own ticks (1 Dec 2026, owner: "do it" to pricing it before deciding)
`research/edge/usdcad-eg15-exec/` (PREREGISTRATION.md pushed alone first; the `usdcad-auto6-exec` method with no target, tags `uce-*`; `run.mjs orders|queries|dead|report <probe dir>`, MEANING.md, RESULT.md, result.json). The auto-6 lead `usdcad|15m|eg|…|with|2|0`: an M15 engulf, entry 09-17 UTC Mon-Fri, with the 200-candle average, stop 2 ATR, no target, out after 240 candles. **PASS**: +0.397R a trade after commission and an ASSUMED 0.5 pip a night (n 370, month t 3.92; mid +0.452R), 2025-01 to 2026-11-21. 2026 alone: +93.6R on 167 trades, 2 losing months of 11 (May, October), worst closed drawdown 21.1R. One trade in four wins: 278 stop-outs at about -1.1R, 92 time exits at about +5R, every winner open over the 21:00-22:59 UTC break. A larger drawdown than any live Obsidian rule; it does not meet the owner's "every month". On years the search read: a candidate for a paper record at most, never an edge. Not on the desk. Test: `tests/usdcad-eg15-exec.test.mjs`.
- **Mosha replays stopped (17 Dec 2026, owner: "stop mosha replays")**: the Mosha desk's chart and replay is off. `assets/mosha-replay.js` sets `MOSHA_REPLAY_ON = false` (its entry functions do nothing; the pure `MS_MOSHA_RP` functions stay for the tests) and the desk hides the replay card, the "Replay" and chart buttons of its trade rows and the replay dialog. The Mosha SOP's own tracking and results are unchanged.

## The Mosha desk draws in a third of the time (23 Dec 2026)
- One draw of the Mosha trades card took about 0.8 s on the laptop: `readings` in `assets/mosha-sop.js` works out what kind of barrier entry a trade is from its id, and a draw asked it about ten times for each of the 36,568 stored trades. The page now keeps the answer for a stored trade (one with a `src`): about 0.25 s. The tracker and a replay in the browser read every trade afresh, as before.
- Checked against the page before it: the card's whole text is the same in six views (all, after and before costs, barrier, 6R, live).
