# X Charts to tastytrade's sandbox (design, 1 Jan 2027)

Status: **built on the owner's word ("Add tastytrade next"). Tested against a stand-in only: no order has reached tastytrade.**

## Why
A second practice connection with no emails and nothing to download. Same shape as the Saxo one.

## What it does
- The owner only, from X Charts (More menu, "tastytrade sandbox"). The sandbox address only.
- Micro gold (MGC) and micro Nasdaq (MNQ), the front month, from their own charts. Market orders.
- The stop goes in the same request (OTO, or OTOCO with a target). Filled with no working stop: closed at once.
- Risk a trade and a daily loss limit; whole contracts, never rounded up; one open trade a market.
- A stop only moves closer.

## Approaches
- A personal grant (chosen): one saved key that does not expire, no sign-in page. Only the owner's own account.
- A third-party app with a Connect button: needs tastytrade's verification by email. Left out.

## Limits
- The sandbox gives no price, and the chart is 10 minutes or more behind. So a fill that risks over 1.5 times the plan, or is
  beyond the stop, is closed at once.

## Not known until it runs there
- Whether the sandbox accepts a stop attached to a futures order (the docs show shares only). If not, nothing is sent.
- Whether it lets a stop's price be replaced (the docs name price, order type and time in force). If not, the old stop stays.
- Whether it fills futures at all, and the reply shapes for accounts and instruments.
- It resets every 24 hours.
