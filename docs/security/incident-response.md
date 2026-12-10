# Incident response playbook (9 Dec 2026)

Owner of an incident: the owner. Keep every step reversible first; write what you did in `SECURITY_MASTER_PLAN.md` ("Incidents").

## 0. Triage (first 15 minutes)
1. What happened, when, what is exposed (passwords, a token, member data, an order)?
2. Is money at risk now? If yes, go to 1 first.
3. Do not delete logs, branches or data. Do not push fixes to `main` until the damage is understood.

## 1. Orders or broker access at risk
- Stop the live jobs: set `CTRADER_LIVE=off` in the council environment and `live.on` false in `config.json` (council-data). Live trading needs all three to agree, so turning one off stops it.
- Revoke the cTrader application's access in cTrader's own settings; then re-link.
- Every trade must still have a stop (rule 1): list open positions at the broker and confirm each has one.

## 2. A password or session may be stolen
- Change the password of the account (a password change ends every session of that account, because the session is bound to the password hash).
- Owner or built-in member: rotate the password, then the Worker secret `SESSION_SECRET` (this signs everyone out).
- Check the Users page for accounts you did not create; remove them.

## 3. A secret leaked (key in git, log or chat)
1. Revoke or rotate it at the provider first (language-model key, OANDA, GitHub token, `CRON_SECRET`, `CTRADER_LINK_KEY`).
2. Set the new value with `wrangler secret put`, redeploy.
3. Rotating `CTRADER_LINK_KEY` also changes every member's connector key and cTrader link session; tell the members.
4. Removing it from git history does not un-leak it; assume it was read.

## 4. Data exposed to the wrong member
- Close the endpoint or path (an owner-only rule in `api/data.js`), deploy, then list who could have read it (Worker logs).
- Tell the affected members in plain words what was exposed and when (UK GDPR: a personal-data breach that is likely to harm people goes to the ICO within 72 hours of becoming aware).

## 5. Site defaced, bad deploy, or CI compromised
- Roll the Worker back to the previous version in the Cloudflare dashboard (Workers > Deployments).
- Disable the workflow in GitHub Actions; revoke the repository secrets it could read; review the last commits to `main` and the ICT auto-merge history.

## 6. After
Write the root cause, the fix, and a regression test (`tests/security-*.test.mjs`). Update the threat model.

Not yet automated: alerting. Today an incident is found by the owner, the watchdog (council stopped) or the CI checks.
