# Quant Lab release checks

The tester remains limited to owner and macro accounts. Keep the production switch off until authenticated preview testing, provider billing checks and the full static build succeed. No broker order path is part of this feature.

## Working modes

- In /tester select a native rule and configure direction, sizing, stops, costs and timeframe. Body engulfing and sweep rules use complete candles. The M15/M5/M1 sequence requires a continuous one-minute feed for each setup. The tap is a touch of the M15 engulfing body's midpoint. An M5 body engulf in the same direction and an opposite M1 body engulf must close later, followed by a close beyond that M1 wick. The tester uses ATR exits. New M15 signals supersede old setups.
- The optional trend filter derives completed UTC buckets from the entry candles. The chart interval must match the saved entry interval. A parent with missing children is skipped. Warm-up requires 20 complete parent candles.
- Compare runs all five original families with three target multiples. Walk forward uses nine stop/target pairs on the selected rule. Each validation block starts flat with its own warm-up. Neither process selects using the final reserve. Looking at the full outcome repeatedly still contaminates later decisions.
- Replay CSV accepts time_ms,bid,ask rows with positive quotes in chronological order. Split files by continuous session. Quote order breaks ties. Bid candles drive signals and quotes drive market entries and exits. Ignore incomplete edge intervals. This does not reproduce queue priority, partial market liquidity or instrument-specific margin. Confirm symbols, data rights, trading sessions, currency and costs independently.
- Exported Python supplies raw signals and plots only. Keep stops, risk, direction, costs and the higher timeframe filter in the tester. Never put secrets into scripts. Only use reviewed code. A worker timeout is not sandbox isolation. Python optimisation and remote arbitrary-code execution stay disabled.

## Configuration and rollout

Use the existing authenticated /api/tester handler, account storage and configured server-side AI adapter. Set TESTER_AI to on only with separately approved positive TESTER_AI_DAILY_USD, TESTER_AI_MONTHLY_USD and integer TESTER_AI_MAX_CALLS_DAY. Missing limits keep requests disabled. The underlying adapter still requires ACADEMY_LLM_URL, ACADEMY_LLM_KEY and ACADEMY_LLM_MODEL configuration. Keep values outside tracked source. Confirm the binding, global stop, cost rates, accounting store and per-isolate concurrency behaviour before enabling. Budget accounting here uses a separate feature ledger. Do not assume a cross-feature or distributed hard cap.

Check the preview with an allowed account and an unauthorised account. Test one approved provider request, one unsupported request, the off switch, data access and an account save/reload. Reconcile a licensed broker quote sample including gaps against a demo report. Check editor execution in the installed browser app with the pinned runtime and no application secrets exposed.

## Repeatable checks

Run from the repository root in a full checkout. Python 3 must be on PATH as python3 or set PYTHON to its executable. The browser harness requires externally installed Playwright and Chrome. It uses synthetic local candles, a test account, memory storage and a stub provider. No external market data or billed AI call is made. Run the normal project build before staging generated output including the service worker stamp.

~~~sh
sh scripts/build.sh
node --test tests/*.test.mjs tests/*.test.js
node scripts/tester-browser-smoke.cjs
TEST_BUILT=1 node scripts/tester-browser-smoke.cjs
git diff --check
~~~

Review all output changes including out/sw.js. Do not deploy an incomplete build. Roll back by disabling TESTER_AI and reverting the feature branch in the release pipeline. Preserve private records. The browser comparison worker ends with the page. It is not a persistent cloud scheduler.
