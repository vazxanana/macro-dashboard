# Part 5 plan (12 Dec 2026, before it was run)
A. Drawdown step-down: risk a trade starts at 0.5 % and falls with the book's own drawdown from its closed-trade peak, measured at each entry.
   S1: 0.5 % below 10 % drawdown, 0.25 % at 10-20 %, 0.1 % from 20 %.   S2: 0.5 % below 15 %, 0.25 % at 15-30 %, 0.1 % from 30 %.
   S3: 0.5 % below 5 %, 0.25 % at 5-10 %, 0.1 % from 10 %.   References: fixed 0.5 %, fixed 0.25 %.
   Thresholds fixed here, not tuned. Measured on the actual 2020-2026 sequence by period (before 2025, since 2025) and by block bootstrap (as part 4) on three pools.
B. The 09:00 UTC hour on the other Nasdaq rules in the repo (the NQ2 H1 leads l1 / l5): same table, 2020-22 against 2023-26, summer against winter.

# Part 6 plan (13 Dec 2026, before it was run): simple exposure rules on the Nasdaq 100, 2007-10 to 2026-12, daily
Series: cash-day open / close of NAS100 (the M30 and M5 data used before). Close-to-close return, 16:00 New York.
D1 Where the return comes from: log return overnight (16:00 -> 09:30) against cash session (09:30 -> 16:00), by year.
Rules (all fixed here, one setting each, long or flat only):
  BH     always long.
  TREND  long while yesterday's close is above its 200-day average, else flat.
  VOL    weight = min(1.5, target / 20-day realised volatility), target = the expanding median of that volatility (known at the time).
  T+V    TREND with VOL weights.
Costs: 1 bp each time the position changes by a full unit (scaled by the change), long financing 2 bp a night held (about 7 % a year) and also shown at 0.
Report by period: 2007-2012, 2013-2018, 2019-2023, 2024-2026: annual return, volatility, Sharpe, worst drawdown. No tuning of the 200 days, 20 days or the 1.5 cap.
