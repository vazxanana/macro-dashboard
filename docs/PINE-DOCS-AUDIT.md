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

### Intraday alignment when the session opens off the UTC interval grid

- Reviewed [session-aligned bars](https://www.tradingview.com/pine-script-docs/concepts/time/) and [confirmed request merging](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/). The separate reference links for [time](https://www.tradingview.com/pine-script-reference/v6/#fun_time) and [time_close](https://www.tradingview.com/pine-script-reference/v6/#fun_time_close) returned the dynamic reference shell. Their overloads still need individual review.
- Before the fix a January 09:30 New York equity fixture began its hourly interval at 09:00. A 17:00 New York FX session began its 45-minute interval at 16:45. Both intervals divide a full day evenly, so the prior code used UTC boundaries. Open-script aggregation now uses the supplied session anchor when the grids differ.
- In pine-request-context.test.cjs the equity fixture enters two at 104 on index 4 and exits at 106 on index 6 for +4. The FX and UTC crypto fixtures enter at 103 on index 3 and exit at 106 for +6. Winter and summer v5/v6 runs check opening and closing timestamps, change flags, sparse closes and previous values. All 906 local Pine tests passed with scale stress. No native trade export was compared.
- The equity case supplies a fractional New York dayOpen directly. Automatic equity calendars, holidays, DST transition sessions and other zones remain open. Strict prepare has no session argument and still uses UTC alignment. Next trace its callers and test how session metadata can be supplied without changing default UTC behavior. Continue the separate reference review and manual inventory.

### Strict session metadata and confirmed trade timing

- Reviewed [session anchoring](https://www.tradingview.com/pine-script-docs/concepts/time/) and [historical request merging](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/). Strict preparation dropped the first hourly equity tuple and misaligned FX in two failing worker cases. It now shares the editor session-start calculation for same-market intraday requests when given New York metadata. Worker, chart, tester and conformance callers forward available options. Preflight still uses synthetic UTC bars.
- In pine-session-prepare.test.cjs, each v5/v6 winter and summer case checks 60 timestamps, sparse closes and previous closes in both modes. Three units enter at index 4 for the hourly stock fixture or 3 for FX and UTC and exit at 8 for gains of 12 or 15 respectively. Off-grid chart input still fails. All 910 Pine tests passed with stress enabled. These are source-level worker tests, without a deployed bundle or native TradingView export.
- Explicit metadata is required for the synthetic equity. Foreign feeds, missing exchange calendars and DST changes within a session remain open. Next compare time_close against time_close(timeframe.period) on explicitly shortened candles, including historical offsets. See the rule checklist in PINE-MANUAL.md.

### Chart closing timestamps and historical offsets

- The [Time manual](https://www.tradingview.com/pine-script-docs/concepts/time/#calculating-timestamps-at-bar-offsets) describes applying the chart offset before the requested interval offset. Reviewed its two function signatures and shortened final session example. The reference links and local cases are tracked separately in PINE-MANUAL.md.
- Six initial failures in pine-time-offsets.test.cjs exposed nominal close 5400 instead of supplied 4800, ignored strict offsets and clock subtraction across a session break. Matching intervals now use observed candle times and explicit ends. An offset before available history returns na. A synthetic short enters two at index 6 and closes at 8 for a loss of 4 in both v5 and v6.
- Two additional failures showed acceptance of out-of-range offsets. The local guards enforce integers from -500 to 5000 for both parameters. Diagnostic wording is local. All eight focused tests and 918 full Pine tests passed with stress enabled. No direct TradingView comparison.
- Next address requested intervals different from the chart. The editor still caps stepping at 500 for positive timeframe offsets, and strict mode does not apply the second offset for other intervals. Verify efficient historical stepping and session gaps. Future calendar projections, custom sessions, na offsets and exact version availability remain open.

### Higher-timeframe timestamp offsets

- Reviewed [the two offset stages](https://www.tradingview.com/pine-script-docs/concepts/time/#calculating-timestamps-at-bar-offsets) and the [release notes](https://www.tradingview.com/pine-script-docs/release-notes/) for timeframe_bars_back. Four initial failures showed strict UTC mode ignored requested offsets and editor mode traversed empty clock periods or capped historical offsets at 500.
- Both paths now count higher periods observed through the selected chart bar. The bounded cache builds incrementally. A late first lookup exposed a separate indicator-length error when indexing 10003 chart bars. Index construction now charges the execution budget directly. Coverage includes 501 and 5000 historical periods, insufficient history, a two-period UTC projection and seed 298325 with varying offsets across 350 candidate hours.
- In the synthetic skipped-hour strategy, the prior candle opened at 3600 and closed at 4800. Recognizing that short session led to a three-unit long at 107 on index 7 and exit at 109 on index 9 for +6. All 14 focused and 924 full local Pine tests passed with stress enabled. No native export verified the synthetic calendar assumptions.
- Missing provider rows still look like session closures. Strict non-UTC contexts, projected exchange calendars and history preceding the chart remain open. Next inspect lower-interval offsets and positional session forms with and without timezone arguments, including session clipping and version availability.

### Explicit session offsets and clipped lower intervals

- Read both signatures in [Time](https://www.tradingview.com/pine-script-docs/concepts/time/) and the intraday representations in [Sessions](https://www.tradingview.com/pine-script-docs/concepts/sessions/). Twelve failing tests exposed numeric third arguments being read as time zones, missing requested offsets and empty sessions overriding the chart schedule.
- An empty session now follows the chart, including a supplied ten-minute final candle. Explicit intraday ranges apply the chart offset first, then the requested period offset within the selected range. On a 30-minute chart, the last hourly slot ends at 11:30 and a separate quarter-hour fixture ends at 11:10. Tests cover v5/v6 chart offsets, both v6 positional forms, named offsets, overnight Anchorage day masks, invalid bounds and fractional offsets.
- All 16 focused and 940 full local tests passed with stress enabled. Local Chrome passed 24 desktop and 24 mobile editor drafts against mocked services. No native TradingView traces were compared. Returning na for an offset outside the selected range needs verification on split sessions.
- Next review comma-separated session ranges, weekday-only strings and 24x7 syntax, including strict mode. Revisit daily session offsets, named sessions and version availability separately.

### Versioned session defaults and weekday masks

- Read [v4 sessions](https://www.tradingview.com/pine-script-docs/v4/essential/sessions-and-time-functions/), [the v5 migration rule](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-5/), [time-based sessions](https://www.tradingview.com/pine-script-docs/concepts/sessions/) and [day-only masks](https://www.tradingview.com/pine-script-docs/concepts/time/). Five failures showed weekend inclusion under v4 and strict rejection of :23456.
- Default session days now resolve before caching using the call's Pine version. Explicit masks override defaults and 24x7 still covers all seven days in v4. Both paths agree on two Friday ranges separated by a break and the clipped final half-hour in each. Strict mode rejects invalid masks, clock minutes and empty range segments.
- A synthetic Saturday signal incorrectly entered a three-unit long in v4. It now produces no v4 trade. In v5 and v6 the position opens at 102 on index 2 and closes at 104 on index 4 for +6. All 17 focused and 957 full local tests passed with stress enabled. No native export was compared.
- Next check input.session defaults and overrides, validation of selectable hours and composition with separate day masks. Remaining session issues include named sessions, explicit daily offsets and offsets across split ranges.

### Session inputs, saved hours and day selection

- Reviewed the [session input example and options rules](https://www.tradingview.com/pine-script-docs/concepts/inputs/) and [time-based session defaults](https://www.tradingview.com/pine-script-docs/concepts/sessions/). The [input.session reference](https://www.tradingview.com/pine-script-reference/v6/#fun_input.session) returned the dynamic shell. Exact native validation remains open.
- Eight initial failures in pine-input-session.test.cjs showed that a saved hours-only edit lost the weekday mask, valid overrides hid broken defaults, and invalid choices could reach the editor. Both local paths now validate declarations and selected sessions. The default day suffix survives clock-only edits. Dropdown choices replace the whole value. Separate day strings remain available for user-controlled days.
- On synthetic Friday-to-Friday candles, changing a weekday input to 10:00–11:00 no longer enables a Saturday entry. Selecting weekend days separately opens two units at 102 on index 2 and closes at 105 on index 5 for +6 under v5 and v6. All 21 focused chart and session tests and 971 full Pine tests passed with stress enabled. No native export was compared.
- Next check input metadata in the editor, including positional tooltip, inline and group arguments and active input dependencies. Revisit explicit day-changing overrides, empty defaults, named sessions and daily offsets separately.

### Input settings metadata and active dependencies

- Reviewed [Inputs](https://www.tradingview.com/pine-script-docs/concepts/inputs/) including numeric signatures, incompatible options and bounds, tooltip, inline, group and active. Five runtime tests and a signed-out local Chrome settings check failed before the fix. Positional numeric bounds now reach calculations and controls, positional layout arguments reach settings, and mixed range/choice declarations produce an error.
- The settings dialog evaluates saved selections, disables inactive controls and refreshes dependencies on changes. Stored values remain available to calculations. Chrome confirmed Period starts disabled, has a step of 2 and a tooltip, then becomes editable after selecting High. A v5/v6 numeric fixture clamps 12 to 9 and adds the selected 0.25.
- All 990 local Pine and chart integration tests passed with stress enabled. Mocked Chrome checked 24 desktop and 24 mobile drafts. No TradingView UI or native script outputs were compared.
- Next check omitted versus empty input titles, stable saved settings keys and the last tooltip on shared inline rows. Revisit active qualifiers, version boundaries, reciprocal numeric overloads, nonnumeric positional signatures and other settings surfaces.

### Settings captions and inline tooltip precedence

- Reviewed [title, tooltip, inline and group](https://www.tradingview.com/pine-script-docs/concepts/inputs/#input-parameters). Four v5/v6 runtime cases failed and the Chrome settings fixture showed an empty caption for fastLength. Omitted titles now show the variable name and explicit empty titles stay visually blank. Duplicate titles have distinct storage keys and identical visible text. The existing Input 1 and Input 3 overrides still calculate 51 with the two repeated-title overrides.
- The rightmost field on a contiguous inline row now carries the last supplied tooltip, even if an earlier field supplied it. The Chrome fixture verifies a single title attribute across three controls and a separate blank caption. Native help icon presentation, explicit empty tooltip overrides and noncontiguous inline grouping remain open.
- All 994 local Pine and chart integration tests passed with stress enabled. Mocked Chrome checked 24 desktop and 24 mobile drafts. No TradingView settings trace was compared. Next review the input active parameter's version and type qualifiers, including attempts to use a series condition. Check other metadata surfaces and nonnumeric overloads separately.

### Active input qualifiers and version boundaries

- Checked [Inputs](https://www.tradingview.com/pine-script-docs/concepts/inputs/), [qualifier order](https://www.tradingview.com/pine-script-docs/language/type-system/), [July 2025 release notes](https://www.tradingview.com/pine-script-docs/release-notes/) and [v5 input signatures](https://www.tradingview.com/pine-script-docs/v5/concepts/inputs/). Three failures showed series flags were accepted on both paths and enum activity metadata was absent.
- Input activity checks now reject selected simple and series dependencies before execution, including price comparisons in unreachable branches, aliases, history, input.source, TA results and explicit simple or series declarations. Input-only comparisons and combinations still work. Explicit v5 rejects active. Named enum activity now uses the same boolean value validation as numeric controls.
- All 12 focused checks and 997 local Pine and chart tests passed with stress enabled. Native compiler comparison remains open. This pass only identifies known dependencies. User-defined function returns, nested input arguments, tuple bindings, branch reassignments and imported names still need full qualifier inference.
- Next inspect enum input choices, ordering, declared titles and overrides in the editor. Revisit nonnumeric positional arguments and metadata in the remaining input forms.

### Enum input choices and saved settings

- Reviewed [enum input behavior](https://www.tradingview.com/pine-script-docs/concepts/inputs/#enum-input) and [enum identity](https://www.tradingview.com/pine-script-docs/language/enums/). Eight tests and a Chrome settings check failed before the fix. The dropdown exposed all members in declaration order even when the script supplied a restricted, reordered list.
- Both local paths now validate default membership and reject mixed enum types, even when titles match. Named and positional lists preserve order. With no list, all members appear and an untitled member uses its identifier. A stale selection outside the list falls back to the declared default.
- In both v5 and v6 synthetic strategies, choosing Short only sells two at 103 on index 3 and covers at 106 on index 6 for -6. A stale flat setting now selects the listed default long for +6. An unrestricted flat selection still produces no trade.
- All 20 focused tests and 1005 full local Pine and chart tests passed with stress enabled. Mocked Chrome checked 48 drafts and verified dropdown choices, selection and tooltip. No direct TradingView output was compared.
- Next assess invalid comparisons between distinct enum types, field titles from constant expressions, and namespace collisions. Imported enum inputs and duplicate title persistence remain open.

### Enum comparisons, titles and built-in names

- Reviewed [Enums](https://www.tradingview.com/pine-script-docs/language/enums/) on distinct member types, constant titles and namespace shadowing. Twelve failing cases covered v5 and v6 in both evaluation modes. The parser now accepts earlier string constants and concatenations for titles, rejects dynamic ticker titles, and rejects selected built-in names while allowing case-distinct Syminfo.
- Evaluated comparisons and switch selectors reject members of different enums. Two older fixtures expected false when comparing unrelated enums with equal titles, including separate versions of an imported library. Updated each to expect a line-specific error and retained independent positive assertions for matching members and library behavior.
- All 1017 local Pine and chart tests passed with scale stress. No native compiler trace was available. These runtime checks do not cover unreachable comparisons, mixed enum assignments, all constant string expressions or every reserved name.
- Next inspect enum assignments and conditional selection, including typed declarations, mixed branches and imported enum inputs. Check native diagnostics separately.

### Enum bindings across conditional branches and imports

- Reviewed [distinct enum types](https://www.tradingview.com/pine-script-docs/language/enums/), [variable type inference](https://www.tradingview.com/pine-script-docs/language/variable-declarations/) and [conditional structures](https://www.tradingview.com/pine-script-docs/language/conditional-structures/). Nine failing cases initially accepted mismatched enum declarations, mixed branches or incompatible assignments.
- A check after library linking now follows known enum members through declarations, aliases, history references, input.enum and assigned ternary, if and switch expressions. It rejects known incompatible reassignments even inside a false branch. Local shadowing remains legal. Matching v5 and v6 branches produce alternating 0 and 1 across six bars in both execution paths.
- A v6 fixture with two separately imported versions selects Sell from the first library and rejects binding that member to the second version's type. All 21 focused and 1026 local Pine and chart integration tests passed with stress enabled. Native TradingView compiler output was unavailable.
- Next inspect enum arguments and return types in user-defined functions. Tuple destructuring, collections, arbitrary nested expressions, branch-local inference and invalid primitive assignments remain incomplete.

### Enum arguments and user-defined function returns

- Reviewed [consistent function call types](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/#consistent-types-for-each-call) and [enum identity](https://www.tradingview.com/pine-script-docs/language/enums/). Eight initial failures showed incorrect enum assignments from functions and missed parameter conflicts. A separate failure exposed a cross-type comparison inside a short-circuited expression.
- The static check carries known enum results through ordinary single-definition functions and linked libraries. It follows typed parameters, defaults, nested calls and final conditional branches. Positional and named argument conflicts can now be caught before evaluation. A positive overloaded case still dispatches to the correct member-specific function.
- All 31 focused cases and 1036 local Pine and chart tests passed with stress enabled. No direct TradingView trace was compared. Methods and overloads still use runtime dispatch. Generic type inference, tuple results, primitive mismatches and collections remain incomplete.
- Next examine tuple-returning functions, destructuring and enum identity across returned elements. Include an enum-controlled multi-timeframe strategy with independent trade and fee expectations.

### Tuple members, discards and a multi-timeframe fee ledger

- Reviewed [multiple return values](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/#functions-that-return-multiple-results), [enum identity](https://www.tradingview.com/pine-script-docs/language/enums/) and [strategy commission](https://www.tradingview.com/pine-script-docs/concepts/strategies/). Eight enum binding tests and four plain tuple tests failed before the changes. Each known tuple position now carries its own enum identity across function calls and assigned conditional branches. Both evaluation paths reject mismatched tuple lengths and discard identifier reads.
- The new independent ledger already passed before the change. A tuple selects direction and size for confirmed three-minute signals on one-minute bars. Four units enter at 103 on bar 3. One closes at 106 on bar 6 and three at 108 on bar 8. Per-contract fees of 0.25 total 0.50 and 1.50 on those legs. Net results are +16 long and -20 short in v5 and v6 across both local paths.
- All 16 focused and 1052 local Pine and chart tests passed with stress enabled. No native trade export was compared. Tuple arity for unknown expression results is checked at execution. Next review repeated and previously declared tuple identifiers versus legal local shadowing, then element types in enum collections.

### Tuple identifiers in lexical scopes

- Reviewed [multiple results](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/#functions-that-return-multiple-results) and [variable shadowing](https://www.tradingview.com/pine-script-docs/language/variable-declarations/#shadowing). Eight failing cases exposed accepted duplicate names and malformed tuple declarations in both evaluators.
- The parser now checks direct and conditional tuple lists with the same grammar. A tuple cannot reuse names from earlier declarations in the same scope, including function parameters and loop counters. A later scalar declaration cannot replace a tuple member. Repeated underscore discards, scalar reassignment and local shadowing in sibling branches remain valid. The positive fixture retains global 11 while the branch result alternates between 3 and 7.
- All 12 focused and 1064 local Pine and chart tests passed with stress enabled. Native compiler diagnostics and shadowing warnings remain unverified. Ordinary scalar-only redeclarations are outside this change.
- Next examine enum collection elements, starting with typed arrays, initialization, mutation, lookup and cross-type rejection. Revisit tuple qualifier propagation and loop binding rules separately.

### Enum array identity during construction and mutation

- Reviewed [enum collections](https://www.tradingview.com/pine-script-docs/language/enums/) and [array construction](https://www.tradingview.com/pine-script-docs/language/arrays/). Twelve initial failures exposed unrestricted mixed enum arrays and loss of element identity. Both evaluators now carry the resolved enum type from array.new or infer it from array.from and check values on writes and searches.
- Matching values and na are accepted. Copy, slice and clear retain the enum constraint. A qualified library array accepts its own member and rejects an identically named member from another version. The tests cover both namespace and method calls, including optimized writes.
- All 17 focused tests and 1081 local Pine and chart tests passed with stress enabled. No native compiler traces were compared. Rejection occurs on evaluation. This pass does not provide full static validation, fix strict slice aliasing, or address realtime collection rollback.
- Next review declared array types versus constructors and function parameters, including empty arrays, then enum keys and values in maps.

### Declared enum arrays and function parameters

- Reviewed [array type declarations](https://www.tradingview.com/pine-script-docs/language/arrays/), [enum collections](https://www.tradingview.com/pine-script-docs/language/enums/) and [function parameter types and overloads](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/). Twelve initial failures showed incorrect assignments and argument acceptance, plus ambiguous or incorrect overload selection on empty arrays.
- Both local evaluators now preserve known enum array types across typed constructors, aliases, selected array operations and ordinary typed function results. Empty arrays of two different enums resolve to different overloads. A supplied v6 library fixture checks matching and mismatched annotations across two library versions.
- All 30 focused cases and 1094 local Pine and chart tests passed with stress enabled. No native compiler trace was compared. The static pass distinguishes enum arrays from other arrays without inferring every primitive type. Chained methods, generic functions, legacy type notation and untyped empty arrays need more coverage.
- Next inspect enum map keys and values, including key identity, replacement, key/value arrays and imported types. Revisit strict slice aliasing separately.

### Enum map key and value types

- Reviewed [maps](https://www.tradingview.com/pine-script-docs/language/maps/) and [enum collections](https://www.tradingview.com/pine-script-docs/language/enums/). Nine of 13 new tests failed before the fix. Map operations now check enum identity independently for keys and values. Copies, merges and snapshot arrays retain those constraints even when empty.
- All 23 focused tests and 1,107 local tests with scale stress passed. Covered v5 and v6 strict and editor modes plus v6 imported aliases. Checks occur on evaluation. Native TradingView compiler output remains unverified.
- Next check typed map declarations, function parameters, enum map iteration and map.put return behavior.

### Enum map declarations and function signatures

- Reviewed [collection type templates](https://www.tradingview.com/pine-script-docs/language/type-system/), [map iteration](https://www.tradingview.com/pine-script-docs/language/maps/) and [function overloads](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/). All 16 new cases initially failed. Incompatible bindings passed silently and overloads were ambiguous.
- Added enum key and value inference for declarations, reassignments, copies, snapshots, lookups, removals, loop variables and ordinary function parameters and returns. Runtime overload selection now distinguishes enum map signatures.
- Passed 59 focused and 1,123 full local tests with scale stress. Tested v5 and v6 in strict and editor modes and v6 imported annotations. Native comparison remains open. Primitive map elements still share a non-enum marker.
- Next examine map.put return behavior, primitive map element checks and chained calls. Rotate to strategy checks for multi-timeframe signals stored in maps.

### Map replacement returns and weekly trading signals

- The [v6 map.put reference](https://www.tradingview.com/pine-script-reference/v6/#fun_map.put) specifies the previous value for replacements. The runtime always returned na, preventing a two-slot rolling price map from generating valid signals. Nine focused cases failed before correction. Added return type inference and retained the displaced value, including zero.
- Checked [strategy fills](https://www.tradingview.com/pine-script-docs/concepts/strategies/) with weekly pivots on daily bars. All 38 focused and 1,132 full tests passed with scale stress, 500 seeded histories across six variants and the saved 44-bar Fusion Markets sample. Compared direction, bars, quantity, prices, exit reason and net P&L trade by trade against local integer-tick calculations.
- On the saved sample both implementations produced 4 trend trades (+674.86), 16 bracket trades (-267.36) and 16 confirmed bracket trades (-140.25). These are local results on saved candles. No native TradingView ledger was available. V5 behavior remains a compatibility assumption.
- Next check primitive map type enforcement and chained calls, including boolean results and reference identity.

### Primitive map types and boolean returns

- Reviewed [map key and value types](https://www.tradingview.com/pine-script-docs/language/maps/) and [v6 boolean migration rules](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/). Sixteen of 20 new cases initially failed. Shallow copies and displaced user-defined objects already preserved identity.
- Enforced type template arity and key restrictions on construction, primitive membership on access, and matching signatures on copies, merges and overload dispatch. Applied v5 numeric boolean conversion and inferred false for absent v6 boolean results. Native results remain unverified.
- Passed 67 focused and 1,152 full local tests including scale stress and saved weekly candles. Runtime checks cannot distinguish integral floats from ints or string-backed colors from strings. Static primitive declarations and unexecuted calls remain open.
- Next check chained method calls in the local editor, including syntax errors and method suggestions.

### Chained map snapshot editing

- Reviewed [methods](https://www.tradingview.com/pine-script-docs/language/methods/) and [maps](https://www.tradingview.com/pine-script-docs/language/maps/). The engine already ran chained snapshot reads. The editor suppressed suggestions after a closing parenthesis. The new regression failed before the fix.
- Added get, size, includes and indexof completion and argument hints after keys() and values(). Recognition uses call syntax within 4,000 characters. An unrelated custom method of the same name could also trigger these suggestions.
- Passed 1,153 local tests with scale stress and saved candles. Local Chrome passed the dock fixture with mocked requests, 16 randomized drafts across desktop and compact widths and a desktop v6 syntax error, completion, argument hint and successful rerun. No native TradingView comparison.
- Next check enum type propagation through chained snapshot reads and typed methods in v5 and v6.

### Enum method chains

- Reviewed [method composition](https://www.tradingview.com/pine-script-docs/language/methods/) and [enum collections](https://www.tradingview.com/pine-script-docs/language/enums/). Twelve cases reproduced missing type errors through chained calls. A further editor case caught a collision between the built-in get and a method requiring extra arguments.
- Type inference now follows receiver expressions, checks positional and named method arguments and distinguishes methods by exact enum receiver. Shared argument matching preserves the editor fallback to built-ins. Same-receiver overloads and library-scoped methods still require runtime dispatch.
- Passed 100 focused and 1,166 full local tests with scale stress and saved weekly candles. No native comparison. Next test multi-timeframe strategies combining typed methods with partial exits, trailing stops and reversals.

### Versioned exit validation and ordered scale-out trades

- Reviewed [v5 exit requirements](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-5/), [v6 paired levels](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) and [historical fills](https://www.tradingview.com/pine-script-docs/concepts/strategies/). Two new tests exposed missing diagnostics on unreachable v5 and v6 exits. Calls now require a fixed exit parameter or a complete trailing pair before execution. Dynamic na values remain allowed and the new check excludes v4.
- Extended the five-minute strategy with an enum method and both trailing activation forms. The independent tick ledger uses 12 ticks for v5 and 8 for v6. Removed sorting so same-bar trade sequence is checked as well as prices, quantities, fees and net P&L.
- Passed 53 focused tests before adding legacy and positional cases. All 1,169 full local tests passed, including 1,000 seeded histories across four variants and the saved weekly window. No native TradingView trade list was available. Intrabar ties follow the local low-first assumption.
- Next examine dynamic na trailing activation, amended exit orders and stale reservations during partial fills.

### Dynamic trailing activation and exit amendments

- Reviewed [trailing stops and reservations](https://www.tradingview.com/pine-script-docs/concepts/strategies/) and [strategy.exit](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.exit). Twelve initial cases failed. Strict execution rejected a missing series activation even with a valid target. A trailing stop replaced with a fixed order retained its old peak when a later trail reused that ID.
- A fixed replacement now clears trailing state per lot while preserving filled quantities. Repeating a live trail retains its peak. In the long fixture, the three-unit remainder previously exited on bar 3 at 102 for net +3. It now exits on bar 4 at 112 for net +33 after the new activation. These are local expectations, including the inferred reset on replacement, pending a native ledger.
- Passed 86 focused and 1,201 full tests with scale stress and the saved weekly window. Covered v5 and v6, long and short, strict and editor execution, missing activation and offset, and negative offset diagnostics.
- Next test pending exit modifications across multiple entry tickets and order cancellation in multi-timeframe strategies.

### Pending tickets and cancellation

- Reviewed [exit persistence and order cancellation](https://www.tradingview.com/pine-script-docs/concepts/strategies/) and [strategy.cancel](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.cancel). Twelve of 20 new tests failed initially with ANY allocation. Extended cancellation tests exposed another failure when replacing the entry in the same calculation.
- An exit left behind while flat could close an unrelated future trade. Clearing unbound exits after cancellation and at calculation boundaries fixed that case. A named exit now survives closing one ticket when an eligible same-ID entry is still pending. The long cancellation fixture previously showed a spurious +8 instead of the local expected -2 after fees.
- Passed 97 focused and 1,221 full local tests with scale stress and saved weekly candles. The new synthetic five-minute signal tests cover both directions and v5/v6. Pending-ticket lifetime after flattening is inferred from order creation rules. No native trade list was available.
- Next cover mixed pending IDs, OCA cancellation and recalculation on fills.

### Mixed entry IDs and OCA cancellation

- Reviewed [OCA groups and unmatched exit IDs](https://www.tradingview.com/pine-script-docs/concepts/strategies/). All 12 initial stress cases stopped at the local 128-exit guard. An unrelated open trade kept inactive brackets alive. Cleanup now matches original creation bars and entry IDs, including before and after fill callbacks.
- Tested v5 and v6 with and without recalculation. Each OCA run checks 68 winning orders, 136 cancelled siblings and an anchor trade. The ordered checks include fill bars, prices and net results. Equal-distance synthetic candles use the local low-first assumption.
- Passed 107 focused and 1,233 full local tests with scale stress and the saved weekly window. Native TradingView results remain unavailable. An initial larger test also exposed a separate 100-lot ceiling on strategy.order. The final two-sibling case isolates stale brackets from that ceiling.
- Next review the 100-lot limit on strategy.order against documented pyramiding behavior and bounded resource usage.

### Net orders beyond 100 open trades

- Reviewed [strategy.order and pyramiding](https://www.tradingview.com/pine-script-docs/concepts/strategies/#strategyorder) and the separate [order history limit](https://www.tradingview.com/support/solutions/43000478442-i-see-maximum-number-of-orders-9000-was-reached-error/). Four long and short cases in v5 and v6 reproduced a silent stop at 100 of 137 one-unit orders. The local model now accepts all 137 and a 140-unit reversal leaves three units. The strategy.entry controls still respect pyramiding.
- Extended the existing processing budget to cover open and closed lot processing and default and explicit tick paths. Excessive workloads can still fail explicitly. This local safeguard is independent of TradingView history retention.
- Passed 119 focused and 1,245 full tests with scale stress and saved weekly candles. Verified the full synthetic ledger, including per-contract fees, under strict and editor execution. No native comparison. Next audit v5 versus v6 order trimming and strategy.closedtrades.first_index.

### Order retention at 9,000 fills

- Reviewed [the v6 migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#excess-orders-are-trimmed) and [order limit support note](https://www.tradingview.com/support/solutions/43000478442-i-see-maximum-number-of-orders-9000-was-reached-error/). Initial tests reproduced v5 continuing past 9,000 fills and v6 always reporting first_index zero. A further check caught a missing three units of fees in the cash curve after trimming.
- The local model counts executions, records closed counts before each fill and trims inspection by exit fill. Original indices and cumulative results survive. The report retains earlier rows separately for cash calculations. The synthetic end mark remains outside this window. Updated the existing 19,996-row endurance check to verify both the full and retained counts.
- Eight focused tests and all 1,247 local tests passed with scale stress and the saved weekly window. No native comparison. The exact boundary for multi-ticket fills, pending orders and reversals remains inferred. Deep Backtesting is outside this model. Next check pre-v6 first_index availability and partial-exit history boundaries.

### Version-aware trade history and partial closes

- Reviewed the [v6 release announcement](https://www.tradingview.com/blog/en/pine-script-v6-has-landed-48830/) and [migration guide](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#excess-orders-are-trimmed). Three tests reproduced pre-v6 acceptance and suggestions for strategy.closedtrades.first_index. The compiler also accepted an inactive function call to this variable.
- Added version and call syntax diagnostics and filtered completion and spelling hints. Local Chrome confirmed a v5 diagnostic and v6 insertion without parentheses. The isolated dock passed 16 randomized drafts across desktop and compact widths with mocked services.
- A 9,006-fill partial-close test checked original trade numbers, prior-bar index, quantities, missing discarded rows and cumulative fees. Passed 30 focused and 1,251 full local tests with scale stress and saved candles. Native cutoff behavior remains unverified. Next cover exits closing multiple tickets in one fill, including retained report totals.

### Multi-ticket exit reports

- Reviewed [closing positions](https://www.tradingview.com/pine-script-docs/concepts/strategies/) and [v6 order trimming](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#excess-orders-are-trimmed). Two new tests failed. A 9,006-fill run exported ending equity of 82,000 instead of 81,988 because earlier fees disappeared. A shared exit time reordered fills based on whether an initial stop was available.
- Retained rows now start with the carried balance and original numbering. Reports preserve fill order and disclose the retained range. Cash accounting no longer modifies discarded broker records. One closing order for quantities one and three correctly shares its two-unit fee across both tickets.
- Passed 13 focused and 1,253 full local tests with scale stress and saved weekly candles. Actual TradingView order retention and exports remain unverified. Next inspect monthly and session totals and trade attribution for non-FIFO exits.

### FIFO and ANY trade export attribution

- Reviewed [position closing and trade inspection](https://www.tradingview.com/pine-script-docs/concepts/strategies/). All four new v5/v6 cases initially failed because exported rows discarded order IDs, comments and fees. The local broker already attributed the correct entry to each exit.
- Preserved these fields through rated and unrated trades, HTML and CSV. Script text is escaped in HTML and formula-like spreadsheet values receive a leading apostrophe. The same two trades netted -7 under both policies. January and February respectively recorded +4 and -11 under ANY, +9 and -16 under FIFO. UTC sessions use entry times and months use exit times.
- Passed 25 targeted and 1,257 full local tests with scale stress and saved candles. Rechecked all eight accounting tests with additional Pine inspection plots. Native TradingView exports remain unavailable. Next check chart editor preflight and exported results for missing or implicit order comments.

### Empty strategy comments and preflight

- Reviewed [order comment parameters](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.exit) and [trade inspection](https://www.tradingview.com/pine-script-docs/concepts/strategies/). Six initial tests failed. Empty text hid the general comment or order identifier and invalid named values passed the synthetic check.
- The runtime now treats empty text as omitted and diagnoses non-string named comments and v6 positional comments on evaluation. Checked profit, loss, trailing and market exits. Exact native getter behavior for implicit identifiers remains unverified.
- Passed 23 focused and 1,268 full local tests including a separately bundled preflight worker, scale stress and saved weekly candles. Local Chrome confirmed line navigation for an invalid comment and passed 16 randomized drafts across two viewport widths using mocked services. Next review v5 positional when slots and comments on orders and closes.

### Conditional cancellations and close_all parameters

- Reviewed [the when migration rule](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/) and read the [public strategy reference](https://www.tradingview.com/pine-script-reference/v5/#fun_strategy.cancel) in signed-out Chrome. Its displayed signatures omit deprecated when parameters. V5 positional cancellation is inferred from the documented optional condition.
- Three new tests initially failed. Ignoring a false positional condition removed pending entries too early. Added conditional cancellation handling and diagnostics for invalid IDs, excess arguments, invalid condition types and v6 close_all parameters. Tested a delayed limit order and an immediate market close.
- Passed 16 focused and 1,266 full local tests with scale stress and the saved weekly window. Native execution remains unverified. Next investigate legacy positional entry, exit and close variants without shifting valid string arguments.

### Legacy positional strategy conditions

- Read [v4 order signatures](https://www.tradingview.com/pine-script-reference/v4/#fun_strategy.entry) in signed-out Chrome and reviewed [v5 direction changes](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-5/) and [v6 removal of when](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/). Twenty initial cases failed. Conditional entries executed immediately, partial closes misread quantities and brackets activated early. Three additional negative cases exposed missing direction and alert text checks.
- Corrected condition positions and following arguments. V5 accepts legacy boolean or numeric conditions and preserves modern strings. Confirmed v4 signatures directly in the reference. V5 overload selection for ambiguous values is inferred. No native execution comparison.
- Passed 42 focused and 1,291 full local tests including scale stress and the saved weekly window. Next verify v5 na conditions and v6 alert flags, and align editor signature hints with versions.

### Alert arguments and versioned order hints

- Reviewed [order alerts](https://www.tradingview.com/pine-script-docs/concepts/alerts/) and the [v6 exit signature](https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.exit). Ten initial failures covered missing editor parameters and unchecked arguments. Two more showed an incorrect v5 close on a missing boolean and a misleading positional hint.
- Added v6 validation for alert messages, exit leg messages and disable_alert across five order commands. The editor now distinguishes v4 positional conditions, deprecated v5 named conditions and v6 flags. A missing v5 global bool condition suppresses a close while a missing string comment allows it.
- Passed 69 focused and 1,304 full local tests including scale stress and saved weekly candles. Local Chrome verified v4–v6 completion and 16 randomized drafts. No external alerts or native comparisons. Next check local typed conditions and inactive v6 argument diagnostics.

### Local nullable conditions and inactive order diagnostics

- Reviewed [shadowing](https://www.tradingview.com/pine-script-docs/language/variable-declarations/#shadowing), the [type system](https://www.tradingview.com/pine-script-docs/language/type-system/) and [v6 boolean migration](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/). Four cases failed before correction. A v5 local bool containing na was mistaken for a missing comment and closed the position on bar 3 instead of waiting until bar 6.
- Local declarations now retain boolean identity without enforcing v6 rules on v5 assignments. The compiler also checks literal order comment, message and flag arguments before executing v6 branches.
- Passed 54 focused and 1,308 full local tests including scale stress and saved weekly candles. Native diagnostics and inferred nullable expressions remain open. Next inspect v6 invalid order arguments involving typed variables and conditional expressions.

### Inactive order argument expressions

- Reviewed the [type system](https://www.tradingview.com/pine-script-docs/language/type-system/) and [v6 migration](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/). Four local tests failed before correction. An inactive v6 entry accepted an integer variable as disable_alert, and a local boolean shadowing a string passed as a comment.
- Checked known expression types in lexical scope without executing inactive orders. Preserved v5 behavior. The first full run exposed two failures in chained enum methods. Unresolved method calls now defer to existing type resolution.
- Passed 108 focused and 1,312 full local tests including scale stress and saved weekly candles. Native compiler and strategy comparisons remain open. Next revisit lower-timeframe arrays and missing intrabars in multi-timeframe strategies.

### Lower-timeframe tuple declarations with missing candles

- Reviewed [intrabar requests](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/#requesting-intrabar-data) and [tuple declarations](https://www.tradingview.com/pine-script-docs/language/variable-declarations/#tuple-declarations). Six v5/v6 cases reproduced invalid declarations that silently returned two arrays for a scalar close, a three-value Bollinger Band request or a three-value user function.
- The editor runtime now infers selected tuple widths without evaluating expressions on chart candles. Both execution paths reject known scalar requests assigned to multiple variables. Sparse and missing feeds retain empty arrays for valid tuples.
- Passed 43 focused and 1,328 full local tests including scale stress and saved weekly candles. Native compiler comparison remains open. Next check conditional tuple returns and strategy orders gated by sparse intrabar counts.

### Conditional intrabar tuples and partial exits

- Reviewed [conditional structures](https://www.tradingview.com/pine-script-docs/language/conditional-structures/), [intrabar requests](https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/) and [strategy order timing and fees](https://www.tradingview.com/pine-script-docs/concepts/strategies/). Ten tests failed before correction. On empty feeds a three-element function result could bind to two variables. Unselected branches could also return conflicting tuple widths.
- Lower-timeframe requests now inspect if, switch and nested return branches without executing them. Each request caches its inferred width and reuses function results during analysis.
- Passed 59 focused and 1,344 full local tests including saved weekly candles and scale stress. Across 48 synthetic runs in v5 and v6, 96 partial and final fills matched independently calculated entry and exit bars, prices, quantities and net P&L. These runs use eight seeded schedules across three forms and two versions. No native TradingView ledger was available. Next examine overloaded and loop-based tuple returns.

### Intrabar loop returns and overloaded functions

- Reviewed [loops](https://www.tradingview.com/pine-script-docs/language/loops/), [function overloads](https://www.tradingview.com/pine-script-docs/language/user-defined-functions/#function-overloads) and [array calculations](https://www.tradingview.com/pine-script-docs/language/arrays/). All 16 new tests reproduced incorrect tuple declarations on empty feeds before correction.
- Pine v5 and v6 lower-timeframe requests now inspect loop tails and unambiguous overloads. They preserve array lengths when every loop skips iteration. The runtime caches the sampled tuple width to avoid rescanning all-missing feeds on every chart bar.
- Passed 75 focused and 1,360 full local tests including scale stress and saved weekly candles. Native results and ambiguous overloads remain unverified. Next check array statistics and standardization on missing, mixed and constant intrabar samples.

### Array standardization with missing intrabars

- Reviewed [array calculations](https://www.tradingview.com/pine-script-docs/language/arrays/#calculations-on-arrays) and recorded [array.standardize](https://www.tradingview.com/pine-script-reference/v6/#fun_array.standardize) separately. Ten new cases failed initially. An entirely missing input kept its length and a large common offset changed two standard scores from -1 and 1 to 0 and approximately 1.414.
- All-missing inputs now produce independent empty arrays. Shifting and scaling before calculating standard scores protects small differences and avoids overflow when squaring. Extreme-scale checks are mathematical invariants, not direct TradingView observations.
- Passed 122 focused and 1,374 full local tests including scale stress and saved weekly candles. Constant score values and integer overloads still need native checks. Next examine array.mode ties, missing values and array.percentrank.

### Sparse intrabar ranks and tied modes

- Reviewed [array calculations](https://www.tradingview.com/pine-script-docs/language/arrays/#calculations-on-arrays) and the [March 2022 release notes](https://www.tradingview.com/pine-script-docs/v5/release-notes/). Six cases reproduced a discrepancy. The editor ranked the largest of three finite observations at 50 when two elements were missing. Strict execution returned 100.
- The editor now uses the same observed population as the strict runner while preserving the original index. This is a local consistency fix. The manual does not specify the exact mixed-sample denominator. Seeded mode ties required no change.
- Passed 132 focused and 1,384 full local tests including scale stress and saved weekly candles. Local Chrome checked desktop and compact editor behavior with 16 randomized drafts on an isolated fixture with the updated runtime and mocked services. Native ranks and all-unique modes remain open. Next review percentile interpolation, argument bounds and sorting requirements.

### Percentile rank boundaries and interpolation

- Reviewed the [March 2022 release notes](https://www.tradingview.com/pine-script-docs/v5/release-notes/#march-2022) and [array calculations](https://www.tradingview.com/pine-script-docs/language/arrays/#calculations-on-arrays). Twelve initial failures included rank 8 instead of 7 for 14% of 50 and a missing midpoint for opposite extreme values.
- Arrays now share the series percentile calculation, multiply before division and interpolate with weighted endpoints. Numeric bounds follow local series validation. The public reference shell did not expose per-entry text. Native bounds, rounding and sorting requirements remain open.
- Passed 114 focused tests, then 18 percentile cases including two additional strategy checks, and 1,402 full local tests including scale stress and saved weekly candles. Both synthetic v5 and v6 trades entered at 51, exited at 56 and earned 10 on two units without fees. Next check fractional nearest-rank boundaries and time-series windows with changing lengths.

### Fractional percentile boundaries and rolling windows

- Checked [variable lengths](https://www.tradingview.com/pine-script-docs/faq/functions/) and [nearest ranks](https://www.tradingview.com/pine-script-docs/v5/release-notes/). Ten cases failed initially including an off-by-one rank at 64.4% of 250 and invalid lengths reported as excessive nesting.
- Compared fractional boundaries against integer arithmetic, checked recovery and tested 5,020 bars. Passed 42 focused tests and all 1,418 local regressions after restarting the interrupted suite. Native decimal precision remains open.
