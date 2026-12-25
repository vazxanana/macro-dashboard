#!/bin/sh
# Dukascopy hour files, one at a time and slowly: hours.sh <dir>. Safe to run again; files already there are kept.
mkdir -p "$1/hours"
for y in 2020 2021 2022 2023 2024 2025 2026; do for m in 00 01 02 03 04 05 06 07 08 09 10 11; do for s in XAUUSD USATECHIDXUSD; do for k in BID ASK; do
  f="$1/hours/${s}_${y}_${m}_${k}"; [ -s "$f" ] && continue
  curl -sf -m 60 -A "Mozilla/5.0" -o "$f.tmp" "https://datafeed.dukascopy.com/datafeed/$s/$y/$m/${k}_candles_hour_1.bi5" 2>/dev/null && mv "$f.tmp" "$f"; sleep 3
done; done; done; done
