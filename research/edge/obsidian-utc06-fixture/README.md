# Gold 06:00 UTC admission fixture (paper only)

Local synthetic replay using the exact one-position allocator and cost reporting pinned by Obsidian V2's existing prospective workflow (#1976). It accepts only in-file test rows in that allocator's prepared format: id, market, t, end, cost, net. The timestamp t is the eligible M5 fill candle's open in UTC seconds; end is immediately after the confirmed exit candle. The single diagnostic excludes new gold candidates at or after 06:00 UTC before sending them to the original allocator; Nasdaq, exits and all other eligibility are unchanged. No optimizer or secondary threshold. The pre-entry cost cap is not repeated (#1967 already tested it).

To reproduce from git worktrees, with a clean model checkout:

    git worktree add --detach ../obsidian-utc06-model c543f8e19799719d452a0a98b7f575444d03ef7e
    OBSIDIAN_TEST_MODEL=../obsidian-utc06-model node --test research/edge/obsidian-utc06-fixture/fixture.mjs

These numbers are deliberately synthetic and prove mechanics only, not profitability or estimated historical coverage. A real evaluation needs an independently verified, timestamped pre-admission candidate stream including trades the baseline never admitted, with a causal fill clock, gaps/data coverage checks and unchanged baseline controls. The protected published closed V2 ledger is not such a stream. No files, queries, strategy or automation in #1976 were changed.
