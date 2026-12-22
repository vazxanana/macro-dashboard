# V3's single slot: is it holding back good trades? (written 22 Dec 2026, before any result)

**How V3 works.** Seven rules on two markets make raw signals. Each passes a base filter, a context filter and a set of refusal checks.
Whatever is left competes for ONE slot: V3 holds one trade at a time over both markets. Two of the seven rules enter at a waiting price;
the demo desk cannot trade them, yet their paper trades still take the slot, so demo sits out while they run.

**Data.** OANDA 5-minute mid candles, December 2019 to December 2026; books for 2021 to 2026, rebuilt with V3's own code. Costs $0.35
gold, 2.0 points Nasdaq a trade. Drawdown on closed trades in R.

**Books**
- A: V3 as published (all seven rules, one slot). Control: must reproduce the published record.
- B: what demo trades today = A without the two waiting-price rules.
- C: the two rules leave before the slot is given, so demo's five rules have the slot to themselves.
- D: all seven rules, one slot per market.
- E: five rules, one slot per market.

**Decisions, for demo only.** C, and separately E, replaces B when all hold:
1. the total is above B's in 2021-2024 and in 2025-2026;
2. the trades it adds (not in B) have a mean above zero with t of at least 2;
3. total / worst drawdown is not below B's.
If both pass, the one with the higher total / worst drawdown is proposed. D is reported for the page only, by the same marks against A.

**Description only, no decision.** What each refusal check turns away: number, mean and t of the refused trades on their own.
V3's checks were chosen on this same history, so refused trades are expected to look bad; one that looks good is the finding to follow up.

**Limits.** All years were seen when V3 was built, with one slot. Nothing here is out-of-sample evidence that V3 has an edge. Two open
trades also means up to 0.5 % at risk instead of 0.25 %. The owner decides any change.
