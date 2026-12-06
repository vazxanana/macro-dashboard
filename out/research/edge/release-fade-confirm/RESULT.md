# Release-range fade, confirmation on unseen data: NAS100 2019 and the S&P 500 CFD (result, 5 Dec 2026)

**Verdict: FAIL: the Nasdaq release-range fade (N5, 2R) does not carry to data it was never judged on. Pooled NAS100 2019 + S&P 500 CFD 2019 onwards: n 192, -0.055R a trade net (-0.107R at twice the cost), month t -0.53; the S&P 500 alone -0.047R (n 168), on the same 2025-07 onwards release days where the Nasdaq made +0.504R it made -0.037R; NAS100 2019 alone -0.108R (n 24).**

Pre-registration: `PREREGISTRATION.md` (commit 2ff167b60b, before any trade was computed). Code: `study.mjs`, which imports
`signals` and `trade` of `release-minutes-recent/study.mjs` unchanged (the rule is frozen; nothing was re-tuned). Numbers:
`result.json`. OANDA mid 5-minute candles, 2019 to 23 Nov 2026; 250 CPI, payroll and FOMC releases on the list in that span.
R is a trade's net result over its own risk (the stop distance). Every trade is out by 16:00 New York, so no financing night is
paid (checked: 0 trades with a night).

## The rule (frozen, from `release-minutes-recent`)

Range = high and low of the release's own 5-minute candle (08:30 New York for CPI and payrolls, 14:00 for the FOMC). After the
first 5-minute close beyond it (within two hours), the first close back inside is the entry, on the opposite side of the break;
the stop is beyond the break's extreme; the target 2R; out at 16:00 New York (14:00 before a same-day FOMC statement) if neither
is hit. Costs: NAS100 2.7e-5 x price a round trip; S&P 500 the dearer of 4.7e-5 x price and 0.4 points; DE40 the dearer of
5e-5 x price and 1.5 points.

The import reproduces the earlier study exactly: NAS100 2020-2023 n 90 +0.192R, 2024-01..2025-06 n 37 +0.020R, 2025-07 onwards
n 37 +0.504R.

## The judged test (pooled NAS100 2019 + S&P 500 every year)

| Bar | Needed | Result |
|---|---|---|
| n | >= 100 | 192 (yes) |
| Net R a trade, 1x cost | > 0 | **-0.055** (no) |
| Net R a trade, 2x cost | > 0 | -0.107 (no) |
| Calendar-month t, 1x | >= 2.0 | **-0.53** (95 months; one-sided p 0.70) (no) |
| S&P 500 alone, 1x / 2x | > 0 / > 0 | -0.047 / -0.104 (no) |

Buys -0.002R (n 83), sells -0.095R (n 109). Win rate 36 %. Same-clock control (no-release weekdays, 08:30 and 14:00 New York):
-0.093R (n 2,837); matched difference +0.021R (month t 0.42). Side-flipped twin -0.138R.

## Each market by window (net R a trade at 1x cost; n)

| Window | NAS100 | S&P 500 | DE40 (reported only) |
|---|---|---|---|
| 2019 (unseen days) | -0.108 (24) | +0.012 (20) | -0.030 (23) |
| 2020-2023 | +0.192 (90) | -0.130 (88) | +0.233 (91) |
| 2024-01..2025-06 | +0.020 (37) | +0.146 (30) | +0.080 (35) |
| 2025-07 onwards | **+0.504 (37)** | **-0.037 (30)** | -0.017 (31) |
| All, 2019 onwards | +0.181 (188), t 1.82 | -0.047 (168), t -0.44 | +0.127 (180), t 1.14 |
| At 2x cost, all | +0.169 | -0.104 | +0.063 |
| Same-clock control, all | -0.001 | -0.117 | -0.137 |

By year, the S&P 500: 2019 +0.01, 2020 +0.21, 2021 -0.25, 2022 -0.24, 2023 -0.25, 2024 +0.32, 2025 -0.09, 2026 -0.04. NAS100
2019 is negative too (CPI -0.42R n 10, payrolls +0.08 n 9, FOMC +0.18 n 5).

## What the numbers say

- **The lead does not confirm.** On the one fully unseen year (2019) the rule lost a little on the Nasdaq and was flat on the
  S&P 500; on the S&P 500 across every year it lost after costs. The sharpest point: on 2025-07 onwards, the very release days on
  which the Nasdaq made +0.504R a trade, the S&P 500 (the market that moves with it) made -0.037R and the DE40 -0.017R. The
  Nasdaq's +0.5R there was those 37 Nasdaq trades, not a release behaviour that other indices share.
- On the Nasdaq itself, over all 188 trades since 2019 it is +0.18R (month t 1.82), but that number is mostly the windows already
  read; it is below the usual bar and one weak year away from nothing.
- Reported, not tested: the FOMC trades were positive on all three indices over 2019 onwards (NAS100 +0.45R n 49, S&P 500
  +0.31R n 39, DE40 +0.38R n 42), while CPI and payroll trades were about flat to negative. That was seen after the fact and
  across about 40-50 statements a market; it would need its own pre-registration on data not read here (e.g. statements after
  today) before anyone calls it anything.

## What it means for the owner

The fade of a failed break of the first 5-minute range after CPI, payrolls and the FOMC is not an edge; this confirmation was its
fair chance and it failed. **A forward paper record of it is not recommended**: the unseen data say the earlier +0.5R window was
luck of a small sample. If the owner still wants one for interest, it would be the frozen Nasdaq rule (N5, fade, 2R) judged on
releases after today only, with nothing live changing. Nothing here touches the live rules, the desks or any account.

## Limits

Mid candles (the release spread is allowed for only by the 2x cost); stops and targets on 5-minute highs and lows, stop first;
the S&P 500 after 2019 shares its release days with the Nasdaq windows already read (so its result is not independent days, which
makes its disagreement with the Nasdaq on 2025-07 onwards the more telling); one release list, used as it is; 20-37 trades a market
a window.
