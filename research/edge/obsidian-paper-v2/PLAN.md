# Obsidian V2 paper comparison, 19 December 2026

No changes to trading, sizing, halts or the original locked study. Discovery data have already been inspected. The 2026 desk mixes rule versions, including G1 target changes. Treat even the December slice as exploratory.

Compare the six active contributors to the 3 December paper cohort (G1/G2/G3, F1/L8/L9). The old JPY rules left the desk. Exclude M1 because it was outside that cohort. Use the existing forward cost constants, equal R per fill, Nasdaq before 20 UTC, F1 outside 06 UTC, one open position per instrument and side. Process entries chronologically with ID tie breaks and release positions on exit. Include open records for occupancy only. For the December and future windows require live desk origin and first observation within 15 minutes. The historical replay cannot reconstruct feed latency, broker fills, drift, size, account settings, news locks or balance constraints.

Two separate challengers, with no combined or optimised variant:
- Skip L8 in the 09 UTC hour, as suggested in the 13 December research proposal.
- Reject entries with modelled round-trip friction above 0.05R, evaluated before entry. The threshold is a research assumption. Keep eligibility unchanged for the double-cost stress.

Use a fresh flat start on 20 December 2026 00:00 UTC. Freeze the first 300 eligible baseline entries, wait for all accepted entries through that entry timestamp to close, and compare paired daily net R by UTC entry day. Report interim results separately. Require positive incremental R at both normal and double costs, positive standalone double-cost R, no deeper closed drawdown, at least 20 changed entry days and a positive lower bound at the 2.5th percentile of 5,000 paired five-active-day circular block bootstrap replicates. This is a conservative screening rule across two candidates. A pass merits independent replication only. A thin sample stays inconclusive. Never enable a candidate automatically.
