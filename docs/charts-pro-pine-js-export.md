# Charts Pro Pine Editor: JavaScript export

Open Pine Editor and select **Export JavaScript**. Review, copy, or download the single `runIndicator(bars, inputs, helpers, draw)` declaration. The editor does not run the generated JavaScript, save or publish the draft, or send it to an AI provider. Editing the source clears any prior export.

```pine
//@version=6
indicator("EMA with range", overlay=true, max_lines_count=20)
period = input.int(20, "Period", minval=1)
smooth = ta.ema(close, period)
plot(smooth, "EMA", color=color.orange)
if bar_index > 0 and close > high[1]
    line.new(bar_index - 1, high[1], bar_index, high, color=color.new(#787b86, 35))
```

- Bars are processed once each, oldest to newest. For Pine timestamps use epoch milliseconds. The caller provides the requested `helpers.ta`, `helpers.time`, `helpers.get`, and `helpers.str.tostring` methods and determines the session/calendar, history and indicator mathematics. Numeric undefined values are passed as `NaN`. Numeric inputs accept overrides by source variable name or input title.
- The draw adapter provides `plot(name, idx, value, color)`, `line.new(x1, y1, x2, y2, color, width, style)`, `label.new(x, y, text, color, size, align)`, and `export()`. If either drawing limit is declared, the adapter must also provide `setLimits(maxLines, maxLabels)`. Styles, size and alignment use Pine enum names. Plot titles and drawing coordinates are emitted as data, not evaluated as code.
- Supports a subset of historical v5/v6 indicators: scalar series and inputs, named history, top-level persistent variables, conditional reassignment, single-expression numeric-argument functions, the supported TA helpers, basic plots and bar-index drawings. `varip` persists across historical bars, not realtime ticks. Requires a compatible helper implementation to match Pine results.
- Rejects unsupported code rather than silently dropping logic. Examples include strategy orders, imports, security requests, loops, arrays, conditional stateful TA, and drawing mutation. Plot style/width, label style/text color, and extended/time-coordinate lines are not representable by this draw interface. This does not change Pine's existing chart runner or establish full TradingView parity.
