# AureumDesk engineering recovery

This is a release candidate for validation, not approval to deploy. PR #1762 intentionally rewound main to an earlier Astraea tree; GitHub main and Cloudflare were verified separately.

| Baseline | Verified revision | Notes |
| --- | --- | --- |
| GitHub main | `cb45d380f27b71a9c7b37a3326effbdc8d717925` | Rewind; original ancestry remains. |
| Cloudflare production | `6e13dec61ff9d7592001c026692569638ed5b20d` | GitHub Actions run 50177187189; live service-worker stamp `d6d23943979f`. |
| Advanced Pine reference | `ca12376355d96f630784b089985820dbe11d3361` | Experimental branch tip; never merged wholesale. |

The first recovery commit restores the 80 source-file differences between the confirmed deployed build and main, not a branch merge. It carries no deletions and preserves main's Markets search text and Charts Pro CSS guard. The second isolates the advanced historical Pine and comparison changes, adds paired chart/fill evidence, and scopes Python strategy cancellation across the existing worker pool. No deployment workflow, order route, permissions or provider configuration is changed. `out/` is rebuilt from source. The integration also incorporates PR #1833’s scoped navigation, themes, animations and private companion improvements and the Pine fixes from PR #1836. Source was reconciled on the integration branch; generated output was rebuilt. The earlier branches remain available as history and are not separate release candidates.

## Gates before merging or deploying

1. Recheck main, the current live hash, and the imported source branch heads. A moved head means rebase or reconcile before rerunning CI. Land new features on the shared integration branch after review, not on competing release branches.
2. Run standard build, suite and browser checks, CommonJS regressions, account isolation, and stress checks. The new read-only workflow does not modify the existing ICT apply verifier or deploy.
3. Independently compare TradingView Pine results using the same source, settings, chart data and trade exports. The paired comparison runner is offline. No real reference export is included. Synthetic regression cases do not prove TradingView parity.
4. Verify actual live PDF/image extraction using dedicated non-production files and a fixture account, or clearly record that it was not verified. Do not copy private source, documents, credentials, or exports into GitHub.
5. Promote only a fully validated head through the existing Cloudflare workflow. Keep the known-good Cloudflare revision available for rollback and verify the site, tester, charts and API after release.

## Branch reconciliation

- Edge Lab design/version history, the Charts Pro compact favourites animation, Atassa’s quasar, and the earlier research and AI-performance work are already represented in the production baseline or superseded by later implementations. Their older release branches are not stacked again.
- PR #1834 is an archive for the advanced Pine work, not an alternative deploy target. The compatible historical Pine delta and subsequent ALMA/reference changes are already in the shared candidate.
- Do not use the older PR #1756 to remove Desk controls. Keep the current contextual navigation and keyboard/direct access to the underlying features. Old provider-capacity and live-probe branches are not product changes and should not be replayed.
- Recover older changes by porting behavior and testing it against the current data model. Preserve private-account controls and avoid reintroducing older provider settings or deployment triggers.

- PR #1773’s reply handling is ported while keeping provider caps, source consent and strict validation. PR #1792’s per-level labels/stroke settings and label alignment and font size are ported to the current array format; do not adopt its older incompatible object format or duplicate label-mode controls.
