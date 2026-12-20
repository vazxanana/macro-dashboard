# V3 completed-candle strategy state

The builder reconstructs the Gold stochastic and Nasdaq EMA/VIX side-capped books from closed, unsmoothed OANDA M5 candles. It computes the previous 20 realized results, rebuilds the single shared paper slot and exposes only the state as of the requested boundary. Decisions never use the archive of admitted trades. Only the private offline comparison reads that archive, after generating the state, to check decisions against the frozen release.

A short opening feed by itself is not a complete strategy history. The opening scanner now accepts the full validated strategy history and checks that all recent OHLC and volume rows match the opening feed before it will emit anything. The live decision still needs a fresh, paired opening observation. The bounded model loader accepts only matching and contiguous updates to its audited candle seed, rejects stale auxiliary series, refuses late builds, and never produces a position or order.

The proof uses the existing private replay inputs, plus independent OANDA downloads for both symbols and years 2025–2026. It checks raw candle hashes and exact base trade IDs, entry times, exits and net R against each period book. No raw history is committed. Run the targeted node tests, then the documented private fixture command:

```
node --test research/edge/obsidian-paper-v2/v3-*.test.mjs tests/obsidian-v3*.test.mjs
node research/edge/obsidian-paper-v2/v3-causal-book-check.mjs /path/to/raw-candles /path/to/private-reference all
```

No automatic execution has been enabled. The builder needs a supervised server-side runtime, a validated raw-candle checkpoint and dated auxiliary source, plus an actual broker-verified demo session. There is no dispatch from this module.
