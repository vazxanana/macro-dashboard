# Do the gold and Nasdaq systems we run beat a random entry taken the same way? (pre-registration)

Written 5 Dec 2026 and committed alone before any result of this study was computed. Owner: "focus only on nasdaq and gold",
"Focus only 2024 onwards", "Keep going, find more studies". Research only (rule 3): nothing live changes. No entry, stop, target or
exit of any system is changed (rule 1). Work is in R; no money amounts.

**Why.** Gold rose strongly from 2024 and the Nasdaq too. A list of trades that leans to buys can show a positive net R from the
drift alone. This study asks, system by system, whether each list does better than entries placed at random in the same market, on
the same side, in the same month and the same hour of the day, with the same stop (in ATR terms), the same target, the same time
exit and the same costs. If a system is no better than that, its results are the market's drift, not its entries.

## The six systems (trade lists built by their own studies' code, as `systems-book-sizing` builds them)

OBS, DOM, VB, BOS (gold) and NQ2, ONQ (Nasdaq), exactly the six lists of `research/edge/systems-book-sizing` (`lists.mjs`; gold
from `gold-systems-drawdown/study.mjs`, Nasdaq from `nas100-systems-drawdown/study.mjs`'s own candidate loops and `sequence`).
This study reads, for each trade, the fields those builders already compute (fill time, side, fill price, stop distance, target,
time-exit deadline) through thin wrappers around the same imported functions; no entry rule is re-implemented.

**Gate (before any random entry is read):** each list's published net R (its own walker, x1 cost) must reproduce
`systems-book-sizing`'s gate on D and C (n exactly; total net R within 0.05R). If not, the study stops and reports the mismatch.

## Periods (fill time)

- early: 2020-01-01 to 2023-12-31, reported only (rule 4); OBS and DOM from 2021 (their harnesses' warm-up).
- D (discovery): 2024-01-01 to 2025-06-30. Nothing is chosen in this study (no setting, no rule), so D is reported, not used.
- C (confirmation, judged): 2025-07-01 to the Nasdaq candles' end (2026-11-23; gold trades after it are dropped, as in
  `systems-book-sizing`).

## The matched random entry (200 for every real trade, one fixed seed)

For a real trade with fill time ts in market M:

- **Where and when**: the open of a 5-minute candle drawn uniformly, with replacement, from every 5-minute candle of M whose open
  time is in the same UTC calendar month and the same UTC clock hour as the real fill's 5-minute candle. Candles whose walk would
  run past the end of the data are not drawn.
- **Side**: the real trade's side.
- **Stop**: distance = k x ATR(random time), k = real stop distance / ATR(real fill time). ATR(t) = the mean true range of the 14
  last H1 candles completed before t (H1 candles built from the 5-minute candles of M).
- **Target**: the same multiple of R as the real trade's target (none if the real trade has none: VB).
- **Time exit**: VB: at 21:00 UTC of the entry day (its own rule). Every other system: after the same number of 5-minute candles as
  the real trade's longest possible hold (from its fill candle to its own time-exit deadline: the engine's fill + hold candles of
  its timeframe for OBS, BOS, NQ2 and ONQ; two days for DOM).
- **Costs**: gold $0.30 / stop distance, plus for a buy `FIN.xau.long` x entry x nights held / stop distance (`council/fills.mjs`
  `nights`, Wednesday triple); Nasdaq 2.7e-5 x entry / stop distance, plus for a buy 0.62 x nights / stop distance. Twice the cost
  doubles both.

**One walk for both** (so the comparison is not about two different walkers): on 5-minute candles; on the fill candle only the stop
is checked; from the next candle: an open beyond the stop exits at that open; a low (buy) / high (sell) through the stop exits at the
stop; a high / low through the target exits at the target (the stop first when both are in one candle); otherwise out at the close of
the last candle of the time exit. The **real trade is re-walked** the same way: from the first 5-minute candle at or after its fill
candle's open whose range contains its fill price, with its own fill, stop price, target price and deadline. The published net R (the
system's own walker) is reported beside it; the comparison uses the re-walked real trade. If, on C, the re-walked mean differs from the
published mean by more than 0.05R a trade for a system, it is flagged, and the excess against the published figure is also given.

## Measures (per system, per period, all trades and buys / sells apart, at x1 and x2 cost)

- n; published net R a trade; re-walked net R a trade (the real); the random baseline's mean net R a trade (over all draws).
- Spread: the SD over the 200 random lists (list d = draw d of every trade) of their mean net R a trade.
- **Excess** = real minus random mean, a trade; its **calendar-month t** (each trade's excess summed by fill month; every calendar
  month of the period counts, a month with no trade = 0); one-sided p from Student's t with (months - 1) degrees of freedom.
- **Beat share**: the share of the 200 random lists whose mean net R a trade is below the real list's; p_draw = (1 + number of random
  lists at or above the real) / 201.
- Described: the random baseline's buys and sells apart (what drift alone pays a buy and a sell in that system's hours and months).

## Test and bar (judged on C; 6 tests, one a system, Holm together over the six month-t p values)

A system **beats drift** when all four hold on C: (a) excess > 0; (b) Holm-adjusted p < 0.05; (c) excess > 0 at twice the cost;
(d) p_draw < 0.05. Otherwise it is **no better than a random entry** taken the same way. Buys and sells apart are reported, not judged.

**Verdict: PASS** if at least one system beats drift (the verdict line names each system's answer); **FAIL** if none does.

Placebo note: no rule or setting is chosen here, so side-flipped twins of a chosen rule do not apply; the random baseline itself is
the placebo.

## Files

`research/edge/systems-vs-random/study.mjs` (run: `TMPDIR=<scratch> node --max-old-space-size=6000 study.mjs <edge-data dir> <extra
gold file>`), `result.json`, `RESULT.md`.
