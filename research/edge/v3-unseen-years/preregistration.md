# V3 on years before its record: 2015 to 2020 (written 22 Dec 2026, before any result)

**Why.** `v3-one-slot` showed that V3's signals before its refusal checks are worth about nothing after costs on 2021-2026, and that
trades which passed every check but were blocked only by the busy slot lose. All of V3's result comes from checks chosen on 2021-2026.
The years before are the nearest thing to a fair test.

**What is run.** V3 exactly as it trades, revision 043c34464cc5, through `v3-one-slot/run.mjs` (which reproduces all 1,536 published
trades). No setting is changed. OANDA 5-minute mid candles, the same VIX and daily files, years 2015 to 2020.

**What is not clean.** The refusal checks were fitted on 2021-2026 only. The seven rules and the base filter are older; some of their
studies read 2018-2020, and possibly earlier years. So a pass is weaker evidence than a fail.

**Costs.** Main: $0.35 gold and 2.0 points Nasdaq, as for 2021-2026. The Nasdaq was at 4,000 to 13,000 then, so a fixed 2 points weighs
more in R; the second column scales the cost with price (gold 0.35 / 3,000 and Nasdaq 2 / 20,000 of the entry), and the third has none.

**Marks**
1. V3 (book A) holds up when its mean is above zero with t of at least 2 and at least four of the six years are positive, on the
   main cost AND on the scaled cost. Holds up on the scaled cost only = "unclear". Else = "does not hold up".
2. The checks work when trades V3 takes beat the trades its checks refuse by a difference with t of at least 2.
The five rules demo can trade (book B) are reported the same way. Nothing in V3 is changed on this result without the owner.
