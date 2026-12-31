# Aureum Desk quality checks

These changes are for local review. The public homepage and live accounts are out of scope.

## First pass

- [x] Keep the same account selected in the X Charts P&L dock. If the account disappears, remove its figures and require an explicit choice before showing another account.
- [x] Build individual position rows only while the list is expanded. Clear the rows when it closes.
- [x] Discard late replies after the chart feed stops. Check that the dock still opens, closes and updates on phone and desktop.
- [x] Stop the private Home account request when the page is hidden. Replace stale owner risk figures after a failed refresh or 85 seconds without a fresh reading. Clear the matching cached market list.
- [x] Hide revealed passwords when leaving the sign-in page or submitting the form. Clear the field on success and restore the visibility button after a failed attempt.

## Local verification

Use simulated responses. Never submit a live order.

- Check the dock at 320, 390 and 1440 pixels. Switch between accounts with different currencies, remove the selected account from the feed, and explicitly choose a replacement.
- Check the owner Home risk panel with an initial result, a failed refresh and a recovered connection. Confirm the previous P&L disappears while the reading is unavailable.
- Reveal a test password, leave the page, retry a failed sign-in and verify that the field clears before the welcome screen.

## Follow-up checks

- [x] Support arrow keys, Home and End on the Trade tabs. Keep keyboard focus on the active control when opening and closing Twin and the P&L dock.
- [x] Reject anonymous access to the private Twin pressure endpoint in the regression suite.
- [x] Ignore superseded balance requests and clear cached amounts when the cTrader connection changes.
- [x] Reject delayed, crossed and out-of-order quotes on Markets. Stop unnecessary streams while hidden and keep selected live alerts active.
- [x] Remove unsupported lookbehind syntax from companion speech parsing and test instrument names and timeframes.
- [x] Open and dismiss Trade five times per viewport. The instrumented account stream peaked at one connection. No account stream or new refresh interval remained after each dismissal.
- [x] Simulate an unavailable account service followed by recovery at 320, 390 and 1440 pixels. Verify delayed balance responses separately with the regression tests.

## Account data and recovery

- [x] Match open positions to broker valuations by ID. Withhold P&L and equity when a reading is missing. Keep zero for a confirmed flat account.
- [x] Publish balances and open positions together. Remove the prior day's closed result at midnight UTC and refresh it.
- [x] Stop pending reads and release sockets if a tab disconnects during startup. Set a ten-second connection timeout for read-only sessions.
- [x] Clear the P&L dock and pending order preview on an offline event. Reconnect once even after duplicate online events. Reconnection only requests data.
- [x] Verify connection recovery at 320, 390 and 1440 pixels using simulated accounts. Each size completed five additional open and close cycles with no remaining Trade stream or refresh interval.

These checks cover local browser simulations and automated tests with fake broker responses. They do not measure broker or exchange latency on a live account.
