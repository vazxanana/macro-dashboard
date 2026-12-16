# Quant Lab release checks

The tester remains limited to owner and macro accounts. Keep the production switch off until authenticated preview testing, provider billing checks and the full static build succeed. No broker order path is part of this feature.

## Working modes

- In /tester select a native rule and configure direction, sizing, stops, costs and timeframe. Body engulfing and sweep rules use complete candles. The M15/M5/M1 sequence requires a continuous one-minute feed for each setup. The tap is a touch of the M15 engulfing body's midpoint. An M5 body engulf in the same direction and an opposite M1 body engulf must close later, followed by a close beyond that M1 wick. The tester uses ATR exits. New M15 signals supersede old setups.
- The optional trend filter derives completed UTC buckets from the entry candles. The chart interval must match the saved entry interval. A parent with missing children is skipped. Warm-up requires 20 complete parent candles.
- Compare runs all five original families with three target multiples. Walk forward uses nine stop/target pairs on the selected rule. Each validation block starts flat with its own warm-up. Neither process selects using the final reserve. Looking at the full outcome repeatedly still contaminates later decisions.
- Replay CSV accepts time_ms,bid,ask rows with positive quotes in chronological order. Split files by continuous session. Quote order breaks ties. Bid candles drive signals and quotes drive market entries and exits. Ignore incomplete edge intervals. This does not reproduce queue priority, partial market liquidity or instrument-specific margin. Confirm symbols, data rights, trading sessions, currency and costs independently.
- Exported Python supplies raw signals and plots only. Keep stops, risk, direction, costs and the higher timeframe filter in the tester. Never put secrets into scripts. Only use reviewed code. A worker timeout is not sandbox isolation. Mark numeric assignments with a trailing # @input to include them in the tester grid. The worker gets only the training prefix. Code can still look ahead inside that prefix. Use a maximum of 200 combinations and two million signal values. No server Python execution.
- Combine two native rules using simultaneous agreement, either signal with conflicts ignored, or ordered confirmation within a fixed number of candles. Review the generated Python before running or saving. Combined scripts keep both sets of rule constants fixed.
- The cTrader download produces a C# cBot for a single native rule with optional side filtering. OnBar reads completed bars only and logs the latest signal. Select the same entry chart in cTrader. This export has no trading permissions or execution logic. It does not import arbitrary C# into the browser. Additional trend filters must be switched off before export.
- The challenge simulator processes realised trades in order. Daily reset is local midnight in the selected zone. Loss distances are percentages of starting capital. Trailing limits follow closed balance peaks. It does not certify prop firm compliance, floating equity limits or account eligibility.
- The device draft engine appears only when a browser reports its local model as available. It never initiates a model download. No fallback between server and device. Both use the same numeric validator. If both engines are unavailable the manual editor, combination builder and code exports remain usable.

## Configuration and rollout

Use the existing authenticated /api/tester handler, account storage and configured server-side AI adapter. Set TESTER_AI to on only with separately approved positive TESTER_AI_DAILY_USD, TESTER_AI_MONTHLY_USD and integer TESTER_AI_MAX_CALLS_DAY. Missing limits keep requests disabled. The underlying adapter still requires ACADEMY_LLM_URL, ACADEMY_LLM_KEY and ACADEMY_LLM_MODEL configuration. Keep values outside tracked source. Confirm the binding, global stop, cost rates, accounting store and per-isolate concurrency behaviour before enabling. Budget accounting here uses a separate feature ledger. Do not assume a cross-feature or distributed hard cap.

Check the preview with an allowed account and an unauthorised account. Test one approved provider request, one unsupported request, the off switch, data access and an account save/reload. Reconcile a licensed broker quote sample including gaps against a demo report. Check editor execution in the installed browser app with the pinned runtime and no application secrets exposed.

## Repeatable checks

Run from the repository root in a full checkout. Python 3 must be on PATH as python3 or set PYTHON to its executable. The browser harness requires externally installed Playwright and Chrome. It uses synthetic local candles, a test account, memory storage and stub providers for both draft paths. The browser grid uses fixture signals. The separate Node tests execute exported strategies in Python. No external market data or billed AI call is made. Run the normal project build before staging generated output including the service worker stamp.

~~~sh
sh scripts/build.sh
node --test tests/*.test.mjs tests/*.test.js
node scripts/tester-browser-smoke.cjs
TEST_BUILT=1 node scripts/tester-browser-smoke.cjs
git diff --check
~~~

Review all output changes including out/sw.js. Do not deploy an incomplete build. Roll back by disabling TESTER_AI and reverting the feature branch in the release pipeline. Preserve private records. The browser comparison worker ends with the page. It is not a persistent cloud scheduler.

## Hardening branch acceptance checklist

Strategy revisions: load a saved strategy, edit it and choose Update loaded. Save as new creates an independent record. Restore a previous version from its history; the displaced version is retained. Only five prior revisions are retained. Deleting a strategy deletes its history. Verify persistence after reload and separation of owner/macro records. The current storage uses read-modify-write; simultaneous tabs can overwrite one another until conditional writes are implemented.

Python: enforce 20,000 source characters, 100,000 candles and eight plots per execution, plus a 15-second timeout. These are input/output bounds, not a memory quota or a security boundary. A worker can still access network APIs through Python's JavaScript bridge. Do not auto-run downloaded or model-generated code. Isolated origin with restrictive network policy and resource enforcement is a release prerequisite for untrusted code. Verify output size, non-finite values, timeout recovery, concurrent requests and normal scripts in a real browser.

AI: keep server generation off unless the owner approves limits and credentials are verified. Native numeric drafts are distinct from arbitrary Python or indicator generation. Before adding source generation, define a separate validated response schema, explicit review/apply workflow, no automatic execution, and a network-isolated runner. Never send account records or credentials to a model.

Remaining acceptance gates: validate bid/ask execution against a licensed broker fixture, test floating-equity rules separately from realised-balance rules, verify look-ahead and multi-timeframe boundaries, run large-data benchmarks, run the full static build and both browser smoke modes. No native execution or autonomous quant research in this scope.
