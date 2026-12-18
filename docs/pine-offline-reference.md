# Astraea offline Pine comparison

These checks compare independent outputs, not implementations. The PineTS
reference is run separately, never imported into AureumDesk, bundled,
deployed, or made a package dependency. Both comparison scripts use fixed
synthetic OHLCV and original scripts. They do not use customer scripts,
production accounts, data providers, or keys. TradingView's published
semantics take precedence when the independent engine diverges.

From the AureumDesk repository, with a separately built PineTS 0.14.0 bundle:

```sh
export PINETS_MODULE=/absolute/path/to/standalone-pinets.mjs
node scripts/audit/pine-offline-reference.cjs
node scripts/audit/pine-offline-broker-reference.mjs
node scripts/audit/pine-offline-request-reference.mjs
node --test tests/pine-string-tools.test.cjs tests/pine-broker-exposure.test.cjs tests/pine-merge-options.test.cjs
```

Initial comparison on the same 14 Pine string/indicator fixtures:
Astraea passed 6 before the changes. It now meets the documented or
independently calculated expectation on all 14, with 13 exact matches to
PineTS across the 23 completed bars compared. PineTS 0.14.0 diverges on
`str.replace("aaa", "aa", "Q", 1)`; TradingView documents non-overlapping
matches, so the expected result is unchanged `"aaa"`.
See [TradingView Strings](https://www.tradingview.com/pine-script-docs/concepts/strings/).

The independent broker check also matches three peak-exposure and four
conditional-cancellation traces. The timeframe comparison matches all 72
confirmed historical slots across the two gap modes. Native tests guard confirmation-only HTF
gap modes, explicit opt-in lookahead only for supported offset expressions,
and distinct same-market / external-market feeds.

This is not universal Pine parity. Realtime bars, historical intrabar
semantics outside the tested traces, restricted or missing external data,
arbitrary import graphs, and unsupported language features need their own
frozen fixtures or independent goldens. Compare identical candles,
timezone, sessions, fees, tick size, and fill model before drawing a
conclusion from a different platform's trade output.
