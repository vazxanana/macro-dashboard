# Proposal: no new l1 / l5 trade on US CPI, payrolls or FOMC days (5 Dec 2026)

From `research/edge/nas100-systems-drawdown` (pre-registered; chosen on 2024-01 to 2025-06, judged on 2025-07 to now). A proposal
only (rule 3): nothing is changed until the owner decides.

**What it would change**: the Nasdaq demo job (`council/nq-demo.mjs`, rules l1 and l5) and the NQ2 desk would open no new trade on a
UTC day with a US CPI, payrolls or FOMC release. Entries, stops, targets and time exits stay as they are; open trades are untouched.
The live account does not trade l1 / l5 today (`live.only` is Obsidian), so this touches the demo job and the desk only.

**What the study found** (after costs, 1R a trade, OANDA mid candles):

| Window | Net R without → with | Max drawdown without → with |
|---|---|---|
| 2020-2023 | +350.1R → +292.3R | 22.3R → 21.2R |
| 2024-01 to 2025-06 (chosen here) | +152.1R → +129.4R | 20.2R → 12.0R |
| 2025-07 to now (judged here) | +46.6R → +58.6R | 21.7R → 19.6R |

It is the one lever of the eight judged that met the pre-registered bar. **The evidence is thin**: random skipping of the same
number of trades does as well on the judged window one time in nine, and outside that window the skipped trades earned (about a sixth
of the net R). It trades some profit for a smaller drawdown; it is not an edge.

**The owner's choice**: (a) leave l1 / l5 as they are (the helper's lean: the effect is weak), or (b) skip release days on the demo
job and let its forward record show the difference.
