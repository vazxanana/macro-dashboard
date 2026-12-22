# V3's two waiting-order rules, entered at the next 5-minute check (written 22 Dec 2026, before any result)

**Question.** Two of V3's seven rules enter when price comes back to a waiting price. The demo desk sends market orders at a 5-minute
opening only. V3 decides whether to take these trades at the moment of the touch, so an order resting at the broker would also fill
trades V3 refuses. Can the demo desk instead take the trade at the first opening after the candle that touched the price?

**Data.** V3's own paper trades of the two rules in 2025 and 2026 (the years with 5-minute candles at hand), OANDA mid candles.
Which trades exist is taken from the paper book, so this tests the later entry only, not the rules. The rules were developed on much of
this history: a pass is not new evidence of an edge.

**One variant.** Entry = open of the 5-minute candle after the touching one. Skipped when (a) the touching candle already reached the
stop or target, or (b) that open is more than a quarter of the stop distance from the paper entry (the desk's own limit). Stop and
target keep the paper trade's distances from the real entry. Same time limit. A candle that holds both stop and target counts as the
stop; an open beyond the stop fills there. Cost: $0.35 gold, 2.0 points Nasdaq a trade.

**Control.** The paper entry replayed by the same code must agree with the stored results.

**Pass, all of:** mean above 0 with t of at least 2 over both years together; each year above 0; each rule above 0.
Anything else: the desk keeps leaving these two rules out.
