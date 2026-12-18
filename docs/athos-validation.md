# Athos validation and operator setup

The tester provider API keys are Worker secrets, not frontend variables. Configure
one model per enabled provider using `TESTER_GEMINI_MODEL`,
`TESTER_NVIDIA_MODEL`, `TESTER_OPENROUTER_MODEL`, `TESTER_REQUESTY_MODEL`.
The keys are `TESTER_GEMINI_API_KEY`, `testernvidia`, `testeropenrouter`,
and `testerrequesty`. Model IDs and current prices must be checked against the
provider account. Do not put credentials in GitHub or prompt text.

Astraea permits approved hosted paid routes only. For Gemini, verify in
Google AI Studio that the existing key belongs to a billing-enabled Paid
Services project and that the exact stable text model is available to that
project. [Gemini's product terms](https://aistudio.google.com/docs/terms#use-restrictions)
require Paid Services for API clients made available to users in the UK, EEA,
or Switzerland. Do not activate billing or place an inference request just
to check the tier. A key, model name, or available free quota is not evidence
of Paid Services.

For each approved provider, set both `TESTER_<PROVIDER>_MODEL` and
`TESTER_<PROVIDER>_PAID_MODEL` to that exact model ID. Set
`TESTER_<PROVIDER>_USD_PER_MTOK_IN` and `..._OUT` to the verified finite,
nonnegative rates, with at least one rate above zero. For Gemini the prefix
is `TESTER_GEMINI`; the Developer API endpoint is fixed in source. For
Gemini-only routing, use `TESTER_AI_PROVIDER=gemini` (no fallback); when
the credit fence is enabled, include `gemini` in
`TESTER_AI_FUNDED_ROUTES` and set the shared limits documented in [LLM
operations](llm.md#astraea-shared-credit-reservations-cloudflare).

The default local estimated allowance is $0.10/day, $1/month, and 50
calls/day. It is not Google's quota or a provider billing cap. Require the
shared credit fence for an atomic cross-Worker reservation limit, and apply
provider-side limits too. Keep `TESTER_AI=off` until the project, model,
pricing and allowance are verified. No local or free generative fallback is
enabled. Authenticated `aiStatus` reports configuration only; it performs
no network check and does not verify key access, tier, balance, or live
inference. A separately authorized synthetic call is required for the last
of those checks.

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

## Release-candidate checks (17 December 2026)

The Cloudflare response for the existing Python worker now carries its own
restricted CSP. Real Chromium checks a denied application-origin fetch,
50,000-candle execution, timeout and cancellation. The pinned CDN and
same-origin storage remain accessible; this is defense in depth only.
The initial opaque-origin blob module experiment failed to start in Chromium.
The replacement `node scripts/athos-opaque-runtime.cjs` tests a dedicated
cross-origin frame and module worker on separate loopback hosts, seeded
application IndexedDB/CacheStorage and cookie isolation, blocked
application-origin fetch, then actual Pyodide signals. It is not yet wired
into the app. Production requires a separately controlled origin that never
serves application cookies, credentials, API routes or private storage. A passing prototype is not a
claim of production isolation or a hard memory limit. The CDN is still
allowlisted; use a separate no-credentials, network-disabled execution
service before allowing unattended untrusted code.

From a trusted local environment with separately budget-capped test
credentials and model variables already configured, run:
`ATHOS_LIVE_PROBE=yes node scripts/athos-live-provider-probe.cjs`.
The script uses synthetic prompts and an ephemeral ledger, tests each
configured endpoint, and injects a synthetic HTTP 429 on the primary
before making a real secondary request. It does not prove live provider
rate-limit behavior, or the deployed Worker configuration. Do not copy
production credentials into GitHub or log them.

For external parity, run
`node scripts/athos-platform-parity.cjs aureum.json tradingview.json ctrader.json`.
Each document contains platform, candlesSha256, strategySha256, settings
(symbol, timeframe, timezone, from, to, initialBalance, commission, spread,
slippage, fillModel, currency, positionSizing), and trades (entryTime,
exitTime in UTC epoch milliseconds, side long/short, entryPrice, exitPrice,
quantity, netPnl). Hash the independently normalized shared candle file and
strategy specification. Match trade chronology, fill rules and units
before comparing. Do not use generated reference exports as evidence.
The comparator checks matching metadata, fills, quantity and PnL;
external platform execution still requires genuine reference results.
