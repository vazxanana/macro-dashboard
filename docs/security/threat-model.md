# Threat model (9 Dec 2026)

Scope: aureumdesk.co.uk (a Cloudflare Worker), its API (`api/`), the council loop (GitHub Actions), the data branch `council-data`, and the cTrader / OANDA / language-model connections. Written from the code and the audits in `SECURITY_MASTER_PLAN.md`. Not a certification. Status words: **verified** (a test or a direct code check), **reasoned** (read in code, not tested), **open**.

## What is worth protecting
| Asset | Why | Where |
|---|---|---|
| Broker credentials and sealed cTrader approvals | a live account can be traded | Worker secrets, `ctrader/tokens-*.json` (sealed, in a public repo) |
| Owner and member passwords | one password = one sign-in | `api/_accounts.js` hashes (unsalted SHA-256, in the repo), the user store |
| Owner-only settings and trades | rule names, risk, positions | `council-data` branch, `/cdata` |
| Members' own journals, profiles, notes | privacy | the file store (Blob or D1) and its KV backup |
| The language-model key | spend | Worker secret; per-feature USD budgets |
| The council loop's secrets | place and manage orders | GitHub Actions secrets |

## Who attacks, and how
| Actor | Likely goal | Main paths | Controls today | Gaps |
|---|---|---|---|---|
| Anonymous internet | sign in as someone, read data, burn the price feed | `/api/login`, `/api/signup`, `/cdata`, `/md/bars`, `/md/stream` | session cookie signed and bound to the password hash (verified); owner and member files refused to anonymous (verified); cross-origin POST refused (verified) | no shared rate limit on Cloudflare (open); hashes offline-crackable (open); `/md/*` open by design |
| Signed-in member | read another member's or the owner's data | `/cdata`, `/api/*` | identity only from the session (verified); `owner/` files owner-only (verified, 9 Dec) | `ctrader/` files still readable by members (open, needs a decision) |
| Malicious script / pasted indicator | run code in the owner's browser | member scripts, chart legend | script engine has no eval, step budget (reasoned); colour markup fixed (verified, 9 Dec) | no `script-src` in the CSP (open) |
| Compromised member or helper with ICT write access | run code with broker secrets | ICT auto-merge, `council.yml` | path and member allowlists, verifier from main (reasoned) | the code screen is a text denylist, bypassable (open, owner decision) |
| Supply chain | run code in CI or the Worker | npm packages, GitHub Actions | lockfiles, exact pins, `npm ci`; critical audit finding fixed (verified); Dependabot and CodeQL on (verified running) | actions pinned by tag not hash (open, blocked); zod high finding via the Blob client (documented exception) |
| Prompt injection | make the chat or analyst act | headlines, journals as model input | answers checked in code, no action tools, owner-only chat (reasoned) | no adversarial test set yet |
| Stolen laptop / leaked cookie | act as the owner for 30 days | session cookie | HttpOnly, Secure, SameSite=Lax (verified) | no sign-out-everywhere; no required MFA for the owner (open) |

## Top risks, in order
1. Offline cracking of the built-in and owner password hashes (public repo, fast hash). Fix needs a decision and password changes.
2. Auto-merged ICT code reaching jobs that hold broker secrets.
3. No distributed brute-force or flood limit at the edge.
4. Members reading the `ctrader/` account files.
5. No required second factor for the owner; sessions last 30 days and cannot be revoked at once.
