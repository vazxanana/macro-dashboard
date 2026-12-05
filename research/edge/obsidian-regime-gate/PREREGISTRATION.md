# A regime gate for the Obsidian gold book and Nasdaq book O — pre-registration

Written and committed alone before any result (5 Dec 2026). Owner: "focus only on nasdaq and gold", "find how to improve the ones we
already have or reduce the drawdown", "Find better solutions". PROPOSALS ONLY (rule 3): nothing live changes; config.json and
council/ are not touched.

Doubt written first: both books were chosen on 2025-2026 and both lost heavily before (gold-systems-drawdown: Obsidian gold -0.061R a
trade on 2021-2023; nas100-systems-drawdown: book O -135R on 2020-2023, 205R drawdown). A gate chosen anywhere in 2025 onwards would
be chosen on the rules' own selection window. So the honest split here is: **choose on S = 2020-01-01 to 2022-12-31, judge on
J = 2023-01-01 to 2024-12-31** (both before the rules were chosen), and report **I = 2025-01-01 to the end** (and its part
C = 2025-07-01 to the end) as in-sample context only, never used to choose or judge. The repository's usual D / C split is replaced by
this one for the reason above (I contains D's second half and all of C).

## The two books (entries frozen, imported, never edited or re-implemented)
- **Gold (OBS)**: Obsidian gold g1, g2, g3 as `research/edge/gold-systems-drawdown` builds them (`obsidian-holdout` `rules()` /
  `setOf`, the engine's `simulate4`, one position at a time a rule), on cleaned OANDA mid gold M5 (`gold-robust-search` `load`, with
  the extra file to 2026-12-04). That study starts the list in 2021; here the same call starts at 2019-07-01 so that 2020 is in S and
  the self switch has a history (check: on fills from 2021-02-01 to 2023-12-31 the list must match the drawdown study's within 1 %
  in n and 0.01R a trade).
- **Nasdaq (book O)**: f1, L8, L9, M1 as `research/edge/nas100-systems-drawdown` `RULESET.O` (the engine's `simulate4` / `simulate7`
  with the study's settings, cost on the engine), with that study's live filter (`liveFilter`: no fill 20:00-23:59 UTC, no f1 fill in
  the 06 UTC hour). Trades from 2019-07-01 (history only). Check: 2020-2023 n and net R total must match that study (3,182, -135.5R)
  within 1 %.
- Each trade is 1R of risk; book figures add R across rules. Its signal time = the close of its signal candle (the engine's `i`).

## Costs
Gold $0.30 a round trip plus a buy's financing (`council/fills.mjs` FIN.xau.long x price a night, `nights`). Nasdaq 2.7e-5 of the price
a round trip plus 0.62 a night for a buy. Everything also at twice the cost (cost and financing doubled, same trades).

## The gates (8 a book, fixed here; each splits the book's trades in two halves)
Daily candles are New York days (17:00 New York close, `_lib/edgekit.mjs` `dailyNY`) built from the same M5 candles. A gate reads only
daily candles that CLOSED at or before the trade's signal time. M = the book's own market, X = the other market (gold for book O,
the Nasdaq for gold).
1. **A200**: M's last close above its 200-day simple average (in) or not.
2. **W200**: the trade's side agrees with M's close against its 200-day average (a buy above, a sell below) or not.
3. **X50**: M's 50-day average above its 200-day average or not.
4. **VOL**: M's 20-day realized volatility (SD of daily log returns) at or above the median of its own previous values (up to 252,
   at least 120) or below.
5. **TREND**: M's |close - 100-day average| / 14-day daily ATR at or above the median of its previous values (up to 252, at least 120)
   or below (a strong vs a weak trend).
6. **SELF**: the book's own last 60 trades CLOSED by the signal time sum to >= 0 R or < 0 R (a self switch).
7. **MOM**: the trade's side agrees with the sign of M's 21-day return or not.
8. **XMOM**: X's 21-day return > 0 or <= 0.
A trade whose gate value cannot be computed is left out of that gate (count reported). Weekday and month-of-year gates are not allowed.

## Choice, test and pass bar
- **Choice (S only)**: for each gate, the "trade" half is the half with the higher net R a trade on S; the other half is "stand aside".
- **Test (J only)**: Welch t of (net R a trade, trade half) minus (stand-aside half) on J; one-sided p from the normal; Holm over the 8
  gates of each book.
- **A gate HOLDS** when, on J: Welch t >= 2, the trade half's net R a trade > 0, and its Holm p < 0.05.
- **Proposal bar** (stricter, for a proposal file only): the gate holds, its trade half is also > 0 at twice the cost on J, and its
  time-shift placebo p < 0.10 (below). At most one proposal a book, written in research/proposals/ without naming any Obsidian rule.

## Reported for every gate and period (S, J, I, C)
Each half: n, net R a trade, total R, calendar-month t (empty months 0), max drawdown in R (closed trades in exit order, that half
alone), buys and sells apart (n, net R a trade); the same at twice the cost. Also, described only:
- **Book with the gate**: trade half only, and "reduced risk" (the stand-aside half at 0.5R): total R and max drawdown against the
  book as it is.
- **Time-shift placebo (J)**: 500 draws; each trade gets the gate's value at its signal time shifted by a random offset of 60 days to
  (span - 60 days), wrapping inside J (keeps the regime's persistence and share); p = share of draws with Welch t >= the observed t.
  Welch t over trades treats trades as independent while regimes are persistent, so this p is the more honest one.
- **Side-flipped twin (J)**: the same rules with every trade reversed (the engine's flip), the same gate and halves: if the trade half
  is also better for the reversed trades, the gate is selecting easy markets for any trade, not this book's edge.

`node --max-old-space-size=6000 research/edge/obsidian-regime-gate/gate.mjs <edge-data dir> <extra gold file>` -> result.json.
