# Disaster recovery plan (9 Dec 2026)

What exists today, from `docs/cloudflare.md` and `cloudflare/wrangler.jsonc`. **No restore has been rehearsed**, so every recovery time below is unknown, not promised.

| Data | Where it lives | Copy | Gap |
|---|---|---|---|
| Code and the built site | GitHub `main` (+ `out/` committed) | every clone | none beyond GitHub itself |
| Bot output (trades, snapshots, macro, ICT) | `council-data` branch | git history | public repo; a force-push would lose history |
| Members' files (profiles, journals, notes, users) | Vercel Blob store, or D1 `aureum-data` when the secret `STORE` is `d1` | Cloudflare KV `meridianx-blob-backup`: every file copied every 10 minutes and daily, nothing deleted on either side | restore from KV never tested; KV is in the same Cloudflare account as the Worker |
| Secrets | Cloudflare Worker secrets, GitHub Actions secrets | none (by design) | if the Cloudflare account is lost the secrets must be re-issued at each provider |
| DNS | Cloudflare | none recorded | record the zone's records in a private note |

## Recovery steps (untested; rehearse before relying on them)
1. **Bad deploy:** Cloudflare dashboard > Workers > Deployments > roll back. Then fix on a branch.
2. **Store damaged or deleted:** read the file from the KV `BACKUP` namespace (the key is the file path) and write it back with the store's own `put` (`cloudflare/src/backup.mjs` shows the format). Do this on one test file first.
3. **Cloudflare account lost:** create a Worker from `cloudflare/` with `wrangler deploy`, re-add every secret listed in `docs/cloudflare.md`, point DNS, re-link cTrader approvals. Members' files are lost unless an export was kept outside Cloudflare.
4. **GitHub lost:** the repository is public, so clones exist; `council-data` has no second copy.

## To do (in this order)
1. Rehearse step 2 on a test file and record the time it took here.
2. Keep one export of the KV backup outside Cloudflare (owner's own storage, encrypted; no new paid service).
3. Keep a private list of every secret name and where it is issued (names only, never values).
4. Decide data retention per file type (journals, notes, profiles) and a delete-my-data route for members (UK GDPR erasure).
