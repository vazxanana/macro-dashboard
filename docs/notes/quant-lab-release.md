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

## Sequence target and reviewed Python

The M15/M5/M1 rule has an opt-in target at the original completed M15 engulfing candle's high (long) or low (short). Fixed-R remains the default. The M15 target uses next-open market entries and the existing ATR stop. If the actual quote or chart open has reached or passed the target, the setup is skipped; it is not counted as a win. The fixed level is derived from bid candles in quote replay. Walk-forward varies only the stop for that mode. The setting and fractional account risk are saved per allowed account. Entry-signal exports do not include this price-level exit; switch to a fixed-R setup to export. The built-in setup does not certify any particular trading outcome or imply that a user's unconfirmed stop, expiry or feed filter is implemented.

The tester requires explicit review and trust before running edited or saved Python. Editing, loading or applying a variant clears that acknowledgement. Startup and execution have separate time limits; cancelling a test or grid stops its worker. This is not true isolation for untrusted scripts. No model output is sent to the Python runtime automatically.

## Private strategy versions

Loading a saved strategy opens its current version. **Save new version** appends the setup to the same strategy; **Save as new strategy** creates a separate copy. History includes the current version and up to nine earlier snapshots (128 KiB of archive per strategy). Restoring an earlier version writes a new current version without rewriting previous snapshots. Deleting a strategy deletes its history. Existing saves appear as version one and upgrade when edited, without a bulk migration. Versions preserve the tested settings, market, interval, requested candle count and any reviewed Python source; they do not freeze a market dataset or download history.

Owner and macro keep separate histories. Each write checks the loaded revision and the storage ETag, preventing a stale worker from overwriting a newer account file. An editor receiving a conflict keeps its on-screen setup and can reload the latest version or save a separate strategy. Loading any Python version clears the trust checkbox.

The browser Python queue validates input before loading the runtime, limits total queued work and isolates timeouts from cold startup. It rejects malformed results and clears queued jobs when cancelled. The runner and worker are served with a matching cache stamp. These limits are for reviewed scripts and do not make the worker a security sandbox.
