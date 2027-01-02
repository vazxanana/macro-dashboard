# Capital.com demo account from X Charts (design, 2 Jan 2027)

Owner: "keep going, more brokers". The same shape and rules as the OANDA practice connection.

## Why this one
A Capital.com demo account makes its own API key (Settings, API integrations; two-step sign-in must be on). No application,
no live account, and a market order takes `stopLevel` and `profitLevel` in the same request. IG was the other candidate: its
demo key needs a live account first.

## Approaches
- **Capital.com demo** (chosen): self-service, stop in the order, close by position id.
- IG demo: also has stops, needs a live account.
- A crypto testnet: self-service, but neither gold nor the Nasdaq.

## Rules
Demo host only. Owner only. Every order carries its stop; a position whose stop cannot be seen is closed. A stop only moves
closer. Size never rounded up. An unknown outcome is not sent again. One trade a market. Secrets on the server:
`CAPITAL_API_KEY`, `CAPITAL_IDENTIFIER`, `CAPITAL_PASSWORD` (the key's own password).

## Not confirmed by Capital.com's reference (needs a real demo account)
- Whether `GET /positions` shows `stopLevel`. If it does not, every trade is closed at once: safe, and visible.
- The market codes `GOLD` and `US100`. A code it does not know sends nothing.
