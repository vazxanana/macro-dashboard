# AureumTradeLockerBridge.mjs: Obsidian on TradeLocker (24 Dec 2026)

Copies the Obsidian desk's trades to prop accounts on TradeLocker's **demo** server. It never talks to the live server. Owner decision 74.

**Before you buy.** Obsidian is not a proven edge. Tested on 2020-2024 against FTMO's limits, two accounts in ten got through both
steps (`research/edge/obsidian-prop-limits`); DNA Funded's own limits were not tested. DNA Funded allows bots on its
1 Phase, 2 Phase and Rapid accounts, and not on Instant Funding or 24-hour ones. Its rules also ban trades shorter than 30 seconds and
trading around major news: **this program does not check either**. Ask the firm in writing whether a program may use TradeLocker's API;
their pages speak of bots, not of the API.

1. Install Node.js 22 or newer from nodejs.org.
2. Put `AureumTradeLockerBridge.mjs` in its own folder, open a terminal there and run `node AureumTradeLockerBridge.mjs`. It writes
   `aureum-tradelocker.json` and stops.
3. Fill in that file:
   - `email`, `password`, `server`: what you type on the TradeLocker sign-in page. **Never share this file.**
   - `feedUrl`: on the site, Profile, "Obsidian on MetaTrader 5".
   - `accounts`: each account's number or name, with its floor: `{ "123456": 95500 }`. Set it a little above the firm's loss limit.
   - `symbols`: the names TradeLocker shows for gold and the Nasdaq.
   - `dailyLossPercent`: under the firm's daily limit. `dayStartsAt`: when the firm's day starts, New York time.
4. Start it again. `dryRun` is on: watch it for a day or two, then set it to `false` with one account. Keep the computer awake.

The stop and the target go in with the order and stay at TradeLocker, so they work with your computer off. A position without a stop
is closed. No two of your accounts ever face opposite ways. If it says a contract size could not be read, that market is not traded.

Tested against a stand-in for the API (`tests/tradelocker-bridge.test.mjs`), with field names from TradeLocker's own client library.
The names of the contract size fields could not be confirmed. **Not tested on a real account.**
