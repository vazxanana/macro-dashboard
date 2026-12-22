# V3: at 1R, first stop to breakeven and a second trade (written 22 Dec 2026, before any result)

**Question (owner):** a re-entry when the trade is at 1:1, with the first at breakeven.

**Trades**: V3's own (`v3-one-slot/run.mjs`), 2015-2020 and 2021-2026, walked on 5-minute candles.
- **A** V3 as it is. **B** at +1R the stop goes to the entry. **C** (the question) B plus a second trade of the same size opened at +1R, its
  stop at the first entry (1R away), the first trade's own target and time limit. **D** the second trade alone, first stop left as it is.
- The most that can be lost from any moment on is 1R in A, B and C, and up to 2R in D.
- Order in a candle: the original stop first; the new stop counts from the next candle, or in the same one if it closes beyond the entry. For
  rules that wait for a price, +1R does not count in the candle of the fill.
- Costs: price-scaled (gold 0.35 / 3,000, Nasdaq 2 / 20,000 of the entry), paid by each trade. Fixed costs shown.

**PASS (C)**: total above A in BOTH periods, paired t of the difference 2 or more over both, and result per worst drawdown not lower than A
in either period. B and D are shown and cannot pass. 2021-2026 is in sample for V3. The slot is kept as in A.
