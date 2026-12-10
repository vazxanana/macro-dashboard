# Making an outside scan come clean (9 Dec 2026)

Based on the RedSentinel report of 9 Dec 2026 (see `SECURITY_MASTER_PLAN.md`). A scanner's score is not a security measure; this list only removes real findings and avoids a false one.

| Item | Real? | Who | What to do |
|---|---|---|---|
| "No HTTPS" | No. `http://` answers 301 to `https://` | the scanner's settings | Scan `https://aureumdesk.co.uk/`, not `http://www...`. In Cloudflare, "Always Use HTTPS" (SSL/TLS > Edge Certificates) makes the redirect explicit at the edge. |
| COOP header | Yes | done in code (`vercel.json`) | Goes live when the branch is pushed and deployed. |
| "PHP / Apache revealed" | No: live headers show only `server: cloudflare` | none | Nothing to change. |
| "Admin panel detected" | Unclear | owner | Tell me which URL the report flagged. `/live` serves the owner page shell with no data; I can make the shell owner-only if that is the one. |
| security.txt | Yes | owner | Choose the contact (an address you are happy to publish, or switch on the repository's private vulnerability reporting under Settings > Code security and use its link). Then I add `/.well-known/security.txt` with an expiry date. Not added yet: nothing is published without a contact you chose. |
| SPF | Not verified | owner, Cloudflare DNS | One TXT record at the domain naming whoever sends the site's email (sign-up and reset mail go out from `MAIL_FROM`). The sender is Cloudflare Email Service (owner, 9 Dec). `docs/cloudflare.md` says onboarding the domain under Compute > Email Service > Email Sending adds the bounce MX, SPF, DKIM and DMARC records. Open that page: it lists the records and whether each is in place. They may sit on a bounce subdomain, which is why a scan of the bare domain can still say "missing". If the domain sends no mail at all: `v=spf1 -all`. |
| DKIM | Not verified | owner | Publish the key the sending service gives you (Cloudflare Email Service or Google). |
| DMARC | Not verified | owner | TXT at `_dmarc`: start with `v=DMARC1; p=none; rua=mailto:<an address you read>`, move to `quarantine` then `reject` once reports are clean. |
| CAA | Not verified | owner | CAA records limiting issuance to the CAs Cloudflare uses (Cloudflare's dashboard lists them under SSL/TLS > Edge Certificates). |
| MTA-STS | Only matters if the domain receives mail | owner | Skip unless you run inbound mail on this domain. |

I cannot look up DNS from this environment (the resolver host is blocked), so none of the DNS rows are confirmed by me either way.
