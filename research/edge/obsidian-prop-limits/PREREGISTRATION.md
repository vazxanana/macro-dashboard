# Can Obsidian stay inside a prop firm's loss limits? (pre-registered 24 Dec 2026)

Owner, 24 Dec 2026: "Test the loss limits". Written before any pass rate was computed. Nothing here is tuned; no rule of the desk changes.

## Trades
The desk's own reader (`council/edge-desks-2.mjs` `obsidianTrades`), run on OANDA mid candles year by year, gold and Nasdaq (the two markets the futures
bridges trade). The feed's own choices (`api/_eqx-bridge.js`): no paper-only rule, no Nasdaq fill 20-24 UTC, no f1 fill in the 06 UTC hour.
Known before: the 2026 list exists (`obsidian/desk.json`); `obsidian-holdout` found no rule that holds on 2021-2024; the live paper record since
30 Nov 2026 is about -24R.

## Periods
- **Unseen: 2020-2024** (the rules were chosen on 2025 onwards). This is the period that counts.
- **Seen: 2025 to 29 Nov 2026** (the rules were chosen on it: flattering by construction). Shown, never used as evidence.
- **Live record: from 30 Nov 2026.** Too short for a rate; shown as one account started that day.

## The account (futures)
$50,000; pass at +$3,000; the limit is $2,000 under the highest end-of-day balance and stops rising at the starting balance; open losses count.
These are the figures on Topstep's, Lucid's and FundedNext's (Legacy, Rapid) own pages. No daily limit of the firm (optional there), no consistency rule
(it can only make a pass harder).

## The bridge's behaviour, as its code has it
One trade a market; whole micro contracts (gold $10 a point, Nasdaq $2) that fit the risk at the stop, at most 10, never more than the room left; no trade when one
contract is too much; no entry from 15:30 New York; everything closed at 16:00 New York; its own floor $300 above the firm's limit, raised daily; its own
daily loss limit of 3 x the risk a trade (closed for the day). Costs a contract, round trip: $1.50 commission, entry and stop each one tick worse
($1 gold, $0.50 Nasdaq a side) and the target at its price. Open profit is followed on 5-minute candles, low and high; stop first when a candle holds both.

## Runs
A new account starts every Monday; it ends at pass or at the limit (or the bridge's floor, which ends it too: "stopped"). An account not
finished after 180 days is "unfinished". Risk a trade: **$250 is the main setting** (the lowest round figure that fits both markets this year), $100 and $500 beside it.
After a pass, a second account of the same terms starts the next day: does it make another $3,000 before the limit (the funded stage)?
Overlapping starts are not independent, so the count of back-to-back accounts (a new one only when the last ended) is given too.

**What luck gives**: the same days with their average removed and put in a random order, 1,000 times, the same account rules.

## FTMO (CFD), beside it
$100,000, 0.5 % risk a trade (0.25 % and 1 % beside it), +10 %, limits 10 % (fixed) and 5 % a day, then +5 % (Verification); trades held as the desk holds
them; costs gold $0.30 and Nasdaq 2.7e-5 of price a round trip plus the desk's financing.

## Verdict
**PASS** only if, on 2020-2024 at $250: the mean trade after costs is above zero with a monthly t of 2 or more, and the pass rate is above the
95th percentile of luck. Otherwise **FAIL**: the accounts should not be bought for this bot. The Seen period cannot turn a FAIL.
