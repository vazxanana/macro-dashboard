# Does V3 lose less where the original desk agrees with it? (written 22 Dec 2026, before any result)

**Question (owner):** where do the original desk and V3 match, and could that avoid some losses?

**Data.** V3's trades (its published book) and every signal of its seven rules before V3's checks, rebuilt for 2015-2020 and
2021-2026 (`v3-one-slot/run.mjs`). For 2026 also the original desk's own record, all its rules.

**Groups**, for each V3 trade, from the other rules' signals in the same market in the 4 hours up to and including its entry:
- **agree**: at least one, all on V3's side; **clash**: at least one on the other side; **alone**: none.

**Tests**, costs scaled with price (gold 0.35 / 3,000, Nasdaq 2 / 20,000 of the entry); fixed costs shown beside them.
1. Skip clash trades: PASS if clash trades lose on average in BOTH periods and do worse than the rest by Welch t of 2 or more over both.
2. Take agree trades only: PASS if agree beats the rest in BOTH periods, by Welch t of 2 or more over both, and is above zero in both.
Holm at 5 % over the two. Windows of 1 and 12 hours, and each market, are shown and cannot pass. 2021-2026 is in sample for V3.
A pass is a proposal for the owner, never a live change.
