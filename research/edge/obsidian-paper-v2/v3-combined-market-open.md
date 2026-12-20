# Combined V3 market-only demo integration: offline gate

The source module emits an intent only from the actual opening tick and completed candles. Both OANDA instruments must be current, each immediately preceding five-minute candle must be present, and the ten-second opening window must still be valid before submission. Gap reopens and stale signals fail closed. Historical limit touches cannot become market orders. A missing model state, daily input or replay feature never silently passes. If two eligible market signals reach the same slot, use the historical ordering.

`v3-combined-forward-policy.mjs` ports the extra range, oscillator and band vetoes of combined release `043c34464cc5` over the existing baseline policy. An archive comparison evaluated 2,708 preselected rows and matched all 1,534 portfolio admissions, preserving the deployed ledger hash. This is historical agreement in both markets, not unseen forward proof.

`v3-combined-market-open.mjs` connects the fresh-signal gate to the demo execution guard. Broker symbol units are checked twice (during intent normalization and on the broker snapshot). The guard verifies a demo-only grant and exact selected account, performs bounded sizing and reconciliation, and claims the id before submission. This entry point is not called by a production route or scheduled job.

The December comparison used the 23 reference decision times with both as-of opening snapshots, original M5 candles, CBOE VIX, paired daily Nasdaq/S&P 500 history, and only the prior model state at each decision. **17 market entries matched**, one Gold reopen was refused, and **all five limits emitted no market intent**. One matched opening from each market went through a simulated (not cTrader) account, protection readback and duplicate-resubmission check. A mismatched broker price scale sent nothing.

To rerun offline, use the inputs in the [candle replay](./v3-combined-candle-replay.md), the original `periods-{gold,nasdaq}-2020..2026.json` and `signals-nasdaq-2026.json` artifacts, the pinned `vix.csv`, and the daily `daily-{nas100,spx500}.json` files from the same reference dataset. Run:

```sh
node research/edge/obsidian-paper-v2/v3-combined-market-open-check.mjs /path/to/inputs
node --test research/edge/obsidian-paper-v2/v3-combined-market-open.test.mjs tests/obsidian-v3-demo-guard.test.mjs
```

**Before turning it on:** wire the server-owned candle-open event stream and persist the causal paper/base state. The offline fixture reconstructs as-of state from an archive; it is not a suitable production input. Connect a separate real demo-only broker adapter for account, symbol metadata, freshness, range protection and reconciliation. Test restarts, disarm and bounded recovery without touching live accounts or replacing the manual test endpoint. There are no deployment, OAuth, account-picker or broker settings changes here.

## Demo protocol adapter

`council/obsidian-v3-demo-broker.mjs` now builds the documented cTrader MARKET_RANGE request using fill-or-kill, a bounded price range and both relative protections. It refuses to open when the demo-only scope, selected account, broker economics or current quote is missing. It rereads exposure, quote, contract and the arm/stop state immediately before sending. It checks full execution and reads the actual protected position back; ambiguous outcomes retain the existing durable lock. Tests use an injected fake wire session, including permission flips, an expired quote, a stop toggle, partial fills and an invalid price.

Still required in production: an owner-authorized trade-scope demo grant tied to the selected account, a real demo-only session and independently verified symbol economics, a live opening feed with server-owned causal model state, and an arm/stop setting wired to the runner. No account is armed by this commit.
