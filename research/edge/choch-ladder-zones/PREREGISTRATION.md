# The CHoCH ladder at H1 / H4 zones only (pre-registered 3 Dec 2026)

Owner, after `choch-ladder` failed (0 of 3): "test only at h1 and h4 zones". Same data, years, structure, entry,
stop, target, exits, costs and judging as `research/edge/choch-ladder/PREREGISTRATION.md`, with ONE added condition.
These years were read once for this rule (the parent study): a pass here is weaker evidence than a fresh one.

## The added condition
A CHoCH is traded only when its head (the extreme of the leg it ended) traded into a standing H1 or H4 EG zone of
the trade's side: a sell CHoCH whose head's high reached an H1/H4 supply zone, a buy CHoCH whose head's low reached
an H1/H4 demand zone.
- EG zone (the owner's method): the base = the last candle of the other colour; a candle within 3 candles that
  closes beyond its low (sell) / high (buy) completes it; zone = the base candle wick to wick, known at that close.
- Standing: no close through its far side between its completion and the CHoCH. It must be known before the head's
  candle closed.

## Tests
Z1 M5 -> M15, Z2 M15 -> H1, Z3 H1 -> H4, each with the zone condition. Pass bar as the parent study, Holm over three.
