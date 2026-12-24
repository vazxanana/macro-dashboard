# AureumFuturesBridge.cs: Obsidian on futures prop firm accounts (24 Dec 2026)

Runs inside your own NinjaTrader 8 and places the Obsidian desk's gold and Nasdaq trades on the accounts you name, in micro
contracts (MGC, MNQ). **Simulated accounts only**: evaluations and sim-funded accounts. Owner decision 74.

**Why NinjaTrader.** Tradovate's help page says prop firm and evaluation accounts cannot have an API key, so a server cannot trade
them. NinjaTrader 8 can, and FundedNext Futures and Lucid (Tradovate / NinjaTrader accounts) both support it.

**Before you buy accounts for it.** Obsidian is not a proven edge. In a test on 2020-2024 it passed about one evaluation in five, no better than luck (`research/edge/obsidian-prop-limits`).
Ask the firm in writing whether this bot is allowed. FundedNext wants a strategy no other of its traders runs, so do not share it
there. Tradeify does not allow a bot that also runs at another firm. Topstep does not allow bots on a server and uses its own platform.

## Setup
1. On a Windows computer that stays on, sign in to NinjaTrader 8 with the login the firm gave you, account type **Simulation**.
2. In NinjaTrader: New, NinjaScript Editor. Right-click Indicators, New Indicator, Generate; replace everything in the file with
   `AureumFuturesBridge.cs` and press F5. If it shows an error, send it back before going on.
3. Open **one** chart (any market, 1 minute), add the indicator `AureumFuturesBridge` and fill in:
   - **Feed address**: on the site, Profile, "Obsidian on MetaTrader 5". The same address works here. It is your key.
   - **Accounts and floors**: `NAME=FLOOR`, as in `LUCID1=48500, FN2=48300`, with the names from NinjaTrader's Accounts tab. At
     its floor an account is closed and left alone. Set it a few hundred dollars above the firm's own limit, and raise it when the
     firm's limit trails up: the bridge cannot see the firm's limit.
   - **Contracts**: the month being traded, as in `MGC 02-27` and `MNQ 03-27`. Change them at each rollover.
4. Start on NinjaTrader's own `Sim101` or one evaluation, with **Dry run** on. Read the Output window for a day or two.
5. Turn Dry run off on one account. Add the others only when that one behaves.

## What it does
- **Levels.** The desk's prices are gold and Nasdaq CFDs, not futures. The bridge measures the difference every 10 seconds and
  moves the desk's stop and target by the median of the last 5 minutes. It opens nothing until it has five measurements.
- **Size.** As many contracts as fit "Risk a trade" at the stop, with two ticks of slippage, never more than the room left to the
  floor or the daily limit. If one contract is too much, the trade is skipped. On this year's desk trades, $100 fits no gold trade and 74 % of the Nasdaq ones; $250 fits 49 % and 98 %.
- **One trade a market on each account.** A second one waits for the next signal. Each account is traded on its own; no copier.
- **Stop.** The stop and target go in as soon as the entry fills. A position whose stop is missing, refused, moved away or the
  wrong size is closed. The stop is at the broker, so it stays if the computer goes off.
- **Never opposite ways.** No trade against a gold or Nasdaq position on any account this NinjaTrader shows. It cannot see
  accounts open somewhere else.
- **Flat time.** Everything is closed at 16:00 New York (you can change it), at 12:45 on early-close days, and over the weekend.
  The desk itself holds some trades longer, so results will differ from the desk's.
- **Daily loss limit.** Counted from 18:00 New York, or from the first start that day.
- It does not trade USD/CAD, and does not stay out around news: check whether your firm requires that.

If the program or the computer stops, stops and targets stay at the broker but **nothing closes the trades at the flat time**.
Its record is in `Documents\NinjaTrader 8\AureumBridge` (`state.txt`, `log.txt`); do not delete `state.txt` while a trade is open.

**The simulated-account check has a limit.** It refuses a connection NinjaTrader reports as Live, but NinjaTrader's own forum has
reports of accounts shown the wrong way. That is why it trades only accounts you name: never name a real-money account.

## Tests
`test/` holds a stand-in for NinjaTrader with a simulated broker, and the scenarios run against the real file. It has **not** been
compiled in NinjaTrader itself, which only runs on Windows.
```sh
mcs -langversion:7 -out:/tmp/bridge-test.exe ninjatrader/*.cs ninjatrader/test/*.cs && mono /tmp/bridge-test.exe
```

**FTMO Futures** (24 Dec 2026): its accounts run on NinjaTrader and its rules permit bots, so this bridge should fit it too. Not tried there.
