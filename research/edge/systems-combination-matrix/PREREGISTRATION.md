# Our own signal sources as confirmation of each other: a combination matrix (pre-registration)

Written 5 Dec 2026 and committed alone before any result of this study was computed. Owner: "the council still takes good trades,
and what about mosha, maybe it can be like a confirmation to obsidian ... try different combinations". Research only (rule 3):
nothing live changes, no entry, stop, target or exit is changed (rule 1); a pair that holds could at most become one proposal file.
ICT is not used anywhere (rule 4). Obsidian rules are named only by the codes OBS (gold) and ONQ (Nasdaq), as in
`systems-book-sizing`. Work is in R; no money amounts.

A sister study, `research/edge/obsidian-mosha-confluence`, tests at the same time: OBS confirmed by the Mosha desk, OBS confirmed
by the council's engine setups, the Mosha desk confirmed by OBS, and all three. Those pairs are NOT in this matrix, and the Mosha
desk is not a source here.

## The sources (each rebuilt with the repository's committed code, never re-implemented)

Gold (`xau`, OANDA mid 5-minute candles, the extra 2025-2026 file merged as `systems-book-sizing` does):

| Code | Source | Built by |
|---|---|---|
| OBS | the gold system list coded OBS | `systems-book-sizing/lists.mjs` `goldLists` (the gold-systems-drawdown builders) |
| DOM | H1 dominant zone, 4R | the same |
| VB | the gold breakout (Lyriac's T1) | the same |
| BOS | M30 BOS pullback in London | the same |
| EGD | the Engulfing desk's gold readings: the engulf rule on D1 / H4 / H1 (`egTrades`), the zone methods (`methodTrades`, span "any"), the three-timeframe SOP (`sopTrades3`), the H4 EF barrier (`efTrades`) | `council/edge-desks.mjs` / `council/eg-methods.mjs`, imported. Left out: `m1Trades` (needs one-minute candles, not held after 2023) and the "next-candle" copy of `methodTrades` (the same orders again with a stricter engulf; it would count most trades twice) |
| MSD | the MSNR desk's gold readings: the scalp method (`msnrTrades`) and the gold plan (`snrTrades`) | the same, imported |
| ENG | the council's engine setups as the Trader took them | `setups-promote/replay.mjs`, run unchanged on the HistData gold one-minute candles of council-data (`research/candles/xau-histdata`, to 2026-10-31), 2020-01-01 to 2026-11-01 in yearly chunks; kept as `setups-promote/analyze.mjs` keeps them: closed, reward:risk >= 1.2, the `CUR` filter of each setup (config of 7 Nov 2026; `position` off), M30 to M1 copies of a Scalp entry removed |

Desk candles: `1d` from the OANDA daily file in the data folder, `4h`, `1h`, `30m`, `15m` grouped from the 5-minute candles (UTC
buckets), `5m` as loaded; the desks read from 2020-01-01 with 2019 as warm-up.

Nasdaq 100 CFD (`nas100`, OANDA mid 5-minute): ONQ and NQ2 from `systems-book-sizing/lists.mjs` `nasLists`. The council's engine
setups were never replayed on the Nasdaq in a committed study (`setups-promote` covers gold and five forex pairs only), so there is
no ENG on the Nasdaq; the Nasdaq matrix is ONQ | NQ2 and NQ2 | ONQ.

**Gate (before any tag is read):** `systems-book-sizing` `gate()` on the six system lists (n exact, total net R within 0.05R of the
published D and C baselines). A mismatch stops the study. The desks and ENG have no published baseline on this span; their counts
by year are reported.

## Net R of a trade (the trade being confirmed)

OBS, DOM, VB, BOS, ONQ, NQ2: the lists' own `net` and `net2` (x1 and x2 cost). EGD, MSD, ENG: R before costs minus $0.30 / risk and,
for a buy, `FIN.xau.long` x entry x nights held / risk (`council/fills.mjs` `nights`, Wednesday triple); x2 doubles both. Open
trades are dropped.

## The tag

For every trade of A (time = its fill) and another source B on the same market, look at B's fills strictly before A's fill and
inside the window:

- **W4 = the 4 hours before A's fill**; **WD = since the start of A's New York trading day** (17:00 New York the evening before;
  a Saturday / Sunday start belongs to Monday).
- The side of B's MOST RECENT fill in the window decides: same side as A = **CONFIRMED**, other side = **CONFLICT**, no B fill =
  **ALONE**. When B filled both sides at that same most recent time, the tag is CONFLICT.
- **AGREE2** (per A): the number k of distinct other sources (all sources of the market except A, ENG included) whose most recent
  fill in the window is on A's side; AGREE2 = k >= 2, compared with ALONE-ALL = no other source filled at all in the window.

## Periods (A's fill time)

- **E** = 2021-01-01 to 2024-12-31 (judged; OBS and DOM start in 2021). Amended before any tag or result was computed, to
  match the sister study's E and the task's "2021-2024" (first written as 2021-2023); 2024 is then in both E and D.
- **D** = 2024-01-01 to 2025-06-30 (sign only).
- **C** = 2025-07-01 to the end (judged): gold to 2026-11-01 (ENG's candles end 2026-10-31, so every gold source covers the same
  span), Nasdaq to its last candle (2026-11-23).
- 2020 is used only as warm-up for B's signals before E.

## Tests

Rows: gold ordered pairs A | B over {OBS, DOM, VB, BOS, EGD, MSD, ENG} except OBS | ENG (the sister study's) = 41; gold AGREE2 for
each of the 7 = 7; Nasdaq pairs = 2. 50 rows x 2 windows = **100 tests**. For each, on E and on C: Welch t of (mean net R of
CONFIRMED) minus (mean net R of ALONE) (AGREE2: minus ALONE-ALL), one-sided p from the t distribution (Welch-Satterthwaite df).
**Holm over the 100 tests, separately on E and on C**; the Benjamini-Hochberg view (q = 0.05) is reported too.

**A test passes** when all of these hold:
1. CONFIRMED (or AGREE2) n >= 20 and ALONE n >= 20 on E and on C;
2. Welch t >= 2 on E and on C, and Holm-adjusted p < 0.05 on E and on C;
3. the same sign (confirmed minus alone > 0) on D;
4. the confirmed trades themselves make money: mean net R > 0 on E and on C (x1 cost);
5. neither placebo passes the raw bar (t >= 2 on E and on C and > 0 on D, no Holm): **shift** = B's fill times moved 3 days
   later (A unchanged), **flip** = B's sides reversed (so its CONFIRMED are the real CONFLICT). For AGREE2 the placebos shift /
   flip every other source.

**Verdict: PASS** if at least one test passes; otherwise **FAIL**. Reported for every row and window: n of A, share confirmed /
conflict / alone, net R a trade confirmed / alone / conflict on E, D and C, Welch t of confirmed minus alone and of conflict minus
alone, calendar-month t of the confirmed trades' net R, buys and sells apart (confirmed and alone), the same at twice the cost,
and both placebos' t.

## Why this differs from the earlier confluence studies (all FAIL)

`confluence` mixed the engine with ICT (not allowed now); `grid6-confluence` counted ten generic context signals around an H1
trigger; `fade-confluence` stacked five fade rules into a new trade; `cycle-choch-mosha-msnr` read the cycle three ways around every
H1 ChoCh. This study uses only the systems we run or record (the six book systems, the two desks, the engine setups), keeps each
trade exactly as its system takes it, and asks only whether another of our sources' recent fills on the same side picks the better
trades of it.

## Files

`research/edge/systems-combination-matrix/study.mjs` (run: `node --max-old-space-size=6000 study.mjs <edge-data dir> <extra gold
file> <work dir>`; the work dir holds the HistData candles and the source lists, outside git), `result.json`, `RESULT.md`.
