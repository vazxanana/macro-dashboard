# Obsidian V2 prospective paper check

Freeze the V2 single-position book as control. Compare the 30-trade and 60-trade pauses already studied. No further fitting. Also report the original strategy with identical portfolio capacity. Start a fresh account at 00:00 UTC on 20 December 2026 after the historical sample. Use history through 18 December only for the control check and prior closed shadow trades. Reset open risk annually. Ignore incomplete candles. Count a closed trade only after the exit candle closes. Do not mix the simulated observations with broker fills.

Before reporting, match every 2026 V2 closed trade through 18 December to the protected dataset and compare the net and drawdown. Verify the replay using shorter input prefixes. Fail closed on missing calendar coverage or an unmatched clock. Report the shadow decisions separately and show realized drawdown, costs doubled, monthly net and the result after removing the two best wins. No promotion or trading action. First review after 150 closed control trades and at least three full calendar months. An early lead is descriptive only.

Use a read-only job and retain the private reports as workflow artifacts. The production dashboard and trading engine are independent of this check.
