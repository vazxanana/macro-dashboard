# Pre-registration: gold-bos-london-forward (5 Dec 2026)

Owner, 5 Dec 2026, asked whether to set up a forward paper record of the M30 BOS pullback in London hours: "Yes". Paper research
only: nothing is traded, alerted, mirrored or copied, and no council member or live job reads its file. Any later step (a paper
desk, a demo account) is a separate decision of the owner's (rule 3).

Written and pushed alone, before any forward trade has been computed. The last candle any study of this rule read is 4 Dec 2026
(`gold-recent-search`, `gold-bos-london-exec`).

## The rule (frozen)
`gold-recent-search`'s one survivor, key `30m|bo2bos|noctx|none|lim|atr3|rr2|7-12`, its `g` read from that study's
`result.json`; orders exactly as `gold-bos-london-exec/orders.mjs` `orders()` (the engine's own sequence: an M30 close beyond the
last 2-a-side swing with the structure; a limit 0.5 ATR(14) behind the close, alive 6 candles; only signals whose next candle
opens 07:00-11:59 UTC; stop 3 ATR from the fill; 2R; out after 48 candles). Every trade has its stop.

## Data, days, cost
- OANDA mid XAU/USD M5 through the site's candle service (the forward workflow's `gold-gap-open/fetch.mjs`, from 1 Oct 2026 as
  warm-up), cleaned by `gold-robust-search` `clean()`, M30 built from M5.
- **Forward trades** = orders placed from **2026-12-07 00:00 UTC** onwards. A trade counts once it is closed on the candles
  (stop, target or the 48-candle limit); an order whose limit window or trade is still open is shown as pending.
- **Net R** = the mid R after $0.30 (the engine's cost), less commission 0.000024 x the fill a side (both sides), less on a buy
  financing 0.000148 x the fill a night (`council/fills.mjs` `nights`). The broker-tick study found tick fills as good as mid
  (+0.009R) and these costs about 0.02R a trade.

## The expected range (fixed now)
`baseline.json` = the rule's trades on 2025-07-01 to 2026-12-04 (the months it was not chosen on), net as above, computed once
now from the research candle cache. Two worlds: **A, as measured** (those trades) and **B, no edge** (the same less their mean).
For N closed forward trades, each world's total is drawn 20,000 times by resampling whole calendar months of the baseline with
replacement (seed 20261205), joined in draw order and cut at N. Reported at every update: A's 5th / 50th / 95th percentile and
B's 95th percentile of the total at N.

## Readings and checkpoints
- Every update: **too few** while N < 20; **below the measured range** when the total is under A's 5th percentile; **ahead of a
  no-edge rule** when above B's 95th; **undecided** otherwise. Also shown: n, win rate, net R a trade, total, month-sum t, worst
  drawdown, buys and sells, pending orders.
- **N >= 50 (about 8 months)**: below A's 5th percentile = **fails** (the rule did not hold on new candles; it should not go to a
  demo account). Otherwise **holds so far**.
- **N >= 100 (about 16 months)**: **confirmed** only if above B's 95th percentile and month-sum t >= 2; **fails** if below A's 5th;
  else **not shown either way**.
The first crossing of a checkpoint stands (the previous file is read back). Nothing is chosen after this file is pushed.
