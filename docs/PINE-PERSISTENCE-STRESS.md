# Pine persistence stress audit

Run `node scripts/audit/pine-persistence.mjs` from the checkout. The audit invokes the real Tester API handler with JSON request bodies and a cloned in-memory store. All source and accounts are synthetic. It does not need production access, market data, or model providers.

| Case | UTF-16 units | Source UTF-8 bytes | JSON spec bytes | Save |
| --- | ---: | ---: | ---: | --- |
| ASCII | 20,000 | 20,000 | 20,018 | 200 |
| ASCII above limit | 20,001 | 20,001 | 20,019 | 400 |
| Emoji-heavy | 20,000 | 39,942 | 39,960 | 200 |
| CJK-heavy | 20,000 | 59,884 | 59,902 | 200 |
| Escaped control characters | 18,000 | 18,000 | 107,728 | 400 |

The cap is **20,000 JavaScript UTF-16 units**, not 20,000 UTF-8 bytes or 20,000 displayed glyphs. The separate **96 KiB JSON spec** limit includes escaping and metadata overhead. A rejected request in the audit cannot mutate the store. A 13-write near-60 KB sample retained the current version and two historical versions (about 120 KB total archive), consistent with the separate 128 KiB archive budget and ten-version ceiling. Stale writes and other-account reads were rejected.

Representative Node v24.24 run (seven samples after one warm-up): accepted near-limit saves **0.14–0.34 ms median**, matching history reads **0.07–0.09 ms median**, and large version writes **0.74 ms median**. These measurements reflect only local handler, JSON and clone work. They are not Chrome responsiveness, Cloudflare storage, or network latency. Individual runs will vary; there is no timing pass/fail threshold.

The direct API fixture preserved CRLF and non-ASCII text exactly. A separate local Chromium check found an unconstrained textarea could accept 20,002 UTF-16 units, but the account save API rejects that length. Playwright's insertion retained the CRLF sample, while direct textarea `.value=` assignment converted that sample to LF. This isolated browser probe is not a guarantee for every actual editor paste or file-import route. Source limits here describe persistence, not how much Pine the runtime can compile or execute.
