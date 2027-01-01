# Rithmic prop accounts on X Charts: Implementation Plan (part 1 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Do not start** until the three points under "Before any code" in the spec are met: Rithmic's kit and terms, a firm's written yes, the owner's approval of fees.

**Goal:** Build the parts that do not depend on Rithmic's protocol: who may use it, the order rules, and the stored connection.

**Architecture:** Pure rules in one module, storage and sealing in another, both tested offline. Part 2 (written once the
developer kit is here) adds the Durable Object session, the protocol, the Profile connect card, the Users page switch, the ticket
destinations and `/privacy`.

**Tech Stack:** Cloudflare Worker, CommonJS in `api/`, D1, `node:crypto`, `node:test`.

**Spec:** `docs/superpowers/specs/2027-01-01-rithmic-x-charts-design.md`

## Global Constraints
- Evaluation and sim-funded accounts only. Anything not shown to be simulated is refused.
- Every order carries a stop. A stop moves closer only.
- Micro contracts only at first: MGC ($10 a point, tick 0.1) and MNQ ($2 a point, tick 0.25). Whole contracts, never rounded up.
- No order until the chart-to-futures difference is measured.
- Flat by 16:00 New York. No opposite positions across one user's accounts.
- Off by default for every member.
- No model names in repo files. No Rithmic protocol files in this repository unless its terms allow it.
- A new `api/` file must pass `node --check`. Run `node --test tests/*.test.mjs tests/*.test.js` before each push.

## Review Focus
1. A stop between two ticks: it is rounded toward the entry, so the risk never grows (Task 2).
2. A stale price difference (feed paused): no order, not an old difference (Task 2).
3. New York clock changes: 16:00 means New York time in January and in July (Task 2).
4. Deleting an account leaves no firm password behind (Task 3).
5. A double click, a partial fill, or an order with no answer: one order, the stop sized to what filled, never resent (part 2).

---

### Task 1: The permission

**Files:** Modify `api/users.js` (`PERM_KEYS`). Test `tests/users-perms.test.mjs`.

**Interfaces:** Produces `perms.propTrade: boolean`, absent meaning off.

- [ ] **Step 1:** Write the test `propTrade is a yes/no permission, off unless set`: a save with `propTrade: true` keeps it; `propTrade: 'yes'` is rejected; a member saved without it has no `propTrade`. Follow the file's existing save helper.
- [ ] **Step 2:** Run `node --test tests/users-perms.test.mjs`. Expected: FAIL (unknown key rejected).
- [ ] **Step 3:** Add `'propTrade'` to `PERM_KEYS`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `Add the propTrade permission`.

### Task 2: The order rules

**Files:** Create `api/_prop-rules.js`, `tests/prop-rules.test.mjs`.

**Interfaces:** Produces
- `CONTRACTS = { xau: { root: 'MGC', point: 10, tick: 0.1 }, nas100: { root: 'MNQ', point: 2, tick: 0.25 } }`
- `offset(samples: {t:number, chart:number, future:number}[], now: number): number|null` (median of `future - chart` over the last 5 minutes; null under 5 samples or if the newest is over 30 s old)
- `levels({market, side: 'buy'|'sell', entry, stop, target: number|null, offset}): {entry, stop, target}` (moved by the offset; stop and target rounded to the tick toward the entry)
- `contracts({market, entry, stop, riskUsd, roomUsd}): {qty, risk} | {why: string}` (each = (|entry - stop| + 2 ticks) x point; qty = floor(min(riskUsd, roomUsd) / each))
- `room({balance, floor, dayPnl, openRisk, dayUsd}): number` (the smaller of `balance - openRisk - floor` and `dayUsd + dayPnl - openRisk`, never below 0)
- `open(now: Date): boolean` (false from 16:00 to 18:00 New York and over the weekend, Friday 16:00 to Sunday 18:00)
- `opposite(positions: {market, side}[], order: {market, side}): boolean`

- [ ] **Step 1:** Write the tests:
  - `offset` of five samples with differences 3, 3.2, 2.8, 3.1, 40 is `3.1`; four samples give `null`; newest 31 s old gives `null`.
  - `levels` buy xau, entry 4000, stop 3990.04, target 4020.06, offset 3 gives `{entry: 4003, stop: 3993.1, target: 4023}`; the sell mirror rounds the stop down.
  - `contracts` xau, stop distance 5, riskUsd 250, roomUsd 1000 gives `{qty: 4, risk: 208}`; riskUsd 40 gives `why`.
  - `room({balance: 50000, floor: 48500, dayPnl: -200, openRisk: 100, dayUsd: 500})` is `200`; at the floor it is `0`.
  - `open` is false at `2027-01-04T21:00:00Z` and `2027-07-05T20:00:00Z` (both 16:00 New York), true one minute earlier, false on Saturday.
  - `opposite([{market:'xau',side:'buy'}], {market:'xau',side:'sell'})` is true; another market is false.
- [ ] **Step 2:** Run `node --test tests/prop-rules.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement. Use `Intl.DateTimeFormat` with `America/New_York` for `open`; round in whole ticks to avoid float drift.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `Add the prop account order rules`.

### Task 3: The stored connection

**Files:** Create `api/_prop-store.js`, `tests/prop-store.test.mjs`. Modify `api/account.js` (`TABLES`).

**Interfaces:** Produces
- `save(db, env, user, {system, login, password, accounts: {id: string, floor: number}[], riskUsd, dayUsd}): Promise<void>`
- `view(db, user): Promise<{system, login, accounts, riskUsd, dayUsd}|null>` (never the password)
- `secret(db, env, user): Promise<string>` (the password, for the session only)
- `remove(db, user): Promise<void>`
- `allowed(system: string, simulated: readonly string[]): boolean`

Table `prop_links(account_key TEXT PRIMARY KEY, system TEXT, login TEXT, sealed TEXT, settings TEXT, changed_at INTEGER)`.
Password sealed with AES-256-GCM under the Worker secret `PROP_LINK_KEY` (32 characters or more), user and system as additional data, as in `api/_tester-key-vault.js`.

- [ ] **Step 1:** Write the tests, with the in-memory D1 helper from `tests/chart-trade.test.mjs`:
  - save then `secret` returns the password; the table's text does not contain it; `view` has no `password` or `sealed`.
  - a sealed value copied to another user's row fails to open.
  - without `PROP_LINK_KEY`, `save` rejects and writes nothing.
  - an account with no floor above 0 is rejected.
  - `allowed('Any', [])` is false; only a listed system name is true.
  - after `remove`, `view` is null.
- [ ] **Step 2:** Run `node --test tests/prop-store.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement, and add `prop_links: 'account_key'` to `TABLES` in `api/account.js`.
- [ ] **Step 4:** Run `node --test tests/prop-store.test.mjs tests/account-delete.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit `Store prop firm connections sealed`.
