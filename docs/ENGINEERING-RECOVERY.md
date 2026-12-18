# AureumDesk recovery checkpoint

This branch is a **validation checkpoint, not a release candidate**. Do not deploy it or merge the entire history in PR #1834.

- GitHub `main` was pinned at `cb45d380`, the merge of PR #1762. That PR explicitly rewound the tree without rewriting history. The integration keeps the shorter Markets search placeholder and the Charts Pro/Astraea CSS selector test from main. It does not merge the advanced branch or alter Cloudflare triggers.
- The latest confirmed production deploy instead came from commit `6e13dec6` in GitHub Actions run `50177187189`. Its worker stamp `d6d23943979f` matched the live custom domain. The production tree has companion libraries and other Astraea improvements absent from this main-based checkpoint. It must not be replaced by this checkpoint.
- This branch restores Pine v5/v6 historical true range and the last confirmed historical bar, isolates Astraea's Python strategy cancellation from unrelated queued work, and recovers deterministic passkey expiry checks. CI includes CommonJS test files.
- Keep the Pine experiment separate from the contextual navigation work in PR #1833. Test the production-based Pine delta against the actual deployed tree before proposing a main integration. Regenerate `out/` only from the chosen release source, not a composite of prebuilt artifacts.

## Release gate

1. Reconfirm main, live Cloudflare revision and deployment rollback target before stamping a candidate. Reconcile production features and intentional main-only changes explicitly. Check that the release contains no unreviewed deployment automation and no newly enabled live order route or AI billing path.
2. Run branch tests, private-account isolation, production build, desktop/mobile browser checks and performance cases. Report any existing baseline failure separately; do not silently waive it.
3. For Pine parity, compare unchanged source and exact TradingView settings against independent chart and fill data. Keep private data local. Record feed, session, interval, warm-up, order settings, costs and other data dependencies. Synthetic fixtures validate behavior locally; they cannot establish universal TradingView parity.
4. Only then merge and use the existing authorised workflow. Verify the exact deployed revision and the critical website flows. If verification fails, use the known-good Cloudflare revision rather than redeploying whatever is at the tip of a branch.
