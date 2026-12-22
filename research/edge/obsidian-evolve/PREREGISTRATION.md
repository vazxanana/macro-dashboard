# Obsidian evolution: how a change is suggested, tested, promoted and taken back (fixed 22 Dec 2026, before the first test)

Owner, 22 Dec 2026: "something that allow self evolution", "yes auto up to demo, start building the log and put the plan to work".
Code: `council/evolve-rules.mjs` (this page as code, never written by the engine), `council/evolve.mjs`. This is a standing test, not a
study with one result: every proposal, pass and fail is kept in council-data `obsidian/evolve/state.json`.

## What a change can be
One sentence: leave out the trades of X that are Y. X is one rule or one market. Y is known at the entry: session, side, cost over 5 % of
the risk, near a top US release, another trade open on the market, or (one rule only) every trade. A change only takes trades away. No
stop, target, size, entry or account can change.

VIX, trend and volatility are logged for reading and never proposed: they failed as filters on 2020-2024
(`obsidian-regime-gate`, `book-vix-median`). Those and seven more failed filters are in the graveyard from the first day.

## What counts
- Trades: the Obsidian desk's forward records (`src: live`) that the bot would send. Never the 2026 replay: it chose the rules.
- Net R after a fixed cost: gold $0.20, Nasdaq 0.000054 of the price, USD/CAD 0.8 pip a round trip.
- t over UTC-day sums.

## The test
1. **Suggested** by forward trades already made: 20 or more over 8 or more days, mean below zero, t -1 or lower, at most 60 % of X, and
   common enough to be tested inside 120 days. Three tests at most at once.
2. **Read once**, on the first 60 trades made after the suggestion, over 20 or more days. Pass: leaving them out saved money, t 3 or more,
   both halves. Otherwise buried. No reading in 120 days: buried.
3. **One at a time**: a promotion starts every other test again on new trades.
4. **Promoted** to the council's demo account only. Real money and members' accounts: the owner's decision, by hand.
5. **Taken back** when, at any 20th further left-out trade, those trades made money in total.
6. An idea whose trades overlap a buried one by 70 % is that idea.

## What this can and cannot show
Measured on the desk's own spread of results (6,000-15,000 simulated tests a cell, resampled trades, 1-4 a day): an idea worth nothing passes about
1.6 % of the time; a slice that truly loses 0.5R a trade passes about 26 %, 0.3R about 11 %. So most ideas die, good ones among them.
A pass is a reason to try a change on demo, not proof of an edge. The desk itself is not proven either: all thirteen
rules failed on 2021-2024 (`obsidian-holdout`). Leaving trades out can cut losses; it cannot make an edge where there is none.

The 2020-to-now backtest that the project asks of a new rule is not part of this test. It is due before any change goes to real money.
