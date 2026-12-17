# Security master plan

Started 9 Dec 2026 (owner: "Now let's work on security", then the enterprise-grade mission). This file is the single record of every
task, finding, fix, test result and open item. Rules for it: nothing is marked **fixed** until a test or a check proves it; nothing is
invented; a claim without evidence is written as "not verified". No claim of certification or compliance is made anywhere.

## Scope and rules (from the owner)
- Preserve features, design and speed. Free and open-source tools only; no spending without the owner's approval.
- Never touch production destructively; never attack third parties; synthetic data only; no secret in any file or chat.
- Pushes deploy production (every push to this branch auto-deploys): the owner says "push it" first.
- The repo rules in CLAUDE.md still bind: every trade has a stop, paper / demo only (live exceptions as written), no model names in repo files.

## Baseline (what existed before this work; verified 9 Dec 2026)
| Area | State | Evidence |
|---|---|---|
| Headers | nosniff, SAMEORIGIN, HSTS (2 y, preload), referrer, permissions, noindex | vercel.json, served by the Worker (`tests/cloudflare-worker.test.mjs`) |
| Secrets in the repo | none found by pattern scan of tracked files | `git grep` for key shapes, 9 Dec |
| Sign-in | server-side session cookie; passkeys; guard against password guessing (`api/_guard.js`) | CLAUDE.md platform notes; **under audit** |
| Writes | same-origin check on state-changing handlers I read (trade journal, chat) | code read; **full sweep under audit** |
| Owner features | owner-only chat and Facts (server and page both check `u === 'owner'`) | `tests/desk-chat.test.mjs`, `tests/desk-facts.test.mjs` |
| Tests | 6696 offline tests pass (Mosha replay parts excluded from that count) | run 9 Dec |

## Findings log
Severity: critical / high / medium / low. Status: open, fixed (with the test that proves it), accepted (with the reason), blocked (needs the owner).

| ID | Finding | Severity | Status | Evidence / test |
|---|---|---|---|---|
| S-01 | `GET /api/ctrader-link?trade-status=<name>` answered anyone, signed in or not, for any member's name (who may trade live, when approved) | medium | **fixed** (commit f41deb2fce, not yet pushed) | `tests/ctrader-security.test.mjs` |
| S-02 | No limit on open live P&L streams per member (each holds up to six broker connections for 270 s) | medium | **fixed**: three at a time a member, per server instance (not yet pushed) | `tests/ctrader-security.test.mjs` |
| S-03 | No Content-Security-Policy header | low | **partly fixed**: `frame-ancestors 'self'; base-uri 'self'; object-src 'none'` added; a script policy is blocked by the many inline scripts | `tests/cloudflare-worker.test.mjs` |
| S-04 | `/md/bars` and `/md/stream` are open to anyone (by design: guests use the charts) and each stream holds an OANDA connection for 4.5 min; one script could use up the token's stream allowance | medium | **blocked** on the owner: a Cloudflare rate-limiting rule on `/md/stream`, Bot Fight Mode (free) | n/a |

| A-01 | Owner and four built-in members' passwords are stored as unsalted, single-round SHA-256 hashes **in the public repository** (`api/_accounts.js` OWNER_HASH and BUILT_IN; stored members use the same fast hash). Anyone can crack them offline; a weak password is a full takeover. Git history keeps the old hashes forever, so the old passwords are burnt even after a fix | **high** | **open, needs the owner** (verified in the code 9 Dec). Fix plan: salted PBKDF2 (WebCrypto, >= 600k rounds) for stored members with rehash on sign-in; owner and built-in hashes moved out of the repo into a Worker secret; **the owner and the four built-in members change their passwords** | n/a |
| A-02 | No second factor for the owner (a passkey is an alternative, not required); some endpoints accept the bare owner password in the body (`users.js`, `sounds.js`, `bridge.js`) | **high** | open. Plan: require a passkey for owner sign-in and Users saves; drop the body-password fallbacks (check who still uses them first) | n/a |
| A-03 | Sign-in brute-force limiter is per Worker instance (memory), per IP only, reset on every deploy; password-only sign-in tries every built-in | medium | open. Needs a shared counter (Durable Object or Cloudflare rate-limiting rule) keyed by IP and account | n/a |
| A-04 | Logout only clears the cookie; a stolen 30-day session stays valid until the password changes; the cTrader link's session token is a 30-day bearer in page JS | medium | open. Plan: per-user `revokedBefore` checked on every request, "sign out everywhere", shorter lifetime | n/a |
| A-05 | Session key falls back to `CTRADER_LINK_KEY` or `CRON_SECRET` when `SESSION_SECRET` is unset; the owner's cookie fingerprint is derived from the public OWNER_HASH, so a leak of that key alone forges an owner cookie | medium | open, **needs the owner to confirm `SESSION_SECRET` is set** in the Worker (code change to require it would lock everyone out if it is not) | n/a |
| A-06 | `ctrader-link` and `mcp` POST handlers do not check same-origin (the cTrader link uses a body bearer, so it is not CSRF-exploitable; low) | low | open | n/a |
| A-07 | Password rules: the owner may set a 4-character password for a member; the "already used by another account" message at sign-up is an oracle for guessing any account's password | low | open | n/a |
| U-01 | On phones the owner-only chat button sat over ChronosTrade's bottom toolbar (found because CI's ChronosTrade audit signs in as the owner) | low | **fix written** (button hidden on pages with their own bottom bar); CI result pending | `scripts/audit/chronostrade.cjs` in CI |

(Findings A-01 to A-07 are from the authentication audit; each was checked against the code. The API, infrastructure and client-side audits are still running and will be added.)

## Agents (restricted: read-only audits; they never edit, commit or touch the network)
| Role | Scope | Deliverable |
|---|---|---|
| Authentication and identity | sign-in, sessions, passkeys, recovery, brute force, owner MFA, perms | findings with file:line and a fix |
| API and data protection | authorisation on every handler, IDOR, SSRF, traversal, leaks, CORS, races | same |
| Infrastructure and supply chain | workflows, Worker config, dependencies, secrets in history, existing scanners | same |
| Client side and AI | XSS sinks, member scripts, postMessage, redirects, service worker, prompt injection | same |
| Independent verification | re-tests every fix by a second pair of eyes before it is marked fixed | pass / fail per fix |

## Plan (in order)
1. Collect the four audits; add their verified findings above. 2. Fix critical and high first, each with a regression test.
3. Free pipeline in CI: secret scan (gitleaks), static analysis (Semgrep), dependency audit and updates (Dependabot, `npm audit`), SBOM, workflow
   hardening (least-privilege tokens, pinned actions). 4. Owner-only security panel on real telemetry only (no invented numbers).
5. Threat model, ASVS matrix, incident response, backup and recovery plan. 6. Independent re-verification of every fix; list what remains.

## Remaining risks and limits (kept honest)
- Per-instance memory limits (rate limits, stream caps) are per Worker instance, not global; a global limit needs Cloudflare's rate-limiting rules.
- A script-src Content-Security-Policy needs the inline scripts moved out of the pages: a large, separate change.
- Anything that needs the owner's accounts (Cloudflare, GitHub settings, secrets) is listed as **blocked**, never assumed done.
E
git -C /workspace/macro-dashboard status --short | head -3

## Findings added 9 Dec 2026 (second round of audits)
- **C-01 (medium, FIXED locally)**: a member script's colour could carry a quote into the chart legend's markup (stored XSS). Colours are now checked (`okCol`) in `assets/ms-script.js` and escaped in `assets/charts-pro.js`. Test: `tests/security-9dec.test.mjs`.
- **D-01 (medium, FIXED locally)**: `/cdata` gave every signed-in member the owner's `owner/` settings files. Now owner only (`api/data.js`). `ctrader/` account files still readable by members: the Desk's Mosha systems and account chips read them, so it needs a decision.
- **D-02 (high, OPEN)**: ICT auto-merge code screen is a text denylist; the tracker job holds broker secrets. Needs owner decision (rule 3 exception).
- **D-03 (medium, OPEN)**: no brute-force limit on Cloudflare (per-isolate counters). Owner: Cloudflare rate-limit rule.
- **D-04..D-09 (low/medium, OPEN)**: sign-up password-clash oracle; permanent MCP key in URL; unthrottled `/md/stream`; sign-up as email relay; cTrader OAuth without `state`; blob read-modify-write races.
- **I-01..I-07 (OPEN)**: actions pinned by tag not SHA; no Dependabot / CodeQL / gitleaks; `workers_dev: true`; CORS `*` on public endpoints; confirm Worker applies header block and add `script-src`; two workflows put inputs inline; deploy has no environment gate. Not verified: repo secret scope, branch protection, npm audit.

- **I-08 (high, documented exception)**: `npm audit` on the root runtime tree: zod < 4.6.6 (GHSA-mrhx-c7xc-m3w5) via `@vercel/blob`; fix is a breaking downgrade of the Blob client. Reachable only through that client. The critical cross-spawn finding was cleared by a lockfile update (`npm audit fix`, no version bump of our own packages). The security workflow blocks on critical and lists high.

## Test round, 9 Dec 2026 (offline, local; nothing run against production)
Method: scripts run the real handlers with a stubbed network; no real data, no third-party host touched.
- **Anonymous probe of all 33 API handlers (GET and POST).** None returned account or trading data. Public by design: `me`, `status` (bot ages only), `battle`, `bridge` (last-read time), `signup` (open flag). Every owner or member endpoint answered 401 or 403. Limit: many answered 503 before the sign-in check because the probe had no store, so this does not prove their order of checks.
- **Identity in requests.** No handler reads a user name or id from the query or body; all take it from the session (IDOR by parameter not found).
- **Session forgery.** Altered, truncated, unsigned, payload-swapped-to-owner, alg-none style, oversized, SQL-text and other-secret cookies all resolve to no account. Cookie flags: HttpOnly, Secure, SameSite=Lax, 30 days.
- **Input fuzz of `profile`.** Prototype-pollution keys, wrong types, SVG and oversized photos, 1 MB name, markup: no crash, no pollution, bad photos refused, cross-origin POST refused (403). **Found and fixed (E-01, low):** names accepted control and right-to-left override characters (spoofing). Test added. `sounds` and `notify` were not exercised by this harness; not counted as tested.
- **Secret scan of git history** (37,558 commits, key and token shapes for common providers and private-key headers): none found. Not a full gitleaks run.
- **Worker headers.** `cloudflare/src/worker.mjs` applies the `vercel.json` header block to responses (answers I-05); CSP still has no `script-src` (inline scripts).
- **Workflows.** Inputs of `backtest.yml` and `ict-replay.yml` now go through `env` (I-06 fixed). Action pinning to commit SHAs (I-01) could not be done: GitHub access here is limited to this repository, so hashes cannot be looked up; Dependabot keeps tags current.
- **Not tested** (needs staging or your dashboards): rate limits and WAF on Cloudflare, real login lockout across isolates, the cTrader OAuth flow, backups and restore, DNSSEC, live headers.

## Security regression tests (9 Dec 2026)
`tests/security-authz.test.mjs` (7 tests) and `tests/security-9dec.test.mjs` (4 tests) run in the normal offline suite on every push. They check: every API file is classed on purpose (a new endpoint fails the test until it is added), anonymous callers are refused by the owner and member endpoints, a signed-in member is refused by the owner-only ones, forged / altered / foreign session cookies give no account, cookie flags, identity never comes from the request, cross-origin POSTs are refused, member script colours carry no markup, `/cdata` owner files are owner-only, display names carry no control characters. Checked that they can fail: removing the owner check in `api/desk-facts.js` made the member test fail. Limits: offline, fake member, no store, no Cloudflare layer.

## Outside scan, 9 Dec 2026 ("RedSentinel" PDF, 47/100, 1 critical / 3 important / 7 info) — each claim checked
The report is an automated third-party scan that ends with an offer of paid services; treated as data. I checked each claim with read-only requests to the site's own pages. DNS could not be looked up from here (resolver host blocked), so the email and DNS items are not confirmed by me.
| Finding | Verdict | Evidence / action |
|---|---|---|
| "No HTTPS" (critical) | **False positive** | `http://www.` and `http://` answer 301 to `https://aureumdesk.co.uk/`; HTTPS answers HTTP/2 200 with HSTS (max-age 2 years, includeSubDomains, preload). The scanner tested plain http and did not follow the redirect. |
| COOP missing (info) | True; **fixed locally** | Added `Cross-Origin-Opener-Policy: same-origin-allow-popups` (vercel.json, tested). Only same-origin pop-out (`/pro`) is used. Not live until pushed and deployed. |
| "Technology stack revealed: PHP, Apache" (info) | **Not found** | Live responses carry only `server: cloudflare`; no `X-Powered-By`. The text is generic. |
| "Admin panel detected" (important) | **Unclear, probably heuristic** | `/admin`, `/users`, `/login`, `/administrator` are 404; `/wp-admin`, `/phpmyadmin` are 403 (Cloudflare); `/api/users` is 401. `/live` and `/live.html` serve the owner page shell (200) but its data is owner-only (tested). The report names no path; ask the owner which URL was flagged. |
| No security.txt (info) | True, **needs the owner's contact** | `/.well-known/security.txt` is 404. Needs a contact the owner chooses (not invented). |
| SPF, DMARC, DKIM, CAA, MTA-STS (important / info) | **Not verified** | DNS records are the owner's to set in Cloudflare. The site sends sign-up and reset email from its own domain (`MAIL_FROM`), so SPF, DKIM and DMARC matter for spoofing and delivery. Not done. |
| CDN/WAF detected | Agrees | Cloudflare. |
The score (47/100) is the vendor's own number; not used as a security measure here.

## Fixes, 9 Dec 2026 (round 3)
- **E-02 (low, FIXED locally)**: the settings validators accepted inherited object keys (`constructor`, `toString`) as rule names (`api/_member-settings.js`, `api/_live-settings.js`). Now `Object.hasOwn`. Test: `tests/security-9dec.test.mjs`.
- **D-09 cTrader OAuth `state` (low): NOT changed.** The callback relies on the signed 15-minute `ctlink` cookie. Adding and enforcing a `state` value is only safe if cTrader's authorization page echoes `state` back; that cannot be confirmed offline, and enforcing it blind would break every cTrader link including the live connection. Needs a check on a demo account first.
- **D-05 `ctrader/` files: FIXED (9 Dec 2026, owner: "only admin").** `/cdata` answers 404 for `ctrader/` to every account but the owner (`api/data.js`; test in `tests/security-9dec.test.mjs`). A member loses the demo-account chips on the Profile and the Mosha desk's mirror cells; both already handle a refused fetch. Not browser-tested for a member session.

- **Fuzz test added (9 Dec 2026)**: `tests/security-fuzz.test.mjs` sends 15 hostile bodies (prototype-pollution keys, wrong types, 2 MB strings, markup, path text, Infinity) with POST, GET, PUT and DELETE to `profile`, `mosha`, `journal`, `notify`, `sounds` as a fake member. Result: no 5xx, no throw, no pollution. Limits: in-memory stores; checks robustness, not that each field is validated correctly. Not covered: `trade-journal`, `users`, `signup`, `ctrader-link`, `mcp`.

- **XSS triage (9 Dec 2026)**: a script listed every line that writes HTML with a text-like field not wrapped in an escape function (83 template-literal and 14 string-concatenation candidates across `assets/*.js` and the six pages). All 97 were read in context: fixed label tables, numbers, code-written text, or escaped. No new finding. Limits: heuristic on field names; does not follow data through helper functions or other markup builders (`createElement`, `insertAdjacentHTML` with computed strings). The one real XSS (chart legend colour) was found by an audit agent, not by this script.

- **Fuzz extended (9 Dec 2026)**: `trade-journal` added (no 5xx, no throw, no pollution). Public sign-up: hostile bodies reach its validation (400s) and cause no crash or pollution; the address check (`EMAIL_RE`) refuses any address with whitespace or a line break (tested), which blocks mail-header injection through the email field. Limit: with fake stores a valid sign-up fails later (503), so the path that actually sends a mail was not exercised; `users`, `ctrader-link`, `mcp` still not fuzzed.


- **Fred's ICT screen strengthened (9 Dec 2026, owner: yes).** `api/_ictrules.js` `RISKY` now also counts any `process`/`globalThis`/`require`, dynamic `import()`, `.constructor`/`__proto__`/`Reflect`/`Proxy`/`Function(`, file/VM/worker modules and text-built computed access, each against main's copy. It stays a regex list because the merge workflow downloads that single file and runs it without a checkout, so an `acorn` AST check cannot live there. A regex list cannot be proven complete: the real limits are the path allowlist, the owner-only member list, and the stop guard. Tests: `tests/apply-workflow.test.mjs`.

- **Password-only sign-in removed (9 Dec 2026, owner: "username / email sign in").** `api/_session.js` `login` refuses a password with no username or email (the owner uses `owner` or `admin`); the Desk's sign-in card asks for the username first. `fred`, `orlando`, `luxus`, `carlos` and `macro` now type their username too. Tests updated; `tests/auth.test.mjs` pins the refusal. Not browser-tested. The rest of the password plan (salted hashes, rotation, owner passkey) is still open. Note: `tests/auth.test.mjs` test 9 and `tests/passkey.test.mjs` test 6 hang in this sandbox with or without this change (network wait); CI is the authoritative run.

- **Sign-up / reset password oracle removed (10 Dec 2026, find-bugs review of the sign-in change).** `api/signup.js` answered "Choose another password" exactly when a candidate equalled the owner's or a built-in member's password (needed only while password-only sign-in existed): an online oracle for those passwords through the public sign-up form. The comparison is gone (`pwClash` returns false; the reset check removed); tests updated. Review notes: the ICT screen counts per category against main's copy, so swapping one risky mention for another of the same category is not flagged (a limit of a regex screen; the path allowlist, owner-only member list and stop guard are the real locks).

- **Checked 10 Dec 2026, no hole:** the client IP the guards use cannot be spoofed on the Worker (`cloudflare/src/adapter.mjs` overwrites `x-real-ip` / `x-forwarded-for` from `cf-connecting-ip` and drops `x-vercel-forwarded-for`).
- **Open (medium): the failed-password counter is in memory per Worker instance** (`api/_guard.js`), so on Cloudflare it is one counter per isolate, and an attacker spread over IPs or isolates is barely slowed. The Cloudflare rate-limit rule (owner task) is the real brake. Better: count failures per account name and per IP in the store (D1), so every instance shares them. Not built; it adds a store read to every sign-in.

## RedSentinel 72/100 follow-up (10 Dec 2026)
Checked live (curl to the site, read-only): HSTS 2 years + includeSubDomains + preload; CSP (`frame-ancestors 'self'; base-uri 'self'; object-src 'none'`, no `script-src`); COOP; X-Content-Type-Options; X-Frame-Options; Referrer-Policy; Permissions-Policy; `server: cloudflare` only, no `X-Powered-By`, no framework header. `/.well-known/security.txt` and `/.well-known/mta-sts.txt` answer 404.
| Finding | State |
|---|---|
| SPF, DMARC | The owner's Cloudflare assistant reported both already configured on aureumdesk.co.uk (screenshot, 9 Dec). Their values are unverified here: DNS lookups are blocked in this sandbox. Owner to paste the TXT records (`@`, `_dmarc`) so they can be checked against the sender (Cloudflare Email Service). |
| DKIM | Selector unknown; owner to read it from the Email Service page. Not guessed. |
| CAA | Not verified. Safe set depends on the CAs in use (Cloudflare issues from Google Trust Services, Let's Encrypt, SSL.com, Sectigo); owner to confirm in DNS before any CAA record is added, since a wrong record blocks certificate renewal. |
| MTA-STS / TLS-RPT | Only meaningful if the domain receives mail (needs an MX). Not applicable until the owner confirms inbound mail. |
| security.txt | NOT built: needs a monitored contact address from the owner (RFC 9116 requires `Contact`). Will be served at `/.well-known/security.txt` with an `Expires` date under a year. |
| Technology stack exposed | Not reproducible: live headers show only `server: cloudflare`. |
| CDN/WAF detected | Informational; not a weakness. |
| Rate limiting | Owner to create the Cloudflare rule (given 9 Dec). |

- **Exposure check, 10 Dec 2026 (live site, read-only):** no `*.map` files, no `.env*`, key or secret files in the built `out/`. `/.env` and `/.git/config` answer 403; `package.json`, `wrangler.toml`, `vercel.json`, `api/_accounts.js`, `SECURITY_MASTER_PLAN.md` and `docs/security/*` answer 404 (not served). Not checked: the `workers.dev` address (`workers_dev: true`), which bypasses the zone's WAF and rate-limit rules; turning it off is the owner's call and the next step for origin-bypass protection.

- **Fuzz test was vacuous after the sign-in change (found and fixed 10 Dec 2026).** `tests/security-fuzz.test.mjs` signed in with a password alone; once that was refused it ran with no session and still passed. It now signs in with a username and asserts it got a cookie. Re-run with a real session: still no 5xx and no prototype pollution. Lesson: a security test must assert its own precondition. A one-off probe of `api/users.js` as a signed-in member (9 hostile bodies x 4 methods, throwaway script, not kept) also gave no 5xx and no pollution; that handler refuses a member early, so it says little about the owner path. `ctrader-link` and `mcp` are still not fuzzed.

- **`ctrader-link` fuzz: not done (10 Dec 2026).** A hostile-body probe as a signed-in member first answered 503 "not set up" for every request (the handler checks four environment values before anything else), and with those set it reached the real Blob / broker calls and hung in this sandbox. A meaningful fuzz needs the handler's store and broker calls injected; `tests/ctrader-security.test.mjs` covers its sign-in and stream-limit checks only. `mcp` is likewise unfuzzed. Both stay on the open list.

- **Public market-data endpoints throttled (10 Dec 2026, vulnerability hunt, medium).** `api/bars.js` and `api/stream.js` are public (guests chart gold). Each distinct `from` / `n` value is a new upstream broker request, and each stream holds an upstream connection for ~4.5 minutes, so one address could burn the broker's request budget or hold hundreds of connections open. Added per-address ceilings: bars 600 a minute; streams 16 open at once and 240 per 10 minutes. The symbol and timeframe are allowlist lookups (no SSRF: user text never reaches an upstream URL). Limits are in memory per Worker instance, so the Cloudflare rate-limit rule on `/md/*` stays the real brake. Tests: `tests/security-md.test.mjs` (mutation-checked for the stream cap). Risk: many users behind one shared address share the ceilings; they are set roomy for that.

- **Decision, 10 Dec 2026: no store-backed failed-sign-in counter.** The only shared store the sign-in path can reach is the Blob-shaped file store (list + read + overwrite). A counter there would add a write to every failed attempt (an attacker could drive the write volume), lose counts when two instances write at once (the plan's known read-modify-write race), and slow every sign-in. The right tool is the edge rate-limit rule, which counts atomically at Cloudflare for free. So the per-instance guard stays as a second layer and the Cloudflare rule is the control. If D1 gets a direct, atomic counter API, revisit.

- **FIXED (10 Dec 2026, vulnerability hunt, HIGH): `POST /api/ctrader-link {action:'session'}` was a password-only sign-in that needed no session.** It checked a password with `identify()`, which returns the OWNER for the owner's password whatever `user` is named, and answered with a signed 30-day link token for that account. So (1) the owner's password alone still unlocked the owner's cTrader link actions (start linking, trading approval, account summaries) with no username and no sign-in, which the username-only sign-in decision of 9 Dec was meant to end; and (2) the owner's password could be guessed against this endpoint with no username (only the shared per-address limiter slowed it). Now the caller must already be signed in, and the password must be that same account's (`who.u === me.u`); it re-confirms a password, it signs nobody in. Test: `tests/security-9dec.test.mjs`; `tests/api-hardening.test.mjs` updated (the shared-limit test now signs in first). Same file's `identify` is also used by the MCP `mykey` action, which names the member and refuses the owner, so it is not affected. Not browser-tested: the Profile and Journal "connect cTrader" password prompts should still work for a signed-in account (they send the site cookie).
