# Owner decisions (checked against the code on 11 Nov 2026)

One list of what waits on your yes or no. Each item says what it is, why it matters, the options and the one I recommend.
Item numbers never change (other documents point to them). An item that is settled stays here, ticked, with the answer.
Everything is paper and demo only; no item below puts real money at risk.

How to read the boxes: `[ ]` open, `[x]` decided or done, `[~]` partly done (what is left is said in its status line).
Every item has a dated "Status" line (11 or 12 Nov): that line is the current truth; the text under it is the original write-up.

## What needs you now (most important first)

1. **Change every password, yours first (item 1).** If nothing is decided: the scrambled passwords stay readable in the
   public repository's history, and a short one can be worked out and used to sign in as you.
2. **Give Fred's connector its own limited key and protect the main branch (item 7).** If nothing is decided: his changes,
   which now merge without your review (item 26), keep travelling on whatever key is set, possibly the council's own.
3. **Mosha: who reads Luxus's lessons, and when (item 28).** If nothing is decided: his lessons are stored but nobody reads
   or answers them until a session is started for it, and each new session needs a key set again.
4. **Mosha: log your own trades (item 27).** If nothing is decided: the only evidence on Mosha stays the five failed
   rule tests; your own selection is never measured.
5. **Confirm or undo the rebuilt monitoring baselines (item 19).** If nothing is decided: the rebuilt ones stay in use
   (they are the corrected ones; this is the outcome I recommend).
6. **Add a GitHub token for the Worker's starts (items 15, 31 and 61).** Checked 20 Nov 2026: the Worker has NO
   `GH_DISPATCH_TOKEN` and no `GH_TOKEN`, and no repository secret of either name exists, so neither the "council stopped"
   watchdog nor the gotobi job can be started by the website's 10-minute timer; both depend on GitHub's own cron, which ran
   late on 20 Nov and cost the first gotobi morning. To fix: add a repository secret `GH_DISPATCH_TOKEN` (a fine-grained token,
   this repository only, Actions: read and write), then run "Cloudflare deploy" once; the deploy now copies it to the Worker.
7. **The ICT demo account mixes A-setups with weaker signals (item 9), and copies ICT trades late without a check
   (item 10).** If nothing is decided: the ICT demo balance does not show the rule the desk follows.
8. **Reset the Replica demo account in the broker's own app (item 41).** You placed the 10-lot buy yourself (answered 12 Nov
   2026); the reset is the one thing left and only you can do it. If nothing is done: that account's balance and record do
   not measure the replica. (Mosha BO as a live paper system, item 33, was here: it became a paper shadow on 11 Nov with
   items 37 and 40.)
9. **Shadow streams (item 11).** If nothing is decided: streams that cost more than they can earn keep being recorded and
    copied to the demo shadow account. (LIT, item 12, was here: its paper stream stopped with your "All" of 17 Nov 2026.)
10. **Public or private repository (item 32).** If nothing is decided: it stays public, which is what keeps the council's
    loop free to run.
11. **What a gold buy costs to hold, broker by broker (item 49).** If nothing is decided: nothing changes; the paper book
    keeps the demo broker's rate and the comparison waits for the November 2027 review.
12. **Obsidian's MetaTrader 5 feed still names each trade's rule (item 67).** On standby (owner, 5 Dec 2026: "MetaTrader 5
    standby for now"): unchanged until you take it up again. Meanwhile a member who follows Obsidian from MetaTrader 5 keeps
    receiving the rule codes (g1, c1…), and any member you have not refused may follow it.
13. **Add the two free news keys (item 68).** Create free accounts at finnhub.io and marketaux.com and add their keys as the
    repository secrets `FINNHUB_KEY` and `MARKETAUX_KEY`. If nothing is decided: the news wire runs on its keyless sources only (the FT
    and five other outlets' feeds, GDELT); the two keyed sources stay skipped.

Answered on 18 Nov 2026 ("do all"): items 29 (dropped; already merged on 11 Nov), 50 and 51 (both fixes applied).

Answered on 14 Nov 2026: item 54, the Mosha cycle becomes a paper shadow ("Make it a paper shadow"; owner rule `mcycle-shadow`).

Answered on 12 Nov 2026 ("Yes to all"), nothing more needed from you: items 42 to 47 and the new item 48 (the Mosha cycle stays
a main paper system). The forward-test protocol (item 43) is now in force: if one of its stop lines is crossed, Gold trend and
Gold daily engulf go back to paper shadows by themselves and you get one message; putting them back is your decision.

Everything else below is smaller, or already answered and only needs a tick.

Grouped: **Security** (1-8 and 26; 7, 8 and 26 are Fred's connector), **Trading on paper and demo** (9-14), **Reliability
and data** (15-16), **Council proposals the study already answered** (17-18), **The research candle clock** (19-25),
**Mosha** (27-28), **Added 11 Nov 2026** (29-36), **The edge review of 11 Nov 2026** (37-41: three approved, 40 open, 41
answered on 12 Nov with the reset left for you), **The book study of 11 Nov 2026** (42), **The path to real money, 12 Nov
2026** (43-48, all answered on 12 Nov), **The cost of holding a gold buy, 12 Nov 2026** (49, open), **The NQ open run's trail, 12 Nov 2026** (50, open),
**Moved stops on the demo mirror, 12 Nov 2026** (51, open).

---

## Security

### [ ] 1. Change every password, including the owner's

- **Status, 11 Nov: OPEN.** The scrambled passwords in `api/_accounts.js` are the same as on 9 Nov (the file changed since only to add permissions), so no built-in password has been changed there. A member's password changed on the Users page is not visible from the code.

- **Context.** Until the 9 Nov security fix the password hashes (unsalted SHA-256) were readable by anyone, and they are still
  in this repository's history; the built-in members' hashes and `OWNER_HASH` are still in `api/_accounts.js` today, and the repo
  is public. A short password can be recovered from its SHA-256 hash offline.
- **Options.** (a) Members change theirs on the Users page ("New password"); the owner computes the SHA-256 of a new password and
  replaces `OWNER_HASH` in `api/_accounts.js`. (b) Same, but first move the owner's hash out of the repo into a Vercel environment
  variable (small code change in `api/_accounts.js`; every reader imports it from `api/_accounts.js`). (c) Leave as is.
- **Recommended: (b), then (a) for everyone.** A new owner hash committed to a public repo is exposed the same way the old one
  was. Changing a password also ends that account's old sessions (the session carries a fingerprint of the hash).
- **Related.** Making the repo private (the owner's stated plan) would stop GitHub Actions minutes being free for the council
  loop; decide that separately.

### [ ] 2. Stronger password hashing

- **Status, 11 Nov: OPEN.** Still plain SHA-256, 4-character minimum (`api/users.js`).

- **Context.** Passwords are stored as plain SHA-256 with no salt (`api/_accounts.js` `sha`, `api/users.js`), and the Users page
  accepts passwords of 4 characters. The 9 Nov fix keeps hashes off the page, but a leaked user list (Blob, repo history) is easy
  to crack.
- **Options.** (a) Switch to `scrypt` from Node's built-in `crypto` (free, no new package) with a per-user salt; re-hash each
  account the next time it signs in, keep SHA-256 only for accounts not yet upgraded. (b) Only raise the minimum length.
  (c) Leave as is.
- **Recommended: (a) plus a 10-character minimum.** One change in `api/_accounts.js` / `api/users.js` / `api/_session.js` with
  tests in `tests/auth.test.mjs`; nobody has to do anything except sign in once.

### [ ] 3. Per-permission gating of `/cdata`

- **Status, 11 Nov: OPEN.** `api/data.js` still serves any file to any signed-in member.

- **Context.** Since 9 Nov every council-data file except the guest allowlist needs a session (`api/data.js`), but any signed-in
  member can read any file, whatever their permissions (only `ctrader/tokens.json` and `users.json` are never served). A viewer
  with Council switched off can still fetch the loss reviews, `analysis/latest.md` or `coach.json`; a member without ICT access
  can fetch `ict/*`; anyone signed in can read the demo mirror's full order logs (`ctrader/mirror*.json`). The page hides these
  views, the data endpoint does not.
- **Options.** (a) Map path prefixes to the permission keys in `api/data.js` (`ctrader/*` → owner, or `ct` for the summary files;
  `ict/*` → `ict`; `reviews/`, `analysis/`, `coach.json`, … → `council`; `macro/*` → `macro`). (b) Owner-only for `ctrader/mirror*`,
  everything else as now. (c) Leave as is (members are trusted people).
- **Recommended: (b) now, (a) next.** (b) is a few lines; (a) needs a prefix list kept in step with what each page reads, plus a
  test per permission in `tests/auth.test.mjs`.

### [ ] 4. cTrader link: add the OAuth `state` check

- **Status, 11 Nov: OPEN.** No `state` value in `api/ctrader-link.js`.

- **Context.** "Link my cTrader account" (`api/ctrader-link.js`) sends the browser to cTrader without a `state` value. The return
  is already tied to a 15-minute HttpOnly link cookie for the signed-in member, which blocks most abuse, but `state` is the
  standard guard against a forged return carrying someone else's grant code.
- **Options.** (a) Put a random value in the link cookie, send it as `state`, refuse a return whose `state` differs.
  (b) Leave as is.
- **Recommended: (a).** Small and standard; check once that cTrader passes `state` back on the redirect.

### [ ] 5. Vercel firewall rule for `/api/login`

- **Status, 17 Nov: OPEN, and the place has moved.** The Vercel project is gone (16 Nov); the site runs on a Cloudflare Worker
  at aureumdesk.co.uk, so such a rule would be a Cloudflare rate-limiting rule on that zone (docs/cloudflare.md). The in-memory
  guard is unchanged.
- **Status, 11 Nov: OPEN as far as the code shows** (a firewall rule is set in Vercel, not in the repository; not checked there).

- **Context.** Password guessing is limited to 10 failures per 10 minutes per IP by `api/_guard.js`, but that table lives in
  memory per server instance, so several instances each allow 10. The firewall's general `/api` limit is 30 a minute per IP.
- **Options.** (a) Add a firewall rate-limit rule just for `POST /api/login` (and `/api/ctrader-link`, `/api/mcp` key requests),
  for example 10 a minute per IP, deny. (b) Leave it to the in-memory guard.
- **Recommended: (a).** Set in Vercel → Firewall; no code change, no extra cost on the current plan. Keep it a rate limit, not a
  timed block (a shared mobile IP must never lose the site for an hour).

### [ ] 6. Who may see `/api/status`

- **Status, 17 Nov: mostly answered by the 17 Nov simplification.** `/api/status` now answers only `{ at, bots: { council, ict } }`
  (how old each bot's last round is, and whether it is behind): the run mode, the last error line, step and commit are gone with
  the backup runner. What is left public is the two ages; making that session-only is still your choice.
- **Status, 11 Nov: OPEN.** Still public with the run mode, the last error line and step.

- **Context.** `/api/status` is public and edge-cached. Since 9 Nov it no longer carries error stacks, but it still tells anyone
  how old each bot's last round is, the run mode, and the last run's error line, step and commit.
- **Options.** (a) Public answer reduced to "ok / behind"; the details only with a signed-in session. (b) Session only.
  (c) Keep as is.
- **Recommended: (a).** The page shows "Council bot behind" to signed-in users only, so nothing visible changes.

### [ ] 7. Fred's connector: GitHub token scopes

- **Status, 11 Nov: OPEN, and more urgent** since the apply path is on (item 26). Which keys are set on Vercel was not checked from here.

- **Context.** The ChatGPT connector (`api/mcp.js`) reads with `GH_READ_TOKEN` and writes with `GH_MCP_TOKEN`, falling back to
  `GH_TOKEN` (the council's own Contents-write token) when `GH_MCP_TOKEN` is not set. The server only ever writes to
  `mcp/<name>/…` branches, pull requests, PR comments and two council-data files (`ict/mcp-notes.json`, `ict/desk.json`), but
  the token itself could write anywhere it is allowed.
- **Without a write token nothing writes.** If neither `GH_MCP_TOKEN` nor `GH_TOKEN` is set on Vercel, no write tool can work:
  `ict_note`, `ict_desk_update`, `ict_propose_change` and `ict_proposal_comment` all answer with a GitHub error (401 or 404).
  How to check: Vercel → project `macro-dashboard` → Settings → Environment Variables, Production: one of the two names must be
  there. Or from the connector: `ict_note` with a test line. "saved" means Contents write works; a proposal that answers
  "Branch pushed; the token could not open the PR" means the token lacks Pull requests write.
- **More important since 10 Nov (item 26).** If the apply path is ever switched on, this token opens pull requests that a
  workflow merges without review. It must then be the dedicated token, and it must NOT have the Workflows permission: GitHub
  then refuses any push from it that changes a workflow file.
- **Options.** (a) A dedicated fine-grained `GH_MCP_TOKEN`: this repository only, Contents read/write, Pull requests read/write,
  Issues read/write (comments), Checks read, no Workflows, with an expiry; plus branch protection (or a ruleset) on `main`:
  pull request required, the status checks `test` (tests.yml), `build` and `pages` (ci.yml) required, no direct pushes, so no
  token can push there directly. Do not require an approving review if item 26 is ever switched on (the apply merge has no
  reviewer); the required checks still hold for it. (b) Keep using `GH_TOKEN`.
- **Recommended: (a).** It keeps Fred's write path separate from the council's and makes revoking it a one-token job.

### [ ] 8. Fred's connector: candles and costs

- **Status, 11 Nov: OPEN.** The lab's costs are unchanged (`api/_ictlab.js`); `docs/fred-mcp.md` says the two cost tables differ.

- **Context.** `ict_backtest` / `ict_compare` need `OANDA_TOKEN` on the server (the same token `/md/bars` uses; `OANDA_ENV`
  unset = practice account). Without it NQ / ES / YM fall back to research candles from 2023 only. The lab's round-trip costs
  (`api/_ictlab.js` `COST`: NQ 1.5, ES 0.5, YM 3, RTY 0.4 points, gold 0.5, silver 0.03) differ from the CME micro round trip the
  digest and the portfolio study use (`ICT_COST_PTS`: NQ 1.37, ES 1.0, YM 5.5, RTY 0.55, gold 0.42), so a lab result looks
  better on ES, YM and RTY than the desk's own reports.
- **Options.** (a) Keep `OANDA_TOKEN` a practice-account token and set the lab's costs to `ICT_COST_PTS` (silver stays 0.03).
  (b) Keep the lab's numbers and say so in the guide. (c) Use the higher of the two per market.
- **Recommended: (a).** One cost table for every ICT number Fred and the owner compare. Update `docs/fred-mcp.md` with it.

### [x] 26. Fred may apply ICT changes without review: ON (your decision, 10 Nov 2026)

- **Status, 11 Nov: unchanged, ON for Fred.** Checked: his built-in record carries the permission and `council/ict-apply.json` lists only `fred`.
- **Status: ON for Fred, off for everyone else.** You asked for it on 10 Nov ("mcp of fred he should be able to change and
  edit anything regarding the ict desk such a edge"), first kept it disabled, then approved it the same day: "let fred have
  100% control of ict he can change the edge and what he want, update his mcp to allow him doing that."
- **What was switched on.** Fred's built-in record carries the apply permission (the Users page shows the box ticked for
  him; unticking it stores an explicit "off" that wins), and `council/ict-apply.json` on `main` lists `fred`.
- **How to switch it off again.** Untick the box (stops the next call at once: the connector reads the stored list on every
  apply call), or remove the name from `council/ict-apply.json` (the hard off-switch: the workflows refuse the branch even
  if a pull request exists).
- **What it allows.** Through the connector Fred can change the ICT edge's own files only (`ict/*.mjs`, the ICT skill,
  `tests/ict-*.test.mjs`, `tests/fixtures/ict/*`, `research/ict/*`, `research/edge/ict-*/*`) and have the change merged to
  `main` without you. The council loop then runs the new ICT code from its next round, and the ICT A-setups are copied to the
  demo account as today. He can also revert his own applied changes. At most 6 an hour (with proposals) and 10 a day.
- **What it never allows.** The council's systems, the page, `api/`, workflows, scripts, users, tokens, cTrader orders, the
  members file itself, the stop guard. Paper and demo only.
- **The locks, in order.** (1) The connector: ICT write, the box, the name in the file, the path allowlist
  (`api/_ictrules.js`), sizes, syntax, no new network / environment / process access, a test for a rule change, risk and
  evidence, the limits; it only pushes a branch `mcp/<name>/apply-…` and opens a pull request, it never merges.
  (2) `.github/workflows/ict-apply.yml` (read-only token, no secrets): main's own copy of the verifier
  (`scripts/ict-apply-check.mjs`) checks the pull request again before any of its code runs; then the stop guard
  `tests/desk-ict-guard.test.mjs` from main's copy (every signal and simulated trade has a stop on the right side; ICT imports
  nothing from the council, the API or the mirror; no order call), the whole test suite, and the built site unchanged.
  (3) `.github/workflows/ict-apply-merge.yml` (the only write token; runs from main's definition, no checkout): refuses unless
  the checks passed for exactly the head commit, the pull request is open, not a draft, from this repository, the name is in
  the file, every file is in the allowlist, and main's ICT files did not move; squash-merge bound to that commit. A refusal
  is one comment; the pull request stays open for you.
- **What it needs to work.** The connector needs a GitHub token on Vercel (`GH_MCP_TOKEN`, or `GH_TOKEN`) that may push a branch
  and open a pull request; without one `ict_apply_change` answers with the reason and changes nothing. See item 7 (the dedicated token without the Workflows permission, and branch protection
  with required checks). GitHub Actions needs no extra setting for the merge: the merge workflow asks for `contents: write`,
  `pull-requests: write` and `actions: write` in its own file, which works with the read-only default too; "Allow GitHub
  Actions to create and approve pull requests" is not needed (the workflow creates and approves nothing). Not verified from
  here: your repository's current Actions settings and branch protection, and whether an organisation or ruleset policy
  blocks a workflow token from merging; the first applied change would show it (a refusal comment with GitHub's reason).
- **Worth doing now that it is on.** Read the merged pull requests whose titles start with "ICT (fred, applied):" (each one
  is one squash commit you can revert), and do item 7 (a dedicated connector token without the Workflows permission, and
  branch protection on `main` with required checks and no required review).

---

## Trading on paper and demo

### [ ] 9. Non-A ICT signals on the demo account

- **Status, 11 Nov: OPEN.** Unchanged in `council/ctrader-mirror.mjs`.

- **Context.** The mirror treats ICT signals that are not A-setups as shadows (`council/ctrader-mirror.mjs` `ictCandidates`),
  and the code comment says they are "never sent". But shadows are mirrored by default (config `mirrorShadow` is not `false`), and
  every ICT trade is routed to the ICT book, so the non-A signals are copied to the ICT demo account next to the A-setups.
- **Options.** (a) Do not copy non-A ICT signals at all (one line in `ictCandidates`). (b) Copy them to a separate account.
  (c) Keep copying them; read the ICT account knowing it mixes both. (d) `mirrorShadow: false` (stops every shadow copy, the
  council shadows too).
- **Recommended: (a).** The ICT demo account should show the A-rule the desk actually follows; non-A results are already tracked
  on paper.

### [ ] 10. Late-copy check for ICT trades

- **Status, 11 Nov: OPEN.** Unchanged.

- **Context.** A council trade copied late is skipped when the price is already past its stop or target or has run more than 1R
  from the entry (`LIMITS.maxDriftR`). ICT trades skip that check (their levels are futures prices, the demo trades the cash CFD),
  so an ICT trade copied hours late (closed market, capacity wait) goes in at the price then, with the original distances.
- **Options.** (a) Apply the same check on the futures side: compare the ICT desk's latest futures price (`ict/snapshot.json`)
  with the trade's futures entry, stop and target, and skip when past the stop / target or more than 1R in. (b) A time limit
  instead (for example, no copy more than 30 minutes after the signal). (c) Leave as is.
- **Recommended: (a).** Same rule as the council trades, and it cannot loosen a stop.

### [ ] 11. Shadow streams after the cost study (proposals 3a-3e)

- **Status, 11 Nov: OPEN.** No answer recorded; nothing changed.

Evidence: `research/proposals/2026-11-09-council-edge.md` and `research/edge/shadow-cost/`. Paper and demo only; nothing live.

- [ ] **3a. Keep a "cost ≤ 0.10R" column on the engine shadow book**, judged after 200 forward trades. **Recommended: yes.**
- [ ] **3b. Stop recording the engine scalp, retrace scalp, intraday, retrace intraday and M30→M1 shadows** (they cost 0.14-0.40R
  a trade). **Recommended: yes, except keep the scalp on paper only as long as 3a needs it**, and stop copying all five to the
  demo shadow account.
- [ ] **3c. Retire the engine swing, retrace swing and position shadows** (cheap, but losing in their own replay).
  **Recommended: yes.**
- [ ] **3d. LIT**: see item 12.
- [ ] **3e. Keep the five ICT shadows and the NQ trend-on shadow unchanged**, look again at 30 forward trades each.
  **Recommended: yes.**

### [x] 12. LIT: keep or retire

- **Status, 17 Nov: answered by your "All" (17 Nov 2026).** Owner rule `lit-off`: the LIT paper stream places no new order;
  open LIT records run to their exits with their stops. The LIT replay (`council/lit-replay.mjs`) and the LIT desk are removed;
  the study stays. Undo: a user rule setting `litShadow` back on.
- **Status, 11 Nov: OPEN.** Your 8 Nov choice (keep it as a paper shadow) stands until you say otherwise.

- **Context.** The LIT study was inconclusive (27 gold fills in 19 years; what can be measured is negative), and LIT costs about
  0.25R a trade, well over the owner's 0.10R limit; no LIT trade in 19 years was cheaper than 0.10R. On 8 Nov the owner chose to keep
  it as a paper shadow, and it also has a demo account and a "study" replay with loosened rules.
- **Options.** (a) Keep it on paper as decided, knowing it fails the cost limit. (b) Retire the stream and its demo copies; keep
  the study and the replay page for learning.
- **Recommended: (b).** By the owner's own 0.10R rule it cannot become a system; the replay keeps it available for study.

### [ ] 13. Proposal 4: damp the Coach's session flips on paper engine setups

- **Status, 11 Nov: OPEN.** Not built.

- **Context.** 37 Coach changes on 17 rules in one week, 4 rules flipped back and forth 3+ times; a fair session rule tested on
  2020-26 found almost nothing to switch off, and the Coach's choices did no better than random (`research/edge/coach-learning`).
- **Proposal.** A session is switched only after at least 15 trades and a clearly losing record (t ≤ −1) over a fixed window.
- **Recommended: yes.** Main systems and owner rules are already outside the Coach's reach; this only slows the shadow-book churn.

### [ ] 14. Proposal 5: size the replica for its real drawdown

- **Status, 11 Nov: OPEN.** Since 10 Nov the replica's paper trades are also copied to the Replica demo account when it has its own account, at the mirror's usual size.

- **Context.** 2020-26: worst drawdown −45R at normal costs, −62R at doubled costs, two losing years in a row (2022-23); the rule
  also failed before 2023 (`research/edge/replica-oos`).
- **Options.** (a) Cut the replica's risk so a −60R run stays inside the drawdown the owner accepts. (b) Keep the size.
- **Recommended: (a).** A sizing decision only, no rule change.

---

## Reliability and data

### [x] 15. Trigger the watchdog from a Vercel cron

- **Status, 18 Nov: DONE (option a, on the Cloudflare Worker; owner: "lets go").** The Worker's 10-minute cron runs
  `/api/status?job=watchdog` (`api/_watchdog-kick.js`): when the council's last save is over 20 min old, or the ICT desk's over
  45 min outside the futures weekend, it starts `watchdog.yml` on main, at most once per 30 min (GitHub's run list is the
  marker; an unreadable file or list starts nothing). The watchdog still sends the alert and keeps its one-alert-per-change mark,
  so no alert is doubled. **Your one check:** the Worker secret `GH_DISPATCH_TOKEN` needs Actions: write on this repository.

- **Status, 17 Nov: OPEN; option (a) needs rewording.** The Vercel project and its crons are gone. The site's host is now a
  Cloudflare Worker with one 10-minute cron (`cloudflare/src/worker.mjs`); dispatching `watchdog.yml` from it would need a GitHub
  token with Actions write as a Worker secret. Nothing like it is built.
- **Status, 11 Nov: OPEN.** See also item 31 (the same weakness in the other timed jobs).

- **Context.** `watchdog.yml` runs on a GitHub cron at :11 / :41 (GitHub fires this repo's crons only a few times a day) and after
  every completed council run. If the loop hangs inside a run, nothing completes, and the "council stopped" alert can be hours late.
  The old `api/kick.js` that dispatched workflows from Vercel is gone.
- **Options.** (a) A Vercel cron every 15-30 minutes that dispatches `watchdog.yml` (a small function or a new `api/run.js` job;
  needs a token with Actions write, never committed). (b) Keep GitHub's cron.
- **Recommended: (a).** Costs nothing extra on the current plan and makes the watchdog independent of GitHub's scheduler.

### [~] 16. Dead FRED series `BSCICP03DEM665S` (German business confidence)

- **Status, 11 Nov: MOSTLY DONE.** Fixed on 9 Nov (pull request #703): the gold terminal now ignores a value more than about four months old, so it no longer shows the 2024 number as today's. The "Eurozone growth pulse" row is empty on both pages. Still open, low priority: find a free, live replacement series, or remove the row. The "Context" below describes the state before the fix.

- **Context.** This OECD series stopped at 2024-01-01. The Macro strategist already drops it as "no data" (`council/macro.mjs`
  `MAX_AGE`), so its "Eurozone growth pulse" driver is empty; but the gold terminal (`gold-trading.html` `refreshFundamentalsX`)
  still fetches it and shows its 2024 value as today's Eurozone growth pulse.
- **Options.** (a) Retire the driver on both pages until a live, free replacement is found (the ECB data API already used for the
  euro 2-year yield is the first place to look). (b) Replace it now with another free series. (c) Leave it.
- **Recommended: (a).** A 2024 reading shown as current is worse than no reading.

---

## Council research proposals already answered by the study (for the record)

### [ ] 17. Proposal 1: keep the time exit at the candle's close

- **Status, 11 Nov: answered by the study; only your tick is missing.** Nothing changes either way.

No difference (−0.001R a position over 719 positions). **Recommended: yes, close the question.** Nothing changes in the code.

### [ ] 18. Proposal 2: no cost gate on the gold systems

- **Status, 11 Nov: answered by the study; only your tick is missing.** Nothing changes either way.

The trades a 0.10R cost gate would skip made +0.42R each. **Recommended: yes.** Nothing changes in the code.

---

## The research candle clock (10 Nov 2026)

The HistData research candles were being read on the wrong clock. A pre-registered audit settled the rule and every study
loader now uses one converter (`council/histdata.mjs`); the audit and the before → after table of every study are in
`research/edge/histdata-clock/RESULT.md`, the Academy's part in `docs/academy/DATA-CLOCK.md`. No trading rule, live member
or config was changed. The items below are what that work leaves for the owner.

### [ ] 19. Monitoring baselines rebuilt on the corrected clock (already committed: confirm or revert)

- **Status, 11 Nov: IN USE, waiting for your confirm.** The rebuilt files are on `main` and the council reads them.

- **Context.** Three baseline files the council reads were rebuilt with their own build scripts, because their source studies
  moved. They are monitoring baselines, not trading rules. A control build on the old study files reproduced each published
  file exactly, so every change is the clock.

  | File | What moved | Before | After |
  |---|---|---|---|
  | `council/decay-base.json` (decay monitor), `council/expect-base.json` ("What to expect", backtest block) | Mosha BO: n, R a trade, SD, worst drawdown, drawdown limit | 147, +0.009, 2.040, 39.2R, 39.2R | 157, −0.064, 1.969, 46.0R, 46.0R |
  | same | Gold H4 trendline | 302, +0.142, 1.241, 19.2R, 19.4R | 304, +0.106, 1.169, 20.2R, 21.0R |
  | same | Gold daily engulf | 217, +0.197, 1.698, 14.8R, 22.3R | 217, +0.198, 1.698, 14.7R, 22.3R |
  | same | Gold momentum pullback | 1,003, +0.041, 1.282, 40.0R, 50.6R | 1,004, +0.043, 1.286, 40.1R, 49.7R |
  | same | Gold replica, gold trend N20 / N5, NQ open run, ICT A-setups, crypto trend | unchanged | identical |
  | `council/expect-base.json` | Momentum pullback, built-on window 2023-26 | 370 trades, +0.185R, t 2.74 | 370, +0.191R, t 2.80 |
  | `council/event-base.json` (veteran's event playbook) | CPI rows | 85 (13 Mar 2018 dropped by the spike check) | 86 (13 Mar 2018 kept: the 2018 files are on New York time) |
  | same | The one pre-registered test | FAILED, 34 of 72, p 0.72 | FAILED, 34 of 73, p 0.76 |

- **What it means.** The decay monitor now watches Mosha BO against a baseline of −0.064R a trade and a 46R drawdown limit
  (was +0.009R and 39R). Nothing else of weight moved.
- **Options.** (a) Keep the rebuilt files. (b) Revert the commit titled "Monitoring baselines rebuilt on the corrected candle
  clock" and keep the old-clock baselines.
- **Recommended: (a).** The old numbers were computed on bars an hour off in four weeks a year. Separately, a live system
  whose 8-year rebuild makes nothing (Mosha BO) is worth a look of its own.

### [ ] 20. ICT variant "sweep into an unfilled D1/H4 FVG" now passes its pre-registered bar (index book)

- **Status, 11 Nov: OPEN.** Option (a) is what happens by default. Note that since 10 Nov Fred may add an ICT paper variant or change the ICT rule himself (item 26); this item is about what you want.

- **Context.** `research/edge/ict-variants` was pre-registered and failed on 9 Nov. On the corrected clock its script gives
  PASS for one of nine verdicts: V3 htffvg, index book: in-sample n 80, +0.273R, t 1.44; out-of-sample n 84, +0.355R, t 1.92;
  2024 lost (21 trades, −0.5R); not "strong". The plan itself warns that with nine tries one pass by luck is plausible. The
  ict-filters study, on the same corrected clock, no longer picks this filter in-sample. The desk already records the
  feature on every signal (`feat.htfFvg`, skill §29), so a forward record is building.
- **Options.** (a) Do nothing new: keep forward-testing the recorded feature. (b) Add a paper shadow variant for it
  (never alerted, as the other shadows). (c) Change the live A-rule.
- **Recommended: (a).** One pass of nine with t under 2 in both halves is a hypothesis. Never (c) on this evidence.

### [ ] 21. `ict/replay.mjs` still reads HistData files with the old clock (live code, not changed)

- **Status, 11 Nov: OPEN, still no effect.** The line has moved: it is now line 95 of `ict/replay.mjs` (the pair list is line 83). The line numbers in the text below are from 10 Nov.

- **Where.** `ict/replay.mjs` line 79: `... / 1000 + 5 * 3600` on the HistData stamp, inside the back-fill for `HD`
  (line 67: EUR/USD and GBP/USD only).
- **Effect today: none.** Both pairs left the desk's markets on 7 Nov, so no market reaches this branch. If a pair came
  back, its back-filled candles would be one hour late for the whole of Europe's summer (session tags, kill zones, the
  halt hour and the 18:00 New York day would all be off by an hour for those months).
- **Proposed fix.** Replace the expression with `histStampUtc(d)` from `council/histdata.mjs` (one import, one line), or
  delete the dead branch. The test `tests/histdata-clock.test.mjs` lists this file as the one allowed exception; remove
  it from `MAY_PARSE` when fixed.
- **Recommended: fix it the next time the replay is touched.** It is a one-line change to a file that runs live.

### [ ] 22. Academy: 101 setups stay flagged (weeks nobody could verify)

- **Status, 11 Nov: OPEN.** As built (option a) until you say otherwise.

- **Context.** `rule.clockShift` now means "the week of this setup could not be checked against a second feed": 24 weeks
  for gold and 25 for NAS100, almost all in the hole of the 2023 files (20 Feb to 30 Jul 2023). They stay out of lists,
  tests, training and research. Separately, five symbol-years miss one of the audit's strict criteria (gold 2023; NAS100
  2018, 2020, 2023, 2024) although every week of them that could be read agrees with the converter; their verified weeks
  ARE in the working pool (`docs/academy/DATA-CLOCK.md` section 3 has both readings side by side).
- **Options.** (a) Keep it as built. (b) Stricter: also drop every setup of the five uncertified years (the "certified
  years only" column: nq-open would fall from 545 usable trades to 326). (c) Looser: unflag the 101.
- **Recommended: (a).** (b) throws away 53 verified NAS100 weeks a year for one misread release; (c) trusts weeks nobody
  could check.

### [ ] 23. Studies still on the old clock

- **Status, 11 Nov: OPEN.** None of them has been re-run.

- **Context.** Their loaders are fixed, but these were not re-run (each RESULT.md says so in a line under its title):
  the long engine replays `scalp-filters`, `scalp-exits`, `timing`, `regime`, `setups-promote`, `confluence`, `costs`
  (hours of machine time between them; every one is a FAIL on the Scalp or on a setup that is not live), `ict-smile`
  (needs FRED), `ict-sessions` (inputs cannot be reproduced; its verdict fields do not move with the clock).
- **Options.** (a) Re-run them on a free runner when convenient (the commands are in each RESULT.md). (b) Leave them.
- **Recommended: (a), low priority.** None of them carries a live rule. Until then, read their numbers as old-clock numbers.

### [ ] 24. The dollar-index file of 2018 is not a usable series

- **Status, 11 Nov: OPEN.** The eight 2018 rows are still in the event base.

- **Context.** The clock audit could not check `UDXUSD` 2018: its hourly returns do not follow EUR/USD at any offset
  (correlation near zero in 50 weeks) and its weekly reopen matches in 3 of 52 weekends. From 2019 the file is fine.
  The veteran's event playbook (`council/event-base.json`) uses it for the dollar's first read on the eight 2018 CPI rows.
- **Options.** (a) Drop the 2018 rows from the event base (a change to the event-reaction study's pre-registered data
  window: needs an amendment). (b) Keep them, labelled. (c) Find another 2018 dollar-index series.
- **Recommended: (a) with a dated amendment.** Eight of 86 CPI rows; the playbook's figures are descriptive only.

### [ ] 25. COT release lag in the Macro strategist (found by the unmerged `wip/data-clock-fixes` branch; not changed here)

- **Status, 11 Nov: OPEN.** `council/macro.mjs` lines 59 and 245 are unchanged.

- **Where.** `council/macro.mjs` line 59 (`COT_LAG = 4`) and line 245 (`r.t <= D - COT_LAG * DAY`).
- **Effect.** A CFTC report dated Tuesday is taken as public four days later. In a holiday week the CFTC publishes on the
  following Monday, so the strategist's COT driver can read a report up to two days before it was public. The same lines
  compute the "3-year" percentile over the last 60 rows of a pull that mixes two contracts. `council/cot.mjs` already has
  the right release clock (`usableAt`, `RELEASE_LAG`).
- **Proposed fix.** Use `cot.mjs` `usableAt` for the cut and its 156-week percentile, as the wip branch drafted
  (unverified; it also changed `council/veteran.mjs` staleness and added tests). This is not the HistData clock and it
  changes what a live member computes, so it was left for the owner.
- **Recommended: yes, as its own reviewed change with tests.** Paper only either way.

## Mosha as you expected it (10 Nov 2026)

### [ ] 27. Your Mosha trading, tested as fixed rules in five studies: no edge. Log your own trades of it?

- **Status, 11 Nov: the place is built (Desks → Mosha); the logging is yours to do.** The five studies are final: none is an edge.

- **What you told me.** With the charts of your gold sell of 10 Nov (sell 4120.42, stop 4128.92, target 4072.84, about 5.6R):
  "This is how I was expecting Mosha to work." The method is top-down order only: after an H4 BO, H1 shows when the
  retracement starts, M15 or M5 gives the entry at the zone of the break, the target is the H4 barrier; at the barrier you
  close and buy with the H4, and that buy is the main trade.
- **What the live Mosha BO does instead.** Same first two steps, then it trades back with the H4 without waiting for the
  barrier, on M15, in the weekly direction only. It could not have taken your sell and has placed no live trade since 4 Nov.
- **Three pre-registered tests on gold, 2020 to October 2026, after costs:**
  - `research/edge/mosha-level/` (my first, wrong reading: a tap of an H4 level, then M5 breaks): 365 trades, −0.35R a
    trade, t −3.10.
  - `research/edge/mosha-retrace/` (your first half, the retracement trade; it finds your own trade): 445 trades, +0.02R a
    trade, t 0.17. Break-even.
  - `research/edge/mosha-cycle/` (your main trade, the buy at the barrier): 132 trades, −0.22R a trade, t −0.99.
  - Both halves together: 577 trades, −0.03R a trade, t −0.29.
- **What that means.** Taken every time by fixed rules, the cycle does not make money: about one trade in six reaches its
  target and the 5R winners only just pay for the losers. It says nothing about the trades YOU pick; the rules cannot see
  why you take one cycle and skip another.
#### Your own example trades, checked on our candles (added 10 Nov, after "check the trades I sent you")

The screenshots you sent on 2 Nov ("Some marking examples", "More examples", "Learn this and let it be your new guide",
"Study this scenario") and on 10 Nov, read off the charts and replayed on OANDA 5-minute gold candles:

| Trade (your label) | Entry / stop / target | Plan | On our candles |
|---|---|---|---|
| 28 Oct sell ("M5 cf for sell", "2000 pips") | 4048.59 / 4076.69 / 3971.09 | 2.8R | Filled 29 Oct 02:25 UTC, target 30 Oct 07:50: +2.8R. Worst point 0.18R against. |
| 29 Oct sell (the zone after the break) | 4035.72 / 4045.96 / 3988.44 | 4.6R | Filled 11:05 UTC, target 30 Oct 04:05: +4.6R. Worst point 0.36R against. |
| 2 Nov sell ("M30 sweep high", "i just took entry after bo sell") | 3908.27 / 3916.10 / first 3878.42, then 3891.46 | 3.8R, taken 2.1R | Reached 2.2R in favour (08:20 UTC), never the first target; price later went through the stop. Closing at 3891.46 is what made it a winner. |
| 2 Nov buy ("Learn this") | 3900.71 / 3896.79 / 3965.08 | 16.4R | Target reached 14:35 UTC. Our feed's lows at 13:00 and 13:15 UTC were 3896.47 and 3896.53, $0.30 under your stop: on our prices it survives only if entered after 13:20. |
| 10 Nov sell | 4120.42 / 4128.92 / 4072.84 | 5.6R | Filled 05:20 UTC, target 10:55: +5.6R. Worst point 0.89R against. |

Five trades, five winners, about +31R as you took them. They are examples you picked, so they show the pattern, not the
win rate.

What they show that my three tests did not hold:

- **The trigger is the VR and its CF, on M5 or M15** (your red "5 mn" box: from the extreme to the last swing inside it; a
  close out of the box is the CF). It comes before the H1 break, at a better price. Two of my tests waited for the H1 break.
- **Every sell starts from a swept high**: 28 Oct the spike to 4082 over the earlier 4070 highs, 2 Nov the M30 high 3913
  taken to 3918, 10 Nov the H4 high 4147 taken to 4148.7. I tested touches of H4 levels, not sweeps of an earlier high.
- **The main trade is entered where the pullback ends, by the same VR and CF**: on 28 Oct the H4 was a sell (BO sell
  22 Oct), price pulled back up to the broken level (about 4068) and the M5 CF there was the sell with the H4. My test of the
  main trade used an H4 engulf zone as the barrier and an H1 break as the trigger.
- **You manage the exit** (the 2 Nov sell was closed at 2.1R, not held for 3.8R), and the stops are a few dollars, so the
  price feed matters ($0.30 decided the 2 Nov buy on our feed).

**That reading, tested** (you: "Test both"; `research/edge/mosha-sweep/`, pre-registered, OANDA gold from 2006 so that
2006-19 is data none of the earlier tests had read):

| Entry | Trades | Win rate | R a trade after costs | t | 2006-19 | 2020 to now |
|---|---|---|---|---|---|---|
| At the CF, stop above the high | 6,260 | 25.7 % | −0.11 | −4.62 | −0.10 | −0.12 |
| On the return to the zone, tight stop | 6,478 | 18.0 % | −0.21 | −7.36 | −0.23 | −0.18 |

Both fail, in both windows. The detector finds your 28 Oct and 10 Nov sells; your 2 Nov trades were read on M1 and M30 and
are outside it. A swept H1 high or low with an M5 CF happens about five times a trading day, so your five winners are
five out of thousands of look-alikes, and what sets them apart is not in any rule written so far.

**Is there a simple way to pick the good ones?** (you: "Keep going"; `research/edge/mosha-select/`, pre-registered.) The same
setups, split by four things you can see when the order is placed, each tried on 2006-12, then 2013-19, then 2020 to now:

| Condition | What happened |
|---|---|
| With the last H4 BO, or against it | Both lose in all three periods (at the CF, with the H4: −0.07R, −0.07R, −0.16R a trade). |
| The sweep also took an H4 swing, or only an H1 swing | Both lose; they swap places from period to period. |
| Asia, London or New York | All three lose; no session stays best. |
| Target 4R or more away, or nearer | Both lose; the far targets lose more (12 to 19 % winners). |

Eighteen filtered versions, three periods each: 54 results, all negative, the best −0.05R a trade. None of these simple
conditions is what makes your trades win.

- **Options.** (a) Log your own trades of this pattern for a few weeks (ChronosTrade or the Academy keep entry, stop,
  target and result), so we measure your selection instead of a rule's. (b) Tell me what makes you skip a setup, and I test
  that one filter. (c) Leave it. Five studies and thirty-three tests are enough; I do not recommend another mechanical one.
- **Recommended: (a).** Nothing live changes on any option; the live Mosha BO is untouched.
- **The place for (a), built 10 Nov ("And a place to mosha"):** Desks → **Mosha** on the desk. Write each trade down as you take
  it (side, entry, stop, target; a trade without a stop is refused) and close it there when it is over. Only trades logged while
  still open count in the record; it says "too few to judge" until 20 are closed and calls nothing more than luck below a t of
  2. Reviewers can read it; only you can write it.

### [~] 28. Luxus teaches on the Mosha desk: who reads the lessons, and when

- **Status, 17 Nov: unchanged, one fact moved.** The site is aureumdesk.co.uk on a Cloudflare Worker since 16 Nov, so a key
  saved in the secure form must be saved for `aureumdesk.co.uk` (the script `scripts/mosha-lessons.mjs` asks that host); one
  saved for meridianx.dev is no longer sent. `MOSHA_ASSISTANT_KEY` is now a Worker secret (`npx wrangler secret put`), which
  applies at once, with no redeploy.
- **Status, 11 Nov: the teaching side is built and Luxus is using it. What is open is the reading.**
  - **A correction.** The update of 10 Nov below says the assistant keeps its own key in the site's settings and a later
    session can use it again. That last part was wrong: the setting is stored as "sensitive", and Vercel never shows a
    sensitive value again, not even to the assistant. So a new session cannot read the old key back.
  - **What that means.** Each new session either sets a new key (replace the `MOSHA_ASSISTANT_KEY` setting and redeploy the
    site, a few minutes), or uses a key you saved once in the secure form for meridianx.dev (the original step below:
    Lessons card → "Show the assistant's key"). The second way survives from session to session; the first does not.
  - **Options.** (a) Save the key once in the secure form, so any later session can read the lessons without touching the
    site's settings. (b) Leave it: every session that should read lessons sets a new key first. (c) Either way, decide
    whether you want the reading on a schedule (it uses your plan's usage each time).
  - **Recommended: (a).** One step, once. If nothing is decided, lessons wait unread until a session is told to read them.
  - **Also still open:** a read-through of the French tutorial by Luxus (it was checked by tests, not by a French speaker).

- **What is built (10 Nov, your words: the Mosha desk "will be main page of" Luxus, "he will train u, allow him to send you
  trades images so u can learn"):** Luxus signs in and lands on the Mosha desk. There he sends a trade as screenshots, each
  with a caption, and a note on what the desk should learn. Under each lesson the desk writes what it understood, so he can
  correct it. He stays a viewer everywhere else; your trade log stays yours.
- **Your step, once:** the desk's assistant reads the lessons with a key that only you can see. On the Mosha desk, in the
  Lessons card, press "Show the assistant's key", copy it, and paste it into the secure form the assistant opens for
  meridianx.dev (never into a chat). Until then the lessons arrive and are stored, but nobody reads them.
- **"The functionality is only to work for" Luxus, "the key is his password" (10 Nov):** done. Only Luxus's account can
  teach: send lessons, say right or not right, decide the book, teach from ChronosTrade. His password is all he needs.
  You and the other members who may open the desk read it; you can also remove a lesson or a picture, and switch his
  access on the Users page. Giving "teaches" to anyone else has no effect.
- **Update, 10 Nov ("No need for key u can read and do whaeva"; corrected in the status above: the key does not carry
  over to a later session):** you no longer have to copy anything. The assistant
  makes its own key and saves it in the site's settings on Vercel (`MOSHA_ASSISTANT_KEY`). It opens only the lessons
  (read, answer, propose book lines). The one cost: that key is visible in the assistant's private session log, where
  the hand-copied one would not have been. To end it, delete that variable on Vercel, or set `MOSHA_READER=off`.
- **To change or stop it:** Users → Luxus → Permissions → "Mosha desk" (no access / read only / may send lessons). On Vercel,
  `MOSHA_READER=off` switches the assistant's key off; `MOSHA_READER_SALT=<anything>` replaces it.
- **"He needs to be 100% teachable" (10 Nov, built the same day):** Luxus can teach in pictures or in words alone, give the
  trade's levels, and talk back under each lesson: "right", or "not right" and why, until the desk has it. The desk can show
  its reading of a lesson on the chart with the replay. "What the desk knows" is the whole of what it holds, line by line:
  twelve lines of its own to start with, each marked as its reading until Luxus (or you) confirms, corrects or erases it.
  The Lessons card counts how often the desk was right first time.
- **"And do backtest with him, he will teach you" (10 Nov):** Luxus can backtest in ChronosTrade and teach from there.
  Every closed trade in his journal has a "Teach" button: it sends the trade to the desk with its chart picture, exact
  entry, stop, target, exit and result, and his note. A second button sends the chart as it stands, with no trade, for
  "look at this moment". On the desk such a lesson is marked "from a ChronosTrade replay" and opens on the replay chart.
  These are practice trades on past candles: they teach the desk how he trades and are never counted as a record.
- **"Do better and easier for" Luxus "to work with" (10 Nov):** teaching now takes fewer steps. On the desk he drops,
  pastes or chooses screenshots, taps a caption, writes a few words and presses Send; a name and the levels are optional.
  A strip at the top says what waits on him ("2 answers to check", "11 lines of the book to check") and takes him there.
  "Not right" is typed right under the desk's answer. What he types is kept on his device until sent. In ChronosTrade a
  "Teach this trade" button appears on the chart the moment a trade closes (or key T), and a number on the teach button
  shows how many of the desk's answers wait for him.
- **The tutorial (10 Nov, your words: "a tutorial to help him understand how to use the teaching and what he needs to
  do"):** the first thing on his page is "How to teach the desk": five steps in plain words, each with a "Show me" button
  that takes him to that part of the page. Steps tick themselves as he really does them, and the one that is his to do
  next is marked "Next". He can hide it and bring it back with "How to teach". ChronosTrade shows a one-time hint the
  first time a trade of his closes.
- **The full tutorial, in English or French (10 Nov, your words: "a proper tutorial because the better he knows how to
  work with you he would do better", "give him choice to choose french instead but the trading terms leave it as
  english"):** "How to work with the desk" is a nine-chapter course opened from the top of his page. Each chapter has a
  picture of what to press, a weak example beside a good one where that helps, and one question with the answer
  explained. It covers what makes a lesson easy to learn from, what the desk can and cannot read on a screenshot, how to
  correct it, the book, teaching from a replay, and the habits that help. He chooses English or Français at the top of
  his page; the choice also covers his teaching buttons and messages, ChronosTrade's teach dialog, and the language the
  desk answers him in. The words of the method (trade, sell, buy, entry, stop, target, level, sweep, VR, CF, BO…) stay in
  English in both. The rest of the site (menus, charts, other desks) is still English only: say if you want more of it
  in French. The French was written by the assistant and checked by tests for the method's words, not by a French
  speaker: a read-through by Luxus is the real check.
- **"Remember he is the one teaching you mosha strategy" (10 Nov):** written in as a standing rule. Luxus is the
  teacher and the desk is his student; Mosha is his method. The desk restates what he shows, in his terms, and asks where
  it is unclear. It never teaches the method back to him, never judges a trade, and never treats its own first lines of
  the book or the earlier studies' wording as his method. The tutorial opens by telling him so, and shows only how to
  teach, never what Mosha is.
- **What "100 %" cannot mean:** the desk reads and answers only when the assistant runs with the key. Without a key (see the status at the top of this item)
  nothing is read, and with one a lesson waits until the next reading. Say if you want the reading on a schedule
  (it uses your plan's usage each time, so it is your call how often).
- **What the lessons are not:** proof. They are the teacher's picks, so they show the pattern, not how often it wins. A rule
  drawn from them gets its own pre-registered test before it is called an edge, and nothing live changes without you.

---

## Added 11 Nov 2026

Open points that were written down elsewhere (developer notes, study results, open pull requests) but not in this list.

### [x] 29. ICT replay: thirteen results from before a market's price history starts. Keep or drop?

- **Status, 18 Nov: DONE, dropped (option a; owner: "do all").** Pull request #726 was merged on 11 Nov; on council-data's
  `ict/replay.json` of 18 Nov gold is recorded from 21 Dec 2025 and the Russell 2000 from 7 Jun 2026 (`recordFrom`), and no
  result sits before either date.

- **Context.** The ICT replay re-plays history since August 2025. For gold, real candle history on file starts on
  21 Dec 2025; for the Russell 2000 it starts on 7 Jun 2026. Before those dates the price feed returns only stray candles,
  different ones on each run, and thirteen results were built from them: 11 gold results (30 Sep to 24 Nov 2025, together
  +7.49R) and 2 Russell 2000 results (27 and 29 May 2026, together -2R). Since 11 Nov booked results are kept as booked, so
  these thirteen are now frozen into the record as they happened to fall that day.
- **What is ready.** Pull request #726 (open, not merged): each market is recorded only from where its candles really
  start; the thirteen leave once, listed by id in the replay's correction log; signals before the start are counted, not
  hidden. Headline effect: about +124.6R over 815 closed results becomes about +119.1R over 800. No ICT rule, stop or size
  changes.
- **Options.** (a) Merge it: drop the thirteen. (b) Keep them: close the pull request. (c) Keep them but mark them on the
  desk as "built from incomplete candles".
- **Recommended: (a).** A result nobody can rebuild from saved candles should not be in the record, and the change lowers
  the headline rather than flattering it. Either way the ICT record is a replay, not proof (the rule broke even on 2008-17).
- **If nothing is decided.** The thirteen stay in, and the pull request waits.

### [ ] 30. ICT replay: keep its own archive of candles (designed, not built)

- **Context.** The replay reads history from the futures feed each time, and the feed does not return the same old candles
  twice. Freezing booked results (11 Nov) stops the record from drifting day to day. But a full rebuild, which happens by
  itself whenever the ICT tracker, replay or calendar code changes (and Fred can now change those, item 26), draws the
  feed's noise again: about plus or minus 25R on the whole record. So the effect of a rule change on old history cannot be
  told from noise.
- **What exists.** A design for a small archive (about 3.6 MB) that saves each run's candles so a rebuild always uses the
  same ones. Not built: at each futures contract switch it needs a price shift measured on the live feed, and that could
  not be checked from the build environment. It needs one live contract switch to verify.
- **Options.** (a) Build it and verify it at the next contract switch, on paper, before trusting it. (b) Leave it and read
  every rebuild's before / after difference as noise unless it is far larger than 25R.
- **Recommended: (a).** Until then: judge an ICT rule change by the connector's side-by-side comparison on the same
  candles, never by the replay total before and after.
- **If nothing is decided.** Option (b) is what happens.

### [~] 31. Timed jobs depend on GitHub's timer, which often does not fire

- **Status, 18 Nov: PARTLY DONE.** The watchdog no longer depends on it (item 15). The ICT replay is started by the council loop
  (11 Nov). Left on GitHub's timer: the weekly candle cache, the daily crypto back-fill and the daily backtest (nothing trades
  wrongly when they are late).

- **Status, 17 Nov: OPEN.** One fact below is no longer true: since 17 Nov 2026 nothing takes over when the council loop stops
  (the website host's backup runner, `api/run.js`, was removed; GitHub Actions is the only runner, restarted by its own
  watchdog job). The ICT replay is started by the council loop when it is due (CLAUDE.md "ICT replay: a trigger").

- **Context.** GitHub runs this repository's timed jobs only a few times a day at best (measured 6 to 7 Nov: a 15-minute
  timer fired 3 times in 22 hours). The council loop does not depend on it (it restarts itself, and the website's host
  takes over if it stops). These do: the watchdog (item 15), the daily ICT replay (06:41 UTC), the weekly candle cache for
  research (Saturdays), the crypto history back-fill (every 30 minutes) and the daily backtest.
- **Why it matters.** A late replay means "update pending" results stay pending longer; a late watchdog means a late
  "council stopped" alert; a late cache means research reads older candles. Nothing trades wrongly because of it.
- **Options.** (a) Let the website's host start these jobs on time (a small scheduled function with a narrow key that may
  only start workflows; free on the current plan). (b) Run the ICT replay from inside the council loop once a day, as the
  ICT tracker already is. (c) Leave it.
- **Recommended: (a) for the watchdog and the replay.** Same change as item 15, so decide them together.
- **If nothing is decided.** They keep running whenever GitHub happens to fire them.

### [ ] 32. Public or private repository

- **Status, 17 Nov: OPEN.** The GitHub Pages copy was removed on 17 Nov 2026 (the site is aureumdesk.co.uk on Cloudflare), so
  "GitHub Pages goes dark" no longer costs anything. The "website's host" can no longer run the council (a Worker cannot start
  the Trader), so going private means paid minutes or your own server.

- **Context.** On 7 Nov you said you want the repository private. Two things pull the other way. The council's loop runs
  on GitHub's free minutes, which are free only for a public repository; private, the loop would need paid minutes or a
  move to the website's host or your own server (that cut-over is prepared but has not happened). And the public copy on
  GitHub Pages would show nothing. On the other side: while it is public, anyone can read the code, the old scrambled
  passwords in its history (item 1) and the research.
  Since 11 Nov the website itself hands a visitor who is not signed in only the main system's trades and a few prices
  (`/cdata` cuts the guest files), but the `council-data` branch, with every book, name and note, stays readable on
  GitHub for as long as the repository is public: the site's own door is closed, that one is not.
- **Options.** (a) Stay public; do item 1 so the history holds nothing useful. (b) Go private after moving the loop to your
  always-on server or the website's host, and accept that GitHub Pages goes dark. (c) Go private and pay for minutes
  (against the "no paid services" rule).
- **Recommended: (a) now.** (b) is possible later; it is a project of its own.
- **If nothing is decided.** It stays public.

### [ ] 33. Mosha BO stays among the live paper systems?

- **Status, 11 Nov 2026 (evening): done in the code as part of item 37** (Mosha BO is a paper shadow from the first council
  round after the change is deployed). You did not answer this item by its number, so the box stays open: see item 40.
- **Context.** Rebuilt on earlier years with the corrected clock, Mosha BO makes -0.064R a trade over 157 trades with a
  46R worst drawdown (item 19). On 2006-17 it was "in substance a null result". It has placed no live paper trade since
  4 Nov. The five Mosha studies of 10 Nov tested other readings of the method and none passed.
- **Options.** (a) Move it to a shadow (recorded, never alerted, like Gold trend fast). (b) Keep it live on paper and let
  the decay monitor watch it. (c) Retire it.
- **Recommended: (a).** It costs nothing on paper either way, but the main systems' results should not carry a system
  with no evidence behind it. A live rule change, so it is yours to make.
- **If nothing is decided.** (b) is what happens.

### [ ] 34. Three study proposals nobody has answered

Each is from a finished study; nothing was changed. All paper only.

- [ ] **Book weights (`research/edge/portfolio-v2`, 7-8 Nov).** Equal risk per idea with the gold family capped at 40 %,
  instead of one unit per system. The comparison runs on paper on the Council research pane ("Paper comparison"). The study
  itself says it is **not an edge on untouched data**. **Recommended: leave the sizes as they are**; look at the paper
  comparison again after 20 trading days.
- [ ] **Near-stop market fills (`research/edge/shadow-audit`, 7 Nov).** The engine checks its minimum stop distance on the
  planned entry, not on the actual fill, so a market fill can land very close to the stop and one small move counts as a
  full loss. Proposal: check the distance on the fill and skip the trade when it is too small. **Recommended: yes** (it can
  only skip a trade, never loosen a stop). It mostly concerns the retired engine's shadow streams.
- [x] **Gold daily engulf and the Sunday candle (`research/edge/gold-weekend`, 7 Nov).** The rule counts a short Sunday
  candle as a day. Counting proper trading days instead is "correct by construction and not worse" (+7.1R over 20 years,
  within noise). For Gold trend the same change is worse, so that stays. **Recommended: adopt it for the engulf only, or
  leave it; the evidence does not favour either strongly.** **Status (12 Nov 2026): approved for the engulf only, item 52.**

### [ ] 35. Small display leftovers from the 11 Nov check of every page

- **Context.** The check found and fixed the larger problems. Left alone on purpose, as older design or your call: very
  small labels on the ICT desk; small toolbar buttons in ChronosTrade on phones (a stated choice); in the light theme, the
  main button of the shared dialog and some badges whose text sits at or just under the readable-contrast line; a corrected
  line of the Mosha book that keeps the desk's first wording in English in the French view; and Luxus's page still showing
  the fixed-rule studies' figures to the teacher.
- **What is ready.** Pull request #729 (open, not merged) covers most of these: ICT text at readable size, light-theme
  colours at the contrast standard, the teacher's page without the studies.
- **Options.** (a) Merge #729 after its checks pass. (b) Leave them.
- **Recommended: (a).** Display only; no rule or trade is involved.
- **If nothing is decided.** The site works; these stay slightly harder to read.

### [ ] 36. Academy: three small open points

- [ ] **A higher request limit for the Academy.** The site's firewall allows 30 requests a minute per person to the
  server functions; the Academy paces itself to 24 and waits when it must. Raising the limit for `/api/academy` only would
  make long training runs a little faster. **Recommended: leave it** unless the waits bother you.
- [ ] **Written second opinions from a paid model.** Built, switched off, never called; costs money and so breaks the
  "no paid services" rule. The free route (your own assistant answers queued questions) is in place. **Recommended: keep
  the paid route off.**
- [ ] **Your acceptance walk** (`docs/academy/ACCEPTANCE.md`): sign in, open `/academy`, go through the list once. The
  Academy's store is empty until you train on it; every number on the page will be from your own attempts.

## The edge review of 11 Nov 2026

From `research/proposals/2026-11-11-edge-review.md` (its evidence: `research/edge/honest-book`, `research/edge/trend-breadth`
and the studies it lists). You were shown its decisions on 11 Nov 2026 and answered: **"yes anything that is better for the
system and that applies it"**. That is taken as your approval of exactly the three recommended changes below (items 37 to
39) and nothing wider. Paper and demo only. No entry rule, filter, size, stop or exit of any system changed, no stop was
removed, loosened or moved, and nothing of the ICT desk was touched. Developer notes: `CLAUDE.md`, "Supported book,
financing in the costs, replica mirror gold only (11 Nov 2026)".

### [x] 37. The live paper book is Gold trend and Gold daily engulf only

- **Status (11 Nov 2026): approved.** Your words: "yes anything that is better for the system and that applies it". Done in
  the code (Trader user rule `supported-book`); it takes effect on the first council round after the change is deployed,
  and that round writes the dated line into the council's rule history.
- **What changed.** Gold trend (the 20-day breakout) and Gold daily engulf keep trading live on paper, exactly as before.
  Gold replica, Gold momentum pullback, the NQ New York open run, Gold H4 trendline and Mosha BO become **paper shadows**:
  the same rule finds the same trades with the same stops, every trade is recorded and managed by the same loop to its
  exit, but it is never alerted, gets no futures ticket and is not counted as "our system". Gold trend fast stays the
  shadow it has been since 7 Nov. (The momentum pullback was already recorded as a test shadow since 6 Nov; it is now
  listed as a shadow everywhere.)
- **Trades already open.** A trade that was open as a live trade keeps running as a live trade to its own exit, with its
  stop. On 11 Nov, 22:00 UTC, there was none of the five systems': the only main-system order on the book was one resting
  Gold daily engulf buy limit (3,971.36, stop 3,895.27), which stays live.
- **History.** Trades the five systems took live before the change stay in the main record as live trades; nothing is
  relabelled. The page says "paper shadow since 11 Nov" beside each of them.
- **Why.** No system has a t of 2 on data it was not built on. On untouched 2006-17, Gold trend (+0.49R a position, n 75,
  t 1.77) and the daily engulf (+0.19R, n 256, t 1.89) are the nearest; the other five are flat or negative there. The book
  of all of them made +4.3R a year with an 83R worst drawdown and lost at doubled costs. Not shown: the two-system book has
  not itself been run as a book. Expect about +6R a year after financing, give or take 15R, with a drawdown near 30R.
- **To undo.** Ask for a system back: a new owner rule removes its entry from the council's `ownerShadow` setting, and its
  next trade is live again.
- **Completed the same evening (11 Nov 2026).** The edge-decay and "What to expect" cards are rebuilt every 6 hours, so
  for up to 6 hours after the decision they still said "8 live systems". The page now follows the decision at once (it
  reads the council's own setting) and says when a reading is older than the decision. The Academy's texts call its seven
  edges "the seven systems that were live until 11 Nov 2026"; the Academy itself is unchanged.

### [x] 38. Overnight financing is counted in the paper costs

- **Status (11 Nov 2026): approved.** Your words: "yes anything that is better for the system and that applies it". Done in
  the code (`council/fills.mjs`, Trader user rule `count-financing`); in effect from the first council round after the
  change is deployed.
- **What changed.** A gold buy held overnight on the demo broker pays financing: 0.0148 % of the price for each rollover
  (Monday to Friday 22:00 UTC, three on Wednesday), about 5.3 % a year. It is the broker's own rate read on 11 Nov 2026 and
  the method of `research/edge/trend-breadth` Part A. It is now part of the cost of every paper trade, so of every "after
  costs" figure that is built from the trades: the council's cost summary, the week pane, the daily digest, the edge
  scoreboard, the decay monitor. "What to expect" was rebuilt with it: Gold trend +0.49R becomes +0.40R a position
  (t 1.77 becomes 1.49), the daily engulf +0.19R becomes +0.14R (t 1.46), the H4 trendline +0.05R becomes +0.01R (t 0.23),
  Gold trend fast +0.37R becomes +0.29R (t 1.53).
- **History is not rewritten.** The cost of a trade is recorded once, when it closes. Trades closed before the change keep
  the cost they were recorded with; every trade closed after it carries financing. A net figure that spans that day mixes
  the two, and the page says so.
- **Limits, said plainly.** Today's rate, not a history of it (the repository has none). Gold buys only: a gold sell is
  credited nothing (the broker would credit a little), and no other market's rate has been measured, so none is charged.
  The add unit of a trend position is not charged in any backtest (the records do not carry its entry).
- **Completed the same evening (11 Nov 2026), inside this approval.** The backtests now carry the same charge as the
  trades: the decay monitor's baselines (Gold trend +1.64R becomes +1.50R a trade, Gold trend fast +1.06R becomes +0.94R,
  the daily engulf +0.20R becomes +0.14R, the H4 trendline +0.11R becomes +0.07R, the momentum pullback +0.04R becomes
  +0.03R, Mosha BO -0.06R becomes -0.09R, the replica +0.88R becomes +0.86R; **no system's status changed**), the replay
  trades the monitor and the edge scoreboard read (no verdict moved), the 30-day replay of the retired engine's setups (a
  separate column; on a fresh 90-day gold run financing took 3.7R of -101R), and "What to expect" for the replica
  (-0.05R becomes -0.06R), Mosha BO (+0.14R becomes +0.12R) and the momentum pullback (-0.04R becomes -0.05R).
  Left as it was on purpose: the Coach's own statistics that can move a live filter do not read the financing column.
- **To change the rate.** One named constant, `FIN`, with its source and date.

### [x] 39. The demo mirror stops copying the replica's forex and crypto paper trades

- **Status (11 Nov 2026): approved.** Your words: "yes anything that is better for the system and that applies it". Done in
  the code (Trader user rule `replica-mirror-gold-only`, read by the mirror); in effect from the first council round after
  the change is deployed.
- **What changed.** The Replica demo account gets no NEW copy of the replica's paper trades on forex and crypto. Gold
  replica copies, and every other book and account, are unchanged. A position that was already copied is managed exactly
  as before: its stop stays, a moved stop is followed, and it is closed when its paper trade closes. Nothing is closed or
  left without a stop by this change.
- **Until when.** Until that stream is positive before costs over 200 trades: the forex and crypto replica paper trades
  closed since the rule started must number 200 or more and sum to more than zero before costs. The council counts it
  every round. It does **not** switch back by itself: when the condition is met, it is yours to decide.
- **Why.** Those paper trades made -0.08R a trade before costs over 568 trades (t -1.3), and the Replica demo account
  filled 0.08R worse than paper on every copy (n 121, t 3.9).
- **Off-switch.** A new owner rule that clears the council's `mirrorReplica` setting: every replica paper trade is copied
  again from the next round.

### [ ] 40. Mosha BO to a paper shadow (item 33): covered by item 37

- **Status (11 Nov 2026): open** as a question, done in the code. The review's decision 4 ("Mosha BO to shadow: recommended
  yes; it is part of decision 1") is carried out by item 37. You approved the review's recommendations as a whole and did
  not answer item 33 by its number.
- **What is asked.** Nothing more needs doing. If you agree, item 33 can be ticked with this one. If you want Mosha BO
  live on paper again, say so: it is one line (item 37, "To undo").
- **If nothing is decided.** It stays a paper shadow, recorded and judged on its forward record.

### [~] 41. Who placed the 10-lot gold buy on the Replica demo account that closed 11 Nov 13:37 UTC for -$4,427? Reset the account before reading its record

- **Status (12 Nov 2026): answered; the reset is yours to do.** Shown items 41 to 46 with their recommendations, you answered
  "Yes to all": you placed the 10-lot buy yourself, so option (a) applies and the password does not need changing. **Left for you:**
  reset the Replica demo account in the broker's own cTrader app (close anything still open there, then reset or top up the
  demo balance) before its record is read. Nothing in this repository resets a demo balance, and nothing should: the mirror
  only opens, moves and closes its own copies. When it is done, tell me the time: the Replica account's record is then read
  from that moment. (The mirror's own reset switch, `council/ctrader-reset.json`, starts the copy records afresh on every
  demo account at once, not just this one, so it is not used for this unless you ask for it.)
- Earlier status (11 Nov 2026): open; not answered.
- **Context.** On 11 Nov at 13:37 UTC a 10-lot gold buy on the Replica demo account closed with a loss of $4,427 (entry
  4,040.45, exit 4,036.12), which took the account from about $10,017 to $5,545. It is not in the mirror's records, and the
  mirror cannot send more than 5 lots: it was not a copied trade and looks placed by hand. Nothing real was lost (a demo
  account). The mirror's daily loss stop then refused every replica copy for the rest of that day, and the account's
  balance and results no longer measure the replica.
- **Options.** (a) It was you: reset the account (close everything by hand, set the balance back, and ask for the mirror's
  records of that account to be started afresh), then read its record from that day. (b) It was not you: change that
  account's password first, then (a).
- **Recommended.** Whichever applies, reset the account before its record is read.
- **If nothing is decided.** The Replica demo account keeps a balance that one hand-placed trade halved, and its record
  cannot be used to judge the replica.

## The book study of 11 Nov 2026

Three pre-registered studies on the book of item 37 (`research/proposals/2026-11-11-book-study.md`): the two-system book
run as a book (+5.2R a year on 2006-17 after all costs, 330 positions, t 1.86: positive, not proven; worst drawdown about
20R lasting almost four years), the trend leg's add on against off (no difference the data can see), and the Gold trend
rule on thirteen other markets with hourly candles (0 of 14 tests pass). One decision came out of them.

### [x] 42. "What to expect": count financing on the trend legs' add unit as well

- **Status (12 Nov 2026): approved and done.** Your words: "Yes to all" (option (a)). "What to expect" now charges overnight
  financing on every unit of Gold trend and Gold trend fast, the add included, from the book study's unit records
  (`research/edge/supported-book/legs.json`, the study's own position function): on untouched 2006-17 Gold trend is
  **+0.31R a position** (n 74, t 1.20; was +0.40R, t 1.49) and Gold trend fast **+0.21R** (n 128, t 1.17; was +0.29R), equal
  to the book study's figures. Of Gold trend's drop of 0.085R, about 0.04R is the add's own financing and about 0.045R is
  counting the positions that CLOSED in 2006-17 (as the book study does) instead of those that opened in it: one big winner
  opened in December 2017 and closed in 2018. The daily engulf has no add and is unchanged (+0.14R). No trade, size or rule
  changed. The edge-decay baselines were not changed: their 2018-26 records do not carry the add's entry price, so their
  financing still covers the first unit only (said in `CLAUDE.md`).
- Earlier status (11 Nov 2026): open; proposed by the book study.
- **Context.** Since item 38 the "What to expect" figures charge overnight financing on a position's first unit only,
  because the study records then on file did not carry the add unit. The book study committed unit-level records
  (`research/edge/supported-book/legs.json`). With every unit charged, on untouched 2006-17: Gold trend +0.31R a position
  (n 74, t 1.20) instead of the +0.40R (t 1.49) shown today; Gold trend fast +0.21R (n 128, t 1.17) instead of +0.29R.
  The daily engulf has no add and does not change.
- **Options.** (a) Rebuild the two trend legs' expectations from the unit-level records. (b) Leave the first-unit figures
  and say so on the page.
- **Recommended.** (a). No trade, size or rule changes; the page's expectation for Gold trend becomes about a fifth lower
  and its time-to-judge longer, which is the honest state.
- **If nothing is decided.** The page keeps overstating the trend legs' expectancy by about 0.08R a position.

## The path to real money, 12 Nov 2026

From `research/proposals/2026-11-12-path-to-live.md`, written after "we need more improvement so we start make money" and
"keep improving dont stop reach our goal". It reads every study on the gold book and finds no untested lever left (no new
study was run), then says what a forward test can and cannot show and what a first step with real money would mean.
Nothing was changed: no rule, size, filter, stop, setting, and no code that keeps the desk on paper and demo accounts.

### [x] 43. Adopt the forward-test protocol for the live paper book, with its stop lines fixed now

- **Status (12 Nov 2026): adopted.** Your words: "Yes to all" (option (a), the lines as written). From 12 Nov 2026 the
  Forward record card (Council → Systems), Home and the daily digest say "adopted". What the protocol now does in the code:
  if a stop line (S1 to S4) is crossed, the Trader's next round puts Gold trend and Gold daily engulf back to paper shadows,
  once (the same switch as item 37: their new trades are recorded and managed, never alerted), writes a dated line in the
  council's rule history quoting the protocol, and sends you one message. No open or waiting trade is closed or changed,
  every stop stays, and nothing goes back by itself: putting the book back is your decision. A failed execution check (E1
  to E5) is only reported. The Mosha cycle (item 48) is not part of this book and is not counted.
- **Context.** The book (Gold trend + Gold daily engulf) measured +5.2R a year on untouched 2006-17 after all costs (330
  positions, t 1.86: positive, not proven), with a worst drawdown of about 20R lasting almost four years. At 29 positions a
  year a forward record needs about 13 years to prove a book that good. In one to three years it can only catch a broken
  one. The protocol fixes the lines before the record exists: back to a paper shadow if the forward drawdown passes 21.9R,
  or the total is below -9.7R after 12 months, -12.0R after 24 or -12.1R after 36; five execution checks on the first 30
  demo copies (every copy has a stop; at least 28 of 30 copied; fills within 0.03R of paper and never worse by more than
  0.05R on average; financing within a fifth of the cost model; no order the mirror did not place); dated notes at 6, 12,
  24 and 36 months from 12 Nov 2026. These lines stop a losing book three times in four within three years, a book with no
  edge less than half the time, and a good book one time in eight by bad luck.
- **Options (as asked).** (a) Adopt it as written. (b) Adopt it with other lines (say which, before the first checkpoint). (c) No
  protocol.
- **Recommended.** (a). No trade changes today; no open trade is ever closed by a stop line (each keeps its stop and runs
  to its own exit).
- **If nothing is decided.** The record runs without pre-set lines, and any later judgement of it is made after seeing it.

### [x] 44. Stop testing new gates, exits, entries and sizes on this book

- **Status (12 Nov 2026): agreed.** Your words: "Yes to all" (option (a)). No further gate, exit, entry or size is tested on
  this book's 2006-17 window; research time goes to the forward record, the execution checks and anything new you bring.
  Written as a rule in `CLAUDE.md` ("Path to live"). Nothing in the code changed.
- **Context.** Twenty-odd studies have put a macro gate, the Gold Macro Score, real yields, volatility and trend
  switches, twelve exits, ten entries, three sizing rules, system weights, the add, thirteen other markets, the weekend,
  the calendar and news releases on these systems. None passed its own bar (the table is section 1 of the proposal). The
  years called "untouched" (2006-17) have been read by a dozen studies and over sixty comparisons, and there is no other
  gold history for these rules: one more test there is as likely to find luck as an improvement.
- **Options.** (a) Stop: research time goes to the forward record, the execution checks and anything new you bring (your
  own logged Mosha trades, item 27). (b) Keep testing ideas on the same years.
- **Recommended.** (a).
- **If nothing is decided.** The next "improvement" found on the same years may be put to you as if it were evidence.

### [x] 45. Make the two bridge programs refuse an account that is not a demo

- **Status (12 Nov 2026): approved and done.** Your words: "Yes to all" (option (a)). Both bridges (`mt5/CouncilBridge.mq5`,
  `ctrader/CouncilBridge.cs`) and the three other programs that send orders (`mt5/NQOpenRun.mq5`, `ctrader/CryptoTrend.cs`,
  `ctrader/CryptoScalper.cs`) now check the platform's own account-type flag when they start and again right before every
  order (MetaTrader 5: the account's trade mode must be "demo"; cTrader: the account must not be live). On a real or contest
  account they print why and stop themselves without sending anything. **Not verified:** these programs cannot be compiled
  here (no MetaTrader or cTrader in the build environment), and the platforms' documentation could not be reached from it;
  the flags used are the ones the files already printed. Rebuild each program once in its platform before attaching it.
- **Context.** The demo mirror refuses a real account three separate ways. The two bridge programs the owner can download
  from the site (`mt5/CouncilBridge.mq5` for MetaTrader 5, `ctrader/CouncilBridge.cs` for cTrader) do not: they read the
  live signal file and place its orders on whatever account they are attached to, and only print whether it is a demo.
  The rule "paper and demo only" is held there by where the program is attached, not by the program.
- **Options.** (a) Add the refusal to both programs (they stop with a message on a real or contest account). (b) Leave
  them and keep attaching them to demo accounts only.
- **Recommended.** (a). It is a small change that makes the rule hold in code everywhere; it needs your word because it
  touches programs that place orders.
- **If nothing is decided.** A bridge attached to a real account would trade it.

### [x] 46. Real money: keep the paper-and-demo rule, and look again no earlier than November 2027

- **Status (12 Nov 2026): agreed.** Your words: "Yes to all" (option (a)). Absolute rule 2 stays: paper and demo accounts only.
  Look again no earlier than November 2027, at the protocol's 12-month checkpoint, and only with the execution checks E1 to
  E5 passed. Nothing changed. The one free step meanwhile: ask your broker what it charges overnight on a gold buy.
- **Context.** At 0.25 % risk a trade the book's measured rate is about +1.3 % a year (between +0.1 % and +2.6 %) with a
  drawdown of about 5 % lasting almost four years; at 1 % a trade +5.2 % a year with a drawdown of 20 to 22 %. The
  broker's smallest gold order (1 ounce) risks $39 to $136 a unit, so 0.25 % a trade needs an account of about $55,000;
  on $10,000 one Gold trend unit risks about 1.4 %. On $55,000 at 0.25 % the measured gain is about $700 a year, likely
  less than plain interest on the same cash, and unproven. The proposal lists the options (stay on paper; the minimum
  lot on a small account; a fixed 0.25 %; micro futures by hand) and every place in the code that keeps the desk on demo
  accounts.
- **Options.** (a) Keep the rule; look again at the 12-month checkpoint of item 43 with its execution checks passed.
  (b) Decide on a live step now.
- **Recommended.** (a). Meanwhile one question to your broker costs nothing: what it charges overnight on a gold buy,
  against two other brokers. That charge is the book's largest cost (1.8R of every year) and the only one that differs
  between brokers; at half today's rate the book's test would have passed.
- **If nothing is decided.** Nothing changes: paper and demo only.

### [x] 47. The AI second opinion on each edge entry uses a paid key

- **Status (4 Dec 2026): stopped by default.** Its answers left the Desk on 3 Dec (Cleanup, part 6). Given the clean-up list, you
  answered "Do what you think it's the best": the model is no longer asked unless the Worker variable `EDGE_ANALYST=on` is set.
  Closed results are still put beside the answers already stored. To start the calls again, set `EDGE_ANALYST=on`.
- **Status (12 Nov 2026): keep.** Asked whether it should stay, you answered "Yes to all": it stays on, within its own budget
  ($0.50 a day, $5 a month, $25 in total, 12 calls a day), as your recorded exception to the "no paid services" rule.
- **Earlier status (11 Nov 2026).** Built on your request ("have an ai to study the trade decisions in the edge", answered "each
  entry, blind" and "an API key, automatic"). It uses the key already set for the Academy ("the key is the same as academy
  so no need to setup anything"), so it runs from its first deploy; it studies entries made after its first run.
- **Context.** Absolute rule 5 says no paid services. You chose a paid language-model key for this one feature, so it is
  recorded here as your exception. It has its own budget, separate from the Academy's: $0.50 a day, $5 a month, $25 in
  total, at most 12 calls a day (Vercel variables `EDGE_LLM_DAILY_USD`, `EDGE_LLM_MONTHLY_USD`, `EDGE_LLM_HARD_USD`,
  `EDGE_LLM_MAX_CALLS_DAY`). About one to five live entries a day are studied.
- **What it does.** When a live trade of the seven edges opens, the model sees only what was known then and says take,
  reduce or skip. The trade happens either way; the answer is put beside the result. It changes no rule, size or trade.
- **Options.** (a) Keep it on (nothing to set). (b) Switch it off: `EDGE_ANALYST=off` in Vercel.
- **If nothing is decided.** It runs within its budget.

### [x] 48. The Mosha cycle trades as a main paper system (pull request #763)

- **Status (12 Nov 2026): keep.** Asked whether it should stay, you answered "Yes to all". The Mosha cycle (H4 move, H1 ChoCh =
  the pullback starts, M15 / M5 entry; your choice of 11 Nov, "main system") stays a main paper system, alerted and copied to
  the Council demo account like Gold trend and Gold daily engulf.
- **Said plainly.** It is not a tested edge: the two mechanical studies of this cycle did not pass (`mosha-retrace` broke
  even, `mosha-cycle` -0.22R a trade), and there is no study to measure its forward record against, so it has no row in the
  edge-decay and "What to expect" cards (the cards say so) and it is not part of the forward-test book of item 43. Its own
  forward record is what will judge it.
- **To undo.** Ask for it to become a paper shadow: an owner rule adding `mcycle` to the council's `ownerShadow` setting, as for
  the systems of item 37 (since pull request #780 its block in the Trader reads that setting; nothing changes until you ask).

## The cost of holding a gold buy, 12 Nov 2026

From `research/proposals/2026-11-12-gold-carry.md` and the pre-registered study `research/edge/gold-carry`, the comparison
item 46 asked for: what a gold buy costs to hold overnight at the demo broker, at other brokers, as micro gold futures and as
an ETF, and what the paper book's figures are at each. Nothing was changed: no rule, size, filter, stop, setting, cost
figure or demo-mirror setting.

### [ ] 49. Keep the paper book's holding cost at the demo broker's rate; pick a future broker partly by its gold overnight charge

- **Status (12 Nov 2026): open.**
- **Context.** Holding a gold buy costs 5.4 % a year at the demo broker (it charges about 1.5 points over the dollar's
  overnight rate). In a September 2026 survey of 32 retail accounts every one charged a gold buy; the three named sit at
  4.7 % (IC Markets Raw), 5.7 % (Afterprime) and 7.8 % (Pepperstone UK). Micro gold futures carried about 3.6 % a year over
  2026 and about 2.2 % in the last four weeks (uncertain, up to 3.8 %), plus about $2 a contract each way and a roll every
  two months. A gold ETF costs 0.1-0.4 % on the statement, about 4 % counting the interest its cash no longer earns. On
  2006-17 the book makes +5.2R a year (t 1.86) at the demo rate, +5.4R (t 1.94) at IC Markets', +5.5R (t 1.96) as futures
  with their fees, +5.6R (t 2.02) as an ETF counted honestly: the route is worth a third to a half of an R a year, not a
  proven book. The paper cost model is the charge the demo account really pays, and the forward-test protocol's check E4
  (item 43) compares the two. Broker, CME and ETF figures come from web search summaries (pages not opened, dated in the
  study); one MGC contract (10 ounces) risks about $390 to $1,360 at today's stops.
- **Options.** (a) Keep the demo broker's rate as the paper cost (no change), and write into item 46's November 2027 review
  that a broker is chosen partly by its gold overnight charge: about 4.7 % a year or less, or micro gold futures if the
  account is large enough for 10-ounce contracts. (b) Charge the paper book a cheaper route's rate now. (c) Move the demo
  mirror to another broker or to futures now.
- **Recommended.** (a). (b) would make the paper record look better than the demo account that copies it and break check
  E4; (c) saves at most about 0.7 point a year for a new setup, and futures contracts are too large for the account.
- **If nothing is decided.** Nothing changes: the paper book keeps the demo rate, and the comparison stays on file for the
  2027 review.

- **To undo.** Ask for it to become a paper shadow. Unlike the systems of item 37, its block in the Trader does not read the
  council's `ownerShadow` setting yet, so that takes a small Trader change plus an owner rule (not done: you chose to keep it).

## The NQ open run's trail, 12 Nov 2026

### [x] 50. The NQ open run's trail measures its risk from the moved stop: fix it

- **Status, 18 Nov: DONE (option a; owner: "do all").** The proposal's diff is in `council/trader.mjs`: the loop stamps the
  opening risk `r0` before its trail can move the stop. `tests/nq-open-r0.test.mjs` keeps the old line as the reference.

- **Status (12 Nov 2026): open, waiting for you.** Found in a review and confirmed with a test; nothing in the trader was
  changed.
- **Context.** The NQ New York open run (a paper shadow since 11 Nov) trails its stop 1R behind the best price from +2R.
  The loop that manages it works out "1R" again on every run from where the stop is now, not from where it started. Once
  the stop has moved, a trailing-stop exit is booked at about +1R whatever the profit was, a time exit is booked too
  small, and the trail itself jumps further than the rule says, so trades can be closed early. No trade has reached +2R
  yet, so no stored result is wrong today; but in the rule's four-year replay the trailing-stop exits are +165R of its
  +99R total, so a forward record kept this way would look like a broken edge. Write-up, proof and the three-line fix:
  `research/proposals/2026-11-12-nq-open-r0.md` (test `tests/nq-open-r0.test.mjs`).
- **Options.** (a) Apply the fix: the record keeps its opening risk and the trail follows the rule as tested. (b) Fix
  only the booked R, keep today's trail. (c) Leave it.
- **Recommended.** (a). It needs your word because it changes where the trail puts the stop (an exit), although it only
  makes the trail follow the rule it was tested with; no stop is ever loosened and no closed result is rewritten.
- **If nothing is decided.** Harmless until the first open-run trade reaches +2R; that one is booked about +1R and may be
  closed early.

## Moved stops on the demo mirror, 12 Nov 2026

### [x] 51. The demo mirror can copy a trade whose stop already locks a profit with its stop on the losing side

- **Status, 18 Nov: DONE ((a) and (b); owner: "do all").** `council/ctrader-mirror.mjs`: a trade whose stop already sits
  past its entry is never copied as a market order; the late-copy check reads 1R from the opening risk (`riskAtOpen`).

- **Status (12 Nov 2026): open, waiting for you.** Found in an audit that followed item 50 (the NQ open run's trail; this
  item comes after it) and confirmed with tests; nothing in the mirror's copy decisions was changed.
- **Context.** The audit looked for every other place that reads "1R" from a stop that has already moved. The Trader's
  own trade management, the costs and financing, the daily replay and the ICT desk are sound; four readers (fill quality,
  the digest, the AI second opinion, some figures on the Desk and the reconciliation report) were fixed, display and
  measurement only. Two decisions of the demo mirror remain. (a) When a trade is copied after its trail has moved its stop
  past the entry, the copy's stop is placed the same distance on the LOSING side of its fill: the council's trade can no
  longer lose, the copy can. It happens for an ICT A-setup copied late (after a wait: market closed, a cap, the daily loss
  stop), and for a council trade only when no fresh council price is on file. (b) The check that refuses a late copy
  "more than 1R into the trade" measures 1R from the moved stop, so a Gold trend position whose stop the daily ratchet has
  lifted is refused when it is well under 1R in. Nothing of the kind has happened yet (council-data of 12 Nov, all five
  demo accounts). Write-up, proof and the two small changes: `research/proposals/2026-11-12-moved-stop-audit.md` (tests
  `tests/moved-stop-audit.test.mjs` and the "item 51" tests in `tests/ctrader-mirror.test.mjs`).
- **Options.** (a) and (b): never copy a trade whose stop is already past its entry, and measure the late-copy check in
  the trade's opening risk. (a) only. (b) only. Leave both.
- **Recommended.** (a) and (b). Both only decide which trades the demo account opens; no council trade, stop or result
  changes, and no stop is ever loosened (the change in (a) removes the copies whose stop would be).
- **If nothing is decided.** The first ICT A-setup copied after its trail passed the entry gets a demo stop on the losing
  side, and some catch-up copies of ratcheted gold trend positions are refused.

## Gold daily engulf and the Sunday candle, 12 Nov 2026

### [x] 52. Gold daily engulf reads trading days: the Sunday reopen candle is no longer a day

- **Status: approved 12 Nov 2026** (owner: "yes" to the week review's plumbing fixes). Applied on branch `geg-sunday-stub`.
  This answers the engulf part of item 34's third point (`research/edge/gold-weekend`); Gold trend stays as it is.
- **Context.** On 10 Nov 2026 the engulf took its zone from OANDA's Sunday 8 Nov daily candle: the two hours between the
  22:00 UTC reopen and midnight (volume about 18,000 against 400,000 or more on a weekday, range $19). Its stop sat about $21
  under the entry and was hit the same day (`xau-geg-1794096000`, -1R). The 7 Nov study had tested exactly this: Saturday /
  Sunday candles folded into the next weekday, and an order allowed for 24 hours from the reopen after its day (so a Friday
  close is traded at the Sunday reopen). Pre-registered verdict for the engulf: ADOPT, "correct by construction and not
  worse" (+0.207 against +0.186R a position on 2006-17, +0.326 against +0.277R on 2018-26; the gain itself is within noise).
- **What changed.** Only the engulf's daily candles and its freshness window (`council/fills.mjs` `foldWeekend`,
  `gegFresh`; the feed-switch re-derivation reads the same days). Entry, stop, target, trail, hold, cap and the zone cancel
  are the rule as before. On the same candles the 10 Nov signal becomes a zone on Friday 6 Nov ($78 wide), not the stub.
- **Not changed.** Gold trend and Gold trend fast keep the raw daily candles: the same study found the fold worse for them.
  The forward-test bands (item 43) and "What to expect" were built on the raw-candle engulf; the two rules are within noise
  of each other, so the bands stay. No closed trade was recosted or relabelled.
## Market fills near the stop, 12 Nov 2026

### [x] 53. Check the minimum stop again on the price a market entry really fills at

- **Status (12 Nov 2026): approved.** You answered "yes" to the week review's plumbing fixes; this is fix 2 of that review
  ("Stop floor on the fill"), the proposal first named in the 8 Nov fills audit ("near-stop market fills").
- **Context.** The engine never plans a stop closer to the entry than its minimum stop (the larger of `minRisk` x the lower
  timeframe's ATR and 5 spreads). A setup the Trader takes at market fills at the price of the moment, which can sit much
  nearer the stop than the planned entry. 9-12 Nov: in 7 trades the fill was within half the planned risk of the stop; one
  AUD/USD buy filled 0.4 pip above its stop and booked about -6R after costs (1R was 0.4 pip, so the costs were 5R).
- **What changed.** The same minimum stop is checked on the fill (`council/fills.mjs` `fillCheck`, used by the Trader and the
  daily replay). Inside it, or on / past the stop or target, the order is not opened: the record is kept as `skipped` with the
  reason `fill-near-stop` (or `past-stop` / `past-target`), never filled, R 0, never counted as a trade, never copied to a demo
  account. No stop is moved; no stored trade was rewritten.
- **What it would have done before.** On council-data of 12 Nov: 65 of 332 recorded engine market fills (63 closed, 2 of them
  live, of 2-3 Nov; the rest shadow trades) were inside the floor: +10.2R before costs, -28.9R after. Since 9 Nov: 33 fills,
  +1.7R before costs, -18.6R after. Of the 7 trades above, 5 would have been skipped (-7.7R after costs, one of them a +3.65R
  winner) and 2 opened (their fill was still outside the floor).
- **To undo.** Ask for it; the check is one line in the Trader's market-entry step and two in the replay.

## The Mosha cycle's own backtest, 13 Nov 2026

### [x] 54. Put the Mosha cycle back to a paper shadow

- **Status (14 Nov 2026): answered, "Make it a paper shadow".** Owner rule `mcycle-shadow` in `council/trader.mjs` adds `mcycle` to
  `config.ownerShadow` on the first round after deploy. A second study, `research/edge/mcycle-oos` (pull request #1225), ran the
  live code on untouched 2007-19: −0.175R a trade after costs (n 244, t −1.50), break-even before costs. Proposal:
  `research/proposals/2026-11-13-mcycle-shadow.md`.
- **Context.** You kept the Mosha cycle as a main paper system on 12 Nov (item 48) with no study behind it. Its first study,
  `research/edge/mcycle-base/` (the live code run unchanged on gold 2020 → now, after costs, pre-registered), lost
  −0.574R a trade over 115 trades, t −3.99 on calendar months, in both halves (−0.52R and −0.64R) and every year; worst
  drawdown 66R; still −0.51R a trade before costs.
- **Recommendation.** Make it a paper shadow again: an owner rule adding `mcycle` to `config.ownerShadow` (its block reads
  that setting since pull request #780). An open trade stays live to its own exit with its stop.
- **If nothing is decided.** It keeps trading as a main paper system and its alerts and demo copies continue.


## Why the council did not take your Mosha trades, 17 Nov 2026

### [ ] 55. Mosha: the systems missed your trades because they wait for an H1 turn; your trigger is on M5

- **Status (17 Nov 2026): open.** Proposal: `research/proposals/2026-11-17-mosha-misses.md`. Nothing live changed.
- **Context.** You asked why the council does not catch the Mosha trades you take. Your trade log on the desk is empty (0 trades,
  0 written before the outcome), and Luxus's lessons carry no levels, so six trades were compared: the five examples you shared
  and one from Luxus's lessons. Four were never signalled: the council's Mosha systems wait for a break of major structure on
  H1, and in those weeks it came days later or not at all, while your turn was an M5 sweep, VR and CF (two of the four trade the
  retracement against the H4). Two were seen (same move, same side): one entry came before your sweep and was stopped by it, and
  a Mosha BO signal 20 minutes after yours was blocked by the weekly and slow-pullback filters with a stop 5.5 times wider.
  Mosha BO recorded nothing from 1 to 17 Nov; the Mosha cycle one trade, made from weekend data (item 56).
- **Options.** (a) Keep the systems as they are (paper shadows) and measure your own selection: log each trade on the Mosha
  desk before it closes (item 27); about 150 such trades can judge it. (b) Run one more pre-registered study, the cycle's H4 leg
  and targets with your M5 trigger and a second entry per H4 move (written in the proposal, not run); its trigger was already
  tested in `mosha-sweep` and `mosha-select` (no edge), so a pass is unlikely. (c) Both.
- **Recommendation.** (a). A rule that catches these six trades proves nothing: they were picked after the fact.
- **If nothing is decided.** The two systems stay paper shadows; your trades stay unmeasured.

### [ ] 56. Mosha: the systems built structure from weekend candles of the fallback feed

- **Status (17 Nov 2026): open.** Found while answering item 55; nothing changed.
- **Context.** Gold's prices came from the fallback feed (a gold token on a crypto exchange, which trades on weekends) from
  Sunday 15 Nov to Monday 16 Nov evening. The Mosha cycle read an H4 break on a Saturday candle and recorded a paper trade on it
  (a $43 stop, a target behind the entry); spot gold has no such break. Other systems were not checked for this here.
- **Recommendation.** Gold's two Mosha systems record nothing while gold is on the fallback feed (one condition at the top of
  each block in the Trader; trades already open are managed as now). A plumbing fix: no rule changes on spot candles.
- **If nothing is decided.** On the next fallback episode the Mosha systems may again record trades from weekend candles.

## Edge check and the replica in depth, 17 Nov 2026

Proposal: `research/proposals/2026-11-17-edge-check.md`. Study: `research/edge/replica-sides/` (pre-registered, FAIL 0 of 3).

### [ ] 57. Replica: no side rule (sells only is not an edge)

- **Status (17 Nov 2026): open.**
- **Context.** The trade review of 17 Nov found the replica's forward research trades split by side: buys −0.41R a trade
  (n 522), sells +0.26R (n 478), on 3-17 Nov only. Tested on 2020 to Oct 2026, ten markets, data that played no part in
  noticing it: sells minus buys +0.007R a trade out of sample (34 months, t 0.38); sells alone −0.196R after costs (n 44,458,
  t −12.63); trading with the market's 20-day move −0.194R. Before costs both sides are zero on every market. In those two
  weeks the dollar rose and the coins fell; the side that wins a month is the side of that month's move 61-84 % of the time.
- **Recommendation.** Agree: no side rule. Nothing to apply.
- **If nothing is decided.** The trade review keeps showing its "one side only" proposal for the replica under "Decisions
  waiting".

### [ ] 58. The Replica demo account: copy the replica rule's own trades only, not its raw gold research signals

- **Status (17 Nov 2026): open.**
- **Context.** Since 11 Nov (item 39) no new forex or crypto research trade of the replica is copied; gold research trades
  (every raw signal, not the v5 rule) still are: 46 of the account's 157 copies. That stream is zero before costs on 2020-26
  (gold −0.014R gross, −0.042R net a trade out of sample, n 7,028). The account fills 0.062R a trade worse than paper (t 3.06):
  ETH +0.19R, SOL +0.14R (wide CFD spreads on tight M5 stops), copies sent 5 minutes or more late +0.16R.
- **Recommendation.** Yes: one owner rule setting `config.mirrorReplica.markets` to an empty list. The replica's own records
  in `trades.json` are copied as before; positions already copied run to their exits with their stops.
- **If nothing is decided.** The account keeps recording raw gold signals and does not measure the replica rule.

### [ ] 59. One open rule question: the Gold daily engulf on silver

- **Status (17 Nov 2026): open.**
- **Status (17 Nov 2026, later): answered by the study, FAIL.** `research/edge/geg-silver` (pre-registered): out of sample
  2024 on +0.098R a position after costs and financing (n 63, month-sum t 0.52, bar 2), in sample 2020-23 −0.158R (n 85);
  replication 2006-19 +0.060R (n 252, month t 0.55). The harness reproduced the gold engulf figures exactly first. Not an edge
  on silver: no paper shadow is proposed. Nothing is left for the owner to decide here.
- **Context.** Item 44 stops new gate, exit, entry and size tests on the gold book's 2006-17 window. The one rule question
  it does not block and that no study has answered: does the Gold daily engulf work on silver? Low prior: the Gold trend rule
  failed on 13 other markets (trend-breadth-h1, 0 of 14), and the playbook long's cuts held on silver only without a month-sum t.
- **Recommendation.** Run it as one pre-registered study: 2020 to now, 2020-23 against 2024 on, net of the demo broker's
  silver costs, out-of-sample month-sum t ≥ 2. A pass makes it a paper shadow to watch, never live.
- **If nothing is decided.** No further rule research on the supported book's systems; the forward record decides.

## Yen-pair spreads for the gotobi question, 14 Nov 2026

### [x] 60. Record the demo broker's yen-pair spreads at 00:55 and 06:00 UTC (read only)

- **Status (19 Nov 2026): merged by the owner's "Merge all"** (numbered 60: 54 was taken on main). Branch `yen-spread-log`; write-up
  `research/proposals/2026-11-14-yen-spread-log.md`. Nothing runs until you merge it.
- **Context.** The gotobi fade (sell USD/JPY at 00:55 UTC on Japanese settlement days, buy back at 06:00 UTC; #878, #889)
  stays significant only while its round-trip cost (spread + 2 x slippage) is under about 1.95 pips, commission on top
  (#893, branch `gotobi-cost`). Nothing records a yen pair's bid and ask today, so that cost cannot be measured.
- **What it does.** The cTrader symbol dump also reads, through its read-only demo session, USD/JPY, GBP/JPY, AUD/JPY, CAD/JPY
  and CHF/JPY: the quoted spread and commission as for the majors, and after each weekday the broker's own bid / ask ticks
  around 00:55 and 06:00 UTC. It writes them to `ctrader/symbols.json` under a new key `watch`; what the mirror and the cost
  model read is unchanged, so the mirror can never trade a yen pair from it (tests). `council/yen-spread.mjs` prints the
  reads split gotobi / other days. No order, rule, alert or page.
- **How long.** About six gotobi days a month: about two months for ~12 gotobi reads at each minute.
- **Options.** (a) Merge it (recommended: the only way to measure the cost the fade depends on, at no risk). (b) Leave it;
  the gotobi fade stays unmeasured on cost.
- **To undo.** Delete the `watch` part of `council/ctrader-symbols.mjs`; the file's `watch` key is then simply not written.

## The gotobi fade on a demo account, 19 Nov 2026

### [x] 61. Trade the gotobi fade (study T2) on a cTrader demo account

- **Status (20 Nov 2026):** the first gotobi morning (20 Nov) was MISSED: GitHub's cron had not started the job by 00:31 UTC,
  and a run started by hand stopped on `candles: HTTP 403` (the website refused the GitHub runner). Both faults are fixed (#1286:
  the job reads its own OANDA candles; a candle failure is recorded, not a crash). The next gotobi day is 25 Nov. Until the
  token of "What needs you now" 6 exists, only GitHub's cron starts the job. The cost question is answered:
  `research/edge/gotobi-exec` read the demo broker's own USD/JPY quotes on 211 past gotobi days (Nov 2023 → Nov 2026): 0.81 pip
  a round trip with commission (the study assumed 2.0), and +0.163R a trade on executable quotes (month t 1.80).
- **Status (19 Nov 2026): approved by the owner** ("start on any of the demo accounts ctrader"), after being shown that the replica
  and the council's own trades have no edge to profit from, and that the gotobi fade is the best-evidenced candidate in the
  studies: PASS on 2016-2026 (771 trades, +0.148R a trade after costs, month t 2.74; 2010-15 also positive), REPLICATES on four
  yen crosses, FEED-ROBUST on HistData. Its open question was the cost at 00:55 and 06:00 UTC; the demo broker's measured
  spreads on ordinary weekdays (item 60) put USD/JPY at about 0.8 pip a round trip with the commission, against the ~1.95 pips
  where the result stops being significant. No gotobi day had been measured yet.
- **What runs.** `council/gotobi.mjs` through `.github/workflows/gotobi.yml`: on a gotobi day sell USD/JPY at 00:55:00 UTC, stop
  at entry + D (1.5 x the median 00:55 -> 06:00 move of the 20 Tokyo business days before), buy back at 06:00:00 UTC. Risk 0.25 %
  of the account a trade (`config.gotobi.risk`). On the LIT book's demo account (idle since 17 Nov; `config.gotobi.account` or
  the repository variable `CTRADER_GOTOBI_ACCOUNT` picks another), label "gotobi" so the mirror never touches it. Demo only, a
  stop on every trade (checked at the broker, closed at once if it cannot be set). A run that starts after 00:56 does not enter.
- **Judged how.** A forward record in council-data `gotobi/trades.json`, against the study's figures; nothing is called an edge
  until the forward record says so (about 70 trades a year; a first look at 30).
- **To stop.** A user rule or edit setting `config.gotobi = { on: false }`, or disable the workflow.

### [ ] 62. Run the gold volatility breakout (T1) as a forward paper / demo stream?

- **Status (20 Nov 2026): open.** Proposed in `research/proposals/2026-11-14-gold-vol-breakout.md` (its three choices). Every
  cost question it raised is now measured on the demo broker: spreads at every UTC hour about $0.07-0.10
  (`gold-vol-breakout-hourcost`) and the stop order's own slippage $0.07 median (`gold-vol-breakout-exec`). Filled at the broker's
  ticks over the last three years, T1 made +0.184R a trade after commission (n 572, month t 3.54).
- **Why it is still your decision.** Those three years are in sample for the rule (found on 2007-26), the ten best trades carry
  55 % of the result, and 2024 was close to flat (+0.07R). Only a forward record says whether it still pays. Nothing is built:
  a stream would need a Trader block (or a job like the gotobi one) on a demo account, a stop on every trade, paper only.
- **If nothing is decided.** Nothing runs; the studies stay as evidence.
- **20 Nov 2026, a forward record started (research only, no trade).** `research/edge/gold-vol-breakout-forward` writes down,
  weekdays, the trades the frozen rule takes from 13 Nov 2026 on (candles no study had read), after the measured cost, against a
  range fixed in advance (pre-registered). At 120 trades (about six months) it reads "fails" or "holds so far"; at 240 trades
  "confirmed", "fails" or "not shown either way". It needs no decision and does not replace this one: a demo stream would also
  measure the fills.

## The USD/JPY breakout, 20 Nov 2026

### [ ] 63. Run the breakout rule (T1) on USD/JPY as a demo stream?

- **Status (20 Nov 2026): open.** Gold's breakout rule T1 (UTC open ± half the previous day's range, stop at the open, out at
  21:00 UTC) was tested on forex the same day, each test pre-registered:
  - six majors pooled: FAIL (`fx-vol-breakout`, −0.022R a trade, n 12,664);
  - **USD/JPY alone: +0.063R a trade on 2016-26 (n 2,079, month t 2.50) and +0.079R on 2005-15** (`usdjpy-vol-breakout-early`,
    n 2,089, month t 2.95: years the first test never read);
  - the five yen crosses pooled: FAIL (`yen-crosses-vol-breakout`, +0.021R, t 1.64): it is USD/JPY's, not the yen's;
  - **at the demo broker's own ticks, Nov 2023 - Nov 2026: +0.148R a trade after commission (n 564, month t 3.11)**
    (`usdjpy-vol-breakout-exec`); real fills cost about 0.01R a trade.
- **20 Nov 2026, later: the buy-side question tested.** `usdjpy-vb-side-control-v2` (pre-registered; a first design, v1, had
  look-ahead and is recorded as INVALID): the rule's buys made +0.148R a trade against +0.026R for going long at a random time on
  every day (40 of 40 seeds, both 2005-15 and 2016 on); its sells +0.001R against −0.056R for a random short. So the breakout
  entry adds about 0.06-0.12R a trade beyond USD/JPY's drift; the drift explains only part of the buy / sell gap.
- **20 Nov 2026, later still: three robustness checks, all passed (pre-registered).** A second price feed (`usdjpy-vb-feed`,
  HistData 2018-26: +0.086R a trade, month t 2.91; the same side as OANDA on every shared day); every trigger size from 0.3 to 0.7
  (`usdjpy-vb-k`, positive in both 2005-15 and 2016 on); every exit from 12:00 to 21:00 UTC and a New York day (`usdjpy-vb-exit`,
  positive in both windows; 12:00 thin after 2016). Its record also shows what a demo stream would live through
  (`research/proposals/2026-11-20-usdjpy-risk.md`): 2023 lost 15.4R and the record stayed under a previous high for 574 days, so
  a few months of forward record cannot settle it either way.
- **Why it is still your decision.** The ten best trades carry 75 % of the last three years, and almost all of the gain is on the
  buy side (2005-26: buys +0.148R a trade, sells +0.001R), so part of it may be USD/JPY's long rise and carry rather than the
  breakout. One market of eleven passing is the kind of result that needs new data.
- **Options.** (a) Wait for the forward record (`usdjpy-vol-breakout-forward`, running since 20 Nov: "holds so far" or "fails" at
  120 trades, about seven months). (b) Also run it as a demo stream now (a job like the gotobi one, 0.25 % a trade, a stop on
  every trade, demo only) to measure real fills going forward. (c) Drop it.
- **Recommended: (a)**, and decide (b) together with item 62 (the gold breakout), since both are the same rule.
- **If nothing is decided.** Nothing trades; the forward record keeps counting.

### [x] 64. A live account for the passing rules (decided 27 Nov 2026)

- **Status (27 Nov 2026): decided by the owner, built, switched OFF until the account is ready.** Owner: "Ima set up the live
  account now, risk 0.5 per trade -15% daily stop"; rules: "All" (the Nasdaq leads l1 and l5, the USD/JPY morning breakout, the
  gold and USD/JPY breakouts of the day, the gold 8-swing break; not gotobi); a -15 % daily stop kept as asked after being told
  that at 0.5 % a trade it needs about 30 losing trades in one day to act. This replaces item 46 for these rules only: the
  one exception to absolute rule 2. Every other book stays demo.
- **Status (27 Nov 2026, later): the account is named.** The owner chose the Fusion Markets USD live account (login ending
  7653; the token also sees a GBP live account, ending 7681, which is never picked). Owner rule `live-on-7653` sets
  `config.live = { on: true, account: '*7653', risk: 0.005, dayStop: 0.15 }`. It trades only once `CTRADER_LIVE=on` is set and
  the account holds money (a balance of 0 places nothing).
- **Status (27 Nov 2026, later): gold at 3 %.** Owner: "on gold change risk to 3 %", for the live account. Rule `live-gold-3`:
  the gold breakout and the gold 8-swing break risk 3 % of the balance a trade (capped at 3 %); the other live rules stay 0.5 %.
  Two gold stop-outs in one day cost about 6 %; the 15 % daily stop then needs about five.
- **Status (27 Nov 2026, later): gold at 5 %.** Owner: "gold change to 5%". Rule `live-gold-5`, cap 5 %. Three gold stop-outs in
  one day reach the 15 % daily stop.
- **What it is**: `council/live.mjs` + `council/nq-demo.mjs --live` + `council/vb-demo.mjs --live` (council.yml, each round and
  quick pass). Its own records `live/nq.json`, `live/vb.json`, `live/day.json`, labels `lv-...`.
- **To switch it on (all three needed)**: (1) authorise the live account for the cTrader app (the same app the demo uses);
  (2) the repository secret or variable `CTRADER_LIVE` = `on` (and `CTRADER_LIVE_ACCESS_TOKEN` if the live account is on another
  token); (3) give the last digits of the live login, so config.json gets `live = { on: true, account: "*<digits>", risk: 0.005,
  dayStop: 0.15 }`. To stop: any one of them off.
- **Said plainly**: none of these rules has a forward record long enough to judge; their pass is on years the searches had
  read. Real money can be lost quickly; the daily stop acts only on the balance (open positions keep their own stops).

### [x] 65. A member's own live account: Carlos (decided 30 Nov 2026)

- **Status (30 Nov 2026): decided by the owner, built, waits for Carlos's own approval.** Owner: "Live money", "0557", "Same as
  me", "Same risk as me", "Is Carlos", then gave the live login (ending 0557). The second exception to absolute rule 2: the Obsidian desk (the same rules as the owner's
  live account) also trades Carlos's own live cTrader account whose login ends 0557, with the owner's settings (the risk per
  market, gold at the smallest size within its cap, the 20 % daily stop, Pause and the rule switches of the Live account page). Its
  permanent stop is half of the first balance seen on that account (the owner's absolute $250 line and start are the owner's account's).
- **What it is**: owner rule `live-member-carlos` (`config.liveMembers.carlos = { on: true, account: '*0557' }`);
  `council/live-obsidian.mjs data carlos` (council.yml, beside the owner's) with its own files under `live/carlos/`;
  `council/live.mjs` `memberConnectFor` trades only with Carlos's OWN approval, sealed in council-data `ctrader/tokens-carlos.json`
  (never served by /cdata), and only an account with isLive true whose login ends 0557.
- **How Carlos approves**: Profile, "Live trading on your account", Connect: he signs in on cTrader's own page and grants the app
  the "trading" scope. Nothing is traded on his account before that. He can remove the access on cTrader at any time; any one of
  `CTRADER_LIVE`, `live.on` or `liveMembers.carlos.on` off stops it too.
- **Said plainly** (said to the owner before it was built): trading another person's real money can count as managing money for
  others, which is regulated in most countries; Carlos carries the losses; the rules are candidates, not proven edges; his orders
  go out only while the council loop runs (open trades keep their broker stops).


- **Item 65, widened (30 Nov 2026).** Owner: "Make the connection to ctrader be available to any user I allow". The Users page has a "Live trading" field per member (the last digits of their one live login). A member with digits there sees "Connect my live account for trading" on their Profile; once they approve, the loop trades the Obsidian desk on that account with the owner's live settings (council/live-obsidian.mjs `members`). Empty digits take it away. Carlos keeps 0557 by default.

### [x] 66. The council is Obsidian (decided 4 Dec 2026)

- **Status (4 Dec 2026): decided by the owner, built (PR 1465), live once merged and deployed.** Owner: "the council will now be the
  obsidian", "i want to have access to decide if they got access to obsidian"; chose "Obsidian replaces the council's trading",
  "0.5% a trade" on the council's demo account, and a new "Obsidian" switch per member, "Off for everyone".
- **Trading**: owner rule `council-is-obsidian` (`config.councilObsidian = { on, from, risk: 0.005 }`). The council's own systems
  (gold trend, gold daily engulf, the replica, every shadow) record no new trade; a trade already open or pending runs to its own exit
  with its stop. The council's demo account (`CTRADER_ACCOUNT_ID`, the council book's account) trades the Obsidian desk instead,
  `council/live-obsidian.mjs data council`: the same records, rule switches, stops and targets as the live bot, 0.5 % a trade, demo
  only (the connection refuses a live account), no daily stop and no alerts, its own permanent stop at half its first balance.
  The live account is unchanged (it already trades Obsidian).
- **Access**: Users page, "Obsidian: the council's trading desk" per member, off unless you turn it on. With it a member sees the
  Desk's Obsidian view, the Obsidian tab on Equinox and Obsidian's forward record as Home's headline. The desk's file is on the
  public council-data branch like every council file: the switch hides the pages, it does not make the data secret.
- **Undo**: a user rule setting `c.councilObsidian = { on: false }` (the council's systems then record trades again; the demo pass
  sends nothing new).

### [ ] 67. Obsidian, trades only (5 Dec 2026)

- **Status (5 Dec 2026): the website part is built (PR 1466), live once merged and deployed; the MetaTrader 5 feed waits for you.**
  Owner: "Regarding obsidian I don't want which strategy is being used or marks on the charts of the strategy, the can see only
  trades ( only the ones i choose can see it )".
- **Built**: `/cdata` gives the Obsidian files to you whole; a member with your "Obsidian" switch on (Users page) gets
  `obsidian/desk.json` cut to its trades (market, side, times, entry, stop, target, result; no rule name, timeframe, log, chart
  marks or notes, and an id with no rule in it: `api/_obscut.js`); everyone else, and every other Obsidian file (the day logs, the
  forward record), answers "not found". The Desk's Obsidian view, the Equinox tab and the live chart draw such a file as trades
  only: no rule filter, no Log button, no marks. The rule description left the public desk script. You still see every rule.
- **Not covered by the website (your decisions)**:
  - **The repository is public (item 32).** The council-data branch, with the full desk file, and the rules' own code can be read on
    GitHub by anyone. Only a private repository closes that, and it costs the free Actions minutes the loop runs on.
  - **The MetaTrader 5 feed** (`/api/eqx-bridge?feed=obsidian`, Profile "Obsidian on MetaTrader 5") sends each trade's rule code in
    its `desk` column and in its `id`, and its gate is "any member you have not refused for live trading", not the Obsidian switch.
    `mt5/ObsidianBridge.mq5` uses both (its rule filter, and the id to find the copy it must close), so changing them changes order
    handling for members' open copies. Options: (a) gate the feed by the Obsidian switch too; (b) send no rule codes (a hashed id,
    `desk` = obsidian), with the program updated and open copies left to their stops; (c) leave it as it is.
    **5 Dec 2026, owner: "MetaTrader 5 standby for now"**: on hold; the feed, its gate and `mt5/ObsidianBridge.mq5` stay as they are.

### [ ] 68. Free news sources for the Macro desk (5 Dec 2026)

- **Status (5 Dec 2026): built (PR 1469), live once merged and deployed; the two keys wait for you.**
  Owner: "Can u add financial times for the macro", then "find free news api for u"; asked which to add (GDELT, free RSS feeds,
  Finnhub with a free key, Marketaux with a free key), the owner answered "all".
- **Decided**: rule 5 allows keyless public data; Finnhub and Marketaux need a free account and a key, which is free but not keyless,
  so they are added on this decision. Both stay on their free plans (Marketaux: 100 calls a day, the strategist makes about 20;
  Finnhub: about 60 a minute, the strategist makes 2 a run). No paid plan without a new decision.
- **Built**: the strategist (`council/macro.mjs`) reads the FT's free headline feeds, CNBC economy, MarketWatch, BBC business,
  Guardian economics and FXStreet (RSS), GDELT's DOC API (keyless) and, with their keys, Finnhub and Marketaux, into
  `forecast.json` `press`: headlines only, the last 3 days, at most four an outlet. Shown on the Macro desk ("News wire") and in the
  daily world report. No rule, score or call reads a headline. Your FT subscription is not used: a personal subscription is for its
  reader, and the repository is public.
- **What you do**: create the two free accounts and add the keys as repository secrets (Settings → Secrets and variables → Actions):
  `FINNHUB_KEY`, `MARKETAUX_KEY`. The loop passes them to the strategist; without them those two are skipped.

### [x] 69. Who may connect a live account for the bots (6 Dec 2026)

- **Status (6 Dec 2026): decided and built.** Owner: "On journal they can connect they ctrader from there, and hide the one in
  the profile to connect the bot, I'll decide which account will have access to it".
- **Decided**: this narrows item 64's 2 Dec widening ("Any member, no approval"). A member may connect a live account for the bots
  only where you allow them on the Users page, under "Live trading (real money)": *Allowed: they choose the account on cTrader*
  (`perms.liveTrade: 'yes'`), *Allowed: only the account ending in …* (the digits), or *Not allowed* (the default). Carlos keeps his
  built-in digits (item 65) until you set him to Not allowed. Everyone else sees no Live trading card on their Profile, the site
  refuses their trading approval, and a connection a member made on their own before stops being used until you allow them (their
  open trades keep their broker stops).
- **The view-only link** (journal, Home's account chips) is not affected: every member connects it from the Journal itself now.

### [x] 70. Obsidian may evolve by itself, up to the demo account (22 Dec 2026)

- **Status (22 Dec 2026): decided and built.** Owner, on "Should proven versions move from paper to the demo account without asking
  you?": "yes auto up to demo, start building the log and put the plan to work".
- **What it may do by itself**: log every trade with the market state, suggest one change at a time ("leave these trades out"), test it on
  new trades only, move the council's demo account to a version that passes, and take it back when it stops helping.
- **What it may not do**: touch a stop, target, size or entry; change its own test; trade real money or a member's account; ICT; V3.
- **Real money stays your decision.** The test is in `research/edge/obsidian-evolve/PREREGISTRATION.md`.
- **To stop it**: Pause on the Evolution tab of Obsidian (or config.json `evolve.on` = false). Nothing is suggested, tested or left out any more; the log goes on.

### [x] 71. A demo account may run V3, Original and the breakouts together (22 Dec 2026)

- **Status (22 Dec 2026): decided and built.** Owner: "Live i need to be able to save settings of the risk, and have more than 1 strategy
  working", then "Add the breakouts" and "and V3 and Original together".
- **What it does**: on the Live page each linked demo account has a switch and a risk (0.05 % to 0.5 % a trade) for each of the three.
- **What to know**: V3 and Original take many of the same trades, so together those are up to double the size. A demo account that keeps one
  net position a market cannot be shared; it needs a hedged one.
- **What it does not do**: nothing changes for real money, which stays Obsidian only.

### [ ] 72. Studio: bigger classes, better noise removal, recordings online (23 Dec 2026)

- **Status (23 Dec 2026): the free version is live since 23 Dec (owner: "Deploy").** Up to six guests, free noise removal (RNNoise), recordings on your device.
- **What costs money**: more than six guests and hard networks need a video relay; Krisp needs a licence or a video service that includes it; recordings that
  members can open from anywhere need online storage.
- **Recommended**: try the free version with two or three members first. If it is used, add Cloudflare's own video relay before any other service: the site
  already runs there. Its price page (read 23 Dec 2026) says the first 1,000 GB a month are free, then $0.05 a GB: about 275 guest-hours at the best picture.

### [ ] 73. Trading from Charts Pro: real money too? (24 Dec 2026)

- **Status (24 Dec 2026): built for demo accounts; real money waits for you.** Owner: "i want to be able to trade my accounts from charts pro, all connected by inside copy
  trader managing the risk".
- **What it does**: one trade on the chart is copied to every demo account you switch on, each sized by its own risk, with a daily loss limit for each account.
- **Master and slaves (24 Dec 2026)**: you choose one master; your own trades on it, also from the cTrader app, are copied to the slaves. Demo accounts only.
- **What is open**: rule 2 lets only the named bot jobs trade a live account. Placing trades by hand on one needs your explicit yes, and which account.
- **Recommended**: use it on demo for a week or two first; how the real broker answers these orders has not been seen yet.

### [ ] 74. Obsidian on futures prop firm accounts (24 Dec 2026)

- **Status (24 Dec 2026): built, waiting for your first run in NinjaTrader.** Owner: "Lets build the connections", after the report on prop firms that
  allow bots.
- **What it is**: `ninjatrader/AureumFuturesBridge.cs`, a program for your own NinjaTrader 8. It places Obsidian's gold and Nasdaq trades on the simulated
  accounts you name (evaluations and sim-funded). It starts in dry run.
- **What it does not do**: trade a live account. If a firm moves you to one, that is a new decision.
- **Yours to do**: ask each firm in writing whether the bot is allowed, and try it on one account before buying a bundle.
- **More connections (24 Dec 2026)**: owner: "Keep getting more connections". Added `topstep/AureumTopstepBridge.mjs` for Topstep's Trading Combine and
  Express Funded accounts (your own computer only, Topstep bans servers), and prop firm limits in `mt5/ObsidianBridge.mq5` for CFD firms on MetaTrader 5.
- **And two more (24 Dec 2026)**: owner: "Keep adding more connections". Added `ctrader/ObsidianBridge.cs` (a cBot for cTrader accounts, FTMO among
  them) and `tradelocker/AureumTradeLockerBridge.mjs` (DNA Funded among them). Both refuse live accounts. FTMO Futures runs on NinjaTrader, so the
  first bridge covers it.
- **Loss limits tested (24 Dec 2026)**: owner: "Test the loss limits". FAIL (`research/edge/obsidian-prop-limits`): on 2020-2024 a $50,000 futures
  account passed 21 % of the time, no better than luck, and 4 % got through both stages. **Recommendation: do not buy a bundle for this bot.**

### [x] 75. Obsidian X replaces the council (25 Dec 2026)

- **Status (25 Dec 2026): decided by you, built.** Owner: "nice, council will be replaced by Obsidian X", then "Page and demo account".
- **What changes**: the Council page leaves the menu and X takes its place, also on Home. The council's demo account opens X's trades instead of the
  Original's, demo only, every trade with a stop. Trades already open run to their own exit.
- **What stays off that account**: X's four timed rules, because they have no stop price. They start on paper on 1 January. If you want them on the
  demo account, each first needs a stop that is tested.
- **Kept for you**: This week with your decisions, and the old council's trades and systems as a record.

### [x] 76. The macro account has your access, on its own cTrader (25 Dec 2026)

- **Status (25 Dec 2026): decided by you, built.** Owner: "give macro the same access as me (owner) everthing available for me should be available for him",
  then "the demo account should be his not my account , he needs to login ctrader".
- **What it means**: macro can add, change and remove users, send notices and open every part of the site. For trading, macro signs in to its own
  cTrader on the Live page and trades its own demo accounts from X Charts, with its own master and slaves.
- **What stays yours**: your cTrader accounts, demo and real; the bots' switches and settings; your password.
- **Not built**: the bots (V3, Original, breakouts) on macro's accounts.
- **To take it back**: say so, or remove the account on the Users page.

### [x] 77. The open-source Pine libraries ship with the site (25 Dec 2026)

- **Status (25 Dec 2026): decided by you, built.** Owner: "Add the libraries".
- **What it is**: 631 libraries their authors published on TradingView under the Mozilla Public License 2.0, unchanged, in `pine-lib/`, each with its
  licence header and author line. A script that imports one gets it by itself; nobody has to paste a source any more.
- **What stays out**: libraries under a non-commercial licence, and libraries nobody put in the open collection. For those the message still says
  whose page to copy the source from.
- **Good to know**: the collection holds one version of each library, usually the newest. A script written for an older version can ask for something
  that is no longer in it; the message then names it.

### [ ] 78. Check the privacy page and the terms (31 Dec 2026)

- **Status (31 Dec 2026): built, your check is open.** Owner: "We need this", with two lists of security and legal gaps.
- **What it is**: `/privacy` and `/terms` in plain words, and "Delete my account" on every member's Profile.
- **Needs you**: read both pages. They are a draft, not legal advice. The name shown is Aureum Desk (your choice, 31 Dec 2026). If that is not a registered company, UK law may also want the legal name of the person behind it.
- **Needs you**: say whether `help@aureumdesk.co.uk` receives mail. Both pages give it as the contact; the site only sends from it today, as far as the code shows.
- **Changed with it**: a file deleted on the site now leaves the daily safety copy after 30 days. Before, it stayed there for good.
