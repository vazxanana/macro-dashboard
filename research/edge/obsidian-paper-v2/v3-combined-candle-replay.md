# Combined Obsidian V3 candle replay

Scope: the private historical release used by #2005, SHA-256 `043c34464cc581913cf82101089dac45bad2dbcaf4fc47a2e451fb94b55dcb59`. This is simulation, not validation of a cTrader quote, fill, account, or order.

- Rebuilt the historical ledger from the original periods, Nasdaq signals and EMA inputs (Actions runs 50622828028, 50632448272 and 50641308081). The export matched the pinned release hash exactly: **1,534** records.
- On the archived upstream candidate book, the portfolio allocator preserved every prior admission across **5,328** distinct entry/exit cutoff timestamps, with subsequent candidates hidden and open candidates' future exit times and P&L removed. This does not independently recreate every archived upstream feature.
- Candle walk: Dec 1–18, 2026 UTC after November warm-up. Each of **7,704** observed M5 bars was evaluated twice: at the open with only an opening-price tick, then after the candle was complete. The warm-up and test feed contained 19,168 midpoint bars; all timestamps, closes, highs, lows and price-update counts matched the frozen history. Opens were read from the raw OANDA feed and checked against the bar range.
- Full-window Gold/Nasdaq replay reproduced the entry, stop, target and exit of all **23** released trades in the test window. Candle-prefix checks found **13/14 Gold** and **4/4 Nasdaq** market entries at the intended open. All **23/23** exits matched at the corresponding candle close. No future candles were supplied to the per-candle desk engine.
- The one Gold market entry after a **65-minute session gap** was first observable at the close of the sixth M5 bar after reopening (30 elapsed minutes). It is not a fresh opening order. Of **5** historical limit fills, **3** only became visible after the fill candle closed and **2** were visible at the opening tick. Neither observation is proof that a pending order was placed or should be sent as a market order. The runner should fail closed for gap cases and exclude historical limit fills until there is a separately tested pending-order lifecycle.

## Reproduce

Use the ledger and candle files described above; do not check in the archive. From the forward branch:

```sh
node research/edge/obsidian-paper-v2/v3-combined-candle-replay.mjs /path/to/inputs xau
node research/edge/obsidian-paper-v2/v3-combined-candle-replay.mjs /path/to/inputs nas100
node --test research/edge/obsidian-paper-v2/v3-combined-prefix-audit.test.mjs
```

For the allocation audit, start from the frozen combined-store source at commit `61d79b5a9746c28966ff674e5b3be987d296922b`. In the offline volume-review callback allow an optional candidate subset: `probe((extra, subset = selected) => groupsFor(policy, subset, extra))`. Inside the combined release callback, after computing its final veto set and picks, run `auditPrefixes(selected, picks, groups => simulate(x => blocked.has(x), groups))`. Do not rerun the baseline metric assertions on each truncated book.

The input directory needs the exact rebuilt `v3-combined.json`, `ema-gold.json`, `ema-nasdaq.json`, and `raw/{xau,nas100}.json` for Nov 1 through Dec 18 (inclusive, UTC). The benchmark was not an unseen forward holdout. It tests raw-candle timing against the known historical choices and the archived allocator under truncated information. Automatic cTrader demo routing remains disabled; the independent combined-release forward producer and broker adapter still require integration.
