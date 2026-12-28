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

## Next checks

- [ ] Check keyboard use and focus across Trade and Twin, including the dock close button and account selector.
- [ ] Check background work across private market and journal views and repeated navigation.
- [ ] Check loading and recovery on narrow screens and slow connections.

