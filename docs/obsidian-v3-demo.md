# Obsidian V3 on the owner's demo accounts

V3 trades by itself on the demo accounts the owner turns on, on the Live page. Demo only: the connection may hold live accounts too, but only
the chosen demo account is signed in, and no code here can reach the live server.

**Two halves**
- **The market job** (`council/obsidian-v3-demo-job.mjs`, workflow `obsidian-v3-demo.yml` on `main`): reads the candles, decides at
  every 5-minute opening, tells the site. It holds no broker access. Its log is public, so it writes states and timings only.
- **The order desk** (`council/obsidian-v3-order-desk.mjs`, behind `/api/obsidian-v3-feed`, `cloudflare/src/obsidian-v3-feed.mjs`):
  runs in the Worker, where the owner's sealed cTrader access is. The job proves itself with the identity token GitHub
  signs for this one workflow on `main` (`cloudflare/src/github-identity.mjs`); it holds no cTrader secret.

**One opening**: 3 s before it, the job opens a line and the site signs in to each turned-on account, reading its contract sheets and
prices. A signal is then checked again on the site (this opening, a known market, stop and target on the right sides), put into that
account's own price steps, sized at 0.25 % of the balance, and sent as one order that fills whole or not at all, within a quarter of
the stop's distance, with stop and target on it. The switch is read one last time just before it leaves. No label or comment.

**After it** (each opening, and the Worker's ten-minute timer when the job is down):
- a position with no stop is closed at once;
- one past the trade's time limit is closed (V3's trades have one; the broker does not know it);
- an order whose answer was lost is looked up at the broker and never sent again; one that did not fill frees the account;
- a closed trade is settled with its result (`obsidian_v3_demo_settled` in D1).
This goes on after the switch is turned off. **Stop All** stops new orders only.

**An account can be turned on when**: the job reported in the last 7 minutes and it is a demo account of the cTrader connection that
offers gold and the Nasdaq (owner, 22 Dec 2026: "V3 must accept any account"). Any currency: the balance is put into dollars at the
broker's own rate to size the trade. Other trades may be open: V3 holds one trade of its own an account at a time and skips a market
that already has a position or order. An account too small for the broker's smallest size at 0.25 % gets no trade: the size is
never raised.

**The earlier draft's "two proof trades within 24 hours" is not used.** It asked for a filled trade on both markets, renewed daily,
before V3 could trade a demo account. The orders are themselves demo orders, each is read back, and one that does not come back with
its stop is closed. A live account would need that proof and the owner's own decision; nothing here opens that way.

**What the owner sees** (22 Dec 2026, `council/obsidian-v3-record.mjs`): the Live page lists V3's own trades with their result, the
signals it skipped with the reason, each account's last check and when the job last looked. Written after the order work, so a failed
note never touches a trade. **Alert**: the Worker's ten-minute timer tells the owner alone (bell, and email when a sender is set up)
when the job has been silent for 20 minutes while an account is on and the markets trade, and again when it is back. A bank holiday
can cause a false one.

**When it stops**: the cTrader access runs out after about a month; connect again on the Live page. A silent job makes the switch
unavailable. To stop V3 altogether: Stop All, or disable the workflow.

**Not proven yet**: a fill at the real demo broker. The tests use a stand-in for it (`tests/obsidian-v3-order-desk.test.mjs`).

## The V3 page updates by itself (22 Dec 2026, owner: "yes, make the v3 page update by itself")
The page was a history file loaded once, up to 18 Dec 2026. Now the market job also sends the paper trades of the model's own book
(the last 40 days) after each opening, always after any order and the safety pass; `council/obsidian-v3-paper.mjs` keeps them in the
site's database and `/cdata/obsidian/v3.json` answers history and new trades as one file. The history itself is never rewritten; if
the newer trades cannot be read the page shows the history alone. The page reads again every two minutes while it is on screen.
These are paper trades of the rules, not the fills of an account: those are on the Live page. A member the owner allows
gets the same cut as before (no rule, log or marks).

## The job refreshes its own daily candles (23 Dec 2026)
V3 reads the daily Nasdaq 100 and S&P 500 closes from `research/daily/` on council-data, which `daily-cache.yml` writes on Saturdays only,
and refuses rows more than 5 days old. So the last stored day (Friday) was too old from Wednesday 00:00 UTC and every decision stopped,
gold too, until the next Saturday. The job now runs `scripts/daily-cache.mjs v3-data nas100 spx500` at its start, in its own copy
(nothing is written to council-data). The age check is unchanged, and its message now names the last day it has. Before this, the Nasdaq
rule that compares the two indexes also read Friday's close on Tuesday; it now reads the last closed day at the job's start.
