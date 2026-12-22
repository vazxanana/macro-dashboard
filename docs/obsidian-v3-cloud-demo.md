# Obsidian V3 cloud smoke test
This is a demo preparation run, not activation. Do not copy broker credentials,
account details, or the private bootstrap to a public repository or log.
The CLI has a read-only HTTPS data client and does not import an order sender.

## Host requirements
Use an owner-controlled VM with a stable UTC clock, Node 22 or newer and at least
1 GiB RAM available to the process; start with 2 GiB and at least one vCPU to leave
room for operating-system and startup overhead. Benchmark under the particular
provider's quota before arming anything. A test of consecutive 2026 Gold/Nasdaq
opening snapshots used a Node old-space cap of 320 MiB, peaked at about 560 MiB
process RSS, and matched independent paper rebuilds on three consecutive openings.
Those are laboratory numbers, not on-provider timings. The current website Worker
cannot run the full candle model inside 128 MiB.

An OCI Ampere A1 instance labeled Always Free is one candidate if there is
available capacity in the owner's home region. Current free allocation and
reclamation policy must be checked with Oracle. Don't enable pay-as-you-go,
add paid resources, or assume a free-trial credit makes a resource Always Free.

## Test, don't arm
1. Check out the reviewed commit. Prepare a private bootstrap from verified,
   completed, unsmoothed OANDA M5 candles, dated VIX and matched Nasdaq/SPX closes.
   JSON schema: `source: "oanda-unsmoothed-mid-m5"`, `history: {xau, nas100}`
   (ordered completed candle objects), `vix: [[YYYY-MM-DD, close], ...]`,
   `daily: [[UTC-day-seconds, nasdaqClose, spxClose], ...]`.
2. Run `node --max-old-space-size=1024 --max-semi-space-size=64 --no-flush-bytecode council/obsidian-v3-cloud-shadow.mjs /path/to/private-bootstrap.json 2`.
   Inspect both structured opening results and peak process RSS. A blocked or
   delayed opening is not a successful strategy evaluation and is never replayed.
3. Before any demo arming, prove market session reopen, provider restart and
   failure recovery, a durable one-order boundary, and a protected/reconciled
   cTrader demo canary. Keep broker grants and the per-account switch/Stop All
   execution checks in AureumDesk; the compute host must not receive the grants.
   This draft does not install a daemon or expose a broker ingress endpoint.
