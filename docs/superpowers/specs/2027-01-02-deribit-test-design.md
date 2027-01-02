# Deribit test site from X Charts (design, 2 Jan 2027)

Owner: "More brokers". None of the connections so far takes crypto, which X Charts charts (BTC, ETH, SOL, XRP).

## Approaches
- **Deribit test** (chosen): a separate free test site with its own keys; the stop and target go in the same request.
- Kraken Futures demo: given only on request to an account manager.
- Alpaca paper: stocks, ETFs and crypto, but no stop with a crypto order, and X Charts has no stocks.

## Rules
`test.deribit.com` only. Owner only. Stop in the same request; none seen = closed at once. Reduce-only exits. A stop only
moves closer. Size never rounded up. Unknown outcome not sent again. One position a market. Secrets on the server:
`DERIBIT_CLIENT_ID`, `DERIBIT_CLIENT_SECRET`.

## Not confirmed (needs a real test account)
- The names of the ETH, SOL and XRP contracts (an unknown name sends nothing).
- Whether Deribit serves the test site to where our server runs.
- The test site's prices can stray from the chart; more than 0.5 % and nothing is sent.
