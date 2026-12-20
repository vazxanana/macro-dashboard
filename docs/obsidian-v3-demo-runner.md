# Obsidian V3 demo order guard (not connected)

The combined historical release is `043c34464cc5` (PR #2005). Its historical ledger is an output, not a forward signal feed. The earlier #2000 shadow producer is bound to another revision. Do not relabel events from it or reuse the manual BTCUSD/EURUSD demo endpoint.

The standalone guard accepts only a selected, explicitly demo-only grant and a broker snapshot showing no open positions or pending orders. It checks a short-lived quote and a fresh market intent observed after arming. It calculates both protective distances and rounds volume down against the smaller of balance and equity. Gold and Nasdaq use independently verified USD tick value per broker volume step; unsupported funding currency and a minimum lot above the risk budget produce no order.

Persist the claim before submission. An unresolved claim blocks the entire selected account, even after restarting. A confirmed claim is never reused, and an account reading at or before that confirmation cannot free its slot. Only a broker-reconciled full fill inside the entry band counts as confirmed, and both protection prices must match the agreed distances from the actual fill. Partial fills or missing/moved brackets leave the claim unresolved. A missing receipt is not a rejection and must not be retried. If the position filled and closed during the disconnect, the history-only recovery requires one exactly correlated order and distinct entry and exit deals with the full expected volume. An empty account or ambiguous match never resolves a claim. The same guard does not arbitrate a race against a manual broker order submitted independently.

The test adapter is fake. No scheduler, production route, account-setting change, access token or socket was added. Before activation:

1. Validate a server-owned incremental producer for the combined V3 release, with independent candle-prefix replay on both markets and generation-time market/limit classification. Do not take historical fills or browser fields as authority.
2. Connect a separate cTrader demo-only adapter. Authenticate the selected live-tab demo account and verify its scope, broker symbol/tick economics, quote, market-range bound and both brackets. No fallback to a live host or a shared token that can access one. Keep the existing account authorization unchanged.
3. Add an owner-controlled arm/stop and implement broker evidence collection for the offline recovery contract. Reconcile broker positions and fetch the exact historical order and deals before resolving ambiguity; client correlation is not an exactly-once guarantee. Model exits, protect open trades through disconnects, and keep pending orders disabled until a separate intent lifecycle is validated.
4. Verify the complete path with fixtures first, then a verified demo session before considering the feature ready.

Offline regression: `node --test tests/obsidian-v3-demo-guard.test.mjs tests/ctrader-link.test.js tests/obsidian-trades-only.test.mjs`.
