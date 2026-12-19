# Obsidian monthly replay, 19 December 2026

[Plan](MONTHLY-PLAN.md) frozen at 445ac1b39bcf577ac418b8cf14bb3e903a4032c4. All returns and drawdowns are modelled R, with the original forward study's round-trip costs. In the table, DD is peak-to-trough closed drawdown among that month's entry cohort in exit order. The last two columns are changes to net R compared with the control.

| Entry month | Closed | Net | Gold | Nasdaq | DD | Twice costs | Excluding two largest wins | Older gold exits | Pause Δ | Single market position Δ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Jan | 104 | +29.88 | +17.05 | +12.83 | +9.48 | +27.13 | +20.69 | 53 | -12.75 | -6.35 |
| Feb | 90 | +20.18 | +1.18 | +18.99 | +10.03 | +18.16 | +8.25 | 38 | -17.00 | +9.19 |
| Mar | 108 | +25.63 | +12.08 | +13.55 | +9.91 | +23.60 | +13.65 | 52 | -11.83 | +0.16 |
| Apr | 94 | +13.89 | +14.26 | -0.37 | +9.00 | +11.22 | +2.07 | 39 | -18.65 | -5.80 |
| May | 95 | +29.88 | +4.56 | +25.33 | +5.56 | +27.25 | +17.95 | 37 | -24.39 | +4.58 |
| Jun | 118 | +27.47 | +14.97 | +12.50 | +6.82 | +25.20 | +15.60 | 53 | -13.73 | +4.45 |
| Jul | 121 | +29.31 | +4.59 | +24.72 | +6.85 | +26.67 | +17.34 | 44 | -7.41 | -1.28 |
| Aug | 121 | +4.65 | +1.32 | +3.33 | +9.41 | +1.54 | -7.27 | 58 | -2.09 | +2.96 |
| Sep | 102 | +26.40 | +11.76 | +14.63 | +7.68 | +23.67 | +14.58 | 47 | -11.74 | -5.96 |
| Oct | 132 | -7.02 | -11.69 | +4.67 | +24.88 | -10.14 | -18.86 | 57 | +6.53 | -1.00 |
| Nov | 105 | +20.49 | +17.15 | +3.34 | +8.37 | +18.74 | +8.57 | 41 | +4.81 | -7.04 |
| Dec01-02 | 13 | -0.73 | -0.72 | -0.01 | +2.76 | -0.91 | -4.17 | 4 | -2.40 | +1.27 |
| Dec03-19 | 56 | +16.18 | +8.94 | +7.24 | +6.15 | +15.35 | +7.27 | 0 | -5.03 | -3.32 |

The December 3 reset and freshness screen match the V2 comparison. One December trade remained open. January–November include 519 fills with older gold exits. The 2026 search already used these data. These are exploratory simulations, with no broker fills, portfolio sizing or account constraints.

## Two new experiments

| Change versus control in R | Jan–Jun | Jul–Nov | Dec 3–19 |
|---|---:|---:|---:|
| Pause rule after loss | -98.34 | -9.90 | -5.03 |
| Single position per market | +6.24 | -12.31 | -3.32 |
| Earlier L8 hour exclusion | -0.97 | +2.31 | +1.06 |
| Earlier cost cap | -37.85 | -5.42 | -3.83 |

Neither new experiment passed the screen. The loss pause softened October but reduced net returns in every month from January through September. In August, removing the two largest wins turned +4.65R into −7.27R. During October gold lost 11.69R and Nasdaq gained 4.67R. Removing G1 would have lifted October to +5.65R but cost 18.76R across January–November.

## What each rule contributed to the portfolio, January–November

Removing a rule changes which signals can fill. Positive omission Δ means the portfolio would have earned more without that rule. The last column reverses entry priority for simultaneous signals only.

| Rule | Closed | Own net R | Months improved by including it | Omission Δ | Reverse priority omission Δ |
|---|---:|---:|---:|---:|---:|
| G1 | 351 | +63.43 | 8/11 | -18.76 | -14.71 |
| G2 | 184 | +1.96 | 4/11 | +7.06 | +11.32 |
| G3 | 202 | +21.85 | 5/11 | -11.24 | -12.48 |
| F1 | 113 | +17.56 | 5/11 | -5.77 | -4.79 |
| L8 | 196 | +59.08 | 10/11 | -61.04 | -61.04 |
| L9 | 144 | +56.88 | 6/11 | -1.20 | -0.23 |

G2 earned 1.96R. Removing it admitted 76 other fills worth 13.09R, displaced 14 worth 4.07R and removed G2 itself. Net effect +7.06R. Of those 76 newly admitted fills, 72 had older gold exits. From December 3–19 the effect reversed to −7.91R. Keep the existing rules unchanged.

## Independent forward diagnostic

From 20 December compare G1/G2/G3 with G1/G3 only, using the same clock, costs, entry restrictions and 2R targets. Stop at the timestamp of the 150th accepted control gold entry and wait for accepted positions to close. Flag changes to target distances. Report for inspection only. No automatic promotion or change to the original 300-entry study.

Run `node research/edge/obsidian-paper-v2/monthly.mjs historical/obsidian/desk.json` against the plan's snapshot. Append `shadow` and use the latest desk file for the separate gold diagnostic. Keys named after a rule under monthly results mean the book omitting that rule.
