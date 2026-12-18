# Curated Pine compatibility cases

The [Awesome Pine Script](https://github.com/pAulseperformance/awesome-pinescript)
index points to real usage patterns worth testing. This pass uses the
killzone/pivot category for session-gated swing confirmation and its
official-resources section for the Pine language contracts. External scripts
are **not** copied into this repository. Our tests use original scripts and
deterministic synthetic bars, without data feeds or keys. The linked Strategies and Libraries categories also
inform the bracket-fill and version-pinned import suites.

- Confirm the rightmost equal high/low only after its right-side bars exist.
- Exercise the result as a session-filtered backtest, not just a plot.
- Implement [TradingView's rank correlation calculation](https://www.tradingview.com/support/solutions/43000765570-rank-correlation-index-rci/)
  with mean ranks for ties. Tests cover a flat series, missing values,
  a changing lookback, and an independently calculated tied sample.

Run the native cases and the optional independent PineTS comparison:

```sh
node --test tests/pine-curated-cases.test.cjs tests/pine-reversal-annotations.test.cjs
PINETS_MODULE=/absolute/path/to/standalone-pinets.mjs node scripts/audit/pine-curated-reference.mjs
PINETS_MODULE=/absolute/path/to/standalone-pinets.mjs node scripts/audit/pine-curated-broker-reference.mjs
PINETS_MODULE=/absolute/path/to/standalone-pinets.mjs node scripts/audit/pine-curated-library-reference.mjs
```

The pinned standalone PineTS 0.14.0 bundle matched all 7,284 comparable
values across the two pivot plots and RCI plot on 2,432 bars. The comparison
excludes the first four warm-up slots; it does not claim identical startup
or live-tick behavior. Seven separate order traces agree on reversal and
immediate-close priority, partial close, and attribution of stop, target
and trailing fills. Six version-pinned library plots match on 288 historical
outputs, including separate state and versions, immutable constants, and
namespace versus receiver method calls. All source, fixtures and data are offline. No upstream
runtime is included in AureumDesk's install or build.

## Array statistics and ranked extrema

The next engine candidate adds population/sample variance, standard deviation and covariance, plus Pine's zero-based `nth` argument to `array.min` and `array.max`. The regressions cover duplicates, missing samples, input validation and preservation of the original array. The uploaded PineTS 0.14.0 reference matched 240 values across 15 series in the independent local fixture; that reference is not native TradingView execution.
