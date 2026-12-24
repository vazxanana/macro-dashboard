# cTrader bridge (CouncilBridge.cs) — IC Markets or any cTrader broker

**Demo accounts only (12 Nov 2026, owner decision 45).** Every program in this folder checks the platform's own account-type flag (`Account.IsLive`) when it starts and again right before every order it sends. On a real account it prints why in the log and stops itself (`Stop()`) without sending anything.

Same behaviour as the MT5 Expert Advisor (`mt5/README.md`): it polls `mt5/signals.csv` on the council-data branch
every 30 s and mirrors the council's paper trades (gold replica, Mosha BO, crypto trend, their adds) with the same
prop-firm guards (daily loss stop, max-drawdown floor, open-risk cap) and the same sizing (risk % of equity per
first unit; an add takes the volume of its first trade).

## Setup
1. cTrader → **Automate** → New cBot → replace the template with `CouncilBridge.cs` → **Build**. The bot needs
   `AccessRights.FullAccess` (already in the file) for the internet request; cTrader asks you to confirm it.
2. Add an instance to any chart. Parameters: the broker's symbol names (IC Markets: XAUUSD, NAS100 / US100,
   BTCUSD, ETHUSD; leave a symbol empty to skip that market), the risk per system, the guards.
3. Start it; the **Log** tab shows every order placed, every skip and why, and the guard events.
4. The platform must stay on (cTrader Desktop on a VPS, or cTrader Web does not run cBots: desktop only).

Notes: cTrader labels (`CB:<id>`) tie a position to its council record, so restarting the bot is safe. Positions
whose record is older than 7 days are left to their broker stop/target.

# ObsidianBridge.cs: Obsidian inside cTrader (24 Dec 2026)

Copies the Obsidian desk's trades to a cTrader **demo** account, including a prop firm's simulated account when cTrader calls it a demo.
It runs inside cTrader, so it does not wait for the site's cTrader app approval. Owner decision 74. Obsidian is not a proven edge: tested
on 2020-2024 against FTMO's limits, two accounts in ten got through both steps (`research/edge/obsidian-prop-limits`).

1. cTrader for Windows or Mac, Algo, New cBot, replace the template with `ObsidianBridge.cs`, Build.
2. Add an instance to any chart of the account. Paste your feed address (site, Profile, "Obsidian on MetaTrader 5"). Set the Nasdaq
   name to your broker's (NAS100, US100, USTEC ...).
3. Prop account: set **Floor** a little above the firm's loss limit and **Daily loss %** under its daily limit. The day starts at 18:00
   New York (midnight in Prague, FTMO's clock); change it if your firm's day starts at another hour. Switch on **Close before the
   weekend** if the account may not hold trades over it.
4. Start it. It is in dry run: read the Log for a day or two, then switch dry run off.

- One instance for each account. Run it on your computer or a VPS, **not in cTrader's cloud**: the cloud forgets the bot's record when it
  stops, so the floor and the day's start would be lost.
- cTrader takes a market order's stop as a distance. The order carries that stop, and the bot moves it to the desk's exact price at once.
- FTMO allows bots, with at most 2,000 server requests a day, and wants a strategy of your own.

Compiled against cTrader's own library and tested on a simulated broker (`ctrader/test`). **Not run in a real cTrader.**
