# The USD/JPY engulf-failure buy at the broker's bid / ask ticks (result)

**Verdict: FAIL. At the broker's own bid and ask the USD/JPY engulf-failure buy made +0.139R a trade after commission and the swap credit (+0.112R without the credit) (n 131, month t 1.5916). On mid candles the same orders made +0.120R; 2 of 133 had no quote to enter on.**

Run 2026-11-28 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rule is one of the auto-researcher's results (version auto-3), found on these same years.

## What was run

Every order of the rule (an H1 engulf zone up to 48 candles old fails, USD/JPY bought at the next open when the H1 ATR is in the lower half of its last 500 readings; stop 3 x ATR(14), target 4R, out after 48 H1 candles), 2025-01-01 to 2026-11-18.
Entry at the broker's ask; stop and target when the bid reaches them; else the bid at the deadline. After costs = minus the demo's commission, plus its overnight swap credit on a USD/JPY long.

| Orders | No entry quote | Exit unresolved | Resolved | Won | Tick R (month t) | After costs (month t) | Mid R (engine cost) | Tick − mid (month t) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 133 | 2 | 0 | 131 | 42.0 % | +0.126 (1.448) | +0.139 (1.5916) | +0.120 | +0.005 (2.4186) |

Without the swap credit (commission only): +0.112R a trade (month t 1.288); the swap credit averaged +0.028R a trade.

## Exits

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| stop | 66 | −1.020 | −1.020 | −1.020 |
| target | 4 | +4.000 | +4.025 | +3.979 |
| time | 61 | +1.111 | +1.138 | +1.101 |

## Inside the rollover or not

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| never open inside 21:00-22:59 | 25 | −1.012 | −1.027 | −1.017 |
| open inside 21:00-22:59 | 106 | +0.394 | +0.414 | +0.389 |

## By year

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| 2025 | 66 | +0.148 | +0.155 | +0.147 |
| 2026 | 65 | +0.103 | +0.123 | +0.093 |

Entry spread paid, in R: median 0, 90th percentile 0.0042. Exit-unresolved reasons: {}.

## What it means

- **FAIL, as pre-registered.** On 2025-01-01 to 2026-11-18 (the owner's window: nothing earlier was loaded or traded, beyond six
  weeks of warm-up candles) the rule made +0.139R a trade at the broker's own bid and ask after commission and the swap credit
  (n 131, month t 1.59; the bar was 2). Without the swap credit it is +0.112R (month t 1.29).
- **The broker's quotes did not hurt it.** Tick R before costs +0.126R against +0.120R on mid candles for the same orders; the
  entry spread was about 0 R (median), the commission about 0.012R a trade and the swap a credit of about 0.028R. Every order but 2
  had a quote to enter on and none was left unresolved. The failure is the rule's own size on these years, not execution.
- **The worker's figure does not repeat on 2025 onwards.** The auto-researcher reported +0.338R (n 196, month t 3.32) on a check
  window that included 2024. On 2025-26 alone the same rule makes about a third of that, and the mid-candle month t (1.17-1.38) was
  already under 2 before any tick was read: most of the result was 2024.
- **By year:** 2025 +0.155R (n 66), 2026 +0.123R (n 65), after costs. **Exits:** 66 stops (−1.02R), 61 time exits (+1.14R), 4
  targets (+4R). The 25 trades never open over the 21:00-22:59 UTC rollover all lost (−1.03R): that is a selection effect (a trade
  that is stopped quickly is never held over a night), not a rule.
- **Cautions.** The rule was picked among billions of tries on these same years; it buys only, in a USD/JPY that rose over much of
  the window; and it overlaps the USD/JPY breakout rules already on the demo account, so it may be the same drift found again. Not
  an edge; no forward record is proposed for it; no variant of the rule, stop, target, filters or swap is tried on these years.
  Nothing live changed.
