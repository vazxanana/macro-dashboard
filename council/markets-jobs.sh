#!/bin/sh
# The Markets page's data jobs, run from the council loop (.github/workflows/council.yml) with the round number as $1.
# Each job keeps its own cache and a failed one keeps its last file; a failure here never stops the round. They live in this file
# because the loop's inline script had grown past the size GitHub accepts for one step (11 Dec 2026), and the loop stopped starting.
# It sits in council/ and not in scripts/ because the loop's checkout is sparse (council, ict, api, research/..., assets): a file in scripts/
# is not there and the step failed with "cannot open" (12 Dec 2026).
# Rounds (i % 6): 0 crucial numbers + inventories; 1 central bank rates + options; 2 correlations; 3 country numbers + positioning; 2 also the US economy;
# 4 headlines; 5 backdrop. Sources are keyless public data; see docs/notes/desk.md "Markets".
i="${1:-0}"
if [ $((i % 6)) -eq 1 ]; then timeout 60 node council/cbrates.mjs data || echo "Central bank rates round $i failed"; fi
if [ $((i % 6)) -eq 3 ]; then timeout 150 node council/world-data.mjs data || echo "World data round $i failed"; fi
if [ $((i % 6)) -eq 0 ]; then timeout 120 node council/crucial.mjs data || echo "Crucial numbers round $i failed"; fi
if [ $((i % 6)) -eq 3 ]; then timeout 90 node council/positioning.mjs data || echo "Positioning round $i failed"; fi
if [ $((i % 6)) -eq 0 ]; then timeout 120 node council/inventories.mjs data || echo "Inventories round $i failed"; fi
if [ $((i % 6)) -eq 1 ]; then timeout 120 node council/options-vol.mjs data || echo "Options market round $i failed"; fi
if [ $((i % 6)) -eq 4 ]; then timeout 330 node council/market-news.mjs data || echo "Market news round $i failed"; fi
if [ $((i % 6)) -eq 2 ]; then timeout 60 node council/correlations.mjs data || echo "Correlations round $i failed"; fi
if [ $((i % 6)) -eq 5 ]; then timeout 120 node council/backdrop.mjs data || echo "Backdrop round $i failed"; fi
if [ $((i % 6)) -eq 2 ]; then timeout 100 node council/us-economy.mjs data || echo "US economy round $i failed"; fi
# the desk bot's paper record (council/paper-bot.mjs): paper only, sends nothing; it lives here because the loop's inline script is at its size limit
if [ $((i % 2)) -eq 0 ]; then timeout 60 node council/paper-bot.mjs data || echo "Desk bot round $i failed"; fi
