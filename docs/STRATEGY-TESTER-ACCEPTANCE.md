# Strategy Tester acceptance register
Baseline: AureumDesk draft #1894, `9a5880a524de8b48ee95f648570f76325724893b`.
This register turns the 18 December roadmap and addendum into checks for the
existing engine. It does not imply a rewrite or a release. No row below has
been independently verified against a native same-run TradingView export.

## Run evidence in order

Run the new hand-calculated broker and timing cases plus the data gate:

```sh
node --test tests/strategy-tester-roadmap-{broker,flags}.test.cjs tests/pine-reference-gate.test.cjs
```

Record separately: **local fixture match**, **partial**, **local mismatch**,
**unsupported / not yet evidenced**, and **native observed match**.
An expected rejection is a guard test, not successful execution of that mode.

| ID | Local evidence and remaining uncertainty |
| --- | --- |
| T01 | Exact next-open 103; final-bar request has no fill. Pending order state is not exported. |
| T02 | `pine-historical-path` covers path-dependent brackets and sibling cancellation; exact tie behavior needs native evidence. |
| T03 | `pine-bar-magnifier` and `pine-magnifier-short-limit` cover ordered lower candles; not automatic native interval selection. |
| T04 | Exact gap stop at 90 instead of 95 in the roadmap broker fixtures. |
| T05 | Exact 2 long to 3 short with per-unit fees reconciled; reversal transaction quantity inferred from matched lots, not a first-class order event. |
| T06 | Exact partials +6/−6 gross, 6 in allocated fees and −6 net. |
| T07 | Exact slippage fills 20000.25/20004.75, gross 90, net 86, equity 10086. |
| T08 | Separate strategy/Chronos stats fixtures exist. `strategy.netprofit_percent`, `grossprofit_percent`, `grossloss_percent` and `openprofit_percent` now have documentation-derived fixture checks, including realized equity denominator, costs, no fabricated contract metadata, and prefix invariance. Three private native historical market-order probes confirmed the commission accounting and tick-quantized market fills for the recorded inputs; no independent feed comparison or comprehensive native parity is claimed. A synthetic public regression covers the observed accounting mechanism. |
| T09 | Closing-equity analogues exist; separate native intrabar drawdown definition is not verified. |
| T10 | `pine-limit-verification` verifies touch/penetration and retained requested limit price in local cases. |
| T11 | `pine-multi-clock-strategy` and `pine-confirmed-htf-gap` cover confirmed HTF values and gaps; not a calendar/rollover matrix. |
| T12 | No deterministic resumable partition fixture for pending and trailing state. |
| T13 | Reference mode preserves 7 open P&L and zero closed trades in both calculation and returned ledger. Legacy mode keeps its labelled synthetic close. |
| T14 | Historical-path tests cover short bracket high/low ordering. |
| T15 | Exact causal property: a low seen before a stop-limit activates cannot fill the later limit. Tests also cover a subsequent retest. |
| T16 | Scalar indicator rollback and varip persistence are tested; realtime strategy broker state is rejected. |
| T17 | Provisional indicator alerts are tested; strategy fills and reload divergence are not. |
| T18 | Synthetic exact-divisor magnifier cases run; native 15m→2m boundary and 200k fallback behavior remain unsupported/unverified. |
| T19 | Reference mode applies omitted v5 0% and v6 100%; explicit settings override. Requires verified instrument terms whenever margin is nonzero. |
| T20 | No local evidence of versioned 9,000-order trim/stop and `first_index` behavior. |
| T21 | Historical paths have version-specific relative/absolute exit cases; exhaustive long/short/tick permutations not compared natively. |
| T22 | Confirmed historical HTF and missing values tested; live developing external context unverified. |
| T23 | Lower-TF scalar and OHLC tuple array tests cover ordering, empties and alignment; restricted to supported contexts. |
| T24 | Distinct declaration/request calculation windows vs history-buffer behavior not verified. |
| T25 | No evidence for point-in-time daily currency conversion parity. |
| T26 | Immediate close vs delayed close is tested locally and with a private native historical probe on matched captured inputs; the sixth positional argument and fifth argument type were also verified by the TradingView compiler. Complete close_all and flag interactions remain unverified. |
| T27 | Target delay units/options and eligibility interactions need native observation. |
| T28 | Pinned dependency resolution and overload tests exist; no durable shared artifact isolation/invalidation proof. |
| T29 | No durable run/event sequence reconnect deduplication evidence. |
| T30 | All 16 historical and 16 realtime combinations are asserted: 6 historical execute, 10 historical reject, all 16 realtime strategy combinations reject. A replay indicator control executes. |

## First native reference case (private, offline)

Start with one short, closed-bar **standard-candle** run and same symbol/feed,
history including warm-up, session, timeframe, Pine revision/effective inputs,
commission, slippage and size. Set TradingView Bar Magnifier and Deep
Backtesting off initially. Save the original chart/plot CSV and Strategy Report
closed-trades CSV for the **same run**, plus an independently recorded chart
window and the exact source the owner is authorized to use. Obtain matching
candidate candle input separately; do not make a second copy of the reference
file and call it a candidate export.

Use this original smoke strategy so private strategy code is not needed.
For a standard 1-hour chart, the example signals at 13:00 and 16:00 UTC on
16 December 2026. If those candles are not available on **both** feeds,
replace the two integers in **both** copies with UTC candle-open times in
one common trading session. The integers in Pine are milliseconds. Include
the bars before the signals and after both expected next-open fills.

```pine
//@version=6
strategy("Offline native parity smoke", initial_capital=1000000, pyramiding=0, commission_type=strategy.commission.percent, commission_value=0, slippage=0, process_orders_on_close=false, calc_on_order_fills=false, calc_on_every_tick=false, use_bar_magnifier=false)
if time == 1797426000000
    strategy.entry("Long", strategy.long, qty=1)
if time == 1797436800000
    strategy.close("Long")
plot(close, "Reference close")
plot(strategy.position_size, "Reference position")
```

The expected smoke **shape**, before looking at the prices, is one closed
long of quantity 1 at the next available opens after the two signal
candles. Do not proceed with an empty strategy report, or manufacture
missing rows/open positions. Configure `"baseSec":3600`,
`"plots":["Reference close","Reference position"]` in source order (use
the exact exported column titles if prefixed), and
`"volumePolicy":"not-used"` since this script never reads volume. Record
the actual export windows and verified instrument properties rather
than reusing the hand-calculated fixture's settings.

Use the existing normalizer and first-difference gate:

```sh
node scripts/pine-trade-export.cjs /private/trades.csv /private/trade-config.json > /private/closed-fills.json &&
node scripts/pine-reference-gate.cjs /private/reference-chart.csv /private/candidate-chart.csv /private/strategy.pine /private/config.json /private/closed-fills.json
```

The config needs `id`, `origin`, `baseSec`, `plots` in Pine order,
`options` such as verified `pointValue` and `mintick`, and `chartWindow`
with `firstTime`, `lastTime` (candle-open Unix seconds) and `rows`. Also
record `feedContract` with `referenceFeed`, `candidateFeed`, `instrument`,
`session`, `timezone` and `chartType: "standard"`. Use
`volumePolicy: "required"` unless independently certain the script does not
read volume; then `"not-used"` allows incomplete volume but still compares
paired volume values. Do not silently relax input requirements.

The gate stops at the first differing candle without running Pine. It also
refuses missing required volume or a mutually clipped window. Only then does
it compare available plots and normalized closed fills. Reports fingerprint
the supplied artifacts and distinguish data vs execution differences. A
synthetic or native fixture match never sets a platform parity flag. The
normalizer cannot establish order lifecycle, unreconciled fees, open trades,
funding, or all report metrics. Keep real exports, source and results off the
public repository and away from model APIs unless separately authorized.

For a separate **exact-divisor Bar Magnifier** comparison, use the same
command with two additional arguments: `reference-lower.csv candidate-lower.csv`.
Record the exact reference interval and independently noted lower window:

```json
{
  "magnifier": {
    "intervalSec": 30,
    "volumePolicy": "not-used",
    "window": { "firstTime": 1700006400, "lastTime": 1700007870, "rows": 50 }
  }
}
```

This example is for five 5-minute chart bars with 30-second children; use
the actual interval, bounds and count for the recorded run. Match the chart
and child feed identifiers, symbol and session on both platforms. Include
only the lower candles inside recorded chart bars and record the full
warm-up. Keep `magnifierBars` and `magnifierSec` out of `options`. The gate
compares both candle sets and checks the lower window/coverage before
replay, then verifies that magnification was actually active. Open trades
are not force-closed to match a closed-trade CSV. The gate cannot validate
15m/2m crossing candles, partial history fallback or infer native sub-bar
timestamps from a chart-bar timestamp.

Choose **Reference** in the Astraea Pine editor to use both changes; existing runs remain reproducible in **Legacy** mode. The terminal panel shows open positions and unrealized P/L separately from the closed-trade curve.

**Next engineering priority:** handle native Magnifier boundary behavior only after matched and authorized child data and native observations are available.

Background: [TradingView strategy execution](https://www.tradingview.com/pine-script-docs/concepts/strategies/),
[Pine v6 migration](https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/),
[Bar Magnifier intervals](https://www.tradingview.com/support/solutions/43000669285-what-is-bar-magnifier-backtesting-mode/).
