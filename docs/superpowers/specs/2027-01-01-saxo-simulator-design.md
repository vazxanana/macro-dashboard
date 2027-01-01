# X Charts to Saxo's simulator (design, 1 Jan 2027)

Status: **built, 1 Jan 2027. Tested against a stand-in only: no order has reached Saxo yet.**

## As built (differs from the design below)
- Market orders only. Waiting orders come after the first test on Saxo.
- Gold is Saxo's spot gold (XAUUSD), the Nasdaq its CFD on the index. A market whose Saxo symbol is not the expected one sends nothing.
- "Connect Saxo" and the panel are on X Charts (the More menu, "Saxo simulator"), not on the Profile.
- One open trade a market, because Saxo nets positions.
- The every-minute job also checks each open trade still has its stop, and closes it if not.

## Why
Get orders going from the X Charts ticket to a practice account now, with no emails and nothing to download, while Rithmic waits.

## Goals
- The owner connects a Saxo simulator account and places, changes and closes trades from the ticket.
- Gold and the Nasdaq 100 first.
- Every order goes with its stop.

## Not in this design
- Real money (rule 2). The code holds the simulator's addresses and no others.
- Other users. The simulator stage is for the owner.
- Futures (below), bots, copying between accounts.

## Approaches
**Instrument**
| | Trade-off | |
|---|---|---|
| Gold and Nasdaq **CFDs** | Saxo can attach the stop to the order, where the instrument allows it. Not futures | **Proposed** |
| Micro futures | Closer to the prop plan, but Saxo's order page says related orders are not supported for futures, so the stop would be a separate order that can be left behind or missing (rule 1) | Later, if ever |

**Sign-in**
| | Trade-off | |
|---|---|---|
| Saxo sign-in (OAuth) with your own simulator app | A "Connect Saxo" button, the same shape a live version would use. You register the app once | **Proposed** |
| Paste Saxo's 24-hour token | Quickest to build, and expires every day | Not proposed |

## What you do once (no emails)
1. Create a developer account at developer.saxo and, under Application Management, a simulator app with the site's return address.
2. Put its key and secret in the Worker as `SAXO_APP_KEY` and `SAXO_APP_SECRET`, with a new `SAXO_TOKEN_KEY` for encryption.

## How it works
- **Connect.** A button on the Profile, owner only. Tokens are encrypted and kept in D1. The every-minute cron renews them, as they
  are short-lived (Saxo's example: 20 minutes, renewal 40). If renewal fails, the ticket says to connect again.
- **Ticket.** "Saxo simulator" is a destination beside the cTrader demo accounts.
- **Order.** `POST /sim/openapi/trade/v2/orders` with the stop, and the target if set, attached in the same request, marked as
  placed by hand (`ManualOrder`). If the instrument does not list stop orders as supported, nothing is sent.
- **Size.** Your risk per trade and daily loss limit, rounded down to the instrument's step. If it cannot be worked out, nothing is sent.
- **Manage.** Move the stop closer only, change the target, close. Only trades opened here.
- **Never twice.** An order with an unknown outcome is not sent again: the account is read first.
- **Limits.** One order a second, as Saxo allows.
- **Code.** A new `api/_saxo.js`, tested offline against a stand-in. The cTrader path is not changed.

## The one thing to find out first
Saxo's pages disagree on whether the simulator gives prices. The first build step is to ask it for gold and Nasdaq prices with your app.
- **It does:** the order is checked against Saxo's price, and refused if that differs from the chart's by more than 0.2%.
- **It does not:** orders go at the chart's stop and target, the ticket says Saxo's price was not checked, and an order with no
  confirmed stop is closed.

## Testing
Offline tests, then one smallest-size trade in the simulator: open, check the stop is there, move it, close.

## Sources
Saxo's developer pages on environments, security, order placement, reference data and rate limits, read 1 Jan 2027. They do not say
which instruments a simulator account is set up for.
