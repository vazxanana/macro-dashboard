# Obsidian → V3: demo cutover and rollback

**Draft; this document does not switch either runner or authorize any order.**
The owner asked for V3 to replace original Obsidian. Start with one owner-controlled cTrader demo account; never migrate live or member accounts as part of this cutover. Retain the original for rollback and keep its journal intact.

## Why this cannot be a workflow rename

The original `.github/workflows/council.yml` groups owner, member, and Council demo passes in one locked loop. Its `council/live-obsidian.mjs` both submits new entries and manages existing positions, including restoring a missing stop or closing a position when protection fails. Stopping that workflow or replacing the script would affect accounts other than the chosen demo and could remove the protective management pass. Do not copy its credentials, entry path or journal into V3.

## Gates before switching the selected demo

1. Choose and independently verify the exact owner demo account. Capture a read-only reconciliation of positions, pending orders and unknown/in-flight broker outcomes. If any are present or reconciliation is unavailable, do not switch. Do not close or cancel anything to make the check pass.
2. Validate V3 signals from data known at decision time on both instruments. Archived midpoint eligibility in the delayed-entry shadow is not broker fill or P&L evidence. If adopting delayed entry, compare it against the current V3 definition before replacing the opening-tick route. Retain all other checks; do not make a late quote pass as an on-time one.
3. Prove a durable cloud runner restart with the same account, revision and signal identifiers; prove duplicate suppression, Stop All, and unknown-outcome recovery. Require verified protected demo fills on both instruments and a fresh readiness heartbeat before enabling the V3 demo control.
4. Implement a persistent per-account exclusive admission fence checked by both entry paths; leave protective reconciliation and journal reads intact. Start in original-entry mode. A fence transition must first block both entry paths, wait for the in-flight window to clear, and repeat the flat/zero-pending check. An expired heartbeat or ambiguous write never grants either runner entry rights.
5. For the selected demo only, enable V3 entries once the fence and readiness checks agree. Verify the original entry path rejects that account and that every other original account's setting is unchanged. Check restart, Stop All, and dashboard state without replaying old signals. No real-money routing in this change.

## Rollback

Stop admitting new V3 entries for that exact account. Keep protection and reconciliation available. Do not re-enable original entries until broker reconciliation confirms no open or pending exposure and no unresolved submission. Then return the fence to original-entry mode for the selected demo; preserve both journals and do not replay already-seen signals.
