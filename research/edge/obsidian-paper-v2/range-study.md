# Obsidian opening ranges and previous sessions

**Research only.** The highest retrospective combination produced 531.99R and 16.18R maximum closed drawdown over 1,753 trades through 18 December 2026. It used all three New York rules below on top of the 504.24R gold EMA band candidate. It removed 87 closed trades and admitted 16 replacements. Annual changes versus that candidate were +4.74, −0.54, +1.35, +8.11, +11.84 and +2.25R. Double-cost net was 463.46R with 17.05R drawdown.

The strong retrospective result did not translate into a reliable selection method. The two rules selected using 2021–24 reduced later returns by 43.91R. Reselecting annually using only previous years for the new rules lost ground in 2024, 2025 and 2026. Prior candidate development already used this history. Require independent forward observations before promotion.

## Retrospective rules

Each opening range starts at 09:30 New York local time, with UTC offset determined by date. Use complete M5 candles, only after the range has completed, and only through eight hours after the anchor. Preserve existing shared-slot replay. These are vetoes on existing entries.

- A skips Nasdaq longs when a low since the 15-minute opening range ended and within the last six bars fell below its floor and the latest close is back above the floor. Mirror for shorts at the ceiling.
- B skips a Nasdaq long on a fresh close above the 30-minute range high from at or below it. Mirror for shorts.
- C skips a gold long more than half a 30-minute range width above its high. Mirror for shorts.

A alone improved all six historical years. Fourteen of 15 nearby window and lookback pairs increased full net. The adjusted one-sided p for A was 0.108 across the original 198 variants using 10,000 shared quarter sign flips and the maximum normalized gain. B and C gave 0.9999 and 1. These diagnostics assume independent symmetric quarter differences and do not adjust for earlier research or post-selection combinations.

## Reproduce

Use the expanded inputs from vwap.md. Run node research/edge/obsidian-paper-v2/ledger.mjs --range-study and node --test research/edge/obsidian-paper-v2/range-study.test.mjs. The screen compares nine veto types on two markets, previous UTC and New York rollover sessions plus opening ranges of 15/30/60 minutes at UTC midnight, London 08:00 and New York 09:30. Selection requires improved net in at least 70% of training years, at least 85% of trades retained, higher total net and no higher drawdown at both cost levels. Rank by double-cost net per market.

| Variant | Trades | Net R | DD R | 2× net R | 2025–26 net R |
|---|---:|---:|---:|---:|---:|
| EMA band control | 1824 | 504.24 | 18.24 | 433.91 | 307.23 |
| gold/NY30/stretch | 1791 | 511.63 | 18.24 | 441.79 | 310.06 |
| gold/UTC15/centre | 1801 | 507.30 | 17.32 | 437.57 | 298.11 |
| nasdaq/NY15/reclaimed | 1805 | 518.48 | 18.24 | 448.77 | 313.80 |
| nasdaq/NY30/fresh | 1802 | 513.44 | 16.18 | 443.87 | 313.97 |
| nasdaq/UTC30/stretch | 1701 | 481.24 | 17.70 | 418.69 | 272.44 |
| combined | 1675 | 482.35 | 16.78 | 420.53 | 263.32 |
| expanding | 1741 | 460.21 | 22.71 | 393.56 | 269.54 |
| post-AB | 1786 | 524.60 | 16.18 | 455.58 | 318.49 |
| post-AC | 1772 | 525.87 | 18.24 | 456.65 | 316.63 |
| post-BC | 1769 | 520.83 | 16.18 | 451.74 | 316.80 |
| post-ABC | 1753 | 531.99 | 16.18 | 463.46 | 321.32 |
| sensitivity-10-3 | 1809 | 499.83 | 18.24 | 429.85 | 305.25 |
| sensitivity-10-6 | 1801 | 506.62 | 18.24 | 437.02 | 306.86 |
| sensitivity-10-9 | 1794 | 509.76 | 17.20 | 440.31 | 304.86 |
| sensitivity-15-3 | 1812 | 512.75 | 18.24 | 442.73 | 312.19 |
| sensitivity-15-6 | 1805 | 518.48 | 18.24 | 448.77 | 313.80 |
| sensitivity-15-9 | 1798 | 519.65 | 17.20 | 450.10 | 310.85 |
| sensitivity-20-3 | 1817 | 506.38 | 18.24 | 436.21 | 308.63 |
| sensitivity-20-6 | 1812 | 511.56 | 18.24 | 441.57 | 310.70 |
| sensitivity-20-9 | 1805 | 512.77 | 18.24 | 442.96 | 308.81 |
| sensitivity-25-3 | 1817 | 506.38 | 18.24 | 436.21 | 308.63 |
| sensitivity-25-6 | 1814 | 509.52 | 18.24 | 439.49 | 309.68 |
| sensitivity-25-9 | 1808 | 511.67 | 18.24 | 441.82 | 308.74 |
| sensitivity-30-3 | 1817 | 506.38 | 18.24 | 436.21 | 308.63 |
| sensitivity-30-6 | 1814 | 509.52 | 18.24 | 439.49 | 309.68 |
| sensitivity-30-9 | 1808 | 511.67 | 18.24 | 441.82 | 308.74 |
