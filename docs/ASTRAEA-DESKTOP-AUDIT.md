# Astraea desktop release audit

Run Studio is the first view for starting, inspecting and comparing research.
It shows the actual candle window, closed executions, rated metrics and
reserved sample, retains earlier evidence when a new run fails, and links
directly to trades, comparison and a local result check.

The production site was exercised as a signed-in desktop user on 18 Dec:
default Gold backtest on 999 closed H1 candles (14 simulated trades), CSV
download, Pine editor and results on a small synthetic script against the
chart feed, switch to four charts and back, Research and Library navigation,
and the reviewed Python example and indicator (the indicator plotted 999
values; Python strategy returned 51 trades). No private strategy was used,
no saved records changed, and no paid AI or live orders were used.

| Area | Evidence on candidate unless labelled live | Not claimed |
| --- | --- | --- |
| Run Studio, setup, chart, run history | Desktop Chromium, zero page errors, empty/running/done/failed/stale, report jumps and four chart layout (live) | Every browser or every viewport |
| Native research | Native simulation, optimization apply/save, discovery, walk-forward, prefix audit and Challenge fixture | Predictive performance |
| Results and exports | CSV/HTML read back, trade replay entry/exit, baseline pin/reload/compare and mismatch guards | TradingView report equivalence |
| Account Library | Save versions, reload, restore exact original setup; Pine save and revision workflow and library isolation tests | Production data changes/readback |
| Historical Pine | Real desktop execution with closed fills, direction, terminal lot, v6 margin, and M15 M1/M5/H1 fixture | Universal Pine support or TradingView parity |
| Pine editor | File import/export, error navigation, 20k saved and 1M historical execution boundaries, oversized rejection | Unbounded editor execution; realtime broker |
| Local quote replay | Missing/malformed CSV safe errors, valid bid/ask reaches visible Results, no broker endpoint | Real linked cTrader history or reconciliation |
| Python | Live reviewed strategy and indicator; fixture trust and optimization paths | Arbitrary untrusted code or formal security certification |
| Hyperion and Energy | Desktop stress, cancel, storage unavailable/fallback, context, private fixture chats, allowance display | Actual paid inference, provider balance and billing policy |
| Access | Signed-in production desktop smoke; guest/owner/missing permission fixture checks | Formal security or infrastructure certification |

Exact TradingView comparison requires authorized same-run chart and fills
exports and matching settings/data. Real broker-history, paid inference,
all provider feeds, and all Pine scripts remain outside this audit.

Multi-market runs now freeze the chosen built-in rule settings, market set,
timeframe, requested candle range and closing-time cutoff when started. The
report shows each actual coverage window and cannot show a combined book if
any selected market failed. The JSON run receipt contains settings and
summary evidence, not source, raw candles, or individual trades. Cancellation
stops pending candle requests and keeps the previous completed report.
