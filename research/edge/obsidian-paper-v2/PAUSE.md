# Rolling market pause

Exploratory historical test of the single-position candidate in CROSS-RESULTS.md. Before allocating a fill, look at that market's last 60 closed candidate trades through the preceding UTC date, including skipped shadow trades. Pause that market if the sum after normal costs is zero or negative. Keep simulating all underlying opportunities while paused. Allow the initial 60 outcomes to accumulate without filtering. Carry completed observations across calendar years while resetting open positions as in the original replay. Fix decisions when doubling costs. This models skipping fills, with no assertion that a resting order could be cancelled.

Report 30 and 120 as sensitivity checks only. Require the 60-trade rule to improve net and doubled-cost results with no higher realized drawdown in every two-year block and at least half the control trades. No live changes. All dates already examined.
