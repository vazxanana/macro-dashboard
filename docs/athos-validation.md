# Athos validation and operator setup

The tester provider API keys are Worker secrets, not frontend variables. Configure
one model per enabled provider using `TESTER_GEMINI_MODEL`,
`TESTER_NVIDIA_MODEL`, `TESTER_OPENROUTER_MODEL`, `TESTER_REQUESTY_MODEL`.
The keys are `TESTER_GEMINI_API_KEY`, `testernvidia`, `testeropenrouter`,
and `testerrequesty`. Model IDs and current prices must be checked against the
provider account. Do not put credentials in GitHub or prompt text.

Set each provider's `TESTER_<PROVIDER>_USD_PER_MTOK_IN` and `..._OUT` to its
verified prices. Only explicitly zero-priced configurations qualify for
`TESTER_AI_FREE_FIRST=on`; this is an ordering hint, not an upstream charge
guarantee. Default local allowance is $0.10/day, $1/month, 50 calls/day.
Use a provider-side limit too: the shared ledger locks only within one Worker
isolate, so it cannot guarantee a global hard cap under distributed concurrency.
`TESTER_AI=off` disables the feature. No live connectivity claims until an
authenticated request succeeds against an actual model.

## Reproducible validation

- `node --test tests/tester-*.test.mjs` runs the offline tester tests.
- `node scripts/tester-real-runtime.cjs` runs the actual Pyodide and Pine tests
  with Playwright installed; includes timeout, cancellation, and network bridge
  exposure checks.
- `node scripts/tester-performance.cjs` measures 50k, 250k and one million
  synthetic native-engine candles. This is not a Python million-candle test.
- `node research/edge/compare-ledgers.cjs reference.csv athos.csv 0.01 0`
  compares two explicitly normalised closed-trade exports. Header:
  `entry_ms,exit_ms,side,entry,exit`. Use UTC Unix milliseconds, buy/sell,
  prices in native units and identical chronological order. Record the actual
  feed, symbol, tick size, timezone, commissions, spread, slippage, fill
  assumptions, position sizing and strategy version. Real TradingView and
  cTrader exports are required to establish external parity; synthetic
  fixtures are not a substitute.

## Execution boundary

Current same-origin Python is for independently reviewed, explicitly trusted
code only. AI review and AST filters are not a security boundary. Before
unattended Python execution, deploy a separate unprivileged origin or a
network-disabled isolated service with no account credentials, CPU/memory
limits, output caps, and destructive security tests. Do not enable automatic
execution of newly generated or repaired Python in the current worker.
