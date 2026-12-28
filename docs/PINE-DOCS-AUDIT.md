# TradingView Pine documentation audit

This is a runtime compatibility checklist, not a percent-complete estimate.
A documented expectation exercised by a synthetic fixture is not a native
TradingView match. For fills and plots, compare authorized exports with the
same source, chart feed, chart settings, timeframe, and warm-up window. See
[Pine conformance](PINE-CONFORMANCE.md).

Use the [manual inventory](PINE-MANUAL.md) to select the next unchecked rule. Record the source, reproduction, controls and remaining limits here.

| Area | Evidence and remaining work |
| --- | --- |
| [Operators](https://www.tradingview.com/pine-script-docs/language/operators/) | Regressions cover floored modulo with negative operands, modulo assignment, and relational versus equality precedence. Missing-value handling and full static type checking are separate. |
| [v6 migration](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) | Repeated named arguments now retain the first argument in v5 and are rejected in v6. Selected built-ins also check positional and named collisions. See the detailed cases below. Missing Boolean history returns false in v6 for tested variable, bar-state, parameter and expression paths; v5 retains na. v5 integer literal arithmetic now truncates division; v6, float literals, input and series arithmetic retain fractions. Qualifier inference through named declarations and calls is still open. |
| [Timeframes](https://www.tradingview.com/pine-script-docs/concepts/timeframes/) | Fixed chart metadata and seconds conversion are tested in the bundled worker. pine-timeframe-metadata.test.cjs covers calendar-month round trips and monthly request contexts. Tick feed behavior remains open. |
| [Execution model](https://www.tradingview.com/pine-script-docs/language/execution-model/) | Historical fill and deterministic indicator-replay fixtures exist; native realtime strategy and order traces remain open. |
| [Strategy orders and risk](https://www.tradingview.com/pine-script-docs/concepts/strategies/) | The historical OHLC tests cover same-tick price entries and selected constant and input-based risk rules inside branches. Intrabar risk timing remains open. |
| [Other data and timeframes](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/) | Existing fixtures cover selected confirmed higher-timeframe and lower-timeframe expressions. Arbitrary nested requests and unsupported data feeds remain open. |
| [Libraries](https://www.tradingview.com/pine-script-docs/concepts/libraries/), [collections](https://www.tradingview.com/pine-script-docs/language/arrays/), [visuals](https://www.tradingview.com/pine-script-docs/visuals/overview/), [alerts](https://www.tradingview.com/pine-script-docs/concepts/alerts/) | Audit by feature and supported data path; do not infer coverage from the categories above. |

## v5 to v6 migration, rule by rule

These checks use the [migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) and the [plot signature](https://www.tradingview.com/pine-script-docs/visuals/plots/). Test names below refer to files in tests/. A passing local case establishes only the stated behavior.

### Repeated parameters

Before the fix, nine v6 examples supplied the same slot by position and name without the required diagnostic. A v5 plot also used the last color. In pine-mixed-arguments.test.cjs the parser now reports the conflicting parameter and line before execution, even inside an inactive branch. Each v6 case runs in both strict and editor modes.

| Call | Parameter checked |
| --- | --- |
| plot | color |
| ta.sma | length |
| math.pow | exponent |
| array.get | index |
| request.security | timeframe |
| strategy.entry | qty |
| strategy.exit | qty_percent and stop |
| strategy.close | immediately |

Controls verify the v5 positional color, valid mixed calls and the one-argument ta.highest overload. The parser uses known names and positions. Full overload selection, method receivers, user-defined signatures and v5 warning display still need separate checks.

### Visual parameters

In pine-visual-migration.test.cjs, twelve cases failed before the fix. The positive control passed throughout.

- v6 rejects transp on bgcolor, fill, plot, plotarrow, plotchar and plotshape. The error suggests color.new(). The named transp parameter on color.new itself remains valid.
- For plot and hline, v6 rejects zero and negative literal widths even in inactive branches. Input-derived widths are checked during execution. Full compile-time analysis of computed expressions remains open.
- v5 editor output clamps the tested zero widths to one. The v5 transp case checks acceptance only. It does not check rendered opacity.

### Related evidence and next checks

| Rule | Evidence or next check |
| --- | --- |
| Dynamic requests | Compare nested requests with dynamic requests disabled and enabled. |
| Boolean casting | See CE10101 below. Static inference for arbitrary expressions remains open. |
| Boolean history | pine-bool-history.test.cjs covers selected missing history. Check all na-producing paths separately. |
| Unique types | Check na and missing switch defaults for plot styles. |
| Constant division | pine-const-division.test.cjs covers literal arithmetic. Check qualifiers through named expressions. |
| Mutable qualifiers | Check reassigned lengths passed to ta.ema. |
| Colors | Compare version-specific color values and default label text. |
| Removed when | pine-version-semantics.test.cjs checks the inactive strategy case. |
| Margin | pine-margin.test.cjs covers explicit settings. Compare omitted defaults in v5 and v6 separately. |
| Order trimming | Exercise the order limit and check the first accessible trade index. |
| Exit pairs | Compare absolute and relative stop, limit and trailing activation levels in both directions. |
| History | pine-version-semantics.test.cjs and pine-object-history.test.cjs cover literal and object cases. |
| Timeframe multiplier | pine-timeframe-metadata.test.cjs covers daily and intraday examples. |
| Lazy conditions | pine-version-semantics.test.cjs checks rolling state and entry bars. |
| Series offsets | Compare constant, input, simple and series offsets. |
| Negative indices | pine-negative-array-index.test.cjs provides examples. Check each collection operation individually. |
| Loop bounds | pine-version-semantics.test.cjs covers mixed-version growing and shrinking bounds. |

### Boolean conditions and CE10101

Sources include [CE10101](https://www.tradingview.com/pine-script-docs/errors/CE10101/), [conditional structures](https://www.tradingview.com/pine-script-docs/language/conditional-structures/) and [explicit casts](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/).

- Before the change, eleven cases in pine-condition-types.test.cjs failed. A further test exposed missing pivot signals that never produced a number during the run.
- In v6 the parser rejects non-Boolean literals, arithmetic and direct pivot calls in conditions. This includes inactive branches. Computed values are checked when evaluated in both the interpreter and the optimized editor.
- Tests exercise if, else if, while, a switch without a selector, ternaries, logical operators, numeric variables, explicit casts, and mixed-version imports. A switch with a numeric selector still accepts numeric case values.
- The original numeric pivot drawing example in probes.txt still runs in v5. In v6 pine-tradingview-run.test.cjs expects the original to fail and runs the corrected missing-value check. Both high and low pivots are tested on short histories without a confirmed pivot.
- The local Chrome test checks the console message, navigation to line 3 and successful rerun after converting bar_index with bool().
- Partial coverage only. Values that remain missing at runtime can still have an unknown type. Static inference through variables, function returns, unexecuted branches and request contexts is incomplete. Check those paths and the separate restrictions on na(), nz() and fixnan() with Boolean arguments next.

### Boolean overloads of missing-value functions

The [v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#boolean-values-cannot-be-na) removes Boolean arguments from na(), nz() and fixnan(). See tests/pine-bool-overloads.test.cjs.

- Ten initial negative tests failed. Nine used inactive branches with a Boolean literal, comparison, logical expression, bar state, cast, nested na(), history or named replacement. The tenth passed a computed Boolean replacement to nz() with both available and missing numeric sources.
- The parser now checks recognizable Boolean expressions before branch selection. V6 nz() evaluates its replacement once per call to check computed values even when the source is available. The rolling ta.cum fixture checks the resulting state locally. Native confirmation of that sequence is still needed.
- Controls retain v5 Boolean history and verify v6 numeric named arguments. All focused examples run with the interpreter and both editor settings.
- Remaining work includes inferred variables in inactive branches, generic user functions, mixed-version imports and request contexts. Next check v6 Boolean defaults when if or switch returns no matching branch, including inferred assignments.

### Boolean defaults for unmatched branches

The [conditional structures manual](https://www.tradingview.com/pine-script-docs/language/conditional-structures/) and [v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#boolean-values-cannot-be-na) distinguish a missing numeric result from a Boolean result when no branch executes.

- Nine examples failed before the change. The parser now identifies Boolean results from the final expressions of branches, processing nested blocks first. Both execution paths return false for an unmatched v6 Boolean conditional without evaluating unused branches.
- Tests in pine-bool-conditional-defaults.test.cjs cover inferred assignments, reassignment, else if, both switch forms, multiline bodies, nested blocks, function returns and mixed-version libraries. Controls preserve explicit defaults, v5 missing values and v6 missing numeric results.
- In the synthetic strategy fixture the previous v6 runtime skipped the trade. After the fix the two-unit long enters on bar 1 at 101 and exits on bar 3 at 103, producing 4 before and after zero fees. The v5 control stays flat. This is a local expectation using unit point value and next-open fills. No native trade export was compared.
- Type inference is partial. Branches returning variable references, user-defined calls or tuples need further review. Next verify Boolean parameter returns and typed local declarations, including shadowing and missing history.

### Boolean branch returns across local scopes

The [function scope rules](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/) and [variable shadowing rules](https://www.tradingview.com/pine-script-docs/language/variable-declarations/) apply when deciding whether an unmatched v6 conditional returns false. See the Boolean defaults section above for the version rule.

- Eight new failures in pine-bool-conditional-defaults.test.cjs involved a typed parameter, parameter history, typed function and branch locals, an alias, an inner Boolean shadow, a prior conditional result and sibling branches. The parser now tracks names in declaration order and gives each block a separate scope.
- Numeric parameters, local declarations, switch arms and loop counters prevent an outer Boolean name from changing the missing numeric result. A v5 imported function preserves its missing value under a v6 caller. All checks use synthetic bars in three evaluator configurations.
- Remaining gaps include user-defined call results, generic parameters, tuple element types, and inferred Boolean names used by missing-value functions in skipped code. Next cover those inactive calls without treating shadowed numeric variables as Boolean.

### Boolean overloads in skipped expressions

The [v6 Boolean migration rule](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#boolean-values-cannot-be-na) also applies when code does not execute. The [scope and shadowing rules](https://www.tradingview.com/pine-script-docs/language/variable-declarations/) determine which declaration an identifier denotes.

- Ten new tests failed before the change. The parser now checks named variables supplied to na(), nz() and fixnan() using the types visible at the call site. It checks history, aliases, named replacements, typed parameters, switch expressions, else-if conditions, prior conditional results, loop bounds and nested calls without executing those branches.
- In pine-bool-overloads.test.cjs the negative cases check the diagnostic line in all three evaluator configurations. Positive cases preserve numeric arguments shadowing an outer Boolean in functions, loops and branches, sibling isolation and v5 compatibility.
- Open cases include inferred user-defined calls, untyped function parameters, tuple returns, default expressions and request data contexts. Next rotate to the documented v6 strategy.exit relative and absolute price pairs, starting with asymmetric long and short triggers on identical candles.

### Paired exit levels and partial reservations

The [v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) describes which member of a price pair takes effect. Both the [v5 strategies manual](https://www.tradingview.com/pine-script-docs/v5/concepts/strategies/) and [v6 strategies manual](https://www.tradingview.com/pine-script-docs/concepts/strategies/) give qty precedence over qty_percent in strategy.exit().

- In tests/pine-historical-path.test.cjs the existing pair selection passed the new tests for long and short limits, stops and trailing activation. A 0.5 tick size distinguishes ticks from prices. The absolute activation is outside the candle range while the relative activation is reached, so the v6 trail closes and the v5 position stays open.
- Four reproduced failures involved explicit qty and a dynamic zero qty_percent. Strict mode threw a quantity error and editor mode skipped the partial order, leaving all three units exposed. The fix evaluates both arguments and validates the selected quantity. With no explicit qty the zero-percent handling is unchanged.
- The synthetic long v6 example enters three at 100. One now exits at 103 and two stop at 96.5 for total P&L of -4 before fees. Previously the editor stopped all three at 96.5 for -10.5. The short case mirrors those distances.
- A further 128 seeded examples check per-fill entry and exit bars, sizes, prices, commissions and net P&L against independent quarter-tick calculations across versions, directions and evaluator modes. These checks use generated OHLC bars. No native TradingView trade export was compared.
- Next check paired exits across multiple entry fills with different prices and slippage, including FIFO and ANY allocation and remaining reservations after partial exits.

### Paired exits on separate lots with slippage

Sources include [closing positions and order groups](https://www.tradingview.com/pine-script-docs/concepts/strategies/) and the [v6 exit price pair change](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/). The manual establishes the order rules. Quantity precision here is an independent consistency check using supplied instrument metadata.

- In pine-paired-lots.test.cjs the 24-case matrix uses two fills at different prices, a one-tick slippage setting, a partial limit exit, a stop and a market close. It checks long and short trades, FIFO and ANY, v5 and v6, and three quantity scales. Expected rows include lot ID, entry and exit bars, prices, quantity, fee allocation and realized P&L.
- The 16 ordinary and tenth-unit examples passed before the fix. Eight stress cases at an artificial 0.00000000001 step failed. FIFO could skip the entire price exit, while ANY could erase the residual lot. A fixed cutoff also discarded legitimate quantities in three tests for reversals, OCA reduction and position caps.
- The affected paths now use the broker's quantity-dependent rounding tolerance, bounded by half the supplied step. This does not establish that any particular TradingView instrument supports the synthetic precision. No native export was compared.
- Next check price orders submitted on one tick that can exceed the pyramiding limit. Include staggered placement and simultaneous market orders as controls.

### Price entries submitted together

TradingView documents a [pyramiding exception](https://www.tradingview.com/pine-script-docs/concepts/strategies/#pyramiding) for multiple strategy.entry() price orders generated on one tick. The historical OHLC model now distinguishes orders submitted together from unrelated orders using the script execution that created them.

- Seven initial cases in pine-price-pyramiding.test.cjs lost the second entry. The new cases check limit, stop and stop-limit orders on both sides, with the farther order submitted first. They verify the entry IDs, execution bars, prices, sizes, close and P&L. Another case triggers the second limit on a later bar.
- Controls retain the cap for separate submissions and market entries. They cover separate fill recalculations on the same candle, an already full position, a partially used cap, OCA cancellation and position size limits.
- Tests use synthetic candles in strict and editor modes. The current manual documents the exception. Applying it to v5 is a shared broker assumption pending native comparison. Live ticks, modified pending IDs, staggered submission semantics and overlapping groups still need direct traces.
- Next examine strategy.risk rules declared inside conditional blocks and determine when they must start applying. Preserve the distinction between historical tick approximations and native realtime behavior.

### Risk command placement

The [v6](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) and [v5](https://www.tradingview.com/pine-script-docs/v5/concepts/strategies/#risk-management) manuals specify that risk commands apply regardless of their location. This pass addresses placement separately from how often limits are evaluated.

- Eight initial cases failed in pine-risk-placement.test.cjs. The runtime now registers standalone risk calls with self-contained literal, numeric arithmetic or strategy enum arguments during strategy setup. It leaves surrounding expressions and orders untouched.
- The six supported commands are checked against equivalent top-level controls in v5 and v6, in strict and editor modes. The fixtures cover skipped, delayed and nested branches. Each control also differs from the same strategy with no restriction.
- A synthetic position cap of two reduced a four-unit entry at 99 to two units. The close at 97 produced a loss of 4 instead of 8 with zero fees. Separate cases check an invalid limit's source line and a skipped runtime error.
- This is a local comparison. Loss and fill-count rules still use candle-close checks. Next check global constants and input settings used in conditional risk calls without evaluating unrelated stateful expressions. Repeated conflicting limits and native fill-event timing remain open.

### Input-based risk declarations

The [input manual](https://www.tradingview.com/pine-script-docs/concepts/inputs/) describes replaying the chart with the selected settings. The [risk rules](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) apply across script executions.

- Six new failing examples in pine-risk-placement.test.cjs covered global integer constants, bounded inputs, alias arithmetic, division, duplicate input titles and a Boolean switch controlling permitted direction. The selected input is read after its global declaration, preserving key order and value bounds. The direction example verifies that the same opposite entry closes a long or reverses it depending on the selected input.
- Additional controls cover a shadowing local, a reassigned size and a derived alias. Reassigned names are conservatively excluded from early registration even if a different local binding has the same name.
- The tests use local synthetic data. Direct inline input calls in skipped branches, generic input(), complex user functions and local constant propagation remain open. Next compare risk.max_intraday_filled_orders with repeated same-bar fills and end-of-session resets in the historical broker.

### Intraday filled-order cancellation

The [strategy risk section](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) describes order-event checks and session limits. The [older broker explanation](https://www.tradingview.com/pine-script-docs/v4/essential/strategies/#risk-management) distinguishes cancelling pending orders from sending a market order to liquidate.

- Six new examples in pine-order-count.test.cjs failed initially. With a limit of two the historical broker filled all three staggered price entries on one bar in either direction, with and without recalculation. A second target could execute after a partial fill exhausted the allowance. Close processing could also carry excess exposure into a new session.
- The historical OHLC path now cancels pending entries and price exits at the fill ceiling and discards new orders from the associated recalculation. Orders filled during closing processing also trigger cancellation and queue a market close. A session transition resets the count. The count check operates independently of point value in v5 and v6.
- The local fixtures use distinct triggers and a simulated session change. The ceiling remains inclusive. Native comparisons are needed for simultaneous orders at one price and exact risk liquidation timing. The regular historical path still schedules forced closure during the candle-close risk pass. Drawdown and loss rules remain close-based.
- Next check same-bar forced liquidation against available reference evidence, and review intraday maximum loss against the session equity peak, including gap and reset cases.

### Percentage intraday loss

The [language reference](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_intraday_loss) bases percentage loss on maximum intraday equity. The [risk manual](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) describes session limits, cancellation and liquidation.

- Eight initial cases and an additional pending-order test failed in pine-intraday-peak.test.cjs. The runtime now tracks the highest marked equity sampled during the session, latches a breach even after a recovery and cancels pending entries and price exits at observed historical prices. A nonpositive equity sample under this rule stops subsequent sessions too.
- In the synthetic example equity rises from 100 to 120. A retracement to 109 leaves the strategy running, while 108 reaches the 10% limit despite remaining above the initial balance. Tests cover both directions, v5 and v6, a new session, opening gaps, reentry and percentage versus cash validation.
- The new session uses the first sampled equity as its baseline. This gap convention and the exact execution order of a simultaneous price trigger and risk breach still need native comparison. Historical checks use observed OHLC path points, not interpolated threshold prices. Forced market liquidation remains scheduled at the regular risk pass. No native same-bar liquidation trace was available in the local fixtures.
- Next review the cash limit baseline and percentage boundary values against the reference, then test intraday samples supplied by the bar magnifier. Exact liquidation timing remains open.

### Cash intraday loss and magnified paths

The [language reference](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_intraday_loss) requires a limit type and gives a percentage range of 0 through 100. Its cash example compares prices with the opening price. The [strategy manual](https://www.tradingview.com/pine-script-docs/concepts/strategies/) describes risk checks at order events and the use of lower candles by Bar Magnifier.

- Five new cases failed before the change. The historical OHLC path now checks cash losses at sampled prices and remembers a breach through a subsequent recovery. Only the percentage rule permanently stops the strategy for nonpositive equity. The non-OHLC cash mode retains its prior close-based behavior.
- The new tests in pine-intraday-peak.test.cjs cover both trade directions, cash versus percentage settings, invalid and omitted types, percentage bounds and an overnight gap. In the magnifier examples, identical three-minute candles contain different one-minute paths. A fall to 89 before a buy stop at 105 does not trigger a loss. The same fall after entry trips either limit.
- Opening marked equity as the cash reference is a modeling assumption based on the example. Native gap behavior, treatment of gains before a cash loss, the trading effect of zero percent and the exact liquidation tick need direct reference traces. Only acceptance of zero is checked here.
- Next review the corresponding max_drawdown type and range checks, including interaction with cash and percentage intraday rules. Keep explicit lower-timeframe samples separate from inferred OHLC order.

### Strategy-wide drawdown limits

The [language reference](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_drawdown) requires a cash or percentage type and permits percentages from 0 to 100. The [strategy manual](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) distinguishes the permanent drawdown stop from a session-only halt.

- Twelve new cases initially failed in pine-risk-drawdown.test.cjs. They cover invalid and missing types, range diagnostics, accepted bounds, recoveries after a threshold breach in either direction, cancellation of a pending entry, simultaneous intraday and permanent stops, and retracement from a profitable high. The short control uses a same-direction retry so a normal reversal cannot be mistaken for liquidation.
- A separate magnifier test supplies two one-minute histories with identical two-minute candles. A low before the buy stop leaves the position open. The same low after the buy stop triggers the rule.
- The historical path samples marked equity while the position is held. A strategy-wide halt persists after the day changes. The model still requests forced closure during the regular risk pass. Simultaneous events, marked versus realized highs, slippage at liquidation and the precise native fill tick require direct comparison. The percentage zero test checks acceptance only.
- Next check repeated limits of the same type and order-independent enforcement of the stricter rule. Also review count parameters and their optional alert messages.

### Multiple risk limits and count arguments

The [current strategy manual](https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management) permits combinations of rules. The [earlier strategy manual](https://www.tradingview.com/pine-script-docs/v4/essential/strategies/#risk-management) describes triggering the strictest applicable rule. The [language reference](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_intraday_filled_orders) specifies integer counts and optional string messages.

- Twelve new examples first failed in pine-risk-placement.test.cjs. Tests now compare each pair in both orders with a single stricter rule across v5 and v6, in strict and editor modes. Separate position caps coexist while a changing value at the same call site still raises an error.
- Drawdown and session-loss checks keep the lowest cash and percentage thresholds separately. In pine-risk-drawdown.test.cjs a 10% limit wins against a cash limit of 15 at peak equity 100. At peak equity 200 the cash limit wins.
- Fractional count values, duplicate count bindings and non-string messages now produce diagnostics. The runtime checks the evaluated value, so integer-valued floats and a missing value used as a message still need static type review. No external alert was sent or tested. The editor help describes the current simulation timing.
- Native comparisons remain open. Next rotate to multi-timeframe requests, checking gaps and lookahead at the end of partial higher-timeframe bars and their impact on trade timing.

### Higher-timeframe gaps on supplied markets

The [other timeframes manual](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/) describes filling historical gaps with confirmed values and publishing offset lookahead expressions at the start of a new source period.

- Four failures in pine-htf-source-gap.test.cjs exposed a disagreement between the strict preparation path and the editor on a 15-minute chart with a missing hourly source candle. The strict path now carries confirmed values through missing periods by default. With gaps enabled, only a new observation produces a value. The tuple regression in pine-htf-tuples.test.cjs now checks both modes explicitly.
- For a previous-bar request the release time comes from the next observed source opening. A partial final source candle contributes only its timestamp. Mutating its high and close does not change any historical output. Without that opening, the offset does not advance.
- In the synthetic cross-market strategy the strict path entered at chart index 9 instead of 13. Both local paths now enter at 113 on index 13 and exit at 115 on index 15 for a two-unit gain of 4 instead of 12. Tests cover v5 and v6. No native export was compared.
- A missing provider row and a closed market are indistinguishable from these inputs. This pass assumes supplied opening times describe actual available bars. Lower-timeframe behavior is unchanged. Next inspect same-timeframe cross-market gaps and the handling of partial sessions with explicit closing times.

### Same-timeframe gaps and explicit session closes

- Reviewed [historical request gaps and intrabars](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/) and [short final session bars](https://www.tradingview.com/pine-script-docs/concepts/time/). Five failures exposed same-timeframe gaps and incorrect confirmation times in strict comparison mode. The strict and editor paths now agree on the supplied fixtures. Default merging carries the latest confirmed value across missing foreign bars. Sparse merging leaves empty bars blank. Previous values advance on observed openings.
- External requests use explicit end times in seconds when available, otherwise the nominal duration. An hourly source opening at 3600 and closing at 5400 releases then. A chart candle ending at 6900 cannot see the foreign close at 7200. Tests include truncated histories and invalid source end times in strict mode.
- A sixth failure showed lower-timeframe arrays including five values totaling 540 before all were confirmed. The short chart bar now receives two totaling 213, or three totaling 321 when the third explicitly closes at 450. Scalar selection also respects the cutoff.
- The synthetic v5 and v6 strategy signals at index 8, buys three at 109 on index 9 and exits at 112 on index 12 for a gain of 9 in both paths. All 896 local Pine tests passed with scale stress enabled. Local Chrome checked 24 desktop and 24 mobile drafts with mocked services. No native TradingView trade export was compared.
- Next inspect incomplete higher periods aggregated from same-market chart bars at session end, including explicit closing times and missing chart rows.

### Same-market intraday aggregation at a short session close

- Reviewed [session-aligned closing times](https://www.tradingview.com/pine-script-docs/concepts/time/) and [historical confirmation and gaps](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/). In four failing v5 and v6 cases, both local paths returned an empty hourly OHLC tuple on the last shortened 15-minute candle. With an explicit close at 4800 seconds and the next session opening at 10800, the 3600 bucket now publishes [104, 106, 103, 105] at 4800. The previous-hour request changes from 103 to 105 on the next session's first bar.
- The synthetic short order now sells two at 112 on index 6 and covers at 114 on index 8 for a loss of 4. A truncated history with a regular 15-minute close stays unconfirmed. Changing a later close from 107 to 999 in the same bucket does not reveal it early. A short chart bar alone cannot confirm a daily request. All 903 local tests passed with scale stress. No native export was available for this comparison.
- A shortened final candle is treated as session-end evidence only for intraday groups. This assumes the supplied end is final. A normal-length final constituent followed by a break requires separate session metadata. Strict preparation still skips a bucket missing a middle candle, whereas the editor aggregates available observations. A feed omission cannot be distinguished from no trading on that interval here.
- Next review session-aligned starts when the market opens off the hour and how session information reaches both request paths. Verify that higher-timeframe timestamps and previous values follow the same boundaries.
