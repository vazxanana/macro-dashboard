# Can Obsidian stay inside a prop firm's loss limits? FAIL

Pre-registered (PREREGISTRATION.md, committed alone first). The desk's own reader replayed 2020 to 24 Dec 2026 on OANDA mid candles, gold and Nasdaq,
with the bridges' own behaviour (one trade a market, micro contracts, flat at 16:00 New York, a floor $300 above the firm's limit).

**Verdict: FAIL.** On 2020-2024, years the rules were not chosen on, a $50,000 account at $250 a trade passed 49 of 235 times (21 %), no better than luck.
Of the 49, 9 made a second $3,000: 4 % of all accounts got through both stages.

## The trades
| Period | n | Before costs | After costs | Monthly t | Gold | Nasdaq |
|---|---:|---:|---:|---:|---:|---:|
| **Unseen, 2020-2024** | 19,908 | +0.027R | **-0.087R** | -5.33 | -0.053R | -0.099R |
| Seen, 2025 to 29 Nov 2026 (rules chosen on it) | 7,600 | +0.272R | +0.218R | 8.97 | +0.115R | +0.258R |

## Futures: $50,000, +$3,000 to pass, $2,000 end-of-day trailing limit, a new account every Monday
| Period | Risk a trade | Accounts | Passed | Stopped | Stuck after 180 days | Then a second $3,000 |
|---|---:|---:|---:|---:|---:|---:|
| **Unseen** | $100 | 235 | 8 % | 156 | 60 | 1 of 19 |
| **Unseen** | **$250** | 235 | **21 %** | 146 | 40 | 9 of 49 |
| **Unseen** | $500 | 235 | 20 % | 142 | 45 | 14 of 48 |
| Seen | $100 | 74 | 68 % | 15 | 9 | 24 of 39 |
| Seen | $250 | 74 | 49 % | 24 | 14 | 18 of 36 |
| Seen | $500 | 74 | 34 % | 35 | 14 | 14 of 25 |

**Luck.** On daily results, unseen, $250: the desk 15.8 %; the same days with no edge, shuffled 1,000 times, 20.9 % (95th percentile 24.8 %).
Seen: 48.6 % against 21.6 % (29.7 %). "Stuck" = so close to the floor that no contract fits any more. Back to back, unseen, $250: 12 passes, 27 stopped, 8 stuck.

## FTMO: $100,000, +10 %, limits 10 % and 5 % a day, then +5 %
| Period | Risk a trade | Passed step 1 | Then step 2 |
|---|---:|---:|---:|
| **Unseen** | 0.25 % | 40 % | 31 of 93 |
| **Unseen** | **0.5 %** | **41 %** | 50 of 97 |
| **Unseen** | 1 % | 18 % | 15 of 42 |
| Seen | 0.5 % | 80 % | 44 of 58 |

No luck comparison was registered here; equal distances to +10 % and -10 % give an account with no edge about one in two before the daily limit.

## Live record, accounts started 30 Nov 2026
| Account | After 24 days |
|---|---|
| Futures, $100 a trade | $49,440, still open |
| Futures, $250 a trade | $49,130, still open, close to its floor |
| Futures, $500 a trade | stopped after 3 days |
| FTMO, 0.5 % a trade | failed on the daily limit after 11 days |

## What it means
- The good 2025-26 rates come from the months the rules were picked on. They say nothing about the next account.
- Several accounts on the same bot take the same trades, so they pass together and fail together. More accounts do not raise the chance.
- One pass in five is what luck gives. A pass would not show that the bot works.

## Limits of the test
CFD candles stand in for the futures; the fills assume every trade was taken at the desk's price. News closures, consistency rules, account fees and the
firms' minimum days are left out; most of them make passing harder. An account counts as passed the moment it reaches the target. FTMO's daily
limit is measured from the higher of balance and equity. Weekly starts overlap, so the counts are not independent. The desk's gold exits changed during
2026; the replay uses today's rules, so 112 of 1,115 gold trades of 2026 end differently from the desk's stored list (Nasdaq: 1 of 4,437).

Run: `trades.mjs` for each market and year, then `run.mjs`. Tests: `tests/obsidian-prop-limits.test.mjs`.
