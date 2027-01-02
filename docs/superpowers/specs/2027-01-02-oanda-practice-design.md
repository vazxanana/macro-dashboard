# X Charts to OANDA's practice account (design, 2 Jan 2027)

Status: **built on the owner's word ("Build OANDA practice"). Tested against a stand-in only: no order has reached OANDA.**

## What it does
- The owner only, from X Charts (More menu, "OANDA practice"). The practice server only.
- Gold (XAU_USD) and the Nasdaq 100 (NAS100_USD), market orders, the stop and target inside the order.
- OANDA's live price must be within 0.2% of the chart's, and the fill no further than 0.2% from it.
- Risk a trade and a daily loss limit; never rounded up; one open trade a market; a stop only moves closer.
- A trade found with no stop is closed. No label or client id is put on an order.

## Approaches
- A personal practice token (chosen): one saved key, no sign-in page. Only the owner's own account.
- OANDA's login for other people's accounts: needs their approval. Left out.

## Limits
- Not offered to every OANDA division (their docs name OANDA Global Markets and OANDA TMS as without this API).
- With no label on orders, an order whose answer was lost is recognised by market, size and time.
- MetaTrader accounts at OANDA cannot be traded this way.
