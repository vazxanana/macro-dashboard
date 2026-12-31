# OWASP ASVS 5.0 status by chapter (9 Dec 2026)

**This is a self-assessment, not a certification, and no ASVS level is claimed.** Each line says what was checked and how. "Tested" = an offline test in `tests/security-*.test.mjs`. "Read" = I read the code, no test. "Open" = a known gap. Chapters not yet reviewed line by line say so.

| Chapter | Status | Evidence / gap |
|---|---|---|
| V1 Encoding and sanitization | partly checked | markdown renderers and member text escape output (read); one XSS found and fixed in the chart legend (tested); a script triage of every HTML-writing line in the pages and assets (template and string-concatenation forms) flagged 97 candidates, all read: each was a fixed label table, a number, code-written text or already escaped; the triage cannot see other ways of building markup, so it is not proof |
| V2 Validation and business logic | partly checked | `profile`, `mosha`, `journal`, `notify`, `sounds` survive 15 hostile bodies on four methods with no 5xx, no throw, no prototype pollution (tested, `tests/security-fuzz.test.mjs`); this shows they do not crash, not that every field is validated correctly; `trade-journal`, `users`, `signup`, `ctrader-link`, `mcp` not fuzzed |
| V3 Web frontend security | partly open | headers present, HSTS, nosniff, frame-ancestors (read); CSP has no `script-src` (open); service worker caches only versioned assets (read) |
| V4 API and web service | partly checked | same-origin check on POSTs (tested for profile); no CORS `*` on private data (read); rate limiting open |
| V5 File handling | read | photos: magic-byte and size check, no SVG (tested by fuzz); audio MIME and size (read) |
| V6 Authentication | **open** | unsalted SHA-256 hashes in a public repo; no required MFA for the owner; password-only login; sign-up password-clash oracle |
| V7 Session management | partly open | signed, HttpOnly, Secure, SameSite cookie, forged cookies refused (tested); 30-day lifetime, no revoke-all (open) |
| V8 Authorization | partly checked | owner and member endpoints refuse anonymous and members (tested); identity from session only (tested); `ctrader/` files readable by members (open) |
| V9 Self-contained tokens | read | HMAC-signed session payload, signature compared in constant time (read); no JWT library in use |
| V10 OAuth and OIDC | open | cTrader callback has no `state` value (known, low) |
| V11 Cryptography | partly open | HMAC and timing-safe compares used (read); password hashing is not a password KDF (open) |
| V12 Secure communication | checked live | http redirects (301) to https; HSTS 2 years with preload, nosniff, frame and referrer headers present on the live site (9 Dec); COOP added in code, not yet live |
| V13 Configuration | partly open | secrets in Worker secrets, none found in 37,558 commits (key-shape scan); `workers_dev` is on (open); repo secret scope and branch protection not seen |
| V14 Data protection | partly open | sensitive files not served to members (tested for `owner/`); `/privacy` says what is kept and for how long, a member deletes their own account (`api/account.js`), deleted files leave the safety copy after 30 days (31 Dec 2026); backups not restore-tested |
| V15 Secure coding and architecture | partly checked | dependency audit blocks on critical (tested in CI); one high exception documented; actions not SHA-pinned (blocked) |
| V16 Logging and error handling | read | errors answer generic text, secrets scrubbed (read); no security event log or alerting (open) |
| V17 WebRTC | partly checked | Studio (`/studio`): signed-in members with a room code, host decided on the server, connection messages checked field by field and never guest to guest, one budget a member whatever connection it uses, a removed member stays out across a restart (tested); the host and each guest see each other's IP address (said on the host's page and the guest's); no TURN relay |

Next checks that would raise confidence: fuzz the remaining member endpoints with a working store, read the `innerHTML` sinks, fetch the live response headers, rehearse a restore.
