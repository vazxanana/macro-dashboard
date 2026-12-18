# AureumDesk 100-improvement release ledger

The 100 entries are new relative to the previous work completed on PR #1901. That earlier Charts Pro → Astraea context handoff is in this release but is **not** counted below. Each row describes one product outcome, including observable Pine results. A single fix is not counted again for its tests, rendering, error copy, desktop or phone. Comparison with actual TradingView exports is outside this ledger; Pine fixtures validate AureumDesk behavior, not full TradingView parity. Broker actions and model calls are not needed to verify any item.

## Pine engine · 28

Fixtures exercise real runtime calls through `tests/pine-{array-analysis,closed-outcomes,collection-interop,series-tools}.test.cjs`. Realized metrics are based on closed executions after modeled costs; they are not broker statements.

| No. | Tested outcome |
|---:|---|
| 1 | Map absolute value across numeric arrays with missing values handled. |
| 2 | Compute numeric array median. |
| 3 | Compute numeric array mode with deterministic ties. |
| 4 | Compute array range from eligible values. |
| 5 | Sort arrays in place, with explicit missing-value order. |
| 6 | Produce stable sort indices without mutating the source array. |
| 7 | Fill only the requested array subrange. |
| 8 | Find the last occurrence in an array. |
| 9 | Copy maps without aliasing the mapping. |
| 10 | Merge map entries in order while updating matching keys. |
| 11 | Extract matrix rows and columns as arrays. |
| 12 | Transpose a matrix. |
| 13 | Calculate a square matrix trace. |
| 14 | Add compatible matrices. |
| 15 | Subtract compatible matrices. |
| 16 | Calculate Williams %R. |
| 17 | Report closed wins, losses and breakeven counts. |
| 18 | Report closed gross profit and loss after costs. |
| 19 | Report the average closed gain and loss separately. |
| 20 | Estimate the default strategy entry quantity. |
| 21 | Compute Keltner channel tuple with optional gap-sensitive true range. |
| 22 | Compute Keltner channel width, with a zero-basis guard. |
| 23 | Compute the center-of-gravity oscillator. |
| 24 | Compute rolling median over sparse and even-sized windows. |
| 25 | Compute rolling mode with stable ties and dynamic lookbacks. |
| 26 | Compute the nearest-rank percentile from existing values. |
| 27 | Compute the interpolated percentile with strict missing-window handling. |
| 28 | Rank a value against preceding samples, including ties. |

## Astraea · 15

Fixtures: `astraea-execution-review.test.cjs`, `audit/astraea-execution-review.cjs`, `audit/astraea-run-recovery.cjs`.

| No. | Tested outcome |
|---:|---|
| 29 | Page through every execution instead of stopping at the first page. |
| 30 | Combine side, risk availability and exit-reason filters. |
| 31 | Show true breakeven trades separately from losses. |
| 32 | Order executions by date or net R without inventing unrated values. |
| 33 | Export only the matching executions to CSV. |
| 34 | Replay on candles even when an execution has no defined stop. |
| 35 | Step through nearby matching executions and return focus on close. |
| 36 | Show exact run provenance and duration alongside results. |
| 37 | Disclose a short dataset and observed intervals without guessing why. |
| 38 | Stop repetitive history requests that stop making progress. |
| 39 | Cancel candle or quote loading without clearing prior results. |
| 40 | Cancel Pine external comparison loading while retaining plots and results. |
| 41 | Preserve a prior result when Python trust validation blocks rerun. |
| 42 | Mark old Python results stale after editing the source. |
| 43 | Restore matching footer metadata when selecting a historical result. |

## Charts Pro · 11

Fixtures: `charts-pro-research.test.cjs`, `audit/charts-pro-research.cjs`.

| No. | Tested outcome |
|---:|---|
| 44 | Distinguish the reported data feed from the requested feed. |
| 45 | Surface capture timestamp breaks. |
| 46 | Export the exact visible OHLCV evidence and a stable SHA-256 receipt. |
| 47 | Freeze replay evidence against forming candles and subsequent feed revisions. |
| 48 | Restart replay at the chosen original cursor. |
| 49 | Stop playback at the last closed candle and disable forward controls. |
| 50 | Cancel replay selection or reject an invalid anchor without entering replay. |
| 51 | Reselecting the same market no longer ejects replay. |
| 52 | Pause playback when its chart is hidden by a layout change. |
| 53 | Jump to valid UTC dates without silently rounding across data gaps. |
| 54 | Attempt one bounded older-history load from a date jump. |

## ChronosTrade · 12

Fixtures: `chronos-session-ux.test.cjs`, `audit/chronos-session-ux.cjs`. All replay actions are simulated.

| No. | Tested outcome |
|---:|---|
| 55 | Export the latest cursor rather than a stale saved position. |
| 56 | Import sessions as independent copies without replacing the active replay. |
| 57 | Reject bad or oversized session files before storage. |
| 58 | Prevent late chart loads from undoing a newer selection or reset. |
| 59 | Keep invalid replay jumps open with a range explanation. |
| 60 | Keep keyboard shortcuts from interrupting focused controls and dialogs. |
| 61 | Pause solo replay on backgrounding. |
| 62 | Export closed trades to spreadsheet-safe CSV, or explain why it is empty. |
| 63 | Search saved replay sessions with a matching count. |
| 64 | Rename the current replay without restarting. |
| 65 | Fork an independent replay at the current moment without switching active sessions. |
| 66 | Explain local write failures without erasing the previously persisted session. |

## Desk companions · 20

Fixture: `audit/companion-desk-usability.cjs`, plus inherited throughput and first-turn audits. No provider credits or real user records used.

| No. | Tested outcome |
|---:|---|
| 67 | Handle exact supported navigation locally without a chat write or planner wait. |
| 68 | Block destinations that are not visible or permitted for the current page. |
| 69 | Opt into page-only mode that declines unsupported prompts without AI. |
| 70 | Answer about visible chart layout, slot and indicators locally. |
| 71 | Keep transient local replies during a slow saved-chat restore. |
| 72 | Copy the latest reply with a fallback. |
| 73 | Jump to the latest reply without forcing readers away from earlier content. |
| 74 | Scope Escape to the focused companion. |
| 75 | Preserve typed input when chat setup fails to save. |
| 76 | Hide stale companion content and cancel late plans on account change. |
| 77 | Limit planner context to the documented display fields. |
| 78 | Recover an uncertain message save in-tab without automatic resubmission. |
| 79 | Export the current private chat transcript locally. |
| 80 | Show vault search counts and explicit no-match results. |
| 81 | Continue multi-file upload after an individual file fails. |
| 82 | Expose disclosure and current-chat state to assistive technology. |
| 83 | Explain expired or forbidden sessions with sign-in guidance. |
| 84 | Recover from a vault timeout instead of waiting indefinitely. |
| 85 | Decline direct order instructions locally rather than sending them to planning. |
| 86 | Distinguish unverified planner suggestions from completed actions. |

## Shared desk navigation and Markets · 14

Fixtures: `workspace-recent-ranking.test.cjs`, `markets-monitor.test.mjs`, `audit/shared-workspaces.cjs`, `audit/markets-monitor-workflow.cjs`.

| No. | Tested outcome |
|---:|---|
| 87 | Resume recently visited allowed workspaces from per-account local history. |
| 88 | Clear recent workspace history without altering favorites. |
| 89 | Filter the launcher to actions on the current page. |
| 90 | Normalize punctuation and accent variants in search, ranking direct matches above aliases. |
| 91 | Keep shortcut-save feedback separate from the result count. |
| 92 | Jump to first or last workspace result with Home or End. |
| 93 | Combine asset group, symbol search and watchlist into the market-monitor scope. |
| 94 | Reset monitor filters and ordering in one action. |
| 95 | Export the visible market scope as a defined, local CSV snapshot. |
| 96 | Identify the source, last candle date and older-data state on market rows. |
| 97 | Exclude forming and explicitly incomplete candles from the daily monitor. |
| 98 | Calculate comparable calendar returns and withhold figures without necessary coverage. |
| 99 | Sort by latest close while keeping missing rows last and retaining keyboard focus. |
| 100 | Separate loading and unavailable rows; retry only failed markets in the current scope. |
