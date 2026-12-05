# The M30 BOS pullback in London hours at the broker's own ticks (result)

**Verdict: PASS. At the broker's own XAUUSD bid and ask, after commission and financing: 2025-01-01 to the end +0.255R a trade (n 149, month t 2.6689; mid +0.276R, n 151); 2025-07-01 to the end +0.282R (n 105, month t 2.5894; mid +0.295R). T1 passes, T2 passes.**

Run 2026-12-05 as pre-registered (`PREREGISTRATION.md` and its amendment, each committed alone before any tick was read). Paper research
only: nothing live changed. The rule is `gold-recent-search`'s one survivor (key `30m|bo2bos|noctx|none|lim|atr3|rr2|7-12`), chosen on 2024-01 to 2025-06.

## What was run

Every limit order of the rule placed 2025-01-01 to 2026-12-04 (193 orders). The limit is moved onto the broker's price basis
at placement; a buy fills at the first ASK at or below it (a sell: the BID at or above), stop 3 ATR and 2R from that fill, closing-side
ticks for both, else the quote at the 48th M30 close. Net = tick R less commission (0.000024 of the price a side) and, on a buy,
financing (0.000148 of the price a night, `council/fills.mjs` nights). Month t counts every calendar month (an empty month = 0).

| Period | Orders | No placement quote | Exit unresolved | Fills: both / mid only / tick only / neither | Trades at the ticks | Won | Mid net R (n, month t) | Tick R | Net R at the ticks (month t) | Test |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---|
| 2025-01-01 to the end | 193 | 0 | 0 | 149 / 2 / 0 / 42 | 149 | 50.3 % | +0.276 (151, 2.6151) | +0.273 | +0.255 (2.6689) | T1 passes |
| 2025-07-01 to the end | 139 | 0 | 0 | 105 / 1 / 0 / 33 | 105 | 50.5 % | +0.295 (106, 2.4783) | +0.299 | +0.282 (2.5894) | T2 passes |

On the 149 orders filled both on mid and at the ticks: mid net +0.253R, tick net +0.255R (tick minus mid before costs +0.009R). The 0 orders filled only at the ticks: n/aR net. Entry spread in R: median 0.0021, 90th percentile 0.0061; commission 0.0072R, financing 0.0111R a trade (0.4698 nights on average). Unresolved: {}.

| 2025-01-01 to the end | n | Tick R | Net R | Mid net R (same orders) |
|---|---:|---:|---:|---:|
| stop | 64 | −1.018 | −1.033 | −1.021 |
| target | 43 | +2.000 | +1.980 | +1.974 |
| time | 42 | +0.473 | +0.451 | +0.432 |
| 2025 | 91 | +0.228 | +0.205 | +0.202 |
| 2026 | 58 | +0.343 | +0.333 | +0.334 |
| buy | 89 | +0.231 | +0.205 | +0.209 |
| sell | 60 | +0.336 | +0.329 | +0.318 |

## What it means

The broker's own prices do not hurt the rule: on the same orders the tick fills were as good as mid (+0.009R before costs), the
entry spread is about 0.002R and commission plus financing take about 0.02R a trade. So the mid result of `gold-recent-search`
stands at the broker: +0.28R a trade on the months the rule was not chosen on (2025-07 onwards, 105 trades, month t 2.59).

What this does not change:
- T1's window (2025-01 onwards) includes six months the rule was chosen on (2025-01 to 2025-06); T2, the unseen months, is the
  clean test.
- In the search that found it, side-flipped placebo rules passed discovery as often as real ones, and the rule lost on 2020-2023
  (-0.063R). It is a rule of the recent gold market, not of every period.
- 105 trades, about 6 a month: one bad quarter moves the figure a lot.

So it is a candidate, not an edge yet. The next step is a forward paper record (a paper desk or a demo account, every order with
its stop), put to the owner: rule 3, nothing live changed.
