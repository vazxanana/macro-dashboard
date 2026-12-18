# Pine version behavior and simulated object replay

Two scripts with identical logical conditions can signal on different bars
if one is v5 and one is v6. The official [v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/)
specifies eager versus short-circuit logical evaluation, explicit timeframe
multipliers, and removal of named strategy `when` arguments. The compiler
records explicit version behavior per module, so a version-pinned v5
function preserves its operand evaluation when called by a v6 script.
Unversioned scripts retain Astraea's existing fallback behavior.
The built desktop editor exercise verifies different first simulated fills
for a rolling expression and that invalid v6 `when` use is reported before
simulation. This does not claim parity for all Pine version/type rules.

The [Objects guide](https://www.tradingview.com/pine-script-docs/language/objects/)
distinguishes ordinary fields from scalar `varip` fields. Astraea's explicit
candle-update indicator replay now uses that distinction. It rolls ordinary
fields back before the next update, keeps scalar `varip` values, and preserves
object identity for aliases. Tests include nested references, copies, closing
commits and the browser-exported engine. The fixture is synthetic; this is
not live feed or realtime strategy support.

After building `out/`, run with Playwright available:

```sh
node --test tests/pine-version-semantics.test.cjs tests/pine-realtime-indicator.test.cjs
node scripts/audit/astraea-curated-strategy.cjs
node scripts/audit/pine-realtime.cjs
```

Higher-timeframe requests now also accept bounded regular tuples and fully
offset historical tuples for exact supported comparison markets. All tuple
fields share the same candle context. The tests compare the same historical
prefix against later data and future-price mutations, including missing
comparison groups. An unavailable market or unoffset lookahead is not
silently substituted.
