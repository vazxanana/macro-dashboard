# Pre-registration: nas100-eg-exec (28 Nov 2026)

Paper research only. Nothing live changes, nothing is placed, no rule is proposed. Written and pushed alone, **before any broker
tick of these orders is read**. Owner's request: price the auto-researcher's strongest Nasdaq engulf results at the demo broker's
own NAS100 bid / ask. Owner's window (28 Nov 2026): **only 2025 onwards**. Nothing before 2025-01-01 is computed or reported;
H1 candles from 2024-12-01 are read only as warm-up (the ATR, its 500-bar rank, the engulf zones), and no order before
2025-01-01 is taken.

## Why

The auto-researcher's NAS100 rules ran at NO cost (owner: futures), so they are mid-candle figures before costs. Execution
studies have removed some leads (`usdchf-blk-exec`, `usdchf-fade-exec`) and kept others (`nq1-leads-exec`, `gold-bo8-exec`).
These three rules were found on these same years, out of about two billion tries of version auto-3: a PASS is a candidate for a
forward record, never an edge.

## The rules (frozen, unchanged)

`orders.mjs` `RULES`: of each group, the entry with the highest 2021-now t in the auto-3 worker files. H1 candles built from the
5-minute cache the engine's way, entry at the next hour's open, one position at a time per rule, all long.

- **e1 (primary)** `nas100|eg|long|none|1.5|1`: an H1 buy engulf completes (`egAt`), entry hour 17-20 UTC, ATR(14) in the top
  half of its last 500 bars, stop 1.5 x ATR(14), target 1R, out after 48 H1 candles.
- **e2** `nas100|eg|long|none|1.5|2`: the same signal, target 2R, out after 24 candles.
- **e3** `nas100|efr96|long|none|3|0.5`: the first return to a failed H1 engulf zone (life 96 candles) closing back out on the
  failure's side, entry hour 16-24 UTC, stop 3 x ATR(14), target 0.5R, out after 12 candles.

Gate, on candles before any tick: `orders()` equals the engine's `simulate` on the same candles (n and mean R identical; checked:
e1 56 / +0.357R, e2 55 / +0.462R, e3 93 / +0.120R). Window: entries 2025-01-01 to 2026-11-21 (the 5-minute cache ends 23 Nov);
an order whose time limit runs past the candles on file is left out. e1 and e2 share their entries; e3 overlaps them in time.
They are not three independent results.

## The measurement (`council/tick-probe.mjs`, the `nq1-leads-exec` method with its amendment built in)

Pass 1 (marks, tag `neg-entry-<k>`): the quote at each entry moment (looked for up to 60 s before it). A buy fills at the ask: A.
No entry quote = entry unresolved (left out, counted). b0 = the broker's mid at that quote minus the candle's entry open (the
broker's NAS100 is not on the candles' price basis: `nq1-leads-exec` measured a median of -15.9 points).
Pass 2 (fills, tag `neg-fills-<k>`), only after A is known: stop X = A - D (D = the mid risk), target T = A + rr x D (broker
prices); each is looked for on 5-minute candles at L - b0, a candle being "near" within N = 10 points + 1 a day since the entry
(25 + 1 a day inside 20:55-23:04 UTC); the scan ends at a candle through a level by more than 3 x N. The first BID tick at or
below X is the stop (booked at that tick's bid, so a gap fills worse); the first bid at or above T is the target (booked at T).
Pass 3 (marks, tag `neg-dead-<k>`): for orders with neither by the time limit, the bid at the limit (up to 3,600 s before it).
Exit unresolved = left out, counted.

R on ticks = (exit - A) / D. NAS100 pays no commission on this account. **Financing**: a long pays 0.62 index points a night
held over 22:00 UTC (three nights on Friday), today's rate for every day. **Net R = tick R - financing / D.**

## Tests and verdict

Per rule, net R a trade over its resolved orders, t of calendar-month sums; Holm over the three one-sided p values (normal
approximation of the month t).

- A rule **PASSES** with mean > 0, month t >= 2, Holm p < 0.05, at least **40** resolved orders, exit-unresolved at most 10 % of
  the entry-resolved. **INCONCLUSIVE** over 10 % unresolved; **TOO FEW** under 40; **FAIL** otherwise. (The 100 of
  `nq1-leads-exec` was set for about three years of orders; two years of these rules give 55-93 orders, so the bar is 40.)
- The study's verdict is the primary rule's (e1); e2 and e3 are reported with their own verdicts, "n of 3".

Reported beside, none of it a verdict: tick R before financing; mid R; tick minus mid; the entry spread in R; financing in R;
2025 and 2026 apart; the exit mix; orders open over the 21:00-22:59 UTC break against the rest.

Power, said now: e1's per-trade sd is about 0.94R, so with about 56 orders over 23 months a month t of 2 needs roughly +0.25R a
trade. The measured NAS100 spread (about 1 point) against a median risk of about 155 points is near 0.006R, so the cost alone is
not expected to remove these figures; the open questions remain that the rules are long readings of one rising market, chosen in
sample, and that they overlap the NQ1 / NQ2 leads.

One run. No variant of a rule, window or allowance after the result. Deliverables: `orders.mjs`, `run.mjs`, the mark and query
files, `RESULT.md`, `MEANING.md`, `result.json`, `tests/nas100-eg-exec.test.mjs`.
