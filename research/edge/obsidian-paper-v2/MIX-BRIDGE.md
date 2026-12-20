# Read-only paper feed verification · 20 December 2026

[Verified run](https://github.com/vazxanana/macro-dashboard/actions/runs/50622246418) · [Workflow](../../../.github/workflows/obsidian-bridge.yml) · [Adapter](mix-bridge.mjs) · [Frozen rules](MIX-PLAN.md)

The adapter connects completed AureumDesk OANDA gold and Nasdaq M5 bars, Cboe daily VIX and the council-data Nasdaq and SPX500 daily series to the paper scorer. It creates a separate directional opportunity stream, including skipped outcomes, without touching live broker records. The council-data ledger supplies the observation cutoff only. Gold simulation is separate from the existing forward record validator. The cutoff on this run was 18 December 2026 at 22:00 UTC. Forward status is waiting, with no eligible observations since inception is 21 December 2026 at 00:00 UTC.

## Historical parity

Replay started flat in January 2026 with shadow histories generated from 2025. All four net values agreed with the independent portfolio calculation in [mix-results.jsonl](mix-results.jsonl) to five decimal places. The final per-market histories matched the frozen seed exactly.

| Through 18 December 2026 | Closed | Net R | Realized DD R |
|---|---:|---:|---:|
| Sweep | 497 | 131.06943 | 9.48985 |
| London, Nasdaq divergence and volatility | 468 | 121.93176 | 7.58937 |
| Sweep, doubled costs | 482 | 117.29985 | 9.84104 |
| Three filters, doubled costs | 454 | 111.67005 | 8.55979 |

The three filters reduced drawdown but trailed sweep by 9.14R in 2026. Historical parity establishes implementation agreement only. These observations cannot count toward the forward milestone.

Six scorer tests passed. A fresh request from 1 November to 18 December inclusive matched all timestamps, OHLC and volumes for 9,603 gold and 9,565 Nasdaq candles against the hash-checked annual inputs. Extending an early December replay from 10 December 00:00 UTC up to the end of 18 December left all 28 earlier gold events and 36 earlier Nasdaq events unchanged. This check covers one cutoff and cannot guarantee against future feed revisions.

## Operation

The branch workflow runs on changes to its adapter, scorer or workflow. It has read-only repository permissions and no recurring trigger. Each run verifies historical data and then rebuilds the observation from 21 December with November warm-up, starting flat with the frozen shadow seed. It uploads paper-events.jsonl and paper-score.json for 30 days. An empty event file before inception is expected. Missing required indicators or a failed historical check stop publication.

This is a point-in-time replay, not an immutable forward record. Compare overlapping events across snapshots and check completeness before counting results. No scheduled collection, deployment, order routing or automatic promotion is enabled.
