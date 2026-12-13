# Nasdaq 100 CFD, part 2: replication on 2007-2023, and deeper behaviour (written 12 Dec 2026, before the older data was fetched)

## R. Replication of the three leads on unseen data (OANDA NAS100 M30, 1 Oct 2007 - 30 Nov 2023, about 4,000 cash days)
Cash day = 09:30 -> 16:00 New York (13 M30 candles, all present). Rules fixed from part 1, direction included:
  R1 Thursday cash day return is BELOW the average of the other days.   R2 Monday cash day return is ABOVE the average of the others.
  R3 The first 3 trading days of a calendar month have a cash day return ABOVE the average of the others.
Test: Welch t of the difference, one hypothesis per rule (direction as above, two-sided p reported), Holm over the three.
REPLICATED = Holm-adjusted p < 0.05 AND the same sign in each third of the window (2007-10 to 2012-12, 2013-01 to 2018-06, 2018-07 to 2023-11).
Also reported: the same rules in 2023-12 to 2026-12 pooled with the older data, and the cash-day return in basis points a day.

## D. Where in the day the Thursday effect sits (descriptive)
Mean return by 30-minute cash slot, Thursday against the other weekdays, in the old window (M30) and the 3-year window; Welch t. 13 slots,
Holm within each window.

## B. Behaviour after other days (3-year window, discovery / confirmation as in part 1: discovery 1 Dec 2023 - 30 Jun 2025, confirmation after)
  B1 cash return after two down days   B2 after two up days   B3 after a large down day (<= -1.5 sd of cash returns)   B4 after a large up day (>= +1.5 sd)
  B5 weekend gap (Fri close -> Mon open) vs Monday cash return (Spearman)   B6 Monday cash return after a down weekend gap   B7 after an up gap
  B8 CPI day cash return  B9 NFP day  B10 FOMC day  B11 the day after an FOMC day  B12 last trading day of the month  B13 first trading day of the month
Each B test is the mean cash return against the average day (Welch). Confirmed = BH q < 0.10 in the discovery half, same sign and p < 0.05 in the second.
Cost to compare: 4 bp a round trip.

## V. Can the day's range be forecast? (the one stable pattern)
Target: ln of the cash-day range (high / low). Model: OLS on ln range of the last day, mean ln range of the last 5 and the last 22 days, and weekday
dummies. Fitted on 2007-10 to 2023-11, scored out of sample on 2023-12 to 2026-12 against (a) the constant mean of the fitting window and
(b) yesterday's range alone: out-of-sample R^2 and correlation. Then, within the 3 years (fit first half, score second half): the same model plus
event-day dummies (CPI, NFP, FOMC) and the size of the overnight move and the London session (both known before the open).

## T. The day-after reversal as a rule with a stop and costs (written after parts R, D, B, V, before this was computed)
Lead found on 2007-2023 (post-hoc): after a large down cash day the next cash day tends to be up. Rule, fixed here:
  Signal: yesterday's cash return (09:30 -> 16:00) <= mean - 1.5 x sd of the cash returns of the 250 trading days before yesterday (no look-ahead).
  Entry: buy at today's 09:30 open. Exit: 16:00 close. Stop: 1.5 x the mean cash-day range of the 20 days before today, below the entry (every trade has a stop).
  Stop hit if the day's low (M30 low in 2007-2023, M5 low after) reaches it: exit at the stop, no better.
  Cost: 4 bp a round trip (also shown at 8 bp). Risk unit R = the stop distance.
Sensitivity (reported, not chosen from): stop 1.0 / 2.0 x, no stop; threshold -1.0 / -2.0 sd.
Pass: 2007-2023 net mean > 0 with month-clustered t >= 2; and 2023-2026 net mean > 0 (same sign; n is small). Placebo: the same trade on a random
set of days of the same size, 2,000 draws: the real net mean must beat 95 % of them. Paper research only: nothing live changed.
