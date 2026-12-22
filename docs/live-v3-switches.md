# Live workspace: Obsidian V3 order switches

Accounts & orders gives each linked cTrader account the same V3 switch interface. Demo and live remain clearly marked and are never interchangeable for execution. Turning an account on requires a deliberate account-specific confirmation, an owner session, and a server-verified account, account type, trade grant, risk configuration, feed and routing readiness. A viewing grant cannot be used to send orders.

**Stop all V3 orders** clears every account's authorization in a single durable database update. It blocks new V3 submissions only; it does not close or cancel orders already at the broker, change their protections, or touch the original live runner or the manual demo test. Explicitly restarting one account will not restart any other. A confirmation made against an earlier state cannot override a later Stop All.

The owner-only control API and database are implemented. Demo accounts: the order path is `docs/obsidian-v3-demo.md`; Turn On is available while its market job is running. Live accounts have no V3 order path and cannot be turned on. A production runner must read the identity- and type-bound switch record immediately before submission, compare its control epoch to the one used when planning the order, and treat a missing or stale state as disabled. Any dispatch already sent to the broker before a stop must be reconciled or managed separately.

Validation: full app build, unit tests for account separation and the in-flight start/Stop All race, and mock-browser confirmation and stop flows in desktop/mobile light and dark layouts. Tests do not place any orders or enable real accounts.

The owner's Live connection requests cTrader's trading scope. It requires the signed-in owner, same-origin initiation, matching OAuth state, affirmative broker scope and a verifiable account list. Tokens are separately encrypted and not copied to the original runner or member profile. Old view grants continue to display data until replaced in Live. Authorizing accounts never arms V3; the separately reviewed manual test only accepts a demo-only grant and revalidates it at execution.
