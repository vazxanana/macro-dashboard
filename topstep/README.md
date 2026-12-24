# AureumTopstepBridge.mjs: Obsidian on Topstep (24 Dec 2026)

Places the Obsidian desk's gold and Nasdaq trades, in micro contracts, on Topstep's **simulated** accounts: Trading Combine and
Express Funded. Topstep does not allow bots on the Live Funded Account, and the program refuses an account TopstepX does not mark as
simulated. Owner decision 74.

**Run it on your own computer.** Topstep bans VPS, VPN and remote servers and can close the account for it.

**Before you buy.** Obsidian is not a proven edge. In a test on 2020-2024 it passed about one evaluation in five, no better than luck (`research/edge/obsidian-prop-limits`). The API is a paid extra at
Topstep. On this year's desk trades, $100 a trade fits none of the gold trades and 74 % of the Nasdaq ones; $250 fits 49 % and 98 %.

## Setup (Windows or Mac)
1. Install Node.js 22 or newer from nodejs.org.
2. In TopstepX: Settings, API: subscribe, link, and create an API key. Under Risk Settings, switch off automatic position
   brackets: the bridge places its own stop and closes a trade whose orders it does not recognise.
3. Put `AureumTopstepBridge.mjs` in its own folder, open a terminal there and run `node AureumTopstepBridge.mjs`. It writes
   `aureum-topstep.json` and stops.
4. Fill in that file:
   - `userName`, `apiKey`: from TopstepX. **Never share this file.**
   - `feedUrl`: on the site, Profile, "Obsidian on MetaTrader 5".
   - `accounts`: each account's name as TopstepX shows it, with its floor: `{ "50KTC-V2-123": 48500 }`. At its floor an account is
     closed and left alone. Set it a few hundred dollars above Topstep's limit and raise it as that limit trails up.
5. Start it again. `dryRun` is on: it writes what it would do and sends nothing. Watch it for a day or two, then set `dryRun` to
   `false` with one account. Keep the computer awake.

## What it does
- The same rules as the NinjaTrader bridge (`ninjatrader/README.md`): levels moved from the desk's prices onto the contract, one
  trade a market on each account, no opposite positions across your Topstep accounts, a daily loss limit, flat at 16:00 New York.
- It finds the active contract by itself, so there is no rollover to do.
- **Stop at Topstep, target by the bridge.** Topstep's API does not tie the two orders together, so with the computer off, a filled
  target would leave a stop behind that could open a new trade. Only the stop rests there; the bridge closes at the target. If the
  program stops, the stop still protects the trade, but nothing takes the profit or closes it at the flat time.
- The stop goes in right after the fill, usually within a second or two. Five accounts are checked about every 5 seconds.
- Do not also use Topstep's trade copier: each named account gets its own order.

Tested against a stand-in for the API (`tests/topstep-bridge.test.mjs`), with field names from Topstep's API documentation and a
published client library. **Not tested on a real Topstep account.**
