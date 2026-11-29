# The gold engulf-failure buy (ef24, long) at the broker's bid / ask ticks (result)

**Verdict: PASS. At the broker's own bid and ask the gold engulf-failure buy made +0.602R a trade after commission and financing (n 86, month t 2.3867). On mid candles the same orders made +0.672R; 1 of 89 had no quote to enter on.**

Run 2026-11-29 as pre-registered (`PREREGISTRATION.md`, committed and pushed alone first). Paper research only: nothing live
changed, no rule is proposed. The rule is one of the auto-researcher's results (version auto-3), found on these same years.

## What was run

Every order of the rule (an H1 engulf zone up to 24 candles old fails, bought at the next H1 open on a Tuesday, Wednesday or Thursday UTC; stop 3 x ATR(14), target 4R, out after 240 H1 candles), 2025-01-01 to 2026-11-20.
Entry at the broker's ask; stop and target when the bid reaches them; else the bid at the deadline. After costs = minus commission and the demo's overnight financing on a gold buy.

| Orders | No entry quote | Exit unresolved | Resolved | Won | Tick R (month t) | After costs (month t) | Mid R (engine cost) | Tick − mid (month t) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 89 | 1 | 2 | 86 | 36.0 % | +0.671 (2.6273) | +0.602 (2.3867) | +0.672 | −0.000 (-0.0919) |

## Exits

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| stop | 53 | −1.019 | −1.057 | −1.013 |
| target | 25 | +4.000 | +3.889 | +3.991 |
| time | 8 | +1.467 | +1.322 | +1.464 |

## Inside the rollover or not

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| never open inside 21:00-22:59 | 17 | −1.007 | −1.012 | −1.008 |
| open inside 21:00-22:59 | 69 | +1.085 | +1.000 | +1.086 |

## By year

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| 2025 | 47 | +1.155 | +1.069 | +1.149 |
| 2026 | 39 | +0.089 | +0.040 | +0.096 |

## By side

| | n | Tick R | After costs | Mid R |
|---|---:|---:|---:|---:|
| buy | 86 | +0.671 | +0.602 | +0.672 |

Entry spread paid, in R: median 0.0018, 90th percentile 0.0047. Exit-unresolved reasons: {"window not read":2}.

## What it means

The broker's own quotes do not take this rule away: filled at the demo's XAUUSD ask, stopped, targeted and closed at its bid,
after commission and the demo's overnight financing on a gold buy, it made +0.602R a trade (n 86, month t 2.39) against +0.672R on
mid candles. The quote itself costs nothing measurable against a stop of 3 x ATR(14) (entry spread about 0.002R); financing is
about 0.06R a trade, because a winner is held for days. It clears the pre-registered bar on 2025-01 to 2026-11 (89 orders, 1 with
no entry quote, 2 exits in a window the probe did not read).

What this does and does not show. It is an execution measurement on years the search itself read: 2025-2026 lies inside the
auto-3 check window where the rule was chosen out of about two billion tries, so it says the mid-candle figure was not an artefact
of the candle feed; it is not new evidence that the rule works. The sample is small and lopsided by year: 2025 made +1.07R a
trade (n 47), 2026 so far +0.04R (n 39), so most of the result is last year's rising gold. It buys only, on Tuesday to Thursday (a
filter the search picked), and it overlaps the gold 8-swing break (NQ2) and the gold breakout (Lyriac): all three are long readings
of the same market. Its winners are the trades held over the 21:00-22:59 UTC break (the target is 4R away, so a winner lasts
days); trades closed before the break lost about 1R each, which is a description of the exit, not a filter. A candidate for a
forward paper record at most, never an edge; nothing live changed.
