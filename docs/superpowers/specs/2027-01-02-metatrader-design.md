# X Charts to a MetaTrader demo account (design, 2 Jan 2027)

Status: **built on the owner's word ("Build free MT program"). The site side is tested; the two programs have never been compiled
or run (no MetaTrader where they were written).**

## How it works
The site cannot reach MetaTrader. A small program inside MT4 or MT5 asks `/api/mt` every 3 seconds with its own key, takes
queued orders, and reports what it holds. The owner's clicks on X Charts only queue.

## Rules
- Demo accounts only: the program refuses to start on another, and the site answers nothing to one.
- Every order carries its stop; a position of the program found without one is closed, even with the site unreachable.
- An order is handed out once, never when older than 20 seconds. One terminal, one open trade a market, a stop only moves closer.
- The program sizes from the risk and never rounds up; it keeps a daily loss limit; the broker's price must be within 0.2% of the chart's.
- No comment or magic number on an order: the program remembers its tickets inside the terminal.

## Approaches
- A program that polls (chosen): free; MetaTrader must stay open.
- A paid cloud bridge: nothing to install, costs money and hands another company the account login.

## Limits
- If the terminal's saved variables are lost, the program forgets its positions. Their stops stay with the broker.
- A position of the same symbol opened by hand blocks a new order there.
- The Desk's other MetaTrader program (`ObsidianBridge.mq5`) is separate.
