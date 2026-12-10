# Result: two rules from trading books on gold and the NAS100, 2020 onwards (10 Dec 2026)

**Verdict: FAIL, 0 of 6: neither the 200 EMA break-and-retest (after Damir) nor the Fibonacci price cluster (after Boroden) makes money after costs on gold or the NAS100; every test loses out of sample and none beats random same-side entries.**

Pre-registered in `PREREGISTRATION.md` (committed and pushed alone, before `run.mjs` existed). Paper research only; nothing
live reads it and no rule changes (rule 3). Not an ICT study.

OANDA mid H1 candles from the site's candle proxy, 2019-01-01 to 2026-12-09 (gold 46,977, NAS100 46,875 candles), H4 built
from them on UTC buckets. 2019 is warm-up; in sample (IS) = entries 2020-2023 (48 months), out of sample (OOS) = entries
January 2024 to 9 December 2026 (36 months). Managed on H1 candles, the stop first when a candle touches stop and target. Net
of $0.60 a round trip on gold and 5.4e-5 x price on the NAS100 (the measured spread plus half a spread of slippage on each
order), and financing on buys (gold `FIN.xau.long` x price a night, NAS100 0.62 points a night). t on calendar-month sums of
net R (by exit month, empty months counted); Holm over the six OOS one-sided p values.

## The six tests

| Test | IS n | IS net R | IS t | OOS n | OOS gross R | OOS net R | OOS t | OOS net at 2x | Holm p | Beats random |
|---|---|---|---|---|---|---|---|---|---|---|
| A gold, 2R | 147 | −0.428 | −4.12 | 113 | −0.090 | −0.234 | −1.75 | −0.378 | 1.000 | 12 of 40 |
| A NAS100, 2R | 180 | −0.125 | −1.25 | 147 | −0.041 | −0.090 | −1.02 | −0.138 | 1.000 | 25 of 40 |
| B gold, 1R | 1,028 | −0.262 | −7.88 | 814 | −0.045 | −0.130 | −4.20 | −0.216 | 1.000 | 5 of 40 |
| B NAS100, 1R | 875 | −0.036 | −1.19 | 674 | −0.034 | −0.057 | −1.36 | −0.079 | 1.000 | 22 of 40 |
| B gold, 2R | 873 | −0.205 | −4.16 | 659 | +0.023 | −0.067 | −1.33 | −0.157 | 1.000 | 17 of 40 |
| B NAS100, 2R | 726 | +0.013 | +0.28 | 568 | +0.020 | −0.004 | −0.07 | −0.028 | 1.000 | 26 of 40 |

R = net R a trade. "Beats random": seeds (of 40) whose same-side random entries (same stop distance in ATR, same target, cap and
costs, OOS window) did worse than the rule.

- **The bar** (OOS n ≥ 30, OOS net > 0, OOS t ≥ 2 after Holm, IS net > 0, OOS net > 0 at 2x costs, beat random in ≥ 38 of 40):
  every test has enough trades and every test fails the other lines except B NAS100 2R, whose in-sample figure (+0.013R,
  t 0.28) is the only positive one. **0 of 6 pass.**
- **Before costs the rules are about zero or below** (OOS gross −0.09R to +0.02R a trade). Costs then take 0.13-0.21R a trade
  on gold rule A (its stop sits close: a median 0.65 x the H1 ATR) and 0.08-0.16R on gold rule B; the NAS100's costs are
  smaller (0.02-0.05R) and the rules still lose.
- **Against random entries** on the same side and with the same stop size, no test is better than chance: the best beat 26 of
  40 seeds, the gold cluster at 1R beat only 5 (it is worse than random, its random median −0.102R).
- **Rule A**: 926 gold breaks of an H4 swing (NAS100 1,010) gave 512 retests (581) of which 336 (375) were on the side of both
  200 EMAs; with one position at a time and the cost floor, 260 gold and 327 NAS100 trades over seven years. 26-32 % reach 2R;
  every year 2020-2026 is negative on gold, five of seven on the NAS100.
- **Rule B**: a cluster of two or more levels from different swings within 0.25 ATR stands below or above price on almost
  every H1 candle (the band is wide against the levels' spacing on H1); 7,027 gold triggers (NAS100 5,732), 2,765 (2,281)
  with the H4 EMA(50) side. The 1R version wins 45-49 % of its trades, the break-even rate before costs.
- **Buys and sells** (OOS, reported only): gold A buys −0.104R (n 75), sells −0.490R (n 38); gold B1 buys −0.169R, sells
  −0.078R; NAS100 B2 buys −0.038R (n 335), sells +0.045R (n 233). No side stands out after Holm.

## Rule A's alternative exit (reported, never judged)

Same entries and stop, out at the next H1 open after a close through the H1 EMA(20), 120-candle cap:

| Market | IS n | IS net R | IS t | OOS n | OOS net R | OOS t |
|---|---|---|---|---|---|---|
| gold | 146 | −0.129 | −0.47 | 114 | +0.516 | +1.29 |
| NAS100 | 181 | −0.031 | −0.19 | 148 | −0.320 | −2.29 |

Gold's OOS +0.52R a trade (t 1.29, wins 27 %) comes from three long holds in the 2024-2026 gold run (+24.5R, +20.6R and
+20.1R; the other 111 trades sum to −6.4R) and is negative in sample; the NAS100 loses out of sample. It is not a test and is not a lead: an untested exit that pays in one window of one
market, after five other cells lost, is what chance gives.

## What it means

Read mechanically, neither book rule has an edge on these two markets since 2020 (n 113 to 1,028 a test, OOS t −4.20 to
−0.07). This does not test the discretion the books teach (which level is "major", which cluster is clean); it says the
plain reading pays nothing. Nothing changes.

Files: `PREREGISTRATION.md`, `run.mjs` (`fetch` / `full`), `result.json` (every number above, by side, by year, the counts and
the random-entry seeds' range). The candle cache stays outside git.
