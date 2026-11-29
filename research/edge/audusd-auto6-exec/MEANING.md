The primary rule fails at the broker's quotes and the second keeps its result.

- **a1 (M5 CHoCH faded, 19-22 UTC) FAILS**: +0.101R a trade on mid candles becomes -0.107R at the broker's ticks and -0.223R after
  commission and financing (n 344, month t -3.27). Its stop is about 6 pips and 282 of its 344 trades are open over the 21:00-22:59
  UTC rollover, when the raw-spread account widens: stop-outs fill at -1.25R on average (-0.66R on mid), and 43 of 387 orders had
  no quote to enter on. This is what the pre-registration feared: the result was the mid candles' rollover, not a trade.
- **a2 (M15 return to an engulf zone, 11-14 UTC, out after an hour) PASSES**: +0.168R a trade after commission (n 319, month t
  3.32, Holm p 0.001); every order quoted and resolved; quoted spread 0 at every entry, no night held. It lives on the time
  exits (256 of 319, +0.46R each); the 6R target was reached twice. Even by side and by year (2025 +0.18R, 2026 +0.16R).

What the pass does NOT say:

- a2 was found on these same years among billions of tries; its 6R target is decoration (it is an "in for an hour" rule), so its
  record is the drift of the London / New York overlap hour after an engulf retest, on one market, 22 months.
- One demo broker's quotes; slippage on a real account is not measured.

a2 is a candidate for a forward record at most, never an edge. a1 is closed. No variant on these years.
