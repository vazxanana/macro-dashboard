# Charts Pro Pine publications

Charts Pro has three different actions. **Add to chart** checks a draft against local candles and renders supported output; it never places orders. **Save** preserves private source. **Publish script** creates a separate, immutable source snapshot and an unlisted Charts Pro link. Do not publish code that contains credentials or that you do not have permission to share.

- Anyone with an unlisted link can view and copy the exact source, including people without an account. A share does not appear in a public or searchable directory. It is not a TradingView publication and does not confer an open-source licence.
- The UI must explain this exposure before submitting the explicit Publish command. The recipient sees inert source and must choose a separate action to import or run it. Editing or saving a draft is not a publication update. To release an updated snapshot, publish it separately.
- Only owner, macro and fred accounts can create or revoke publications. The publisher can revoke a link; this cannot take back copies. The snapshot never includes the owner's private files, other scripts, chart or session data.
- No protected/invite-only scripts, paid distribution, public directory, automatic execution, or claims of full TradingView compatibility in this release. Compare [TradingView's publication options](https://www.tradingview.com/pine-script-docs/writing/publishing/) for the native experience.

## Storage and verification

The same conditional update as private Astraea saves keeps the snapshot list isolated to its owner. It is bounded to ten snapshots and 256 KiB per account; each source is limited to 20,000 characters and 96 KiB of JSON-encoded bytes. Recipient links are signed with a dedicated usage label, and invalid links do not read account storage. The handler returns no owner account fields and sets no-store and no-index headers. Link tokens are passed in the page fragment rather than a query string. Rotation of the site's session secret invalidates old publication links; a publisher can create a replacement.

Run `node --test tests/tester-pine-publications.test.mjs` to check signed-link isolation, revocation, caps, account write authorization and the request adapter. A browser test should use a private test account and synthetic source; never publish actual private code for verification.
