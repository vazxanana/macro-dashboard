# Astraea private chart reviews

The desk owner can open **Results → Send private chart review** after a current completed backtest. The preview is built locally before sending. Review the chart, enter one exact active member username, and send. The recipient opens **Review the trade chart** from the desk notification; this does not grant access to the full Astraea workspace. No email or broadcast is sent.

The snapshot includes candle windows and closed simulated fills, with gaps identified rather than filled in. It contains no Pine source, account balances, raw quotes or workspace IDs. The renderer runs without scripts or network access inside a sandboxed frame. It accepts up to 100 closed fills, 1,000 sample candles and 128 KiB per snapshot; invalid or missing fill timing fails without creating a partial review. Fractional timestamps are not rounded for private delivery; use the local replay export when applicable.

**Profile → Desk administration → Manage private chart reviews** shows the exact recipients and expiration dates to the owner, not the contents. Revoking removes future access and the linked notification; it cannot erase content already viewed. At most eight unexpired reviews are retained. The API denies reads after seven days; expired stored material is pruned on the next notice write. No browser cache or App service worker stores the review.

The review and its notification share one private store write. The existing notice store is read/modify/write; concurrent mutations across worker instances are not guaranteed to be serialized. Do not treat this feature as an audited record of all deliveries.
